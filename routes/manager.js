// backend/routes/manager.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = __dirname;
const TOKEN_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days

const MANAGER_EMAIL = process.env.MANAGER_EMAIL || "Tarbiyahmanager@gmail.com";
const MANAGER_PASSWORD = process.env.MANAGER_PASSWORD || "Tarbiyah12#$%^G";
const JWT_SECRET =
  process.env.MANAGER_JWT_SECRET || "tarbiyah-manager-secret-2025";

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

// ===== JSON store =====
function store(name, initial) {
  const file = path.join(DATA_DIR, `manager_${name}.json`);
  if (!fs.existsSync(file) && initial !== undefined) {
    fs.writeFileSync(file, JSON.stringify(initial, null, 2));
  }
  return {
    read() {
      try {
        return JSON.parse(fs.readFileSync(file, "utf8"));
      } catch {
        return initial ?? null;
      }
    },
    write(data) {
      fs.writeFileSync(file, JSON.stringify(data, null, 2));
    },
  };
}

const staffDb = store("staff", { items: [] });
const payrollDb = store("payroll", { months: {} });
const profilesDb = store("profiles", { manager: null, chairman: null });
const settingsDb = store("settings", {
  taxPercent: 5,
  pfPercent: 5,
  workingDays: 26,
  overtimeRate: 200,
});

// ===== helpers =====
const uid = () =>
  "id_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
const now = () => new Date().toISOString();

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

function readSibling(name, key) {
  try {
    const p = path.join(DATA_DIR, "..", name);
    const data = JSON.parse(fs.readFileSync(p, "utf8"));
    return data[key] || [];
  } catch {
    return [];
  }
}

// ============================================================
// EXPORT
// ============================================================
module.exports = function managerRoutes(getCollection) {
  const router = express.Router();

  // -------- AUTH --------
  router.post("/auth/login", (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password)
      return res.status(400).json({ message: "Email and password required" });

    if (
      email.trim().toLowerCase() !== MANAGER_EMAIL.toLowerCase() ||
      password !== MANAGER_PASSWORD
    )
      return res.status(401).json({ message: "Invalid email or password" });

    res.json({ token: signToken(MANAGER_EMAIL), email: MANAGER_EMAIL });
  });

  router.get("/auth/me", auth, (req, res) => {
    res.json({ email: req.user.email });
  });

  // -------- SETTINGS --------
  router.get("/settings", auth, (req, res) => res.json(settingsDb.read()));
  router.put("/settings", auth, (req, res) => {
    const next = { ...settingsDb.read(), ...req.body };
    settingsDb.write(next);
    res.json(next);
  });

  // -------- PROFILES --------
  router.get("/profile", auth, (req, res) => res.json(profilesDb.read()));
  router.post("/profile/:role", auth, (req, res) => {
    const all = profilesDb.read();
    const role = req.params.role;
    if (all[role]) return res.status(400).json({ message: "Already exists" });
    all[role] = { ...req.body, _id: uid(), createdAt: now() };
    profilesDb.write(all);
    res.json({ profile: all[role] });
  });
  router.put("/profile/:role", auth, (req, res) => {
    const all = profilesDb.read();
    const role = req.params.role;
    if (!all[role]) return res.status(404).json({ message: "Not found" });
    all[role] = { ...all[role], ...req.body, updatedAt: now() };
    profilesDb.write(all);
    res.json({ profile: all[role] });
  });
  router.delete("/profile/:role", auth, (req, res) => {
    const all = profilesDb.read();
    all[req.params.role] = null;
    profilesDb.write(all);
    res.json({ ok: true });
  });

  // -------- STAFF --------
  router.get("/staff", auth, (req, res) => res.json(staffDb.read()));
  router.post("/staff", auth, (req, res) => {
    const db = staffDb.read();
    const item = { ...req.body, _id: uid(), createdAt: now() };
    db.items.push(item);
    staffDb.write(db);
    res.json({ staff: item });
  });
  router.put("/staff/:id", auth, (req, res) => {
    const db = staffDb.read();
    const idx = db.items.findIndex((s) => s._id === req.params.id);
    if (idx < 0) return res.status(404).json({ message: "Not found" });
    db.items[idx] = { ...db.items[idx], ...req.body, updatedAt: now() };
    staffDb.write(db);
    res.json({ staff: db.items[idx] });
  });
  router.delete("/staff/:id", auth, (req, res) => {
    const db = staffDb.read();
    db.items = db.items.filter((s) => s._id !== req.params.id);
    staffDb.write(db);
    res.json({ ok: true });
  });

  // -------- PAYROLL --------
  router.get("/payroll", auth, (req, res) => {
    const db = payrollDb.read();
    res.json({ payroll: db.months[req.query.month] || {} });
  });
  router.post("/payroll/generate", auth, (req, res) => {
    const { month } = req.body;
    const staff = staffDb.read().items;
    const settings = settingsDb.read();
    const db = payrollDb.read();
    if (!db.months[month]) db.months[month] = {};

    staff.forEach((s) => {
      if (s.status !== "Active") return;
      if (db.months[month][s._id]) return;
      const gross = salaryGross(s.salary);
      db.months[month][s._id] = {
        _id: uid(),
        staffId: s._id,
        month,
        ...s.salary,
        bonus: 0,
        overtimeHours: 0,
        overtimeAmount: 0,
        tax: Math.round((gross * settings.taxPercent) / 100),
        providentFund: Math.round((gross * settings.pfPercent) / 100),
        absentDays: 0,
        absentDeduction: 0,
        loan: 0,
        otherDeduction: 0,
        status: "draft",
        paidAt: null,
        paymentMethod: "Cash",
      };
    });
    payrollDb.write(db);
    res.json({ payroll: db.months[month] });
  });
  router.put("/payroll/:staffId", auth, (req, res) => {
    const { staffId } = req.params;
    const month = req.body.month;
    const db = payrollDb.read();
    if (!db.months[month]) db.months[month] = {};
    db.months[month][staffId] = {
      ...(db.months[month][staffId] || {}),
      ...req.body,
      staffId,
      month,
    };
    payrollDb.write(db);
    res.json({ slip: db.months[month][staffId] });
  });
  router.post("/payroll/bulk-pay", auth, (req, res) => {
    const { month, staffIds } = req.body;
    const db = payrollDb.read();
    if (!db.months[month])
      return res.status(400).json({ message: "No payroll for this month" });
    (staffIds || []).forEach((sid) => {
      const slip = db.months[month][sid];
      if (slip && slip.status !== "paid") {
        slip.status = "paid";
        slip.paidAt = now();
      }
    });
    payrollDb.write(db);
    res.json({ ok: true });
  });

  // -------- HISTORY --------
  router.get("/history", auth, (req, res) => {
    const db = payrollDb.read();
    const items = [];
    Object.values(db.months || {}).forEach((m) => {
      Object.values(m || {}).forEach((s) => {
        if (s.status === "paid") items.push(s);
      });
    });
    items.sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));
    res.json({ items });
  });

  // -------- REPORTS --------
  router.get("/reports", auth, (req, res) => {
    const year = req.query.year || new Date().getFullYear().toString();
    const db = payrollDb.read();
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

  // -------- STUDENTS (MongoDB) --------
  router.get("/students", auth, async (req, res) => {
    try {
      const coll = getCollection ? getCollection("batch_students") : null;
      if (coll) {
        const items = await coll.find({}).limit(2000).toArray();
        return res.json({ items });
      }
      res.json({ items: [] });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // -------- TEACHERS --------
  router.get("/teachers", auth, (req, res) => {
    const items = readSibling("teacher_profiles.json", "profiles");
    res.json({ items });
  });

  // -------- BATCHES --------
  router.get("/batches", auth, (req, res) => {
    const items = readSibling("batches.json", "batches");
    res.json({ items });
  });

  // -------- NOTIFICATIONS --------
  router.get("/notifications", auth, (req, res) => {
    const items = readSibling("notifications.json", "notifications");
    res.json({ items });
  });

  // -------- FINANCE SUMMARY --------
  router.get("/finance/summary", auth, async (req, res) => {
    try {
      const month = req.query.month || new Date().toISOString().slice(0, 7);
      const db = payrollDb.read();
      const pay = db.months[month] || {};
      const payrollTotal = Object.values(pay).reduce(
        (a, p) => a + payrollCalc(p).net,
        0,
      );
      const payrollPaid = Object.values(pay)
        .filter((p) => p.status === "paid")
        .reduce((a, p) => a + payrollCalc(p).net, 0);

      let studentIncome = 0;
      let studentDue = 0;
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

  // -------- ATTENDANCE SUMMARY --------
  router.get("/attendance/summary", auth, (req, res) => {
    try {
      const p = path.join(DATA_DIR, "..", "student_attendance.json");
      const data = JSON.parse(fs.readFileSync(p, "utf8"));
      const today = new Date().toISOString().slice(0, 10);
      const todayRecs = (data.attendance || []).filter(
        (a) => (a.date || "").slice(0, 10) === today,
      );
      const present = todayRecs.filter((a) => a.status === "present").length;
      const absent = todayRecs.filter((a) => a.status === "absent").length;
      res.json({ today, present, absent, total: todayRecs.length });
    } catch {
      res.json({ today: null, present: 0, absent: 0, total: 0 });
    }
  });

  return router;
};
