"""Web-shop accounts: register / login / refresh / logout / change password.

Access token (JWT, 15 min) is returned in the JSON body and kept in memory by the client.
Refresh token is an opaque random string stored hashed in the DB and sent ONLY as an httpOnly,
SameSite=Strict cookie scoped to /api/v1/auth/. It rotates on every use; presenting an already-rotated
token revokes the whole family (theft detection).
"""
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.parsers import JSONParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.jwt_tokens import issue_access, issue_refresh, revoke_all
from apps.accounts.models import RefreshToken, User
from apps.accounts.permissions import IsCustomer

from . import serializers as S
from .errors import ApiError

DUMMY_HASH = make_password("not-a-real-password")  # equalises timing for unknown emails
GRACE_SECONDS = 10  # two tabs refreshing at once must not look like token theft


def _csrf_guard(request):
    """Cookie-authenticated endpoints need a custom header: cross-site forms/fetches cannot set it without CORS."""
    if request.headers.get("X-Requested-With") != "velora":
        raise ApiError("forbidden", "Missing X-Requested-With header", 403)


def _set_cookie(response, raw):
    response.set_cookie(settings.REFRESH_COOKIE, raw, max_age=settings.JWT_REFRESH_DAYS * 86400, httponly=True,
                        secure=not settings.DEBUG, samesite="Strict", path="/api/v1/auth/")


def _clear_cookie(response):
    response.delete_cookie(settings.REFRESH_COOKIE, path="/api/v1/auth/", samesite="Strict")


def _session(user, request, family=None, status=200):
    resp = Response({"access": issue_access(user), "expires_in": settings.JWT_ACCESS_MINUTES * 60,
                     "user": S.UserSerializer(user).data}, status=status)
    resp["Cache-Control"] = "no-store"
    _set_cookie(resp, issue_refresh(user, request, family))
    return resp


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=160)
    password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)
    first_name = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)

    def validate_email(self, v):
        return v.strip().lower()

    def validate(self, a):
        probe = User(email=a["email"], first_name=a["first_name"], username=a["email"])
        try:
            validate_password(a["password"], probe)
        except DjangoValidationError as e:
            raise serializers.ValidationError({"password": list(e.messages)})
        return a


class RegisterView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "register"
    parser_classes = [JSONParser]  # plain cross-site HTML forms are rejected

    @transaction.atomic
    def post(self, request):
        _csrf_guard(request)
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        if User.objects.filter(email__iexact=d["email"]).exists():
            raise ApiError("email_taken", "Bu email bilan hisob mavjud", 400, {"email": ["taken"]})
        for _ in range(5):  # negative telegram_id = web (non-Telegram) customer
            gid = -(secrets.randbelow(10**12) + 10**7)
            if not User.objects.filter(telegram_id=gid).exists():
                break
        try:
            user = User.objects.create(
                username=f"web{-gid}", email=d["email"], first_name=d["first_name"].strip(),
                phone=d.get("phone", ""), telegram_id=gid, language="uz", password=make_password(d["password"]))
        except IntegrityError:
            raise ApiError("email_taken", "Bu email bilan hisob mavjud", 400, {"email": ["taken"]})
        return _session(user, request, status=201)


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "login"
    parser_classes = [JSONParser]

    def post(self, request):
        _csrf_guard(request)
        email = str(request.data.get("email", "")).strip().lower()
        password = str(request.data.get("password", ""))[:128]
        bad = ApiError("invalid_credentials", "Email yoki parol noto'g'ri", 401)
        user = (User.objects.filter(email__iexact=email, is_active=True).exclude(email="").first()
                if email else None)
        if user and (user.staff_role or not user.has_usable_password()):
            user = None
        now = timezone.now()
        if user and user.locked_until and user.locked_until > now:
            raise ApiError("locked", "Juda ko'p noto'g'ri urinish. Keyinroq qayta urinib ko'ring.", 429)
        if not user:
            check_password(password, DUMMY_HASH)  # same cost whether or not the account exists
            raise bad
        if not user.check_password(password):
            user.failed_logins += 1
            if user.failed_logins >= settings.LOGIN_MAX_FAILURES:
                user.locked_until = now + timedelta(minutes=settings.LOGIN_LOCK_MINUTES)
                user.failed_logins = 0
            user.save(update_fields=["failed_logins", "locked_until"])
            raise bad
        if user.failed_logins or user.locked_until:
            user.failed_logins, user.locked_until = 0, None
            user.save(update_fields=["failed_logins", "locked_until"])
        return _session(user, request)


class RefreshView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "refresh"

    @transaction.atomic
    def post(self, request):
        _csrf_guard(request)
        raw = request.COOKIES.get(settings.REFRESH_COOKIE, "")
        fail = Response({"code": "unauthorized", "message": "Session expired"}, status=401)
        _clear_cookie(fail)
        if not raw:
            return fail
        rt = RefreshToken.objects.select_for_update().select_related("user").filter(
            token_hash=RefreshToken.hash(raw)).first()
        now = timezone.now()
        if not rt or rt.expires_at < now:
            return fail
        if rt.revoked_at:
            if (now - rt.revoked_at).total_seconds() > GRACE_SECONDS:  # replay of an old token => assume theft
                RefreshToken.objects.filter(family=rt.family, revoked_at__isnull=True).update(revoked_at=now)
            return fail
        u = rt.user
        if not u.is_active or u.staff_role or u.token_version != rt.token_version:
            RefreshToken.objects.filter(family=rt.family, revoked_at__isnull=True).update(revoked_at=now)
            return fail
        rt.revoked_at = now
        rt.save(update_fields=["revoked_at"])
        return _session(u, request, family=rt.family)


class LogoutView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        _csrf_guard(request)
        raw = request.COOKIES.get(settings.REFRESH_COOKIE, "")
        rt = RefreshToken.objects.filter(token_hash=RefreshToken.hash(raw)).first() if raw else None
        if rt:
            RefreshToken.objects.filter(family=rt.family, revoked_at__isnull=True).update(revoked_at=timezone.now())
        resp = Response(status=204)
        _clear_cookie(resp)
        return resp


class ChangePasswordView(APIView):
    permission_classes = [IsCustomer]
    throttle_scope = "login"

    def post(self, request):
        u = request.user
        if not u.has_usable_password() or not u.check_password(str(request.data.get("current_password", ""))):
            raise ApiError("invalid_credentials", "Joriy parol noto'g'ri", 400, {"current_password": ["wrong"]})
        new = str(request.data.get("new_password", ""))[:128]
        try:
            validate_password(new, u)
        except DjangoValidationError as e:
            raise ApiError("validation_error", "Parol talabga javob bermaydi", 400, {"new_password": list(e.messages)})
        u.set_password(new)
        u.token_version += 1  # every other device's access + refresh tokens die now
        u.save(update_fields=["password", "token_version"])
        revoke_all(u)
        return _session(u, request)
