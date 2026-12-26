// يتحقّق من الإضافات الجديدة: البحث الشامل، والمواعيد القادمة، وكشف الحضور للطباعة، والقائمة على دفعات
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), QR = path.join(ROOT, 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8792);
const MOCK = `(() => { const store = window.__store = {};
  const snap = (p) => { const id = p.split('/').pop(); const d = store[p]; return { exists: !!d, id, data: () => JSON.parse(JSON.stringify(d || {})) }; };
  const db = { doc: (p) => ({ get: async () => snap(p), set: async (v) => { store[p] = JSON.parse(JSON.stringify(v)); }, update: async (v) => { store[p] = { ...(store[p] || {}), ...v }; }, delete: async () => { delete store[p]; } }),
    collection: (c) => ({ get: async () => ({ docs: Object.keys(store).filter(k => k.startsWith(c + '/') && k.split('/').length === 2).map(snap) }) }) };
  window.__saved = [];
  const user = { me: async () => ({ name: 'المدير' }), isOwner: async () => true, id: async () => 'owner' };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? { save: async (o) => { __saved.push(o); } } : null }; })();`;
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.addInitScript(MOCK); const pg = await ctx.newPage(); const errs = [], fails = [];
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await pg.goto('http://localhost:8792/'); await pg.waitForSelector('#app:not(.hidden)');
  await pg.evaluate(async () => { const api = Murtaqa.api;
    await api.post('/clubs', { name: 'نادي الهدى' }); await Murtaqa.loadRefs();
    await api.post('/groups', { name: 'فوج الأنصار', club_id: Murtaqa.state.clubs[0].id, level: 'بنيان', meeting_day: 'الخميس' }); await Murtaqa.loadRefs();
    const gid = Murtaqa.state.groups[0].id;
    for (let i = 0; i < 300; i++) await api.post('/members', { full_name: 'راحلة رقم ' + String(i).replace(/\d/g, d => 'ابتثجحخدذر'[d]), group_id: gid });
    await api.post('/members', { full_name: 'أحمد المميّز', group_id: gid });
    await api.post('/sessions', { group_id: gid, date: '2026-12-03', session_no: 1 }); await Murtaqa.loadRefs(); });
  // القائمة على دفعات
  await pg.evaluate(() => Murtaqa.go('members')); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => document.querySelectorAll('#list tbody tr').length) === 120, 'members: first 120 rows');
  await pg.click('#more'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => document.querySelectorAll('#list tbody tr').length === 301 && !document.querySelector('#more')), 'members: «عرض المزيد» shows the rest');
  await pg.fill('#q', 'أحمد'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => document.querySelectorAll('#list tbody tr').length) === 1, 'members: filter resets paging');
  await pg.click('#list [data-view]'); await pg.waitForSelector('.modal'); ok(/أحمد المميّز/.test(await pg.textContent('.modal')), 'members: profile opens from delegated click');
  await pg.evaluate(() => document.querySelector('#modal-root').innerHTML = '');
  // البحث الشامل
  await pg.click('#gsearch'); await pg.fill('#f_q', 'أحمد'); await pg.waitForSelector('[data-hit]');
  ok(/أحمد المميّز/.test(await pg.textContent('#sres')), 'global search finds the member');
  await pg.evaluate(() => document.querySelector('#modal-root').innerHTML = '');
  // المواعيد القادمة
  await pg.evaluate(() => Murtaqa.go('dashboard')); await pg.waitForTimeout(500);
  ok(/حصة فوج الأنصار/.test(await pg.textContent('#view, main, body')), 'agenda lists the group meeting');
  // كشف الحضور
  const sid = await pg.evaluate(async () => (await Murtaqa.rowsOf('sessions'))[0].id);
  await pg.evaluate((id) => Murtaqa.go('session', id), sid); await pg.waitForTimeout(500);
  if (await pg.$('#sheet')) { await pg.click('#sheet'); await pg.waitForTimeout(300);
    const s = await pg.evaluate(() => __saved.at(-1)); ok(s && /كشف حضور/.test(s.data) && /أحمد المميّز/.test(s.data), 'printable attendance sheet'); }
  else ok(false, 'sheet button present');
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  console.log(fails.length ? fails.length + ' FAILED' : 'ALL PASSED'); await br.close(); srv.close();
})();
