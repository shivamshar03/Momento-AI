"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceSubscriptionEstimates } from "@/lib/client/device-subscriptions";
import { formatMinorTotal } from "@/lib/finance";
import type { SubscriptionEstimate } from "@/lib/subscriptions";
import { message } from "./dialogs";
export function SubscriptionEstimates({ managed, reload, nested = false }: { managed: boolean; reload: number; nested?: boolean }) {
  const [loadedReload, setLoadedReload] = useState(-1), [rows, setRows] = useState<SubscriptionEstimate[]>([]), [loading, setLoading] = useState(true), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setStatus("");
    (managed ? json<SubscriptionEstimate[]>("/api/subscriptions/estimate", { signal: controller.signal }) : deviceSubscriptionEstimates()).then((result) => { if (active) { setRows(result); setLoadedReload(reload); } }).catch((error) => { if (active) { setRows([]); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, reload]);
  return <section>{nested ? <h4>Estimated monthly cost</h4> : <h3>Estimated monthly cost</h3>}<p>Active records only. Weekly amounts are annualized at 52 weeks and yearly amounts divided by 12; the total is rounded to the nearest minor unit. Currencies stay separate. This is not a bill forecast and does not account for renewal dates or price changes.</p>{loading && <p role="status">Loading estimates…</p>}{status && <p role="status">{status}</p>}{!loading && loadedReload === reload && !status && !rows.length && <p>No active subscriptions.</p>}{!loading && loadedReload === reload && rows.map((row) => <p key={row.currency}>{row.currency} {formatMinorTotal(row.monthly_minor)} per month · {row.subscription_count} active {row.subscription_count === 1 ? "record" : "records"}</p>)}</section>;
}
