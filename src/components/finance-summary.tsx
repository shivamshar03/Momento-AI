"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceFinanceSummary } from "@/lib/client/device-finance";
import { formatMinorTotal, type FinanceSummary } from "@/lib/finance";
import { FinanceTrendChart } from "./finance-trend";
import { FinanceBudgets } from "./finance-budgets";
import { FinanceCategories } from "./finance-categories";
import { message } from "./dialogs";
function currentMonth() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
export function FinanceMonthlySummary({ managed, writable, reload }: { managed: boolean; writable: boolean; reload: number }) {
  const [loadedMonth, setLoadedMonth] = useState(""), [loadedReload, setLoadedReload] = useState(-1), [month, setMonth] = useState(currentMonth), [rows, setRows] = useState<FinanceSummary[]>([]), [loading, setLoading] = useState(true), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setStatus("");
    (managed ? json<FinanceSummary[]>(`/api/finance/summary?${new URLSearchParams({ month })}`, { signal: controller.signal }) : deviceFinanceSummary(month)).then((result) => { if (active) { setRows(result); setLoadedMonth(month); setLoadedReload(reload); } }).catch((error) => { if (active) { setRows([]); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, month, reload]);
  return <section><h3>Monthly totals</h3><p>Income and expenses are grouped by currency across all transactions in the selected month. No conversion is performed.</p><label>Month <input type="month" min="0001-01" max="9998-12" value={month} onChange={(event) => setMonth(event.target.value)} /></label>{loading && <p role="status">Loading totals…</p>}{status && <p role="status">{status}</p>}{!loading && loadedMonth === month && loadedReload === reload && !status && !rows.length && <p>No transactions in this month.</p>}{!loading && loadedMonth === month && loadedReload === reload && rows.map((row) => <p key={`${row.currency}:${row.kind}`}>{row.currency} {row.kind}: {formatMinorTotal(row.total_minor)}</p>)}<FinanceBudgets managed={managed} writable={writable} month={month} totals={rows} totalsAvailable={!loading && !status && loadedMonth === month && loadedReload === reload} /><FinanceCategories managed={managed} month={month} reload={reload} /><FinanceTrendChart managed={managed} month={month} reload={reload} /></section>;
}
