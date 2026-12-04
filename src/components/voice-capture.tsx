"use client";
import { useEffect, useRef, useState } from "react";
import { voiceConstructor, finalVoiceText, abortVoiceCapture, type VoiceConstructor, type VoiceRecognizer } from "@/lib/voice-capture";
import { Button } from "./ui/button";
export function VoiceCapture({ append, disabled, onListeningChange }: { append: (text: string) => boolean; disabled: boolean; onListeningChange: (listening: boolean) => void }) {
  const [supported, setSupported] = useState(false), [listening, setListening] = useState(false), [status, setStatus] = useState("");
  const active = useRef<VoiceRecognizer | null>(null);
  useEffect(() => { setSupported(!!voiceConstructor(window as Window & { SpeechRecognition?: VoiceConstructor; webkitSpeechRecognition?: VoiceConstructor })); return () => { const recognizer = active.current; active.current = null; if (recognizer) abortVoiceCapture(recognizer); }; }, []);
  function start() {
    const Constructor = voiceConstructor(window as Window & { SpeechRecognition?: VoiceConstructor; webkitSpeechRecognition?: VoiceConstructor }); if (!Constructor || active.current) return;
    let recognizer: VoiceRecognizer; try { recognizer = new Constructor(); } catch { setStatus("Speech recognition could not start."); return; } active.current = recognizer; recognizer.continuous = false; recognizer.interimResults = false;
    recognizer.onresult = (event) => { if (active.current !== recognizer) return; const text = finalVoiceText(event); if (text) { setStatus(append(text) ? "Transcript added. Review it for accuracy." : "Transcript was not added because it exceeds the capture limit."); } };
    recognizer.onerror = (event) => { if (active.current !== recognizer) return; active.current = null; abortVoiceCapture(recognizer); setListening(false); onListeningChange(false); setStatus(event.error === "not-allowed" || event.error === "service-not-allowed" ? "Microphone or speech service permission was denied." : "Speech recognition failed. You can type instead."); };
    recognizer.onend = () => { if (active.current === recognizer) { active.current = null; setListening(false); onListeningChange(false); } };
    setStatus(""); setListening(true); onListeningChange(true); try { recognizer.start(); } catch { active.current = null; abortVoiceCapture(recognizer); setListening(false); onListeningChange(false); setStatus("Speech recognition could not start."); }
  }
  return <section><p>Optional voice capture uses your browser’s speech service, which may send audio to its provider. Microphone permission may be required. The transcript is not saved until you review and save it.</p>{!supported ? <p>Voice capture is unavailable in this browser.</p> : listening ? <Button type="button" variant="outline" onClick={() => { try { active.current?.stop(); } catch { setStatus("Speech recognition could not stop. Close this dialog to cancel."); } }}>Stop listening</Button> : <Button type="button" variant="outline" disabled={disabled} onClick={start}>Start voice capture</Button>}{status && <p role="status">{status}</p>}</section>;
}
