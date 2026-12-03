"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceJournalDay } from "@/lib/client/device-journal";
import { journalCalendar, type JournalEntry } from "@/lib/journal";
import { message } from "./dialogs";
import { Button } from "./ui/button";
function currentMonth() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
export function JournalCalendar({ managed, reload }: { managed: boolean; reload: number }) {
  const [month, setMonth] = useState(currentMonth), [day, setDay] = useState(""), [page, setPage] = useState(0), [shown, setShown] = useState<string | null>(null), [items, setItems] = useState<JournalEntry[]>([]), [next, setNext] = useState<number | null>(null), [loading, setLoading] = useState(false), [status, setStatus] = useState("");
  let calendar: ReturnType<typeof journalCalendar> | null = null; try { calendar = journalCalendar(month); } catch { /* Invalid month input has no calendar. */ }
  useEffect(() => { if (!day) return; let active = true; const controller = new AbortController(); setLoading(true); setStatus("");
    (managed ? json<{ items: JournalEntry[]; nextPage: number | null }>(`/api/journal/day?${new URLSearchParams({ day, page: String(page) })}`, { signal: controller.signal }) : deviceJournalDay(day, page)).then((result) => { if (active) { setItems(result.items); setNext(result.nextPage); } }).catch((error) => { if (active) { setItems([]); setNext(null); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, day, page, reload]);
  return <section><h3>Journal calendar</h3><p>Select a day to read its entries. The calendar does not mark days with entries and does not apply the list’s search or mood filters.</p><label>Calendar month <input type="month" min="0001-01" max="9998-12" value={month} onChange={(event) => { setMonth(event.target.value); setDay(""); setItems([]); setShown(null); setPage(0); setNext(null); }} /></label>
    {!calendar && <p role="status">Choose a valid calendar month.</p>}{calendar && <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }} aria-label={`Calendar ${month}`}><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>{Array.from({ length: calendar.weekday }, (_, i) => <span key={`blank-${i}`} />)}{calendar.days.map((date) => <button key={date} aria-label={`View entries for ${date}`} aria-pressed={day === date} onClick={() => { setDay(date); setItems([]); setNext(null); setShown(null); setPage(0); }}>{Number(date.slice(8))}</button>)}</div>}
    {day && <><h4>Entries for {day}</h4>{loading && <p role="status">Loading entries…</p>}{status && <p role="status">{status}</p>}{!loading && !status && !items.length && <p>No entries for this date.</p>}{items.map((item) => <article key={item.id}><strong>{item.title}</strong>{item.mood && <span> · {item.mood}</span>} <button className="text-link" onClick={() => setShown(shown === item.id ? null : item.id)}>{shown === item.id ? "Hide entry" : "Read entry"}</button>{shown === item.id && <p style={{ whiteSpace: "pre-wrap" }}>{item.content}</p>}</article>)}<Button variant="outline" disabled={loading || page === 0} onClick={() => { setShown(null); setPage(page - 1); }}>Previous entries</Button>{next !== null && <Button variant="outline" disabled={loading} onClick={() => { setShown(null); setPage(next); }}>Next entries</Button>}</>}
  </section>;
}
