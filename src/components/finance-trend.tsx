"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceFinanceTrend } from "@/lib/client/device-finance";
import { formatMinorTotal, trendBars, type FinanceTrend } from "@/lib/finance";
import { message } from "./dialogs";
export function FinanceTrendChart({ managed, month, reload }: { managed: boolean; month: string; reload: number }) {
  const [loaded, setLoaded] = useState(""), [version, setVersion] = useState(-1), [rows, setRows] = useState<FinanceTrend[]>([]), [loading, setLoading] = useState(true), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setStatus("");
    (managed ? json<FinanceTrend[]>(`/api/finance/trend?${new URLSearchParams({ month })}`, { signal: controller.signal }) : deviceFinanceTrend(month)).then((result) => { if (active) { setRows(result); setLoaded(month); setVersion(reload); } }).catch((error) => { if (active) { setRows([]); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, month, reload]);
  const ready = !loading && !status && loaded === month && version === reload;
  return <section><h4>Six-month expense trend</h4><p>Six calendar months ending with the selected month. Bars compare months within the same currency; months with no recorded expenses are omitted. Income and currency conversion are excluded.</p>{loading && <p role="status">Loading trend…</p>}{status && <p role="status">{status}</p>}{ready && !rows.length && <p>No expenses recorded in this period.</p>}{ready && trendBars(rows).map((row) => <div key={`${row.month}:${row.currency}`}><p>{row.month} · {row.currency} {formatMinorTotal(row.total_minor)}</p><progress aria-label={`${row.month} ${row.currency} spending compared with highest month`} value={row.percent} max={100} /></div>)}</section>;
}
