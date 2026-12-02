/* eslint-disable no-undef */
/**
 * Service Worker สำหรับรับ FCM ตอนแอปอยู่พื้นหลัง / ปิดแท็บ
 * ไฟล์นี้ถูก copy ไปที่ root ของ www ตอน build (ดู angular.json assets)
 *
 * สำคัญ: ใส่ค่า config ให้ตรงกับ environment.firebase
 * ใช้ firebase JS SDK เวอร์ชันเดียวกับที่ติดตั้งในโปรเจกต์ (แนะนำ 8.10.1)
 */
importScripts('https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js');
importScripts('https://www.gstatic.com/firebasejs/8.10.1/firebase-messaging.js');

firebase.initializeApp({
  apiKey: 'AIzaSyAACDDfu4fjm5WDPLHSur3FmmHthmGYM5k',
  authDomain: 'wice-epod.firebaseapp.com',
  projectId: 'wice-epod',
  storageBucket: 'wice-epod.firebasestorage.app',
  messagingSenderId: '132359989109',
  appId: '1:132359989109:web:a742bac1d662ce8bb7d53c',
});

var messaging = firebase.messaging();

messaging.setBackgroundMessageHandler(function (payload) {
  console.log('[firebase-messaging-sw] background', payload);
  var notificationTitle =
    (payload.notification && payload.notification.title) ||
    (payload.data && payload.data.title) ||
    'ePOD';
  var notificationOptions = {
    body:
      (payload.notification && payload.notification.body) ||
      (payload.data && payload.data.body) ||
      '',
    icon: '/assets/icons/icon-192.png',
    data: payload.data || {},
  };
  return self.registration.showNotification(notificationTitle, notificationOptions);
});

// PWA: ไม่ cache API / ข้อมูลส่วนบุคคล / รูปถ่าย / token
// รับเฉพาะ navigation ของหน้าเว็บ — ยิง network ตรง ๆ ทุกครั้ง
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') {
    return;
  }
  var url = req.url || '';
  // ไม่ยุ่งกับ API, Firebase, blob, data
  if (
    url.indexOf('/api/') !== -1 ||
    url.indexOf('googleapis.com') !== -1 ||
    url.indexOf('firebase') !== -1 ||
    url.indexOf('gstatic.com') !== -1
  ) {
    return;
  }
  if (req.mode !== 'navigate') {
    return;
  }
  event.respondWith(
    fetch(req).catch(function () {
      return Response.error();
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = '/';
  if (event.notification.data && event.notification.data.url) {
    url = event.notification.data.url;
  }
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});
