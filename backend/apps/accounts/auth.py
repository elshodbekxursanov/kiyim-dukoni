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
        try:
            token = AuthToken.objects.select_related("user").get(key=key)
        except AuthToken.DoesNotExist:
            raise AuthenticationFailed("Invalid token")
        if token.expires_at < timezone.now() or not token.user.is_active:
            raise AuthenticationFailed("Token expired")
        request.auth_kind = token.kind
        return token.user, token

    def authenticate_header(self, request):
        return self.keyword
