from django.conf import settings
from django.db import models


class Order(models.Model):
    STATUSES = ["NEW", "CONFIRMED", "PREPARING", "READY", "IN_DELIVERY", "DELIVERED", "COMPLETED",
                "CANCELLED", "RETURNED"]
    PAYMENT_STATUSES = ["PENDING", "PROCESSING", "PAID", "FAILED", "CANCELLED", "REFUNDED", "PARTIALLY_REFUNDED"]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    order_number = models.CharField(max_length=30, unique=True)
    status = models.CharField(max_length=15, choices=[(s, s) for s in STATUSES], default="NEW", db_index=True)
    payment_status = models.CharField(max_length=20, choices=[(s, s) for s in PAYMENT_STATUSES], default="PENDING")
    payment_method = models.CharField(max_length=10, choices=[("cash", "Cash"), ("click", "Click"), ("payme", "Payme")])
    delivery_type = models.CharField(max_length=10, choices=[("COURIER", "Courier"), ("PICKUP", "Pickup")])
    contact_name = models.CharField(max_length=120)
    contact_phone = models.CharField(max_length=20)
    address_snapshot = models.JSONField(default=dict, blank=True)
    branch = models.ForeignKey("delivery.Branch", null=True, blank=True, on_delete=models.SET_NULL)
    customer_comment = models.CharField(max_length=500, blank=True)
    internal_note = models.TextField(blank=True)
    subtotal = models.DecimalField(max_digits=14, decimal_places=0)
    discount_total = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    delivery_fee = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    total = models.DecimalField(max_digits=14, decimal_places=0)
    promo_code = models.CharField(max_length=40, blank=True)
    refunded_total = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    stock_committed = models.BooleanField(default=False)
    stock_released = models.BooleanField(default=False)
    cash_received_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                         on_delete=models.SET_NULL, related_name="+")
    cash_received_at = models.DateTimeField(null=True, blank=True)
    idempotency_key = models.CharField(max_length=80, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["user", "idempotency_key"], name="uniq_order_idem"),
            models.CheckConstraint(condition=models.Q(total__gte=0), name="order_total_gte0"),
        ]


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    variant = models.ForeignKey("catalog.ProductVariant", null=True, on_delete=models.SET_NULL)
    warehouse = models.ForeignKey("inventory.Warehouse", null=True, on_delete=models.SET_NULL)
    product_snapshot = models.CharField(max_length=200)
    sku_snapshot = models.CharField(max_length=80)
    color_snapshot = models.CharField(max_length=40)
    size_snapshot = models.CharField(max_length=20)
    image_snapshot = models.CharField(max_length=500, blank=True)
    unit_price = models.DecimalField(max_digits=14, decimal_places=0)
    quantity = models.PositiveIntegerField()

    @property
    def line_total(self):
        return self.unit_price * self.quantity


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="history")
    old_status = models.CharField(max_length=15, blank=True)
    new_status = models.CharField(max_length=15)
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]
