// backend/routes/dutyRoutes.js — শুধু ম্যানেজার (auth) ব্যবহার করতে পারবে
const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

module.exports = (router, auth, getCollection, toObjectId) => {
  const col = (n) => getCollection(n);
  const safe = (fn) => (req, res) =>
    fn(req, res).catch((e) => {
      console.error("Duty:", e.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    });
  const bdNow = () => new Date(Date.now() + 6 * 3600000);
  // "14:05" বা "02:05 PM" — দুই ফরম্যাটই "14:05" বানায়, ভুল হলে ""
  const to24 = (v) => {
    const s = String(v || "").trim();
    if (TIME.test(s)) return s;
    const m = s.match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i);
    if (!m) return "";
    const h = (Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0);
    return `${String(h).padStart(2, "0")}:${m[2]}`;
  };
  // employeeDbId string বা ObjectId যেভাবেই সেভ থাকুক
  const byEmployee = (id) => ({
    $in: [String(id), toObjectId(String(id))].filter(Boolean),
  });
  const to12 = (t) => {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  };
  const times = (date, checkIn, checkOut) => {
    const at = (t) => (t ? new Date(`${date}T${t}:00+06:00`) : null);
    const [a, b] = [at(checkIn), at(checkOut)];
    return {
      checkIn: to12(checkIn),
      checkOut: to12(checkOut),
      checkInISO: a ? a.toISOString() : null,
      checkOutISO: b ? b.toISOString() : null,
      workingHours: a && b ? Math.round((b - a) / 36000) / 100 : 0,
      updatedAt: new Date(),
    };
  };
  const findEmployee = async (id) => {
    const _id = toObjectId(id);
    return _id ? col("employees").findOne({ _id }) : null;
  };

  router.get(
    "/duty",
    auth,
    safe(async (req, res) => {
      const date = bdNow().toISOString().slice(0, 10);
      const [emps, shifts, attendance] = await Promise.all([
        col("employees")
          .find({ status: { $ne: "Inactive" } })
          .sort({ name: 1 })
          .toArray(),
        col("employee_schedules")
          .find({ endTime: { $exists: true } })
          .toArray(),
        col("employee_attendance").find({ date }).toArray(),
      ]);
      res.json({
        employees: emps.map((e) => ({
          _id: String(e._id),
          name: e.name,
          role: e.department || e.designation || "",
          dutyTitle: e.dutyTitle || "",
        })),
        shifts: shifts.map((s) => ({
          ...s,
          employeeDbId: String(s.employeeDbId),
        })),
        attendance: attendance.map((a) => ({
          ...a,
          employeeDbId: String(a.employeeDbId),
        })),
      });
    }),
  );

  router.put(
    "/duty/schedule/:id",
    auth,
    safe(async (req, res) => {
      const emp = await findEmployee(req.params.id);
      const { shifts, dutyTitle = "" } = req.body || {};
      const valid =
        emp &&
        Array.isArray(shifts) &&
        shifts.every(
          (s) =>
            s &&
            DAYS.includes(s.day) &&
            TIME.test(s.time) &&
            TIME.test(s.endTime) &&
            s.endTime > s.time,
        );
      if (!valid)
        return res
          .status(400)
          .json({ message: "সময় সঠিকভাবে দিন (শেষ সময় শুরুর পরে হবে)" });

      const coll = col("employee_schedules");
      const employeeDbId = String(emp._id);
      const old = await coll
        .find({
          employeeDbId: byEmployee(employeeDbId),
          endTime: { $exists: true },
        })
        .toArray();
      // অপরিবর্তিত শিফট রেখে দিই, যাতে className ইত্যাদি না হারায়
      const key = (s) => `${s.day}|${s.time}|${s.endTime}`;
      const wanted = new Map(shifts.map((s) => [key(s), s]));
      const remove = old
        .filter((s) => !wanted.delete(key(s)))
        .map((s) => s._id);
      // আগে নতুন শিফট রাখি, তারপর পুরনোগুলো মুছি, যাতে error হলে তথ্য না হারায়
      if (wanted.size)
        await coll.insertMany(
          [...wanted.values()].map(({ day, time, endTime }) => ({
            employeeDbId,
            name: emp.name,
            day,
            time,
            endTime,
            className: "Duty",
            createdAt: new Date(),
          })),
        );
      if (remove.length) await coll.deleteMany({ _id: { $in: remove } });
      await col("employees").updateOne(
        { _id: emp._id },
        { $set: { dutyTitle: String(dutyTitle).trim().slice(0, 200) } },
      );
      res.json({ success: true });
    }),
  );

  router.post(
    "/duty/attendance/:id",
    auth,
    safe(async (req, res) => {
      const emp = await findEmployee(req.params.id);
      if (!emp) return res.status(404).json({ message: "স্টাফ পাওয়া যায়নি" });
      const iso = bdNow().toISOString();
      const date = iso.slice(0, 10);
      await col("employee_attendance").updateOne(
        { employeeDbId: String(emp._id), date },
        {
          $setOnInsert: {
            ...times(date, iso.slice(11, 16), ""),
            name: emp.name,
            status: "Present",
            notes: "",
            createdAt: new Date(),
          },
        },
        { upsert: true },
      );
      res.json({ success: true });
    }),
  );

  router.put(
    "/duty/attendance/:id",
    auth,
    safe(async (req, res) => {
      const _id = toObjectId(req.params.id);
      const { checkIn, checkOut = "" } = req.body || {};
      const coll = col("employee_attendance");
      const rec = _id && (await coll.findOne({ _id }));
      if (!rec) return res.status(404).json({ message: "পাওয়া যায়নি" });
      if (
        !TIME.test(checkIn) ||
        (checkOut && (!TIME.test(checkOut) || checkOut <= checkIn))
      )
        return res.status(400).json({ message: "সময় সঠিক নয়" });
      await coll.updateOne(
        { _id },
        { $set: times(rec.date, checkIn, checkOut) },
      );
      res.json({ success: true });
    }),
  );

  router.delete(
    "/duty/attendance/:id",
    auth,
    safe(async (req, res) => {
      const _id = toObjectId(req.params.id);
      if (_id) await col("employee_attendance").deleteOne({ _id });
      res.json({ success: true });
    }),
  );

  // হাজিরা সংশোধন অনুমোদন / বাতিল
  router.patch(
    "/employee-activity/corrections/:id",
    auth,
    safe(async (req, res) => {
      const _id = toObjectId(req.params.id);
      const status = req.body?.status;
      if (!_id || !["Approved", "Rejected"].includes(status))
        return res.status(400).json({ message: "সঠিক নয়" });
      const c = await col("employee_corrections").findOne({ _id });
      if (!c) return res.status(404).json({ message: "পাওয়া যায়নি" });
      if (c.status && c.status !== "Pending")
        return res
          .status(400)
          .json({ message: "আগেই সিদ্ধান্ত নেওয়া হয়েছে" });
      if (status === "Approved") {
        const att = col("employee_attendance");
        const filter = {
          employeeDbId: byEmployee(c.employeeDbId),
          date: c.date,
        };
        const rec = await att.findOne(filter);
        // সংশোধনে যে সময় খালি, সেটার আগের মান থাকবে
        const checkIn = to24(c.checkIn) || to24(rec?.checkIn);
        const checkOut = to24(c.checkOut) || to24(rec?.checkOut);
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(c.date) ||
          !checkIn ||
          (checkOut && checkOut <= checkIn)
        )
          return res
            .status(400)
            .json({ message: "সংশোধনের তারিখ বা সময় সঠিক নয়" });
        const set = {
          ...times(c.date, checkIn, checkOut),
          status: checkIn > "09:30" ? "Late" : "Present",
        };
        if (rec) await att.updateOne({ _id: rec._id }, { $set: set });
        else
          await att.updateOne(
            { employeeDbId: String(c.employeeDbId), date: c.date },
            {
              $set: set,
              $setOnInsert: { name: c.name, notes: "", createdAt: new Date() },
            },
            { upsert: true },
          );
      }
      await col("employee_corrections").updateOne(
        { _id },
        { $set: { status, updatedAt: new Date() } },
      );
      await col("employee_notifications").insertOne({
        employeeDbId: c.employeeDbId,
        text: `হাজিরা সংশোধন: ${status}`,
        read: false,
        createdAt: new Date(),
      });
      res.json({ success: true });
    }),
  );
};
