// middleware/upload.js  – Step 3b & 3c: Multer with file-type & size validation
const multer = require("multer");
const config = require("../config");

/**
 * Use memory storage so the buffer can be processed / compressed by Sharp
 * before being streamed to S3 (avoids writing temp files to disk).
 */
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (config.upload.allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true); // ✅ Accept
  } else {
    cb(
      new multer.MulterError(
        "LIMIT_UNEXPECTED_FILE",
        `File type "${file.mimetype}" is not allowed. ` +
          `Allowed types: ${config.upload.allowedMimeTypes.join(", ")}`
      ),
      false
    );
  }
};

const upload = multer({
  storage,
  limits: { fileSize: config.upload.maxFileSizeBytes },
  fileFilter,
});

/**
 * Error handler that converts Multer errors into clean JSON responses
 * matching the "Reject Request (Invalid)" path in the flow diagram.
 */
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    let message;
    switch (err.code) {
      case "LIMIT_FILE_SIZE":
        message = `File too large. Maximum size is ${
          config.upload.maxFileSizeBytes / 1024 / 1024
        } MB.`;
        break;
      case "LIMIT_UNEXPECTED_FILE":
        message = err.field; // we put our custom message in the field
        break;
      default:
        message = err.message;
    }
    return res.status(400).json({ success: false, message });
  }
  next(err);
};

module.exports = { upload, handleMulterError };
