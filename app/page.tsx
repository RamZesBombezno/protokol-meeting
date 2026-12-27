"use client";

import { useEffect, useRef, useState } from "react";
import {
  Clipboard,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  History,
  Info,
  CircleHelp,
  X,
  Trash2,
  RotateCcw,
  Plus,
  Bookmark,
  BookmarkCheck,
  Paperclip,
  ShieldCheck,
  LoaderCircle,
  PencilLine,
  ListChecks,
} from "lucide-react";
import { asText, examples, invalid, LIMIT, type Provider, type Report } from "../core/meeting";
import { localReport } from "../core/local";
import { Minutes } from "./minutes";
import { Tape } from "./tape";

import { type Entry, historyItems, saveEntries } from "./history";
type Panel = "about" | "history" | "clear" | "replace" | "new" | "remove" | null;
const count = (n: number) => new Intl.NumberFormat("ru-RU").format(n);
const names = { openai: "OpenAI", deepseek: "DeepSeek", local: "Локальный разбор" };
const description = "Вставьте расшифровку разговора, чтобы получить краткое резюме и список задач.";
const sourceLimit = count(LIMIT);

function viaClipboard(value: string) {
  return navigator.clipboard.writeText(value);
}

export default function Home() {
  const [text, setText] = useState("");
  const [last, setLast] = useState<Entry | null>(null);
  const [editing, setEditing] = useState(true);
  const [mode, setMode] = useState<Provider | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState<Entry[]>([]);
  const [panel, setPanel] = useState<Panel>(null);
  const [item, setItem] = useState("");
  const [replacement, setReplacement] = useState("");
  const [evidence, setEvidence] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const version = useRef(0);
  const saved = !!last && history.some((e) => e.id === last.id);
  const local = mode === "local";
  const empty = !text.trim().length;
  const showReport = !editing && last;
  useEffect(() => {
    const cancel = new AbortController();
    setHistory(historyItems());
    fetch("/api/summary", { signal: cancel.signal, cache: "no-store" })
      .then((r) => r.json() as Promise<{ provider: Provider }>)
      .then((data) => {
        if (!["local", "deepseek", "openai"].includes(data.provider)) throw new Error();
        setMode(data.provider);
      })
      .catch(() => {
        if (!cancel.signal.aborted)
          setError("Сервер недоступен. Проверьте подключение и повторите разбор.");
      });
    return () => {
      cancel.abort();
      controller.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (panel) {
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
      setItem("");
    }
  }, [panel]);
  useEffect(() => {
    if (notice || copied) {
      const id = setTimeout(() => {
        setNotice("");
        setCopied(false);
      }, 3000);
      return () => clearTimeout(id);
    }
  }, [notice, copied]);
  useEffect(() => {
    if (!editing) {
      resultTitle.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [editing]);

  function update(value: string) {
    version.current++;
    setText(value);
    setRetry(false);
    setError("");
    setEvidence(null);
  }
  function put(value: string) {
    update(value);
    setEditing(true);
    setPanel(null);
    requestAnimationFrame(() => {
      field.current?.focus();
      if (field.current) field.current.scrollTop = 0;
    });
  }
  function replace(value: string) {
    if (busy) return;
    if (text.trim() && text !== value && !examples.some((s) => s.text === text)) {
      setReplacement(value);
      setPanel("replace");
    } else put(value);
  }
  async function loadFile(f?: File) {
    if (!f || busy) return;
    const before = version.current;
    setRetry(false);
    if (!/\.txt$/i.test(f.name)) {
      setError("Загрузите текстовый файл .txt в кодировке UTF-8.");
      return;
    }
    if (f.size > LIMIT * 4) {
      setError("Файл слишком большой. Лимит — 30 000 символов.");
      return;
    }
    try {
      const data = new TextDecoder("utf-8", { fatal: true })
        .decode(await f.arrayBuffer())
        .replace(/\r\n?/g, "\n");
      if (before !== version.current) return;
      if (invalid(data)) {
        setError(invalid(data));
        return;
      }
      if (data.includes("\0")) throw new Error();
      replace(data);
    } catch {
      setError("Не удалось прочитать файл. Сохраните его в UTF-8 или вставьте текст вручную.");
    }
  }
  async function paste() {
    const before = version.current;
    try {
      const value = await navigator.clipboard.readText();
      if (version.current !== before) return;
      if (!value.trim()) {
        setError("В буфере обмена нет текста.");
        return;
      }
      replace(value);
    } catch {
      field.current?.focus();
      setError("Нет доступа к буферу. Вставьте текст вручную через Ctrl + V или ⌘ + V.");
    }
  }

  async function run() {
    if (controller.current) return;
    const problem = invalid(text);
    if (problem) {
      setError(problem);
      setRetry(false);
      field.current?.focus();
      return;
    }
    const request = new AbortController();
    controller.current = request;
    version.current++;
    const source = text.trim();
    setError("");
    setRetry(false);
    setBusy(true);
    setEvidence(null);
    const timeout = setTimeout(() => request.abort("timeout"), 52000);
    try {
      let current = mode;
      if (!current) {
        const info = await fetch("/api/summary", { signal: request.signal, cache: "no-store" });
        if (!info.ok) throw new Error();
        current = ((await info.json()) as { provider: Provider }).provider;
        if (!current || !["local", "openai", "deepseek"].includes(current)) throw new Error();
        setMode(current);
        setError("Соединение восстановлено. Проверьте режим и запустите разбор ещё раз.");
        return;
      }
      let report: Report;
      if (current === "local") {
        // Yield to the browser before processing a long transcript.
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        report = localReport(source);
      } else {
        const res = await fetch("/api/summary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: source }),
          signal: request.signal,
        });
        const data = (await res.json()) as { error?: string; result?: Report };
        if (!res.ok) {
          setError(data.error || "Не удалось обработать встречу.");
          setRetry(true);
          return;
        }
        if (!data.result || !Array.isArray(data.result.tasks)) throw new Error();
        report = data.result;
      }
      if (request.signal.aborted) return;
      setLast({ id: crypto.randomUUID(), source, at: Date.now(), mode: current, report, done: [] });
      setEditing(false);
      setCopied(false);
    } catch {
      if (request.signal.reason !== "cancel") {
        setError(
          request.signal.aborted
            ? "Сервер долго не отвечает. Повторите попытку."
            : "Не удалось связаться с сервером. Проверьте подключение и повторите.",
        );
        setRetry(true);
      }
    } finally {
      clearTimeout(timeout);
      controller.current = null;
      setBusy(false);
    }
  }

  function show(entry: Entry) {
    update(entry.source);
    setLast(entry);
    setPanel(null);
    setEditing(false);
    setCopied(false);
    setEvidence(null);
    window.scrollTo(0, 0);
  }
  function reset() {
    setLast(null);
    setEvidence(null);
    put("");
    setCopied(false);
    window.scrollTo(0, 0);
  }
  function writeHistory(next: Entry[]) {
    try {
      saveEntries(next);
      setHistory(next);
      return true;
    } catch (e) {
      setNotice(
        e instanceof Error && e.message.startsWith("В истории")
          ? e.message
          : "Не удалось сохранить историю в браузере.",
      );
      return false;
    }
  }
  function toggleDone(idx: number) {
    if (!last) return;
    const next = {
      ...last,
      done: last.done.includes(idx) ? last.done.filter((i) => i !== idx) : [...last.done, idx],
    };
    if (saved && !writeHistory(historyItems().map((v) => (v.id === next.id ? next : v)))) return;
    setLast(next);
  }
  async function copy() {
    if (!last) return;
    try {
      await viaClipboard(asText(last.report, last.done));
      setCopied(true);
      setNotice("Итоги скопированы");
    } catch {
      setNotice("Буфер обмена недоступен. Скачайте итоги файлом.");
    }
  }
  function download() {
    if (!last) return;
    const url = URL.createObjectURL(
      new Blob([asText(last.report, last.done, true)], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "Протокол-" + new Date(last.at).toISOString().slice(0, 10) + ".md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const actionModal = panel === "clear" || panel === "replace" || panel === "remove" || panel === "new";
  function confirm() {
    if (panel === "remove") {
      if (writeHistory(historyItems().filter((e) => e.id !== item))) setPanel("history");
      else setPanel(null);
    } else if (panel === "replace") {
      const entry = history.find((e) => e.id === item);
      if (entry) show(entry);
      else put(replacement);
    } else if (panel === "clear") put("");
    else reset();
    setItem("");
  }
  return (
    <div className={busy ? "site running" : "site"}>
      <header className="mast">
        <div className="bar">
          <div className="brand">
            <img src="/favicon.svg" width="34" height="34" alt="" />
            Протокол
          </div>
          <nav aria-label="Сервис">
            <button
              disabled={busy}
              onClick={() => {
                setHistory(historyItems());
                setPanel("history");
              }}
            >
              <History />
              История
            </button>
            <span className="divider" />
            <button
              className="iconbtn"
              aria-label="Как это работает"
              title="Как это работает"
              onClick={() => setPanel("about")}
            >
              <CircleHelp />
            </button>
          </nav>
        </div>
      </header>
      <main>
        {!showReport ? (
          <>
            <section className="intro" aria-labelledby="mainTitle">
              <div>
                <h1 id="mainTitle">
                  Итоги встречи<span>.</span>
                </h1>
                <p>{description}</p>
              </div>
              <Tape />
            </section>
            <section
              className={`editor card${drag ? " dropping" : ""}${error ? " warning" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setDrag(true);
              }}
              onDragLeave={(e) => {
                if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
                  setDrag(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                void loadFile(e.dataTransfer.files[0]);
              }}
            >
              <div className="tools">
                <label htmlFor="transcript">
                  <FileText />
                  Расшифровка
                </label>
                <div className="inline">
                  <input
                    ref={file}
                    type="file"
                    accept=".txt,text/plain"
                    hidden
                    onChange={(e) => {
                      void loadFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button type="button" disabled={busy} onClick={() => file.current?.click()}>
                    <Paperclip />
                    Загрузить .txt
                  </button>
                  {!empty && (
                    <button
                      className="iconbtn"
                      aria-label="Очистить текст"
                      title="Очистить текст"
                      disabled={busy}
                      onClick={() => setPanel("clear")}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              </div>
              <div className="inputZone">
                <textarea
                  id="transcript"
                  ref={field}
                  readOnly={busy}
                  value={text}
                  placeholder="Вставьте текст встречи сюда…"
                  spellCheck="false"
                  aria-describedby={error ? "problem" : "count"}
                  aria-invalid={!!error}
                  onChange={(e) => update(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      void run();
                    }
                  }}
                />
                {empty && (
                  <button className="paste" onClick={paste}>
                    <Clipboard />
                    Вставить из буфера
                  </button>
                )}
                {busy && (
                  <div className="busy" role="status">
                    <LoaderCircle className="spin" />
                    Разбираем встречу…
                  </div>
                )}
              </div>
              {error && (
                <div id="problem" role="alert" className="problem">
                  <Info />
                  {error}
                </div>
              )}
              <div className="controls">
                <div className="metrics">
                  <div id="count" className={text.length > LIMIT ? "over" : ""}>
                    {count(text.length)} <span>/ {sourceLimit}</span>
                  </div>
                  {mode && (
                    <button className="mode" onClick={() => setPanel("about")}>
                      {local ? "Демо без ИИ" : names[mode]} <Info />
                    </button>
                  )}
                </div>
                <div className="go">
                  {busy ? (
                    <button className="soft" onClick={() => controller.current?.abort("cancel")}>
                      Отменить
                    </button>
                  ) : (
                    <>
                      {last && last.source === text.trim() && (
                        <button className="back" onClick={() => setEditing(false)}>
                          К итогам
                        </button>
                      )}
                      <button className="primary" onClick={run} title="Ctrl + Enter или ⌘ + Enter">
                        {retry ? <RotateCcw /> : <ListChecks />}
                        {retry ? "Повторить" : "Подвести итоги"}
                      </button>
                    </>
                  )}
                </div>
              </div>
              {drag && (
                <div className="drop">
                  <Paperclip />
                  Отпустите файл .txt
                </div>
              )}
            </section>
            <section className="examples">
              <h2>Попробуйте на примере</h2>
              <div className="choices">
                {examples.map((e) => (
                  <button
                    key={e.title}
                    disabled={busy}
                    className={text === e.text ? "chosen" : ""}
                    onClick={() => {
                      setItem("");
                      replace(e.text);
                    }}
                  >
                    <Tape mini color={e.color} />
                    <span>
                      <b>{e.title}</b>
                      <small>{e.label}</small>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </>
        ) : (
          <section className="report">
            <div className="actions">
              <button onClick={() => put(text)}>
                <PencilLine />К тексту
              </button>
              <button onClick={() => (saved ? reset() : setPanel("new"))}>
                <Plus />
                Новая встреча
              </button>
            </div>
            <h1 ref={resultTitle} tabIndex={-1}>
              {last.report.title}
            </h1>
            <div className="actionRow">
              <button
                className="soft"
                onClick={() => {
                  if (saved) {
                    setPanel("history");
                    return;
                  }
                  if (writeHistory([last, ...historyItems().filter((e) => e.id !== last.id)]))
                    setNotice("Встреча сохранена в этом браузере");
                }}
              >
                {saved ? <BookmarkCheck /> : <Bookmark />}
                {saved ? "В истории" : "Сохранить"}
              </button>
              <button className="soft" onClick={copy}>
                {copied ? <ClipboardCheck /> : <Copy />}
                {copied ? "Скопировано" : "Копировать"}
              </button>
              <button
                className="soft"
                onClick={download}
                aria-label="Скачать в Markdown"
                title="Скачать в Markdown"
              >
                <Download />
                <span className="desktop">Скачать .md</span>
              </button>
            </div>
            {last.mode === "local" && (
              <div className="localnote">
                <Info />
                Демо без ИИ. Поиск по словам может пропустить поручения. Сверьте результат с текстом.
              </div>
            )}
            <Minutes
              entry={last}
              toggleDone={toggleDone}
              evidence={evidence}
              setEvidence={setEvidence}
            />
          </section>
        )}
        <footer>
          <button onClick={() => setPanel("about")}>
            <ShieldCheck />
            {mode
              ? local
                ? "Текст остаётся в браузере"
                : `Обработка в ${names[mode]} · как хранятся данные`
              : "Об обработке данных"}
          </button>
        </footer>
      </main>
      <dialog
        ref={dialog}
        aria-labelledby="modal-heading"
        onCancel={() => setPanel(null)}
        onClose={() => {
          if (!dialog.current?.open) setPanel(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setPanel(null);
        }}
      >
        <div className="modal">
          <button
            className="iconbtn close"
            aria-label="Закрыть"
            onClick={() => {
              setPanel(null);
              setItem("");
            }}
          >
            <X />
          </button>
          <h2 id="modal-heading">
            {
              {
                history: "История встреч",
                about: "Как это работает",
                replace: "Заменить текст?",
                clear: "Очистить текст?",
                remove: "Удалить из истории?",
                new: "Начать новую встречу?",
              }[panel ?? "about"]
            }
          </h2>
          {panel === "about" && (
            <>
              <p>
                Вставьте расшифровку или перетащите файл .txt в UTF-8. Лимит — 30 000 символов. Для
                быстрого запуска нажмите Ctrl + Enter или ⌘ + Enter.
              </p>
              <p>
                {local
                  ? "Сейчас работает демо без ИИ. Текст разбирается в браузере по простым правилам. Попробуйте явные поручения вроде «Аня проверит макет завтра»."
                  : mode
                    ? `При запуске сервер передаёт текст в ${names[mode]}. Само приложение не хранит текст на сервере. Не загружайте конфиденциальную информацию.`
                    : "Приложение проверяет режим работы сервера."}
              </p>
              <p>
                Нажмите на кавычки у задачи для сверки с источником. Сохранённые вручную встречи доступны
                только в этом браузере. Их можно удалить из истории.
              </p>
            </>
          )}
          {panel === "history" && (
            <>
              <p>
                {history.length
                  ? "Хранятся только в этом браузере."
                  : "Здесь появятся встречи, которые вы сохраните после разбора. История доступна только в этом браузере."}
              </p>
              {history.map((e) => (
                <div key={e.id} className="historyItem">
                  <button
                    onClick={() => {
                      if (text.trim() && text.trim() !== e.source && (!saved || editing)) {
                        setItem(e.id);
                        setPanel("replace");
                      } else show(e);
                    }}
                  >
                    <b>{e.report.title}</b>
                    <small>
                      {new Date(e.at).toLocaleString("ru-RU", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </small>
                  </button>
                  <button
                    className="iconbtn"
                    aria-label={"Удалить " + e.report.title}
                    onClick={() => {
                      setItem(e.id);
                      setPanel("remove");
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
          {actionModal && (
            <>
              <p>
                {panel === "remove"
                  ? "Сохранённая копия будет удалена из браузера."
                  : "Несохранённые изменения будут потеряны."}
              </p>
              <div className="actions">
                <button
                  onClick={() => {
                    setItem("");
                    setPanel(panel === "remove" ? "history" : null);
                  }}
                >
                  Отмена
                </button>
                <button className="primary" onClick={confirm}>
                  {panel === "remove"
                    ? "Удалить"
                    : panel === "replace"
                      ? "Заменить"
                      : panel === "new"
                        ? "Начать"
                        : "Очистить"}
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
      <div role="status" className={notice ? "notice open" : "notice"}>
        {notice}
      </div>
    </div>
  );
}
