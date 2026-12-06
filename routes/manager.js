// backend/routes/manager.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = __dirname;
const TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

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

// Mongo ObjectId (safe)
function toObjectId(id) {
  try {
    const { ObjectId } = require("mongodb");
    return new ObjectId(id);
  } catch {
    return null;
  }
}
function idFilter(id) {
  const oid = toObjectId(id);
  return oid ? { _id: oid } : { _id: id };
}

// ============================================================
// EXPORT
// ============================================================
module.exports = function managerRoutes(getCollection) {
  const router = express.Router();

  // ---------- AUTH ----------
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

  router.get("/auth/me", auth, (req, res) =>
    res.json({ email: req.user.email }),
  );

  // ---------- SETTINGS ----------
  router.get("/settings", auth, (req, res) => res.json(settingsDb.read()));
  router.put("/settings", auth, (req, res) => {
    const next = { ...settingsDb.read(), ...req.body };
    settingsDb.write(next);
    res.json(next);
  });

  // ---------- PROFILES ----------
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

  // ---------- STAFF ----------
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

  // ---------- PAYROLL ----------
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

  // ---------- HISTORY ----------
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

  // ---------- REPORTS ----------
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

  // ============================================================
  // ---------- STUDENTS (Full CRUD) ----------
  // ============================================================
  const getStudentsColl = () =>
    getCollection ? getCollection("batch_students") : null;

  router.get("/students", auth, async (req, res) => {
    try {
      const coll = getStudentsColl();
      if (!coll) return res.json({ items: [] });
      const department = String(req.query.department || "").trim();
      const filter = {};
      if (department && department !== "All") {
        filter.department = {
          $regex: `^${department.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        };
      }
      const items = await coll
        .find(filter)
        .sort({ createdAt: -1 })
        .limit(2000)
        .toArray();
      res.json({ items });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  router.post("/students", auth, async (req, res) => {
    try {
      const coll = getStudentsColl();
      if (!coll)
        return res.status(500).json({ message: "Database unavailable" });
      const body = req.body || {};
      if (!body.name || !String(body.name).trim())
        return res.status(400).json({ message: "Student name is required" });
      if (!body.course || !String(body.course).trim())
        return res.status(400).json({ message: "Course is required" });

      const fee = Number(body.courseFee) || 0;
      const sch = Number(body.scholarshipAmount) || 0;
      const paid = Number(body.paidAmount) || 0;
      const due = Math.max(fee - sch - paid, 0);
      let payStatus = "Unpaid";
      if (fee > 0 && due === 0 && paid > 0) payStatus = "Paid";
      else if (paid > 0) payStatus = "Partial";

      const doc = {
        name: String(body.name).trim(),
        studentId: body.studentId || `S-${Date.now().toString().slice(-6)}`,
        phone: body.phone || "",
        email: body.email || "",
        gender: body.gender || "",
        department: body.department || "",
        course: String(body.course).trim(),
        batchId: body.batchId || "",
        courseFee: fee,
        scholarshipAmount: sch,
        scholarshipNote: body.scholarshipNote || "",
        paidAmount: paid,
        dueAmount: due,
        monthlyFee: Number(body.monthlyFee) || fee,
        paymentStatus: payStatus,
        paymentMethod: body.paymentMethod || "",
        status: body.status || "Active",
        admissionDate: body.admissionDate || new Date().toISOString(),
        notes: body.notes || "",
        paidMonths:
          paid > 0
            ? [
                {
                  _id: "pay_" + Date.now(),
                  month: new Date().toISOString().slice(0, 7),
                  amount: paid,
                  method: body.paymentMethod || "Cash",
                  note: "Initial payment",
                  paidAt: new Date().toISOString(),
                },
              ]
            : [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await coll.insertOne(doc);
      res.json({ student: { ...doc, _id: result.insertedId } });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  router.put("/students/:id", auth, async (req, res) => {
    try {
      const coll = getStudentsColl();
      if (!coll)
        return res.status(500).json({ message: "Database unavailable" });
      const filter = idFilter(req.params.id);
      const body = req.body || {};
      const update = { ...body, updatedAt: new Date() };
      delete update._id;

      if (
        body.courseFee !== undefined ||
        body.paidAmount !== undefined ||
        body.scholarshipAmount !== undefined
      ) {
        const existing = await coll.findOne(filter);
        if (existing) {
          const fee = Number(body.courseFee ?? existing.courseFee) || 0;
          const sch =
            Number(body.scholarshipAmount ?? existing.scholarshipAmount) || 0;
          const paid = Number(body.paidAmount ?? existing.paidAmount) || 0;
          update.courseFee = fee;
          update.scholarshipAmount = sch;
          update.paidAmount = paid;
          update.dueAmount = Math.max(fee - sch - paid, 0);
          update.paymentStatus =
            fee > 0 && update.dueAmount === 0 && paid > 0
              ? "Paid"
              : paid > 0
                ? "Partial"
                : "Unpaid";
        }
      }

      const result = await coll.updateOne(filter, { $set: update });
      if (result.matchedCount === 0)
        return res.status(404).json({ message: "Student not found" });
      const updated = await coll.findOne(filter);
      res.json({ student: updated });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  router.delete("/students/:id", auth, async (req, res) => {
    try {
      const coll = getStudentsColl();
      if (!coll)
        return res.status(500).json({ message: "Database unavailable" });
      const result = await coll.deleteOne(idFilter(req.params.id));
      if (result.deletedCount === 0)
        return res.status(404).json({ message: "Student not found" });
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // ============================================================
  // ---------- TEACHERS (Full CRUD — JSON file) ----------
  // ============================================================
  const TEACHERS_PATH = path.join(DATA_DIR, "..", "teacher_profiles.json");
  function readTeachersFile() {
    try {
      const data = JSON.parse(fs.readFileSync(TEACHERS_PATH, "utf8"));
      if (!data.profiles) data.profiles = [];
      return data;
    } catch {
      return { profiles: [] };
    }
  }
  function writeTeachersFile(data) {
    fs.writeFileSync(TEACHERS_PATH, JSON.stringify(data, null, 2));
  }

  router.get("/teachers", auth, (req, res) => {
    const data = readTeachersFile();
    const department = String(req.query.department || "").trim();
    let items = data.profiles;
    if (department && department !== "All") {
      items = items.filter(
        (t) =>
          String(t.department || "").toLowerCase() === department.toLowerCase(),
      );
    }
    res.json({ items });
  });

  router.post("/teachers", auth, (req, res) => {
    try {
      const body = req.body || {};
      if (!body.name || !String(body.name).trim())
        return res.status(400).json({ message: "Teacher name is required" });
      const email = String(body.email || "")
        .toLowerCase()
        .trim();
      if (!email) return res.status(400).json({ message: "Email is required" });

      const data = readTeachersFile();
      if (
        data.profiles.find(
          (p) =>
            String(p.email || "")
              .toLowerCase()
              .trim() === email,
        )
      )
        return res.status(400).json({ message: "Email already exists" });

      const newTeacher = {
        _id:
          "teacher_" +
          Date.now() +
          "_" +
          Math.random().toString(36).slice(2, 8),
        name: String(body.name).trim(),
        email,
        phone: body.phone || "",
        gender: body.gender || "",
        designation: body.designation || "Teacher",
        department: body.department || "",
        qualification: body.qualification || "",
        bio: body.bio || "",
        address: body.address || "",
        joinDate: body.joinDate || "",
        baseSalary: Number(body.baseSalary) || 0,
        perClassRate: Number(body.perClassRate) || 0,
        status: body.status || "Active",
        photo: body.photo || "",
        profileImage: body.profileImage || "",
        classSchedule: [],
        paymentInfo: { totalSalary: 0, dueSalary: 0, paymentHistory: [] },
        education: [],
        expertise: [],
        courses: [],
        achievements: [],
        totalStudents: "0",
        totalCourses: "0",
        rating: "0",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      data.profiles.push(newTeacher);
      writeTeachersFile(data);
      res.json({ teacher: newTeacher });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  router.put("/teachers/:id", auth, (req, res) => {
    try {
      const data = readTeachersFile();
      const idx = data.profiles.findIndex((p) => p._id === req.params.id);
      if (idx < 0)
        return res.status(404).json({ message: "Teacher not found" });

      const body = req.body || {};
      if (body.email) {
        const newEmail = String(body.email).toLowerCase().trim();
        const conflict = data.profiles.find(
          (p, i) =>
            i !== idx &&
            String(p.email || "")
              .toLowerCase()
              .trim() === newEmail,
        );
        if (conflict)
          return res.status(400).json({ message: "Email already exists" });
        body.email = newEmail;
      }
      const update = { ...body, updatedAt: new Date().toISOString() };
      delete update._id;
      data.profiles[idx] = { ...data.profiles[idx], ...update };
      writeTeachersFile(data);
      res.json({ teacher: data.profiles[idx] });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  router.delete("/teachers/:id", auth, (req, res) => {
    try {
      const data = readTeachersFile();
      const before = data.profiles.length;
      data.profiles = data.profiles.filter((p) => p._id !== req.params.id);
      if (data.profiles.length === before)
        return res.status(404).json({ message: "Teacher not found" });
      writeTeachersFile(data);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  // ============================================================
  // ---------- APPOINTMENTS ----------
  // ============================================================
  const appointmentsDb = store("appointments", { items: [] });

  // PUBLIC (no auth) — public form থেকে submit হয়
  router.post("/appointments", (req, res) => {
    try {
      const b = req.body || {};
      const firstName = String(b.firstName || "").trim();
      const lastName = String(b.lastName || "").trim();
      const phone = String(b.phone || "").trim();
      const email = String(b.email || "")
        .trim()
        .toLowerCase();

      if (!firstName || !phone || !email) {
        return res.status(400).json({
          message: "First name, phone and email are required.",
        });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: "Please enter a valid email." });
      }

      const db = appointmentsDb.read();
      if (!db.items) db.items = [];

      const item = {
        _id: "apt_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        phone,
        email,
        service: b.service || "",
        subject: b.subject || "",
        message: b.message || "",
        status: "Pending", // Pending | Contacted | Scheduled | Completed | Cancelled
        isRead: false,
        createdAt: now(),
        updatedAt: now(),
      };

      db.items.unshift(item);
      if (db.items.length > 1000) db.items = db.items.slice(0, 1000);
      appointmentsDb.write(db);

      console.log("📅 New appointment:", item.fullName, "|", item.email);
      res.status(201).json({ ok: true, appointment: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // LIST (auth required)
  router.get("/appointments", auth, (req, res) => {
    const db = appointmentsDb.read();
    let items = db.items || [];
    const status = String(req.query.status || "").trim();
    if (status && status !== "All") {
      items = items.filter((a) => a.status === status);
    }
    res.json({ items });
  });

  // UPDATE (status / isRead)
  router.put("/appointments/:id", auth, (req, res) => {
    try {
      const db = appointmentsDb.read();
      const idx = (db.items || []).findIndex((a) => a._id === req.params.id);
      if (idx < 0) return res.status(404).json({ message: "Not found" });

      const body = req.body || {};
      db.items[idx] = {
        ...db.items[idx],
        ...body,
        _id: db.items[idx]._id,
        updatedAt: now(),
      };
      appointmentsDb.write(db);
      res.json({ appointment: db.items[idx] });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // DELETE (auth)
  router.delete("/appointments/:id", auth, (req, res) => {
    try {
      const db = appointmentsDb.read();
      const before = (db.items || []).length;
      db.items = (db.items || []).filter((a) => a._id !== req.params.id);
      if (db.items.length === before)
        return res.status(404).json({ message: "Not found" });
      appointmentsDb.write(db);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // ---------- BATCHES ----------
  router.get("/batches", auth, (req, res) => {
    const items = readSibling("batches.json", "batches");
    res.json({ items });
  });

  // ---------- NOTIFICATIONS ----------
  router.get("/notifications", auth, (req, res) => {
    const items = readSibling("notifications.json", "notifications");
    res.json({ items });
  });

  // ---------- FINANCE SUMMARY ----------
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

  // ---------- ATTENDANCE SUMMARY ----------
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
