"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { deviceJournalTitleSearch } from "@/lib/client/device-journal";
import type { JournalSearchSummary } from "@/lib/journal";
import { Button } from "./ui/button";
export function SearchJournalResults({ query, managed, scope, select }: { query: string; managed: boolean; scope: string | null; select: (title: string) => void }) {
  const [items, setItems] = useState<JournalSearchSummary[]>([]), [page, setPage] = useState(0), [next, setNext] = useState<number | null>(null), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!scope) return;
    const controller = new AbortController(); setLoading(true); setFailed(false);
    const timer = setTimeout(() => {
      (managed ? json<{ items: JournalSearchSummary[]; nextPage: number | null }>("/api/journal/title-search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, page }), signal: controller.signal }) : deviceJournalTitleSearch(query, page))
        .then((result) => { if (!controller.signal.aborted) { setItems((old) => page === 0 ? result.items : [...old, ...result.items]); setNext(result.nextPage); } })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, managed, scope, page, retry]);
  return <div className="search-people"><h3>Journal titles</h3>{!scope && <p>Journal search requires an updated session. Refresh the workspace to try again.</p>}{loading && <p role="status">Searching journal titles…</p>}{failed && <p role="alert">Journal search is unavailable. <button type="button" className="text-link" onClick={() => setRetry((value) => value + 1)}>Try again</button></p>}{scope && !loading && !failed && !items.length && <p>No journal titles match.</p>}{items.map((entry) => <button key={entry.id} type="button" data-search-result onClick={() => select(entry.title)}><span><strong>{entry.title}</strong><small>{entry.entry_date} · Search in Journal</small></span></button>)}{next !== null && <Button type="button" variant="outline" disabled={loading} onClick={() => setPage(next)}>Show more journal titles</Button>}</div>;
}
