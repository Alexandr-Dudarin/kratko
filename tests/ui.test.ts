import "./dom";
import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import { createElement } from "react";
import { cleanup, render, fireEvent, screen, waitFor } from "@testing-library/react";
import Home from "../app/page";
import { EMPTY, EXAMPLE, NO_TASKS, LIMIT, OVER_LIMIT } from "../lib/meeting";

const original = globalThis.fetch;
afterEach(() => {
  cleanup();
  globalThis.fetch = original;
});
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const field = () => screen.getByRole("textbox") as HTMLTextAreaElement;
const fill = (value: string) => fireEvent.change(field(), { target: { value } });

test("форма: пустой, пробельный и слишком длинный текст не уходит на сервер", () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response();
  };
  render(createElement(Home));
  for (const value of ["", "  \n\t", "а".repeat(LIMIT + 1)]) {
    fill(value);
    click("Подвести итоги");
    assert.equal(screen.getByRole("alert").textContent, value.trim() ? OVER_LIMIT : EMPTY);
    assert.equal(field().value, value);
  }
  assert.equal(calls, 0);
});

test("форма: ошибка, повтор, цитаты, отметки и сброс старого результата при правке", async () => {
  const calls: string[] = [];
  globalThis.fetch = async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)).text);
    if (calls.length === 1) return Response.json({ error: "Сервис занят" }, { status: 502 });
    return Response.json({
      summary: "Релиз в пятницу.",
      tasks: [
        { action: "Подготовить макет", owner: "Аня", deadline: null, quote: "Аня подготовит макет" },
        { action: "Проверить форму", owner: "Борис", deadline: null, quote: "Борис проверит форму" },
      ],
    });
  };
  render(createElement(Home));
  click("Вставить пример");
  click("Подвести итоги");
  assert.equal((await screen.findByRole("alert")).textContent, "Сервис занят");
  assert.equal(field().value, EXAMPLE);
  click("Повторить запрос");
  await screen.findByText("Релиз в пятницу.");
  assert.equal(screen.getAllByRole("checkbox").length, 2);
  assert.doesNotMatch(screen.getByRole("list").textContent || "", /пятниц/);
  fireEvent.click(screen.getAllByText("Цитата")[0]);
  assert.ok(screen.getByText("Аня подготовит макет").closest("details")?.open);
  fireEvent.click(screen.getByText("Подготовить макет"));
  assert.ok((screen.getAllByRole("checkbox")[0] as HTMLInputElement).checked);
  assert.deepEqual(calls, [EXAMPLE, EXAMPLE]);
  fill("Другой звонок");
  assert.equal(screen.queryByRole("list"), null);
});

test("форма: загрузка, защита от дубля и отмена без потери текста", async () => {
  let calls = 0;
  globalThis.fetch = async (_url, init) =>
    new Promise((_resolve, reject) => {
      calls++;
      init?.signal?.addEventListener("abort", () => reject(new Error("cancel")));
    });
  render(createElement(Home));
  fill(EXAMPLE);
  fireEvent.keyDown(field(), { key: "Enter", ctrlKey: true });
  assert.ok(screen.getByText("Собираем итоги…"));
  assert.ok(field().readOnly);
  fireEvent.submit(field().form!);
  assert.equal(calls, 1);
  click("Отменить");
  await waitFor(() => assert.ok(!field().readOnly));
  assert.equal(field().value, EXAMPLE);
  assert.equal(screen.queryByRole("alert"), null);
});

test("форма: загрузка .txt, восстановление после очистки и встреча без поручений", async () => {
  const text = "Обсудили варианты логотипа. Решений пока нет.";
  globalThis.fetch = async () => Response.json({ summary: text, tasks: [] });
  const { container } = render(createElement(Home));
  const file = new File([text], "встреча.txt", { type: "text/plain" });
  fireEvent.change(container.querySelector("input[type=file]")!, { target: { files: [file] } });
  await waitFor(() => assert.equal(field().value, text));
  click("Очистить");
  assert.equal(field().value, "");
  click("Вернуть текст");
  assert.equal(field().value, text);
  click("Подвести итоги");
  await screen.findByText(NO_TASKS);
  assert.equal(screen.queryByRole("checkbox"), null);
});
