"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceDueLoans } from "@/lib/client/device";
import type { DueLoan } from "@/lib/loans";
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
export function LoanOverview({ managed, open }: { managed: boolean; open: (id: string) => void }) {
  const [items, setItems] = useState<DueLoan[]>([]), [more, setMore] = useState(false), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [reload, setReload] = useState(0), [day, setDay] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(), date = today(); setDay(date); setLoading(true); setFailed(false);
    (managed ? json<{ items: DueLoan[]; more: boolean }>(`/api/inventory/loans/due?${new URLSearchParams({ day: date })}`, { signal: controller.signal }) : deviceDueLoans(date)).then((data) => { if (active) { setItems(data.items); setMore(data.more); } }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, reload]);
  return <section className="list-panel" style={{ padding: 20, marginTop: 20 }}><h2>Items to return or follow up</h2><p>Outstanding lent and borrowed items with a return date that is overdue or within the next 30 calendar days. Records without a return date are not shown.</p>{loading && <p role="status">Loading lending records…</p>}{failed && <p role="status">Lending records are unavailable. Check inventory setup.</p>}{!loading && !failed && !items.length && <p>No dated returns are due in this period.</p>}{!loading && !failed && items.map((item) => <p key={item.id}>{item.due_date}{item.due_date < day ? " · Overdue" : ""} · <button className="text-link" onClick={() => open(item.memory_id)}>{item.title}</button> · {item.direction === "lent" ? "Lent to" : "Borrowed from"} {item.person}</p>)}{!loading && !failed && more && <p>More dated lending records are due.</p>}<button className="text-link" disabled={loading} onClick={() => setReload((n) => n + 1)}>Refresh lending records</button></section>;
}
