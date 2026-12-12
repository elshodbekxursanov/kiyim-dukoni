"""First-boot setup for hosted deployments (idempotent).

* loads the demo catalog (seed/demo_data.json) when the database has no products
* copies seed_media/ into MEDIA_ROOT for files that are missing
* creates the admin account from ADMIN_USERNAME / ADMIN_PASSWORD (only if it does not exist yet)
Never uses the default passwords of `seed_demo`.
"""
import os
import shutil
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand

from apps.accounts.models import StaffProfile, User
from apps.catalog.models import Product


class Command(BaseCommand):
    help = "Hosted first-boot setup"

    def handle(self, *a, **kw):
        base = Path(settings.BASE_DIR)
        src = base / "seed_media"
        dst = Path(settings.MEDIA_ROOT)
        if src.is_dir():
            for f in src.rglob("*"):
                if f.is_file():
                    t = dst / f.relative_to(src)
                    if not t.exists():
                        t.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(f, t)
        if not Product.objects.exists() and (base / "seed" / "demo_data.json").exists():
            call_command("loaddata", str(base / "seed" / "demo_data.json"))
            self.stdout.write("demo catalog loaded")
        name, pw = os.environ.get("ADMIN_USERNAME", ""), os.environ.get("ADMIN_PASSWORD", "")
        if name and pw and not User.objects.filter(username=name).exists():
            u = User(username=name, first_name=name.title())
            u.set_password(pw)
            u.save()
            StaffProfile.objects.create(user=u, role="super_admin")
            self.stdout.write("admin created")
