import { db } from "../db/connection.js";

const PUBLIC_KEYS = [
  "names",
  "projectBrand",
  "storyStart",
  "introKicker",
  "introLines",
  "music",
  "passwordHint",
  "passwordPlaceholder",
];

export function getSetting(key, fallback = null) {
  const row = db.prepare("SELECT value FROM site_settings WHERE key = ?").get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

export function setSettingValue(key, value) {
  db.prepare(
    "INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, JSON.stringify(value));
}

export function getPublicConfig() {
  const config = {};
  for (const key of PUBLIC_KEYS) {
    config[key] = getSetting(key, key === "passwordHint" ? "" : null);
  }
  return config;
}

export function getAuthHashes() {
  return {
    viewerPasswordHash: getSetting("viewerPasswordHash"),
    adminPasswordHash: getSetting("adminPasswordHash"),
  };
}

export function mapMemoryRow(row, blocks) {
  return {
    id: row.id,
    date: row.date,
    title: row.title,
    image: row.image,
    featured: Boolean(row.featured),
    content: blocks.map((block) => ({
      type: block.type,
      ...(block.by ? { by: block.by } : {}),
      value: block.value,
      ...(block.caption ? { caption: block.caption } : {}),
    })),
  };
}

const BLOCK_TYPES = new Set(["text", "quote", "image", "audio", "video"]);

export function replaceMemoryBlocks(memoryId, content) {
  db.prepare("DELETE FROM memory_blocks WHERE memory_id = ?").run(memoryId);
  const insertBlock = db.prepare(`
    INSERT INTO memory_blocks (memory_id, sort_order, type, by, value, caption)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  content.forEach((block, index) => {
    if (!BLOCK_TYPES.has(block.type)) {
      throw new Error(`Invalid block type: ${block.type}`);
    }
    insertBlock.run(
      memoryId,
      index + 1,
      block.type,
      block.by ?? null,
      block.value,
      block.caption ?? null,
    );
  });
}

export function getAllMemories() {
  const memories = db
    .prepare("SELECT * FROM memories ORDER BY sort_order ASC, id ASC")
    .all();
  const blocks = db
    .prepare(
      "SELECT * FROM memory_blocks ORDER BY memory_id ASC, sort_order ASC, id ASC",
    )
    .all();

  const blocksByMemory = new Map();
  for (const block of blocks) {
    if (!blocksByMemory.has(block.memory_id)) {
      blocksByMemory.set(block.memory_id, []);
    }
    blocksByMemory.get(block.memory_id).push(block);
  }

  return memories.map((memory) =>
    mapMemoryRow(memory, blocksByMemory.get(memory.id) || []),
  );
}

export function getMemoryById(id) {
  const memory = db.prepare("SELECT * FROM memories WHERE id = ?").get(id);
  if (!memory) return null;
  const blocks = db
    .prepare(
      "SELECT * FROM memory_blocks WHERE memory_id = ? ORDER BY sort_order ASC, id ASC",
    )
    .all(id);
  return mapMemoryRow(memory, blocks);
}

export function reorderMemories(ids) {
  const update = db.prepare(
    "UPDATE memories SET sort_order = ?, updated_at = datetime('now') WHERE id = ?",
  );
  const tx = db.transaction(() => {
    ids.forEach((id, index) => update.run(index + 1, id));
  });
  tx();
}
