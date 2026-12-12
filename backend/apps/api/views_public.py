import hashlib
import hmac

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django_filters import rest_framework as df
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Address, AuthToken, User
from apps.accounts.permissions import IsCustomer
from apps.accounts.telegram import TelegramAuthError, verify_init_data
from apps.cart.models import Cart, CartItem, WishlistItem
from apps.feedback.models import InfoPage, Review, SiteSettings
from apps.catalog.models import Brand, Category, Product, ProductVariant
from apps.delivery.models import Branch
from apps.inventory.service import total_available
from apps.orders import pricing, services
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.promotions.models import Banner

from .errors import ApiError
from . import serializers as S


class Scoped:
    def get_throttles(self):
        return super().get_throttles()


class TelegramAuthView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    def post(self, request):
        init = request.data.get("init_data", "")
        local = request.get_host().split(":")[0] in ("localhost", "127.0.0.1") and "X-Forwarded-For" not in request.headers
        if settings.ALLOW_DEV_AUTH and local and init.startswith("dev:"):
            try:
                tg = {"id": int(init[4:]), "first_name": "Dev", "username": f"dev{init[4:]}"}
            except ValueError:
                raise ApiError("auth_failed", "Bad dev id", 401)
        else:
            try:
                tg = verify_init_data(init, settings.TELEGRAM_BOT_TOKEN, settings.TELEGRAM_AUTH_MAX_AGE)
            except TelegramAuthError as e:
                raise ApiError("auth_failed", f"Telegram auth failed: {e}", 401)
        user, created = User.objects.get_or_create(
            telegram_id=tg["id"],
            defaults={"username": f"tg{tg['id']}", "first_name": tg.get("first_name", ""),
                      "last_name": tg.get("last_name", ""), "telegram_username": tg.get("username", ""),
                      "language": "ru" if tg.get("language_code") == "ru" else "uz"})
        if created:
            user.set_unusable_password()
            user.save(update_fields=["password"])
        token = AuthToken.issue(user, "customer", settings.CUSTOMER_TOKEN_TTL_HOURS)
        return Response({"token": token.key, "user": S.UserSerializer(user).data, "new": created})


class WebGuestAuthView(APIView):
    """Anonymous web-shop session: creates a guest customer (negative telegram_id = not a Telegram user)."""
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"

    def post(self, request):
        import secrets
        for _ in range(5):
            gid = -(secrets.randbelow(10**12) + 10**7)
            if not User.objects.filter(telegram_id=gid).exists():
                break
        user = User.objects.create(
            telegram_id=gid, username=f"web{-gid}", first_name=str(request.data.get("name", ""))[:100],
            phone=str(request.data.get("phone", ""))[:20], language="uz")
        user.set_unusable_password()
        user.save(update_fields=["password"])
        token = AuthToken.issue(user, "customer", settings.CUSTOMER_TOKEN_TTL_HOURS)
        return Response({"token": token.key, "user": S.UserSerializer(user).data, "new": True})


class MeView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsCustomer]
    serializer_class = S.UserSerializer

    def get_object(self):
        return self.request.user


class AddressViewSetMixin:
    pass


class AddressList(generics.ListCreateAPIView):
    permission_classes = [IsCustomer]
    serializer_class = S.AddressSerializer
    pagination_class = None

    def get_queryset(self):
        return self.request.user.addresses.all()

    def perform_create(self, s):
        s.save(user=self.request.user)


class AddressDetail(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsCustomer]
    serializer_class = S.AddressSerializer

    def get_queryset(self):
        return self.request.user.addresses.all()


class CategoryList(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = S.CategorySerializer
    pagination_class = None
    queryset = Category.objects.filter(parent__isnull=True, is_active=True).prefetch_related("children")


class BrandList(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = S.BrandSerializer
    pagination_class = None
    queryset = Brand.objects.filter(is_active=True)


class BannerList(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = S.BannerSerializer
    pagination_class = None

    def get_queryset(self):
        now = timezone.now()
        return Banner.objects.filter(is_active=True).filter(
            Q(starts_at__isnull=True) | Q(starts_at__lte=now), Q(ends_at__isnull=True) | Q(ends_at__gte=now))


class ProductFilter(df.FilterSet):
    gender = df.CharFilter(method="f_gender")
    category = df.CharFilter(method="f_category")
    brand = df.CharFilter(field_name="brand__slug")
    min_price = df.NumberFilter(field_name="base_price", lookup_expr="gte")
    max_price = df.NumberFilter(field_name="base_price", lookup_expr="lte")
    color = df.CharFilter(method="f_color")
    size = df.CharFilter(method="f_size")
    season = df.CharFilter(field_name="season", lookup_expr="iexact")
    in_stock = df.BooleanFilter(method="f_stock")
    discounted = df.BooleanFilter(method="f_disc")
    q = df.CharFilter(method="f_q")

    class Meta:
        model = Product
        fields = ["is_new", "is_bestseller", "is_featured"]

    def f_gender(self, qs, name, v):
        return qs.filter(gender_group__in=[v, "unisex"]) if v in ("men", "women") else qs

    def f_category(self, qs, name, v):
        return qs.filter(Q(category__slug=v) | Q(category__parent__slug=v))

    def f_color(self, qs, name, v):
        return qs.filter(variants__color__iexact=v, variants__is_active=True).distinct()

    def f_size(self, qs, name, v):
        return qs.filter(variants__size__iexact=v, variants__is_active=True).distinct()

    def f_stock(self, qs, name, v):
        from django.db.models import F
        has = qs.filter(variants__is_active=True, variants__inventory__quantity__gt=F("variants__inventory__reserved_quantity"))
        return has.distinct() if v else qs.exclude(pk__in=has.values("pk"))

    def f_disc(self, qs, name, v):
        from django.db.models import F
        return qs.filter(old_price__gt=F("base_price")) if v else qs

    def f_q(self, qs, name, v):
        v = v.strip()
        return qs.filter(Q(name__icontains=v) | Q(sku__icontains=v) | Q(brand__name__icontains=v)
                         | Q(variants__sku__icontains=v) | Q(tags__icontains=v)).distinct()


SORTS = {"new": "-created_at", "popular": "-sold_count", "price_asc": "base_price", "price_desc": "-base_price",
         "recommended": "-is_featured"}


def product_qs():
    return (Product.objects.filter(status="active").select_related("brand", "category")
            .prefetch_related("images", "reviews", "variants__inventory__warehouse"))


class ProductList(generics.ListAPIView):
    permission_classes = [AllowAny]
    filterset_class = ProductFilter

    def get_serializer_class(self):  # ?full=1 -> variants/images/description for the web shop
        full = self.request.query_params.get("full") == "1"
        return S.ProductDetailSerializer if full else S.ProductListSerializer

    def get_queryset(self):
        qs = product_qs()
        return qs.order_by(SORTS.get(self.request.query_params.get("sort", ""), "-is_featured"), "-id")


class ProductDetail(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = S.ProductDetailSerializer
    lookup_field = "pk"

    def get_queryset(self):
        return product_qs()


class RelatedProducts(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = S.ProductListSerializer
    pagination_class = None

    def get_queryset(self):
        p = generics.get_object_or_404(Product, pk=self.kwargs["pk"])
        return product_qs().filter(category=p.category).exclude(pk=p.pk)[:8]


class ProductReviews(generics.ListCreateAPIView):
    pagination_class = None
    serializer_class = S.ReviewSerializer
    throttle_scope = "reviews"

    def get_permissions(self):
        return [IsCustomer()] if self.request.method == "POST" else [AllowAny()]

    def get_queryset(self):
        return Review.objects.filter(product_id=self.kwargs["pk"], is_approved=True)[:100]

    def create(self, request, *args, **kwargs):
        p = generics.get_object_or_404(Product, pk=kwargs["pk"], status="active")
        s = S.ReviewSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        name = (s.validated_data.get("author_name") or request.user.first_name or "Mijoz").strip()[:80]
        r, _ = Review.objects.update_or_create(  # one review per customer per product
            product=p, user=request.user,
            defaults={"author_name": name, "rating": s.validated_data["rating"],
                      "title": s.validated_data.get("title", ""), "comment": s.validated_data["comment"]})
        return Response(S.ReviewSerializer(r).data, status=201)


class FeaturedReviews(generics.ListAPIView):
    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = S.ReviewSerializer

    def get_queryset(self):
        return Review.objects.filter(is_approved=True, rating__gte=4)[:6]


class ContactCreate(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "contact"

    def post(self, request):
        s = S.ContactMessageSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        if not (s.validated_data.get("email") or s.validated_data.get("phone")):
            raise ApiError("validation_error", "Email or phone is required", 400)
        s.save()
        return Response({"ok": True}, status=201)


class PublicSiteSettings(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        o, lang = SiteSettings.load(), S.request_lang(request)
        d = {f: getattr(o, f) for f in ("phone", "email", "work_hours", "instagram_url", "facebook_url",
                                        "telegram_url", "youtube_url", "tiktok_url", "maps_url")}
        d["address"] = getattr(o, "address_" + lang) or o.address_uz
        return Response(d)


class PublicPageList(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        lang = S.request_lang(request)
        return Response([{"slug": p.slug, "title": getattr(p, "title_" + lang) or p.title_uz}
                         for p in InfoPage.objects.filter(is_active=True)])


class PublicPageDetail(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, slug):
        p = InfoPage.objects.filter(slug=slug, is_active=True).first()
        if not p:
            raise ApiError("not_found", "Page not found", 404)
        lang = S.request_lang(request)
        return Response({"slug": p.slug, "title": getattr(p, "title_" + lang) or p.title_uz,
                         "body": getattr(p, "body_" + lang) or p.body_uz})


class NewsletterSubscribe(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "newsletter"

    def post(self, request):
        s = S.SubscriberSerializer(data={"email": str(request.data.get("email", "")).strip().lower()})
        if not s.is_valid() and "unique" not in str(s.errors):
            raise ApiError("validation_error", "Invalid email", 400)
        if s.is_valid():
            s.save()
        return Response({"ok": True}, status=201)  # same answer for repeats: no subscriber enumeration


# ---------- cart ----------
def get_cart(user):
    return Cart.objects.get_or_create(user=user)[0]


def serialize_cart(cart, delivery_type="COURIER", region=""):
    items = list(cart.items.select_related("variant__product").prefetch_related(
        "variant__inventory__warehouse", "variant__product__images").order_by("id"))
    out, problems = [], []
    for i in items:
        v = i.variant
        av = S.variant_available(v)
        img = v.product.images.all()
        out.append({"id": i.id, "variant_id": v.id, "product_id": v.product_id, "name": v.product.name,
                    "sku": v.sku, "color": v.color, "size": v.size, "image": img[0].url if img else "",
                    "unit_price": v.price, "quantity": i.quantity, "line_total": v.price * i.quantity,
                    "available": av, "ok": av >= i.quantity and v.is_active and v.product.status == "active"})
    promo_error = None
    try:
        q = pricing.quote(cart.user, items, cart.promo_code, delivery_type, region) if items else {
            "subtotal": 0, "discount_total": 0, "delivery_fee": 0, "total": 0, "promo": None}
    except ApiError as e:
        promo_error = e.message
        cart.promo_code = ""
        cart.save(update_fields=["promo_code"])
        q = pricing.quote(cart.user, items, "", delivery_type, region)
    return {"items": out, "promo_code": cart.promo_code, "promo_error": promo_error,
            "subtotal": q["subtotal"], "discount_total": q["discount_total"], "delivery_fee": q["delivery_fee"],
            "total": q["total"], "count": sum(i.quantity for i in items)}


class CartView(APIView):
    permission_classes = [IsCustomer]

    def get(self, request):
        dt = request.query_params.get("delivery_type", "COURIER")
        return Response(serialize_cart(get_cart(request.user), dt, request.query_params.get("region", "")))

    def delete(self, request):
        get_cart(request.user).items.all().delete()
        return Response(status=204)


class CartItems(APIView):
    permission_classes = [IsCustomer]

    @transaction.atomic
    def post(self, request):
        try:
            vid, qty = int(request.data.get("variant")), int(request.data.get("quantity", 1))
        except (TypeError, ValueError):
            raise ApiError("validation_error", "variant and quantity required", 400)
        if qty < 1 or qty > 20:
            raise ApiError("validation_error", "Quantity must be 1..20")
        v = generics.get_object_or_404(ProductVariant.objects.select_related("product"), pk=vid, is_active=True,
                                       product__status="active")
        cart = get_cart(request.user)
        item = cart.items.filter(variant=v).first()
        new_qty = (item.quantity if item else 0) + qty
        if total_available(v.id) < new_qty:
            raise ApiError("out_of_stock", "Not enough stock", 409)
        if item:
            item.quantity = new_qty
            item.save()
        else:
            CartItem.objects.create(cart=cart, variant=v, quantity=new_qty)
        return Response(serialize_cart(cart), status=201)


class CartItemDetail(APIView):
    permission_classes = [IsCustomer]

    def patch(self, request, pk):
        item = generics.get_object_or_404(CartItem, pk=pk, cart__user=request.user)
        try:
            qty = int(request.data.get("quantity"))
        except (TypeError, ValueError):
            raise ApiError("validation_error", "quantity required")
        if qty < 1 or qty > 20:
            raise ApiError("validation_error", "Quantity must be 1..20")
        if total_available(item.variant_id) < qty:
            raise ApiError("out_of_stock", "Not enough stock", 409)
        item.quantity = qty
        item.save()
        return Response(serialize_cart(item.cart))

    def delete(self, request, pk):
        item = generics.get_object_or_404(CartItem, pk=pk, cart__user=request.user)
        cart = item.cart
        item.delete()
        return Response(serialize_cart(cart))


class CartPromo(APIView):
    permission_classes = [IsCustomer]
    throttle_scope = "promo"

    def post(self, request):
        cart = get_cart(request.user)
        code = (request.data.get("code") or "").strip()
        if code:
            items = list(cart.items.select_related("variant__product"))
            pricing.quote(request.user, items, code)  # raises ApiError if invalid
        cart.promo_code = code.upper()
        cart.save()
        return Response(serialize_cart(cart))


class PromoValidate(APIView):
    permission_classes = [IsCustomer]
    throttle_scope = "promo"

    def post(self, request):
        cart = get_cart(request.user)
        items = list(cart.items.select_related("variant__product"))
        q = pricing.quote(request.user, items, request.data.get("code", ""))
        return Response({"valid": True, "discount_total": q["discount_total"], "total": q["total"]})


# ---------- wishlist ----------
class WishlistView(APIView):
    permission_classes = [IsCustomer]

    def get(self, request):
        ids = request.user.wishlist.values_list("product_id", flat=True)
        qs = product_qs().filter(pk__in=ids)
        return Response({"results": S.ProductListSerializer(qs, many=True).data, "ids": list(ids)})

    def post(self, request):
        p = generics.get_object_or_404(Product, pk=request.data.get("product"), status="active")
        WishlistItem.objects.get_or_create(user=request.user, product=p)
        return Response(status=201)

    def put(self, request):
        """Merge guest (local) wishlist ids after login."""
        for p in Product.objects.filter(pk__in=request.data.get("product_ids", [])[:200], status="active"):
            WishlistItem.objects.get_or_create(user=request.user, product=p)
        return Response(status=204)


class WishlistDelete(APIView):
    permission_classes = [IsCustomer]

    def delete(self, request, product_id):
        WishlistItem.objects.filter(user=request.user, product_id=product_id).delete()
        return Response(status=204)


# ---------- delivery ----------
class DeliveryOptions(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        from apps.delivery.models import DeliveryTariff
        return Response({"branches": S.BranchSerializer(Branch.objects.filter(is_active=True), many=True).data,
                         "tariffs": S.TariffSerializer(DeliveryTariff.objects.filter(is_active=True), many=True).data})


# ---------- orders ----------
class OrderCreate(APIView):
    permission_classes = [IsCustomer]
    throttle_scope = "orders"

    def post(self, request):
        s = S.OrderCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        key = request.headers.get("Idempotency-Key") or request.data.get("idempotency_key")
        data = dict(s.validated_data)
        inline = request.data.get("address")
        if data["delivery_type"] == "COURIER" and not data.get("address_id") and isinstance(inline, dict):
            a = S.AddressSerializer(data=inline)
            a.is_valid(raise_exception=True)
            data["address_id"] = a.save(user=request.user).pk
        order, created = services.create_order(request.user, data, key)
        return Response(S.OrderSerializer(order).data, status=201 if created else 200)


class MyOrders(generics.ListAPIView):
    permission_classes = [IsCustomer]
    serializer_class = S.OrderSerializer

    def get_queryset(self):
        return self.request.user.orders.prefetch_related("items", "history__staff").select_related("branch")


class OrderDetail(generics.RetrieveAPIView):
    permission_classes = [IsCustomer]
    serializer_class = S.OrderSerializer

    def get_queryset(self):  # owner only; staff use /admin/orders/
        return self.request.user.orders.prefetch_related("items", "history__staff").select_related("branch")


class OrderCancel(APIView):
    permission_classes = [IsCustomer]

    def post(self, request, pk):
        o = generics.get_object_or_404(Order, pk=pk, user=request.user)
        if o.status != "NEW" or o.payment_status == "PAID":
            raise ApiError("cannot_cancel", "Order can no longer be cancelled by the customer", 409)
        o = services.change_status(o.pk, "CANCELLED", None, "Cancelled by customer")
        return Response(S.OrderSerializer(o).data)


# ---------- payments ----------
def payment_url(payment):
    if payment.provider == "click":
        return f"https://my.click.uz/services/pay?transaction_param={payment.order.order_number}&amount={payment.amount}"
    if payment.provider == "payme":
        return f"https://checkout.paycom.uz/?order={payment.order.order_number}&amount={payment.amount * 100}"
    return ""


class PaymentInitiate(APIView):
    permission_classes = [IsCustomer]

    def post(self, request):
        o = generics.get_object_or_404(Order, pk=request.data.get("order"), user=request.user)
        if o.payment_method == "cash":
            raise ApiError("cash_order", "Cash orders are paid on delivery/pickup")
        if o.payment_status == "PAID":
            raise ApiError("already_paid", "Order already paid", 409)
        if o.status in ("CANCELLED", "RETURNED"):
            raise ApiError("order_closed", "Order is closed", 409)
        p = o.payments.order_by("-id").first()
        o.payment_status = "PROCESSING"
        o.save(update_fields=["payment_status"])
        p.status = "PROCESSING"
        p.save(update_fields=["status"])
        return Response({"payment_id": p.id, "provider": p.provider, "amount": p.amount, "pay_url": payment_url(p),
                         "mock": settings.PAYMENTS_MOCK})


class PaymentMockConfirm(APIView):
    """Dev/test only: simulates a successful provider callback."""
    permission_classes = [IsCustomer]

    def post(self, request):
        if not settings.PAYMENTS_MOCK:
            raise ApiError("not_found", "Not available", 404)
        o = generics.get_object_or_404(Order, pk=request.data.get("order"), user=request.user)
        if o.payment_method == "cash":
            raise ApiError("cash_order", "Cash order")
        o = services.mark_paid(o.pk)
        return Response(S.OrderSerializer(o).data)


def sign(provider, tx, order_number, amount, st):
    secret = settings.PAYMENT_SECRETS.get(provider, "")
    msg = f"{tx}:{order_number}:{amount}:{st}".encode()
    return hmac.new(secret.encode(), msg, hashlib.sha256).hexdigest()


class PaymentCallback(APIView):
    """Provider webhook: verifies signature, order and amount; idempotent on transaction id.

    NOTE: real Click (SHOP-API prepare/complete) and Payme (JSON-RPC) wire formats must be implemented
    in an adapter once merchant credentials/docs are available; this endpoint is the normalized core.
    """
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request, provider):
        if provider not in ("click", "payme") or not settings.PAYMENT_SECRETS.get(provider):
            raise ApiError("not_found", "Unknown provider", 404)
        d = request.data
        tx, num, amount, st = d.get("transaction_id"), d.get("order_number"), d.get("amount"), d.get("status")
        if not all([tx, num, amount is not None, st]):
            raise ApiError("validation_error", "Missing fields")
        if not hmac.compare_digest(sign(provider, tx, num, amount, st), str(d.get("sign", ""))):
            raise ApiError("bad_signature", "Invalid signature", 403)
        with transaction.atomic():
            order = Order.objects.select_for_update().filter(order_number=num, payment_method=provider).first()
            if not order:
                raise ApiError("order_not_found", "Order not found", 404)
            if str(order.total) != str(amount).split(".")[0]:
                raise ApiError("amount_mismatch", "Amount mismatch", 400)
            pay = order.payments.order_by("-id").first()
            if pay.provider_transaction_id and pay.provider_transaction_id != tx:
                raise ApiError("tx_conflict", "Different transaction already recorded", 409)
            if pay.provider_transaction_id == tx and pay.status in ("PAID", "FAILED"):
                return Response({"ok": True, "idempotent": True})  # duplicate callback
            pay.provider_transaction_id, pay.raw = tx, dict(d)
            if st == "paid":
                pay.status = "PAID"
                pay.save()
                services.mark_paid(order.pk)
            else:
                pay.status = "FAILED"
                pay.save()
                if order.payment_status != "PAID":
                    order.payment_status = "FAILED"
                    order.save(update_fields=["payment_status"])
        return Response({"ok": True})
