import { z } from "zod";
export const locationName = z.string().trim().min(1, "Enter a location name.").max(100);
export const locationCreate = z.object({ name: locationName, parent_id: z.string().uuid().nullable() });
export type Location = { id: string; parent_id: string | null; name: string; created: string; updated: string };
/** Build paths defensively even if records were imported with missing parents or cycles. */
export function locationPaths(locations: Location[]) {
  const byId = new Map(locations.map((location) => [location.id, location]));
  return locations.map((location) => {
    const parts: string[] = [], seen = new Set<string>();
    let current: Location | undefined = location;
    while (current && !seen.has(current.id)) { seen.add(current.id); parts.unshift(current.name); current = current.parent_id ? byId.get(current.parent_id) : undefined; }
    return { ...location, path: parts.join(" / ") };
  }).sort((a, b) => a.path.localeCompare(b.path) || a.id.localeCompare(b.id));
}
