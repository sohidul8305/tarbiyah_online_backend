// backend/routes/manager.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = __dirname;
const TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;
const APPOINTMENTS_FILE = path.join(__dirname, "..", "appointments.json");

if (!fs.existsSync(APPOINTMENTS_FILE)) {
  fs.writeFileSync(
    APPOINTMENTS_FILE,
    JSON.stringify({ appointments: [] }, null, 2),
  );
  console.log("✅ appointments.json created");
}

function readAppointments() {
  try {
    return JSON.parse(fs.readFileSync(APPOINTMENTS_FILE, "utf8"));
  } catch {
    return { appointments: [] };
  }
}

function writeAppointments(data) {
  fs.writeFileSync(APPOINTMENTS_FILE, JSON.stringify(data, null, 2));
}
const MANAGER_EMAIL = process.env.MANAGER_EMAIL || "Tarbiyahmanager@gmail.com";
const MANAGER_PASSWORD_HASH = (
  process.env.MANAGER_PASSWORD_HASH || ""
).toLowerCase();
const JWT_SECRET =
  process.env.MANAGER_JWT_SECRET || "tarbiyah-manager-secret-2025";
// chairman.js er same secret: chairman o manager API use korte parbe
const CHAIRMAN_JWT_SECRET =
  process.env.CHAIRMAN_JWT_SECRET || "tarbiyah-chairman-secret-2025";

// ===== password hashing helpers ====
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
// ===== token ====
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
  const valid = [JWT_SECRET, CHAIRMAN_JWT_SECRET].some((secret) =>
    safeEqualHex(
      sig,
      crypto.createHmac("sha256", secret).update(b64).digest("hex"),
    ),
  );
  if (!valid) return null;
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

// ===== JSON store ====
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
const attendanceDb = store("attendance", { items: [] });
const leavesDb = store("leaves", { items: [] });
const performanceDb = store("performance", { items: [] });
const jobsDb = store("jobs", { items: [] });
const applicantsDb = store("applicants", { items: [] });
const trainingsDb = store("trainings", { items: [] });
const documentsDb = store("documents", { items: [] });
const announcementsDb = store("announcements", { items: [] });

const uid = (p = "id") =>
  `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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

module.exports = function managerRoutes(getCollection, getDB) {
  const router = express.Router();
  require("./dutyRoutes")(router, auth, getCollection, toObjectId);

  // Server e notun file cholche kina check: browser e /api/manager/version khulun
  router.get("/version", (req, res) =>
    res.json({ version: "chairman-access-1" }),
  );

  // ============ AUTH ===========
  router.post("/auth/login", (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password)
      return res.status(400).json({ message: "Email and password required" });

    const emailOk = email.trim().toLowerCase() === MANAGER_EMAIL.toLowerCase();
    const passOk =
      !!MANAGER_PASSWORD_HASH &&
      safeEqualHex(sha256(password), MANAGER_PASSWORD_HASH);

    if (!emailOk || !passOk)
      return res.status(401).json({ message: "Invalid email or password" });

    res.json({ token: signToken(MANAGER_EMAIL), email: MANAGER_EMAIL });
  });
  router.get("/auth/me", auth, (req, res) =>
    res.json({ email: req.user.email }),
  );

  // ============ SETTINGS ============
  router.get("/settings", auth, (req, res) => res.json(settingsDb.read()));
  router.put("/settings", auth, (req, res) => {
    const next = { ...settingsDb.read(), ...req.body };
    settingsDb.write(next);
    res.json(next);
  });

  // ═══════════════════════════════════════════════════════
  // ✅ APPOINTMENT / CONSULTANCY ROUTES
  // ═══════════════════════════════════════════════════════

  // ---------- PUBLIC: ফর্ম সাবমিট ----------
  router.post("/appointments", (req, res) => {
    try {
      console.log("📥 POST /api/manager/appointments");

      const { firstName, lastName, phone, email, service, subject, message } =
        req.body || {};

      // ✅ Validation
      if (!firstName || !phone || !email) {
        return res
          .status(400)
          .json({ message: "firstName, phone এবং email আবশ্যক!" });
      }

      const data = readAppointments();

      const doc = {
        _id: "apt_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        firstName: String(firstName).trim(),
        lastName: String(lastName || "").trim(),
        phone: String(phone).trim(),
        email: String(email).trim(),
        service: service || "",
        subject: subject || "",
        message: message || "",
        // ✅ Manager dashboard tracking fields
        status: "new", // new | contacted | completed | cancelled
        managerNotes: "",
        // ⏰ IMPORTANT — কে কখন পূরণ করল
        submittedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ipAddress: req.ip || "",
        userAgent: req.headers["user-agent"] || "",
      };

      data.appointments.unshift(doc); // newest first
      writeAppointments(data);

      console.log("✅ Appointment saved:", doc._id, "| Time:", doc.submittedAt);

      res.status(201).json({
        message: "Appointment request submitted successfully",
        appointment: doc,
      });
    } catch (err) {
      console.error("❌ appointment submit error:", err);
      res.status(500).json({ message: err.message });
    }
  });

  // ---------- MANAGER: সব appointment লিস্ট ----------
  router.get("/appointments", auth, (req, res) => {
    try {
      const { status, service, q } = req.query;
      const data = readAppointments();
      let list = data.appointments || [];

      if (status && status !== "All")
        list = list.filter((a) => a.status === status);

      if (service && service !== "All")
        list = list.filter((a) => a.service === service);

      if (q && String(q).trim()) {
        const needle = String(q).trim().toLowerCase();
        list = list.filter(
          (a) =>
            (a.firstName || "").toLowerCase().includes(needle) ||
            (a.lastName || "").toLowerCase().includes(needle) ||
            (a.phone || "").toLowerCase().includes(needle) ||
            (a.email || "").toLowerCase().includes(needle) ||
            (a.subject || "").toLowerCase().includes(needle),
        );
      }

      // newest first
      list.sort(
        (a, b) =>
          new Date(b.submittedAt || b.createdAt) -
          new Date(a.submittedAt || a.createdAt),
      );

      res.json({
        appointments: list,
        total: list.length,
        newCount: list.filter((a) => a.status === "new").length,
      });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // ---------- MANAGER: একটা appointment-এর ডিটেইল ----------
  router.get("/appointments/:id", auth, (req, res) => {
    try {
      const data = readAppointments();
      const item = (data.appointments || []).find(
        (a) => a._id === req.params.id,
      );
      if (!item) return res.status(404).json({ message: "Not found" });
      res.json({ appointment: item });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // ---------- MANAGER: status/notes আপডেট ----------
  router.patch("/appointments/:id", auth, (req, res) => {
    try {
      const { status, managerNotes } = req.body || {};
      const data = readAppointments();
      const idx = (data.appointments || []).findIndex(
        (a) => a._id === req.params.id,
      );
      if (idx === -1) return res.status(404).json({ message: "Not found" });

      const item = data.appointments[idx];
      if (status) {
        if (!["new", "contacted", "completed", "cancelled"].includes(status))
          return res.status(400).json({ message: "Invalid status" });
        item.status = status;
      }
      if (managerNotes !== undefined) item.managerNotes = managerNotes;
      item.updatedAt = new Date().toISOString();

      data.appointments[idx] = item;
      writeAppointments(data);

      res.json({ appointment: item });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // ---------- MANAGER: reply (email পাঠানো / WhatsApp log) ----------
  router.post("/appointments/:id/reply", auth, async (req, res) => {
    try {
      const message = String(req.body?.message || "")
        .trim()
        .slice(0, 3000);
      const channel = req.body?.channel;
      if (!message) return res.status(400).json({ message: "Reply লিখুন" });
      if (!["email", "gmail", "whatsapp"].includes(channel))
        return res.status(400).json({ message: "Invalid channel" });

      const find = (data) =>
        (data.appointments || []).find((a) => a._id === req.params.id);
      const appt = find(readAppointments());
      if (!appt) return res.status(404).json({ message: "Not found" });

      if (channel === "email") {
        const to = String(appt.email || "").trim();
        if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to))
          return res.status(400).json({ message: "এই ইমেইল ঠিকানা সঠিক নয়" });

        const { SMTP_USER } = process.env;
        const host = process.env.SMTP_HOST || "smtp.gmail.com";
        let pass = process.env.SMTP_PASS || "";
        if (host === "smtp.gmail.com") pass = pass.replace(/\s/g, "");
        if (!SMTP_USER || !pass)
          return res
            .status(503)
            .json({ message: ".env-এ SMTP_USER / SMTP_PASS সেট করা নেই" });

        const port = Number(process.env.SMTP_PORT) || 465;
        const mailer = require("nodemailer").createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user: SMTP_USER, pass },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000,
        });
        try {
          await mailer.sendMail({
            from: `"Tarbiyah Online" <${process.env.SMTP_FROM || SMTP_USER}>`,
            to,
            subject: `Re: ${appt.subject || appt.service || "আপনার অ্যাপয়েন্টমেন্ট"}`,
            text: message,
          });
        } catch (e) {
          console.error("Appointment reply mail error:", e.code, e.message);
          return res.status(502).json({ message: "ইমেইল পাঠানো যায়নি" });
        }
      }

      // মেইল পাঠানোর পর ফাইল আবার পড়ি, যাতে এর মধ্যে আসা ডাটা মুছে না যায়
      const data = readAppointments();
      const item = find(data);
      if (!item) return res.status(404).json({ message: "Not found" });
      item.replies = [
        ...(item.replies || []),
        { channel, message, sentAt: now(), by: req.user.email },
      ];
      if (item.status === "new") item.status = "contacted";
      item.updatedAt = now();
      writeAppointments(data);
      res.json({ appointment: item });
    } catch (err) {
      console.error("Appointment reply error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  // ---------- MANAGER: ডিলিট ----------
  router.delete("/appointments/:id", auth, (req, res) => {
    try {
      const data = readAppointments();
      const before = (data.appointments || []).length;
      data.appointments = (data.appointments || []).filter(
        (a) => a._id !== req.params.id,
      );
      if (data.appointments.length === before)
        return res.status(404).json({ message: "Not found" });

      writeAppointments(data);
      res.json({ message: "Deleted" });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  // ============ PROFILES ============
  router.get("/profile", auth, (req, res) => res.json(profilesDb.read()));
  router.post("/profile/:role", auth, (req, res) => {
    const all = profilesDb.read();
    const role = req.params.role;
    if (all[role]) return res.status(400).json({ message: "Already exists" });
    all[role] = { ...req.body, _id: uid("prof"), createdAt: now() };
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

  // ============ STAFF (MongoDB collection: "staff_seed") ============
  // Every field shown in the Staff Directory + Staff form. Missing values get
  // these defaults so every document in MongoDB has the same shape.
  const STAFF_DEFAULTS = {
    employeeId: "",
    type: "Employee",
    name: "",
    designation: "",
    department: "",
    phone: "",
    email: "",
    joinDate: "",
    status: "Active",
    remarks: "",
    fatherName: "",
    dob: "",
    nid: "",
    bloodGroup: "",
    emergencyContact: "",
    qualification: "",
    experienceYears: 0,
    employmentType: "Full-time",
    workingHours: "",
    notes: "",
    salary: {
      basic: 0,
      houseRent: 0,
      transport: 0,
      medical: 0,
      otherAllowance: 0,
    },
    bank: {
      accountName: "",
      accountNumber: "",
      bankName: "",
      branch: "",
      routingNumber: "",
    },
    photo: "",
  };
  const str = (v) => (v === undefined || v === null ? "" : String(v).trim());
  function normalizeStaff(raw = {}) {
    const out = { ...STAFF_DEFAULTS, ...raw };
    [
      "employeeId",
      "type",
      "name",
      "designation",
      "department",
      "phone",
      "email",
      "joinDate",
      "status",
      "remarks",
      "fatherName",
      "dob",
      "nid",
      "bloodGroup",
      "emergencyContact",
      "qualification",
      "employmentType",
      "workingHours",
      "notes",
      "photo",
    ].forEach((k) => (out[k] = str(out[k])));
    out.status = out.status || "Active";
    out.experienceYears = Number(out.experienceYears) || 0;
    out.salary = { ...STAFF_DEFAULTS.salary };
    Object.keys(out.salary).forEach(
      (k) => (out.salary[k] = Number(raw.salary?.[k]) || 0),
    );
    out.bank = { ...STAFF_DEFAULTS.bank };
    Object.keys(out.bank).forEach((k) => (out.bank[k] = str(raw.bank?.[k])));
    delete out._id;
    return out;
  }

  // Storage: MongoDB collection "staff_seed".
  // Documents may have an ObjectId _id (imported via Compass/Atlas/mongoimport)
  // or a string _id (created from the dashboard) — both are supported.
  // The API always sends _id to the dashboard as a plain string.
  const STAFF_COLLECTION = process.env.STAFF_COLLECTION || "staff_seed";
  let staffReady = false;
  async function staffColl() {
    if (!getCollection) return null; // no MongoDB wired → JSON file fallback
    const coll = getCollection(STAFF_COLLECTION);
    if (!coll) throw new Error("Database not connected. Please try again.");
    if (staffReady) return coll;
    try {
      await coll.createIndex({ employeeId: 1 });
      staffReady = true;
    } catch (e) {
      console.error("staff collection init failed:", e.message);
    }
    return coll;
  }
  // Match a staff doc by id whether its _id is an ObjectId or a string
  function staffIdFilter(id) {
    const sid = String(id || "");
    if (/^[a-f0-9]{24}$/i.test(sid)) {
      const oid = toObjectId(sid);
      if (oid) return { _id: { $in: [oid, sid] } };
    }
    return { _id: sid };
  }
  // Always return the full field set (imported docs may miss some fields)
  const plainStaff = (d) =>
    d ? { ...normalizeStaff(d), _id: String(d._id) } : d;
  const staffRepo = {
    async list() {
      const c = await staffColl();
      if (!c) return staffDb.read().items || [];
      const docs = await c.find({}).sort({ createdAt: 1, _id: 1 }).toArray();
      return docs.map(plainStaff);
    },
    async insertMany(items) {
      if (!items.length) return;
      const c = await staffColl();
      if (c) return c.insertMany(items, { ordered: true });
      const db = staffDb.read();
      db.items.push(...items);
      staffDb.write(db);
    },
    async update(id, patch) {
      const c = await staffColl();
      if (c) {
        const f = staffIdFilter(id);
        const r = await c.updateOne(f, { $set: patch });
        return r.matchedCount ? plainStaff(await c.findOne(f)) : null;
      }
      const db = staffDb.read();
      const idx = db.items.findIndex((s) => s._id === id);
      if (idx < 0) return null;
      db.items[idx] = { ...db.items[idx], ...patch };
      staffDb.write(db);
      return db.items[idx];
    },
    async remove(id) {
      const c = await staffColl();
      if (c) return (await c.deleteOne(staffIdFilter(id))).deletedCount > 0;
      const db = staffDb.read();
      const before = db.items.length;
      db.items = db.items.filter((s) => s._id !== id);
      staffDb.write(db);
      return db.items.length < before;
    },
  };

  // Next free Employee ID: EMP-0001, EMP-0002, ...
  const nextEmployeeId = (items) => {
    const max = items.reduce((m, s) => {
      const n = parseInt(String(s.employeeId || "").replace(/^EMP-/i, ""), 10);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
    return `EMP-${String(max + 1).padStart(4, "0")}`;
  };
  const idKey = (id) =>
    String(id || "")
      .trim()
      .toLowerCase();
  const employeeIdTaken = (items, id, exceptId) =>
    items.some((s) => s._id !== exceptId && idKey(s.employeeId) === idKey(id));

  // Where the staff list really comes from (shown in the dashboard)
  async function staffMeta(count) {
    const meta = { version: 3, source: "json", collection: "", db: "", count };
    try {
      const c = await staffColl();
      if (!c) return meta;
      meta.source = "mongodb";
      meta.collection = c.collectionName || STAFF_COLLECTION;
      meta.db = c.dbName || "";
      // Other collections whose name contains "staff" (helps find misplaced imports)
      const db = typeof getDB === "function" ? getDB() : null;
      if (db) {
        const cols = await db.listCollections({}, { nameOnly: true }).toArray();
        meta.otherStaffCollections = await Promise.all(
          cols
            .map((x) => x.name)
            .filter((n) => /staff/i.test(n) && n !== meta.collection)
            .map(async (n) => ({
              name: n,
              count: await db.collection(n).estimatedDocumentCount(),
            })),
        );
      }
    } catch (e) {
      meta.error = e.message;
    }
    return meta;
  }

  // -------- STAFF --------
  // ============ STAFF ============
  // ============ STAFF (reads MongoDB staff_seed) ============
  router.get("/staff", auth, async (req, res) => {
    try {
      const items = await staffRepo.list();
      const meta = await staffMeta(items.length);
      res.json({ items, meta });
    } catch (e) {
      console.error("GET /staff error:", e.message);
      const db = staffDb.read();
      res.json({
        items: db.items || [],
        meta: { source: "json-fallback", error: e.message },
      });
    }
  });

  router.post("/staff", auth, async (req, res) => {
    try {
      const items = await staffRepo.list();
      const data = normalizeStaff(req.body || {});
      if (!data.name)
        return res.status(400).json({ message: "Full name is required" });
      if (!data.employeeId) data.employeeId = nextEmployeeId(items);
      else if (employeeIdTaken(items, data.employeeId))
        return res.status(400).json({ message: "Employee ID already exists" });
      const item = { ...data, _id: uid("staff"), createdAt: now() };
      await staffRepo.insertMany([item]);
      res.json({ staff: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // Bulk insert. Body: { items: [ ...staff ] } or a plain array.
  // Safe to run again: rows whose Employee ID already exists are skipped, not overwritten.
  router.post("/staff/bulk", auth, async (req, res) => {
    try {
      const rows = Array.isArray(req.body) ? req.body : req.body?.items;
      if (!Array.isArray(rows) || !rows.length)
        return res
          .status(400)
          .json({ message: "Send { items: [...] } with at least one staff" });
      const known = await staffRepo.list(); // existing + accepted rows of this batch
      const toInsert = [];
      const skipped = [];
      const base = Date.now();
      rows.forEach((raw, i) => {
        const data = normalizeStaff(raw);
        if (!data.name)
          return skipped.push({
            row: i + 1,
            employeeId: data.employeeId,
            name: "",
            reason: "Name missing",
          });
        if (!data.employeeId) data.employeeId = nextEmployeeId(known);
        else if (employeeIdTaken(known, data.employeeId))
          return skipped.push({
            row: i + 1,
            employeeId: data.employeeId,
            name: data.name,
            reason: "Employee ID already exists",
          });
        const item = {
          ...data,
          _id: uid("staff"),
          createdAt: new Date(base + i).toISOString(), // keeps file order
        };
        toInsert.push(item);
        known.push(item);
      });
      await staffRepo.insertMany(toInsert);
      res.json({ inserted: toInsert.length, skipped, items: toInsert });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  router.put("/staff/:id", auth, async (req, res) => {
    try {
      const items = await staffRepo.list();
      const current = items.find((s) => s._id === req.params.id);
      if (!current) return res.status(404).json({ message: "Not found" });
      const data = normalizeStaff({ ...current, ...(req.body || {}) });
      if (!data.name)
        return res.status(400).json({ message: "Full name is required" });
      if (!data.employeeId)
        data.employeeId = current.employeeId || nextEmployeeId(items);
      else if (employeeIdTaken(items, data.employeeId, req.params.id))
        return res.status(400).json({ message: "Employee ID already exists" });
      const updated = await staffRepo.update(req.params.id, {
        ...data,
        updatedAt: now(),
      });
      res.json({ staff: updated });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  router.delete("/staff/:id", auth, async (req, res) => {
    try {
      const ok = await staffRepo.remove(req.params.id);
      if (!ok) return res.status(404).json({ message: "Not found" });
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  // ============ PAYROLL ============
  router.get("/payroll", auth, (req, res) => {
    const db = payrollDb.read();
    res.json({ payroll: db.months[req.query.month] || {} });
  });
  router.post("/payroll/generate", auth, async (req, res) => {
    const { month } = req.body || {};
    if (!/^\d{4}-\d{2}$/.test(String(month || "")))
      return res.status(400).json({ message: "Month (YYYY-MM) is required" });
    let staff;
    try {
      staff = await staffRepo.list();
    } catch (e) {
      return res.status(500).json({ message: e.message });
    }
    const settings = settingsDb.read();
    const db = payrollDb.read();
    if (!db.months[month]) db.months[month] = {};
    staff.forEach((s) => {
      if (s.status !== "Active") return;
      const sid = String(s._id);
      if (db.months[month][sid]) return;
      const gross = salaryGross(s.salary);
      db.months[month][sid] = {
        _id: uid("slip"),
        staffId: sid,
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

  // ============ STUDENTS ============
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
        remarks: body.remarks || "",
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
      res.json({ student: await coll.findOne(filter) });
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

  // ============ TEACHERS ============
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
      const t = {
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
        remarks: body.remarks || "",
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
      data.profiles.push(t);
      writeTeachersFile(data);
      res.json({ teacher: t });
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

  // ============ BATCHES / NOTIFICATIONS ============
  const BATCHES_PATH = path.join(DATA_DIR, "..", "batches.json");
  // File nosto thakle error dey, jate purono data overwrite na hoy
  function readBatchesFile() {
    if (!fs.existsSync(BATCHES_PATH)) return { batches: [] };
    const data = JSON.parse(fs.readFileSync(BATCHES_PATH, "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw new Error("Unexpected batches.json format");
    if (!data.batches) data.batches = [];
    return data;
  }
  function writeBatchesFile(data) {
    fs.writeFileSync(BATCHES_PATH, JSON.stringify(data, null, 2));
  }
  const batchKey = (b) => String(b._id || b.id);

  router.get("/batches", auth, (req, res) =>
    res.json({
      items: readSibling("batches.json", "batches").map((b) => ({
        ...b,
        _id: b._id || b.id,
      })),
    }),
  );
  router.post("/batches", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.name || !b.course)
        return res.status(400).json({ message: "Name and course required" });
      const data = readBatchesFile();
      const id = uid("batch");
      const item = { ...b, _id: id, id, createdAt: now(), updatedAt: now() };
      data.batches.push(item);
      writeBatchesFile(data);
      res.json({ batch: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/batches/:id", auth, (req, res) => {
    try {
      const data = readBatchesFile();
      const idx = data.batches.findIndex((b) => batchKey(b) === req.params.id);
      if (idx < 0) return res.status(404).json({ message: "Batch not found" });
      const old = data.batches[idx];
      const next = { ...old, ...(req.body || {}), updatedAt: now() };
      // id bodlano jabe na
      if (old._id !== undefined) next._id = old._id;
      else delete next._id;
      if (old.id !== undefined) next.id = old.id;
      data.batches[idx] = next;
      writeBatchesFile(data);
      res.json({ batch: { ...next, _id: next._id || next.id } });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.delete("/batches/:id", auth, (req, res) => {
    try {
      const data = readBatchesFile();
      const before = data.batches.length;
      data.batches = data.batches.filter((b) => batchKey(b) !== req.params.id);
      if (data.batches.length === before)
        return res.status(404).json({ message: "Batch not found" });
      writeBatchesFile(data);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.get("/notifications", auth, (req, res) =>
    res.json({ items: readSibling("notifications.json", "notifications") }),
  );

  // ============ FINANCE ============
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

  // ============ ATTENDANCE SUMMARY ============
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

  // ============ HRM: ATTENDANCE ============
  router.get("/attendance/records", auth, (req, res) => {
    const db = attendanceDb.read();
    let items = db.items || [];
    const date = req.query.date;
    const month = req.query.month;
    const staffId = req.query.staffId;
    if (date) items = items.filter((a) => a.date === date);
    if (month) items = items.filter((a) => (a.date || "").startsWith(month));
    if (staffId) items = items.filter((a) => a.staffId === staffId);
    res.json({ items });
  });
  router.post("/attendance/records", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.staffId || !b.date)
        return res.status(400).json({ message: "Staff and date are required" });
      const db = attendanceDb.read();
      if (!db.items) db.items = [];
      const existing = db.items.findIndex(
        (a) => a.staffId === b.staffId && a.date === b.date,
      );
      if (existing >= 0) {
        db.items[existing] = { ...db.items[existing], ...b, updatedAt: now() };
        attendanceDb.write(db);
        return res.json({ record: db.items[existing] });
      }
      const item = {
        _id: uid("att"),
        staffId: b.staffId,
        staffName: b.staffName || "",
        date: b.date,
        status: b.status || "Present",
        checkIn: b.checkIn || "",
        checkOut: b.checkOut || "",
        notes: b.notes || "",
        createdAt: now(),
        updatedAt: now(),
      };
      db.items.unshift(item);
      attendanceDb.write(db);
      res.json({ record: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.post("/attendance/bulk", auth, (req, res) => {
    try {
      const { date, records } = req.body || {};
      if (!date || !Array.isArray(records))
        return res
          .status(400)
          .json({ message: "Date and records are required" });
      const db = attendanceDb.read();
      if (!db.items) db.items = [];
      records.forEach((r) => {
        const idx = db.items.findIndex(
          (a) => a.staffId === r.staffId && a.date === date,
        );
        const item = {
          _id: idx >= 0 ? db.items[idx]._id : uid("att"),
          staffId: r.staffId,
          staffName: r.staffName || "",
          date,
          status: r.status || "Present",
          checkIn: r.checkIn || "",
          checkOut: r.checkOut || "",
          notes: r.notes || "",
          createdAt: idx >= 0 ? db.items[idx].createdAt : now(),
          updatedAt: now(),
        };
        if (idx >= 0) db.items[idx] = item;
        else db.items.unshift(item);
      });
      attendanceDb.write(db);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/attendance/records/:id", auth, (req, res) => {
    const db = attendanceDb.read();
    const idx = (db.items || []).findIndex((a) => a._id === req.params.id);
    if (idx < 0) return res.status(404).json({ message: "Not found" });
    db.items[idx] = { ...db.items[idx], ...req.body, updatedAt: now() };
    attendanceDb.write(db);
    res.json({ record: db.items[idx] });
  });
  router.delete("/attendance/records/:id", auth, (req, res) => {
    const db = attendanceDb.read();
    const before = (db.items || []).length;
    db.items = (db.items || []).filter((a) => a._id !== req.params.id);
    if (db.items.length === before)
      return res.status(404).json({ message: "Not found" });
    attendanceDb.write(db);
    res.json({ ok: true });
  });

  // ============ HRM: LEAVES ============
  router.get("/leaves", auth, (req, res) => {
    const db = leavesDb.read();
    let items = db.items || [];
    const status = req.query.status;
    if (status && status !== "All")
      items = items.filter((l) => l.status === status);
    res.json({ items });
  });
  router.post("/leaves", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.staffId || !b.fromDate || !b.toDate)
        return res
          .status(400)
          .json({ message: "Staff, from and to dates required" });
      const db = leavesDb.read();
      if (!db.items) db.items = [];
      const from = new Date(b.fromDate);
      const to = new Date(b.toDate);
      const days = Math.max(
        1,
        Math.ceil((to - from) / (1000 * 60 * 60 * 24)) + 1,
      );
      const item = {
        _id: uid("leave"),
        staffId: b.staffId,
        staffName: b.staffName || "",
        leaveType: b.leaveType || "Casual",
        fromDate: b.fromDate,
        toDate: b.toDate,
        days,
        reason: b.reason || "",
        status: "Pending",
        approvedBy: "",
        approvedAt: null,
        notes: "",
        createdAt: now(),
        updatedAt: now(),
      };
      db.items.unshift(item);
      leavesDb.write(db);
      res.json({ leave: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/leaves/:id", auth, (req, res) => {
    const db = leavesDb.read();
    const idx = (db.items || []).findIndex((l) => l._id === req.params.id);
    if (idx < 0) return res.status(404).json({ message: "Not found" });
    const body = req.body || {};
    if (body.status && ["Approved", "Rejected"].includes(body.status)) {
      body.approvedBy = req.user.email;
      body.approvedAt = now();
    }
    db.items[idx] = {
      ...db.items[idx],
      ...body,
      _id: db.items[idx]._id,
      updatedAt: now(),
    };
    leavesDb.write(db);
    res.json({ leave: db.items[idx] });
  });
  router.delete("/leaves/:id", auth, (req, res) => {
    const db = leavesDb.read();
    const before = (db.items || []).length;
    db.items = (db.items || []).filter((l) => l._id !== req.params.id);
    if (db.items.length === before)
      return res.status(404).json({ message: "Not found" });
    leavesDb.write(db);
    res.json({ ok: true });
  });

  // ============ HRM: PERFORMANCE ============
  router.get("/performance", auth, (req, res) => {
    const db = performanceDb.read();
    let items = db.items || [];
    const staffId = req.query.staffId;
    if (staffId) items = items.filter((p) => p.staffId === staffId);
    res.json({ items });
  });
  router.post("/performance", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.staffId || !b.period)
        return res.status(400).json({ message: "Staff and period required" });
      const scores = b.scores || {};
      const weight = {
        studentProgress: 30,
        classQuality: 25,
        attendance: 20,
        punctuality: 15,
        professionalDev: 10,
      };
      let totalWeight = 0,
        weightedSum = 0;
      Object.keys(weight).forEach((k) => {
        const w = weight[k];
        const s = Number(scores[k]) || 0;
        totalWeight += w;
        weightedSum += w * s;
      });
      const overall =
        totalWeight > 0
          ? Math.round((weightedSum / totalWeight) * 100) / 100
          : 0;
      const rating =
        overall >= 90
          ? "Excellent"
          : overall >= 75
            ? "Very Good"
            : overall >= 60
              ? "Good"
              : overall >= 40
                ? "Fair"
                : "Poor";
      const db = performanceDb.read();
      if (!db.items) db.items = [];
      const item = {
        _id: uid("perf"),
        staffId: b.staffId,
        staffName: b.staffName || "",
        period: b.period,
        scores,
        overall,
        rating,
        strengths: b.strengths || "",
        improvements: b.improvements || "",
        notes: b.notes || "",
        reviewedBy: req.user.email,
        createdAt: now(),
        updatedAt: now(),
      };
      db.items.unshift(item);
      performanceDb.write(db);
      res.json({ review: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/performance/:id", auth, (req, res) => {
    const db = performanceDb.read();
    const idx = (db.items || []).findIndex((p) => p._id === req.params.id);
    if (idx < 0) return res.status(404).json({ message: "Not found" });
    const b = req.body || {};
    const scores = b.scores || db.items[idx].scores || {};
    const weight = {
      studentProgress: 30,
      classQuality: 25,
      attendance: 20,
      punctuality: 15,
      professionalDev: 10,
    };
    let totalWeight = 0,
      weightedSum = 0;
    Object.keys(weight).forEach((k) => {
      const w = weight[k];
      const s = Number(scores[k]) || 0;
      totalWeight += w;
      weightedSum += w * s;
    });
    const overall =
      totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) / 100 : 0;
    const rating =
      overall >= 90
        ? "Excellent"
        : overall >= 75
          ? "Very Good"
          : overall >= 60
            ? "Good"
            : overall >= 40
              ? "Fair"
              : "Poor";
    db.items[idx] = {
      ...db.items[idx],
      ...b,
      scores,
      overall,
      rating,
      _id: db.items[idx]._id,
      updatedAt: now(),
    };
    performanceDb.write(db);
    res.json({ review: db.items[idx] });
  });
  router.delete("/performance/:id", auth, (req, res) => {
    const db = performanceDb.read();
    const before = (db.items || []).length;
    db.items = (db.items || []).filter((p) => p._id !== req.params.id);
    if (db.items.length === before)
      return res.status(404).json({ message: "Not found" });
    performanceDb.write(db);
    res.json({ ok: true });
  });

  // ============ HRM: JOBS ============
  router.get("/jobs", auth, (req, res) => {
    const db = jobsDb.read();
    res.json({ items: db.items || [] });
  });
  router.post("/jobs", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.title)
        return res.status(400).json({ message: "Job title required" });
      const db = jobsDb.read();
      if (!db.items) db.items = [];
      const item = {
        _id: uid("job"),
        title: b.title,
        department: b.department || "",
        type: b.type || "Full-time",
        location: b.location || "",
        salary: b.salary || "",
        description: b.description || "",
        requirements: b.requirements || "",
        status: b.status || "Open",
        postedAt: now(),
        updatedAt: now(),
      };
      db.items.unshift(item);
      jobsDb.write(db);
      res.json({ job: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/jobs/:id", auth, (req, res) => {
    const db = jobsDb.read();
    const idx = (db.items || []).findIndex((j) => j._id === req.params.id);
    if (idx < 0) return res.status(404).json({ message: "Not found" });
    db.items[idx] = {
      ...db.items[idx],
      ...req.body,
      _id: db.items[idx]._id,
      updatedAt: now(),
    };
    jobsDb.write(db);
    res.json({ job: db.items[idx] });
  });
  router.delete("/jobs/:id", auth, (req, res) => {
    const db = jobsDb.read();
    const before = (db.items || []).length;
    db.items = (db.items || []).filter((j) => j._id !== req.params.id);
    if (db.items.length === before)
      return res.status(404).json({ message: "Not found" });
    jobsDb.write(db);
    res.json({ ok: true });
  });

  // ============ HRM: APPLICANTS ============
  // CV ফোল্ডার public/static করবেন না; শুধু লগইন করা ম্যানেজার ডাউনলোড করতে পারবে
  const multer = require("multer");
  const CV_DIR = path.join(__dirname, "..", "private_cvs");
  fs.mkdirSync(CV_DIR, { recursive: true });

  const cvUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 5 * 1024 * 1024,
      files: 1,
      fields: 10,
      fieldSize: 2000,
    },
  }).single("cv");

  // ফাইলের ভেতরের শুরুটা দেখে আসল PDF/DOC/DOCX কিনা যাচাই
  const CV_SIGNATURES = {
    ".pdf": "25504446",
    ".doc": "d0cf11e0",
    ".docx": "504b0304",
  };

  // একই IP থেকে ঘণ্টায় সর্বোচ্চ ১০টি আবেদন
  const applyHits = new Map();
  const applyLimit = (req, res, next) => {
    const ip = String(req.headers["x-forwarded-for"] || req.ip || "")
      .split(",")[0]
      .trim();
    const recent = (applyHits.get(ip) || []).filter(
      (t) => Date.now() - t < 60 * 60 * 1000,
    );
    if (recent.length >= 10)
      return res.status(429).json({ message: "Too many applications" });
    applyHits.set(ip, [...recent, Date.now()]);
    next();
  };

  // ---------- PUBLIC: ওয়েবসাইট থেকে আবেদন ----------
  router.post("/apply", applyLimit, (req, res) => {
    cvUpload(req, res, (uploadError) => {
      try {
        if (uploadError)
          return res.status(400).json({ message: uploadError.message });

        const clean = (v, max) =>
          String(v || "")
            .trim()
            .slice(0, max);
        const b = req.body || {};
        const name = clean(b.name, 100);
        const phone = clean(b.phone, 30);
        if (!name || !phone || !req.file)
          return res
            .status(400)
            .json({ message: "Name, phone and CV required" });

        // multer নাম latin1 হিসেবে দেয়, বাংলা নাম ঠিক রাখতে utf8 করা
        const original = Buffer.from(req.file.originalname, "latin1")
          .toString("utf8")
          .slice(-150);
        const ext = path.extname(original).toLowerCase();
        const signature = req.file.buffer.subarray(0, 4).toString("hex");
        if (!CV_SIGNATURES[ext] || CV_SIGNATURES[ext] !== signature)
          return res.status(400).json({ message: "Only PDF, DOC or DOCX" });

        const cvFile = `${crypto.randomUUID()}${ext}`;
        fs.writeFileSync(path.join(CV_DIR, cvFile), req.file.buffer);

        const db = applicantsDb.read();
        if (!db.items) db.items = [];
        db.items.unshift({
          _id: uid("app"),
          jobId: clean(b.jobId, 60) || "general",
          jobTitle: clean(b.jobTitle, 200) || "General Application",
          name,
          email: clean(b.email, 150),
          phone,
          resumeUrl: "",
          cvFile,
          cvName: original,
          source: "website",
          coverLetter: "",
          stage: "Applied",
          status: "Active",
          interviewDate: "",
          notes: "",
          createdAt: now(),
          updatedAt: now(),
        });
        applicantsDb.write(db);
        res.status(201).json({ ok: true });
      } catch (e) {
        console.error("apply error:", e);
        res.status(500).json({ message: "Could not save application" });
      }
    });
  });

  router.get("/applicants/:id/cv", auth, (req, res) => {
    const item = (applicantsDb.read().items || []).find(
      (a) => a._id === req.params.id,
    );
    if (!item?.cvFile) return res.status(404).json({ message: "CV not found" });
    const file = path.join(CV_DIR, path.basename(item.cvFile));
    if (!fs.existsSync(file))
      return res.status(404).json({ message: "CV file missing" });
    res.download(file, item.cvName || item.cvFile);
  });

  router.get("/applicants", auth, (req, res) => {
    const db = applicantsDb.read();
    let items = db.items || [];
    const jobId = req.query.jobId;
    const status = req.query.status;
    if (jobId) items = items.filter((a) => a.jobId === jobId);
    if (status && status !== "All")
      items = items.filter((a) => a.status === status);
    res.json({ items });
  });
  router.post("/applicants", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.name || !b.jobId)
        return res.status(400).json({ message: "Name and job required" });
      const db = applicantsDb.read();
      if (!db.items) db.items = [];
      const item = {
        _id: uid("app"),
        jobId: b.jobId,
        jobTitle: b.jobTitle || "",
        name: b.name,
        email: b.email || "",
        phone: b.phone || "",
        resumeUrl: b.resumeUrl || "",
        coverLetter: b.coverLetter || "",
        stage: b.stage || "Applied",
        status: b.status || "Active",
        interviewDate: b.interviewDate || "",
        notes: b.notes || "",
        createdAt: now(),
        updatedAt: now(),
      };
      db.items.unshift(item);
      applicantsDb.write(db);
      res.json({ applicant: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/applicants/:id", auth, (req, res) => {
    const db = applicantsDb.read();
    const idx = (db.items || []).findIndex((a) => a._id === req.params.id);
    if (idx < 0) return res.status(404).json({ message: "Not found" });
    db.items[idx] = {
      ...db.items[idx],
      ...req.body,
      _id: db.items[idx]._id,
      updatedAt: now(),
    };
    applicantsDb.write(db);
    res.json({ applicant: db.items[idx] });
  });
  router.delete("/applicants/:id", auth, (req, res) => {
    const db = applicantsDb.read();
    const removed = (db.items || []).find((a) => a._id === req.params.id);
    if (!removed) return res.status(404).json({ message: "Not found" });
    db.items = db.items.filter((a) => a._id !== req.params.id);
    applicantsDb.write(db);
    // আবেদন মুছলে CV ফাইলও মুছে যাবে
    if (removed.cvFile)
      fs.rmSync(path.join(CV_DIR, path.basename(removed.cvFile)), {
        force: true,
      });
    res.json({ ok: true });
  });

  // ============ HRM: TRAININGS ============
  router.get("/trainings", auth, (req, res) => {
    const db = trainingsDb.read();
    res.json({ items: db.items || [] });
  });
  router.post("/trainings", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.title) return res.status(400).json({ message: "Title required" });
      const db = trainingsDb.read();
      if (!db.items) db.items = [];
      const item = {
        _id: uid("train"),
        title: b.title,
        description: b.description || "",
        trainer: b.trainer || "",
        date: b.date || "",
        duration: b.duration || "",
        location: b.location || "",
        participants: Array.isArray(b.participants) ? b.participants : [],
        status: b.status || "Scheduled",
        notes: b.notes || "",
        createdAt: now(),
        updatedAt: now(),
      };
      db.items.unshift(item);
      trainingsDb.write(db);
      res.json({ training: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/trainings/:id", auth, (req, res) => {
    const db = trainingsDb.read();
    const idx = (db.items || []).findIndex((t) => t._id === req.params.id);
    if (idx < 0) return res.status(404).json({ message: "Not found" });
    db.items[idx] = {
      ...db.items[idx],
      ...req.body,
      _id: db.items[idx]._id,
      updatedAt: now(),
    };
    trainingsDb.write(db);
    res.json({ training: db.items[idx] });
  });
  router.delete("/trainings/:id", auth, (req, res) => {
    const db = trainingsDb.read();
    const before = (db.items || []).length;
    db.items = (db.items || []).filter((t) => t._id !== req.params.id);
    if (db.items.length === before)
      return res.status(404).json({ message: "Not found" });
    trainingsDb.write(db);
    res.json({ ok: true });
  });

  // ========== HRM: DOCUMENTS ======
  router.get("/documents", auth, (req, res) => {
    const db = documentsDb.read();
    let items = db.items || [];
    const staffId = req.query.staffId;
    if (staffId) items = items.filter((d) => d.staffId === staffId);
    res.json({ items });
  });
  router.post("/documents", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.staffId || !b.title)
        return res.status(400).json({ message: "Staff and title required" });
      const db = documentsDb.read();
      if (!db.items) db.items = [];
      const item = {
        _id: uid("doc"),
        staffId: b.staffId,
        staffName: b.staffName || "",
        title: b.title,
        type: b.type || "Other",
        fileUrl: b.fileUrl || "",
        notes: b.notes || "",
        expiryDate: b.expiryDate || "",
        createdAt: now(),
        updatedAt: now(),
      };
      db.items.unshift(item);
      documentsDb.write(db);
      res.json({ document: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.delete("/documents/:id", auth, (req, res) => {
    const db = documentsDb.read();
    const before = (db.items || []).length;
    db.items = (db.items || []).filter((d) => d._id !== req.params.id);
    if (db.items.length === before)
      return res.status(404).json({ message: "Not found" });
    documentsDb.write(db);
    res.json({ ok: true });
  });

  // ============ HRM: ANNOUNCEMENTS ============
  router.get("/announcements", auth, (req, res) => {
    const db = announcementsDb.read();
    res.json({ items: db.items || [] });
  });
  router.post("/announcements", auth, (req, res) => {
    try {
      const b = req.body || {};
      if (!b.title || !b.message)
        return res.status(400).json({ message: "Title and message required" });
      const db = announcementsDb.read();
      if (!db.items) db.items = [];
      const item = {
        _id: uid("ann"),
        title: b.title,
        message: b.message,
        priority: b.priority || "Normal",
        pinned: !!b.pinned,
        author: req.user.email,
        createdAt: now(),
        updatedAt: now(),
      };
      db.items.unshift(item);
      announcementsDb.write(db);
      res.json({ announcement: item });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  router.put("/announcements/:id", auth, (req, res) => {
    const db = announcementsDb.read();
    const idx = (db.items || []).findIndex((a) => a._id === req.params.id);
    if (idx < 0) return res.status(404).json({ message: "Not found" });
    db.items[idx] = {
      ...db.items[idx],
      ...req.body,
      _id: db.items[idx]._id,
      updatedAt: now(),
    };
    announcementsDb.write(db);
    res.json({ announcement: db.items[idx] });
  });
  router.delete("/announcements/:id", auth, (req, res) => {
    const db = announcementsDb.read();
    const before = (db.items || []).length;
    db.items = (db.items || []).filter((a) => a._id !== req.params.id);
    if (db.items.length === before)
      return res.status(404).json({ message: "Not found" });
    announcementsDb.write(db);
    res.json({ ok: true });
  });

  // ============ EMPLOYEE UPDATES ============
  const EMP = {
    attendance: [
      "employee_attendance",
      "date checkIn checkOut status workingHours note markedBy",
    ],
    leaves: ["employee_leaves", "type fromDate toDate days reason status"],
    corrections: [
      "employee_corrections",
      "date checkIn checkOut reason status",
    ],
    reports: ["employee_reports", "date work"],
    requests: ["employee_requests", "kind amount reason status"],
    messages: ["employee_messages", "subject body"],
    tasks: ["employee_tasks", "title dueDate status"],
    documents: ["employee_documents", "title fileName"],
    profiles: [
      "employees",
      "employeeId designation department phone email address joinDate salary",
    ],
  };

  router.get("/employee-activity", auth, async (req, res) => {
    try {
      const data = {};
      for (const [type, [name, fields]] of Object.entries(EMP)) {
        const keys = `name employeeDbId ${fields}`.split(" ");
        const docs = await getCollection(name)
          .find({}, { projection: Object.fromEntries(keys.map((k) => [k, 1])) })
          .sort({ updatedAt: -1, createdAt: -1 })
          .limit(200)
          .toArray();
        data[type] = { fields: fields.split(" "), items: docs };
      }
      res.json(data);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });

  router.patch("/employee-activity/:type/:id", auth, async (req, res) => {
    try {
      const { type, id } = req.params;
      const status = req.body?.status;
      const _id = toObjectId(id);
      if (
        !["leaves", "requests"].includes(type) ||
        !_id ||
        !["Approved", "Rejected"].includes(status)
      )
        return res.status(400).json({ message: "সঠিক নয়" });
      const coll = getCollection(EMP[type][0]);
      const item = await coll.findOne({ _id });
      if (!item) return res.status(404).json({ message: "পাওয়া যায়নি" });
      await coll.updateOne(
        { _id },
        { $set: { status, updatedAt: new Date() } },
      );
      await getCollection("employee_notifications").insertOne({
        employeeDbId: item.employeeDbId,
        text: `আপনার আবেদন: ${status}`,
        read: false,
        createdAt: new Date(),
      });
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  });
  // ============ DUTY BOARD ==========
  const bdNow = () => new Date(Date.now() + 6 * 3600000);
  const safe = (fn) => (req, res) =>
    fn(req, res).catch((e) => res.status(500).json({ message: e.message }));

  router.get(
    "/duty-board",
    auth,
    safe(async (req, res) => {
      const date = bdNow().toISOString().slice(0, 10);
      const [emps, shifts, att] = await Promise.all([
        getCollection("employees")
          .find({ status: { $ne: "Inactive" } })
          .sort({ name: 1 })
          .toArray(),
        getCollection("employee_schedules").find({}).toArray(),
        getCollection("employee_attendance").find({ date }).toArray(),
      ]);
      res.json({
        employees: emps.map((e) => ({
          _id: String(e._id),
          name: e.name,
          role: e.department || e.designation || "",
        })),
        shifts,
        attendance: att.filter((a) => a.checkIn).map((a) => a.employeeDbId),
      });
    }),
  );

  router.post(
    "/duty-board/shift",
    auth,
    safe(async (req, res) => {
      const { employeeDbId, day, time, endTime } = req.body || {};
      const ok = /^([01]\d|2[0-3]):[0-5]\d$/;
      const _id = toObjectId(employeeDbId);
      const emp = _id && (await getCollection("employees").findOne({ _id }));
      if (
        !emp ||
        !ok.test(time) ||
        !ok.test(endTime) ||
        !["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].includes(day)
      )
        return res.status(400).json({ message: "সঠিক তথ্য দিন" });
      await getCollection("employee_schedules").insertOne({
        employeeDbId: String(_id),
        name: emp.name,
        day,
        time,
        endTime,
        className: "Duty",
        createdAt: new Date(),
      });
      res.json({ success: true });
    }),
  );

  router.delete(
    "/duty-board/shift/:id",
    auth,
    safe(async (req, res) => {
      const _id = toObjectId(req.params.id);
      if (_id) await getCollection("employee_schedules").deleteOne({ _id });
      res.json({ success: true });
    }),
  );

  router.post(
    "/duty-board/attendance",
    auth,
    safe(async (req, res) => {
      const employeeDbId = String(req.body?.employeeDbId || "");
      const _id = toObjectId(employeeDbId);
      const emp = _id && (await getCollection("employees").findOne({ _id }));
      if (!emp) return res.status(400).json({ message: "স্টাফ পাওয়া যায়নি" });
      const bd = bdNow();
      const h = bd.getUTCHours();
      const checkIn = `${String(h % 12 || 12).padStart(2, "0")}:${String(bd.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
      const date = bd.toISOString().slice(0, 10);
      await getCollection("employee_attendance").updateOne(
        { employeeDbId, date },
        {
          $setOnInsert: {
            employeeDbId,
            date,
            name: emp.name,
            checkIn,
            checkInISO: new Date().toISOString(),
            checkOut: "",
            status: "Present",
            workingHours: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true },
      );
      res.json({ success: true });
    }),
  );

  // ============ TEACHER ATTENDANCE (টিচার নিজে হাজিরা দেয়) =========
  // employee_attendance এ সেভ হয়, তাই Employee Updates এ দেখা যায়
  const teacherAuth = (req, res, next) => {
    try {
      const token = (req.headers.authorization || "").replace(/^Bearer /, "");
      const user = require("jsonwebtoken").verify(
        token,
        process.env.JWT_SECRET,
      );
      if (user.role !== "teacher" || !user.email) throw new Error("role");
      req.teacher = user;
      next();
    } catch {
      res.status(401).json({ message: "আবার লগইন করুন" });
    }
  };
  const to12 = (t) => {
    const [h, m] = t.split(":").map(Number);
    return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  };
  // email না দিলে নিজের হাজিরা
  const targetEmail = (req, email) =>
    String(email || req.teacher.email)
      .toLowerCase()
      .trim();
  const teacherDay = (email, date) => ({
    employeeDbId: `teacher:${email}`,
    date,
  });

  router.get(
    "/teacher-attendance",
    teacherAuth,
    safe(async (req, res) => {
      const date = String(req.query.date || bdNow().toISOString().slice(0, 10));
      const record = await getCollection("employee_attendance").findOne(
        teacherDay(targetEmail(req, req.query.email), date),
      );
      res.json({ record });
    }),
  );

  router.post(
    "/teacher-attendance",
    teacherAuth,
    safe(async (req, res) => {
      const { status, date, checkIn, checkOut, note } = req.body || {};
      const timeOk = /^([01]\d|2[0-3]):[0-5]\d$/;
      const fail = (message) => res.status(400).json({ message });
      if (!["Present", "Late", "Absent", "Leave"].includes(status))
        return fail("অবস্থা নির্বাচন করুন");
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date > bdNow().toISOString().slice(0, 10)
      )
        return fail("সঠিক তারিখ দিন (ভবিষ্যতের তারিখ নয়)");
      const needsTime = status === "Present" || status === "Late";
      const inT = needsTime ? String(checkIn || "") : "";
      const outT = needsTime ? String(checkOut || "") : "";
      if (needsTime && !timeOk.test(inT)) return fail("Check-in সময় দিন");
      if (outT && (!timeOk.test(outT) || outT <= inT))
        return fail("Check-out অবশ্যই Check-in এর পরে হতে হবে");
      const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

      const email = targetEmail(req, req.body.email);
      const profile = readTeachersFile().profiles.find(
        (p) =>
          String(p.email || "")
            .toLowerCase()
            .trim() === email,
      );
      if (!profile && email !== targetEmail(req))
        return res.status(404).json({ message: "প্রোফাইল পাওয়া যায়নি" });
      const key = teacherDay(email, date);
      const coll = getCollection("employee_attendance");
      // একই তারিখে আবার দিলে আগের রেকর্ড আপডেট
      await coll.updateOne(
        key,
        {
          $set: {
            name: `${profile?.name || email} (Teacher)`,
            markedBy: req.teacher.email,
            status,
            checkIn: inT && to12(inT),
            checkOut: outT && to12(outT),
            workingHours: outT
              ? Math.round(((mins(outT) - mins(inT)) / 60) * 100) / 100
              : 0,
            note: String(note || "")
              .trim()
              .slice(0, 500),
            updatedAt: new Date(),
          },
          $setOnInsert: { ...key, createdAt: new Date() },
        },
        { upsert: true },
      );
      res.json({ record: await coll.findOne(key) });
    }),
  );

  return router;
};
