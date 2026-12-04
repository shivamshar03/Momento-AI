"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceUpcomingWarranties } from "@/lib/client/device";
import type { UpcomingWarranty } from "@/lib/inventory";
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
export function WarrantyOverview({ managed, open }: { managed: boolean; open: (id: string) => void }) {
  const [items, setItems] = useState<UpcomingWarranty[]>([]), [more, setMore] = useState(false), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [reload, setReload] = useState(0);
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setFailed(false); const day = today();
    (managed ? json<{ items: UpcomingWarranty[]; more: boolean }>(`/api/inventory/warranties/upcoming?${new URLSearchParams({ day })}`, { signal: controller.signal }) : deviceUpcomingWarranties(day)).then((data) => { if (active) { setItems(data.items); setMore(data.more); } }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, reload]);
  return <section className="list-panel" style={{ padding: 20, marginTop: 20 }}><h2>Upcoming warranties</h2><p>Expirations within the next 30 calendar days, starting today. Dates come from saved item details.</p>{loading && <p role="status">Loading warranties…</p>}{failed && <p role="status">Upcoming warranties are unavailable. Check inventory setup.</p>}{!loading && !failed && !items.length && <p>No warranties expire in this period.</p>}{!loading && !failed && items.map((item) => <p key={item.memory_id}>{item.warranty_until} · <button className="text-link" onClick={() => open(item.memory_id)}>{item.title}</button></p>)}{!loading && !failed && more && <p>More items have warranties expiring in this period.</p>}<button className="text-link" disabled={loading} onClick={() => setReload((n) => n + 1)}>Refresh warranties</button></section>;
}
