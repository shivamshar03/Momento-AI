export type VoiceResult = { isFinal: boolean; 0?: { transcript?: string } };
export type VoiceEvent = { resultIndex: number; results: ArrayLike<VoiceResult> };
export type VoiceRecognizer = {
  continuous: boolean; interimResults: boolean; onresult: ((event: VoiceEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null; onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
export type VoiceConstructor = new () => VoiceRecognizer;
export function voiceConstructor(scope: { SpeechRecognition?: VoiceConstructor; webkitSpeechRecognition?: VoiceConstructor }) {
  return scope.SpeechRecognition || scope.webkitSpeechRecognition || null;
}
export function finalVoiceText(event: VoiceEvent) {
  const text: string[] = []; for (let i = Math.max(0, event.resultIndex); i < event.results.length; i++) { const item = event.results[i]; if (item?.isFinal && typeof item[0]?.transcript === "string") text.push(item[0].transcript.trim()); }
  return text.filter(Boolean).join(" ");
}

/** Stop callbacks before aborting so late browser events cannot change a closed draft. */
export function abortVoiceCapture(recognizer: VoiceRecognizer) {
  recognizer.onresult = null; recognizer.onerror = null; recognizer.onend = null; try { recognizer.abort(); } catch { /* Already stopped. */ }
}
