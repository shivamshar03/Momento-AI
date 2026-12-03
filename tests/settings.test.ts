import assert from "node:assert/strict";
import { test } from "node:test";
import { defaults, preferencesSchema } from "../src/lib/account";
import { endpointSchema } from "../src/lib/push";

test("empty preferences preserve the original workspace and capture defaults", () => {
  assert.deepEqual(preferencesSchema.parse({}), defaults);
  assert.equal(defaults.home, "Overview");
  assert.equal(defaults.collection, "Personal");
  assert.equal(defaults.snoozeMinutes, 10);
  assert.equal(defaults.aiMemoryAutoSuggest, false);
  assert.equal(defaults.peopleAiEnabled, false);
  assert.equal(preferencesSchema.parse({ snoozeMinutes: 45 }).snoozeMinutes, 45);
  for (const value of [0, 1441, 1.5]) assert.equal(preferencesSchema.safeParse({ snoozeMinutes: value }).success, false);
  assert.equal(
    preferencesSchema.safeParse({ home: "Administration" }).success,
    false,
  );
});
test("push subscriptions accept HTTPS browser services", () => {
  for (const host of [
    "fcm.googleapis.com",
    "updates.push.services.mozilla.com",
    "web.push.apple.com",
  ])
    assert.ok(
      endpointSchema.safeParse("https://" + host + "/subscription").success,
    );
  for (const url of [
    "http://fcm.googleapis.com/sub",
    "https://example.test/sub",
    "https://fcm.googleapis.com.example.test",
    "https://web.push.apple.com:123/sub",
  ])
    assert.equal(endpointSchema.safeParse(url).success, false);
});
