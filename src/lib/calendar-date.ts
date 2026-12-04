import { z } from "zod";
/** Calendar dates accepted consistently by JavaScript, IndexedDB and PostgreSQL. */
export const calendarDate = z.iso.date().refine((day) => day >= "0001-01-01", "Enter a year from 0001 onward.");

/** Thirty calendar days starting with the supplied date, without local-time arithmetic. */
export function thirtyDayWindow(day: string) {
  calendarDate.parse(day); const date = new Date(`${day}T00:00:00.000Z`); date.setUTCDate(date.getUTCDate() + 30);
  if (date.getUTCFullYear() > 9999) throw new Error("Date is outside the supported 30-day window.");
  return { start: day, end: date.toISOString().slice(0, 10) };
}
