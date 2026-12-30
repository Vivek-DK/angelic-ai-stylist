const express = require("express");

const crypto = require("crypto");

const auth = require("../middleware/auth");

const {
  ALLOWED_UPLOAD_TYPES,
  userPrefix
} = require("../utils/imageOwnership");

const {
  activeProvider,
  forProvider
} = require("../utils/storage");

const router = express.Router();


// ==========================================
// GENERATE S3 UPLOAD URL
// ==========================================

router.post(

  "/generate-url",

  auth,

  async (req, res, next) => {

    try {

      const {
        fileType
      } = req.body;


      // ======================================
      // VALIDATION
      // ======================================

      if (!fileType) {

        return res.status(400).json({

          success: false,

          message:
            "fileType is required"
        });
      }

      // Only the formats the analysis flow produces (P5).
      if (!ALLOWED_UPLOAD_TYPES.includes(fileType)) {

        return res.status(400).json({

          success: false,

          message:
            "Only JPEG or PNG images can be uploaded"
        });
      }


      // ======================================
      // IMAGE KEY
      // ======================================

      const imageKey =

        // Owner comes from the verified token (auth middleware sets
        // req.user), never from the client.
        `${userPrefix(req.user._id)}${Date.now()}-${crypto.randomBytes(8).toString("hex")}`;


      // ======================================
      // SIGNED UPLOAD (S3 or Cloudinary, see utils/storage.js)
      // ======================================

      // S3: presigned PUT (uploadUrl). Cloudinary: signed multipart POST
      // (uploadUrl + uploadFields). The browser picks the method by
      // `provider`; uploadUrl, imageKey and imageUrl keep their meaning.
      const provider = activeProvider();

      const upload =
        await forProvider(provider).createUpload(
          imageKey,
          fileType
        );


      // ======================================
      // RESPONSE
      // ======================================

      res.status(200).json({

        success: true,

        provider,

        uploadUrl: upload.uploadUrl,

        ...(upload.uploadFields
          ? { uploadFields: upload.uploadFields }
          : {}),

        imageKey,

        imageUrl: upload.imageUrl
      });

    } catch (err) {

      console.error(err);

      next(err);
    }
  }
);

module.exports = router;