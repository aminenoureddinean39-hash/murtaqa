// اختبار المساعد الذكيّ: الأنماط، والبحث في الشبكة، والمصادر، وبيان الآية والتحقّق داخل التطبيق، وأسئلة الحصة الخامسة
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8773);

const MOCK = `
(() => {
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
  window.__calls = [];
  const user = { me: async () => ({ name: 'المدير' }), isOwner: async () => true, id: async () => 'owner' };
  const web = localStorage.getItem('web') !== 'off';
  const sample = async (msgs, opts = {}) => {
    const t = msgs[0].content; window.__calls.push({ t, opts: { ...opts, onText: undefined } });
    const srcs = [{ url: 'https://example.org/qurtubi/2/153', title: 'تفسير القرطبي <b>x</b>' }, { url: 'javascript:alert(1)', title: 'bad' }, { url: 'https://example.org/qurtubi/2/153', title: 'dup' }];
    const S = opts.webSearch ? srcs : undefined;
    if (/حصّة قياس الأثر والمراجعة/.test(t)) return { text: '## أسئلة كل مادة\\n### الإخلاص\\n- ماذا تعلّمت؟\\n## سبر الآراء في مجموعات\\n- قضيّة', sources: S };
    if (/بيان الآية المذكورة/.test(t)) return { text: '## المعنى الإجمالي\\nالاستعانة بالصبر والصلاة.\\n## أقوال المفسرين\\nقال القرطبي: «الصبر على الطاعة».', sources: S };
    if (/التحقّق من نصٍّ/.test(t)) return { text: '## الحكم عليه\\nصحّحه فلانٌ كما نُقل.', sources: S };
    return { text: '## الجواب\\nالصبر حبس النفس **مهمّ**.\\n- قال تعالى {{ق:2:153}}\\n<img src=x onerror="window.__xss=1">\\nللتوسّع: {{شاملة:الصبر ضياء}}', sources: S };
  };
  sample.limits = async () => ({ webSearch: web, images: false });
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : n === 'sample' ? sample : null };
})();`;

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1200, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { globalThis.MURTAQA_AI_ON = true; });
  const errors = [], fails = [];
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.route(/shamela|tafsir\.app|example\.org/, r => r.fulfill({ body: 'ext' }));
  await ctx.addInitScript(MOCK);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message));
  pg.on('console', m => m.type() === 'error' && errors.push('CONSOLE ' + m.text()));
  const M = (fn, ...a) => pg.evaluate(fn, ...a);
  const go = async (v, a) => { await M(([v, a]) => Murtaqa.go(v, a), [v, a]); await pg.waitForTimeout(350); };
  const last = () => M(() => window.__calls[window.__calls.length - 1]);
  const shot = async (n) => { await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };

  await pg.goto('http://localhost:8773/'); await pg.waitForSelector('#app:not(.hidden)');
  const g1 = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'نادي الهدى' }); await Murtaqa.loadRefs();
    await api.post('/groups', { name: 'فوج الأنصار', club_id: Murtaqa.state.clubs[0].id, level: 'رواسي' }); await Murtaqa.loadRefs();
    return Murtaqa.state.groups[0].id;
  });

  /* 1) لوحة المساعد */
  await go('library', 'ask');
  ok(await M(() => [...document.querySelectorAll('[data-lt]')].some(b => b.textContent === 'المساعد الذكي')), 'tab named المساعد الذكي');
  ok(await M(() => [...document.querySelectorAll('[data-am]')].map(b => b.textContent).join('|')) === 'سؤال|كلمة توجيهية|مادّة تربوية|بين يدي السورة|تحقّق من نصّ|بطاقات مذاكرة', 'six modes');
  ok(await M(() => document.querySelector('[data-dp="deep"]').classList.contains('on')), 'verified mode is the default');
  await pg.click('[data-dp="quick"]');
  ok(await M(() => localStorage.getItem('mq_depth') === 'quick' && document.querySelector('[data-dp="quick"]').getAttribute('aria-checked') === 'true'), 'quick mode chosen and remembered');
  await pg.fill('#la-q', 'كيف أعالج الفتور عند الرواحل؟'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans');
  let c = await last();
  ok(!c.opts.webSearch && c.opts.cache === false && /العوالم الثلاثة/.test(c.t) && /المذهب المالكي/.test(c.t) && !/لديك الآن بحثٌ في الشبكة/.test(c.t), 'quick answer: no web search'); ok(/جوابٌ «سريع»/.test(c.t) && !/جوابٌ «محقَّق»/.test(c.t), 'quick rules in prompt');
  ok(/مساعد مُرتقى الذكيّ/.test(c.t) && /لا تذكر أبدًا اسم أيّ نموذج/.test(c.t), 'prompt: independent identity');
  ok(await M(() => /جوابٌ فوريّ/.test(document.querySelector('.ai-foot').textContent) && !!document.querySelector('[data-deepen]')), 'instant footer + document button');
  await pg.click('[data-deepen]'); await pg.waitForFunction(() => !document.querySelector('[data-deepen]') || document.querySelector('[data-deepen]:not([disabled])') && /موثَّق/.test(document.querySelector('.ai-foot').textContent));
  c = await last();
  ok(c.opts.webSearch === true && c.opts.modelTier === 'complex' && c.opts.cache === false, 'documenting uses web search');
  ok(/المرتكزات الخمسة/.test(c.t) && /لديك الآن بحثٌ في الشبكة/.test(c.t), 'prompt has framework + Maliki + web rules');
  ok(/السؤال: كيف أعالج الفتور/.test(c.t), 'question field');
  ok(/جوابٌ «محقَّق»/.test(c.t) && /مواضع الاتفاق والاختلاف/.test(c.t) && /## الخلاصة/.test(c.t), 'verified rules: quote+source, agreement/disagreement, summary');
  ok(await M(() => document.querySelector('.ai-depth.deep')?.textContent === 'محقّق'), 'verified chip on answer');
  ok(await M(() => { const d = document.createElement('div');
    d.innerHTML = Murtaqa.lib.answerCard({ text: '## تعريف العبادة\n> «اسم جامع لكل ما يحبه الله ويرضاه»\n— ابن تيمية، العبودية، ص ٤٤\n## الخلاصة\nالعبادة تشمل الظاهر والباطن.\nللتوسّع: {{شاملة:العبادة}}\nس: ما الإخلاص؟\nج: تصفية العمل لله.', web: true }, { mode: 'ask' });
    const q = d.querySelector('blockquote.ans-q'), sum = d.querySelector('.ans-sum');
    return q && q.querySelector('cite.src-chip').textContent === 'ابن تيمية، العبودية، ص ٤٤' && sum && /تشمل الظاهر/.test(sum.textContent) && !/للتوسّع/.test(sum.textContent)
      && d.querySelector('details.fc summary').textContent === 'ما الإخلاص؟' && /تصفية/.test(d.querySelector('details.fc div').textContent); }), 'render: quote with source chip, summary box, flashcard');
  // المصدر يُذكر في موضعه من الجواب: لا قائمة تحته، ولا رابط يُخرج من التطبيق، ولا اسم موقع
  ok(await M(() => !document.querySelector('.lib-wsrc, .lib-src, .lib-srch') && !document.querySelector('.lib-ans a[target="_blank"], .lib-ans a[href^="http"]') && !/example\.org/.test(document.querySelector('.lib-ans').textContent)), 'no source list, outside links or site names under the answer');
  ok(await M(() => !document.querySelector('.lib-wsrc b') && !window.__xss && !document.querySelector('.ans img')), 'no markup from answer or sources');
  ok(await M(() => /موثَّقٌ من كتب أهل العلم/.test(document.querySelector('.ai-foot').textContent)), 'draft footer mentions sources');
  ok(await M(() => !/الشاملة|أحمد السيد|الباحث القرآني|الجمعية|Claude|tafsir\.app|shamela/i.test(document.querySelector('#lib-pane').innerText)), 'no external names in UI text');
  await pg.click('[data-copy-ans]'); await pg.waitForTimeout(200);
  const clip = await M(() => navigator.clipboard.readText());
  ok(clip.includes('﴿البقرة: 153﴾') && !clip.includes('{{') && !clip.includes('**'), 'copy gives readable text');
  await shot('ai_ask');

  /* 2) الإحالة إلى نصٍّ: تحقّقٌ داخل التطبيق */
  const pagesBefore = ctx.pages().length;
  await pg.click('.ans .sref'); await pg.waitForSelector('.modal .lib-ans');
  c = await last();
  ok(/التحقّق من نصٍّ/.test(c.t) && /النصّ: الصبر ضياء/.test(c.t) && c.opts.webSearch, 'sref verifies in app');
  ok(ctx.pages().length === pagesBefore && await M(() => document.querySelector('.modal h3').textContent === 'تحقّق من نصّ'), 'no navigation away');
  await M(() => document.querySelector('.modal [data-x]').click());

  /* 3) الآية: بيانها داخل التطبيق */
  await pg.click('.ans .qref'); await pg.waitForSelector('.modal [data-ayx]');
  ok(await M(() => !document.querySelector('.modal .ayt-more').open), 'book links folded');
  await pg.click('.modal [data-ayx]'); await pg.waitForSelector('.modal [data-ayout] .lib-ans');
  c = await last();
  ok(/بيان الآية المذكورة/.test(c.t) && /\{\{ق:2:153\}\}/.test(c.t) && /الآية: سورة البقرة \(2\)، الآية 153/.test(c.t) && c.opts.webSearch, 'tafsir prompt');
  ok(await M(() => document.querySelector('.modal .lib-ans h3').textContent.includes('153') && !document.querySelector('.modal .lib-wsrc, .modal .lib-ans a[href^="http"]')), 'tafsir card without outside links');
  await shot('ai_ayah');
  await M(() => document.querySelector('.modal [data-x]').click());

  /* 4) الأنماط الأخرى */
  await pg.click('[data-am="wa"]');
  ok(await M(() => !!document.querySelector('[name=lv]') && document.querySelector('#la-go').textContent.includes('اكتب المسودّة')), 'wa mode shows level');
  await pg.fill('#la-q', 'التوبة وفتح صفحة جديدة'); await pg.selectOption('[name=lv]', 'رواسي'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans');
  c = await last();
  ok(/كلمةٌ توجيهيّة/.test(c.t) && /الموضوع: التوبة/.test(c.t) && /المستوى: رواسي/.test(c.t), 'wa prompt');
  ok(await M(() => document.querySelector('.ai-tag').textContent.includes('كلمة توجيهية')), 'wa tag');
  await pg.click('[data-am="mat"]'); await pg.fill('#la-q', 'الصحبة الصالحة'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans');
  c = await last(); ok(/الدليل المعياريّ للمشروع/.test(c.t) && /عين على الوحي/.test(c.t), 'mat prompt');
  await pg.click('[data-am="surah"]');
  ok(await M(() => !!document.querySelector('[name=surah]')), 'surah select');
  await pg.selectOption('[name=surah]', '18'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans');
  c = await last(); ok(/بين يدي السورة/.test(c.t) && /السورة: الكهف \(18\)/.test(c.t), 'surah prompt');
  ok(await M(() => document.querySelector('.lib-ans h3').textContent === 'سورة الكهف'), 'surah title');
  await pg.click('[data-am="verify"]'); await pg.fill('#la-q', 'اطلبوا العلم ولو بالصين'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans');
  c = await last(); ok(/التحقّق من نصٍّ/.test(c.t) && /النصّ: اطلبوا العلم/.test(c.t), 'verify prompt');
  await pg.click('[data-am="cards"]'); await pg.fill('#la-q', 'الإخلاص'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans');
  c = await last(); ok(/بطاقات مذاكرة/.test(c.t) && /الموضوع: الإخلاص/.test(c.t) && !/جوابٌ «سريع»/.test(c.t), 'cards prompt');
  await pg.click('[data-am="ask"]'); await pg.waitForTimeout(200);
  ok(await M(() => document.querySelector('#la-q').value === 'الإخلاص' && !document.querySelector('#lar .lib-ans')), 'switching mode clears stale answer');

  /* 5) البحث: ما ليس في المكتبة يُسأل عنه المساعد */
  await go('library', 'search');
  await pg.fill('#lsf [name=q]', 'زهدالسلف'); await pg.press('#lsf [name=q]', 'Enter'); await pg.waitForSelector('[data-ls-ai]');
  const n0 = await M(() => window.__calls.length);
  await pg.click('[data-ls-ai]'); await pg.waitForSelector('.lib-ans');
  ok(await M(() => Murtaqa.state.arg === 'ask' || document.querySelector('[data-lt="ask"]').classList.contains('on')), 'search → assistant tab');
  ok(await M((n) => window.__calls.length === n + 1 && /السؤال: زهدالسلف/.test(window.__calls[n].t), n0), 'search auto-asks');

  /* 6) تبويب الآيات */
  await go('library', 'quran'); await pg.waitForSelector('#lqt [data-ayx]');
  await pg.click('#lqt [data-ayx]'); await pg.waitForSelector('#lqt .lib-ans');
  ok(/بيان الآية المذكورة/.test((await last()).t), 'quran tab explains in app');

  /* 7) أسئلة الحصة الخامسة */
  await M(async (g) => { for (const n of ['أحمد', 'بلال']) await Murtaqa.api.post('/members', { full_name: n, group_id: g, status: 'نشط' }); }, g1);
  const s5 = await M(async (g) => {
    const mk = async (date, no, body) => { const r = await Murtaqa.api.post('/sessions', { group_id: g, date, month_label: 'الشهر الأول', session_no: no }); if (body) await Murtaqa.api.put('/sessions/' + r.id, body); return r.id; };
    await mk('2027-01-05', 1, { material_1: 'الإخلاص', axis_1: 'الإيمان', material_2: 'برّ الوالدين', guiding_word: 'الكلمة الطيبة صدقة' });
    await mk('2027-01-12', 2, { material_1: 'الصبر', sermon: 'موعظة في الصبر على الطاعة' });
    return mk('2027-01-26', 5);
  }, g1);
  await go('session', s5); await pg.waitForSelector('#imp-ai');
  await pg.click('#imp-ai'); await pg.waitForSelector('#imp-q .lib-ans');
  c = await last();
  ok(/حصّة قياس الأثر والمراجعة/.test(c.t) && /1\. الإخلاص \(المحور: الإيمان\) — الحصة 1/.test(c.t) && /3\. الصبر/.test(c.t), 'athar prompt has materials');
  ok(/الكلمة: الكلمة الطيبة صدقة/.test(c.t) && /الموعظة: موعظة في الصبر/.test(c.t) && /المستوى: رواسي/.test(c.t), 'athar prompt has words, sermons, level');
  ok(!/مقاطع المكتبة/.test(c.t.split('=====')[1]) && !c.opts.webSearch, 'athar: no library, no web');
  ok(await M(() => document.querySelector('#imp-q .ans h5').textContent === 'الإخلاص'), 'athar renders sub-headings');
  await shot('ai_athar');

  /* 8) بلا بحثٍ في الشبكة */
  await M(() => localStorage.setItem('web', 'off')); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(300);
  await go('library', 'ask');
  ok(await M(() => /البحث في الكتب غير متاحٍ/.test(document.querySelector('.ai-hd').textContent)), 'no-web notice');
  await pg.fill('#la-q', 'ما فضل الصبر؟'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans');
  c = await last(); ok(!c.opts.webSearch && !/لديك الآن بحثٌ/.test(c.t), 'no web flag nor web rules');
  ok(await M(() => !document.querySelector('.lib-wsrc')), 'no web sources block');
  await pg.click('.ans .qref'); await pg.waitForSelector('.modal .ayt-more'); await pg.waitForTimeout(200);
  ok(await M(() => document.querySelector('.modal .ayt-ai').hidden && document.querySelector('.modal .ayt-more').open), 'without web: tafsir button hidden, books open');

  /* 9) الهاتف */
  await pg.setViewportSize({ width: 390, height: 844 }); await M(() => document.querySelector('.modal [data-x]')?.click());
  await M(() => localStorage.setItem('web', 'on')); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  await go('library', 'ask'); await pg.fill('#la-q', 'كيف أعالج الفتور عند الرواحل؟'); await pg.click('#la-go'); await pg.waitForSelector('.lib-ans');
  const ov = await M(() => document.documentElement.scrollWidth - innerWidth);
  ok(ov <= 1, 'phone no overflow: ' + ov);
  await shot('ai_phone');

  ok(!errors.length, 'no errors: ' + errors.join(' | '));
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
  await br.close(); srv.close();
})();
