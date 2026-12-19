import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CalendarClock, Check, ChevronDown, MessagesSquare, Rocket } from "lucide-react";
import examples from "@/lib/examples.json";

const options = [
  { title: "Выпуск первой версии", hint: "Две задачи без сроков", Icon: Rocket, text: examples.release },
  {
    title: "Макет, смета и инструкция",
    hint: "Срок есть только у одной задачи",
    Icon: CalendarClock,
    text: examples.planning,
  },
  { title: "После конференции", hint: "Обсуждение без задач", Icon: MessagesSquare, text: examples.conference },
];

type Props = { value: string; disabled: boolean; onSelect: (text: string) => void };

export function ExamplePicker({ value, disabled, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    if (window.matchMedia("(max-height: 540px)").matches) {
      root.current?.querySelector(".examples")?.scrollIntoView({ block: "nearest" });
    }
    function closeOutside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (event.key === "Escape") {
      setOpen(false);
      trigger.current?.focus();
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".example-option"));
    const index = buttons.findIndex((button) => button === event.target);
    const next = event.key === "ArrowDown" ? index + 1 : index <= 0 ? buttons.length - 1 : index - 1;
    buttons[next % buttons.length]?.focus();
  }

  return (
    <div ref={root} onKeyDown={navigate}>
      <button
        type="button"
        ref={trigger}
        className="example"
        aria-expanded={open}
        aria-controls="meeting-examples"
        disabled={disabled}
        onClick={() => setOpen(!open)}
      >
        Примеры
        <ChevronDown size={16} />
      </button>
      <div id="meeting-examples" className="examples" role="group" aria-label="Примеры встреч" hidden={!open}>
        {options.map(({ title, hint, Icon, text }) => (
          <button
            key={title}
            className="example-option"
            type="button"
            disabled={disabled}
            aria-current={value === text ? "true" : undefined}
            onClick={() => {
              setOpen(false);
              onSelect(text);
            }}
          >
            <Icon size={19} />
            <span>{title}<small>{hint}</small></span>
            {value === text && <Check size={17} />}
          </button>
        ))}
      </div>
    </div>
  );
}
