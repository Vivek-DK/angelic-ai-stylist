const express = require("express");

const History = require("../models/History");

const auth = require("../middleware/auth");

const validate = require(
  "../middleware/validate"
);

const {
  historySchema
} = require(
  "../validators/historyValidator"
);

const {
  activeProvider,
  providerOf,
  forProvider
} = require(
  "../utils/storage"
);

const {
  isOwnKey,
  isNewUploadKey,
  isLegacyKey,
  canUseRecordImage
} = require(
  "../utils/imageOwnership"
);

const {
  userRoom
} = require(
  "../socket"
);


// Signed view URL only when the image provably belongs to this user;
// otherwise null (the frontend already shows a "No photo" state). Each
// record is served from the storage that holds it (utils/storage.js). If
// that storage is not configured (e.g. AWS keys removed while old S3
// records exist), only this photo is missing; the list still loads.
const viewUrlFor = async (record, userId) => {
  if (!(await canUseRecordImage(record, userId))) return null;

  try {
    return await forProvider(providerOf(record)).viewUrl(record.imageKey);
  } catch (err) {
    console.error("View URL failed:", providerOf(record), err?.name);
    return null;
  }
};


const deleteStoredImage = (imageKey, provider) =>
  forProvider(provider).deleteObject(imageKey);

// Whether a save may delete `imageKey` (P5): only an object uploaded for
// this save attempt (see isNewUploadKey) that no history record references.
// Old or referenced objects are never deleted. Throws when the reference
// lookup fails: callers must then not delete.
const mayDeleteUpload = async (imageKey, userId) => {

  if (!isNewUploadKey(imageKey, userId)) return false;

  const referenced =
    await History.exists({ imageKey });

  return !referenced;
};

const router = express.Router();


// ==========================================
// INPUT HELPERS (P5.9A)
// ==========================================

const MAX_SEARCH_LENGTH = 100;

const NOT_FOUND = {
  success: false,
  message: "History not found"
};

// A history id must be a 24-character hex ObjectId; anything else is
// treated exactly like a missing record (generic 404, no database query).
const isValidHistoryId = (id) =>
  typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id);

// Search text is matched literally: regex metacharacters are escaped.
const escapeRegex = (text) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");


// ==========================================
// ADD HISTORY
// ==========================================

router.post(

  "/add",

  auth,

  validate(historySchema),

  async (req, res, next) => {

    try {

      const {

        analysisName,

        imageKey,

        skinTone,

        faceShape,

        colors,

        colorsName,

        avoidColors,

        avoidColorsName

      } = req.body;


      // The key must come from this user's own upload (P5). Keys are
      // generated server-side under users/<id>/ by /api/upload.
      if (!isOwnKey(imageKey, req.user._id)) {

        return res.status(403).json({

          success: false,

          message:
            "You can only save images you uploaded"
        });
      }


      // The browser uploaded the object directly to storage (S3 or
      // Cloudinary, whichever is active), so check the stored object itself
      // before any record points at it (P5, S3 Option A).
      // Order: ownership (above, no S3 call for foreign keys) → existence,
      // size and type → file signature → only then History.create.
      const provider = activeProvider();

      let check;

      try {

        check =
          await forProvider(provider).verifyUpload(imageKey);

      } catch (checkErr) {

        // Permission denied / outage: fail closed, never skip the check.
        console.error(
          "Image verification failed:",
          checkErr?.name,
          checkErr?.$metadata?.httpStatusCode
        );

        return res.status(500).json({

          success: false,

          code: "IMAGE_CHECK_FAILED",

          message:
            "Couldn't verify the uploaded image. Please try again."
        });
      }

      if (!check.ok) {

        // Only a new, unreferenced object of this user is removed (ownership
        // was verified above; a missing object is never deleted). If the
        // reference check fails, nothing is deleted and nothing is saved.
        let deleteRejected = false;

        if (check.deletable) {

          try {

            deleteRejected =
              await mayDeleteUpload(imageKey, req.user._id);

          } catch (lookupErr) {

            console.error(
              "Image reference check failed:",
              lookupErr?.name
            );

            return res.status(500).json({

              success: false,

              code: "IMAGE_CHECK_FAILED",

              message:
                "Couldn't verify the uploaded image. Please try again."
            });
          }
        }

        if (deleteRejected) {

          try {

            await deleteStoredImage(imageKey, provider);

          } catch (cleanupErr) {

            console.error(
              "Rejected image cleanup failed:",
              cleanupErr?.name,
              cleanupErr?.$metadata?.httpStatusCode
            );

            return res.status(500).json({

              success: false,

              code: "IMAGE_CLEANUP_FAILED",

              message:
                "Couldn't save the analysis. Please try again."
            });
          }
        }

        return res.status(check.status).json({

          success: false,

          code: check.code,

          message: check.message
        });
      }


      let entry;

      try {

        entry =
          await History.create({

          userId:
            req.user._id,

          analysisName,

          imageKey,

          skinTone,

          faceShape,

          colors,

          colorsName,

          avoidColors,

          avoidColorsName,

          storageProvider: provider
        });

      } catch (createErr) {

        // Saving failed after the browser uploaded the image: remove that
        // object, but only if it was uploaded for this save and no record
        // references it.
        try {

          if (await mayDeleteUpload(imageKey, req.user._id)) {

            await deleteStoredImage(imageKey, provider);
          }

        } catch (cleanupErr) {

          console.error(
            "Orphan image cleanup failed:",
            cleanupErr
          );
        }

        throw createErr;
      }


      // ======================================
      // SOCKET EVENT — owner's room only (P5)
      // ======================================

      const io =
        req.app.get("io");

      io.to(userRoom(req.user._id)).emit(

        "analysis_completed",

        {

          message:
            "New analysis completed",

          analysisId:
            entry._id,

          faceShape:
            entry.faceShape,

          skinTone:
            entry.skinTone
        }
      );


      res.status(201).json({

        success: true,

        data: entry
      });

    } catch (err) {

      console.error(

        "Save history error:",

        err
      );

      next(err);
    }
  }
);


// ==========================================
// FETCH ALL HISTORY
// ==========================================

router.get(

  "/all",

  auth,

  async (req, res) => {

    try {

      const rawSearch =
        req.query.search === undefined ? "" : req.query.search;

      // Only a single string is accepted (e.g. ?search=a&search=b or
      // ?search[x]=y are rejected).
      if (typeof rawSearch !== "string") {

        return res.status(400).json({

          success: false,

          message:
            "Invalid search query"
        });
      }

      // At most 100 characters are used; longer input is truncated.
      const search =
        rawSearch.trim().slice(0, MAX_SEARCH_LENGTH);


      const query = {

        userId: 
          req.user._id
      };


      if (search) {

        query.analysisName = {

          $regex: escapeRegex(search),

          $options: "i"
        };
      }


      const histories =
        await History.find(query)

          .sort({

            createdAt: -1
          });


      const formattedHistories =

        await Promise.all(

          histories.map(

            async (item) => ({

              ...item.toObject(),

              imageUrl:

                await viewUrlFor(
                  item,
                  req.user._id
                )
            })
          )
        );


      res.status(200).json({

        success: true,

        data: formattedHistories
      });

    } catch (err) {

      console.error(

        "Fetch history error:",

        err
      );

      res.status(500).json({

        success: false,

        message:
          "Failed to fetch history"
      });
    }
  }
);


// ==========================================
// FETCH SINGLE HISTORY
// ==========================================
router.get(

  "/:id",

  auth,

  async (req, res, next) => {

    try {

      if (!isValidHistoryId(req.params.id)) {
        return res.status(404).json(NOT_FOUND);
      }

      const history =

        await History.findOne({

          _id:
            req.params.id,

          userId:
            req.user._id
        });

      if (!history) {

        return res.status(404).json({

          success: false,

          message:
            "History not found"
        });
      }

      const formattedHistory = {

        ...history.toObject(),

        imageUrl:

          await viewUrlFor(

            history,

            req.user._id
          )
      };

      res.status(200).json({

        success: true,

        data: formattedHistory
      });

    } catch (err) {

      next(err);
    }
  }
);

// ==========================================
// DELETE HISTORY
// ==========================================

router.delete(

  "/delete/:id",

  auth,

  async (req, res, next) => {

    try {

      if (!isValidHistoryId(req.params.id)) {
        return res.status(404).json(NOT_FOUND);
      }

      const history =
        await History.findOne({

          _id:
            req.params.id,

          userId:
            req.user._id
        });


      // ================================
      // NOT FOUND
      // ================================

      if (!history) {

        return res.status(404).json({

          success: false,

          message:
            "History not found"
        });
      }


      // Decide about the image before the record is gone (P5): only when
      // the image provably belongs to this user and no other record still
      // uses it.
      const ownsImage =
        await canUseRecordImage(
          history,
          req.user._id
        );

      const sharedWithOtherRecord =
        ownsImage &&
        await History.exists({
          imageKey: history.imageKey,
          _id: { $ne: history._id }
        });


      // A legacy key shared with other records has no provable owner.
      // Mark the others before this reference disappears, so the lower
      // count can't later make the key look owned by one of them.
      if (!ownsImage && isLegacyKey(history.imageKey)) {

        await History.updateMany(
          {
            imageKey: history.imageKey,
            _id: { $ne: history._id }
          },
          {
            $set: { imageKeyDisputed: true }
          }
        );
      }


      // ================================
      // DELETE MONGODB ENTRY
      // ================================

      // Record first: if this fails, the report and its photo both stay.
      await History.deleteOne({

        _id:
          req.params.id
      });


      // ================================
      // DELETE S3 IMAGE
      // ================================

      // The report is already gone, so an S3 failure only leaves an
      // orphaned object: log it instead of failing the request.
      if (ownsImage && !sharedWithOtherRecord) {

        try {

          await deleteStoredImage(
            history.imageKey,
            providerOf(history)
          );

        } catch (s3Err) {

          console.error(
            "Image cleanup after delete failed:",
            s3Err?.name,
            s3Err?.message
          );
        }
      }


      // ================================
      // RESPONSE
      // ================================

      res.status(200).json({

        success: true,

        message:
          "History deleted successfully"
      });

    } catch (err) {

      console.error(
        "Delete history error:",
        err
      );

      next(err);
    }
  }
);

module.exports = router;