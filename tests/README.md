# اختبارات مُرتقى

تفتح الاختبارات التطبيق في متصفّح Chromium بلا واجهة (Playwright)، مع محاكاة لـ Claude أو لـ Supabase،
وتتحقّق من الأدوار والصلاحيات والتقارير والمكتبة والزاد والخلية والمساعد والنسخة المستقلّة.

## التشغيل

```sh
npm i -g playwright        # مرّة واحدة، مع: npx playwright install chromium
node tests/run_all.js                  # كلّ الاختبارات
node tests/run_all.js roles_test       # اختبار واحد
```

إن لم يجد Node الحزمة فأضف: `NODE_PATH=$(npm root -g)`.

تُكتب الصور وسجلّ كلّ اختبار في `tests/out/` (لا يُرفع إلى المستودع).
اختبار `web_test` يعمل على `docs/`، فابنِ أوّلًا: `python3 tools/build_web.py`.

| الاختبار | ما يغطّيه |
| --- | --- |
| core_test | البطاقات والتقارير الشهرية وبطاقة الوليّ وتقرير النادي ومهامّ المربّي |
| roles_test | النسخة المستقلّة: الأدوار والنطاقات وسياسات RLS والزيارات |
| lib_test | المكتبة والتحضير وصلاحيات المربّي في الحصص والموادّ |
| zad_test | الزاد: الحلقات والطلبة والتسجيل |
| cell_test | الخلية: التقرير واعتماده أو إعادته بملاحظة |
| ai_test / ai_nokey_test | المساعد، ومع غياب المفتاح |
| web_test | النسخة المستقلّة: الدخول والنسخ الاحتياطي والعمل بلا اتصال والتنزيل |

## اختبار المزامنة (اختياري)

يحتاج Postgres محلّيًّا وحزمة `pg`:

```sh
psql -U postgres -f tests/sync/setup.sql      # يُنشئ قاعدة synct (شغّله وأنت متّصل بقاعدة postgres)
cd tests/sync && npm i pg && PGPASSWORD=... node sync_test.js
```

## اختبار دالّة المساعد (Deno)

يحاكي Supabase وGemini وGroq، ويتحقّق من ترتيب المزوّدين والانتقال بينهم والكتابة الحيّة:

```sh
deno run -A tests/functions/ask_test.ts "$PWD/web-src/functions/murtaqa-ask/index.ts"
```
