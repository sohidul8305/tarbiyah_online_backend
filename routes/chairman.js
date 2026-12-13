// backend/routes/chairman.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = __dirname;
const TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

const CHAIRMAN_EMAIL =
  process.env.CHAIRMAN_EMAIL || "Tarbiyahchairman@gmail.com";
const CHAIRMAN_PASSWORD_HASH = (
  process.env.CHAIRMAN_PASSWORD_HASH || ""
).toLowerCase();
const JWT_SECRET =
  process.env.CHAIRMAN_JWT_SECRET || "tarbiyah-chairman-secret-2025";

// ===== password hashing helpers =====
function sha256(str) {
  return crypto
    .createHash("sha256")
    .update(String(str ?? ""))
    .digest("hex");
}
function safeEqualHex(a, b) {
  const A = Buffer.from(String(a || "").toLowerCase(), "utf8");
  const B = Buffer.from(String(b || "").toLowerCase(), "utf8");
  if (!A.length || A.length !== B.length) return false;
  try {
    return crypto.timingSafeEqual(A, B);
  } catch {
    return false;
  }
}
// ===== token =====
function signToken(email) {
  const b64 = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + TOKEN_TTL }),
  ).toString("base64");
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(b64).digest("hex");
  return `${b64}.${sig}`;
}
function verifyToken(token) {
  if (!token) return null;
  const [b64, sig] = token.split(".");
  if (!b64 || !sig) return null;
  const expected = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(b64)
    .digest("hex");
  if (sig !== expected) return null;
  try {
    const p = JSON.parse(Buffer.from(b64, "base64").toString());
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}
function auth(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  const u = verifyToken(token);
  if (!u) return res.status(401).json({ message: "Unauthorized" });
  req.user = u;
  next();
}

// ===== read / write manager's JSON stores =====
function readStore(name, initial) {
  const file = path.join(DATA_DIR, `manager_${name}.json`);
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return initial ?? null;
  }
}
function writeStore(name, data) {
  const file = path.join(DATA_DIR, `manager_${name}.json`);
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}
function readSibling(name, key) {
  try {
    const p = path.join(DATA_DIR, "..", name);
    const data = JSON.parse(fs.readFileSync(p, "utf8"));
    return data[key] || [];
  } catch {
    return [];
  }
}

// ===== salary math (same as manager.js) =====
const salaryGross = (s) =>
  Number(s?.basic || 0) +
  Number(s?.houseRent || 0) +
  Number(s?.transport || 0) +
  Number(s?.medical || 0) +
  Number(s?.otherAllowance || 0);

const payrollCalc = (p) => {
  const gross = salaryGross(p);
  const totalEarnings =
    gross + Number(p.bonus || 0) + Number(p.overtimeAmount || 0);
  const totalDeductions =
    Number(p.tax || 0) +
    Number(p.providentFund || 0) +
    Number(p.absentDeduction || 0) +
    Number(p.loan || 0) +
    Number(p.otherDeduction || 0);
  return {
    gross,
    totalEarnings,
    totalDeductions,
    net: totalEarnings - totalDeductions,
  };
};

module.exports = function chairmanRoutes(getCollection, getDB) {
  const router = express.Router();

  // ===== AUTH =====
  router.post("/auth/login", (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password)
      return res.status(400).json({ message: "Email and password required" });

    const emailOk = email.trim().toLowerCase() === CHAIRMAN_EMAIL.toLowerCase();
    const passOk =
      !!CHAIRMAN_PASSWORD_HASH &&
      safeEqualHex(sha256(password), CHAIRMAN_PASSWORD_HASH);

    if (!emailOk || !passOk)
      return res.status(401).json({ message: "Invalid email or password" });

    res.json({ token: signToken(CHAIRMAN_EMAIL), email: CHAIRMAN_EMAIL });
  });
  router.get("/auth/me", auth, (req, res) =>
    res.json({ email: req.user.email }),
  );

  // ===== PROFILE (chairman can view/create/update/delete own profile) =====
  router.get("/profile", auth, (req, res) => {
    const db = readStore("profile", { manager: null, chairman: null });
    res.json(db || { manager: null, chairman: null });
  });
  router.post("/profile/chairman", auth, (req, res) => {
    try {
      const db = readStore("profile", { manager: null, chairman: null }) || {};
      const profile = {
        ...(req.body || {}),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.chairman = profile;
      writeStore("profile", db);
      res.json({ profile });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/profile/chairman", auth, (req, res) => {
    try {
      const db = readStore("profile", { manager: null, chairman: null }) || {};
      const profile = {
        ...(db.chairman || {}),
        ...(req.body || {}),
        updatedAt: new Date().toISOString(),
      };
      db.chairman = profile;
      writeStore("profile", db);
      res.json({ profile });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.delete("/profile/chairman", auth, (req, res) => {
    try {
      const db = readStore("profile", { manager: null, chairman: null }) || {};
      db.chairman = null;
      writeStore("profile", db);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // ===== STAFF =====
  router.get("/staff", auth, async (req, res) => {
    try {
      const coll = getCollection ? getCollection("staff_seed") : null;
      if (!coll) return res.json({ items: [], meta: { source: "no-db" } });
      const docs = await coll.find({}).sort({ createdAt: 1, _id: 1 }).toArray();
      const items = docs.map((d) => ({ ...d, _id: String(d._id) }));
      res.json({ items, meta: { source: "mongodb", count: items.length } });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // ===== PAYROLL / HISTORY / REPORTS =====
  router.get("/payroll", auth, (req, res) => {
    const db = readStore("payroll", { months: {} });
    res.json({ payroll: db.months?.[req.query.month] || {} });
  });
  router.get("/history", auth, (req, res) => {
    const db = readStore("payroll", { months: {} });
    const items = [];
    Object.values(db.months || {}).forEach((m) => {
      Object.values(m || {}).forEach((s) => {
        if (s.status === "paid") items.push(s);
      });
    });
    items.sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));
    res.json({ items });
  });
  router.get("/reports", auth, (req, res) => {
    const year = req.query.year || new Date().getFullYear().toString();
    const db = readStore("payroll", { months: {} });
    const months = [];
    Object.entries(db.months || {}).forEach(([m, pay]) => {
      if (!m.startsWith(year)) return;
      const slips = Object.values(pay || {});
      const total = slips.reduce((a, p) => a + payrollCalc(p).net, 0);
      const paid = slips
        .filter((p) => p.status === "paid")
        .reduce((a, p) => a + payrollCalc(p).net, 0);
      months.push({
        month: m,
        count: slips.length,
        total,
        paid,
        due: total - paid,
      });
    });
    months.sort((a, b) => a.month.localeCompare(b.month));
    res.json({ months });
  });

  // ===== STUDENTS =====
  router.get("/students", auth, async (req, res) => {
    try {
      const coll = getCollection ? getCollection("batch_students") : null;
      if (!coll) return res.json({ items: [] });
      const items = await coll
        .find({})
        .sort({ createdAt: -1 })
        .limit(2000)
        .toArray();
      res.json({ items });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // ===== TEACHERS =====
  router.get("/teachers", auth, (req, res) => {
    try {
      const p = path.join(DATA_DIR, "..", "teacher_profiles.json");
      const data = JSON.parse(fs.readFileSync(p, "utf8"));
      res.json({ items: data.profiles || [] });
    } catch {
      res.json({ items: [] });
    }
  });

  // ===== BATCHES / NOTIFICATIONS =====
  router.get("/batches", auth, (req, res) =>
    res.json({ items: readSibling("batches.json", "batches") }),
  );
  router.get("/notifications", auth, (req, res) =>
    res.json({ items: readSibling("notifications.json", "notifications") }),
  );

  // ===== FINANCE =====
  router.get("/finance/summary", auth, async (req, res) => {
    try {
      const month = req.query.month || new Date().toISOString().slice(0, 7);
      const db = readStore("payroll", { months: {} });
      const pay = db.months?.[month] || {};
      const payrollTotal = Object.values(pay).reduce(
        (a, p) => a + payrollCalc(p).net,
        0,
      );
      const payrollPaid = Object.values(pay)
        .filter((p) => p.status === "paid")
        .reduce((a, p) => a + payrollCalc(p).net, 0);
      let studentIncome = 0,
        studentDue = 0;
      const coll = getCollection ? getCollection("batch_students") : null;
      if (coll) {
        const students = await coll.find({}).toArray();
        studentIncome = students.reduce(
          (a, s) => a + Number(s.paidAmount || 0),
          0,
        );
        studentDue = students.reduce((a, s) => a + Number(s.dueAmount || 0), 0);
      }
      res.json({
        month,
        income: { studentFee: studentIncome, total: studentIncome },
        expense: { payroll: payrollTotal, total: payrollTotal },
        profit: studentIncome - payrollTotal,
        payrollPaid,
        studentDue,
      });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // ===== ATTENDANCE =====
  router.get("/attendance/summary", auth, (req, res) => {
    try {
      const p = path.join(DATA_DIR, "..", "student_attendance.json");
      const data = JSON.parse(fs.readFileSync(p, "utf8"));
      const today = new Date().toISOString().slice(0, 10);
      const recs = (data.attendance || []).filter(
        (a) => (a.date || "").slice(0, 10) === today,
      );
      res.json({
        today,
        present: recs.filter((a) => a.status === "present").length,
        absent: recs.filter((a) => a.status === "absent").length,
        total: recs.length,
      });
    } catch {
      res.json({ today: null, present: 0, absent: 0, total: 0 });
    }
  });
  router.get("/attendance/records", auth, (req, res) => {
    const db = readStore("attendance", { items: [] });
    let items = db.items || [];
    if (req.query.date) items = items.filter((a) => a.date === req.query.date);
    if (req.query.month)
      items = items.filter((a) => (a.date || "").startsWith(req.query.month));
    res.json({ items });
  });

  // ===== SIMPLE READS =====
  router.get("/appointments", auth, (req, res) => {
    const db = readStore("appointments", { items: [] });
    res.json({ items: db.items || [] });
  });
  router.get("/leaves", auth, (req, res) => {
    const db = readStore("leaves", { items: [] });
    res.json({ items: db.items || [] });
  });
  router.get("/performance", auth, (req, res) => {
    const db = readStore("performance", { items: [] });
    res.json({ items: db.items || [] });
  });
  router.get("/jobs", auth, (req, res) => {
    const db = readStore("jobs", { items: [] });
    res.json({ items: db.items || [] });
  });
  router.get("/applicants", auth, (req, res) => {
    const db = readStore("applicants", { items: [] });
    res.json({ items: db.items || [] });
  });
  router.get("/trainings", auth, (req, res) => {
    const db = readStore("trainings", { items: [] });
    res.json({ items: db.items || [] });
  });
  router.get("/documents", auth, (req, res) => {
    const db = readStore("documents", { items: [] });
    res.json({ items: db.items || [] });
  });
  router.get("/announcements", auth, (req, res) => {
    const db = readStore("announcements", { items: [] });
    res.json({ items: db.items || [] });
  });

  return router;
};
