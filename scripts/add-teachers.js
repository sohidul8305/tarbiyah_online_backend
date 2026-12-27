// চালান: node add-teachers.js
// নিজের কম্পিউটার থেকেই চলবে, সরাসরি live API তে teacher যোগ করবে
const API = process.env.API_URL || "https://api.tarbiyahonline.com";

const ST = "Senior Teacher",
  JT = "Junior Teacher";
const SF = "Senior Faculty",
  JF = "Junior Faculty";
const QS = "Quran Studies",
  QE = "Quran For Elders";
const DI = "Diploma in Islamic Studies",
  AL = "Allimiyah";

// [Employee ID, Name, Designation, Department, Phone]
const TEACHERS = [
  ["TOMH26001", "Mujahudul Islam", ST, QS, "01571220306"],
  ["TOMH26002", "Abu Noman", ST, QS, "01770462844"],
  ["TOMH26003", "Salman Ahmad", ST, QS, "01304486255"],
  ["TOMH26004", "Ahmad Jaber", JT, QS, "01521799767"],
  ["TOMH26005", "Muntachir Ahmad", JT, QS, "01715703762"],
  ["TOMH26006", "Suraiya Akhtar", JT, QS, "01580438104"],
  ["TOMH26007", "Jubayer Sheikh", JT, QS, ""],
  ["TOME26001", "Jubayer Ahmad", ST, QE, "01736907169"],
  ["TOME26002", "Sumaiya Afrin Mim", JT, QE, "01918853132"],
  ["TOME26003", "Farjana Yasmeen Mitu", ST, QE, "01723836933"],
  ["TOME26004", "Tahira", JT, QE, "01570286780"],
  ["TOME26005", "Noor Muhammad", JT, QE, ""],
  ["TOME26006", "Humaira Afros Tahnia", JT, QE, ""],
  ["TOME26007", "Niyama", JT, QE, ""],
  ["TOME26008", "Maimuna Khandokar", JT, QE, ""],
  ["TOME26009", "Sefa", JT, QE, ""],
  ["TOMD26002", "Dr Zubayer Ahsanul Haque", SF, DI, "01711305846"],
  ["TOMD26003", "Dr ABM Zakariya", SF, DI, "01755628050"],
  ["TOMD26004", "Dr Meer Monjur Mahmud", SF, DI, "01716529735"],
  ["TOMD26005", "Dr Mohammad Ubaidullah", SF, DI, "01727253565"],
  ["TOMD26006", "Dr Abdullah Al Kafi", SF, DI, "01718689760"],
  ["TOMD26007", "Dr Motiul Islam", SF, DI, "01917300290"],
  ["TOMD26008", "Jakariya Masud", SF, DI, "01792651255"],
  ["TOMD26009", "Sarder Al Mahmud", "Faculty", DI, "01883880755"],
  ["TOMD26010", "Sayed Al Amin", JF, DI, "+821072810898"],
  ["TOMD26011", "Emam Hussain", JF, DI, "01956145484"],
  ["TOMA26002", "Marjan Ahmad", ST, AL, "01841413535"],
  ["TOMA26003", "Atiqullah Sahid", JT, AL, "01617078979"],
  ["TOMA26004", "Al Amin", JT, AL, "01608759454"],
  ["TOMA26005", "Jubair Hussain", JT, AL, "01863632429"],
  ["TOMD26012", "Abdul Bari", "Senior Admin & Teacher", DI, "01771704817"],
];

const clean = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const digits = (s) =>
  String(s || "")
    .replace(/\D/g, "")
    .slice(-10);

async function main() {
  const res = await fetch(`${API}/api/teacher-profiles/all`);
  const data = await res.json();
  if (!data.success) throw new Error("teacher list আনা যায়নি");
  const existing = data.profiles || [];
  let added = 0;

  for (const [employeeId, name, designation, department, phone] of TEACHERS) {
    // sheet এ email নেই, তাই অস্থায়ী email
    const email = `${employeeId.toLowerCase()}@noemail.invalid`;
    const found = existing.find(
      (p) =>
        clean(p.email) === email ||
        clean(p.name) === clean(name) ||
        (phone && digits(p.phone) === digits(phone)),
    );
    if (found) {
      console.log(`⏭️  আগে থেকেই আছে: ${name} (${found.name})`);
      continue;
    }

    const save = await fetch(`${API}/api/teacher-profile/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name, designation, department, phone }),
    });
    const result = await save.json().catch(() => ({}));
    if (result.success) {
      added++;
      console.log(`✅ ${name}`);
    } else {
      console.log(`❌ ${name}: ${result.message || save.status}`);
    }
  }
  console.log(`\nশেষ। নতুন যোগ হলো: ${added}`);
}

main().catch((e) => console.log("❌ Error:", e.message));
