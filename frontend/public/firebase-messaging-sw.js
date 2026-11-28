importScripts('https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: 'AIzaSyB83NvGqpFFPVcl5jZuXAOMvf_yiLMX-Ug',
  authDomain: 'jatayu-c2c8f.firebaseapp.com',
  projectId: 'jatayu-c2c8f',
  storageBucket: 'jatayu-c2c8f.firebasestorage.app',
  messagingSenderId: '33332982520',
  appId: '1:33332982520:web:ee8f2705adb9776760c10d',
};

if (!globalThis.firebaseApps || !globalThis.firebaseApps.length) {
  firebase.initializeApp(firebaseConfig);
}

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notificationTitle = payload.notification?.title || 'JATAYU Alert';
  const notificationOptions = {
    body: payload.notification?.body || '',
    icon: '/jatayu_logo.jpg',
    badge: '/jatayu_logo.jpg',
    tag: 'jatayu-fcm',
    data: payload.data || {},
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.click_action || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});
