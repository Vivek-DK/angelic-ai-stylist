const Joi = require("joi");

// Contact form validation (P5). The client may send only `phone` and
// `message`; recipient and subject are fixed server-side, and name/email
// come from the signed-in account. Unknown fields (e.g. `to`, `subject`)
// are rejected.

const MESSAGE_MAX = 2000;

const NAME_MAX = 50;

const EMAIL_MAX = 254;

// Optional phone: spaces and hyphens are removed, then an optional leading
// "+" and 8–15 digits. Format check only; it doesn't prove the number
// exists or belongs to the user.
const PHONE_PATTERN = /^\+?\d{8,15}$/;

const normalizePhone = (phone) =>
  phone.replace(/[ -]/g, "");

const contactSchema = Joi.object({

  phone:
    Joi.string()
    .allow("")
    .max(32),

  message:
    Joi.string()
    .trim()
    .min(1)
    .max(MESSAGE_MAX)
    .required()

}).options({ allowUnknown: false });

const hasLineBreak = (value) => /[\r\n]/.test(value);


// Returns { value: { phone, message } } or { error: "<user-facing text>" }.
const validateContact = (body) => {

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Invalid request." };
  }

  const { error, value } = contactSchema.validate(body);

  if (error) {

    const detail = error.details[0];

    const field = detail?.path?.[0];

    if (field === "message") {

      return {
        error: detail.type === "string.max"
          ? `Message is too long (max ${MESSAGE_MAX} characters).`
          : "Message is required"
      };
    }

    if (field === "phone") {
      return { error: "Please enter a valid phone number." };
    }

    return { error: "Invalid request." };
  }

  const phone = normalizePhone(value.phone || "");

  if (phone && !PHONE_PATTERN.test(phone)) {
    return { error: "Please enter a valid phone number." };
  }

  return {
    value: {
      phone,
      message: value.message
    }
  };
};


// The account's own name/email, used in the email body and Reply-To.
// Signup already limits them (authValidator); this re-checks defensively
// because they reach mail headers.
const safeAccountName = (name) =>
  typeof name === "string" && name.trim() && !hasLineBreak(name)
    ? name.trim().slice(0, NAME_MAX)
    : "Unknown";

const safeReplyTo = (email) => {

  if (typeof email !== "string" || hasLineBreak(email)) return undefined;

  const { error } = Joi.string()
    .email()
    .max(EMAIL_MAX)
    .validate(email);

  return error ? undefined : email;
};


module.exports = {
  MESSAGE_MAX,
  PHONE_PATTERN,
  validateContact,
  safeAccountName,
  safeReplyTo
};
