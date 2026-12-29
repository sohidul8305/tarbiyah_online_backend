// backend/routes/contact.js
const express = require("express");
const { ObjectId } = require("mongodb");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATUSES = ["new", "read", "replied", "archived"];
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

module.exports = (getCollection) => {
  const router = express.Router();
  const coll = () => getCollection("contacts");

  // ম্যানেজার যাচাই: আপনার বিদ্যমান /api/manager/auth/me দিয়েই token পরীক্ষা হয়
  const SELF =
    process.env.INTERNAL_API_URL ||
    `http://127.0.0.1:${process.env.PORT || 5000}`;

  const managerOnly = async (req, res, next) => {
    const authorization = req.headers.authorization;
    if (!authorization)
      return res.status(401).json({ message: "আবার লগইন করুন" });
    try {
      const check = await fetch(`${SELF}/api/manager/auth/me`, {
        headers: { Authorization: authorization },
      });
      if (check.ok) return next();
      return res.status(401).json({ message: "আবার লগইন করুন" });
    } catch (err) {
      console.error("Contact auth check error:", err.message);
      return res.status(503).json({ message: "লগইন যাচাই করা যাচ্ছে না" });
    }
  };

  const wrap = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error("Contact error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  };

  // ---------- PUBLIC: ফর্ম জমা ----------
  router.post(
    "/contact",
    wrap(async (req, res) => {
      const body = req.body || {};
      // bot ধরার লুকানো ঘর: মানুষ এটা পূরণ করে না
      if (body.website) return res.status(201).json({ success: true });

      const name = text(body.name, 100);
      const email = text(body.email, 150).toLowerCase();
      const phone = text(body.phone, 30);

      if (!EMAIL_RE.test(email))
        return res.status(400).json({ message: "সঠিক ইমেইল দিন" });
      if (phone.replace(/\D/g, "").length < 10)
        return res.status(400).json({ message: "সঠিক মোবাইল নম্বর দিন" });

      // একই ব্যক্তি ১ মিনিটের মধ্যে বারবার চাপলে আবার save হবে না
      const recent = await coll().findOne({
        email,
        phone,
        createdAt: { $gt: new Date(Date.now() - 60000) },
      });
      if (!recent) {
        await coll().insertOne({
          name,
          email,
          phone,
          subject: text(body.subject, 150) || "Website Contact Form",
          message: text(body.message, 3000),
          status: "new",
          createdAt: new Date(),
        });
      }
      res.status(201).json({ success: true });
    }),
  );

  // ---------- MANAGER: লিস্ট ----------
  router.get(
    "/manager/contacts",
    managerOnly,
    wrap(async (req, res) => {
      const contacts = await coll()
        .find({})
        .sort({ createdAt: -1 })
        .limit(500)
        .toArray();
      res.json({ contacts });
    }),
  );

  // ---------- MANAGER: status বদল ----------
  router.patch(
    "/manager/contacts/:id",
    managerOnly,
    wrap(async (req, res) => {
      const { id } = req.params;
      const status = req.body?.status;
      if (!ObjectId.isValid(id) || !STATUSES.includes(status))
        return res.status(400).json({ message: "সঠিক নয়" });
      const result = await coll().updateOne(
        { _id: new ObjectId(id) },
        { $set: { status, updatedAt: new Date() } },
      );
      if (!result.matchedCount)
        return res.status(404).json({ message: "পাওয়া যায়নি" });
      res.json({ success: true });
    }),
  );

  // ---------- MANAGER: ডিলিট ----------
  router.delete(
    "/manager/contacts/:id",
    managerOnly,
    wrap(async (req, res) => {
      const { id } = req.params;
      if (!ObjectId.isValid(id))
        return res.status(400).json({ message: "ভুল আইডি" });
      await coll().deleteOne({ _id: new ObjectId(id) });
      res.json({ success: true });
    }),
  );

  return router;
};
