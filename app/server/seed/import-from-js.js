import bcrypt from "bcryptjs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { db, rootDir } from "../db/connection.js";
import { migrate } from "../db/migrate.js";

function hasData() {
  const memoryCount = db.prepare("SELECT COUNT(*) AS c FROM memories").get().c;
  return memoryCount > 0;
}

function setSetting(key, value) {
  db.prepare(
    "INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, JSON.stringify(value));
}

export async function seedFromJsFiles() {
  migrate();

  if (hasData()) {
    console.log("Database already seeded — skipping import.");
    return { skipped: true };
  }

  const configModule = await import(
    pathToFileURL(path.join(rootDir, "src/config.js")).href
  );
  const memoriesModule = await import(
    pathToFileURL(path.join(rootDir, "src/data/memories.js")).href
  );

  const config = configModule.default || configModule.config;
  const memories = memoriesModule.memories || memoriesModule.default;

  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    throw new Error("ADMIN_PASSWORD is required for first-time seed.");
  }

  const viewerHash = bcrypt.hashSync(String(config.password).trim(), 10);
  const adminHash = bcrypt.hashSync(String(adminPassword).trim(), 10);

  const settings = {
    names: config.names,
    projectBrand: config.projectBrand,
    storyStart: config.storyStart,
    introKicker: config.introKicker,
    introLines: config.introLines,
    music: config.music,
    passwordHint: config.passwordHint ?? "",
    passwordPlaceholder: config.passwordPlaceholder ?? "كلمة السر",
    viewerPasswordHash: viewerHash,
    adminPasswordHash: adminHash,
  };

  const insertMemory = db.prepare(`
    INSERT INTO memories (id, date, title, image, featured, sort_order)
    VALUES (@id, @date, @title, @image, @featured, @sort_order)
  `);

  const insertBlock = db.prepare(`
    INSERT INTO memory_blocks (memory_id, sort_order, type, by, value)
    VALUES (@memory_id, @sort_order, @type, @by, @value)
  `);

  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(settings)) {
      setSetting(key, value);
    }

    memories.forEach((memory, index) => {
      insertMemory.run({
        id: memory.id,
        date: memory.date,
        title: memory.title,
        image: memory.image ?? null,
        featured: memory.featured ? 1 : 0,
        sort_order: index + 1,
      });

      (memory.content || []).forEach((block, blockIndex) => {
        insertBlock.run({
          memory_id: memory.id,
          sort_order: blockIndex + 1,
          type: block.type,
          by: block.by ?? null,
          value: block.value,
        });
      });
    });
  });

  tx();

  console.log(`Seeded ${memories.length} memories and site settings.`);
  return { skipped: false, count: memories.length };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedFromJsFiles()
    .then((result) => {
      console.log(result);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
