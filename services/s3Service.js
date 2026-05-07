// services/s3Service.js  – Steps 4 & 5: Process file + Upload to S3
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const sharp = require("sharp");
const { v4: uuidv4 } = require("uuid");
const path = require("path");
const config = require("../config");

// ── S3 client ──────────────────────────────────────────────────────────────
const s3Client = new S3Client({
  region: config.aws.region,
  credentials: {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey,
  },
});

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Build a unique S3 object key to avoid name collisions.
 * Pattern: uploads/<userId>/<uuid>.<ext>
 */
const generateFileKey = (userId, originalName) => {
  const ext = path.extname(originalName).toLowerCase();
  const uniqueId = uuidv4();
  return `uploads/${userId}/${uniqueId}${ext}`;
};

/**
 * Derive the public URL.
 * Prefers CloudFront CDN if configured, otherwise falls back to the
 * standard S3 endpoint.
 */
const buildFileUrl = (fileKey) => {
  if (config.aws.cloudfrontDomain) {
    return `${config.aws.cloudfrontDomain}/${fileKey}`;
  }
  return `https://${config.aws.s3BucketName}.s3.${config.aws.region}.amazonaws.com/${fileKey}`;
};

/**
 * Step 4 – Process File
 * ----------------------
 * For images: optionally resize / compress using Sharp.
 * For other types: pass the buffer through unchanged.
 *
 * Returns { buffer, contentType, extraMetadata }
 */
const processFile = async (file, options = {}) => {
  const { resize = false, maxWidth = 1920, maxHeight = 1080, quality = 85 } = options;

  const isImage = file.mimetype.startsWith("image/");

  if (isImage && resize) {
    const sharpInstance = sharp(file.buffer).resize({
      width: maxWidth,
      height: maxHeight,
      fit: "inside",         // maintain aspect ratio
      withoutEnlargement: true,
    });

    // Re-encode at reduced quality
    let processedBuffer;
    let contentType = file.mimetype;

    if (file.mimetype === "image/jpeg") {
      processedBuffer = await sharpInstance.jpeg({ quality }).toBuffer();
    } else if (file.mimetype === "image/png") {
      processedBuffer = await sharpInstance.png({ quality }).toBuffer();
    } else if (file.mimetype === "image/webp") {
      processedBuffer = await sharpInstance.webp({ quality }).toBuffer();
    } else {
      processedBuffer = file.buffer; // unsupported format – skip resize
    }

    const meta = await sharp(processedBuffer).metadata();
    return {
      buffer: processedBuffer,
      contentType,
      extraMetadata: {
        width: String(meta.width || ""),
        height: String(meta.height || ""),
        processed: "true",
      },
    };
  }

  // Non-image or resize disabled – return as-is
  return {
    buffer: file.buffer,
    contentType: file.mimetype,
    extraMetadata: {},
  };
};

/**
 * Step 5 – Upload File to S3
 * ---------------------------
 * Streams the buffer directly to the S3 bucket using PutObjectCommand.
 *
 * @param {object} file       - multer file object (buffer, mimetype, originalname)
 * @param {string} userId     - authenticated user's ID (for key namespacing)
 * @param {object} [options]  - { resize, maxWidth, maxHeight, quality }
 * @returns {Promise<{ fileKey, fileUrl, fileSize, contentType, metadata }>}
 */
const uploadToS3 = async (file, userId, options = {}) => {
  // Step 4 – Process (optional resize/compress)
  const { buffer, contentType, extraMetadata } = await processFile(file, options);

  // Step 4 – Generate unique file key + build metadata
  const fileKey = generateFileKey(userId, file.originalname);
  const metadata = {
    originalName: file.originalname,
    uploadedBy: userId,
    ...extraMetadata,
  };

  // Step 5 – Upload to S3
  const command = new PutObjectCommand({
    Bucket: config.aws.s3BucketName,
    Key: fileKey,
    Body: buffer,
    ContentType: contentType,
    Metadata: metadata,
    // Set CacheControl for CloudFront caching
    CacheControl: "max-age=31536000",
  });

  await s3Client.send(command);

  // Build the file URL (CloudFront or direct S3)
  const fileUrl = buildFileUrl(fileKey);

  return {
    fileKey,
    fileUrl,
    fileSize: buffer.length,
    contentType,
    metadata,
  };
};

/**
 * Delete an object from S3 (used for rollback on DB save failure).
 */
const deleteFromS3 = async (fileKey) => {
  const command = new DeleteObjectCommand({
    Bucket: config.aws.s3BucketName,
    Key: fileKey,
  });
  await s3Client.send(command);
};

/**
 * Generate a short-lived pre-signed URL (useful for private buckets).
 */
const getPresignedUrl = async (fileKey, expiresInSeconds = 3600) => {
  const command = new PutObjectCommand({
    Bucket: config.aws.s3BucketName,
    Key: fileKey,
  });
  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
};

module.exports = { uploadToS3, deleteFromS3, getPresignedUrl };
