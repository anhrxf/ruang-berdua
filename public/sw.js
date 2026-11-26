self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = { title: "Ruang Berdua", body: "Ada pesan baru buat kamu" };
  try {
    if (event.data) data = event.data.json();
  } catch {}

  const options = {
    body: data.body || "Ada pesan baru",
    vibrate: [200, 100, 200],
    tag: data.tag || "ruang-berdua-notif",
    renotify: true,
    data: { url: "/" },
  };

  event.waitUntil(self.registration.showNotification(data.title || "Ruang Berdua", options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("/");
    })
  );
});
