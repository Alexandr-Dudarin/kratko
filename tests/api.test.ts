import { test, afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/summary/route";
import { LIMIT } from "../lib/meeting";
import examples from "../lib/examples.json";
import { summarize } from "../lib/model";
import { ServiceError } from "../lib/service-error";

const EXAMPLE = examples.release;
const original = process.env;
const network = globalThis.fetch;
beforeEach(() => {
  process.env = { ...original, OPENAI_API_KEY: "unit-test-only" };
  for (const name of ["VERCEL", "DATABASE_URL", "OPENAI_MODEL", "AI_ENABLED", "NODE_ENV"])
    delete process.env[name];
  globalThis.fetch = async () => {
    throw new Error("Unmocked network call");
  };
});
afterEach(() => {
  process.env = original;
  globalThis.fetch = network;
});

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/summary", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function completion(payload: unknown) {
  return Response.json({
    status: "completed",
    output: [
      { type: "reasoning" },
      { type: "message", content: [{ type: "output_text", text: JSON.stringify(payload) }] },
    ],
  });
}

test("сервер отклоняет неправильные запросы до обращения к провайдеру", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response();
  };
  for (const [req, status] of [
    [request("broken json"), 400],
    [request({ text: false }), 400],
    [request({ text: " \n " }), 400],
    [request({ text: "x".repeat(LIMIT + 1) }), 413],
    [request({ text: "x".repeat(LIMIT * 7) }), 413],
    [request({ text: EXAMPLE }, { "Content-Type": "text/plain" }), 415],
    [request({ text: EXAMPLE }, { "sec-fetch-site": "cross-site" }), 403],
  ] as const) {
    assert.equal((await POST(req)).status, status);
  }
  assert.equal(calls, 0);
});

test("прямой запрос использует строгую схему и пропускает служебный элемент reasoning", async () => {
  const result = { summary: "Команда обсудила запуск.", tasks: [] };
  let target: Request | undefined;
  globalThis.fetch = async (url, opts) => {
    target = new Request(url, opts);
    return completion(result);
  };
  const response = await POST(request({ text: "  Обсудили запуск.  " }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), result);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.ok(target);
  assert.equal(target.url, "https://api.openai.com/v1/responses");
  assert.equal(target.headers.get("authorization"), "Bearer unit-test-only");
  const body = await target.json();
  assert.equal(body.input, "Обсудили запуск.");
  assert.equal(body.store, false);
  assert.equal(body.text.format.strict, true);
  assert.equal(body.text.format.schema.additionalProperties, false);
  assert.deepEqual(body.text.format.schema.properties.tasks.items.required, [
    "action",
    "owner",
    "deadline",
    "quote",
  ]);
});

test("без ключа возвращается понятная ошибка, результат не подменяется", async () => {
  delete process.env.OPENAI_API_KEY;
  const response = await POST(request({ text: EXAMPLE }));
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /не подключена/);
});

test("сообщение поставщика и секреты не попадают в ответ при ошибках", async () => {
  for (const [upstream, expected] of [
    [401, 503],
    [429, 429],
    [503, 502],
  ]) {
    globalThis.fetch = async () => new Response("secret text", { status: upstream });
    await assert.rejects(
      () => summarize(EXAMPLE, new AbortController().signal),
      (e) =>
        e instanceof ServiceError && e.status === expected && !/secret text|unit-test-only/.test(e.message),
    );
  }
});

test("неполный ответ, отказ и сломанный JSON не превращаются в пустой список", async () => {
  for (const [data, status] of [
    [{ status: "incomplete" }, 502],
    [{ status: "completed", output: [{ type: "message", content: [{ type: "refusal" }] }] }, 422],
    [
      { status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: "{" }] }] },
      502,
    ],
  ] as const) {
    globalThis.fetch = async () => Response.json(data);
    await assert.rejects(
      () => summarize(EXAMPLE, new AbortController().signal),
      (e) => e instanceof ServiceError && e.status === status,
    );
  }
});

test("платёжный лимит OpenAI отличается от минутного ограничения", async () => {
  globalThis.fetch = async () =>
    Response.json(
      {
        error: { code: "api_key_spend_limit_exceeded", message: "provider secret" },
      },
      { status: 429 },
    );
  const response = await POST(request({ text: EXAMPLE }));
  assert.equal(response.status, 503);
  const message = (await response.json()).error;
  assert.match(message, /расходов/);
  assert.doesNotMatch(message, /provider secret/);
});

test("нет вызова модели при отключении AI, отмене или отсутствии БД в production", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response();
  };
  process.env.AI_ENABLED = "false";
  assert.equal((await POST(request({ text: EXAMPLE }))).status, 503);
  process.env.AI_ENABLED = "true";
  const stopped = new AbortController();
  stopped.abort();
  const aborted = new Request(request({ text: EXAMPLE }), { signal: stopped.signal });
  assert.equal((await POST(aborted)).ok, false);
  process.env = { ...process.env, NODE_ENV: "production" };
  const response = await POST(request({ text: EXAMPLE }));
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /проверить лимит/);
  assert.equal(calls, 0);
});
