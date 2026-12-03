"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceInventory, deviceSaveInventory, deviceRemoveInventory, deviceInventoryHistory, deviceLocations } from "@/lib/client/device";
import { inventoryInput, parseRupees, formatRupees, warrantyReminder, type Inventory, type InventoryLocationHistory } from "@/lib/inventory";
import type { Input, Memory } from "@/lib/memory";
import { locationPaths, type Location } from "@/lib/locations";
import { Button } from "./ui/button";
import { InventoryLoans } from "./inventory-loans";

export function InventoryDetails({ item, managed, writable, reviewReminder }: { item: Memory; managed: boolean; writable: boolean; reviewReminder: (draft: Input) => void }) {
  const id = item.id;
  const [locations, setLocations] = useState<Location[]>([]), [locationStatus, setLocationStatus] = useState(""), [location, setLocation] = useState("");
  const [showLoans, setShowLoans] = useState(false);
  const [history, setHistory] = useState<InventoryLocationHistory[]>([]), [showHistory, setShowHistory] = useState(false);
  const [details, setDetails] = useState<Inventory | null>(null), [editing, setEditing] = useState(false), [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => {
    let active = true;
    (managed ? json<Inventory>(`/api/memories/${id}/inventory`) : deviceInventory(id)).then((value) => { if (active) setDetails(value); }).catch((error) => { if (active) setStatus(error instanceof Error ? error.message : "Item details could not be loaded."); });
    return () => { active = false; };
  }, [managed, id]);
  useEffect(() => {
    if (!editing) return;
    let active = true;
    (managed ? json<Location[]>("/api/locations") : deviceLocations()).then((rows) => { if (active) setLocations(rows); }).catch(() => { if (active) setLocationStatus("Saved locations are unavailable. You can still enter a location manually."); });
    return () => { active = false; };
  }, [editing, managed]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setStatus("");
    void (async () => {
      try {
        const value = inventoryInput.parse({ location: data.get("location"), purchase_date: data.get("purchase_date") || null, price_paise: parseRupees(String(data.get("price") || "")), serial_number: data.get("serial_number"), warranty_until: data.get("warranty_until") || null });
        const saved = managed ? await json<Inventory>(`/api/memories/${id}/inventory`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }) : await deviceSaveInventory(id, value);
        setDetails(saved); setEditing(false); setHistory([]); setShowHistory(false); setStatus("Item details saved.");
      } catch (error) { setStatus(error instanceof Error ? error.message : "Item details could not be saved."); } finally { setBusy(false); }
    })();
  }
  return <section className="inventory-details"><h4>Item details</h4><p>These fields are separate from the item's notes and are not currently included in assistant search.</p>
    {status && <p role="status">{status}</p>}
    {details && !editing && details.persisted && <><Button variant="outline" onClick={() => setShowLoans((value) => !value)}>{showLoans ? "Hide lending history" : "View lending history"}</Button>{showLoans && <InventoryLoans item={item} managed={managed} writable={writable} reviewReminder={reviewReminder} />}</>}
    {details && (editing ? <form className="editor" onSubmit={submit}>
      <label>Current location<input name="location" maxLength={500} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Home / room / drawer" /></label>
      <label>Copy a saved location path<select defaultValue="" onChange={(event) => { const selected = locationPaths(locations).find((row) => row.id === event.target.value); if (selected && selected.path.length <= 500) { setLocation(selected.path); setLocationStatus(""); } else if (selected) setLocationStatus("This path is longer than 500 characters. Enter a shorter location manually."); }}><option value="">Choose a location</option>{locationPaths(locations).map((row) => <option key={row.id} value={row.id}>{row.path}</option>)}</select></label>
      <p>The path is copied as text; later directory changes do not update this item.</p>{locationStatus && <p role="status">{locationStatus}</p>}
      <label>Purchase date<input name="purchase_date" type="date" defaultValue={details.purchase_date || ""} /></label>
      <label>Purchase price in INR<input name="price" inputMode="decimal" placeholder="0.00" defaultValue={formatRupees(details.price_paise)} /></label>
      <label>Serial number<input name="serial_number" maxLength={200} defaultValue={details.serial_number} /></label>
      <label>Warranty expiry<input name="warranty_until" type="date" defaultValue={details.warranty_until || ""} /></label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(false)}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save item details"}</Button></footer>
    </form> : <><p>Location: {details.location || "Not set"}</p>{details.purchase_date && <p>Purchased: {details.purchase_date}</p>}{details.price_paise !== null && <p>Price: ₹{formatRupees(details.price_paise)}</p>}{details.serial_number && <p>Serial number: {details.serial_number}</p>}{details.warranty_until && <><p>Warranty expires: {details.warranty_until}</p>{writable && <Button variant="outline" onClick={() => { const draft = warrantyReminder(item, details.warranty_until); if (draft) reviewReminder(draft); else setStatus("The expiry date at 9:00 AM has passed or is invalid. Create a reminder manually if needed."); }}>Prepare warranty reminder</Button>}<p>Reminder drafts use 9:00 AM on the expiry date in your device time zone and must be reviewed and saved.</p></>}{details.persisted && <Button variant="outline" disabled={busy} onClick={() => { if (showHistory) { setShowHistory(false); return; } setBusy(true); setStatus(""); void (async () => { try { const data = managed ? await json<InventoryLocationHistory[]>(`/api/memories/${id}/inventory/history`) : await deviceInventoryHistory(id); setHistory(data); setShowHistory(true); } catch (error) { setStatus(error instanceof Error ? error.message : "Location history could not be loaded."); } finally { setBusy(false); } })(); }}> {showHistory ? "Hide location history" : "View location history"}</Button>}{showHistory && <div><p>Only changes recorded after location history was enabled appear here.</p>{history.length ? history.map((entry) => <p key={entry.id}>{new Date(entry.changed_at).toLocaleString()}: {entry.old_location || "Not set"} → {entry.new_location || "Not set"}</p>) : <p>No location changes recorded.</p>}</div>}{writable && <><Button variant="outline" onClick={() => { setLocation(details.location); setLocationStatus(""); setEditing(true); }}>Edit item details</Button>{details.persisted && (confirm ? <><p>Remove these structured details and their location and lending history? The original item notes remain.</p><Button disabled={busy} onClick={() => { setBusy(true); setStatus(""); void (async () => { try { if (managed) await json(`/api/memories/${id}/inventory`, { method: "DELETE" }); else await deviceRemoveInventory(id); setDetails({ ...details, location: "", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null, persisted: false }); setConfirm(false); setHistory([]); setShowHistory(false); setShowLoans(false); setStatus("Item details removed."); } catch (error) { setStatus(error instanceof Error ? error.message : "Item details could not be removed."); } finally { setBusy(false); } })(); }}>Confirm removal</Button><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button></> : <Button variant="outline" onClick={() => setConfirm(true)}>Remove item details</Button>)}</>}</>)}
  </section>;
}
