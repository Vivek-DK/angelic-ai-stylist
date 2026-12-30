# Angelic — Environment & Local Setup

Three services, deployed separately: the frontend on Vercel, the Node API on Render, and the Python API on Render (Python hosting still to be confirmed). No single domain or reverse proxy is used.

```
Browser ──► Vercel (React/Vite)
   ├──► Node API  (Express, Socket.IO)  ──► MongoDB, AWS S3, Gmail SMTP
   └──► Python API (FastAPI /stone, /api/chat) ──► OpenRouter
```

Real `.env` files are gitignored. Each service has a committed `.env.example` with **names and placeholders only**. Never put secrets in `VITE_` variables: Vite bundles them into the browser.

## Variables

| Service | File | Variable | Purpose |
|---|---|---|---|
| Frontend | `.env.local` (repo root) | `VITE_NODE_API_URL` | Node API base URL |
| | | `VITE_PYTHON_API_URL` | Python API base URL |
| Node | `backend/node/.env` | `PORT` | Listen port (default 5001) |
| | | `MONGO_URI` | MongoDB connection string |
| | | `JWT_SECRET` | JWT signing secret; also derives the OTP hashing key |
| | | `MAIL_USER`, `MAIL_PASS` | Gmail sender (App Password) |
| | | `CONTACT_EMAIL` | Inbox for contact-form messages (optional, defaults to `MAIL_USER`) |
| | | `STORAGE_PROVIDER` | Lookbook photo storage: `cloudinary`, or `s3` (default when unset) |
| | | `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_BUCKET_NAME` | S3 photo storage (also needed to show older S3 photos) |
| | | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary photo storage (when `STORAGE_PROVIDER=cloudinary`) |
| Python | `backend/python/.env` | `OPENROUTER_API_KEY` | Chatbot model access |
| | | `JWT_SECRET` | **Same value as Node's**; verifies the 3-minute chatbot tokens Node issues for `/api/chat` |

Not used by the code (safe to drop from real env files when convenient): `VITE_NODE_URL`, `RAPIDAPI_KEY`.

Cloudinary storage (`backend/node/utils/cloudinaryStorage.js`, switched by `utils/storage.js`): Node signs a direct browser upload (`public_id` = the same `users/<id>/<timestamp>-<hex>` key, `type: authenticated`, `allowed_formats: jpg,png`, `overwrite: false`). `/api/history/add` checks the stored image through the Admin API (exists, at most 5,242,880 bytes, format jpg/png; Cloudinary decodes every upload) with the same codes and deletion rules as S3. Photos are private and shown through signed delivery URLs; unlike S3 links these do not expire. Each history record stores `storageProvider` (missing = S3), so old S3 photos still use S3.

## Local development

1. `cp .env.example .env.local`, `cp backend/node/.env.example backend/node/.env`, `cp backend/python/.env.example backend/python/.env`, then fill in test values.
2. Ports: Node defaults to **5001** (5000 is often taken by macOS AirPlay). The frontend's built-in fallback is 5000, so **set `VITE_NODE_API_URL`** to the Node port; don't rely on the fallback.
3. Start the services:
   - Node: `cd backend/node && npm run dev`
   - Python: `cd backend/python && uvicorn main:app --reload --port 8000`. Run it from `backend/python`.
   - Frontend: `npm run dev` (http://localhost:5173, already in both CORS allowlists).
4. `src/.env` is **not** read by Vite. Use the root `.env.local`.

## Isolated integration testing (required before production checks)

Use resources that are separate from production:
- a throwaway MongoDB database;
- a test S3 bucket with CORS allowing `PUT`/`GET` from `http://localhost:5173`;
- a test Gmail sender (or other test inbox);
- an OpenRouter key with a spending limit;
- synthetic users and licensed or synthetic photos.

Never point local tests at production credentials or data.

Automated security tests run without any of these: they use stubs, synthetic data and local-only servers.
- `node --test backend/node/tests/*.test.js`
- `cd backend/python && venv/bin/python -m unittest discover -s tests -v`

## Production configuration

**Vercel (frontend):** set `VITE_NODE_API_URL` and `VITE_PYTHON_API_URL` to the Render service URLs. These are build-time values, so redeploy after changing them.

**Render — Node API:**
- Set every Node variable above.
- The CORS allowlist in `server.js` must include the Vercel origin (currently `https://angelic-viv.vercel.app`).

**Render — Python API:**
- Set `OPENROUTER_API_KEY` and `JWT_SECRET` (identical to Node's). Without `JWT_SECRET`, every chatbot request is rejected (401).
- The start command must run from `backend/python`.

**`trust proxy` (not yet configured):** `server.js` does not set Express `trust proxy`. Behind Render's proxy, `express-rate-limit` may then see the proxy's address for every user, so all users would share one rate-limit bucket. The repository has no Render configuration (no `render.yaml`), so the number of proxy hops could not be verified. Before changing anything:
1. Deploy the current code to a staging Render service.
2. Temporarily log `req.ip`, `req.ips` and the `X-Forwarded-For` header for one request from a known client IP.
3. If exactly one proxy hop is confirmed, set `app.set("trust proxy", 1)` in `server.js` (never `true`, which trusts client-supplied headers).

## Known limits of the current safeguards
- Chatbot rate limits (20 messages per user per 10 min; 300 per hour overall) are kept **in memory**. They reset on restart and aren't shared across instances. A shared store such as Redis would need separate approval.
- Node rate limits (`express-rate-limit`) are also in memory: login/signup/OTP 10 per 15 min, chatbot tokens 30 per 15 min, contact 10 per 15 min, history 50 per 15 min (all per IP). There is no distributed protection across instances; Redis is deliberately not added (needs separate approval), and the per-IP keys depend on the `trust proxy` setting above.
- S3 uploads: presigned PUT is unchanged and does not limit size by itself. `/api/history/add` checks the stored object before saving: owner prefix, exists, at most 5,242,880 bytes, `image/jpeg`/`image/png`, and a matching JPEG/PNG signature in the first 16 bytes. Only a new upload is deleted: the user's own key, timestamp at most 15 minutes old (`isNewUploadKey`), and no history record referencing it. Old or referenced objects are never deleted; if the reference lookup fails → 500 `IMAGE_CHECK_FAILED` and nothing is deleted. The signature check is not a full image decode (a valid header followed by junk passes); full decoding is future hardening.
- S3 IAM for the Node credentials: `s3:PutObject` (presigned upload), `s3:GetObject` (view URLs, HeadObject and the ranged signature read), `s3:DeleteObject` (history delete and rejected-upload cleanup). Without `s3:ListBucket`, S3 answers a missing key with 403, which Node treats as an AWS error (500, no history), not as "missing".
- Chatbot tokens: Node issues a 3-minute chatbot-only token (`POST /api/auth/chatbot-token`), and Python accepts only that token. A token issued just before account deletion or logout stays usable for at most about 3 minutes (accepted risk).
