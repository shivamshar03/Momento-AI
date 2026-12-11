/* Runs before the page is painted; only this browser's appearance is stored. */
(() => {
  const key = "memento.appearance";
  const valid = (value) => value === "light" || value === "dark" || value === "system";
  const read = () => { try { const value = localStorage.getItem(key); return valid(value) ? value : "system"; } catch { return "system"; } };
  const media = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
  let choice = read();
  const apply = () => {
    document.documentElement.dataset.themePreference = choice;
    document.documentElement.dataset.theme = choice === "system" ? (media?.matches ? "dark" : "light") : choice;
  };
  apply();
  media?.addEventListener?.("change", () => { if (choice === "system") apply(); });
  window.addEventListener("storage", (event) => { if (event.key === key || event.key === null) { choice = read(); apply(); } });
  window.addEventListener("memento:appearance", (event) => {
    if (!valid(event.detail)) return;
    choice = event.detail;
    try { localStorage.setItem(key, choice); } catch { /* Appearance still works for this page. */ }
    apply();
  });
})();
