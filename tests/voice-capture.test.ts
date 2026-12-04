import { test } from "node:test";
import assert from "node:assert/strict";
import { finalVoiceText, voiceConstructor, abortVoiceCapture, type VoiceRecognizer, type VoiceConstructor } from "../src/lib/voice-capture";
test("voice capture detects supported constructors and accepts only final new results", () => {
  const Standard = class {} as VoiceConstructor, Prefixed = class {} as VoiceConstructor;
  assert.equal(voiceConstructor({}), null); assert.equal(voiceConstructor({ webkitSpeechRecognition: Prefixed }), Prefixed); assert.equal(voiceConstructor({ SpeechRecognition: Standard, webkitSpeechRecognition: Prefixed }), Standard);
  assert.equal(finalVoiceText({ resultIndex: 1, results: [{ isFinal: true, 0: { transcript: "old" } }, { isFinal: false, 0: { transcript: "interim" } }, { isFinal: true, 0: { transcript: "  new result " } }] }), "new result");
  assert.equal(finalVoiceText({ resultIndex: 0, results: [{ isFinal: true }, { isFinal: true, 0: { transcript: " " } }] }), "");
});

test("closing voice capture removes callbacks before aborting", () => {
  let aborted = false; const recognizer: VoiceRecognizer = { continuous: false, interimResults: false, onresult: () => {}, onerror: () => {}, onend: () => {}, start() {}, stop() {}, abort() { assert.equal(this.onresult, null); assert.equal(this.onerror, null); assert.equal(this.onend, null); aborted = true; } };
  abortVoiceCapture(recognizer); assert.equal(aborted, true);
});
