// Cache only a public offline notice, never workspace pages or API responses.
const offlineCache = "memento-offline-v1";
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(offlineCache).then((cache) => cache.add("/offline.html")));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith("memento-offline-") && name !== offlineCache).map((name) => caches.delete(name)))));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    try { return await fetch(request); }
    catch { return (await caches.open(offlineCache)).match("/offline.html").then((response) => response || Response.error()); }
  })());
});
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch { /* Fall back to a generic notification. */ }
  const reminder = typeof payload.id === "string" && typeof payload.due === "string";
  const minutes = Number.isInteger(payload.snoozeMinutes) && payload.snoozeMinutes >= 1 && payload.snoozeMinutes <= 1440 ? payload.snoozeMinutes : 10;
  event.waitUntil(self.registration.showNotification(payload.test ? "Memento test notification" : "Memento reminder", {
    body: payload.test ? "Notifications are working on this device." : payload.title || "A reminder is due. Open your workspace to see it.",
    tag: payload.tag,
    icon: "/app-192.png",
    data: reminder ? { id: payload.id, due: payload.due, minutes } : {},
    actions: reminder ? [{ action: "complete", title: "Mark as completed" }, { action: "snooze", title: `Snooze ${minutes} min` }] : [],
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const { id, due, minutes } = event.notification.data || {};
    // Keep actions from notifications already displayed by an older worker functional.
    const legacy = event.action === "snooze-10" ? 10 : event.action === "snooze-20" ? 20 : null;
    const action = event.action === "complete" ? "complete" : event.action === "snooze" || legacy ? "snooze" : null;
    if (id && due && action) {
      try {
        const response = await fetch(`/api/memories/${encodeURIComponent(id)}/${action}`, {
          method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action === "complete" ? { due } : { minutes: legacy || minutes || 10, due }),
        });
        if (response.ok) return;
      } catch { /* Open the app if the request cannot be completed. */ }
    }
    const url = new URL("/", self.location.origin);
    if (id) url.searchParams.set("reminder", id);
    if (action && id) url.searchParams.set("actionFailed", "1");
    url.hash = "Reminders";
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const app = windows.find((client) => new URL(client.url).pathname === "/");
    if (app) { await app.navigate(url.href); await app.focus(); }
    else await self.clients.openWindow(url.href);
  })());
});
