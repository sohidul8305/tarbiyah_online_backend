// ব্যবহার (backend ফোল্ডার থেকে):
// node scripts/createEmployee.js "নাম" email@example.com "পাসওয়ার্ড" "পদ"
require("dotenv").config({
  path: require("path").join(__dirname, "..", ".env"),
});
const bcrypt = require("bcryptjs");
const { connectDB, getCollection, closeDB } = require("../config/db");

(async () => {
  const [name, rawEmail, password, designation] = process.argv.slice(2);
  if (!designation) {
    console.log(
      'ব্যবহার: node scripts/createEmployee.js "নাম" email "পাসওয়ার্ড" "পদ"',
    );
    process.exit(1);
  }
  await connectDB();
  const email = rawEmail.trim().toLowerCase();
  const employees = getCollection("employees");
  if (await employees.findOne({ email })) {
    console.log("এই ইমেইল আগে থেকেই আছে");
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    await employees.insertOne({
      name,
      email,
      designation,
      passwordHash,
      createdAt: new Date(),
    });
    console.log("কর্মী যোগ হয়েছে:", email);
  }
  await closeDB();
})();
