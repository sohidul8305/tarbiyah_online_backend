// backend/middleware/teacherAuthMiddleware.js
const jwt = require("jsonwebtoken");

module.exports = function teacherAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      return res
        .status(401)
        .json({ success: false, message: "No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "teacher") {
      return res
        .status(403)
        .json({ success: false, message: "Teacher access only" });
    }

    // controller যেভাবে ব্যবহার করে: req.user.id, req.user.email
    req.user = {
      id: decoded.id || decoded.email,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (err) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
};
