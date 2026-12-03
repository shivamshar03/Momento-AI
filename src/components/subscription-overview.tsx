"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceUpcomingSubscriptions } from "@/lib/client/device-subscriptions";
import { formatAmount } from "@/lib/finance";
import type { Subscription } from "@/lib/subscriptions";
import { SubscriptionEstimates } from "./subscription-estimates";
type Upcoming = Pick<Subscription, "id" | "name" | "renewal_date" | "amount_minor" | "currency" | "frequency">;
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
export function SubscriptionOverview({ managed, go }: { managed: boolean; go: (view: string) => void }) {
  const [items, setItems] = useState<Upcoming[]>([]), [more, setMore] = useState(false), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false);
  useEffect(() => { let active = true; const controller = new AbortController(), day = today();
    (managed ? json<{ items: Upcoming[]; more: boolean }>(`/api/subscriptions/upcoming?${new URLSearchParams({ day })}`, { signal: controller.signal }) : deviceUpcomingSubscriptions(day)).then((data) => { if (active) { setItems(data.items); setMore(data.more); } }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed]);
  return <section className="list-panel" style={{ padding: 20, marginTop: 20 }}><h2>Subscriptions</h2><p>Next 30 calendar days, starting today. Renewal dates are maintained manually.</p>{loading && <p role="status">Loading upcoming renewals…</p>}{failed && <p role="status">Upcoming renewals are unavailable. Check subscription setup.</p>}{!loading && !failed && !items.length && <p>No renewals in the next 30 days.</p>}{!loading && items.map((item) => <p key={item.id}>{item.renewal_date} · {item.name} · {item.currency} {formatAmount(item.amount_minor)} ({item.frequency})</p>)}{more && <p>More renewals are available in Subscriptions.</p>}<SubscriptionEstimates managed={managed} reload={0} /><button className="text-link" onClick={() => go("Subscriptions")}>View subscriptions</button></section>;
}
