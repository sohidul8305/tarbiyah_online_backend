const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");

module.exports = (getCollection) => {
  const router = express.Router();
  const secret = () => process.env.EMPLOYEE_JWT_SECRET;
  const publicData = (e) => ({
    name: e.name,
    email: e.email,
    designation: e.designation,
  });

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

  router.get("/me", async (req, res) => {
    let payload;
    try {
      const token = (req.headers.authorization || "").replace(
        /^Bearer\s+/i,
        "",
      );
      payload = jwt.verify(token, secret());
      if (payload.type !== "employee") throw new Error("wrong token");
    } catch {
      return res.status(401).json({ message: "আবার লগইন করুন" });
    }
    try {
      const employee = await getCollection("employees").findOne({
        _id: new ObjectId(payload.id),
      });
      if (!employee)
        return res.status(401).json({ message: "অ্যাকাউন্ট পাওয়া যায়নি" });
      res.json({ employee: publicData(employee) });
    } catch (err) {
      console.error("Employee profile error:", err.message);
      res.status(500).json({ message: "সার্ভারে সমস্যা হয়েছে" });
    }
  });

  return router;
};
