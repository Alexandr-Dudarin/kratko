"use client";

import { useRef, useState, type FormEvent, type ChangeEvent } from "react";
import {
  AlertCircle,
  FileText,
  FileUp,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
} from "lucide-react";
import { checkTranscript, LIMIT, OVER_LIMIT, type Meeting } from "@/lib/meeting";
import examples from "@/lib/examples.json";
import { ExamplePicker } from "@/components/example-picker";
import { Header } from "@/components/header";
import { Plane } from "@/components/artwork";
import { Results } from "@/components/results";

const number = new Intl.NumberFormat("ru-RU");

export default function Home() {
  const [text, setText] = useState("");
  const [undo, setUndo] = useState("");
  const [result, setResult] = useState<Meeting | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(false);
  const [pending, setPending] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const output = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);

  function edit(value: string) {
    setText(value);
    setResult(null);
    setRetry(false);
    setError(value.length > LIMIT ? OVER_LIMIT : "");
    setUndo("");
  }

  function replace(value: string) {
    if (value !== text) {
      // Keep the user's draft when switching between examples.
      const sample = Object.values(examples).includes(text);
      edit(value);
      if (!text.trim() || sample) setUndo(undo || (value ? "" : text));
      else setUndo(text);
    }
    // Let touch users submit an example or file without opening the keyboard.
    if (value && window.matchMedia("(pointer: coarse)").matches) field.current?.blur();
    else field.current?.focus();
  }

  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const source = input.files?.[0];
    input.value = "";
    if (!source) return;
    setRetry(false);
    if (!/\.txt$/i.test(source.name)) return setError("Выберите текстовый файл .txt в кодировке UTF-8.");
    if (source.size > LIMIT * 4) return setError(OVER_LIMIT);
    try {
      const value = new TextDecoder("utf-8", { fatal: true }).decode(await source.arrayBuffer());
      if (field.current?.value !== text || active.current) return;
      const invalid = checkTranscript(value);
      if (invalid) return setError(invalid);
      replace(value);
    } catch {
      setError("Не удалось прочитать файл. Сохраните его как .txt в UTF-8.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current) return;
    const invalid = checkTranscript(text);
    if (invalid) {
      setError(invalid);
      field.current?.focus();
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    if (window.matchMedia("(pointer: coarse)").matches) field.current?.blur();
    setError("");
    setRetry(false);
    setPending(true);
    setResult(null);
    const timer = window.setTimeout(() => controller.abort("timeout"), 55_000);
    try {
      const response = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted) throw new Error();
      if (!response.ok || !data?.summary || !Array.isArray(data.tasks)) {
        setError(data?.error || "Не удалось получить ответ от сервера. Попробуйте ещё раз.");
        setRetry(true);
        return;
      }
      setResult(data);
      if (window.matchMedia("(max-width: 800px), (max-height: 540px)").matches) {
        window.requestAnimationFrame(() => output.current?.scrollIntoView({ block: "start" }));
      }
    } catch {
      if (controller.signal.reason === "cancel") return;
      setRetry(true);
      setError(
        controller.signal.aborted
          ? "Сервер долго не отвечает. Повторите запрос."
          : "Нет связи с сервером. Проверьте подключение и повторите запрос.",
      );
    } finally {
      clearTimeout(timer);
      active.current = null;
      setPending(false);
    }
  }

  return (
    <>
      <Header />
      <main className="wrap">
        <div className="hero">
          <div>
            <h1>Итоги встречи</h1>
            <p>Превратите текст разговора в краткое резюме и список задач.</p>
          </div>
          <Plane />
        </div>
        <div className="workspace">
          <form className="panel editor" onSubmit={submit} noValidate>
            <div className="bar">
              <h2>
                <label htmlFor="source">
                  <FileText />
                  Текст встречи
                </label>
              </h2>
              <div className="tools editor-tools">
                {text.trim() && (
                  <button
                    type="button"
                    className="quiet clear"
                    aria-label="Очистить"
                    title="Очистить"
                    disabled={pending}
                    onClick={() => replace("")}
                  >
                    <Trash2 />
                    <span>Очистить</span>
                  </button>
                )}
                <ExamplePicker value={text} disabled={pending} onSelect={replace} />
              </div>
            </div>
            <div className={"field" + (error && !retry ? " invalid" : "")}>
              <textarea
                id="source"
                placeholder="Вставьте сюда расшифровку встречи или заметки со звонка…"
                ref={field}
                value={text}
                readOnly={pending}
                spellCheck={false}
                aria-invalid={Boolean(error && !retry)}
                aria-describedby={error ? "error counter" : "counter"}
                onChange={(event) => edit(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    (event.ctrlKey || event.metaKey) &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <div className="meta">
                <input type="file" accept=".txt,text/plain" hidden ref={file} onChange={loadFile} />
                {undo.trim() ? (
                  <button
                    className="quiet"
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      edit(undo);
                      field.current?.focus();
                    }}
                  >
                    <Undo2 />
                    Вернуть текст
                  </button>
                ) : (
                  <button
                    className="quiet"
                    type="button"
                    disabled={pending}
                    onClick={() => file.current?.click()}
                  >
                    <FileUp />
                    Загрузить .txt
                  </button>
                )}
                <span id="counter" className={text.length > LIMIT ? "danger" : ""}>
                  {number.format(text.length)} / {number.format(LIMIT)}
                </span>
              </div>
            </div>
            {error && (
              <div className="warn" role="alert" id="error">
                <AlertCircle size={18} />
                {error}
              </div>
            )}
            <button
              type="submit"
              className="primary"
              disabled={pending}
              aria-keyshortcuts="Control+Enter Meta+Enter"
            >
              {pending ? (
                <>
                  <LoaderCircle className="spin" />
                  Обрабатываем…
                </>
              ) : retry ? (
                <>
                  <RotateCcw />
                  Повторить запрос
                </>
              ) : (
                <>
                  <Sparkles />
                  Подвести итоги
                </>
              )}
            </button>
          </form>
          <div className="result-wrap" ref={output}>
            <Results
              key={result ? "ready" : "empty"}
              result={result}
              pending={pending}
              cancel={() => active.current?.abort("cancel")}
            />
          </div>
        </div>
        <p className="privacy">
          <ShieldCheck size={17} />
          Приложение не сохраняет историю встреч. Текст обрабатывает модель OpenAI.
        </p>
        <div className="sr" role="status">
          {pending ? "Идёт обработка" : result ? "Итоги готовы. " + result.summary : ""}
        </div>
      </main>
    </>
  );
}
