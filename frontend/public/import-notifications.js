self.addEventListener("push", (event) => {
  const { title, body, day } = event.data?.json() || {};

  event.waitUntil(self.registration.showNotification(title || "tradingStats", {
    body,
    icon: "/favicon.png",
    data: { day }
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const day = event.notification.data?.day;
  const path = /^\d{4}-\d{2}-\d{2}$/.test(day) ? `/journal?day=${day}` : "/journal";
  const url = new URL(path, self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const journal = windows.find((client) => client.url === url);
    return journal ? journal.focus() : self.clients.openWindow(url);
  })());
});
