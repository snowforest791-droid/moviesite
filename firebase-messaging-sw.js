importScripts("config.js");
importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js");

// Firebase ထက် အရင် ကြေညာရပါတယ်
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data?.url || self.registration.scope));
});

firebase.initializeApp(self.FIREBASE_CONFIG);
firebase.messaging().onBackgroundMessage(({ data }) =>
  self.registration.showNotification(data.title, {
    body: data.body, icon: data.icon, data: { url: data.url }
  }));
