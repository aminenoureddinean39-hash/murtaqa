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
}).listen(8774);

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
  if (localStorage.getItem('cloud')) window.MurtaqaCloud = { ask: async () => { window.__cloudAsk = 1; return { text: 'x' }; }, aiReady: async () => false };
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

  await pg.goto('http://localhost:8774/'); await pg.waitForSelector('#app:not(.hidden)');
  const g1 = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'نادي الهدى' }); await Murtaqa.loadRefs();
    await api.post('/groups', { name: 'فوج الأنصار', club_id: Murtaqa.state.clubs[0].id, level: 'رواسي' }); await Murtaqa.loadRefs();
    return Murtaqa.state.groups[0].id;
  });

  await M(() => localStorage.setItem('cloud', '1')); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(300);
  await go('library', 'ask');
  ok(await M(() => /المساعد الذكيّ غير مفعَّل في هذه النسخة/.test(document.querySelector('.ai-hd').textContent)), 'no key: notice');
  await pg.fill('#la-q', 'ما فضل الصبر؟'); await pg.click('#la-go'); await pg.waitForSelector('#lar .msg');
  ok(await M(() => !window.__cloudAsk && /غير مفعَّل/.test(document.querySelector('#lar .msg').textContent) && document.querySelector('#lar .msg').classList.contains('info')), 'no key: no server call, library fallback');
  await go('library', 'quran'); await pg.waitForSelector('#lqt .ayt-more'); await pg.waitForTimeout(200);
  ok(await M(() => document.querySelector('#lqt .ayt-ai').hidden && document.querySelector('#lqt .ayt-more').open), 'no key: ayah books shown, ai button hidden');
  const s5 = await M(async (g) => { const r = await Murtaqa.api.post('/sessions', { group_id: g, date: '2027-01-05', month_label: 'م', session_no: 1 }); await Murtaqa.api.put('/sessions/' + r.id, { material_1: 'الإخلاص' });
    return (await Murtaqa.api.post('/sessions', { group_id: g, date: '2027-01-26', month_label: 'م', session_no: 5 })).id; }, g1);
  await M(async (g) => Murtaqa.api.post('/members', { full_name: 'أحمد', group_id: g, status: 'نشط' }), g1);
  await go('session', s5); await pg.waitForTimeout(300);
  ok(await M(() => !!document.querySelector('.imp-t') && !document.querySelector('.imp-ai')), 'no key: session 5 generator hidden');
  await go('prep', 'new'); await pg.waitForTimeout(300);
  ok(await M(() => !document.querySelector('#pp-ai')), 'no key: prep draft button hidden');
  ok(!errors.length, 'no errors: ' + errors.join(' | '));
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
  await br.close(); srv.close();
})();
