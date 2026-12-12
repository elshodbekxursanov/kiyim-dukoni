from django.db import models


class Category(models.Model):
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE, related_name="children")
    name_uz = models.CharField(max_length=120)
    name_ru = models.CharField(max_length=120)
    name_en = models.CharField(max_length=120, blank=True)
    slug = models.SlugField(unique=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "id"]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.slug


class Brand(models.Model):
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    logo = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class Product(models.Model):
    STATUS = [("draft", "Draft"), ("active", "Active"), ("archived", "Archived")]
    GENDER = [("men", "Men"), ("women", "Women"), ("unisex", "Unisex")]
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    brand = models.ForeignKey(Brand, null=True, blank=True, on_delete=models.SET_NULL, related_name="products")
    name = models.CharField(max_length=200)
    slug = models.SlugField(unique=True, max_length=220)
    sku = models.CharField(max_length=60, unique=True)
    description = models.TextField(blank=True)
    # translations (empty => fall back to the Uzbek default above)
    name_ru = models.CharField(max_length=200, blank=True)
    name_en = models.CharField(max_length=200, blank=True)
    description_ru = models.TextField(blank=True)
    description_en = models.TextField(blank=True)
    material_ru = models.CharField(max_length=200, blank=True)
    material_en = models.CharField(max_length=200, blank=True)
    care_ru = models.CharField(max_length=255, blank=True)
    care_en = models.CharField(max_length=255, blank=True)
    base_price = models.DecimalField(max_digits=14, decimal_places=0)
    old_price = models.DecimalField(max_digits=14, decimal_places=0, null=True, blank=True)
    status = models.CharField(max_length=10, choices=STATUS, default="active", db_index=True)
    gender_group = models.CharField(max_length=10, choices=GENDER, default="unisex", db_index=True)
    season = models.CharField(max_length=30, blank=True)
    material = models.CharField(max_length=200, blank=True)
    care = models.CharField(max_length=255, blank=True)
    size_chart = models.TextField(blank=True)
    tags = models.CharField(max_length=255, blank=True)
    is_new = models.BooleanField(default=False)
    is_bestseller = models.BooleanField(default=False)
    is_featured = models.BooleanField(default=False)
    sold_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.CheckConstraint(condition=models.Q(base_price__gte=0), name="product_price_gte0")]

    def __str__(self):
        return self.name


class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    url = models.CharField(max_length=500)
    alt = models.CharField(max_length=200, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_primary = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_primary", "sort_order", "id"]


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
    sku = models.CharField(max_length=80, unique=True)
    color = models.CharField(max_length=40)
    color_hex = models.CharField(max_length=7, blank=True)
    size = models.CharField(max_length=20)
    barcode = models.CharField(max_length=40, blank=True)
    weight_g = models.PositiveIntegerField(null=True, blank=True)
    price_override = models.DecimalField(max_digits=14, decimal_places=0, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["product", "color", "size"], name="uniq_variant_combo")]

    @property
    def price(self):
        return self.price_override if self.price_override is not None else self.product.base_price
