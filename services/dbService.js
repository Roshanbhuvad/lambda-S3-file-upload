// services/dbService.js  – Step 6: Save file metadata to MongoDB
const FileRecord = require("../models/FileRecord");
const config = require("../config");

/**
 * Persist upload metadata.
 * Only metadata is stored here – never the raw file bytes.
 *
 * @param {object} data - Structured metadata from the upload pipeline
 * @returns {Promise<FileRecord>} - The saved Mongoose document
 */
const saveFileMetadata = async ({
  originalName,
  fileKey,
  fileUrl,
  fileType,
  fileSize,
  uploadedBy,
  metadata = {},
}) => {
  const record = new FileRecord({
    fileName: fileKey.split("/").pop(), // just the filename portion of the key
    originalName,
    fileKey,
    fileUrl,
    fileType,
    fileSize,
    uploadedBy,
    bucket: config.aws.s3BucketName,
    metadata,
  });

  return record.save();
};

/**
 * List files uploaded by a specific user (paginated).
 */
const getFilesByUser = async (userId, { page = 1, limit = 20 } = {}) => {
  const skip = (page - 1) * limit;
  const [files, total] = await Promise.all([
    FileRecord.find({ uploadedBy: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FileRecord.countDocuments({ uploadedBy: userId }),
  ]);

  return {
    files,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
};

/**
 * Fetch a single file record by its S3 key.
 */
const getFileByKey = async (fileKey) => {
  return FileRecord.findOne({ fileKey }).lean();
};

/**
 * Remove a metadata record (call after deleting from S3).
 */
const deleteFileRecord = async (fileKey) => {
  return FileRecord.deleteOne({ fileKey });
};

module.exports = { saveFileMetadata, getFilesByUser, getFileByKey, deleteFileRecord };
