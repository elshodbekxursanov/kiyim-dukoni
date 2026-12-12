from django.conf import settings
from django.db import models


class PromoCode(models.Model):
    code = models.CharField(max_length=40, unique=True)
    discount_type = models.CharField(max_length=10, choices=[("percent", "Percent"), ("fixed", "Fixed")])
    value = models.DecimalField(max_digits=12, decimal_places=0)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    usage_limit = models.PositiveIntegerField(null=True, blank=True)
    per_user_limit = models.PositiveIntegerField(default=1)
    min_order_total = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    categories = models.ManyToManyField("catalog.Category", blank=True)
    is_active = models.BooleanField(default=True)

    def save(self, *a, **kw):
        self.code = self.code.strip().upper()
        super().save(*a, **kw)


class PromoRedemption(models.Model):
    promo_code = models.ForeignKey(PromoCode, on_delete=models.CASCADE, related_name="redemptions")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="promo_redemption")
    created_at = models.DateTimeField(auto_now_add=True)


class Banner(models.Model):
    title = models.CharField(max_length=120)
    subtitle = models.CharField(max_length=200, blank=True)
    image = models.CharField(max_length=500, blank=True)
    link_type = models.CharField(max_length=20, default="none",
                                 choices=[("none", "None"), ("category", "Category"), ("product", "Product")])
    link_value = models.CharField(max_length=120, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "id"]
