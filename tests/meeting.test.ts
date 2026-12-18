import assert from "node:assert/strict";
import { test } from "node:test";
import { asText, checkTranscript, EMPTY, EXAMPLE, LIMIT, NO_TASKS, OVER_LIMIT } from "../lib/meeting";
import { verifyMeeting } from "../lib/evidence";

test("пустой ввод, пробелы, ровно лимит и длинный текст", () => {
  for (const text of ["", " \n\t ", "\u00a0"]) assert.equal(checkTranscript(text), EMPTY);
  assert.equal(checkTranscript("я".repeat(LIMIT)), undefined);
  assert.equal(checkTranscript("я".repeat(LIMIT + 1)), OVER_LIMIT);
});

const summary = "Релиз в пятницу.";
const task = {
  action: "Подготовить макет",
  owner: "Аня",
  deadline: "в пятницу",
  quote: "Аня подготовит макет",
};

test("общая пятница остаётся в резюме, даже если модель вернула её в задачах", () => {
  const boris = { ...task, owner: "Борис", action: "Проверить форму", quote: "Борис проверит форму" };
  const result = verifyMeeting({ summary, tasks: [task, boris] }, EXAMPLE);
  assert.deepEqual(
    result.tasks.map((t) => [t.owner, t.deadline]),
    [
      ["Аня", null],
      ["Борис", null],
    ],
  );
  assert.equal(result.summary, summary);
  assert.equal(
    asText(result, new Set([0])),
    "Резюме встречи\nРелиз в пятницу.\n\nЗадачи\n[x] Аня — Подготовить макет\n[ ] Борис — Проверить форму",
  );
});

test("дата из соседнего предложения в слишком длинной цитате тоже отбрасывается", () => {
  const actual = verifyMeeting({ summary, tasks: [{ ...task, quote: EXAMPLE }] }, EXAMPLE);
  assert.equal(actual.tasks[0].deadline, null);
});

test("личный срок сохраняется, даже когда имя исполнителя отсутствует", () => {
  const quote = "Нужно проверить форму до среды";
  const result = verifyMeeting(
    { summary, tasks: [{ action: "Проверить форму", owner: null, deadline: "до среды", quote }] },
    "  Нужно\nпроверить форму до среды.",
  );
  assert.equal(result.tasks[0].deadline, "до среды");
  assert.equal(result.tasks[0].owner, null);
  assert.match(asText(result, new Set()), /Проверить форму \(срок: до среды\)/);
});

test("не пропускает чужое имя или совпадение внутри чужого имени", () => {
  const quote = "Татьяна подготовит макет";
  for (const owner of ["Яна", "Борис"]) {
    const actual = verifyMeeting({ summary, tasks: [{ ...task, owner, quote }] }, quote);
    assert.equal(actual.tasks[0].owner, null);
  }
});

test("ответ без задач явно сообщает об этом", () => {
  const result = verifyMeeting({ summary, tasks: [] }, "Обсудили релиз.");
  assert.match(asText(result, new Set()), new RegExp(NO_TASKS));
});

test("вымышленные цитаты, пустые поля, лишние свойства и неверные типы отвергаются", () => {
  for (const raw of [
    { summary, tasks: [task] },
    { summary: "  ", tasks: [] },
    { summary, tasks: [], html: "anything" },
    { summary, tasks: false },
    { summary, tasks: [{ ...task, quote: "" }] },
  ])
    assert.throws(() => verifyMeeting(raw, "Другой текст."));
});
