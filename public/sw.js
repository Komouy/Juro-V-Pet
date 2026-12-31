// Service Worker Juro Living untuk notifikasi latar belakang Web & Android Chrome
const scheduledTimers = new Map();

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function clearAllScheduledTimers() {
  for (const timerId of scheduledTimers.values()) {
    clearTimeout(timerId);
  }
  scheduledTimers.clear();
}

function showJuroNotification(title, body, tag) {
  return self.registration.showNotification(title, {
    body,
    icon: "/favicon.svg",
    badge: "/favicon.svg",
    tag: tag || "juro-care",
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url: "/" },
  });
}

self.addEventListener("message", (event) => {
  const payload = event.data;
  if (!payload || typeof payload !== "object") return;

  if (payload.type === "SHOW_NOTIFICATION") {
    event.waitUntil(
      showJuroNotification(payload.title || "Juro Living", payload.body || "", payload.tag)
    );
    return;
  }

  if (payload.type === "CANCEL_NOTIFICATIONS") {
    clearAllScheduledTimers();
    return;
  }

  if (payload.type === "SCHEDULE_NOTIFICATIONS" && Array.isArray(payload.plans)) {
    clearAllScheduledTimers();
    const now = Date.now();
    for (const plan of payload.plans) {
      if (!plan || typeof plan.triggerAtMs !== "number") continue;
      const delayMs = Math.max(1000, plan.triggerAtMs - now);
      // Batasi setTimeout pada batas aman 24 jam agar tidak overflow 32-bit integer
      if (delayMs > 24 * 60 * 60 * 1000) continue;
      const key = String(plan.id ?? Math.random());
      const timerId = setTimeout(() => {
        scheduledTimers.delete(key);
        void showJuroNotification(
          plan.title || "Juro Living",
          plan.body || "",
          `juro-plan-${key}`
        );
      }, delayMs);
      scheduledTimers.set(key, timerId);
    }
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
