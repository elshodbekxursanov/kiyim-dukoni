"""Short-lived JWT access tokens (HS256) + opaque rotating refresh tokens kept server-side (hashed)."""
import secrets
import uuid
from datetime import timedelta

import jwt
from django.conf import settings
from django.utils import timezone

from .models import RefreshToken

ISSUER = "velora"


def _key():
    return settings.JWT_SIGNING_KEY


def issue_access(user):
    now = timezone.now()
    payload = {"iss": ISSUER, "sub": str(user.pk), "typ": "access", "tv": user.token_version,
               "iat": now, "exp": now + timedelta(minutes=settings.JWT_ACCESS_MINUTES), "jti": uuid.uuid4().hex}
    return jwt.encode(payload, _key(), algorithm="HS256")


def decode_access(token):
    """Returns the payload or raises jwt.PyJWTError. Algorithm is pinned (no 'none'/alg-confusion)."""
    data = jwt.decode(token, _key(), algorithms=["HS256"], issuer=ISSUER,
                      options={"require": ["exp", "iat", "sub", "iss"]})
    if data.get("typ") != "access":
        raise jwt.InvalidTokenError("wrong token type")
    return data


def issue_refresh(user, request, family=None):
    raw = secrets.token_urlsafe(48)
    RefreshToken.objects.create(
        user=user, token_hash=RefreshToken.hash(raw), family=family or uuid.uuid4().hex,
        token_version=user.token_version, expires_at=timezone.now() + timedelta(days=settings.JWT_REFRESH_DAYS),
        user_agent=request.headers.get("User-Agent", "")[:200], ip=client_ip(request))
    return raw


def client_ip(request):
    return request.META.get("REMOTE_ADDR") or None


def revoke_all(user):
    RefreshToken.objects.filter(user=user, revoked_at__isnull=True).update(revoked_at=timezone.now())
