import assert from "node:assert/strict";
import { test } from "node:test";
import { asText, checkTranscript, EMPTY, LIMIT, NO_TASKS, OVER_LIMIT } from "../lib/meeting";
import examples from "../lib/examples.json";
import { verifyMeeting } from "../lib/evidence";

const EXAMPLE = examples.release;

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

test("резюме сохраняет решение без дословного повтора поручений", () => {
  const boris = { ...task, owner: "Борис", action: "Проверить форму", quote: "Борис проверит форму" };
  for (const repeated of [
    "Аня подготовит макет, Борис проверит форму.",
    "Аня подготовит макет. Борис проверит форму.",
    "Аня подготовит макет, а Борис проверит форму.",
    "Аня подготовит макет и Борис проверит форму.",
  ]) {
    const result = verifyMeeting({ summary: summary + " " + repeated, tasks: [task, boris] }, EXAMPLE);
    assert.equal(result.summary, summary);
    assert.equal(result.tasks.length, 2);
  }
});

test("сохраняем единственный итог и предложения с новой информацией", () => {
  for (const text of [
    "Аня подготовит макет.",
    "Релиз в пятницу. Аня подготовит макет, бюджет ещё обсуждают.",
  ]) {
    assert.equal(verifyMeeting({ summary: text, tasks: [task] }, text).summary, text);
  }
});

test("дата релиза в другой части той же фразы не становится сроком задачи", () => {
  for (const quote of [
    "Релиз в пятницу, а Аня подготовит макет",
    "Аня подготовит макет, релиз в пятницу",
    "Показ в пятницу; Аня подготовит макет",
    "Показ в пятницу и Аня подготовит макет",
    "Релиз в пятницу — Аня подготовит макет",
  ]) {
    const result = verifyMeeting({ summary, tasks: [{ ...task, quote }] }, quote);
    assert.equal(result.tasks[0].deadline, null, quote);
    assert.equal(result.tasks[0].owner, "Аня");
  }
});

test("различаем явный срок исполнителя и дату общего показа в длинной цитате", () => {
  const quote = "Показ в пятницу, а Аня подготовит макет до среды";
  for (const deadline of ["в пятницу", "до среды"]) {
    const result = verifyMeeting({ summary, tasks: [{ ...task, deadline, quote }] }, quote);
    assert.equal(result.tasks[0].deadline, deadline === "до среды" ? deadline : null);
  }
});

test("для поручения без исполнителя нужна однозначная цитата со сроком", () => {
  const quote = "Релиз в пятницу, нужно подготовить макет";
  const result = verifyMeeting({ summary, tasks: [{ ...task, quote, owner: null }] }, quote);
  assert.equal(result.tasks[0].deadline, null);
});

test("обращение по имени и однородные действия сохраняют личный срок", () => {
  for (const quote of ["Аня, подготовь макет в пятницу", "Аня подготовит и отправит макет в пятницу"]) {
    const result = verifyMeeting({ summary, tasks: [{ ...task, quote }] }, quote);
    assert.equal(result.tasks[0].deadline, "в пятницу");
  }
});

test("в одной реплике у каждого исполнителя свой срок", () => {
  const quote = "Аня подготовит макет к среде, Борис проверит форму в пятницу";
  const tasks = [
    { ...task, quote },
    { ...task, action: "Проверить форму", owner: "Борис", quote },
  ];
  assert.deepEqual(verifyMeeting({ summary, tasks }, quote).tasks.map((t) => t.deadline), [null, "в пятницу"]);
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
