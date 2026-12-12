"""Seed demo data: staff accounts, branches, tariffs, catalog, stock, promos, banners."""
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import StaffProfile, User
from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant
from apps.delivery.models import Branch, DeliveryTariff
from apps.inventory.models import Inventory, Warehouse
from apps.promotions.models import Banner, PromoCode

SHAPES = {
    "tee": "M110 80 L150 60 Q200 90 250 60 L290 80 L330 130 L295 150 L280 130 L280 330 L120 330 L120 130 L105 150 L70 130 Z",
    "shirt": "M105 70 L160 55 L200 100 L240 55 L295 70 L340 140 L300 160 L285 135 L285 340 L115 340 L115 135 L100 160 L60 140 Z",
    "dress": "M150 60 L175 60 Q200 100 225 60 L250 60 L265 150 L330 345 L70 345 L135 150 Z",
    "pants": "M120 60 L280 60 L295 345 L215 345 L200 170 L185 345 L105 345 Z",
    "coat": "M100 65 L165 50 L200 110 L235 50 L300 65 L345 345 L255 345 L255 160 L145 160 L145 345 L55 345 Z",
    "hoodie": "M105 85 Q150 40 200 70 Q250 40 295 85 L345 150 L305 175 L285 150 L285 340 L115 340 L115 150 L95 175 L55 150 Z",
}
HEX = {"Qora": "#1c1c1c", "Oq": "#f3efe6", "Bej": "#d8c7a8", "Kulrang": "#8d8a85", "Ko'k": "#2f4468",
       "Yashil": "#46594a", "Burgundy": "#6b2a35", "Qum": "#cdb89a", "Pushti": "#d9aeb0"}


def svg(shape, color, bg1, bg2, label):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient></defs><rect width="400" height="500" fill="url(#g)"/><ellipse cx="200" cy="440" rx="120" ry="14" fill="#00000014"/><g transform="translate(0,45)"><path d="{SHAPES[shape]}" fill="{color}" stroke="#00000022" stroke-width="2"/></g><text x="200" y="478" text-anchor="middle" font-family="Georgia,serif" font-size="14" letter-spacing="4" fill="#8a7a55">{label}</text></svg>'''


PRODUCTS = [
    # name, sku, cat, brand, gender, price, old, shape, colors, sizes, flags
    ("Classic Cotton T-shirt", "VL-M-TEE1", "futbolkalar", "Velora Essentials", "men", 189000, None, "tee", ["Qora", "Oq", "Kulrang"], ["S", "M", "L", "XL"], "new"),
    ("Oxford Linen Shirt", "VL-M-SHT1", "koylaklar", "Velora Essentials", "men", 349000, 429000, "shirt", ["Oq", "Ko'k", "Bej"], ["S", "M", "L", "XL"], "best"),
    ("Tailored Wool Trousers", "VL-M-PNT1", "shimlar", "Maison Nord", "men", 459000, None, "pants", ["Qora", "Kulrang"], ["46", "48", "50", "52"], "feat"),
    ("Heavyweight Hoodie", "VL-M-HOD1", "hudilar", "Velora Essentials", "men", 389000, 459000, "hoodie", ["Qora", "Kulrang", "Yashil"], ["M", "L", "XL"], "best"),
    ("Camel Overcoat", "VL-M-COT1", "paltolar", "Maison Nord", "men", 1290000, None, "coat", ["Qum", "Qora"], ["48", "50", "52"], "feat,new"),
    ("Slim Denim Shirt", "VL-M-SHT2", "koylaklar", "Atelier 9", "men", 319000, None, "shirt", ["Ko'k"], ["S", "M", "L"], ""),
    ("Silk Slip Dress", "VL-W-DRS1", "ko-ylaklar-ayol", "Atelier 9", "women", 649000, 799000, "dress", ["Burgundy", "Qora", "Bej"], ["XS", "S", "M", "L"], "feat,best"),
    ("Linen Wide Trousers", "VL-W-PNT1", "shimlar-ayol", "Maison Nord", "women", 429000, None, "pants", ["Bej", "Oq", "Qora"], ["XS", "S", "M", "L"], "new"),
    ("Everyday Rib Tee", "VL-W-TEE1", "futbolkalar-ayol", "Velora Essentials", "women", 159000, None, "tee", ["Oq", "Pushti", "Qora"], ["XS", "S", "M", "L"], "best"),
    ("Cashmere Blend Coat", "VL-W-COT1", "paltolar-ayol", "Maison Nord", "women", 1590000, 1890000, "coat", ["Bej", "Kulrang"], ["XS", "S", "M", "L"], "feat"),
    ("Oversized Hoodie", "VL-W-HOD1", "hudilar-ayol", "Velora Essentials", "women", 369000, None, "hoodie", ["Pushti", "Kulrang", "Qora"], ["S", "M", "L"], "new"),
    ("Pleated Midi Dress", "VL-W-DRS2", "ko-ylaklar-ayol", "Atelier 9", "women", 579000, None, "dress", ["Yashil", "Qora"], ["XS", "S", "M", "L"], ""),
]
CATS = [("erkaklar", "Erkaklar", "Мужчины", None), ("ayollar", "Ayollar", "Женщины", None),
        ("futbolkalar", "Futbolkalar", "Футболки", "erkaklar"), ("koylaklar", "Ko'ylaklar", "Рубашки", "erkaklar"),
        ("shimlar", "Shimlar", "Брюки", "erkaklar"), ("hudilar", "Hudilar", "Худи", "erkaklar"),
        ("paltolar", "Paltolar", "Пальто", "erkaklar"),
        ("ko-ylaklar-ayol", "Ko'ylaklar", "Платья", "ayollar"), ("shimlar-ayol", "Shimlar", "Брюки", "ayollar"),
        ("futbolkalar-ayol", "Futbolkalar", "Футболки", "ayollar"), ("hudilar-ayol", "Hudilar", "Худи", "ayollar"),
        ("paltolar-ayol", "Paltolar", "Пальто", "ayollar")]


class Command(BaseCommand):
    help = "Seed demo data (idempotent)"

    def handle(self, *a, **kw):
        media = Path(settings.MEDIA_ROOT) / "seed"
        media.mkdir(parents=True, exist_ok=True)
        for username, role, pw in [("admin", "super_admin", "Admin12345!"), ("operator", "operator", "Operator12345!"),
                                   ("manager", "product_manager", "Manager12345!"),
                                   ("warehouse", "warehouse", "Warehouse12345!"), ("analyst", "analyst", "Analyst12345!")]:
            u, c = User.objects.get_or_create(username=username, defaults={"first_name": username.title()})
            if c:
                u.set_password(pw)
                u.save()
            StaffProfile.objects.get_or_create(user=u, defaults={"role": role})
        b1, _ = Branch.objects.get_or_create(name="Velora Chilonzor", defaults={"address": "Toshkent, Chilonzor 7, Bunyodkor ko'chasi 12", "phone": "+998 71 200 00 01"})
        b2, _ = Branch.objects.get_or_create(name="Velora Mega Planet", defaults={"address": "Toshkent, Mega Planet, 2-qavat", "phone": "+998 71 200 00 02"})
        w1, _ = Warehouse.objects.get_or_create(code="CHL", defaults={"name": "Chilonzor ombori", "branch": b1})
        w2, _ = Warehouse.objects.get_or_create(code="MGP", defaults={"name": "Mega Planet ombori", "branch": b2})
        DeliveryTariff.objects.get_or_create(name="Toshkent bo'ylab", defaults={"region": "", "fee": 25000, "free_from": 500000, "eta_text": "1-2 kun"})
        DeliveryTariff.objects.get_or_create(name="Viloyatlar", defaults={"region": "Samarqand", "fee": 45000, "free_from": 900000, "eta_text": "3-5 kun"})
        cats = {}
        for i, (slug, uz, ru, parent) in enumerate(CATS):
            cats[slug], _ = Category.objects.get_or_create(slug=slug, defaults={
                "name_uz": uz, "name_ru": ru, "sort_order": i, "parent": cats.get(parent)})
        brands = {n: Brand.objects.get_or_create(name=n, defaults={"slug": n.lower().replace(" ", "-")})[0]
                  for n in {p[3] for p in PRODUCTS}}
        for (name, sku, cat, brand, gender, price, old, shape, colors, sizes, flags) in PRODUCTS:
            p, created = Product.objects.get_or_create(sku=sku, defaults={
                "name": name, "slug": sku.lower(), "category": cats[cat], "brand": brands[brand],
                "gender_group": gender, "base_price": price, "old_price": old, "season": "Qish" if shape == "coat" else "Hamma fasl",
                "description": f"{name} — premium sifatli material, zamonaviy minimalist kesim. Kundalik va tantanali kiyimlar uchun.",
                "material": "70% paxta, 30% viskoza" if shape != "coat" else "80% jun, 20% kashmir",
                "care": "30°C da yuving, dazmollash mumkin", "size_chart": "S: 46-48 | M: 48-50 | L: 50-52 | XL: 52-54",
                "tags": f"{gender},{shape}", "is_new": "new" in flags, "is_bestseller": "best" in flags,
                "is_featured": "feat" in flags, "sold_count": 10 + len(name)})
            if not created:
                continue
            for n, color in enumerate(colors):
                fn = f"{sku.lower()}-{n}.svg"
                (media / fn).write_text(__import__("apps.catalog.demo_art", fromlist=["render"]).render(shape, HEX[color], seed=n + len(sku)), encoding="utf-8")
                ProductImage.objects.create(product=p, url=f"/media/seed/{fn}", alt=f"{name} {color}", sort_order=n, is_primary=n == 0)
                for sz in sizes:
                    v = ProductVariant.objects.create(product=p, sku=f"{sku}-{color[:3].upper()}-{sz}", color=color,
                                                      color_hex=HEX[color], size=sz)
                    for w, q in ((w1, 6), (w2, 4)):
                        Inventory.objects.create(variant=v, warehouse=w, quantity=q if (n + len(sz)) % 5 else 1)
        for code, t, val, mn in [("WELCOME10", "percent", 10, 0), ("VELORA50", "fixed", 50000, 300000)]:
            PromoCode.objects.get_or_create(code=code, defaults={"discount_type": t, "value": val, "min_order_total": mn,
                                                                 "usage_limit": 1000, "per_user_limit": 1})
        for i, (t, s, lt, lv) in enumerate([("Qish kolleksiyasi", "Yangi paltolar va trikotaj", "category", "paltolar"),
                                            ("-20% gacha chegirmalar", "Tanlangan modellarga", "none", ""),
                                            ("Yangi kelganlar", "Bu haftaning tanlovi", "none", "")]):
            Banner.objects.get_or_create(title=t, defaults={"subtitle": s, "link_type": lt, "link_value": lv, "sort_order": i})
        self.stdout.write(self.style.SUCCESS("Seed done. Staff: admin / Admin12345! (dev only)"))
