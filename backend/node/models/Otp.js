const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  // P5: keyed hash of the code (see routes/auth.js). New records never store
  // the plaintext code.
  otpHash: {
    type: String,
  },
  // Wrong guesses so far; the code is invalidated at the limit.
  attempts: {
    type: Number,
    default: 0,
  },
  // Legacy plaintext field from before P5. No longer written and never
  // accepted for verification; such records simply expire (TTL below).
  otp: {
    type: String,
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 300 }
  }
}, { timestamps: true });

module.exports = mongoose.model("Otp", otpSchema);
