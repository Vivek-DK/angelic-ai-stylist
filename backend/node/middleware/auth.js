const jwt = require("jsonwebtoken");

const User = require("../models/User");

// jsonwebtoken errors, plus a malformed user id inside a validly signed token.
const TOKEN_ERRORS = [
  "JsonWebTokenError",
  "TokenExpiredError",
  "NotBeforeError",
  "CastError"
];

// Machine-readable 401 codes (P5). The frontend ends the session only for
// these codes (src/utils/api.js); any other 401 (e.g. wrong password on
// /api/auth/login, which has no code) leaves the session alone.
const AUTH_CODES = {
  MISSING: "AUTH_TOKEN_MISSING",
  INVALID: "AUTH_TOKEN_INVALID",
  EXPIRED: "AUTH_TOKEN_EXPIRED",
  USER_DELETED: "AUTH_USER_DELETED"
};

const unauthorized = (res, code, message) =>
  res.status(401).json({
    success: false,
    code,
    message
  });

// A session token is the 7-day login token: { id }, no purpose claim.
// Chatbot tokens (purpose "chatbot", identity in `sub`) are only for the
// Python chat service and must never open a Node session.
const isSessionToken = (decoded) =>
  !!decoded &&
  typeof decoded === "object" &&
  decoded.purpose === undefined &&
  !!decoded.id;

const auth = async (
  req,
  res,
  next
) => {

  try {

    const authHeader =
      req.headers.authorization;

    if (

      !authHeader ||

      !authHeader.startsWith(
        "Bearer "
      )

    ) {

      return unauthorized(
        res,
        AUTH_CODES.MISSING,
        "Unauthorized"
      );
    }

    const token =
      authHeader.split(" ")[1];

    const decoded =
      jwt.verify(

        token,

        process.env.JWT_SECRET,

        { algorithms: ["HS256"] }
      );

    if (!isSessionToken(decoded)) {

      return unauthorized(
        res,
        AUTH_CODES.INVALID,
        "Invalid or expired session"
      );
    }

    const user =
      await User.findById(
        decoded.id
      ).select("-password");

    // A valid token for a deleted account is no longer a valid session.
    if (!user) {

      return unauthorized(
        res,
        AUTH_CODES.USER_DELETED,
        "Unauthorized"
      );
    }

    req.user = user;

    next();

  } catch (error) {

    console.log(
      "AUTH ERROR:",
      error?.name,
      error?.message
    );

    // Server-side failures (e.g. database unavailable) must not end a valid
    // session.
    if (!TOKEN_ERRORS.includes(error?.name)) {

      return res.status(500).json({

        success: false,

        message:
          "Authentication check failed"
      });
    }

    // Invalid or expired token → 401 (P5), so the frontend can end the
    // session. 403 is reserved for authenticated users who lack access.
    return unauthorized(
      res,
      error.name === "TokenExpiredError"
        ? AUTH_CODES.EXPIRED
        : AUTH_CODES.INVALID,
      "Invalid or expired session"
    );
  }
};

module.exports = auth;

module.exports.AUTH_CODES = AUTH_CODES;

module.exports.isSessionToken = isSessionToken;
