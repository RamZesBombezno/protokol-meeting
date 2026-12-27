import test from "node:test";
import assert from "node:assert/strict";
import { examples, asText, invalid, LIMIT } from "../core/meeting.ts";
import { parseReport } from "../core/validate.ts";
import { localReport } from "../core/local.ts";
test("The client rejects whitespace and oversized input before contacting the server", () => {
  assert.ok(invalid("\n \t\u00a0"));
  assert.ok(invalid("а".repeat(LIMIT + 1)));
  assert.equal(invalid("а".repeat(LIMIT)), "");
});
test("Friday is a release date, not a due date for either person", () => {
  const text = examples[0].text;
  const report = localReport(text);
  assert.match(report.summary, /пятницу/);
  assert.deepEqual(
    report.tasks.map((t) => [t.action, t.owner, t.due]),
    [
      ["Подготовить макет", "Аня", null],
      ["Проверить форму", "Борис", null],
    ],
  );
  assert.deepEqual(parseReport(report, text), report);
});
test("One named task with a relative date, another with no owner", () => {
  const r = localReport(examples[1].text);
  assert.deepEqual(
    r.tasks.map((t) => [t.owner, t.due]),
    [
      ["Лена", "сегодня"],
      ["Глеб", "до понедельника"],
      [null, null],
    ],
  );
  assert.ok(r.tasks.every((t) => examples[1].text.includes(t.quote)));
});
test("No tasks, even in the exported meeting", () => {
  const r = localReport(examples[2].text);
  assert.equal(r.tasks.length, 0);
  assert.match(asText(r, []), /не обсуждали задачи/);
});
test("Explicit suppression and questions are not instructions in preview", () => {
  assert.deepEqual(localReport("Аня не подготовит макет. Борис проверит форму?").tasks, []);
});
test("Reject incorrect citations and discard unsupported owners or dates", () => {
  const source = examples[0].text;
  const r = localReport(source);
  r.tasks[0].owner = "Иван";
  r.tasks[0].due = "в пятницу";
  const parsed = parseReport(r, source);
  assert.equal(parsed.tasks[0].owner, null);
  assert.equal(parsed.tasks[0].due, null);
  r.tasks[0].quote = "Иван обязательно придёт.";
  assert.throws(() => parseReport(r, source));
});
test("Unexpected schema, empty actions, extra duplicates", () => {
  const text = examples[0].text;
  const r = localReport(text);
  assert.throws(() => parseReport({ tasks: [], title: 3 }, text));
  assert.throws(() => parseReport({ ...r, tasks: {} }, text));
  assert.throws(() => parseReport({ ...r, tasks: [{ ...r.tasks[0], action: "  " }] }, text));
  assert.equal(parseReport({ ...r, tasks: [...r.tasks, ...r.tasks] }, text).tasks.length, 2);
});
test("Markdown preserves the checkboxes and deadlines", () => {
  const r = localReport(examples[1].text);
  const md = asText(r, [1], true);
  assert.match(md, /- \[x\] Прислать вопросы — Глеб · до понедельника/);
  assert.match(md, /- \[ \] Проверить звук/);
  assert.doesNotMatch(md, /null|undefined/);
});
test("A piece of a name or date cannot serve as evidence", () => {
  const quote = "Татьяна проверит форму 15 мая";
  const report = localReport(quote);
  report.tasks[0].owner = "Яна";
  report.tasks[0].due = "5 мая";
  const item = parseReport(report, quote).tasks[0];
  assert.equal(item.owner, null);
  assert.equal(item.due, null);
  const punctuated = "Женя (дизайнер) проверит форму 05.05";
  const task = { ...report.tasks[0], owner: "Женя (дизайнер)", due: "05.05", quote: punctuated };
  assert.deepEqual(parseReport({ ...report, tasks: [task] }, punctuated).tasks, [task]);
});
