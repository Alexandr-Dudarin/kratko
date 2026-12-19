import { createHmac } from "node:crypto";
import { Pool } from "pg";
import { ServiceError } from "./service-error";

let pool: Pool | undefined;
const local = new Map<string, number>();

export function limits(visitor: string, now: Date) {
  const utc = now.toISOString();
  const day = utc.slice(0, 10);
  const minute = utc.slice(0, 16);
  return [
    { bucket: "all", max: 100, error: "Лимит этой демонстрации исчерпан. Свяжитесь с владельцем приложения." },
    { bucket: "day:" + day, max: 50, error: "Общий лимит на сегодня исчерпан. Попробуйте завтра." },
    {
      bucket: visitor + ":" + day,
      max: 24,
      error: "Достигнут дневной лимит для вашей сети. Попробуйте завтра.",
    },
    {
      bucket: visitor + ":" + minute,
      max: 4,
      error: "Слишком много запросов подряд. Повторите через минуту.",
    },
  ];
}

type Limits = ReturnType<typeof limits>;
type Increment = (statement: string, values: [string, number]) => Promise<number | null>;

// Run inside a single transaction. All instances lock the same counters in the same order.
export async function incrementAll(items: Limits, increment: Increment) {
  for (const { bucket, max, error } of items) {
    const changed = await increment(
      `INSERT INTO kratko_quota (bucket, used) VALUES ($1, 1)
       ON CONFLICT (bucket) DO UPDATE SET used = kratko_quota.used + 1
       WHERE kratko_quota.used < $2`,
      [bucket, max],
    );
    if (changed !== 1) throw new ServiceError(429, error);
  }
}

async function commitReservation(db: Pool, items: Limits) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await incrementAll(items, async (sql, args) => (await client.query(sql, args)).rowCount);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function reserveAttempt(headers: Headers) {
  const url = process.env.DATABASE_URL?.trim();
  if (!url && !process.env.VERCEL && process.env.NODE_ENV !== "production") {
    // No installation of Postgres is needed just to try the app locally.
    const items = limits("dev", new Date());
    for (const item of items) {
      if ((local.get(item.bucket) ?? 0) >= item.max) throw new ServiceError(429, item.error);
    }
    for (const { bucket } of items) local.set(bucket, (local.get(bucket) ?? 0) + 1);
    return;
  }
  const offline = new ServiceError(503, "Не удалось проверить лимит запросов. Попробуйте позже.");
  if (!url) throw offline;
  const ip = process.env.VERCEL === "1" ? headers.get("x-real-ip") : null;
  const visitor = createHmac("sha256", url)
    .update("kratko:" + (ip || "local"))
    .digest("hex");
  try {
    if (!pool) {
      pool = new Pool({
        connectionString: url,
        max: 3,
        connectionTimeoutMillis: 4500,
        idleTimeoutMillis: 10_000,
        statement_timeout: 4500,
        query_timeout: 6000,
      });
      pool.on("error", () => console.error("Quota storage connection interrupted"));
    }
    await commitReservation(pool, limits(visitor, new Date()));
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    throw offline;
  }
}
