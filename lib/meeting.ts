export const LIMIT = 20_000;
export const EMPTY = "Вставьте текст встречи или выберите пример.";
export const OVER_LIMIT = "Сократите текст до 20 000 символов. Можно обработать встречу по частям.";
export const NO_TASKS = "На встрече не обсуждали задачи.";

export function checkTranscript(text: string) {
  if (!text.trim()) return EMPTY;
  if (text.length > LIMIT) return OVER_LIMIT;
}

export const EXAMPLE =
  "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";

export type Task = {
  action: string;
  owner: string | null;
  deadline: string | null;
  quote: string;
};
export type Meeting = { summary: string; tasks: Task[] };

export function asText(result: Meeting, done: ReadonlySet<number>) {
  const tasks = result.tasks.map(({ action, owner, deadline }, index) => {
    const person = owner ? owner + " — " : "";
    const date = deadline ? " (срок: " + deadline + ")" : "";
    return (done.has(index) ? "[x] " : "[ ] ") + person + action + date;
  });
  return ["Резюме встречи", result.summary, "", "Задачи", tasks.join("\n") || NO_TASKS].join("\n");
}
