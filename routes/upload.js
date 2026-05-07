// routes/upload.js  – Steps 2 → 7: The full upload pipeline
const express = require("express");
const router = express.Router();

const { authenticate } = require("../middleware/auth");
const { upload, handleMulterError } = require("../middleware/upload");
const { uploadToS3, deleteFromS3 } = require("../services/s3Service");
const { saveFileMetadata, getFilesByUser, deleteFileRecord } = require("../services/dbService");

// ── POST /api/upload ───────────────────────────────────────────────────────
// Steps 2 → 7 in the flow diagram
router.post(
  "/",
  authenticate,                   // Step 3a – Check Auth
  upload.single("file"),          // Step 3b/c – Check File Type & Size (via multer)
  handleMulterError,              // Return 400 on Multer validation errors
  async (req, res) => {
    // ── Step 2: Receive upload request ─────────────────────────────────────
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file provided. Send the file as multipart/form-data with key 'file'.",
      });
    }

    const userId = req.user.id;
    let uploadResult = null; // used for S3 rollback if DB save fails

    try {
      // ── Steps 4 & 5: Process + Upload to S3 ──────────────────────────────
      // Pass resize options from query params (e.g. ?resize=true&maxWidth=800)
      const resizeOptions = {
        resize: req.query.resize === "true",
        maxWidth: parseInt(req.query.maxWidth, 10) || 1920,
        maxHeight: parseInt(req.query.maxHeight, 10) || 1080,
        quality: parseInt(req.query.quality, 10) || 85,
      };

      uploadResult = await uploadToS3(req.file, userId, resizeOptions);

      // ── Step 6: Save Metadata in Database ────────────────────────────────
      const record = await saveFileMetadata({
        originalName: req.file.originalname,
        fileKey: uploadResult.fileKey,
        fileUrl: uploadResult.fileUrl,
        fileType: uploadResult.contentType,
        fileSize: uploadResult.fileSize,
        uploadedBy: userId,
        metadata: uploadResult.metadata,
      });

      // ── Step 7: Return File URL / Key to Client ───────────────────────────
      return res.status(201).json({
        success: true,
        message: "File uploaded successfully.",
        data: {
          id: record._id,
          fileName: record.originalName,
          fileKey: record.fileKey,
          fileUrl: record.fileUrl,
          fileType: record.fileType,
          fileSize: record.fileSize,
          uploadDate: record.createdAt,
        },
      });
    } catch (err) {
      console.error("[Upload Error]", err);

      // ── Rollback: delete from S3 if DB save failed ────────────────────────
      if (uploadResult?.fileKey) {
        try {
          await deleteFromS3(uploadResult.fileKey);
          console.info(`[Rollback] Deleted orphaned S3 object: ${uploadResult.fileKey}`);
        } catch (rollbackErr) {
          console.error("[Rollback Error]", rollbackErr.message);
        }
      }

      return res.status(500).json({
        success: false,
        message: "Upload failed. Please try again.",
        ...(process.env.NODE_ENV === "development" && { error: err.message }),
      });
    }
  }
);

// ── GET /api/upload/my-files ───────────────────────────────────────────────
// Returns paginated list of files uploaded by the authenticated user
router.get("/my-files", authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const result = await getFilesByUser(req.user.id, {
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error("[List Files Error]", err);
    return res.status(500).json({ success: false, message: "Could not retrieve files." });
  }
});

// ── DELETE /api/upload/:fileKey ────────────────────────────────────────────
// Delete a file from both S3 and the database
router.delete("/:fileKey(*)", authenticate, async (req, res) => {
  const { fileKey } = req.params;
  const userId = req.user.id;

  try {
    const { getFileByKey } = require("../services/dbService");
    const record = await getFileByKey(fileKey);

    if (!record) {
      return res.status(404).json({ success: false, message: "File not found." });
    }

    // Ownership check
    if (record.uploadedBy !== userId && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Forbidden." });
    }

    await deleteFromS3(fileKey);
    await deleteFileRecord(fileKey);

    return res.json({ success: true, message: "File deleted successfully." });
  } catch (err) {
    console.error("[Delete Error]", err);
    return res.status(500).json({ success: false, message: "Delete failed." });
  }
});

module.exports = router;
