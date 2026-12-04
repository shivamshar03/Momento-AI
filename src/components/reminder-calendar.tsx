"use client";
import { useEffect, useState } from "react";
import type { Memory } from "@/lib/memory";
import { reminderCalendar } from "@/lib/reminder-calendar";
import { ReminderRows } from "./overview";
export function ReminderCalendar({ items, open, toggle }: { items: Memory[]; open: (id: string) => void; toggle: (item: Memory) => void }) {
  const [month, setMonth] = useState(""), [day, setDay] = useState("");
  useEffect(() => { const d = new Date(); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`); }, []);
  let calendar: ReturnType<typeof reminderCalendar> | null = null; try { calendar = reminderCalendar(items, month); } catch { /* Wait for a valid month. */ }
  return <section><h3>Reminder calendar</h3><p>Dates use this device’s time zone. Counts include completed reminders and reflect reminders currently loaded in the workspace. Select a day to view its reminders.</p><label>Calendar month <input type="month" min="0001-01" max="9998-12" value={month} onChange={(event) => { setMonth(event.target.value); setDay(""); }} /></label>
    {month && !calendar && <p role="status">Choose a valid calendar month.</p>}{calendar && <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }} aria-label={`Reminder calendar ${month}`}><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>{Array.from({ length: calendar.weekday }, (_, i) => <span key={`blank-${i}`} />)}{calendar.days.map((date) => { const count = calendar.groups.get(date)?.length || 0; return <button key={date} aria-label={`View reminders for ${date}${count ? `, ${count} ${count === 1 ? "reminder" : "reminders"}` : ""}`} aria-pressed={day === date} onClick={() => setDay(date)}>{Number(date.slice(8))}{count ? ` (${count})` : ""}</button>; })}</div>}
    {day && calendar && <><h4>Reminders for {day}</h4>{calendar.groups.get(day)?.length ? <ReminderRows items={calendar.groups.get(day)!} open={open} toggle={toggle} /> : <p>No reminders for this date.</p>}</>}
  </section>;
}
