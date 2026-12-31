#!/usr/bin/env python3
"""يبني النسخة المستقلّة من مُرتقى (تطبيق ويب قابل للتثبيت) في المجلّد dist/
من المصادر نفسها التي تعمل بها نسخة Claude: css/app.css و js/core.js و js/views.js و js/quran.js.
رابط المشروع ومفتاحه العامّ في web-src/config.js."""
import hashlib, json, re, shutil, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'web-src'
# مجلّد الإخراج: dist/ افتراضيًّا، أو ما بعد --out (انظر tools/release.sh). أمّا docs/ فصفحة تحويل من الرابط القديم
OUT = ROOT / (sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'dist')

def copy(a, b):
    b.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(a, b)

OUT.mkdir(exist_ok=True)
copy(ROOT / 'css/app.css', OUT / 'css/app.css')
copy(SRC / 'cloud.css', OUT / 'css/cloud.css')
for f in ('core.js', 'views.js', 'library.js', 'office.js', 'nour.js', 'sabil.js', 'season.js', 'ramadan.js', 'bulk.js', 'quran.js', 'ayat-warsh.js', 'ayat-hafs.js'):
    copy(ROOT / 'js' / f, OUT / 'js' / f)
copy(SRC / 'cloud.js', OUT / 'js/cloud.js')
copy(SRC / 'member.js', OUT / 'js/member.js')          # حساب المتربّي
copy(ROOT / 'tools/demo/seed.json', OUT / 'demo/seed.json')   # بيانات خياليّة لمنظومة العرض، لا تُنزَّل إلا عند ملئها
copy(SRC / 'config.js', OUT / 'js/config.js')          # رابط المشروع ومفتاحه العامّ
copy(SRC / 'vendor/qrcode.min.js', OUT / 'js/vendor/qrcode.min.js')   # qrcodejs 1.0.0 — رخصة MIT
copy(SRC / 'vendor/qrcode.LICENSE', OUT / 'js/vendor/qrcode.LICENSE')
for p in (SRC / 'icons').iterdir(): copy(p, OUT / 'icons' / p.name)
copy(SRC / 'manifest.webmanifest', OUT / 'manifest.webmanifest')
# صفحتان عامّتان يطلبهما متجر Google Play: سياسة الخصوصية وحذف الحساب
for p in (SRC / 'pages').iterdir(): copy(p, OUT / p.name)
for p in (SRC / 'about').iterdir(): copy(p, OUT / 'about' / p.name)   # صور صفحة «حول التطبيق»
FONTS = sorted(p.name for p in (ROOT / 'fonts').iterdir())   # خطوط مستضافة (رخصة OFL)
for n in FONTS: copy(ROOT / 'fonts' / n, OUT / 'fonts' / n)
# شعارات المشاريع (إن وُجدت): logos/manhal.png وأخواتها
LOGOS = sorted(p.name for p in (ROOT / 'logos').iterdir()) if (ROOT / 'logos').is_dir() else []
for n in LOGOS: copy(ROOT / 'logos' / n, OUT / 'logos' / n)

# الصفحة: من index.html نفسها، مع ما يلزم التثبيت والاتّصال
html = (ROOT / 'index.html').read_text(encoding='utf-8')
html = re.sub(r'\s*<meta name="claude:search"[^>]*>', '', html)
html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">')
html = html.replace('<link rel="stylesheet" href="css/app.css">', '\n'.join([
  '<meta name="description" content="مُرتقى: منظومة متابعة العمل التربوي — الأفواج والمتربّين والحصص والمشاريع وخليّة المتابعة.">',
  '<link rel="manifest" href="manifest.webmanifest">',
  '<link rel="icon" href="icons/icon.svg" type="image/svg+xml">',
  '<link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">',
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="مُرتقى">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<link rel="stylesheet" href="css/app.css">',
  '<link rel="stylesheet" href="css/cloud.css">']))
html = html.replace('<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>',
  '<script src="js/config.js"></script>\n  <script src="js/cloud.js"></script>\n  <script src="js/vendor/qrcode.min.js"></script>')
html = html.replace('<script>Murtaqa.boot();</script>', '<script src="js/member.js"></script>')
assert 'js/cloud.js' in html and 'js/member.js' in html and 'Murtaqa.boot()' not in html and 'manifest.webmanifest' in html, 'تغيّر index.html: راجع القالب'
(OUT / 'index.html').write_text(html, encoding='utf-8')

# عامل الخدمة: رقم نسخة من بصمة الملفّات، فيتحدّث التطبيق عند كلّ بناء جديد
shell = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/cloud.css', 'js/config.js', 'js/cloud.js',
         'js/vendor/qrcode.min.js', 'js/quran.js', 'js/core.js', 'js/views.js', 'js/library.js', 'js/office.js', 'js/nour.js', 'js/sabil.js', 'js/season.js', 'js/ramadan.js', 'js/bulk.js', 'js/member.js',
         'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'] + \
        ['fonts/' + n for n in FONTS if n.endswith('.woff2') and not n.startswith('mushaf-')] + ['logos/' + n for n in LOGOS]
# نصّ الآيات وخطّا المصحف خارج القشرة: يُنزَّل ما تحتاجه الحلقة عند أوّل تسميع، ثمّ يبقى في الجهاز
h = hashlib.sha256()
for f in shell[1:]: h.update((OUT / f).read_bytes())
h.update((SRC / 'sw.js').read_bytes())
ver = h.hexdigest()[:10]
sw = (SRC / 'sw.js').read_text(encoding='utf-8').replace('__VERSION__', ver).replace('__SHELL__', json.dumps(shell))
(OUT / 'sw.js').write_text(sw, encoding='utf-8')
(OUT / '.nojekyll').write_text('')   # لـ GitHub Pages

# حزمة واحدة للرفع
z = ROOT / (OUT.name + '.zip')
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
    for p in sorted(OUT.rglob('*')):
        if p.is_file(): zf.write(p, p.relative_to(OUT).as_posix())
print('built', ver, '→', OUT, '+', z.name, f'({z.stat().st_size // 1024} KB)')
