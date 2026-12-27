// Limited, deterministic preview. It never impersonates the language model.
import { examples, type Report, type Task } from "./meeting.ts";

const singles: Record<string, string> = {
  подготовит: "Подготовить",
  подготовлю: "Подготовить",
  проверит: "Проверить",
  проверю: "Проверить",
  пришлёт: "Прислать",
  пришлет: "Прислать",
  пришлю: "Прислать",
  забронирует: "Забронировать",
  забронирую: "Забронировать",
  сделает: "Сделать",
  сделаю: "Сделать",
  согласует: "Согласовать",
  согласую: "Согласовать",
  отправит: "Отправить",
  отправлю: "Отправить",
  обновит: "Обновить",
  обновлю: "Обновить",
  соберёт: "Собрать",
  соберет: "Собрать",
  соберу: "Собрать",
  напишет: "Написать",
  напишу: "Написать",
  добавит: "Добавить",
  добавлю: "Добавить",
  позвонит: "Позвонить",
  позвоню: "Позвонить",
  обсудит: "Обсудить",
  обсужу: "Обсудить",
  исправит: "Исправить",
  исправлю: "Исправить",
  покажет: "Показать",
  покажу: "Показать",
  свяжется: "Связаться",
  свяжусь: "Связаться",
};
const date =
  /(?:^|\s)((?:(?:до|к|в|во|на|не позднее)\s+)?(?:(?:это[йгмуо]+|следующ[а-я]+)\s+)?(?:понедельник[ау]?|вторник[ау]?|сред[ыуе]|четверг[ау]?|пятниц[ыуе]|суббот[ыуе]|воскресень[яюе]|сегодня|завтра|послезавтра|\d{1,2}\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)|\d\d\.\d\d(?:\.\d{4})?)(?:\s+(?:к|до|в)\s+\d{1,2}:\d\d)?)$/iu;
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export function localReport(source: string): Report {
  const tasks: Task[] = [],
    notes: string[] = [];
  for (const line of source.trim().split(/\r?\n/)) {
    const speaker = line.trim().match(/^([А-ЯЁA-Z][\p{L}-]*(?:\s+[А-ЯЁA-Z][\p{L}-]*)?):\s*/u);
    const body = line.trim().slice(speaker?.[0].length ?? 0);
    for (const sentence of body.split(/(?<=[.!?])\s+/)) {
      if (!sentence || sentence.endsWith("?")) continue;
      let assigned = false;
      for (const part of sentence.split(/[,;]\s+| и (?=[А-ЯЁ][а-яё]+ )/u)) {
        const clause = part.replace(/[.!]+$/, "").trim();
        if (/(^|\s)(не|может|возможно|если|отменили|пока)(\s|$)/iu.test(clause)) continue;
        const named = clause.match(/^([А-ЯЁA-Z][\p{L}-]*)\s+([а-яё]+)\s+(.+)$/u);
        const open = clause.match(
          /^(?:ещ[её] )?(?:нужно|надо|необходимо|требуется)\s+(.+?(?:ть|ти|ться)\s+.+)$/iu,
        );
        const verb = named && singles[named[2]];
        if (!open && !verb) continue;
        const phrase = open ? upper(open[1]) : verb + " " + named![3];
        const due = phrase.match(date)?.[1] ?? null;
        const person = named?.[1];
        const owner =
          open || !person
            ? null
            : person === "Я"
              ? (speaker?.[1] ?? null)
              : /^(Он|Она|Кто|Команда|Завтра|Сегодня|Вчера|Потом|Утром)$/u.test(person)
                ? null
                : person;
        const action = due ? phrase.slice(0, -due.length).trim() : phrase;
        const quote =
          source.includes(sentence) && clause.startsWith("Я ") && speaker ? line.trim() : clause;
        if (!action || tasks.some((t) => t.quote === quote && t.action === action) || tasks.length >= 30)
          continue;
        tasks.push({ action, owner, due, quote });
        assigned = true;
      }
      if (
        !assigned &&
        notes.length < 3 &&
        !/^(?:всем привет|привет|спасибо|новых задач нет)/iu.test(sentence)
      )
        notes.push(sentence);
    }
  }
  const summary = (
    notes.join(" ") ||
    tasks
      .map((t) => t.quote)
      .slice(0, 2)
      .join(". ") ||
    source.trim()
  ).slice(0, 750);
  const title = examples.find((e) => e.text === source)?.title || "Итоги встречи";
  return { title: title || "Итоги встречи", summary, tasks };
}
