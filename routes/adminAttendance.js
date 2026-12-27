const express = require("express");

module.exports = (getCollection) => {
  const router = express.Router();
  const coll = () => getCollection("employee_attendance");

  // ঢাকার সময়
  const now = () => {
    const bd = new Date(Date.now() + 6 * 3600000);
    const h = bd.getUTCHours();
    const m = String(bd.getUTCMinutes()).padStart(2, "0");
    return {
      date: bd.toISOString().slice(0, 10),
      time: `${String(h % 12 || 12).padStart(2, "0")}:${m} ${h < 12 ? "AM" : "PM"}`,
    };
  };

  const handle = (fn) => async (req, res) => {
    try {
      const email = String(req.body?.email || req.query.email || "")
        .trim()
        .toLowerCase();
      if (!email)
        return res.status(400).json({ message: "এডমিন ইমেইল পাওয়া যায়নি" });
      await fn(req, res, { employeeDbId: `admin:${email}`, date: now().date });
    } catch (e) {
      console.error("Admin attendance:", e.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  };

  router.get(
    "/today",
    handle(async (req, res, key) => {
      res.json({ attendance: await coll().findOne(key) });
    }),
  );

  router.post(
    "/check-in",
    handle(async (req, res, key) => {
      const { name, department } = req.body;
      await coll().updateOne(
        key,
        {
          $setOnInsert: {
            name: `${name || "Admin"} (Admin)`,
            department: department || "",
            checkIn: now().time,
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
      res.json({ attendance: await coll().findOne(key) });
    }),
  );

  router.post(
    "/check-out",
    handle(async (req, res, key) => {
      const rec = await coll().findOne(key);
      if (!rec || rec.checkOut)
        return res.status(400).json({ message: "Check-out করা যাবে না" });
      const hours =
        Math.round((Date.now() - new Date(rec.checkInISO)) / 36000) / 100;
      await coll().updateOne(
        { _id: rec._id },
        {
          $set: {
            checkOut: now().time,
            checkOutISO: new Date().toISOString(),
            workingHours: hours || 0,
            updatedAt: new Date(),
          },
        },
      );
      res.json({ attendance: await coll().findOne(key) });
    }),
  );

  return router;
};
