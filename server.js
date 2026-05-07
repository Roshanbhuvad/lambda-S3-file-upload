// server.js  – Entry point: Express app + MongoDB connection
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const config = require("./config");
const uploadRouter = require("./routes/upload");
const authRouter = require("./routes/auth");

const app = express();

// ── Security & Utility Middleware ──────────────────────────────────────────
app.use(helmet());           // Sets secure HTTP headers
app.use(cors());             // Enable CORS for all origins (restrict in production)
app.use(morgan("dev"));      // HTTP request logger
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Routes ─────────────────────────────────────────────────────────────────
app.use("/api/auth", authRouter);
app.use("/api/upload", uploadRouter);

// ── Health Check ───────────────────────────────────────────────────────────
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    environment: config.server.env,
    timestamp: new Date().toISOString(),
  });
});

// ── 404 Handler ────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// ── Global Error Handler ───────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("[Unhandled Error]", err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error.",
    ...(config.server.env === "development" && { stack: err.stack }),
  });
});

// ── MongoDB + Server Start ─────────────────────────────────────────────────
const start = async () => {
  try {
    await mongoose.connect(config.db.uri);
    console.log("✅  MongoDB connected:", config.db.uri);

    app.listen(config.server.port, () => {
      console.log(`🚀  Server running on http://localhost:${config.server.port}`);
      console.log(`📦  S3 Bucket: ${config.aws.s3BucketName}`);
      console.log(`🌍  Region:    ${config.aws.region}`);
      if (config.aws.cloudfrontDomain) {
        console.log(`☁️   CloudFront: ${config.aws.cloudfrontDomain}`);
      }
    });
  } catch (err) {
    console.error("❌  Startup failed:", err.message);
    process.exit(1);
  }
};

start();
