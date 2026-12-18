const History = require("../models/History");


// S3 object keys for history images.
//
// New keys (P5): users/<authenticated user id>/<timestamp>-<16 hex chars>
// Legacy keys:   users/undefined/<timestamp>-<16 hex chars>
//   (created before P5, when the upload route read the unset req.userId)

const ALLOWED_UPLOAD_TYPES = [
  "image/jpeg",
  "image/png"
];

const KEY_SUFFIX = "\\d{10,16}-[0-9a-f]{16}";

const LEGACY_KEY_PATTERN =
  new RegExp(`^users/undefined/${KEY_SUFFIX}$`);


const userPrefix = (userId) =>
  `users/${String(userId)}/`;


// True only for a well-formed key inside this user's own prefix.
const isOwnKey = (imageKey, userId) => {

  if (typeof imageKey !== "string" || !userId) return false;

  const prefix = userPrefix(userId);

  if (!imageKey.startsWith(prefix)) return false;

  return new RegExp(`^${KEY_SUFFIX}$`).test(
    imageKey.slice(prefix.length)
  );
};


// A save may delete an object only if it was uploaded for this save attempt
// (P5). The key's timestamp is set by /api/upload/generate-url, whose link
// lasts 300 s, and the browser saves straight after uploading. Anything
// older, from the future, or with an unreadable timestamp is treated as
// "not new" and is never deleted. Callers must also check that no history
// record references the key.
const NEW_UPLOAD_MAX_AGE_MS = 15 * 60 * 1000;
const CLOCK_SKEW_MS = 60 * 1000;

const isNewUploadKey = (imageKey, userId, now = Date.now()) => {
  if (!isOwnKey(imageKey, userId)) return false;
  const match = /\/(\d{13})-[0-9a-f]{16}$/.exec(imageKey);
  if (!match) return false;
  const uploadedAt = Number(match[1]);
  return uploadedAt <= now + CLOCK_SKEW_MS &&
    now - uploadedAt <= NEW_UPLOAD_MAX_AGE_MS;
};

const isLegacyKey = (imageKey) =>
  typeof imageKey === "string" &&
  LEGACY_KEY_PATTERN.test(imageKey);


// Decides whether the server may sign a view URL for, or delete, the image
// of a history record that already belongs to `userId`.
//
// - Own-prefix keys: yes.
// - Legacy users/undefined/ keys: only when this record is the ONLY history
//   record that references the key. Before P5 a client could save any key,
//   so a key shared by several records has no provable owner and is never
//   exposed or deleted.
// - Anything else: no.
const canUseRecordImage = async (record, userId) => {

  const imageKey = record?.imageKey;

  if (isOwnKey(imageKey, userId)) return true;

  if (!isLegacyKey(imageKey)) return false;

  // Once disputed, always blocked (see routes/history.js delete).
  if (record.imageKeyDisputed) return false;

  const references = await History.countDocuments({ imageKey });

  return references === 1 &&
    String(record.userId) === String(userId);
};


module.exports = {
  ALLOWED_UPLOAD_TYPES,
  userPrefix,
  isOwnKey,
  isNewUploadKey,
  NEW_UPLOAD_MAX_AGE_MS,
  isLegacyKey,
  canUseRecordImage
};
