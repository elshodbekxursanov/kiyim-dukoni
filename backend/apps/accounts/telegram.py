import hashlib
import hmac
import json
import time
from urllib.parse import parse_qsl


class TelegramAuthError(Exception):
    pass


def verify_init_data(init_data: str, bot_token: str, max_age: int) -> dict:
    """Validate Telegram WebApp initData (HMAC-SHA256) and return the user dict."""
    if not bot_token:
        raise TelegramAuthError("bot token not configured")
    pairs = dict(parse_qsl(init_data, keep_blank_values=True))
    received = pairs.pop("hash", None)
    if not received:
        raise TelegramAuthError("hash missing")
    check = "\n".join(f"{k}={v}" for k, v in sorted(pairs.items()))
    secret = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    expected = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, received):
        raise TelegramAuthError("bad signature")
    try:
        auth_date = int(pairs.get("auth_date", "0"))
    except ValueError:
        raise TelegramAuthError("bad auth_date")
    if time.time() - auth_date > max_age:
        raise TelegramAuthError("initData expired")
    try:
        user = json.loads(pairs["user"])
        user["id"] = int(user["id"])
    except (KeyError, ValueError, TypeError):
        raise TelegramAuthError("user missing")
    return user
