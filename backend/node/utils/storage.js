const {
  PutObjectCommand,
  DeleteObjectCommand
} = require("@aws-sdk/client-s3");

const {
  getSignedUrl
} = require("@aws-sdk/s3-request-presigner");

const s3 = require("./s3");

const generateViewUrl = require("./generateViewUrl");

const {
  verifyUploadedImage
} = require("./verifyUploadedImage");

const cloudinaryStorage = require("./cloudinaryStorage");

// Picks where Lookbook images are stored. STORAGE_PROVIDER=cloudinary uses
// Cloudinary; anything else (or unset) keeps AWS S3, the original setup.
// The S3 code is unchanged, so switching back is a one-value change.
//
// Each history record stores its own provider (History.storageProvider;
// records saved before this field existed are S3), so viewing and deleting
// always go to the storage that holds that record's image.

const PROVIDERS = ["s3", "cloudinary"];

const activeProvider = () =>
  String(process.env.STORAGE_PROVIDER || "").trim().toLowerCase() === "cloudinary"
    ? "cloudinary"
    : "s3";

const providerOf = (record) =>
  PROVIDERS.includes(record?.storageProvider)
    ? record.storageProvider
    : "s3";


// ---------- S3 (original behaviour) ----------

const s3Storage = {

  createUpload: async (imageKey, fileType) => {
    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: imageKey,
        ContentType: fileType
      }),
      { expiresIn: 300 }
    );

    return {
      uploadUrl,
      imageUrl:
        `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${imageKey}`
    };
  },

  verifyUpload: verifyUploadedImage,

  viewUrl: generateViewUrl,

  deleteObject: (imageKey) =>
    s3.send(
      new DeleteObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: imageKey
      })
    )
};


// ---------- Cloudinary ----------

const cloudStorage = {

  createUpload: async (imageKey) => ({
    ...cloudinaryStorage.createUpload(imageKey),
    imageUrl: null
  }),

  verifyUpload: cloudinaryStorage.verifyUpload,

  viewUrl: cloudinaryStorage.viewUrl,

  deleteObject: cloudinaryStorage.deleteObject
};


const forProvider = (provider) =>
  provider === "cloudinary" ? cloudStorage : s3Storage;

module.exports = {
  PROVIDERS,
  activeProvider,
  providerOf,
  forProvider
};
