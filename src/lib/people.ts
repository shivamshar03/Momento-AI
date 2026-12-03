import { z } from "zod";
export const personInput = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(150),
  relationship: z.string().trim().max(120),
  email: z.union([z.literal(""), z.email().max(254)]),
  phone: z.string().trim().max(80),
  birthday: z.iso.date().nullable(),
  anniversary: z.iso.date().nullable().default(null),
  occupation: z.string().trim().max(150).default(""),
  interests: z.string().trim().max(1000).default(""),
  allow_ai: z.boolean().default(false),
  notes: z.string().trim().max(4000),
});
// Stored data may predate API validation; read it without discarding legacy rows.
export const personRecord = z.object({ id: z.string().uuid(), name: z.string(), relationship: z.string(), email: z.string(), phone: z.string(), birthday: z.string().nullable(), notes: z.string(), anniversary: z.string().nullable().default(null), occupation: z.string().default(""), interests: z.string().default(""), allow_ai: z.boolean().default(false), created: z.string(), updated: z.string() });
export type PersonInput = z.infer<typeof personInput>;
export type Person = PersonInput & { id: string; created: string; updated: string };

/** Compute a local 9am occurrence, using February 28 for leap-day dates in non-leap years. */
function nextAnnualOccurrence(date: string | null, now: Date) {
  if (!date || !z.iso.date().safeParse(date).success || !Number.isFinite(now.getTime())) return null;
  const [, monthText, dayText] = date.split("-");
  const month = Number(monthText) - 1, day = Number(dayText);
  const occurrence = (year: number) => new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()), 9, 0, 0, 0);
  const current = occurrence(now.getFullYear());
  return current <= now ? occurrence(now.getFullYear() + 1) : current;
}
/** Prepare a one-time birthday reminder for user review. */
export function birthdayReminder(person: Pick<Person, "name" | "birthday">, now = new Date()) {
  const due = nextAnnualOccurrence(person.birthday, now);
  if (!due) return null;
  return { title: `Birthday: ${person.name}`.slice(0, 150), kind: "Reminder" as const, collection: "Personal" as const, content: "One-time birthday reminder. Review the date and time before saving.", url: "", due: due.toISOString(), done: false, pinned: false };
}
/** Prepare a one-time anniversary reminder for user review. */
export function anniversaryReminder(person: Pick<Person, "name" | "anniversary">, now = new Date()) {
  const due = nextAnnualOccurrence(person.anniversary, now);
  if (!due) return null;
  return { title: `Anniversary: ${person.name}`.slice(0, 150), kind: "Reminder" as const, collection: "Personal" as const, content: "One-time anniversary reminder. Review the date and time before saving.", url: "", due: due.toISOString(), done: false, pinned: false };
}
export const interactionInput = z.object({
  occurred_at: z.string().datetime(),
  kind: z.string().trim().min(1).max(80),
  notes: z.string().trim().max(4000),
});
export type InteractionInput = z.infer<typeof interactionInput>;
export type Interaction = InteractionInput & { id: string; person_id: string; created: string; updated: string };

/** A one-time follow-up draft; the user must choose whether to save it. */
export function followUpReminder(person: Pick<Person, "name">, now = new Date()) {
  if (!Number.isFinite(now.getTime()) || !person.name.trim()) return null;
  const due = new Date(now);
  due.setDate(due.getDate() + 1);
  due.setHours(9, 0, 0, 0);
  return { title: `Follow up with ${person.name.trim()}`.slice(0, 150), kind: "Reminder" as const, collection: "Personal" as const, content: "One-time follow-up reminder. Review the date and time before saving.", url: "", due: due.toISOString(), done: false, pinned: false };
}


/** Distinguish omitted fields from explicit clearing by older clients. */
export function personProfileChanges(raw: unknown, input: PersonInput) {
  const present = (key: string) => raw !== null && typeof raw === "object" && Object.prototype.hasOwnProperty.call(raw, key);
  return { ...(present("anniversary") ? { anniversary: input.anniversary } : {}), ...(present("occupation") ? { occupation: input.occupation } : {}), ...(present("interests") ? { interests: input.interests } : {}), ...(present("allow_ai") ? { allow_ai: input.allow_ai } : {}) };
}

/** Select explicitly approved people relevant to the user's question. */
export function selectRelevantPeople<T extends { allow_ai: boolean; name: string; relationship: string; notes: string }>(people: T[], question: string, brief = false): T[] {
  const approved = people.filter((person) => person.allow_ai);
  if (brief) return approved.slice(0, 5);
  const common = new Set(["the", "and", "what", "where", "when", "have", "about", "does", "with", "from", "that", "this", "your", "which", "know", "tell"]);
  const words = (question.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((word) => word.length >= 3 && !common.has(word));
  return approved.filter((person) => { const text = `${person.name} ${person.relationship} ${person.notes}`.toLocaleLowerCase(); return words.some((word) => text.includes(word)); }).slice(0, 5);
}

/** A local, non-generative summary; email and phone are intentionally omitted. */
export function personRecallText(person: Pick<Person, "name" | "relationship" | "birthday" | "notes">) {
  return [person.name, person.relationship && `Relationship: ${person.relationship}`, person.birthday && `Birthday: ${person.birthday}`, person.notes].filter(Boolean).join(" · ");
}
