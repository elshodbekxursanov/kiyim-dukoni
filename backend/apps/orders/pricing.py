"""Server-side price calculation. Client-sent prices are never trusted."""
from decimal import Decimal

from apps.api.errors import ApiError
from apps.delivery.models import DeliveryTariff
from apps.promotions import service as promo_service


def delivery_fee(delivery_type, subtotal, region=""):
    if delivery_type == "PICKUP":
        return Decimal(0), None
    tariffs = DeliveryTariff.objects.filter(is_active=True)
    t = tariffs.filter(region__iexact=region).first() if region else None
    t = t or tariffs.filter(region="").first() or tariffs.first()
    if not t:
        return Decimal(0), None
    if t.free_from is not None and subtotal >= t.free_from:
        return Decimal(0), t
    return t.fee, t


def quote(user, items, promo_code="", delivery_type="COURIER", region=""):
    """items: iterable of CartItem (with variant+product loaded)."""
    lines = [(i.variant.product.category_id, i.variant.price * i.quantity) for i in items]
    subtotal = sum((t for _, t in lines), Decimal(0))
    discount, promo = Decimal(0), None
    if promo_code:
        promo, discount = promo_service.evaluate(promo_code, user, lines)
    fee, tariff = delivery_fee(delivery_type, subtotal - discount, region)
    total = subtotal - discount + fee
    if total < 0:
        raise ApiError("bad_total", "Invalid total")
    return {"subtotal": subtotal, "discount_total": Decimal(discount), "delivery_fee": fee, "total": total,
            "promo": promo, "tariff": tariff}
