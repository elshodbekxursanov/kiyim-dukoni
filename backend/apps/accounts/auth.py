from django.utils import timezone
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import AuthToken


class TokenAuthentication(BaseAuthentication):
    keyword = "Bearer"

    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if not header.startswith(self.keyword + " "):
            return None
        key = header[len(self.keyword) + 1:].strip()
        if key.count(".") == 2:  # JWT access token (web accounts)
            return self._jwt(request, key)
        try:
            token = AuthToken.objects.select_related("user").get(key=key)
        except AuthToken.DoesNotExist:
            raise AuthenticationFailed("Invalid token")
        if token.expires_at < timezone.now() or not token.user.is_active:
            raise AuthenticationFailed("Token expired")
        request.auth_kind = token.kind
        return token.user, token

    def _jwt(self, request, key):
        import jwt
        from django.contrib.auth import get_user_model
        from .jwt_tokens import decode_access
        try:
            data = decode_access(key)
        except jwt.ExpiredSignatureError:
            raise AuthenticationFailed("Token expired")
        except jwt.PyJWTError:
            raise AuthenticationFailed("Invalid token")
        user = get_user_model().objects.filter(pk=data["sub"], is_active=True).first()
        if not user or user.token_version != data.get("tv") or user.staff_role:
            raise AuthenticationFailed("Invalid token")  # revoked (password change / logout-all) or staff
        request.auth_kind = "customer"
        return user, key

    def authenticate_header(self, request):
        return self.keyword
