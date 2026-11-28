self.addEventListener("push", (event) => {
  const payload = event.data?.json() || {};
  event.waitUntil(
    self.registration.showNotification("Memento reminder", {
      body: "A reminder is due. Open your workspace to see it.",
      tag: payload.tag,
      icon: "/app-192.png",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const url = new URL("/#Reminders", self.location.origin).href;
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const app = windows.find(
        (client) => new URL(client.url).pathname === "/",
      );
      if (app) {
        await app.navigate(url);
        await app.focus();
      } else await self.clients.openWindow(url);
    })(),
  );
});
