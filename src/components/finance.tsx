"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceTransactions, deviceSaveTransaction, deviceRemoveTransaction } from "@/lib/client/device-finance";
import { transactionInput, transactionFilters, parseAmount, formatAmount, currencies, type FinanceTransaction, type TransactionFilters, type TransactionInput } from "@/lib/finance";
import { message } from "./dialogs";
import { Button } from "./ui/button";
import { FinanceMonthlySummary } from "./finance-summary";
import { FinanceReceipt } from "./finance-receipt";
import { transactionCsv } from "@/lib/finance-export";
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
export function Finance({ managed, writable, initialDraft }: { managed: boolean; writable: boolean; initialDraft?: TransactionInput }) {
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [dates, setDates] = useState<{ from?: string; to?: string }>({});
  const [draft, setDraft] = useState<TransactionInput | undefined>(initialDraft);
  const [kind, setKind] = useState<"" | "income" | "expense">(""), [currency, setCurrency] = useState<"" | (typeof currencies)[number]>("");
  const [items, setItems] = useState<FinanceTransaction[]>([]), [page, setPage] = useState(0), [next, setNext] = useState<number | null>(null), [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<FinanceTransaction | null>(null), [creating, setCreating] = useState(Boolean(initialDraft && writable)), [confirm, setConfirm] = useState<string | null>(null), [loading, setLoading] = useState(true), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => { let active = true; const controller = new AbortController(); setLoading(true); setFailed(false);
    const filters: TransactionFilters = { ...(kind ? { kind } : {}), ...(currency ? { currency } : {}), ...dates }, params = new URLSearchParams({ page: String(page), ...filters });
    (managed ? json<{ items: FinanceTransaction[]; nextPage: number | null }>(`/api/finance/transactions?${params}`, { signal: controller.signal }) : deviceTransactions(page, filters)).then((result) => { if (active) { setItems(result.items); setNext(result.nextPage); } }).catch((error) => { if (active) { setItems([]); setNext(null); setFailed(true); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); return () => { active = false; controller.abort(); };
  }, [managed, page, reload, kind, currency, dates]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (error) { setStatus(message(error)); } finally { setBusy(false); } }
  function exportPage() { const url = URL.createObjectURL(new Blob([transactionCsv(items)], { type: "text/csv;charset=utf-8" })), anchor = document.createElement("a"); anchor.href = url; anchor.download = "memento-transactions-page.csv"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
  function filterDates(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); const value = transactionFilters.safeParse({ from: String(data.get("from") || "") || undefined, to: String(data.get("to") || "") || undefined }); if (!value.success) { setStatus("Enter valid dates with the start on or before the end."); return; } setStatus(""); setPage(0); setItems([]); setNext(null); setDates({ ...(value.data.from ? { from: value.data.from } : {}), ...(value.data.to ? { to: value.data.to } : {}) }); }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); void run(async () => {
    const value = transactionInput.parse({ kind: data.get("kind"), description: data.get("description"), amount_minor: parseAmount(String(data.get("amount") || "")), currency: data.get("currency"), category: data.get("category"), transaction_date: data.get("transaction_date"), notes: data.get("notes") });
    if (managed) await json(editing ? `/api/finance/transactions/${editing.id}` : "/api/finance/transactions", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }); else await deviceSaveTransaction(value, editing?.id);
    setEditing(null); setCreating(false); setDraft(undefined); setPage(0); setReload((n) => n + 1); setStatus("Transaction saved.");
  }); }
  return <section className="list-panel" style={{ padding: 20 }}><h2>Personal finance</h2><p>Record income and expenses manually. Amounts are stored in the selected currency; there is no currency conversion or bank connection. {managed ? "Your records are private to your account." : "Records stay in this browser profile and are not synchronized."}</p>
    <FinanceMonthlySummary managed={managed} writable={writable} reload={reload} />
    {status && <p role="status">{status}</p>}{loading && <p role="status">Loading transactions…</p>}
    {writable && !failed && !creating && !editing && <Button disabled={loading} onClick={() => { setDraft(undefined); setCreating(true); }}>Add transaction</Button>}
    {(creating || editing) && <form className="editor" key={editing?.id || "new"} onSubmit={submit}>
      <label>Type<select name="kind" defaultValue={editing?.kind || draft?.kind || "expense"}><option value="expense">Expense</option><option value="income">Income</option></select></label>
      <label>Description<input name="description" maxLength={150} required defaultValue={editing?.description || draft?.description || ""} /></label>
      <label>Amount<input name="amount" inputMode="decimal" required defaultValue={editing ? formatAmount(editing.amount_minor) : draft ? formatAmount(draft.amount_minor) : ""} placeholder="0.00" /></label>
      <label>Currency<select name="currency" defaultValue={editing?.currency || draft?.currency || "INR"}>{currencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}</select></label>
      <label>Category<input name="category" maxLength={100} required defaultValue={editing?.category || draft?.category || ""} placeholder="Food, salary, travel…" /></label>
      <label>Date<input name="transaction_date" type="date" min="0001-01-01" required defaultValue={editing?.transaction_date || draft?.transaction_date || today()} /></label>
      <label>Notes<textarea name="notes" maxLength={2000} defaultValue={editing?.notes || draft?.notes || ""} /></label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); setDraft(undefined); }}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save transaction"}</Button></footer>
    </form>}
    <p>These filters apply to the transaction list; monthly totals and budgets include all transactions.</p><label>Transaction type<select value={kind} onChange={(event) => { setKind(event.target.value as typeof kind); setPage(0); setItems([]); setNext(null); }}><option value="">All types</option><option value="income">Income</option><option value="expense">Expenses</option></select></label><label>Transaction currency<select value={currency} onChange={(event) => { setCurrency(event.target.value as typeof currency); setPage(0); setItems([]); setNext(null); }}><option value="">All currencies</option>{currencies.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
    <form className="editor" onSubmit={filterDates} onReset={() => { setDates({}); setPage(0); setItems([]); setNext(null); setStatus(""); }}><label>From date<input name="from" type="date" min="0001-01-01" max="9999-12-31" /></label><label>Through date<input name="to" type="date" min="0001-01-01" max="9999-12-31" /></label><footer><Button>Apply dates</Button><Button type="reset" variant="outline">Clear dates</Button></footer></form>
    <p>Export downloads only the transactions currently shown on this page, including their notes.</p><Button variant="outline" type="button" disabled={loading || failed || !items.length} onClick={exportPage}>Export this page as CSV</Button>
    {!loading && !failed && !items.length && <p>No transactions on this page.</p>}
    {items.map((item) => <article key={item.id} className="reminder-row"><div className="reminder-copy"><strong>{item.description}</strong><small>{item.transaction_date} · {item.category} · {item.kind}</small><p>{item.currency} {formatAmount(item.amount_minor)}</p>{item.notes && <p className="body-copy">{item.notes}</p>}<button className="text-link" onClick={() => setReceiptId(receiptId === item.id ? null : item.id)}>{receiptId === item.id ? "Hide receipt" : "View receipt"}</button>{receiptId === item.id && <FinanceReceipt transactionId={item.id} managed={managed} writable={writable} />}</div>{writable && <div className="snooze-actions"><button disabled={busy} onClick={() => { setCreating(false); setDraft(undefined); setEditing(item); }}>Edit</button>{confirm === item.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/finance/transactions/${item.id}`, { method: "DELETE" }); else await deviceRemoveTransaction(item.id); setConfirm(null); if (receiptId === item.id) setReceiptId(null); if (editing?.id === item.id) setEditing(null); setPage(0); setReload((n) => n + 1); setStatus("Transaction deleted."); })}>Confirm delete transaction and receipt link</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(item.id)}>Delete</button>}</div>}</article>)}
    <footer><Button variant="outline" disabled={loading || busy || page === 0} onClick={() => setPage(page - 1)}>Previous</Button>{next !== null && <Button variant="outline" disabled={loading || busy} onClick={() => setPage(next)}>Next</Button>}</footer>
  </section>;
}
