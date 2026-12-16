self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Family Game Night', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Family Game Night', {
    body: d.body || '', tag: d.tag || d.code || 'fg', renotify: true, icon: 'icon-192.png', badge: 'icon-192.png', data: { code: d.code }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const code = e.notification.data && e.notification.data.code;
  const url = new URL('./' + (code ? '#/r/' + code : ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { if (code && 'navigate' in c) c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
