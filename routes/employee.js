const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const multer = require("multer");
const nodemailer = require("nodemailer");
const { ObjectId } = require("mongodb");

/*
  server ফাইলে:
  app.use("/api/employee", require("./routes/employee")(getCollection, adminAuth));
  adminAuth = আপনার অ্যাডমিন যাচাই করার middleware। না দিলে admin route চালু হবে না।
*/

const f = (type, extra = {}) => ({ type, ...extra });
const req_ = { required: true };

// personal = নির্দিষ্ট employee এর, create/remove = employee কী করতে পারবে
const RESOURCES = {
  notices: {
    fields: { title: f("text", req_), body: f("long", req_) },
    notify: "নতুন নোটিশ",
  },
  holidays: { fields: { date: f("date", req_), title: f("text", req_) } },
  tasks: {
    personal: true,
    notify: "টাস্ক আপডেট",
    fields: {
      title: f("text", req_),
      details: f("long"),
      dueDate: f("date"),
      status: f("select", { options: ["Pending", "In Progress", "Done"] }),
    },
    employeeUpdate: ["status"],
  },
  payslips: {
    personal: true,
    notify: "নতুন পে-স্লিপ",
    fields: {
      month: f("month", req_),
      basic: f("number", req_),
      bonus: f("number"),
      deduction: f("number"),
      note: f("text"),
    },
  },
  reviews: {
    personal: true,
    notify: "নতুন পারফরম্যান্স রিভিউ",
    fields: {
      period: f("text", req_),
      rating: f("select", { options: ["1", "2", "3", "4", "5"] }),
      feedback: f("long"),
      goals: f("long"),
    },
  },
  schedules: {
    personal: true,
    notify: "ক্লাস শিডিউল আপডেট",
    fields: {
      day: f("select", {
        options: ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"],
      }),
      time: f("time", req_),
      className: f("text", req_),
      link: f("url"),
    },
  },
  reports: {
    personal: true,
    create: true,
    remove: true,
    fields: { date: f("date", req_), work: f("long", req_) },
  },
  requests: {
    personal: true,
    create: true,
    removePending: true,
    notify: "আপনার অনুরোধের আপডেট",
    fields: {
      kind: f("select", { options: ["Advance Salary", "Expense"] }),
      amount: f("number", req_),
      reason: f("long", req_),
    },
    adminFields: {
      status: f("select", { options: ["Pending", "Approved", "Rejected"] }),
      reply: f("text"),
    },
  },
  corrections: {
    personal: true,
    create: true,
    removePending: true,
    notify: "হাজিরা সংশোধনের আপডেট",
    fields: {
      date: f("date", req_),
      checkIn: f("time", req_),
      checkOut: f("time"),
      reason: f("long", req_),
    },
    adminFields: {
      status: f("select", { options: ["Pending", "Approved", "Rejected"] }),
      reply: f("text"),
    },
  },
  messages: {
    personal: true,
    create: true,
    notify: "অ্যাডমিন উত্তর দিয়েছেন",
    fields: { subject: f("text", req_), body: f("long", req_) },
    adminFields: { reply: f("long") },
  },
};

const PATTERNS = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  month: /^\d{4}-\d{2}$/,
  time: /^([01]\d|2[0-3]):[0-5]\d$/,
  url: /^https?:\/\/\S+$/i,
};

function clean(fields, body, partial) {
  const out = {};
  for (const [key, rule] of Object.entries(fields)) {
    if (body[key] === undefined) {
      if (partial) continue;
      if (rule.required) throw new Error("সব দরকারি ঘর পূরণ করুন");
      out[key] = rule.options
        ? rule.options[0]
        : rule.type === "number"
          ? 0
          : "";
      continue;
    }
    let v = String(body[key] ?? "")
      .trim()
      .slice(0, 3000);
    // খালি optional select: নতুন হলে প্রথম option, আপডেটে আগেরটাই থাকবে
    if (!v && rule.options && !rule.required) {
      if (!partial) out[key] = rule.options[0];
      continue;
    }
    if (!v && rule.required) throw new Error("সব দরকারি ঘর পূরণ করুন");
    if (rule.options && !rule.options.includes(v))
      throw new Error(`${key} সঠিক নয়`);
    if (v && PATTERNS[rule.type] && !PATTERNS[rule.type].test(v))
      throw new Error(`${key} সঠিক নয়`);
    if (rule.type === "number") {
      v = Number(v || 0);
      if (!Number.isFinite(v) || v < 0) throw new Error(`${key} সঠিক নয়`);
    }
    out[key] = v;
  }
  return out;
}

module.exports = (getCollection, adminAuth) => {
  const router = express.Router();
  const missing = ["EMPLOYEE_JWT_SECRET", "SMTP_USER", "SMTP_PASS"].filter(
    (k) => !process.env[k],
  );
  if (missing.length) console.warn("⚠️ .env এ নেই:", missing.join(", "));
  const secret = () => process.env.EMPLOYEE_JWT_SECRET;

  // true = employee নিজেই ID, designation, department, join date, salary বদলাতে পারবে
  // false = শুধু অ্যাডমিন পারবে
  const ALLOW_OFFICE_FIELD_EDIT = true;

  // true = employee নিজের সব রেকর্ড (হাজিরা, ছুটি, পে-স্লিপ, রিভিউ ইত্যাদি) যোগ/এডিট/ডিলিট করতে পারবে
  const ALLOW_FULL_EDIT = true;
  // true = সবার জন্য যে তথ্য (নোটিশ, ছুটির দিন) সেটাও employee যোগ/এডিট/ডিলিট করতে পারবে
  const ALLOW_SHARED_EDIT = true;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) =>
      cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)),
  }).single("image");

  // ---------- BD time (UTC+6) ----------
  const BD_OFFSET = 6 * 60 * 60 * 1000;
  const nowBd = () => new Date(Date.now() + BD_OFFSET);
  const todayBd = () => nowBd().toISOString().split("T")[0];
  const timeBd = (d = nowBd()) => {
    const h = d.getUTCHours();
    const m = d.getUTCMinutes();
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
  };
  const publicData = (e) => ({
    _id: String(e._id),
    name: e.name,
    email: e.email,
    designation: e.designation,
    department: e.department || "",
    employeeId: e.employeeId || "",
    phone: e.phone || "",
    joinDate: e.joinDate || "",
    status: e.status || "Active",
    salary: e.salary || 0,
    profileImage: e.profileImage || "",
    address: e.address || "",
    emergencyContact: e.emergencyContact || "",
    bloodGroup: e.bloodGroup || "",
    canEditOffice: ALLOW_OFFICE_FIELD_EDIT,
    canEditRecords: ALLOW_FULL_EDIT,
  });

  const auth = async (req, res, next) => {
    try {
      const token = (req.headers.authorization || "").replace(
        /^Bearer\s+/i,
        "",
      );
      const payload = jwt.verify(token, secret());
      if (payload.type !== "employee") throw new Error("wrong token");
      req.employeeDbId = payload.id;
      next();
    } catch {
      return res.status(401).json({ message: "আবার লগইন করুন" });
    }
  };

  // ================== LEAVE — EDIT (only pending) ==================
  router.put("/leave/:id", auth, async (req, res) => {
    try {
      const { id } = req.params;
      if (!ObjectId.isValid(id))
        return res.status(400).json({ message: "ভুল আইডি" });

      const coll = getCollection("employee_leaves");
      const leave = await coll.findOne({
        _id: new ObjectId(id),
        employeeDbId: req.employeeDbId,
      });
      if (!leave) return res.status(404).json({ message: "পাওয়া যায়নি" });
      if (!ALLOW_FULL_EDIT && leave.status !== "Pending")
        return res
          .status(400)
          .json({ message: "শুধু Pending আবেদন এডিট করা যায়" });

      const { type, fromDate, toDate, reason } = req.body || {};
      if (!type || !fromDate || !toDate || !reason)
        return res.status(400).json({ message: "সব ফিল্ড পূরণ করুন" });

      const from = new Date(fromDate);
      const to = new Date(toDate);
      if (isNaN(from) || isNaN(to) || to < from)
        return res.status(400).json({ message: "তারিখ সঠিকভাবে দিন" });

      const days = Math.round((to - from) / 86400000) + 1;

      await coll.updateOne(
        { _id: leave._id },
        {
          $set: {
            type: String(type).trim(),
            fromDate,
            toDate,
            days,
            reason: String(reason).trim(),
            // এডিট করলে আবার অনুমোদন লাগবে
            status: "Pending",
            updatedAt: new Date(),
          },
        },
      );
      const updated = await coll.findOne({ _id: leave._id });
      res.json({ success: true, leave: updated });
    } catch (err) {
      console.error("Leave edit error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== PROFILE — UPDATE ==================
  router.put("/profile", auth, async (req, res) => {
    try {
      let oid;
      try {
        oid = new ObjectId(req.employeeDbId);
      } catch {
        return res.status(401).json({ message: "আবার লগইন করুন" });
      }
      const coll = getCollection("employees");
      const employee = await coll.findOne({ _id: oid });
      if (!employee)
        return res.status(401).json({ message: "অ্যাকাউন্ট পাওয়া যায়নি" });

      const body = req.body || {};
      const { name } = body;
      const updates = { updatedAt: new Date() };

      if (name !== undefined) {
        if (String(name).trim().length < 2)
          return res.status(400).json({ message: "নাম কমপক্ষে ২ অক্ষরের হবে" });
        updates.name = String(name).trim();
      }

      const textFields = ["phone", "address", "emergencyContact", "bloodGroup"];
      if (ALLOW_OFFICE_FIELD_EDIT)
        textFields.push("designation", "department", "joinDate");
      textFields.forEach((key) => {
        if (body[key] !== undefined) updates[key] = String(body[key]).trim();
      });

      if (ALLOW_OFFICE_FIELD_EDIT) {
        if (body.employeeId !== undefined) {
          const employeeId = String(body.employeeId).trim();
          if (
            employeeId &&
            employeeId !== employee.employeeId &&
            (await coll.findOne({ employeeId, _id: { $ne: oid } }))
          )
            return res
              .status(400)
              .json({ message: "এই Employee ID অন্য কেউ ব্যবহার করছে" });
          updates.employeeId = employeeId;
        }
        if (body.salary !== undefined) {
          const salary = Number(body.salary);
          if (!Number.isFinite(salary) || salary < 0)
            return res.status(400).json({ message: "Salary সঠিকভাবে দিন" });
          updates.salary = salary;
        }
      }

      // email বদলালে বর্তমান পাসওয়ার্ড লাগবে (এটাই login ও reset এর ঠিকানা)
      if (body.email !== undefined) {
        const email = String(body.email).trim().toLowerCase();
        if (email !== employee.email) {
          if (!EMAIL_RE.test(email))
            return res.status(400).json({ message: "ইমেইল সঠিক নয়" });
          const ok = await bcrypt.compare(
            String(body.currentPassword || ""),
            employee.passwordHash,
          );
          if (!ok)
            return res.status(400).json({ message: "বর্তমান পাসওয়ার্ড ভুল" });
          if (await coll.findOne({ email, _id: { $ne: oid } }))
            return res
              .status(400)
              .json({ message: "এই ইমেইল অন্য অ্যাকাউন্টে আছে" });
          updates.email = email;
        }
      }

      await coll.updateOne({ _id: oid }, { $set: updates });
      const updated = await coll.findOne({ _id: oid });
      res.json({ success: true, employee: publicData(updated) });
    } catch (err) {
      console.error("Profile update error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== PROFILE — CHANGE PASSWORD ==================
  router.post("/profile/change-password", auth, async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body || {};
      if (!currentPassword || !newPassword)
        return res.status(400).json({ message: "সব ফিল্ড পূরণ করুন" });
      if (String(newPassword).length < 6)
        return res
          .status(400)
          .json({ message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে" });

      let oid;
      try {
        oid = new ObjectId(req.employeeDbId);
      } catch {
        return res.status(401).json({ message: "আবার লগইন করুন" });
      }
      const coll = getCollection("employees");
      const employee = await coll.findOne({ _id: oid });
      if (!employee)
        return res.status(401).json({ message: "অ্যাকাউন্ট পাওয়া যায়নি" });

      const ok = await bcrypt.compare(
        String(currentPassword),
        employee.passwordHash,
      );
      if (!ok)
        return res.status(400).json({ message: "বর্তমান পাসওয়ার্ড ভুল" });

      const passwordHash = await bcrypt.hash(String(newPassword), 10);
      await coll.updateOne(
        { _id: oid },
        { $set: { passwordHash, updatedAt: new Date() } },
      );
      res.json({ success: true, message: "পাসওয়ার্ড পরিবর্তন হয়েছে" });
    } catch (err) {
      console.error("Password change error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== PROFILE — IMAGE (imgbb) ==================
  router.post("/profile/image", auth, (req, res) => {
    upload(req, res, async (uploadErr) => {
      try {
        if (uploadErr)
          return res
            .status(400)
            .json({ message: "ছবি সর্বোচ্চ 2MB হতে পারবে" });
        if (!req.file)
          return res.status(400).json({ message: "JPG, PNG বা WEBP ছবি দিন" });
        const key = process.env.IMGBB_API_KEY;
        if (!key)
          return res.status(503).json({ message: "IMGBB_API_KEY সেট করা নেই" });

        const imgRes = await fetch(
          `https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            body: new URLSearchParams({
              image: req.file.buffer.toString("base64"),
            }),
          },
        );
        const data = await imgRes.json();
        if (!imgRes.ok || !data.success)
          return res.status(502).json({ message: "ছবি আপলোড হয়নি" });

        const profileImage = data.data.display_url || data.data.url;
        await getCollection("employees").updateOne(
          { _id: new ObjectId(req.employeeDbId) },
          { $set: { profileImage, updatedAt: new Date() } },
        );
        res.json({ success: true, profileImage });
      } catch (err) {
        console.error("Image upload error:", err.message);
        res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
      }
    });
  });

  router.delete("/profile/image", auth, async (req, res) => {
    try {
      if (!ObjectId.isValid(req.employeeDbId))
        return res.status(401).json({ message: "আবার লগইন করুন" });
      await getCollection("employees").updateOne(
        { _id: new ObjectId(req.employeeDbId) },
        { $set: { profileImage: "", updatedAt: new Date() } },
      );
      res.json({ success: true });
    } catch (err) {
      console.error("Image delete error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== FORGOT PASSWORD (email OTP) ==================
  const OTP_MINUTES = 10;
  const MAX_ATTEMPTS = 5; // প্রতি কোডে
  const MAX_CODES_PER_HOUR = 5;

  router.post("/forgot-password", async (req, res) => {
    try {
      const email = String(req.body?.email || "")
        .trim()
        .toLowerCase();
      if (!EMAIL_RE.test(email))
        return res.status(400).json({ message: "ইমেইল সঠিক নয়" });

      const { SMTP_USER } = process.env;
      // Gmail App Password space সহ কপি হলেও যেন চলে
      const isGmail =
        (process.env.SMTP_HOST || "smtp.gmail.com") === "smtp.gmail.com";
      const SMTP_PASS = isGmail
        ? (process.env.SMTP_PASS || "").replace(/\s/g, "")
        : process.env.SMTP_PASS;
      if (!SMTP_USER || !SMTP_PASS)
        return res.status(503).json({ message: "ইমেইল সার্ভিস সেট করা নেই" });

      const port = Number(process.env.SMTP_PORT) || 465;
      const mailer = nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port,
        secure: port === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });
      // অ্যাকাউন্ট খোঁজার আগেই SMTP যাচাই, যাতে সমস্যা ধরা পড়ে
      // কিন্তু কোন ইমেইলের অ্যাকাউন্ট আছে তা ফাঁস না হয়
      try {
        await mailer.verify();
      } catch (e) {
        console.error("SMTP verify error:", e.code, e.message);
        return res.status(502).json({
          message: "ইমেইল পাঠানো যাচ্ছে না",
          code: e.code || "SMTP_ERROR",
        });
      }

      // ইমেইল থাকুক বা না থাকুক, একই উত্তর
      const reply = {
        success: true,
        message: "অ্যাকাউন্ট থাকলে ইমেইলে কোড পাঠানো হয়েছে",
      };
      const coll = getCollection("employees");
      const employee = await coll.findOne({ email });
      if (!employee) return res.json(reply);

      const now = Date.now();
      const sends = (employee.resetSends || []).filter(
        (t) => now - t < 3600000,
      );
      const last = sends[sends.length - 1];
      if (sends.length >= MAX_CODES_PER_HOUR || (last && now - last < 60000))
        return res.json(reply);

      const otp = String(crypto.randomInt(100000, 1000000));
      await coll.updateOne(
        { _id: employee._id },
        {
          $set: {
            resetHash: await bcrypt.hash(otp, 10),
            resetExpires: new Date(now + OTP_MINUTES * 60000),
            resetAttempts: 0,
            resetSends: [...sends, now],
          },
        },
      );

      try {
        await mailer.sendMail({
          from: `"Tarbiyah Online" <${process.env.SMTP_FROM || SMTP_USER}>`,
          to: email,
          subject: "পাসওয়ার্ড রিসেট কোড",
          text: `আপনার কোড: ${otp}\n\nকোডটি ${OTP_MINUTES} মিনিট পর্যন্ত চলবে। আপনি অনুরোধ না করলে এই ইমেইল উপেক্ষা করুন।`,
        });
      } catch (mailErr) {
        console.error("Reset mail error:", mailErr.code, mailErr.message);
        // ইমেইল যায়নি, তাই এই চেষ্টা limit এ গোনা হবে না
        await coll.updateOne(
          { _id: employee._id },
          { $set: { resetSends: sends } },
        );
      }
      res.json(reply);
    } catch (err) {
      console.error("Forgot password error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  router.post("/reset-password", async (req, res) => {
    try {
      const email = String(req.body?.email || "")
        .trim()
        .toLowerCase();
      const otp = String(req.body?.otp || "").trim();
      const newPassword = String(req.body?.newPassword || "");
      if (newPassword.length < 6)
        return res
          .status(400)
          .json({ message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে" });

      const bad = () =>
        res.status(400).json({ message: "কোড ভুল বা মেয়াদ শেষ" });
      const coll = getCollection("employees");
      const employee = await coll.findOne({ email });
      if (!employee?.resetHash || new Date(employee.resetExpires) < new Date())
        return bad();

      // আগে attempt গুনি, যাতে একসাথে অনেক request দিয়ে guess করা না যায়
      const counted = await coll.updateOne(
        { _id: employee._id, resetAttempts: { $lt: MAX_ATTEMPTS } },
        { $inc: { resetAttempts: 1 } },
      );
      if (!counted.modifiedCount) return bad();
      if (!(await bcrypt.compare(otp, employee.resetHash))) return bad();

      const done = await coll.updateOne(
        { _id: employee._id, resetHash: employee.resetHash },
        {
          $set: {
            passwordHash: await bcrypt.hash(newPassword, 10),
            updatedAt: new Date(),
          },
          $unset: { resetHash: "", resetExpires: "", resetAttempts: "" },
        },
      );
      if (!done.modifiedCount) return bad();
      res.json({ success: true, message: "পাসওয়ার্ড পরিবর্তন হয়েছে" });
    } catch (err) {
      console.error("Reset password error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== HEALTH ==================
  router.get("/health", async (req, res) => {
    const result = {
      secret: Boolean(process.env.EMPLOYEE_JWT_SECRET),
      db: false,
      account: false,
      hash: false,
      // শুধু আছে কি না দেখায়, মান দেখায় না
      version: "smtp-check-1",
      smtpUser: Boolean(process.env.SMTP_USER),
      smtpPass: Boolean(process.env.SMTP_PASS),
    };
    try {
      const doc = await getCollection("employees").findOne({});
      result.db = true;
      result.account = Boolean(doc);
      result.hash = Boolean(doc?.passwordHash);
    } catch (err) {
      result.error = err.name;
    }
    res.json(result);
  });

  // ================== AUTH ==================
  router.post("/login", async (req, res) => {
    try {
      const email = String(req.body?.email || "")
        .trim()
        .toLowerCase();
      const password = String(req.body?.password || "");
      const employee = await getCollection("employees").findOne({ email });
      if (
        !employee?.passwordHash ||
        !(await bcrypt.compare(password, employee.passwordHash))
      ) {
        return res.status(401).json({ message: "ইমেইল বা পাসওয়ার্ড ঠিক নেই" });
      }
      const token = jwt.sign(
        { id: String(employee._id), type: "employee" },
        secret(),
        { expiresIn: "8h" },
      );
      res.json({ token, employee: publicData(employee) });
    } catch (err) {
      console.error("Employee login error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  router.get("/me", auth, async (req, res) => {
    try {
      let oid;
      try {
        oid = new ObjectId(req.employeeDbId);
      } catch {
        return res.status(401).json({ message: "আবার লগইন করুন" });
      }
      const employee = await getCollection("employees").findOne({ _id: oid });
      if (!employee)
        return res.status(401).json({ message: "অ্যাকাউন্ট পাওয়া যায়নি" });
      res.json({ employee: publicData(employee) });
    } catch (err) {
      console.error("Employee profile error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== ATTENDANCE — TODAY ==================
  router.get("/attendance/today", auth, async (req, res) => {
    try {
      const date = todayBd();
      const rec = await getCollection("employee_attendance").findOne({
        employeeDbId: req.employeeDbId,
        date,
      });
      res.json({ attendance: rec || null, date });
    } catch (err) {
      console.error("Today attendance error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // OFFICE_IPS="1.2.3.4,5.6.7.8" দিলে শুধু ওই network থেকে check-in/out হবে
  const officeOnly = (req, res, next) => {
    const allowed = (process.env.OFFICE_IPS || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const ip = String(req.ip || "").replace(/^::ffff:/, "");
    if (allowed.length && !allowed.includes(ip))
      return res
        .status(403)
        .json({ message: "অফিস নেটওয়ার্ক থেকে Check-in/out করুন" });
    next();
  };

  // ================== ATTENDANCE — CHECK-IN ==================
  router.post("/attendance/check-in", auth, officeOnly, async (req, res) => {
    try {
      const coll = getCollection("employee_attendance");
      const date = todayBd();
      const existing = await coll.findOne({
        employeeDbId: req.employeeDbId,
        date,
      });
      if (existing?.checkIn) {
        return res.status(400).json({ message: "আজ ইতিমধ্যে Check-in হয়েছে" });
      }
      const bd = nowBd();
      const hr = bd.getUTCHours();
      const min = bd.getUTCMinutes();
      const isLate = hr > 9 || (hr === 9 && min > 30);

      let employee = null;
      try {
        employee = await getCollection("employees").findOne({
          _id: new ObjectId(req.employeeDbId),
        });
      } catch {}

      const nowUtc = new Date();
      const doc = {
        employeeDbId: req.employeeDbId,
        employeeId: employee?.employeeId || "",
        name: employee?.name || "",
        department: employee?.department || "",
        date,
        checkIn: timeBd(bd),
        checkInISO: nowUtc.toISOString(),
        checkOut: "",
        checkOutISO: null,
        status: isLate ? "Late" : "Present",
        workingHours: 0,
        notes: String(req.body?.notes || "").trim(),
        createdAt: nowUtc,
        updatedAt: nowUtc,
      };
      const result = await coll.insertOne(doc);
      res.status(201).json({
        success: true,
        attendance: { ...doc, _id: result.insertedId },
      });
    } catch (err) {
      console.error("Check-in error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== ATTENDANCE — CHECK-OUT ==================
  router.post("/attendance/check-out", auth, officeOnly, async (req, res) => {
    try {
      const coll = getCollection("employee_attendance");
      const date = todayBd();
      const rec = await coll.findOne({ employeeDbId: req.employeeDbId, date });
      if (!rec || !rec.checkIn)
        return res.status(400).json({ message: "আগে Check-in করুন" });
      if (rec.checkOut)
        return res
          .status(400)
          .json({ message: "আজ ইতিমধ্যে Check-out হয়েছে" });

      const nowUtc = new Date();
      const checkInTime = rec.checkInISO
        ? new Date(rec.checkInISO).getTime()
        : nowUtc.getTime();
      const hours =
        Math.round(((nowUtc.getTime() - checkInTime) / 3600000) * 100) / 100;

      await coll.updateOne(
        { _id: rec._id },
        {
          $set: {
            checkOut: timeBd(),
            checkOutISO: nowUtc.toISOString(),
            workingHours: hours > 0 ? hours : 0,
            updatedAt: nowUtc,
          },
        },
      );
      const updated = await coll.findOne({ _id: rec._id });
      res.json({ success: true, attendance: updated });
    } catch (err) {
      console.error("Check-out error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== ATTENDANCE — HISTORY ==================
  router.get("/attendance/history", auth, async (req, res) => {
    try {
      const coll = getCollection("employee_attendance");
      const { month } = req.query;
      const filter = { employeeDbId: req.employeeDbId };
      if (month && /^\d{4}-\d{2}$/.test(month)) {
        filter.date = { $gte: `${month}-01`, $lte: `${month}-31` };
      }
      const records = await coll.find(filter).sort({ date: -1 }).toArray();
      res.json({ attendance: records, total: records.length });
    } catch (err) {
      console.error("Attendance history error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== ATTENDANCE — ADD / EDIT / DELETE ==================
  const STATUSES = ["Present", "Late", "Absent", "Leave"];
  const to12h = (t) => {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
  };

  // body যাচাই করে database এ রাখার মতো data বানায়
  const attendanceData = (body) => {
    const date = String(body.date || "");
    const checkIn = String(body.checkIn || "");
    const checkOut = String(body.checkOut || "");
    const status = String(body.status || "Present");
    const day = new Date(`${date}T00:00:00Z`);
    if (
      !PATTERNS.date.test(date) ||
      isNaN(day) ||
      day.toISOString().slice(0, 10) !== date
    )
      throw new Error("তারিখ সঠিকভাবে দিন");
    if (date > todayBd()) throw new Error("ভবিষ্যতের হাজিরা দেওয়া যাবে না");
    if (!STATUSES.includes(status)) throw new Error("Status সঠিক নয়");
    for (const t of [checkIn, checkOut])
      if (t && !PATTERNS.time.test(t)) throw new Error("সময় সঠিক নয়");
    if (["Present", "Late"].includes(status) && !checkIn)
      throw new Error("Check-in সময় দিন");
    if (checkOut && (!checkIn || checkOut <= checkIn))
      throw new Error("Check-out, Check-in এর পরে হতে হবে");
    const at = (t) => (t ? new Date(`${date}T${t}:00+06:00`) : null);
    const [a, b] = [at(checkIn), at(checkOut)];
    return {
      date,
      status,
      checkIn: to12h(checkIn),
      checkOut: to12h(checkOut),
      checkInISO: a ? a.toISOString() : null,
      checkOutISO: b ? b.toISOString() : null,
      workingHours: a && b ? Math.round((b - a) / 36000) / 100 : 0,
      notes: String(body.notes || "")
        .trim()
        .slice(0, 3000),
      updatedAt: new Date(),
    };
  };

  const saveAttendance = async (req, res) => {
    try {
      if (!ALLOW_FULL_EDIT)
        return res.status(403).json({ message: "অনুমতি নেই" });
      const coll = getCollection("employee_attendance");
      let old = null;
      if (req.params.id !== undefined) {
        if (!ObjectId.isValid(req.params.id))
          return res.status(400).json({ message: "ভুল আইডি" });
        old = await coll.findOne({
          _id: new ObjectId(req.params.id),
          employeeDbId: req.employeeDbId,
        });
        if (!old) return res.status(404).json({ message: "পাওয়া যায়নি" });
      }
      let data;
      try {
        data = attendanceData(req.body || {});
      } catch (e) {
        return res.status(400).json({ message: e.message });
      }
      const same = await coll.findOne({
        employeeDbId: req.employeeDbId,
        date: data.date,
      });
      if (same && String(same._id) !== String(old?._id))
        return res
          .status(400)
          .json({ message: "এই তারিখের হাজিরা আগে থেকেই আছে" });
      if (old) {
        await coll.updateOne({ _id: old._id }, { $set: data });
        return res.json({ success: true });
      }
      const me = ObjectId.isValid(req.employeeDbId)
        ? await getCollection("employees").findOne({
            _id: new ObjectId(req.employeeDbId),
          })
        : null;
      if (!me)
        return res.status(401).json({ message: "অ্যাকাউন্ট পাওয়া যায়নি" });
      await coll.insertOne({
        ...data,
        employeeDbId: req.employeeDbId,
        employeeId: me.employeeId || "",
        name: me.name || "",
        department: me.department || "",
        createdAt: new Date(),
      });
      res.status(201).json({ success: true });
    } catch (err) {
      console.error("Attendance save error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  };
  router.post("/attendance", auth, saveAttendance);
  router.put("/attendance/:id", auth, saveAttendance);

  router.delete("/attendance/:id", auth, async (req, res) => {
    try {
      if (!ALLOW_FULL_EDIT)
        return res.status(403).json({ message: "অনুমতি নেই" });
      if (!ObjectId.isValid(req.params.id))
        return res.status(400).json({ message: "ভুল আইডি" });
      const result = await getCollection("employee_attendance").deleteOne({
        _id: new ObjectId(req.params.id),
        employeeDbId: req.employeeDbId,
      });
      if (!result.deletedCount)
        return res.status(404).json({ message: "পাওয়া যায়নি" });
      res.json({ success: true });
    } catch (err) {
      console.error("Attendance delete error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== DASHBOARD STATS ==================
  router.get("/dashboard/stats", auth, async (req, res) => {
    try {
      const attColl = getCollection("employee_attendance");
      const leaveColl = getCollection("employee_leaves");

      const month = todayBd().slice(0, 7);
      const today = todayBd();

      const allAtt = await attColl
        .find({ employeeDbId: req.employeeDbId })
        .toArray();
      const monthAtt = allAtt.filter((a) => a.date && a.date.startsWith(month));
      const todayRec = allAtt.find((a) => a.date === today) || null;

      const present = monthAtt.filter((a) => a.status === "Present").length;
      const late = monthAtt.filter((a) => a.status === "Late").length;
      const absent = monthAtt.filter((a) => a.status === "Absent").length;
      const leave = monthAtt.filter((a) => a.status === "Leave").length;
      const totalHours = monthAtt.reduce(
        (s, a) => s + (Number(a.workingHours) || 0),
        0,
      );

      const leaves = await leaveColl
        .find({ employeeDbId: req.employeeDbId })
        .toArray();
      const year = String(nowBd().getUTCFullYear());
      const approved = leaves
        .filter(
          (l) => l.status === "Approved" && (l.fromDate || "").startsWith(year),
        )
        .reduce((s, l) => s + (Number(l.days) || 0), 0);
      const pending = leaves.filter((l) => l.status === "Pending").length;

      res.json({
        month,
        todayAttendance: todayRec,
        monthly: {
          present,
          late,
          absent,
          leave,
          totalWorkedDays: present + late,
          totalHours: Math.round(totalHours * 100) / 100,
        },
        leaves: { approved, pending, balance: Math.max(20 - approved, 0) },
      });
    } catch (err) {
      console.error("Dashboard stats error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== LEAVE — REQUEST =================
  router.post("/leave/request", auth, async (req, res) => {
    try {
      const { type, fromDate, toDate, reason } = req.body || {};
      if (!type || !fromDate || !toDate || !reason) {
        return res.status(400).json({ message: "সব ফিল্ড পূরণ করুন" });
      }
      const from = new Date(fromDate);
      const to = new Date(toDate);
      if (isNaN(from) || isNaN(to) || to < from) {
        return res.status(400).json({ message: "তারিখ সঠিকভাবে দিন" });
      }
      const days = Math.round((to - from) / 86400000) + 1;

      let employee = null;
      try {
        employee = await getCollection("employees").findOne({
          _id: new ObjectId(req.employeeDbId),
        });
      } catch {}

      const nowUtc = new Date();
      const doc = {
        employeeDbId: req.employeeDbId,
        employeeId: employee?.employeeId || "",
        name: employee?.name || "",
        department: employee?.department || "",
        type: String(type).trim(),
        fromDate,
        toDate,
        days,
        reason: String(reason).trim(),
        status: "Pending",
        managerNotes: "",
        appliedAt: nowUtc,
        updatedAt: nowUtc,
      };
      const result = await getCollection("employee_leaves").insertOne(doc);
      res
        .status(201)
        .json({ success: true, leave: { ...doc, _id: result.insertedId } });
    } catch (err) {
      console.error("Leave request error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== LEAVE — MY LIST ==================
  router.get("/leave/my", auth, async (req, res) => {
    try {
      const leaves = await getCollection("employee_leaves")
        .find({ employeeDbId: req.employeeDbId })
        .sort({ appliedAt: -1 })
        .toArray();
      res.json({ leaves, total: leaves.length });
    } catch (err) {
      console.error("Leaves fetch error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== LEAVE — CANCEL ==================
  router.delete("/leave/:id", auth, async (req, res) => {
    try {
      const { id } = req.params;
      if (!ObjectId.isValid(id))
        return res.status(400).json({ message: "ভুল আইডি" });
      const coll = getCollection("employee_leaves");
      const leave = await coll.findOne({
        _id: new ObjectId(id),
        employeeDbId: req.employeeDbId,
      });
      if (!leave) return res.status(404).json({ message: "পাওয়া যায়নি" });
      if (!ALLOW_FULL_EDIT && leave.status !== "Pending") {
        return res
          .status(400)
          .json({ message: "শুধু Pending আবেদন বাতিল করা যায়" });
      }
      await coll.deleteOne({ _id: leave._id });
      res.json({ success: true, message: "বাতিল করা হয়েছে" });
    } catch (err) {
      console.error("Leave delete error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ================== EXTRA FEATURES ================
  const col = (name) => getCollection(`employee_${name}`);
  const employees = () => getCollection("employees");

  const wrap = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error("Employee extra:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  };
  const fail = (res, message, code = 400) => res.status(code).json({ message });
  const resource = (req, res) => {
    const r =
      Object.hasOwn(RESOURCES, req.params.res) && RESOURCES[req.params.res];
    if (!r) fail(res, "পাওয়া যায়নি", 404);
    return r;
  };
  const oid = (id) => (ObjectId.isValid(id) ? new ObjectId(id) : null);

  const notify = (employeeDbId, text) =>
    col("notifications").insertOne({
      employeeDbId,
      text,
      read: false,
      createdAt: new Date(),
    });
  const notifyAll = async (text) => {
    const all = await employees()
      .find({ status: { $ne: "Inactive" } })
      .toArray();
    await Promise.all(all.map((e) => notify(String(e._id), text)));
  };

  // ---------------- EMPLOYEE ----------------
  // কোন resource এ employee কী করতে পারবে
  const permsFor = (r) => {
    const full = r.personal ? ALLOW_FULL_EDIT : ALLOW_SHARED_EDIT;
    return {
      create: full || Boolean(r.create),
      edit: full || Boolean(r.create),
      remove: full || Boolean(r.remove),
      // true হলে শুধু Pending অবস্থায় এডিট/ডিলিট
      pendingOnly: !full && Boolean(r.removePending),
    };
  };
  const ownFilter = (r, req) =>
    r.personal ? { employeeDbId: req.employeeDbId } : {};

  router.get(
    "/x/:res",
    auth,
    wrap(async (req, res) => {
      const r = resource(req, res);
      if (!r) return;
      const items = await col(req.params.res)
        .find(ownFilter(r, req))
        .sort({ createdAt: -1 })
        .limit(200)
        .toArray();
      res.json({ items, can: permsFor(r) });
    }),
  );

  router.post(
    "/x/:res",
    auth,
    wrap(async (req, res) => {
      const r = resource(req, res);
      if (!r) return;
      if (!permsFor(r).create) return fail(res, "অনুমতি নেই", 403);
      let data;
      try {
        data = clean(r.fields, req.body || {});
      } catch (e) {
        return fail(res, e.message);
      }
      const me = await employees().findOne({ _id: oid(req.employeeDbId) });
      if (!me) return fail(res, "অ্যাকাউন্ট পাওয়া যায়নি", 401);
      await col(req.params.res).insertOne({
        ...data,
        ...(r.adminFields?.status && { status: "Pending" }),
        ...(r.personal && { employeeDbId: req.employeeDbId, name: me.name }),
        createdAt: new Date(),
      });
      if (r.notify && !r.personal) await notifyAll(r.notify);
      res.status(201).json({ success: true });
    }),
  );

  router.put(
    "/x/:res/:id",
    auth,
    wrap(async (req, res) => {
      const r = resource(req, res);
      if (!r) return;
      const can = permsFor(r);
      if (!can.edit) return fail(res, "অনুমতি নেই", 403);
      const _id = oid(req.params.id);
      const filter = { _id, ...ownFilter(r, req) };
      const old = _id && (await col(req.params.res).findOne(filter));
      if (!old) return fail(res, "পাওয়া যায়নি", 404);
      if (can.pendingOnly && old.status !== "Pending")
        return fail(res, "শুধু Pending অবস্থায় এডিট করা যায়");
      let data;
      try {
        // adminFields (অনুমোদন, উত্তর) employee বদলাতে পারবে না
        data = clean(r.fields, req.body || {}, true);
      } catch (e) {
        return fail(res, e.message);
      }
      const changed = Object.keys(data).some((k) => data[k] !== old[k]);
      await col(req.params.res).updateOne(filter, {
        $set: {
          ...data,
          // অনুমোদিত অনুরোধ বদলালে আবার Pending
          ...(changed && r.adminFields?.status && { status: "Pending" }),
          updatedAt: new Date(),
        },
      });
      res.json({ success: true });
    }),
  );

  router.patch(
    "/x/:res/:id",
    auth,
    wrap(async (req, res) => {
      const r = resource(req, res);
      if (!r) return;
      const _id = oid(req.params.id);
      if (!r.employeeUpdate || !_id) return fail(res, "অনুমতি নেই", 403);
      const allowed = Object.fromEntries(
        r.employeeUpdate.map((k) => [k, r.fields[k]]),
      );
      let data;
      try {
        data = clean(allowed, req.body || {}, true);
      } catch (e) {
        return fail(res, e.message);
      }
      const result = await col(req.params.res).updateOne(
        { _id, employeeDbId: req.employeeDbId },
        { $set: { ...data, updatedAt: new Date() } },
      );
      if (!result.matchedCount) return fail(res, "পাওয়া যায়নি", 404);
      res.json({ success: true });
    }),
  );

  router.delete(
    "/x/:res/:id",
    auth,
    wrap(async (req, res) => {
      const r = resource(req, res);
      if (!r) return;
      const can = permsFor(r);
      const _id = oid(req.params.id);
      if (!(can.remove || can.pendingOnly) || !_id)
        return fail(res, "অনুমতি নেই", 403);
      const result = await col(req.params.res).deleteOne({
        _id,
        ...ownFilter(r, req),
        ...(can.pendingOnly && { status: "Pending" }),
      });
      if (!result.deletedCount) return fail(res, "বাতিল করা যাবে না");
      res.json({ success: true });
    }),
  );

  router.get(
    "/directory",
    auth,
    wrap(async (req, res) => {
      const all = await employees()
        .find({ status: { $ne: "Inactive" } })
        .sort({ name: 1 })
        .toArray();
      res.json({
        items: all.map((e) => ({
          _id: String(e._id),
          name: e.name,
          designation: e.designation,
          department: e.department || "",
          phone: e.phone || "",
          email: e.email,
          profileImage: e.profileImage || "",
        })),
      });
    }),
  );

  router.get(
    "/notifications",
    auth,
    wrap(async (req, res) => {
      const items = await col("notifications")
        .find({ employeeDbId: req.employeeDbId })
        .sort({ createdAt: -1 })
        .limit(30)
        .toArray();
      res.json({ items });
    }),
  );
  router.post(
    "/notifications/read",
    auth,
    wrap(async (req, res) => {
      await col("notifications").updateMany(
        { employeeDbId: req.employeeDbId, read: false },
        { $set: { read: true } },
      );
      res.json({ success: true });
    }),
  );

  router.delete(
    "/notifications",
    auth,
    wrap(async (req, res) => {
      await col("notifications").deleteMany({
        employeeDbId: req.employeeDbId,
      });
      res.json({ success: true });
    }),
  );
  router.delete(
    "/notifications/:id",
    auth,
    wrap(async (req, res) => {
      const _id = oid(req.params.id);
      if (_id)
        await col("notifications").deleteOne({
          _id,
          employeeDbId: req.employeeDbId,
        });
      res.json({ success: true });
    }),
  );

  // ---------------- DOCUMENTS (database এ রাখা হয়, public link নেই) ----------------
  const docUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) =>
      cb(null, /^(application\/pdf|image\/(jpeg|png))$/.test(file.mimetype)),
  }).single("file");

  router.get(
    "/documents",
    auth,
    wrap(async (req, res) => {
      const docs = await col("documents")
        .find({ employeeDbId: req.employeeDbId })
        .sort({ createdAt: -1 })
        .toArray();
      res.json({ items: docs.map(({ data, ...d }) => d) });
    }),
  );
  router.post("/documents", auth, (req, res) => {
    docUpload(
      req,
      res,
      wrap(async (request, response) => {
        if (!req.file) return fail(res, "PDF, JPG বা PNG দিন (সর্বোচ্চ 2MB)");
        await col("documents").insertOne({
          employeeDbId: req.employeeDbId,
          title: String(req.body?.title || req.file.originalname).slice(0, 120),
          fileName: req.file.originalname.replace(/[^\w.\- ]/g, "_"),
          mime: req.file.mimetype,
          data: req.file.buffer,
          createdAt: new Date(),
        });
        res.status(201).json({ success: true });
      }).bind(null, req, res),
    );
  });
  // নাম বদলানো
  router.put(
    "/documents/:id",
    auth,
    wrap(async (req, res) => {
      const _id = oid(req.params.id);
      const title = String(req.body?.title || "")
        .trim()
        .slice(0, 120);
      if (!title) return fail(res, "নাম দিন");
      const result =
        _id &&
        (await col("documents").updateOne(
          { _id, employeeDbId: req.employeeDbId },
          { $set: { title, updatedAt: new Date() } },
        ));
      if (!result?.matchedCount) return fail(res, "পাওয়া যায়নি", 404);
      res.json({ success: true });
    }),
  );
  // ফাইল বদলানো
  router.put("/documents/:id/file", auth, (req, res) => {
    docUpload(req, res, (uploadErr) =>
      wrap(async () => {
        if (uploadErr || !req.file)
          return fail(res, "PDF, JPG বা PNG দিন (সর্বোচ্চ 2MB)");
        const _id = oid(req.params.id);
        const result =
          _id &&
          (await col("documents").updateOne(
            { _id, employeeDbId: req.employeeDbId },
            {
              $set: {
                fileName: req.file.originalname.replace(/[^\w.\- ]/g, "_"),
                mime: req.file.mimetype,
                data: req.file.buffer,
                updatedAt: new Date(),
              },
            },
          ));
        if (!result?.matchedCount) return fail(res, "পাওয়া যায়নি", 404);
        res.json({ success: true });
      })(req, res),
    );
  });
  router.get(
    "/documents/:id",
    auth,
    wrap(async (req, res) => {
      const _id = oid(req.params.id);
      const d =
        _id &&
        (await col("documents").findOne({
          _id,
          employeeDbId: req.employeeDbId,
        }));
      if (!d) return fail(res, "পাওয়া যায়নি", 404);
      res.set("Content-Type", d.mime);
      res.set("Content-Disposition", `attachment; filename="${d.fileName}"`);
      res.send(Buffer.isBuffer(d.data) ? d.data : Buffer.from(d.data.buffer));
    }),
  );
  router.delete(
    "/documents/:id",
    auth,
    wrap(async (req, res) => {
      const _id = oid(req.params.id);
      if (_id)
        await col("documents").deleteOne({
          _id,
          employeeDbId: req.employeeDbId,
        });
      res.json({ success: true });
    }),
  );

  // ---------------- ADMIN ----------------
  if (typeof adminAuth === "function") {
    const admin = express.Router();
    admin.use(adminAuth);

    admin.get(
      "/employees",
      wrap(async (req, res) => {
        const all = await employees().find({}).sort({ name: 1 }).toArray();
        res.json({
          items: all.map((e) => ({ _id: String(e._id), name: e.name })),
        });
      }),
    );

    admin.get(
      "/leaves",
      wrap(async (req, res) => {
        res.json({
          items: await col("leaves")
            .find({})
            .sort({ appliedAt: -1 })
            .limit(200)
            .toArray(),
        });
      }),
    );
    admin.put(
      "/leaves/:id",
      wrap(async (req, res) => {
        const _id = oid(req.params.id);
        const status = req.body?.status;
        if (!_id || !["Approved", "Rejected", "Pending"].includes(status))
          return fail(res, "সঠিক নয়");
        const leave = await col("leaves").findOne({ _id });
        if (!leave) return fail(res, "পাওয়া যায়নি", 404);
        await col("leaves").updateOne(
          { _id },
          { $set: { status, updatedAt: new Date() } },
        );
        await notify(leave.employeeDbId, `আপনার ছুটির আবেদন: ${status}`);
        res.json({ success: true });
      }),
    );

    const applyCorrection = async (c) => {
      const at = (t) => (t ? new Date(`${c.date}T${t}:00+06:00`) : null);
      const to12 = (t) => {
        if (!t) return "";
        const [h, m] = t.split(":").map(Number);
        return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
      };
      const [a, b] = [at(c.checkIn), at(c.checkOut)];
      const set = {
        checkIn: to12(c.checkIn),
        checkOut: to12(c.checkOut),
        checkInISO: a.toISOString(),
        checkOutISO: b ? b.toISOString() : null,
        status: c.checkIn > "09:30" ? "Late" : "Present",
        workingHours: b && b > a ? Math.round((b - a) / 36000) / 100 : 0,
        updatedAt: new Date(),
      };
      const coll = col("attendance");
      const old = await coll.findOne({
        employeeDbId: c.employeeDbId,
        date: c.date,
      });
      if (old) await coll.updateOne({ _id: old._id }, { $set: set });
      else
        await coll.insertOne({
          ...set,
          employeeDbId: c.employeeDbId,
          name: c.name,
          date: c.date,
          notes: "",
          createdAt: new Date(),
        });
    };

    admin.get(
      "/x/:res",
      wrap(async (req, res) => {
        if (!resource(req, res)) return;
        res.json({
          items: await col(req.params.res)
            .find({})
            .sort({ createdAt: -1 })
            .limit(300)
            .toArray(),
        });
      }),
    );

    admin.post(
      "/x/:res",
      wrap(async (req, res) => {
        const r = resource(req, res);
        if (!r) return;
        let data;
        try {
          data = clean(r.fields, req.body || {});
        } catch (e) {
          return fail(res, e.message);
        }
        if (r.personal) {
          const _id = oid(req.body?.employeeDbId);
          const target = _id && (await employees().findOne({ _id }));
          if (!target) return fail(res, "Employee বাছাই করুন");
          data.employeeDbId = String(target._id);
          data.name = target.name;
        }
        await col(req.params.res).insertOne({ ...data, createdAt: new Date() });
        if (r.notify)
          await (r.personal
            ? notify(data.employeeDbId, r.notify)
            : notifyAll(r.notify));
        res.status(201).json({ success: true });
      }),
    );

    admin.put(
      "/x/:res/:id",
      wrap(async (req, res) => {
        const r = resource(req, res);
        if (!r) return;
        const _id = oid(req.params.id);
        const old = _id && (await col(req.params.res).findOne({ _id }));
        if (!old) return fail(res, "পাওয়া যায়নি", 404);
        let data;
        try {
          data = clean({ ...r.fields, ...r.adminFields }, req.body || {}, true);
        } catch (e) {
          return fail(res, e.message);
        }
        if (
          req.params.res === "corrections" &&
          data.status === "Approved" &&
          old.status !== "Approved"
        )
          await applyCorrection({ ...old, ...data });
        await col(req.params.res).updateOne(
          { _id },
          { $set: { ...data, updatedAt: new Date() } },
        );
        if (r.notify && r.personal) await notify(old.employeeDbId, r.notify);
        res.json({ success: true });
      }),
    );

    admin.delete(
      "/x/:res/:id",
      wrap(async (req, res) => {
        if (!resource(req, res)) return;
        const _id = oid(req.params.id);
        if (_id) await col(req.params.res).deleteOne({ _id });
        res.json({ success: true });
      }),
    );

    router.use("/admin", admin);
  }
  return router;
};
