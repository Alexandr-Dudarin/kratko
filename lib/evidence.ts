import { z } from "zod";
import type { Meeting } from "./meeting";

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

export function verifyMeeting(raw: unknown, transcript: string): Meeting {
  const { summary, tasks } = outputSchema.parse(raw);
  const original = normalize(transcript);
  return {
    summary,
    tasks: tasks.map(({ action, owner, deadline, quote }) => {
      const excerpt = normalize(quote);
      if (!original.includes(excerpt)) throw new Error("Unverified quote");
      // A release date in a different sentence is not evidence of this task's deadline.
      const oneSentence = !/[.!?…]\s+\p{L}/u.test(excerpt);
      return {
        action,
        quote,
        owner: supported(owner, excerpt),
        deadline: oneSentence ? supported(deadline, excerpt) : null,
      };
    }),
  };
}
