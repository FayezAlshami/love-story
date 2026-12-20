CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  image TEXT,
  featured INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS memory_blocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  memory_id INTEGER NOT NULL,
  sort_order INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('text', 'quote', 'image', 'audio', 'video')),
  by TEXT CHECK (by IN ('fayez', 'hala') OR by IS NULL),
  value TEXT NOT NULL,
  caption TEXT,
  FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('viewer', 'admin')),
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_memory_blocks_memory_id ON memory_blocks(memory_id);
CREATE INDEX IF NOT EXISTS idx_memories_sort_order ON memories(sort_order);
