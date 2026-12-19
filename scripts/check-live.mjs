// Explicit, opt-in check. Only sample transcripts are sent. Up to three paid attempts.
const url = new URL("/api/summary", process.argv[2] || "http://localhost:3000");
if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
  throw new Error("Для удалённого приложения используйте HTTPS.");
}

const cases = [
  {
    label: "В резюме только решение о выпуске, у задач нет сроков",
    text: "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.",
    check: ({ summary, tasks }) =>
      /пятниц/i.test(summary) &&
      !/макет|форму|Аня|Борис/i.test(summary) &&
      tasks.length === 2 &&
      tasks.some((t) => t.owner === "Аня" && /макет/i.test(t.action)) &&
      tasks.some((t) => t.owner === "Борис" && /форм/i.test(t.action)) &&
      tasks.every((t) => t.deadline === null),
  },
  {
    label: "Общая дата в одной фразе с поручением, личный срок и задача без ответственного",
    text: "Релиз в пятницу, а Аня подготовит макет. Вера до среды пришлёт смету. Решили также обновить инструкцию. Кто это сделает, пока не договорились.",
    check: ({ summary, tasks }) =>
      /пятниц/i.test(summary) &&
      tasks.length === 3 &&
      tasks.some((t) => t.owner === "Аня" && t.deadline === null && /макет/i.test(t.action)) &&
      tasks.some((t) => t.owner === "Вера" && /сред/i.test(t.deadline) && /смет/i.test(t.action)) &&
      tasks.some((t) => t.owner === null && t.deadline === null && /инструкц/i.test(t.action)),
  },
  {
    label: "Нет поручений",
    text: "На созвоне обменялись впечатлениями о конференции. Всем понравилась секция про дизайн. На этом закончили.",
    check: ({ tasks }) => tasks.length === 0,
  },
];

console.log("Проверка работающего приложения. До трёх обращений к OpenAI.");
for (const sample of cases) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: sample.text }),
      redirect: "error",
      signal: AbortSignal.timeout(60_000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !Array.isArray(data?.tasks) || !data?.summary) {
      console.error("HTTP", response.status, data?.error || "Ожидался JSON от приложения.");
      process.exitCode = 1;
      break;
    }
    const ok = sample.check(data);
    console.log(ok ? "OK" : "Сверьте ответ вручную", sample.label);
    if (!ok) {
      console.log(JSON.stringify(data, null, 2));
      process.exitCode = 1;
    }
  } catch {
    console.error("Нет ответа. Проверьте запуск приложения, адрес и доступность без входа.");
    process.exitCode = 1;
    break;
  }
}
