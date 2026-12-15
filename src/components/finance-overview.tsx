"use client";
import { useEffect, useState } from "react";
import { ChevronRight, Wallet } from "lucide-react";
import { deviceFinanceSummary } from "@/lib/client/device-finance";
import { json } from "@/lib/client/workspace";
import { formatMinorTotal, type FinanceSummary } from "@/lib/finance";

export function FinanceOverview({ managed, scope, day, go }: { managed: boolean; scope: string | null; day: string; go: (view: string) => void }) {
  const [rows, setRows] = useState<FinanceSummary[]>([]), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  const month = day.slice(0, 7);
  useEffect(() => {
    if (!scope || !month) return;
    let active = true; const controller = new AbortController();
    setRows([]); setLoading(true); setFailed(false);
    (managed ? json<FinanceSummary[]>(`/api/finance/summary?${new URLSearchParams({ month })}`, { signal: controller.signal }) : deviceFinanceSummary(month))
      .then((result) => { if (active) setRows(result); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [managed, scope, month, retry]);
  return <section className="list-panel today-tasks"><div className="panel-head"><div><Wallet size={17} /><h3>Monthly finances</h3></div><button onClick={() => go("Finance")}>View finance<ChevronRight size={14} /></button></div>
    <div className="today-tasks-content"><p className="today-tasks-hint">Recorded income and expenses for {month || "this month"}; currencies stay separate.</p>
      {!scope && <p>Finance requires an updated session. Refresh the workspace to try again.</p>}
      {scope && (!month || loading) && <p role="status">Loading finances…</p>}
      {scope && failed && <p role="alert">Monthly totals are unavailable. <button type="button" className="text-link" onClick={() => setRetry((value) => value + 1)}>Try again</button></p>}
      {scope && month && !loading && !failed && !rows.length && <p>No transactions in this month.</p>}
      {scope && month && !loading && !failed && rows.map((row) => <div className="overview-finance-row" key={`${row.currency}:${row.kind}`}><span>{row.currency} · {row.kind === "income" ? "Income" : "Expenses"}</span><strong>{formatMinorTotal(row.total_minor)}</strong></div>)}
    </div>
  </section>;
}
