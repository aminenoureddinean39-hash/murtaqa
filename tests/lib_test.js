// اختبار المكتبة والتحضير + صلاحيات المربّي (الحصة والموادّ)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8771);

const MOCK = `
(() => {
  const role = localStorage.getItem('role') || 'owner';
  const store = window.__store = JSON.parse(localStorage.getItem('st') || '{}');
  const persist = () => localStorage.setItem('st', JSON.stringify(store));
  const snap = (p) => { const id = p.split('/').pop(); const d = store[p];
    return { exists: !!d, id, data: () => JSON.parse(JSON.stringify(d || {})) }; };
  const db = {
    doc: (p) => ({ get: async () => snap(p), set: async (v) => { store[p] = JSON.parse(JSON.stringify(v)); persist(); },
      update: async (v) => { store[p] = { ...(store[p] || {}), ...JSON.parse(JSON.stringify(v)) }; persist(); },
      delete: async () => { delete store[p]; persist(); } }),
    collection: (c) => ({ get: async () => ({ docs: Object.keys(store).filter(k => k.startsWith(c + '/') && k.split('/').length === 2).map(snap) }) })
  };
  window.__saved = []; window.__prompts = [];
  const names = { owner: 'المدير', mentor: 'المربّي سالم', lonely: 'المربّي بلا فوج' };
  const user = { me: async () => ({ name: names[role] }), isOwner: async () => role === 'owner', id: async () => role };
  const dl = { save: async (o) => { window.__saved.push(o); } };
  const mode = localStorage.getItem('sample') || 'on';
  const sample = async (msgs) => {
    const t = msgs[0].content; window.__prompts.push(t);
    if (/بطاقة تحضير/.test(t)) return { text: '## الهدف المعرفي\\nأن يعرف معنى الصبر.\\n## المدخل\\nقصّة قصيرة.\\n## المحاور\\n- معنى الصبر\\n- أنواعه\\n## الأدلة والنصوص\\n- {{ق:2:153}} الصبر والصلاة\\n- حديث: {{شاملة:الصبر ضياء}}\\n## التقويم\\n- ما الصبر؟' };
    return { text: '## الجواب\\nالصبر حبس النفس [1] **مهمّ**.\\n- قال تعالى {{ق:2:153}}\\n- و{{ق:200:1}} خطأ\\n<img src=x onerror="window.__xss=1">\\nللتوسّع: {{شاملة:الصبر على البلاء}}' };
  };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? dl : n === 'sample' ? (mode === 'on' ? sample : null) : null };
})();`;

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.addInitScript(() => { globalThis.MURTAQA_AI_ON = true; });
  const errors = [], fails = [];
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.addInitScript(MOCK);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message));
  pg.on('console', m => m.type() === 'error' && errors.push('CONSOLE ' + m.text()));
  pg.on('dialog', d => d.accept());
  const M = (fn, ...a) => pg.evaluate(fn, ...a);
  const as = async (role) => { await M((r) => localStorage.setItem('role', r), role); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(250); };
  const go = async (v, a) => { await M(([v, a]) => Murtaqa.go(v, a), [v, a]); await pg.waitForTimeout(350); };
  const shot = async (n) => { await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };

  await pg.goto('http://localhost:8771/'); await pg.waitForSelector('#app:not(.hidden)');
  const ids = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'نادي الهدى' }); await Murtaqa.loadRefs();
    const club = Murtaqa.state.clubs[0].id;
    await api.post('/groups', { name: 'فوج الأنصار', club_id: club, level: 'بنيان' }); await Murtaqa.loadRefs();
    const g1 = Murtaqa.state.groups[0].id;
    window.__store['access/mentor'] = { name: 'المربّي سالم', roles: ['mentor'], group_ids: [g1], modules: ['manhal'], status: 'active' };
    window.__store['access/lonely'] = { name: 'المربّي بلا فوج', roles: ['mentor'], group_ids: [], modules: ['manhal'], status: 'active' };
    localStorage.setItem('st', JSON.stringify(window.__store));
    return { g1, club };
  });

  /* ---- 1) المالك يُدرج مقرّرًا ---- */
  await go('library', 'cur');
  ok(await pg.$('#lib-add') != null, 'owner sees add material');
  await pg.click('#lib-add');
  await pg.fill('#lf_track', 'البنيان'); await pg.fill('#lf_unit', 'الوحدة الأولى: الأخلاق'); await pg.fill('#lf_order', '1');
  await pg.fill('#lf_title', 'خلق الصبر');
  await pg.fill('#lf_goals', 'أن يعرف معنى الصبر\nأن يحبّ الصابرين\nأن يصبر على أداء الواجب');
  await pg.fill('#lf_outline', '- معنى الصبر لغةً واصطلاحًا\n- أنواع الصبر الثلاثة\n- ثمرات الصبر');
  await pg.fill('#lf_texts', 'قال تعالى: يا أيها الذين آمنوا استعينوا بالصبر والصلاة');
  await pg.fill('#lf_refs', 'عدة الصابرين لابن القيم https://shamela.ws/book/38218/312');
  await pg.click('.modal .foot button[data-i="0"]'); await pg.waitForTimeout(400);
  ok(await M(() => Murtaqa.state.view) === 'lesson', 'saved lesson opens detail');
  ok(await M(() => !!document.querySelector('.lib-blk a[href^="https://shamela.ws/book/38218/312"]')), 'https ref becomes link');
  // درس مسودّة
  await M(async () => { await Murtaqa.docOf('lessons', 'draft1').set({ module: 'manhal', track: 'البنيان', unit: 'الوحدة الأولى: الأخلاق', title: 'مسودّة سرّية', status: 'draft' }); });
  await go('library', 'cur'); await shot('lib_cur_owner');
  ok(await M(() => document.body.innerText.includes('مسودّة سرّية')), 'owner sees draft');
  // موادّ المكتبة لا تظهر لقاءاتٍ في مدرسة الرواحل، ولقاءات الحضور لا تظهر في المكتبة
  const sep = await M(async () => {
    await Murtaqa.docOf('lessons', 'meet1').set({ date: '2026-12-10', track: 'البناء التزكوي', title: 'لقاء حضور', rows: {} });
    const meets = await Murtaqa.api.get('/lessons');
    return meets.some(x => x.id === 'meet1') && !meets.some(x => x.module);
  });
  ok(sep, 'rawahil meetings exclude library materials');
  await go('library', 'cur');
  ok(await M(() => !document.body.innerText.includes('لقاء حضور')), 'library hides attendance meetings');
  // «## » و«### » في النصوص الطويلة تصير عناوين، وملاحظات التحرير تظهر للمحرّر
  await M(async () => { await Murtaqa.docOf('lessons', 'hd1').set({ module: 'rawahil', track: 'البناء التزكوي', unit: 'تزكية', order: 1, title: 'درس معنون', status: 'draft',
    texts: '## الباب الأول\nفقرة أولى\n### فرع\n- أ\n- ب\n## الباب الثاني\nفقرة ثانية', edit_note: 'صُحّح عزو حديث' }); });
  await go('lesson', 'hd1');
  ok(await M(() => { const h4 = [...document.querySelectorAll('.lib-blk h4.lib-sub')].map(x => x.textContent), h5 = [...document.querySelectorAll('.lib-blk h5.lib-sub2')].map(x => x.textContent);
    return h4.includes('الباب الأول') && h4.includes('الباب الثاني') && h5.includes('فرع') && !document.body.innerText.includes('##'); }), 'headings render in long texts');
  ok(await M(() => document.body.innerText.includes('ملاحظات التحرير') && document.body.innerText.includes('صُحّح عزو حديث')), 'editor sees edit note');

  /* ---- 2) المربّي: الحصة والموادّ ---- */
  await as('mentor');
  await go('sessions');
  ok(await M(() => !document.querySelector('.msg.info')?.textContent.includes('لم يُربط')), 'mentor with group: no warning');
  await pg.click('#new'); await pg.waitForTimeout(250);
  const opts = await M(() => [...document.querySelectorAll('.modal select[name=group_id] option')].map(o => o.textContent));
  ok(opts.length === 1 && opts[0].includes('فوج الأنصار'), 'session modal lists own group only: ' + opts.join('|'));
  ok(await pg.$eval('.modal [name=month_label]', e => e.value) === 'الشهر الأول', 'first session proposes the first month');
  await pg.fill('.modal [name=month_label]', '');
  await pg.fill('.modal input[name=date]', '2026-12-15');
  await pg.click('.modal .foot button[data-i="0"]'); await pg.waitForTimeout(400);
  ok(await M(() => Murtaqa.state.view) === 'session', 'mentor created session');
  const sid = await M(() => Murtaqa.state.arg);
  const put = await M(async (id) => { try { await Murtaqa.api.put('/sessions/' + id, { material_1: 'خلق الصبر', axis_1: '' }); return 'ok'; } catch (e) { return e.message; } }, sid);
  ok(put === 'ok', 'mentor sets session material: ' + put);

  await go('library', 'cur');
  ok(!(await M(() => document.body.innerText.includes('مسودّة سرّية'))), 'mentor does not see draft');
  ok(await pg.$('#lib-add') != null, 'mentor sees add material');
  await pg.click('#lib-add');
  ok(!(await pg.$('#lf_status')), 'mentor has no status select');
  await pg.fill('#lf_track', 'البنيان'); await pg.fill('#lf_title', 'بطاقات الصبر للأشبال');
  await pg.fill('#lf_activities', 'لعبة البطاقات: كلّ بطاقة موقف فيه صبر');
  await pg.click('.modal .foot button[data-i="0"]'); await pg.waitForTimeout(400);
  ok(await pg.$('#ls-edit') != null, 'mentor can edit own material');
  await go('library', 'cur');
  ok(await M(() => document.body.innerText.includes('أضافها المربّي سالم')), 'mentor material tagged with author');
  const ownerLesson = await M(async () => (await Murtaqa.rowsOf('lessons')).find(l => l.title === 'خلق الصبر').id);
  await go('lesson', ownerLesson);
  ok(!(await pg.$('#ls-edit')), 'mentor cannot edit official lesson');

  /* ---- 3) بطاقة التحضير ---- */
  await pg.click('#ls-prep'); await pg.waitForTimeout(400);
  ok(await M(() => document.querySelector('[name=goals_k]').value) === 'أن يعرف معنى الصبر', 'prep prefilled from lesson goals');
  ok(await M(() => document.querySelector('[name=points]').value.includes('أنواع الصبر')), 'prep prefilled outline');
  await pg.fill('[name=hook]', 'سؤال: متى صبرتَ آخر مرّة؟');
  await pg.click('#pp-evadd');
  await pg.selectOption('#pp-ev [data-ev]:last-child [name=es]', '2');
  await pg.fill('#pp-ev [data-ev]:last-child [name=ea]', '153');
  await pg.dispatchEvent('#pp-ev [data-ev]:last-child [name=ea]', 'change');
  const qlink = await M(() => document.querySelector('#pp-ev [data-ev]:last-child .ev-links [data-ayt]')?.textContent);
  ok(qlink === 'بيان الآية وأدواتها', 'quran evidence opens ayah in app: ' + qlink);
  await pg.fill('#pp-ev [data-ev]:last-child [name=ea]', '999');
  await pg.dispatchEvent('#pp-ev [data-ev]:last-child [name=ea]', 'input');
  ok(await M(() => !document.querySelector('#pp-ev .ev-links a')), 'invalid ayah gives no link');
  await pg.fill('#pp-ev [data-ev]:last-child [name=ea]', '153');
  await pg.dispatchEvent('#pp-ev [data-ev]:last-child [name=ea]', 'input');
  await pg.click('#pp-evadd');
  await pg.selectOption('#pp-ev [data-ev]:last-child [name=ek]', 'h');
  await pg.fill('#pp-ev [data-ev]:last-child [name=et]', 'عجبًا لأمر المؤمن إنّ أمره كلّه خير');
  await pg.dispatchEvent('#pp-ev [data-ev]:last-child [name=et]', 'change');
  ok(await M(() => !!document.querySelector('#pp-ev [data-ev]:last-child .ev-links [data-vfy]')), 'hadith evidence verifies in app');
  await pg.check('#pp-ev [data-ev]:first-child [name=eok]');
  ok(await M(() => document.querySelector('#pp-meter').textContent.includes('1/2')), 'meter counts verified evidence');
  await pg.click('#pp-save'); await pg.waitForTimeout(400);
  const prep = await M(async () => (await Murtaqa.rowsOf('preps'))[0]);
  ok(prep && prep.evidence.length === 2 && prep.evidence[0].s === 2 && prep.evidence[0].a === 153 && prep.evidence[0].ok && prep.lesson_id === ownerLesson, 'prep saved with evidence');
  await pg.click('#pp-print'); await pg.waitForTimeout(200);
  ok(await M(() => window.__saved.at(-1)?.filename.includes('تحضير') && window.__saved.at(-1).data.includes('﴿البقرة: 153﴾')), 'prep print file');
  await shot('lib_prep');

  /* ---- 4) البحث ---- */
  await go('library', 'search');
  await pg.fill('#lsf [name=q]', 'الصبر'); await pg.click('#lsf button'); await pg.waitForTimeout(300);
  const nForms = await M(() => document.querySelectorAll('#lsr .hit').length);
  ok(nForms > 0 && await M(() => !!document.querySelector('#lsr mark')), 'search finds and marks: ' + nForms);
  ok(await M(() => !!document.querySelector('#lsr [data-ls-ai]') && ![...document.querySelectorAll('a')].some(a => a.href.includes('ahmadalsayed'))), 'outside the library: ask the assistant in app');
  await pg.fill('#lsf [name=q]', 'صابرون'); await pg.click('#lsf button'); await pg.waitForTimeout(300);
  const fA = await M(() => document.querySelectorAll('#lsr .hit').length);
  await pg.uncheck('[name=forms]'); await pg.waitForTimeout(300);
  const fB = await M(() => document.querySelectorAll('#lsr .hit').length);
  ok(fA > 0 && fB === 0, `forms matching: صابرون finds الصابرين (${fA} with, ${fB} without)`);
  await pg.check('[name=forms]');
  await pg.fill('#lsf [name=q]', 'أنواع الصبر الثلاثة'); await pg.click('label:has(> input[value=phrase])'); await pg.waitForTimeout(300);
  ok(await M(() => document.querySelectorAll('#lsr .hit').length) >= 1, 'phrase mode');
  await pg.fill('#lsf [name=q]', 'الصبر الحاسوب'); await pg.click('label:has(> input[value=all])'); await pg.waitForTimeout(300);
  ok(await M(() => document.querySelectorAll('#lsr .hit').length) === 0, 'all-words mode excludes partial');
  await pg.click('label:has(> input[value=any])'); await pg.waitForTimeout(300);
  ok(await M(() => document.querySelectorAll('#lsr .hit').length) > 0, 'any-word mode includes partial');
  ok(!(await M(() => document.body.innerText.includes('مسودّة سرّية'))), 'search hides drafts from mentor');
  await shot('lib_search');

  /* ---- 5) اسأل سؤالًا ---- */
  await go('library', 'ask');
  await pg.fill('#la-q', 'كيف أربّي الأشبال على الصبر؟'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans'); await pg.waitForTimeout(200);
  ok(await M(() => !!document.querySelector('.ans h4') && !!document.querySelector('.ans b')), 'answer renders headings/bold');
  ok(await M(() => { const a = document.querySelector('.ans .qref'); return a && a.getAttribute('href') === '#' && a.dataset.s === '2' && a.dataset.a === '153'; }), 'quran ref opens inside the app');
  ok(await M(() => document.querySelector('.ans').textContent.includes('{{ق:200:1}}')), 'invalid quran ref left as text');
  ok(await M(() => { const a = document.querySelector('.ans .sref'); return a && a.getAttribute('href') === '#' && !!a.dataset.vq; }), 'text ref verifies inside the app, no external link');
  ok(await M(() => !window.__xss && !document.querySelector('.ans img')), 'answer html escaped');
  ok(await M(() => window.__prompts.at(-1).includes('مقاطع المكتبة') && window.__prompts.at(-1).includes('[1]') && !window.__prompts.at(-1).includes('مسودّة سرّية')), 'prompt carries visible passages only');
  await shot('lib_ask');
  ok(await M(() => /^\(.+\)$/.test(document.querySelector('.ans .cite').textContent.trim()) && !/^\(\d+\)$/.test(document.querySelector('.ans .cite').textContent.trim())), 'citation shows the source title, not a number: ' + await M(() => document.querySelector('.ans .cite').textContent));
  await pg.click('.ans .cite'); await pg.waitForTimeout(350);
  ok(['lesson', 'prep'].includes(await M(() => Murtaqa.state.view)), 'citation opens source');

  /* ---- 6) مسودّة التحضير الآليّة ---- */
  await go('prep', 'new');
  await pg.fill('#pp-title', 'الصبر'); await pg.fill('[name=hook]', 'مدخلي أنا');
  await pg.click('#pp-ai'); await pg.waitForTimeout(500);
  ok(await M(() => document.querySelector('[name=goals_k]').value) === 'أن يعرف معنى الصبر.', 'AI fills empty goal');
  ok(await M(() => document.querySelector('[name=hook]').value) === 'مدخلي أنا', 'AI keeps user text');
  ok(await M(() => document.querySelectorAll('#pp-ev [data-ev]').length) === 2, 'AI evidence rows');
  ok(await M(() => document.querySelector('#pp-ev [data-ev] [name=es]').value) === '2', 'AI quran evidence parsed');

  /* ---- 7) بلا إجابة آليّة: أقرب المواضع ---- */
  await M(() => { localStorage.setItem('sample', 'off'); Murtaqa.go('hub'); }); await pg.click('#leave-ask [data-l]'); await as('mentor');
  await go('library', 'ask'); await pg.fill('#la-q', 'الصبر عند الأشبال'); await pg.click('#la-go'); await pg.waitForTimeout(500);
  ok(await M(() => document.querySelector('#lar .msg')?.textContent.includes('غير متاح') && document.querySelectorAll('#lar .hit').length > 0), 'fallback shows passages');
  await M(() => localStorage.setItem('sample', 'on'));

  /* ---- 8) مربّي بلا فوج ---- */
  await as('lonely');
  await go('sessions');
  ok(await M(() => document.body.innerText.includes('لم يُربط حسابك بفوجٍ بعد')), 'lonely mentor sees warning');
  await pg.click('#new'); await pg.waitForTimeout(250);
  ok(await M(() => document.querySelector('.modal h3')?.textContent) === 'لم يُسنَد إليك فوجٌ بعد', 'lonely mentor gets explanation');
  await pg.click('.modal [data-x]');

  /* ---- 9) الصلاحيات: لا يُحفظ مربٍّ بلا فوج ---- */
  await as('owner');
  await go('access');
  await M(() => document.querySelectorAll('.ac-sec').forEach(x => { x.open = true; })); await pg.waitForTimeout(200);
  ok(await M(() => document.body.innerText.includes('بلا فوج: لا يستطيع تسجيل الحصص')), 'access lists mentor without group');
  const err = await M(async () => {
    const b = [...document.querySelectorAll('.acr button')].find(x => /تعديل/.test(x.textContent) && x.closest('.acr').textContent.includes('بلا فوج'));
    if (!b) return 'no edit button'; b.click(); await new Promise(r => setTimeout(r, 300));
    const save = [...document.querySelectorAll('.modal .foot button')].find(x => /حفظ/.test(x.textContent)); save.click();
    await new Promise(r => setTimeout(r, 300));
    return [...document.querySelectorAll('.msg.err')].map(x => x.textContent).join('|');
  });
  ok(err.includes('اختر فوج المربّي'), 'access save blocks mentor without group: ' + err);

  /* ---- 9b) لا أسماء للمصادر الخارجية في الواجهة ---- */
  await M(() => document.querySelectorAll('.modal [data-x]').forEach(b => b.click())); await pg.waitForTimeout(200);
  for (const t of ['cur', 'search', 'ask', 'quran']) {
    await go('library', t);
    const bad = await M(() => ['الشاملة', 'أحمد السيد', 'الباحث القرآني', 'tafsir.app', 'shamela'].filter(w => document.querySelector('#view').innerText.includes(w)));
    ok(!bad.length, `library/${t}: no source names shown (${bad.join(',')})`);
  }
  ok(await M(() => !Murtaqa.lib.ASK_SYSTEM.includes('المكتبة الشاملة') && Murtaqa.lib.ASK_SYSTEM.includes('المذهب المالكي')), 'prompt: Maliki reference, no site names');

  /* ---- 9c) آيات القرآن ---- */
  await go('library', 'quran');
  await pg.selectOption('#lqf [name=s]', '2'); await pg.fill('#lqf [name=a]', '153'); await pg.dispatchEvent('#lqf [name=a]', 'input');
  const qt = await M(() => ({ groups: [...document.querySelectorAll('#lqt .ayt-g h4')].map(h => h.textContent), hrefs: [...document.querySelectorAll('#lqt a')].map(a => a.href) }));
  ok(qt.groups[0] === 'تفاسير المالكية' && qt.groups.includes('أسباب النزول') && qt.groups.includes('الإعراب') && qt.groups.includes('القراءات'), 'quran tab groups: ' + qt.groups.join('|'));
  ok(qt.hrefs.includes('https://tafsir.app/qurtubi/2/153') && qt.hrefs.includes('https://tafsir.app/wahidi-asbab/2/153') && qt.hrefs.includes('https://tafsir.app/m-warsh-text/2/153'), 'quran tab links: ' + qt.hrefs.length);
  await pg.fill('#lqf [name=a]', '999'); await pg.dispatchEvent('#lqf [name=a]', 'input');
  ok(await M(() => document.querySelector('#lqt a').href.endsWith('/2/286')), 'ayah clamped to surah length');
  await go('library', 'ask');
  await pg.fill('#la-q', 'ما فضل الصبر؟'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans'); await pg.waitForTimeout(200);
  await pg.click('.ans .qref'); await pg.waitForTimeout(250);
  ok(await M(() => document.querySelectorAll('.modal .ayt a').length > 20 && document.querySelector('.modal h3').textContent.includes('153')), 'answer ayah opens tools');
  await pg.click('.modal [data-x]');
  await go('library', 'cur'); await shot('lib_quran_dummy');
  await go('library', 'quran'); await pg.selectOption('#lqf [name=s]', '2'); await pg.fill('#lqf [name=a]', '153'); await pg.dispatchEvent('#lqf [name=a]', 'input'); await shot('lib_quran');

  /* ---- 9d) الشهر التربوي: ستّ حصص ---- */
  await M(async (g) => {
    for (const n of ['أحمد', 'بلال', 'صهيب']) await Murtaqa.api.post('/members', { full_name: n, group_id: g, status: 'نشط' });
  }, ids.g1);
  const S = await M(async (g) => {
    const mk = async (date, no, body) => { const r = await Murtaqa.api.post('/sessions', { group_id: g, date, month_label: 'الشهر الأول', session_no: no }); if (body) await Murtaqa.api.put('/sessions/' + r.id, body); return r.id; };
    return {
      s1: await mk('2025-01-05', 1, { material_1: 'الإخلاص', material_2: 'برّ الوالدين' }),
      s2: await mk('2025-01-12', 2, { material_1: 'الصبر' }),
      other: await (async () => { const r = await Murtaqa.api.post('/sessions', { group_id: g, date: '2025-02-01', month_label: 'الشهر الثاني', session_no: 1 }); await Murtaqa.api.put('/sessions/' + r.id, { material_1: 'من شهر آخر' }); return r.id; })(),
      s5: await mk('2025-01-26', 5),
      s6: await mk('2025-01-19', 6)
    };
  }, ids.g1);
  await go('session', S.s5);
  const heads = await M(() => [...document.querySelectorAll('.imp-t thead .imp-h')].map(x => x.textContent));
  ok(heads.join('|') === 'الإخلاص|برّ الوالدين|الصبر', 'session 5 lists month materials only: ' + heads.join('|'));
  ok(await M(() => document.querySelector('#sform fieldset[data-k=tarbawi]').hidden && document.querySelector('#kind-tag').textContent === 'قياس الأثر والمراجعة'), 'session 5 hides materials');
  ok(await M(() => !!document.querySelector('#att')), 'session 5 keeps attendance and ward');
  const sels = await M(() => document.querySelectorAll('[data-imp]').length);
  ok(sels === 9, 'impact grid 3x3: ' + sels);
  await M(() => { const ss = [...document.querySelectorAll('[data-imp]')]; const v = ['2', '2', '0', '2', '1', '0', '1', '2', '2'];
    ss.forEach((x, i) => { x.value = v[i]; x.dispatchEvent(new Event('change')); }); });
  ok(await M(() => document.querySelector('[data-sum]').textContent.startsWith('67٪')), 'live mastery sum: ' + await M(() => document.querySelector('[data-sum]').textContent));
  await pg.fill('#impf [name=review_notes]', 'نعيد مادّة الصبر');
  await M(() => document.querySelectorAll('#att tbody tr.att-row').forEach(tr => tr.querySelector('input[value="حاضر"]').checked = true));
  await pg.click('#save'); await pg.waitForTimeout(450);
  const saved = await M(async (id) => (await Murtaqa.api.get('/sessions/' + id)).session, S.s5);
  ok(saved.impact && Object.keys(saved.impact).length === 3 && saved.review_notes === 'نعيد مادّة الصبر' && Object.values(saved.impact).every(r => Object.keys(r).length === 3), 'impact saved per material');
  const forged = await M(async (id) => { await Murtaqa.api.put('/sessions/' + id, { impact: { fake: { 'x:1': 2 } } }); return (await Murtaqa.api.get('/sessions/' + id)).session.impact; }, S.s5);
  ok(!forged, 'impact rejects unknown members/materials');
  await M(async (id) => { await Murtaqa.api.put('/sessions/' + id, { impact: Object.fromEntries([...document.querySelectorAll('[data-imp]')].reduce((m, x) => { const o = m.get(x.dataset.imp) || {}; o[x.dataset.mk] = +x.value; return m.set(x.dataset.imp, o); }, new Map())) }); }, S.s5);
  await shot('session5');

  await go('session', S.s6);
  ok(await M(() => !document.querySelector('#sform [data-k=takmili]').hidden && document.querySelector('#sform fieldset[data-k=tarbawi]').hidden && !document.querySelector('#imp')), 'session 6 shows activity fields');
  await pg.selectOption('#sform [name=act_type]', 'رحلة'); await pg.fill('#sform [name=activity]', 'رحلة إلى الواحة'); await pg.fill('#sform [name=act_place]', 'تاغزوت');
  await pg.click('#save'); await pg.waitForTimeout(400);
  const s6 = await M(async (id) => (await Murtaqa.api.get('/sessions/' + id)).session, S.s6);
  ok(s6.act_type === 'رحلة' && s6.activity === 'رحلة إلى الواحة' && s6.act_place === 'تاغزوت', 'session 6 saved');
  await shot('session6');

  // تغيير النوع من الحصة 2 إلى 5 يُظهر الجدول بعد الحفظ
  await go('session', S.s2);
  ok(await M(() => document.querySelector('#sform [name=activity_t]') && !document.querySelector('#sform fieldset[data-k=tarbawi]').hidden), 'session 2 is tarbawi');

  await go('group', ids.g1);
  await M(() => [...document.querySelectorAll('[data-tab],button')].find(b => /الشهر التربوي|الشهور/.test(b.textContent))?.click()); await pg.waitForTimeout(300);
  const slots = await M(() => [...document.querySelectorAll('.month')].map(m => m.querySelectorAll('.slot').length));
  ok(slots.length && slots.every(n => n === 6), 'month grid has 6 slots: ' + slots.join(','));
  await shot('group_month');

  const rep = await M(async (g) => Murtaqa.api.get('/reports/monthly?group_id=' + g + '&period=' + encodeURIComponent('l:الشهر الأول')), ids.g1);
  ok(rep.period.expected === 6 && rep.summary.sessions === 4, `report expects 6 (${rep.period.expected}), counts 4 (${rep.summary.sessions})`);
  ok(rep.impact && rep.impact.score === 67 && rep.impact.materials.length === 3 && rep.impact.weak.length === 2, 'report impact: ' + JSON.stringify(rep.impact && { s: rep.impact.score, w: rep.impact.weak.map(x => x.full_name) }));
  await M((g) => sessionStorage.setItem('mr_' + g, 'l:الشهر الأول'), ids.g1);
  await go('monthly', ids.g1); await pg.waitForTimeout(400);
  ok(await M(() => document.body.innerText.includes('أثر موادّ الشهر') && document.body.innerText.includes('النشاط التكميلي')), 'monthly report shows impact & activity');
  await shot('monthly_impact');

  // اقتراح رقم الحصة التالية
  await go('sessions'); await pg.click('#new'); await pg.waitForTimeout(500);
  const sug = await M(() => ({ m: document.querySelector('.modal [name=month_label]').value, n: document.querySelector('.modal [name=session_no]').value, k: document.querySelectorAll('.modal [name=session_no] option').length }));
  ok(sug.k === 6 && sug.m && sug.n, 'new-session modal suggests next: ' + JSON.stringify(sug));
  await pg.click('.modal [data-x]');

  /* ---- 10) الهاتف ---- */
  await pg.setViewportSize({ width: 390, height: 844 });
  await as('mentor');
  for (const [v, a] of [['library', 'cur'], ['library', 'search'], ['library', 'ask'], ['library', 'quran'], ['prep', prep.id], ['lesson', ownerLesson], ['session', S.s5], ['session', S.s6], ['group', ids.g1]]) {
    await go(v, a);
    if (v === 'library' && a === 'search') { await pg.fill('#lsf [name=q]', 'الصبر'); await pg.click('#lsf button'); await pg.waitForTimeout(300); }
    const ov = await M(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ov > 1) console.log('  wide:', await M(() => [...document.querySelectorAll('#view *')].filter(e => e.getBoundingClientRect().left < -1 || e.getBoundingClientRect().right > innerWidth + 1).slice(0, 6).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().width)).join(' | ')));
    ok(ov <= 1, `phone ${v}/${a} no overflow (${ov})`);
  }
  await go('prep', prep.id); await shot('lib_prep_phone');
  await go('session', S.s5); await shot('session5_phone');
  await M(() => { document.documentElement.dataset.theme = 'dark'; }); await go('library', 'cur'); await shot('lib_cur_dark_phone');

  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  console.log(fails.length ? `FAILED ${fails.length}` : 'ALL PASSED');
  await br.close(); srv.close();
  process.exit(fails.length || errors.length ? 1 : 0);
})();
