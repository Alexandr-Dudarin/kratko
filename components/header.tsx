import { CircleHelp, Moon, Sun, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function Header() {
  const help = useRef<HTMLDialogElement>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    try {
      setDark(localStorage.getItem("theme") === "dark");
    } catch {
      /* Optional preference */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  function toggle() {
    setDark(!dark);
    try {
      localStorage.setItem("theme", dark ? "light" : "dark");
    } catch {
      /* Private mode */
    }
  }

  return (
    <header className="top">
      <div className="wrap top-inner">
        <div className="brand">Кратко</div>
        <div className="tools">
          <button className="how" onClick={() => help.current?.showModal()}>
            <CircleHelp size={18} />
            Как это работает
          </button>
          <span className="divider" />
          <button className="icon theme" onClick={toggle} aria-label={dark ? "Светлая тема" : "Тёмная тема"}>
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      </div>
      <dialog
        aria-labelledby="help-title"
        ref={help}
        onClick={(e) => {
          if (e.target === e.currentTarget) help.current?.close();
        }}
      >
        <div className="guide">
          <button className="icon close" aria-label="Закрыть" onClick={() => help.current?.close()}>
            <X size={20} />
          </button>
          <h2 id="help-title">Как это работает</h2>
          <p>
            <b>Добавьте расшифровку.</b> Вставьте текст, загрузите файл .txt в UTF-8 или выберите встречу
            в меню «Примеры». Выбор только заполняет поле. Лимит — 20 000 символов.
          </p>
          <p>
            <b>Нажмите «Подвести итоги»</b> или Ctrl + Enter. На Mac — ⌘ + Enter. Сервер передаст текст модели
            OpenAI для анализа.
          </p>
          <p>
            <b>Сверьте задачи.</b> У каждой можно открыть фразу из разговора. Проверьте имена и сроки перед
            отправкой команде. Модель может ошибиться.
          </p>
          <p>
            <b>Скопируйте результат</b> или скачайте его как .txt. После обновления страницы текст и отметки о
            выполнении исчезнут.
          </p>
          <p className="tip">
            Приложение не ведёт историю встреч. Удалите конфиденциальную информацию перед отправкой.
          </p>
        </div>
      </dialog>
    </header>
  );
}
