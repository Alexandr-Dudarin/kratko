import { z } from "zod";
import type { Meeting, Task } from "./meeting";

// The same shape drives Structured Outputs and the check at the trust boundary.
const part = z.string().trim().min(1);
export const outputSchema = z.strictObject({
  summary: part,
  tasks: z.array(
    z.strictObject({
      action: part,
      owner: part.nullable(),
      deadline: part.nullable(),
      quote: part,
    }),
  ),
});

function normalize(text: string) {
  return text.replace(/\s+/gu, " ").trim().toLowerCase();
}

function supported(value: string | null, fragment: string) {
  if (!value) return null;
  // Match whole words, so “Яна” cannot be extracted from “Татьяна”.
  const escaped = normalize(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const token = new RegExp("(?<![\\p{L}\\p{N}])" + escaped + "(?![\\p{L}\\p{N}])", "u");
  return token.test(fragment) ? value : null;
}

function taskDeadline({ quote, owner, deadline }: Task) {
  if (!deadline || /[.!?…]\s+\p{L}/u.test(quote)) return null;

  // A single sentence can mention both the release and a separate assignment.
  const clauses = quote
    .split(/[,;]|\s+(?:а|но|(?:и|[—–])(?=\s+\p{Lu}))\s+/u)
    .map(normalize)
    .filter(Boolean);
  if (!owner) return clauses.length === 1 ? supported(deadline, clauses[0]) : null;
  // A direct address such as "Аня, пришли смету до среды" is one assignment.
  if (clauses[0] === normalize(owner) && clauses[1]) return supported(deadline, clauses[1]);
  const sameClause = clauses.some((part) => supported(owner, part) && supported(deadline, part));
  return sameClause ? deadline : null;
}

function conciseSummary(summary: string, tasks: Task[]) {
  if (!tasks.length) return summary;
  // Drop only whole sentences made entirely of task quotes. Keep a nonempty summary.
  const phrase = (text: string) => normalize(text).replace(/[.!?…;,]+$/u, "");
  const quotes = new Set(tasks.map((task) => phrase(task.quote)));
  const sentences = summary.split(/(?<=[.!?…])\s+/u);
  const keep = sentences.filter((sentence) => {
    const parts = sentence.split(/[,;]\s*(?:(?:а|и)\s+)?|\s+и\s+(?=\p{Lu})/u);
    return !parts.every((part) => quotes.has(phrase(part)));
  });
  return keep.length && keep.length < sentences.length ? keep.join(" ") : summary;
}

export function verifyMeeting(raw: unknown, transcript: string): Meeting {
  const { summary, tasks } = outputSchema.parse(raw);
  const original = normalize(transcript);
  return {
    summary: conciseSummary(summary, tasks),
    tasks: tasks.map((task) => {
      const excerpt = normalize(task.quote);
      if (!original.includes(excerpt)) throw new Error("Unverified quote");
      return {
        ...task,
        owner: supported(task.owner, excerpt),
        deadline: taskDeadline(task),
      };
    }),
  };
}
