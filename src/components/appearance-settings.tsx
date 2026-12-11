"use client";
import { useEffect, useState } from "react";

type Appearance = "system" | "light" | "dark";
function currentAppearance(): Appearance {
  const choice = document.documentElement.dataset.themePreference;
  return choice === "light" || choice === "dark" ? choice : "system";
}
export function AppearanceSettings() {
  const [appearance, setAppearance] = useState<Appearance>("system");
  useEffect(() => {
    const sync = () => setAppearance(currentAppearance());
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return <div className="editor appearance-setting"><label>Appearance<select value={appearance} onChange={(event) => {
    const value = event.target.value as Appearance;
    setAppearance(value);
    window.dispatchEvent(new CustomEvent("memento:appearance", { detail: value }));
  }}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select><small>Stored on this browser; System follows your device appearance.</small></label></div>;
}
