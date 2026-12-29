"""P5 security regression tests for the Python API.

Run from backend/python:
    venv/bin/python -m unittest discover -s tests -v

Type: MOCKED / LOCAL. Uses FastAPI's in-process TestClient (no server, no
network). The OpenRouter HTTP call is replaced by a stub, so no credits are
spent. Images are generated in memory (synthetic, no faces); no dataset
images are used.
"""

import base64
import glob
import hashlib
import hmac
import io
import json
import os
import sys
import tempfile
import time
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
os.chdir(ROOT)  # main.py expects to run from backend/python

TEST_SECRET = "test-only-secret-p5"
os.environ["JWT_SECRET"] = TEST_SECRET
os.environ.setdefault("OPENROUTER_API_KEY", "test-only-key")

from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

import chatbot.router as chat_router  # noqa: E402
import chatbot.security as chat_router_security  # noqa: E402
import main  # noqa: E402

chat_router.OPENROUTER_KEY = "test-only-key"


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def make_token(payload, secret=TEST_SECRET, alg="HS256"):
    header = b64url(json.dumps({"alg": alg, "typ": "JWT"}).encode())
    body = b64url(json.dumps(payload).encode())
    sig = hmac.new(secret.encode(), f"{header}.{body}".encode(), hashlib.sha256).digest()
    return f"{header}.{body}.{b64url(sig)}"


def chat_claims(user_id="user-a", **overrides):
    """Claims exactly as Node's /api/auth/chatbot-token issues them."""
    now = int(time.time())
    claims = {
        "purpose": "chatbot",
        "iat": now,
        "exp": now + 180,
        "aud": "angelic-python-chat",
        "iss": "angelic-node",
        "sub": user_id,
    }
    claims.update(overrides)
    return {k: v for k, v in claims.items() if v is not None}


def valid_token(user_id="user-a"):
    return make_token(chat_claims(user_id))


class FakeResponse:
    status_code = 200

    def raise_for_status(self):
        return None

    def json(self):
        return {"choices": [{"message": {"content": "Try warm earth tones."}}]}


class FakeAsyncClient:
    calls = 0

    def __init__(self, *a, **k):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a):
        return False

    async def post(self, *a, **k):
        FakeAsyncClient.calls += 1
        return FakeResponse()


def jpeg_bytes(size=(320, 240), color=(200, 160, 140)):
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="JPEG")
    return buf.getvalue()


class ChatSecurityTests(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(main.app)
        chat_router.user_limiter._events.clear()
        chat_router.global_limiter._events.clear()
        FakeAsyncClient.calls = 0
        patcher = mock.patch.object(chat_router.httpx, "AsyncClient", FakeAsyncClient)
        patcher.start()
        self.addCleanup(patcher.stop)

    def chat(self, token=None, message="What colours suit me?"):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        return self.client.post("/api/chat", json={"message": message}, headers=headers)

    def test_anonymous_rejected(self):
        r = self.chat()
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.json()["type"], "error")
        self.assertEqual(FakeAsyncClient.calls, 0)

    def test_invalid_tokens_rejected(self):
        now = int(time.time())
        bad = {
            "garbage": "garbage",
            "wrong secret": make_token(chat_claims(), secret="wrong-secret"),
            "expired": make_token(chat_claims(iat=now - 200, exp=now - 5)),
            "no exp": make_token(chat_claims(exp=None)),
            "no iat": make_token(chat_claims(iat=None)),
            "no sub": make_token(chat_claims(sub=None)),
            "empty sub": make_token(chat_claims(sub="")),
            "numeric sub": make_token(chat_claims(sub=123)),
            "alg none": make_token(chat_claims(), alg="none"),
            "alg HS512": make_token(chat_claims(), alg="HS512"),
            "not yet valid": make_token(chat_claims(nbf=now + 60)),
        }
        for name, token in bad.items():
            with self.subTest(name):
                self.assertEqual(self.chat(token).status_code, 401)
        self.assertEqual(FakeAsyncClient.calls, 0)

    def test_wrong_claims_rejected(self):
        bad = {
            "no purpose": chat_claims(purpose=None),
            "wrong purpose": chat_claims(purpose="session"),
            "no issuer": chat_claims(iss=None),
            "wrong issuer": chat_claims(iss="someone-else"),
            "no audience": chat_claims(aud=None),
            "wrong audience": chat_claims(aud="angelic-node-api"),
            "audience list": chat_claims(aud=["angelic-python-chat"]),
            "lifetime > 3 min": chat_claims(exp=int(time.time()) + 3600),
        }
        for name, claims in bad.items():
            with self.subTest(name):
                self.assertEqual(self.chat(make_token(claims)).status_code, 401)
        self.assertEqual(FakeAsyncClient.calls, 0)

    def test_seven_day_login_token_rejected_no_fallback(self):
        # Exactly what Node's login issues: { id, iat, exp } signed with the
        # same secret. Valid signature, but not a chatbot token.
        now = int(time.time())
        login = make_token({"id": "user-a", "iat": now, "exp": now + 7 * 24 * 3600})
        r = self.chat(login)
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.json(), {"type": "error", "data": "Please log in to use the Fashion Adviser."})
        # Even a short-lived login-shaped token is refused.
        self.assertEqual(self.chat(make_token({"id": "user-a", "iat": now, "exp": now + 60})).status_code, 401)
        self.assertEqual(FakeAsyncClient.calls, 0)

    def test_tampered_sub_rejected(self):
        # Wrong user: changing `sub` breaks the signature.
        token = valid_token("user-a")
        header, _, sig = token.split(".")
        forged = b64url(json.dumps(chat_claims("user-b")).encode())
        self.assertEqual(self.chat(f"{header}.{forged}.{sig}").status_code, 401)
        self.assertEqual(FakeAsyncClient.calls, 0)

    def test_replay_within_window_allowed_then_rejected_after_expiry(self):
        # Documented behaviour: no single-use tracking, so the same token
        # works until it expires (max 3 minutes), then never again.
        token = valid_token("replay-user")
        self.assertEqual(self.chat(token).status_code, 200)
        self.assertEqual(self.chat(token).status_code, 200)
        real_time = chat_router_security.time.time
        with mock.patch.object(chat_router_security.time, "time", lambda: real_time() + 181):
            self.assertEqual(self.chat(token).status_code, 401)
        self.assertEqual(FakeAsyncClient.calls, 2)

    def test_rate_limit_keyed_by_token_subject(self):
        for _ in range(20):
            self.assertEqual(self.chat(valid_token("sub-user")).status_code, 200)
        self.assertEqual(self.chat(valid_token("sub-user")).status_code, 429)
        self.assertEqual(self.chat(valid_token("sub-user-2")).status_code, 200)

    def test_chat_token_not_accepted_by_stone_or_other_routes(self):
        # Wrong endpoint: Python has no other authenticated route; /stone
        # stays public and ignores Authorization entirely.
        r = self.client.post("/api/chat/other", headers={"Authorization": f"Bearer {valid_token()}"})
        self.assertEqual(r.status_code, 404)
        self.assertEqual(FakeAsyncClient.calls, 0)

    def test_valid_token_reaches_chatbot_with_same_response_shape(self):
        r = self.chat(valid_token())
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {"type": "text", "data": "Try warm earth tones."})
        self.assertEqual(FakeAsyncClient.calls, 1)

    def test_missing_secret_rejects_everything(self):
        token = valid_token()
        with mock.patch.dict(os.environ, {"JWT_SECRET": ""}):
            self.assertEqual(self.chat(token).status_code, 401)

    def test_oversized_message_rejected(self):
        r = self.chat(valid_token(), message="x" * 1001)
        self.assertEqual(r.status_code, 413)
        self.assertEqual(FakeAsyncClient.calls, 0)
        self.assertEqual(self.chat(valid_token(), message="x" * 1000).status_code, 200)

    def test_rate_limit_per_user(self):
        token = valid_token("rate-user")
        for _ in range(20):
            self.assertEqual(self.chat(token).status_code, 200)
        r = self.chat(token)
        self.assertEqual(r.status_code, 429)
        self.assertEqual(r.json()["type"], "error")
        # Another user is unaffected.
        self.assertEqual(self.chat(valid_token("other-user")).status_code, 200)

    def test_rejected_requests_do_not_use_user_quota(self):
        token = valid_token("busy-user")
        with mock.patch.object(chat_router.global_limiter, "limit", 0):
            for _ in range(25):
                self.assertEqual(self.chat(token).status_code, 429)
        self.assertEqual(FakeAsyncClient.calls, 0)
        for _ in range(20):
            self.assertEqual(self.chat(token).status_code, 200)
        self.assertEqual(self.chat(token).status_code, 429)

    def test_upstream_error_body_not_exposed(self):
        class FailingClient(FakeAsyncClient):
            async def post(self, *a, **k):
                req = chat_router.httpx.Request("POST", "https://openrouter.invalid")
                resp = chat_router.httpx.Response(402, request=req, text="SECRET-UPSTREAM-DETAIL")
                raise chat_router.httpx.HTTPStatusError("x", request=req, response=resp)

        with mock.patch.object(chat_router.httpx, "AsyncClient", FailingClient):
            r = self.chat(valid_token("upstream-user"))
        self.assertEqual(r.status_code, 500)
        self.assertNotIn("SECRET-UPSTREAM-DETAIL", r.text)


class StoneUploadTests(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(main.app)

    def stone(self, data, filename="photo.jpg", ctype="image/jpeg"):
        return self.client.post("/stone", files={"image_file": (filename, data, ctype)})

    def temp_files(self):
        return set(glob.glob(os.path.join(tempfile.gettempdir(), "angelic_*.jpg"))) | \
            set(glob.glob(os.path.join(ROOT, "temp_*.jpg")))

    def test_public_without_auth(self):
        before = self.temp_files()
        r = self.stone(jpeg_bytes())  # synthetic image, no face
        self.assertNotIn(r.status_code, (401, 403))
        self.assertEqual(r.status_code, 400)
        self.assertIn("face", r.json()["detail"].lower())
        self.assertEqual(self.temp_files(), before, "temp file left behind")

    def test_oversized_rejected(self):
        big = b"\xff\xd8\xff" + os.urandom(10 * 1024 * 1024 + 10)
        r = self.stone(big)
        self.assertEqual(r.status_code, 413)

    def run_size_guard(self, headers):
        """Call StoneRequestSizeLimit directly; report status and whether
        the wrapped app (and so body parsing) was reached."""
        import asyncio
        reached = []
        sent = []

        async def inner(scope, receive, send):
            reached.append(True)

        async def receive():
            raise AssertionError("body must not be read")

        async def send(message):
            sent.append(message)

        scope = {"type": "http", "method": "POST", "path": "/stone",
                 "headers": headers, "query_string": b""}
        asyncio.run(main.StoneRequestSizeLimit(inner)(scope, receive, send))
        status = next((m["status"] for m in sent if m["type"] == "http.response.start"), None)
        return status, bool(reached)

    def test_oversized_rejected_before_body_is_read(self):
        too_big = str(main.MAX_UPLOAD_BYTES + main.MULTIPART_OVERHEAD_BYTES + 1).encode()
        self.assertEqual(self.run_size_guard([(b"content-length", too_big)]), (413, False))
        self.assertEqual(self.run_size_guard([]), (411, False))
        self.assertEqual(self.run_size_guard([(b"content-length", b"5000")]), (None, True))

    def test_fake_image_content_rejected(self):
        for data, name in [
            (b"<html>not an image</html>", "photo.jpg"),
            (b"\xff\xd8\xff" + b"garbage" * 100, "photo.jpg"),
            (b"GIF89a" + b"0" * 100, "photo.png"),
        ]:
            with self.subTest(name=name, head=data[:6]):
                r = self.stone(data, filename=name)
                self.assertEqual(r.status_code, 400)
                self.assertNotIn("Traceback", r.text)

    def test_unsupported_extension_rejected(self):
        r = self.stone(jpeg_bytes(), filename="photo.heic", ctype="image/heic")
        self.assertEqual(r.status_code, 400)

    def test_png_accepted_by_validation(self):
        buf = io.BytesIO()
        Image.new("RGB", (200, 200), (180, 150, 130)).save(buf, format="PNG")
        r = self.stone(buf.getvalue(), filename="photo.png", ctype="image/png")
        # Passes validation and reaches analysis (no face in synthetic image).
        self.assertEqual(r.status_code, 400)
        self.assertIn("face", r.json()["detail"].lower())


class ColourListTests(unittest.TestCase):
    """A colour must never be both recommended and to-avoid for one tone."""

    def test_no_colour_in_both_lists(self):
        suitable = main.get_suitable_colors()
        avoid = main.get_avoid_colors()
        self.assertEqual(set(suitable), set(avoid))
        for tone in suitable:
            good_hex = {c["hex"].upper() for c in suitable[tone]}
            good_name = {c["name"].lower() for c in suitable[tone]}
            for c in avoid[tone]:
                with self.subTest(tone=tone, colour=c["name"]):
                    self.assertNotIn(c["hex"].upper(), good_hex)
                    self.assertNotIn(c["name"].lower(), good_name)


if __name__ == "__main__":
    unittest.main()
