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
        from django.core.cache import cache
        cache.clear()  # throttle counters must not leak between tests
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

    def test_staff_login_locks_account_after_failures(self):
        self.staff("admin")
        for _ in range(5):
            r = self.client.post("/api/v1/admin/auth/login/", {"username": "admin", "password": "wrong"}, format="json")
            self.assertEqual(r.status_code, 401)
        # even the right password is refused while locked, with the same generic answer
        r = self.client.post("/api/v1/admin/auth/login/", {"username": "admin", "password": "Passw0rd!x"}, format="json")
        self.assertEqual(r.status_code, 401)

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


class WebShopTests(Base):
    def _guest(self):
        r = self.client.post("/api/v1/auth/web/", {"name": "Vali"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["token"])
        return r

    def test_guest_can_cart_and_order_with_inline_address(self):
        self._guest()
        r = self.client.post("/api/v1/cart/items/", {"variant": self.v.pk, "quantity": 2}, format="json")
        self.assertIn(r.status_code, (200, 201), r.data)
        r = self.client.post("/api/v1/orders/", {
            "delivery_type": "COURIER", "payment_method": "cash", "contact_name": "Vali",
            "contact_phone": "+998901234567",
            "address": {"city": "Toshkent", "street": "Amir Temur", "house": "5", "lat": 41.3111, "lng": 69.2797}},
            format="json", HTTP_IDEMPOTENCY_KEY="web-1")
        self.assertEqual(r.status_code, 201, r.data)
        snap = Order.objects.get(pk=r.data["id"]).address_snapshot
        self.assertEqual(snap["city"], "Toshkent")
        self.assertEqual((snap["lat"], snap["lng"]), (41.3111, 69.2797))

    def test_bad_coordinates_rejected(self):
        self._guest()
        self.client.post("/api/v1/cart/items/", {"variant": self.v.pk, "quantity": 1}, format="json")
        r = self.client.post("/api/v1/orders/", {
            "delivery_type": "COURIER", "payment_method": "cash", "contact_name": "Vali",
            "contact_phone": "+998901234567", "address": {"city": "T", "street": "S", "lat": 999, "lng": 5}},
            format="json", HTTP_IDEMPOTENCY_KEY="web-2")
        self.assertEqual(r.status_code, 400)

    def test_each_guest_is_separate_user(self):
        a = self.client.post("/api/v1/auth/web/", {}, format="json").data["user"]["id"]
        b = self.client.post("/api/v1/auth/web/", {}, format="json").data["user"]["id"]
        self.assertNotEqual(a, b)

    def test_product_list_full_has_variants(self):
        r = self.client.get("/api/v1/products/?full=1")
        self.assertEqual(r.status_code, 200)
        self.assertIn("variants", r.data["results"][0])
        self.assertNotIn("variants", self.client.get("/api/v1/products/").data["results"][0])


class FeedbackTests(Base):
    def _login(self):
        r = self.client.post("/api/v1/auth/web/", {"name": "Vali"}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["token"])

    def test_review_flow_and_rating(self):
        r = self.client.post(f"/api/v1/products/{self.p.pk}/reviews/", {"rating": 5, "comment": "Zo'r"}, format="json")
        self.assertEqual(r.status_code, 401)  # login required
        self._login()
        r = self.client.post(f"/api/v1/products/{self.p.pk}/reviews/",
                             {"rating": 4, "comment": "Yaxshi", "author_name": "Vali"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.client.post(f"/api/v1/products/{self.p.pk}/reviews/", {"rating": 5, "comment": "Yangilandi"}, format="json")
        lst = self.client.get(f"/api/v1/products/{self.p.pk}/reviews/").data
        self.assertEqual(len(lst), 1)  # same customer updates, no duplicates
        prod = self.client.get(f"/api/v1/products/{self.p.pk}/").data
        self.assertEqual((prod["rating"], prod["reviews_count"]), (5.0, 1))
        self.assertEqual(self.client.post(f"/api/v1/products/{self.p.pk}/reviews/", {"rating": 9, "comment": "x"}, format="json").status_code, 400)

    def test_contact_and_newsletter(self):
        self.assertEqual(self.client.post("/api/v1/contact/", {"name": "A", "message": "hi"}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/contact/", {"name": "A", "phone": "+998901112233", "message": "hi"}, format="json").status_code, 201)
        for _ in range(2):  # repeat gives the same answer
            self.assertEqual(self.client.post("/api/v1/newsletter/", {"email": "a@b.uz"}, format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/v1/newsletter/", {"email": "bad"}, format="json").status_code, 400)


class AccountSecurityTests(Base):
    H = {"HTTP_X_REQUESTED_WITH": "velora"}
    PW = "Qora-Ot-2026!x"

    def _register(self, email="vali@example.com", pw=None):
        return self.client.post("/api/v1/auth/register/", {"email": email, "password": pw or self.PW,
                                "first_name": "Vali"}, format="json", **self.H)

    def test_register_login_and_use_access_token(self):
        r = self._register()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertIn("velora_rt", r.cookies)
        self.assertTrue(r.cookies["velora_rt"]["httponly"])
        self.assertEqual(r.cookies["velora_rt"]["samesite"], "Strict")
        self.assertNotIn("refresh", r.data)  # refresh token never appears in the JSON body
        self.assertNotIn("password", str(r.data["user"]))
        self.client.cookies.clear()
        r = self.client.post("/api/v1/auth/login/", {"email": "VALI@example.com", "password": self.PW}, format="json", **self.H)
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        self.assertEqual(self.client.get("/api/v1/me/").status_code, 200)
        self.assertEqual(self.client.post("/api/v1/cart/items/", {"variant": self.v.pk, "quantity": 1},
                                          format="json").status_code, 200 if False else 201)

    def test_password_policy_and_duplicate_email(self):
        for bad in ("short1", "password123", "12345678901", "vali@example.com"):
            self.assertEqual(self._register(pw=bad).status_code, 400, bad)
        self.assertEqual(self._register().status_code, 201)
        self.assertEqual(self._register("Vali@Example.com").status_code, 400)  # case-insensitive unique

    def test_login_is_generic_and_locks_after_failures(self):
        self._register()
        unknown = self.client.post("/api/v1/auth/login/", {"email": "no@x.uz", "password": "whatever1"}, format="json", **self.H)
        wrong = self.client.post("/api/v1/auth/login/", {"email": "vali@example.com", "password": "wrong-pass-1"}, format="json", **self.H)
        self.assertEqual((unknown.status_code, wrong.status_code), (401, 401))
        self.assertEqual(unknown.data["message"], wrong.data["message"])  # no account enumeration
        for _ in range(4):
            self.client.post("/api/v1/auth/login/", {"email": "vali@example.com", "password": "wrong-pass-1"}, format="json", **self.H)
        ok = self.client.post("/api/v1/auth/login/", {"email": "vali@example.com", "password": self.PW}, format="json", **self.H)
        self.assertEqual(ok.status_code, 429)  # locked even with the right password

    def test_login_and_register_require_csrf_header(self):
        r = self.client.post("/api/v1/auth/register/", {"email": "a@b.uz", "password": self.PW, "first_name": "A"}, format="json")
        self.assertEqual(r.status_code, 403)
        self._register()
        r = self.client.post("/api/v1/auth/login/", {"email": "vali@example.com", "password": self.PW}, format="json")
        self.assertEqual(r.status_code, 403)  # cross-site form/fetch cannot set the header
        r = self.client.post("/api/v1/auth/login/", {"email": "vali@example.com", "password": self.PW}, data_format="x") if False else None

    def test_staff_cannot_use_customer_login(self):
        u = User.objects.create(username="boss", email="boss@x.uz", is_staff=True)
        u.set_password(self.PW); u.save()
        StaffProfile.objects.create(user=u, role="admin")
        r = self.client.post("/api/v1/auth/login/", {"email": "boss@x.uz", "password": self.PW}, format="json", **self.H)
        self.assertEqual(r.status_code, 401)

    def test_refresh_rotates_and_requires_header(self):
        self._register()
        self.assertEqual(self.client.post("/api/v1/auth/refresh/", format="json").status_code, 403)  # no CSRF header
        old = self.client.cookies["velora_rt"].value
        r = self.client.post("/api/v1/auth/refresh/", format="json", **self.H)
        self.assertEqual(r.status_code, 200)
        self.assertNotEqual(self.client.cookies["velora_rt"].value, old)  # rotated
        self.assertTrue(r.data["access"])

    def test_replayed_refresh_token_revokes_family(self):
        from datetime import timedelta
        from django.utils import timezone
        from apps.accounts.models import RefreshToken
        self._register()
        old = self.client.cookies["velora_rt"].value
        self.client.post("/api/v1/auth/refresh/", format="json", **self.H)  # legit rotation
        RefreshToken.objects.filter(revoked_at__isnull=False).update(revoked_at=timezone.now() - timedelta(minutes=5))
        self.client.cookies["velora_rt"] = old  # attacker replays the stolen, already-used token
        self.assertEqual(self.client.post("/api/v1/auth/refresh/", format="json", **self.H).status_code, 401)
        self.assertFalse(RefreshToken.objects.filter(revoked_at__isnull=True).exists())  # whole family dead

    def test_logout_revokes_refresh(self):
        self._register()
        tok = self.client.cookies["velora_rt"].value
        self.assertEqual(self.client.post("/api/v1/auth/logout/", format="json", **self.H).status_code, 204)
        self.client.cookies["velora_rt"] = tok
        self.assertEqual(self.client.post("/api/v1/auth/refresh/", format="json", **self.H).status_code, 401)

    def test_forged_and_expired_jwt_rejected(self):
        import jwt as pyjwt
        from django.test import override_settings
        r = self._register()
        user_id = r.data["user"]["id"]
        for forged in (
            pyjwt.encode({"sub": str(user_id), "typ": "access", "iss": "velora", "iat": 1, "exp": 9999999999}, "", algorithm="none"),
            pyjwt.encode({"sub": str(user_id), "typ": "access", "iss": "velora", "iat": 1, "exp": 9999999999, "tv": 0}, "wrong-key", algorithm="HS256"),
            r.data["access"][:-3] + "abc",
        ):
            self.client.credentials(HTTP_AUTHORIZATION="Bearer " + forged)
            self.assertEqual(self.client.get("/api/v1/me/").status_code, 401)
        with override_settings(JWT_ACCESS_MINUTES=-1):
            from apps.accounts.jwt_tokens import issue_access
            self.client.credentials(HTTP_AUTHORIZATION="Bearer " + issue_access(User.objects.get(pk=user_id)))
            self.assertEqual(self.client.get("/api/v1/me/").status_code, 401)

    def test_password_change_kills_other_sessions(self):
        r = self._register()
        old_access = r.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + old_access)
        bad = self.client.post("/api/v1/auth/password/", {"current_password": "nope", "new_password": "Yangi-Parol-77!x"}, format="json")
        self.assertEqual(bad.status_code, 400)
        ok = self.client.post("/api/v1/auth/password/", {"current_password": self.PW, "new_password": "Yangi-Parol-77!x"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + old_access)  # token issued before the change
        self.assertEqual(self.client.get("/api/v1/me/").status_code, 401)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + ok.data["access"])
        self.assertEqual(self.client.get("/api/v1/me/").status_code, 200)


class I18nTests(Base):
    def test_product_text_follows_lang_with_fallback(self):
        self.p.name_ru = "Футболка"; self.p.description = "uz tavsif"; self.p.description_en = "en text"; self.p.save()
        g = lambda q: self.client.get("/api/v1/products/?full=1" + q).data["results"][0]
        self.assertEqual(g("")["name"], "Tee")
        self.assertEqual(g("&lang=ru")["name"], "Футболка")
        self.assertEqual(g("&lang=en")["name"], "Tee")  # no EN name -> Uzbek fallback
        self.assertEqual(g("&lang=en")["description"], "en text")
        self.assertEqual(g("&lang=ru")["description"], "uz tavsif")


class AdminProductCreateTests(Base):
    def test_create_product_with_variants_and_initial_stock(self):
        from apps.inventory.models import Inventory
        admin = User.objects.create(username="adm", is_staff=True); admin.set_password("x"); admin.save()
        StaffProfile.objects.create(user=admin, role="super_admin")
        tok = AuthToken.issue(admin, "staff", 8)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + tok.key)
        body = {"name": "Yangi", "name_ru": "Новый", "name_en": "New", "slug": "yangi", "sku": "N1", "base_price": "250000",
                "category": self.p.category_id, "status": "active", "gender_group": "men",
                "variants": [{"sku": "N1-R-M", "color": "Red", "color_hex": "#f00", "size": "M", "initial_stock": 7}],
                "images": [{"url": "/media/x.jpg", "alt": "", "sort_order": 0, "is_primary": True}]}
        r = self.client.post("/api/v1/admin/products/", body, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["name_ru"], "Новый")
        inv = Inventory.objects.get(variant__sku="N1-R-M")
        self.assertEqual(inv.quantity, 7)
        pub = self.client.get("/api/v1/products/?full=1&lang=ru").data["results"]
        self.assertTrue(any(p["name"] == "Новый" for p in pub))


class SiteContentTests(Base):
    staff = AdminTests.staff

    def test_public_settings_and_pages_localized(self):
        r = self.client.get("/api/v1/site/settings/?lang=ru")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["address"], "Ташкент, Чиланзар")
        pages = self.client.get("/api/v1/pages/?lang=en").data
        self.assertIn("delivery", [p["slug"] for p in pages])
        self.assertEqual(self.client.get("/api/v1/pages/returns/?lang=en").data["title"], "Returns")
        self.assertEqual(self.client.get("/api/v1/pages/nope/").status_code, 404)

    def test_admin_can_edit_settings_and_pages_but_operator_cannot(self):
        tok = self.staff("admin")
        h = {"HTTP_AUTHORIZATION": "Bearer " + tok}
        r = self.client.patch("/api/v1/admin/site-settings/", {"phone": "+998 71 111 22 33", "instagram_url": "https://instagram.com/velora"}, format="json", **h)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.client.get("/api/v1/site/settings/").data["phone"], "+998 71 111 22 33")
        r = self.client.patch("/api/v1/admin/site-settings/", {"instagram_url": "javascript:alert(1)"}, format="json", **h)
        self.assertEqual(r.status_code, 400)  # only real URLs
        op = {"HTTP_AUTHORIZATION": "Bearer " + self.staff("operator")}
        self.assertEqual(self.client.patch("/api/v1/admin/site-settings/", {"phone": "1"}, format="json", **op).status_code, 403)
