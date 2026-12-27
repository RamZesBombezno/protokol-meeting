import type { Provider, Report } from "../core/meeting";
export type Entry = {
  id: string;
  at: number;
  source: string;
  report: Report;
  done: number[];
  mode: Provider;
};
const storeKey = "protokol.history.v1";
export function historyItems(): Entry[] {
  try {
    const data = JSON.parse(localStorage.getItem(storeKey) ?? "[]");
    return Array.isArray(data)
      ? data
          .filter(
            (e: Entry) =>
              e &&
              e.id &&
              e.at &&
              typeof e.source === "string" &&
              typeof e.report?.title === "string" &&
              Array.isArray(e.report.tasks) &&
              Array.isArray(e.done),
          )
          .slice(0, 12)
      : [];
  } catch {
    return [];
  }
}
export function saveEntries(entries: Entry[]) {
  if (entries.length > 12)
    throw new Error("В истории уже 12 встреч. Удалите одну, чтобы сохранить новую.");
  localStorage.setItem(storeKey, JSON.stringify(entries));
}
