from django.conf import settings
from django.core.management.base import BaseCommand

from apps.orders.services import expire_unpaid_online


class Command(BaseCommand):
    help = "Cancel unpaid online orders past the TTL and release reserved stock (run every few minutes)."

    def handle(self, *a, **kw):
        n = expire_unpaid_online(settings.UNPAID_ONLINE_ORDER_TTL_MIN)
        self.stdout.write(f"expired {n} orders")
