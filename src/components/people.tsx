"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { personInput, birthdayReminder, anniversaryReminder, followUpReminder, type Person } from "@/lib/people";
import type { Input } from "@/lib/memory";
import { devicePeople, deviceSavePerson, deviceRemovePerson } from "@/lib/client/device-people";
import { Button } from "./ui/button";
import { message } from "./dialogs";
import { PeopleInteractions } from "./people-interactions";

export function People({ managed, writable, reviewReminder, searchSelection = null }: { managed: boolean; writable: boolean; reviewReminder: (draft: Input) => void; searchSelection?: { query: string } | null }) {
  const [extendedAvailable, setExtendedAvailable] = useState(true), [consentAvailable, setConsentAvailable] = useState(true);
  const [interactionPerson, setInteractionPerson] = useState<Person | null>(null);
  const [items, setItems] = useState<Person[]>([]), [query, setQuery] = useState(searchSelection?.query || ""), [page, setPage] = useState(0), [nextPage, setNextPage] = useState<number | null>(null), [loading, setLoading] = useState(false), [editing, setEditing] = useState<Person | null>(null), [creating, setCreating] = useState(false), [confirm, setConfirm] = useState<string | null>(null), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => {
    if (!searchSelection) return;
    setQuery(searchSelection.query); setPage(0); setNextPage(null); setItems([]);
  }, [searchSelection]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true); const params = new URLSearchParams({ q: query, page: String(page) });
      (managed ? json<{ items: Person[]; nextPage: number | null; extended_fields_available?: boolean; ai_consent_available?: boolean }>(`/api/people?${params}`, { signal: controller.signal }) : devicePeople(query, page))
        .then((result) => { if (!controller.signal.aborted) { setItems((current) => page === 0 ? result.items : [...current, ...result.items]); setNextPage(result.nextPage); setExtendedAvailable("extended_fields_available" in result ? result.extended_fields_available !== false : true); setConsentAvailable("ai_consent_available" in result ? result.ai_consent_available !== false : true); } })
        .catch((error) => { if (!controller.signal.aborted) setStatus(message(error)); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [managed, query, page]);
  async function run(fn: () => Promise<void>) { setBusy(true); setStatus(""); try { await fn(); } catch (e) { setStatus(message(e)); } finally { setBusy(false); } }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    void run(async () => {
      const value = personInput.parse({ name: data.get("name"), relationship: data.get("relationship"), email: String(data.get("email") || "").trim(), phone: data.get("phone"), birthday: data.get("birthday") || null, anniversary: data.get("anniversary") || null, occupation: String(data.get("occupation") || ""), interests: String(data.get("interests") || ""), allow_ai: data.has("allow_ai"), notes: data.get("notes") });
      const { anniversary, occupation, interests, allow_ai, ...base } = value;
      const payload = { ...base, ...(extendedAvailable ? { anniversary, occupation, interests } : {}), ...((!managed || consentAvailable) ? { allow_ai } : {}) };
      const saved = managed ? await json<Person>(editing ? `/api/people/${editing.id}` : "/api/people", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }) : await deviceSavePerson(value, editing?.id);
      setItems((current) => [saved, ...current.filter((item) => item.id !== saved.id)]); setInteractionPerson((current) => current?.id === saved.id ? saved : current); setEditing(null); setCreating(false); setStatus("Person saved.");
    });
  }
  return <section className="list-panel module-panel">
    <h2>People</h2><p>{managed ? "Keep personal contact details in your account. AI recall requires both account-level and per-person approval; automatic reminders are not available." : "Contacts stay in this browser profile and are not synchronized or sent to a provider. You can approve individual people for local assistant search in Preferences."}</p><p>Birthday, anniversary and follow-up reminders are one-time drafts at 9:00 AM in your device time zone. February 29 uses February 28 in non-leap years. Review before saving.</p>
    {status && <p role="status">{status}</p>}
    {!extendedAvailable && <p role="status">Apply database migration 014 to enable occupation, interests and anniversary fields.</p>}
    {managed && !consentAvailable && <p role="status">Apply database migration 015 to enable per-person AI approval.</p>}
    {writable && !creating && !editing && <Button onClick={() => setCreating(true)}>Add person</Button>}
    {(creating || editing) && <form key={editing?.id || "new"} className="editor" onSubmit={submit}>
      <label>Name<input name="name" autoFocus required maxLength={150} defaultValue={editing?.name || ""} /></label>
      <label>Relationship<input name="relationship" maxLength={120} defaultValue={editing?.relationship || ""} /></label>
      <label>Email<input name="email" type="email" maxLength={254} defaultValue={editing?.email || ""} /></label>
      <label>Phone<input name="phone" type="tel" maxLength={80} defaultValue={editing?.phone || ""} /></label>
      <label>Birthday<input name="birthday" type="date" defaultValue={editing?.birthday || ""} /></label>
      <label>Anniversary<input name="anniversary" type="date" disabled={!extendedAvailable} defaultValue={editing?.anniversary || ""} /></label>
      <label>Occupation<input name="occupation" maxLength={150} disabled={!extendedAvailable} defaultValue={editing?.occupation || ""} /></label>
      <label>Interests<textarea name="interests" rows={2} maxLength={1000} disabled={!extendedAvailable} defaultValue={editing?.interests || ""} /></label>
      <label className="check-option"><input name="allow_ai" type="checkbox" disabled={managed && !consentAvailable} defaultChecked={editing?.allow_ai || false} /> {managed ? "I approve sending this person's name, relationship, birthday and notes to my AI provider when People access is enabled. Notes may contain sensitive information; email and phone fields are excluded." : "I approve searching this person's name, relationship, birthday and notes in the local assistant when enabled in Preferences. No provider is contacted."}</label>
      <label>Notes<textarea name="notes" rows={4} maxLength={4000} defaultValue={editing?.notes || ""} /></label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => { setCreating(false); setEditing(null); }}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save person"}</Button></footer>
    </form>}
    <label className="editor" style={{ marginTop: 16 }}>Search people by name<input maxLength={120} value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); setItems([]); setNextPage(null); }} /></label>
    {loading && <p role="status">Loading people…</p>}
    {!loading && !items.length && <p>No people found.</p>}
    {items.map((person) => <article key={person.id} className="reminder-row people-row"><div className="reminder-copy"><strong>{person.name}</strong><button className="text-link" onClick={() => setInteractionPerson((current) => current?.id === person.id ? null : person)}>{interactionPerson?.id === person.id ? "Hide interactions" : "View interactions"}</button>{person.relationship && <small>{person.relationship}</small>}{person.allow_ai && <small>{managed ? "Approved for AI recall" : "Approved for local recall"}</small>}{person.email && <p>{person.email}</p>}{person.phone && <p>{person.phone}</p>}{person.birthday && <p>Birthday: {person.birthday}</p>}{person.anniversary && <p>Anniversary: {person.anniversary}</p>}{person.occupation && <p>Occupation: {person.occupation}</p>}{person.interests && <p>Interests: {person.interests}</p>}{person.notes && <p className="body-copy">{person.notes}</p>}</div>
      {writable && <div className="snooze-actions people-actions"><button disabled={busy} onClick={() => { const draft = followUpReminder(person); if (draft) reviewReminder(draft); else setStatus("This person could not be used to prepare a reminder."); }}>Create follow-up reminder</button>{person.birthday && <button disabled={busy} onClick={() => { const draft = birthdayReminder(person); if (draft) reviewReminder(draft); else setStatus("This birthday could not be used to prepare a reminder."); }}>Create birthday reminder</button>}{person.anniversary && <button disabled={busy} onClick={() => { const draft = anniversaryReminder(person); if (draft) reviewReminder(draft); else setStatus("This anniversary could not be used to prepare a reminder."); }}>Create anniversary reminder</button>}<button disabled={busy} onClick={() => { setCreating(false); setEditing(person); }}>Edit</button>{confirm === person.id ? <><button disabled={busy} onClick={() => run(async () => { if (managed) await json(`/api/people/${person.id}`, { method: "DELETE" }); else await deviceRemovePerson(person.id); setItems((current) => current.filter((item) => item.id !== person.id)); if (interactionPerson?.id === person.id) setInteractionPerson(null); setConfirm(null); setStatus("Person deleted."); })}>Confirm delete</button><button onClick={() => setConfirm(null)}>Cancel</button></> : <button disabled={busy} onClick={() => setConfirm(person.id)}>Delete</button>}</div>}</article>)}
    {interactionPerson && <PeopleInteractions key={interactionPerson.id} managed={managed} writable={writable} person={interactionPerson} />}
    {nextPage !== null && <Button variant="outline" disabled={loading || busy} onClick={() => setPage(nextPage)}>Show more people</Button>}
  </section>;
}
