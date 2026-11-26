self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = { title: "Ruang Berdua", body: "Ada pesan baru buat kamu", tag: "chat" };
  try {
    if (event.data) data = event.data.json();
  } catch {}

  const isCall = data.tag === "call";
  const options = {
    body: data.body || "Ada pesan baru",
    vibrate: isCall
      ? [500, 250, 500, 250, 500, 250, 500, 250, 500, 250, 500]
      : [200, 100, 200],
    tag: data.tag || "ruang-berdua-notif",
    renotify: true,
    silent: false,
    requireInteraction: isCall,
    data: { url: isCall ? "/?incoming=1" : "/" },
  };

  event.waitUntil(self.registration.showNotification(data.title || "Ruang Berdua", options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.focus();
          return;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});