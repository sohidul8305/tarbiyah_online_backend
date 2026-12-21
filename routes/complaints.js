// backend/routes/complaints.js
const express = require("express");
const { ObjectId } = require("mongodb");

const TYPES = ["feedback", "obijog", "poramorsho"];
const ROLES = ["student", "guardian", "alumni", "wellwisher", "employee"];
const DEPTS = ["diploma", "alemiah", "kids", "quran"];
const STATUSES = ["New", "In Review", "Resolved", "Closed"];

const clean = (v, max = 200) =>
  String(v ?? "")
    .trim()
    .slice(0, max);

// ── সাধারণ spam protection: এক IP থেকে ঘণ্টায় সর্বোচ্চ ৫টি ──
const hits = new Map();
function rateLimit(req, res, next) {
  const ip =
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.ip ||
    "unknown";
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const arr = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (arr.length >= 5) {
    return res.status(429).json({
      success: false,
      message: "অনেকবার submit করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    });
  }
  arr.push(now);
  hits.set(ip, arr);
  next();
}

const toId = (id) => {
  try {
    return new ObjectId(id);
  } catch {
    return null;
  }
};

// =============================================
// ✅ PUBLIC — ফর্ম submit (login লাগবে না)
// POST /api/complaints/submit
// =============================================
function publicRouter(getCollection) {
  const router = express.Router();

  router.post("/submit", rateLimit, async (req, res) => {
    try {
      const b = req.body || {};
      const type = clean(b.type, 20);
      const role = clean(b.role, 20);
      const anonymous = b.anonymous === true;
      const message = clean(b.message, 3000);
      const isEmployee = role === "employee";

      if (!TYPES.includes(type))
        return res
          .status(400)
          .json({ success: false, message: "Invalid type" });
      if (!ROLES.includes(role))
        return res
          .status(400)
          .json({ success: false, message: "Invalid role" });
      if (!message)
        return res
          .status(400)
          .json({ success: false, message: "বার্তা লেখা আবশ্যক" });

      const name = anonymous ? "" : clean(b.name, 100);
      const studentId = anonymous || isEmployee ? "" : clean(b.studentId, 50);
      const employeeId =
        anonymous || !isEmployee ? "" : clean(b.employeeId, 50);
      const designation = isEmployee ? clean(b.designation, 100) : "";
      const department = !isEmployee ? clean(b.department, 30) : "";

      if (!anonymous && !name)
        return res.status(400).json({ success: false, message: "নাম আবশ্যক" });
      if (isEmployee && !designation)
        return res.status(400).json({ success: false, message: "পদবি আবশ্যক" });
      if (!isEmployee && !DEPTS.includes(department))
        return res
          .status(400)
          .json({ success: false, message: "ডিপার্টমেন্ট নির্বাচন করুন" });

      const rating = Math.min(Math.max(Number(b.rating) || 0, 0), 5);

      const coll = getCollection("complaints");
      if (!coll)
        return res
          .status(500)
          .json({ success: false, message: "DB not found" });

      const doc = {
        type,
        role,
        name,
        studentId,
        employeeId,
        designation,
        department,
        rating,
        message,
        anonymous,
        status: "New",
        isRead: false,
        managerNote: "",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await coll.insertOne(doc);
      console.log(
        `🔔 New ${type} submitted (${anonymous ? "anonymous" : name})`,
      );
      res.status(201).json({ success: true, id: result.insertedId });
    } catch (error) {
      console.error("❌ Complaint submit error:", error);
      res.status(500).json({ success: false, message: "Server error" });
    }
  });

  return router;
}

// =============================================
// ✅ MANAGER — শুধু manager দেখতে পারবে
// /api/manager/complaints/...
// =============================================
function managerRouter(getCollection, auth) {
  const router = express.Router();

  // ⚠️ Auth ছাড়া খোলা রাখা হবে না — auth না দিলে সব request reject
  router.use(
    auth ||
      ((req, res) =>
        res.status(500).json({
          success: false,
          message: "Manager auth middleware configured নয় (index.js দেখুন)",
        })),
  );

  // GET list
  router.get("/", async (req, res) => {
    try {
      const { type, status } = req.query;
      const coll = getCollection("complaints");
      const query = {};
      if (type && type !== "All") query.type = type;
      if (status && status !== "All") query.status = status;

      const items = await coll
        .find(query)
        .sort({ createdAt: -1 })
        .limit(500)
        .toArray();
      const unread = await coll.countDocuments({ isRead: false });
      const total = await coll.countDocuments({});
      res.json({ success: true, total, unread, items });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // GET unread count (polling/badge এর জন্য হালকা)
  router.get("/unread-count", async (req, res) => {
    try {
      const unread = await getCollection("complaints").countDocuments({
        isRead: false,
      });
      res.json({ success: true, unread });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // PUT mark all read  (/:id এর আগে থাকতে হবে)
  router.put("/mark-all-read", async (req, res) => {
    try {
      const r = await getCollection("complaints").updateMany(
        { isRead: false },
        { $set: { isRead: true, updatedAt: new Date() } },
      );
      res.json({ success: true, modified: r.modifiedCount });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // PUT update (read / status / note)
  router.put("/:id", async (req, res) => {
    try {
      const _id = toId(req.params.id);
      if (!_id)
        return res.status(400).json({ success: false, message: "Bad id" });

      const set = { updatedAt: new Date() };
      if (typeof req.body.isRead === "boolean") set.isRead = req.body.isRead;
      if (req.body.status !== undefined) {
        if (!STATUSES.includes(req.body.status))
          return res
            .status(400)
            .json({ success: false, message: "Bad status" });
        set.status = req.body.status;
        set.isRead = true;
      }
      if (req.body.managerNote !== undefined)
        set.managerNote = clean(req.body.managerNote, 1000);

      const coll = getCollection("complaints");
      const r = await coll.updateOne({ _id }, { $set: set });
      if (r.matchedCount === 0)
        return res.status(404).json({ success: false, message: "Not found" });

      const item = await coll.findOne({ _id });
      res.json({ success: true, item });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // DELETE
  router.delete("/:id", async (req, res) => {
    try {
      const _id = toId(req.params.id);
      if (!_id)
        return res.status(400).json({ success: false, message: "Bad id" });
      const r = await getCollection("complaints").deleteOne({ _id });
      if (r.deletedCount === 0)
        return res.status(404).json({ success: false, message: "Not found" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  return router;
}

module.exports = { publicRouter, managerRouter };
