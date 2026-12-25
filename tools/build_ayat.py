#!/usr/bin/env python3
"""يستخرج نصّ الآيات (سطر لكلّ آية) من بيانات مجمّع الملك فهد لطباعة المصحف الشريف إلى js/ayat-*.js
الاستعمال: python3 -I tools/build_ayat.py warshData_v10.json hafsData_v18.json
المصدر: https://github.com/thetruetruth/quran-data-kfgqpc (نقلًا عن qurancomplex.gov.sa)
لا يُغيَّر في النصّ شيء؛ يُنزع رقم الآية وعلامتا الربع والسجدة والمسافات الخاصّة وحدها."""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
q = (ROOT / 'js/quran.js').read_text(encoding='utf-8')
Q = json.JSONDecoder().raw_decode(q[q.index('= {') + 2:])[0]
for k, src in zip(('warsh', 'hafs'), sys.argv[1:]):
    rows = json.load(open(src, encoding='utf-8-sig'))
    want = [(s + 1, a + 1) for s, (_, n) in enumerate(Q[k]['surahs']) for a in range(n)]
    got = [(int(r.get('sura_no') or r['sora']), int(r['aya_no'])) for r in rows]
    assert got == want, f'{k}: ترقيم المصدر لا يطابق js/quran.js'
    out = []
    for r in rows:
        t = re.sub(r'[\u06DE\u06E9\u200F]', '', r['aya_text']).replace('\u00A0', ' ')
        t = re.sub(r'\s*[٠-٩0-9\uFC00-\uFDFF]+\s*$', '', t)
        t = re.sub(r'\s+', ' ', t).strip()
        assert t and not re.search(r'[`\\$\n0-9٠-٩]', t), (k, r['aya_no'], t)
        out.append(t)
    head = '/* نصّ الآيات برواية %s: مجمّع الملك فهد لطباعة المصحف الشريف. يُولَّد بـ tools/build_ayat.py فلا يُحرَّر يدويًّا. */\n' % ('ورش عن نافع' if k == 'warsh' else 'حفص عن عاصم')
    (ROOT / f'js/ayat-{k}.js').write_text(head + '(window.MurtaqaAyat = window.MurtaqaAyat || {}).' + k + ' = `' + '\n'.join(out) + '`;\n', encoding='utf-8')
    print(k, len(out))
