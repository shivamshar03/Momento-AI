import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const script = readFileSync(new URL("../public/appearance.js", import.meta.url), "utf8");
function browser(initial: string | null, dark = false, blocked = false) {
  const handlers: Record<string, (event: { detail?: string; key?: string | null }) => void> = {};
  const media = { matches: dark, addEventListener: (_: string, callback: () => void) => { handlers.media = callback; } };
  let saved = initial;
  const document = { documentElement: { dataset: {} as Record<string, string> } };
  const localStorage = { getItem: () => { if (blocked) throw new Error("blocked"); return saved; }, setItem: (_: string, value: string) => { if (blocked) throw new Error("blocked"); saved = value; } };
  runInNewContext(script, { document, localStorage, matchMedia: () => media, window: { addEventListener: (name: string, callback: typeof handlers[string]) => { handlers[name] = callback; } } });
  return { document, handlers, media, saved: () => saved };
}
test("appearance initializes before paint, follows system and persists manual choices", () => {
  const page = browser(null, true);
  assert.equal(page.document.documentElement.dataset.theme, "dark");
  page.media.matches = false; page.handlers.media({});
  assert.equal(page.document.documentElement.dataset.theme, "light");
  page.handlers["memento:appearance"]({ detail: "dark" });
  assert.equal(page.saved(), "dark");
  assert.equal(page.document.documentElement.dataset.theme, "dark");
  page.media.matches = true; page.handlers.media({});
  assert.equal(page.document.documentElement.dataset.theme, "dark");
  page.handlers["memento:appearance"]({ detail: "invalid" });
  assert.equal(page.saved(), "dark");
  assert.equal(browser(page.saved()).document.documentElement.dataset.theme, "dark");
});
test("appearance handles unavailable storage and synchronizes other tabs", () => {
  const blocked = browser(null, false, true);
  blocked.handlers["memento:appearance"]({ detail: "dark" });
  assert.equal(blocked.document.documentElement.dataset.theme, "dark");
  const page = browser("light", true);
  page.handlers["memento:appearance"]({ detail: "system" });
  page.handlers.storage({ key: "memento.appearance" });
  assert.equal(page.document.documentElement.dataset.theme, "dark");
});
