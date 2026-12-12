from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_handler


class ApiError(ValidationError):
    """Business error with a stable machine code."""

    def __init__(self, code, message, status=400, fields=None):
        super().__init__(detail=message)
        self.code = code
        self.message = message
        self.http_status = status
        self.fields = fields or {}


def exception_handler(exc, context):
    if isinstance(exc, ApiError):
        return Response({"code": exc.code, "message": exc.message, "errors": exc.fields}, status=exc.http_status)
    resp = drf_handler(exc, context)
    if resp is None:
        return None
    data = resp.data
    if resp.status_code == 400 and isinstance(data, (dict, list)):
        fields = data if isinstance(data, dict) else {"non_field_errors": data}
        resp.data = {"code": "validation_error", "message": "Validation failed", "errors": fields}
    else:
        msg = data.get("detail") if isinstance(data, dict) else str(data)
        code = {401: "unauthorized", 403: "forbidden", 404: "not_found", 405: "method_not_allowed",
                429: "throttled"}.get(resp.status_code, "error")
        resp.data = {"code": code, "message": str(msg), "errors": {}}
    return resp
