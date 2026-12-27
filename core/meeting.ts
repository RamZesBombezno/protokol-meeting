export type Task = { action: string; owner: string | null; due: string | null; quote: string };
export type Report = { title: string; summary: string; tasks: Task[] };
export type Provider = "openai" | "deepseek" | "local";
export const LIMIT = 30_000;
export const examples = [
  {
    title: "Релиз приложения",
    label: "Короткий созвон",
    color: "#f76b43",
    text: "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.",
  },
  {
    title: "План съёмки",
    label: "Задачи со сроками",
    color: "#8a9eea",
    text: "Саша: Снимаем интервью в студии на Садовой. Начинаем во вторник в десять утра.\nЛена: Я забронирую студию сегодня.\nГлеб: Я пришлю вопросы до понедельника.\nСаша: Ещё нужно проверить звук. А тизер пока отложим.",
  },
  {
    title: "Обзор метрик",
    label: "Без поручений",
    color: "#75b99f",
    text: "Ольга: В этом месяце доля повторных заказов выросла с 18 до 23 процентов.\nНикита: Больше всего заказов пришло из мобильного приложения.\nОльга: Решили сохранить текущий бюджет. Новых задач нет.",
  },
];
export function invalid(text: string) {
  if (!text.trim()) return "Вставьте текст встречи или выберите пример.";
  if (text.length > LIMIT) return "Сократите расшифровку до 30 000 символов.";
  return "";
}

export function asText(report: Report, done: number[], markdown = false) {
  const title = markdown ? "# " : "";
  const h = markdown ? "## " : "";
  return [
    title + report.title,
    h + "Резюме встречи",
    report.summary,
    h + "Задачи",
    report.tasks
      .map((t, i) => {
        const details = [t.owner, t.due].filter(Boolean).join(" · ");
        return (
          (markdown ? "- " : "") +
          (done.includes(i) ? "[x] " : "[ ] ") +
          t.action +
          (details ? " — " + details : "")
        );
      })
      .join("\n") || "На встрече не обсуждали задачи.",
  ].join("\n\n");
}
