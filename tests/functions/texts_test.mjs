// اختبار دالّة نصوص أهل العلم بمصادر وهميّة: node --experimental-strip-types tests/functions/texts_test.mjs
let sent = [], role = [{ data: { status: 'active' } }];
const T = { '10': 'مقدّمة\nباب الصدق\nقال المؤلّف في الصدق كلامًا طويلًا نافعًا يهتدي به القارئ في بابه، ثمّ ذكر الأدلّة عليه.\n__________\nحاشية المحقّق' };
const rsc = (c) => 'event: message\ndata: ' + JSON.stringify({ result: { structuredContent: c } }) + '\n\n';
globalThis.Deno = { env: { get: () => 'http://sb' }, serve: () => {} };
globalThis.fetch = async (u, o = {}) => {
  u = String(u); const R = (b, s = 200) => new Response(typeof b === 'string' ? b : JSON.stringify(b), { status: s });
  if (u.includes('/auth/v1/user')) return /good/.test(o.headers.Authorization) ? R({ id: 'u1', email: 'x@y.z' }) : R({}, 401);
  if (u.includes('/rest/v1/docs')) return R(role); if (u.includes('/rest/v1/app_owner')) return R([]); if (u.includes('member_links')) return R(globalThis.links || []);
  sent.push(u + (o.body || ''));
  if (u.includes('mcp.dalail')) { const { params: { name, arguments: a } } = JSON.parse(o.body);
    if (name === 'search_titles') return R(rsc({ hits: [{ bookId: 199, book: 'مدارج السالكين - ط دار', author: 'ابن القيم', titleId: 1, pageId: 10, snippet: 'باب <mark>الصدق</mark>' }, { bookId: 252, book: 'ك', author: 'م', titleId: 2, pageId: 11, snippet: 'أحاديث في فضل الصدقة' }] }));
    if (name === 'get_pages') return R(rsc({ pages: [{ bookId: a.book_id, pageId: 10, book: 'مدارج السالكين - ط دار', author: 'ابن القيم', part: '2', page: 5, text: T['10'] }] }));
    if (name === 'study_ayah') return R(rsc({ ayah: { textImlaei: 'واستعينوا بالصبر والصلاة' }, loci: [{ bookId: 1, pageId: 1, book: 'تفسير', author: 'البغوي', textMatched: true, snippet: 'واستعينوا' }, { bookId: 2, pageId: 1, book: 'تفسير القرطبي', author: 'القرطبي', textMatched: true, snippet: 'و' }, { bookId: 3, pageId: 1, book: 'خ', author: 'ط', textMatched: false, snippet: 'و' }] }));
    if (name === 'search_text' && /الفتور/.test(a.query)) return R(rsc({ hits: [{ bookId: 949, pageId: 99, book: 'جامع', author: 'ابن رجب', snippet: 'العمل على المحبّة لا يدخله <mark>الفتور</mark>. _________ أخرجه الترمذي' }, { bookId: 199, pageId: 99, book: 'مدارج', author: 'ابن القيم', snippet: 'كلام المؤلّف _________ حاشية فيها <mark>الفتور</mark>' }] }));
    return R(rsc({})); }
  if (u.includes('turath.io/search')) { const c = +/cat_id=(\d+)/.exec(u)[1], m = (o) => JSON.stringify({ headings: ['فضل الصدق'], page_id: 7, page: 9, vol: '3', book_name: 'نضرة النعيم', author_name: 'مجموعة', ...o }), tx = '<span data-type="title">فضل الصدق</span>\n' + '<em>الصدق</em> أصل البرّ وبه يعرف أهل الإيمان. '.repeat(4);
    return R({ count: 3, data: [{ book_id: 199, cat_id: c, meta: m({ book_name: 'مدارج السالكين - ط الكتاب' }), text: tx }, { book_id: 22798, cat_id: c, meta: m({}), text: tx + '\n_________\nحاشية الناشر' }, { book_id: 5, cat_id: c, meta: m({ book_name: 'بعيد', headings: [] }), text: 'أحاديث في فضل الصدقة والإنفاق في سبيل الله وما جاء فيها من الأجر العظيم الذي أعدّه الله للمنفقين' }] }); }
  if (u.includes('hadeethenc') && u.includes('search')) return R([{ id: '1', title: 'عليكم بالصدق', hadith_text: '' }, { id: '2', title: 'تبسمك صدقة', hadith_text: '' }]);
  if (u.includes('hadeethenc')) return R({ hadeeth: 'عليكم بالصدق', grade: 'صحيح', attribution: 'متفق عليه', explanation: 'شرح' });
  return R('', 500);   // موقع الدروس متعطّل: لا يُسقط البقيّة
};
const { handle } = await import('../../web-src/functions/murtaqa-texts/index.ts'); const X = await import('../../web-src/functions/murtaqa-texts/texts.ts');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const post = async (b, t = 'good') => { const r = await handle(new Request('http://x', { method: 'POST', headers: { authorization: 'Bearer ' + t }, body: JSON.stringify(b) })); return { s: r.status, j: await r.json() }; };
ok((await post({ mode: 'topic', q: 'الصدق' }, 'no')).s === 401, 'بلا دخول: مرفوض');
role = [{ data: { status: 'suspended' } }]; ok((await post({ mode: 'topic', q: 'الصدق' })).s === 403, 'الموقوف: مرفوض');
role = []; ok((await post({ mode: 'topic', q: 'الصدق' })).s === 403, 'من لا صلاحية له: مرفوض');
ok(!sent.length, 'لا يُطلب من المصادر شيء قبل التحقّق');
globalThis.links = [{ org: 'main' }]; ok((await post({ mode: 'topic', q: 'لاشيء' })).s === 200, 'المتربّي صاحب الحساب: مقبول'); globalThis.links = [];
role = [{ data: { status: 'suspended' } }, { data: {} }];
const r = await post({ mode: 'topic', q: 'كيف نغرس الصدق في الشباب؟' }), b = r.j.sections.find(s => s.k === 'books'), h = r.j.sections.find(s => s.k === 'enc');
ok(r.s === 200 && b.items.length === 1 && b.items[0].src === 'مدارج السالكين' && b.items[0].at === 'ج ٢، ص ٥', 'الكتاب بمؤلّفه وجزئه وصفحته، و«الصدقة» لا تختلط بـ«الصدق»');
ok(b.items[0].text.startsWith('قال المؤلّف') && !b.items[0].text.includes('حاشية') && b.items[0].head === 'باب الصدق', 'يبدأ النصّ بعد العنوان بلا حواشٍ');
ok(h.items.length === 1 && h.items[0].tag === 'صحيح', 'الحديث بدرجته، بلا ما لا يتعلّق');
const tu = r.j.sections.find(s => s.k === 'turath').items; ok(tu.length === 1 && tu[0].src === 'نضرة النعيم' && tu[0].at === 'ج ٣، ص ٩' && tu[0].text.startsWith('الصدق أصل') && !/[<>_]|حاشية/.test(tu[0].text), 'مكتبة تراث: نصٌّ نظيف بمصدره، بلا تكرار كتابٍ ولا نتيجة بعيدة');
ok(!r.j.sections.some(s => s.k === 'sheikh'), 'تعطّل مصدرٍ لا يُسقط البقيّة');
ok(!/u1|x@y|good/.test(sent.join()), 'لا اسم ولا بريد ولا معرّف إلى المصادر');
const n = (await post({ mode: 'topic', q: 'الفتور' })).j.sections.find(s => s.k === 'books').items; ok(n.length === 1 && !/الترمذي|___/.test(n[0].text), 'لا تُنسب حاشية المحقّق إلى المؤلّف');
const t = (await post({ mode: 'tafsir', s: 2, a: 45 })).j.sections; ok(!t.length || t[0].items[0].by === 'القرطبي', 'التفسير: المالكيّة أوّلًا');
ok((await post({ mode: 'tafsir', s: 115, a: 1 })).s === 400 && (await post({ mode: 'x' })).s === 400, 'المدخل الفاسد مرفوض');
let last; for (let i = 0; i < 45; i++) last = await post({ mode: 'page', b: 199, p: 10 }); ok(last.s === 200, 'البحث المتتابع مفتوح'); for (let i = 0; i < 20; i++) last = await post({ mode: 'page', b: 199, p: 10 }); ok(last.s === 429, 'حاجز البرامج الآليّة');
const I = await import('../../web-src/functions/murtaqa-texts/index.ts'); let day = true; for (let i = 0; i < 1000; i++) day = I.allowed('u9', 1e9 + i * 60e3) && day; ok(day, 'لا حدّ يوميّ');
ok(X.keys('كيف أعالج الفتور عند المتربّين في الفوج؟').join() === 'الفتور' && X.keys('برّ الوالدين').join() === 'بر,الوالدين', 'كلمات البحث من السؤال');
console.log(bad ? bad + ' FAIL' : 'ALL OK'); process.exit(bad ? 1 : 0);
