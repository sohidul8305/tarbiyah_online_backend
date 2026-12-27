const express = require("express");

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const to12 = (t) => {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

module.exports = (getCollection) => {
  const router = express.Router();
  const coll = () => getCollection("employee_attendance");
  const idOf = (email) =>
    `admin:${String(email || "")
      .trim()
      .toLowerCase()}`;
  const safe = (fn) => (req, res) =>
    fn(req, res).catch((e) => {
      console.error("Admin attendance:", e.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    });

  router.get(
    "/record",
    safe(async (req, res) => {
      const { email, date } = req.query;
      const attendance = await coll().findOne({
        employeeDbId: idOf(email),
        date: String(date),
      });
      res.json({ attendance });
    }),
  );

  router.post(
    "/save",
    safe(async (req, res) => {
      const { email, name, department, date, status, notes } = req.body || {};
      const working = ["Present", "Late"].includes(status);
      const checkIn = working ? String(req.body.checkIn || "") : "";
      const checkOut = working ? String(req.body.checkOut || "") : "";
      const todayBd = new Date(Date.now() + 6 * 3600000)
        .toISOString()
        .slice(0, 10);

      if (!email || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayBd)
        return res.status(400).json({ message: "ইমেইল বা তারিখ সঠিক নয়" });
      if (!["Present", "Late", "Absent", "Leave"].includes(status))
        return res.status(400).json({ message: "অবস্থা সঠিক নয়" });
      if (
        working &&
        (!TIME.test(checkIn) ||
          (checkOut && (!TIME.test(checkOut) || checkOut <= checkIn)))
      )
        return res.status(400).json({ message: "সময় সঠিক নয়" });

      const at = (t) => (t ? new Date(`${date}T${t}:00+06:00`) : null);
      const [a, b] = [at(checkIn), at(checkOut)];

      await coll().updateOne(
        { employeeDbId: idOf(email), date },
        {
          $set: {
            name: `${name || "Admin"} (Admin)`,
            department: department || "",
            status,
            checkIn: to12(checkIn),
            checkOut: to12(checkOut),
            checkInISO: a ? a.toISOString() : null,
            checkOutISO: b ? b.toISOString() : null,
            workingHours: a && b ? Math.round((b - a) / 36000) / 100 : 0,
            notes: String(notes || "")
              .trim()
              .slice(0, 3000),
            updatedAt: new Date(),
          },
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true },
      );
      res.json({ success: true });
    }),
  );

  return router;
};
