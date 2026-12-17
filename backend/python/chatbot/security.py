"""Chatbot access control (P5).

- verify_chat_token: validates the short-lived chatbot token issued by the
  Node backend (POST /api/auth/chatbot-token) using the shared JWT_SECRET.
  Only that token is accepted: HS256, exact purpose/issuer/audience, a
  `sub` user id and a lifetime of at most MAX_TOKEN_LIFETIME_SECONDS. The
  7-day login token is rejected (no fallback), even with a valid signature.
  Implemented with the standard library so no new dependency is needed.
- RateLimiter: per-user sliding-window limit.

LIMITATION: the rate limiter keeps its counters in this process's memory.
They reset when the service restarts and are not shared between multiple
instances. It is a safeguard, not a production-grade limit; a shared store
(e.g. Redis) would be needed for that and requires separate approval.

ACCEPTED RISK (revocation window): this service has no database access.
Node checks that the account exists when it issues a chatbot token, and the
token lasts 3 minutes. A token issued just before the account is deleted or
the user logs out (or a copied token) keeps working until it expires: at
most about 3 minutes. Within that window a token can be reused (no
single-use tracking).
"""

import base64
import hashlib
import hmac
import json
import os
import threading
import time
from collections import defaultdict, deque


class AuthError(Exception):
    pass


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


CHAT_TOKEN_ISSUER = "angelic-node"
CHAT_TOKEN_AUDIENCE = "angelic-python-chat"
CHAT_TOKEN_PURPOSE = "chatbot"

# Node issues 180-second tokens; anything longer was not issued for chat.
MAX_TOKEN_LIFETIME_SECONDS = 180


def verify_chat_token(token: str) -> dict:
    """Return the payload of a valid chatbot token, or raise AuthError."""

    secret = os.getenv("JWT_SECRET")

    if not secret:
        # Misconfiguration: never accept tokens without a secret.
        raise AuthError("JWT secret not configured")

    if not token or not isinstance(token, str):
        raise AuthError("Missing token")

    parts = token.split(".")

    if len(parts) != 3:
        raise AuthError("Malformed token")

    header_b64, payload_b64, signature_b64 = parts

    try:
        header = json.loads(_b64url_decode(header_b64))
        payload = json.loads(_b64url_decode(payload_b64))
        signature = _b64url_decode(signature_b64)
    except Exception:
        raise AuthError("Malformed token")

    # Only HS256 is accepted (blocks "none" and algorithm confusion).
    if not isinstance(header, dict) or header.get("alg") != "HS256":
        raise AuthError("Unsupported algorithm")

    expected = hmac.new(
        secret.encode("utf-8"),
        f"{header_b64}.{payload_b64}".encode("ascii"),
        hashlib.sha256,
    ).digest()

    if not hmac.compare_digest(expected, signature):
        raise AuthError("Bad signature")

    if not isinstance(payload, dict):
        raise AuthError("Malformed token")

    # Exact chatbot-token claims; the login token has none of these.
    if payload.get("purpose") != CHAT_TOKEN_PURPOSE:
        raise AuthError("Wrong token purpose")

    if payload.get("iss") != CHAT_TOKEN_ISSUER:
        raise AuthError("Wrong issuer")

    if payload.get("aud") != CHAT_TOKEN_AUDIENCE:
        raise AuthError("Wrong audience")

    sub = payload.get("sub")
    if not isinstance(sub, str) or not sub:
        raise AuthError("Token has no user")

    now = time.time()

    exp = payload.get("exp")
    iat = payload.get("iat")

    if isinstance(exp, bool) or not isinstance(exp, (int, float)):
        raise AuthError("Token has no expiry")

    if isinstance(iat, bool) or not isinstance(iat, (int, float)):
        raise AuthError("Token has no issue time")

    if exp - iat > MAX_TOKEN_LIFETIME_SECONDS:
        raise AuthError("Token lifetime too long")

    if now >= exp:
        raise AuthError("Token expired")

    nbf = payload.get("nbf")
    if isinstance(nbf, (int, float)) and now < nbf:
        raise AuthError("Token not yet valid")

    return payload


def token_from_header(authorization):
    if not authorization or not isinstance(authorization, str):
        return None
    if not authorization.startswith("Bearer "):
        return None
    return authorization[len("Bearer "):].strip() or None


class RateLimiter:
    """At most `limit` events per `window_seconds` per key."""

    def __init__(self, limit: int, window_seconds: float):
        self.limit = limit
        self.window = window_seconds
        self._events = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, events, now):
        while events and now - events[0] >= self.window:
            events.popleft()

    def has_room(self, key: str) -> bool:
        """True if `allow(key)` would succeed now; records nothing."""
        now = time.monotonic()
        with self._lock:
            events = self._events[key]
            self._prune(events, now)
            return len(events) < self.limit

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            events = self._events[key]
            self._prune(events, now)
            if len(events) >= self.limit:
                return False
            events.append(now)
            return True
