// চালান (backend ফোল্ডার থেকে): node scripts/set-teacher-password.js teacher@email.com
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const bcrypt = require("bcryptjs");

const email = (process.argv[2] || "").toLowerCase().trim();
if (!email.includes("@")) {
  console.log(
    "ব্যবহার: node scripts/set-teacher-password.js teacher@email.com",
  );
  process.exit(1);
}

const ENV_FILE = path.join(__dirname, "..", ".env");
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: true,
});

process.stdout.write("নতুন পাসওয়ার্ড (টাইপ করলে দেখা যাবে না): ");
rl._writeToOutput = () => {}; // পাসওয়ার্ড স্ক্রিনে দেখাবে না

rl.question("", (password) => {
  rl.close();
  console.log();
  if (password.length < 8) {
    console.log("❌ কমপক্ষে ৮ অক্ষর দিন");
    process.exit(1);
  }

  const env = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8") : "";
  const lines = env.split(/\r?\n/);
  const at = lines.findIndex((l) => l.startsWith("TEACHER_LOGINS="));
  const current =
    at >= 0
      ? lines[at].slice("TEACHER_LOGINS=".length).replace(/^['"]|['"]$/g, "")
      : "";

  const entries = current
    .split(",")
    .filter((e) => e && e.split(":")[0].toLowerCase() !== email);
  entries.push(`${email}:${bcrypt.hashSync(password, 10)}`);

  const line = `TEACHER_LOGINS='${entries.join(",")}'`;
  if (at >= 0) lines[at] = line;
  else lines.push(line);

  fs.writeFileSync(ENV_FILE, lines.join("\n").replace(/\n*$/, "\n"));
  console.log(`✅ ${email} এর hash .env এ সেভ হয়েছে। সার্ভার রিস্টার্ট দিন।`);
});
