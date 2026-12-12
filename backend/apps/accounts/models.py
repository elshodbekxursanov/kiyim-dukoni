import secrets
from datetime import timedelta

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone


class User(AbstractUser):
    """Customer (identified by telegram_id) or staff member (username/password)."""
    telegram_id = models.BigIntegerField(null=True, blank=True, unique=True)
    telegram_username = models.CharField(max_length=64, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    language = models.CharField(max_length=2, default="uz", choices=[("uz", "UZ"), ("ru", "RU")])
    marketing_opt_in = models.BooleanField(default=False)
    # web-account security
    token_version = models.PositiveIntegerField(default=0)  # bump = invalidate every issued JWT/refresh token
    failed_logins = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    class Meta(AbstractUser.Meta):
        constraints = [models.UniqueConstraint(Lower("email"), condition=~models.Q(email=""),
                                               name="uniq_user_email_ci")]

    @property
    def staff_role(self):
        p = getattr(self, "staff_profile", None)
        return p.role if p and p.is_active else None

    def display_name(self):
        return (f"{self.first_name} {self.last_name}").strip() or self.username


class StaffProfile(models.Model):
    ROLES = [("super_admin", "Super Admin"), ("admin", "Admin"), ("operator", "Operator"),
             ("product_manager", "Product Manager"), ("warehouse", "Warehouse"), ("analyst", "Analyst")]
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="staff_profile")
    role = models.CharField(max_length=20, choices=ROLES)
    is_active = models.BooleanField(default=True)


def _key():
    return secrets.token_urlsafe(32)


class AuthToken(models.Model):
    key = models.CharField(max_length=64, primary_key=True, default=_key)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="tokens")
    kind = models.CharField(max_length=10, default="customer")
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    @classmethod
    def issue(cls, user, kind, hours):
        return cls.objects.create(user=user, kind=kind, expires_at=timezone.now() + timedelta(hours=hours))


class RefreshToken(models.Model):
    """Opaque refresh token, stored only as SHA-256. Rotated on every use; reuse of a rotated token kills the family."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="refresh_tokens")
    token_hash = models.CharField(max_length=64, unique=True)
    family = models.CharField(max_length=32, db_index=True)
    token_version = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)
    user_agent = models.CharField(max_length=200, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)

    @staticmethod
    def hash(raw):
        import hashlib
        return hashlib.sha256(raw.encode()).hexdigest()


class Address(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses")
    title = models.CharField(max_length=60, blank=True)
    region = models.CharField(max_length=80, blank=True)
    city = models.CharField(max_length=80)
    street = models.CharField(max_length=120)
    house = models.CharField(max_length=20, blank=True)
    apartment = models.CharField(max_length=20, blank=True)
    comment = models.CharField(max_length=255, blank=True)
    lat = models.FloatField(null=True, blank=True)
    lng = models.FloatField(null=True, blank=True)

    def snapshot(self):
        return {"title": self.title, "region": self.region, "city": self.city, "street": self.street,
                "house": self.house, "apartment": self.apartment, "comment": self.comment,
                "lat": self.lat, "lng": self.lng}
