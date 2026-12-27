import { Check, UserRound, CalendarDays, Quote } from "lucide-react";
import type { Entry } from "./history";

type MinutesProps = {
  entry: Entry;
  toggleDone: (index: number) => void;
  evidence: number | null;
  setEvidence: (index: number | null) => void;
};
export function Minutes({ entry: last, toggleDone, evidence, setEvidence }: MinutesProps) {
  return (
    <>
      <div className="card paper">
        <div className="overview">
          <h2>Резюме встречи</h2>
          <p>{last.report.summary}</p>
        </div>
        <div className="tasksTitle">
          <h2>Задачи</h2>
          {!!last.report.tasks.length && (
            <span>
              {last.done.length} из {last.report.tasks.length} выполнено
            </span>
          )}
        </div>
        {last.report.tasks.length ? (
          <ul>
            {last.report.tasks.map((task, i) => {
              const done = last.done.includes(i);
              return (
                <li key={i} className={done ? "done" : ""}>
                  <div className="task">
                    <button
                      className="check"
                      role="checkbox"
                      aria-label={task.action}
                      aria-checked={done}
                      onClick={() => toggleDone(i)}
                    >
                      {done && <Check />}
                    </button>
                    <div className="taskbody">
                      <strong>{task.action}</strong>
                      {(task.owner || task.due) && (
                        <div className="fields">
                          {task.owner && (
                            <span>
                              <UserRound />
                              {task.owner}
                            </span>
                          )}
                          {task.due && (
                            <span>
                              <CalendarDays />
                              {task.due}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <button
                      className="source"
                      aria-label={`Цитата для задачи ${i + 1}`}
                      aria-expanded={evidence === i}
                      onClick={() => setEvidence(i === evidence ? null : i)}
                    >
                      <Quote />
                      <span className="desktop">Цитата</span>
                    </button>
                  </div>
                  {evidence === i && <blockquote>{task.quote}</blockquote>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="noTasks">
            {last.mode === "local"
              ? "Явных поручений в тексте не найдено."
              : "На встрече не обсуждали задачи."}
          </p>
        )}
      </div>
      <details className="original">
        <summary>Исходная расшифровка</summary>
        <p>{last.source}</p>
      </details>
    </>
  );
}
