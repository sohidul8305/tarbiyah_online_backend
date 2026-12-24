const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");

module.exports = (getCollection) => {
  const router = express.Router();
  const secret = () => process.env.EMPLOYEE_JWT_SECRET;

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

  // ================== HEALTH ==================
  router.get("/health", async (req, res) => {
    const result = {
      secret: Boolean(process.env.EMPLOYEE_JWT_SECRET),
      db: false,
      account: false,
      hash: false,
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
        !employee ||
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

  // ================== ATTENDANCE — CHECK-IN ==================
  router.post("/attendance/check-in", auth, async (req, res) => {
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
  router.post("/attendance/check-out", auth, async (req, res) => {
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
      if (leave.status !== "Pending") {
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

  // ================== TEMPORARY DEBUG (সব route list করে) ==================
  router.get("/debug/routes", (req, res) => {
    const routes = [];
    router.stack.forEach((layer) => {
      if (layer.route) {
        const methods = Object.keys(layer.route.methods)
          .filter((m) => layer.route.methods[m])
          .map((m) => m.toUpperCase());
        routes.push({ path: "/api/employee" + layer.route.path, methods });
      }
    });
    res.json({ mounted: true, totalRoutes: routes.length, routes });
  });

  return router;
};
