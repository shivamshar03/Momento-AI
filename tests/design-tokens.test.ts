import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/design-tokens.css", import.meta.url), "utf8");
function color(name: string, source = css) {
  const value = source.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`))?.[1];
  assert.ok(value, `Missing color token: ${name}`);
  return value;
}
function luminance(hex: string) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
test("shared light palette maintains text contrast for standard surfaces", () => {
  for (const [foreground, background] of [["text", "surface"], ["text-muted", "surface"], ["text", "background"], ["on-accent", "accent"], ["danger", "danger-soft"]]) {
    assert.ok(contrast(color(foreground), color(background)) >= 4.5, `${foreground} on ${background} must reach 4.5:1`);
  }
});


test("dark palette maintains text contrast for standard surfaces", () => {
  const dark = css.slice(css.indexOf('html[data-theme="dark"]'));
  for (const [foreground, background] of [["text", "surface"], ["text-muted", "surface"], ["text", "background"], ["on-accent", "accent"], ["danger", "danger-soft"]]) {
    assert.ok(contrast(color(foreground, dark), color(background, dark)) >= 4.5, `${foreground} on ${background} must reach 4.5:1`);
  }
});

test("graph marks remain distinguishable from their surface in both themes", () => {
  const dark = css.slice(css.indexOf('html[data-theme="dark"]'));
  for (const source of [css, dark]) {
    for (const mark of ["graph-edge", "graph-node", "focus"]) {
      assert.ok(contrast(color(mark, source), color("surface", source)) >= 3, `${mark} must contrast with the surface`);
    }
  }
});


test("collection tag text contrasts with its background", () => {
  for (const name of ["work", "personal", "ideas", "learning"]) {
    assert.ok(contrast(color(`tag-${name}`), color(`tag-${name}-bg`)) >= 4.5, `${name} tag must reach 4.5:1`);
  }
});
