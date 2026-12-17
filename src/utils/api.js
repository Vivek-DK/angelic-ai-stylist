import axios from "axios";


// ==========================================
// AXIOS INSTANCE
// ==========================================

const api = axios.create({

  baseURL:
    import.meta.env.VITE_NODE_API_URL || 'http://localhost:5000',

  headers: {
    "Content-Type":
      "application/json"
  }
});


// ==========================================
// SESSION STATE (P5)
// ==========================================

// Account-specific browser data, all in localStorage. Logout and a
// confirmed session failure remove exactly these; `theme` (localStorage)
// and `server_wakeup_popup_shown` (sessionStorage) are not account data
// and are kept.
//   token          login JWT                 UserContext
//   user           signed-in account         UserContext
//   analysisResult last analysis (+ chat context) Analysis → Results, ChatWindow
//   selectedReport report being viewed       Dashboard, reportHelpers
//   userProfile    local profile details     UserProfile
//   profileImage   local profile photo       UserProfile
export const SESSION_KEYS = [
  "token",
  "user",
  "analysisResult",
  "selectedReport",
  "userProfile",
  "profileImage"
];

export const clearStoredSession = () => {

  SESSION_KEYS.forEach((key) =>
    localStorage.removeItem(key)
  );
};

// 401 codes from the Node auth middleware that mean the session itself is
// no longer valid. Any other 401 (e.g. wrong password on login, which has
// no code) and every 403 leave the session alone.
export const SESSION_ERROR_CODES = [
  "AUTH_TOKEN_MISSING",
  "AUTH_TOKEN_INVALID",
  "AUTH_TOKEN_EXPIRED",
  "AUTH_USER_DELETED"
];

// Every request made with this client is tied to the session it started
// in. abortSessionRequests() (logout, account switch, another tab signing
// out) cancels the ones still pending, so a late response can't bring back
// the previous account's data.
let sessionController = new AbortController();

export const abortSessionRequests = () => {

  sessionController.abort();

  sessionController = new AbortController();
};

// True for requests cancelled by abortSessionRequests (or a stale session):
// callers should not show an error for these.
export const isCanceledRequest = (err) =>
  axios.isCancel(err);


// ==========================================
// REQUEST INTERCEPTOR
// ==========================================

api.interceptors.request.use(

  (config) => {

    const token =
      localStorage.getItem(
        "token"
      );

    if (token) {

      config.headers.Authorization =
        `Bearer ${token}`;
    }

    // Remember which session sent the request.
    config.sessionToken = token;

    if (!config.signal) {

      config.signal = sessionController.signal;
    }

    return config;
  },

  (error) =>
    Promise.reject(error)
);


// ==========================================
// RESPONSE INTERCEPTOR
// ==========================================

api.interceptors.response.use(

  (response) => {

    // The session changed while this request was in flight (e.g. another
    // tab logged out or signed in as someone else): drop the response.
    const sent = response.config?.sessionToken;

    if (sent && sent !== localStorage.getItem("token")) {

      return Promise.reject(
        new axios.CanceledError("Session changed")
      );
    }

    return response;
  },

  (error) => {

    // Only a confirmed session failure ends the session. A wrong password
    // (401 without a session code) or a 403 does not.
    const code = error.response?.data?.code;

    if (
      error.response?.status === 401 &&
      SESSION_ERROR_CODES.includes(code)
    ) {

      abortSessionRequests();

      clearStoredSession();

      // Full reload: also drops in-memory state (e.g. the chatbot token)
      // and tells other tabs through the storage event.
      window.location.href =
        "/login";
    }

    return Promise.reject(error);
  }
);


// ==========================================
// ERROR MESSAGE
// ==========================================

// Uses the backend's existing response shapes:
//   { message }                    → route errors, rate limiting (429)
//   { success:false, errors:[...] } → Joi validation middleware (400)
const getErrorMessage =
  (err, fallback) => {

    if (!err.response) {
      return "Couldn't reach the server. Please check your connection and try again.";
    }

    const data = err.response.data;

    if (data?.message) return data.message;

    const first = Array.isArray(data?.errors) ? data.errors[0] : "";

    if (typeof first === "string" && first) {

      // Joi wraps the field name in quotes: "email" must be a valid email
      const text = first.replace(/"/g, "");

      return text.charAt(0).toUpperCase() + text.slice(1);
    }

    return fallback;
  };


// ==========================================
// AUTH API
// ==========================================

export const loginUser =
  async (
    email,
    password
  ) => {

    try {

      const response =
        await api.post(

          "/api/auth/login",

          {
            email,
            password
          }
        );

      return response.data;

    } catch (err) {

      const error = new Error(
        getErrorMessage(err, "Login failed")
      );

      // Callers can react to specific statuses (e.g. 429).
      error.status = err.response?.status;

      throw error;
    }
  };


export const signupUser =
  async (

    name,

    email,

    password,

    otp

  ) => {

    try {

      const response =
        await api.post(

          "/api/auth/signup",

          {

            name,

            email,

            password,

            otp
          }
        );

      return response.data;

    } catch (err) {

      const error = new Error(
        getErrorMessage(err, "Signup failed")
      );

      // Callers can react to specific statuses (e.g. 429).
      error.status = err.response?.status;

      throw error;
    }
  };


// ==========================================
// OTP API
// ==========================================

export const sendOtp =
  async (email) => {

    try {

      const response =
        await api.post(

          "/api/auth/send-otp",

          { email }
        );

      return response.data;

    } catch (err) {

      const error = new Error(
        getErrorMessage(err, "OTP send failed")
      );

      // Callers can react to specific statuses (e.g. 429).
      error.status = err.response?.status;

      throw error;
    }
  };


// ==========================================
// EXPORT AXIOS INSTANCE
// ==========================================

export default api;