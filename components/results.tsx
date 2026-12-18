import { useState } from "react";
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  ListChecks,
  LoaderCircle,
  Quote,
  UserRound,
  X,
} from "lucide-react";
import { asText, NO_TASKS, type Meeting } from "@/lib/meeting";
import { Paper } from "./artwork";

type Props = { result: Meeting | null; pending: boolean; cancel: () => void };

export function Results({ result, pending, cancel }: Props) {
  const [done, setDone] = useState<Set<number>>(() => new Set());
  const [copy, setCopy] = useState<"idle" | "ok" | "error">("idle");

  async function copyAll() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(asText(result, done));
      setCopy("ok");
    } catch {
      setCopy("error");
    }
    window.setTimeout(() => setCopy("idle"), 3000);
  }

  function download() {
    if (!result) return;
    const blob = new Blob(["\ufeff", asText(result, done)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Итоги встречи.txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function toggle(index: number) {
    setDone((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <section className="panel results" aria-labelledby="out-title" aria-busy={pending}>
      <div className="bar">
        <h2 id="out-title">
          <ListChecks />
          Результат
        </h2>
        {result && (
          <div className="tools">
            <button className="quiet" onClick={copyAll} aria-label="Скопировать итоги">
              {copy === "ok" ? <Check /> : <Copy />}
              <span>{copy === "ok" ? "Скопировано" : "Копировать"}</span>
            </button>
            <button className="icon" title="Скачать .txt" aria-label="Скачать .txt" onClick={download}>
              <Download />
            </button>
          </div>
        )}
      </div>
      {copy === "error" && (
        <p className="warn" role="alert">
          Браузер запретил копирование. Скачайте итоги как .txt.
        </p>
      )}
      {pending ? (
        <div className="waiting">
          <LoaderCircle className="spin" size={38} />
          <h3>Собираем итоги…</h3>
          <p>Выделяем решения и проверяем задачи.</p>
          <button className="quiet" onClick={cancel}>
            <X />
            Отменить
          </button>
        </div>
      ) : result ? (
        <div className="out">
          <h3>Резюме встречи</h3>
          <p className="summary">{result.summary}</p>
          <h3 className="tasks-title">
            Задачи
            {result.tasks.length > 0 && (
              <span className="badge">
                {done.size ? done.size + " / " : ""}
                {result.tasks.length}
              </span>
            )}
          </h3>
          {!result.tasks.length && <p className="none">{NO_TASKS}</p>}
          <ul className="tasks">
            {result.tasks.map(({ action, owner, deadline, quote }, index) => (
              <li key={index}>
                <div className="task">
                  <label>
                    <input type="checkbox" checked={done.has(index)} onChange={() => toggle(index)} />
                    <span className="box">
                      <Check size={14} strokeWidth={3} />
                    </span>
                    <span className="action">{action}</span>
                  </label>
                  <div className="details">
                    {owner && (
                      <span>
                        <UserRound />
                        {owner}
                      </span>
                    )}
                    {deadline && (
                      <span>
                        <CalendarDays />
                        {deadline}
                      </span>
                    )}
                    <details>
                      <summary title="Показать фразу из встречи">
                        <Quote />
                        Цитата
                      </summary>
                      <blockquote>{quote}</blockquote>
                    </details>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="empty">
          <Paper />
          <h3>Здесь появятся итоги</h3>
          <p>
            Добавьте текст встречи и нажмите
            <br />
            «Подвести итоги»
          </p>
        </div>
      )}
    </section>
  );
}
