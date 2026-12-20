# حزمة أندرويد (Google Play)

غلافٌ أصليّ (Trusted Web Activity) يفتح https://aminenoureddinean39-hash.github.io/murtaqa/ ملءَ الشاشة.
يُبنى بأداة Bubblewrap من `twa-manifest.json` هذا.

- معرّف التطبيق: `app.murtaqa` (ثابتٌ لا يتغيّر بعد أوّل رفع).
- **مفتاح التوقيع (murtaqa-upload.keystore) وكلمة سرّه لا يوضعان في هذا المستودع أبدًا**؛ يحفظهما صاحب الحساب عنده.
- لكلّ نسخة جديدة: ارفع `appVersionCode` بواحد و`appVersionName`، ثمّ `bubblewrap update` و`bubblewrap build`.
- ربط النطاق: `https://aminenoureddinean39-hash.github.io/.well-known/assetlinks.json` يحمل بصمتَي SHA-256
  (مفتاح الرفع، ومفتاح توقيع Google Play من «سلامة التطبيق ← توقيع التطبيق» في Play Console).
