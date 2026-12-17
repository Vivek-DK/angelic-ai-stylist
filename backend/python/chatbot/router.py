from fastapi import APIRouter, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from dotenv import load_dotenv

import os
import httpx
from typing import Optional

from chatbot.security import (
    AuthError,
    RateLimiter,
    token_from_header,
    verify_chat_token,
)


load_dotenv()

router = APIRouter()

OPENROUTER_KEY = os.getenv(
    "OPENROUTER_API_KEY"
)


# ==========================================
# LIMITS (P5)
# ==========================================

MAX_MESSAGE_LENGTH = 1000
MAX_CONTEXT_LENGTH = 50

# Per signed-in user, plus an overall cap on paid upstream calls.
# In-memory only: see chatbot/security.py for limitations.
user_limiter = RateLimiter(limit=20, window_seconds=600)
global_limiter = RateLimiter(limit=300, window_seconds=3600)


def _error(status_code, message):
    # Same shape the frontend already renders: { type: "error", data }.
    return JSONResponse(
        status_code=status_code,
        content={"type": "error", "data": message},
    )


# ==========================================
# REQUEST MODEL
# ==========================================

class ChatRequest(BaseModel):

    message: str

    skinTone: Optional[str] = None

    faceShape: Optional[str] = None

    season: Optional[str] = None

# ==========================================
# CHAT ENDPOINT
# ==========================================

@router.post("/chat")
async def chat_endpoint(
    req: ChatRequest,
    authorization: Optional[str] = Header(default=None)
):

    # ---- Authentication (P5): only the short-lived chatbot token from
    # Node (POST /api/auth/chatbot-token); the login token is rejected.
    # Nothing below (including OpenRouter) runs unless this passes. ----
    try:
        claims = verify_chat_token(token_from_header(authorization))
    except AuthError:
        return _error(401, "Please log in to use the Fashion Adviser.")

    # ---- Input limits ----
    message = (req.message or "").strip()

    if not message:
        return _error(400, "Please enter a message.")

    if len(message) > MAX_MESSAGE_LENGTH:
        return _error(
            413,
            f"Message is too long (max {MAX_MESSAGE_LENGTH} characters)."
        )

    for value in (req.skinTone, req.faceShape, req.season):
        if value is not None and len(value) > MAX_CONTEXT_LENGTH:
            return _error(400, "Invalid analysis details.")

    if not OPENROUTER_KEY:

        return JSONResponse(

            status_code=500,

            content={

                "type": "error",

                "data":
                    "Missing OpenRouter API key."
            }
        )

    # ---- Rate limits ----
    # Checked only for requests that will reach the AI service, and a
    # request is counted only when both limits accept it, so a rejected
    # request never uses up the user's quota.
    user_key = claims["sub"]

    if not user_limiter.has_room(user_key):
        return _error(
            429,
            "You're sending messages too quickly. Please wait a few minutes."
        )

    if not global_limiter.allow("all"):
        return _error(
            429,
            "The Fashion Adviser is busy right now. Please try again later."
        )

    user_limiter.allow(user_key)

    try:

        payload = {

            "model":
                "deepseek/deepseek-v4-flash",

            "messages": [

                {

                    "role": "system",

                    "content": f"""

You are Angelic AI,
a professional fashion and styling assistant.

You ONLY answer questions related to:

- fashion
- clothing
- outfits
- styling
- color combinations
- skin tone styling
- face shape styling
- seasonal palettes
- wardrobe advice
- accessories
- men's fashion
- women's fashion
- occasion dressing
- fashion trends

STRICT RULES:

- Always respond ONLY in English.
- Never generate programming code.
- Never answer coding questions.
- Never answer math/science questions.
- Never answer unrelated topics.
- If user asks unrelated questions,
  politely refuse and redirect
  toward fashion advice.

Example refusal:

"I'm specialized only in fashion,
styling, outfit recommendations,
and personal appearance guidance."

USER PROFILE:

- Skin Tone:
  {req.skinTone or "Unknown"}

- Face Shape:
  {req.faceShape or "Unknown"}

- Season:
  {req.season or "Unknown"}

Use this profile to provide
personalized fashion advice.

Keep responses:
- stylish
- modern
- practical
- concise
- premium sounding

"""
                },

                {

                    "role": "user",

                    "content":
                        message
                }
            ],

            "stream": False
        }

        headers = {

            "Authorization":
                f"Bearer {OPENROUTER_KEY}",

            "Content-Type":
                "application/json"
        }

        async with httpx.AsyncClient(

            timeout=60

        ) as client:

            response = await client.post(

                "https://openrouter.ai/api/v1/chat/completions",

                headers=headers,

                json=payload
            )

        response.raise_for_status()

        data = response.json()

        reply = (

            data["choices"][0]

            ["message"]

            ["content"]

            .strip()
        )

        return JSONResponse(

            status_code=200,

            content={

                "type": "text",

                "data": reply
            }
        )

    except httpx.HTTPStatusError as e:

        print("OpenRouter error status:", e.response.status_code)

        return JSONResponse(

            status_code=500,

            content={

                "type": "error",

                # Upstream body is not forwarded (P5); status is logged only.
                "data": "The AI service is unavailable right now. Please try again."
            }
        )

    except Exception as e:

        print("Chat error:", type(e).__name__)

        return JSONResponse(

            status_code=500,

            content={

                "type": "error",

                "data": "Something went wrong. Please try again."
            }
        )