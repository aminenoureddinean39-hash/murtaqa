/* مُرتقى — عامل الخدمة: يحفظ ملفّات التطبيق على الجهاز لفتح سريع ودون اتّصال.
   لا يمرّ عبره شيء من بيانات Supabase. */
const CACHE = 'murtaqa-7eec134da2';
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/app.css", "css/cloud.css", "js/config.js", "js/cloud.js", "js/vendor/qrcode.min.js", "js/quran.js", "js/core.js", "js/views.js", "icons/icon.svg", "icons/icon-192.png", "icons/apple-touch-icon.png", "icons/favicon-32.png", "fonts/amiri-arabic-400.woff2", "fonts/amiri-arabic-700.woff2", "fonts/amiri-latin-400.woff2", "fonts/amiri-latin-700.woff2", "fonts/plex-arabic-400.woff2", "fonts/plex-arabic-500.woff2", "fonts/plex-arabic-600.woff2", "fonts/plex-arabic-700.woff2", "fonts/plex-latin-400.woff2", "fonts/plex-latin-500.woff2", "fonts/plex-latin-600.woff2", "fonts/plex-latin-700.woff2"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('murtaqa-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  // الخطوط: من الذاكرة أوّلًا
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req)) ||
      fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; })));
    return;
  }
  if (u.origin !== location.origin) return;
  // لا يُحفظ أبدًا ما يحمل هويّة المستخدم أو بياناته
  if (req.headers.has('authorization') || /\/(rest|auth|storage|functions)\/v1\//.test(u.pathname)) return;
  // ملفّات التطبيق: من الشبكة أوّلًا (لتصل التحديثات)، ومن الذاكرة عند الانقطاع
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
      const r = await fetch(req, { signal: ctl.signal, cache: 'no-cache' }); clearTimeout(t);
      if (r.ok) c.put(req, r.clone());
      return r;
    } catch {
      return (await c.match(req, { ignoreSearch: req.mode === 'navigate' })) || (req.mode === 'navigate' ? c.match('./index.html') : Response.error());
    }
  })());
});

/* ---------- الإشعارات ---------- */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'مُرتقى', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, dir: 'rtl', lang: 'ar',
    icon: 'icons/icon-192.png', badge: 'icons/favicon-32.png', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.postMessage({ mq: 'open', url }); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
