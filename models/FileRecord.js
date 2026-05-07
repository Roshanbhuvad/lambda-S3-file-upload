// models/FileRecord.js  – Mongoose schema for upload metadata
const mongoose = require("mongoose");

const fileRecordSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    fileKey: {
      // S3 object key (path inside the bucket)
      type: String,
      required: true,
      unique: true,
    },
    fileUrl: {
      // Public / CloudFront URL
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      required: true,
    },
    fileSize: {
      // bytes
      type: Number,
      required: true,
    },
    uploadedBy: {
      // User ID from JWT payload
      type: String,
      required: true,
    },
    bucket: {
      type: String,
      required: true,
    },
    metadata: {
      // Any extra key/value pairs (e.g. width, height after resize)
      type: Map,
      of: String,
      default: {},
    },
  },
  {
    timestamps: true, // adds createdAt (uploadDate) & updatedAt automatically
  }
);

module.exports = mongoose.model("FileRecord", fileRecordSchema);
