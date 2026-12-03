"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceSubscriptions, deviceSaveSubscription, deviceRemoveSubscription } from "@/lib/client/device-subscriptions";
import { subscriptionInput, subscriptionReminder, subscriptionExpenseDraft, nextRenewalDate, type Subscription } from "@/lib/subscriptions";
import { currencies, formatAmount, parseAmount, type TransactionInput } from "@/lib/finance";
import type { Input } from "@/lib/memory";
import { message } from "./dialogs";
import { Button } from "./ui/button";
import { SubscriptionEstimates } from "./subscription-estimates";
export function Subscriptions({ managed, writable, reviewReminder, reviewExpense }: { managed: boolean; writable: boolean; reviewReminder: (draft: Input) => void; reviewExpense: (draft: TransactionInput) => void }) {
  const [proposedRenewal, setProposedRenewal] = useState<string | undefined>();
  const [items, setItems] = useState<Subscription[]>([]), [page, setPage] = useState(0), [next, setNext] = useState<number | null>(null), [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<Subscription | null>(null), [creating, setCreating] = useState(false), [confirm, setConfirm] = useState<string | null>(null), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setFailed(false);
    (managed ? json<{ items: Subscription[]; nextPage: number | null }>(`/api/subscriptions?page=${page}`, { signal: controller.signal }) : deviceSubscriptions(page)).then((result) => { if (active) { setItems(result.items); setNext(result.nextPage); } }).catch((error) => { if (active) { setItems([]); setNext(null); setFailed(true); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, page, reload]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); void run(async () => {
    const value = subscriptionInput.parse({ name: data.get("name"), amount_minor: parseAmount(String(data.get("amount") || "")), currency: data.get("currency"), frequency: data.get("frequency"), renewal_date: data.get("renewal_date"), cancelled: data.has("cancelled"), notes: data.get("notes") });
    if (managed) await json(editing ? `/api/subscriptions/${editing.id}` : "/api/subscriptions", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }); else await deviceSaveSubscription(value, editing?.id);
    setEditing(null); setCreating(false); setProposedRenewal(undefined); setPage(0); setReload((n) => n + 1); setStatus("Subscription saved.");
  }); }
  return <section className="list-panel" style={{ padding: 20 }}><h2>Subscriptions</h2><p>Track subscription details manually. Renewal dates do not advance automatically. A proposed next date is based on the current saved date and must be reviewed and saved; month-end dates clamp to the last day of the next month, and marking a record cancelled does not cancel the service. No payments, expense entries or notifications are created automatically. Reminder drafts use 9:00 AM on the renewal date in your device time zone and must be reviewed and saved. {managed ? "Records are private to your account." : "Records stay in this browser profile and are not synchronized."}</p>
    <SubscriptionEstimates managed={managed} reload={reload} />
    {status && <p role="status">{status}</p>}{loading && <p role="status">Loading subscriptions…</p>}
    {writable && !failed && !creating && !editing && <Button disabled={loading} onClick={() => { setProposedRenewal(undefined); setCreating(true); }}>Add subscription</Button>}
    {(creating || editing) && <form className="editor" key={`${editing?.id || "new"}:${proposedRenewal || ""}`} onSubmit={submit}>
      <label>Name<input name="name" maxLength={150} required defaultValue={editing?.name || ""} /></label><label>Amount<input name="amount" inputMode="decimal" required defaultValue={editing ? formatAmount(editing.amount_minor) : ""} placeholder="0.00" /></label>
      <label>Currency<select name="currency" defaultValue={editing?.currency || "INR"}>{currencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}</select></label>
      <label>Billing frequency<select name="frequency" defaultValue={editing?.frequency || "monthly"}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
      <label>Next renewal date<input name="renewal_date" type="date" min="0001-01-01" required defaultValue={proposedRenewal || editing?.renewal_date || ""} /></label>
      <label className="check-option"><input name="cancelled" type="checkbox" defaultChecked={editing?.cancelled || false} /> Mark as cancelled in Memento</label>
      <label>Notes<textarea name="notes" maxLength={2000} defaultValue={editing?.notes || ""} /></label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); setProposedRenewal(undefined); }}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save subscription"}</Button></footer>
    </form>}
    {!loading && !failed && !items.length && <p>No subscriptions on this page.</p>}
    {items.map((item) => <article key={item.id} className="reminder-row"><div className="reminder-copy"><strong>{item.name}</strong><small>{item.cancelled ? "Cancelled" : "Active"} · {item.frequency} · renewal {item.renewal_date}</small><p>{item.currency} {formatAmount(item.amount_minor)}</p>{item.notes && <p className="body-copy">{item.notes}</p>}</div>{writable && <div className="snooze-actions">{!item.cancelled && <button disabled={busy} onClick={() => { const draft = subscriptionExpenseDraft(item); if (draft) reviewExpense(draft); }}>Review expense draft</button>}{!item.cancelled && <button disabled={busy} onClick={() => { const draft = subscriptionReminder(item); if (draft) reviewReminder(draft); else setStatus("The renewal date at 9:00 AM has passed or is invalid. Create a reminder manually if needed."); }}>Prepare renewal reminder</button>}{!item.cancelled && <button disabled={busy} onClick={() => { const proposed = nextRenewalDate(item); if (proposed) { setCreating(false); setProposedRenewal(proposed); setEditing(item); } else setStatus("The next renewal date could not be calculated. Edit the date manually."); }}>Prepare next renewal date</button>}<button disabled={busy} onClick={() => { setCreating(false); setProposedRenewal(undefined); setEditing(item); }}>Edit</button>{confirm === item.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/subscriptions/${item.id}`, { method: "DELETE" }); else await deviceRemoveSubscription(item.id); setConfirm(null); if (editing?.id === item.id) setEditing(null); setPage(0); setReload((n) => n + 1); setStatus("Subscription record deleted."); })}>Confirm delete</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.id)}>Delete</button>}</div>}</article>)}
    <footer><Button variant="outline" disabled={loading || busy || page === 0} onClick={() => setPage(page - 1)}>Previous</Button>{next !== null && <Button variant="outline" disabled={loading || busy} onClick={() => setPage(next)}>Next</Button>}</footer>
  </section>;
}
