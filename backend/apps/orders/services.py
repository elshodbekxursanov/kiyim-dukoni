import uuid
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.api.errors import ApiError
from apps.audit.service import log as audit
from apps.cart.models import Cart
from apps.delivery.models import Branch, Delivery
from apps.inventory import service as inv
from apps.notifications.service import notify
from apps.payments.models import Payment
from apps.promotions.models import PromoRedemption

from . import pricing
from .models import Order, OrderItem, OrderStatusHistory
from .state import can_transition


@transaction.atomic
def create_order(user, data, idem_key=None):
    """Create an order from the user's server-side cart. Idempotent per (user, key)."""
    if idem_key:
        existing = Order.objects.filter(user=user, idempotency_key=idem_key).first()
        if existing:
            return existing, False
    cart = Cart.objects.select_for_update().filter(user=user).first()
    items = list(cart.items.select_related("variant__product").order_by("id")) if cart else []
    if not items:
        raise ApiError("cart_empty", "Cart is empty")
    for i in items:
        v = i.variant
        if not v.is_active or v.product.status != "active":
            raise ApiError("variant_unavailable", f"{v.product.name} is no longer available", 409)

    dtype = data["delivery_type"]
    branch, address = None, {}
    if dtype == "PICKUP":
        branch = Branch.objects.filter(pk=data.get("branch_id"), is_active=True).first()
        if not branch:
            raise ApiError("branch_required", "Pickup branch is required", 400, {"branch_id": ["required"]})
    else:
        addr = user.addresses.filter(pk=data.get("address_id")).first()
        if not addr:
            raise ApiError("address_required", "Delivery address is required", 400, {"address_id": ["required"]})
        address = addr.snapshot()

    q = pricing.quote(user, items, data.get("promo_code") or cart.promo_code, dtype, address.get("city", ""))

    order = Order(user=user, order_number="TMP-" + uuid.uuid4().hex[:12], payment_method=data["payment_method"],
                  delivery_type=dtype, contact_name=data["contact_name"], contact_phone=data["contact_phone"],
                  address_snapshot=address, branch=branch, customer_comment=data.get("comment", ""),
                  subtotal=q["subtotal"], discount_total=q["discount_total"], delivery_fee=q["delivery_fee"],
                  total=q["total"], promo_code=q["promo"].code if q["promo"] else "",
                  idempotency_key=idem_key or None)
    try:
        order.save()
    except IntegrityError:  # concurrent duplicate submit
        raise ApiError("duplicate_order", "Order already being created", 409)
    order.order_number = f"VL-{timezone.now():%y%m%d}-{order.pk:05d}"
    order.save(update_fields=["order_number"])

    pref_wh = branch.warehouse_set.filter(is_active=True).first() if branch else None
    for i in items:
        v = i.variant
        wh = inv.reserve_line(v, i.quantity, order.order_number, pref_wh)
        img = v.product.images.first()
        OrderItem.objects.create(order=order, variant=v, warehouse=wh, product_snapshot=v.product.name,
                                 sku_snapshot=v.sku, color_snapshot=v.color, size_snapshot=v.size,
                                 image_snapshot=img.url if img else "", unit_price=v.price, quantity=i.quantity)
    if q["promo"]:
        PromoRedemption.objects.create(promo_code=q["promo"], user=user, order=order)
    Delivery.objects.create(order=order, branch=branch, address_snapshot=address, fee=q["delivery_fee"],
                            status="pending")
    Payment.objects.create(order=order, provider=order.payment_method, amount=order.total,
                           idempotency_key=f"order-{order.pk}-{order.payment_method}")
    OrderStatusHistory.objects.create(order=order, new_status="NEW", note="Order created")
    cart.items.all().delete()
    cart.promo_code = ""
    cart.save()
    notify(user, "order_created", n=order.order_number, total=f"{order.total:,.0f}".replace(",", " "))
    return order, True


def _release_or_restock(order):
    for it in order.items.all():
        if not it.variant_id or not it.warehouse_id:
            continue
        if order.stock_committed:
            inv.restock_line(it.variant_id, it.warehouse_id, it.quantity, order.order_number)
        elif not order.stock_released:
            inv.release_line(it.variant_id, it.warehouse_id, it.quantity, order.order_number)
    order.stock_released = True


def commit_stock(order):
    """Turn reservations into a final sale. Idempotent."""
    if order.stock_committed or order.stock_released:
        return
    for it in order.items.select_related("variant__product"):
        if it.variant_id and it.warehouse_id:
            inv.sell_line(it.variant_id, it.warehouse_id, it.quantity, order.order_number)
            type(it.variant.product).objects.filter(pk=it.variant.product_id).update(
                sold_count=models_F("sold_count") + it.quantity)
    order.stock_committed = True
    order.save(update_fields=["stock_committed"])


from django.db.models import F as models_F  # noqa: E402


@transaction.atomic
def change_status(order_id, new_status, staff=None, note="", request=None):
    order = Order.objects.select_for_update().get(pk=order_id)
    old = order.status
    if not can_transition(old, new_status):
        raise ApiError("bad_transition", f"Cannot move order from {old} to {new_status}", 409)
    if new_status == "CONFIRMED" and order.payment_method != "cash" and order.payment_status != "PAID":
        pass  # operators may confirm while awaiting online payment; stock is already reserved
    order.status = new_status
    if new_status in ("DELIVERED", "COMPLETED"):
        commit_stock(order)  # goods left the store
        order.refresh_from_db(fields=["stock_committed"])
    if new_status in ("CANCELLED", "RETURNED"):
        _release_or_restock(order)
        if order.payment_status in ("PENDING", "PROCESSING"):
            order.payment_status = "CANCELLED"
            order.payments.filter(status__in=["PENDING", "PROCESSING"]).update(status="CANCELLED")
    order.save()
    OrderStatusHistory.objects.create(order=order, old_status=old, new_status=new_status, staff=staff, note=note)
    d = getattr(order, "delivery", None)
    if d:
        d.status = {"IN_DELIVERY": "in_delivery", "DELIVERED": "delivered", "READY": (
            "ready_for_pickup" if order.delivery_type == "PICKUP" else d.status),
            "COMPLETED": "picked_up" if order.delivery_type == "PICKUP" else d.status}.get(new_status, d.status)
        d.save(update_fields=["status"])
    if staff:
        audit(staff, "order.status", "Order", order.pk, {"status": old}, {"status": new_status}, request)
    notify(order.user, "order_status", n=order.order_number, status=new_status)
    return order


@transaction.atomic
def mark_paid(order_id, staff=None, cash=False, request=None):
    order = Order.objects.select_for_update().get(pk=order_id)
    if order.payment_status == "PAID":
        return order
    if order.status in ("CANCELLED", "RETURNED"):
        raise ApiError("order_closed", "Order is closed", 409)
    order.payment_status = "PAID"
    if cash:
        order.cash_received_by, order.cash_received_at = staff, timezone.now()
    order.save()
    order.payments.exclude(status="PAID").update(status="PAID")
    commit_stock(order)
    if staff:
        audit(staff, "order.cash_received" if cash else "order.mark_paid", "Order", order.pk,
              None, {"amount": str(order.total)}, request)
    notify(order.user, "payment_paid", n=order.order_number)
    return order


@transaction.atomic
def refund(order_id, amount, staff, request=None):
    order = Order.objects.select_for_update().get(pk=order_id)
    if order.payment_status not in ("PAID", "PARTIALLY_REFUNDED"):
        raise ApiError("not_paid", "Order is not paid", 409)
    amount = Decimal(amount)
    if amount <= 0 or order.refunded_total + amount > order.total:
        raise ApiError("bad_amount", "Invalid refund amount")
    order.refunded_total += amount
    order.payment_status = "REFUNDED" if order.refunded_total == order.total else "PARTIALLY_REFUNDED"
    order.save()
    audit(staff, "order.refund", "Order", order.pk, None, {"amount": str(amount)}, request)
    return order


def expire_unpaid_online(ttl_minutes):
    """Cancel online-pay orders not paid within TTL; frees reserved stock."""
    from datetime import timedelta
    cutoff = timezone.now() - timedelta(minutes=ttl_minutes)
    ids = list(Order.objects.filter(status="NEW", payment_status__in=["PENDING", "FAILED"],
                                    payment_method__in=["click", "payme"], created_at__lt=cutoff)
               .values_list("pk", flat=True))
    for pk in ids:
        change_status(pk, "CANCELLED", None, "Payment timeout")
    return len(ids)
