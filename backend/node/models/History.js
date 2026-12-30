const mongoose = require("mongoose");

const HistorySchema =

  new mongoose.Schema({

    userId: {
      type: String,
      required: true
    },

    analysisName: {
      type: String,
      required: true
    },

    imageKey: {
      type: String,
      required: true,
      // Ownership checks look records up by imageKey (utils/imageOwnership.js,
      // routes/history.js); without an index each lookup scans the collection.
      index: true
    },

    // Set when a legacy users/undefined/ key was shared by several records
    // and one of them was deleted (P5 review). The remaining records never
    // get a view URL or an S3 delete for that key: a lower reference count
    // does not prove who uploaded it. Unset (not false) on all other records.
    imageKeyDisputed: {
      type: Boolean
    },

    // Where the image is stored (utils/storage.js). Records saved before
    // this field existed have no value and are S3.
    storageProvider: {
      type: String,
      enum: ["s3", "cloudinary"]
    },

    imageUrl: {
      type: String
    },

    skinTone: String,

    faceShape: String,

    colors: [String],

    colorsName: [String],

    avoidColors: [String],

    avoidColorsName: [String]

  }, {

    timestamps: true
  });

module.exports =
  mongoose.model(
    "History",
    HistorySchema
  );