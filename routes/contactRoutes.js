// backend/routes/contactRoutes.js
module.exports = function contactRoutes(
  router,
  auth,
  getCollection,
  toObjectId,
) {
  const coll = () => getCollection("contact_messages");
  const safe = (fn) => (req, res) =>
    fn(req, res).catch((e) => {
      console.error("contacts:", e.message);
      res.status(500).json({ message: "Server error" });
    });
  const clean = (v) =>
    String(v || "")
      .trim()
      .slice(0, 200);

  // Public: ওয়েবসাইটের ফর্ম
  router.post(
    "/contacts",
    safe(async (req, res) => {
      const name = clean(req.body?.name);
      const email = clean(req.body?.email);
      const phone = clean(req.body?.phone);
      if (!name || !email || !phone)
        return res
          .status(400)
          .json({ message: "নাম, ইমেইল ও মোবাইল নম্বর দিন" });
      await coll().insertOne({
        name,
        email,
        phone,
        status: "new",
        submittedAt: new Date(), // সময় সার্ভার থেকে নেওয়া হয়
      });
      res.status(201).json({ ok: true });
    }),
  );

  router.get(
    "/contacts",
    auth,
    safe(async (req, res) => {
      const items = await coll()
        .find({})
        .sort({ submittedAt: -1 })
        .limit(500)
        .toArray();
      res.json({ items });
    }),
  );

  router.patch(
    "/contacts/:id",
    auth,
    safe(async (req, res) => {
      const _id = toObjectId(req.params.id);
      const status = req.body?.status;
      if (!_id || !["new", "contacted"].includes(status))
        return res.status(400).json({ message: "সঠিক নয়" });
      await coll().updateOne({ _id }, { $set: { status } });
      res.json({ ok: true });
    }),
  );

  router.delete(
    "/contacts/:id",
    auth,
    safe(async (req, res) => {
      const _id = toObjectId(req.params.id);
      if (_id) await coll().deleteOne({ _id });
      res.json({ ok: true });
    }),
  );
};
