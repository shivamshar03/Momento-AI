import { test } from "node:test";
import assert from "node:assert/strict";
import { focusTimer, focusRemaining, startFocus, pauseFocus, formatFocus } from "../src/lib/focus-timer";
test("focus countdown supports pause, resume and elapsed time without completing a task", () => {
 const timer=focusTimer(25), started=startFocus(timer,1000); assert.equal(focusRemaining(started,61000),1440000); const paused=pauseFocus(started,61000); assert.equal(focusRemaining(paused,9999999),1440000); const resumed=startFocus(paused,100000); assert.equal(focusRemaining(resumed,1540000),0); assert.equal(formatFocus(61001),"01:02"); assert.equal(formatFocus(0),"00:00"); assert.throws(() => focusTimer(0)); assert.throws(() => focusTimer(1.5)); assert.throws(() => focusTimer(121));
});
