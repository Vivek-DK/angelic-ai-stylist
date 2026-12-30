// P5 security regression tests.
// Run: node --test backend/node/tests/*.test.js
//
// Type: MOCKED. MongoDB models, the S3 client and nodemailer are replaced by
// in-memory stubs; servers listen on 127.0.0.1 ephemeral ports only. Nothing
// contacts MongoDB, AWS, Gmail or any external service. These tests prove the
// route/middleware logic, not real integration.

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const crypto = require("node:crypto");

// ---------- environment (synthetic, test-only) ----------
process.env.JWT_SECRET = "test-only-secret-" + crypto.randomBytes(8).toString("hex");
process.env.AWS_REGION = "us-east-1";
process.env.AWS_ACCESS_KEY_ID = "AKIATESTONLY0000000";
process.env.AWS_SECRET_ACCESS_KEY = "test-only-secret-key";
process.env.AWS_BUCKET_NAME = "angelic-test-bucket";
process.env.MAIL_USER = "sender@example.test";
process.env.CONTACT_EMAIL = "contact@example.test";
// S3 unless a test switches it; set before dotenv (routes/auth.js) can load a
// developer's .env, which never overrides an existing value.
process.env.STORAGE_PROVIDER = "s3";
process.env.CLOUDINARY_CLOUD_NAME = "angelic-test-cloud";
process.env.CLOUDINARY_API_KEY = "111111111111111";
process.env.CLOUDINARY_API_SECRET = "test-only-cloudinary-secret";

// ---------- nodemailer stub (before any route is loaded) ----------
const sentMail = [];
const nodemailer = require("nodemailer");
nodemailer.createTransport = () => ({
  verify: (cb) => cb && cb(null, true),
  sendMail: async (opts) => { sentMail.push(opts); return { messageId: "stub" }; }
});

const jwt = require("jsonwebtoken");
const express = require("express");
const mongoose = require("mongoose");

const User = require("../models/User");
const Otp = require("../models/Otp");
const History = require("../models/History");
const s3 = require("../utils/s3");

// ---------- in-memory stores ----------
const db = { users: [], otps: [], history: [] };
const s3Calls = [];

const oid = () => new mongoose.Types.ObjectId();
const matches = (doc, q) => Object.entries(q).every(([k, v]) => {
  if (v && typeof v === "object" && "$ne" in v) return String(doc[k]) !== String(v.$ne);
  if (v && typeof v === "object" && "$lt" in v) return (doc[k] ?? 0) < v.$lt;
  return String(doc[k]) === String(v);
});
const wrap = (doc) => doc && { ...doc, toObject: () => ({ ...doc }) };
const queryOf = (value) => {
  const p = Promise.resolve(value);
  p.select = () => p; p.sort = () => p;
  return p;
};

User.findOne = (q) => queryOf(wrap(db.users.find((u) => matches(u, q))));
User.findById = (id) => queryOf(wrap(db.users.find((u) => String(u._id) === String(id))));
User.create = async (d) => { const u = { _id: oid(), ...d }; db.users.push(u); return u; };

Otp.findOne = async (q) => wrap(db.otps.find((o) => matches(o, q)));
Otp.deleteMany = async (q) => { db.otps = db.otps.filter((o) => !matches(o, q)); };
Otp.deleteOne = async (q) => { const i = db.otps.findIndex((o) => matches(o, q)); if (i >= 0) db.otps.splice(i, 1); };
Otp.create = async (d) => { const o = { _id: oid(), attempts: 0, ...d }; db.otps.push(o); return o; };
Otp.findOneAndUpdate = async (q, upd) => {
  const o = db.otps.find((x) => matches(x, q)); if (!o) return null;
  o.attempts = (o.attempts || 0) + upd.$inc.attempts; return wrap(o);
};
Otp.findOneAndDelete = async (q) => {
  const i = db.otps.findIndex((o) => matches(o, q)); if (i < 0) return null;
  return db.otps.splice(i, 1)[0];
};

let failNextHistoryCreate = false;
History.create = async (d) => {
  if (failNextHistoryCreate) { failNextHistoryCreate = false; throw new Error("simulated DB failure"); }
  const h = { _id: oid(), createdAt: new Date(), ...d, userId: String(d.userId) };
  db.history.push(h); return wrap(h);
};
// Mirrors MongoDB: an invalid $regex throws (as the real server would).
History.find = (q) => {
  const re = q.analysisName ? new RegExp(q.analysisName.$regex, q.analysisName.$options) : null;
  return queryOf(db.history.filter((h) => matches(h, { userId: q.userId }) && (!re || re.test(h.analysisName || ""))).map(wrap));
};
let failNextHistoryFind = false;
History.findOne = async (q) => {
  if (failNextHistoryFind) { failNextHistoryFind = false; const e = new Error("Cast to ObjectId failed for value \"secret-internal-detail\" at path \"_id\""); e.name = "CastError"; throw e; }
  return wrap(db.history.find((h) => matches(h, q)));
};
History.countDocuments = async (q) => db.history.filter((h) => matches(h, q)).length;
History.exists = async (q) => (db.history.some((h) => matches(h, q)) ? { _id: 1 } : null);
History.updateMany = async (q, u) => { for (const h of db.history) if (matches(h, q)) Object.assign(h, u.$set); };
History.deleteOne = async (q) => { db.history = db.history.filter((h) => !matches(h, q)); };

// Fake bucket: key -> { type, size, header }. Head/Get/Delete behave like S3
// (missing key → NotFound 404). s3FailOn[<CommandName>] = error makes that
// command throw (permission denied, outage, cleanup failure).
const s3Objects = new Map();
const s3FailOn = {};
const JPEG_HEADER = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01];
const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52];
const s3NotFound = () => Object.assign(new Error("NotFound"), { name: "NotFound", $metadata: { httpStatusCode: 404 } });
s3.send = async (cmd) => {
  const type = cmd.constructor.name;
  const key = cmd.input.Key;
  s3Calls.push({ type, key });
  if (s3FailOn[type]) throw s3FailOn[type];
  const obj = s3Objects.get(key);
  if (type === "HeadObjectCommand") {
    if (!obj) throw s3NotFound();
    return { ContentLength: obj.size, ContentType: obj.type };
  }
  if (type === "GetObjectCommand") {
    if (!obj) throw Object.assign(s3NotFound(), { name: "NoSuchKey" });
    assert.equal(cmd.input.Range, "bytes=0-15", "only the first 16 bytes are read");
    return { Body: { transformToByteArray: async () => Uint8Array.from(obj.header.slice(0, Math.min(16, obj.size))) } };
  }
  if (type === "DeleteObjectCommand") s3Objects.delete(key);
  return {};
};
const putObject = (key, { type = "image/jpeg", size = 2048, header } = {}) => {
  s3Objects.set(key, { type, size, header: header || (type === "image/png" ? PNG_HEADER : JPEG_HEADER) });
  return key;
};
const deletes = () => s3Calls.filter((c) => c.type === "DeleteObjectCommand");

// ---------- app under test (same mounts as server.js, minus DB/limiters) ----------
const { setupSocket } = require("../socket");
const app = express();
app.use(express.json());
app.use("/api/auth", require("../routes/auth"));
app.use("/api/history", require("../routes/history"));
app.use("/api/upload", require("../routes/upload"));
app.use("/api/contact", require("../routes/contactRoutes"));
app.use(require("../middleware/errorHandler"));
const server = http.createServer(app);
const io = setupSocket(server);
app.set("io", io);

let base;
const { io: ioClient } = require(path.join(__dirname, "../../../node_modules/socket.io-client"));

test.before(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { io.close(); server.close(); });

// ---------- helpers ----------
const mkUser = (name) => {
  const u = { _id: oid(), name, email: `${name.toLowerCase()}@example.com`, password: "x" };
  db.users.push(u);
  return { user: u, token: jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "1h" }) };
};
const call = async (method, url, { token, body } = {}) => {
  const res = await fetch(base + url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const keyFor = (userId) => `users/${userId}/${Date.now()}-${crypto.randomBytes(8).toString("hex")}`;
const historyBody = (imageKey) => ({
  analysisName: "Test look", imageKey, skinTone: "Medium", faceShape: "Oval",
  colors: ["#C19A6B"], colorsName: ["Camel"], avoidColors: [], avoidColorsName: []
});
const seedHistory = (userId, imageKey) => {
  const h = { _id: oid(), userId: String(userId), analysisName: "Seeded", imageKey, createdAt: new Date() };
  db.history.push(h); return h;
};

const A = mkUser("Alice");
const B = mkUser("Bob");

// ================= S3 ownership (D2) =================

test("upload key uses the authenticated user's id; client cannot choose it", async () => {
  const r = await call("POST", "/api/upload/generate-url", { token: A.token, body: { fileType: "image/jpeg" } });
  assert.equal(r.status, 200);
  assert.match(r.body.imageKey, new RegExp(`^users/${A.user._id}/\\d+-[0-9a-f]{16}$`));
  assert.ok(!r.body.imageKey.includes("undefined"));
  assert.match(r.body.uploadUrl, /X-Amz-Signature=/);
});

test("upload rejects non-JPEG/PNG content types", async () => {
  for (const fileType of ["image/heic", "text/html", "image/svg+xml", "application/octet-stream"]) {
    const r = await call("POST", "/api/upload/generate-url", { token: A.token, body: { fileType } });
    assert.equal(r.status, 400, fileType);
  }
  const png = await call("POST", "/api/upload/generate-url", { token: A.token, body: { fileType: "image/png" } });
  assert.equal(png.status, 200);
});

test("user A cannot save user B's image key (403)", async () => {
  const r = await call("POST", "/api/history/add", { token: A.token, body: historyBody(keyFor(B.user._id)) });
  assert.equal(r.status, 403);
  for (const k of ["users/undefined/1700000000000-0123456789abcdef", "users/../secret", "other/path.jpg"]) {
    const x = await call("POST", "/api/history/add", { token: A.token, body: historyBody(k) });
    assert.equal(x.status, 403, k);
  }
});

test("own key saves; owner gets a signed view URL; event shape unchanged", async () => {
  const key = putObject(keyFor(A.user._id));
  const r = await call("POST", "/api/history/add", { token: A.token, body: historyBody(key) });
  assert.equal(r.status, 201);
  assert.equal(r.body.success, true);
  const list = await call("GET", "/api/history/all", { token: A.token });
  const item = list.body.data.find((h) => h.imageKey === key);
  assert.match(item.imageUrl, /X-Amz-Signature=/);
});

test("user A cannot read user B's record or image", async () => {
  const bRec = seedHistory(B.user._id, keyFor(B.user._id));
  const r = await call("GET", `/api/history/${bRec._id}`, { token: A.token });
  assert.equal(r.status, 404);
  // A record of A's that points at B's key (possible before P5) gets no URL.
  const injected = seedHistory(A.user._id, bRec.imageKey);
  const r2 = await call("GET", `/api/history/${injected._id}`, { token: A.token });
  assert.equal(r2.status, 200);
  assert.equal(r2.body.data.imageUrl, null);
  const list = await call("GET", "/api/history/all", { token: A.token });
  assert.equal(list.body.data.find((h) => String(h._id) === String(injected._id)).imageUrl, null);
});

test("user A cannot delete user B's image", async () => {
  const bKey = keyFor(B.user._id);
  const bRec = seedHistory(B.user._id, bKey);
  s3Calls.length = 0;
  const r = await call("DELETE", `/api/history/delete/${bRec._id}`, { token: A.token });
  assert.equal(r.status, 404);
  const injected = seedHistory(A.user._id, bKey);
  const r2 = await call("DELETE", `/api/history/delete/${injected._id}`, { token: A.token });
  assert.equal(r2.status, 200);
  assert.equal(s3Calls.length, 0, "no S3 delete for a key A doesn't own");
  assert.ok(db.history.some((h) => String(h._id) === String(bRec._id)), "B's record intact");
});

test("owner delete removes own S3 object", async () => {
  const key = keyFor(A.user._id);
  const rec = seedHistory(A.user._id, key);
  s3Calls.length = 0;
  const r = await call("DELETE", `/api/history/delete/${rec._id}`, { token: A.token });
  assert.equal(r.status, 200);
  assert.deepEqual(s3Calls, [{ type: "DeleteObjectCommand", key }]);
});

test("delete removes the record first; an S3 failure afterwards still succeeds", async () => {
  const key = keyFor(A.user._id);
  const rec = seedHistory(A.user._id, key);
  const realSend = s3.send;
  let recordGoneWhenS3Called = null;
  s3.send = async () => {
    recordGoneWhenS3Called = !db.history.some((h) => String(h._id) === String(rec._id));
    throw new Error("S3 unavailable");
  };
  try {
    const r = await call("DELETE", `/api/history/delete/${rec._id}`, { token: A.token });
    assert.equal(r.status, 200);
    assert.equal(recordGoneWhenS3Called, true, "record deleted before the S3 object");
    assert.ok(!db.history.some((h) => String(h._id) === String(rec._id)));
  } finally {
    s3.send = realSend;
  }
});

test("legacy users/undefined/ keys: shown and deleted only when uniquely referenced", async () => {
  const uniqueKey = "users/undefined/1700000000001-aaaaaaaaaaaaaaaa";
  const own = seedHistory(A.user._id, uniqueKey);
  const r = await call("GET", `/api/history/${own._id}`, { token: A.token });
  assert.match(r.body.data.imageUrl, /X-Amz-Signature=/);

  const sharedKey = "users/undefined/1700000000002-bbbbbbbbbbbbbbbb";
  const aRec = seedHistory(A.user._id, sharedKey);
  seedHistory(B.user._id, sharedKey);
  const r2 = await call("GET", `/api/history/${aRec._id}`, { token: A.token });
  assert.equal(r2.body.data.imageUrl, null);
  s3Calls.length = 0;
  await call("DELETE", `/api/history/delete/${aRec._id}`, { token: A.token });
  assert.equal(s3Calls.length, 0, "shared legacy object is never deleted");

  s3Calls.length = 0;
  await call("DELETE", `/api/history/delete/${own._id}`, { token: A.token });
  assert.deepEqual(s3Calls, [{ type: "DeleteObjectCommand", key: uniqueKey }]);
});

test("deleting one report of a shared legacy key keeps the key blocked for the other account", async () => {
  const key = "users/undefined/1700000000003-cccccccccccccccc";
  const aRec = seedHistory(A.user._id, key);
  const bRec = seedHistory(B.user._id, key);
  s3Calls.length = 0;
  const del = await call("DELETE", `/api/history/delete/${aRec._id}`, { token: A.token });
  assert.equal(del.status, 200);
  // Only B's record references the key now, but it must stay blocked.
  const r = await call("GET", `/api/history/${bRec._id}`, { token: B.token });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.imageUrl, null);
  const list = await call("GET", "/api/history/all", { token: B.token });
  assert.equal(list.body.data.find((h) => String(h._id) === String(bRec._id)).imageUrl, null);
  await call("DELETE", `/api/history/delete/${bRec._id}`, { token: B.token });
  assert.equal(s3Calls.length, 0, "disputed legacy object is never deleted");
});

test("failed save removes the just-uploaded own object (orphan cleanup)", async () => {
  const key = putObject(keyFor(A.user._id));
  failNextHistoryCreate = true;
  s3Calls.length = 0;
  const r = await call("POST", "/api/history/add", { token: A.token, body: historyBody(key) });
  assert.equal(r.status, 500);
  assert.deepEqual(deletes(), [{ type: "DeleteObjectCommand", key }]);
});

// ================= JWT status (D5) =================

test("missing / invalid / expired / deleted-user tokens → 401 with session codes", async () => {
  const expectCode = async (token, code) => {
    const r = await call("GET", "/api/history/all", { token });
    assert.equal(r.status, 401);
    assert.equal(r.body.code, code);
    assert.equal(r.body.success, false);
    assert.equal(typeof r.body.message, "string");
  };
  await expectCode(undefined, "AUTH_TOKEN_MISSING");
  await expectCode("not-a-jwt", "AUTH_TOKEN_INVALID");
  await expectCode(jwt.sign({ id: A.user._id }, "other-secret"), "AUTH_TOKEN_INVALID");
  const expired = jwt.sign({ id: A.user._id, exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
  await expectCode(expired, "AUTH_TOKEN_EXPIRED");
  await expectCode(jwt.sign({ id: oid() }, process.env.JWT_SECRET), "AUTH_USER_DELETED");
  // Only HS256 is accepted.
  await expectCode(jwt.sign({ id: A.user._id }, process.env.JWT_SECRET, { algorithm: "HS512" }), "AUTH_TOKEN_INVALID");
  assert.equal((await call("POST", "/api/upload/generate-url", { token: expired, body: { fileType: "image/jpeg" } })).status, 401);
});

test("authenticated but not permitted → 403 (foreign image key)", async () => {
  const r = await call("POST", "/api/history/add", { token: B.token, body: historyBody(putObject(keyFor(A.user._id))) });
  assert.equal(r.status, 403);
  assert.equal(r.body.code, undefined, "403 carries no session code");
});

// ================= OTP (D6, D7) =================

const sendOtp = (email) => call("POST", "/api/auth/send-otp", { body: { email } });
const lastCode = () => /Your OTP is (\d{6})/.exec(sentMail.at(-1).text)?.[1];
const signup = (email, otp) => call("POST", "/api/auth/signup", { body: { name: "New User", email, password: "abc123", otp } });

test("OTP is stored hashed, never in plaintext", async () => {
  const email = "hash.check@example.com";
  const r = await sendOtp(email);
  assert.equal(r.status, 200);
  const code = lastCode();
  assert.match(code, /^\d{6}$/);
  const rec = db.otps.find((o) => o.email === email);
  assert.equal(rec.otp, undefined);
  assert.match(rec.otpHash, /^[0-9a-f]{64}$/);
  assert.ok(!rec.otpHash.includes(code));
  assert.equal(rec.attempts, 0);
});

test("wrong guesses are capped at 5; then even the right code fails", async () => {
  const email = "attempts@example.com";
  await sendOtp(email);
  const code = lastCode();
  const wrong = code === "123456" ? "654321" : "123456";
  for (let i = 0; i < 5; i++) {
    const r = await signup(email, wrong);
    assert.equal(r.status, 400);
    assert.equal(r.body.message, "Invalid or expired code. Please request a new one.");
  }
  assert.equal(db.otps.find((o) => o.email === email), undefined, "code invalidated at the limit");
  const r = await signup(email, code);
  assert.equal(r.status, 400);
});

test("expired OTP is rejected", async () => {
  const email = "expired@example.com";
  await sendOtp(email);
  const code = lastCode();
  db.otps.find((o) => o.email === email).expiresAt = new Date(Date.now() - 1000);
  const r = await signup(email, code);
  assert.equal(r.status, 400);
  assert.equal(r.body.message, "Invalid or expired code. Please request a new one.");
});

test("legacy plaintext OTP record cannot be used", async () => {
  const email = "legacy@example.com";
  db.otps.push({ _id: oid(), email, otp: "111111", expiresAt: new Date(Date.now() + 60000) });
  const r = await signup(email, "111111");
  assert.equal(r.status, 400);
});

test("correct OTP signs up once and is consumed", async () => {
  const email = "success@example.com";
  await sendOtp(email);
  const code = lastCode();
  const r = await signup(email, code);
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.deepEqual(Object.keys(r.body.user).sort(), ["email", "id", "name"]);
  assert.equal(db.otps.find((o) => o.email === email), undefined);
  assert.equal((await signup(email, code)).status, 400, "cannot reuse");
});

test("send-otp: same response whether or not the account exists", async () => {
  const before = sentMail.length;
  const existing = await sendOtp(A.user.email);
  const fresh = await sendOtp("brand.new@example.com");
  assert.equal(existing.status, fresh.status);
  assert.deepEqual(existing.body, fresh.body);
  assert.equal(sentMail.length, before + 2);
  assert.ok(!/Your OTP is/.test(sentMail[before].text), "existing account gets a notice, not a code");
  assert.equal(db.otps.find((o) => o.email === A.user.email), undefined);
});

test("login: unknown email and wrong password are indistinguishable", async () => {
  const bcrypt = require("bcryptjs");
  const u = { _id: oid(), name: "Carol", email: "carol@example.com", password: await bcrypt.hash("right123", 10) };
  db.users.push(u);
  const unknown = await call("POST", "/api/auth/login", { body: { email: "nobody@example.com", password: "whatever1" } });
  const wrong = await call("POST", "/api/auth/login", { body: { email: u.email, password: "wrong123" } });
  assert.equal(unknown.status, 401);
  assert.deepEqual(unknown, wrong);
  const ok = await call("POST", "/api/auth/login", { body: { email: u.email, password: "right123" } });
  assert.equal(ok.status, 200);
  assert.deepEqual(Object.keys(ok.body).sort(), ["token", "user"]);
});

// ================= Socket.IO (D4) =================

const connect = (token) => new Promise((resolve) => {
  const s = ioClient(base, { auth: token === undefined ? {} : { token }, reconnection: false, transports: ["websocket"] });
  s.on("connect", () => resolve({ s, ok: true }));
  s.on("connect_error", (e) => resolve({ s, ok: false, error: e.message }));
});

test("unauthenticated and invalid-token sockets are rejected", async () => {
  const none = await connect(undefined);
  assert.equal(none.ok, false); none.s.close();
  const bad = await connect("garbage");
  assert.equal(bad.ok, false); bad.s.close();
  const expired = await connect(jwt.sign({ id: A.user._id, exp: Math.floor(Date.now() / 1000) - 5 }, process.env.JWT_SECRET));
  assert.equal(expired.ok, false); expired.s.close();
});

test("analysis_completed reaches only the owner; spoofed join is ignored", async () => {
  const a = await connect(A.token);
  const b = await connect(B.token);
  assert.ok(a.ok && b.ok);
  b.s.emit("join", String(A.user._id)); // legacy client event; must not grant access
  const got = { a: [], b: [] };
  a.s.on("analysis_completed", (d) => got.a.push(d));
  b.s.on("analysis_completed", (d) => got.b.push(d));
  await new Promise((r) => setTimeout(r, 100));
  const r = await call("POST", "/api/history/add", { token: A.token, body: historyBody(putObject(keyFor(A.user._id))) });
  assert.equal(r.status, 201);
  await new Promise((r2) => setTimeout(r2, 200));
  assert.equal(got.a.length, 1);
  assert.deepEqual(Object.keys(got.a[0]).sort(), ["analysisId", "faceShape", "message", "skinTone"]);
  assert.equal(got.b.length, 0, "B receives nothing");
  a.s.close(); b.s.close();
});

test("reconnecting does not duplicate events", async () => {
  const a = await connect(A.token);
  a.s.disconnect();
  await new Promise((r) => setTimeout(r, 50));
  a.s.connect();
  await new Promise((r) => a.s.once("connect", r));
  let count = 0;
  a.s.on("analysis_completed", () => count++);
  await call("POST", "/api/history/add", { token: A.token, body: historyBody(putObject(keyFor(A.user._id))) });
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(count, 1);
  a.s.close();
});


// ================= P5.9A history hardening =================

test("search: regex metacharacters are matched literally (no 500)", async () => {
  const u = mkUser("Searcher");
  for (const name of ["Summer (beach)", "Look [1]", "plain look", "back\\slash", "dots.*here"]) seedHistory(u.user._id, keyFor(u.user._id)).analysisName = name;
  const cases = { "(": 1, "[": 1, ".*": 1, "\\": 1, "look": 2, "PLAIN": 1, "zzz": 0, "": 5 };
  for (const [q, expected] of Object.entries(cases)) {
    const r = await call("GET", "/api/history/all?search=" + encodeURIComponent(q), { token: u.token });
    assert.equal(r.status, 200, `search ${JSON.stringify(q)}`);
    assert.equal(r.body.data.length, expected, `search ${JSON.stringify(q)} results`);
  }
});

test("search: oversized input is truncated to 100 characters", async () => {
  const u = mkUser("LongSearch");
  seedHistory(u.user._id, keyFor(u.user._id)).analysisName = "a".repeat(100);
  const r = await call("GET", "/api/history/all?search=" + "a".repeat(2000), { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.length, 1, "first 100 characters still match");
});

test("search: array / object / malformed parameters are rejected safely", async () => {
  // Repeated parameter → array → rejected.
  const arr = await call("GET", "/api/history/all?search=a&search=b", { token: A.token });
  assert.equal(arr.status, 400);
  assert.deepEqual(arr.body, { success: false, message: "Invalid search query" });
  // Express 5's simple query parser keeps bracket keys literal ("search[$ne]"),
  // so no object reaches the query: search is absent and only own records return.
  for (const qs of ["search[$ne]=x", "search[a]=1"]) {
    const r = await call("GET", "/api/history/all?" + qs, { token: A.token });
    assert.equal(r.status, 200, qs);
    assert.ok(r.body.data.every((h) => h.userId === String(A.user._id)), qs + " returns only own records");
  }
  const pct = await call("GET", "/api/history/all?search=%E0%A4%A", { token: A.token });
  assert.ok([200, 400].includes(pct.status), "broken percent-encoding handled without 500");
});

test("invalid / missing ids → generic 404 for GET and DELETE (no DB query, no details)", async () => {
  const generic = { success: false, message: "History not found" };
  for (const id of ["not-a-valid-id", "123", "aaaaaaaaaaaa", "zzzzzzzzzzzzzzzzzzzzzzzz", "%24ne"]) {
    const g = await call("GET", "/api/history/" + id, { token: A.token });
    const d = await call("DELETE", "/api/history/delete/" + id, { token: A.token });
    assert.equal(g.status, 404, "GET " + id); assert.deepEqual(g.body, generic);
    assert.equal(d.status, 404, "DELETE " + id); assert.deepEqual(d.body, generic);
  }
  const missing = String(oid());
  assert.deepEqual((await call("GET", "/api/history/" + missing, { token: A.token })).body, generic);
  assert.equal((await call("DELETE", "/api/history/delete/" + missing, { token: A.token })).status, 404);
});

test("cross-user ids still return the same generic 404", async () => {
  const bRec = seedHistory(B.user._id, keyFor(B.user._id));
  const r = await call("GET", "/api/history/" + bRec._id, { token: A.token });
  assert.equal(r.status, 404);
  assert.deepEqual(r.body, { success: false, message: "History not found" });
});

test("server errors return a generic 500 without internal details", async () => {
  const rec = seedHistory(A.user._id, keyFor(A.user._id));
  failNextHistoryFind = true;
  const r = await call("GET", "/api/history/" + rec._id, { token: A.token });
  assert.equal(r.status, 500);
  assert.deepEqual(r.body, { success: false, message: "Internal Server Error" });
  assert.ok(!JSON.stringify(r.body).includes("secret-internal-detail"));
});

test("malformed JSON body keeps its 4xx client error", async () => {
  const res = await fetch(base + "/api/history/add", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + A.token }, body: "{bad json" });
  assert.equal(res.status, 400);
});

// ================= P5 final: S3 upload verification (Option A) =================

const MAX = 5 * 1024 * 1024;
const saveKey = (key, token = A.token) => call("POST", "/api/history/add", { token, body: historyBody(key) });
const recordsWith = (key) => db.history.filter((h) => h.imageKey === key).length;

test("S3: exactly 5,242,880 bytes is accepted (JPEG and PNG)", async () => {
  const jpg = putObject(keyFor(A.user._id), { size: MAX });
  assert.equal((await saveKey(jpg)).status, 201);
  const png = putObject(keyFor(A.user._id), { type: "image/png", size: MAX });
  assert.equal((await saveKey(png)).status, 201);
  assert.ok(s3Objects.has(jpg) && s3Objects.has(png), "valid objects are kept");
});

test("S3: 5,242,881 bytes → 413, own object deleted, no history", async () => {
  const key = putObject(keyFor(A.user._id), { size: MAX + 1 });
  s3Calls.length = 0;
  const r = await saveKey(key);
  assert.equal(r.status, 413);
  assert.equal(r.body.code, "IMAGE_TOO_LARGE");
  assert.deepEqual(deletes(), [{ type: "DeleteObjectCommand", key }]);
  assert.equal(recordsWith(key), 0);
});

test("S3: missing object → 400, never deleted, no history", async () => {
  const key = keyFor(A.user._id);
  s3Calls.length = 0;
  const r = await saveKey(key);
  assert.equal(r.status, 400);
  assert.equal(r.body.code, "IMAGE_NOT_FOUND");
  assert.equal(deletes().length, 0);
  assert.equal(recordsWith(key), 0);
});

test("S3: unsupported / missing Content-Type → 400, own object deleted", async () => {
  for (const type of ["image/gif", "text/html", "image/svg+xml", undefined, "IMAGE/JPEG"]) {
    const key = keyFor(A.user._id);
    s3Objects.set(key, { type, size: 2048, header: JPEG_HEADER });
    s3Calls.length = 0;
    const r = await saveKey(key);
    assert.equal(r.status, 400, String(type));
    assert.equal(r.body.code, "IMAGE_TYPE_INVALID");
    assert.deepEqual(deletes(), [{ type: "DeleteObjectCommand", key }]);
    assert.equal(recordsWith(key), 0);
  }
});

test("S3: metadata says JPEG but bytes are not (signature mismatch) → 400, deleted", async () => {
  const cases = [
    { type: "image/jpeg", header: PNG_HEADER },                         // PNG bytes, JPEG label
    { type: "image/png", header: JPEG_HEADER },                         // JPEG bytes, PNG label
    { type: "image/jpeg", header: [...Buffer.from("<html><script>x")] }, // HTML labelled JPEG
    { type: "image/jpeg", size: 0, header: [] },                        // zero-byte
    { type: "image/png", size: 4, header: PNG_HEADER.slice(0, 4) }       // truncated signature
  ];
  for (const c of cases) {
    const key = putObject(keyFor(A.user._id), c);
    s3Calls.length = 0;
    const r = await saveKey(key);
    assert.equal(r.status, 400);
    assert.equal(r.body.code, "IMAGE_CONTENT_INVALID");
    assert.deepEqual(deletes(), [{ type: "DeleteObjectCommand", key }]);
    assert.equal(recordsWith(key), 0);
  }
});

test("S3: foreign key → 403 with no S3 call at all (never deleted)", async () => {
  const bKey = putObject(keyFor(B.user._id), { size: MAX + 1 });
  s3Calls.length = 0;
  const r = await saveKey(bKey, A.token);
  assert.equal(r.status, 403);
  assert.equal(s3Calls.length, 0);
  assert.ok(s3Objects.has(bKey), "B's object untouched");
});

test("S3: cleanup failure → 500, no history, no AWS detail exposed", async () => {
  const key = putObject(keyFor(A.user._id), { size: MAX + 1 });
  s3FailOn.DeleteObjectCommand = Object.assign(new Error("SECRET-AWS-DETAIL"), { name: "AccessDenied", $metadata: { httpStatusCode: 403 } });
  try {
    const r = await saveKey(key);
    assert.equal(r.status, 500);
    assert.equal(r.body.code, "IMAGE_CLEANUP_FAILED");
    assert.ok(!JSON.stringify(r.body).includes("SECRET-AWS-DETAIL"));
    assert.equal(recordsWith(key), 0);
  } finally {
    delete s3FailOn.DeleteObjectCommand;
  }
});

test("S3: permission denied / outage on HeadObject or GetObject → 500 fail closed, nothing deleted", async () => {
  for (const cmd of ["HeadObjectCommand", "GetObjectCommand"]) {
    const key = putObject(keyFor(A.user._id));
    s3FailOn[cmd] = Object.assign(new Error("SECRET-AWS-DETAIL"), { name: "AccessDenied", $metadata: { httpStatusCode: 403 } });
    s3Calls.length = 0;
    try {
      const r = await saveKey(key);
      assert.equal(r.status, 500, cmd);
      assert.equal(r.body.code, "IMAGE_CHECK_FAILED");
      assert.ok(!JSON.stringify(r.body).includes("SECRET-AWS-DETAIL"));
      assert.equal(deletes().length, 0);
      assert.equal(recordsWith(key), 0);
    } finally {
      delete s3FailOn[cmd];
    }
  }
});

test("S3: object disappears between HeadObject and GetObject → 400, not deleted", async () => {
  const key = putObject(keyFor(A.user._id));
  const realSend = s3.send;
  s3.send = async (cmd) => {
    const out = await realSend(cmd);
    if (cmd.constructor.name === "HeadObjectCommand") s3Objects.delete(key);
    return out;
  };
  try {
    s3Calls.length = 0;
    const r = await saveKey(key);
    assert.equal(r.status, 400);
    assert.equal(r.body.code, "IMAGE_NOT_FOUND");
    assert.equal(deletes().length, 0);
  } finally {
    s3.send = realSend;
  }
});

// ---- Deleting rejected objects: only new, unreferenced uploads ----

// Key with an upload time `ageMs` in the past (negative = in the future).
const keyAged = (userId, ageMs) =>
  `users/${userId}/${Date.now() - ageMs}-${crypto.randomBytes(8).toString("hex")}`;
const HOUR = 60 * 60 * 1000;

test("S3: old referenced image that now fails the checks is never deleted", async () => {
  for (const ageMs of [HOUR, 0]) {           // old key, and a recent key already in a record
    const key = putObject(keyAged(A.user._id, ageMs), { size: MAX + 1 });
    const old = seedHistory(A.user._id, key);
    s3Calls.length = 0;
    const r = await saveKey(key);
    assert.equal(r.status, 413);
    assert.equal(r.body.code, "IMAGE_TOO_LARGE");
    assert.equal(deletes().length, 0, "referenced object kept");
    assert.ok(s3Objects.has(key));
    assert.equal(recordsWith(key), 1, "only the old record, no new one");
    assert.ok(db.history.some((h) => h._id === old._id && h.imageKey === key));
  }
});

test("S3: new, unreferenced invalid upload is deleted (and only that object)", async () => {
  const kept = putObject(keyFor(A.user._id));          // unrelated valid object
  const key = putObject(keyFor(A.user._id), { type: "image/jpeg", header: PNG_HEADER });
  s3Calls.length = 0;
  const r = await saveKey(key);
  assert.equal(r.status, 400);
  assert.equal(r.body.code, "IMAGE_CONTENT_INVALID");
  assert.deepEqual(deletes(), [{ type: "DeleteObjectCommand", key }]);
  assert.ok(!s3Objects.has(key) && s3Objects.has(kept));
  assert.equal(recordsWith(key), 0);
});

test("S3: old or future-dated unreferenced invalid object is rejected but not deleted", async () => {
  for (const ageMs of [HOUR, 16 * 60 * 1000, -10 * 60 * 1000]) {
    const key = putObject(keyAged(A.user._id, ageMs), { size: MAX + 1 });
    s3Calls.length = 0;
    const r = await saveKey(key);
    assert.equal(r.status, 413, String(ageMs));
    assert.equal(deletes().length, 0, `not deleted (age ${ageMs} ms)`);
    assert.ok(s3Objects.has(key));
    assert.equal(recordsWith(key), 0);
  }
});

test("S3: reference lookup fails → 500, nothing deleted, nothing saved", async () => {
  const key = putObject(keyFor(A.user._id), { size: MAX + 1 });
  const realExists = History.exists;
  History.exists = async () => { throw Object.assign(new Error("SECRET-DB-DETAIL"), { name: "MongoNetworkError" }); };
  try {
    s3Calls.length = 0;
    const r = await saveKey(key);
    assert.equal(r.status, 500);
    assert.equal(r.body.code, "IMAGE_CHECK_FAILED");
    assert.ok(!JSON.stringify(r.body).includes("SECRET-DB-DETAIL"));
    assert.equal(deletes().length, 0);
    assert.ok(s3Objects.has(key));
    assert.equal(recordsWith(key), 0);
  } finally {
    History.exists = realExists;
  }
});

test("failed save keeps old or referenced objects; lookup failure deletes nothing", async () => {
  // Valid but old (unreferenced) key: save fails → not deleted.
  const oldKey = putObject(keyAged(A.user._id, HOUR));
  failNextHistoryCreate = true;
  s3Calls.length = 0;
  assert.equal((await saveKey(oldKey)).status, 500);
  assert.equal(deletes().length, 0);

  // New key already used by a record: save fails → not deleted.
  const refKey = putObject(keyFor(A.user._id));
  seedHistory(A.user._id, refKey);
  failNextHistoryCreate = true;
  s3Calls.length = 0;
  assert.equal((await saveKey(refKey)).status, 500);
  assert.equal(deletes().length, 0);

  // New key, reference lookup fails during cleanup: not deleted.
  const newKey = putObject(keyFor(A.user._id));
  const realExists = History.exists;
  History.exists = async () => { throw new Error("db down"); };
  failNextHistoryCreate = true;
  s3Calls.length = 0;
  try {
    assert.equal((await saveKey(newKey)).status, 500);
    assert.equal(deletes().length, 0);
  } finally {
    History.exists = realExists;
  }
});

test("isNewUploadKey: own, 13-digit timestamp, at most 15 minutes old, not in the future", () => {
  const { isNewUploadKey } = require("../utils/imageOwnership");
  const now = 1_800_000_000_000;
  const id = String(A.user._id);
  const k = (ts, owner = id) => `users/${owner}/${ts}-0123456789abcdef`;
  assert.equal(isNewUploadKey(k(now), id, now), true);
  assert.equal(isNewUploadKey(k(now - 15 * 60 * 1000), id, now), true);
  assert.equal(isNewUploadKey(k(now - 15 * 60 * 1000 - 1), id, now), false);
  assert.equal(isNewUploadKey(k(now + 60 * 1000), id, now), true);       // small clock skew
  assert.equal(isNewUploadKey(k(now + 60 * 1000 + 1), id, now), false);
  assert.equal(isNewUploadKey(k(1_800_000_000), id, now), false);        // 10-digit (seconds): unreadable as new
  assert.equal(isNewUploadKey(k(now, String(B.user._id)), id, now), false);
  assert.equal(isNewUploadKey(`users/undefined/${now}-0123456789abcdef`, id, now), false);
  assert.equal(isNewUploadKey(null, id, now), false);
});

// ================= P5 final: chatbot token =================

const issueChatToken = (token) => call("POST", "/api/auth/chatbot-token", { token });

test("chatbot token: 3-minute HS256 token with exact claims", async () => {
  const r = await issueChatToken(A.token);
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.body).sort(), ["expiresIn", "success", "token"]);
  assert.equal(r.body.expiresIn, 180);
  const header = JSON.parse(Buffer.from(r.body.token.split(".")[0], "base64url"));
  assert.equal(header.alg, "HS256");
  const c = jwt.verify(r.body.token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  assert.equal(c.sub, String(A.user._id));
  assert.equal(c.purpose, "chatbot");
  assert.equal(c.iss, "angelic-node");
  assert.equal(c.aud, "angelic-python-chat");
  assert.equal(c.exp - c.iat, 180);
  assert.equal(c.id, undefined, "no session identity claim");
});

test("chatbot token: requires a valid session; deleted account cannot get one", async () => {
  assert.equal((await issueChatToken()).status, 401);
  assert.equal((await issueChatToken("garbage")).status, 401);
  const ghost = mkUser("Ghost");
  db.users = db.users.filter((u) => u !== ghost.user);
  const r = await issueChatToken(ghost.token);
  assert.equal(r.status, 401);
  assert.equal(r.body.code, "AUTH_USER_DELETED");
  assert.ok(!("token" in r.body));
});

test("chatbot token cannot be used as a Node session (wrong endpoint) or to mint another", async () => {
  const chat = (await issueChatToken(A.token)).body.token;
  const r = await call("GET", "/api/history/all", { token: chat });
  assert.equal(r.status, 401);
  assert.equal(r.body.code, "AUTH_TOKEN_INVALID");
  assert.equal((await issueChatToken(chat)).status, 401);
  assert.equal((await call("POST", "/api/upload/generate-url", { token: chat, body: { fileType: "image/jpeg" } })).status, 401);
});

test("chatbot token cannot open a Socket.IO connection", async () => {
  const chat = (await issueChatToken(A.token)).body.token;
  const c = await connect(chat);
  c.s.close();
  assert.equal(c.ok, false);
});

test("chatbot token issuance: missing JWT secret → 500 with no token or detail", async () => {
  // Call the route handler directly (after auth would have run) with the
  // secret removed, so only the signing step sees the misconfiguration.
  const router = require("../routes/auth");
  const layer = router.stack.find((l) => l.route?.path === "/chatbot-token");
  const handler = layer.route.stack[layer.route.stack.length - 1].handle;
  let status; let body;
  const res = { status(s) { status = s; return this; }, json(b) { body = b; return this; } };
  const saved = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "";
  try {
    handler({ user: A.user }, res);
  } finally {
    process.env.JWT_SECRET = saved;
  }
  assert.equal(status, 500);
  assert.equal(body.success, false);
  assert.ok(!("token" in body));
});

test("login: wrong password 401 carries no session code (frontend keeps the session)", async () => {
  const r = await call("POST", "/api/auth/login", { body: { email: A.user.email, password: "wrong-pass" } });
  assert.equal(r.status, 401);
  assert.equal(r.body.code, undefined);
});

// ================= P5 final: contact =================

const contact = (body, token = A.token) => call("POST", "/api/contact", { token, body });

test("contact: fixed recipient and subject; client cannot set to/subject/cc", async () => {
  sentMail.length = 0;
  const ok = await contact({ phone: "", message: "Hello" });
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body, { success: true, message: "Message sent successfully" });
  assert.equal(sentMail[0].to, "contact@example.test");
  assert.equal(sentMail[0].subject, "Angelic Contact Request");
  for (const extra of [{ to: "x@evil.test" }, { subject: "Hi\r\nBcc: x@evil.test" }, { cc: "x@evil.test" }, { email: "x@evil.test" }]) {
    sentMail.length = 0;
    const r = await contact({ message: "Hello", ...extra });
    assert.equal(r.status, 400, JSON.stringify(extra));
    assert.equal(sentMail.length, 0);
  }
});

test("contact: HTML and script payloads are escaped in the email body", async () => {
  sentMail.length = 0;
  const payload = `<script>alert(1)</script><img src=x onerror=alert(1)> "q" 'a' & done`;
  const r = await contact({ message: payload, phone: "+91 98765 43210" });
  assert.equal(r.status, 200);
  const { html, text } = sentMail[0];
  assert.ok(!html.includes("<script>") && !html.includes("<img"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(html.includes("&quot;q&quot; &#39;a&#39; &amp; done"));
  assert.ok(text.includes(payload), "plain-text part keeps the original text");
  assert.ok(html.includes("+919876543210"), "phone normalized");
});

test("contact: account name with HTML / CRLF never reaches headers unescaped", async () => {
  const evil = mkUser("Eve");
  evil.user.name = "<b>Eve</b>\r\nBcc: x@evil.test";
  evil.user.email = "eve@example.com\r\nBcc: x@evil.test";
  sentMail.length = 0;
  const r = await contact({ message: "hi" }, evil.token);
  assert.equal(r.status, 200);
  const m = sentMail[0];
  assert.equal(m.subject, "Angelic Contact Request");
  assert.equal(m.replyTo, undefined, "invalid account email is not used as Reply-To");
  assert.ok(!m.html.includes("<b>Eve</b>"));
  assert.ok(!/[\r\n]/.test(m.to + m.subject + (m.replyTo || "")));
});

test("contact: message limits, CRLF in message is allowed only as body text, Unicode kept", async () => {
  sentMail.length = 0;
  assert.equal((await contact({ message: "x".repeat(2000) })).status, 200);
  const long = await contact({ message: "x".repeat(2001) });
  assert.equal(long.status, 400);
  assert.match(long.body.message, /max 2000/);
  assert.equal((await contact({ message: "   " })).status, 400);
  assert.equal((await contact({})).status, 400);
  const uni = "नमस्ते 👋 Grüße — 你好";
  sentMail.length = 0;
  assert.equal((await contact({ message: uni })).status, 200);
  assert.ok(sentMail[0].html.includes(uni) && sentMail[0].text.includes(uni));
  sentMail.length = 0;
  assert.equal((await contact({ message: "line1\r\nBcc: x@evil.test" })).status, 200);
  assert.equal(sentMail[0].subject, "Angelic Contact Request");
  assert.equal(sentMail[0].to, "contact@example.test");
});

test("contact: invalid field types are rejected with the usual shape", async () => {
  for (const body of [{ message: 123 }, { message: ["a"] }, { message: { $gt: "" } }, { message: "hi", phone: 9876543210 }, { message: "hi", phone: ["1"] }]) {
    const r = await contact(body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.body.success, false);
    assert.equal(typeof r.body.message, "string");
  }
});

test("contact: phone rule (optional +, spaces/hyphens stripped, 8–15 digits)", async () => {
  for (const phone of ["+91 98765 43210", "98765-43210", "+14155552671", "12345678", "123456789012345", ""]) {
    assert.equal((await contact({ message: "hi", phone })).status, 200, phone);
  }
  for (const phone of ["1234567", "1234567890123456", "++919876543210", "+91(987)654-3210", "91+98765432", "abcdefghij", "+"]) {
    assert.equal((await contact({ message: "hi", phone })).status, 400, phone);
  }
});

test("contact: requires a session; mail failure returns generic 500", async () => {
  assert.equal((await contact({ message: "hi" }, null)).status, 401);
  const nodemailerMod = require("nodemailer");
  const real = nodemailerMod.createTransport;
  nodemailerMod.createTransport = () => ({ sendMail: async () => { throw Object.assign(new Error("SECRET-SMTP"), { code: "EAUTH" }); } });
  try {
    const r = await contact({ message: "hi" });
    assert.equal(r.status, 500);
    assert.deepEqual(r.body, { success: false, message: "Failed to send message" });
  } finally {
    nodemailerMod.createTransport = real;
  }
});

// ================= P5 final: rate limiters (in-memory) =================

const limiterApp = async (mw, mount = "/x") => {
  const a = express();
  a.use(mount, mw, (req, res) => res.json({ ok: true }));
  const srv = http.createServer(a);
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  return { srv, url: `http://127.0.0.1:${srv.address().port}` };
};

test("contactLimiter: 10 per 15 minutes per IP, then 429 with the usual shape", async () => {
  const { contactLimiter } = require("../middleware/rateLimiter");
  const { srv, url } = await limiterApp(contactLimiter);
  try {
    for (let i = 0; i < 10; i++) assert.equal((await fetch(url + "/x", { method: "POST" })).status, 200);
    const r = await fetch(url + "/x", { method: "POST" });
    assert.equal(r.status, 429);
    assert.equal((await r.json()).success, false);
  } finally { srv.close(); }
});

test("authLimiter skips /chatbot-token; chatbotTokenLimiter allows 30 then 429", async () => {
  const { authLimiter, chatbotTokenLimiter } = require("../middleware/rateLimiter");
  const a = await limiterApp(authLimiter, "/api/auth");
  const c = await limiterApp(chatbotTokenLimiter);
  try {
    for (let i = 0; i < 15; i++) assert.equal((await fetch(a.url + "/api/auth/chatbot-token", { method: "POST" })).status, 200);
    for (let i = 0; i < 10; i++) assert.equal((await fetch(a.url + "/api/auth/login", { method: "POST" })).status, 200);
    assert.equal((await fetch(a.url + "/api/auth/login", { method: "POST" })).status, 429);
    for (let i = 0; i < 30; i++) assert.equal((await fetch(c.url + "/x", { method: "POST" })).status, 200);
    assert.equal((await fetch(c.url + "/x", { method: "POST" })).status, 429);
  } finally { a.srv.close(); c.srv.close(); }
});


// ================= Cloudinary storage (STORAGE_PROVIDER=cloudinary) =================
// The Cloudinary SDK is stubbed: nothing contacts Cloudinary.

const cloudinarySdk = require("cloudinary").v2;
const cloudObjects = new Map(); // public_id -> { bytes, format }
const cloudCalls = [];
let cloudFail = null; // error thrown by api.resource (credentials, outage)
cloudinarySdk.api.resource = async (id, opts) => {
  cloudCalls.push({ type: "resource", id, opts });
  if (cloudFail) throw cloudFail;
  const obj = cloudObjects.get(id);
  if (!obj) throw { error: { message: "Resource not found", http_code: 404 } };
  return { public_id: id, ...obj };
};
cloudinarySdk.uploader.destroy = async (id, opts) => {
  cloudCalls.push({ type: "destroy", id, opts });
  const had = cloudObjects.delete(id);
  return { result: had ? "ok" : "not found" };
};
const cloudDestroys = () => cloudCalls.filter((c) => c.type === "destroy");

const withCloudinary = async (fn) => {
  process.env.STORAGE_PROVIDER = "cloudinary";
  try { await fn(); } finally { process.env.STORAGE_PROVIDER = "s3"; cloudFail = null; }
};

test("Cloudinary: upload link is signed, scoped to the user's key, private, JPEG/PNG only", () => withCloudinary(async () => {
  const r = await call("POST", "/api/upload/generate-url", { token: A.token, body: { fileType: "image/jpeg" } });
  assert.equal(r.status, 200);
  assert.equal(r.body.provider, "cloudinary");
  assert.equal(r.body.uploadUrl, "https://api.cloudinary.com/v1_1/angelic-test-cloud/image/upload");
  const f = r.body.uploadFields;
  assert.equal(f.public_id, r.body.imageKey);
  assert.ok(r.body.imageKey.startsWith(`users/${A.user._id}/`));
  assert.equal(f.type, "authenticated");
  assert.equal(f.allowed_formats, "jpg,png");
  assert.equal(String(f.overwrite), "false");
  const { api_key: apiKey, signature, ...signed } = f;
  assert.equal(apiKey, process.env.CLOUDINARY_API_KEY);
  assert.equal(signature, cloudinarySdk.utils.api_sign_request(signed, process.env.CLOUDINARY_API_SECRET));
  assert.ok(!JSON.stringify(r.body).includes(process.env.CLOUDINARY_API_SECRET), "secret never sent");
  assert.equal(r.body.imageUrl, null);
}));

test("Cloudinary: missing settings → 500 without details", async () => {
  const saved = process.env.CLOUDINARY_API_SECRET;
  delete process.env.CLOUDINARY_API_SECRET;
  // The client is configured lazily once; load a fresh copy for this check.
  const modPath = require.resolve("../utils/cloudinaryStorage");
  const cached = require.cache[modPath];
  delete require.cache[modPath];
  try {
    const fresh = require("../utils/cloudinaryStorage");
    assert.throws(() => fresh.createUpload("users/x/1-a"), { name: "StorageNotConfigured" });
  } finally {
    process.env.CLOUDINARY_API_SECRET = saved;
    require.cache[modPath] = cached;
  }
});

test("Cloudinary: valid upload saves with storageProvider and a signed private view URL", () => withCloudinary(async () => {
  const key = keyFor(A.user._id);
  cloudObjects.set(key, { bytes: MAX, format: "jpg" });
  s3Calls.length = 0;
  const r = await saveKey(key);
  assert.equal(r.status, 201);
  const rec = db.history.find((h) => h.imageKey === key);
  assert.equal(rec.storageProvider, "cloudinary");
  assert.equal(s3Calls.length, 0, "S3 is not used");
  const list = await call("GET", "/api/history/all", { token: A.token });
  const item = list.body.data.find((h) => h.imageKey === key);
  assert.match(item.imageUrl, /^https:\/\/res\.cloudinary\.com\/angelic-test-cloud\/image\/authenticated\/s--[A-Za-z0-9_-]{8}--\//);
}));

test("Cloudinary: too large / wrong format → rejected and the new upload is destroyed", () => withCloudinary(async () => {
  const big = keyFor(A.user._id);
  cloudObjects.set(big, { bytes: MAX + 1, format: "jpg" });
  cloudCalls.length = 0;
  const r1 = await saveKey(big);
  assert.equal(r1.status, 413);
  assert.equal(r1.body.code, "IMAGE_TOO_LARGE");
  assert.deepEqual(cloudDestroys().map((c) => c.id), [big]);
  assert.equal(recordsWith(big), 0);

  const gif = keyFor(A.user._id);
  cloudObjects.set(gif, { bytes: 1024, format: "gif" });
  cloudCalls.length = 0;
  const r2 = await saveKey(gif);
  assert.equal(r2.status, 400);
  assert.equal(r2.body.code, "IMAGE_TYPE_INVALID");
  assert.deepEqual(cloudDestroys().map((c) => c.id), [gif]);
}));

test("Cloudinary: missing upload → 400 never destroyed; API failure → 500 fail closed", () => withCloudinary(async () => {
  const missing = keyFor(A.user._id);
  cloudCalls.length = 0;
  const r1 = await saveKey(missing);
  assert.equal(r1.status, 400);
  assert.equal(r1.body.code, "IMAGE_NOT_FOUND");
  assert.equal(cloudDestroys().length, 0);

  const key = keyFor(A.user._id);
  cloudObjects.set(key, { bytes: 1024, format: "jpg" });
  cloudFail = { error: { message: "SECRET-CLOUDINARY-DETAIL", http_code: 401 } };
  cloudCalls.length = 0;
  const r2 = await saveKey(key);
  assert.equal(r2.status, 500);
  assert.equal(r2.body.code, "IMAGE_CHECK_FAILED");
  assert.ok(!JSON.stringify(r2.body).includes("SECRET-CLOUDINARY-DETAIL"));
  assert.equal(cloudDestroys().length, 0);
  assert.equal(recordsWith(key), 0);
}));

test("Cloudinary: foreign key → 403 with no Cloudinary call", () => withCloudinary(async () => {
  const bKey = keyFor(B.user._id);
  cloudObjects.set(bKey, { bytes: 1024, format: "jpg" });
  cloudCalls.length = 0;
  assert.equal((await saveKey(bKey)).status, 403);
  assert.equal(cloudCalls.length, 0);
  assert.ok(cloudObjects.has(bKey));
}));

test("Cloudinary: delete goes to each record's own storage (old S3 records keep working)", () => withCloudinary(async () => {
  const cKey = keyFor(A.user._id);
  cloudObjects.set(cKey, { bytes: 1024, format: "png" });
  const cRec = seedHistory(A.user._id, cKey);
  cRec.storageProvider = "cloudinary";
  const sKey = putObject(keyFor(A.user._id));
  const sRec = seedHistory(A.user._id, sKey); // no storageProvider = S3

  const got = await call("GET", `/api/history/${sRec._id}`, { token: A.token });
  assert.match(got.body.data.imageUrl, /amazonaws\.com/, "old record still uses S3 view links");

  cloudCalls.length = 0; s3Calls.length = 0;
  assert.equal((await call("DELETE", `/api/history/delete/${cRec._id}`, { token: A.token })).status, 200);
  assert.deepEqual(cloudDestroys().map((c) => c.id), [cKey]);
  assert.equal(s3Calls.length, 0);

  cloudCalls.length = 0; s3Calls.length = 0;
  assert.equal((await call("DELETE", `/api/history/delete/${sRec._id}`, { token: A.token })).status, 200);
  assert.deepEqual(s3Calls, [{ type: "DeleteObjectCommand", key: sKey }]);
  assert.equal(cloudCalls.length, 0);
}));

test("Cloudinary: a record whose storage is not configured shows no photo, the list still loads", async () => {
  const key = keyFor(A.user._id);
  const rec = seedHistory(A.user._id, key);
  rec.storageProvider = "cloudinary";
  const cloud = require("../utils/storage").forProvider("cloudinary");
  const realView = cloud.viewUrl;
  cloud.viewUrl = async () => { throw Object.assign(new Error("x"), { name: "StorageNotConfigured" }); };
  try {
    const list = await call("GET", "/api/history/all", { token: A.token });
    assert.equal(list.status, 200);
    assert.equal(list.body.data.find((h) => h.imageKey === key).imageUrl, null);
  } finally {
    cloud.viewUrl = realView;
  }
});
