const {
  HeadObjectCommand,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

const s3 = require("./s3");

const {
  ALLOWED_UPLOAD_TYPES
} = require("./imageOwnership");


// Server-side checks of an object the browser uploaded with a presigned PUT
// (P5, S3 Option A). Callers MUST have verified ownership (isOwnKey) first:
// this module talks to S3 and never decides who owns a key.
//
// What this proves: the object exists, is at most MAX_UPLOAD_BYTES, has a
// JPEG/PNG Content-Type, and its first bytes carry the matching file
// signature. HeadObject metadata alone is NOT proof of content, which is why
// the signature is read from the object itself.
//
// LIMITATION: a signature check is not a full decode. A file with a valid
// JPEG/PNG header followed by junk passes. Full decoding would need a new
// dependency (e.g. sharp) and is recorded as future hardening.
//
// IAM: HeadObject and GetObject both need s3:GetObject. Without
// s3:ListBucket, S3 answers 403 (not 404) for a missing key; that is
// treated as an AWS error (fail closed, 500), not as "missing".

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5,242,880 bytes

const HEADER_BYTES = 16;

const SIGNATURES = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
};


const isNotFound = (err) =>
  err?.name === "NotFound" ||
  err?.name === "NoSuchKey" ||
  err?.$metadata?.httpStatusCode === 404;


// `deletable`: the object exists, so the caller should remove it.
const reject = (status, code, message, deletable) => ({
  ok: false,
  status,
  code,
  message,
  deletable
});

const NOT_FOUND = reject(
  400,
  "IMAGE_NOT_FOUND",
  "The uploaded image could not be found. Please try again.",
  false
);


const hasSignature = (bytes, type) => {

  const signature = SIGNATURES[type];

  if (!signature || !bytes || bytes.length < signature.length) {
    return false;
  }

  return signature.every((byte, i) => bytes[i] === byte);
};


const readHeader = async (imageKey) => {

  const out = await s3.send(
    new GetObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: imageKey,
      Range: `bytes=0-${HEADER_BYTES - 1}`
    })
  );

  return out?.Body
    ? out.Body.transformToByteArray()
    : new Uint8Array(0);
};


// Resolves to { ok: true } or a rejection object. Throws on AWS errors
// other than "not found" (permission denied, outage): callers fail closed.
const verifyUploadedImage = async (imageKey) => {

  let head;

  try {

    head = await s3.send(
      new HeadObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: imageKey
      })
    );

  } catch (err) {

    if (isNotFound(err)) return NOT_FOUND;

    throw err;
  }

  const size = head?.ContentLength;

  const type = head?.ContentType;

  if (typeof size !== "number" || size > MAX_UPLOAD_BYTES) {

    return reject(
      413,
      "IMAGE_TOO_LARGE",
      "The image is too large (max 5 MB).",
      true
    );
  }

  if (!ALLOWED_UPLOAD_TYPES.includes(type)) {

    return reject(
      400,
      "IMAGE_TYPE_INVALID",
      "Only JPEG or PNG images can be saved.",
      true
    );
  }

  // Too small to hold the signature (includes zero-byte objects; a ranged
  // GET on an empty object would fail with 416).
  if (size < SIGNATURES[type].length) {

    return reject(
      400,
      "IMAGE_CONTENT_INVALID",
      "The uploaded file is not a valid image.",
      true
    );
  }

  let header;

  try {

    header = await readHeader(imageKey);

  } catch (err) {

    if (isNotFound(err)) return NOT_FOUND;

    throw err;
  }

  if (!hasSignature(header, type)) {

    return reject(
      400,
      "IMAGE_CONTENT_INVALID",
      "The uploaded file is not a valid image.",
      true
    );
  }

  return { ok: true };
};


module.exports = {
  MAX_UPLOAD_BYTES,
  hasSignature,
  verifyUploadedImage
};
