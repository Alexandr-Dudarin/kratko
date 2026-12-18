import { checkTranscript, LIMIT } from "@/lib/meeting";
import { summarize } from "@/lib/model";
import { reserveAttempt } from "@/lib/rate-limit";
import { ServiceError } from "@/lib/service-error";

export const maxDuration = 60;
const MAX_BYTES = LIMIT * 6 + 1024; // JSON can encode one UTF-16 code unit as \uXXXX.

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function readText(request: Request) {
  const tooLarge = new ServiceError(413, "Слишком большой запрос. Сократите текст встречи.");
  if (Number(request.headers.get("content-length")) > MAX_BYTES) throw tooLarge;
  const reader = request.body?.getReader();
  if (!reader) throw new ServiceError(400, "Не передан текст встречи.");
  const decoder = new TextDecoder();
  let body = "";
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw tooLarge;
    }
    body += decoder.decode(value, { stream: true });
  }
  try {
    const data = JSON.parse(body + decoder.decode());
    if (typeof data?.text !== "string") throw new Error();
    return data.text as string;
  } catch {
    throw new ServiceError(400, "Нужен JSON с текстом встречи.");
  }
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return json({ error: "Запустите обработку со страницы приложения." }, 403);
  }
  if (request.headers.get("content-type")?.split(";", 1)[0].trim() !== "application/json") {
    return json({ error: "Ожидается запрос в формате JSON." }, 415);
  }
  const timeout = AbortSignal.timeout(45_000);
  try {
    const text = await readText(request);
    const error = checkTranscript(text);
    if (error) return json({ error }, text.length > LIMIT ? 413 : 400);

    if (process.env.AI_ENABLED?.trim() && process.env.AI_ENABLED.trim() !== "true") {
      return json({ error: "Обработка встреч временно отключена." }, 503);
    }
    if (!process.env.OPENAI_API_KEY?.trim()) {
      return json({ error: "Модель пока не подключена. Проверьте настройки доступа на сервере." }, 503);
    }
    const signal = AbortSignal.any([request.signal, timeout]);
    signal.throwIfAborted();
    await reserveAttempt(request.headers);
    signal.throwIfAborted();
    return json(await summarize(text.trim(), signal));
  } catch (error) {
    if (error instanceof ServiceError) return json({ error: error.message }, error.status);
    if (timeout.aborted)
      return json({ error: "Обработка заняла слишком много времени. Повторите запрос." }, 504);
    return json({ error: "Не удалось связаться с сервисом. Попробуйте ещё раз." }, 502);
  }
}
