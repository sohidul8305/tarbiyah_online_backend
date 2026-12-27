// backend/routes/teacherAuth.js
const fs = require("fs");
const path = require("path");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const router = express.Router();
const PROFILES_FILE = path.join(__dirname, "..", "teacher_profiles.json");

// .env: TEACHER_LOGINS='email1:hash1,email2:hash2'
function findHash(email) {
  const raw = (process.env.TEACHER_LOGINS || "").replace(/^['"]|['"]$/g, "");
  for (const entry of raw.split(",")) {
    const i = entry.indexOf(":");
    if (i > 0 && entry.slice(0, i).trim().toLowerCase() === email) {
      return entry.slice(i + 1).trim();
    }
  }
  return null;
}

function findProfile(email) {
  try {
    const data = JSON.parse(fs.readFileSync(PROFILES_FILE, "utf8"));
    return (data.profiles || []).find(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );
  } catch {
    return undefined;
  }
}

router.post("/login", async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .toLowerCase()
      .trim();
    const password = String(req.body.password || "");

    if (!process.env.JWT_SECRET) {
      return res
        .status(500)
        .json({ success: false, message: "Server এ JWT_SECRET সেট করা নেই" });
    }

    const hash = findHash(email);
    if (!hash || !(await bcrypt.compare(password, hash))) {
      return res
        .status(401)
        .json({ success: false, message: "ইমেইল বা পাসওয়ার্ড ভুল" });
    }

    const p = findProfile(email) || {};
    const teacher = {
      _id: p._id || "",
      email,
      name: p.name || email.split("@")[0],
      designation: p.designation || "Teacher",
      department: p.department || "",
    };
    const token = jwt.sign({ email, role: "teacher" }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({ success: true, token, teacher });
  } catch (err) {
    console.error("Teacher login error:", err);
    res.status(500).json({ success: false, message: "Login failed" });
  }
});

module.exports = router;
