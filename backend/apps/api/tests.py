import hashlib
import hmac
import json
import time
from urllib.parse import urlencode

from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import AuthToken, StaffProfile, User
from apps.catalog.models import Category, Product, ProductVariant
from apps.delivery.models import Branch, DeliveryTariff
from apps.inventory.models import Inventory, Warehouse
from apps.orders.models import Order
from apps.promotions.models import PromoCode

BOT = "123:TESTTOKEN"


def make_init(user_id=42, bot=BOT, age=0, tamper=False):
    d = {"auth_date": str(int(time.time()) - age), "query_id": "AAA",
         "user": json.dumps({"id": user_id, "first_name": "Ali", "language_code": "ru"})}
    check = "\n".join(f"{k}={v}" for k, v in sorted(d.items()))
    secret = hmac.new(b"WebAppData", bot.encode(), hashlib.sha256).digest()
    d["hash"] = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if tamper:
        d["user"] = json.dumps({"id": 999, "first_name": "Evil"})
    return urlencode(d)


class Base(APITestCase):
    def setUp(self):
        cat = Category.objects.create(name_uz="K", name_ru="K", slug="k")
        self.p = Product.objects.create(category=cat, name="Tee", slug="tee", sku="T1", base_price=100000)
        self.v = ProductVariant.objects.create(product=self.p, sku="T1-B-M", color="B", size="M")
        self.wh = Warehouse.objects.create(code="W1", name="W1")
        Inventory.objects.create(variant=self.v, warehouse=self.wh, quantity=5)
        DeliveryTariff.objects.create(name="Std", fee=20000, free_from=500000)
        self.branch = Branch.objects.create(name="B", address="A")
        self.user = User.objects.create(username="tg1", telegram_id=1, first_name="Ali")
        self.tok = AuthToken.issue(self.user, "customer", 24).key
        self.user.addresses.create(city="Tashkent", street="S")

    def auth(self, tok=None):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tok or self.tok}")

    def add(self, qty=1, user_tok=None):
        self.auth(user_tok)
        return self.client.post("/api/v1/cart/items/", {"variant": self.v.id, "quantity": qty}, format="json")

    def order(self, **kw):
        body = {"delivery_type": "COURIER", "payment_method": "cash", "contact_name": "Ali",
                "contact_phone": "+998901234567", "address_id": self.user.addresses.first().id, **kw}
        return self.client.post("/api/v1/orders/", body, format="json", **kw.pop("headers", {}))


@override_settings(TELEGRAM_BOT_TOKEN=BOT, ALLOW_DEV_AUTH=False)
class AuthTests(Base):
    def test_valid_init_data(self):
        r = self.client.post("/api/v1/auth/telegram/", {"init_data": make_init(77)}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(User.objects.filter(telegram_id=77).exists())

    def test_tampered_rejected(self):
        r = self.client.post("/api/v1/auth/telegram/", {"init_data": make_init(77, tamper=True)}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertFalse(User.objects.filter(telegram_id=999).exists())

    def test_expired_rejected(self):
        r = self.client.post("/api/v1/auth/telegram/", {"init_data": make_init(77, age=999999)}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_dev_auth_disabled(self):
        r = self.client.post("/api/v1/auth/telegram/", {"init_data": "dev:5"}, format="json")
        self.assertEqual(r.status_code, 401)


class OrderTests(Base):
    def test_checkout_reserves_and_server_prices(self):
        self.add(2)
        r = self.order(total=1, unit_price=1)  # client-sent prices ignored
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["subtotal"], "200000")
        self.assertEqual(r.data["delivery_fee"], "20000")
        self.assertEqual(r.data["total"], "220000")
        inv = Inventory.objects.get()
        self.assertEqual((inv.quantity, inv.reserved_quantity), (5, 2))
        self.assertEqual(self.client.get("/api/v1/cart/").data["count"], 0)

    def test_oversell_blocked(self):
        self.add(5)
        self.order()
        r = self.add(1)
        self.assertEqual(r.status_code, 409)  # nothing available any more

    def test_cart_over_stock(self):
        self.assertEqual(self.add(6).status_code, 409)

    def test_idempotent_order(self):
        self.add(1)
        self.auth()
        body = {"delivery_type": "PICKUP", "branch_id": self.branch.id, "payment_method": "cash",
                "contact_name": "A", "contact_phone": "998901234567"}
        r1 = self.client.post("/api/v1/orders/", body, format="json", HTTP_IDEMPOTENCY_KEY="k1")
        r2 = self.client.post("/api/v1/orders/", body, format="json", HTTP_IDEMPOTENCY_KEY="k1")
        self.assertEqual((r1.status_code, r2.status_code), (201, 200))
        self.assertEqual(r1.data["id"], r2.data["id"])
        self.assertEqual(Order.objects.count(), 1)
        self.assertEqual(Inventory.objects.get().reserved_quantity, 1)

    def test_empty_cart(self):
        self.auth()
        self.assertEqual(self.order().status_code, 400)

    def test_promo(self):
        PromoCode.objects.create(code="TEN", discount_type="percent", value=10, per_user_limit=1)
        self.add(1)
        r = self.client.post("/api/v1/cart/promo/", {"code": "ten"}, format="json")
        self.assertEqual(str(r.data["discount_total"]), "10000")
        o = self.order()
        self.assertEqual(o.data["total"], "110000")  # 100000-10000+20000
        self.add(1)
        r = self.client.post("/api/v1/cart/promo/", {"code": "TEN"}, format="json")
        self.assertEqual(r.status_code, 400)  # per-user limit reached

    def test_pickup_free_delivery_and_customer_cancel_releases(self):
        self.add(1)
        o = self.client.post("/api/v1/orders/", {"delivery_type": "PICKUP", "branch_id": self.branch.id,
                                                  "payment_method": "cash", "contact_name": "A",
                                                  "contact_phone": "998901234567"}, format="json").data
        self.assertEqual(o["delivery_fee"], "0")
        r = self.client.post(f"/api/v1/orders/{o['id']}/cancel/")
        self.assertEqual(r.data["status"], "CANCELLED")
        self.assertEqual(Inventory.objects.get().reserved_quantity, 0)

    def test_owner_only(self):
        self.add(1)
        o = self.order().data
        other = User.objects.create(username="tg2", telegram_id=2)
        t2 = AuthToken.issue(other, "customer", 1).key
        self.auth(t2)
        self.assertEqual(self.client.get(f"/api/v1/orders/{o['id']}/").status_code, 404)


@override_settings(PAYMENT_SECRETS={"click": "sek", "payme": ""})
class PaymentTests(Base):
    def test_callback_flow(self):
        from apps.api.views_public import sign
        self.add(1)
        o = self.order(payment_method="click").data
        n = o["order_number"]
        body = {"transaction_id": "tx1", "order_number": n, "amount": "120000", "status": "paid"}
        bad = self.client.post("/api/v1/payments/callback/click/", {**body, "sign": "x"}, format="json")
        self.assertEqual(bad.status_code, 403)
        wrong = {**body, "amount": "1"}
        r = self.client.post("/api/v1/payments/callback/click/", {**wrong, "sign": sign("click", "tx1", n, "1", "paid")}, format="json")
        self.assertEqual(r.status_code, 400)
        ok = {**body, "sign": sign("click", "tx1", n, "120000", "paid")}
        self.assertEqual(self.client.post("/api/v1/payments/callback/click/", ok, format="json").status_code, 200)
        again = self.client.post("/api/v1/payments/callback/click/", ok, format="json")
        self.assertTrue(again.data.get("idempotent"))
        order = Order.objects.get()
        self.assertEqual(order.payment_status, "PAID")
        inv = Inventory.objects.get()
        self.assertEqual((inv.quantity, inv.reserved_quantity), (4, 0))  # sold exactly once


class AdminTests(Base):
    def staff(self, role):
        u = User.objects.create(username=role, is_active=True)
        u.set_password("Passw0rd!x")
        u.save()
        StaffProfile.objects.create(user=u, role=role)
        return self.client.post("/api/v1/admin/auth/login/", {"username": role, "password": "Passw0rd!x"}, format="json").data["token"]

    def test_customer_token_cannot_access_admin(self):
        self.auth()
        self.assertEqual(self.client.get("/api/v1/admin/orders/").status_code, 403)

    def test_rbac(self):
        wh = self.staff("warehouse")
        self.auth(wh)
        self.assertEqual(self.client.get("/api/v1/admin/inventory/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/admin/orders/").status_code, 403)
        an = self.staff("analyst")
        self.auth(an)
        self.assertEqual(self.client.get("/api/v1/admin/analytics/").status_code, 200)
        self.assertEqual(self.client.post("/api/v1/admin/products/", {}, format="json").status_code, 403)

    def test_status_machine_cash_and_history(self):
        self.add(1)
        o = self.order().data
        op = self.staff("operator")
        self.auth(op)
        url = f"/api/v1/admin/orders/{o['id']}/status/"
        self.assertEqual(self.client.patch(url, {"status": "COMPLETED"}, format="json").status_code, 409)
        for st in ["CONFIRMED", "PREPARING", "READY", "IN_DELIVERY"]:
            self.assertEqual(self.client.patch(url, {"status": st}, format="json").status_code, 200)
        r = self.client.post(f"/api/v1/admin/orders/{o['id']}/cash-received/")
        self.assertEqual(r.data["payment_status"], "PAID")
        self.client.patch(url, {"status": "DELIVERED"}, format="json")
        d = self.client.get(f"/api/v1/admin/orders/{o['id']}/").data
        self.assertEqual(d["status"], "DELIVERED")
        self.assertEqual(len(d["history"]), 6)
        inv = Inventory.objects.get()
        self.assertEqual((inv.quantity, inv.reserved_quantity), (4, 0))

    def test_return_restocks(self):
        self.add(1)
        o = self.order().data
        sa = self.staff("super_admin")
        self.auth(sa)
        url = f"/api/v1/admin/orders/{o['id']}/status/"
        for st in ["CONFIRMED", "PREPARING", "READY", "IN_DELIVERY", "DELIVERED", "RETURNED"]:
            self.assertEqual(self.client.patch(url, {"status": st}, format="json").status_code, 200, st)
        self.assertEqual(Inventory.objects.get().quantity, 5)

    def test_product_crud_with_variants(self):
        pm = self.staff("product_manager")
        self.auth(pm)
        cat = Category.objects.first().id
        r = self.client.post("/api/v1/admin/products/", {
            "name": "New", "slug": "new", "sku": "N1", "base_price": 50000, "category": cat,
            "variants": [{"sku": "N1-R-S", "color": "R", "size": "S"}]}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(len(r.data["variants"]), 1)
        self.assertEqual(self.client.delete(f"/api/v1/admin/products/{r.data['id']}/").status_code, 204)
        self.assertEqual(Product.objects.get(pk=r.data["id"]).status, "archived")

    def test_product_update_keeps_variant_and_sku_dupes_rejected(self):
        pm = self.staff("product_manager")
        self.auth(pm)
        r = self.client.get(f"/api/v1/admin/products/{self.p.id}/").data
        r["name"] = "Tee 2"
        r["variants"][0]["size"] = "L"
        r["variants"].append({"sku": "T1-B-XL", "color": "B", "size": "XL", "is_active": True})
        u = self.client.put(f"/api/v1/admin/products/{self.p.id}/", r, format="json")
        self.assertEqual(u.status_code, 200, u.data)
        self.assertEqual(ProductVariant.objects.filter(product=self.p, is_active=True).count(), 2)
        self.assertEqual(ProductVariant.objects.get(pk=self.v.pk).size, "L")
        r["variants"].append({"sku": "T1-B-XL", "color": "B", "size": "XXL", "is_active": True})
        self.assertEqual(self.client.put(f"/api/v1/admin/products/{self.p.id}/", r, format="json").status_code, 400)
