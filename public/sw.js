self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch { /* Fall back to a generic notification. */ }
  const reminder = typeof payload.id === "string" && typeof payload.due === "string";
  event.waitUntil(self.registration.showNotification(payload.test ? "Memento test notification" : "Memento reminder", {
    body: payload.test ? "Notifications are working on this device." : payload.title || "A reminder is due. Open your workspace to see it.",
    tag: payload.tag,
    icon: "/app-192.png",
    data: reminder ? { id: payload.id, due: payload.due } : {},
    actions: reminder ? [{ action: "snooze-10", title: "Snooze 10 min" }, { action: "snooze-20", title: "Snooze 20 min" }] : [],
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const { id, due } = event.notification.data || {};
    if (id && due && ["snooze-10", "snooze-20"].includes(event.action)) {
      try {
        const response = await fetch(`/api/memories/${encodeURIComponent(id)}/snooze`, {
          method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ minutes: event.action === "snooze-10" ? 10 : 20, due }),
        });
        if (response.ok) return;
      } catch { /* Open the app if the request cannot be completed. */ }
    }
    const url = new URL("/", self.location.origin);
    if (id) url.searchParams.set("reminder", id);
    if (event.action && id) url.searchParams.set("snoozeFailed", "1");
    url.hash = "Reminders";
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const app = windows.find((client) => new URL(client.url).pathname === "/");
    if (app) { await app.navigate(url.href); await app.focus(); }
    else await self.clients.openWindow(url.href);
  })());
});
