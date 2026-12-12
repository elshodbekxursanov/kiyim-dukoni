from django.db.models import Count, Q
from django.utils import timezone

from apps.api.errors import ApiError

from .models import PromoCode


def evaluate(code, user, lines):
    """lines: list of (category_id, line_total Decimal). Returns (promo, discount). Raises ApiError."""
    try:
        p = PromoCode.objects.get(code=code.strip().upper(), is_active=True)
    except PromoCode.DoesNotExist:
        raise ApiError("promo_invalid", "Promo code not found")
    now = timezone.now()
    if (p.starts_at and p.starts_at > now) or (p.ends_at and p.ends_at < now):
        raise ApiError("promo_expired", "Promo code is not active")
    if p.usage_limit is not None and p.redemptions.count() >= p.usage_limit:
        raise ApiError("promo_exhausted", "Promo code usage limit reached")
    if p.redemptions.filter(user=user).count() >= p.per_user_limit:
        raise ApiError("promo_used", "You already used this promo code")
    cat_ids = set(p.categories.values_list("id", flat=True))
    eligible = sum(t for c, t in lines if not cat_ids or c in cat_ids)
    subtotal = sum(t for _, t in lines)
    if subtotal < p.min_order_total:
        raise ApiError("promo_min_total", f"Minimum order total is {p.min_order_total}")
    if eligible <= 0:
        raise ApiError("promo_not_applicable", "Promo code does not apply to these items")
    disc = eligible * p.value / 100 if p.discount_type == "percent" else p.value
    disc = min(round(disc), eligible)
    return p, disc
