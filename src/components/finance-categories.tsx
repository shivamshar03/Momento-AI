"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceFinanceCategories } from "@/lib/client/device-finance";
import { formatMinorTotal, type CategorySummary } from "@/lib/finance";
import { message } from "./dialogs";
export function FinanceCategories({ managed, month, reload }: { managed: boolean; month: string; reload: number }) {
  const [loadedMonth, setLoadedMonth] = useState(""), [rows, setRows] = useState<CategorySummary[]>([]), [loading, setLoading] = useState(true), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setStatus("");
    (managed ? json<CategorySummary[]>(`/api/finance/categories?${new URLSearchParams({ month })}`, { signal: controller.signal }) : deviceFinanceCategories(month)).then((result) => { if (active) { setRows(result); setLoadedMonth(month); } }).catch((error) => { if (active) { setRows([]); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, month, reload]);
  return <section><h4>Spending by category</h4><p>The top 20 categories per currency are shown; additional categories are combined. Income and currency conversion are excluded.</p>{loading && <p role="status">Loading categories…</p>}{status && <p role="status">{status}</p>}{!loading && loadedMonth === month && !status && !rows.length && <p>No expenses in this month.</p>}{!loading && loadedMonth === month && rows.map((row) => <p key={`${row.currency}:${row.is_other ? "other" : `category:${row.category}`}`}>{row.currency} · {row.is_other ? "Other categories" : row.category}: {formatMinorTotal(row.total_minor)}</p>)}</section>;
}
