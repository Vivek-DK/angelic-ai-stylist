const cloudinary = require("cloudinary").v2;

const {
  MAX_UPLOAD_BYTES
} = require("./verifyUploadedImage");

// Cloudinary storage for Lookbook images (development / testing while AWS is
// unavailable). Same rules as the S3 path in verifyUploadedImage.js:
// callers MUST have verified ownership (isOwnKey) first; this module never
// decides who owns a key.
//
// Images are uploaded as type "authenticated": they can only be opened with
// a URL signed by this server (like S3 presigned GETs). Unlike S3 links, a
// signed Cloudinary delivery URL does not expire; it cannot be guessed
// without the API secret.
//
// Keys: the same `users/<id>/<timestamp>-<hex>` format as S3, used as the
// Cloudinary public_id, so the ownership rules apply unchanged.

const DELIVERY_TYPE = "authenticated";
const ALLOWED_FORMATS = ["jpg", "png"];

let configured = false;

// Lazy, so the S3 path never needs Cloudinary settings.
const client = () => {
  if (!configured) {
    const {
      CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET
    } = process.env;

    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      throw Object.assign(
        new Error("Cloudinary is not configured"),
        { name: "StorageNotConfigured" }
      );
    }

    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true
    });

    configured = true;
  }

  return cloudinary;
};

// Cloudinary rejects with { error: { http_code } } or { http_code }.
const httpCode = (err) =>
  err?.error?.http_code ?? err?.http_code;

const isNotFound = (err) => httpCode(err) === 404;

// Signed parameters for a direct browser upload (multipart POST). The
// signature covers every parameter except file and api_key, so the browser
// cannot change the key, the delivery type or the allowed formats.
const createUpload = (imageKey) => {
  const c = client();

  const params = {
    public_id: imageKey,
    type: DELIVERY_TYPE,
    allowed_formats: ALLOWED_FORMATS.join(","),
    overwrite: false,
    timestamp: Math.floor(Date.now() / 1000)
  };

  const signature = c.utils.api_sign_request(
    params,
    process.env.CLOUDINARY_API_SECRET
  );

  return {
    uploadUrl:
      `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    uploadFields: {
      ...params,
      api_key: process.env.CLOUDINARY_API_KEY,
      signature
    }
  };
};

const reject = (status, code, message, deletable) => ({
  ok: false,
  status,
  code,
  message,
  deletable
});

// Resolves to { ok: true } or a rejection object (same shape and codes as
// verifyUploadedImage). Throws on other Cloudinary errors (bad credentials,
// outage): callers fail closed. Cloudinary decodes every image on upload,
// so a stored JPEG/PNG is a real image, not just a matching header.
const verifyUpload = async (imageKey) => {
  let resource;

  try {
    resource = await client().api.resource(imageKey, {
      type: DELIVERY_TYPE,
      resource_type: "image"
    });
  } catch (err) {
    if (isNotFound(err)) {
      return reject(
        400,
        "IMAGE_NOT_FOUND",
        "The uploaded image could not be found. Please try again.",
        false
      );
    }
    throw err;
  }

  if (typeof resource?.bytes !== "number" || resource.bytes > MAX_UPLOAD_BYTES) {
    return reject(413, "IMAGE_TOO_LARGE", "The image is too large (max 5 MB).", true);
  }

  if (!ALLOWED_FORMATS.includes(resource?.format)) {
    return reject(400, "IMAGE_TYPE_INVALID", "Only JPEG or PNG images can be saved.", true);
  }

  return { ok: true };
};

const viewUrl = async (imageKey) =>
  client().url(imageKey, {
    type: DELIVERY_TYPE,
    resource_type: "image",
    sign_url: true,
    secure: true
  });

// "not found" is treated as already deleted.
const deleteObject = async (imageKey) => {
  const result = await client().uploader.destroy(imageKey, {
    type: DELIVERY_TYPE,
    resource_type: "image",
    invalidate: true
  });

  if (result?.result !== "ok" && result?.result !== "not found") {
    throw Object.assign(
      new Error("Cloudinary delete failed"),
      { name: "CloudinaryDeleteFailed" }
    );
  }
};

module.exports = {
  DELIVERY_TYPE,
  ALLOWED_FORMATS,
  httpCode,
  createUpload,
  verifyUpload,
  viewUrl,
  deleteObject
};
