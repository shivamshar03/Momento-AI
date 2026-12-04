"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceHabitCalendar } from "@/lib/client/device-habits";
import { habitCalendar, habitScheduled } from "@/lib/habits";
import { message } from "./dialogs";
export function HabitCalendar({ id, managed, day, mask, scheduleAvailable, reload, selectDay }: { id: string; managed: boolean; day: string; mask: number; scheduleAvailable: boolean; reload: number; selectDay: (day: string) => void }) {
  const [month, setMonth] = useState(day.slice(0, 7)), [checked, setChecked] = useState<string[]>([]), [loaded, setLoaded] = useState(""), [version, setVersion] = useState(-1), [status, setStatus] = useState("");
  let calendar: ReturnType<typeof habitCalendar> | null = null; try { calendar = habitCalendar(month); } catch { /* Invalid month has no grid. */ }
  useEffect(() => { setMonth(day.slice(0, 7)); }, [day]);
  useEffect(() => { let active = true; const controller = new AbortController(); setStatus("");
    (managed ? json<string[]>(`/api/habits/${id}/calendar?${new URLSearchParams({ month })}`, { signal: controller.signal }) : deviceHabitCalendar(id, month)).then((rows) => { if (active) { setChecked(rows); setLoaded(month); setVersion(reload); } }).catch((error) => { if (active) { setChecked([]); setStatus(message(error)); } }); return () => { active = false; controller.abort(); };
  }, [id, managed, month, reload]);
  const ready = loaded === month && version === reload && !status, checkedDays = new Set(checked);
  return <section><h4>Habit calendar</h4><p>✓ marks a recorded check-in. Bold dates are scheduled under the current schedule, including earlier dates. Select a day to change the main check-in date.</p><label>Calendar month <input type="month" min="0001-01" max="9998-12" value={month} onChange={(event) => setMonth(event.target.value)} /></label>{status && <p role="status">{status}</p>}{!calendar && <p role="status">Choose a valid calendar month.</p>}{calendar && <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }} aria-label={`Habit calendar ${month}`}><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>{Array.from({ length: calendar.weekday }, (_, i) => <span key={`blank-${i}`} />)}{calendar.days.map((date) => { const recorded = ready && checkedDays.has(date), scheduled = scheduleAvailable && habitScheduled(mask, date), schedule = scheduleAvailable ? scheduled ? ", scheduled" : ", not scheduled" : ""; return <button key={date} style={{ fontWeight: scheduled ? 700 : undefined }} aria-label={`${date}${ready ? recorded ? ", checked in" : ", not checked in" : ", check-in status unavailable"}${schedule}`} aria-pressed={day === date} onClick={() => selectDay(date)}>{Number(date.slice(8))}{recorded ? " ✓" : ""}</button>; })}</div>}</section>;
}
