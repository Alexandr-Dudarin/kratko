import { readFile } from "node:fs/promises";
import pg from "pg";

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) {
  console.error("Для настройки счётчиков укажите DATABASE_URL в .env.local.");
  process.exit(1);
}
const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
try {
  await client.connect();
  await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("Таблица kratko_quota готова. Существующие счётчики сохранены.");
} catch {
  console.error("Не удалось создать таблицу. Проверьте адрес базы, SSL и права на создание таблиц.");
  process.exitCode = 1;
} finally {
  await client.end();
}
