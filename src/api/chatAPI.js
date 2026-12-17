import axios from "axios";

import api from "../utils/api";

const API_URL =

  import.meta.env.VITE_PYTHON_API_URL ||

  "http://127.0.0.1:8000";

const LOGIN_MESSAGE =
  "Please log in to use the Fashion Adviser.";


// ==========================================
// CHATBOT TOKEN (P5)
// ==========================================

// The Python chat service accepts only a short-lived chatbot token issued
// by Node (POST /api/auth/chatbot-token), never the login token. It is kept
// in this module's memory only — never localStorage/sessionStorage, never
// logged — and is tied to the login session it was issued for.

// Ask for a new one this long before expiry.
const REFRESH_MARGIN_MS = 30 * 1000;

let cachedToken = null; // { token, session, expiresAt }

let pendingToken = null; // { session, promise }

// Called on logout / session change.
export const clearChatToken = () => {

  cachedToken = null;

  pendingToken = null;
};

const getChatToken = async (forceNew = false) => {

  const session = localStorage.getItem("token");

  if (!session) return null;

  if (
    !forceNew &&
    cachedToken &&
    cachedToken.session === session &&
    Date.now() < cachedToken.expiresAt - REFRESH_MARGIN_MS
  ) {
    return cachedToken.token;
  }

  if (!pendingToken || pendingToken.session !== session) {

    // Node client: adds the login token, and ends the session on a
    // confirmed session failure (e.g. deleted account).
    const promise = api
      .post("/api/auth/chatbot-token")
      .then((res) => {

        // Logged out or switched account while waiting: discard.
        if (localStorage.getItem("token") !== session) return null;

        const { token, expiresIn } = res.data;

        cachedToken = {
          token,
          session,
          expiresAt: Date.now() + expiresIn * 1000
        };

        return token;
      })
      .finally(() => {

        if (pendingToken?.promise === promise) pendingToken = null;
      });

    pendingToken = { session, promise };
  }

  return pendingToken.promise;
};

const postChat = (chatToken, body) =>
  axios.post(

    `${API_URL}/api/chat`,

    body,

    {

      headers: {

        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${chatToken}`
      }
    }
  );


// ==========================================
// SEND MESSAGE
// ==========================================

export const sendMessage =
  async ({

    message,

    skinTone,

    faceShape,

    season

  }) => {

    const body = {

      message,

      skinTone,

      faceShape,

      season
    };

    try {

      let chatToken =
        await getChatToken();

      if (!chatToken) {

        return { type: "error", data: LOGIN_MESSAGE };
      }


      // ======================================
      // REQUEST
      // ======================================

      let response;

      try {

        response =
          await postChat(chatToken, body);

      } catch (err) {

        if (err.response?.status !== 401) throw err;

        // Expired in transit or clock skew: one retry with a new token.
        clearChatToken();

        chatToken =
          await getChatToken(true);

        if (!chatToken) {

          return { type: "error", data: LOGIN_MESSAGE };
        }

        response =
          await postChat(chatToken, body);
      }


      // ======================================
      // RETURN RESPONSE
      // ======================================

      return response.data;

    } catch (err) {

      // Error bodies only (never request headers or tokens).
      console.error(

        "Chat API Error:",

        err.response?.data ||

        err.message
      );


      // ======================================
      // CLEAN ERROR MESSAGE
      // ======================================

      return {

        type: "error",

        data:

          // Python: { type, data }; Node token endpoint: { message }.
          err.response?.data?.data ||

          err.response?.data?.message ||

          "Failed to get AI response."
      };
    }
};
