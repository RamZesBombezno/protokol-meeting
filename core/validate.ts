import type { Report, Task } from "./meeting.ts";

function object(item: unknown): item is Record<string, unknown> {
  return !!item && typeof item === "object" && !Array.isArray(item);
}
function stringValue(value: unknown, limit: number) {
  if (typeof value !== "string" || !value.trim() || value.length > limit) throw new Error("schema");
  return value.trim();
}
// Preserve the exact original for highlighting. A hallucinated citation is not evidence.
export function parseReport(data: unknown, source: string): Report {
  if (!object(data) || !Array.isArray(data.tasks) || data.tasks.length > 40) throw new Error("schema");
  const tasks: Task[] = [];
  for (const row of data.tasks) {
    if (!object(row)) throw new Error("schema");
    const action = stringValue(row.action, 340);
    const quote = stringValue(row.quote, 900);
    if (!source.includes(quote)) throw new Error("unverified_quote");
    function supported(v: unknown) {
      if (v === null) return null;
      const s = stringValue(v, 120);
      // "Яна" must not match "Татьяна", and "5 мая" must not match "15 мая".
      const literal = s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const phrase = new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, "iu");
      return phrase.test(quote) ? s : null;
    }
    const owner = supported(row.owner);
    const due = supported(row.due);
    if (!tasks.some((t) => t.action === action && t.owner === owner && t.due === due))
      tasks.push({ action, owner, due, quote });
  }
  return { title: stringValue(data.title, 120), summary: stringValue(data.summary, 2800), tasks };
}
