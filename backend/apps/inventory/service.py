from django.db import transaction

from apps.api.errors import ApiError

from .models import Inventory, InventoryMovement


def total_available(variant_id):
    return sum(i.available for i in Inventory.objects.filter(variant_id=variant_id, warehouse__is_active=True))


def move(variant_id, warehouse_id, mtype, qty, reference="", note="", staff=None):
    return InventoryMovement.objects.create(variant_id=variant_id, warehouse_id=warehouse_id, type=mtype,
                                            quantity=qty, reference=reference, note=note, staff=staff)


@transaction.atomic
def reserve_line(variant, qty, reference, preferred_warehouse=None):
    """Row-lock inventory rows and reserve qty from ONE warehouse. Returns the warehouse."""
    rows = list(Inventory.objects.select_for_update().filter(variant=variant, warehouse__is_active=True)
                .order_by("id"))
    if preferred_warehouse:
        rows.sort(key=lambda r: r.warehouse_id != preferred_warehouse.id)
    for inv in rows:
        if inv.available >= qty:
            inv.reserved_quantity += qty
            inv.save(update_fields=["reserved_quantity"])
            move(variant.id, inv.warehouse_id, "RESERVE", qty, reference)
            return inv.warehouse
    raise ApiError("out_of_stock", f"Not enough stock for {variant.sku}", 409, {"variant": variant.id})


@transaction.atomic
def release_line(variant_id, warehouse_id, qty, reference):
    inv = Inventory.objects.select_for_update().get(variant_id=variant_id, warehouse_id=warehouse_id)
    inv.reserved_quantity = max(0, inv.reserved_quantity - qty)
    inv.save(update_fields=["reserved_quantity"])
    move(variant_id, warehouse_id, "RELEASE", qty, reference)


@transaction.atomic
def sell_line(variant_id, warehouse_id, qty, reference):
    inv = Inventory.objects.select_for_update().get(variant_id=variant_id, warehouse_id=warehouse_id)
    inv.reserved_quantity = max(0, inv.reserved_quantity - qty)
    inv.quantity = max(0, inv.quantity - qty)
    inv.save(update_fields=["reserved_quantity", "quantity"])
    move(variant_id, warehouse_id, "SALE", qty, reference)


@transaction.atomic
def restock_line(variant_id, warehouse_id, qty, reference):
    inv, _ = Inventory.objects.select_for_update().get_or_create(variant_id=variant_id, warehouse_id=warehouse_id)
    inv.quantity += qty
    inv.save(update_fields=["quantity"])
    move(variant_id, warehouse_id, "RETURN", qty, reference)


@transaction.atomic
def adjust(variant_id, warehouse_id, mtype, qty, staff, note=""):
    """IN / OUT / ADJUST (signed delta) / COUNT (set absolute counted quantity)."""
    inv, _ = Inventory.objects.select_for_update().get_or_create(variant_id=variant_id, warehouse_id=warehouse_id)
    if mtype == "IN":
        delta = abs(qty)
    elif mtype == "OUT":
        delta = -abs(qty)
    elif mtype == "ADJUST":
        delta = qty
    elif mtype == "COUNT":
        delta = qty - inv.quantity
    else:
        raise ApiError("bad_type", "Unknown movement type")
    if inv.quantity + delta < inv.reserved_quantity:
        raise ApiError("below_reserved", "Quantity would drop below reserved stock", 409)
    inv.quantity += delta
    inv.save(update_fields=["quantity"])
    move(variant_id, warehouse_id, mtype, delta, "", note, staff)
    return inv
