"""Demo customers + orders in all statuses, spread over the last 30 days (idempotent)."""
import random
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import User
from apps.cart.models import Cart, CartItem
from apps.catalog.models import ProductVariant
from apps.delivery.models import Branch
from apps.orders import services
from apps.orders.models import Order

NAMES = [("Aziz", "Karimov"), ("Dilnoza", "Rahimova"), ("Jasur", "Tursunov"), ("Madina", "Yusupova"),
         ("Sardor", "Aliyev"), ("Nilufar", "Ergasheva"), ("Bobur", "Qodirov"), ("Zarina", "Saidova"),
         ("Otabek", "Nazarov"), ("Malika", "Ismoilova")]
PATHS = {  # final status -> transitions
    "NEW": [], "CONFIRMED": ["CONFIRMED"], "PREPARING": ["CONFIRMED", "PREPARING"],
    "IN_DELIVERY": ["CONFIRMED", "PREPARING", "READY", "IN_DELIVERY"],
    "COMPLETED": ["CONFIRMED", "PREPARING", "READY", "IN_DELIVERY", "DELIVERED", "COMPLETED"],
    "CANCELLED": ["CANCELLED"], "RETURNED": ["CONFIRMED", "PREPARING", "READY", "IN_DELIVERY", "DELIVERED", "RETURNED"],
}


class Command(BaseCommand):
    def handle(self, *a, **kw):
        if Order.objects.filter(user__username__startswith="demo").exists():
            self.stdout.write("demo orders already exist")
            return
        rnd = random.Random(7)
        variants = list(ProductVariant.objects.filter(is_active=True))
        branch = Branch.objects.first()
        users = []
        for i, (fn, ln) in enumerate(NAMES):
            u = User.objects.create(username=f"demo{i}", telegram_id=-(1000 + i), first_name=fn, last_name=ln,
                                    phone=f"+99890{1000000 + i * 1111:07d}", language="ru" if i % 3 == 0 else "uz",
                                    telegram_username=f"{fn.lower()}_{i}",
                                    date_joined=timezone.now() - timedelta(days=rnd.randint(5, 40)))
            u.set_unusable_password(); u.save()
            u.addresses.create(title="Uy", city="Toshkent", street=f"{ln} ko'chasi", house=str(10 + i))
            users.append(u)
        statuses = ["COMPLETED"] * 8 + ["NEW"] * 3 + ["CONFIRMED", "PREPARING", "IN_DELIVERY", "CANCELLED", "RETURNED"] + ["COMPLETED"] * 4
        n = 0
        for st in statuses:
            u = rnd.choice(users)
            cart, _ = Cart.objects.get_or_create(user=u)
            for v in rnd.sample(variants, rnd.randint(1, 3)):
                CartItem.objects.update_or_create(cart=cart, variant=v, defaults={"quantity": rnd.randint(1, 2)})
            pickup = rnd.random() < .3
            method = rnd.choice(["cash", "click", "payme"])
            try:
                o, _ = services.create_order(u, {
                    "delivery_type": "PICKUP" if pickup else "COURIER", "payment_method": method,
                    "contact_name": u.display_name(), "contact_phone": u.phone,
                    "address_id": None if pickup else u.addresses.first().id, "branch_id": branch.id if pickup else None}, None)
            except Exception as e:  # out of stock for a random pick: skip
                CartItem.objects.filter(cart=cart).delete()
                continue
            if method != "cash" and st not in ("NEW", "CANCELLED"):
                services.mark_paid(o.pk)
            for s in PATHS[st]:
                if s == "COMPLETED" and method == "cash":
                    services.mark_paid(o.pk)
                services.change_status(o.pk, s, None, "demo")
            if st == "COMPLETED" and method != "cash":
                pass
            ts = timezone.now() - timedelta(days=rnd.randint(0, 29), hours=rnd.randint(0, 12))
            Order.objects.filter(pk=o.pk).update(created_at=ts)
            n += 1
        self.stdout.write(self.style.SUCCESS(f"{n} demo orders, {len(users)} demo customers"))
