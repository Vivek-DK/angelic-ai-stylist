require('dotenv').config();
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const Otp = require("../models/Otp");
const nodemailer = require("nodemailer");
const validate = require("../middleware/validate");
const auth = require("../middleware/auth");

const {
  sendOtpSchema,
  signupSchema,
  loginSchema
} = require("../validators/authValidator");

const router = express.Router();

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS
  }
}); 

transporter.verify(

  function(error, success) {

    if (error) {

      console.log(error);

    } else {

      console.log(
        "Mail server ready"
      );
    }
  }
);

// ==========================================
// OTP HELPERS (P5)
// ==========================================

const OTP_TTL_MS = 5 * 60 * 1000;

// Wrong guesses allowed per code. 5 keeps typos recoverable while making
// guessing a 6-digit code (900,000 values) pointless: at most 5 tries per
// code, and a new code needs a new email (send-otp is rate limited).
const MAX_OTP_ATTEMPTS = 5;

// Generic replies so responses don't reveal whether an account exists.
const OTP_SENT_MESSAGE = "OTP sent successfully";
const INVALID_CODE_MESSAGE =
  "Invalid or expired code. Please request a new one.";
const INVALID_LOGIN_MESSAGE = "Invalid email or password";

// Keyed hash: without the server secret a leaked hash can't be brute-forced
// offline. The key is derived from JWT_SECRET (domain-separated), so no new
// environment variable is required.
const otpKey = () =>
  crypto
    .createHash("sha256")
    .update(`angelic-otp:${process.env.JWT_SECRET}`)
    .digest();

const hashOtp = (email, code) =>
  crypto
    .createHmac("sha256", otpKey())
    .update(`${email}:${code}`)
    .digest("hex");

const otpMatches = (storedHash, email, code) => {

  if (typeof storedHash !== "string" || typeof code !== "string") {
    return false;
  }

  const expected = Buffer.from(storedHash, "hex");
  const actual = Buffer.from(hashOtp(email, code), "hex");

  return expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual);
};

// Compared against when the email has no account, so a missing account
// takes about as long as a wrong password.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  crypto.randomBytes(16).toString("hex"),
  10
);


// ==========================================
// SEND OTP
// ==========================================

router.post(
  "/send-otp", 
  validate(sendOtpSchema),
  async (req, res) => {
  try {
    let { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    email = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email });

    if (existingUser) {

      // Same response as a new address. The account owner is told by email
      // instead, so a real user who forgot they signed up still finds out.
      await transporter.sendMail({
        from: process.env.MAIL_USER,
        to: email,
        subject: 'Angelic sign-up attempt',
        text:
          'Someone tried to create an Angelic account with this email address, ' +
          'but an account already exists. If this was you, please log in instead. ' +
          'If it was not you, you can ignore this email.',
      });

      return res.json({ message: OTP_SENT_MESSAGE });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    // One active code per email; also removes any legacy plaintext record.
    await Otp.deleteMany({ email });

    await Otp.create({
      email,
      otpHash: hashOtp(email, otp),
      attempts: 0,
      expiresAt
    });

    await transporter.sendMail({
      from: process.env.MAIL_USER,
      to: email,
      subject: 'Your OTP Code',
      text: `Your OTP is ${otp}. It expires in 5 minutes.`,
    });

    res.json({ message: OTP_SENT_MESSAGE });
  } catch (err) {
    console.error('Error sending OTP:', err?.name, err?.message);
    res.status(500).json({ message: 'Failed to send OTP' });
  }
});


// ==========================================
// SIGNUP
// ==========================================

router.post(
  "/signup", 
  validate(signupSchema),
  async (req, res) => {
  let { name, email, password, otp } = req.body;
  email = email.trim().toLowerCase();

  try {
    const stored = await Otp.findOne({ email });

    // Missing, legacy plaintext, expired or locked codes are all rejected
    // with the same message.
    const usable =
      stored &&
      typeof stored.otpHash === "string" &&
      new Date() <= stored.expiresAt &&
      (stored.attempts || 0) < MAX_OTP_ATTEMPTS;

    if (!usable) {
      return res.status(400).json({ message: INVALID_CODE_MESSAGE });
    }

    if (!otpMatches(stored.otpHash, email, otp)) {

      // Count the wrong guess atomically; invalidate at the limit.
      const updated = await Otp.findOneAndUpdate(
        { _id: stored._id, attempts: { $lt: MAX_OTP_ATTEMPTS } },
        { $inc: { attempts: 1 } },
        { new: true }
      );

      if (!updated || updated.attempts >= MAX_OTP_ATTEMPTS) {
        await Otp.deleteOne({ _id: stored._id });
      }

      return res.status(400).json({ message: INVALID_CODE_MESSAGE });
    }

    // Consume the code exactly once, even with concurrent submissions.
    const consumed = await Otp.findOneAndDelete({ _id: stored._id });

    if (!consumed) {
      return res.status(400).json({ message: INVALID_CODE_MESSAGE });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({
      token,
      user: { id: user._id, email: user.email, name: user.name }
    });

  } catch (err) {
    console.error("Signup error:", err?.name, err?.message);
    res.status(500).json({ message: "Server error during signup" });
  }
});


// ==========================================
// LOGIN
// ==========================================

router.post(
  '/login', 
  validate(loginSchema),
  async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });

    // Unknown email and wrong password get the same status and message.
    const isMatch = await bcrypt.compare(
      password,
      user ? user.password : DUMMY_PASSWORD_HASH
    );

    if (!user || !isMatch) {
      return res.status(401).json({ message: INVALID_LOGIN_MESSAGE });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(200).json({
      token,
      user: { id: user._id, email: user.email, name: user.name }
    });
  } catch (err) {
    console.error('Login error:', err?.name, err?.message);
    res.status(500).json({ message: 'Server error during login' });
  }
});


// ==========================================
// CHATBOT TOKEN (P5)
// ==========================================

// Short-lived token for the Python chat service only. The login token above
// proves the session; `auth` also confirms the account still exists in
// MongoDB, which Python cannot check. Python accepts ONLY this token
// (exact purpose/issuer/audience, HS256), never the 7-day login token.
//
// Accepted risk: a token issued just before the account is deleted or the
// user logs out stays usable for at most CHATBOT_TOKEN_TTL_SECONDS.
// Rate limit: chatbotTokenLimiter (server.js).
const CHATBOT_TOKEN_TTL_SECONDS = 180;

router.post(
  "/chatbot-token",
  auth,
  (req, res) => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT secret not configured");
    }

    const token = jwt.sign(
      { purpose: "chatbot" },
      process.env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: CHATBOT_TOKEN_TTL_SECONDS,
        subject: String(req.user._id),
        issuer: "angelic-node",
        audience: "angelic-python-chat"
      }
    );

    res.status(200).json({
      success: true,
      token,
      expiresIn: CHATBOT_TOKEN_TTL_SECONDS
    });
  } catch (err) {
    // Never log or return the token or secret.
    console.error("Chatbot token error:", err?.name);
    res.status(500).json({
      success: false,
      message: "Couldn't start the Fashion Adviser. Please try again."
    });
  }
});

module.exports = router;
