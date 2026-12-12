import logging

import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .models import Notification

log = logging.getLogger(__name__)

TEXTS = {
    "order_created": {"uz": "Buyurtmangiz #{n} qabul qilindi. Jami: {total} so'm.",
                      "ru": "Ваш заказ #{n} принят. Итого: {total} сум."},
    "order_status": {"uz": "Buyurtma #{n} holati: {status}", "ru": "Статус заказа #{n}: {status}"},
    "payment_paid": {"uz": "Buyurtma #{n} uchun to'lov qabul qilindi.", "ru": "Оплата заказа #{n} получена."},
}
STATUS_TEXT = {
    "uz": {"CONFIRMED": "tasdiqlandi", "PREPARING": "tayyorlanmoqda", "READY": "tayyor",
           "IN_DELIVERY": "yo'lda", "DELIVERED": "yetkazildi", "COMPLETED": "yakunlandi",
           "CANCELLED": "bekor qilindi", "RETURNED": "qaytarildi"},
    "ru": {"CONFIRMED": "подтверждён", "PREPARING": "собирается", "READY": "готов",
           "IN_DELIVERY": "в пути", "DELIVERED": "доставлен", "COMPLETED": "завершён",
           "CANCELLED": "отменён", "RETURNED": "возврат"},
}


def _deliver(pk, text):
    n = Notification.objects.select_related("user").get(pk=pk)
    token = settings.TELEGRAM_BOT_TOKEN
    if not token or not n.user.telegram_id or n.user.telegram_id < 0:
        n.status = "skipped"
        n.save(update_fields=["status"])
        return
    try:
        r = requests.post(f"https://api.telegram.org/bot{token}/sendMessage",
                          json={"chat_id": n.user.telegram_id, "text": text}, timeout=5)
        r.raise_for_status()
        n.status, n.sent_at = "sent", timezone.now()
    except Exception as e:  # never break business flow on notification failure
        log.warning("telegram notify failed: %s", type(e).__name__)
        n.status, n.error = "failed", type(e).__name__
    n.save()


def notify(user, ntype, **ctx):
    lang = user.language if user.language in ("uz", "ru") else "uz"
    if ntype == "order_status":
        ctx["status"] = STATUS_TEXT[lang].get(ctx.get("status"), ctx.get("status"))
    text = TEXTS[ntype][lang].format(**ctx)
    n = Notification.objects.create(user=user, type=ntype, payload={"text": text})
    transaction.on_commit(lambda: _deliver(n.pk, text))
    return n
