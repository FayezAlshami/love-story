import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./connection.js";
import { migrateMediaBlocks } from "./migrations/002-media-blocks.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, "schema.sql");

export function migrate() {
  const schema = fs.readFileSync(schemaPath, "utf8");
  db.exec(schema);
  migrateMediaBlocks();
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  migrate();
  console.log("Database migrated.");
}
