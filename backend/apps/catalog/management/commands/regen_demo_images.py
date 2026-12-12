"""Regenerate demo product images (studio-style) and add a detail shot to each demo product."""
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from apps.catalog.demo_art import render
from apps.catalog.management.commands.seed_demo import HEX, PRODUCTS
from apps.catalog.models import Product, ProductImage


class Command(BaseCommand):
    def handle(self, *a, **kw):
        media = Path(settings.MEDIA_ROOT) / "seed"
        media.mkdir(parents=True, exist_ok=True)
        n = 0
        for (name, sku, cat, brand, gender, price, old, shape, colors, sizes, flags) in PRODUCTS:
            p = Product.objects.filter(sku=sku).first()
            if not p:
                continue
            for i, color in enumerate(colors):
                (media / f"{sku.lower()}-{i}.svg").write_text(render(shape, HEX[color], seed=i + len(sku)), encoding="utf-8")
                n += 1
            fn = f"{sku.lower()}-detail.svg"
            (media / fn).write_text(render(shape, HEX[colors[0]], variant="detail", seed=3), encoding="utf-8")
            ProductImage.objects.get_or_create(product=p, url=f"/media/seed/{fn}?v=2",
                                               defaults={"alt": f"{name} detail", "sort_order": 50})
        self.stdout.write(self.style.SUCCESS(f"{n} images + details regenerated"))
