# Angelic

A fashion web app that turns one photo into a personal style profile. Angelic estimates your skin tone and face shape, suggests colours to wear and avoid, and includes an AI adviser for outfit questions.

**[Live site](https://angelic-viv.vercel.app/)** | **[Report an issue](https://github.com/Vivek-DK/angelic-ai-stylist/issues)**

The live site runs an earlier version and does not yet include everything described here.

![Home page with the headline Find the Shades That Define You](screenshots/home_page.png)

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Security](#security)
- [Testing](#testing)
- [Project progress](#project-progress)
- [Current limits](#current-limits)
- [Project structure](#project-structure)

## Features

**Analysis**

- Upload a JPG or PNG and get a skin tone, undertone, season and face shape
- See colours that suit you and colours to avoid, with names and hex codes
- See how close the tone match is and how confident the face-shape model is
- Try it without an account; photos are compressed in the browser before upload

**Saved reports**

- Save an analysis under your own name for it, then search, open or delete it
- Download a report as a PDF
- Share a report link, which opens only for the account that owns it

**Fashion Adviser**

- Ask about outfits, colours and styling, by typing or by voice in supported browsers
- Get answers that use your latest analysis
- Stay on topic: the adviser is instructed to answer fashion questions only

**Account and interface**

- Sign up with an email code, manage a profile and contact the team
- Receive live notifications while signed in
- Use light or dark mode, on desktop or mobile

## Screenshots

The interface is still being redesigned. These images show an earlier version, so some labels, scores and chat replies differ from the current app.

### Upload a photo

![Analysis page with an upload area](screenshots/Analysis_page.png)

### Results

![Results with skin tone, face shape, colours that suit you and colours to avoid](screenshots/result.jpeg)

### Fashion Adviser

![Fashion Adviser chat window](screenshots/chat_bot.png)

## How it works

```mermaid
flowchart LR
    B[Browser<br/>React] -->|photo, chat| P[Python API<br/>FastAPI]
    B -->|login, history, contact| N[Node API<br/>Express, Socket.IO]
    B -->|photo upload| S[(AWS S3)]
    N --> M[(MongoDB)]
    N --> S
    N --> G[Gmail]
    P --> O[OpenRouter]
```

1. **Prepare:** the browser compresses the photo to about 1 MB and at most 1200 px.
2. **Skin tone:** the Python service finds the main skin colour and matches it to the nearest reference tone.
3. **Face shape:** MediaPipe locates the face, and a scikit-learn model picks Heart, Oblong, Oval, Round or Square.
4. **Colours:** suggestions are chosen from the depth of the skin tone, from Fair to Dark.
5. **Save:** for signed-in users, the photo goes straight to S3 through a signed link. Node checks the file before it saves the report.

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | React 19, Vite 7, Tailwind CSS 4, React Router, Axios, Framer Motion |
| Node API | Node.js, Express 5, Mongoose, Socket.IO, Joi, Nodemailer |
| Python API | FastAPI, MediaPipe, scikit-learn, skin-tone-classifier |
| Data and storage | MongoDB, AWS S3 |
| AI chat | Language model through OpenRouter |
| Authentication | JSON Web Tokens, bcrypt, email codes |
| Hosting | Vercel (frontend), Render (backend) |

## Getting started

### Prerequisites

- Node.js 20.19+ or 22.12+
- Python 3.9
- A MongoDB database, an S3 bucket, a Gmail app password and an [OpenRouter](https://openrouter.ai) key

Photo analysis needs only the frontend and the Python API. Accounts, saved reports, chat and contact also need the Node API and the services above.

### 1. Clone and configure

```bash
git clone https://github.com/Vivek-DK/angelic-ai-stylist.git
cd angelic-ai-stylist
cp .env.example .env.local
cp backend/node/.env.example backend/node/.env
cp backend/python/.env.example backend/python/.env
```

Fill in the three new files using [Environment variables](#environment-variables). Git ignores them.

### 2. Start the Python API

```bash
cd backend/python
python3.9 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 3. Start the Node API

In a second terminal, from the project root:

```bash
cd backend/node
npm install
npm run dev
```

### 4. Start the frontend

In a third terminal, from the project root:

```bash
npm install
npm run dev
```

The app opens at `http://localhost:5173`. Keep this port, because both APIs allow requests from it.

## Environment variables

| File | Variable | Purpose |
| --- | --- | --- |
| `.env.local` | `VITE_NODE_API_URL` | Node API address, `http://localhost:5001` locally |
| | `VITE_PYTHON_API_URL` | Python API address, `http://127.0.0.1:8000` locally |
| `backend/node/.env` | `PORT` | Server port, `5001` by default |
| | `MONGO_URI` | MongoDB connection string |
| | `JWT_SECRET` | Long random string that signs tokens |
| | `MAIL_USER`, `MAIL_PASS` | Gmail address and app password |
| | `CONTACT_EMAIL` | Inbox for contact messages, optional |
| | `AWS_REGION`, `AWS_BUCKET_NAME` | S3 bucket location and name |
| | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | S3 credentials |
| `backend/python/.env` | `OPENROUTER_API_KEY` | Key for the Fashion Adviser |
| | `JWT_SECRET` | Must match the Node value |

Values starting with `VITE_` are visible in the browser, so never put secrets in them. Production settings and S3 permissions are in [ENVIRONMENT.md](ENVIRONMENT.md).

## API reference

**Node API**

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/send-otp` | Public | Email a sign-up code |
| POST | `/api/auth/signup` | Public | Create an account with the code |
| POST | `/api/auth/login` | Public | Log in |
| POST | `/api/auth/chatbot-token` | Signed in | Get a 3-minute chat token |
| POST | `/api/upload/generate-url` | Signed in | Get a signed S3 upload link |
| POST | `/api/history/add` | Signed in | Check the photo and save an analysis |
| GET | `/api/history/all?search=` | Signed in | List or search your analyses |
| GET | `/api/history/:id` | Owner | Get one analysis |
| DELETE | `/api/history/delete/:id` | Owner | Delete an analysis |
| POST | `/api/contact` | Signed in | Send a contact message |

**Python API**

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/stone` | Public | Analyse a photo sent as `image_file`, up to 10 MB |
| POST | `/api/chat` | Chat token | Ask the Fashion Adviser |

Signed-in routes need an `Authorization: Bearer <token>` header.

## Security

- **Accounts:** passwords are hashed with bcrypt. Sign-up codes are stored hashed, expire after 5 minutes and allow 5 attempts.
- **Private data:** reports, photos and live notifications are limited to the account that owns them.
- **Uploads:** Node checks the owner, size, type and file signature of every photo before saving a report. Files that fail the content checks are deleted.
- **Chat:** the adviser accepts only a 3-minute token, never the login token. Replies cannot run HTML or load remote images.
- **Sessions:** logging out clears account data, stops pending requests and signs out other open tabs.
- **Abuse limits:** login, chat, history and contact requests are rate limited, and API input is validated.

## Testing

Both test suites run locally with stand-ins, so they need no database, S3, email or AI service.

| Suite | Tests | Command, from the project root |
| --- | --- | --- |
| Node | 54 | `node --test backend/node/tests/*.test.js` |
| Python | 20 | `cd backend/python && venv/bin/python -m unittest discover -s tests -v` |

Install the frontend, Node and Python dependencies first. The frontend has no automated tests yet.

## Project progress

### Completed

| Step | What was done |
| --- | --- |
| **1. Core app** | Built photo analysis, accounts, saved reports, the Fashion Adviser and live notifications |
| **2. Full review** | Checked the frontend, both APIs and the model, then listed the problems to fix |
| **3. Security, first pass** | Protected photos, notifications, sign-up codes, chat and uploads |
| **4. Security, second pass** | Added chat tokens, checks on stored photos, safer logout, contact checks and safe chat formatting |
| **5. Face-shape study** | Tested the model on people it had not seen, and found that better training data is needed |

### Refining now

These improve features that already exist. They are not finished.

| Feature | Improvement |
| --- | --- |
| Interface redesign | Finish and polish the new design. First versions of the navigation, analysis, results, report, dashboard, profile, contact and login pages are built; the home page still has the old look |
| Security changes | Test them with real database, storage, email and AI services before release |
| Saving as a guest | Return to the results after login, so the analysis can still be saved |
| Fashion Adviser button | Stop it covering other buttons on smaller screens |
| Phone and contact forms | Use one phone rule, and show errors before sending |
| Skin tone | Give the same result each time for the same photo, and improve undertone and season |

### Future implementation

- Save season, undertone and confidence with each report
- Choose colours from undertone and season as well as skin depth
- Train a new face-shape model on photos collected with consent, and measure it on new people
- Validate skin-tone results against instrument readings

## Current limits

- **Training photos are not included.** The trained model is, so the app runs without them.
- **Face shape is experimental.** The model scored about 46% on its original test photos, but many of those people were also in the training set. On new people, the same method scored 28%.
- **Undertone and season are estimates.** They are looked up from the matched skin tone, not measured separately. Some tones have no season yet.
- **Lighting, pose and camera affect results.** Treat them as a starting point for styling.
- **Profile details stay in the browser.** They do not sync between devices, and logging out removes them.

## Project structure

```text
src/
  api/            Chat client
  Components/     Shared interface, results, reports and chat
  context/        Login and notification state
  hooks/          Reusable React hooks
  Pages/          Home, analysis, login, dashboard, report and contact
  services/       Analysis, history, upload and socket requests
  styles/         Design tokens and Tailwind setup
  utils/          API client, image compression and PDF export
  validators/     Form rules

backend/node/
  middleware/     Authentication, validation, rate limits and errors
  models/         User, sign-up code and history
  routes/         API routes
  tests/          Security tests
  utils/          S3, photo checks and escaping
  validators/     Request rules
  server.js       Entry point

backend/python/
  chatbot/        Fashion Adviser and its access checks
  Face_Shape/     Face-shape model and evaluation
  scripts/        Training and evaluation
  tests/          Security tests
  main.py         Entry point and photo analysis

screenshots/      README images
```

## Author

**Vivek D K**, Full Stack Developer

[GitHub](https://github.com/Vivek-DK) | [LinkedIn](https://linkedin.com/in/vivekdk1310)
