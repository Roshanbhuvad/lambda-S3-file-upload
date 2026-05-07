// config/index.js  – Central configuration loaded from .env
require("dotenv").config();

const config = {
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || "development",
  },

  jwt: {
    secret: process.env.JWT_SECRET || "changeme",
    expiresIn: "7d",
  },

  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION || "us-east-1",
    s3BucketName: process.env.S3_BUCKET_NAME,
    cloudfrontDomain: process.env.CLOUDFRONT_DOMAIN || null,
  },

  upload: {
    // Convert MB → bytes for multer
    maxFileSizeBytes:
      (parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 10) * 1024 * 1024,
    allowedMimeTypes: (
      process.env.ALLOWED_FILE_TYPES ||
      "image/jpeg,image/png,image/webp,application/pdf"
    ).split(","),
  },

  db: {
    uri: process.env.MONGODB_URI || "mongodb://localhost:27017/s3_upload_app",
  },
};

module.exports = config;
