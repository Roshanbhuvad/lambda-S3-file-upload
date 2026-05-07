// routes/auth.js  – Minimal auth endpoints to generate test JWTs
const express = require("express");
const jwt = require("jsonwebtoken");
const config = require("../config");

const router = express.Router();

/**
 * POST /api/auth/login
 * Body: { userId, email }
 *
 * ⚠️  This is a DEMO endpoint – plug in your real user DB here.
 *     It simply signs a JWT for any userId you send.
 */
router.post("/login", (req, res) => {
  const { userId, email } = req.body;

  if (!userId || !email) {
    return res.status(400).json({ success: false, message: "userId and email are required." });
  }

  const token = jwt.sign(
    { id: userId, email, role: "user" },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );

  return res.json({
    success: true,
    token,
    expiresIn: config.jwt.expiresIn,
  });
});

module.exports = router;
