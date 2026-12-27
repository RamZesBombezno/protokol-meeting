import { invalid, LIMIT } from "./meeting.ts";
import { analyze, provider, ModelError, type Runtime } from "./model.ts";

const maxBytes = LIMIT * 6 + 256;
const reply = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const fail = (error: string, status: number) => reply({ error }, status);

// Next.js may normalize 127.0.0.1 to localhost or use an internal upstream URL.
// Compare the browser's exact origin with the public Host, never an arbitrary URL suffix.
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin === null) return true;
  const url = new URL(req.url);
  const host = req.headers.get("host") || url.host;
  const forwarded = req.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const scheme = forwarded === "https" || forwarded === "http" ? forwarded + ":" : url.protocol;
  return origin === scheme + "//" + host;
}

async function readInput(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("empty");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0,
    json = "";
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    bytes += part.value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      throw new RangeError();
    }
    json += decoder.decode(part.value, { stream: true });
  }
  return JSON.parse(json + decoder.decode()) as { text?: unknown } | null;
}

export type Reserve = (limit: number) => Promise<boolean>;
let remaining = { day: "", spent: 0 };
// Local development / single server. Workers can inject an atomic, shared counter.
export const reserveLocal: Reserve = async (limit) => {
  const day = new Date().toISOString().slice(0, 10);
  if (day !== remaining.day) remaining = { day, spent: 0 };
  if (remaining.spent >= limit) return false;
  remaining.spent++;
  return true;
};

export async function handle(
  req: Request,
  env: Runtime,
  reserve: Reserve = reserveLocal,
  send: typeof fetch = fetch,
) {
  const current = provider(env);
  if (req.method === "GET") return reply({ provider: current });
  if (req.method !== "POST") return fail("Этот метод не поддерживается.", 405);
  if (!sameOrigin(req)) return fail("Откройте приложение в отдельной вкладке.", 403);
  if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return fail("Ожидается JSON.", 415);
  if (Number(req.headers.get("content-length")) > maxBytes) return fail("Слишком большой запрос.", 413);
  let input;
  try {
    input = await readInput(req);
  } catch (err) {
    return err instanceof RangeError
      ? fail("Слишком большой запрос.", 413)
      : fail("Не удалось прочитать запрос.", 400);
  }
  if (typeof input?.text !== "string") return fail("Передайте текст встречи.", 400);
  const problem = invalid(input.text);
  if (problem) return fail(problem, input.text.length > LIMIT ? 413 : 400);
  if (current === "local") return fail("Модель не подключена. Доступен локальный просмотр.", 503);
  const limit = Number(env.DAILY_LIMIT || "30");
  if (!Number.isSafeInteger(limit) || limit < 1) return fail("Анализ временно отключён.", 503);
  try {
    if (!(await reserve(limit)))
      return fail("Суточный лимит разборов исчерпан. Попробуйте завтра.", 429);
  } catch {
    return fail("Не удалось проверить доступ к модели. Повторите позже.", 503);
  }
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, 45000);
  req.signal.addEventListener("abort", cancel, { once: true });
  try {
    if (req.signal.aborted) cancel();
    const result = await analyze(input.text.trim(), env, controller.signal, send);
    return reply({ result, provider: current });
  } catch (err) {
    if (controller.signal.aborted)
      return fail("Модель не успела ответить. Попробуйте ещё раз или сократите текст.", 504);
    if (err instanceof ModelError) {
      if (err.status === 429) return fail("Модель перегружена. Повторите через минуту.", 429);
      if (err.status === 402)
        return fail("Для разбора закончились средства на балансе API. Повторите после пополнения.", 503);
      if ([401, 403].includes(err.status))
        return fail("Сервису недоступна модель. Проверьте настройки доступа к API.", 503);
      return fail("Сервис обработки сейчас недоступен. Попробуйте позже.", 502);
    }
    return fail("Не удалось получить проверяемый ответ модели. Повторите разбор.", 502);
  } finally {
    clearTimeout(timeout);
    req.signal.removeEventListener("abort", cancel);
  }
}
