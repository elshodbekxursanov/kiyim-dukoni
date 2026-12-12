from .models import AuditLog


def log(actor, action, obj_type, obj_id="", before=None, after=None, request=None):
    ip = None
    if request is not None:
        ip = request.META.get("HTTP_X_FORWARDED_FOR", request.META.get("REMOTE_ADDR"))
        ip = ip.split(",")[0].strip() if ip else None
    return AuditLog.objects.create(
        actor=actor if getattr(actor, "pk", None) else None, action=action, object_type=obj_type,
        object_id=str(obj_id), before=before, after=after, ip=ip)
