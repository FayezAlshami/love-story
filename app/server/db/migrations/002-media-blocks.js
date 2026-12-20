import { db } from "../connection.js";

const MIGRATION_ID = "002-media-blocks";

export function migrateMediaBlocks() {
  const applied = db
    .prepare("SELECT 1 FROM site_settings WHERE key = ?")
    .get(`migration:${MIGRATION_ID}`);

  if (applied) return { skipped: true };

  const columns = db.prepare("PRAGMA table_info(memory_blocks)").all();
  const hasCaption = columns.some((col) => col.name === "caption");

  if (hasCaption) {
    db.prepare(
      "INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING",
    ).run(`migration:${MIGRATION_ID}`, "true");
    return { skipped: true };
  }

  db.exec(`
    CREATE TABLE memory_blocks_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      memory_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('text', 'quote', 'image', 'audio', 'video')),
      by TEXT CHECK (by IN ('fayez', 'hala') OR by IS NULL),
      value TEXT NOT NULL,
      caption TEXT,
      FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE
    );

    INSERT INTO memory_blocks_new (id, memory_id, sort_order, type, by, value, caption)
    SELECT id, memory_id, sort_order, type, by, value, NULL
    FROM memory_blocks;

    DROP TABLE memory_blocks;
    ALTER TABLE memory_blocks_new RENAME TO memory_blocks;

    CREATE INDEX IF NOT EXISTS idx_memory_blocks_memory_id ON memory_blocks(memory_id);
  `);

  db.prepare(
    "INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(`migration:${MIGRATION_ID}`, "true");

  return { skipped: false };
}
