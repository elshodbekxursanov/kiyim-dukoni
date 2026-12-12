import os
import uuid
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import authenticate
from django.core.files.storage import default_storage
from django.db.models import Avg, Count, DecimalField, F, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import generics, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import AuthToken, User
from apps.accounts.permissions import ROLE_PERMS, IsStaff
from apps.audit.models import AuditLog
from apps.audit.service import log as audit
from apps.feedback.models import ContactMessage, InfoPage, NewsletterSubscriber, Review, SiteSettings
from apps.catalog.models import Brand, Category, Product
from apps.delivery.models import Branch, DeliveryTariff
from apps.inventory import service as inv_service
from apps.inventory.models import Inventory, InventoryMovement, Warehouse
from apps.orders import services
from apps.orders.models import Order
from apps.promotions.models import Banner, PromoCode

from .errors import ApiError
from . import serializers as S


class StaffLogin(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "admin_login"

    def post(self, request):
        username = str(request.data.get("username", ""))[:150]
        target = User.objects.filter(username=username).first()
        now = timezone.now()
        if target and target.staff_role and target.locked_until and target.locked_until > now:
            raise ApiError("auth_failed", "Invalid credentials", 401)  # locked: same answer, no oracle
        user = authenticate(username=username, password=str(request.data.get("password", "")))
        if not user or not user.is_active or not user.staff_role:
            if target and target.staff_role:  # staff accounts only; per-account, independent of client IP / proxy headers
                # atomic increment so concurrent guesses cannot all read the same counter
                User.objects.filter(pk=target.pk).update(failed_logins=F("failed_logins") + 1)
                target.refresh_from_db(fields=["failed_logins"])
                if target.failed_logins >= settings.LOGIN_MAX_FAILURES:
                    User.objects.filter(pk=target.pk).update(
                        locked_until=now + timedelta(minutes=settings.LOGIN_LOCK_MINUTES), failed_logins=0)
            raise ApiError("auth_failed", "Invalid credentials", 401)
        if user.failed_logins or user.locked_until:
            user.failed_logins, user.locked_until = 0, None
            user.save(update_fields=["failed_logins", "locked_until"])
        t = AuthToken.issue(user, "staff", settings.STAFF_TOKEN_TTL_HOURS)
        audit(user, "staff.login", "User", user.pk, request=request)
        return Response({"token": t.key, "user": StaffMe.payload(user)})


class StaffMe(APIView):
    permission_classes = [IsStaff]
    perm_module = "me"

    @staticmethod
    def payload(u):
        role = u.staff_role
        perms = ROLE_PERMS[role]
        return {"id": u.id, "username": u.username, "name": u.display_name(), "role": role, "permissions": perms}

    def get_permissions(self):
        return [P() for P in self.permission_classes]

    def get(self, request):
        return Response(self.payload(request.user))


class AuditedViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStaff]
    audit_type = None

    def _snap(self, obj):
        return {"repr": str(obj)}

    def perform_create(self, s):
        o = s.save()
        audit(self.request.user, "create", self.audit_type or o.__class__.__name__, o.pk, None, self._snap(o), self.request)

    def perform_update(self, s):
        before = self._snap(s.instance)
        o = s.save()
        audit(self.request.user, "update", self.audit_type or o.__class__.__name__, o.pk, before, self._snap(o), self.request)

    def perform_destroy(self, o):
        audit(self.request.user, "delete", self.audit_type or o.__class__.__name__, o.pk, self._snap(o), None, self.request)
        try:
            o.delete()
        except Exception:
            raise ApiError("in_use", "Object is in use and cannot be deleted; deactivate it instead", 409)


class CategoryAdmin(AuditedViewSet):
    perm_module = "catalog"
    serializer_class = S.CategorySerializer
    queryset = Category.objects.all().prefetch_related("children")
    pagination_class = None


class BrandAdmin(AuditedViewSet):
    perm_module = "catalog"
    serializer_class = S.BrandSerializer
    queryset = Brand.objects.all()
    pagination_class = None


class ProductAdmin(AuditedViewSet):
    perm_module = "catalog"
    serializer_class = S.AdminProductSerializer
    filterset_fields = ["status", "gender_group", "category", "brand"]

    def get_queryset(self):
        qs = Product.objects.select_related("category", "brand").prefetch_related("variants__inventory", "images")
        q = self.request.query_params.get("q")
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(sku__icontains=q))
        return qs

    def _snap(self, o):
        return {"name": o.name, "sku": o.sku, "price": str(o.base_price), "status": o.status}

    def perform_destroy(self, o):  # archive instead of hard delete (orders keep snapshots)
        audit(self.request.user, "archive", "Product", o.pk, self._snap(o), None, self.request)
        o.status = "archived"
        o.save(update_fields=["status"])


class UploadView(APIView):
    permission_classes = [IsStaff]
    perm_module = "catalog"
    ALLOWED = {".jpg", ".jpeg", ".png", ".webp", ".avif"}

    def post(self, request):
        f = request.FILES.get("file")
        if not f:
            raise ApiError("validation_error", "file required")
        ext = os.path.splitext(f.name)[1].lower()
        if ext not in self.ALLOWED or f.size > settings.MAX_UPLOAD_MB * 1024 * 1024:
            raise ApiError("bad_upload", "Unsupported file type or too large")
        from PIL import Image
        try:
            Image.open(f).verify()
        except Exception:
            raise ApiError("bad_upload", "Not a valid image")
        f.seek(0)
        name = default_storage.save(f"products/{uuid.uuid4().hex}{ext}", f)
        return Response({"url": request.build_absolute_uri(settings.MEDIA_URL + name)}, status=201)


class WarehouseAdmin(AuditedViewSet):
    perm_module = "inventory"
    serializer_class = S.WarehouseSerializer
    queryset = Warehouse.objects.all()
    pagination_class = None


class InventoryAdmin(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsStaff]
    perm_module = "inventory"
    serializer_class = S.InventoryRowSerializer
    filterset_fields = ["warehouse", "variant"]

    def get_queryset(self):
        qs = Inventory.objects.select_related("variant__product", "warehouse").order_by("variant__product__name", "id")
        q = self.request.query_params.get("q")
        if q:
            qs = qs.filter(Q(variant__sku__icontains=q) | Q(variant__product__name__icontains=q))
        if self.request.query_params.get("low") == "1":
            qs = qs.filter(quantity__lte=F("reserved_quantity") + settings.LOW_STOCK_THRESHOLD)
        return qs

    @action(detail=False, methods=["post"])
    def movement(self, request):
        """Receipt / write-off / adjustment / stocktake. Writing requires inventory write permission."""
        s = S.StockActionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        inv = inv_service.adjust(d["variant"], d["warehouse"], d["type"], d["quantity"], request.user, d.get("note", ""))
        audit(request.user, "inventory." + d["type"], "Inventory", inv.pk, None, {"qty": d["quantity"]}, request)
        return Response(S.InventoryRowSerializer(inv).data, status=201)

    @action(detail=False, methods=["get"])
    def movements(self, request):
        qs = InventoryMovement.objects.select_related("variant", "staff")
        if request.query_params.get("variant"):
            qs = qs.filter(variant_id=request.query_params["variant"])
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(S.MovementSerializer(page, many=True).data)


class OrderAdmin(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsStaff]
    perm_module = "orders"
    filterset_fields = ["status", "payment_status", "payment_method", "delivery_type"]

    def get_serializer_class(self):
        return S.AdminOrderSerializer if self.action == "retrieve" else S.AdminOrderListSerializer

    def get_queryset(self):
        qs = Order.objects.select_related("user", "branch").prefetch_related("items", "history__staff")
        p = self.request.query_params
        if p.get("q"):
            qs = qs.filter(Q(order_number__icontains=p["q"]) | Q(contact_name__icontains=p["q"])
                           | Q(contact_phone__icontains=p["q"]))
        if p.get("date_from"):
            qs = qs.filter(created_at__date__gte=p["date_from"])
        if p.get("date_to"):
            qs = qs.filter(created_at__date__lte=p["date_to"])
        return qs

    @action(detail=True, methods=["patch", "post"])
    def status(self, request, pk=None):
        new = request.data.get("status")
        if new not in Order.STATUSES:
            raise ApiError("validation_error", "Unknown status")
        o = services.change_status(int(pk), new, request.user, request.data.get("note", ""), request)
        return Response(S.AdminOrderSerializer(o).data)

    @action(detail=True, methods=["post"], url_path="cash-received")
    def cash_received(self, request, pk=None):
        o = generics.get_object_or_404(Order, pk=pk)
        if o.payment_method != "cash":
            raise ApiError("not_cash", "Not a cash order")
        o = services.mark_paid(o.pk, request.user, cash=True, request=request)
        return Response(S.AdminOrderSerializer(o).data)

    @action(detail=True, methods=["post"])
    def refund(self, request, pk=None):
        amount = request.data.get("amount")
        if amount is None:
            raise ApiError("validation_error", "amount required")
        o = services.refund(int(pk), amount, request.user, request)
        return Response(S.AdminOrderSerializer(o).data)

    @action(detail=True, methods=["post"])
    def note(self, request, pk=None):
        o = generics.get_object_or_404(Order, pk=pk)
        o.internal_note = request.data.get("note", "")[:2000]
        o.save(update_fields=["internal_note"])
        audit(request.user, "order.note", "Order", o.pk, request=request)
        return Response(S.AdminOrderSerializer(o).data)

    @action(detail=False, methods=["get"])
    def export(self, request):
        import csv
        from django.http import HttpResponse
        resp = HttpResponse(content_type="text/csv; charset=utf-8")
        resp["Content-Disposition"] = 'attachment; filename="orders.csv"'
        w = csv.writer(resp)
        w.writerow(["order_number", "created_at", "status", "payment_status", "payment_method", "delivery_type",
                    "customer", "phone", "subtotal", "discount", "delivery_fee", "total"])
        for o in self.filter_queryset(self.get_queryset())[:5000]:
            safe = lambda v: ("'" + str(v)) if str(v)[:1] in "=+-@" else v  # CSV formula-injection guard
            w.writerow([o.order_number, o.created_at.isoformat(), o.status, o.payment_status, o.payment_method,
                        o.delivery_type, safe(o.contact_name), safe(o.contact_phone), o.subtotal, o.discount_total,
                        o.delivery_fee, o.total])
        return resp


class CustomerAdmin(generics.ListAPIView):
    permission_classes = [IsStaff]
    perm_module = "customers"
    serializer_class = S.UserSerializer

    def get_queryset(self):
        return User.objects.filter(telegram_id__isnull=False).order_by("-date_joined")

    def list(self, request, *a, **kw):
        qs = self.get_queryset()
        q = request.query_params.get("q")
        if q:
            qs = qs.filter(Q(first_name__icontains=q) | Q(phone__icontains=q) | Q(telegram_username__icontains=q))
        paid = ~Q(orders__status__in=["CANCELLED"])
        qs = qs.annotate(orders_count=Count("orders", filter=paid, distinct=True),
                         spent=Sum("orders__total", filter=paid & Q(orders__payment_status="PAID")))
        seg = request.query_params.get("segment")
        if seg == "new":
            qs = qs.filter(orders_count=0)
        elif seg == "active":
            qs = qs.filter(orders_count=1)
        elif seg == "repeat":
            qs = qs.filter(orders_count__gte=2)
        page = self.paginate_queryset(qs)
        data = S.UserSerializer(page, many=True).data
        for row, u in zip(data, page):
            row["orders_count"], row["spent"] = u.orders_count, u.spent or 0
            row["segment"] = "new" if u.orders_count == 0 else ("active" if u.orders_count == 1 else "repeat")
            row["joined"] = u.date_joined
        return self.get_paginated_response(data)


class PromoAdmin(AuditedViewSet):
    perm_module = "marketing"
    serializer_class = S.PromoSerializer
    queryset = PromoCode.objects.all().order_by("-id")


class BannerAdmin(AuditedViewSet):
    perm_module = "marketing"
    serializer_class = S.BannerSerializer
    queryset = Banner.objects.all()
    pagination_class = None


class BranchAdmin(AuditedViewSet):
    perm_module = "delivery"
    serializer_class = S.BranchSerializer
    queryset = Branch.objects.all()
    pagination_class = None


class TariffAdmin(AuditedViewSet):
    perm_module = "delivery"
    serializer_class = S.TariffSerializer
    queryset = DeliveryTariff.objects.all()
    pagination_class = None


class StaffAdmin(AuditedViewSet):
    perm_module = "staff"
    serializer_class = S.StaffSerializer
    queryset = User.objects.filter(staff_profile__isnull=False).select_related("staff_profile")

    def perform_destroy(self, o):
        if o.pk == self.request.user.pk:
            raise ApiError("self_delete", "You cannot deactivate yourself", 409)
        o.is_active = False
        o.save(update_fields=["is_active"])
        audit(self.request.user, "staff.deactivate", "User", o.pk, request=self.request)


class AuditAdmin(generics.ListAPIView):
    permission_classes = [IsStaff]
    perm_module = "audit"
    serializer_class = S.AuditSerializer
    queryset = AuditLog.objects.select_related("actor")


class AnalyticsView(APIView):
    permission_classes = [IsStaff]
    perm_module = "analytics"

    def get(self, request):
        days = min(int(request.query_params.get("days", 30) or 30), 365)
        now = timezone.now()
        since = now - timedelta(days=days)
        orders = Order.objects.filter(created_at__gte=since)
        live = orders.exclude(status="CANCELLED")
        paid = live.filter(payment_status__in=["PAID", "PARTIALLY_REFUNDED"])
        money = lambda qs: qs.aggregate(s=Sum("total"))["s"] or 0
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        by_day = (paid.annotate(d=TruncDate("created_at")).values("d")
                  .annotate(revenue=Sum("total"), orders=Count("id")).order_by("d"))
        from apps.orders.models import OrderItem
        top = (OrderItem.objects.filter(order__in=paid).values("product_snapshot")
               .annotate(qty=Sum("quantity"), revenue=Sum(F("unit_price") * F("quantity"), output_field=DecimalField()))
               .order_by("-qty")[:5])
        low = Inventory.objects.filter(quantity__lte=F("reserved_quantity") + settings.LOW_STOCK_THRESHOLD,
                                       variant__is_active=True, variant__product__status="active").select_related(
            "variant__product", "warehouse")[:10]
        status_counts = dict(orders.values_list("status").annotate(c=Count("id")))
        return Response({
            "days": days,
            "orders_today": Order.objects.filter(created_at__gte=today).count(),
            "revenue_today": money(Order.objects.filter(created_at__gte=today, payment_status="PAID")),
            "orders_total": live.count(),
            "revenue": money(paid),
            "avg_order_value": paid.aggregate(a=Avg("total"))["a"] or 0,
            "pending_payment": live.filter(payment_status__in=["PENDING", "PROCESSING"]).count(),
            "cancelled": orders.filter(status="CANCELLED").count(),
            "returned": orders.filter(status="RETURNED").count(),
            "customers_new": User.objects.filter(telegram_id__isnull=False, date_joined__gte=since).count(),
            "status_counts": status_counts,
            "by_day": [{"date": r["d"].isoformat(), "revenue": r["revenue"], "orders": r["orders"]} for r in by_day],
            "top_products": list(top),
            "low_stock": [{"sku": i.variant.sku, "product": i.variant.product.name, "color": i.variant.color,
                           "size": i.variant.size, "warehouse": i.warehouse.code, "available": i.available}
                          for i in low],
        })


class ReviewAdmin(AuditedViewSet):
    perm_module = "marketing"
    serializer_class = S.AdminReviewSerializer
    queryset = Review.objects.select_related("product").all()
    http_method_names = ["get", "patch", "delete", "head", "options"]


class ContactAdmin(AuditedViewSet):
    perm_module = "marketing"
    serializer_class = S.ContactMessageSerializer
    queryset = ContactMessage.objects.all()
    http_method_names = ["get", "patch", "delete", "head", "options"]


class SiteSettingsAdmin(APIView):
    """Singleton: GET / PATCH the storefront contact details and social links."""
    permission_classes = [IsStaff]
    perm_module = "marketing"

    def get(self, request):
        return Response(S.SiteSettingsSerializer(SiteSettings.load()).data)

    def patch(self, request):
        obj = SiteSettings.load()
        before = S.SiteSettingsSerializer(obj).data
        s = S.SiteSettingsSerializer(obj, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        audit(request.user, "update", "SiteSettings", obj.pk, dict(before), dict(s.data), request)
        return Response(s.data)


class InfoPageAdmin(AuditedViewSet):
    perm_module = "marketing"
    serializer_class = S.InfoPageSerializer
    queryset = InfoPage.objects.all()
    pagination_class = None


class SubscriberAdmin(AuditedViewSet):
    perm_module = "marketing"
    serializer_class = S.SubscriberSerializer
    queryset = NewsletterSubscriber.objects.all()
    http_method_names = ["get", "delete", "head", "options"]
