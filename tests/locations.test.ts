import { test } from "node:test";
import assert from "node:assert/strict";
import { locationCreate, locationPaths, type Location } from "../src/lib/locations";

test("nested location paths are validated and safely resolved", () => {
  assert.equal(locationCreate.safeParse({ name: " ", parent_id: null }).success, false);
  assert.equal(locationCreate.safeParse({ name: "Desk", parent_id: "invalid" }).success, false);
  const now = new Date().toISOString();
  const root: Location = { id: crypto.randomUUID(), name: "Home", parent_id: null, created: now, updated: now };
  const child: Location = { ...root, id: crypto.randomUUID(), name: "Desk", parent_id: root.id };
  assert.equal(locationPaths([child, root]).find((row) => row.id === child.id)?.path, "Home / Desk");
  assert.equal(locationPaths([{ ...root, parent_id: child.id }, child]).length, 2);
});
