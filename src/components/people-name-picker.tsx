"use client";
import { useEffect, useState } from "react";
import { json } from "@/lib/client/workspace";
import { devicePeople } from "@/lib/client/device-people";
import type { Person } from "@/lib/people";
import { message } from "./dialogs";
import { Button } from "./ui/button";

/** Copies a name only; lending records do not hold a contact reference. */
export function PeopleNamePicker({ managed, choose, close }: { managed: boolean; choose: (name: string) => void; close: () => void }) {
  const [query, setQuery] = useState(""), [page, setPage] = useState(0), [items, setItems] = useState<Person[]>([]), [next, setNext] = useState<number | null>(null), [loading, setLoading] = useState(false), [status, setStatus] = useState("");
  useEffect(() => {
    let active = true; const controller = new AbortController();
    const timer = setTimeout(() => { setLoading(true); setStatus(""); const params = new URLSearchParams({ q: query, page: String(page) }); (managed ? json<{ items: Person[]; nextPage: number | null }>(`/api/people?${params}`, { signal: controller.signal }) : devicePeople(query, page)).then((result) => { if (active) { setItems(result.items); setNext(result.nextPage); } }).catch((error) => { if (active) { setItems([]); setNext(null); setStatus(message(error)); } }).finally(() => { if (active) setLoading(false); }); }, 250);
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [managed, page, query]);
  return <div><label>Search saved people<input value={query} maxLength={120} onChange={(event) => { setQuery(event.target.value); setPage(0); setItems([]); setNext(null); }} /></label><p>Choosing a person copies their name. Later contact changes will not update this lending record.</p>{status && <p role="status">{status}</p>}{loading && <p role="status">Loading people…</p>}{!loading && !status && !items.length && <p>No people found.</p>}{items.map((person) => <p key={person.id}><button type="button" className="text-link" onClick={() => choose(person.name)}>{person.name}{person.relationship && ` · ${person.relationship}`}</button></p>)}<Button type="button" variant="outline" disabled={loading || page === 0} onClick={() => setPage(page - 1)}>Previous people</Button>{next !== null && <Button type="button" variant="outline" disabled={loading} onClick={() => setPage(next)}>More people</Button>}<Button type="button" variant="outline" onClick={close}>Close people search</Button></div>;
}
