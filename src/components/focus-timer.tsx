"use client";
import { useEffect, useState, type FormEvent } from "react";
import { focusTimer, focusRemaining, startFocus, pauseFocus, formatFocus } from "@/lib/focus-timer";
import { Button } from "./ui/button";
export function FocusTimerView({ title, close }: { title:string; close:() => void }) {
 const [timer,setTimer] = useState(() => focusTimer(25)), [now,setNow] = useState(0), [status,setStatus] = useState("");
 useEffect(() => { setNow(Date.now()); },[]);
 useEffect(() => { if (timer.endsAt === null) return; const tick = () => setNow(Date.now()), id = window.setInterval(tick,1000); window.addEventListener("focus",tick); return () => { window.clearInterval(id); window.removeEventListener("focus",tick); }; },[timer.endsAt]);
 const remaining = focusRemaining(timer,now), finished = timer.endsAt !== null && remaining === 0;
 function configure(event:FormEvent<HTMLFormElement>) { event.preventDefault(); try { const value = Number(new FormData(event.currentTarget).get("minutes")); setTimer(focusTimer(value)); setNow(Date.now()); setStatus(""); } catch { setStatus("Choose a whole number from 1 to 120 minutes."); } }
 return <section><h3>Focus on {title}</h3><p>This timer uses your device clock. It does not send background alerts or complete the task, and it resets when you leave this view. Clock changes can affect the countdown.</p><form className="editor" onSubmit={configure}><label>Minutes<input name="minutes" type="number" min="1" max="120" step="1" required defaultValue="25" /></label><Button type="submit">Set duration</Button></form><p aria-label="Time remaining">{formatFocus(remaining)}</p>{finished && <p role="status">Focus session finished.</p>}{status && <p role="status">{status}</p>}<Button type="button" disabled={timer.endsAt !== null || remaining === 0} onClick={() => { const time=Date.now(); setNow(time); setTimer((current) => startFocus(current,time)); }}>Start</Button><Button type="button" variant="outline" disabled={timer.endsAt === null || finished} onClick={() => { const time=Date.now(); setNow(time); setTimer((current) => pauseFocus(current,time)); }}>Pause</Button><Button type="button" variant="outline" onClick={() => { setTimer({ duration:timer.duration,remaining:timer.duration,endsAt:null }); setNow(Date.now()); }}>Reset</Button><Button type="button" variant="outline" onClick={close}>Close focus</Button></section>;
}
