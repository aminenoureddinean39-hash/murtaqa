/* انتقل التطبيق إلى https://murtaqa39.github.io — يُنهي هذا العامل النسخة القديمة المحفوظة على الجهاز.
   لا يُغلق صفحة مفتوحة، حتى لا يضيع ما يكتبه المستخدم؛ والتحويل يتمّ عند الفتح التالي. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('murtaqa-')) await caches.delete(k);
  await self.registration.unregister();
})()));
