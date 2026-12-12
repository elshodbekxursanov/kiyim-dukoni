from django.db import models


class Branch(models.Model):
    name = models.CharField(max_length=120)
    address = models.CharField(max_length=255)
    phone = models.CharField(max_length=30, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class DeliveryTariff(models.Model):
    name = models.CharField(max_length=80)
    region = models.CharField(max_length=80, blank=True, help_text="City/region this tariff applies to; blank = default")
    fee = models.DecimalField(max_digits=12, decimal_places=0)
    free_from = models.DecimalField(max_digits=14, decimal_places=0, null=True, blank=True)
    eta_text = models.CharField(max_length=80, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class Delivery(models.Model):
    STATUS = [("pending", "Pending"), ("in_delivery", "In delivery"), ("delivered", "Delivered"),
              ("ready_for_pickup", "Ready for pickup"), ("picked_up", "Picked up")]
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="delivery")
    branch = models.ForeignKey(Branch, null=True, blank=True, on_delete=models.SET_NULL)
    address_snapshot = models.JSONField(default=dict, blank=True)
    fee = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    status = models.CharField(max_length=20, choices=STATUS, default="pending")
    courier_note = models.CharField(max_length=255, blank=True)
