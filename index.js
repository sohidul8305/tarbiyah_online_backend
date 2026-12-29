// backend/index.js
// backend/index.js
require("dotenv").config({ path: require("path").join(__dirname, ".env") }); // ✅ একদম প্রথম লাইন

console.log("MANAGER_EMAIL =", process.env.MANAGER_EMAIL);
console.log(
  "MANAGER_PASSWORD_HASH length =",
  (process.env.MANAGER_PASSWORD_HASH || "").length,
);
console.log(
  "CHAIRMAN_PASSWORD_HASH length =",
  (process.env.CHAIRMAN_PASSWORD_HASH || "").length,
);

const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const managerRoutes = require("./routes/manager"); // ← এখন env রেডি, ঠিক আছে
const chairmanRoutes = require("./routes/chairman"); // ← এখন env রেডি, ঠিক আছে
const employeeRoutes = require("./routes/employee"); // ✅ শুধু require, app.use না

// index.js এর যেখানে বাকি routes mount করা আছ
// index.js এ dotenv.config() এর ঠিক পরে
console.log("MANAGER_EMAIL =", process.env.MANAGER_EMAIL);
console.log(
  "MANAGER_PASSWORD_HASH length =",
  (process.env.MANAGER_PASSWORD_HASH || "").length,
);
console.log(
  "CHAIRMAN_PASSWORD_HASH length =",
  (process.env.CHAIRMAN_PASSWORD_HASH || "").length,
);
// process.env থেকে ঠিকমতো নাম দিয়ে রিড করুন
const STORE_ID = process.env.SSLCOMMERZ_STORE_ID;
const STORE_PASSWD = process.env.SSLCOMMERZ_STORE_PASSWD;
const IS_LIVE = process.env.SSLCOMMERZ_IS_LIVE === "true";
const SSL_BASE = process.env.SSLCOMMERZ_BASE_URL;
const FRONTEND_URL = process.env.FRONTEND_URL;
// ==========================================
// ✅ NOTIFICATIONS — JSON File Based (Global Enrollment Alerts)
// এক department এ enroll → admin dashboard এ দেখাবে
// =============================================
const NOTIFICATIONS_FILE = path.join(__dirname, "notifications.json");
// ============================================================
// COMPLAINT / FEEDBACK MODULE
// ============================================================

// ---------- MANAGER: ডিলিট ----------

// ---------- 2) MANAGER GET LIST ----------
// ম্যানেজার ড্যাশবোর্ড সব contact দেখবে

// ===========================================
// ✅ PDF FILES SERVING (সঠিক জায়গা)
// ========================================

// PDF files serving

if (!fs.existsSync(NOTIFICATIONS_FILE)) {
  fs.writeFileSync(
    NOTIFICATIONS_FILE,
    JSON.stringify({ notifications: [] }, null, 2),
  );
  console.log("✅ notifications.json created");
}

function readNotifications() {
  try {
    return JSON.parse(fs.readFileSync(NOTIFICATIONS_FILE, "utf8"));
  } catch {
    return { notifications: [] };
  }
}

function writeNotifications(data) {
  fs.writeFileSync(NOTIFICATIONS_FILE, JSON.stringify(data, null, 2));
}

// ✅ Helper: নতুন enrollment এ notification create করে
function createEnrollmentNotification(student) {
  try {
    const data = readNotifications();
    if (!data.notifications) data.notifications = [];

    const courseName = student.course || "a course";
    const deptName = student.department || "Unknown Department";

    const notification = {
      _id: "notif_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      type: "enrollment",
      title: "🎓 New Enrollment",
      message: `${student.name || "A student"} enrolled in ${courseName}`,
      // Detail info (for dashboard)
      studentName: student.name || "",
      studentId: student.studentId || "",
      studentDbId: String(student._id || ""),
      phone: student.phone || "",
      email: student.email || "",
      course: courseName,
      department: deptName,
      batchType: student.batchType || "",
      batchSchedule: student.batchSchedule || "",
      gender: student.gender || "",
      // ✅ Global — সব department dashboard এ দেখাবে
      isGlobal: true,
      // ✅ Per-admin read tracking (admin email list)
      readBy: [],
      createdAt: new Date().toISOString(),
    };

    data.notifications.unshift(notification); // newest first

    // ✅ সর্বোচ্চ ৫০০টা রাখি
    if (data.notifications.length > 500) {
      data.notifications = data.notifications.slice(0, 500);
    }

    writeNotifications(data);
    console.log("🔔 Notification created:", notification.message);
    return notification;
  } catch (err) {
    console.error("❌ Notification create error:", err.message);
    return null;
  }
}
// =============================================
// ✅ TEACHER PROFILE — JSON File Based
// =============================================

const TEACHER_PROFILES_FILE = path.join(__dirname, "teacher_profiles.json");

if (!fs.existsSync(TEACHER_PROFILES_FILE)) {
  fs.writeFileSync(
    TEACHER_PROFILES_FILE,
    JSON.stringify({ profiles: [] }, null, 2),
  );
  console.log("✅ teacher_profiles.json created");
}
// =============================================
// ✅ TEACHER KPI CONFIG
// =============================================
const DEFAULT_KPI_CONFIG = {
  studentProgress: 30, // শিক্ষার্থীর অগ্রগতি
  classQuality: 25, // শিক্ষাদানের গুণমান
  attendance: 20, // উপস্থিতি
  punctuality: 15, // সময়ানুবর্তিতা
  professionalDev: 10, // পেশাগত উন্নয়ন
};

// Weighted KPI Score calculate করে
function calculateKpiScore(scores, config = DEFAULT_KPI_CONFIG) {
  let totalWeight = 0;
  let weightedSum = 0;
  const breakdown = {};

  Object.keys(config).forEach((key) => {
    const weight = Number(config[key]) || 0;
    const score = Number(scores[key]) || 0;
    totalWeight += weight;
    weightedSum += weight * score;
    breakdown[key] = {
      weight,
      score,
      contribution:
        totalWeight > 0 ? Math.round(((weight * score) / 100) * 100) / 100 : 0,
    };
  });

  const kpiScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
  return { kpiScore: Math.round(kpiScore * 100) / 100, breakdown };
}
const TEACHER_ASSIGN_FILE = path.join(__dirname, "teacher_assignments.json");

if (!fs.existsSync(TEACHER_ASSIGN_FILE)) {
  fs.writeFileSync(
    TEACHER_ASSIGN_FILE,
    JSON.stringify({ assignments: [] }, null, 2),
  );
  console.log("✅ teacher_assignments.json created");
}
function readTeacherAssignments() {
  try {
    return JSON.parse(fs.readFileSync(TEACHER_ASSIGN_FILE, "utf8"));
  } catch {
    return { assignments: [] };
  }
}

function writeTeacherAssignments(data) {
  fs.writeFileSync(TEACHER_ASSIGN_FILE, JSON.stringify(data, null, 2));
}

function readTeacherProfiles() {
  try {
    return JSON.parse(fs.readFileSync(TEACHER_PROFILES_FILE, "utf8"));
  } catch {
    return { profiles: [] };
  }
}

function writeTeacherProfiles(data) {
  fs.writeFileSync(TEACHER_PROFILES_FILE, JSON.stringify(data, null, 2));
}

if (!STORE_ID || !STORE_PASSWD) {
  console.error("❌ SSLCommerz credentials missing in .env file!");
}
const axios = require("axios");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.use(
  cors({
    origin: "*",
    credentials: true,
  }),
);

app.use(
  cors({
    origin: "*",
    credentials: true,
  }),
);

// ═══════════════════════════════════════════════════════════
// ✅ COMPLAINT / FEEDBACK MODULE (JSON File Based)
// ═══════════════════════════════════════════════════════════
const COMPLAINTS_FILE = path.join(__dirname, "complaints.json");

if (!fs.existsSync(COMPLAINTS_FILE)) {
  fs.writeFileSync(
    COMPLAINTS_FILE,
    JSON.stringify({ complaints: [] }, null, 2),
  );
  console.log("✅ complaints.json created");
}

function readComplaints() {
  try {
    return JSON.parse(fs.readFileSync(COMPLAINTS_FILE, "utf8"));
  } catch {
    return { complaints: [] };
  }
}

function writeComplaints(data) {
  fs.writeFileSync(COMPLAINTS_FILE, JSON.stringify(data, null, 2));
}

// ---------- PUBLIC: কমপ্লেইন সাবমিট ----------
app.post("/api/complaints", (req, res) => {
  try {
    console.log("📥 POST /api/complaints");
    const {
      type,
      role,
      name,
      studentId,
      employeeId,
      department,
      rating,
      message,
      anonymous,
    } = req.body || {};

    if (
      !role ||
      (role !== "employee" && !department) ||
      !message ||
      !String(message).trim()
    ) {
      return res
        .status(400)
        .json({ message: "role, department and message are required" });
    }

    const data = readComplaints();
    if (!data.complaints) data.complaints = [];

    const doc = {
      _id: "cmp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      type: type || "obijog",
      role,
      name: anonymous ? "" : String(name || "").trim(),
      studentId: anonymous ? "" : String(studentId || "").trim(),
      employeeId: anonymous ? "" : String(employeeId || "").trim(),
      department: department || "",
      rating: Number(rating) || 0,
      message: String(message).trim(),
      anonymous: !!anonymous,
      status: "new",
      managerNotes: "",
      resolvedAt: null,
      submittedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ipAddress: req.ip || "",
      userAgent: req.headers["user-agent"] || "",
    };

    data.complaints.unshift(doc);
    writeComplaints(data);

    console.log("✅ Complaint saved:", doc._id);
    res.status(201).json({
      message: "Submitted successfully",
      id: doc._id,
      submittedAt: doc.submittedAt,
    });
  } catch (err) {
    console.error("❌ complaint submit error:", err);
    res.status(500).json({ message: err.message });
  }
});

// ---------- MANAGER: সব কমপ্লেইন লিস্ট ----------
app.get("/api/manager/complaints", (req, res) => {
  try {
    const { status, type, department, q } = req.query;
    const data = readComplaints();
    let list = data.complaints || [];

    if (status && status !== "All")
      list = list.filter((c) => c.status === status);
    if (type && type !== "All") list = list.filter((c) => c.type === type);
    if (department && department !== "All")
      list = list.filter((c) => c.department === department);
    if (q && String(q).trim()) {
      const needle = String(q).trim().toLowerCase();
      list = list.filter(
        (c) =>
          (c.message || "").toLowerCase().includes(needle) ||
          (c.name || "").toLowerCase().includes(needle) ||
          (c.studentId || "").toLowerCase().includes(needle) ||
          (c.employeeId || "").toLowerCase().includes(needle),
      );
    }

    list.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
    res.json({ complaints: list, total: list.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ---------- MANAGER: স্ট্যাটস ----------
app.get("/api/manager/complaints/stats", (req, res) => {
  try {
    const data = readComplaints();
    const list = data.complaints || [];
    const stats = {
      total: list.length,
      new: 0,
      in_review: 0,
      resolved: 0,
      archived: 0,
    };
    list.forEach((c) => {
      if (stats[c.status] !== undefined) stats[c.status]++;
    });
    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ---------- MANAGER: আপডেট ----------
app.patch("/api/manager/complaints/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { status, managerNotes } = req.body || {};
    const data = readComplaints();
    const idx = (data.complaints || []).findIndex((c) => c._id === id);
    if (idx === -1) return res.status(404).json({ message: "Not found" });

    const item = data.complaints[idx];
    if (status) item.status = status;
    if (managerNotes !== undefined) item.managerNotes = managerNotes;
    if (status === "resolved") item.resolvedAt = new Date().toISOString();
    if (status === "new") item.resolvedAt = null;
    item.updatedAt = new Date().toISOString();

    data.complaints[idx] = item;
    writeComplaints(data);
    res.json({ complaint: item });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ---------- MANAGER: ডিলিট ----------
app.delete("/api/manager/complaints/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readComplaints();
    const before = (data.complaints || []).length;
    data.complaints = (data.complaints || []).filter((c) => c._id !== id);
    if (data.complaints.length === before)
      return res.status(404).json({ message: "Not found" });

    writeComplaints(data);
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
// ═══════════════════════════════════════════════════════════
// ✅ COMPLAINT MODULE END
// ═══════════════════════════════════════════════════════════

// =============================================
// ✅ DEPARTMENT → KEYWORDS
// =============================================
// =============================================
// ✅ STRICT DEPARTMENT FILTER (100% reliable)
// =============================================

const DEPARTMENT_COURSES = {
  Elders: [
    "qayidah nuraniyah",
    "qaida nuraniyah", // legacy
    "najera",
    "nazera quran", // legacy
    "basic tajweed",
    "basic tajweed (level-1)",
    "surah baqarah hifz",
    "bakarah hifz", // legacy
  ],
  "Quran Studies": [
    "qaida nurani",
    "qaida noorani",
    "nazera quran",
    "najera quran",
    "hifzul quran",
    "hifz revision",
    "hifzul revision",
    "najera + hifz",
    "one-to-one",
    "one to one quran revision",
  ],
  Alimiya: ["alimiyah for kids", "alimiyah program"],
  Diploma: [
    "diploma in islamic studies",
    "imam nabawi", // ✅
    "40 hadiths", // ✅
    "surah mulk", // ✅
  ],
};

// =============================================
// ✅ RECORDED COURSES — Video List + Helpers
// =============================================
// =============================================
// ✅ RECORDED COURSE VIDEOS — Imam Nabawi's 40 Hadiths
// =============================================
// =============================================
// ✅ RECORDED COURSE VIDEOS — Imam Nabawi's 40 Hadiths
// =============================================
const HADITH_40_VIDEOS = [
  { title: "Session 1", url: "https://youtu.be/hox2-9CszHg" },
  { title: "Session 2", url: "https://youtu.be/t0AvtmKesfM" },
  { title: "Session 3", url: "https://youtu.be/kYMpEvhGbvA" },
  { title: "Session 4", url: "https://youtu.be/EAan2kTwB_Q" },
  { title: "Session 5", url: "https://youtu.be/Ltiwcq9JDo0" },
  { title: "Session 6", url: "https://youtu.be/YnoknCA_TfA" },
  { title: "Session 7", url: "https://youtu.be/9PrFwap8ckM" },
  { title: "Session 8", url: "https://youtu.be/e676nmgauqk" },
  { title: "Session 9", url: "https://youtu.be/Pvci3YmiI-M" },
  { title: "Session 10", url: "https://youtu.be/RlgHYR5AQ4w" },
  { title: "Session 11", url: "https://youtu.be/uGVy85PDRHc" },
  { title: "Session 12", url: "https://youtu.be/lKcUyubyvig" },
  { title: "Session 13", url: "https://youtu.be/eBdmiDTiVE4" },
  { title: "Session 14", url: "https://youtu.be/lCZfdO-1YKs" },
  { title: "Session 15", url: "https://youtu.be/ZApcxoda6Uk" },
  { title: "Session 16", url: "https://youtu.be/3m_a1HLGWGw" },
  { title: "Session 17", url: "https://youtu.be/tJ9pjkMF0l4" },
  { title: "Session 18", url: "https://youtu.be/tIj9WPS6NIw" },
  { title: "Session 19", url: "https://youtu.be/l6lXJnj6bSk" },
  { title: "Session 20", url: "https://youtu.be/zzb-nv74tC4" },
  { title: "Session 21", url: "https://youtu.be/prd_6g4z7I8" },
  { title: "Session 22", url: "https://youtu.be/JHHGMNCIuMQ" },
  { title: "Session 23", url: "https://youtu.be/veMS_XpzuJI" },
  { title: "Session 24", url: "https://youtu.be/rHG9GXK3ngQ" },
  { title: "Session 25", url: "https://youtu.be/qQdObp3lXB4" },
  { title: "Session 26", url: "https://youtu.be/HEdnZ2bGzZs" },
  { title: "Session 27", url: "https://youtu.be/G4JcKcrlRJA" },
  { title: "Session 28", url: "https://youtu.be/_ecH-mt66mM" },
  { title: "Session 29", url: "https://youtu.be/zPQ8PwR4yXQ" },
  { title: "Session 30", url: "https://youtu.be/jbsO30E7pMk" },
  { title: "Session 31", url: "https://youtu.be/E-q_jmgCZ98" },
  { title: "Session 32", url: "https://youtu.be/MT2wp0ST0Jw" },
  { title: "Session 33", url: "https://youtu.be/wEtQ1bp8GP4" },
  { title: "Session 34", url: "https://youtu.be/yvxxKwQGG54" },
  { title: "Session 35", url: "https://youtu.be/fEnQz0M-nm4" },
  { title: "Session 36", url: "https://youtu.be/lAFpYripOSs" },
  { title: "Session 37", url: "https://youtu.be/PB4OXS4K7aM" },
  { title: "Session 38", url: "https://youtu.be/kMNu2n6pBLI" },
  { title: "Session 39", url: "https://youtu.be/dOP7jFBD2pk" },
  { title: "Session 40", url: "https://youtu.be/aIIVg7Bes-M" },
  { title: "Session 41", url: "https://youtu.be/aH1P2ymRAiM" },
  { title: "Session 42", url: "https://youtu.be/Wk9EC1vkPts" },
];

function isRecordedCourse(courseName = "") {
  const c = String(courseName).toLowerCase();
  return (
    c.includes("imam nabawi") ||
    c.includes("40 hadith") ||
    c.includes("surah mulk")
  );
}

// ✅ একই রকম filter — batch, teacher, fee-র জন্য
function teacherMatchesDepartment(teacher, department) {
  if (!department || department === "All") return true;
  const target = String(department).toLowerCase().trim();
  const tDept = String(teacher.department || "")
    .toLowerCase()
    .trim();
  return tDept === target;
}

// =============================================
// ✅ getDepartmentKeywords — department → keyword list
// =============================================
function getDepartmentKeywords(department) {
  if (!department || department === "All") return null;
  const target = String(department).toLowerCase().trim();
  const key = Object.keys(DEPARTMENT_COURSES).find(
    (k) => k.toLowerCase() === target,
  );
  return key ? DEPARTMENT_COURSES[key] : null;
}

// =============================================
// ✅ studentMatchesDepartment — admission students filter
// =============================================
function studentMatchesDepartment(student, department) {
  if (!department || department === "All") return true;
  const target = String(department).toLowerCase().trim();
  const sDept = String(student.department || "")
    .toLowerCase()
    .trim();

  // Priority 1: department field থাকলে strict match
  if (sDept) return sDept === target;

  // Priority 2: পুরনো student — course/batch keyword দিয়ে
  const keywords = getDepartmentKeywords(department);
  if (!keywords) return false;
  const fields = [
    String(student.course || "").toLowerCase(),
    String(student.batch || "").toLowerCase(),
  ];
  return keywords.some((kw) =>
    fields.some((f) => f.includes(kw.toLowerCase())),
  );
}

function batchMatchesDepartment(batch, department) {
  if (!department || department === "All") return true;

  const target = String(department).toLowerCase().trim();
  const bDept = String(batch.department || "")
    .toLowerCase()
    .trim();

  // ✅ Priority 1: department field থাকলে — শুধু strict match
  if (bDept) {
    return bDept === target; // ← fallback হবে না
  }

  // ✅ Priority 2: পুরনো batch (department নেই) — তবেই keyword match
  const allowedCourses =
    DEPARTMENT_COURSES[
      Object.keys(DEPARTMENT_COURSES).find((k) => k.toLowerCase() === target)
    ];
  if (!allowedCourses) return false;

  const bCourse = String(batch.course || "")
    .toLowerCase()
    .trim();
  const bName = String(batch.name || "")
    .toLowerCase()
    .trim();
  const combined = `${bCourse} ${bName}`;
  return allowedCourses.some((c) => combined.includes(c));
}

// =============================================
// ✅ GRADES ROUTES (JSON File Based)
// =============================================
const GRADES_FILE = path.join(__dirname, "grades.json");

if (!fs.existsSync(GRADES_FILE)) {
  fs.writeFileSync(GRADES_FILE, JSON.stringify({ grades: [] }, null, 2));
  console.log("✅ grades.json created");
}

function readGradesData() {
  try {
    return JSON.parse(fs.readFileSync(GRADES_FILE, "utf8"));
  } catch {
    return { grades: [] };
  }
}
function writeGradesData(data) {
  fs.writeFileSync(GRADES_FILE, JSON.stringify(data, null, 2));
}

// =============================================
// ✅ STUDENT ATTENDANCE REPORT — JSON File Based
// =============================================
const STUDENT_ATT_FILE = path.join(__dirname, "student_attendance.json");

if (!fs.existsSync(STUDENT_ATT_FILE)) {
  fs.writeFileSync(
    STUDENT_ATT_FILE,
    JSON.stringify({ attendance: [] }, null, 2),
  );
  console.log("✅ student_attendance.json created");
}

function readStudentAtt() {
  try {
    return JSON.parse(fs.readFileSync(STUDENT_ATT_FILE, "utf8"));
  } catch {
    return { attendance: [] };
  }
}
function writeStudentAtt(data) {
  fs.writeFileSync(STUDENT_ATT_FILE, JSON.stringify(data, null, 2));
}

// =============================================
// ✅ ADMIN PROFILE ROUTES (JSON File Based)
// =============================================
const ADMIN_PROFILES_FILE = path.join(__dirname, "admin_profiles.json");

if (!fs.existsSync(ADMIN_PROFILES_FILE)) {
  fs.writeFileSync(
    ADMIN_PROFILES_FILE,
    JSON.stringify({ profiles: [] }, null, 2),
  );
  console.log("✅ admin_profiles.json created");
}

function readAdminProfiles() {
  try {
    return JSON.parse(fs.readFileSync(ADMIN_PROFILES_FILE, "utf8"));
  } catch {
    return { profiles: [] };
  }
}
function writeAdminProfiles(data) {
  fs.writeFileSync(ADMIN_PROFILES_FILE, JSON.stringify(data, null, 2));
}

// =============================================
// ✅ COURSE RESOURCES (PDF + Quiz)
// =============================================
const RESOURCES_FILE = path.join(__dirname, "course_resources.json");

if (!fs.existsSync(RESOURCES_FILE)) {
  fs.writeFileSync(RESOURCES_FILE, JSON.stringify({ resources: [] }, null, 2));
  console.log("✅ course_resources.json created");
}

function readResourcesData() {
  try {
    return JSON.parse(fs.readFileSync(RESOURCES_FILE, "utf8"));
  } catch {
    return { resources: [] };
  }
}
function writeResourcesData(data) {
  fs.writeFileSync(RESOURCES_FILE, JSON.stringify(data, null, 2));
}
// =============================================
// ✅ BATCH HELPERS — MUST BE HERE (hoisted)
// =============================================
const BATCHES_FILE = path.join(__dirname, "batches.json");

if (!fs.existsSync(BATCHES_FILE)) {
  fs.writeFileSync(BATCHES_FILE, JSON.stringify({ batches: [] }, null, 2));
  console.log("✅ batches.json created");
}

function readBatchesData() {
  try {
    const raw = fs.readFileSync(BATCHES_FILE, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("❌ readBatchesData error:", err.message);
    return { batches: [] };
  }
}

function writeBatchesData(data) {
  try {
    fs.writeFileSync(BATCHES_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("❌ writeBatchesData error:", err.message);
  }
}

// =============================================
// ✅ AUTO-SEED: Elders Running Batches
// (idempotent — বার বার call করলেও duplicate হবে না)
// =============================================

// =============================================
// ✅ AUTO-SEED: Elders Running Batches
// (idempotent — বার বার call করলেও duplicate হবে না)
// =============================================
// =============================================
// ✅ AUTO-SEED: Elders Running Batches (Only 4 Batches)
// =============================================
// backend/index.js — autoSeedEldersBatches রিপ্লেস করুন

// backend/index.js — উপরের দিকে, autoSeedEldersBatches এর ঠিক নিচে

// ═══════════════════════════════════════════════════════
// ✅

// (registration-এর সাথে সাথেই batch_students-এ ঢুকে যাবে)
// ═══════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════
// =============================================
// ✅ AUTO-SEED: Elders Running Batches (Only 4 Batches)
// =============================================
function findRunningElderBatch(courseName) {
  if (!courseName) return null;
  const c = String(courseName).toLowerCase().trim();

  const COURSE_MAP = {
    "qayidah nuraniyah": "Qayidah Nuraniyah",
    "qaida nuraniyah": "Qayidah Nuraniyah",
    najera: "Najera",
    najerah: "Najera",
    "nazera quran": "Najera",
    "basic tajweed": "Basic Tajweed",
    tajweed: "Basic Tajweed",
    "surah baqarah hifz": "Surah Baqarah Hifz",
    "bakarah hifz": "Surah Baqarah Hifz",
  };

  let matchedCourse = null;
  for (const [key, val] of Object.entries(COURSE_MAP)) {
    if (c === key || c.includes(key) || key.includes(c)) {
      matchedCourse = val;
      break;
    }
  }
  if (!matchedCourse) return null;

  autoSeedEldersBatches();

  const data = readBatchesData();
  return (
    (data.batches || []).find(
      (b) =>
        b.isRunningBatch === true &&
        String(b.department || "").toLowerCase() === "elders" &&
        String(b.course || "")
          .toLowerCase()
          .trim() === matchedCourse.toLowerCase(),
    ) || null
  );
}

function autoSeedEldersBatches() {
  try {
    const data = readBatchesData();
    if (!data.batches) data.batches = [];

    const SEED_BASE = [
      {
        name: "Qayidah Nuraniyah Batch-03",
        course: "Qayidah Nuraniyah",
        aliases: [
          "qayidah nuraniyah",
          "qaida nuraniyah",
          "qaidah nuraniyah",
          "qaida nooraniya",
          "qayidah nuraniya",
          "qaidah nooraniya",
        ],
        schedule: "Sat & Sun | 6:00–7:30 AM / 3:00–4:30 PM / 8:00–9:30 PM",
      },
      {
        name: "Najerah Batch-02",
        course: "Najera",
        aliases: [
          "najera",
          "najerah",
          "nazera quran",
          "nazera",
          "najera quran",
        ],
        schedule: "Sat, Mon & Wed | 6:00–7:30 AM / 3:00–4:30 PM / 8:00–9:30 PM",
      },
      {
        name: "Tajweed Batch-06",
        course: "Basic Tajweed",
        aliases: [
          "tajweed",
          "basic tajweed",
          "basic tajweed (level-1)",
          "tajweed basic",
        ],
        schedule: "Sun & Tue | 6:00–7:30 AM / 3:00–4:30 PM / 8:00–9:30 PM",
      },
      {
        name: "Surah Baqarah Hifz Batch-02",
        course: "Surah Baqarah Hifz",
        aliases: [
          "surah baqarah hifz",
          "bakarah hifz",
          "baqarah hifz",
          "surah bakarah",
        ],
        schedule: "Sun & Tue | 6:00–7:30 AM / 3:00–4:30 PM / 8:00–9:30 PM",
      },
    ];

    let createdCount = 0;
    let dedupedCount = 0;

    SEED_BASE.forEach((rb) => {
      ["Male", "Female"].forEach((gender) => {
        const batchNameWithGender = `${rb.name} (${gender})`;

        const matches = data.batches.filter((b) => {
          const bDept = String(b.department || "")
            .toLowerCase()
            .trim();
          if (bDept !== "elders") return false;

          const bCourse = String(b.course || "")
            .toLowerCase()
            .trim();
          const courseMatch = rb.aliases.some(
            (alias) =>
              bCourse === alias ||
              bCourse.includes(alias) ||
              alias.includes(bCourse),
          );
          if (!courseMatch) return false;

          const bName = String(b.name || "").toLowerCase();
          const bGender = String(b.gender || "").toLowerCase();

          if (
            bGender === gender.toLowerCase() ||
            bName.includes(`(${gender.toLowerCase()})`)
          ) {
            return true;
          }
          return false;
        });

        if (matches.length === 0) {
          data.batches.push({
            _id:
              "ELD_" +
              Date.now() +
              "_" +
              Math.random().toString(36).slice(2, 7) +
              "_" +
              gender.charAt(0),
            id: Date.now() + Math.random(),
            name: batchNameWithGender,
            course: rb.course,
            department: "Elders",
            gender: gender,
            students: 0,
            schedule: rb.schedule,
            teacher: "",
            videos: [],
            description: `Running batch for ${rb.course} (${gender} — Quran for Elders)`,
            status: "Active",
            isRunningBatch: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          createdCount++;
        } else if (matches.length > 1) {
          const keepId = matches[0]._id;
          data.batches = data.batches.filter(
            (b) => b._id === keepId || !matches.some((m) => m._id === b._id),
          );
          dedupedCount += matches.length - 1;

          const kept = data.batches.find((b) => b._id === keepId);
          if (kept) {
            kept.name = batchNameWithGender;
            kept.course = rb.course;
            kept.gender = gender;
            kept.isRunningBatch = true;
            kept.status = "Active";
          }
        } else {
          matches[0].name = batchNameWithGender;
          matches[0].course = rb.course;
          matches[0].gender = gender;
          matches[0].isRunningBatch = true;
          matches[0].status = "Active";
        }
      });
    });

    if (createdCount > 0 || dedupedCount > 0) {
      writeBatchesData(data);
      console.log(
        `✅ Auto-seed: Created ${createdCount} gender-specific batches, Removed duplicates ${dedupedCount}`,
      );
    }
  } catch (err) {
    console.error("❌ Auto-seed error:", err.message);
  }
}

// ✅ autoSeedEldersBatches() এর ঠিক নিচে এটি বসান
// ✅ autoSeedEldersBatches() এর ঠিক নিচে এটি বসান (গ্লোবালি)

async function autoEnrollElderStudent(student) {
  try {
    if (!student || !student.course) return;

    // ✅ শুধু Elders department (department না থাকলে পুরনো নিয়মে course দেখে)
    // যেমন Quran Studies-এর "Qaida Nurani" / "Najera Quran" যেন Elders batch-এ না যায়
    const eldersDeptCheck = String(student.department || "")
      .toLowerCase()
      .trim();
    if (eldersDeptCheck && eldersDeptCheck !== "elders") return;

    const bsColl = getCollection("batch_students");
    if (!bsColl) return;

    // ১. স্টুডেন্ট আগে থেকেই ব্যাচে আছে কিনা চেক করা
    const existing = await bsColl.findOne({
      $or: [
        { studentDbId: String(student._id) },

        { studentId: student.studentId },
      ].filter(Boolean),
    });

    if (existing) {
      console.log("⚠️ Student already enrolled in batch:", student.name);
      return;
    }

    // ২. কোর্সের নাম থেকে ব্যাচের নাম বের করা (Fuzzy Matching)
    const c = String(student.course).toLowerCase();
    let targetCourseName = null;

    if (c.includes("qayidah") || c.includes("qaida") || c.includes("qaidah")) {
      targetCourseName = "Qayidah Nuraniyah";
    } else if (
      c.includes("najera") ||
      c.includes("najerah") ||
      c.includes("nazera")
    ) {
      targetCourseName = "Najera";
    } else if (c.includes("tajweed") || c.includes("tazweed")) {
      targetCourseName = "Basic Tajweed";
    } else if (c.includes("baqarah") || c.includes("bakarah")) {
      targetCourseName = "Surah Baqarah Hifz";
    }

    // যদি কোর্সটি এই ৪টির মধ্যে না হয় (যেমন: Imam Nabawi), তবে কিছু করবে না
    if (!targetCourseName) {
      console.log(
        "ℹ️ Not an Elders batch course, skipping auto-enroll:",
        student.name,
      );
      return;
    }

    // ৩. জেন্ডার নরমালাইজ করা (male -> Male, female -> Female)
    const rawGender = String(student.gender || "")
      .trim()
      .toLowerCase();
    const normalizedGender = rawGender === "female" ? "Female" : "Male";

    // ৪. সঠিক ব্যাচ খোঁজা
    const data = readBatchesData();
    let targetBatch = data.batches.find(
      (b) =>
        String(b.course || "").toLowerCase() ===
          targetCourseName.toLowerCase() &&
        String(b.gender || "").toLowerCase() === normalizedGender.toLowerCase(),
    );

    if (!targetBatch) {
      console.log(
        `❌ No matching batch found for ${student.name} (Course: ${targetCourseName}, Gender: ${normalizedGender})`,
      );
      return;
    }

    // ৫. পেমেন্ট ক্যালকুলেশন
    const fee = Number(student.courseFee) || 0;
    const scholarship = Number(student.scholarshipAmount) || 0;
    const paid = Number(student.paidAmount) || 0;
    const due = Math.max(fee - scholarship - paid, 0);

    // ৬. batch_students কালেকশনে ডাটা ইনসার্ট করা
    const newBatchStudent = {
      batchId: String(targetBatch._id),
      studentDbId: String(student._id),
      name: student.name,
      studentId:
        student.studentId ||
        student.username ||
        `S-${Date.now().toString().slice(-5)}`,
      phone: student.phone || "",
      country: student.country || "BD",
      course: targetBatch.course, // ব্যাচের কোর্স সেভ করা
      department: targetBatch.department || "Elders",
      password: student.password || "",
      scholarshipAmount: scholarship,
      scholarshipNote: student.scholarshipNote || "",
      courseFee: fee,
      monthlyFee: Number(student.monthlyFee) || fee,
      paidAmount: paid,
      dueAmount: due,
      paymentStatus: student.paymentStatus || "Unpaid",
      paymentMethod: student.paymentMethod || "",
      transactionId: student.transactionId || "",
      notes: student.notes || "",
      admissionDate: student.admissionDate || new Date().toISOString(),
      status: "Active",
      paidMonths:
        paid > 0
          ? [
              {
                _id: "pay_" + Date.now(),
                month: new Date().toISOString().slice(0, 7),
                amount: paid,
                method: student.paymentMethod || "Cash",
                note: "Initial payment",
                paidAt: new Date().toISOString(),
              },
            ]
          : [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await bsColl.insertOne(newBatchStudent);

    // ৭. batches.json এ স্টুডেন্ট কাউন্ট আপডেট
    targetBatch.students = (targetBatch.students || 0) + 1;
    targetBatch.updatedAt = new Date().toISOString();
    writeBatchesData(data);

    console.log(`✅ Auto-enrolled ${student.name} in ${targetBatch.name}`);
  } catch (err) {
    console.error("❌ Auto enroll error:", err);
  }
}

// =============================================
// ✅ AUTO-SEED: Diploma Running Batch (Batch-16)
// Idempotent — বার বার call করলেও duplicate হবে না
// =============================================
function autoSeedDiplomaBatches() {
  try {
    const data = readBatchesData();
    if (!data.batches) data.batches = [];

    const targetName = "Batch-16";
    const targetSchedule = "Any 3 days/week | 8:00 PM – 10:00 PM";

    // ✅ Check existing Diploma running batch
    const existing = data.batches.find(
      (b) =>
        String(b.department || "").toLowerCase() === "diploma" &&
        String(b.name || "").toLowerCase() === targetName.toLowerCase(),
    );

    if (existing) {
      let changed = false;
      if (existing.isRunningBatch !== true) {
        existing.isRunningBatch = true;
        changed = true;
      }
      if (existing.status !== "Active") {
        existing.status = "Active";
        changed = true;
      }
      if (!existing.schedule || !existing.schedule.includes("8:00 PM")) {
        existing.schedule = targetSchedule;
        changed = true;
      }
      if (!existing.description || !existing.description.includes("Batch-16")) {
        existing.description =
          "Running batch for Diploma in Islamic Studies (Batch-16). Class time: 8:00 PM – 10:00 PM. Class days will be announced in the group.";
        changed = true;
      }
      if (changed) {
        existing.updatedAt = new Date().toISOString();
        writeBatchesData(data);
        console.log("✅ Diploma Batch-16 info updated");
      }
      return existing;
    }

    // ✅ Create new Batch-16
    const newBatch = {
      _id: "DIP_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      id: Date.now() + Math.random(),
      name: targetName,
      course: "Diploma in Islamic Studies",
      department: "Diploma",
      gender: "All",
      students: 0,
      schedule: targetSchedule,
      teacher: "",
      videoUrl: "",
      videos: [],
      description:
        "Running batch for Diploma in Islamic Studies (Batch-16). Class time: 8:00 PM – 10:00 PM. Class days will be announced in the group.",
      status: "Active",
      isRunningBatch: true,
      isAutoCreated: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.batches.push(newBatch);
    writeBatchesData(data);
    console.log("✅ Diploma Batch-16 auto-created:", newBatch._id);
    return newBatch;
  } catch (err) {
    console.error("❌ Diploma auto-seed error:", err.message);
    return null;
  }
}

// =============================================
// ✅ AUTO-ENROLL: Diploma student → Batch-16
// (Elders-এর মতোই, কিন্তু gender-agnostic single batch)
// =============================================
async function autoEnrollDiplomaStudent(student) {
  try {
    if (!student || !student.course) return;

    // ✅ শুধু "Diploma in Islamic Studies" এর জন্য (recorded courses বাদ)
    const c = String(student.course).toLowerCase();
    const isDiplomaCourse =
      c.includes("diploma in islamic studies") ||
      c.includes("diploma in islamic");

    if (!isDiplomaCourse) {
      console.log(
        "ℹ️ Not a Diploma course, skipping auto-enroll:",
        student.name,
      );
      return;
    }

    const bsColl = getCollection("batch_students");
    if (!bsColl) return;

    // ১. Already enrolled কিনা check
    const existing = await bsColl.findOne({
      $or: [
        { studentDbId: String(student._id) },
        { studentId: student.studentId },
      ].filter(Boolean),
    });

    if (existing) {
      console.log("⚠️ Diploma student already enrolled:", student.name);
      return;
    }

    // ২. Batch guarantee — না থাকলে তৈরি
    autoSeedDiplomaBatches();

    // ৩. Running Diploma batch খুঁজে বের করা
    const data = readBatchesData();
    const targetBatch = data.batches.find(
      (b) =>
        String(b.department || "").toLowerCase() === "diploma" &&
        b.isRunningBatch === true,
    );

    if (!targetBatch) {
      console.log("❌ No Diploma running batch found for:", student.name);
      return;
    }

    // ৪. Payment calculation
    const fee = Number(student.courseFee) || 0;
    const scholarship = Number(student.scholarshipAmount) || 0;
    const paid = Number(student.paidAmount) || 0;
    const due = Math.max(fee - scholarship - paid, 0);

    // ৫. batch_students-এ insert
    const newBatchStudent = {
      batchId: String(targetBatch._id),
      studentDbId: String(student._id),
      name: student.name,
      studentId:
        student.studentId ||
        student.username ||
        `S-${Date.now().toString().slice(-5)}`,
      phone: student.phone || "",
      country: student.country || "BD",
      course: targetBatch.course,
      department: "Diploma",
      gender: student.gender || "",
      password: student.password || "",
      scholarshipAmount: scholarship,
      scholarshipNote: student.scholarshipNote || "",
      courseFee: fee,
      monthlyFee: Number(student.monthlyFee) || fee,
      paidAmount: paid,
      dueAmount: due,
      paymentStatus: student.paymentStatus || "Unpaid",
      paymentMethod: student.paymentMethod || "",
      transactionId: student.transactionId || "",
      notes: student.notes || "",
      admissionDate: student.admissionDate || new Date().toISOString(),
      status: "Active",
      paidMonths:
        paid > 0
          ? [
              {
                _id: "pay_" + Date.now(),
                month: new Date().toISOString().slice(0, 7),
                amount: paid,
                method: student.paymentMethod || "Cash",
                note: "Initial payment",
                paidAt: new Date().toISOString(),
              },
            ]
          : [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await bsColl.insertOne(newBatchStudent);

    // ৬. Batch student count sync
    targetBatch.students = (targetBatch.students || 0) + 1;
    targetBatch.updatedAt = new Date().toISOString();
    writeBatchesData(data);

    console.log(
      `✅ Auto-enrolled ${student.name} in ${targetBatch.name} (Diploma)`,
    );
  } catch (err) {
    console.error("❌ Diploma auto-enroll error:", err);
  }
}

// =============================================
// ✅ AUTO-SEED: Quran Studies Running Batches (course অনুযায়ী ৮টি)
// Idempotent — বার বার call করলেও duplicate হবে না
// Admission form-এর course নাম আর এখানকার course নাম হুবহু এক রাখতে হবে
// =============================================
const QS_REGULAR_DAYS = "Regular Batch • Tue – Fri";
const QS_OVERSEAS_DAYS = "Overseas Batch • Sat & Sun";

const QURAN_STUDIES_BATCHES = [
  {
    key: "qs-nurani-regular",
    course: "Qaida Nurani (Regular)",
    batchType: "regular",
    days: QS_REGULAR_DAYS,
    slots: [
      "6:00 AM - 8:00 AM",
      "6:00 PM - 8:00 PM (1st Batch)",
      "6:00 PM - 8:00 PM (2nd Batch)",
      "9:00 PM - 11:00 PM",
    ],
    fee: 2000,
    aliases: ["qaida noorani (regular)"],
  },
  {
    key: "qs-nurani-overseas",
    course: "Qaida Nurani (Overseas)",
    batchType: "overseas",
    days: QS_OVERSEAS_DAYS,
    slots: ["2:00 PM - 4:00 PM", "7:00 PM - 9:00 PM"],
    fee: 4000,
    aliases: ["qaida noorani (overseas)"],
  },
  {
    key: "qs-najera-regular",
    course: "Najera Quran (Regular)",
    batchType: "regular",
    days: QS_REGULAR_DAYS,
    slots: [
      "6:00 AM - 8:00 AM",
      "6:00 PM - 8:00 PM (1st Batch)",
      "6:00 PM - 8:00 PM (2nd Batch)",
      "9:00 PM - 11:00 PM (1st Batch)",
      "9:00 PM - 11:00 PM (2nd Batch)",
    ],
    fee: 4000,
    aliases: ["nazera quran (regular)"],
  },
  {
    key: "qs-hifz-regular",
    course: "Hifzul Quran (Regular)",
    batchType: "regular",
    days: QS_REGULAR_DAYS,
    slots: ["6:00 AM - 8:00 AM", "6:00 PM - 8:00 PM", "9:00 PM - 11:00 PM"],
    fee: 2000,
    aliases: ["hifzul quran"],
  },
  {
    key: "qs-hifz-revision-regular",
    course: "Hifzul Revision (Regular)",
    batchType: "regular",
    days: QS_REGULAR_DAYS,
    slots: ["6:00 AM - 8:00 AM", "6:00 PM - 8:00 PM", "9:00 PM - 11:00 PM"],
    fee: 14000,
    aliases: ["hifzul revision", "hifz revision"],
  },
  {
    key: "qs-najera-hifz-overseas",
    course: "Najera + Hifz (Overseas)",
    batchType: "overseas",
    days: QS_OVERSEAS_DAYS,
    slots: ["2:00 PM - 4:00 PM", "7:00 PM - 9:00 PM"],
    fee: 4000,
    aliases: ["najera + hifz", "nazera quran (expatriate)"],
  },
  {
    key: "qs-one-to-one-regular",
    course: "One-to-One (Regular)",
    batchType: "regular",
    days: QS_REGULAR_DAYS,
    slots: ["6:00 AM - 8:00 AM", "6:00 PM - 8:00 PM", "9:00 PM - 11:00 PM"],
    fee: 5000,
    aliases: ["one-to-one program (regular)"],
  },
  {
    key: "qs-one-to-one-overseas",
    course: "One-to-One (Overseas)",
    batchType: "overseas",
    days: QS_OVERSEAS_DAYS,
    slots: ["2:00 PM - 4:00 PM", "7:00 PM - 9:00 PM"],
    fee: 5000,
    aliases: ["one-to-one program (overseas)"],
  },
];

// "Qaida Noorani (Regular )" → "qaida noorani (regular)"
function normQS(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .trim();
}

function findQuranStudiesSeed(courseName) {
  const c = normQS(courseName);
  if (!c) return null;
  return (
    QURAN_STUDIES_BATCHES.find(
      (qb) =>
        normQS(qb.course) === c || qb.aliases.some((a) => normQS(a) === c),
    ) || null
  );
}

function findQuranStudiesBatch(batches, seed) {
  return (
    (batches || []).find(
      (b) =>
        normQS(b.department) === "quran studies" &&
        (b.seedKey === seed.key || normQS(b.course) === normQS(seed.course)),
    ) || null
  );
}

function autoSeedQuranStudiesBatches() {
  try {
    const data = readBatchesData();
    if (!data.batches) data.batches = [];

    let created = 0;
    let updated = 0;

    QURAN_STUDIES_BATCHES.forEach((qb) => {
      const schedule = `${qb.days} | ${qb.slots.join(" / ")}`;
      const existing = findQuranStudiesBatch(data.batches, qb);

      if (!existing) {
        data.batches.push({
          _id:
            "QS_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
          id: Date.now() + Math.random(),
          name: qb.course,
          course: qb.course,
          department: "Quran Studies",
          gender: "All",
          batchType: qb.batchType,
          students: 0,
          schedule,
          teacher: "",
          videoUrl: "",
          videos: [],
          description: `Running batch for ${qb.course} (${qb.days}). Time slots: ${qb.slots.join(", ")} (Bangladesh Time).`,
          status: "Active",
          isRunningBatch: true,
          isAutoCreated: true,
          seedKey: qb.key,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        created++;
        return;
      }

      // ✅ আগে থেকে থাকলে শুধু দরকারি flag ঠিক করা (admin-এর নাম/teacher বদলাবে না)
      let changed = false;
      if (existing.isRunningBatch !== true) {
        existing.isRunningBatch = true;
        changed = true;
      }
      if (existing.seedKey !== qb.key) {
        existing.seedKey = qb.key;
        changed = true;
      }
      if (!existing.schedule) {
        existing.schedule = schedule;
        changed = true;
      }
      if (!existing.batchType) {
        existing.batchType = qb.batchType;
        changed = true;
      }
      if (changed) {
        existing.updatedAt = new Date().toISOString();
        updated++;
      }
    });

    if (created > 0 || updated > 0) {
      writeBatchesData(data);
      console.log(
        `✅ Quran Studies auto-seed: created ${created}, updated ${updated}`,
      );
    }
  } catch (err) {
    console.error("❌ Quran Studies auto-seed error:", err.message);
  }
}

// batchSchedule থেকে course → time slot
// ১টা course: "6:00 AM - 8:00 AM"
// ২টা course: "Qaida Nurani (Regular): 6:00 AM - 8:00 AM | Hifzul Quran (Regular): 9:00 PM - 11:00 PM"
function parseQuranStudiesSchedule(batchSchedule, courseNames) {
  const map = {};
  const raw = String(batchSchedule || "").trim();
  if (!raw) return map;

  if (courseNames.length === 1 && !raw.includes(" | ")) {
    map[normQS(courseNames[0])] = raw;
    return map;
  }

  raw.split(" | ").forEach((part) => {
    const idx = part.indexOf(": ");
    if (idx === -1) return;
    map[normQS(part.slice(0, idx))] = part.slice(idx + 2).trim();
  });
  return map;
}

// =============================================
// ✅ AUTO-ENROLL: Quran Studies student → course অনুযায়ী running batch
// ২টা course নিলে দুই batch-এই যাবে
// =============================================
async function autoEnrollQuranStudiesStudent(student) {
  try {
    if (!student || !student.course) return;

    const dept = normQS(student.department);
    if (dept && dept !== "quran studies") return;

    const courseNames = String(student.course)
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);

    const picked = courseNames
      .map((name) => ({ name, seed: findQuranStudiesSeed(name) }))
      .filter((x) => x.seed);

    if (picked.length === 0) {
      if (dept === "quran studies") {
        console.log(
          "ℹ️ Quran Studies course batch-এর সাথে মেলেনি:",
          student.name,
          student.course,
        );
      }
      return;
    }

    const bsColl = getCollection("batch_students");
    if (!bsColl) return;

    autoSeedQuranStudiesBatches();
    const data = readBatchesData();

    const scheduleMap = parseQuranStudiesSchedule(
      student.batchSchedule,
      courseNames,
    );

    const single = picked.length === 1;
    let remainingPaid = Number(student.paidAmount) || 0;
    let remainingScholarship = Number(student.scholarshipAmount) || 0;
    const studentIdValue =
      student.studentId ||
      student.username ||
      `S-${Date.now().toString().slice(-5)}`;

    let changed = false;

    for (const { name, seed } of picked) {
      const targetBatch = findQuranStudiesBatch(data.batches, seed);
      if (!targetBatch) {
        console.log(`❌ Quran Studies batch পাওয়া যায়নি: ${seed.course}`);
        continue;
      }

      // ✅ এই batch-এ আগে থেকেই আছে কিনা
      const idChecks = [];
      if (student._id) idChecks.push({ studentDbId: String(student._id) });
      if (student.studentId) idChecks.push({ studentId: student.studentId });
      if (idChecks.length > 0) {
        const existing = await bsColl.findOne({
          batchId: String(targetBatch._id),
          $or: idChecks,
        });
        if (existing) {
          console.log(
            `⚠️ ${student.name} আগে থেকেই ${targetBatch.name} batch-এ আছে`,
          );
          continue;
        }
      }

      // ✅ Fee ভাগ: ১টা course হলে পুরোটা, ২টা হলে course fee অনুযায়ী
      const fee = single ? Number(student.courseFee) || 0 : seed.fee;
      const scholarship = single
        ? remainingScholarship
        : Math.min(remainingScholarship, fee);
      remainingScholarship -= scholarship;
      const payable = Math.max(fee - scholarship, 0);
      const paid = single ? remainingPaid : Math.min(remainingPaid, payable);
      remainingPaid -= paid;
      const due = Math.max(fee - scholarship - paid, 0);

      let paymentStatus = student.paymentStatus || "Unpaid";
      if (!single) {
        paymentStatus =
          fee > 0 && due === 0 && paid > 0
            ? "Paid"
            : paid > 0
              ? "Partial"
              : "Unpaid";
      }

      await bsColl.insertOne({
        batchId: String(targetBatch._id),
        studentDbId: student._id ? String(student._id) : "",
        name: student.name,
        studentId: studentIdValue,
        phone: student.phone || "",
        email: student.email || "",
        country: student.country || "BD",
        course: targetBatch.course,
        department: "Quran Studies",
        gender: student.gender || "",
        batchType: seed.batchType,
        batchSchedule: scheduleMap[normQS(name)] || "",
        fatherName: student.fatherName || "",
        guardianName: student.guardianName || "",
        password: student.password || "",
        scholarshipAmount: scholarship,
        scholarshipNote: student.scholarshipNote || "",
        courseFee: fee,
        monthlyFee: single ? Number(student.monthlyFee) || fee : fee,
        paidAmount: paid,
        dueAmount: due,
        paymentStatus,
        paymentMethod: student.paymentMethod || "",
        transactionId: student.transactionId || "",
        notes: student.notes || "",
        admissionDate: student.admissionDate || new Date().toISOString(),
        status: "Active",
        paidMonths:
          paid > 0
            ? [
                {
                  _id: "pay_" + Date.now() + "_" + seed.key,
                  month: new Date().toISOString().slice(0, 7),
                  amount: paid,
                  method: student.paymentMethod || "Cash",
                  note: "Initial payment",
                  paidAt: new Date().toISOString(),
                },
              ]
            : [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      targetBatch.students = (targetBatch.students || 0) + 1;
      targetBatch.updatedAt = new Date().toISOString();
      changed = true;

      console.log(
        `✅ Auto-enrolled ${student.name} in ${targetBatch.name} (Quran Studies)`,
      );
    }

    if (changed) writeBatchesData(data);
  } catch (err) {
    console.error("❌ Quran Studies auto-enroll error:", err);
  }
}

// ✅ Extra helpers (future-proof, no crash)
const FIXED_TEACHERS = [];
const ATT_DATA_FILE = path.join(__dirname, "attendance_data.json");
if (!fs.existsSync(ATT_DATA_FILE)) {
  fs.writeFileSync(ATT_DATA_FILE, JSON.stringify({ attendance: [] }, null, 2));
}
function readAttData() {
  try {
    return JSON.parse(fs.readFileSync(ATT_DATA_FILE, "utf8"));
  } catch {
    return { attendance: [] };
  }
}
function writeAttData(data) {
  fs.writeFileSync(ATT_DATA_FILE, JSON.stringify(data, null, 2));
}

const TEACHERS_FILE = path.join(__dirname, "teachers.json");
if (!fs.existsSync(TEACHERS_FILE)) {
  fs.writeFileSync(TEACHERS_FILE, JSON.stringify({ teachers: [] }, null, 2));
}
function readTeachers() {
  try {
    return JSON.parse(fs.readFileSync(TEACHERS_FILE, "utf8"));
  } catch {
    return { teachers: [] };
  }
}
function writeTeachers(data) {
  fs.writeFileSync(TEACHERS_FILE, JSON.stringify(data, null, 2));
}

function calcStudentDue(courseFee, scholarshipAmount, paidAmount) {
  return (
    (Number(courseFee) || 0) -
    (Number(scholarshipAmount) || 0) -
    (Number(paidAmount) || 0)
  );
}

const DEFAULT_ATT_TEACHERS = [
  {
    _id: "TCH_FIXED_001",
    id: 1,
    teacherId: "TCH001",
    name: "Jubayer Ahmad",
    designation: "Senior Teacher",
    subject: "Quran For Elders",
    department: "Quran Studies",
    phone: "+880 1712 345678",
    email: "jubayer@tarabiyah.com",
    joinDate: "2024-01-15",
    status: "Active",
    isDefault: true,
  },
  {
    _id: "TCH_FIXED_002",
    id: 2,
    teacherId: "TCH002",
    name: "Sumaiya Afrin Mim",
    designation: "Junior Teacher",
    subject: "Quran For Elders",
    department: "Quran Studies",
    phone: "+880 1723 456789",
    email: "sumaiya@tarabiyah.com",
    joinDate: "2024-02-01",
    status: "Active",
    isDefault: true,
  },
];

// ✅ Teachers file for attendance
const ATT_TEACHERS_FILE = path.join(__dirname, "attendance_teachers.json");

if (!fs.existsSync(ATT_TEACHERS_FILE)) {
  fs.writeFileSync(
    ATT_TEACHERS_FILE,
    JSON.stringify({ customTeachers: [] }, null, 2),
  );
  console.log("✅ attendance_teachers.json created");
}

const readAttTeachers = () => {
  try {
    const data = fs.readFileSync(ATT_TEACHERS_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    return { customTeachers: [] };
  }
};

const writeAttTeachers = (data) => {
  fs.writeFileSync(ATT_TEACHERS_FILE, JSON.stringify(data, null, 2));
};

// ✅ Get full teacher list (defaults + custom)
const getFullAttTeachers = () => {
  const data = readAttTeachers();
  const customs = data.customTeachers || [];
  return [...DEFAULT_ATT_TEACHERS, ...customs];
};

// =============================================
// ✅ JSON FILE DATABASE (MongoDB এর বিকল্প)
// =============================================
const DATA_FILE = path.join(__dirname, "courses.json");

// Initialize courses.json file
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({ courses: [] }, null, 2));
  console.log("✅ courses.json created");
}

// =============================================
// ✅ TODAY'S CLASSES — File Setup + Helper Functions
// =============================================
const TODAY_CLASSES_FILE = path.join(__dirname, "today_classes.json");

if (!fs.existsSync(TODAY_CLASSES_FILE)) {
  fs.writeFileSync(
    TODAY_CLASSES_FILE,
    JSON.stringify({ classes: [] }, null, 2),
  );
  console.log("✅ today_classes.json created");
}

// ✅ Function declaration (hoisted — সব জায়গায় call করা যাবে)
function readClassesData() {
  try {
    const data = fs.readFileSync(TODAY_CLASSES_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    return { classes: [] };
  }
}

function writeClassesData(data) {
  fs.writeFileSync(TODAY_CLASSES_FILE, JSON.stringify(data, null, 2));
}

// =============================================
// ✅ STUDENT SUPPORT ROUTES (JSON File Based)
// =============================================

// ✅ Student Support File Path
const SUPPORT_FILE = path.join(__dirname, "support_tickets.json");

// Initialize support_tickets.json file
if (!fs.existsSync(SUPPORT_FILE)) {
  fs.writeFileSync(SUPPORT_FILE, JSON.stringify({ tickets: [] }, null, 2));
  console.log("✅ support_tickets.json created");
}

const readSupportData = () => {
  try {
    const data = fs.readFileSync(SUPPORT_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    return { tickets: [] };
  }
};

const writeSupportData = (data) => {
  fs.writeFileSync(SUPPORT_FILE, JSON.stringify(data, null, 2));
};

// ✅ GET teacher profile by email
app.get("/api/teacher-profile/:email", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const data = readTeacherProfiles();
    const profile = (data.profiles || []).find(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );
    if (!profile)
      return res
        .status(404)
        .json({ success: false, message: "Profile not found" });
    res.json({ success: true, profile });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post("/api/teacher-profile/save", (req, res) => {
  try {
    console.log("📥 POST /api/teacher-profile/save");
    const {
      email,
      originalEmail,
      name,
      phone,
      designation,
      department,
      className,
      joinDate,
      bio,
      address,
      profileImage,
      classSchedule,
      paymentInfo,
      education,
      expertise,
      courses,
      achievements,
      totalStudents,
      totalCourses,
      rating,
      baseSalary,
      perClassRate,
    } = req.body;

    if (!email || !name)
      return res
        .status(400)
        .json({ success: false, message: "Email and Name are required!" });

    const cleanEmail = email.toLowerCase().trim();
    const cleanOriginal = originalEmail
      ? originalEmail.toLowerCase().trim()
      : cleanEmail;
    const data = readTeacherProfiles();
    if (!data.profiles) data.profiles = [];

    let existingIndex = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === cleanOriginal,
    );
    if (existingIndex !== -1 && cleanEmail !== cleanOriginal) {
      const conflict = data.profiles.findIndex(
        (p, i) =>
          i !== existingIndex &&
          (p.email || "").toLowerCase().trim() === cleanEmail,
      );
      if (conflict !== -1)
        return res.status(400).json({
          success: false,
          message: `Email "${cleanEmail}" already in use!`,
        });
    }
    if (existingIndex === -1) {
      existingIndex = data.profiles.findIndex(
        (p) => (p.email || "").toLowerCase().trim() === cleanEmail,
      );
    }

    const existing = existingIndex !== -1 ? data.profiles[existingIndex] : null;
    const incomingPaymentInfo =
      paymentInfo &&
      typeof paymentInfo === "object" &&
      paymentInfo.paymentHistory
        ? paymentInfo
        : existing?.paymentInfo || {
            totalSalary: 0,
            dueSalary: 0,
            paymentHistory: [],
          };
    const incomingSchedule =
      Array.isArray(classSchedule) && classSchedule.length > 0
        ? classSchedule
        : existing?.classSchedule || [];

    const profileData = {
      email: cleanEmail,
      name: name.trim(),
      phone: phone || "",
      designation: designation || "Teacher",
      department: department || "",
      className: className || "",
      joinDate: joinDate || "",
      bio: bio || "",
      address: address || "",
      profileImage: profileImage || "",
      baseSalary: Number(baseSalary) || 0,
      perClassRate: Number(perClassRate) || 0,
      classSchedule: incomingSchedule,
      paymentInfo: incomingPaymentInfo,
      education: Array.isArray(education) ? education : [],
      expertise: Array.isArray(expertise) ? expertise : [],
      courses: Array.isArray(courses) ? courses : [],
      achievements: Array.isArray(achievements) ? achievements : [],
      totalStudents: totalStudents || "0",
      totalCourses: totalCourses || "0",
      rating: rating || "0",
      updatedAt: new Date().toISOString(),
    };

    if (existingIndex !== -1) {
      data.profiles[existingIndex] = {
        ...existing,
        ...profileData,
        _id: existing._id,
        createdAt: existing.createdAt,
      };
      writeTeacherProfiles(data);
      return res.json({
        success: true,
        message: "✅ Profile updated!",
        profile: data.profiles[existingIndex],
      });
    }

    const newProfile = {
      _id:
        "teacher_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
      ...profileData,
      createdAt: new Date().toISOString(),
    };
    data.profiles.push(newProfile);
    writeTeacherProfiles(data);
    res.status(201).json({
      success: true,
      message: "✅ Profile created!",
      profile: newProfile,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE or UPDATE teacher profile (UPSERT)
// ✅ CREATE or UPDATE teacher profile (UPSERT)
app.post("/api/teacher-profile/save", (req, res) => {
  try {
    console.log("════════════════════════════════════════");
    console.log("📥 POST /api/teacher-profile/save");

    const {
      email,
      originalEmail,
      name,
      phone,
      designation,
      department,
      className,
      joinDate,
      bio,
      baseSalary, // 👈 এই লাইন দুটি যোগ করুন
      perClassRate, // 👈
      address,
      profileImage,
      classSchedule,
      paymentInfo,
      education,
      expertise,
      courses,
      achievements,
      totalStudents,
      totalCourses,
      rating,
    } = req.body;

    // ✅ Strict validation
    if (!email || typeof email !== "string" || !email.trim()) {
      return res.status(400).json({ success: false, message: "Email আবশ্যক!" });
    }
    if (!name || typeof name !== "string" || !name.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "Teacher Name আবশ্যক!" });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanOriginal = originalEmail
      ? originalEmail.toLowerCase().trim()
      : cleanEmail;

    const data = readTeacherProfiles();
    if (!data.profiles) data.profiles = [];

    console.log("📧 Original:", cleanOriginal, "| New:", cleanEmail);

    // ✅ Find by original email
    let existingIndex = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === cleanOriginal,
    );

    // ✅ If email is being changed to another teacher's email → block
    if (existingIndex !== -1 && cleanEmail !== cleanOriginal) {
      const conflict = data.profiles.findIndex(
        (p, i) =>
          i !== existingIndex &&
          (p.email || "").toLowerCase().trim() === cleanEmail,
      );
      if (conflict !== -1) {
        return res.status(400).json({
          success: false,
          message: `Email "${cleanEmail}" ইতিমধ্যে অন্য একজন শিক্ষক ব্যবহার করছে!`,
        });
      }
    }

    // ✅ If not found by original — check new email (to prevent duplicate create)
    if (existingIndex === -1) {
      const byNewEmail = data.profiles.findIndex(
        (p) => (p.email || "").toLowerCase().trim() === cleanEmail,
      );
      if (byNewEmail !== -1) existingIndex = byNewEmail;
    }

    // ✅ Preserve existing paymentInfo / classSchedule if not sent
    const existing = existingIndex !== -1 ? data.profiles[existingIndex] : null;

    const incomingPaymentInfo =
      paymentInfo &&
      typeof paymentInfo === "object" &&
      paymentInfo.paymentHistory
        ? paymentInfo
        : existing?.paymentInfo || {
            totalSalary: 0,
            dueSalary: 0,
            paymentHistory: [],
          };

    const incomingSchedule =
      Array.isArray(classSchedule) && classSchedule.length > 0
        ? classSchedule
        : existing?.classSchedule || [];

    const profileData = {
      email: cleanEmail,
      name: name.trim(),
      phone: phone || "",
      designation: designation || "Teacher",
      department: department || "",
      className: className || "",
      joinDate: joinDate || "",
      bio: bio || "",
      baseSalary: Number(baseSalary) || 0, // 👈 এটি যোগ করুন
      baseSalary: Number(baseSalary) || 0, // 👈 এটি যোগ করুন
      perClassRate: Number(perClassRate) || 0, // 👈 এটি যোগ করুন
      perClassRate: Number(perClassRate) || 0,
      address: address || "",
      profileImage: profileImage || "",
      classSchedule: incomingSchedule,
      paymentInfo: incomingPaymentInfo,
      education: Array.isArray(education) ? education : [],
      expertise: Array.isArray(expertise) ? expertise : [],
      courses: Array.isArray(courses) ? courses : [],
      achievements: Array.isArray(achievements) ? achievements : [],
      totalStudents: totalStudents || "0",
      totalCourses: totalCourses || "0",
      rating: rating || "0",
      updatedAt: new Date().toISOString(),
    };

    if (existingIndex !== -1) {
      // ✅ UPDATE — preserve _id + createdAt
      data.profiles[existingIndex] = {
        ...existing,
        ...profileData,
        _id: existing._id, // never change
        createdAt: existing.createdAt, // never change
      };
      writeTeacherProfiles(data);
      console.log(`✅ UPDATED: ${cleanEmail} | _id: ${existing._id}`);
      console.log("════════════════════════════════════════");
      return res.json({
        success: true,
        message: "Student information updated successfully",
        updatedFields: Object.keys(filtered),
        matchedCount: result.matchedCount,
        modifiedCount: result.modifiedCount,
        student: updatedStudent, // ✅ NEW — return the actual updated data
      });
    }

    // ✅ CREATE — brand new record
    const newProfile = {
      _id:
        "teacher_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
      ...profileData,
      createdAt: new Date().toISOString(),
    };
    data.profiles.push(newProfile);
    writeTeacherProfiles(data);
    console.log(`✅ CREATED: ${cleanEmail} | _id: ${newProfile._id}`);
    console.log(`📊 Total profiles now: ${data.profiles.length}`);
    console.log("════════════════════════════════════════");

    res.status(201).json({
      success: true,
      message: "✅ Profile created successfully!",
      profile: newProfile,
    });
  } catch (error) {
    console.error("❌ Save error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ ADD class schedule (auto-creates profile if missing)

app.post("/api/teacher-profile/:email/schedule", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const { day, subject, class: className, time, room, link } = req.body;
    if (!day || !subject || !className || !time)
      return res
        .status(400)
        .json({ success: false, message: "All fields required!" });

    const data = readTeacherProfiles();
    let idx = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );
    if (idx === -1)
      return res
        .status(404)
        .json({ success: false, message: "Profile not found!" });

    if (!data.profiles[idx].classSchedule)
      data.profiles[idx].classSchedule = [];
    const newClass = {
      _id: Date.now().toString(),
      day,
      subject,
      class: className,
      time,
      room: room || "",
      link: link || "",
      createdAt: new Date().toISOString(),
    };
    data.profiles[idx].classSchedule.push(newClass);
    data.profiles[idx].updatedAt = new Date().toISOString();
    writeTeacherProfiles(data);
    res.status(201).json({ success: true, classItem: newClass });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE class schedule
app.delete("/api/teacher-profile/:email/schedule/:classId", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const data = readTeacherProfiles();
    const idx = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );
    if (idx === -1)
      return res
        .status(404)
        .json({ success: false, message: "Profile not found" });

    const before = (data.profiles[idx].classSchedule || []).length;
    data.profiles[idx].classSchedule = (
      data.profiles[idx].classSchedule || []
    ).filter((c) => c._id !== req.params.classId);
    if (before === data.profiles[idx].classSchedule.length)
      return res
        .status(404)
        .json({ success: false, message: "Class not found" });

    data.profiles[idx].updatedAt = new Date().toISOString();
    writeTeacherProfiles(data);
    res.json({ success: true, message: "✅ Class removed" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ ADD payment record (admin use)
app.post("/api/teacher-profile/:email/payment", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const { month, amount, status, date, method } = req.body;
    if (!month || !amount)
      return res
        .status(400)
        .json({ success: false, message: "Month and Amount required!" });

    const data = readTeacherProfiles();
    let idx = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );
    if (idx === -1)
      return res
        .status(404)
        .json({ success: false, message: "Profile not found!" });
    if (!data.profiles[idx].paymentInfo)
      data.profiles[idx].paymentInfo = {
        totalSalary: 0,
        dueSalary: 0,
        paymentHistory: [],
      };

    const payment = {
      _id: Date.now().toString(),
      month,
      amount: Number(amount),
      status: status || "Paid",
      date: date || new Date().toISOString().split("T")[0],
      method: method || "Cash",
      createdAt: new Date().toISOString(),
    };
    data.profiles[idx].paymentInfo.paymentHistory = (
      data.profiles[idx].paymentInfo.paymentHistory || []
    ).concat(payment);

    const total = data.profiles[idx].paymentInfo.paymentHistory
      .filter((p) => p.status === "Paid")
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    data.profiles[idx].paymentInfo.totalSalary = total;
    data.profiles[idx].updatedAt = new Date().toISOString();
    writeTeacherProfiles(data);
    res.status(201).json({ success: true, payment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE payment
app.delete("/api/teacher-profile/:email/payment/:paymentId", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const { paymentId } = req.params;

    const data = readTeacherProfiles();
    const idx = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );

    if (idx === -1) {
      return res
        .status(404)
        .json({ success: false, message: "Profile not found" });
    }

    if (data.profiles[idx].paymentInfo?.paymentHistory) {
      data.profiles[idx].paymentInfo.paymentHistory = data.profiles[
        idx
      ].paymentInfo.paymentHistory.filter((p) => p._id !== paymentId);

      const total = data.profiles[idx].paymentInfo.paymentHistory
        .filter((p) => p.status === "Paid")
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      data.profiles[idx].paymentInfo.totalSalary = total;
    }

    data.profiles[idx].updatedAt = new Date().toISOString();
    writeTeacherProfiles(data);

    res.json({ success: true, message: "✅ Payment deleted" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// ✅ Student Submit Support Ticket
app.post("/api/support/submit", async (req, res) => {
  try {
    console.log("📥 POST /api/support/submit");
    console.log("📝 Body:", req.body);

    const {
      department,
      phone,
      email,
      name,
      gender,
      studentId,
      reference,
      subject,
      problemDetails,
    } = req.body;

    // ✅ Validate required fields
    if (
      !department ||
      !phone ||
      !email ||
      !name ||
      !subject ||
      !problemDetails
    ) {
      return res.status(400).json({
        success: false,
        message:
          "ডিপার্টমেন্ট, ফোন, ইমেইল, নাম, সাবজেক্ট এবং সমস্যা বিবরণ আবশ্যক!",
      });
    }

    const data = readSupportData();

    const newTicket = {
      _id: Date.now().toString(),
      department,
      phone,
      email,
      name,
      gender: gender || "",
      studentId: studentId || "",
      reference: reference || "",
      subject,
      problemDetails,
      status: "Pending", // Pending, In Progress, Resolved, Closed
      isRead: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.tickets.push(newTicket);
    writeSupportData(data);

    console.log("✅ Support ticket submitted:", newTicket._id);

    res.status(201).json({
      success: true,
      message: "আপনার সাপোর্ট টিকেট সফলভাবে জমা হয়েছে! অ্যাডমিন শীঘ্রই দেখবেন।",
      ticket: newTicket,
    });
  } catch (error) {
    console.error("❌ Support Submit Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ✅ GET ALL ATTENDANCE (with optional filters)
app.get("/api/attendance-report/all", async (req, res) => {
  try {
    const { date, status, class: cls, subject, department } = req.query;
    console.log("📥 GET /api/attendance-report/all");

    const data = readStudentAtt();
    let records = data.attendance || [];

    // Apply filters
    if (date) records = records.filter((r) => r.date === date);
    if (status && status !== "All")
      records = records.filter((r) => r.status === status);
    if (cls && cls !== "All") records = records.filter((r) => r.class === cls);
    if (subject && subject !== "All")
      records = records.filter((r) => r.subject === subject);
    if (department && department !== "All") {
      const s = department.toLowerCase();
      records = records.filter(
        (r) =>
          (r.subject || "").toLowerCase().includes(s) ||
          (r.course || "").toLowerCase().includes(s),
      );
    }

    // Sort newest first
    records.sort((a, b) => {
      if (a.date !== b.date) return new Date(b.date) - new Date(a.date);
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    // Stats
    const today = new Date().toISOString().split("T")[0];
    const todayRecords = records.filter((r) => r.date === today);
    const presentToday = todayRecords.filter(
      (r) => r.status === "Present",
    ).length;
    const absentToday = todayRecords.filter(
      (r) => r.status === "Absent",
    ).length;
    const lateToday = todayRecords.filter((r) => r.status === "Late").length;
    const leaveToday = todayRecords.filter((r) => r.status === "Leave").length;
    const totalPresent = records.filter((r) => r.status === "Present").length;
    const overall =
      records.length > 0
        ? Math.round((totalPresent / records.length) * 100)
        : 0;

    // Unique values for filters
    const uniqueClasses = [
      ...new Set(records.map((r) => r.class).filter(Boolean)),
    ];
    const uniqueSubjects = [
      ...new Set(records.map((r) => r.subject).filter(Boolean)),
    ];
    const uniqueStatuses = [
      ...new Set(records.map((r) => r.status).filter(Boolean)),
    ];

    res.json({
      success: true,
      total: records.length,
      records,
      stats: {
        totalRecords: records.length,
        presentToday,
        absentToday,
        lateToday,
        leaveToday,
        overallAttendance: overall,
      },
      uniqueClasses,
      uniqueSubjects,
      uniqueStatuses,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE ATTENDANCE
app.post("/api/attendance-report/create", (req, res) => {
  try {
    console.log("📥 POST /api/attendance-report/create");
    const body = req.body;

    if (!body.studentName || !body.class || !body.subject || !body.date) {
      return res.status(400).json({
        success: false,
        message: "Student, Class, Subject, Date আবশ্যক!",
      });
    }

    const data = readStudentAtt();

    const newRecord = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      id: Date.now(),
      studentName: body.studentName,
      studentId: body.studentId || "",
      class: body.class,
      subject: body.subject,
      date: body.date,
      status: body.status || "Present",
      checkIn: body.status !== "Absent" ? body.checkIn || "" : "",
      checkOut: body.status !== "Absent" ? body.checkOut || "" : "",
      teacher: body.teacher || "",
      note: body.note || "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.attendance.push(newRecord);
    writeStudentAtt(data);

    console.log("✅ Attendance created:", newRecord._id);
    res.status(201).json({ success: true, record: newRecord });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ১. পেমেন্ট শুরু করার API (Frontend এখানে কল করবে)
app.post("/api/payment/sslcommerz/initiate", async (req, res) => {
  try {
    console.log("📥 POST /api/payment/sslcommerz/initiate");
    const {
      total_amount,
      cus_name,
      cus_email,
      cus_phone,
      product_name,
      studentData,
    } = req.body;

    if (!STORE_ID || !STORE_PASSWD) {
      return res.status(500).json({
        success: false,
        message: "SSLCommerz credentials not configured in .env",
      });
    }

    const tran_id = "TARBIYAH_" + Date.now();

    const sslData = {
      store_id: STORE_ID,
      store_passwd: STORE_PASSWD,
      total_amount: total_amount,
      currency: "BDT",
      tran_id: tran_id,
      success_url: `https://api.tarbiyahonline.com/api/payment/sslcommerz/success`,
      fail_url: `https://api.tarbiyahonline.com/api/payment/sslcommerz/fail`,
      cancel_url: `https://api.tarbiyahonline.com/api/payment/sslcommerz/cancel`,
      ipn_url: `https://api.tarbiyahonline.com/api/payment/sslcommerz/ipn`,
      cus_name: cus_name,
      cus_email: cus_email,
      cus_phone: cus_phone,
      cus_add1: studentData?.presentAddress || "N/A",
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      shipping_method: "NO",
      product_name: product_name || "Admission Fee",
      product_category: "Education",
      product_profile: "general",
    };

    // ✅ Pending data save (department সহ)
    const pendingColl = getCollection("pending_admissions");
    if (pendingColl) {
      await pendingColl.insertOne({
        tran_id: tran_id,
        studentData: studentData || {},
        amount: total_amount,
        status: "Pending",
        createdAt: new Date(),
      });
    }

    const sslApiUrl = IS_LIVE
      ? `${SSL_BASE}/gwprocess/v4/api.php`
      : `https://sandbox.sslcommerz.com/gwprocess/v4/api.php`;

    const response = await axios.post(
      sslApiUrl,
      new URLSearchParams(sslData).toString(),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
    );

    console.log("✅ SSLCommerz Response:", response.data);

    if (response.data && response.data.GatewayPageURL) {
      res.status(200).json({ GatewayPageURL: response.data.GatewayPageURL });
    } else {
      res.status(400).json({
        success: false,
        message: response.data?.failedreason || "Gateway URL পাওয়া যায়নি!",
      });
    }
  } catch (error) {
    console.error("❌ SSLCommerz Initiate Error:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post("/api/payment/sslcommerz/success", async (req, res) => {
  try {
    const { val_id, tran_id, amount } = req.body;

    console.log("════════════════════════════════════════");
    console.log("✅ Payment Success Callback:", tran_id);
    console.log("📦 Body:", { val_id, tran_id, amount });

    const valBase = IS_LIVE ? SSL_BASE : "https://sandbox.sslcommerz.com";

    const validationUrl = `${valBase}/validator/api/validationserverAPI.php?val_id=${val_id}&store_id=${STORE_ID}&store_passwd=${STORE_PASSWD}&format=json`;

    const valResponse = await axios.get(validationUrl);
    console.log("🔍 Validation Status:", valResponse.data.status);

    let newStudent = null;

    if (
      valResponse.data.status === "VALID" ||
      valResponse.data.status === "VALIDATED"
    ) {
      const pendingColl = getCollection("pending_admissions");
      const pendingData = await pendingColl.findOne({ tran_id });

      if (pendingData) {
        const studentsColl = getCollection("students");

        // ✅ Fee calculation (SSL case)
        const sd = pendingData.studentData || {};
        const sslFee = Number(sd.courseFee) || 0;
        const sslPaid = Number(amount) || 0;
        const sslScholarship = Number(sd.scholarshipAmount) || 0;
        const sslDue = Math.max(sslFee - sslScholarship - sslPaid, 0);

        let sslPaymentStatus = "Unpaid";
        if (sslFee > 0 && sslDue === 0 && sslPaid > 0) {
          sslPaymentStatus = "Paid";
        } else if (sslPaid > 0) {
          sslPaymentStatus = "Partial";
        }

        newStudent = {
          ...sd,
          transactionId: tran_id,
          paidAmount: sslPaid,
          courseFee: sslFee,
          scholarshipAmount: sslScholarship,
          dueAmount: sslDue,
          paymentStatus: sslPaymentStatus,
          paymentMethod: "SSLCommerz",
          status: "Pending",
          admissionDate: new Date().toISOString(),
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        await studentsColl.insertOne(newStudent);
        await pendingColl.updateOne(
          { tran_id },
          { $set: { status: "Completed" } },
        );
        // ✅🔔 NEW: SSL payment দিয়েও enroll করলে notification
        try {
          createEnrollmentNotification(newStudent);
        } catch (notifErr) {
          console.warn("⚠️ Notification skipped:", notifErr.message);
        }

        // ✅ SSL payment-এর পরেও Quran Studies batch-এ auto-enroll
        try {
          await autoEnrollQuranStudiesStudent(newStudent);
        } catch (enrollErr) {
          console.warn(
            "⚠️ Quran Studies auto-enroll skipped:",
            enrollErr.message,
          );
        }

        console.log("✅ New student saved:", newStudent.name);
        console.log("✅ New student saved:", newStudent.name);
        console.log("🏛️ Department:", newStudent.department);
      }
    }

    const qs = new URLSearchParams({
      tran_id: tran_id,
      studentId: newStudent?.studentId || "",
      password: newStudent?.password || "",
      name: newStudent?.name || "",
      status: "success",
    });

    return res.redirect(`${FRONTEND_URL}/payment/success?${qs.toString()}`);
  } catch (error) {
    console.error("❌ Success Validation Error:", error.message);
    res.redirect(`${FRONTEND_URL}/payment/fail`);
  }
});
// ৩. পেমেন্ট ফেইল হলে
app.post("/api/payment/sslcommerz/fail", async (req, res) => {
  console.log("❌ Payment Failed:", req.body.tran_id);
  res.redirect(`${FRONTEND_URL}/payment/fail`);
});

app.post("/api/payment/sslcommerz/cancel", async (req, res) => {
  console.log("🚫 Payment Cancelled:", req.body.tran_id);
  res.redirect(`${FRONTEND_URL}/payment/cancel`);
});

// ৫. IPN (Instant Payment Notification) Listener
app.post("/api/payment/sslcommerz/ipn", async (req, res) => {
  try {
    const { val_id, tran_id, status } = req.body;
    console.log("🔔 IPN Received:", tran_id, status);

    // এখানেও ভ্যালিডেশন করা ভালো, তবে সাকসেস কলব্যাক থাকলে এটি মূলত ব্যাকআপ হিসেবে কাজ করে।
    res.status(200).send("IPN Received");
  } catch (error) {
    console.error("❌ IPN Error:", error);
    res.status(500).send("IPN Error");
  }
});

// ✅ UPDATE
app.put("/api/attendance-report/update/:id", (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/attendance-report/update/", id);

    const data = readStudentAtt();
    const index = data.attendance.findIndex((r) => r._id === id);
    if (index === -1) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.attendance[index] = {
      ...data.attendance[index],
      ...req.body,
      _id: id,
      updatedAt: new Date().toISOString(),
    };

    writeStudentAtt(data);
    res.json({ success: true, record: data.attendance[index] });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/attendance-report/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/attendance-report/delete/", id);

    const data = readStudentAtt();
    const filtered = data.attendance.filter((r) => r._id !== id);
    if (filtered.length === data.attendance.length) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.attendance = filtered;
    writeStudentAtt(data);
    res.json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ BULK CREATE (mark attendance for many students at once)
app.post("/api/attendance-report/bulk-create", (req, res) => {
  try {
    const { records } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "records আবশ্যক!" });
    }

    const data = readStudentAtt();
    const created = [];

    records.forEach((body) => {
      if (!body.studentName || !body.class || !body.subject || !body.date)
        return;

      const newRecord = {
        _id: Date.now().toString() + Math.floor(Math.random() * 100000),
        id: Date.now() + Math.random(),
        studentName: body.studentName,
        studentId: body.studentId || "",
        class: body.class,
        subject: body.subject,
        date: body.date,
        status: body.status || "Present",
        checkIn: body.status !== "Absent" ? body.checkIn || "" : "",
        checkOut: body.status !== "Absent" ? body.checkOut || "" : "",
        teacher: body.teacher || "",
        note: body.note || "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      data.attendance.push(newRecord);
      created.push(newRecord);
    });

    writeStudentAtt(data);
    res
      .status(201)
      .json({ success: true, total: created.length, records: created });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ DEBUG: সব collection-এর sample data
// =============================================
app.get("/api/debug-collections", async (req, res) => {
  try {
    const results = {
      students: { count: 0, samples: [] },
      tazweed: { count: 0, samples: [] },
      najera: { count: 0, samples: [] },
    };

    // Students collection
    const studentsColl = getCollection("students");
    if (studentsColl) {
      results.students.count = await studentsColl.countDocuments();
      const samples = await studentsColl
        .find({})
        .project({
          _id: 1,
          name: 1,
          studentId: 1,
          status: 1,
          password: 1,
        })
        .limit(10)
        .toArray();
      results.students.samples = samples;
    }

    // Tazweed collection
    const tazweedColl = getCollection("basic_tazweed_students");
    if (tazweedColl) {
      results.tazweed.count = await tazweedColl.countDocuments();
      const samples = await tazweedColl
        .find({})
        .project({
          _id: 1,
          name: 1,
          studentId: 1,
          password: 1,
        })
        .limit(10)
        .toArray();
      results.tazweed.samples = samples;
    }

    // Najera collection
    const najeraColl = getCollection("najera_batch_students");
    if (najeraColl) {
      results.najera.count = await najeraColl.countDocuments();
      const samples = await najeraColl
        .find({})
        .project({
          _id: 1,
          name: 1,
          studentId: 1,
          password: 1,
        })
        .limit(10)
        .toArray();
      results.najera.samples = samples;
    }

    res.json({ success: true, results });
  } catch (error) {
    console.error("Debug error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// একদম ওপরের দিকে (যাতে কোনো মিডলওয়্যার বা অথেন্টিকেশন চেক করার আগেই এটি রেসপন্স দেয়)
app.get("/api/test-data", (req, res) => {
  res.json({ success: true, message: "Server is working perfectly!" });
});
// ✅ Get All Support Tickets (Admin)
app.get("/api/support/tickets", async (req, res) => {
  try {
    console.log("📥 GET /api/support/tickets");
    const data = readSupportData();

    // Sort by newest first
    const tickets = data.tickets.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    );

    // Unread count
    const unreadCount = tickets.filter((t) => !t.isRead).length;

    res.status(200).json({
      success: true,
      total: tickets.length,
      unread: unreadCount,
      tickets: tickets,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =============================================
// ✅ GET RESOURCES BY COURSE (Flexible: ID → Title → Code)
// =============================================
app.get("/api/course-resources/course/:identifier", (req, res) => {
  try {
    const { identifier } = req.params;
    const decoded = decodeURIComponent(identifier).trim();
    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/course-resources/course/", decoded);

    const resourcesData = readResourcesData();
    const allResources = resourcesData.resources || [];

    console.log(`📦 Total resources in DB: ${allResources.length}`);
    allResources.forEach((r, i) => {
      console.log(
        `   ${i + 1}. type=${r.type} title="${r.title}" courseId="${r.courseId}" courseTitle="${r.courseTitle}" courseCode="${r.courseCode}"`,
      );
    });

    let matched = [];

    // ✅ Step 1: Exact ID match
    matched = allResources.filter(
      (r) => String(r.courseId) === String(decoded),
    );
    console.log(`   Step 1 (by ID): matched ${matched.length}`);

    // ✅ Step 2: If no ID match — try title match (courseTitle)
    if (matched.length === 0) {
      const lower = decoded.toLowerCase();
      matched = allResources.filter((r) => {
        const rTitle = (r.courseTitle || "").toLowerCase().trim();
        return (
          rTitle === lower || rTitle.includes(lower) || lower.includes(rTitle)
        );
      });
      console.log(`   Step 2 (by Title): matched ${matched.length}`);
    }

    // ✅ Step 3: If still no match — try by course code
    if (matched.length === 0) {
      const lower = decoded.toLowerCase();
      matched = allResources.filter((r) => {
        const rCode = (r.courseCode || "").toLowerCase().trim();
        return (
          rCode === lower || rCode.includes(lower) || lower.includes(rCode)
        );
      });
      console.log(`   Step 3 (by Code): matched ${matched.length}`);
    }

    // ✅ Step 4: Word-level match (e.g., "Tajweed" in both)
    if (matched.length === 0) {
      const searchWords = decoded
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3);
      matched = allResources.filter((r) => {
        const rTitle = (r.courseTitle || "").toLowerCase();
        const rCode = (r.courseCode || "").toLowerCase();
        const rWords = [...rTitle.split(/\s+/), ...rCode.split(/\s+/)].filter(
          (w) => w.length > 3,
        );
        return searchWords.some((w) => rWords.includes(w));
      });
      console.log(`   Step 4 (word match): matched ${matched.length}`);
    }

    const pdfs = matched.filter((r) => r.type === "pdf");
    const quizzes = matched.filter((r) => r.type === "quiz");

    console.log(`✅ FINAL → PDFs: ${pdfs.length}, Quizzes: ${quizzes.length}`);
    console.log("════════════════════════════════════════");

    res.json({
      success: true,
      searchedFor: decoded,
      totalResourcesInDB: allResources.length,
      matched: matched.length,
      pdfsCount: pdfs.length,
      quizzesCount: quizzes.length,
      pdfs,
      quizzes,
      all: matched,
      // Debug info
      debug: {
        allResources: allResources.map((r) => ({
          type: r.type,
          title: r.title,
          courseId: r.courseId,
          courseTitle: r.courseTitle,
          courseCode: r.courseCode,
        })),
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE resource (type: "pdf" | "quiz")
app.post("/api/course-resources/create", (req, res) => {
  try {
    console.log("📥 POST /api/course-resources/create");
    console.log("📝 Body:", req.body);

    const { courseId, courseTitle, courseCode, type, title, url, description } =
      req.body;

    if (!courseId || !type || !title || !url) {
      return res.status(400).json({
        success: false,
        message: "Course, Type, Title এবং URL আবশ্যক!",
      });
    }
    if (!["pdf", "quiz"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Type must be 'pdf' or 'quiz'",
      });
    }

    const data = readResourcesData();

    const newResource = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      courseId,
      courseTitle: courseTitle || "",
      courseCode: courseCode || "",
      type,
      title: title.trim(),
      url: url.trim(),
      description: description || "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.resources.push(newResource);
    writeResourcesData(data);

    console.log("✅ Resource created:", newResource._id);
    res.status(201).json({
      success: true,
      message: `✅ ${type === "pdf" ? "PDF" : "Quiz"} added!`,
      resource: newResource,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ALL resources
app.get("/api/course-resources/all", (req, res) => {
  try {
    const data = readResourcesData();
    const resources = (data.resources || []).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    );
    res.json({ success: true, total: resources.length, resources });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE resource
app.delete("/api/course-resources/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readResourcesData();
    const filtered = data.resources.filter((r) => r._id !== id);
    if (filtered.length === data.resources.length) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    data.resources = filtered;
    writeResourcesData(data);
    res.json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Get Unread Support Tickets Count (For Notification Badge)
app.get("/api/support/unread-count", async (req, res) => {
  try {
    const data = readSupportData();
    const unreadCount = data.tickets.filter((t) => !t.isRead).length;

    res.status(200).json({
      success: true,
      unread: unreadCount,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ✅ Mark Ticket as Read
app.put("/api/support/ticket/:id/read", async (req, res) => {
  try {
    const { id } = req.params;
    const data = readSupportData();

    const index = data.tickets.findIndex((t) => t._id === id);
    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "টিকেট পাওয়া যায়নি!",
      });
    }

    data.tickets[index].isRead = true;
    data.tickets[index].updatedAt = new Date().toISOString();
    writeSupportData(data);

    res.status(200).json({
      success: true,
      message: "টিকেট রিড হিসাবে মার্ক করা হয়েছে!",
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ✅ Update Ticket Status
app.put("/api/support/ticket/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["Pending", "In Progress", "Resolved", "Closed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "সঠিক স্ট্যাটাস দিন! (Pending, In Progress, Resolved, Closed)",
      });
    }

    const data = readSupportData();
    const index = data.tickets.findIndex((t) => t._id === id);

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "টিকেট পাওয়া যায়নি!",
      });
    }

    data.tickets[index].status = status;
    data.tickets[index].updatedAt = new Date().toISOString();
    writeSupportData(data);

    res.status(200).json({
      success: true,
      message: "টিকেট স্ট্যাটাস আপডেট হয়েছে!",
      ticket: data.tickets[index],
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ✅ Get tickets by student (studentId / phone / email)
app.get("/api/support/my-tickets", async (req, res) => {
  try {
    const { studentId, phone, email } = req.query;

    if (!studentId && !phone && !email) {
      return res.status(400).json({
        success: false,
        message: "studentId, phone or email required",
      });
    }

    const data = readSupportData();
    let tickets = data.tickets || [];

    const filtered = tickets.filter((t) => {
      if (studentId && t.studentId === studentId.trim()) return true;
      if (phone && t.phone === phone.trim()) return true;
      if (
        email &&
        t.email &&
        t.email.toLowerCase() === email.trim().toLowerCase()
      )
        return true;
      return false;
    });

    const sorted = filtered.sort(
      (a, b) =>
        new Date(b.updatedAt || b.createdAt) -
        new Date(a.updatedAt || a.createdAt),
    );

    // Count unread admin replies
    const withUnread = sorted.map((t) => ({
      ...t,
      hasUnreadAdminReply:
        t.lastReplyBy === "admin" && t.studentLastSeenAt !== t.lastReplyAt,
    }));

    res.json({
      success: true,
      total: withUnread.length,
      unread: withUnread.filter((t) => t.hasUnreadAdminReply).length,
      tickets: withUnread,
    });
  } catch (error) {
    console.error("❌ My-tickets Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Mark ticket as seen by student
app.put("/api/support/ticket/:id/student-seen", async (req, res) => {
  try {
    const { id } = req.params;
    const data = readSupportData();
    const index = data.tickets.findIndex((t) => t._id === id);
    if (index === -1) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    data.tickets[index].studentLastSeenAt =
      data.tickets[index].lastReplyAt || new Date().toISOString();
    writeSupportData(data);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Delete Support Ticket — (already আছে, replace করবেন না)

// ➕ রিপ্লাই দেওয়ার রাউট (Admin)
// ➕ রিপ্লাই দেওয়ার রাউট (Admin + Student উভয়ের জন্য)
app.post("/api/support/ticket/:id/reply", async (req, res) => {
  try {
    const { id } = req.params;
    const { message, role } = req.body;

    if (!message)
      return res
        .status(400)
        .json({ success: false, message: "Message is required" });

    const data = readSupportData();
    const index = data.tickets.findIndex((t) => t._id === id);
    if (index === -1)
      return res
        .status(404)
        .json({ success: false, message: "Ticket not found" });

    if (!data.tickets[index].replies) data.tickets[index].replies = [];

    // ✅ Role অনুযায়ী আলাদা handling
    const replyRole = role === "user" ? "user" : "admin";

    data.tickets[index].replies.push({
      role: replyRole,
      message: message.trim(),
      date: new Date().toLocaleString(),
      timestamp: new Date().toISOString(),
    });

    if (replyRole === "admin") {
      // Admin reply → status In Progress, ticket read হবে
      data.tickets[index].status = "In Progress";
      data.tickets[index].isRead = true;
      data.tickets[index].hasUnreadStudentReply = false;
    } else {
      // Student reply → Admin এর জন্য unread হবে
      data.tickets[index].isRead = false;
      data.tickets[index].hasUnreadStudentReply = true;
    }

    data.tickets[index].lastReplyBy = replyRole;
    data.tickets[index].lastReplyAt = new Date().toISOString();
    data.tickets[index].updatedAt = new Date().toISOString();

    writeSupportData(data);

    res.status(200).json({
      success: true,
      message: "Reply added successfully",
      ticket: data.tickets[index],
    });
  } catch (error) {
    console.error("❌ Reply Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ স্টুডেন্ট স্ট্যাটাস সার্চ (JSON ফাইল থেকে ডাটা আনা হচ্ছে)
app.get("/api/support/status", async (req, res) => {
  try {
    const { type, value } = req.query;
    if (!type || !value)
      return res.status(400).json({
        success: false,
        message: "Search type and value are required",
      });

    const data = readSupportData();
    let foundTickets = [];

    if (type === "phone") {
      foundTickets = data.tickets.filter((t) => t.phone === value.trim());
    } else if (type === "email") {
      foundTickets = data.tickets.filter(
        (t) => t.email.toLowerCase() === value.trim().toLowerCase(),
      );
    } else if (type === "ticket") {
      foundTickets = data.tickets.filter((t) => t._id === value.trim());
    }

    if (foundTickets.length === 0) {
      return res
        .status(200)
        .json({ success: false, message: "No records found", data: [] });
    }

    // ✅ Frontend-এর জন্য ডাটা ফরম্যাট করা
    const formattedData = foundTickets.map((ticket) => ({
      supportNo: ticket._id,
      dept: ticket.department,
      desc: ticket.problemDetails,
      date: new Date(ticket.createdAt).toLocaleString(),
      status: ticket.status,
      name: ticket.name,
      phone: ticket.phone,
      email: ticket.email,
      subject: ticket.subject,
      description: ticket.problemDetails,
      replies: ticket.replies || [],
    }));

    res.status(200).json({ success: true, data: formattedData });
  } catch (error) {
    console.error("❌ Status Search Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ✅ Delete Support Ticket
app.delete("/api/support/ticket/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const data = readSupportData();

    const filtered = data.tickets.filter((t) => t._id !== id);
    if (filtered.length === data.tickets.length) {
      return res.status(404).json({
        success: false,
        message: "টিকেট পাওয়া যায়নি!",
      });
    }

    data.tickets = filtered;
    writeSupportData(data);

    res.status(200).json({
      success: true,
      message: "টিকেট ডিলিট করা হয়েছে!",
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

const readData = () => {
  try {
    const data = fs.readFileSync(DATA_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    return { courses: [] };
  }
};

const writeData = (data) => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
};

// Import Database Connection (MongoDB)
const { connectDB, getDB, getCollection, closeDB } = require("./config/db");
app.use("/api", require("./routes/contact")(getCollection));
app.use("/api/manager", managerRoutes(getCollection));
app.use("/api/chairman", chairmanRoutes(getCollection, getDB));
app.use("/api/employee", employeeRoutes(getCollection)); // 👈 এখানে বসান
app.use(
  "/api/admin-attendance",
  require("./routes/adminAttendance")(getCollection),
);

// ═══════════════════════════════════════════════════════
// ✅ PATCH — Update Student Info (Admin)
// ═══════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════
// ✅ PATCH — Update Student Info (Robust Version)
// ═══════════════════════════════════════════════════════
app.patch("/api/students/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body || {};

    console.log("════════════════════════════════════════");
    console.log("📥 PATCH /api/students/update/", id);
    console.log("📝 Fields:", Object.keys(updates).join(", "));

    const studentsColl = getCollection("students");
    if (!studentsColl) {
      console.log("❌ DB not connected — getCollection returned null");
      return res
        .status(500)
        .json({ success: false, message: "DB not connected" });
    }

    // ─────────────────────────────────────────────
    // Step 1: Find student by MULTIPLE methods
    // ─────────────────────────────────────────────
    const { ObjectId } = require("mongodb");
    let existingStudent = null;
    let matchedFilter = null;
    let matchMethod = "";

    // Method A: _id as ObjectId
    try {
      const objId = new ObjectId(id);
      const found = await studentsColl.findOne({ _id: objId });
      if (found) {
        existingStudent = found;
        matchedFilter = { _id: objId };
        matchMethod = "_id (ObjectId)";
      }
    } catch (e) {
      console.log("⚠️ Not a valid ObjectId, skipping");
    }

    // Method B: _id as string
    if (!existingStudent) {
      const found = await studentsColl.findOne({ _id: id });
      if (found) {
        existingStudent = found;
        matchedFilter = { _id: id };
        matchMethod = "_id (string)";
      }
    }

    // Method C: studentId
    if (!existingStudent) {
      const found = await studentsColl.findOne({ studentId: id });
      if (found) {
        existingStudent = found;
        matchedFilter = { studentId: id };
        matchMethod = "studentId";
      }
    }

    // ─────────────────────────────────────────────
    // Step 2: If NOT found → show debug info
    // ─────────────────────────────────────────────
    if (!existingStudent) {
      console.log(`❌ Student NOT found in 'students' collection by: ${id}`);

      // Show sample of what's actually in the collection
      try {
        const samples = await studentsColl
          .find({})
          .project({ _id: 1, name: 1, studentId: 1 })
          .limit(5)
          .toArray();
        console.log(
          "📋 Sample _ids in 'students':",
          samples.map((s) => ({
            _id: String(s._id),
            _idType: typeof s._id,
            name: s.name,
            studentId: s.studentId,
          })),
        );

        const total = await studentsColl.countDocuments();
        console.log("📊 Total students in collection:", total);
      } catch (dbgErr) {
        console.log("⚠️ Debug sample error:", dbgErr.message);
      }

      return res.status(404).json({
        success: false,
        message: `Student not found. Searched by _id (ObjectId), _id (string), and studentId = "${id}" in 'students' collection.`,
      });
    }

    console.log(`✅ Student found via: ${matchMethod}`);
    console.log(`👤 Name: ${existingStudent.name}`);

    // ─────────────────────────────────────────────
    // Step 3: Filter allowed fields
    // ─────────────────────────────────────────────
    const ALLOWED_FIELDS = [
      "name",
      "phone",
      "email",
      "country",
      "nationalId",
      "dateOfBirth",
      "age",
      "gender",
      "maritalStatus",
      "occupation",
      "fatherName",
      "motherName",
      "guardianPhone",
      "guardianName",
      "presentAddress",
      "permanentAddress",
      "course",
      "department",
      "batchType",
      "batchSchedule",
      "courseFee",
      "paidAmount",
      "dueAmount",
      "scholarshipAmount",
      "paymentStatus",
      "paymentMethod",
      "paymentType",
      "transactionId",
      "paymentRemarks",
      "status",
    ];

    const filtered = {};
    Object.keys(updates).forEach((k) => {
      if (ALLOWED_FIELDS.includes(k)) {
        filtered[k] = updates[k];
      } else {
        console.log(`⚠️ Ignored field: ${k}`);
      }
    });

    if (Object.keys(filtered).length === 0) {
      console.log("❌ No valid fields in payload");
      return res
        .status(400)
        .json({ success: false, message: "No valid fields to update" });
    }

    filtered.updatedAt = new Date();

    // ─────────────────────────────────────────────
    // Step 4: Update
    // ─────────────────────────────────────────────
    const result = await studentsColl.updateOne(matchedFilter, {
      $set: filtered,
    });
    console.log(
      `🎯 Update — Matched: ${result.matchedCount}, Modified: ${result.modifiedCount}`,
    );

    // ─────────────────────────────────────────────
    // Step 5: Auto-recalc fee (if fee/paid changed)
    // ─────────────────────────────────────────────
    if (
      filtered.courseFee !== undefined ||
      filtered.paidAmount !== undefined ||
      filtered.scholarshipAmount !== undefined
    ) {
      const fresh = await studentsColl.findOne(matchedFilter);
      if (fresh) {
        const fee = Number(fresh.courseFee) || 0;
        const paid = Number(fresh.paidAmount) || 0;
        const sch = Number(fresh.scholarshipAmount) || 0;
        const due = Math.max(fee - paid - sch, 0);
        let paymentStatus = "Unpaid";
        if (fee > 0 && due === 0) paymentStatus = "Paid";
        else if (paid > 0) paymentStatus = "Partial";

        await studentsColl.updateOne(matchedFilter, {
          $set: { dueAmount: due, paymentStatus },
        });
        console.log(`💰 Recalculated: due=${due}, status=${paymentStatus}`);
      }
    }

    console.log(`✅ Student updated: ${Object.keys(filtered).join(", ")}`);
    console.log("════════════════════════════════════════");
    const updatedStudent = await studentsColl.findOne(matchedFilter);
    return res.json({
      success: true,
      message: "Student information updated successfully",
      updatedFields: Object.keys(filtered),
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("❌ Update student error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});
// Import Routes
const authRoutes = require("./routes/authRoutes");
// const courseRoutes = require("./routes/courseRoutes"); // ❌ কমেন্ট করুন
const assignmentRoutes = require("./routes/assignmentRoutes");
const quizRoutes = require("./routes/quizRoutes");
const lessonRoutes = require("./routes/lessonRoutes");
const teacherRoutes = require("./routes/teacherRoutes");
const adminRoutes = require("./routes/adminRoutes");
const studentRoutes = require("./routes/studentRoutes");

// Import Middleware
const { errorHandler } = require("./middleware/errorHandler");

// =============================================
// ✅ MONGODB OBJECT ID
// =============================================
const { ObjectId } = require("mongodb");

// =============================================
// ✅ HEALTH CHECK
// =============================================
app.get("/api/health", async (req, res) => {
  try {
    const db = getDB();
    await db.command({ ping: 1 });
    res.json({
      status: "healthy",
      database: "connected",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      status: "unhealthy",
      database: "disconnected",
      error: error.message,
    });
  }
});

// মডেলটি আপনার প্রজেক্ট অনুযায়ী সঠিক

// ✅ Student Support Status Check (JSON File Based)
app.get("/api/support/status", async (req, res) => {
  try {
    const { type, value } = req.query;

    if (!type || !value) {
      return res.status(400).json({
        success: false,
        message: "Search type and value are required",
      });
    }
    const { connectDB, getDB, getCollection, closeDB } = require("./config/db");

    // JSON ফাইল থেকে ডাটা পড়া হচ্ছে
    const data = readSupportData();
    const allTickets = data.tickets;

    // ডাটা ফিল্টার করা (কেস-ইনসেনসিটিভ)
    let filteredTickets = [];
    const trimmedValue = value.trim().toLowerCase();

    if (type === "phone") {
      filteredTickets = allTickets.filter((t) => t.phone === value.trim());
    } else if (type === "email") {
      filteredTickets = allTickets.filter((t) =>
        t.email.toLowerCase().includes(trimmedValue),
      );
    } else if (type === "ticket") {
      // JSON ফাইলে supportNo নেই, তাই _id দিয়ে খোঁজা হচ্ছে
      filteredTickets = allTickets.filter((t) => t._id === value.trim());
    }

    if (filteredTickets.length === 0) {
      return res.status(200).json({
        success: false,
        message: "No records found",
        data: [],
      });
    }

    // ✅ ডাটাকে Frontend-এ ঠিকমতো দেখানোর জন্য ম্যাপ করা
    const formattedData = filteredTickets.map((ticket) => ({
      supportNo: ticket._id, // _id কে supportNo হিসেবে দেখানো হচ্ছে
      dept: ticket.department,
      desc: ticket.problemDetails,
      date: new Date(ticket.createdAt).toLocaleString(),
      status: ticket.status,
      name: ticket.name,
      phone: ticket.phone,
      email: ticket.email,
      subject: ticket.subject,
      description: ticket.problemDetails,
      replies: ticket.replies || [],
    }));

    res.status(200).json({ success: true, data: formattedData });
  } catch (error) {
    console.error("❌ Status Search Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
});

// =============================================
// ✅ TEST ROUTE
// =============================================
app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "API is working!",
    timestamp: new Date().toISOString(),
  });
});

// =============================================
// 🧪 TEST / VERSION ENDPOINT
// কোড server-এ push হয়েছে কিনা যাচাই করার জন্য
// URL: GET /api/version
// =============================================
app.get("/api/version", (req, res) => {
  const { execSync } = require("child_process");

  let commit = "unknown";
  let commitMessage = "";
  let commitDate = "";
  let branch = "";
  let gitError = null;

  try {
    commit = execSync("git rev-parse --short HEAD", {
      cwd: __dirname,
      encoding: "utf8",
    }).trim();

    commitMessage = execSync("git log -1 --pretty=%s", {
      cwd: __dirname,
      encoding: "utf8",
    }).trim();

    commitDate = execSync("git log -1 --pretty=%ci", {
      cwd: __dirname,
      encoding: "utf8",
    }).trim();

    branch = execSync("git rev-parse --abbrev-ref HEAD", {
      cwd: __dirname,
      encoding: "utf8",
    }).trim();
  } catch (err) {
    gitError = err.message;
  }

  res.json({
    success: true,
    server: "RUNNING",
    git: {
      commit,
      commitMessage,
      commitDate,
      branch,
      error: gitError,
    },
    runtime: {
      dirname: __dirname,
      cwd: process.cwd(),
      nodeVersion: process.version,
      uptimeSeconds: Math.round(process.uptime()),
      startedAt: new Date(Date.now() - process.uptime() * 1000).toISOString(),
      now: new Date().toISOString(),
    },
    env: {
      SSLCOMMERZ_STORE_ID: process.env.SSLCOMMERZ_STORE_ID || "❌ MISSING",
      SSLCOMMERZ_STORE_PASSWD: process.env.SSLCOMMERZ_STORE_PASSWD
        ? "✅ Loaded"
        : "❌ MISSING",
      SSLCOMMERZ_IS_LIVE: process.env.SSLCOMMERZ_IS_LIVE || "❌ MISSING",
      FRONTEND_URL: process.env.FRONTEND_URL || "❌ MISSING",
      PORT: process.env.PORT,
      NODE_ENV: process.env.NODE_ENV,
    },
  });
});
// ✅ CREATE BATCH — with full LMS fields
app.post("/api/batches/create", (req, res) => {
  try {
    console.log("📥 POST /api/batches/create");
    console.log("📝 Body:", req.body);

    const {
      name,
      course,
      students,
      schedule,
      teacher,
      videoUrl,
      description,
      status,
      department, // ✅ যোগ করুন
    } = req.body;

    if (!name || !course) {
      return res.status(400).json({
        success: false,
        message: "Batch Name এবং Course আবশ্যক!",
      });
    }

    const data = readBatchesData();

    const newBatch = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      id: Date.now(),
      name: String(name).trim(),
      course: String(course).trim(),
      department: department ? String(department).trim() : "", // ✅ যোগ করুন
      students: parseInt(students) || 0,
      schedule: schedule || "",
      teacher: teacher || "",
      videoUrl: videoUrl || "",
      videos: [],
      description: description || "",
      status: status || "Active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.batches.push(newBatch);
    writeBatchesData(data);

    console.log("✅ Batch created:", newBatch._id, "| Dept:", department);

    res.status(201).json({
      success: true,
      message: "✅ Batch created successfully!",
      batch: newBatch,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ SEED: Recorded Course Batch (একবারই কল করবেন)
// GET /api/seed/recorded-course-batch
// =============================================
app.get("/api/seed/recorded-course-batch", (req, res) => {
  try {
    const data = readBatchesData();
    if (!data.batches) data.batches = [];

    let created = [];
    let updated = [];

    // ─── Imam Nabawi's 40 Hadiths ───
    const hadithBatchName = "Imam Nabawi's 40 Hadiths — Recorded Batch";
    let hadithBatch = data.batches.find(
      (b) => String(b.name).toLowerCase() === hadithBatchName.toLowerCase(),
    );

    const hadithVideos = HADITH_40_VIDEOS.map((v, i) => ({
      _id: `vid_${Date.now()}_${i}`,
      title: v.title,
      url: v.url,
      addedAt: new Date().toISOString(),
    }));

    if (hadithBatch) {
      hadithBatch.videos = hadithVideos;
      hadithBatch.updatedAt = new Date().toISOString();
      updated.push(hadithBatch._id);
    } else {
      hadithBatch = {
        _id: "REC_" + Date.now(),
        id: Date.now(),
        name: hadithBatchName,
        course: "Imam Nabawi's 40 Hadiths",
        department: "Diploma",
        students: 0,
        schedule: "Self-paced (Recorded)",
        teacher: "Shaykh Mokhtar Ahmad",
        videoUrl: "",
        videos: hadithVideos,
        description:
          "Recorded course on 42 sessions covering Imam Nawawi's 40 Hadiths.",
        status: "Active",
        isRecorded: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      data.batches.push(hadithBatch);
      created.push(hadithBatch._id);
    }

    // ─── Surah Mulk Hifz Course ───
    const mulkBatchName = "Surah Mulk Hifz Course — Recorded Batch";
    let mulkBatch = data.batches.find(
      (b) => String(b.name).toLowerCase() === mulkBatchName.toLowerCase(),
    );
    if (!mulkBatch) {
      mulkBatch = {
        _id: "REC_MULK_" + Date.now(),
        id: Date.now() + 1,
        name: mulkBatchName,
        course: "Surah Mulk Hifz Course",
        department: "Diploma",
        students: 0,
        schedule: "Coming Soon",
        teacher: "",
        videoUrl: "",
        videos: [],
        description: "Surah Mulk Hifz course — videos will be updated soon.",
        status: "Coming Soon",
        isRecorded: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      data.batches.push(mulkBatch);
      created.push(mulkBatch._id);
    }

    writeBatchesData(data);

    res.json({
      success: true,
      message: `✅ Recorded batches ready. Created: ${created.length}, Updated: ${updated.length}`,
      hadithBatchId: hadithBatch._id,
      hadithVideosCount: hadithVideos.length,
      mulkBatchId: mulkBatch._id,
      created,
      updated,
    });
  } catch (error) {
    console.error("❌ Seed error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE BATCH — safely handles LMS fields, videos, students arrays
app.put("/api/batches/update/:id", (req, res) => {
  try {
    console.log("📥 PUT /api/batches/update/:id", req.params.id);

    const { id } = req.params;
    const data = readBatchesData();
    const index = data.batches.findIndex((b) => b._id === id);

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "Batch not found!",
      });
    }

    const existing = data.batches[index];
    const body = { ...req.body };
    delete body._id; // never let client override _id

    // ✅ students count: accept 0 as valid number
    let studentsCount = existing.students || 0;
    if (body.students !== undefined && body.students !== "") {
      const parsed = Number(body.students);
      if (!Number.isNaN(parsed)) studentsCount = parsed;
    }
    // If studentsList is sent, auto-sync count
    if (Array.isArray(body.studentsList)) {
      studentsCount = body.studentsList.length;
    }

    data.batches[index] = {
      ...existing,
      ...body,
      students: studentsCount,
      _id: id,
      updatedAt: new Date().toISOString(),
    };

    writeBatchesData(data);

    console.log("✅ Batch updated:", id);

    res.status(200).json({
      success: true,
      message: "✅ Batch updated successfully!",
      batch: data.batches[index],
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE ALL students of a batch (when deleting batch)
app.delete("/api/batch-students/delete-by-batch/:batchId", async (req, res) => {
  try {
    const { batchId } = req.params;
    const coll = getCollection("batch_students");
    const result = await coll.deleteMany({ batchId: String(batchId) });
    res.status(200).json({ success: true, deleted: result.deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put("/api/batch-students/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/batch-students/update/", id);

    const coll = getCollection("batch_students");
    const existing = await coll.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;
    delete updateData.batchId;

    // ✅ Duplicate studentId check
    if (updateData.studentId && updateData.studentId !== existing.studentId) {
      const dup = await coll.findOne({
        studentId: updateData.studentId,
        _id: { $ne: new ObjectId(id) },
      });
      if (dup) {
        return res.status(400).json({
          success: false,
          message: `Student ID "${updateData.studentId}" ইতিমধ্যে ব্যবহৃত!`,
        });
      }
    }

    // ✅ Auto-recalc due (আপনার আগের কোড থেকে অপরিবর্তিত)
    const willRecalc =
      updateData.paidMonths !== undefined ||
      updateData.scholarshipAmount !== undefined ||
      updateData.courseFee !== undefined;

    if (willRecalc) {
      const paidMonths = updateData.paidMonths ?? existing.paidMonths ?? [];
      const totalPaid = paidMonths.reduce(
        (sum, p) => sum + Number(p.amount || 0),
        0,
      );
      const fee = Number(updateData.courseFee ?? existing.courseFee ?? 0);
      const scholarship = Number(
        updateData.scholarshipAmount ?? existing.scholarshipAmount ?? 0,
      );
      const due = Math.max(fee - scholarship - totalPaid, 0);

      updateData.paidAmount = totalPaid;
      updateData.dueAmount = due;

      if (!updateData.paymentStatus) {
        if (due === 0 && totalPaid > 0) updateData.paymentStatus = "Paid";
        else if (totalPaid > 0) updateData.paymentStatus = "Partial";
        else updateData.paymentStatus = "Unpaid";
      }
    }

    await coll.updateOne({ _id: new ObjectId(id) }, { $set: updateData });
    const updated = await coll.findOne({ _id: new ObjectId(id) });

    console.log(
      `✅ Updated | Paid: ${updated.paidAmount} | Due: ${updated.dueAmount} | Pwd: ${updated.password ? "✓" : "✗"}`,
    );
    res.status(200).json({ success: true, student: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// ✅ ONE-TIME: fix old batch_students
app.get("/api/batch-students/fix-old", async (req, res) => {
  try {
    const coll = getCollection("batch_students");
    const all = await coll.find({}).toArray();
    let fixed = 0;

    for (const s of all) {
      const updates = {};

      // Missing fee fields → default 0
      if (s.courseFee === undefined) updates.courseFee = 0;
      if (s.monthlyFee === undefined) updates.monthlyFee = 0;
      if (s.scholarshipAmount === undefined) updates.scholarshipAmount = 0;
      if (s.scholarshipNote === undefined) updates.scholarshipNote = "";
      if (s.paidAmount === undefined) updates.paidAmount = 0;
      if (s.dueAmount === undefined) updates.dueAmount = 0;
      if (!s.paidMonths) updates.paidMonths = [];

      // Fix inconsistent status
      const fee = Number(s.courseFee) || 0;
      const scholarship = Number(s.scholarshipAmount) || 0;
      const paid = Number(s.paidAmount) || 0;
      const due = Math.max(fee - scholarship - paid, 0);

      if (s.paymentStatus === "Paid" && due > 0) {
        updates.paymentStatus = paid > 0 ? "Partial" : "Unpaid";
      }

      if (Object.keys(updates).length > 0) {
        updates.updatedAt = new Date();
        await coll.updateOne({ _id: s._id }, { $set: updates });
        fixed++;
      }
    }

    res.json({
      success: true,
      message: `✅ Fixed ${fixed} / ${all.length} students`,
      total: all.length,
      fixed,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE batch student
app.delete("/api/batch-students/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/batch-students/delete/", id);

    const coll = getCollection("batch_students");
    const result = await coll.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE ALL students of a batch (when deleting batch)
app.delete("/api/batch-students/delete-by-batch/:batchId", async (req, res) => {
  try {
    const { batchId } = req.params;
    const coll = getCollection("batch_students");
    const result = await coll.deleteMany({ batchId: String(batchId) });
    res.status(200).json({ success: true, deleted: result.deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE batch student
app.put("/api/batch-students/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/batch-students/update/", id);

    const coll = getCollection("batch_students");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    const result = await coll.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: new ObjectId(id) });
    res.status(200).json({ success: true, student: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put("/api/batch-students/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/batch-students/update/", id);

    const coll = getCollection("batch_students");
    const existing = await coll.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;
    delete updateData.batchId;

    // ✅ Duplicate studentId check
    if (updateData.studentId && updateData.studentId !== existing.studentId) {
      const dup = await coll.findOne({
        studentId: updateData.studentId,
        _id: { $ne: new ObjectId(id) },
      });
      if (dup) {
        return res.status(400).json({
          success: false,
          message: `Student ID "${updateData.studentId}" ইতিমধ্যে ব্যবহৃত!`,
        });
      }
    }

    // ✅ Auto-recalc due (আপনার আগের কোড থেকে অপরিবর্তিত)
    const willRecalc =
      updateData.paidMonths !== undefined ||
      updateData.scholarshipAmount !== undefined ||
      updateData.courseFee !== undefined;

    if (willRecalc) {
      const paidMonths = updateData.paidMonths ?? existing.paidMonths ?? [];
      const totalPaid = paidMonths.reduce(
        (sum, p) => sum + Number(p.amount || 0),
        0,
      );
      const fee = Number(updateData.courseFee ?? existing.courseFee ?? 0);
      const scholarship = Number(
        updateData.scholarshipAmount ?? existing.scholarshipAmount ?? 0,
      );
      const due = Math.max(fee - scholarship - totalPaid, 0);

      updateData.paidAmount = totalPaid;
      updateData.dueAmount = due;

      if (!updateData.paymentStatus) {
        if (due === 0 && totalPaid > 0) updateData.paymentStatus = "Paid";
        else if (totalPaid > 0) updateData.paymentStatus = "Partial";
        else updateData.paymentStatus = "Unpaid";
      }
    }

    await coll.updateOne({ _id: new ObjectId(id) }, { $set: updateData });
    const updated = await coll.findOne({ _id: new ObjectId(id) });

    console.log(
      `✅ Updated | Paid: ${updated.paidAmount} | Due: ${updated.dueAmount} | Pwd: ${updated.password ? "✓" : "✗"}`,
    );
    res.status(200).json({ success: true, student: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE batch student
app.delete("/api/batch-students/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/batch-students/delete/", id);

    const coll = getCollection("batch_students");
    const result = await coll.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE ALL students of a batch (optional — when deleting batch)
app.delete("/api/batch-students/delete-by-batch/:batchId", async (req, res) => {
  try {
    const { batchId } = req.params;
    const coll = getCollection("batch_students");
    const result = await coll.deleteMany({ batchId: String(batchId) });
    res.status(200).json({ success: true, deleted: result.deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE BATCH
app.delete("/api/batches/delete/:id", (req, res) => {
  try {
    console.log("📥 DELETE /api/batches/delete/:id", req.params.id);

    const { id } = req.params;
    const data = readBatchesData();
    const filtered = data.batches.filter((b) => b._id !== id);

    if (filtered.length === data.batches.length) {
      return res.status(404).json({
        success: false,
        message: "Batch not found!",
      });
    }

    data.batches = filtered;
    writeBatchesData(data);

    console.log("✅ Batch deleted:", id);

    res.status(200).json({
      success: true,
      message: "✅ Batch deleted successfully!",
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ STUDENT ROUTES
// =============================================

// GET ALL STUDENTS — with department filter
app.get("/api/students/all", async (req, res) => {
  try {
    const { department } = req.query;
    console.log("📥 GET /api/students/all | dept:", department || "All");

    const studentsCollection = getCollection("students");
    if (!studentsCollection) {
      return res.status(500).json({
        success: false,
        message: "Database collection not found!",
      });
    }

    const allStudents = await studentsCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    // ✅ এই লাইনটাই আসল filter — helper call করা হচ্ছে
    const filtered =
      department && department !== "All"
        ? allStudents.filter((s) => studentMatchesDepartment(s, department))
        : allStudents;

    console.log(
      `✅ ${filtered.length}/${allStudents.length} students for "${department || "All"}"`,
    );

    const sanitizedStudents = filtered.map((s) => {
      const { password, ...rest } = s;
      return rest;
    });

    res.status(200).json({
      success: true,
      department: department || "All",
      total: sanitizedStudents.length,
      totalInDB: allStudents.length,
      students: sanitizedStudents,
    });
  } catch (error) {
    console.error("❌ Error in /all:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET ALL STUDENTS
app.get("/api/students/all", async (req, res) => {
  try {
    console.log("📥 GET /api/students/all called");
    const studentsCollection = getCollection("students");
    if (!studentsCollection) {
      return res.status(500).json({
        success: false,
        message: "Database collection not found!",
      });
    }
    const students = await studentsCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    console.log(`✅ Found ${students.length} students`);
    const sanitizedStudents = students.map((s) => {
      const { password, ...rest } = s;
      return rest;
    });
    res.status(200).json({
      success: true,
      total: students.length,
      students: sanitizedStudents,
    });
  } catch (error) {
    console.error("❌ Error in /all:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// REGISTER STUDENT — FULL FIELDS (সব তথ্য save করবে)
// =============================================
// ✅ REGISTER STUDENT — FULL FIELDS + PROPER PARTIAL PAYMENT
// =============================================
app.post("/api/students/register/student", async (req, res) => {
  try {
    console.log("📥 POST /api/students/register/student");
    console.log("📝 Fields received:", Object.keys(req.body));

    const {
      // Personal
      name,
      nationalId,
      dateOfBirth,
      age,
      phone,
      email,
      password,
      studentId: providedStudentId,

      // Family
      fatherName,
      motherName,
      guardianName,
      guardianPhone,

      // Address
      presentAddress,
      permanentAddress,

      // Additional
      gender,
      occupation,
      maritalStatus,

      // Course
      course,
      department,

      // Batch
      batchType,
      batchSchedule,

      // Payment
      paymentScreenshot,
      paymentMethod,
      paymentType,
      transactionId,
      paymentRemarks,
      paidAmount,
      courseFee, // ⬅️ NEW
      scholarshipAmount, // ⬅️ NEW
      paymentStatus,
      status,
      admissionDate,
      country,
    } = req.body;

    // ─── Validation ───
    if (!name || !email || !phone || !password || !course) {
      return res.status(400).json({
        success: false,
        message: "নাম, ইমেইল, ফোন নম্বর, পাসওয়ার্ড এবং কোর্স আবশ্যক!",
      });
    }
    if (phone.length < 11) {
      return res.status(400).json({
        success: false,
        message: "ফোন নম্বরটি ১১ ডিজিটের হতে হবে!",
      });
    }

    const studentsCollection = getCollection("students");
    if (!studentsCollection) {
      return res.status(500).json({
        success: false,
        message: "Database collection not found!",
      });
    }

    // ─── ✅ Fee / Paid / Due / Status calculation ───
    const numericFee = Number(courseFee) || 0;
    const numericScholarship = Number(scholarshipAmount) || 0;
    const numericPaid = Number(paidAmount) || 0;
    const numericDue = Math.max(
      numericFee - numericScholarship - numericPaid,
      0,
    );

    let computedPaymentStatus = "Unpaid";
    if (numericFee > 0 && numericDue === 0 && numericPaid > 0) {
      computedPaymentStatus = "Paid";
    } else if (numericPaid > 0) {
      computedPaymentStatus = "Partial"; // ⬅️ 2000/4000 হলে Partial
    }

    // ─── Full student document ───
    const newStudent = {
      // 🆔 Identity
      name,
      email: email || "",
      phone,
      password,
      studentId: providedStudentId || "",
      nationalId: nationalId || "",
      dobOrNid: nationalId || "",
      dateOfBirth: dateOfBirth || "",
      age: age || "",

      // 👨‍👩‍👧 Family
      fatherName: fatherName || "",
      motherName: motherName || "",
      guardianName: guardianName || fatherName || "",
      guardianPhone: guardianPhone || phone,

      // 🏠 Address
      presentAddress: presentAddress || "",
      permanentAddress: permanentAddress || "",
      address: presentAddress || "",

      // 👤 Additional
      gender: gender || "",
      occupation: occupation || "",
      maritalStatus: maritalStatus || "",

      // 📚 Course
      course,
      department: department || "",

      // 🕐 Batch
      batchType: batchType || "",
      batchSchedule: batchSchedule || "",

      // 💳 Payment — সব ফিল্ড
      paymentScreenshot: paymentScreenshot || "",
      paymentMethod: paymentMethod || "",
      paymentType: paymentType || "",
      transactionId: transactionId || "",
      paymentRemarks: paymentRemarks || "",

      // ✅ নতুন: fee calculation fields
      paidAmount: numericPaid,
      courseFee: numericFee,
      scholarshipAmount: numericScholarship,
      dueAmount: numericDue,
      paymentStatus: computedPaymentStatus,

      // 🏁 Status
      // 🏁 Status
      country: country || "BD",
      status: "Pending",
      admissionDate: admissionDate || new Date().toISOString(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await studentsCollection.insertOne(newStudent);

    console.log("✅ Student registered:", result.insertedId);
    console.log(
      "📸 Screenshot:",
      newStudent.paymentScreenshot
        ? `✅ Saved (${newStudent.paymentScreenshot.length} chars)`
        : "❌ Empty",
    );
    console.log(
      `💰 Fee: ${numericFee} | Paid: ${numericPaid} | Due: ${numericDue} | Status: ${computedPaymentStatus}`,
    );

    newStudent._id = result.insertedId;

    // ✅🔔 Notification
    try {
      createEnrollmentNotification(newStudent);
    } catch (notifErr) {
      console.warn("⚠️ Notification skipped:", notifErr.message);
    }

    // ✅ Auto-enroll — একবার only
    try {
      await autoEnrollElderStudent(newStudent);
      await autoEnrollDiplomaStudent(newStudent);
      await autoEnrollQuranStudiesStudent(newStudent);
    } catch (enrollErr) {
      console.warn("⚠️ Auto-enroll skipped:", enrollErr.message);
    }

    res.status(201).json({
      success: true,
      message: "রেজিস্ট্রেশন সফল!",
      studentId: result.insertedId,
      student: { ...newStudent, _id: result.insertedId },
      payment: {
        courseFee: numericFee,
        paid: numericPaid,
        due: numericDue,
        status: computedPaymentStatus,
      },
    });
  } catch (error) {
    console.error("❌ Registration Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ DEBUG: সব collections এর count দেখা
// =============================================
app.get("/api/debug-all-collections", async (req, res) => {
  try {
    console.log("📥 GET /api/debug-all-collections");

    const studentsCollection = getCollection("students");
    const tazweedCollection = getCollection("basic_tazweed_students");
    const najeraCollection = getCollection("najera_batch_students");

    if (!studentsCollection) {
      return res.status(500).json({
        success: false,
        message: "students collection পাওয়া যায়নি!",
      });
    }

    // Count সব
    const studentsCount = await studentsCollection.countDocuments();
    const tazweedCount = tazweedCollection
      ? await tazweedCollection.countDocuments()
      : 0;
    const najeraCount = najeraCollection
      ? await najeraCollection.countDocuments()
      : 0;

    // Sample data (first 2)
    const studentsSample = await studentsCollection.find({}).limit(2).toArray();
    const tazweedSample = tazweedCollection
      ? await tazweedCollection.find({}).limit(2).toArray()
      : [];
    const najeraSample = najeraCollection
      ? await najeraCollection.find({}).limit(2).toArray()
      : [];

    res.json({
      success: true,
      counts: {
        students: studentsCount,
        basicTazweed: tazweedCount,
        najeraBatch: najeraCount,
        total: studentsCount + tazweedCount + najeraCount,
      },
      samples: {
        students: studentsSample,
        basicTazweed: tazweedSample,
        najeraBatch: najeraSample,
      },
    });
  } catch (error) {
    console.error("❌ Debug Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
      stack: error.stack,
    });
  }
});
// =============================================
// ✅ APPROVE STUDENT (FIXED & ROBUST)
// =============================================
app.put("/api/students/approve/:id", async (req, res) => {
  try {
    console.log("════════════════════════════════════════");
    console.log("📥 PUT /api/students/approve/:id", req.params.id);

    const { id } = req.params;
    const { studentId, password, roll } = req.body;

    if (!studentId || !studentId.trim() || !password || !password.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "Student ID এবং Password আবশ্যক!" });
    }

    const collectionNames = [
      "students",
      "batch_students",
      "basic_tazweed_students",
      "najera_batch_students",
    ];
    let foundCollection = null;
    let foundCollectionName = null;
    let student = null;

    // ১. স্টুডেন্ট কোন কালেকশনে আছে খুঁজে বের করা
    for (const name of collectionNames) {
      const coll = getCollection(name);
      if (!coll) continue;
      try {
        const found = await coll.findOne({ _id: new ObjectId(id) });
        if (found) {
          foundCollection = coll;
          foundCollectionName = name;
          student = found;
          break;
        }
      } catch (e) {}
    }

    if (!student) {
      return res
        .status(404)
        .json({ success: false, message: "Student not found!" });
    }

    // ২. মূল স্টুডেন্ট কালেকশন আপডেট করা (Active করা)
    await foundCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          studentId: studentId.trim(),
          password: password.trim(),
          roll: roll || "",
          status: "Active",
          approvedAt: new Date(),
          updatedAt: new Date(),
        },
      },
    );

    // ৩. ব্যাচে অ্যাসাইন করা (batch_students কালেকশনে)
    try {
      // backend/index.js — approve route-এ
      // ❌ পুরনোটা (batch matching সহ insert) সরিয়ে ফেলুন
      // ✅ নতুন:

      const bsColl = getCollection("batch_students");
      if (bsColl) {
        const bsRecord = await bsColl.findOne({
          $or: [
            { studentDbId: String(id) },
            { phone: student.phone },
            { studentId: studentId.trim() },
          ].filter(Boolean),
        });

        if (bsRecord) {
          // ✅ Already auto-enrolled → শুধু status update
          await bsColl.updateOne(
            { _id: bsRecord._id },
            {
              $set: {
                studentId: studentId.trim(),
                password: password.trim(),
                status: "Active",
                updatedAt: new Date(),
              },
            },
          );
          console.log(
            `✅ ${student.name} already in "${bsRecord.batchId}" — status updated`,
          );
        } else {
          // ⚠️ Legacy / old student — এখনো batch_students-এ নেই
          // → আগের fallback কোড (running batch matching + insert) এখানে রাখুন
          // (আপনার পুরনো কোড অপরিবর্তিত)
        }
      }
    } catch (syncErr) {
      console.warn("⚠️ batch_students sync failed:", syncErr.message);
    }

    console.log("✅ Approval completed");
    console.log("════════════════════════════════════════");
    res
      .status(200)
      .json({ success: true, message: "Student approved successfully!" });
  } catch (error) {
    console.error("❌ Approve Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// =============================================
// ✅ STUDENT LOGIN — ৪টি collection-এ খুঁজবে
// ✅ প্রতিটি student এর নিজস্ব password থাকতে হবে (কোনো default নয়)
// =============================================
app.post("/api/students/login", async (req, res) => {
  try {
    console.log("════════════════════════════════");
    console.log("📥 POST /api/students/login");
    console.log("📤 Body:", req.body);

    const { studentId, username, password } = req.body;
    const loginId = (studentId || username || "").trim();

    if (!loginId || !password) {
      return res.status(400).json({
        success: false,
        message: "স্টুডেন্ট আইডি এবং পাসওয়ার্ড আবশ্যক!",
      });
    }

    const collectionNames = [
      "students",
      "batch_students",
      "basic_tazweed_students",
      "najera_batch_students",
    ];

    const regex = new RegExp("^" + loginId + "$", "i");
    let student = null;
    let studentCollectionName = null;

    for (const name of collectionNames) {
      const coll = getCollection(name);
      if (!coll) continue;

      const found = await coll.findOne({
        $or: [
          { studentId: loginId },
          { studentId: regex },
          { username: loginId },
          { username: regex },
          { roll: loginId },
          { phone: loginId },
        ],
      });

      if (found) {
        student = found;
        studentCollectionName = name;
        console.log(`✅ Found in "${name}":`, student.name);
        break;
      }
    }

    if (!student) {
      console.log("❌ Student not found in any collection");
      return res.status(401).json({
        success: false,
        message:
          "স্টুডেন্ট আইডি বা পাসওয়ার্ড ভুল! অথবা আপনার অ্যাকাউন্ট এখনও অ্যাপ্রুভ হয়নি।",
      });
    }

    // ✅ Active চেক — শুধু students collection-এর জন্য
    if (studentCollectionName === "students" && student.status !== "Active") {
      return res.status(401).json({
        success: false,
        message:
          "আপনার অ্যাকাউন্ট এখনও অ্যাপ্রুভ হয়নি। দয়া করে অ্যাডমিনের সাথে যোগাযোগ করুন।",
      });
    }

    // ✅ মূল পরিবর্তন: password না থাকলে login নাকচ
    const storedPassword = (student.password || "").trim();

    if (!storedPassword) {
      return res.status(401).json({
        success: false,
        message:
          "আপনার অ্যাকাউন্টে এখনও পাসওয়ার্ড সেট করা হয়নি। অ্যাডমিনের সাথে যোগাযোগ করুন।",
      });
    }

    if (storedPassword !== password.trim()) {
      return res.status(401).json({
        success: false,
        message: "স্টুডেন্ট আইডি বা পাসওয়ার্ড ভুল!",
      });
    }

    const { password: _, ...studentWithoutPassword } = student;

    console.log(`✅ Login success: ${student.name} (${studentCollectionName})`);
    console.log("════════════════════════════════");

    res.status(200).json({
      success: true,
      message: "লগইন সফল!",
      user: {
        ...studentWithoutPassword,
        loginSource: studentCollectionName,
      },
      token: "student_" + Date.now() + "_" + student._id,
    });
  } catch (error) {
    console.error("❌ Login Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ CAMPUS LOGIN — Due থাকলে Login Allow নয়
// =============================================
app.post("/api/students/campus-login", async (req, res) => {
  try {
    console.log("════════════════════════════════════════");
    console.log("📥 POST /api/students/campus-login");
    console.log("📤 Body:", {
      studentId: req.body.studentId || req.body.username,
      password: "***",
    });

    const { studentId, username, password } = req.body;
    const loginId = (studentId || username || "").trim();

    if (!loginId || !password) {
      return res.status(400).json({
        success: false,
        message: "স্টুডেন্ট আইডি এবং পাসওয়ার্ড আবশ্যক!",
      });
    }

    const collectionNames = [
      "students",
      "batch_students",
      "basic_tazweed_students",
      "najera_batch_students",
    ];

    const regex = new RegExp("^" + loginId + "$", "i");
    let student = null;
    let studentCollectionName = null;

    for (const name of collectionNames) {
      const coll = getCollection(name);
      if (!coll) continue;

      const found = await coll.findOne({
        $or: [
          { studentId: loginId },
          { studentId: regex },
          { username: loginId },
          { username: regex },
          { roll: loginId },
          { phone: loginId },
        ],
      });

      if (found) {
        student = found;
        studentCollectionName = name;
        console.log(`✅ Found in "${name}":`, student.name);
        break;
      }
    }

    if (!student) {
      return res.status(401).json({
        success: false,
        message:
          "স্টুডেন্ট আইডি বা পাসওয়ার্ড ভুল! অথবা আপনার অ্যাকাউন্ট এখনও অ্যাপ্রুভ হয়নি।",
      });
    }

    // Active check
    if (studentCollectionName === "students" && student.status !== "Active") {
      return res.status(401).json({
        success: false,
        message:
          "আপনার অ্যাকাউন্ট এখনও অ্যাপ্রুভ হয়নি। অ্যাডমিনের সাথে যোগাযোগ করুন।",
      });
    }

    // Password check
    const storedPassword = (student.password || "").trim();
    if (!storedPassword) {
      return res.status(401).json({
        success: false,
        message: "আপনার অ্যাকাউন্টে পাসওয়ার্ড সেট করা হয়নি।",
      });
    }
    if (storedPassword !== password.trim()) {
      return res.status(401).json({
        success: false,
        message: "স্টুডেন্ট আইডি বা পাসওয়ার্ড ভুল!",
      });
    }

    // ============================================
    // ✅ DUE CHECK — এখানেই Campus block হবে
    // ============================================
    const fromMonths = (student.paidMonths || []).reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );
    const paid = fromMonths > 0 ? fromMonths : Number(student.paidAmount) || 0;
    const fee = Number(student.courseFee) || Number(student.monthlyFee) || 0;
    const scholarship = Number(student.scholarshipAmount) || 0;

    let due;
    if (
      student.dueAmount !== undefined &&
      student.dueAmount !== null &&
      student.dueAmount !== ""
    ) {
      due = Math.max(Number(student.dueAmount), 0);
    } else {
      due = Math.max(fee - scholarship - paid, 0);
    }

    console.log(`💰 Fee: ${fee} | Paid: ${paid} | Due: ${due}`);

    if (due > 0) {
      // ✅ Due আছে → Login Allow নয়
      console.log(`❌ BLOCKED: Due ৳${due}`);
      console.log("════════════════════════════════════════");

      return res.status(403).json({
        success: false,
        blocked: true,
        dueAmount: due,
        message: `আপনার বকেয়া ৳${due} পরিশোধ করা হয়নি। Campus-এ প্রবেশের আগে monthly payment সম্পূর্ণ করুন।`,
        studentName: student.name,
        studentId: student.studentId || student.roll || "",
      });
    }

    const { password: _, ...studentWithoutPassword } = student;

    console.log(`✅ Campus Login OK: ${student.name}`);
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      message: "লগইন সফল!",
      user: {
        ...studentWithoutPassword,
        loginSource: studentCollectionName,
      },
      token: "campus_" + Date.now() + "_" + student._id,
    });
  } catch (error) {
    console.error("❌ Campus Login Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================
// ✅ CAMPUS DATA — Student এর সব courses, batches, materials
// Campus page + My Courses + Campus Dashboard এর জন্য
// ============================================================
app.get("/api/student/campus-data/:studentId", async (req, res) => {
  try {
    const { studentId } = req.params;
    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/student/campus-data/", studentId);

    // ─── STEP 1: batch_students এ খুঁজো ───
    const bsColl = getCollection("batch_students");
    let studentData = null;
    let sourceCollection = null;

    if (bsColl) {
      const found = await bsColl.findOne({
        $or: [
          { studentId: studentId },
          { studentId: { $regex: `^${studentId}$`, $options: "i" } },
          { studentDbId: studentId },
        ],
      });
      if (found) {
        studentData = found;
        sourceCollection = "batch_students";
      }
    }

    // ─── STEP 2: না পেলে students ───
    if (!studentData) {
      const sColl = getCollection("students");
      if (sColl) {
        const found = await sColl.findOne({
          $or: [
            { studentId: studentId },
            { username: studentId },
            {
              _id: (() => {
                try {
                  return new ObjectId(studentId);
                } catch {
                  return null;
                }
              })(),
            },
          ].filter((c) => c._id !== null),
        });
        if (found) {
          studentData = found;
          sourceCollection = "students";
        }
      }
    }

    // ─── STEP 3: না পেলে tazweed/najera ───
    if (!studentData) {
      for (const cn of ["basic_tazweed_students", "najera_batch_students"]) {
        const c = getCollection(cn);
        if (!c) continue;
        const found = await c.findOne({
          $or: [
            { studentId: studentId },
            {
              _id: (() => {
                try {
                  return new ObjectId(studentId);
                } catch {
                  return null;
                }
              })(),
            },
          ].filter((c) => c._id !== null),
        });
        if (found) {
          studentData = found;
          sourceCollection = cn;
          break;
        }
      }
    }

    if (!studentData) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    console.log(`✅ Found: ${studentData.name} in ${sourceCollection}`);

    // ─── STEP 4: Enrolled Courses ───
    const courses = [];

    // (a) batch_students হলে — batch এর course যোগ করো
    if (sourceCollection === "batch_students" && studentData.batchId) {
      const batchesData = readBatchesData();
      const parentBatch = (batchesData.batches || []).find(
        (b) => String(b._id) === String(studentData.batchId),
      );

      if (parentBatch) {
        // Batch এর সব materials যোগ করো
        const materialsColl = getCollection("batch_materials");
        const videosColl = getCollection("batch_videos");
        const classesColl = getCollection("batch_classes");

        let materials = [];
        let videos = [];
        let classes = [];

        if (materialsColl) {
          materials = await materialsColl
            .find({ batchId: String(studentData.batchId) })
            .toArray();
        }
        if (videosColl) {
          videos = await videosColl
            .find({ batchId: String(studentData.batchId) })
            .toArray();
        }
        if (classesColl) {
          classes = await classesColl
            .find({ batchId: String(studentData.batchId) })
            .toArray();
        }

        courses.push({
          id: parentBatch._id,
          titleEn: parentBatch.course || parentBatch.name,
          titleBn: parentBatch.course || parentBatch.name,
          batchName: parentBatch.name,
          course: parentBatch.course,
          instructor: parentBatch.teacher || "Not Assigned",
          schedule: parentBatch.schedule || "",
          status: parentBatch.status || "Active",
          progress: "0%",
          semester: "Current",
          image:
            parentBatch.image ||
            "https://i.ibb.co.com/W4Xxdqs9/Najeraadlatsbanner.png",
          outcomeEn:
            parentBatch.description ||
            `${parentBatch.course} course designed for comprehensive learning.`,
          outcomeBn:
            parentBatch.description ||
            `${parentBatch.course} কোর্সটি পূর্ণাঙ্গ শিক্ষার জন্য ডিজাইন করা হয়েছে।`,
          // Stats
          totalMaterials: materials.length,
          totalVideos: videos.length,
          totalClasses: classes.length,
          // Detailed lists
          materials,
          videos,
          classes,
        });
      }
    }

    // (b) courses.json এ enrolledCourses থাকলে
    if (sourceCollection === "students" && studentData.enrolledCourses) {
      const coursesData = readData();
      const allCourses = coursesData.courses || [];

      studentData.enrolledCourses.forEach((cid) => {
        const found = allCourses.find((c) => String(c._id) === String(cid));
        if (found) {
          courses.push({
            id: found._id,
            titleEn: found.title || "Untitled",
            titleBn: found.title || "Untitled",
            course: found.title,
            instructor: found.teacher || "Not Assigned",
            schedule: found.schedule || "",
            status: found.status || "Active",
            progress: `${found.progress || 0}%`,
            semester: found.duration || "Current",
            image:
              found.image ||
              "https://i.ibb.co.com/W4Xxdqs9/Najeraadlatsbanner.png",
            outcomeEn: found.description || "",
            outcomeBn: found.description || "",
            totalMaterials: found.materials || 0,
            totalVideos: found.videos || 0,
            totalClasses: found.sessions || 0,
          });
        }
      });
    }

    // ─── STEP 5: Payment info ───
    const fromMonths = (studentData.paidMonths || []).reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );
    const paid =
      fromMonths > 0 ? fromMonths : Number(studentData.paidAmount) || 0;
    const fee =
      Number(studentData.courseFee) || Number(studentData.monthlyFee) || 0;
    const scholarship = Number(studentData.scholarshipAmount) || 0;
    const due = Math.max(fee - scholarship - paid, 0);

    let autoStatus = studentData.paymentStatus;
    if (!autoStatus) {
      if (due === 0 && paid > 0) autoStatus = "Paid";
      else if (paid > 0) autoStatus = "Partial";
      else autoStatus = "Unpaid";
    }

    const { password: _, ...safeStudent } = studentData;

    console.log(`🎯 Courses: ${courses.length}`);
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      source: sourceCollection,
      student: {
        ...safeStudent,
        paidAmount: paid,
        dueAmount: due,
        courseFee: fee,
        scholarshipAmount: scholarship,
        paymentStatus: autoStatus,
      },
      courses,
    });
  } catch (error) {
    console.error("❌ Campus-data error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// DELETE STUDENT
app.delete("/api/students/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/students/delete/", id);

    // ✅ ৪টি collection-এ try করব
    const collectionNames = [
      "students",
      "batch_students",
      "basic_tazweed_students",
      "najera_batch_students",
    ];

    let deletedFrom = null;

    // ObjectId validation
    let objectId;
    try {
      objectId = new ObjectId(id);
    } catch (e) {
      console.log("⚠️ Invalid ObjectId, trying as string ID...");
    }

    for (const name of collectionNames) {
      const coll = getCollection(name);
      if (!coll) continue;

      // ObjectId দিয়ে try
      if (objectId) {
        const r = await coll.deleteOne({ _id: objectId });
        if (r.deletedCount > 0) {
          deletedFrom = name;
          break;
        }
      }

      // String _id fallback
      const r2 = await coll.deleteOne({ _id: id });
      if (r2.deletedCount > 0) {
        deletedFrom = name;
        break;
      }

      // studentId দিয়ে fallback
      const r3 = await coll.deleteOne({ studentId: id });
      if (r3.deletedCount > 0) {
        deletedFrom = name;
        break;
      }
    }

    if (!deletedFrom) {
      return res.status(404).json({
        success: false,
        message: "Student not found in any collection!",
      });
    }

    console.log(`✅ Deleted from "${deletedFrom}" | ID: ${id}`);

    res.status(200).json({
      success: true,
      message: "Student deleted successfully!",
      deletedFrom,
    });
  } catch (error) {
    console.error("❌ Delete Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET SINGLE STUDENT
app.get("/api/students/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const studentsCollection = getCollection("students");
    const student = await studentsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    delete student.password;

    res.status(200).json({
      success: true,
      student,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// GET STUDENT WITH PASSWORD
app.get("/api/students/details/:id", async (req, res) => {
  try {
    console.log("📥 GET /api/students/details/:id called");
    const { id } = req.params;
    const studentsCollection = getCollection("students");

    if (!studentsCollection) {
      return res.status(500).json({
        success: false,
        message: "Database collection not found!",
      });
    }

    const student = await studentsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    res.status(200).json({
      success: true,
      student: student,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =============================================
// ✅ TEACHER COURSE ROUTES (JSON File Based)
// =============================================

// Create Course
app.post("/api/courses/create", (req, res) => {
  try {
    console.log("📥 POST /api/courses/create");
    console.log("📝 Body:", req.body);

    const {
      title,
      code,
      description,
      className,
      startDate,
      status,
      department,
      teacher,
      duration,
      endDate,
      schedule,
    } = req.body;

    if (!title || !code || !className || !startDate) {
      return res.status(400).json({
        success: false,
        message: "শিরোনাম, কোড, ক্লাস এবং শুরুর তারিখ আবশ্যক!",
      });
    }

    const data = readData();
    const existing = data.courses.find((c) => c.code === code);
    if (existing) {
      return res.status(400).json({
        success: false,
        message: "এই কোডটি ইতিমধ্যে ব্যবহার করা হচ্ছে!",
      });
    }

    const newCourse = {
      _id: Date.now().toString(),
      title,
      code,
      description: description || "",
      category: department || "Islamic Studies",
      department: department || "Islamic Studies",
      className,
      teacher: teacher || "Ustadh Ahmad",
      duration: duration || "",
      status: status || "Draft",
      startDate,
      endDate: endDate || "",
      schedule: schedule || "",
      students: 0,
      progress: 0,
      videos: 0,
      assignments: 0,
      quizzes: 0,
      materials: 0,
      sessions: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.courses.push(newCourse);
    writeData(data);

    console.log("✅ Course created:", newCourse.title);

    res.status(201).json({
      success: true,
      message: "কোর্স তৈরি হয়েছে!",
      course: newCourse,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Get Teacher Courses
app.get("/api/courses/teacher/:teacherId", (req, res) => {
  try {
    const data = readData();
    res.json({
      success: true,
      courses: data.courses,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Get Stats
app.get("/api/courses/stats/:teacherId", (req, res) => {
  try {
    const data = readData();
    const courses = data.courses;

    const stats = {
      totalCourses: courses.length,
      activeCourses: courses.filter((c) => c.status === "Active").length,
      draftCourses: courses.filter((c) => c.status === "Draft").length,
      completedCourses: courses.filter((c) => c.status === "Completed").length,
      archivedCourses: courses.filter((c) => c.status === "Archived").length,
      totalStudents: courses.reduce((sum, c) => sum + (c.students || 0), 0),
      totalSessions: courses.reduce((sum, c) => sum + (c.sessions || 0), 0),
      avgProgress:
        courses.length > 0
          ? Math.round(
              courses.reduce((sum, c) => sum + (c.progress || 0), 0) /
                courses.length,
            )
          : 0,
    };

    res.json({
      success: true,
      stats,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Update Course
app.put("/api/courses/update/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readData();

    const index = data.courses.findIndex((c) => c._id === id);
    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "কোর্স পাওয়া যায়নি!",
      });
    }

    data.courses[index] = {
      ...data.courses[index],
      ...req.body,
      updatedAt: new Date().toISOString(),
    };

    writeData(data);

    res.json({
      success: true,
      message: "কোর্স আপডেট হয়েছে!",
      course: data.courses[index],
    });
  } catch (error) {
    console.error("❌ Update Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Delete Course
app.delete("/api/courses/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readData();

    const filtered = data.courses.filter((c) => c._id !== id);
    if (filtered.length === data.courses.length) {
      return res.status(404).json({
        success: false,
        message: "কোর্স পাওয়া যায়নি!",
      });
    }

    data.courses = filtered;
    writeData(data);

    res.json({
      success: true,
      message: "কোর্স ডিলিট করা হয়েছে!",
    });
  } catch (error) {
    console.error("❌ Delete Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =============================================
// ✅ GET ALL ATTENDANCE
// =============================================
app.get("/api/teacher-attendance/all", (req, res) => {
  try {
    console.log("📥 GET /api/teacher-attendance/all");
    const data = readAttData();
    const attendance = (data.attendance || []).sort((a, b) =>
      b.date.localeCompare(a.date),
    );

    res.status(200).json({
      success: true,
      total: attendance.length,
      attendance,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GET ATTENDANCE BY DATE
// =============================================
app.get("/api/teacher-attendance/by-date/:date", (req, res) => {
  try {
    const { date } = req.params;
    console.log("📥 GET by-date:", date);

    const data = readAttData();
    const records = (data.attendance || []).filter((r) => r.date === date);

    res.status(200).json({
      success: true,
      total: records.length,
      attendance: records,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GET ATTENDANCE FOR TEACHER (by month)
// =============================================
app.get("/api/teacher-attendance/teacher/:teacherId", (req, res) => {
  try {
    const { teacherId } = req.params;
    const { month, year } = req.query;
    console.log("📥 GET teacher attendance:", teacherId, month, year);

    const data = readAttData();
    let records = (data.attendance || []).filter(
      (r) => String(r.teacherId) === String(teacherId),
    );

    if (month !== undefined && year !== undefined) {
      records = records.filter((r) => {
        const d = new Date(r.date);
        return (
          d.getMonth() === parseInt(month) && d.getFullYear() === parseInt(year)
        );
      });
    }

    res.status(200).json({
      success: true,
      total: records.length,
      attendance: records,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ MARK / CREATE ATTENDANCE
// =============================================
app.post("/api/teacher-attendance/mark", (req, res) => {
  try {
    console.log("📥 POST /api/teacher-attendance/mark");
    console.log("📝 Body:", req.body);

    const { teacherId, teacherName, date, status, checkIn, checkOut, note } =
      req.body;

    if (!teacherId || !date || !status) {
      return res.status(400).json({
        success: false,
        message: "teacherId, date, and status are required!",
      });
    }

    const data = readAttData();

    // Check if exists for same teacher + date
    const existingIndex = data.attendance.findIndex(
      (r) => String(r.teacherId) === String(teacherId) && r.date === date,
    );

    if (existingIndex !== -1) {
      // UPDATE existing
      data.attendance[existingIndex] = {
        ...data.attendance[existingIndex],
        status,
        checkIn: checkIn || "",
        checkOut: checkOut || "",
        note: note || "",
        updatedAt: new Date().toISOString(),
      };

      writeAttData(data);

      console.log("✅ Attendance updated:", data.attendance[existingIndex]._id);

      return res.status(200).json({
        success: true,
        message: "✅ Attendance updated!",
        attendance: data.attendance[existingIndex],
        updated: true,
      });
    }

    // CREATE new
    const newRecord = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      teacherId,
      teacherName: teacherName || "",
      date,
      status,
      checkIn: checkIn || "",
      checkOut: checkOut || "",
      note: note || "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.attendance.push(newRecord);
    writeAttData(data);

    console.log("✅ Attendance created:", newRecord._id);

    res.status(201).json({
      success: true,
      message: "✅ Attendance marked successfully!",
      attendance: newRecord,
    });
  } catch (error) {
    console.error("❌ Mark Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ BULK MARK (multiple teachers same date)
// =============================================
app.post("/api/teacher-attendance/bulk-mark", (req, res) => {
  try {
    console.log("📥 POST /api/teacher-attendance/bulk-mark");
    const { records } = req.body;

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message: "records array is required!",
      });
    }

    const data = readAttData();
    const results = [];

    records.forEach((rec) => {
      const existingIndex = data.attendance.findIndex(
        (r) =>
          String(r.teacherId) === String(rec.teacherId) && r.date === rec.date,
      );

      if (existingIndex !== -1) {
        data.attendance[existingIndex] = {
          ...data.attendance[existingIndex],
          status: rec.status,
          checkIn: rec.checkIn || "",
          checkOut: rec.checkOut || "",
          note: rec.note || "",
          updatedAt: new Date().toISOString(),
        };
        results.push(data.attendance[existingIndex]);
      } else {
        const newRecord = {
          _id: Date.now().toString() + Math.floor(Math.random() * 1000),
          teacherId: rec.teacherId,
          teacherName: rec.teacherName || "",
          date: rec.date,
          status: rec.status,
          checkIn: rec.checkIn || "",
          checkOut: rec.checkOut || "",
          note: rec.note || "",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        data.attendance.push(newRecord);
        results.push(newRecord);
      }
    });

    writeAttData(data);

    res.status(201).json({
      success: true,
      message: `✅ ${results.length} attendance records saved!`,
      attendance: results,
    });
  } catch (error) {
    console.error("❌ Bulk Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ UPDATE ATTENDANCE
// =============================================
app.put("/api/teacher-attendance/update/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readAttData();
    const index = data.attendance.findIndex((r) => r._id === id);

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "Record not found!",
      });
    }

    data.attendance[index] = {
      ...data.attendance[index],
      ...req.body,
      _id: id,
      updatedAt: new Date().toISOString(),
    };

    writeAttData(data);

    res.status(200).json({
      success: true,
      message: "✅ Updated!",
      attendance: data.attendance[index],
    });
  } catch (error) {
    console.error("❌ Update Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ DELETE ATTENDANCE
// =============================================
app.delete("/api/teacher-attendance/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readAttData();
    const filtered = data.attendance.filter((r) => r._id !== id);

    if (filtered.length === data.attendance.length) {
      return res.status(404).json({
        success: false,
        message: "Record not found!",
      });
    }

    data.attendance = filtered;
    writeAttData(data);

    res.status(200).json({
      success: true,
      message: "✅ Deleted!",
    });
  } catch (error) {
    console.error("❌ Delete Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ STATS — GET /api/teacher-attendance/stats
// =============================================
app.get("/api/teacher-attendance/stats", (req, res) => {
  try {
    const { month, year, department } = req.query;
    const data = readAttData();
    let records = data.attendance || [];
    let allTeachers = getFullAttTeachers();

    // ✅ Department filter
    if (department && department !== "All") {
      const keywords = getDepartmentKeywords(department);
      allTeachers = allTeachers.filter((t) => {
        const fields = [
          (t.department || "").toLowerCase(),
          (t.subject || "").toLowerCase(),
        ];
        return keywords.some((kw) =>
          fields.some((f) => f.includes(kw.toLowerCase())),
        );
      });
    }
    const stats = allTeachers.map((t) => {
      const tr = records.filter((r) => String(r.teacherId) === String(t.id));
      const present = tr.filter((r) => r.status === "Present").length;
      const absent = tr.filter((r) => r.status === "Absent").length;
      const late = tr.filter((r) => r.status === "Late").length;
      const leave = tr.filter((r) => r.status === "Leave").length;
      const total = tr.length;
      const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

      return {
        teacherId: t.id,
        teacherName: t.name,
        teacherCode: t.teacherId,
        total,
        present,
        absent,
        late,
        leave,
        percentage,
      };
    });

    res.status(200).json({ success: true, stats });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// =============================================
// ✅ SEED SAMPLE DATA (optional)
// =============================================
app.post("/api/teacher-attendance/seed", (req, res) => {
  try {
    const data = { attendance: [] };
    const statuses = [
      "Present",
      "Present",
      "Present",
      "Present",
      "Late",
      "Absent",
      "Leave",
    ];

    // Last 30 days
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);

      // Skip Friday
      if (d.getDay() === 5) continue;

      const dateStr = d.toISOString().split("T")[0];

      FIXED_TEACHERS.forEach((teacher) => {
        const status = statuses[Math.floor(Math.random() * statuses.length)];
        data.attendance.push({
          _id: `${dateStr}-${teacher.id}-${Date.now()}-${Math.random()}`,
          teacherId: teacher.id,
          teacherName: teacher.name,
          date: dateStr,
          status,
          checkIn:
            status === "Present" || status === "Late"
              ? `${8 + Math.floor(Math.random() * 2)}:00 AM`
              : "",
          checkOut: status === "Present" || status === "Late" ? "4:00 PM" : "",
          note:
            status === "Late"
              ? "Arrived late"
              : status === "Absent"
                ? "No notification"
                : "",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      });
    }

    writeAttData(data);

    res.status(201).json({
      success: true,
      message: `✅ Seeded ${data.attendance.length} records`,
      total: data.attendance.length,
    });
  } catch (error) {
    console.error("❌ Seed Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// =============================================
// ✅ GET STUDENT'S ENROLLED COURSES
// =============================================
// =============================================
// =============================================
// ✅ GET STUDENT'S ENROLLED COURSES
// Student যে কোর্সে enroll করেছে, শুধু সেগুলোই দেখাবে
// =============================================
// =============================================
// ✅ GET STUDENT'S ENROLLED COURSES
// Fallback: enrolledCourses খালি হলে student.course থেকে auto-create
// =============================================
app.get("/api/students/my-courses/:studentId", async (req, res) => {
  try {
    const { studentId } = req.params;
    console.log("========================================");
    console.log("📥 GET my-courses for:", studentId);

    const studentsCollection = getCollection("students");
    const student = await studentsCollection.findOne({
      _id: new ObjectId(studentId),
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    console.log("👤 Student:", student.name);
    console.log("📚 enrolledCourses:", student.enrolledCourses);
    console.log("📚 student.course:", student.course);

    const coursesData = readData();
    let allCourses = coursesData.courses || [];

    let enrolledCourseIds = student.enrolledCourses || [];
    let myCourses = [];

    // ✅ Step 1: enrolledCourses IDs দিয়ে match
    if (enrolledCourseIds.length > 0) {
      myCourses = allCourses.filter((c) => enrolledCourseIds.includes(c._id));
      console.log(`✅ Step 1: Matched ${myCourses.length} by IDs`);
    }

    // ✅ Step 2: Fallback — student.course string থেকে auto-create/match
    if (myCourses.length === 0 && student.course) {
      console.log("⚠️ Fallback: Processing student.course string");

      const courseNames = String(student.course)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      console.log("🔍 Course names:", courseNames);

      const newIds = [];

      courseNames.forEach((courseName) => {
        // আগে existing course খুঁজি (partial match)
        const lowerName = courseName.toLowerCase();
        let existing = allCourses.find((c) => {
          const title = (c.title || "").toLowerCase();
          const code = (c.code || "").toLowerCase();
          return (
            title === lowerName ||
            code === lowerName ||
            title.includes(lowerName) ||
            lowerName.includes(title)
          );
        });

        // না পেলে নতুন তৈরি
        if (!existing) {
          const newCourseId =
            Date.now().toString() + Math.floor(Math.random() * 10000);
          existing = {
            _id: newCourseId,
            title: courseName,
            code: courseName
              .substring(0, 8)
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, ""),
            description: `${courseName} course`,
            category: "Admission Enrolled",
            department: "General",
            className: courseName,
            teacher: "",
            duration: "",
            status: "Active",
            startDate: new Date().toISOString().split("T")[0],
            endDate: "",
            schedule: "",
            students: 1,
            progress: 0,
            videos: 0,
            assignments: 0,
            quizzes: 0,
            materials: 0,
            sessions: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          allCourses.push(existing);
          console.log(`✅ Auto-created: ${courseName} → ${newCourseId}`);
        } else {
          console.log(`✅ Found existing: ${courseName} → ${existing._id}`);
        }

        newIds.push(existing._id);
      });

      // courses.json-এ save
      coursesData.courses = allCourses;
      writeData(coursesData);

      // Student-এর ডকুমেন্টে enrolledCourses save
      await studentsCollection.updateOne(
        { _id: new ObjectId(studentId) },
        {
          $set: {
            enrolledCourses: newIds,
            updatedAt: new Date(),
          },
        },
      );

      console.log("💾 Saved enrolledCourses:", newIds);

      myCourses = allCourses.filter((c) => newIds.includes(c._id));
      console.log(`✅ Step 2: Matched ${myCourses.length} courses`);
    }

    console.log(`🎯 Final: ${myCourses.length} courses`);
    console.log("========================================");

    res.status(200).json({
      success: true,
      studentName: student.name,
      studentId: student._id,
      total: myCourses.length,
      courses: myCourses,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// =============================================
// ✅ TODAY'S CLASSES — API ROUTES
// =============================================

// GET ALL
// CREATE

// CREATE
app.post("/api/today-classes", async (req, res) => {
  try {
    console.log("📥 POST /api/today-classes");
    console.log("📝 Body:", req.body);

    const {
      name,
      subject,
      class: classLevel,
      teacher,
      time,
      days,
      room,
      status,
      link,
      department,
      totalStudents,
    } = req.body;

    if (!name || !subject || !teacher || !time) {
      return res.status(400).json({
        success: false,
        message: "Class Name, Subject, Teacher, and Time are required!",
      });
    }

    const data = readClassesData();

    const newClass = {
      batchId: String(batchId),
      name: String(name).trim(),
      day: day || "Saturday",
      time: String(time).trim(),
      gender: gender || "Male",
      teachers: teachersList, // ✅ add this
      teacher: teachersList[0] || "", // backward compat
      meetingLink: meetingLink || "",
      attendance: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    data.classes.push(newClass);
    writeClassesData(data);

    console.log("✅ Class created:", newClass.name);

    res.status(201).json({
      success: true,
      message: "Class created successfully!",
      class: newClass,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE
app.put("/api/today-classes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/today-classes/:id", id);

    const data = readClassesData();
    const index = data.classes.findIndex((c) => c._id === id);

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "Class not found!",
      });
    }

    data.classes[index] = {
      ...data.classes[index],
      ...req.body,
      students:
        parseInt(req.body.totalStudents) || data.classes[index].students,
      totalStudents:
        parseInt(req.body.totalStudents) || data.classes[index].totalStudents,
      updatedAt: new Date().toISOString(),
    };

    writeClassesData(data);

    res.status(200).json({
      success: true,
      message: "Class updated successfully!",
      class: data.classes[index],
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE
app.delete("/api/today-classes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/today-classes/:id", id);

    const data = readClassesData();
    const filtered = data.classes.filter((c) => c._id !== id);

    if (filtered.length === data.classes.length) {
      return res.status(404).json({
        success: false,
        message: "Class not found!",
      });
    }

    data.classes = filtered;
    writeClassesData(data);

    res.status(200).json({
      success: true,
      message: "Class deleted successfully!",
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE ATTENDANCE
app.put("/api/today-classes/:id/attendance", async (req, res) => {
  try {
    const { id } = req.params;
    const { attendance } = req.body;

    const data = readClassesData();
    const index = data.classes.findIndex((c) => c._id === id);

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "Class not found!",
      });
    }

    const total = data.classes[index].totalStudents || 0;
    const att = parseInt(attendance) || 0;

    if (att < 0 || att > total) {
      return res.status(400).json({
        success: false,
        message: `Attendance must be between 0 and ${total}`,
      });
    }

    data.classes[index].attendance = att;
    data.classes[index].updatedAt = new Date().toISOString();
    writeClassesData(data);

    res.status(200).json({
      success: true,
      message: "Attendance updated successfully!",
      class: data.classes[index],
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// UPDATE STATUS
app.put("/api/today-classes/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ["Upcoming", "Ongoing", "Completed", "Cancelled"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status!",
      });
    }

    const data = readClassesData();
    const index = data.classes.findIndex((c) => c._id === id);

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "Class not found!",
      });
    }

    data.classes[index].status = status;
    data.classes[index].updatedAt = new Date().toISOString();
    writeClassesData(data);

    res.status(200).json({
      success: true,
      message: "Status updated successfully!",
      class: data.classes[index],
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// basic tajweed payment over view added api
// ✅ GET ALL BASIC TAZWEED STUDENTS
// =============================================
// ✅ BASIC TAZWEED — API Routes
// =============================================

// ✅ GET ALL
app.get("/api/najera-batch/all", async (req, res) => {
  try {
    const { department } = req.query;
    console.log("📥 GET /api/najera-batch/all | dept:", department || "All");

    const collection = getCollection("najera_batch_students");
    if (!collection)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const allStudents = await collection
      .find({})
      .sort({ studentId: 1 })
      .toArray();

    // ✅ Department filter
    let students = allStudents;
    if (department && department !== "All") {
      const deptLower = department.toLowerCase().trim();
      students = allStudents.filter((s) => {
        const sDept = String(s.department || "")
          .toLowerCase()
          .trim();
        if (sDept && sDept === deptLower) return true;
        // Fallback: Najera সবসময় Elders
        if (deptLower.includes("elder")) return true;
        return false;
      });
    }

    console.log(
      `✅ ${students.length}/${allStudents.length} for "${department || "All"}"`,
    );
    res.status(200).json({
      success: true,
      department: department || "All",
      total: students.length,
      students,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ ADD
app.post("/api/basic-tazweed/add", async (req, res) => {
  try {
    console.log("📥 POST /api/basic-tazweed/add");
    const body = req.body;
    if (!body.studentId || !body.name || !body.phone) {
      return res.status(400).json({
        success: false,
        message: "Student ID, Name, and Phone are required!",
      });
    }
    const collection = getCollection("basic_tazweed_students");
    const existing = await collection.findOne({ studentId: body.studentId });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Student ID ${body.studentId} already exists!`,
      });
    }

    const newStudent = {
      studentId: body.studentId,
      name: body.name,
      phone: body.phone,
      country: body.country || "BD",
      scholarshipAmount: Number(body.scholarshipAmount) || 0,
      courseFee: Number(body.courseFee) || 0,
      paidAmount: Number(body.paidAmount) || 0,
      transactionId: body.transactionId || "---",
      dueAmount: Number(body.dueAmount) || 0,
      julyAugust: Number(body.julyAugust) || 0,
      september: Number(body.september) || 0,
      paymentMethodSept: body.paymentMethodSept || "---",
      paymentDateSept: body.paymentDateSept || "---",
      transactionIdSept: body.transactionIdSept || "---",
      october: Number(body.october) || 0,
      paymentMethodOct: body.paymentMethodOct || "---",
      paymentDateOct: body.paymentDateOct || "---",
      transactionIdOct: body.transactionIdOct || "---",
      november: Number(body.november) || 0,
      paymentMethodNov: body.paymentMethodNov || "---",
      paymentDateNov: body.paymentDateNov || "---",
      transactionIdNov: body.transactionIdNov || "---",
      december: Number(body.december) || 0,
      paymentMethodDec: body.paymentMethodDec || "---",
      paymentDateDec: body.paymentDateDec || "---",
      transactionIdDec: body.transactionIdDec || "---",
      comments: body.comments || "",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collection.insertOne(newStudent);
    console.log("✅ Student added:", result.insertedId);

    res.status(201).json({
      success: true,
      message: "Student added successfully!",
      student: { ...newStudent, _id: result.insertedId },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE
app.put("/api/basic-tazweed/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const collection = getCollection("basic_tazweed_students");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await collection.findOne({ _id: new ObjectId(id) });
    res
      .status(200)
      .json({ success: true, message: "Updated!", student: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/basic-tazweed/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const collection = getCollection("basic_tazweed_students");
    const result = await collection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    res.status(200).json({ success: true, message: "Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ SEED — সব ৩১টা data একবারে insert
app.post("/api/basic-tazweed/seed", async (req, res) => {
  try {
    const fs = require("fs");
    const path = require("path");
    const jsonPath = path.join(__dirname, "basic_tazweed_data.json");

    if (!fs.existsSync(jsonPath)) {
      return res.status(404).json({
        success: false,
        message: "basic_tazweed_data.json file not found in backend folder!",
      });
    }

    const rawData = fs.readFileSync(jsonPath, "utf8");
    const seedData = JSON.parse(rawData);

    const collection = getCollection("basic_tazweed_students");
    await collection.deleteMany({});
    const result = await collection.insertMany(seedData);

    console.log(`✅ Seeded ${result.insertedCount} students`);
    res.status(201).json({
      success: true,
      message: `${result.insertedCount} students seeded successfully!`,
      insertedCount: result.insertedCount,
    });
  } catch (error) {
    console.error("❌ Seed Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ NAJERA BATCH — API Routes
// =============================================

// ✅ GET ALL
app.get("/api/najera-batch/all", async (req, res) => {
  try {
    console.log("📥 GET /api/najera-batch/all");
    const collection = getCollection("najera_batch_students");
    if (!collection) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }
    const students = await collection.find({}).sort({ studentId: 1 }).toArray();
    console.log(`✅ Found ${students.length} students`);
    res.status(200).json({ success: true, total: students.length, students });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ ADD
app.post("/api/najera-batch/add", async (req, res) => {
  try {
    console.log("📥 POST /api/najera-batch/add");
    const body = req.body;
    if (!body.studentId || !body.name || !body.phone) {
      return res.status(400).json({
        success: false,
        message: "Student ID, Name, and Phone are required!",
      });
    }
    const collection = getCollection("najera_batch_students");
    const existing = await collection.findOne({ studentId: body.studentId });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Student ID ${body.studentId} already exists!`,
      });
    }

    const newStudent = {
      studentId: body.studentId,
      name: body.name,
      phone: body.phone,
      country: body.country || "BD",
      scholarshipAmount: Number(body.scholarshipAmount) || 0,
      courseFee: Number(body.courseFee) || 0,
      paidAmount: Number(body.paidAmount) || 0,
      transactionId: body.transactionId || "---",
      dueAmount: Number(body.dueAmount) || 0,
      julyAugust: Number(body.julyAugust) || 0,
      september: Number(body.september) || 0,
      paymentMethodSept: body.paymentMethodSept || "---",
      paymentDateSept: body.paymentDateSept || "---",
      transactionIdSept: body.transactionIdSept || "---",
      october: Number(body.october) || 0,
      paymentMethodOct: body.paymentMethodOct || "---",
      paymentDateOct: body.paymentDateOct || "---",
      transactionIdOct: body.transactionIdOct || "---",
      november: Number(body.november) || 0,
      paymentMethodNov: body.paymentMethodNov || "---",
      paymentDateNov: body.paymentDateNov || "---",
      transactionIdNov: body.transactionIdNov || "---",
      december: Number(body.december) || 0,
      paymentMethodDec: body.paymentMethodDec || "---",
      paymentDateDec: body.paymentDateDec || "---",
      transactionIdDec: body.transactionIdDec || "---",
      comments: body.comments || "",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collection.insertOne(newStudent);
    console.log("✅ Student added:", result.insertedId);

    res.status(201).json({
      success: true,
      message: "Student added successfully!",
      student: { ...newStudent, _id: result.insertedId },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE
app.put("/api/najera-batch/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const collection = getCollection("najera_batch_students");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await collection.findOne({ _id: new ObjectId(id) });
    res
      .status(200)
      .json({ success: true, message: "Updated!", student: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/najera-batch/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const collection = getCollection("najera_batch_students");
    const result = await collection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    res.status(200).json({ success: true, message: "Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ SEED — সব ৭টা data একবারে insert
app.post("/api/najera-batch/seed", async (req, res) => {
  try {
    const fs = require("fs");
    const path = require("path");
    const jsonPath = path.join(__dirname, "najera_batch_data.json");

    if (!fs.existsSync(jsonPath)) {
      return res.status(404).json({
        success: false,
        message: "najera_batch_data.json file not found!",
      });
    }

    const rawData = fs.readFileSync(jsonPath, "utf8");
    const seedData = JSON.parse(rawData);

    const collection = getCollection("najera_batch_students");
    await collection.deleteMany({});
    const result = await collection.insertMany(seedData);

    console.log(`✅ Seeded ${result.insertedCount} students`);
    res.status(201).json({
      success: true,
      message: `${result.insertedCount} students seeded successfully!`,
      insertedCount: result.insertedCount,
    });
  } catch (error) {
    console.error("❌ Seed Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE NEW BASIC TAZWEED STUDENT
app.post("/api/basic-tazweed/add", async (req, res) => {
  try {
    console.log("📥 POST /api/basic-tazweed/add");
    console.log("📝 Body:", req.body);

    const {
      studentId,
      name,
      phone,
      country,
      scholarshipAmount,
      courseFee,
      paidAmount,
      transactionId,
      dueAmount,
      julyAugust,
      september,
      paymentMethodSept,
      paymentDateSept,
      transactionIdSept,
      october,
      paymentMethodOct,
      paymentDateOct,
      transactionIdOct,
      november,
      paymentMethodNov,
      paymentDateNov,
      transactionIdNov,
    } = req.body;

    // Validation
    if (!studentId || !name || !phone) {
      return res.status(400).json({
        success: false,
        message: "Student ID, Name, and Phone are required!",
      });
    }

    const collection = getCollection("basic_tazweed_students");

    // Check for duplicate studentId
    const existing = await collection.findOne({ studentId });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Student ID ${studentId} already exists!`,
      });
    }

    const newStudent = {
      studentId,
      name,
      phone,
      country: country || "BD",
      scholarshipAmount: Number(scholarshipAmount) || 0,
      courseFee: Number(courseFee) || 0,
      paidAmount: Number(paidAmount) || 0,
      transactionId: transactionId || "-",
      dueAmount: Number(dueAmount) || 0,
      julyAugust: Number(julyAugust) || 0,
      september: Number(september) || 0,
      paymentMethodSept: paymentMethodSept || "-",
      paymentDateSept: paymentDateSept || "-",
      transactionIdSept: transactionIdSept || "-",
      october: Number(october) || 0,
      paymentMethodOct: paymentMethodOct || "-",
      paymentDateOct: paymentDateOct || "-",
      transactionIdOct: transactionIdOct || "-",
      november: Number(november) || 0,
      paymentMethodNov: paymentMethodNov || "-",
      paymentDateNov: paymentDateNov || "-",
      transactionIdNov: transactionIdNov || "-",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collection.insertOne(newStudent);
    console.log("✅ Student added:", result.insertedId);

    res.status(201).json({
      success: true,
      message: "Student added successfully!",
      student: { ...newStudent, _id: result.insertedId },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE BASIC TAZWEED STUDENT
app.put("/api/basic-tazweed/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/basic-tazweed/update/:id", id);

    const collection = getCollection("basic_tazweed_students");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    const updated = await collection.findOne({ _id: new ObjectId(id) });

    res.status(200).json({
      success: true,
      message: "Student updated successfully!",
      student: updated,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE BASIC TAZWEED STUDENT
app.delete("/api/basic-tazweed/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/basic-tazweed/delete/:id", id);

    const collection = getCollection("basic_tazweed_students");
    const result = await collection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Student deleted successfully!",
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ CREATE STUDENT — POST /api/admin-students/create
// =============================================
app.post("/api/admin-students/create", async (req, res) => {
  try {
    console.log("📥 POST /api/admin-students/create");
    console.log("📝 Body:", req.body);

    const {
      name,
      email,
      phone,
      password,
      course,
      presentAddress,
      permanentAddress,
      dobOrNid,
      guardianName,
      guardianPhone,
      fatherName,
      motherName,
      gender,
      bloodGroup,
      nationality,
      religion,
      previousSchool,
      paymentStatus,
      status,
      admissionDate,

      // ✅ Image Fields
      studentId,
      country,
      batch,
      scholarshipAmount,
      courseFee,
      paidAmount,
      transactionId,
      dueAmount,
      julyAugust,
      september,
      paymentMethodSept,
      paymentDateSept,
      transactionIdSept,
      october,
      paymentMethodOct,
      paymentDateOct,
      transactionIdOct,
      november,
      paymentMethodNov,
      paymentDateNov,
      transactionIdNov,
      december,
      paymentMethodDec,
      paymentDateDec,
      transactionIdDec,
      comments,
    } = req.body;

    // Validation
    if (!name || !phone || !course) {
      return res.status(400).json({
        success: false,
        message: "নাম, ফোন নম্বর এবং কোর্স আবশ্যক!",
      });
    }

    const studentsCollection = getCollection("students");

    // Duplicate check
    // ✅ শুধু studentId unique থাকতে হবে (login key)
    // phone/email repeat হতে পারবে — multiple enrollments allowed
    if (studentId && String(studentId).trim()) {
      const existing = await studentsCollection.findOne({
        studentId: String(studentId).trim(),
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: "এই স্টুডেন্ট আইডি ইতিমধ্যে ব্যবহৃত!",
        });
      }
    }

    // Auto-calculate due
    const finalDue =
      dueAmount !== undefined && dueAmount !== ""
        ? Number(dueAmount)
        : calcStudentDue(courseFee, scholarshipAmount, paidAmount);

    // Enroll Courses in courses.json
    const courseNames = String(course)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const coursesData = readData();
    const enrolledIds = [];

    courseNames.forEach((courseName) => {
      let existingCourse = coursesData.courses.find(
        (c) =>
          (c.title || "").toLowerCase() === courseName.toLowerCase() ||
          (c.code || "").toLowerCase() === courseName.toLowerCase(),
      );

      if (!existingCourse) {
        const newCourseId =
          Date.now().toString() + Math.floor(Math.random() * 1000);
        existingCourse = {
          _id: newCourseId,
          title: courseName,
          code: courseName
            .substring(0, 8)
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, ""),
          description: `${courseName} course`,
          category: "Admission Enrolled",
          department: "General",
          className: courseName,
          teacher: "",
          duration: "",
          status: "Active",
          startDate: new Date().toISOString().split("T")[0],
          endDate: "",
          schedule: "",
          students: 1,
          progress: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        coursesData.courses.push(existingCourse);
      }

      enrolledIds.push(existingCourse._id);
    });

    writeData(coursesData);

    // ✅ NEW STUDENT OBJECT
    const newStudent = {
      // Personal
      name,
      email: email || "",
      phone,
      password: password || "default123",
      course,
      enrolledCourses: enrolledIds,
      presentAddress: presentAddress || "",
      permanentAddress: permanentAddress || "",
      dobOrNid: dobOrNid || "",
      guardianName: guardianName || fatherName || "",
      guardianPhone: guardianPhone || phone,
      fatherName: fatherName || "",
      motherName: motherName || "",
      gender: gender || "Male",
      bloodGroup: bloodGroup || "",
      nationality: nationality || "Bangladeshi",
      religion: religion || "Islam",
      previousSchool: previousSchool || "",

      // ✅ Image Fields
      studentId: studentId || "",
      country: country || "BD",
      batch: batch || "",
      scholarshipAmount: Number(scholarshipAmount) || 0,
      courseFee: Number(courseFee) || 0,
      paidAmount: Number(paidAmount) || 0,
      transactionId: transactionId || "---",
      dueAmount: finalDue,
      julyAugust: Number(julyAugust) || 0,

      september: Number(september) || 0,
      paymentMethodSept: paymentMethodSept || "---",
      paymentDateSept: paymentDateSept || "---",
      transactionIdSept: transactionIdSept || "---",

      october: Number(october) || 0,
      paymentMethodOct: paymentMethodOct || "---",
      paymentDateOct: paymentDateOct || "---",
      transactionIdOct: transactionIdOct || "---",

      november: Number(november) || 0,
      paymentMethodNov: paymentMethodNov || "---",
      paymentDateNov: paymentDateNov || "---",
      transactionIdNov: transactionIdNov || "---",

      december: Number(december) || 0,
      paymentMethodDec: paymentMethodDec || "---",
      paymentDateDec: paymentDateDec || "---",
      transactionIdDec: transactionIdDec || "---",

      comments: comments || "",

      // Status
      paymentStatus: paymentStatus || "Unpaid",
      status: status || "Pending",
      admissionDate: admissionDate || new Date().toISOString().split("T")[0],
      username: "",
      roll: "",
      approvedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await studentsCollection.insertOne(newStudent);
    console.log("✅ Student created:", result.insertedId);

    res.status(201).json({
      success: true,
      message: "✅ স্টুডেন্ট সফলভাবে রেজিস্টার হয়েছে!",
      studentId: result.insertedId,
      student: { ...newStudent, _id: result.insertedId },
    });
  } catch (error) {
    console.error("❌ Create Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GET ALL STUDENTS — GET /api/admin-students/all
// =============================================
app.get("/api/admin-students/all", async (req, res) => {
  try {
    console.log("📥 GET /api/admin-students/all");
    const studentsCollection = getCollection("students");

    if (!studentsCollection) {
      return res.status(500).json({
        success: false,
        message: "Database collection not found!",
      });
    }

    const students = await studentsCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    console.log(`✅ Found ${students.length} students`);

    // Password hide
    const sanitizedStudents = students.map((s) => {
      const { password, ...rest } = s;
      return rest;
    });

    res.status(200).json({
      success: true,
      total: students.length,
      students: sanitizedStudents,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GET SINGLE STUDENT — GET /api/admin-students/details/:id
// =============================================
app.get("/api/admin-students/details/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 GET /api/admin-students/details/:id →", id);

    const studentsCollection = getCollection("students");
    const student = await studentsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    res.status(200).json({
      success: true,
      student: student, // Password সহ (Admin এর জন্য)
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ APPROVE STUDENT — PUT /api/admin-students/approve/:id
// =============================================
app.put("/api/admin-students/approve/:id", async (req, res) => {
  try {
    console.log("📥 PUT /api/admin-students/approve/:id");
    const { id } = req.params;
    const { username, password, roll, enrolledCourses } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password required!",
      });
    }

    const studentsCollection = getCollection("students");

    // Check username already exists
    const existingUser = await studentsCollection.findOne({
      username: username,
      _id: { $ne: new ObjectId(id) },
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "এই ইউজারনেম ইতিমধ্যে ব্যবহার করা হচ্ছে!",
      });
    }

    const result = await studentsCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          username,
          password,
          roll: roll || "",
          status: "Active",
          approvedAt: new Date(),
          updatedAt: new Date(),
          enrolledCourses: enrolledCourses || [],
        },
      },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "✅ Student approved successfully!",
    });
  } catch (error) {
    console.error("❌ Approve Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ DELETE STUDENT — DELETE /api/admin-students/delete/:id
// =============================================
app.delete("/api/admin-students/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/admin-students/delete/:id →", id);

    const studentsCollection = getCollection("students");
    const result = await studentsCollection.deleteOne({
      _id: new ObjectId(id),
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Student deleted successfully!",
    });
  } catch (error) {
    console.error("❌ Delete Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ UPDATE STUDENT — PUT /api/admin-students/update/:id
// =============================================
app.put("/api/admin-students/update/:id", async (req, res) => {
  try {
    console.log("📥 PUT /api/admin-students/update/:id");
    const { id } = req.params;

    const studentsCollection = getCollection("students");

    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    // Auto re-calc due if fee/paid/scholarship updated
    if (
      updateData.courseFee !== undefined ||
      updateData.paidAmount !== undefined ||
      updateData.scholarshipAmount !== undefined
    ) {
      const existing = await studentsCollection.findOne({
        _id: new ObjectId(id),
      });
      if (existing) {
        updateData.dueAmount = calcStudentDue(
          updateData.courseFee ?? existing.courseFee,
          updateData.scholarshipAmount ?? existing.scholarshipAmount,
          updateData.paidAmount ?? existing.paidAmount,
        );
      }
    }

    const result = await studentsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found!",
      });
    }

    const updated = await studentsCollection.findOne({
      _id: new ObjectId(id),
    });

    res.status(200).json({
      success: true,
      message: "Student updated successfully!",
      student: updated,
    });
  } catch (error) {
    console.error("❌ Update Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ STUDENT LOGIN — POST /api/admin-students/login
// =============================================
app.post("/api/admin-students/login", async (req, res) => {
  try {
    console.log("📥 POST /api/admin-students/login");
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "ইউজারনেম এবং পাসওয়ার্ড আবশ্যক!",
      });
    }

    const studentsCollection = getCollection("students");

    const student = await studentsCollection.findOne({
      username: { $regex: new RegExp("^" + username + "$", "i") },
    });

    if (!student) {
      return res.status(401).json({
        success: false,
        message: "ইউজারনেম বা পাসওয়ার্ড ভুল!",
      });
    }

    if (student.status !== "Active") {
      return res.status(401).json({
        success: false,
        message: "আপনার অ্যাকাউন্ট এখনও অ্যাপ্রুভ হয়নি!",
      });
    }

    if (student.password !== password) {
      return res.status(401).json({
        success: false,
        message: "ইউজারনেম বা পাসওয়ার্ড ভুল!",
      });
    }

    const { password: _, ...studentWithoutPassword } = student;

    res.status(200).json({
      success: true,
      message: "লগইন সফল!",
      user: studentWithoutPassword,
      token: "student_" + Date.now() + "_" + student._id,
    });
  } catch (error) {
    console.error("❌ Login Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ SEARCH STUDENT — GET /api/admin-students/search
// =============================================
app.get("/api/admin-students/search", async (req, res) => {
  try {
    const { q, batch, status: stuStatus } = req.query;
    const studentsCollection = getCollection("students");

    const query = {};
    if (q) {
      query.$or = [
        { name: { $regex: q, $options: "i" } },
        { phone: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } },
        { studentId: { $regex: q, $options: "i" } },
      ];
    }
    if (batch) query.batch = batch;
    if (stuStatus) query.status = stuStatus;

    const students = await studentsCollection
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    const sanitized = students.map((s) => {
      const { password, ...rest } = s;
      return rest;
    });

    res.status(200).json({
      success: true,
      total: sanitized.length,
      students: sanitized,
    });
  } catch (error) {
    console.error("❌ Search Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GET BATCH SUMMARY — GET /api/admin-students/batch-summary
// =============================================
app.get("/api/admin-students/batch-summary", async (req, res) => {
  try {
    const studentsCollection = getCollection("students");
    const students = await studentsCollection.find({}).toArray();

    const batches = {};
    students.forEach((s) => {
      const key = s.batch || "Unassigned";
      if (!batches[key]) {
        batches[key] = {
          batch: key,
          totalStudents: 0,
          totalCourseFee: 0,
          totalPaid: 0,
          totalDue: 0,
          totalScholarship: 0,
        };
      }
      batches[key].totalStudents += 1;
      batches[key].totalCourseFee += Number(s.courseFee) || 0;
      batches[key].totalPaid += Number(s.paidAmount) || 0;
      batches[key].totalDue += Number(s.dueAmount) || 0;
      batches[key].totalScholarship += Number(s.scholarshipAmount) || 0;
    });

    res.status(200).json({
      success: true,
      batches: Object.values(batches),
    });
  } catch (error) {
    console.error("❌ Batch Summary Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ QUICK ADD TEACHER (only name + optional fields)
// POST /api/teachers-manage/quick-add
// =============================================
app.post("/api/teachers-manage/quick-add", (req, res) => {
  try {
    console.log("📥 POST /api/teachers-manage/quick-add");
    console.log("📝 Body:", req.body);

    const { name, specialization, experience, phone, email } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Teacher name is required!",
      });
    }

    const data = readTeachers();
    const trimmedName = name.trim();

    // Duplicate check (case insensitive)
    const existing = data.teachers.find(
      (t) => (t.name || "").toLowerCase() === trimmedName.toLowerCase(),
    );

    if (existing) {
      // Already exists — return existing teacher
      return res.status(200).json({
        success: true,
        alreadyExists: true,
        message: `Teacher "${trimmedName}" already exists!`,
        teacher: existing,
      });
    }

    // Auto generate ID
    const totalTeachers = data.teachers.length;
    const newTeacherId = `TCH${String(totalTeachers + 1).padStart(3, "0")}`;

    const newTeacher = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      id: newTeacherId,
      name: trimmedName,
      email: email || "",
      phone: phone || "",
      specialization: specialization || "General",
      experience: experience || "0 years",
      qualification: "",
      designation: "Teacher",
      gender: "",
      address: "",
      bio: "",
      status: "Active",
      isQuickAdded: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.teachers.push(newTeacher);
    writeTeachers(data);

    console.log("✅ Quick teacher added:", newTeacherId, trimmedName);

    res.status(201).json({
      success: true,
      message: `✅ Teacher "${trimmedName}" added successfully!`,
      teacher: newTeacher,
    });
  } catch (error) {
    console.error("❌ Quick Add Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ HEALTH CHECK
// =============================================
app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "API is working!",
    timestamp: new Date().toISOString(),
  });
});

// =============================================
// =============================================
// ✅ RECORDED COURSE LOGIN — Student ID OR Phone
// POST /api/recorded-course/login
// Body: { identifier, phone, studentId, password }
// যেকোনো একটার সাথে password মিললেই login
// =============================================
// =============================================
// ✅ RECORDED COURSE LOGIN — Student ID OR Phone
// POST /api/recorded-course/login
// =============================================
app.post("/api/recorded-course/login", async (req, res) => {
  try {
    console.log("════════════════════════════════════════");
    console.log("📥 POST /api/recorded-course/login");

    // ✅ deviceId ফ্রন্টএন্ড থেকে পাঠাতে হবে
    const { identifier, phone, studentId, password, deviceId } = req.body;
    const loginId = String(identifier || phone || studentId || "").trim();

    console.log("🔍 Login ID:", loginId, "| Device ID:", deviceId);

    if (!loginId || !password) {
      return res.status(400).json({
        success: false,
        message: "Student ID / Phone এবং Password আবশ্যক!",
      });
    }

    // ✅ Device ID না থাকলে এরর দিবে
    if (!deviceId) {
      return res.status(400).json({
        success: false,
        message:
          "ডিভাইস সনাক্ত করা যায়নি! অনুগ্রহ করে ব্রাউজার রিফ্রেশ করে আবার চেষ্টা করুন।",
      });
    }

    const studentsCollection = getCollection("students");
    const bsColl = getCollection("batch_students");

    const escaped = loginId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp("^" + escaped + "$", "i");

    const searchQuery = {
      $or: [
        { studentId: regex },
        { phone: loginId },
        { username: regex },
        { roll: regex },
      ],
    };

    // ─── STEP 1: students collection ───
    let student = null;
    let sourceCollection = null;
    let targetCollection = null;

    if (studentsCollection) {
      student = await studentsCollection.findOne(searchQuery);
      if (student) {
        sourceCollection = "students";
        targetCollection = studentsCollection;
        console.log(`✅ Found in students: ${student.name}`);
      }
    }

    // ─── STEP 2: batch_students fallback ───
    if (!student && bsColl) {
      student = await bsColl.findOne(searchQuery);
      if (student) {
        sourceCollection = "batch_students";
        targetCollection = bsColl;
        console.log(`✅ Found in batch_students: ${student.name}`);
      }
    }

    if (!student) {
      console.log("❌ Student not found in any collection");
      return res.status(401).json({
        success: false,
        message:
          "এই Student ID / Phone দিয়ে কোনো একাউন্ট পাওয়া যায়নি! অ্যাডমিনের সাথে যোগাযোগ করুন।",
      });
    }

    // ─── Password check ───
    const storedPassword = String(student.password || "").trim();

    if (!storedPassword) {
      return res.status(401).json({
        success: false,
        message:
          "আপনার একাউন্টে পাসওয়ার্ড সেট করা হয়নি। অ্যাডমিনের সাথে যোগাযোগ করুন।",
      });
    }

    if (storedPassword !== String(password).trim()) {
      return res.status(401).json({
        success: false,
        message: "পাসওয়ার্ড ভুল!",
      });
    }

    // ─── Status check ───
    if (sourceCollection === "students" && student.status !== "Active") {
      return res.status(403).json({
        success: false,
        message:
          "আপনার একাউন্ট approve হয়নি। অ্যাডমিন approve করার পর লগইন করুন।",
      });
    }

    // ═══════════════════════════════════════════════════════
    // ✅ NEW: DEVICE LIMIT CHECK (সর্বোচ্চ ২টি ডিভাইস)
    // ═══════════════════════════════════════════════════════
    let activeDevices = student.activeDevices || [];

    // বর্তমান ডিভাইসটি আগে থেকে থাকলে সেটি রিমুভ করে দিব, যাতে রি-লগইন করলে ডুপ্লিকেট না হয়
    activeDevices = activeDevices.filter((d) => d.deviceId !== deviceId);

    // যদি ২টি ডিভাইস আগে থেকেই অ্যাক্টিভ থাকে, তবে ব্লক করে দিব
    if (activeDevices.length >= 2) {
      console.log("⛔ Device limit exceeded for:", student.name);
      return res.status(403).json({
        success: false,
        message:
          "আপনি ইতিমধ্যে সর্বোচ্চ ২টি ডিভাইসে লগইন করেছেন। নতুন ডিভাইসে লগইন করতে চাইলে অনুগ্রহ করে অন্য কোনো ডিভাইস থেকে লগআউট করুন।",
      });
    }

    // নতুন ডিভাইসটি অ্যারেতে যোগ করুন
    activeDevices.push({
      deviceId: deviceId,
      loginTime: new Date(),
      ip:
        req.ip ||
        req.headers["x-forwarded-for"] ||
        req.socket.remoteAddress ||
        "Unknown",
    });

    // ডেটাবেসে activeDevices আপডেট করে সেভ করুন
    await targetCollection.updateOne(
      { _id: student._id },
      { $set: { activeDevices: activeDevices } },
    );
    console.log(
      `📱 Device added. Total active devices: ${activeDevices.length}`,
    );
    // ═══════════════════════════════════════════════════════

    // ═══════════════════════════════════════════════════════
    // ✅ STEP 3: Collect videos (3 sources + fallback)
    // ═══════════════════════════════════════════════════════
    const courseStr = String(student.course || "").toLowerCase();
    const batchesData = readBatchesData();
    const allBatches = batchesData.batches || [];

    const targetBatch = allBatches.find((b) => {
      const bc = String(b.course || "").toLowerCase();
      const bn = String(b.name || "").toLowerCase();
      if (bc && courseStr.includes(bc.slice(0, 15))) return true;
      if (bn && courseStr.includes(bn.slice(0, 15))) return true;
      if (bc && bc.includes(courseStr.slice(0, 15))) return true;
      return false;
    });

    console.log(
      `📦 Target batch: ${targetBatch ? targetBatch.name : "(none found)"}`,
    );

    // ✅ Collect videos in array — এক জায়গায় সব
    const videos = [];

    // (a) Target batch এর videoUrl + videos array
    if (targetBatch) {
      if (targetBatch.videoUrl && targetBatch.videoUrl.trim()) {
        videos.push({
          _id: targetBatch._id + "_p",
          title: `${targetBatch.name} - Primary Video`,
          url: targetBatch.videoUrl.trim(),
        });
      }
      (targetBatch.videos || []).forEach((v, i) => {
        if (v && v.url && v.url.trim()) {
          videos.push({
            _id: `${targetBatch._id}_v${i}`,
            title: v.title || `Session ${i + 1}`,
            url: v.url.trim(),
          });
        }
      });
    }

    // (b) batch_videos collection (MongoDB)
    const bvColl = getCollection("batch_videos");
    if (bvColl && targetBatch) {
      const extra = await bvColl
        .find({ batchId: String(targetBatch._id) })
        .sort({ addedAt: 1 })
        .toArray();
      extra.forEach((v) => {
        if (v.url && v.url.trim()) {
          videos.push({
            _id: `bv_${v._id}`,
            title: v.title || "Video",
            url: v.url.trim(),
          });
        }
      });
    }

    // (c) ✅ FALLBACK — videos খালি হলে hardcoded list থেকে দিব
    if (videos.length === 0) {
      const isHadithCourse =
        courseStr.includes("imam nabawi") ||
        courseStr.includes("40 hadith") ||
        courseStr.includes("hadiths");

      if (isHadithCourse) {
        console.log("⚠️ No videos in batch — using HADITH_40_VIDEOS fallback");
        HADITH_40_VIDEOS.forEach((v, i) => {
          videos.push({
            _id: `fallback_hadith_${i}`,
            title: v.title,
            url: v.url,
          });
        });
      }
    }

    // ─── Dedupe by URL ───
    const seenUrls = new Set();
    const uniqueVideos = [];
    videos.forEach((v) => {
      if (!seenUrls.has(v.url)) {
        seenUrls.add(v.url);
        uniqueVideos.push(v);
      }
    });

    const { password: _, ...safeStudent } = student;

    console.log(`✅ Total videos: ${uniqueVideos.length}`);
    console.log(
      `✅ Login OK: ${student.name} | Videos: ${uniqueVideos.length}`,
    );
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      message: "লগইন সফল!",
      student: {
        ...safeStudent,
        batchName: targetBatch?.name || "",
        batchCourse: targetBatch?.course || "",
        batchTeacher: targetBatch?.teacher || "",
      },
      videos: uniqueVideos,
      totalVideos: uniqueVideos.length,
    });
  } catch (error) {
    console.error("❌ Recorded login error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ FEE RECORDS API — MongoDB Collection (fees)
// Department-wise fee records (Admin Fee + Monthly Fee)
// =============================================

// ✅ CREATE fee record
app.post("/api/fees/create", async (req, res) => {
  try {
    const {
      department,
      type, // type: "admin" | "monthly"
      studentName,
      studentId,
      class: className,
      batch,
      subject,
      month,
      year,
      amount,
      paidAmount,
      paymentDate,
      paymentMethod,
      transactionId,
      notes,
      invoiceNumber,
      collectedBy,
    } = req.body;

    if (!department || !studentName || !amount) {
      return res.status(400).json({
        success: false,
        message: "department, studentName, amount আবশ্যক!",
      });
    }

    const coll = getCollection("fees");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const paid = Number(paidAmount) || 0;
    const total = Number(amount) || 0;
    const due = Math.max(total - paid, 0);
    const status = due <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";

    const newFee = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      department: String(department).trim(),
      type: type || "admin",
      studentName: String(studentName).trim(),
      studentId: studentId || "",
      class: className || "",
      batch: batch || "",
      subject: subject || "",
      month: month || "",
      year: Number(year) || new Date().getFullYear(),
      amount: total,
      paidAmount: paid,
      dueAmount: due,
      status,
      paymentDate:
        paid > 0 ? paymentDate || new Date().toISOString().split("T")[0] : null,
      paymentMethod: paid > 0 ? paymentMethod || "" : null,
      transactionId:
        paid > 0
          ? transactionId || `TXN${Date.now().toString().slice(-6)}`
          : null,
      notes: notes || "",
      invoiceNumber: invoiceNumber || "",
      collectedBy: collectedBy || "",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await coll.insertOne(newFee);
    console.log(`✅ Fee created: ${newFee.studentName} (${department})`);

    res.status(201).json({ success: true, fee: newFee });
  } catch (error) {
    console.error("❌ Fee create error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET all fees — department + type filter
app.get("/api/fees/all", async (req, res) => {
  try {
    const { department, type } = req.query;
    console.log(
      "📥 GET /api/fees/all | dept:",
      department || "All",
      "| type:",
      type || "All",
    );

    const coll = getCollection("fees");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const query = {};
    if (department && department !== "All") query.department = department;
    if (type) query.type = type;

    const fees = await coll.find(query).sort({ createdAt: -1 }).toArray();

    res.status(200).json({
      success: true,
      department: department || "All",
      total: fees.length,
      fees,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE fee
app.put("/api/fees/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("fees");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    // Auto-recalc due
    if (
      updateData.amount !== undefined ||
      updateData.paidAmount !== undefined
    ) {
      const existing = await coll.findOne({ _id: id });
      const total = Number(updateData.amount ?? existing.amount) || 0;
      const paid = Number(updateData.paidAmount ?? existing.paidAmount) || 0;
      const due = Math.max(total - paid, 0);
      updateData.dueAmount = due;
      updateData.status = due <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
    }

    const result = await coll.updateOne({ _id: id }, { $set: updateData });
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: id });
    res.status(200).json({ success: true, fee: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE fee
app.delete("/api/fees/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("fees");
    const result = await coll.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET ALL BATCHES — with department filter
// =============================================
// ✅ GET ALL BATCHES — STRICT department filter
// =============================================
// ✅ GET ALL BATCHES (FIRST ROUTE)
// ✅ GET ALL BATCHES (FIRST ROUTE)
// ✅ GET ALL BATCHES (FIRST ROUTE) - With Dynamic Student Count
app.get("/api/batches/all", async (req, res) => {
  try {
    // ✅ ম্যাজিক ফিক্স: পেজ লোড হলেই চেক করবে ব্যাচ আছে কিনা, না থাকলে তৈরি করবে
    // autoSeedEldersBatches();
    autoSeedDiplomaBatches();
    autoSeedQuranStudiesBatches();
    console.log("📥 GET /api/batches/all");
    const data = readBatchesData();
    let batches = (data.batches || []).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    );

    // ✅ নতুন ফিক্স: batch_students কালেকশন থেকে রিয়েল-টাইম student count বের করা
    const bsColl = getCollection("batch_students");
    if (bsColl) {
      const allBatchStudents = await bsColl
        .find({})
        .project({ batchId: 1 })
        .toArray();

      const countMap = {};
      allBatchStudents.forEach((bs) => {
        const bid = String(bs.batchId);
        countMap[bid] = (countMap[bid] || 0) + 1;
      });

      let needsSave = false;
      batches = batches.map((b) => {
        const realCount = countMap[String(b._id)] || 0;
        if (b.students !== realCount) {
          b.students = realCount; // রেসপন্সে সঠিক সংখ্যা পাঠানো
          needsSave = true;
        }
        return b;
      });

      // batches.json ফাইলেও সঠিক সংখ্যা সেভ করে রাখা (যাতে বার বার ভুল না আসে)
      if (needsSave) {
        const rawData = readBatchesData();
        rawData.batches = (rawData.batches || []).map((b) => {
          const realCount = countMap[String(b._id)] || 0;
          b.students = realCount;
          return b;
        });
        writeBatchesData(rawData);
      }
    }

    res.status(200).json({ success: true, total: batches.length, batches });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ এক ক্লিকে সব পুরোনো Quran Studies স্টুডেন্টকে course অনুযায়ী batch-এ যুক্ত করার API
// GET /api/migrate/sync-quran-studies-students
app.get("/api/migrate/sync-quran-studies-students", async (req, res) => {
  try {
    const studentsColl = getCollection("students");
    const bsColl = getCollection("batch_students");
    if (!studentsColl || !bsColl)
      return res.status(500).json({ success: false, message: "DB error" });

    autoSeedQuranStudiesBatches();

    const before = await bsColl.countDocuments({ department: "Quran Studies" });
    const students = await studentsColl.find({}).toArray();
    let checked = 0;

    for (const s of students) {
      const dept = normQS(s.department);
      if (dept && dept !== "quran studies") continue;
      if (
        !dept &&
        !String(s.course || "")
          .split(",")
          .some((c) => findQuranStudiesSeed(c))
      )
        continue;
      checked++;
      await autoEnrollQuranStudiesStudent(s);
    }

    const after = await bsColl.countDocuments({ department: "Quran Studies" });
    res.json({
      success: true,
      message: `${checked} জন Quran Studies student চেক করা হয়েছে, ${after - before}টি নতুন batch enrollment যোগ হয়েছে`,
      checked,
      enrolled: after - before,
    });
  } catch (error) {
    console.error("❌ Quran Studies sync error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ এক ক্লিকে সব পুরোনো Diploma স্টুডেন্টকে Batch-16 এ যুক্ত করার API
app.get("/api/migrate/sync-diploma-students", async (req, res) => {
  try {
    const studentsColl = getCollection("students");
    const bsColl = getCollection("batch_students");
    if (!studentsColl || !bsColl)
      return res.status(500).json({ success: false, message: "DB error" });

    const students = await studentsColl.find({}).toArray();
    let enrolledCount = 0;

    // ১. ব্যাচ নিশ্চিত করা
    autoSeedDiplomaBatches();
    const data = readBatchesData();
    const targetBatch = data.batches.find(
      (b) =>
        String(b.department || "").toLowerCase() === "diploma" &&
        b.isRunningBatch === true,
    );

    if (!targetBatch)
      return res
        .status(400)
        .json({ success: false, message: "Diploma batch not found" });

    // ২. সব স্টুডেন্ট চেক করা
    for (const student of students) {
      const c = String(student.course || "").toLowerCase();
      if (
        !c.includes("diploma in islamic studies") &&
        !c.includes("diploma in islamic")
      )
        continue;

      // ৩. অলরেডি ব্যাচে আছে কিনা চেক
      const existing = await bsColl.findOne({
        batchId: String(targetBatch._id),
        $or: [
          { studentDbId: String(student._id) },
          { phone: student.phone },
          { studentId: student.studentId },
        ].filter(Boolean),
      });

      if (existing) continue;

      // ৪. পেমেন্ট ক্যালকুলেশন ও ইনসার্ট
      const fee = Number(student.courseFee) || 0;
      const scholarship = Number(student.scholarshipAmount) || 0;
      const paid = Number(student.paidAmount) || 0;
      const due = Math.max(fee - scholarship - paid, 0);

      const newBatchStudent = {
        batchId: String(targetBatch._id),
        studentDbId: String(student._id),
        name: student.name,
        studentId:
          student.studentId ||
          student.username ||
          `S-${Date.now().toString().slice(-5)}`,
        phone: student.phone || "",
        country: student.country || "BD",
        course: targetBatch.course,
        department: "Diploma",
        gender: student.gender || "",
        password: student.password || "",
        scholarshipAmount: scholarship,
        courseFee: fee,
        monthlyFee: Number(student.monthlyFee) || fee,
        paidAmount: paid,
        dueAmount: due,
        paymentStatus: student.paymentStatus || "Unpaid",
        paymentMethod: student.paymentMethod || "",
        transactionId: student.transactionId || "",
        admissionDate: student.admissionDate || new Date().toISOString(),
        status: "Active",
        paidMonths:
          paid > 0
            ? [
                {
                  _id: "pay_" + Date.now(),
                  month: new Date().toISOString().slice(0, 7),
                  amount: paid,
                  method: student.paymentMethod || "Cash",
                  note: "Initial payment",
                  paidAt: new Date().toISOString(),
                },
              ]
            : [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await bsColl.insertOne(newBatchStudent);
      enrolledCount++;
    }

    // ৫. ব্যাচের কাউন্ট আপডেট
    const totalInBatch = await bsColl.countDocuments({
      batchId: String(targetBatch._id),
    });
    const rawData = readBatchesData();
    const bIdx = rawData.batches.findIndex(
      (b) => String(b._id) === String(targetBatch._id),
    );
    if (bIdx !== -1) {
      rawData.batches[bIdx].students = totalInBatch;
      writeBatchesData(rawData);
    }

    res.json({
      success: true,
      message: `✅ সফলভাবে ${enrolledCount} জন Diploma স্টুডেন্টকে ${targetBatch.name}-এ যুক্ত করা হয়েছে।`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE BATCH
app.post("/api/batches/create", (req, res) => {
  try {
    console.log("📥 POST /api/batches/create");
    console.log("📝 Body:", req.body);

    const {
      name,
      course,
      students,
      schedule,
      teacher,
      videoUrl,
      description,
      department, // ⬅️ এই লাইন যোগ করুন

      status,
    } = req.body;

    if (!name || !course) {
      return res.status(400).json({
        success: false,
        message: "Batch Name এবং Course আবশ্যক!",
      });
    }

    const data = readBatchesData();

    const newBatch = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      id: Date.now(),
      name: String(name).trim(),
      course: String(course).trim(),
      students: parseInt(students) || 0,
      schedule: schedule || "",
      teacher: teacher || "",
      videoUrl: videoUrl || "",
      department: department || "",
      videos: [], // ✅ Multiple videos array
      description: description || "",
      status: status || "Active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.batches.push(newBatch);
    writeBatchesData(data);

    console.log("✅ Batch created:", newBatch._id);

    res.status(201).json({
      success: true,
      message: "✅ Batch created successfully!",
      batch: newBatch,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE BATCH
app.put("/api/batches/update/:id", (req, res) => {
  try {
    console.log("📥 PUT /api/batches/update/:id", req.params.id);

    const { id } = req.params;
    const data = readBatchesData();
    const index = data.batches.findIndex((b) => b._id === id);

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "Batch not found!",
      });
    }

    data.batches[index] = {
      ...data.batches[index],
      ...req.body,
      students:
        parseInt(req.body.students) || data.batches[index].students || 0,
      _id: id,
      updatedAt: new Date().toISOString(),
    };

    writeBatchesData(data);

    console.log("✅ Batch updated:", id);

    res.status(200).json({
      success: true,
      message: "✅ Batch updated successfully!",
      batch: data.batches[index],
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE BATCH
app.delete("/api/batches/delete/:id", (req, res) => {
  try {
    console.log("📥 DELETE /api/batches/delete/:id", req.params.id);

    const { id } = req.params;
    const data = readBatchesData();
    const filtered = data.batches.filter((b) => b._id !== id);

    if (filtered.length === data.batches.length) {
      return res.status(404).json({
        success: false,
        message: "Batch not found!",
      });
    }

    data.batches = filtered;
    writeBatchesData(data);

    console.log("✅ Batch deleted:", id);

    res.status(200).json({
      success: true,
      message: "✅ Batch deleted successfully!",
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GET COURSE VIDEOS (Student View)
// Batch এর videos গুলো course name দিয়ে খুঁজে বের করে
// =============================================
// =============================================
// ✅ BATCH: GET VIDEOS BY COURSE (Student View)
// =============================================
app.get("/api/batches/course-videos/:courseName", (req, res) => {
  try {
    const decoded = decodeURIComponent(req.params.courseName || "").trim();
    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/batches/course-videos");
    console.log("🔍 Searching for course:", `"${decoded}"`);

    const data = readBatchesData();
    const allBatches = data.batches || [];

    console.log(`📦 Total batches in DB: ${allBatches.length}`);
    allBatches.forEach((b, i) => {
      const vidCount = (b.videos || []).length + (b.videoUrl ? 1 : 0);
      console.log(
        `   ${i + 1}. name="${b.name}" course="${b.course}" totalVideos=${vidCount}`,
      );
    });

    const searchLower = decoded.toLowerCase();

    // ✅ Flexible matching
    const matching = allBatches.filter((b) => {
      const bCourse = (b.course || "").toLowerCase().trim();
      const bName = (b.name || "").toLowerCase().trim();

      if (!bCourse && !bName) return false;
      if (bCourse === searchLower || bName === searchLower) return true;
      if (bCourse.includes(searchLower) || searchLower.includes(bCourse))
        return true;
      if (bName.includes(searchLower) || searchLower.includes(bName))
        return true;

      // Word-level match
      const sw = searchLower.split(/\s+/).filter((w) => w.length > 3);
      const bw = bCourse.split(/\s+/).filter((w) => w.length > 3);
      if (sw.some((w) => bw.includes(w))) return true;

      return false;
    });

    console.log(`✅ Matched batches: ${matching.length}`);

    // Build videos list
    const videos = [];
    matching.forEach((batch) => {
      // Primary video
      if (batch.videoUrl && batch.videoUrl.trim()) {
        videos.push({
          _id: batch._id + "_p",
          title: `${batch.name} - Primary Video`,
          url: batch.videoUrl.trim(),
          batchName: batch.name,
          teacher: batch.teacher || "",
          addedAt: batch.createdAt || "",
        });
      }
      // Multiple videos
      (batch.videos || []).forEach((v, i) => {
        if (v && v.url && v.url.trim()) {
          videos.push({
            _id: `${batch._id}_v${i}`,
            title: v.title || `Video ${i + 1}`,
            url: v.url.trim(),
            batchName: batch.name,
            teacher: batch.teacher || "",
            addedAt: v.addedAt || batch.createdAt || "",
          });
        }
      });
    });

    console.log(`🎯 Total videos to return: ${videos.length}`);
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      searchedCourse: decoded,
      totalBatches: allBatches.length,
      matchedBatches: matching.length,
      total: videos.length,
      videos,
      // Debug info
      debug: {
        allBatchCourses: allBatches.map((b) => ({
          name: b.name,
          course: b.course,
          videoCount: (b.videos || []).length + (b.videoUrl ? 1 : 0),
        })),
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ DEBUG: List all batches with courses + video counts
// =============================================
app.get("/api/batches/debug", (req, res) => {
  try {
    const data = readBatchesData();
    const summary = (data.batches || []).map((b) => ({
      _id: b._id,
      name: b.name,
      course: b.course,
      primaryVideo: b.videoUrl || "(none)",
      videosCount: (b.videos || []).length,
      videos: (b.videos || []).map((v) => ({
        title: v.title,
        url: v.url,
      })),
    }));

    res.status(200).json({
      success: true,
      totalBatches: summary.length,
      batches: summary,
    });
  } catch (error) {
    console.error("❌", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ DEBUG: List all batches
// =============================================
app.get("/api/batches/debug-list", (req, res) => {
  try {
    const data = readBatchesData();
    const list = (data.batches || []).map((b) => ({
      _id: b._id,
      name: b.name,
      course: b.course,
      hasPrimaryVideo: !!b.videoUrl,
      videosCount: (b.videos || []).length,
      videos: (b.videos || []).map((v) => ({
        title: v.title,
        url: v.url,
      })),
    }));
    res.json({ success: true, totalBatches: list.length, batches: list });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE / UPSERT grade
// =============================================
// ✅ GRADES — CREATE / UPDATE (Flexible: batch + regular students)
// =============================================
app.post("/api/grades/create", (req, res) => {
  try {
    console.log("📥 POST /api/grades/create");
    console.log("📝 Body:", req.body);

    const {
      studentId,
      studentName,
      studentRoll,
      batchId, // ✅ NEW
      courseId,
      courseTitle,
      courseCode,
      grad,
      classTest,
      midTerm,
      finalExam,
      teacher,
      remarks,
    } = req.body;

    if (!studentId || !courseId) {
      return res.status(400).json({
        success: false,
        message: "Student এবং Course আবশ্যক!",
      });
    }

    const data = readGradesData();

    // ✅ UPSERT — same student + course থাকলে update
    const existingIndex = data.grades.findIndex(
      (g) =>
        String(g.studentId) === String(studentId) &&
        String(g.courseId) === String(courseId),
    );

    if (existingIndex !== -1) {
      data.grades[existingIndex] = {
        ...data.grades[existingIndex],
        studentName: studentName || data.grades[existingIndex].studentName,
        studentRoll: studentRoll || data.grades[existingIndex].studentRoll,
        batchId: batchId || data.grades[existingIndex].batchId,
        courseTitle: courseTitle || data.grades[existingIndex].courseTitle,
        courseCode: courseCode || data.grades[existingIndex].courseCode,
        grad: grad !== undefined ? grad : data.grades[existingIndex].grad,
        classTest:
          classTest !== undefined
            ? classTest
            : data.grades[existingIndex].classTest,
        midTerm:
          midTerm !== undefined ? midTerm : data.grades[existingIndex].midTerm,
        finalExam:
          finalExam !== undefined
            ? finalExam
            : data.grades[existingIndex].finalExam,
        teacher:
          teacher !== undefined ? teacher : data.grades[existingIndex].teacher,
        remarks:
          remarks !== undefined ? remarks : data.grades[existingIndex].remarks,
        publishedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      writeGradesData(data);
      console.log("✅ Grade updated:", data.grades[existingIndex]._id);
      return res.status(200).json({
        success: true,
        message: "✅ Grade updated successfully!",
        grade: data.grades[existingIndex],
        updated: true,
      });
    }

    const newGrade = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      studentId: String(studentId),
      studentName: studentName || "",
      studentRoll: studentRoll || "",
      batchId: batchId ? String(batchId) : "",
      courseId: String(courseId),
      courseTitle: courseTitle || "",
      courseCode: courseCode || "",
      grad: grad || "N/A",
      classTest: classTest || "N/A",
      midTerm: midTerm || "N/A",
      finalExam: finalExam || "Pending",
      teacher: teacher || "",
      remarks: remarks || "",
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.grades.push(newGrade);
    writeGradesData(data);
    console.log("✅ Grade created:", newGrade._id);

    res.status(201).json({
      success: true,
      message: "✅ Grade published successfully!",
      grade: newGrade,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GRADES — Get all grades for a batch (Admin LMS)
// =============================================
app.get("/api/grades/batch/:batchId", (req, res) => {
  try {
    const { batchId } = req.params;
    console.log("📥 GET /api/grades/batch/", batchId);
    const data = readGradesData();
    const grades = (data.grades || []).filter(
      (g) => String(g.batchId) === String(batchId),
    );
    res.json({ success: true, total: grades.length, grades });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ALL GRADES
app.get("/api/grades/all", (req, res) => {
  try {
    const data = readGradesData();
    const grades = (data.grades || []).sort(
      (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt),
    );
    res.json({ success: true, total: grades.length, grades });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET GRADES FOR STUDENT
app.get("/api/grades/student/:studentId", (req, res) => {
  try {
    const { studentId } = req.params;
    console.log("📥 GET grades for student:", studentId);
    const data = readGradesData();
    const grades = (data.grades || []).filter(
      (g) => String(g.studentId) === String(studentId),
    );
    res.json({ success: true, total: grades.length, grades });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET GRADE FOR STUDENT + COURSE
app.get("/api/grades/student/:studentId/course/:courseId", (req, res) => {
  try {
    const { studentId, courseId } = req.params;
    console.log("📥 GET grade:", studentId, courseId);
    const data = readGradesData();
    const grade = (data.grades || []).find(
      (g) =>
        String(g.studentId) === String(studentId) &&
        String(g.courseId) === String(courseId),
    );
    res.json({ success: true, grade: grade || null });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE GRADE
app.put("/api/grades/update/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readGradesData();
    const index = data.grades.findIndex((g) => g._id === id);
    if (index === -1) {
      return res
        .status(404)
        .json({ success: false, message: "Grade not found!" });
    }
    data.grades[index] = {
      ...data.grades[index],
      ...req.body,
      _id: id,
      updatedAt: new Date().toISOString(),
    };
    writeGradesData(data);
    res.json({
      success: true,
      message: "✅ Grade updated!",
      grade: data.grades[index],
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE GRADE
app.delete("/api/grades/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readGradesData();
    const filtered = data.grades.filter((g) => g._id !== id);
    if (filtered.length === data.grades.length) {
      return res
        .status(404)
        .json({ success: false, message: "Grade not found!" });
    }
    data.grades = filtered;
    writeGradesData(data);
    res.json({ success: true, message: "✅ Grade deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ADMIN PROFILE by email
app.get("/api/admin-profile/:email", (req, res) => {
  try {
    const { email } = req.params;
    const decoded = decodeURIComponent(email).toLowerCase().trim();
    console.log("📥 GET /api/admin-profile/", decoded);

    const data = readAdminProfiles();
    const profile = (data.profiles || []).find(
      (p) => (p.email || "").toLowerCase().trim() === decoded,
    );

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
      });
    }

    console.log("✅ Profile found for:", decoded);
    res.json({ success: true, profile });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE or UPDATE admin profile (UPSERT)
app.post("/api/admin-profile/save", (req, res) => {
  try {
    console.log("📥 POST /api/admin-profile/save");
    console.log("📝 Body:", req.body);

    const {
      email,
      name,
      phone,
      designation,
      department,
      joinDate,
      bio,
      address,
      website,
      profileImage,
    } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email আবশ্যক!",
      });
    }

    const lowerEmail = email.toLowerCase().trim();
    const data = readAdminProfiles();

    const existingIndex = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === lowerEmail,
    );

    const profileData = {
      email: lowerEmail,
      name: name || "",
      phone: phone || "",
      designation: designation || "",
      department: department || "",
      joinDate: joinDate || "",
      bio: bio || "",
      address: address || "",
      website: website || "",
      profileImage: profileImage || "",
      updatedAt: new Date().toISOString(),
    };

    if (existingIndex !== -1) {
      // Update
      data.profiles[existingIndex] = {
        ...data.profiles[existingIndex],
        ...profileData,
      };
      writeAdminProfiles(data);
      console.log("✅ Profile updated:", lowerEmail);
      return res.json({
        success: true,
        message: "✅ Profile updated successfully!",
        profile: data.profiles[existingIndex],
        updated: true,
      });
    }

    // Create new
    const newProfile = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      ...profileData,
      createdAt: new Date().toISOString(),
    };

    data.profiles.push(newProfile);
    writeAdminProfiles(data);
    console.log("✅ Profile created:", lowerEmail);

    res.status(201).json({
      success: true,
      message: "✅ Profile created successfully!",
      profile: newProfile,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE single field
app.put("/api/admin-profile/update/:email", (req, res) => {
  try {
    const { email } = req.params;
    const lowerEmail = decodeURIComponent(email).toLowerCase().trim();
    console.log("📥 PUT /api/admin-profile/update/", lowerEmail);

    const data = readAdminProfiles();
    const index = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === lowerEmail,
    );

    if (index === -1) {
      return res.status(404).json({
        success: false,
        message: "Profile not found!",
      });
    }

    data.profiles[index] = {
      ...data.profiles[index],
      ...req.body,
      email: lowerEmail,
      updatedAt: new Date().toISOString(),
    };

    writeAdminProfiles(data);
    console.log("✅ Profile updated:", lowerEmail);

    res.json({
      success: true,
      message: "✅ Profile updated!",
      profile: data.profiles[index],
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE admin profile
app.delete("/api/admin-profile/delete/:email", (req, res) => {
  try {
    const { email } = req.params;
    const lowerEmail = decodeURIComponent(email).toLowerCase().trim();
    console.log("📥 DELETE /api/admin-profile/delete/", lowerEmail);

    const data = readAdminProfiles();
    const filtered = (data.profiles || []).filter(
      (p) => (p.email || "").toLowerCase().trim() !== lowerEmail,
    );

    if (filtered.length === data.profiles.length) {
      return res.status(404).json({
        success: false,
        message: "Profile not found!",
      });
    }

    data.profiles = filtered;
    writeAdminProfiles(data);

    console.log("✅ Profile deleted:", lowerEmail);
    res.json({ success: true, message: "✅ Profile deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ALL admin profiles (debug)
app.get("/api/admin-profiles/all", (req, res) => {
  try {
    const data = readAdminProfiles();
    res.json({
      success: true,
      total: (data.profiles || []).length,
      profiles: data.profiles || [],
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ ADMISSION REPORT — Dynamic from students
// =============================================
// =============================================
// ✅ ADMISSION REPORT — With Department Filter
// =============================================
// =============================================
// ✅ ADMISSION REPORT — students + batch_students (merged)
// =============================================
app.get("/api/admission-report/all", async (req, res) => {
  try {
    const { department } = req.query;
    console.log(
      "📥 GET /api/admission-report/all | department:",
      department || "All",
    );

    const studentsCollection = getCollection("students");
    const batchStudentsCollection = getCollection("batch_students");

    if (!studentsCollection) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    // ─── 1️⃣ Fetch students collection ───
    let students = await studentsCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    // ─── 2️⃣ Fetch batch_students collection ───
    let batchStudents = [];
    if (batchStudentsCollection) {
      batchStudents = await batchStudentsCollection
        .find({})
        .sort({ createdAt: -1 })
        .toArray();
    }

    // ─── 3️⃣ Batch map (batchId → batch info) ───
    const batchesData = readBatchesData();
    const batchMap = {};
    (batchesData.batches || []).forEach((b) => {
      batchMap[String(b._id)] = b;
    });

    // ─── 4️⃣ Map students collection ───
    // ─── 4️⃣ Map students collection — ALL FIELDS ───
    // ─── 4️⃣ Map students collection ───
    const studentRecords = students.map((s) => {
      const rawStatus = s.status || "Pending";
      let uiStatus = "Pending";
      if (rawStatus === "Active") uiStatus = "Approved";
      else if (rawStatus === "Rejected" || rawStatus === "Inactive")
        uiStatus = "Rejected";

      const admissionDate = s.admissionDate
        ? new Date(s.admissionDate).toISOString().split("T")[0]
        : s.createdAt
          ? new Date(s.createdAt).toISOString().split("T")[0]
          : "";

      return {
        id: s._id.toString(),
        _id: s._id.toString(),
        _source: "students",

        // ===== Basic =====
        studentName: s.name || "Unknown",
        studentId:
          s.studentId ||
          s.username ||
          s.roll ||
          s._id.toString().slice(-6).toUpperCase(),
        class: s.class || s.course || "N/A",
        course: s.course || "",
        department: s.department || "",
        batch: s.batch || "",
        subject: s.course || "General",
        applicationDate: admissionDate,
        status: uiStatus,
        rawStatus: rawStatus,

        // ===== Personal Info (সব ফিল্ড) =====
        fatherName: s.fatherName || "",
        motherName: s.motherName || "",
        guardianName: s.guardianName || s.fatherName || "",
        parentName: s.guardianName || s.fatherName || "",
        gender: s.gender || "",
        age: s.age || "",
        dobOrNid: s.dobOrNid || s.nationalId || "",
        dateOfBirth: s.dateOfBirth || "",
        occupation: s.occupation || "",
        maritalStatus: s.maritalStatus || "",

        // ===== Contact (সব ফিল্ড) =====
        email: s.email || "",
        phone: s.phone || "",
        parentPhone: s.guardianPhone || s.phone || "",
        guardianPhone: s.guardianPhone || "",
        address: s.presentAddress || s.address || "",
        presentAddress: s.presentAddress || s.address || "",
        permanentAddress: s.permanentAddress || "",
        country: s.country || "BD",

        // ===== Batch Info =====
        batchType: s.batchType || "",
        batchSchedule: s.batchSchedule || "",

        // ===== Payment (সব ফিল্ড) =====
        paymentMethod: s.paymentMethod || "",
        paymentType: s.paymentType || "",
        transactionId: s.transactionId || "",
        paidAmount: s.paidAmount || 0,
        dueAmount: s.dueAmount || 0,
        courseFee: s.courseFee || 0,
        scholarshipAmount: s.scholarshipAmount || 0,
        paymentStatus: s.paymentStatus || "Unpaid",
        paymentRemarks: s.paymentRemarks || "",
        paymentScreenshot: s.paymentScreenshot || "", // ✅ Payment Screenshot

        // ===== Notes =====
        notes: s.comments || s.notes || "",
      };
    });
    // ─── 5️⃣ Map batch_students collection ───
    const batchStudentRecords = batchStudents.map((s) => {
      const parentBatch = batchMap[String(s.batchId)] || {};
      const admissionDate = s.admissionDate
        ? new Date(s.admissionDate).toISOString().split("T")[0]
        : s.createdAt
          ? new Date(s.createdAt).toISOString().split("T")[0]
          : "";

      return {
        id: s._id.toString(),
        _id: s._id.toString(),
        _source: "batch_students", // ⬅️ NEW
        studentName: s.name || "Unknown",
        studentId: s.studentId || s._id.toString().slice(-6).toUpperCase(),
        class: parentBatch.name || "N/A",
        course: s.course || parentBatch.course || "",
        department: s.department || parentBatch.department || "",
        batch: parentBatch.name || "",
        subject: s.course || parentBatch.course || "General",
        applicationDate: admissionDate,
        status: "Approved", // batch_students সবসময় active
        rawStatus: "Active",
        parentName: "",
        parentPhone: s.phone || "",
        email: "",
        address: "",
        previousSchool: "",
        notes: s.notes || "",
        gender: "N/A",
        country: s.country || "BD",
      };
    });

    // ─── 6️⃣ Merge ───
    // ─── 6️⃣ Merge with DEDUPLICATION ───
    // একই student students + batch_students দুই জায়গায় থাকলে
    // শুধু students record রাখব (বেশি field আছে), batch_students duplicate বাদ দিব

    const existingKeys = new Set();
    studentRecords.forEach((r) => {
      if (r.studentId)
        existingKeys.add("sid:" + String(r.studentId).toLowerCase().trim());
      if (r.phone)
        existingKeys.add("ph:" + String(r.phone).replace(/\D/g, "").slice(-11));
      if (r.email)
        existingKeys.add("em:" + String(r.email).toLowerCase().trim());
    });

    const dedupedBatchStudents = batchStudentRecords.filter((r) => {
      const keys = [];
      if (r.studentId)
        keys.push("sid:" + String(r.studentId).toLowerCase().trim());
      if (r.parentPhone)
        keys.push("ph:" + String(r.parentPhone).replace(/\D/g, "").slice(-11));
      if (r.email) keys.push("em:" + String(r.email).toLowerCase().trim());
      // যেকোনো identifier মিললে duplicate → বাদ
      return !keys.some((k) => existingKeys.has(k));
    });

    let records = [...studentRecords, ...dedupedBatchStudents];

    console.log(
      `🔍 Dedupe: students=${studentRecords.length} + batch=${batchStudentRecords.length} → unique=${records.length} (removed ${batchStudentRecords.length - dedupedBatchStudents.length} duplicates)`,
    );

    // ─── 7️⃣ Department filter ───
    if (department && department !== "All") {
      const search = department.toLowerCase().trim();
      records = records.filter((r) => {
        const rDept = (r.department || "").toLowerCase();
        const rCourse = (r.course || "").toLowerCase();
        const rBatch = (r.batch || "").toLowerCase();
        return (
          rDept === search ||
          rCourse.includes(search) ||
          rBatch.includes(search) ||
          rCourse.split(",").some((c) => c.trim() === search)
        );
      });
    }

    // ─── 8️⃣ Sort by admission date DESC ───
    records.sort(
      (a, b) =>
        new Date(b.applicationDate || 0) - new Date(a.applicationDate || 0),
    );

    // ─── 9️⃣ Stats ───
    const total = records.length;
    const approved = records.filter((r) => r.status === "Approved").length;
    const pending = records.filter((r) => r.status === "Pending").length;
    const rejected = records.filter((r) => r.status === "Rejected").length;

    const now = new Date();
    const newThisMonth = records.filter((r) => {
      if (!r.applicationDate) return false;
      const d = new Date(r.applicationDate);
      return (
        d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
      );
    }).length;

    const monthNames = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    const monthlyMap = {};
    records.forEach((r) => {
      if (!r.applicationDate) return;
      const d = new Date(r.applicationDate);
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!monthlyMap[key]) {
        monthlyMap[key] = {
          month: monthNames[d.getMonth()],
          year: d.getFullYear(),
          applications: 0,
          approved: 0,
          rejected: 0,
          sortKey: d.getFullYear() * 12 + d.getMonth(),
        };
      }
      monthlyMap[key].applications++;
      if (r.status === "Approved") monthlyMap[key].approved++;
      if (r.status === "Rejected") monthlyMap[key].rejected++;
    });
    const monthlyData = Object.values(monthlyMap).sort(
      (a, b) => a.sortKey - b.sortKey,
    );

    const classMap = {};
    records.forEach((r) => {
      const cls = r.class || "Unknown";
      if (!classMap[cls]) {
        classMap[cls] = {
          class: cls,
          applications: 0,
          approved: 0,
          enrolled: 0,
        };
      }
      classMap[cls].applications++;
      if (r.status === "Approved") {
        classMap[cls].approved++;
        classMap[cls].enrolled++;
      }
    });
    const classWiseData = Object.values(classMap);

    const genderCount = { Male: 0, Female: 0, Other: 0 };
    records.forEach((r) => {
      const g = (r.gender || "").toLowerCase();
      if (g === "male") genderCount.Male++;
      else if (g === "female") genderCount.Female++;
      else if (g) genderCount.Other++;
    });

    const subjectMap = {};
    records.forEach((r) => {
      const subjects = String(r.course || r.subject || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      subjects.forEach((s) => {
        if (!subjectMap[s]) subjectMap[s] = 0;
        subjectMap[s]++;
      });
    });

    console.log(
      `✅ Total: ${records.length} (students: ${studentRecords.length}, batch_students: ${batchStudentRecords.length})`,
    );

    res.status(200).json({
      success: true,
      department: department || "All",
      stats: {
        totalApplications: total,
        approvedApplications: approved,
        pendingApplications: pending,
        rejectedApplications: rejected,
        totalStudents: approved,
        newStudents: newThisMonth,
        conversionRate: total > 0 ? Math.round((approved / total) * 100) : 0,
      },
      records,
      monthlyData,
      classWiseData,
      genderData: Object.entries(genderCount).map(([k, v]) => ({
        gender: k,
        count: v,
      })),
      subjectWiseData: Object.entries(subjectMap).map(([k, v]) => ({
        subject: k,
        count: v,
      })),
    });
  } catch (error) {
    console.error("❌ Admission report error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// Student attendence apis
// =============================================
// ✅ STUDENT ATTENDANCE — Student এর নিজের attendance
// Admin এর দেওয়া batch_classes attendance থেকে fetch করে
// =============================================
app.get("/api/student/attendance/:identifier", async (req, res) => {
  try {
    const { identifier } = req.params;
    const { studentId, phone, name } = req.query;

    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/student/attendance/", identifier);
    console.log("   Query:", { studentId, phone, name });

    const bsColl = getCollection("batch_students");
    if (!bsColl) {
      return res.status(500).json({ success: false, message: "DB not found" });
    }

    // ─── STEP 1: Student খুঁজি ───
    const orConditions = [];

    if (studentId && String(studentId).trim()) {
      const sid = String(studentId).trim();
      orConditions.push({ studentId: sid });
      orConditions.push({ studentId: { $regex: `^${sid}$`, $options: "i" } });
    }
    if (phone && String(phone).trim()) {
      const p = String(phone).trim();
      orConditions.push({ phone: p });
      const last11 = p.replace(/\D/g, "").slice(-11);
      if (last11.length === 11) {
        orConditions.push({ phone: { $regex: last11 + "$" } });
      }
    }
    if (name && String(name).trim() && name !== "Student") {
      orConditions.push({
        name: { $regex: `^${String(name).trim()}$`, $options: "i" },
      });
    }

    let student = null;
    if (orConditions.length > 0) {
      student = await bsColl.findOne({ $or: orConditions });
    }

    // identifier দিয়ে fallback
    if (!student && identifier) {
      try {
        student = await bsColl.findOne({ _id: new ObjectId(identifier) });
      } catch (e) {}
      if (!student) {
        student = await bsColl.findOne({
          studentId: { $regex: `^${identifier}$`, $options: "i" },
        });
      }
    }

    if (!student) {
      console.log("❌ Student not found");
      return res
        .status(404)
        .json({ success: false, message: "Student not found" });
    }

    console.log(`✅ Student: ${student.name} | Batch: ${student.batchId}`);

    const batchId = student.batchId;

    // ─── STEP 2: Batch info ───
    const batchesData = readBatchesData();
    const batch = (batchesData.batches || []).find(
      (b) => String(b._id) === String(batchId),
    );

    // ─── STEP 3: সব classes fetch ───
    const classesColl = getCollection("batch_classes");
    const classes = await classesColl
      .find({ batchId: String(batchId) })
      .sort({ classDate: 1 })
      .toArray();

    console.log(`📚 Classes found: ${classes.length}`);

    // ─── STEP 4: Student এর attendance extract করি ───
    const studentMongoId = student._id.toString();
    const studentCodeId = String(student.studentId || "").trim();
    const dayNames = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    const records = [];
    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLate = 0;

    classes.forEach((cls) => {
      (cls.attendance || []).forEach((att) => {
        // Student এর status বের করি — multiple key format handle করি
        let status =
          att.records?.[studentMongoId] || att.records?.[studentCodeId] || null;

        // যদি still না পাই — সব keys ঘুরে দেখি
        if (!status && att.records) {
          for (const [key, val] of Object.entries(att.records)) {
            if (
              key === studentMongoId ||
              key === studentCodeId ||
              String(key).toLowerCase() === studentCodeId.toLowerCase()
            ) {
              status = val;
              break;
            }
          }
        }

        if (!status) return;

        const dateObj = new Date(att.date);
        const dayName =
          cls.day ||
          (!isNaN(dateObj.getTime()) ? dayNames[dateObj.getDay()] : "");

        records.push({
          _id: `${cls._id}_${att.date}`,
          classId: cls._id,
          className: cls.name || "",
          classNo: cls.classNo || "",
          classDate: att.date,
          day: dayName,
          time: cls.time || "",
          type: "Regular Class",
          status: status.charAt(0).toUpperCase() + status.slice(1),
          rawStatus: status,
          markedAt: att.markedAt || "",
        });

        if (status === "present") totalPresent++;
        else if (status === "absent") totalAbsent++;
        else if (status === "late") totalLate++;
      });
    });

    // Sort newest first
    records.sort((a, b) => new Date(b.classDate) - new Date(a.classDate));

    const total = records.length;
    const percentage =
      total > 0 ? ((totalPresent / total) * 100).toFixed(2) : "0.00";

    console.log(
      `🎯 Total: ${total} | Present: ${totalPresent} | Absent: ${totalAbsent} | %: ${percentage}`,
    );
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      student: {
        _id: student._id,
        name: student.name,
        studentId: student.studentId,
        course: student.course || "",
      },
      batch: batch
        ? {
            _id: batch._id,
            name: batch.name,
            course: batch.course,
            code:
              batch.code ||
              String(batch.course || "")
                .substring(0, 8)
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, ""),
            teacher: batch.teacher || "",
            schedule: batch.schedule || "",
            status: batch.status || "Active",
            section: batch.section || "A",
            semester: batch.semester || "Fall 2026 (Jul-Dec)",
            classNo: batch.classNo || "",
          }
        : null,
      records,
      stats: {
        totalClass: total,
        totalPresent,
        totalAbsent,
        totalLate,
        percentage,
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GET ALL UNIQUE DEPARTMENTS/COURSES
// =============================================
app.get("/api/departments/all", async (req, res) => {
  try {
    console.log("📥 GET /api/departments/all");
    const studentsCollection = getCollection("students");
    const students = await studentsCollection.find({}).toArray();

    const departmentsSet = new Set();

    students.forEach((s) => {
      // Department field
      if (s.department && s.department.trim()) {
        departmentsSet.add(s.department.trim());
      }
      // Course names (split by comma)
      if (s.course) {
        String(s.course)
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean)
          .forEach((c) => departmentsSet.add(c));
      }
      // Batch
      if (s.batch && s.batch.trim()) {
        departmentsSet.add(s.batch.trim());
      }
    });

    const departments = Array.from(departmentsSet).sort();
    console.log(`✅ Found ${departments.length} unique departments/courses`);

    res.json({ success: true, total: departments.length, departments });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get("/api/departments/all", async (req, res) => {
  const studentsCollection = getCollection("students");
  const students = await studentsCollection.find({}).toArray();
  const depts = new Set();
  students.forEach((s) => {
    if (s.department) depts.add(s.department);
    if (s.course) {
      String(s.course)
        .split(",")
        .forEach((c) => depts.add(c.trim()));
    }
  });
  res.json({ success: true, departments: Array.from(depts).filter(Boolean) });
});

// ✅ Update status only (for approve/reject from Admission Report)
app.put("/api/admission-report/status/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    console.log("📥 PUT /api/admission-report/status/", id, "→", status);

    if (!["Active", "Pending", "Rejected", "Inactive"].includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid status!" });
    }

    const studentsCollection = getCollection("students");
    const result = await studentsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status, updatedAt: new Date() } },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    res.json({ success: true, message: "✅ Status updated!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// =============================================
// ✅ GET COURSE VIDEOS — IMPROVED MATCHING
// =============================================
app.get("/api/batches/course-videos/:courseName", (req, res) => {
  try {
    const { courseName } = req.params;
    const decoded = decodeURIComponent(courseName).trim();
    console.log("========================================");
    console.log("📥 GET /api/batches/course-videos/", decoded);

    const data = readBatchesData();
    const allBatches = data.batches || [];

    console.log(`📦 Total batches in DB: ${allBatches.length}`);
    allBatches.forEach((b, i) => {
      console.log(
        `   ${i + 1}. name="${b.name}" | course="${b.course}" | videos=${(b.videos || []).length} | primary="${b.videoUrl ? "yes" : "no"}"`,
      );
    });

    const searchLower = decoded.toLowerCase();

    // ✅ Flexible matching
    const matching = allBatches.filter((b) => {
      const bCourse = (b.course || "").toLowerCase().trim();
      const bName = (b.name || "").toLowerCase().trim();

      // Exact
      if (bCourse === searchLower || bName === searchLower) return true;
      // One contains other
      if (bCourse.includes(searchLower)) return true;
      if (searchLower.includes(bCourse) && bCourse.length > 2) return true;
      // Both share a word (>3 chars) - e.g., "Tajweed" in both
      const searchWords = searchLower.split(/\s+/).filter((w) => w.length > 3);
      const batchWords = bCourse.split(/\s+/).filter((w) => w.length > 3);
      if (searchWords.some((w) => batchWords.includes(w))) return true;

      return false;
    });

    console.log(`✅ Matched ${matching.length} batches`);

    const videos = [];
    matching.forEach((batch) => {
      // Primary
      if (batch.videoUrl && batch.videoUrl.trim()) {
        videos.push({
          _id: batch._id + "_primary",
          title: `${batch.name} - Primary Video`,
          url: batch.videoUrl,
          batchName: batch.name,
          teacher: batch.teacher || "",
          addedAt: batch.createdAt,
        });
      }
      // Multiple videos
      (batch.videos || []).forEach((v, i) => {
        videos.push({
          _id: `${batch._id}_v${i}`,
          title: v.title || `Video ${i + 1}`,
          url: v.url,
          batchName: batch.name,
          teacher: batch.teacher || "",
          addedAt: v.addedAt || batch.createdAt,
        });
      });
    });

    console.log(`🎯 Returning ${videos.length} videos`);
    console.log("========================================");

    res.status(200).json({
      success: true,
      searchedCourse: decoded,
      totalBatchesInDB: allBatches.length,
      matchedBatches: matching.length,
      total: videos.length,
      videos,
      // ✅ Debug info for frontend
      debug: {
        allBatchCourses: allBatches.map((b) => ({
          name: b.name,
          course: b.course,
          videosCount: (b.videos || []).length,
          hasPrimary: !!b.videoUrl,
        })),
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ BATCH STUDENTS — MongoDB Collection (batch_students)
// =============================================

// ✅ GET all batch students (optional filter by batchId)
// ✅ GET all batch students (optional filter by batchId)
app.get("/api/batch-students/all", async (req, res) => {
  try {
    const { batchId, department } = req.query;
    console.log("📥 GET /api/batch-students/all | batchId:", batchId || "All");

    const coll = getCollection("batch_students");
    const studentsColl = getCollection("students"); // ✅ ফুল ডাটার জন্য

    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const query = {};
    if (batchId) query.batchId = String(batchId);

    const allStudents = await coll
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    // ✅ নতুন ফিক্স: batch_students এর সাথে students কালেকশনের ফুল ডাটা মার্জ করা
    const enrichedStudents = await Promise.all(
      allStudents.map(async (s) => {
        if (s.studentDbId && studentsColl) {
          try {
            const fullData = await studentsColl.findOne({
              _id: new ObjectId(s.studentDbId),
            });
            if (fullData) {
              // ফুল ডাটা মার্জ করা, তবে _id এবং batchId আগেরটাই থাকবে
              return { ...fullData, ...s, _id: s._id, batchId: s.batchId };
            }
          } catch (e) {
            console.error("Error fetching full student data:", e);
          }
        }
        return s;
      }),
    );

    const keywords = getDepartmentKeywords(department);
    const students = keywords
      ? enrichedStudents.filter((s) => {
          const fields = [
            (s.course || "").toLowerCase(),
            (s.department || "").toLowerCase(),
          ];
          return keywords.some((kw) =>
            fields.some((f) => f.includes(kw.toLowerCase())),
          );
        })
      : enrichedStudents;

    // ✅ Auto-sync batch.students
    if (batchId) {
      try {
        const batchesData = readBatchesData();
        const bIdx = (batchesData.batches || []).findIndex(
          (b) => String(b._id) === String(batchId),
        );
        if (bIdx !== -1) {
          const realCount = await coll.countDocuments({
            batchId: String(batchId),
          });
          if (batchesData.batches[bIdx].students !== realCount) {
            batchesData.batches[bIdx].students = realCount;
            writeBatchesData(batchesData);
          }
        }
      } catch (e) {}
    }

    res.status(200).json({
      success: true,
      total: students.length,
      students,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ BATCH STUDENTS — MongoDB Collection (batch_students)
// =============================================

// ✅ GET all batch students (optional filter by batchId)

// ✅ UPDATE batch student
app.put("/api/batch-students/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/batch-students/update/", id);

    const coll = getCollection("batch_students");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    const result = await coll.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: new ObjectId(id) });
    res.status(200).json({ success: true, student: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE batch student
// ✅ DELETE batch student + auto-sync batch count
app.delete("/api/batch-students/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/batch-students/delete/", id);

    const coll = getCollection("batch_students");
    const student = await coll.findOne({ _id: new ObjectId(id) });
    if (!student) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const result = await coll.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    // ✅ Auto-sync batch.students count
    if (student.batchId) {
      try {
        const totalInBatch = await coll.countDocuments({
          batchId: String(student.batchId),
        });
        const batchesData = readBatchesData();
        const bIdx = (batchesData.batches || []).findIndex(
          (b) => String(b._id) === String(student.batchId),
        );
        if (bIdx !== -1) {
          batchesData.batches[bIdx].students = totalInBatch;
          batchesData.batches[bIdx].updatedAt = new Date().toISOString();
          writeBatchesData(batchesData);
          console.log(`🔄 Synced batch.students = ${totalInBatch}`);
        }
      } catch (e) {
        console.warn("⚠️ Sync failed:", e.message);
      }
    }

    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE ALL students of a batch (when deleting batch)
// ✅ DELETE ALL students of a batch
app.delete("/api/batch-students/delete-by-batch/:batchId", async (req, res) => {
  try {
    const { batchId } = req.params;
    const coll = getCollection("batch_students");
    const result = await coll.deleteMany({ batchId: String(batchId) });

    // ✅ Sync batch count to 0
    try {
      const batchesData = readBatchesData();
      const bIdx = (batchesData.batches || []).findIndex(
        (b) => String(b._id) === String(batchId),
      );
      if (bIdx !== -1) {
        batchesData.batches[bIdx].students = 0;
        batchesData.batches[bIdx].updatedAt = new Date().toISOString();
        writeBatchesData(batchesData);
      }
    } catch (e) {
      console.warn("⚠️ Sync failed:", e.message);
    }

    res.status(200).json({ success: true, deleted: result.deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ API Routes
// =============================================

// =============================================
// ✅ API Routes
// =============================================

// =============================================
// ✅ BATCH CLASSES — MongoDB Collection (batch_classes)
// =============================================

// ✅ CREATE class
// ✅ CREATE class
app.post("/api/batch-classes/create", async (req, res) => {
  try {
    console.log("📥 POST /api/batch-classes/create");
    console.log("📝 Body:", req.body);

    const {
      batchId,
      name,
      password,
      classNo, // ⬅️ NEW
      classDate, // ⬅️ NEW
      day,
      time,
      gender,
      teachers,
      teacher,
      meetingLink,
    } = req.body;

    // ✅ Support both formats
    const teachersList = Array.isArray(teachers)
      ? teachers.filter(Boolean)
      : teacher
        ? [teacher]
        : [];

    const coll = getCollection("batch_classes");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const newClass = {
      batchId: String(batchId),
      name: String(name).trim(),
      classNo: classNo || "", // ⬅️ MUST
      classDate: classDate || "", // ⬅️ MUST
      day: day || "Saturday",
      time: String(time).trim(),
      gender: gender || "Male",
      teachers: teachersList, // ⬅️ array bug fix
      teacher: teachersList[0] || "",
      meetingLink: meetingLink || "",
      attendance: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await coll.insertOne(newClass);
    console.log("✅ Class created:", result.insertedId);

    res.status(201).json({
      success: true,
      message: "✅ Class added successfully!",
      class: { ...newClass, _id: result.insertedId },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET all classes (filter by batchId)
app.get("/api/batch-classes/all", async (req, res) => {
  try {
    const { batchId } = req.query;
    console.log("📥 GET /api/batch-classes/all | batchId:", batchId || "All");

    const coll = getCollection("batch_classes");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const query = batchId ? { batchId: String(batchId) } : {};
    const classes = await coll.find(query).sort({ createdAt: 1 }).toArray();

    console.log(`✅ Found ${classes.length} classes`);
    res.status(200).json({ success: true, total: classes.length, classes });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE class
app.put("/api/batch-classes/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/batch-classes/update/", id);

    const coll = getCollection("batch_classes");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;
    delete updateData.batchId;

    // ✅ Auto-sync teacher field with teachers array (backward compat)
    if (Array.isArray(updateData.teachers)) {
      updateData.teachers = updateData.teachers.filter(Boolean);
      updateData.teacher = updateData.teachers[0] || "";
    } else if (updateData.teacher) {
      // If only old teacher field sent
      updateData.teachers = [updateData.teacher];
    }

    const result = await coll.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: new ObjectId(id) });
    res.status(200).json({ success: true, class: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE class
app.delete("/api/batch-classes/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/batch-classes/delete/", id);

    const coll = getCollection("batch_classes");
    const result = await coll.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE all classes of a batch
app.delete("/api/batch-classes/delete-by-batch/:batchId", async (req, res) => {
  try {
    const { batchId } = req.params;
    const coll = getCollection("batch_classes");
    const result = await coll.deleteMany({ batchId: String(batchId) });
    res.status(200).json({ success: true, deleted: result.deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ BULK: Set same fee for all students in a batch
app.put("/api/batch-students/bulk-set-fee/:batchId", async (req, res) => {
  try {
    const { batchId } = req.params;
    const { courseFee, monthlyFee } = req.body;

    const fee = Number(courseFee) || 0;
    const monthly = Number(monthlyFee) || fee;

    const coll = getCollection("batch_students");
    const students = await coll.find({ batchId: String(batchId) }).toArray();

    let updated = 0;
    for (const s of students) {
      const scholarship = Number(s.scholarshipAmount) || 0;
      const paid = Number(s.paidAmount) || 0;
      const due = Math.max(fee - scholarship - paid, 0);

      await coll.updateOne(
        { _id: s._id },
        {
          $set: {
            courseFee: fee,
            monthlyFee: monthly,
            dueAmount: due,
            updatedAt: new Date(),
          },
        },
      );
      updated++;
    }

    res.json({
      success: true,
      message: `✅ ${updated} students updated with fee ৳${fee}`,
      updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ SAVE attendance for a class + date
app.put("/api/batch-classes/attendance/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { date, records } = req.body;

    if (!date || !records) {
      return res.status(400).json({
        success: false,
        message: "Date এবং Records আবশ্যক!",
      });
    }

    const coll = getCollection("batch_classes");
    const cls = await coll.findOne({ _id: new ObjectId(id) });
    if (!cls) {
      return res
        .status(404)
        .json({ success: false, message: "Class not found!" });
    }

    const otherAtt = (cls.attendance || []).filter((a) => a.date !== date);
    const newAtt = [
      ...otherAtt,
      { date, records, markedAt: new Date().toISOString() },
    ];

    await coll.updateOne(
      { _id: new ObjectId(id) },
      { $set: { attendance: newAtt, updatedAt: new Date() } },
    );

    console.log("✅ Attendance saved for class:", id, "date:", date);
    res.status(200).json({ success: true, message: "✅ Attendance saved!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
app.use("/api/auth", authRoutes);
// app.use("/api/courses", courseRoutes); //
app.use("/api/assignments", assignmentRoutes);
app.use("/api/quizzes", quizRoutes);
app.use("/api/lessons", lessonRoutes);
app.use("/api/teacher-auth", require("./routes/teacherAuth"));
app.use("/api/student", studentRoutes);
app.use("/api/admin", adminRoutes);

// app.use("/api/admin-profile", adminProfileRoutes);

// =============================================
// ✅ BATCH MATERIALS — MongoDB Collection (batch_materials)
// Exam / Quiz / PDF upload for each batch
// =============================================

// ✅ CREATE material
app.post("/api/batch-materials/create", async (req, res) => {
  try {
    console.log("📥 POST /api/batch-materials/create");
    console.log("📝 Body:", req.body);

    const { batchId, type, title, url, date, classId, marks, totalMarks } =
      req.body;

    if (!batchId || !type || !title || !url) {
      return res.status(400).json({
        success: false,
        message: "Batch ID, Type, Title এবং URL/File আবশ্যক!",
      });
    }

    if (!["exam", "quiz", "pdf"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Type must be 'exam', 'quiz' or 'pdf'",
      });
    }

    const coll = getCollection("batch_materials");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const newMaterial = {
      batchId: String(batchId),
      type,
      title: String(title).trim(),
      url: String(url).trim(),
      date: date || new Date().toISOString().split("T")[0],
      classId: classId || null,
      marks:
        marks === "" || marks === null || marks === undefined
          ? null
          : Number(marks),
      totalMarks:
        totalMarks === "" || totalMarks === null || totalMarks === undefined
          ? null
          : Number(totalMarks),
      addedAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await coll.insertOne(newMaterial);
    console.log("✅ Material created:", result.insertedId);

    res.status(201).json({
      success: true,
      message: "✅ Material uploaded successfully!",
      material: { ...newMaterial, _id: result.insertedId },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET all materials (filter by batchId, type, classId)
app.get("/api/batch-materials/all", async (req, res) => {
  try {
    const { batchId, type, classId } = req.query;
    console.log(
      "📥 GET /api/batch-materials/all | batchId:",
      batchId || "All",
      "| type:",
      type || "All",
    );

    const coll = getCollection("batch_materials");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const query = {};
    if (batchId) query.batchId = String(batchId);
    if (type) query.type = type;
    if (classId) query.classId = classId;

    const materials = await coll.find(query).sort({ addedAt: -1 }).toArray();

    console.log(`✅ Found ${materials.length} materials`);
    res.status(200).json({
      success: true,
      total: materials.length,
      materials,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE material
app.put("/api/batch-materials/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/batch-materials/update/", id);

    const coll = getCollection("batch_materials");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;
    delete updateData.batchId;

    const result = await coll.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: new ObjectId(id) });
    res.status(200).json({ success: true, material: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE single material
app.delete("/api/batch-materials/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/batch-materials/delete/", id);

    const coll = getCollection("batch_materials");
    const result = await coll.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// =============================================
// ✅ STUDENT ACADEMIC DATA — Get batch data by course
// =============================================
// =============================================
// ✅ STUDENT ACADEMIC DATA — Get batch data by course
// Smart matching: handle multiple courses, partial match
// =============================================
app.get("/api/student/academic/:courseName", async (req, res) => {
  try {
    const { courseName } = req.params;
    const decoded = decodeURIComponent(courseName).trim();
    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/student/academic/", `"${decoded}"`);

    // ✅ Split search term by comma — handle "Qaida Nooraniya, Bakarah Hifz"
    const searchTerms = decoded
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    console.log("🔍 Search terms:", searchTerms);

    const data = readBatchesData();
    const allBatches = data.batches || [];
    console.log(`📦 Total batches: ${allBatches.length}`);

    // ✅ Match ANY search term against batch course/name
    const matchingBatches = allBatches.filter((b) => {
      const bCourse = (b.course || "").toLowerCase().trim();
      const bName = (b.name || "").toLowerCase().trim();

      return searchTerms.some((search) => {
        if (!search) return false;

        // Exact match
        if (bCourse === search || bName === search) return true;

        // Contains match
        if (bCourse && (bCourse.includes(search) || search.includes(bCourse)))
          return true;
        if (bName && (bName.includes(search) || search.includes(bName)))
          return true;

        // Word-level match (>3 chars)
        const sw = search.split(/\s+/).filter((w) => w.length > 3);
        const bw = bCourse.split(/\s+/).filter((w) => w.length > 3);
        if (sw.some((w) => bw.includes(w))) return true;

        return false;
      });
    });

    const batchIds = matchingBatches.map((b) => String(b._id));
    console.log(`✅ Matched batches: ${matchingBatches.length}`);
    matchingBatches.forEach((b) => {
      console.log(`   → "${b.name}" | course: "${b.course}" | _id: ${b._id}`);
    });

    // ────────────────────────────────────────
    // 1️⃣ Videos from batch_videos collection
    // ────────────────────────────────────────
    const videosColl = getCollection("batch_videos");
    let videos = [];
    if (videosColl && batchIds.length > 0) {
      videos = await videosColl
        .find({ batchId: { $in: batchIds } })
        .sort({ addedAt: -1 })
        .toArray();
    }

    // Legacy videos from batches.json
    const legacyVideos = [];
    matchingBatches.forEach((batch) => {
      if (batch.videoUrl && batch.videoUrl.trim()) {
        legacyVideos.push({
          _id: batch._id + "_p",
          title: `${batch.name} - Primary Video`,
          url: batch.videoUrl.trim(),
          batchName: batch.name,
          teacher: batch.teacher || "",
          addedAt: batch.createdAt || "",
        });
      }
      (batch.videos || []).forEach((v, i) => {
        if (v && v.url && v.url.trim()) {
          legacyVideos.push({
            _id: `${batch._id}_v${i}`,
            title: v.title || `Video ${i + 1}`,
            url: v.url.trim(),
            batchName: batch.name,
            teacher: batch.teacher || "",
            addedAt: v.addedAt || batch.createdAt || "",
          });
        }
      });
    });

    const allVideos = [...videos, ...legacyVideos];
    console.log(`🎬 Videos found: ${allVideos.length}`);

    // ────────────────────────────────────────
    // 2️⃣ Materials from batch_materials
    // ────────────────────────────────────────
    const materialsColl = getCollection("batch_materials");
    let materials = [];
    if (materialsColl && batchIds.length > 0) {
      materials = await materialsColl
        .find({ batchId: { $in: batchIds } })
        .sort({ addedAt: -1 })
        .toArray();
    }

    // ────────────────────────────────────────
    // 3️⃣ Classes from batch_classes
    // ────────────────────────────────────────
    const classesColl = getCollection("batch_classes");
    let classes = [];
    if (classesColl && batchIds.length > 0) {
      classes = await classesColl
        .find({ batchId: { $in: batchIds } })
        .sort({ createdAt: 1 })
        .toArray();
    }

    // Enrich classes with batch info
    const enrichedClasses = classes.map((cls) => {
      const parent = matchingBatches.find(
        (b) => String(b._id) === String(cls.batchId),
      );
      return {
        ...cls,
        batchName: parent?.name || "",
        course: parent?.course || "",
      };
    });

    // Split materials by type
    const exams = materials.filter((m) => m.type === "exam");
    const quizzes = materials.filter((m) => m.type === "quiz");
    const pdfs = materials.filter((m) => m.type === "pdf");

    console.log(
      `🎯 Final → Videos: ${allVideos.length}, Classes: ${enrichedClasses.length}, Exams: ${exams.length}, Quizzes: ${quizzes.length}, PDFs: ${pdfs.length}`,
    );
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      searchedCourse: decoded,
      searchTerms,
      matchedBatches: matchingBatches.map((b) => ({
        _id: b._id,
        name: b.name,
        course: b.course,
        teacher: b.teacher,
        schedule: b.schedule,
        status: b.status,
      })),
      videos: allVideos,
      materials: {
        all: materials,
        exams,
        quizzes,
        pdfs,
      },
      classes: enrichedClasses,
      stats: {
        totalVideos: allVideos.length,
        totalExams: exams.length,
        totalQuizzes: quizzes.length,
        totalPdfs: pdfs.length,
        totalClasses: enrichedClasses.length,
        totalMaterials: materials.length,
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// backend/index.js — পুরনো /api/student/my-academic replace করুন
app.get("/api/student/my-academic", async (req, res) => {
  try {
    const { id, studentId, phone, name, username, course } = req.query;
    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/student/my-academic");
    console.log("   id:", id || "-", "| studentId:", studentId || "-");
    console.log("   phone:", phone || "-", "| name:", name || "-");

    const bsColl = getCollection("batch_students");
    if (!bsColl) {
      return res.status(500).json({
        success: false,
        message: "batch_students collection not found",
      });
    }

    // ─── Step 1: Multi-identifier OR conditions ───
    const orConditions = [];

    // (a) Main student _id → studentDbId reference
    if (id && String(id).trim()) {
      orConditions.push({ studentDbId: String(id).trim() });
    }

    // (b) Phone (exact + last-11 fallback for BD format)
    if (phone && String(phone).trim()) {
      const cleanPhone = String(phone).trim();
      orConditions.push({ phone: cleanPhone });
      const last11 = cleanPhone.replace(/\D/g, "").slice(-11);
      if (last11.length === 11) {
        orConditions.push({ phone: { $regex: last11 + "$" } });
      }
    }

    // (c) studentId (exact, case-insensitive)
    if (studentId && String(studentId).trim()) {
      const sid = String(studentId).trim();
      orConditions.push({ studentId: sid });
      orConditions.push({
        studentId: { $regex: `^${sid}$`, $options: "i" },
      });
    }

    // (d) Name (exact first, then first-word partial)
    if (name && String(name).trim() && name !== "Student") {
      const nm = String(name).trim();
      orConditions.push({ name: { $regex: `^${nm}$`, $options: "i" } });
      const firstName = nm.split(/\s+/)[0];
      if (firstName && firstName.length > 3) {
        orConditions.push({
          name: { $regex: `^${firstName}`, $options: "i" },
        });
      }
    }

    if (orConditions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No search criteria provided",
      });
    }

    console.log(`🔍 Search: ${orConditions.length} conditions`);
    const matchedBatchStudents = await bsColl
      .find({ $or: orConditions })
      .toArray();

    console.log(
      `🎯 Matched ${matchedBatchStudents.length} batch_student records`,
    );
    matchedBatchStudents.forEach((m) => {
      console.log(
        `   → name:"${m.name}" | studentId:"${m.studentId}" | phone:"${m.phone}" | batchId:"${m.batchId}"`,
      );
    });

    // ─── Step 2: Batch IDs ───
    const batchIds = [
      ...new Set(
        matchedBatchStudents.map((m) => String(m.batchId)).filter(Boolean),
      ),
    ];
    console.log(`📦 Batch IDs:`, batchIds);

    // ─── Step 3: Content from MongoDB (only this student's batches) ───
    let videos = [];
    let materials = [];
    let classes = [];

    if (batchIds.length > 0) {
      const videosColl = getCollection("batch_videos");
      const materialsColl = getCollection("batch_materials");
      const classesColl = getCollection("batch_classes");

      if (videosColl) {
        videos = await videosColl
          .find({ batchId: { $in: batchIds } })
          .sort({ addedAt: -1 })
          .toArray();
      }
      if (materialsColl) {
        materials = await materialsColl
          .find({ batchId: { $in: batchIds } })
          .sort({ addedAt: -1 })
          .toArray();
      }
      if (classesColl) {
        classes = await classesColl
          .find({ batchId: { $in: batchIds } })
          .sort({ createdAt: 1 })
          .toArray();
      }
    }

    // ─── Step 4: Batch info + LEGACY videos from batches.json ───
    const allBatches = readBatchesData().batches || [];
    const studentBatches = allBatches.filter((b) =>
      batchIds.includes(String(b._id)),
    );

    // ⬅️ এইটাই MISSING ছিল — পুরনো batches.json এর videos
    const legacyVideos = [];
    studentBatches.forEach((batch) => {
      if (batch.videoUrl && batch.videoUrl.trim()) {
        legacyVideos.push({
          _id: batch._id + "_p",
          title: `${batch.name} - Primary Video`,
          url: batch.videoUrl.trim(),
          batchName: batch.name,
          course: batch.course || "",
          teacher: batch.teacher || "",
          addedAt: batch.createdAt || "",
        });
      }
      (batch.videos || []).forEach((v, i) => {
        if (v && v.url && v.url.trim()) {
          legacyVideos.push({
            _id: `${batch._id}_v${i}`,
            title: v.title || `Video ${i + 1}`,
            url: v.url.trim(),
            batchName: batch.name,
            course: batch.course || "",
            teacher: batch.teacher || "",
            addedAt: v.addedAt || batch.createdAt || "",
          });
        }
      });
    });

    // ─── Combine + dedupe videos (URL-based) ───
    const seenUrls = new Set();
    const allVideos = [];
    [...videos, ...legacyVideos].forEach((v) => {
      if (v.url && !seenUrls.has(v.url)) {
        seenUrls.add(v.url);
        allVideos.push(v);
      }
    });

    // ─── Enrich classes with batch info ───
    const enrichedClasses = classes.map((cls) => {
      const parent = studentBatches.find(
        (b) => String(b._id) === String(cls.batchId),
      );
      return {
        ...cls,
        batchName: parent?.name || "",
        course: parent?.course || "",
      };
    });

    const exams = materials.filter((m) => m.type === "exam");
    const quizzes = materials.filter((m) => m.type === "quiz");
    const pdfs = materials.filter((m) => m.type === "pdf");

    console.log(
      `✅ Final → Videos: ${allVideos.length}, Classes: ${enrichedClasses.length}, Exams: ${exams.length}, Quizzes: ${quizzes.length}, PDFs: ${pdfs.length}`,
    );
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      matchedBatchStudents: matchedBatchStudents.map((m) => ({
        name: m.name,
        studentId: m.studentId,
        phone: m.phone,
        batchId: m.batchId,
      })),
      batchIds,
      batches: studentBatches.map((b) => ({
        _id: b._id,
        name: b.name,
        course: b.course,
        teacher: b.teacher,
        schedule: b.schedule,
        status: b.status,
      })),
      videos: allVideos,
      materials: { all: materials, exams, quizzes, pdfs },
      classes: enrichedClasses,
      stats: {
        totalVideos: allVideos.length,
        totalExams: exams.length,
        totalQuizzes: quizzes.length,
        totalPdfs: pdfs.length,
        totalClasses: enrichedClasses.length,
        totalMaterials: materials.length,
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// =============================================
// ✅ STUDENT ACADEMIC — ALL DATA (No filter — সব student সব দেখবে)
// =============================================
app.get("/api/student/academic-all", async (req, res) => {
  try {
    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/student/academic-all (ALL data)");

    // 1️⃣ Get ALL batches
    const data = readBatchesData();
    const allBatches = data.batches || [];
    const batchIds = allBatches.map((b) => String(b._id));
    console.log(`📦 Total batches: ${allBatches.length}`);

    // 2️⃣ Videos from batch_videos collection
    const videosColl = getCollection("batch_videos");
    let videos = [];
    if (videosColl && batchIds.length > 0) {
      videos = await videosColl
        .find({ batchId: { $in: batchIds } })
        .sort({ addedAt: -1 })
        .toArray();
    }

    // Legacy videos from batches.json
    const legacyVideos = [];
    allBatches.forEach((batch) => {
      if (batch.videoUrl && batch.videoUrl.trim()) {
        legacyVideos.push({
          _id: batch._id + "_p",
          title: `${batch.name} - Primary Video`,
          url: batch.videoUrl.trim(),
          batchName: batch.name,
          course: batch.course || "",
          teacher: batch.teacher || "",
          addedAt: batch.createdAt || "",
        });
      }
      (batch.videos || []).forEach((v, i) => {
        if (v && v.url && v.url.trim()) {
          legacyVideos.push({
            _id: `${batch._id}_v${i}`,
            title: v.title || `Video ${i + 1}`,
            url: v.url.trim(),
            batchName: batch.name,
            course: batch.course || "",
            teacher: batch.teacher || "",
            addedAt: v.addedAt || batch.createdAt || "",
          });
        }
      });
    });

    // 3️⃣ Materials from batch_materials collection
    const materialsColl = getCollection("batch_materials");
    let materials = [];
    if (materialsColl && batchIds.length > 0) {
      materials = await materialsColl
        .find({ batchId: { $in: batchIds } })
        .sort({ addedAt: -1 })
        .toArray();
    }

    // 4️⃣ Classes from batch_classes collection
    const classesColl = getCollection("batch_classes");
    let classes = [];
    if (classesColl && batchIds.length > 0) {
      classes = await classesColl
        .find({ batchId: { $in: batchIds } })
        .sort({ createdAt: 1 })
        .toArray();
    }

    // Enrich classes with batch info (course name)
    const enrichedClasses = classes.map((cls) => {
      const parentBatch = allBatches.find(
        (b) => String(b._id) === String(cls.batchId),
      );
      return {
        ...cls,
        batchName: parentBatch?.name || "",
        course: parentBatch?.course || "",
      };
    });

    // Combine videos
    const allVideos = [...videos, ...legacyVideos];

    // Separate materials
    const exams = materials.filter((m) => m.type === "exam");
    const quizzes = materials.filter((m) => m.type === "quiz");
    const pdfs = materials.filter((m) => m.type === "pdf");

    console.log(
      `🎯 Videos: ${allVideos.length}, Exams: ${exams.length}, Quizzes: ${quizzes.length}, PDFs: ${pdfs.length}, Classes: ${enrichedClasses.length}`,
    );
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      batches: allBatches.map((b) => ({
        _id: b._id,
        name: b.name,
        course: b.course,
        teacher: b.teacher,
        schedule: b.schedule,
        status: b.status,
      })),
      videos: allVideos,
      materials: {
        all: materials,
        exams,
        quizzes,
        pdfs,
      },
      classes: enrichedClasses,
      stats: {
        totalVideos: allVideos.length,
        totalExams: exams.length,
        totalQuizzes: quizzes.length,
        totalPdfs: pdfs.length,
        totalClasses: enrichedClasses.length,
        totalMaterials: materials.length,
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE all materials of a batch (cascade delete)
app.delete(
  "/api/batch-materials/delete-by-batch/:batchId",
  async (req, res) => {
    try {
      const { batchId } = req.params;
      const coll = getCollection("batch_materials");
      const result = await coll.deleteMany({ batchId: String(batchId) });
      console.log(
        `✅ Deleted ${result.deletedCount} materials for batch ${batchId}`,
      );
      res.status(200).json({ success: true, deleted: result.deletedCount });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  },
);

// ✅ STATS — count by type for a batch
app.get("/api/batch-materials/stats/:batchId", async (req, res) => {
  try {
    const { batchId } = req.params;
    const coll = getCollection("batch_materials");

    const [pdfCount, quizCount, examCount] = await Promise.all([
      coll.countDocuments({ batchId: String(batchId), type: "pdf" }),
      coll.countDocuments({ batchId: String(batchId), type: "quiz" }),
      coll.countDocuments({ batchId: String(batchId), type: "exam" }),
    ]);

    res.status(200).json({
      success: true,
      stats: {
        pdf: pdfCount,
        quiz: quizCount,
        exam: examCount,
        total: pdfCount + quizCount + examCount,
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================
// ✅ STUDENT DASHBOARD — Academic এর exact search logic দিয়ে
// studentDbId, phone, studentId, name — 4টাই search করে
// ============================================================
app.get("/api/student/dashboard-full", async (req, res) => {
  try {
    const { id, studentId, phone, name, username } = req.query;
    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/student/dashboard-full");
    console.log("   id:", id || "-", "| studentId:", studentId || "-");
    console.log("   phone:", phone || "-", "| name:", name || "-");

    const bsColl = getCollection("batch_students");
    if (!bsColl) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    // ✅ Academic এর মতো same OR conditions
    const orConditions = [];

    // (a) studentDbId ← id থেকে
    if (id && String(id).trim()) {
      orConditions.push({ studentDbId: String(id).trim() });
    }

    // (b) phone — exact + last 11
    if (phone && String(phone).trim()) {
      const cleanPhone = String(phone).trim();
      orConditions.push({ phone: cleanPhone });
      const last11 = cleanPhone.replace(/\D/g, "").slice(-11);
      if (last11.length === 11) {
        orConditions.push({ phone: { $regex: last11 + "$" } });
      }
    }

    // (c) studentId — exact + case insensitive
    if (studentId && String(studentId).trim()) {
      const sid = String(studentId).trim();
      orConditions.push({ studentId: sid });
      orConditions.push({
        studentId: { $regex: `^${sid}$`, $options: "i" },
      });
    }

    // (d) name — exact + first word
    if (name && String(name).trim() && name !== "Student") {
      const nm = String(name).trim();
      orConditions.push({ name: { $regex: `^${nm}$`, $options: "i" } });
      const firstName = nm.split(/\s+/)[0];
      if (firstName && firstName.length > 3) {
        orConditions.push({
          name: { $regex: `^${firstName}`, $options: "i" },
        });
      }
    }

    if (orConditions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No search criteria provided",
      });
    }

    console.log(
      `🔍 Searching batch_students with ${orConditions.length} conditions`,
    );

    // ✅ STEP 1: batch_students এ খুঁজো
    let studentData = await bsColl.findOne({ $or: orConditions });
    let sourceCollection = studentData ? "batch_students" : null;

    // ✅ STEP 2: না পেলে students collection
    if (!studentData) {
      console.log("⚠️ Not in batch_students, trying students...");
      const sColl = getCollection("students");
      if (sColl) {
        const sOr = [];
        if (id) {
          try {
            sOr.push({ _id: new ObjectId(String(id).trim()) });
          } catch {}
        }
        if (studentId) {
          sOr.push({
            studentId: {
              $regex: `^${String(studentId).trim()}$`,
              $options: "i",
            },
          });
        }
        if (phone) sOr.push({ phone: String(phone).trim() });
        if (username) sOr.push({ username: String(username).trim() });

        if (sOr.length > 0) {
          studentData = await sColl.findOne({ $or: sOr });
          if (studentData) {
            sourceCollection = "students";
            console.log(`✅ Found in students: ${studentData.name}`);
          }
        }
      }
    }

    // ✅ STEP 3: না পেলে tazweed/najera
    if (!studentData) {
      for (const cn of ["basic_tazweed_students", "najera_batch_students"]) {
        const c = getCollection(cn);
        if (!c) continue;
        const sOr = [];
        if (id) {
          try {
            sOr.push({ _id: new ObjectId(String(id).trim()) });
          } catch {}
        }
        if (studentId) sOr.push({ studentId: String(studentId).trim() });
        if (phone) sOr.push({ phone: String(phone).trim() });
        if (sOr.length > 0) {
          studentData = await c.findOne({ $or: sOr });
          if (studentData) {
            sourceCollection = cn;
            console.log(`✅ Found in ${cn}: ${studentData.name}`);
            break;
          }
        }
      }
    }

    if (!studentData) {
      console.log("❌ Not found in any collection");
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    console.log(`✅ Found: ${studentData.name} in ${sourceCollection}`);

    // ✅ STEP 4: Parent batch info (batch_students হলে)
    let batchInfo = null;
    let batchClasses = [];

    if (sourceCollection === "batch_students" && studentData.batchId) {
      const batchesData = readBatchesData();
      batchInfo = (batchesData.batches || []).find(
        (b) => String(b._id) === String(studentData.batchId),
      );

      const classesColl = getCollection("batch_classes");
      if (classesColl) {
        batchClasses = await classesColl
          .find({ batchId: String(studentData.batchId) })
          .sort({ createdAt: 1 })
          .toArray();
      }
    }

    // ✅ STEP 5: Payment calculation
    const fromMonths = (studentData.paidMonths || []).reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );
    const paid =
      fromMonths > 0 ? fromMonths : Number(studentData.paidAmount) || 0;
    const fee =
      Number(studentData.courseFee) || Number(studentData.monthlyFee) || 0;
    const scholarship = Number(studentData.scholarshipAmount) || 0;
    const due = Math.max(fee - scholarship - paid, 0);

    let autoStatus = studentData.paymentStatus;
    if (!autoStatus) {
      if (due === 0 && paid > 0) autoStatus = "Paid";
      else if (paid > 0) autoStatus = "Partial";
      else autoStatus = "Unpaid";
    }

    const { password: _, ...safeStudent } = studentData;

    console.log(`💰 Fee: ${fee} | Paid: ${paid} | Due: ${due}`);
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      source: sourceCollection,
      student: {
        ...safeStudent,
        paidAmount: paid,
        dueAmount: due,
        courseFee: fee,
        scholarshipAmount: scholarship,
        paymentStatus: autoStatus,
        // Batch info
        batchName: batchInfo?.name || "",
        batchCourse: batchInfo?.course || "",
        batchTeacher: batchInfo?.teacher || "",
        batchSchedule: batchInfo?.schedule || "",
        batchStatus: batchInfo?.status || "",
        batchClasses,
      },
    });
  } catch (error) {
    console.error("❌ Dashboard-full error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// ✅ CREATE batch student
// ✅ CREATE batch student — with scholarship + auto due
// ✅ CREATE batch student — with scholarship + auto due + auto-sync batch count
app.post("/api/batch-students/create", async (req, res) => {
  try {
    console.log("📥 POST /api/batch-students/create");
    console.log("📝 Body:", req.body);

    const {
      batchId,
      name,
      studentId,
      phone,
      country,
      course,
      password,
      department,
      paymentStatus,
      scholarshipAmount,
      scholarshipNote,
      courseFee,
      monthlyFee,
      paidAmount,
      admissionDate,
      paymentMethod,
      transactionId,
      notes,
      batchSchedule,
    } = req.body;

    if (!batchId || !name) {
      return res.status(400).json({
        success: false,
        message: "Batch ID এবং Student Name আবশ্যক!",
      });
    }

    const coll = getCollection("batch_students");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    // ✅ Duplicate check
    if (studentId && String(studentId).trim()) {
      const dup = await coll.findOne({
        studentId: String(studentId).trim(),
      });
      if (dup) {
        return res.status(400).json({
          success: false,
          message: `Student ID "${studentId}" ইতিমধ্যে ব্যবহৃত! 🎲 Auto button দিয়ে নতুন ID নিন।`,
        });
      }
    }

    const fee = Number(courseFee) || 0;
    const scholarship = Number(scholarshipAmount) || 0;
    const paid = Number(paidAmount) || 0;
    const due = Math.max(fee - scholarship - paid, 0);

    let autoStatus = paymentStatus || "Unpaid";
    if (!paymentStatus) {
      if (due === 0 && paid > 0) autoStatus = "Paid";
      else if (paid > 0) autoStatus = "Partial";
      else autoStatus = "Unpaid";
    }

    const paidMonths = [];
    if (paid > 0) {
      paidMonths.push({
        _id: "pay_" + Date.now(),
        month: admissionDate
          ? String(admissionDate).slice(0, 7)
          : new Date().toISOString().slice(0, 7),
        amount: paid,
        method: paymentMethod || "Cash",
        note: notes || "Initial payment",
        paidAt: new Date().toISOString(),
      });
    }

    const newStudent = {
      batchId: String(batchId),
      name: String(name).trim(),
      studentId:
        (studentId && String(studentId).trim()) ||
        `S-${Date.now().toString().slice(-5)}`,
      phone: phone || "",
      country: country || "BD",
      course: course || "",
      department: department || "",
      password: (password && String(password).trim()) || "",
      scholarshipAmount: scholarship,
      scholarshipNote: scholarshipNote || "",
      courseFee: fee,
      monthlyFee: Number(monthlyFee) || fee,
      paidAmount: paid,
      dueAmount: due,
      paymentStatus: autoStatus,
      paymentMethod: paymentMethod || "",
      transactionId: transactionId || "",
      notes: notes || "",
      batchSchedule: batchSchedule || "",
      admissionDate: admissionDate || new Date().toISOString(),
      status: "Active",
      paidMonths,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await coll.insertOne(newStudent);
    console.log("✅ Batch student created:", result.insertedId);

    // ✅ Auto-sync batch count
    let batchStudentCount = 1;
    try {
      batchStudentCount = await coll.countDocuments({
        batchId: String(batchId),
      });
      const batchesData = readBatchesData();
      const bIdx = (batchesData.batches || []).findIndex(
        (b) => String(b._id) === String(batchId),
      );
      if (bIdx !== -1) {
        batchesData.batches[bIdx].students = batchStudentCount;
        batchesData.batches[bIdx].updatedAt = new Date().toISOString();
        writeBatchesData(batchesData);
        console.log(`🔄 Synced batch.students = ${batchStudentCount}`);
      }
    } catch (syncErr) {
      console.warn("⚠️ Sync failed:", syncErr.message);
    }

    res.status(201).json({
      success: true,
      message: "✅ Student added successfully!",
      student: { ...newStudent, _id: result.insertedId },
      batchStudentCount, // ⬅️ এই ফিল্ডটাই "?" এর বদলে number দেখাবে
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ FIND batch_student by identifiers (for student dashboard)
app.get("/api/batch-students/find-by-identifier", async (req, res) => {
  try {
    const { id, studentId, phone, name } = req.query;
    console.log("📥 GET /api/batch-students/find-by-identifier");
    console.log("   id:", id || "-", "| studentId:", studentId || "-");

    const coll = getCollection("batch_students");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const orConditions = [];

    // (a) MongoDB _id
    if (id && String(id).trim()) {
      try {
        orConditions.push({ _id: new ObjectId(id.trim()) });
      } catch (e) {}
    }

    // (b) studentId — exact + case insensitive
    if (studentId && String(studentId).trim()) {
      const sid = String(studentId).trim();
      orConditions.push({ studentId: sid });
      orConditions.push({ studentId: { $regex: `^${sid}$`, $options: "i" } });
    }

    // (c) phone — exact + last 11
    if (phone && String(phone).trim()) {
      const p = String(phone).trim();
      orConditions.push({ phone: p });
      const last11 = p.replace(/\D/g, "").slice(-11);
      if (last11.length === 11) {
        orConditions.push({ phone: { $regex: last11 + "$" } });
      }
    }

    // (d) name
    if (name && String(name).trim()) {
      orConditions.push({
        name: { $regex: `^${String(name).trim()}$`, $options: "i" },
      });
    }

    if (orConditions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No search criteria provided",
      });
    }

    const found = await coll.findOne({ $or: orConditions });
    if (!found) {
      return res.status(404).json({
        success: false,
        message: "Student not found in batch_students",
      });
    }

    // ✅ Also fetch the parent batch
    const batchesData = readBatchesData();
    const parentBatch = (batchesData.batches || []).find(
      (b) => String(b._id) === String(found.batchId),
    );

    console.log("✅ Found:", found.name, "| Batch:", parentBatch?.name);

    res.status(200).json({
      success: true,
      student: {
        ...found,
        batchName: parentBatch?.name || "",
        batchCourse: parentBatch?.course || "",
        batchTeacher: parentBatch?.teacher || "",
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================
// ✅ ADD PAYMENT — Student pays → update batch_students
// Frontend Online Payment থেকে call হবে
// ============================================================
app.post("/api/batch-students/add-payment", async (req, res) => {
  try {
    console.log("════════════════════════════════════════");
    console.log("📥 POST /api/batch-students/add-payment");
    console.log("📝 Body:", req.body);

    const { id, studentId, phone, name, amount, method, note, month } =
      req.body;

    // ✅ Validate amount
    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "সঠিক amount দিন (0 এর বেশি)",
      });
    }

    const coll = getCollection("batch_students");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    // ✅ Multi-identifier search (same as Academic)
    const orConditions = [];

    if (id && String(id).trim()) {
      try {
        orConditions.push({ _id: new ObjectId(String(id).trim()) });
      } catch (e) {}
      orConditions.push({ studentDbId: String(id).trim() });
    }

    if (studentId && String(studentId).trim()) {
      const sid = String(studentId).trim();
      orConditions.push({ studentId: sid });
      orConditions.push({
        studentId: { $regex: `^${sid}$`, $options: "i" },
      });
    }

    if (phone && String(phone).trim()) {
      const p = String(phone).trim();
      orConditions.push({ phone: p });
      const last11 = p.replace(/\D/g, "").slice(-11);
      if (last11.length === 11) {
        orConditions.push({ phone: { $regex: last11 + "$" } });
      }
    }

    if (name && String(name).trim() && name !== "Student") {
      const nm = String(name).trim();
      orConditions.push({ name: { $regex: `^${nm}$`, $options: "i" } });
    }

    if (orConditions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No search criteria provided",
      });
    }

    // ✅ Find student
    const student = await coll.findOne({ $or: orConditions });
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found in batch_students",
      });
    }

    console.log(`✅ Found student: ${student.name} (${student._id})`);

    // ✅ Build payment record
    const paymentRecord = {
      _id: "pay_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      month: month || new Date().toISOString().slice(0, 7),
      amount: payAmount,
      method: method || "bKash",
      note: note || "",
      paidAt: new Date().toISOString(),
    };

    // ✅ Add to paidMonths
    const updatedPaidMonths = [...(student.paidMonths || []), paymentRecord];

    // ✅ Recalculate paid/due
    const totalPaid = updatedPaidMonths.reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );
    const fee = Number(student.courseFee) || Number(student.monthlyFee) || 0;
    const scholarship = Number(student.scholarshipAmount) || 0;
    const due = Math.max(fee - scholarship - totalPaid, 0);

    // ✅ Auto payment status
    let autoStatus = "Unpaid";
    if (due === 0 && totalPaid > 0) autoStatus = "Paid";
    else if (totalPaid > 0) autoStatus = "Partial";

    // ✅ Update student
    await coll.updateOne(
      { _id: student._id },
      {
        $set: {
          paidMonths: updatedPaidMonths,
          paidAmount: totalPaid,
          dueAmount: due,
          paymentStatus: autoStatus,
          paymentMethod: method || student.paymentMethod || "",
          updatedAt: new Date(),
        },
      },
    );

    const updated = await coll.findOne({ _id: student._id });

    console.log(
      `💰 Payment added: ৳${payAmount} | Total Paid: ৳${totalPaid} | Due: ৳${due} | Status: ${autoStatus}`,
    );
    console.log("════════════════════════════════════════");

    res.status(201).json({
      success: true,
      message: `✅ Payment of ৳${payAmount} recorded successfully!`,
      payment: paymentRecord,
      student: {
        _id: updated._id,
        name: updated.name,
        paidAmount: updated.paidAmount,
        dueAmount: updated.dueAmount,
        paymentStatus: updated.paymentStatus,
        paidMonths: updated.paidMonths,
      },
    });
  } catch (error) {
    console.error("❌ Payment error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ============================================================
// ✅ STUDENT FULL PROFILE — Multi-source unified endpoint
// Academic এর মতো multi-identifier search করে সম্পূর্ণ data দেয়
// ============================================================
app.get("/api/student/full-profile", async (req, res) => {
  try {
    const { id, studentId, phone, name, username, course } = req.query;

    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/student/full-profile");
    console.log("   id:", id || "-", "| studentId:", studentId || "-");
    console.log("   phone:", phone || "-", "| name:", name || "-");
    console.log("   username:", username || "-");

    let studentData = null;
    let sourceCollection = null;

    // ─── STEP 1: batch_students collection এ খোঁজো ───
    const bsColl = getCollection("batch_students");
    if (bsColl) {
      const orConditions = [];

      if (id && String(id).trim()) {
        try {
          orConditions.push({ _id: new ObjectId(String(id).trim()) });
        } catch (e) {}
      }

      if (studentId && String(studentId).trim()) {
        const sid = String(studentId).trim();
        orConditions.push({ studentId: sid });
        orConditions.push({
          studentId: { $regex: `^${sid}$`, $options: "i" },
        });
      }

      if (phone && String(phone).trim()) {
        const p = String(phone).trim();
        orConditions.push({ phone: p });
        const last11 = p.replace(/\D/g, "").slice(-11);
        if (last11.length === 11) {
          orConditions.push({ phone: { $regex: last11 + "$" } });
        }
      }

      if (name && String(name).trim() && name !== "Student") {
        const nm = String(name).trim();
        orConditions.push({
          name: { $regex: `^${nm}$`, $options: "i" },
        });
        const firstName = nm.split(/\s+/)[0];
        if (firstName && firstName.length > 3) {
          orConditions.push({
            name: { $regex: `^${firstName}`, $options: "i" },
          });
        }
      }

      if (orConditions.length > 0) {
        const found = await bsColl.findOne({ $or: orConditions });
        if (found) {
          studentData = found;
          sourceCollection = "batch_students";
          console.log(`✅ Found in batch_students: ${found.name}`);
        }
      }
    }

    // ─── STEP 2: না পেলে students collection ───
    if (!studentData) {
      const sColl = getCollection("students");
      if (sColl) {
        const orConditions = [];
        if (id && String(id).trim()) {
          try {
            orConditions.push({ _id: new ObjectId(String(id).trim()) });
          } catch (e) {}
        }
        if (studentId && String(studentId).trim()) {
          orConditions.push({
            studentId: {
              $regex: `^${String(studentId).trim()}$`,
              $options: "i",
            },
          });
        }
        if (phone && String(phone).trim()) {
          orConditions.push({ phone: String(phone).trim() });
        }
        if (username && String(username).trim()) {
          orConditions.push({ username: String(username).trim() });
        }

        if (orConditions.length > 0) {
          const found = await sColl.findOne({ $or: orConditions });
          if (found) {
            studentData = found;
            sourceCollection = "students";
            console.log(`✅ Found in students: ${found.name}`);
          }
        }
      }
    }

    // ─── STEP 3: না পেলে basic_tazweed / najera ───
    if (!studentData) {
      for (const collName of [
        "basic_tazweed_students",
        "najera_batch_students",
      ]) {
        const c = getCollection(collName);
        if (!c) continue;
        const orConditions = [];
        if (id && String(id).trim()) {
          try {
            orConditions.push({ _id: new ObjectId(String(id).trim()) });
          } catch (e) {}
        }
        if (studentId && String(studentId).trim()) {
          orConditions.push({ studentId: String(studentId).trim() });
        }
        if (phone && String(phone).trim()) {
          orConditions.push({ phone: String(phone).trim() });
        }
        if (orConditions.length > 0) {
          const found = await c.findOne({ $or: orConditions });
          if (found) {
            studentData = found;
            sourceCollection = collName;
            console.log(`✅ Found in ${collName}: ${found.name}`);
            break;
          }
        }
      }
    }

    if (!studentData) {
      console.log("❌ Student not found in any collection");
      return res.status(404).json({
        success: false,
        message: "Student not found in any collection",
      });
    }

    // ─── STEP 4: Batch info (batch_students হলে) ───
    let batchInfo = null;
    let batchClasses = [];

    if (sourceCollection === "batch_students" && studentData.batchId) {
      const batchesData = readBatchesData();
      batchInfo = (batchesData.batches || []).find(
        (b) => String(b._id) === String(studentData.batchId),
      );

      const classesColl = getCollection("batch_classes");
      if (classesColl) {
        batchClasses = await classesColl
          .find({ batchId: String(studentData.batchId) })
          .sort({ createdAt: 1 })
          .toArray();
      }
    }

    // ─── STEP 5: Payment calculation ───
    const fromMonths = (studentData.paidMonths || []).reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );
    const paid =
      fromMonths > 0 ? fromMonths : Number(studentData.paidAmount) || 0;
    const fee =
      Number(studentData.courseFee) || Number(studentData.monthlyFee) || 0;
    const scholarship = Number(studentData.scholarshipAmount) || 0;
    const due = Math.max(fee - scholarship - paid, 0);

    // Auto payment status
    let autoStatus = studentData.paymentStatus;
    if (!autoStatus) {
      if (due === 0 && paid > 0) autoStatus = "Paid";
      else if (paid > 0) autoStatus = "Partial";
      else autoStatus = "Unpaid";
    }

    const { password: _, ...safeStudent } = studentData;

    console.log(
      `✅ Final → ${studentData.name} | Fee: ${fee} | Paid: ${paid} | Due: ${due}`,
    );
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      source: sourceCollection,
      student: {
        ...safeStudent,
        paidAmount: paid,
        dueAmount: due,
        courseFee: fee,
        scholarshipAmount: scholarship,
        paymentStatus: autoStatus,
        // Batch info
        batchName: batchInfo?.name || "",
        batchCourse: batchInfo?.course || "",
        batchTeacher: batchInfo?.teacher || "",
        batchSchedule: batchInfo?.schedule || "",
        batchStatus: batchInfo?.status || "",
        batchClasses,
      },
    });
  } catch (error) {
    console.error("❌ Full profile error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Teacher dashboard apis
// ✅ DELETE FULL TEACHER PROFILE

app.delete("/api/teacher-profile/delete/:email", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const data = readTeacherProfiles();
    const filtered = (data.profiles || []).filter(
      (p) => (p.email || "").toLowerCase().trim() !== email,
    );
    if (filtered.length === data.profiles.length)
      return res.status(404).json({ success: false, message: "Not found!" });
    data.profiles = filtered;
    writeTeacherProfiles(data);
    res.json({ success: true, message: "✅ Profile deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ STUDENT ACADEMIC BY BATCH — Query param version (multi-identifier)
// =============================================

// =============================================
// ✅ BATCH VIDEOS — MongoDB Collection (batch_videos)
// =============================================

// ✅ CREATE video
app.post("/api/batch-videos/create", async (req, res) => {
  try {
    console.log("📥 POST /api/batch-videos/create");
    console.log("📝 Body:", req.body);

    const { batchId, title, url } = req.body;

    if (!batchId || !title || !url) {
      return res.status(400).json({
        success: false,
        message: "Batch ID, Title এবং URL আবশ্যক!",
      });
    }

    const coll = getCollection("batch_videos");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const newVideo = {
      batchId: String(batchId),
      title: String(title).trim(),
      url: String(url).trim(),
      addedAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await coll.insertOne(newVideo);
    console.log("✅ Video created:", result.insertedId);

    res.status(201).json({
      success: true,
      message: "✅ Video added successfully!",
      video: { ...newVideo, _id: result.insertedId },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET all videos (filter by batchId)
app.get("/api/batch-videos/all", async (req, res) => {
  try {
    const { batchId } = req.query;
    console.log("📥 GET /api/batch-videos/all | batchId:", batchId || "All");

    const coll = getCollection("batch_videos");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const query = batchId ? { batchId: String(batchId) } : {};
    const videos = await coll.find(query).sort({ addedAt: -1 }).toArray();

    console.log(`✅ Found ${videos.length} videos`);
    res.status(200).json({ success: true, total: videos.length, videos });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE video
app.put("/api/batch-videos/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/batch-videos/update/", id);

    const coll = getCollection("batch_videos");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;
    delete updateData.batchId;

    const result = await coll.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: new ObjectId(id) });
    res.status(200).json({ success: true, video: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE single video
app.delete("/api/batch-videos/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/batch-videos/delete/", id);

    const coll = getCollection("batch_videos");
    const result = await coll.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE all videos of a batch
app.delete("/api/batch-videos/delete-by-batch/:batchId", async (req, res) => {
  try {
    const { batchId } = req.params;
    const coll = getCollection("batch_videos");
    const result = await coll.deleteMany({ batchId: String(batchId) });
    console.log(
      `✅ Deleted ${result.deletedCount} videos for batch ${batchId}`,
    );
    res.status(200).json({ success: true, deleted: result.deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ DEBUG — Student data structure দেখা
// =============================================
app.get("/api/debug-student-departments", async (req, res) => {
  try {
    const studentsColl = getCollection("students");
    const students = await studentsColl.find({}).toArray();

    const summary = students.map((s) => ({
      _id: s._id,
      name: s.name,
      department: s.department || "(empty)",
      course: s.course || "(empty)",
      batch: s.batch || "(empty)",
      status: s.status,
    }));

    // Unique department values
    const uniqueDepts = [
      ...new Set(students.map((s) => s.department).filter(Boolean)),
    ];
    const uniqueCourses = [
      ...new Set(students.map((s) => s.course).filter(Boolean)),
    ];

    res.json({
      success: true,
      totalStudents: students.length,
      uniqueDepartments: uniqueDepts,
      uniqueCourses: uniqueCourses,
      students: summary,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ DEBUG — সব collection-এর count একসাথে
// =============================================
app.get("/api/debug-all-collections-count", async (req, res) => {
  try {
    const collections = [
      "students",
      "batch_students",
      "basic_tazweed_students",
      "najera_batch_students",
    ];

    const results = {};

    for (const name of collections) {
      try {
        const coll = getCollection(name);
        if (coll) {
          const count = await coll.countDocuments();
          const sample = await coll.findOne({});
          results[name] = {
            count,
            hasData: count > 0,
            sampleDoc: sample
              ? {
                  _id: sample._id,
                  name: sample.name,
                  department: sample.department || "(none)",
                  course: sample.course || "(none)",
                  batchId: sample.batchId || "(none)",
                }
              : null,
          };
        } else {
          results[name] = { error: "collection not found" };
        }
      } catch (e) {
        results[name] = { error: e.message };
      }
    }

    res.json({
      success: true,
      databaseName: getDB()?.databaseName || "unknown",
      collections: results,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get("/api/teacher-attendance/stats", (req, res) => {
  try {
    const { month, year, department } = req.query; // ✅ department যোগ
    const data = readAttData();
    let records = data.attendance || [];
    let allTeachers = getFullAttTeachers();

    // ✅ Department filter — teachers এর department/subject দেখে
    if (department && department !== "All") {
      const keywords = getDepartmentKeywords(department);
      allTeachers = allTeachers.filter((t) => {
        const fields = [
          (t.department || "").toLowerCase(),
          (t.subject || "").toLowerCase(),
        ];
        return keywords.some((kw) =>
          fields.some((f) => f.includes(kw.toLowerCase())),
        );
      });
    }

    if (month !== undefined && year !== undefined) {
      records = records.filter((r) => {
        const d = new Date(r.date);
        return (
          d.getMonth() === parseInt(month) && d.getFullYear() === parseInt(year)
        );
      });
    }

    const stats = allTeachers.map((t) => {
      const tr = records.filter((r) => String(r.teacherId) === String(t.id));
      const present = tr.filter((r) => r.status === "Present").length;
      const absent = tr.filter((r) => r.status === "Absent").length;
      const late = tr.filter((r) => r.status === "Late").length;
      const leave = tr.filter((r) => r.status === "Leave").length;
      const total = tr.length;
      const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

      return {
        teacherId: t.id,
        teacherName: t.name,
        teacherCode: t.teacherId,
        department: t.department || "",
        subject: t.subject || "",
        total,
        present,
        absent,
        late,
        leave,
        percentage,
      };
    });

    res
      .status(200)
      .json({ success: true, department: department || "All", stats });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ ONE-TIME MIGRATION: Set department on all existing students
// =============================================

// ✅ একবার চালানোর migration — পুরনো student-দের department set করে
app.get("/api/migrate/set-departments", async (req, res) => {
  try {
    const coll = getCollection("students");
    const students = await coll.find({}).toArray();
    let updated = 0;

    for (const s of students) {
      if (s.department && s.department.trim()) continue;

      const c = String(s.course || "").toLowerCase();
      let dept = "";

      if (
        c.includes("qaida") ||
        c.includes("nazera") ||
        c.includes("najera") ||
        c.includes("bakarah") ||
        c.includes("tajweed") ||
        c.includes("quran for elders")
      )
        dept = "Elders";
      else if (c.includes("quran studies") || c.includes("hifzul quran"))
        dept = "Quran Studies";
      else if (
        c.includes("alimiya") ||
        c.includes("dawra") ||
        c.includes("tafsir") ||
        c.includes("fiqh") ||
        c.includes("hadith")
      )
        dept = "Alimiya";
      else if (c.includes("diploma")) dept = "Diploma";

      if (dept) {
        await coll.updateOne(
          { _id: s._id },
          { $set: { department: dept, updatedAt: new Date() } },
        );
        updated++;
      }
    }

    res.json({ success: true, updated, total: students.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ GET STUDENTS BY DEPARTMENT (New Admission filter)
// =============================================
app.get("/api/students/by-department/:deptKey", async (req, res) => {
  try {
    const { deptKey } = req.params;
    const decodedKey = decodeURIComponent(deptKey).trim();
    console.log("📥 GET /api/students/by-department/", decodedKey);

    const studentsCollection = getCollection("students");
    if (!studentsCollection) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    const allStudents = await studentsCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    const filtered = allStudents.filter((s) => {
      const deptField = (s.department || "").toLowerCase().trim();
      const courseStr = String(s.course || "").toLowerCase();
      const key = decodedKey.toLowerCase();

      if (deptField === key) return true;
      if (courseStr.includes(key)) return true;
      return false;
    });

    const sanitized = filtered.map((s) => {
      const { password, ...rest } = s;
      return rest;
    });

    console.log(`✅ Found ${sanitized.length} students for "${decodedKey}"`);
    res.status(200).json({
      success: true,
      total: sanitized.length,
      students: sanitized,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ FEE RECORDS API — MongoDB (fees collection)
// =============================================

// ✅ CREATE
app.post("/api/fees/create", async (req, res) => {
  try {
    const {
      department,
      type,
      studentName,
      studentId,
      class: className,
      batch,
      subject,
      month,
      year,
      amount,
      paidAmount,
      paymentDate,
      paymentMethod,
      transactionId,
      notes,
      invoiceNumber,
      collectedBy,
    } = req.body;

    if (!department || !studentName || !amount) {
      return res.status(400).json({
        success: false,
        message: "department, studentName, amount আবশ্যক!",
      });
    }

    const coll = getCollection("fees");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const paid = Number(paidAmount) || 0;
    const total = Number(amount) || 0;
    const due = Math.max(total - paid, 0);
    const status = due <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";

    const newFee = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      department: String(department).trim(),
      type: type || "admin",
      studentName: String(studentName).trim(),
      studentId: studentId || "",
      class: className || "",
      batch: batch || "",
      subject: subject || "",
      month: month || "",
      year: Number(year) || new Date().getFullYear(),
      amount: total,
      paidAmount: paid,
      dueAmount: due,
      status,
      paymentDate:
        paid > 0 ? paymentDate || new Date().toISOString().split("T")[0] : null,
      paymentMethod: paid > 0 ? paymentMethod || "" : null,
      transactionId:
        paid > 0
          ? transactionId || `TXN${Date.now().toString().slice(-6)}`
          : null,
      notes: notes || "",
      invoiceNumber: invoiceNumber || "",
      collectedBy: collectedBy || "",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await coll.insertOne(newFee);
    console.log(
      `✅ Fee created: ${newFee.studentName} (${department}/${type})`,
    );
    res.status(201).json({ success: true, fee: newFee });
  } catch (error) {
    console.error("❌ Fee create error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ALL — department + type filter
app.get("/api/fees/all", async (req, res) => {
  try {
    const { department, type } = req.query;
    console.log(
      "📥 GET /api/fees/all | dept:",
      department || "All",
      "| type:",
      type || "All",
    );

    const coll = getCollection("fees");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const query = {};
    if (department && department !== "All") query.department = department;
    if (type) query.type = type;

    const fees = await coll.find(query).sort({ createdAt: -1 }).toArray();
    console.log(`✅ Found ${fees.length} fees`);

    res.status(200).json({
      success: true,
      department: department || "All",
      type: type || "All",
      total: fees.length,
      fees,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE
app.put("/api/fees/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("fees");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    if (
      updateData.amount !== undefined ||
      updateData.paidAmount !== undefined
    ) {
      const existing = await coll.findOne({ _id: id });
      if (existing) {
        const total = Number(updateData.amount ?? existing.amount) || 0;
        const paid = Number(updateData.paidAmount ?? existing.paidAmount) || 0;
        const due = Math.max(total - paid, 0);
        updateData.dueAmount = due;
        updateData.status = due <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
      }
    }

    const result = await coll.updateOne({ _id: id }, { $set: updateData });
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: id });
    res.status(200).json({ success: true, fee: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/fees/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("fees");
    const result = await coll.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ INVOICE API — MongoDB (invoices collection)
// =============================================

// ✅ CREATE
app.post("/api/invoices/create", async (req, res) => {
  try {
    const {
      department,
      invoiceNumber,
      studentName,
      studentId,
      class: className,
      batch,
      subject,
      month,
      year,
      amount,
      paidAmount,
      dueAmount,
      issueDate,
      dueDate,
      paymentDate,
      paymentMethod,
      transactionId,
      notes,
      items,
      subtotal,
      tax,
      total,
    } = req.body;

    if (!department || !studentName || !amount) {
      return res.status(400).json({
        success: false,
        message: "department, studentName, amount আবশ্যক!",
      });
    }

    const coll = getCollection("invoices");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const paid = Number(paidAmount) || 0;
    const tot = Number(amount) || 0;
    const due = Math.max(tot - paid, 0);
    const status = due <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";

    const newInvoice = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      department: String(department).trim(),
      invoiceNumber: invoiceNumber || `INV-${Date.now()}`,
      studentName: String(studentName).trim(),
      studentId: studentId || "",
      class: className || "",
      batch: batch || "",
      subject: subject || "",
      month: month || "",
      year: Number(year) || new Date().getFullYear(),
      amount: tot,
      paidAmount: paid,
      dueAmount: due,
      status,
      issueDate: issueDate || new Date().toISOString().split("T")[0],
      dueDate: dueDate || "",
      paymentDate:
        paid > 0 ? paymentDate || new Date().toISOString().split("T")[0] : null,
      paymentMethod: paid > 0 ? paymentMethod || "" : null,
      transactionId:
        paid > 0
          ? transactionId || `TXN${Date.now().toString().slice(-6)}`
          : null,
      notes: notes || "",
      items: Array.isArray(items) ? items : [],
      subtotal: Number(subtotal) || tot,
      tax: Number(tax) || 0,
      total: Number(total) || tot,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await coll.insertOne(newInvoice);
    console.log(
      `✅ Invoice created: ${newInvoice.invoiceNumber} (${department})`,
    );

    res.status(201).json({ success: true, invoice: newInvoice });
  } catch (error) {
    console.error("❌ Invoice create error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ALL — department filter
app.get("/api/invoices/all", async (req, res) => {
  try {
    const { department } = req.query;
    console.log("📥 GET /api/invoices/all | dept:", department || "All");

    const coll = getCollection("invoices");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const query = {};
    if (department && department !== "All") query.department = department;

    const invoices = await coll.find(query).sort({ createdAt: -1 }).toArray();
    console.log(`✅ Found ${invoices.length} invoices`);

    res.status(200).json({
      success: true,
      department: department || "All",
      total: invoices.length,
      invoices,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE
app.put("/api/invoices/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("invoices");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    // Auto-recalc
    if (
      updateData.amount !== undefined ||
      updateData.paidAmount !== undefined
    ) {
      const existing = await coll.findOne({ _id: id });
      if (existing) {
        const tot = Number(updateData.amount ?? existing.amount) || 0;
        const paid = Number(updateData.paidAmount ?? existing.paidAmount) || 0;
        const due = Math.max(tot - paid, 0);
        updateData.dueAmount = due;
        updateData.status = due <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
      }
    }

    const result = await coll.updateOne({ _id: id }, { $set: updateData });
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: id });
    res.status(200).json({ success: true, invoice: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/invoices/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("invoices");
    const result = await coll.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Line ~26 এর কাছাকাছি (app.use(cors(...)) এর পরে)
// ✅ PDF files serve (lecture sheets, etc.)
app.use("/pdfs", express.static(path.join(__dirname, "pdfs")));
// =============================================
// ✅ AUTO-SEED: Elders Running Batches
// Server start হলেই auto-create হবে
// =============================================
// =============================================
// ✅ AUTO-SEED: Elders Running Batches (FIXED - ONLY 4 BATCHES)
// =============================================

app.use(
  cors({
    origin: "*",
    credentials: true,
  }),
);

// ✅ ✅ ✅ DEBUG ENDPOINT — এখানে যোগ করুন ✅ ✅ ✅
app.get("/api/debug/ssl-env", (req, res) => {
  const rawStoreId = process.env.SSLCOMMERZ_STORE_ID;
  const rawPasswd = process.env.SSLCOMMERZ_STORE_PASSWD;

  res.json({
    SSLCOMMERZ_STORE_ID: {
      value: rawStoreId || "❌ UNDEFINED",
      length: rawStoreId?.length || 0,
    },
    SSLCOMMERZ_STORE_PASSWD: {
      exists: !!rawPasswd,
      length: rawPasswd?.length || 0,
    },
    SSL_STORE_ID_OLD: process.env.SSL_STORE_ID || "❌ UNDEFINED",
    SSLCOMMERZ_IS_LIVE: process.env.SSLCOMMERZ_IS_LIVE || "❌ UNDEFINED",
    NODE_ENV: process.env.NODE_ENV,
    PORT: process.env.PORT,
    cwd: process.cwd(),
    __dirname: __dirname,
    all_SSL_keys: Object.keys(process.env).filter(
      (k) =>
        k.toUpperCase().includes("SSL") || k.toUpperCase().includes("STORE"),
    ),
  });
});

// ✅ Get ALL teacher profiles — verify separation
// ✅ GET ALL TEACHERS (With phone and profileImage)
app.get("/api/teacher-profiles/all", (req, res) => {
  try {
    const data = readTeacherProfiles();
    const profiles = data.profiles || [];
    res.json({ success: true, total: profiles.length, profiles: profiles });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.delete("/api/teacher-profile/by-id/:id", (req, res) => {
  try {
    const data = readTeacherProfiles();
    const filtered = (data.profiles || []).filter(
      (p) => p._id !== req.params.id,
    );
    if (filtered.length === data.profiles.length)
      return res.status(404).json({ success: false, message: "Not found!" });
    data.profiles = filtered;
    writeTeacherProfiles(data);
    res.json({ success: true, message: "✅ Teacher deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Delete profile by _id (safer than email)
app.delete("/api/teacher-profile/by-id/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readTeacherProfiles();
    const filtered = (data.profiles || []).filter((p) => p._id !== id);

    if (filtered.length === data.profiles.length) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.profiles = filtered;
    writeTeacherProfiles(data);
    res.json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
// ✅ GET ALL TEACHERS (ফ্রন্টএন্ডে লিস্ট দেখানোর জন্য)
// ✅ GET ALL TEACHERS (Simplified)
app.get("/api/teacher-profiles/all", (req, res) => {
  try {
    const data = readTeacherProfiles();
    res.json({
      success: true,
      total: (data.profiles || []).length,
      profiles: data.profiles || [],
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE TEACHER BY ID (সঠিকভাবে ডিলিট করার জন্য)
app.delete("/api/teacher-profile/by-id/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readTeacherProfiles();
    const filtered = (data.profiles || []).filter((p) => p._id !== id);

    if (filtered.length === data.profiles.length) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.profiles = filtered;
    writeTeacherProfiles(data);
    res.json({ success: true, message: "✅ Teacher deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ SET KPI Scores (Admin)
app.post("/api/teacher-kpi/set-scores/:email", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const { month, scores, notes } = req.body;
    // month format: "2026-10"

    if (!month || !scores) {
      return res.status(400).json({
        success: false,
        message: "month (YYYY-MM) এবং scores আবশ্যক!",
      });
    }

    const data = readTeacherProfiles();
    const idx = (data.profiles || []).findIndex(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );

    if (idx === -1) {
      return res
        .status(404)
        .json({ success: false, message: "Teacher not found!" });
    }

    const teacher = data.profiles[idx];
    const config = teacher.kpiConfig || DEFAULT_KPI_CONFIG;

    // Calculate weighted score + breakdown
    const { kpiScore, breakdown } = calculateKpiScore(scores, config);

    // Save (একই মাসের পুরানো score replace)
    if (!teacher.kpiScores) teacher.kpiScores = [];
    teacher.kpiScores = teacher.kpiScores.filter((s) => s.month !== month);
    teacher.kpiScores.push({
      _id: "kpi_" + Date.now(),
      month,
      scores: { ...scores },
      kpiScore,
      breakdown,
      notes: notes || "",
      createdAt: new Date().toISOString(),
    });

    data.profiles[idx] = teacher;
    writeTeacherProfiles(data);

    console.log(`✅ KPI saved: ${email} | ${month} | Score: ${kpiScore}%`);

    res.json({
      success: true,
      message: `✅ KPI scores saved! Total score: ${kpiScore}%`,
      kpiScore,
      breakdown,
    });
  } catch (error) {
    console.error("❌ KPI save error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET KPI Scores
app.get("/api/teacher-kpi/scores/:email", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const { month } = req.query;

    const data = readTeacherProfiles();
    const teacher = (data.profiles || []).find(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );

    if (!teacher) {
      return res
        .status(404)
        .json({ success: false, message: "Teacher not found!" });
    }

    let scores = teacher.kpiScores || [];
    if (month) scores = scores.filter((s) => s.month === month);
    scores.sort((a, b) => b.month.localeCompare(a.month));

    res.json({
      success: true,
      config: teacher.kpiConfig || DEFAULT_KPI_CONFIG,
      bonusPool: Number(teacher.bonusPool) || 0,
      totalRecords: scores.length,
      scores,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
// ✅ API: Auto Calculate Teacher Salary
// ✅ API: Auto Calculate Teacher Salary (with KPI)
app.get("/api/teacher-salary/calculate/:email", (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim();
    const { month, year } = req.query;
    const profilesData = readTeacherProfiles();
    const teacher = (profilesData.profiles || []).find(
      (p) => (p.email || "").toLowerCase().trim() === email,
    );

    if (!teacher)
      return res
        .status(404)
        .json({ success: false, message: "Teacher not found" });

    // ─── 1️⃣ Base Components ───
    const baseSalary = Number(teacher.baseSalary) || 0;
    const perClassRate = Number(teacher.perClassRate) || 0;
    const bonusPool = Number(teacher.bonusPool) || 0; // ⬅️ NEW
    const dailyDeduction = baseSalary > 0 ? baseSalary / 30 : 0;

    // ─── 2️⃣ Attendance Data ───
    const attData = readAttData();
    const monthAtt = (attData.attendance || []).filter((a) => {
      if (
        String(a.teacherId) !== String(teacher._id) &&
        String(a.teacherId) !== String(teacher.id)
      )
        return false;
      const d = new Date(a.date);
      return (
        d.getMonth() + 1 === Number(month) && d.getFullYear() === Number(year)
      );
    });

    const absentDays = monthAtt.filter((a) => a.status === "Absent").length;
    const attendedClasses = (teacher.classSchedule || []).length * 4;
    const classEarnings = attendedClasses * perClassRate;
    const attendanceDeduction = absentDays * dailyDeduction;

    // ─── 3️⃣ KPI Bonus ⬅️ NEW ───
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    const kpiRecord = (teacher.kpiScores || []).find(
      (s) => s.month === monthStr,
    );
    const kpiScore = kpiRecord ? Number(kpiRecord.kpiScore) : 0;
    const kpiBonus =
      bonusPool > 0 && kpiScore > 0
        ? Math.round((bonusPool * kpiScore) / 100)
        : 0;

    // ─── 4️⃣ Final Calculation ───
    const calculatedSalary = Math.max(
      0,
      baseSalary + classEarnings + kpiBonus - attendanceDeduction,
    );

    const history = teacher.paymentInfo?.paymentHistory || [];
    const alreadyPaidThisMonth = history
      .filter((p) => p.status === "Paid" && p.month === monthStr)
      .reduce((s, p) => s + Number(p.amount || 0), 0);

    const netPayable = Math.max(0, calculatedSalary - alreadyPaidThisMonth);

    res.status(200).json({
      success: true,
      teacherName: teacher.name,
      month: monthStr,
      breakdown: {
        // Base
        baseSalary,
        perClassRate,
        attendedClasses,
        classEarnings,
        // Deduction
        absentDays,
        attendanceDeduction,
        // KPI ⬅️ NEW
        bonusPool,
        kpiScore,
        kpiBonus,
        kpiBreakdown: kpiRecord?.breakdown || null,
        kpiNotes: kpiRecord?.notes || "",
        kpiConfig: teacher.kpiConfig || DEFAULT_KPI_CONFIG,
        kpiScores: kpiRecord?.scores || null,
        hasKpiRecord: !!kpiRecord,
      },
      calculatedSalary,
      alreadyPaidThisMonth,
      netPayable,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
// =============================================
// ✅ DEPARTMENT → KEYWORDS MAPPING
// =============================================
// =============================================

// =============================================
// ✅ REPORT API — MongoDB (reports collection)
// =============================================

// ✅ CREATE
app.post("/api/reports/create", async (req, res) => {
  try {
    const {
      department,
      reportName,
      reportType,
      month,
      year,
      course,
      status,
      format,
      description,
      generatedBy,
    } = req.body;

    if (!department || !reportName || !reportType) {
      return res.status(400).json({
        success: false,
        message: "department, reportName, reportType আবশ্যক!",
      });
    }

    const coll = getCollection("reports");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const newReport = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      department: String(department).trim(),
      reportName: String(reportName).trim(),
      reportType,
      month: Number(month) || 0,
      year: Number(year) || new Date().getFullYear(),
      course: course || "All",
      status: status || "All",
      format: format || "PDF",
      description: description || "",
      generatedDate: new Date().toISOString().split("T")[0],
      generatedBy: generatedBy || "Admin",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await coll.insertOne(newReport);
    console.log(`✅ Report created: ${newReport.reportName} (${department})`);
    res.status(201).json({ success: true, report: newReport });
  } catch (error) {
    console.error("❌ Report create error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ALL — department filter
app.get("/api/reports/all", async (req, res) => {
  try {
    const { department } = req.query;
    console.log("📥 GET /api/reports/all | dept:", department || "All");

    const coll = getCollection("reports");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const query = {};
    if (department && department !== "All") query.department = department;

    const reports = await coll.find(query).sort({ createdAt: -1 }).toArray();
    console.log(`✅ Found ${reports.length} reports`);

    res.status(200).json({
      success: true,
      department: department || "All",
      total: reports.length,
      reports,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/reports/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("reports");
    const result = await coll.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ ATTENDANCE REPORT API — with department filter
// =============================================

// ✅ GET ALL — with department filter
app.get("/api/attendance-report/all", async (req, res) => {
  try {
    const { date, status, class: cls, subject, department } = req.query;
    console.log(
      "📥 GET /api/attendance-report/all | dept:",
      department || "All",
    );

    const data = readStudentAtt();
    let records = data.attendance || [];

    // ✅ Department filter — strict
    if (department && department !== "All") {
      const deptLower = department.toLowerCase().trim();
      records = records.filter((r) => {
        const rDept = String(r.department || "")
          .toLowerCase()
          .trim();
        if (rDept && rDept === deptLower) return true;
        // Fallback: match via subject/course keyword
        const rSubj = String(r.subject || "").toLowerCase();
        const rCourse = String(r.course || "").toLowerCase();
        return rSubj.includes(deptLower) || rCourse.includes(deptLower);
      });
      console.log(
        `🎯 Filtered to ${records.length} records for "${department}"`,
      );
    }

    // Other filters
    if (date) records = records.filter((r) => r.date === date);
    if (status && status !== "All")
      records = records.filter((r) => r.status === status);
    if (cls && cls !== "All") records = records.filter((r) => r.class === cls);
    if (subject && subject !== "All")
      records = records.filter((r) => r.subject === subject);

    // Sort newest first
    records.sort((a, b) => {
      if (a.date !== b.date) return new Date(b.date) - new Date(a.date);
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    // Stats
    const today = new Date().toISOString().split("T")[0];
    const todayRecords = records.filter((r) => r.date === today);
    const presentToday = todayRecords.filter(
      (r) => r.status === "Present",
    ).length;
    const absentToday = todayRecords.filter(
      (r) => r.status === "Absent",
    ).length;
    const lateToday = todayRecords.filter((r) => r.status === "Late").length;
    const leaveToday = todayRecords.filter((r) => r.status === "Leave").length;
    const totalPresent = records.filter((r) => r.status === "Present").length;
    const overall =
      records.length > 0
        ? Math.round((totalPresent / records.length) * 100)
        : 0;

    const uniqueClasses = [
      ...new Set(records.map((r) => r.class).filter(Boolean)),
    ];
    const uniqueSubjects = [
      ...new Set(records.map((r) => r.subject).filter(Boolean)),
    ];
    const uniqueStatuses = [
      ...new Set(records.map((r) => r.status).filter(Boolean)),
    ];

    res.json({
      success: true,
      department: department || "All",
      total: records.length,
      records,
      stats: {
        totalRecords: records.length,
        presentToday,
        absentToday,
        lateToday,
        leaveToday,
        overallAttendance: overall,
      },
      uniqueClasses,
      uniqueSubjects,
      uniqueStatuses,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE — with department field
app.post("/api/attendance-report/create", (req, res) => {
  try {
    console.log("📥 POST /api/attendance-report/create");
    const body = req.body;

    if (!body.studentName || !body.class || !body.subject || !body.date) {
      return res.status(400).json({
        success: false,
        message: "Student, Class, Subject, Date আবশ্যক!",
      });
    }

    const data = readStudentAtt();

    const newRecord = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      id: Date.now(),
      studentName: body.studentName,
      studentId: body.studentId || "",
      class: body.class,
      subject: body.subject,
      date: body.date,
      status: body.status || "Present",
      checkIn: body.status !== "Absent" ? body.checkIn || "" : "",
      checkOut: body.status !== "Absent" ? body.checkOut || "" : "",
      teacher: body.teacher || "",
      note: body.note || "",
      department: body.department || "", // ✅ NEW
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.attendance.push(newRecord);
    writeStudentAtt(data);

    console.log(
      "✅ Attendance created:",
      newRecord._id,
      "| dept:",
      newRecord.department,
    );
    res.status(201).json({ success: true, record: newRecord });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE
app.put("/api/attendance-report/update/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readStudentAtt();
    const index = data.attendance.findIndex((r) => r._id === id);

    if (index === -1) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.attendance[index] = {
      ...data.attendance[index],
      ...req.body,
      _id: id,
      updatedAt: new Date().toISOString(),
    };

    writeStudentAtt(data);
    res.json({ success: true, record: data.attendance[index] });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/attendance-report/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readStudentAtt();
    const filtered = data.attendance.filter((r) => r._id !== id);

    if (filtered.length === data.attendance.length) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.attendance = filtered;
    writeStudentAtt(data);
    res.json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ BULK CREATE — with department
app.post("/api/attendance-report/bulk-create", (req, res) => {
  try {
    const { records, department } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "records আবশ্যক!" });
    }

    const data = readStudentAtt();
    const created = [];

    records.forEach((body) => {
      if (!body.studentName || !body.class || !body.subject || !body.date)
        return;

      const newRecord = {
        _id: Date.now().toString() + Math.floor(Math.random() * 100000),
        id: Date.now() + Math.random(),
        studentName: body.studentName,
        studentId: body.studentId || "",
        class: body.class,
        subject: body.subject,
        date: body.date,
        status: body.status || "Present",
        checkIn: body.status !== "Absent" ? body.checkIn || "" : "",
        checkOut: body.status !== "Absent" ? body.checkOut || "" : "",
        teacher: body.teacher || "",
        note: body.note || "",
        department: department || body.department || "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      data.attendance.push(newRecord);
      created.push(newRecord);
    });

    writeStudentAtt(data);
    res
      .status(201)
      .json({ success: true, total: created.length, records: created });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ INCOME API — MongoDB (incomes collection)
// =============================================

// ✅ CREATE
app.post("/api/income/create", async (req, res) => {
  try {
    const {
      department,
      source,
      category,
      amount,
      date,
      method,
      status,
      description,
      receivedBy,
      transactionId,
    } = req.body;

    if (!department || !source || !amount) {
      return res.status(400).json({
        success: false,
        message: "department, source, amount আবশ্যক!",
      });
    }

    const coll = getCollection("incomes");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const newIncome = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      department: String(department).trim(),
      source: String(source).trim(),
      category: category || "Other",
      amount: Number(amount) || 0,
      date: date || new Date().toISOString().split("T")[0],
      method: method || "Cash",
      status: status || "Received",
      description: description || "",
      receivedBy: receivedBy || "",
      transactionId: transactionId || `TXN${Date.now().toString().slice(-6)}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await coll.insertOne(newIncome);
    console.log(`✅ Income created: ${newIncome.source} (${department})`);
    res.status(201).json({ success: true, income: newIncome });
  } catch (error) {
    console.error("❌ Income create error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ALL — with department filter
// ✅ GET ALL — manual incomes + batch_students এর auto income merge
app.get("/api/income/all", async (req, res) => {
  try {
    const { department } = req.query;
    console.log("📥 GET /api/income/all | dept:", department || "All");

    const coll = getCollection("incomes");
    if (!coll) {
      return res.status(500).json({ success: false, message: "DB not found!" });
    }

    // ─── 1️⃣ Manual incomes ───
    const manualQuery = {};
    if (department && department !== "All") manualQuery.department = department;
    const manualIncomes = await coll
      .find(manualQuery)
      .sort({ createdAt: -1 })
      .toArray();

    // ─── 2️⃣ Batch students paid → income records ───
    const bsColl = getCollection("batch_students");
    let batchStudents = [];
    if (bsColl) {
      batchStudents = await bsColl.find({}).toArray();
    }

    // ─── 3️⃣ Batch map for name/course/dept ───
    const batchesData = readBatchesData();
    const batchMap = {};
    (batchesData.batches || []).forEach((b) => {
      batchMap[String(b._id)] = b;
    });

    // ─── 4️⃣ Convert each student's payments to income records ───
    const batchIncomes = [];

    batchStudents.forEach((s) => {
      const parentBatch = batchMap[String(s.batchId)] || {};
      const dept = String(s.department || parentBatch.department || "").trim();

      // Department filter (client passes)
      if (department && department !== "All") {
        if (dept.toLowerCase() !== department.toLowerCase().trim()) return;
      }

      const batchName = parentBatch.name || "Unknown Batch";
      const courseName = parentBatch.course || s.course || "";

      // Prefer per-month payments (detailed) — else lump-sum
      if (Array.isArray(s.paidMonths) && s.paidMonths.length > 0) {
        s.paidMonths.forEach((p) => {
          const amt = Number(p.amount) || 0;
          if (amt <= 0) return;

          batchIncomes.push({
            _id: `batch-income-${s._id}-${p._id || Date.now()}`,
            source: `${s.name} — ${batchName}`,
            category: "Student Fee",
            amount: amt,
            date: (
              p.paidAt ||
              s.admissionDate ||
              new Date().toISOString()
            ).split("T")[0],
            method: p.method || "Cash",
            status: "Received",
            description: `${courseName}${p.note ? " — " + p.note : ""}`,
            receivedBy: "Batch Enrollment (Auto)",
            transactionId: p._id || s.studentId || "",
            department: dept,
            // Batch info
            isBatchIncome: true,
            sourceType: "batch_student",
            batchId: s.batchId,
            batchName,
            studentName: s.name,
            studentId: s.studentId || "",
          });
        });
      } else if (Number(s.paidAmount) > 0) {
        // Lump-sum fallback (no detailed history)
        const amt = Number(s.paidAmount) || 0;
        batchIncomes.push({
          _id: `batch-income-${s._id}`,
          source: `${s.name} — ${batchName}`,
          category: "Student Fee",
          amount: amt,
          date: (
            s.admissionDate ||
            s.createdAt ||
            new Date().toISOString()
          ).split("T")[0],
          method: s.paymentMethod || "Cash",
          status: "Received",
          description: `${courseName} — Initial payment`,
          receivedBy: "Batch Enrollment (Auto)",
          transactionId: s.transactionId || s.studentId || "",
          department: dept,
          isBatchIncome: true,
          sourceType: "batch_student",
          batchId: s.batchId,
          batchName,
          studentName: s.name,
          studentId: s.studentId || "",
        });
      }
    });

    // ─── 5️⃣ Merge + sort by date DESC ───
    const allIncomes = [...manualIncomes, ...batchIncomes];
    allIncomes.sort((a, b) => {
      const da = new Date(b.date || b.createdAt || 0).getTime();
      const db = new Date(a.date || a.createdAt || 0).getTime();
      return da - db;
    });

    console.log(
      `✅ Total: ${allIncomes.length} | Manual: ${manualIncomes.length} | Batch: ${batchIncomes.length}`,
    );

    res.status(200).json({
      success: true,
      department: department || "All",
      total: allIncomes.length,
      manualCount: manualIncomes.length,
      batchCount: batchIncomes.length,
      incomes: allIncomes,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
// ✅ UPDATE
app.put("/api/income/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("incomes");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;

    const result = await coll.updateOne({ _id: id }, { $set: updateData });
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: id });
    res.status(200).json({ success: true, income: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/income/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("incomes");
    const result = await coll.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ CRM DATA ENTRY API — MongoDB (crm_entries collection)
// =============================================

// ✅ CREATE
app.post("/api/crm/create", async (req, res) => {
  try {
    const {
      department,
      student,
      guardian,
      whatsapp,
      interested,
      status,
      nextFollowUp,
      notes,
      enteredBy,
    } = req.body;

    if (!department || !student || !whatsapp) {
      return res.status(400).json({
        success: false,
        message: "department, student, whatsapp আবশ্যক!",
      });
    }

    const coll = getCollection("crm_entries");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const newEntry = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      department: String(department).trim(),
      student: String(student).trim(),
      guardian: guardian || "",
      whatsapp: String(whatsapp).trim(),
      interested: interested || "",
      status: status || "Interested",
      nextFollowUp: nextFollowUp || "",
      notes: notes || "",
      enteredBy: enteredBy || "Admin",
      source: "crm",
      createdAt: new Date().toISOString().split("T")[0],
      createdAtFull: new Date(),
      updatedAt: new Date(),
    };

    await coll.insertOne(newEntry);
    console.log(`✅ CRM entry created: ${newEntry.student} (${department})`);
    res.status(201).json({ success: true, entry: newEntry });
  } catch (error) {
    console.error("❌ CRM create error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ALL — department filter
app.get("/api/crm/all", async (req, res) => {
  try {
    const { department } = req.query;
    console.log("📥 GET /api/crm/all | dept:", department || "All");

    const coll = getCollection("crm_entries");
    if (!coll)
      return res.status(500).json({ success: false, message: "DB not found!" });

    const query = {};
    if (department && department !== "All") query.department = department;

    const entries = await coll
      .find(query)
      .sort({ createdAtFull: -1 })
      .toArray();
    console.log(`✅ Found ${entries.length} CRM entries`);

    res.status(200).json({
      success: true,
      department: department || "All",
      total: entries.length,
      entries,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE
app.put("/api/crm/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("crm_entries");
    const updateData = { ...req.body, updatedAt: new Date() };
    delete updateData._id;
    delete updateData.createdAtFull;

    const result = await coll.updateOne({ _id: id }, { $set: updateData });
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    const updated = await coll.findOne({ _id: id });
    res.status(200).json({ success: true, entry: updated });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/crm/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const coll = getCollection("crm_entries");
    const result = await coll.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    res.status(200).json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE or UPDATE admin profile (UPSERT) — department included
app.post("/api/admin-profile/save", (req, res) => {
  try {
    console.log("📥 POST /api/admin-profile/save");
    console.log("📝 Body:", req.body);

    const {
      email,
      name,
      phone,
      designation,
      department,
      joinDate,
      bio,
      address,
      website,
      profileImage,
    } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email আবশ্যক!" });
    }

    const lowerEmail = email.toLowerCase().trim();
    const data = readAdminProfiles();

    const existingIndex = data.profiles.findIndex(
      (p) => (p.email || "").toLowerCase().trim() === lowerEmail,
    );

    const profileData = {
      email: lowerEmail,
      name: name || "",
      phone: phone || "",
      designation: designation || "",
      department: department || "Elders", // ✅ department save
      joinDate: joinDate || "",
      bio: bio || "",
      address: address || "",
      website: website || "",
      profileImage: profileImage || "",
      updatedAt: new Date().toISOString(),
    };

    if (existingIndex !== -1) {
      data.profiles[existingIndex] = {
        ...data.profiles[existingIndex],
        ...profileData,
      };
      writeAdminProfiles(data);
      console.log(
        `✅ Profile updated: ${lowerEmail} | Dept: ${profileData.department}`,
      );
      return res.json({
        success: true,
        message: "✅ Profile updated successfully!",
        profile: data.profiles[existingIndex],
        updated: true,
      });
    }

    const newProfile = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      ...profileData,
      createdAt: new Date().toISOString(),
    };

    data.profiles.push(newProfile);
    writeAdminProfiles(data);
    console.log(
      `✅ Profile created: ${lowerEmail} | Dept: ${profileData.department}`,
    );

    res.status(201).json({
      success: true,
      message: "✅ Profile created successfully!",
      profile: newProfile,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ STUDENT ATTENDANCE — Admin এর দেওয়া attendance Student দেখবে
// URL: /api/student/attendance/:courseCode?studentId=xxx&phone=xxx&name=xxx
// =============================================
app.get("/api/student/attendance/:identifier", async (req, res) => {
  try {
    const { identifier } = req.params;
    const { studentId, phone, name } = req.query;

    console.log("════════════════════════════════════════");
    console.log("📥 GET /api/student/attendance/", identifier);
    console.log("   Query:", { studentId, phone, name });

    const bsColl = getCollection("batch_students");
    if (!bsColl) {
      return res.status(500).json({ success: false, message: "DB not found" });
    }

    // ─── STEP 1: Student খুঁজি query params দিয়ে ───
    const orConditions = [];

    if (studentId && String(studentId).trim()) {
      const sid = String(studentId).trim();
      orConditions.push({ studentId: sid });
      orConditions.push({ studentId: { $regex: `^${sid}$`, $options: "i" } });
    }
    if (phone && String(phone).trim()) {
      const p = String(phone).trim();
      orConditions.push({ phone: p });
      const last11 = p.replace(/\D/g, "").slice(-11);
      if (last11.length === 11) {
        orConditions.push({ phone: { $regex: last11 + "$" } });
      }
    }
    if (name && String(name).trim() && name !== "Student") {
      orConditions.push({
        name: { $regex: `^${String(name).trim()}$`, $options: "i" },
      });
    }

    let student = null;
    if (orConditions.length > 0) {
      student = await bsColl.findOne({ $or: orConditions });
    }

    // Fallback: identifier যদি MongoDB ObjectId হয়
    if (!student && identifier) {
      try {
        student = await bsColl.findOne({ _id: new ObjectId(identifier) });
      } catch (e) {}
    }

    if (!student) {
      console.log("❌ Student not found");
      return res.status(404).json({
        success: false,
        message: "Student not found in batch_students",
      });
    }

    console.log(
      `✅ Student: ${student.name} | BatchId: ${student.batchId} | Course: ${student.course}`,
    );

    const batchId = student.batchId;

    // ─── STEP 2: Batch info ───
    const batchesData = readBatchesData();
    const batch = (batchesData.batches || []).find(
      (b) => String(b._id) === String(batchId),
    );

    // ─── STEP 3: সব classes fetch ───
    const classesColl = getCollection("batch_classes");
    const classes = await classesColl
      .find({ batchId: String(batchId) })
      .sort({ classDate: 1 })
      .toArray();

    console.log(`📚 Classes found: ${classes.length}`);

    // ─── STEP 4: Student এর attendance extract ───
    const studentMongoId = student._id.toString();
    const studentCodeId = String(student.studentId || "").trim();
    const dayNames = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    const records = [];
    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLate = 0;

    classes.forEach((cls) => {
      (cls.attendance || []).forEach((att) => {
        // Multiple key format handle করি
        let status = null;

        if (att.records) {
          // Direct match
          status =
            att.records[studentMongoId] || att.records[studentCodeId] || null;

          // Case-insensitive / nested search
          if (!status) {
            for (const [key, val] of Object.entries(att.records)) {
              if (
                String(key) === studentMongoId ||
                String(key).toLowerCase() === studentCodeId.toLowerCase()
              ) {
                status = val;
                break;
              }
            }
          }
        }

        if (!status) return;

        const dateObj = new Date(att.date);
        const dayName =
          cls.day ||
          (!isNaN(dateObj.getTime()) ? dayNames[dateObj.getDay()] : "");

        records.push({
          _id: `${cls._id}_${att.date}`,
          classId: cls._id,
          className: cls.name || "",
          classNo: cls.classNo || "",
          classDate: att.date,
          day: dayName,
          time: cls.time || "",
          type: "Regular Class",
          status: status.charAt(0).toUpperCase() + status.slice(1),
          rawStatus: status,
          markedAt: att.markedAt || "",
        });

        if (status === "present") totalPresent++;
        else if (status === "absent") totalAbsent++;
        else if (status === "late") totalLate++;
      });
    });

    records.sort((a, b) => new Date(b.classDate) - new Date(a.classDate));

    const total = records.length;
    const percentage =
      total > 0 ? ((totalPresent / total) * 100).toFixed(2) : "0.00";

    console.log(
      `🎯 Total: ${total} | Present: ${totalPresent} | Absent: ${totalAbsent} | %: ${percentage}`,
    );
    console.log("════════════════════════════════════════");

    res.status(200).json({
      success: true,
      student: {
        _id: student._id,
        name: student.name,
        studentId: student.studentId,
        course: student.course || "",
      },
      batch: batch
        ? {
            _id: batch._id,
            name: batch.name,
            course: batch.course,
            code:
              batch.code ||
              String(batch.course || "")
                .substring(0, 8)
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, ""),
            teacher: batch.teacher || "",
            schedule: batch.schedule || "",
            status: batch.status || "Active",
            section: batch.section || "Brother-A",
            semester: batch.semester || "Fall 2026 (Jul-Dec)",
            classNo: batch.classNo || "",
          }
        : {
            course: identifier || "Course",
            name: identifier || "",
            semester: "Fall 2026 (Jul-Dec)",
            status: "Open",
            section: "Brother-A",
          },
      records,
      stats: {
        totalClass: total,
        totalPresent,
        totalAbsent,
        totalLate,
        percentage,
      },
    });
  } catch (error) {
    console.error("❌ Student attendance error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ One-time migration — পুরনো batch-এ department set
app.get("/api/migrate/batch-departments", (req, res) => {
  try {
    const data = readBatchesData();
    let updated = 0;

    (data.batches || []).forEach((b) => {
      if (b.department && b.department.trim()) return;

      const course = String(b.course || "").toLowerCase();
      let dept = "";

      if (
        course.includes("qaida nuraniyah") ||
        course.includes("quran nazera") ||
        course.includes("bakarah hifz") ||
        course.includes("basic tajweed")
      )
        dept = "Elders";
      else if (
        course.includes("qaida nurani") ||
        course.includes("nazera quran") ||
        course.includes("hifzul quran") ||
        course.includes("hifz revision") ||
        course.includes("one to one")
      )
        dept = "Quran Studies";
      else if (
        course.includes("alimiyah for kids") ||
        course.includes("alimiyah program")
      )
        dept = "Alimiya";
      else if (course.includes("diploma")) dept = "Diploma";

      if (dept) {
        b.department = dept;
        b.updatedAt = new Date().toISOString();
        updated++;
      }
    });

    writeBatchesData(data);

    res.json({ success: true, updated, total: (data.batches || []).length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET ADMIN PROFILE by email
app.get("/api/admin-profile/:email", (req, res) => {
  try {
    const { email } = req.params;
    const decoded = decodeURIComponent(email).toLowerCase().trim();
    console.log("📥 GET /api/admin-profile/", decoded);

    const data = readAdminProfiles();
    const profile = (data.profiles || []).find(
      (p) => (p.email || "").toLowerCase().trim() === decoded,
    );

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
      });
    }

    console.log(
      `✅ Profile found: ${decoded} | Dept: ${profile.department || "N/A"}`,
    );
    res.json({
      success: true,
      profile: {
        ...profile,
        department: profile.department || "Elders", // ✅ ensure department present
      },
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ CREATE — new assignment
app.post("/api/teacher-assign/create", (req, res) => {
  try {
    const body = req.body;
    console.log("📥 POST /api/teacher-assign/create");
    console.log("📝 Body:", body);

    if (!body.teacherName || !body.subject) {
      return res.status(400).json({
        success: false,
        message: "Teacher Name এবং Subject আবশ্যক!",
      });
    }

    const data = readTeacherAssignments();

    const newAssignment = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      teacherId: body.teacherId || "T_" + Date.now(),
      teacherName: String(body.teacherName).trim(),
      subject: body.subject || "",
      batch: body.batch || "",
      days: Array.isArray(body.days) ? body.days : [],
      time: body.time || "",
      status: body.status || "Pending",
      studentsCount: Number(body.studentsCount) || 0,
      rating: Number(body.rating) || 0,
      department: body.department || "",
      assignedDate: new Date().toISOString().split("T")[0],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.assignments.push(newAssignment);
    writeTeacherAssignments(data);

    console.log("✅ Assignment created:", newAssignment._id);
    res.status(201).json({
      success: true,
      message: "✅ Teacher assigned successfully!",
      assignment: newAssignment,
    });
  } catch (error) {
    console.error("❌ Assign create error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE — edit assignment
app.put("/api/teacher-assign/update/:id", (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 PUT /api/teacher-assign/update/", id);

    const data = readTeacherAssignments();
    const index = data.assignments.findIndex((a) => a._id === id);

    if (index === -1) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.assignments[index] = {
      ...data.assignments[index],
      ...req.body,
      _id: id,
      updatedAt: new Date().toISOString(),
    };

    writeTeacherAssignments(data);
    console.log("✅ Assignment updated:", id);

    res.json({ success: true, assignment: data.assignments[index] });
  } catch (error) {
    console.error("❌ Assign update error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE — remove assignment
app.delete("/api/teacher-assign/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    console.log("📥 DELETE /api/teacher-assign/delete/", id);

    const data = readTeacherAssignments();
    const filtered = data.assignments.filter((a) => a._id !== id);

    if (filtered.length === data.assignments.length) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.assignments = filtered;
    writeTeacherAssignments(data);
    console.log("✅ Assignment deleted:", id);

    res.json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    console.error("❌ Assign delete error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});
app.get("/api/teacher-assign/all", (req, res) => {
  try {
    const { department } = req.query;
    const data = readTeacherAssignments();
    let assignments = data.assignments || [];

    if (department && department !== "All") {
      const target = String(department).toLowerCase().trim();
      assignments = assignments.filter(
        (a) =>
          String(a.department || "")
            .toLowerCase()
            .trim() === target,
      );
    }

    assignments.sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
    );

    res.json({ success: true, total: assignments.length, assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ UPDATE
app.put("/api/teacher-assign/update/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readTeacherAssignments();
    const index = data.assignments.findIndex((a) => a._id === id);

    if (index === -1) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.assignments[index] = {
      ...data.assignments[index],
      ...req.body,
      _id: id,
      updatedAt: new Date().toISOString(),
    };

    writeTeacherAssignments(data);
    res.json({ success: true, assignment: data.assignments[index] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DELETE
app.delete("/api/teacher-assign/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readTeacherAssignments();
    const filtered = data.assignments.filter((a) => a._id !== id);

    if (filtered.length === data.assignments.length) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }

    data.assignments = filtered;
    writeTeacherAssignments(data);
    res.json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
app.get("/api/teacher-attendance/teachers", (req, res) => {
  try {
    const teachersData = readTeachers();
    const quickTeachers = (teachersData.teachers || []).map((t) => ({
      _id: t._id,
      id: t.id || t._id,
      teacherId: t.id || t._id,
      name: t.name,
      designation: t.designation || "Teacher",
      subject: t.specialization || t.subject || "",
      department: t.department || "",
      phone: t.phone || "",
      email: t.email || "",
      status: t.status || "Active",
    }));

    const allTeachers = [...FIXED_TEACHERS, ...quickTeachers];

    res.status(200).json({
      success: true,
      total: allTeachers.length,
      teachers: allTeachers,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ═══════════════════════════════════════════════════════════
// ✅ DEPARTMENT TEACHERS + TEACHER SCHEDULE — JSON File Based
// ═══════════════════════════════════════════════════════════
const TEACHER_SCHEDULE_FILE = path.join(__dirname, "teacher_schedule.json");
if (!fs.existsSync(TEACHER_SCHEDULE_FILE)) {
  fs.writeFileSync(
    TEACHER_SCHEDULE_FILE,
    JSON.stringify({ schedules: [], teachers: [] }, null, 2),
  );
  console.log("✅ teacher_schedule.json created");
}

function readTeacherScheduleData() {
  try {
    return JSON.parse(fs.readFileSync(TEACHER_SCHEDULE_FILE, "utf8"));
  } catch {
    return { schedules: [], teachers: [] };
  }
}

function writeTeacherScheduleData(data) {
  fs.writeFileSync(TEACHER_SCHEDULE_FILE, JSON.stringify(data, null, 2));
}

// ── TEACHERS ──
app.get("/api/dept-teachers/all", (req, res) => {
  try {
    const { department } = req.query;
    const data = readTeacherScheduleData();
    let teachers = data.teachers || [];
    if (department && department !== "All") {
      const target = String(department).toLowerCase().trim();
      teachers = teachers.filter(
        (t) =>
          String(t.department || "")
            .toLowerCase()
            .trim() === target,
      );
    }
    res.json({ success: true, total: teachers.length, teachers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post("/api/dept-teachers/create", (req, res) => {
  try {
    console.log("📥 POST /api/dept-teachers/create");
    console.log("📝 Body:", req.body);

    const { name, shortName, designation, department, color } = req.body;
    if (!name || !department) {
      return res.status(400).json({
        success: false,
        message: "Teacher Name এবং Department আবশ্যক!",
      });
    }
    const data = readTeacherScheduleData();
    if (!data.teachers) data.teachers = [];

    const dup = data.teachers.find(
      (t) =>
        (t.name || "").toLowerCase().trim() ===
          String(name).toLowerCase().trim() &&
        String(t.department || "")
          .toLowerCase()
          .trim() === String(department).toLowerCase().trim(),
    );
    if (dup) {
      return res.json({
        success: true,
        alreadyExists: true,
        teacher: dup,
      });
    }

    const colors = ["blue", "pink", "green", "purple", "orange"];
    const newTeacher = {
      _id: Date.now().toString() + Math.floor(Math.random() * 1000),
      name: String(name).trim(),
      shortName: (shortName || name).trim(),
      designation: designation || "Teacher",
      department: String(department).trim(),
      color: color || colors[Math.floor(Math.random() * colors.length)],
      status: "Active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    data.teachers.push(newTeacher);
    writeTeacherScheduleData(data);
    console.log("✅ Teacher added:", newTeacher._id, newTeacher.name);
    res.status(201).json({
      success: true,
      message: "✅ Teacher added!",
      teacher: newTeacher,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

app.delete("/api/dept-teachers/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readTeacherScheduleData();
    const before = (data.teachers || []).length;
    data.teachers = (data.teachers || []).filter((t) => t._id !== id);
    if (data.teachers.length === before) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    data.schedules = (data.schedules || []).filter((s) => s.teacherId !== id);
    writeTeacherScheduleData(data);
    res.json({ success: true, message: "✅ Teacher deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ── SCHEDULES ──
app.get("/api/teacher-schedule/all", (req, res) => {
  try {
    const { department } = req.query;
    const data = readTeacherScheduleData();
    let schedules = data.schedules || [];
    if (department && department !== "All") {
      const target = String(department).toLowerCase().trim();
      schedules = schedules.filter(
        (s) =>
          String(s.department || "")
            .toLowerCase()
            .trim() === target,
      );
    }
    schedules.sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
    );
    res.json({ success: true, total: schedules.length, schedules });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post("/api/teacher-schedule/bulk-create", (req, res) => {
  try {
    console.log("📥 POST /api/teacher-schedule/bulk-create");
    console.log("📝 Body:", req.body);

    const {
      department,
      teacherId,
      teacherName,
      subject,
      batch,
      days,
      time,
      status,
    } = req.body;

    if (!teacherName || !Array.isArray(days) || days.length === 0 || !time) {
      return res.status(400).json({
        success: false,
        message: "Teacher Name, Time, এবং কমপক্ষে ১টি Day আবশ্যক!",
      });
    }

    const data = readTeacherScheduleData();
    if (!data.schedules) data.schedules = [];

    const created = [];
    days.forEach((day) => {
      const newSchedule = {
        _id:
          Date.now().toString() +
          Math.floor(Math.random() * 1000) +
          Math.floor(Math.random() * 100),
        department: department || "",
        teacherId: teacherId || "",
        teacherName: String(teacherName).trim(),
        subject: subject || "",
        batch: batch || "",
        day: String(day).trim(),
        time: String(time).trim(),
        status: status || "Active",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      data.schedules.push(newSchedule);
      created.push(newSchedule);
    });

    writeTeacherScheduleData(data);
    console.log("✅ Created", created.length, "schedules");
    res.status(201).json({
      success: true,
      message: `✅ ${created.length} class${created.length > 1 ? "es" : ""} added!`,
      schedules: created,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put("/api/teacher-schedule/update/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readTeacherScheduleData();
    const index = (data.schedules || []).findIndex((s) => s._id === id);
    if (index === -1) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    data.schedules[index] = {
      ...data.schedules[index],
      ...req.body,
      _id: id,
      updatedAt: new Date().toISOString(),
    };
    writeTeacherScheduleData(data);
    res.json({ success: true, schedule: data.schedules[index] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.delete("/api/teacher-schedule/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readTeacherScheduleData();
    const before = (data.schedules || []).length;
    data.schedules = (data.schedules || []).filter((s) => s._id !== id);
    if (data.schedules.length === before) {
      return res.status(404).json({ success: false, message: "Not found!" });
    }
    writeTeacherScheduleData(data);
    res.json({ success: true, message: "✅ Deleted!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
// ═══════════════════════════════════════════════════════════

// ✅ Sync Admission Students to batch_students (One-time fix)
app.get("/api/migrate/sync-admission-students", async (req, res) => {
  try {
    const studentsColl = getCollection("students");
    const bsColl = getCollection("batch_students");
    if (!studentsColl || !bsColl)
      return res.status(500).json({ success: false, message: "DB error" });

    const students = await studentsColl.find({}).toArray();
    let enrolledCount = 0;
    let notFoundCount = 0;

    for (const student of students) {
      const existing = await bsColl.findOne({
        $or: [
          { studentDbId: String(student._id) },
          { phone: student.phone },
          { studentId: student.studentId },
        ].filter(Boolean),
      });

      if (existing) continue;

      // কোর্সের নাম থেকে ব্যাচ খোঁজা
      const c = String(student.course || "").toLowerCase();
      let targetCourseName = null;

      if (
        c.includes("qayidah") ||
        c.includes("qaida") ||
        c.includes("qaidah")
      ) {
        targetCourseName = "Qayidah Nuraniyah";
      } else if (
        c.includes("najera") ||
        c.includes("najerah") ||
        c.includes("nazera")
      ) {
        targetCourseName = "Najera";
      } else if (c.includes("tajweed") || c.includes("tazweed")) {
        targetCourseName = "Basic Tajweed";
      } else if (c.includes("baqarah") || c.includes("bakarah")) {
        targetCourseName = "Surah Baqarah Hifz";
      }

      if (!targetCourseName) {
        notFoundCount++;
        continue;
      }

      const rawGender = String(student.gender || "")
        .trim()
        .toLowerCase();
      const normalizedGender = rawGender === "female" ? "Female" : "Male";

      const data = readBatchesData();
      let targetBatch = data.batches.find(
        (b) =>
          String(b.course || "").toLowerCase() ===
            targetCourseName.toLowerCase() &&
          String(b.gender || "").toLowerCase() ===
            normalizedGender.toLowerCase(),
      );

      if (!targetBatch) {
        notFoundCount++;
        continue;
      }

      const fee = Number(student.courseFee) || 0;
      const scholarship = Number(student.scholarshipAmount) || 0;
      const paid = Number(student.paidAmount) || 0;
      const due = Math.max(fee - scholarship - paid, 0);

      const newBatchStudent = {
        batchId: String(targetBatch._id),
        studentDbId: String(student._id),
        name: student.name,
        studentId:
          student.studentId ||
          student.username ||
          `S-${Date.now().toString().slice(-5)}`,
        phone: student.phone || "",
        country: student.country || "BD",
        course: targetBatch.course,
        department: targetBatch.department || "Elders",
        password: student.password || "",
        scholarshipAmount: scholarship,
        scholarshipNote: student.scholarshipNote || "",
        courseFee: fee,
        monthlyFee: Number(student.monthlyFee) || fee,
        paidAmount: paid,
        dueAmount: due,
        paymentStatus: student.paymentStatus || "Unpaid",
        paymentMethod: student.paymentMethod || "",
        transactionId: student.transactionId || "",
        notes: student.notes || "",
        admissionDate: student.admissionDate || new Date().toISOString(),
        status: "Active",
        paidMonths:
          paid > 0
            ? [
                {
                  _id: "pay_" + Date.now(),
                  month: new Date().toISOString().slice(0, 7),
                  amount: paid,
                  method: student.paymentMethod || "Cash",
                  note: "Initial payment",
                  paidAt: new Date().toISOString(),
                },
              ]
            : [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await bsColl.insertOne(newBatchStudent);

      // ব্যাচের কাউন্ট আপডেট
      targetBatch.students = (targetBatch.students || 0) + 1;
      targetBatch.updatedAt = new Date().toISOString();
      writeBatchesData(data);

      enrolledCount++;
    }

    res.json({
      success: true,
      message: `✅ সফলভাবে ${enrolledCount} জন স্টুডেন্ট ব্যাচে যুক্ত হয়েছে।`,
      alreadyEnrolled: students.length - enrolledCount - notFoundCount,
      notMatched: notFoundCount,
    });
  } catch (error) {
    console.error("Sync error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ আপনার নতুন ডিবাগ রাউট এখানে যোগ করুন (404 হ্যান্ডলারের উপরে)
app.get("/api/debug/students-details", async (req, res) => {
  try {
    const studentsColl = getCollection("students");
    const students = await studentsColl.find({}).toArray();

    const summary = students.map((s) => ({
      _id: s._id,
      name: s.name,
      department: s.department || "(empty)",
      course: s.course || "(empty)",
      gender: s.gender || "(empty)",
      batchType: s.batchType || "(empty)",
      status: s.status || "(empty)",
    }));

    res.json({ success: true, total: students.length, students: summary });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================================
// ✅ NOTIFICATIONS API — সব department এর admin দেখবে
// =============================================

// ✅ GET all notifications
app.get("/api/notifications/all", (req, res) => {
  try {
    const { adminEmail, department, limit } = req.query;
    const data = readNotifications();
    let notifications = data.notifications || [];

    // ✅ সব department এর notification সবাই দেখবে (isGlobal)
    // চাইলে department দিয়ে filte করা যাবে
    if (department && department !== "All") {
      const deptLower = String(department).toLowerCase().trim();
      notifications = notifications.filter(
        (n) =>
          n.isGlobal === true ||
          String(n.department || "")
            .toLowerCase()
            .trim() === deptLower,
      );
    }

    // Read status per admin
    const cleanEmail = adminEmail
      ? String(adminEmail).toLowerCase().trim()
      : "";

    const enriched = notifications.map((n) => ({
      ...n,
      isRead: cleanEmail ? (n.readBy || []).includes(cleanEmail) : false,
    }));

    const lim = parseInt(limit) || 50;
    const finalList = enriched.slice(0, lim);

    res.json({
      success: true,
      total: enriched.length,
      unread: enriched.filter((n) => !n.isRead).length,
      notifications: finalList,
    });
  } catch (error) {
    console.error("❌ Notifications fetch error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Mark single notification as read
app.put("/api/notifications/mark-read/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { adminEmail } = req.body;
    if (!adminEmail) {
      return res
        .status(400)
        .json({ success: false, message: "adminEmail required" });
    }
    const cleanEmail = String(adminEmail).toLowerCase().trim();

    const data = readNotifications();
    const idx = (data.notifications || []).findIndex((n) => n._id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: "Not found" });
    }

    const n = data.notifications[idx];
    if (!n.readBy) n.readBy = [];
    if (!n.readBy.includes(cleanEmail)) n.readBy.push(cleanEmail);

    writeNotifications(data);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Mark ALL as read (for specific admin)
app.put("/api/notifications/mark-all-read", (req, res) => {
  try {
    const { adminEmail } = req.body;
    if (!adminEmail) {
      return res
        .status(400)
        .json({ success: false, message: "adminEmail required" });
    }
    const cleanEmail = String(adminEmail).toLowerCase().trim();

    const data = readNotifications();
    (data.notifications || []).forEach((n) => {
      if (!n.readBy) n.readBy = [];
      if (!n.readBy.includes(cleanEmail)) n.readBy.push(cleanEmail);
    });
    writeNotifications(data);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ Delete notification
app.delete("/api/notifications/delete/:id", (req, res) => {
  try {
    const { id } = req.params;
    const data = readNotifications();
    const before = (data.notifications || []).length;
    data.notifications = (data.notifications || []).filter((n) => n._id !== id);
    if (data.notifications.length === before) {
      return res.status(404).json({ success: false, message: "Not found" });
    }
    writeNotifications(data);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ 404 HANDLER (এটি ফাইলের একদম শেষে থাকতে হবে)
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.url}`,
  });
});

// ═══════════════════════════════════════════════════════
// ✅ UPDATE STUDENT INFO (Admin Only)
// ═══════════════════════════════════════════════════════
app.patch("/api/students/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body || {};

    const studentsColl = getCollection("students");
    if (!studentsColl) {
      return res
        .status(500)
        .json({ success: false, message: "DB not connected" });
    }

    // ── Allowlist — any other field will be ignored ──
    const ALLOWED_FIELDS = [
      "name",
      "phone",
      "email",
      "country",
      "nationalId",
      "dateOfBirth",
      "age",
      "gender",
      "maritalStatus",
      "occupation",
      "fatherName",
      "motherName",
      "guardianPhone",
      "guardianName",
      "presentAddress",
      "permanentAddress",
      "course",
      "department",
      "batchType",
      "batchSchedule",
      "courseFee",
      "paidAmount",
      "dueAmount",
      "scholarshipAmount",
      "paymentStatus",
      "paymentMethod",
      "paymentType",
      "transactionId",
      "paymentRemarks",
      "status",
    ];

    const filtered = {};
    Object.keys(updates).forEach((k) => {
      if (ALLOWED_FIELDS.includes(k)) filtered[k] = updates[k];
    });

    if (Object.keys(filtered).length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No valid fields to update" });
    }

    filtered.updatedAt = new Date();

    // ✅ Try by _id first, then by studentId as fallback
    const { ObjectId } = require("mongodb");
    let filter = {};
    try {
      filter = { _id: new ObjectId(id) };
    } catch {
      filter = { studentId: id };
    }

    let result = await studentsColl.updateOne(filter, { $set: filtered });

    if (result.matchedCount === 0) {
      result = await studentsColl.updateOne(
        { studentId: id },
        { $set: filtered },
      );
    }

    if (result.matchedCount === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Student not found" });
    }

    // ✅ Auto-recalc due if fee/paid changed
    if (
      filtered.courseFee !== undefined ||
      filtered.paidAmount !== undefined ||
      filtered.scholarshipAmount !== undefined
    ) {
      const student = await studentsColl.findOne(filter);
      if (student) {
        const fee = Number(student.courseFee) || 0;
        const paid = Number(student.paidAmount) || 0;
        const sch = Number(student.scholarshipAmount) || 0;
        const due = Math.max(fee - paid - sch, 0);
        let paymentStatus = "Unpaid";
        if (fee > 0 && due === 0) paymentStatus = "Paid";
        else if (paid > 0) paymentStatus = "Partial";
        await studentsColl.updateOne(filter, {
          $set: { dueAmount: due, paymentStatus },
        });
      }
    }

    console.log(`✅ Student ${id} updated:`, Object.keys(filtered).join(", "));
    return res.json({
      success: true,
      message: "Student information updated successfully",
      updatedFields: Object.keys(filtered),
    });
  } catch (error) {
    console.error("❌ Update student error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DIAGNOSTIC: Batch status check
app.get("/api/debug/batch-diagnosis", (req, res) => {
  try {
    const { department } = req.query;
    const data = readBatchesData();
    const allBatches = data.batches || [];

    const eldersBatches = allBatches.filter(
      (b) => String(b.department || "").toLowerCase() === "elders",
    );
    const runningBatches = allBatches.filter((b) => b.isRunningBatch === true);

    const filtered =
      department && department !== "All"
        ? allBatches.filter((b) => batchMatchesDepartment(b, department))
        : allBatches;

    res.json({
      success: true,
      totalBatchesInFile: allBatches.length,
      eldersBatches: eldersBatches.length,
      runningBatches: runningBatches.length,
      matchedWithFilter: filtered.length,
      filterDepartment: department || "All",
      batchList: allBatches.map((b) => ({
        name: b.name,
        course: b.course,
        department: b.department,
        isRunningBatch: b.isRunningBatch || false,
        isAutoCreated: b.isAutoCreated || false,
        status: b.status,
        students: b.students || 0,
      })),
      diagnostics: {
        seedCalled: eldersBatches.length > 0 ? "✅ YES" : "❌ NO",
        hasRunningBatches:
          runningBatches.length > 0
            ? `✅ ${runningBatches.length} running`
            : "❌ NONE",
        departmentMatch:
          filtered.length > 0 ? `✅ ${filtered.length} match` : "❌ NONE",
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ DEBUG: Every batch with its student
app.get("/api/debug/batches-with-students", async (req, res) => {
  try {
    const batchesData = readBatchesData();
    const bsColl = getCollection("batch_students");

    const result = [];

    for (const batch of batchesData.batches || []) {
      const students = bsColl
        ? await bsColl
            .find({ batchId: String(batch._id) })
            .project({ name: 1, studentId: 1, gender: 1 })
            .toArray()
        : [];

      result.push({
        batchId: batch._id,
        batchName: batch.name,
        course: batch.course,
        department: batch.department,
        isRunningBatch: batch.isRunningBatch || false,
        isAutoCreated: batch.isAutoCreated || false,
        storedCount: batch.students || 0,
        actualStudentsInDb: students.length,
        students,
      });
    }

    res.json({ success: true, totalBatches: result.length, batches: result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ ERROR
app.use(errorHandler);
app.use(errorHandler);
// ✅ SERVER START FUNCTION
const startServer = async () => {
  try {
    await connectDB();
    // ═══════════════════════════════════════════════
    // ✅ UPDATE STUDENT INF (Admin Only)
    // ═══════════════════════════════════════════════════════
    app.patch("/api/students/update/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const updates = req.body || {};

        const studentsColl = getCollection("students");
        if (!studentsColl) {
          return res
            .status(500)
            .json({ success: false, message: "DB not connected" });
        }

        // ── Allowlist — other fields ignored ──
        const ALLOWED_FIELDS = [
          "name",
          "phone",
          "email",
          "country",
          "nationalId",
          "dateOfBirth",
          "age",
          "gender",
          "maritalStatus",
          "occupation",
          "fatherName",
          "motherName",
          "guardianPhone",
          "guardianName",
          "presentAddress",
          "permanentAddress",
          "course",
          "department",
          "batchType",
          "batchSchedule",
          "courseFee",
          "paidAmount",
          "dueAmount",
          "scholarshipAmount",
          "paymentStatus",
          "paymentMethod",
          "paymentType",
          "transactionId",
          "paymentRemarks",
          "status",
        ];

        const filtered = {};
        Object.keys(updates).forEach((k) => {
          if (ALLOWED_FIELDS.includes(k)) filtered[k] = updates[k];
        });

        if (Object.keys(filtered).length === 0) {
          return res
            .status(400)
            .json({ success: false, message: "No valid fields to update" });
        }

        filtered.updatedAt = new Date();

        // Try by _id first, then studentId
        const { ObjectId } = require("mongodb");
        let filter = {};
        try {
          filter = { _id: new ObjectId(id) };
        } catch {
          filter = { studentId: id };
        }

        let result = await studentsColl.updateOne(filter, { $set: filtered });

        if (result.matchedCount === 0) {
          result = await studentsColl.updateOne(
            { studentId: id },
            { $set: filtered },
          );
        }

        if (result.matchedCount === 0) {
          return res
            .status(404)
            .json({ success: false, message: "Student not found" });
        }

        // Auto-recalc due if feepaid change
        if (
          filtered.courseFee !== undefined ||
          filtered.paidAmount !== undefined ||
          filtered.scholarshipAmount !== undefined
        ) {
          const student = await studentsColl.findOne(filter);
          if (student) {
            const fee = Number(student.courseFee) || 0;
            const paid = Number(student.paidAmount) || 0;
            const sch = Number(student.scholarshipAmount) || 0;
            const due = Math.max(fee - paid - sch, 0);
            let paymentStatus = "Unpaid";
            if (fee > 0 && due === 0) paymentStatus = "Paid";
            else if (paid > 0) paymentStatus = "Partial";
            await studentsColl.updateOne(filter, {
              $set: { dueAmount: due, paymentStatus },
            });
          }
        }

        console.log(
          `✅ Student ${id} updated:`,
          Object.keys(filtered).join(", "),
        );
        return res.json({
          success: true,
          message: "Student information updated successfully",
          updatedFields: Object.keys(filtered),
        });
      } catch (error) {
        console.error("❌ Update student error:", error);
        return res.status(500).json({ success: false, message: error.message });
      }
    });
    // ============================================================
    // COMPLAINT / FEEDBACK MODULE (JSON File Based)
    // ============================================================
    const COMPLAINTS_FILE = path.join(__dirname, "complaints.json");

    if (!fs.existsSync(COMPLAINTS_FILE)) {
      fs.writeFileSync(
        COMPLAINTS_FILE,
        JSON.stringify({ complaints: [] }, null, 2),
      );
      console.log("✅ complaints.json created");
    }

    function readComplaints() {
      try {
        return JSON.parse(fs.readFileSync(COMPLAINTS_FILE, "utf8"));
      } catch {
        return { complaints: [] };
      }
    }

    function writeComplaints(data) {
      fs.writeFileSync(COMPLAINTS_FILE, JSON.stringify(data, null, 2));
    }

    // ---- Simple auth middleware (Bearer token check) ----
    // আপনার manager routes-এ যদি আলাদা auth থেকে থাকে, সেটা রাখুন।
    // এটা fallback হিসেবে কাজ করবে।
    function complaintAuth(req, res, next) {
      const auth = req.headers.authorization || "";
      const token = auth.replace(/^Bearer\s+/i, "").trim();
      if (!token) return res.status(401).json({ message: "Session expired" });
      next();
    }

    // ---------- PUBLIC: কমপ্লেইন সাবমিট ----------
    app.post("/api/complaints", (req, res) => {
      try {
        const {
          type,
          role,
          name,
          studentId,
          employeeId,
          department,
          rating,
          message,
          anonymous,
        } = req.body || {};

        if (
          !role ||
          (role !== "employee" && !department) ||
          !message ||
          !String(message).trim()
        ) {
          return res
            .status(400)
            .json({ message: "role, department and message are required" });
        }

        const data = readComplaints();
        if (!data.complaints) data.complaints = [];

        const doc = {
          _id:
            "cmp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
          type: type || "obijog",
          role,
          name: anonymous ? "" : String(name || "").trim(),
          studentId: anonymous ? "" : String(studentId || "").trim(),
          employeeId: anonymous ? "" : String(employeeId || "").trim(),
          department: department || "",
          rating: Number(rating) || 0,
          message: String(message).trim(),
          anonymous: !!anonymous,
          status: "new",
          managerNotes: "",
          resolvedAt: null,
          submittedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          ipAddress: req.ip || "",
          userAgent: req.headers["user-agent"] || "",
        };

        data.complaints.unshift(doc);
        writeComplaints(data);

        res.status(201).json({
          message: "Submitted successfully",
          id: doc._id,
          submittedAt: doc.submittedAt,
        });
      } catch (err) {
        console.error("❌ complaint submit error:", err);
        res.status(500).json({ message: err.message });
      }
    });

    // ---------- MANAGER: সব কমপ্লেইন লিস্ট ----------
    app.get("/api/manager/complaints", complaintAuth, (req, res) => {
      try {
        const { status, type, department, q } = req.query;
        const data = readComplaints();
        let list = data.complaints || [];

        if (status && status !== "All")
          list = list.filter((c) => c.status === status);
        if (type && type !== "All") list = list.filter((c) => c.type === type);
        if (department && department !== "All")
          list = list.filter((c) => c.department === department);
        if (q && String(q).trim()) {
          const needle = String(q).trim().toLowerCase();
          list = list.filter(
            (c) =>
              (c.message || "").toLowerCase().includes(needle) ||
              (c.name || "").toLowerCase().includes(needle) ||
              (c.studentId || "").toLowerCase().includes(needle) ||
              (c.employeeId || "").toLowerCase().includes(needle),
          );
        }

        list.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

        res.json({ complaints: list, total: list.length });
      } catch (err) {
        res.status(500).json({ message: err.message });
      }
    });

    // ---------- MANAGER: স্ট্যাটস ----------
    app.get("/api/manager/complaints/stats", complaintAuth, (req, res) => {
      try {
        const data = readComplaints();
        const list = data.complaints || [];

        const stats = {
          total: list.length,
          new: 0,
          in_review: 0,
          resolved: 0,
          archived: 0,
          byType: {},
          byDepartment: {},
        };

        list.forEach((c) => {
          if (stats[c.status] !== undefined) stats[c.status]++;
          stats.byType[c.type] = (stats.byType[c.type] || 0) + 1;
          stats.byDepartment[c.department] =
            (stats.byDepartment[c.department] || 0) + 1;
        });

        res.json(stats);
      } catch (err) {
        res.status(500).json({ message: err.message });
      }
    });

    // -------- MANAGER: আপডেট -------
    app.patch("/api/manager/complaints/:id", complaintAuth, (req, res) => {
      try {
        const { id } = req.params;
        const { status, managerNotes } = req.body || {};

        const data = readComplaints();
        const idx = (data.complaints || []).findIndex((c) => c._id === id);
        if (idx === -1) return res.status(404).json({ message: "Not found" });

        const item = data.complaints[idx];
        if (status) item.status = status;
        if (managerNotes !== undefined) item.managerNotes = managerNotes;
        if (status === "resolved") item.resolvedAt = new Date().toISOString();
        if (status === "new") item.resolvedAt = null;
        item.updatedAt = new Date().toISOString();

        data.complaints[idx] = item;
        writeComplaints(data);

        res.json({ complaint: item });
      } catch (err) {
        res.status(500).json({ message: err.message });
      }
    });

    // ---------- MANAGER: ডিলিট ----------
    app.delete("/api/manager/complaints/:id", complaintAuth, (req, res) => {
      try {
        const { id } = req.params;
        const data = readComplaints();
        const before = (data.complaints || []).length;
        data.complaints = (data.complaints || []).filter((c) => c._id !== id);
        if (data.complaints.length === before)
          return res.status(404).json({ message: "Not found" });

        writeComplaints(data);
        res.json({ message: "Deleted" });
      } catch (err) {
        res.status(500).json({ message: err.message });
      }
    });
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🌐 URL: http://localhost:${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error.message);
    process.exit(1);
  }
};
// ✅ DEBUG  (server start এর সময় দেখ)
console.log("════════════════════════════════════════");
console.log("🔑 ENV Load Check:");
console.log("   __dirname:", __dirname);
console.log("   .env exists:", fs.existsSync(path.join(__dirname, ".env")));
console.log("   STORE_ID:", process.env.SSLCOMMERZ_STORE_ID || "❌ MISSING");
console.log(
  "   STORE_PASSWD:",
  process.env.SSLCOMMERZ_STORE_PASSWD ? "✅ Loaded" : "❌ MISSING",
);
console.log("   IS_LIVE:", process.env.SSLCOMMERZ_IS_LIVE || "❌ MISSING");
console.log("════════════════════════════════════════");
// ============================================

startServer();

// ✅ GRACEFUL SHUTD
process.on("SIGINT", async () => {
  console.log("\n🔄 Shutting down gracefully...");
  await closeDB();
  console.log("✅ Server closed");
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n🔄 Shutting down gracefully...");
  await closeDB();
  console.log("✅ Server closed");
  process.exit(0);
});

// ✅ GRACEFUL SHUTDOWN
process.on("SIGINT", async () => {
  console.log("\n🔄 Shutting down gracefully...");
  await closeDB();
  console.log("✅ Server closed");
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n🔄 Shutting down gracefully...");
  await closeDB();
  console.log("✅ Server closed");
  process.exit(0);
});

// ✅ GRACEFUL SHUTDO
// =========================================
process.on("SIGINT", async () => {
  console.log("\n🔄 Shutting down gracefully...");
  await closeDB();

  console.log("✅ Server closed");
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n🔄 Shutting down gracefully...");
  await closeDB();
  console.log("✅ Server closedd");
  process.exit(0);
});
