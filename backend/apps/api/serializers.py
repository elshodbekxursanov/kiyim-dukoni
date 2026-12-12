from django.db import transaction
from rest_framework import serializers

from apps.accounts.models import Address, StaffProfile, User
from apps.audit.models import AuditLog
from apps.feedback.models import ContactMessage, InfoPage, NewsletterSubscriber, Review, SiteSettings
from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant
from apps.delivery.models import Branch, DeliveryTariff
from apps.inventory.models import Inventory, InventoryMovement, Warehouse
from apps.orders.models import Order, OrderItem, OrderStatusHistory
from apps.promotions.models import Banner, PromoCode


# ---------- customer ----------
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "telegram_id", "telegram_username", "first_name", "last_name", "phone", "language",
                  "marketing_opt_in"]
        read_only_fields = ["id", "telegram_id", "telegram_username"]

    def validate_phone(self, v):
        v = v.strip()
        digits = "".join(c for c in v if c.isdigit())
        if v and not (9 <= len(digits) <= 15):
            raise serializers.ValidationError("Invalid phone number")
        return v


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = ["id", "title", "region", "city", "street", "house", "apartment", "comment", "lat", "lng"]
        extra_kwargs = {"lat": {"min_value": -90, "max_value": 90}, "lng": {"min_value": -180, "max_value": 180}}


class CategorySerializer(serializers.ModelSerializer):
    children = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "parent", "name_uz", "name_ru", "name_en", "slug", "sort_order", "is_active", "children"]

    def get_children(self, obj):
        kids = [c for c in obj.children.all() if c.is_active]
        return CategorySerializer(kids, many=True).data


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ["id", "name", "slug", "logo", "is_active"]


class BannerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Banner
        fields = ["id", "title", "subtitle", "image", "link_type", "link_value", "sort_order",
                  "starts_at", "ends_at", "is_active"]


class ImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ["id", "url", "alt", "sort_order", "is_primary"]


def variant_available(v):
    return sum(i.available for i in v.inventory.all() if i.warehouse.is_active)


class VariantSerializer(serializers.ModelSerializer):
    price = serializers.DecimalField(max_digits=14, decimal_places=0, read_only=True)
    available = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = ["id", "sku", "color", "color_hex", "size", "barcode", "price", "available", "is_active"]

    def get_available(self, obj):
        return variant_available(obj)


def request_lang(request):
    """uz (default) | ru | en, from ?lang= or Accept-Language."""
    if request is None:
        return "uz"
    raw = request.query_params.get("lang") or request.headers.get("Accept-Language", "")
    code = raw.strip().lower()[:2]
    return code if code in ("ru", "en") else "uz"


class ProductListSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    brand_name = serializers.CharField(source="brand.name", default="", read_only=True)
    colors = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()
    discount_percent = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()
    category_name = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = ["id", "name", "category_name", "slug", "sku", "base_price", "old_price", "discount_percent", "gender_group",
                  "category", "brand", "brand_name", "image", "colors", "in_stock", "is_new", "is_bestseller",
                  "is_featured", "rating", "reviews_count"]

    def to_representation(self, o):
        data = super().to_representation(o)
        lang = request_lang(self.context.get("request"))
        if lang != "uz":  # translated text when present, else the Uzbek default
            data["name"] = getattr(o, "name_" + lang) or data["name"]
            for f in ("description", "material", "care"):
                if f in data:
                    data[f] = getattr(o, f + "_" + lang) or data[f]
        return data

    def get_category_name(self, o):
        lang = request_lang(self.context.get("request"))
        c = o.category
        return (getattr(c, "name_" + lang, "") if lang != "uz" else c.name_uz) or c.name_uz

    def _approved(self, o):
        return [r.rating for r in o.reviews.all() if r.is_approved]

    def get_rating(self, o):
        r = self._approved(o)
        return round(sum(r) / len(r), 1) if r else 0

    def get_reviews_count(self, o):
        return len(self._approved(o))

    def get_image(self, o):
        imgs = list(o.images.all())
        return imgs[0].url if imgs else ""

    def get_colors(self, o):
        seen, out = set(), []
        for v in o.variants.all():
            if v.is_active and v.color not in seen:
                seen.add(v.color)
                out.append({"name": v.color, "hex": v.color_hex})
        return out

    def get_in_stock(self, o):
        return any(variant_available(v) > 0 for v in o.variants.all() if v.is_active)

    def get_discount_percent(self, o):
        if o.old_price and o.old_price > o.base_price:
            return int(round((o.old_price - o.base_price) * 100 / o.old_price))
        return 0


class ProductDetailSerializer(ProductListSerializer):
    images = ImageSerializer(many=True, read_only=True)
    variants = serializers.SerializerMethodField()
    category_slug = serializers.CharField(source="category.slug", read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + [
            "description", "season", "material", "care", "size_chart", "tags", "images", "variants",
            "category_slug"]

    def get_variants(self, o):
        return VariantSerializer([v for v in o.variants.all() if v.is_active], many=True).data


class CartItemOut(serializers.Serializer):
    id = serializers.IntegerField()
    quantity = serializers.IntegerField()


class OrderItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=14, decimal_places=0, read_only=True)

    class Meta:
        model = OrderItem
        fields = ["id", "variant", "product_snapshot", "sku_snapshot", "color_snapshot", "size_snapshot",
                  "image_snapshot", "unit_price", "quantity", "line_total"]


class HistorySerializer(serializers.ModelSerializer):
    staff_name = serializers.SerializerMethodField()

    class Meta:
        model = OrderStatusHistory
        fields = ["old_status", "new_status", "note", "created_at", "staff_name"]

    def get_staff_name(self, o):
        return o.staff.display_name() if o.staff else ""


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    history = serializers.SerializerMethodField()
    branch_name = serializers.CharField(source="branch.name", default="", read_only=True)
    branch_address = serializers.CharField(source="branch.address", default="", read_only=True)

    class Meta:
        model = Order
        fields = ["id", "order_number", "status", "payment_status", "payment_method", "delivery_type",
                  "contact_name", "contact_phone", "address_snapshot", "branch", "branch_name", "branch_address",
                  "customer_comment", "subtotal", "discount_total", "delivery_fee", "total", "promo_code",
                  "refunded_total", "created_at", "items", "history"]

    def get_history(self, o):
        return HistorySerializer(o.history.all(), many=True).data


class OrderCreateSerializer(serializers.Serializer):
    delivery_type = serializers.ChoiceField(choices=["COURIER", "PICKUP"])
    payment_method = serializers.ChoiceField(choices=["cash", "click", "payme"])
    contact_name = serializers.CharField(max_length=120)
    contact_phone = serializers.CharField(max_length=20)
    address_id = serializers.IntegerField(required=False, allow_null=True)
    branch_id = serializers.IntegerField(required=False, allow_null=True)
    promo_code = serializers.CharField(required=False, allow_blank=True, max_length=40)
    comment = serializers.CharField(required=False, allow_blank=True, max_length=500)

    def validate_contact_phone(self, v):
        if not (9 <= len("".join(c for c in v if c.isdigit())) <= 15):
            raise serializers.ValidationError("Invalid phone number")
        return v


class BranchSerializer(serializers.ModelSerializer):
    class Meta:
        model = Branch
        fields = ["id", "name", "address", "phone", "is_active"]


class TariffSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryTariff
        fields = ["id", "name", "region", "fee", "free_from", "eta_text", "is_active"]


# ---------- admin ----------
def _create_variant(product, data):
    qty = data.pop("initial_stock", 0) or 0
    v = ProductVariant.objects.create(product=product, **data)
    wh = Warehouse.objects.filter(is_active=True).order_by("id").first()
    if qty and wh:
        Inventory.objects.create(variant=v, warehouse=wh, quantity=qty)
        InventoryMovement.objects.create(variant=v, warehouse=wh, type="IN", quantity=qty, note="Initial stock")
    return v


class AdminVariantSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)
    stock = serializers.SerializerMethodField()
    price = serializers.DecimalField(max_digits=14, decimal_places=0, read_only=True)
    # write-only: stock for a NEW variant, put into the first active warehouse (later changes: Inventory section)
    initial_stock = serializers.IntegerField(write_only=True, required=False, min_value=0, max_value=100000)

    class Meta:
        model = ProductVariant
        fields = ["id", "sku", "color", "color_hex", "size", "barcode", "weight_g", "price_override", "price",
                  "is_active", "stock", "initial_stock"]
        extra_kwargs = {"sku": {"validators": []}}  # uniqueness enforced in create/update (nested update)

    def get_stock(self, o):
        return sum(i.quantity for i in o.inventory.all())


class AdminProductSerializer(serializers.ModelSerializer):
    variants = AdminVariantSerializer(many=True, required=False)
    images = ImageSerializer(many=True, required=False)
    category_name = serializers.CharField(source="category.name_uz", read_only=True)
    category_names = serializers.SerializerMethodField()
    brand_name = serializers.CharField(source="brand.name", default="", read_only=True)

    def get_category_names(self, o):
        c = o.category
        return {"uz": c.name_uz, "ru": c.name_ru or c.name_uz, "en": c.name_en or c.name_uz}

    class Meta:
        model = Product
        fields = ["id", "category_names", "name", "name_ru", "name_en", "description_ru", "description_en", "material_ru", "material_en", "care_ru", "care_en", "slug", "sku", "description", "base_price", "old_price", "status",
                  "gender_group", "season", "material", "care", "size_chart", "tags", "category", "category_name",
                  "brand", "brand_name", "is_new", "is_bestseller", "is_featured", "sold_count", "variants",
                  "images", "created_at"]
        read_only_fields = ["sold_count", "created_at"]

    def create(self, validated):
        return self._guard(self._create, validated)

    def update(self, inst, validated):
        return self._guard(self._update, inst, validated)

    @staticmethod
    def _guard(fn, *a):
        from django.db import IntegrityError
        try:
            with transaction.atomic():
                return fn(*a)
        except IntegrityError:
            raise serializers.ValidationError({"variants": "Duplicate SKU or color/size combination"})

    def _create(self, validated):
        variants = validated.pop("variants", [])
        images = validated.pop("images", [])
        p = Product.objects.create(**validated)
        for v in variants:
            v.pop("id", None)
            _create_variant(p, v)
        for n, im in enumerate(images):
            ProductImage.objects.create(product=p, **{**im, "sort_order": im.get("sort_order", n)})
        return p

    def _update(self, inst, validated):
        variants = validated.pop("variants", None)
        images = validated.pop("images", None)
        for k, v in validated.items():
            setattr(inst, k, v)
        inst.save()
        if variants is not None:
            keep = []
            for v in variants:
                vid = v.pop("id", None)
                if vid:
                    obj = inst.variants.filter(pk=vid).first()
                    if obj:
                        v.pop("initial_stock", None)
                        for k, val in v.items():
                            setattr(obj, k, val)
                        obj.save()
                        keep.append(obj.pk)
                        continue
                keep.append(_create_variant(inst, v).pk)
            # variants referenced by orders/inventory are deactivated rather than deleted
            for old in inst.variants.exclude(pk__in=keep):
                old.is_active = False
                old.save(update_fields=["is_active"])
        if images is not None:
            inst.images.all().delete()
            for n, im in enumerate(images):
                im.pop("id", None)
                ProductImage.objects.create(product=inst, **{**im, "sort_order": im.get("sort_order", n)})
        return inst


class WarehouseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Warehouse
        fields = ["id", "branch", "name", "code", "is_active"]


class InventoryRowSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(source="variant.sku", read_only=True)
    product = serializers.CharField(source="variant.product.name", read_only=True)
    color = serializers.CharField(source="variant.color", read_only=True)
    size = serializers.CharField(source="variant.size", read_only=True)
    warehouse_code = serializers.CharField(source="warehouse.code", read_only=True)
    available = serializers.IntegerField(read_only=True)

    class Meta:
        model = Inventory
        fields = ["id", "variant", "sku", "product", "color", "size", "warehouse", "warehouse_code", "quantity",
                  "reserved_quantity", "available"]


class MovementSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(source="variant.sku", read_only=True)
    staff_name = serializers.SerializerMethodField()

    class Meta:
        model = InventoryMovement
        fields = ["id", "variant", "sku", "warehouse", "type", "quantity", "reference", "note", "staff_name",
                  "created_at"]

    def get_staff_name(self, o):
        return o.staff.display_name() if o.staff else ""


class StockActionSerializer(serializers.Serializer):
    variant = serializers.IntegerField()
    warehouse = serializers.IntegerField()
    type = serializers.ChoiceField(choices=["IN", "OUT", "ADJUST", "COUNT"])
    quantity = serializers.IntegerField()
    note = serializers.CharField(required=False, allow_blank=True, max_length=255)


class AdminOrderListSerializer(serializers.ModelSerializer):
    customer = serializers.SerializerMethodField()
    items_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ["id", "order_number", "status", "payment_status", "payment_method", "delivery_type", "customer",
                  "contact_phone", "total", "items_count", "created_at"]

    def get_customer(self, o):
        return o.contact_name

    def get_items_count(self, o):
        return sum(i.quantity for i in o.items.all())


class AdminOrderSerializer(OrderSerializer):
    customer = UserSerializer(source="user", read_only=True)

    class Meta(OrderSerializer.Meta):
        fields = OrderSerializer.Meta.fields + ["internal_note", "customer", "cash_received_at"]


class PromoSerializer(serializers.ModelSerializer):
    used = serializers.SerializerMethodField()

    class Meta:
        model = PromoCode
        fields = ["id", "code", "discount_type", "value", "starts_at", "ends_at", "usage_limit", "per_user_limit",
                  "min_order_total", "categories", "is_active", "used"]

    def get_used(self, o):
        return o.redemptions.count()


class StaffSerializer(serializers.ModelSerializer):
    role = serializers.ChoiceField(choices=[r for r, _ in StaffProfile.ROLES], write_only=True, required=False)
    role_name = serializers.SerializerMethodField()
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = User
        fields = ["id", "username", "first_name", "last_name", "password", "role", "role_name", "is_active"]

    def get_role_name(self, o):
        p = getattr(o, "staff_profile", None)
        return p.role if p else None

    @transaction.atomic
    def create(self, v):
        role, pw = v.pop("role", "operator"), v.pop("password", None)
        if not pw:
            raise serializers.ValidationError({"password": "required"})
        u = User(**v)
        u.set_password(pw)
        u.save()
        StaffProfile.objects.create(user=u, role=role)
        return u

    @transaction.atomic
    def update(self, inst, v):
        role, pw = v.pop("role", None), v.pop("password", None)
        for k, val in v.items():
            setattr(inst, k, val)
        if pw:
            inst.set_password(pw)
        inst.save()
        if role:
            StaffProfile.objects.update_or_create(user=inst, defaults={"role": role})
        return inst


class AuditSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = ["id", "actor_name", "action", "object_type", "object_id", "before", "after", "ip", "created_at"]

    def get_actor_name(self, o):
        return o.actor.username if o.actor else ""


class ReviewSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(max_length=80, required=False, allow_blank=True)

    class Meta:
        model = Review
        fields = ["id", "product", "author_name", "rating", "title", "comment", "created_at", "is_approved"]
        read_only_fields = ["id", "product", "created_at", "is_approved"]

    def validate_rating(self, v):
        if not 1 <= v <= 5:
            raise serializers.ValidationError("Rating must be 1..5")
        return v


class AdminReviewSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = Review
        fields = ["id", "product", "product_name", "author_name", "rating", "title", "comment", "is_approved",
                  "created_at"]
        read_only_fields = ["product", "author_name", "rating", "title", "comment", "created_at"]


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ["id", "name", "email", "phone", "message", "is_processed", "created_at"]
        read_only_fields = ["id", "is_processed", "created_at"]


class SubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ["id", "email", "created_at"]


class SiteSettingsSerializer(serializers.ModelSerializer):
    """Admin: all fields. Public view localizes the address (see PublicSiteSettings)."""
    class Meta:
        model = SiteSettings
        exclude = ["id"]


class InfoPageSerializer(serializers.ModelSerializer):
    class Meta:
        model = InfoPage
        fields = ["id", "slug", "title_uz", "title_ru", "title_en", "body_uz", "body_ru", "body_en", "sort_order", "is_active"]
