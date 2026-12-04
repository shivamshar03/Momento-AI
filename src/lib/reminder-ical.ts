import { z } from "zod";
import type { Memory } from "./memory";

function utc(value: Date) {
  if (!Number.isFinite(value.valueOf()) || value.getUTCFullYear() < 1 || value.getUTCFullYear() > 9999) throw new Error("Reminder time is invalid.");
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}
function text(value: string) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}
/** Fold UTF-8 lines at 75 octets without splitting a Unicode code point. */
function fold(line: string) {
  const encoder = new TextEncoder(), lines: string[] = []; let part = "", bytes = 0;
  for (const char of line) { const size = encoder.encode(char).length; if (bytes + size > 75) { lines.push(part); part = " "; bytes = 1; } part += char; bytes += size; }
  lines.push(part); return lines.join("\r\n");
}
/** Export one standalone event; no alarm, recurrence, or external synchronization is created. */
export function reminderIcalendar(item: Pick<Memory, "id" | "kind" | "title" | "content" | "due">, now = new Date()) {
  const id = z.string().uuid().parse(item.id); if (item.kind !== "Reminder" || !item.due) throw new Error("Choose a dated reminder.");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Momento AI//Reminder export//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:momento-${id}@momento.invalid`, `DTSTAMP:${utc(now)}`, `DTSTART:${utc(new Date(item.due))}`, `SUMMARY:${text(item.title)}`, `DESCRIPTION:${text(item.content)}`, "END:VEVENT", "END:VCALENDAR"];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
