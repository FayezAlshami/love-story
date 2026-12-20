import bcrypt from "bcryptjs";
import { setSettingValue } from "../db/repository.js";
import { migrate } from "../db/migrate.js";

const viewerPassword = process.argv[2];
const adminPassword = process.argv[3];

if (!viewerPassword || !adminPassword) {
  console.error("Usage: node server/scripts/update-passwords.js <viewer> <admin>");
  process.exit(1);
}

migrate();

setSettingValue("viewerPasswordHash", bcrypt.hashSync(viewerPassword.trim(), 10));
setSettingValue("adminPasswordHash", bcrypt.hashSync(adminPassword.trim(), 10));

console.log("Passwords updated.");
