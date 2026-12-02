import { z } from "zod";
export const personInput = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(150),
  relationship: z.string().trim().max(120),
  email: z.union([z.literal(""), z.email().max(254)]),
  phone: z.string().trim().max(80),
  birthday: z.iso.date().nullable(),
  notes: z.string().trim().max(4000),
});
export type PersonInput = z.infer<typeof personInput>;
export type Person = PersonInput & { id: string; created: string; updated: string };

/** Prepare a one-time local 9am birthday reminder for user review. */
export function birthdayReminder(person: Pick<Person, "name" | "birthday">, now = new Date()) {
  if (!person.birthday || !z.iso.date().safeParse(person.birthday).success || !Number.isFinite(now.getTime())) return null;
  const [, monthText, dayText] = person.birthday.split("-");
  const month = Number(monthText) - 1, day = Number(dayText);
  function occurrence(year: number) {
    // For a February 29 birthday, use February 28 in non-leap years.
    const last = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(day, last), 9, 0, 0, 0);
  }
  let due = occurrence(now.getFullYear());
  if (due <= now) due = occurrence(now.getFullYear() + 1);
  return { title: `Birthday: ${person.name}`.slice(0, 150), kind: "Reminder" as const, collection: "Personal" as const, content: "One-time birthday reminder. Review the date and time before saving.", url: "", due: due.toISOString(), done: false, pinned: false };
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
