"""Order status state machine. Illegal transitions are rejected."""
TRANSITIONS = {
    "NEW": {"CONFIRMED", "CANCELLED"},
    "CONFIRMED": {"PREPARING", "CANCELLED"},
    "PREPARING": {"READY", "CANCELLED"},
    "READY": {"IN_DELIVERY", "COMPLETED", "CANCELLED"},
    "IN_DELIVERY": {"DELIVERED", "CANCELLED", "RETURNED"},
    "DELIVERED": {"COMPLETED", "RETURNED"},
    "COMPLETED": {"RETURNED"},
    "CANCELLED": set(),
    "RETURNED": set(),
}
FINAL = {"CANCELLED", "RETURNED"}


def can_transition(old, new):
    return new in TRANSITIONS.get(old, set())
