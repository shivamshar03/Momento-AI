export type FocusTimer = { duration: number; remaining: number; endsAt: number | null };
export function focusTimer(minutes: number): FocusTimer { if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) throw new Error("Choose 1 to 120 minutes."); const duration = minutes * 60000; return { duration, remaining:duration, endsAt:null }; }
export function focusRemaining(timer: FocusTimer, now: number) { if (!Number.isFinite(now)) throw new Error("Invalid clock."); return timer.endsAt === null ? timer.remaining : Math.max(0,timer.endsAt-now); }
export function startFocus(timer: FocusTimer, now: number): FocusTimer { if (timer.endsAt !== null || timer.remaining <= 0) return timer; if (!Number.isFinite(now)) throw new Error("Invalid clock."); return { ...timer,endsAt:now+timer.remaining }; }
export function pauseFocus(timer: FocusTimer, now: number): FocusTimer { return { ...timer,remaining:focusRemaining(timer,now),endsAt:null }; }
export function formatFocus(ms: number) { const seconds = Math.ceil(Math.max(0,ms)/1000); return `${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`; }
