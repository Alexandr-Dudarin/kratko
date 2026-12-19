import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { incrementAll, limits } from "../lib/rate-limit";
import { ServiceError } from "../lib/service-error";

test("PostgreSQL: ограничения, откат предыдущих счётчиков и общий предел после смены дня", async () => {
  const db = new PGlite();
  try {
    const sql = await readFile("db/schema.sql", "utf8");
    await db.exec(sql);
    const reserve = (name: string, minute = 0, day = 18) =>
      db.transaction(async (tx) => {
        const now = new Date(Date.UTC(2026, 11, day, 9, minute));
        await incrementAll(
          limits(name, now),
          async (statement, args) => (await tx.query(statement, args)).affectedRows ?? 0,
        );
      });
    const check = (scope: RegExp) => (e: unknown) =>
      e instanceof ServiceError && e.status === 429 && scope.test(e.message);
    const burst = await Promise.allSettled(Array.from({ length: 10 }, () => reserve("a")));
    assert.equal(burst.filter((result) => result.status === "fulfilled").length, 4);
    await assert.rejects(() => reserve("a"), check(/минуту/));
    for (let i = 1; i <= 8; i++) await reserve("a", i);
    await assert.rejects(() => reserve("a", 9), check(/вашей сети/));
    for (let i = 0; i < 12; i++) await reserve("b", i);
    await reserve("c");
    await assert.rejects(() => reserve("d"), check(/Общий/));
    await db.exec(sql);
    for (let i = 0; i < 25; i++) await reserve("visitor" + i, 0, 19);
    await assert.rejects(() => reserve("any", 0, 20), check(/демонстрации/));
    const total = await db.query("SELECT used FROM kratko_quota WHERE bucket='all'");
    assert.deepEqual(total.rows, [{ used: 50 }]);
  } finally {
    await db.close();
  }
});
