import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  deviceFile,
  deviceList,
  deviceRemove,
  deviceSave,
} from "../src/lib/client/device";
import {
  fileLimit,
  inputSchema,
  searchMemories,
  type Input,
} from "../src/lib/memory";

const base: Input = {
  title: "Weekend map",
  kind: "Note",
  collection: "Personal",
  content: "In the green bag",
  url: "",
  due: null,
  done: false,
  pinned: false,
};
test("a device creates one starter workspace and retrieves the saved location", async () => {
  const [first, second] = await Promise.all([deviceList(), deviceList()]);
  assert.equal(first.length, 15);
  assert.deepEqual(first, second);
  assert.equal(
    searchMemories(first, "Where is my passport?")[0].title,
    "Where I keep my passport",
  );
});
test("create, pin, edit, and delete a memory", async () => {
  const created = await deviceSave(base);
  const saved = await deviceSave(
    { ...base, pinned: true, title: "Travel map" },
    created.id,
  );
  assert.equal(created.created, saved.created);
  assert.equal(
    (await deviceList()).find((m) => m.id === created.id)?.pinned,
    true,
  );
  await deviceRemove(created.id);
  assert.equal(
    (await deviceList()).some((m) => m.id === created.id),
    false,
  );
  await assert.rejects(deviceSave(base, created.id));
});
test("record and attachment are stored and removed together", async () => {
  const value = { ...base, kind: "File" as const },
    attachment = new File(["map contents"], "map.txt");
  const saved = await deviceSave(value, undefined, attachment);
  assert.equal(saved.filename, "map.txt");
  assert.equal(await (await deviceFile(saved.id))?.text(), "map contents");
  await deviceSave({ ...value, content: "Map legend" }, saved.id);
  assert.equal(await (await deviceFile(saved.id))?.text(), "map contents");
  await deviceRemove(saved.id);
  assert.equal(await deviceFile(saved.id), undefined);
  await assert.rejects(deviceSave(value));
  await assert.rejects(
    deviceSave(
      value,
      undefined,
      new File([new Uint8Array(fileLimit + 1)], "large.bin"),
    ),
  );
});
test("reminder date, completion, and input validation", async () => {
  const due = new Date().toISOString();
  const reminder = await deviceSave({ ...base, kind: "Reminder", due });
  const done = await deviceSave({ ...reminder, done: true }, reminder.id);
  assert.equal(done.done, true);
  assert.equal(done.due, due);
  await deviceRemove(done.id);
  for (const invalid of [
    { title: " " },
    { kind: "Reminder", due: null },
    { kind: "Link", url: "javascript:void(0)" },
  ])
    assert.equal(inputSchema.safeParse({ ...base, ...invalid }).success, false);
});
