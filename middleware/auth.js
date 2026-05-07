// middleware/auth.js  – Step 3a: Verify JWT bearer token
const jwt = require("jsonwebtoken");
const config = require("../config");

/**
 * Attaches `req.user` if a valid JWT is present in the
 * Authorization header: "Bearer <token>"
 */
const authenticate = (req, res, next) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Unauthorised – missing or malformed Authorization header.",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    req.user = decoded; // e.g. { id, email, role, iat, exp }
    next();
  } catch (err) {
    const message =
      err.name === "TokenExpiredError"
        ? "Token has expired."
        : "Invalid token.";
    return res.status(401).json({ success: false, message });
  }
};

module.exports = { authenticate };
