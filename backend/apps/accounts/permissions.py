from rest_framework.permissions import SAFE_METHODS, BasePermission

# module -> "r" (read) or "rw"
ROLE_PERMS = {
    "super_admin": {"*": "rw"},
    "admin": {"catalog": "rw", "orders": "rw", "inventory": "rw", "customers": "rw",
              "marketing": "rw", "analytics": "rw", "delivery": "rw", "audit": "r"},
    "operator": {"orders": "rw", "customers": "r"},
    "product_manager": {"catalog": "rw"},
    "warehouse": {"inventory": "rw", "catalog": "r"},
    "analyst": {"analytics": "r"},
}


def role_can(role, module, write):
    if module == "me":
        return bool(role)
    perms = ROLE_PERMS.get(role or "", {})
    level = perms.get(module) or perms.get("*")
    if not level:
        return False
    return "w" in level if write else True


class IsCustomer(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and getattr(request, "auth_kind", "customer") == "customer"
                    and u.telegram_id is not None)


class IsStaff(BasePermission):
    """Server-side RBAC. View declares `perm_module`; optional `perm_write_methods`."""

    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated and getattr(request, "auth_kind", "") == "staff"):
            return False
        module = getattr(view, "perm_module", None)
        if module is None:
            return False
        write = request.method not in SAFE_METHODS
        return role_can(u.staff_role, module, write)
