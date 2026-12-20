/* مُرتقى — عامل الخدمة: يحفظ ملفّات التطبيق على الجهاز لفتح سريع ودون اتّصال.
   لا يمرّ عبره شيء من بيانات Supabase. */
const CACHE = 'murtaqa-490f48ece7';
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/app.css", "css/cloud.css", "js/config.js", "js/cloud.js", "js/vendor/qrcode.min.js", "js/quran.js", "js/core.js", "js/views.js", "js/library.js", "icons/icon.svg", "icons/icon-192.png", "icons/apple-touch-icon.png", "icons/favicon-32.png", "fonts/markazi-arabic.woff2", "fonts/markazi-latin.woff2", "fonts/naskh-arabic.woff2", "fonts/readex-latin.woff2", "logos/awtad-mark.svg", "logos/awtad-white.svg", "logos/awtad.svg", "logos/manhal-mark.svg", "logos/manhal-white.svg", "logos/manhal.svg", "logos/murtaqa-mark.svg", "logos/murtaqa-white.svg", "logos/murtaqa.svg", "logos/nour-mark.svg", "logos/nour-white.svg", "logos/nour.svg", "logos/rawahil-mark.svg", "logos/rawahil-white.svg", "logos/rawahil.svg", "logos/sabili-mark.svg", "logos/sabili-white.svg", "logos/sabili.svg", "logos/zad-mark.svg", "logos/zad-white.svg", "logos/zad.svg"];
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
  // ملفّات التطبيق المحفوظة مع هذه النسخة: من الجهاز فورًا، فيُفتح التطبيق دون انتظار الشبكة.
  // والتحديث يصل بعامل خدمةٍ جديد (رقم نسخته من بصمة الملفّات) فيعرض التطبيق «تحديث الآن».
  const rel = u.pathname.slice(new URL(self.registration.scope).pathname.length) || './';
  if (req.mode === 'navigate' || SHELL.includes(rel)) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true })) ||
      fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  // سائر الملفّات: من الشبكة أوّلًا، ومن الذاكرة عند الانقطاع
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
