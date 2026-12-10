// scripts/set-manager-password.js
// Usage: node scripts/set-manager-password.js <email> <password>

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${key}`;
}

const [, , emailArg, passwordArg] = process.argv;

if (!emailArg || !passwordArg) {
  console.error(
    "Usage: node scripts/set-manager-password.js <email> <password>",
  );
  process.exit(1);
}

const email = String(emailArg).trim();
const password = String(passwordArg);

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("❌ Invalid email");
  process.exit(1);
}
if (password.length < 8) {
  console.error("❌ Password must be at least 8 characters");
  process.exit(1);
}

// manager.js এখানেই খোঁজে: backend/manager_credentials.json
const outFile = path.join(
  __dirname,
  "..",
  "backend",
  "manager_credentials.json",
);

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(
  outFile,
  JSON.stringify(
    {
      email,
      passwordHash: hashPassword(password),
      updatedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
  { mode: 0o600 },
);

console.log(`✅ Credentials saved to ${outFile}`);
console.log("   ⚠️  manager_credentials.json কে .gitignore এ যোগ করুন!");
