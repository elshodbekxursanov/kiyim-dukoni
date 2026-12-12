from django.conf import settings
from django.db import models


class Warehouse(models.Model):
    branch = models.ForeignKey("delivery.Branch", null=True, blank=True, on_delete=models.SET_NULL)
    name = models.CharField(max_length=120)
    code = models.CharField(max_length=20, unique=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.code


class Inventory(models.Model):
    variant = models.ForeignKey("catalog.ProductVariant", on_delete=models.CASCADE, related_name="inventory")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.CASCADE, related_name="inventory")
    quantity = models.IntegerField(default=0)
    reserved_quantity = models.IntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["variant", "warehouse"], name="uniq_inventory"),
            models.CheckConstraint(condition=models.Q(quantity__gte=0), name="inv_qty_gte0"),
            models.CheckConstraint(condition=models.Q(reserved_quantity__gte=0), name="inv_reserved_gte0"),
            models.CheckConstraint(condition=models.Q(reserved_quantity__lte=models.F("quantity")),
                                   name="inv_reserved_lte_qty"),
        ]

    @property
    def available(self):
        return self.quantity - self.reserved_quantity


class InventoryMovement(models.Model):
    TYPES = [("IN", "Receipt"), ("OUT", "Write-off"), ("ADJUST", "Adjustment"), ("RESERVE", "Reserve"),
             ("RELEASE", "Release reserve"), ("SALE", "Sale"), ("RETURN", "Return"), ("COUNT", "Stocktake")]
    variant = models.ForeignKey("catalog.ProductVariant", on_delete=models.CASCADE, related_name="movements")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.CASCADE)
    type = models.CharField(max_length=10, choices=TYPES)
    quantity = models.IntegerField()
    reference = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=255, blank=True)
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
