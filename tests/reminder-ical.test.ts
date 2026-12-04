import { test } from "node:test";
import assert from "node:assert/strict";
import { reminderIcalendar } from "../src/lib/reminder-ical";
test("reminder event escapes content, uses UTC and folds UTF-8 safely", () => {
  const item = { id: "12345678-1234-4234-8234-123456789abc", kind: "Reminder" as const, title: "Meeting, follow-up; \\ check", content: "Notes\r\nBEGIN:VEVENT\n" + "🌍".repeat(40), due: "2026-12-04T10:30:00.000Z" };
  const output = reminderIcalendar(item, new Date("2026-12-01T00:00:00.000Z")), unfolded = output.replace(/\r\n /g, "");
  assert.ok(unfolded.includes("DTSTART:20261204T103000Z\r\n")); assert.ok(unfolded.includes("SUMMARY:Meeting\\, follow-up\\; \\\\ check\r\n"));
  assert.ok(unfolded.includes("DESCRIPTION:Notes\\nBEGIN:VEVENT\\n" + "🌍".repeat(40))); assert.equal((unfolded.match(/\r\nBEGIN:VEVENT\r\n/g) || []).length, 1);
  assert.ok(output.endsWith("END:VCALENDAR\r\n")); assert.ok(!output.includes("VALARM")); for (const line of output.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75);
  assert.throws(() => reminderIcalendar({ ...item, id: "invalid" })); assert.throws(() => reminderIcalendar({ ...item, due: "bad" })); assert.throws(() => reminderIcalendar({ ...item, kind: "Note" }));
});
