// اختبار حالة «قريبًا»: المساعد الذكيّ مظلَّلٌ معطَّل في كل موضع، ولا يُرسَل إليه شيء
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8779);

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
  const ctx = await br.newContext({ viewport: { width: 1200, height: 900 } });
  const errors = [], fails = [];
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.addInitScript(() => { globalThis.MURTAQA_AI_SOON = true; });
  await ctx.addInitScript(MOCK);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message));
  pg.on('console', m => m.type() === 'error' && errors.push('CONSOLE ' + m.text()));
  const M = (fn, ...a) => pg.evaluate(fn, ...a);
  const go = async (v, a) => { await M(([v, a]) => Murtaqa.go(v, a), [v, a]); await pg.waitForTimeout(350); };
  await pg.goto('http://localhost:8779/'); await pg.waitForSelector('#app:not(.hidden)');

  ok(await M(() => Murtaqa.lib.AI_SOON === true), 'AI_SOON on by default');
  ok(await M(async () => (await Murtaqa.lib.aiOn()) === false), 'aiOn false even with sample available');
  await go('library', 'cur');
  ok(await M(() => !!document.querySelector('.lib-tabs button.soon .soon-b')), 'ask tab greyed with «قريبًا» badge');
  await go('library', 'ask');
  ok(await M(() => !!document.querySelector('.lib-ask.is-soon')), 'ask pane greyed');
  ok(await M(() => [...document.querySelectorAll('.lib-ask button')].every(b => b.disabled)), 'all ask buttons disabled');
  ok(await M(() => getComputedStyle(document.querySelector('.lib-ask')).pointerEvents !== 'none' && getComputedStyle(document.querySelector('.lib-ask textarea, .lib-ask input')).pointerEvents === 'none'), 'inner controls not clickable');
  ok(await M(() => !!document.querySelector('.soon-note li')), 'upcoming features note');
  await pg.screenshot({ path: `${OUT}/soon_ask.png`, fullPage: true });
  await M(() => document.querySelector('#la-go')?.click()); await pg.waitForTimeout(300);
  ok(await M(() => !window.__calls.length && !document.querySelector('.lib-ans')), 'nothing sent to the assistant');
  await go('library', 'search');
  ok(await M(() => !document.querySelector('[data-ls-ai]')), 'no "ask the assistant" in search');
  await M(() => Murtaqa.lib.ayahModal(2, 153)); await pg.waitForSelector('.modal .ayt-ai');
  ok(await M(() => document.querySelector('.modal .ayt-ai').classList.contains('is-soon') && document.querySelector('.modal [data-ayx]').disabled && document.querySelector('.modal .ayt-more').open), 'ayah AI greyed, books open');
  ok(await M(() => /قريبًا/.test(document.querySelector('.modal .ayt-ai').textContent)), 'ayah badge');
  await pg.screenshot({ path: `${OUT}/soon_ayah.png` });

  ok(!errors.length, 'no errors: ' + errors.join(' | '));
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
  await br.close(); srv.close();
})();
