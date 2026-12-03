"use client";
import { useEffect, useState, type FormEvent } from "react";
import { json } from "@/lib/client/workspace";
import { deviceInventory, deviceSaveInventory, deviceRemoveInventory } from "@/lib/client/device";
import { inventoryInput, parseRupees, formatRupees, type Inventory } from "@/lib/inventory";
import { Button } from "./ui/button";

export function InventoryDetails({ id, managed, writable }: { id: string; managed: boolean; writable: boolean }) {
  const [details, setDetails] = useState<Inventory | null>(null), [editing, setEditing] = useState(false), [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  useEffect(() => {
    let active = true;
    (managed ? json<Inventory>(`/api/memories/${id}/inventory`) : deviceInventory(id)).then((value) => { if (active) setDetails(value); }).catch((error) => { if (active) setStatus(error instanceof Error ? error.message : "Item details could not be loaded."); });
    return () => { active = false; };
  }, [managed, id]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setStatus("");
    void (async () => {
      try {
        const value = inventoryInput.parse({ location: data.get("location"), purchase_date: data.get("purchase_date") || null, price_paise: parseRupees(String(data.get("price") || "")), serial_number: data.get("serial_number"), warranty_until: data.get("warranty_until") || null });
        const saved = managed ? await json<Inventory>(`/api/memories/${id}/inventory`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }) : await deviceSaveInventory(id, value);
        setDetails(saved); setEditing(false); setStatus("Item details saved.");
      } catch (error) { setStatus(error instanceof Error ? error.message : "Item details could not be saved."); } finally { setBusy(false); }
    })();
  }
  return <section className="inventory-details"><h4>Item details</h4><p>These fields are separate from the item's notes and are not currently included in assistant search.</p>
    {status && <p role="status">{status}</p>}
    {details && (editing ? <form className="editor" onSubmit={submit}>
      <label>Current location<input name="location" maxLength={500} defaultValue={details.location} placeholder="Home / room / drawer" /></label>
      <label>Purchase date<input name="purchase_date" type="date" defaultValue={details.purchase_date || ""} /></label>
      <label>Purchase price in INR<input name="price" inputMode="decimal" placeholder="0.00" defaultValue={formatRupees(details.price_paise)} /></label>
      <label>Serial number<input name="serial_number" maxLength={200} defaultValue={details.serial_number} /></label>
      <label>Warranty expiry<input name="warranty_until" type="date" defaultValue={details.warranty_until || ""} /></label>
      <footer><Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(false)}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save item details"}</Button></footer>
    </form> : <><p>Location: {details.location || "Not set"}</p>{details.purchase_date && <p>Purchased: {details.purchase_date}</p>}{details.price_paise !== null && <p>Price: ₹{formatRupees(details.price_paise)}</p>}{details.serial_number && <p>Serial number: {details.serial_number}</p>}{details.warranty_until && <p>Warranty expires: {details.warranty_until}</p>}{writable && <><Button variant="outline" onClick={() => setEditing(true)}>Edit item details</Button>{details.persisted && (confirm ? <><p>Remove these structured details? The original item notes remain.</p><Button disabled={busy} onClick={() => { setBusy(true); setStatus(""); void (async () => { try { if (managed) await json(`/api/memories/${id}/inventory`, { method: "DELETE" }); else await deviceRemoveInventory(id); setDetails({ ...details, location: "", purchase_date: null, price_paise: null, serial_number: "", warranty_until: null, persisted: false }); setConfirm(false); setStatus("Item details removed."); } catch (error) { setStatus(error instanceof Error ? error.message : "Item details could not be removed."); } finally { setBusy(false); } })(); }}>Confirm removal</Button><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button></> : <Button variant="outline" onClick={() => setConfirm(true)}>Remove item details</Button>)}</>}</>)}
  </section>;
}
