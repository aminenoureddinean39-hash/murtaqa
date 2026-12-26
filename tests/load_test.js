// منظومة ممتلئة: لا يُنزَّل من القوائم الكبيرة إلا ما تغيّر، والقوائم الطويلة مختصرة، والنسخة الجديدة تُؤخذ وحدها حيث لا يضيع شيء
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'dist'), LAG = 5, PORT = 8802, KEY = 'sb_publishable_TESTKEY_abcdefghijklmnop';
const st = {}; for (const x of JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/demo/seed.json')))) st[x.p] = x.d;
const uid = Object.keys(st).find(k => k.startsWith('access/') && st[k].role === 'admin').slice(7), club = st['access/' + uid].club_id;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' }; let reqs = 0, swv = 0; const log = [], rev = {}, V = (k) => rev[k] || 'v0'; let rn = 0;
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), any = (c) => Object.entries(st).find(([k]) => k.startsWith(c + '/'))[1], cl0 = Object.keys(st).find(k => k.startsWith('clubs/')).slice(6);
for (let c = 0; c < 5; c++) st['clubs/zc' + c] = { ...st['clubs/' + cl0], name: 'نادي الاختبار ' + c };
for (let g = 1; g <= 40; g++) { st['groups/zg' + g] = { ...any('groups'), name: 'فوج ' + g, club_id: 'zc' + g % 5 };
  for (let w = 0; w < 10; w++) st[`sessions/zs${g}_${w}`] = { ...any('sessions'), group_id: 'zg' + g, date: day(3 + w * 7) }; }
const srv = http.createServer((q, r) => { let b = ''; q.on('data', c => b += c); q.on('end', () => {
  const u = new URL(q.url, 'http://x'), J = (c, o) => setTimeout(() => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(o === undefined ? '' : JSON.stringify(o)); }, LAG);
  if (u.pathname === '/js/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(`window.MURTAQA_CONFIG={url:'http://localhost:${PORT}/sb',key:'${KEY}'}`); }
  if (!u.pathname.startsWith('/sb/')) { try { const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname); let d = fs.readFileSync(f); if (u.pathname === '/sw.js') d = String(d).replace(/murtaqa-/, 'murtaqa-t' + swv + '-'); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); return r.end(d); } catch { r.writeHead(404); return r.end(); } }
  const a = u.pathname.slice(4), eq = (k) => (u.searchParams.get(k) || '').replace(/^eq\./, ''), B = b ? JSON.parse(b) : {}; reqs++;
  if (a.endsWith('auth/v1/user')) return J(200, { id: uid, email: 'x@x.org', user_metadata: { name: 'مستخدم' } });
  if (a.endsWith('auth/v1/settings')) return J(200, { external: { email: true } });
  if (a.includes('/rpc/')) { const f = a.split('/').pop(), O = [{ id: 'main', name: 'المنظومة', kind: 'org', rel: 'member' }];
    return J(200, /murtaqa_(start|my_orgs)$/.test(f) ? O : f === 'murtaqa_is_owner' ? false : f === 'murtaqa_private' ? {} : null); }
  if (a === 'rest/v1/docs') {
    if (q.method === 'GET') { const p = u.searchParams.get('path'), c = eq('col'), inn = p?.startsWith('in.') ? JSON.parse('[' + p.slice(4, -1) + ']') : null, sel = u.searchParams.get('select').split(',');
      const ks = Object.keys(st).filter(k => inn ? inn.includes(k) : p ? 'eq.' + k === p : k.split('/')[0] === c).sort(), off = +u.searchParams.get('offset') || 0;
      const out = ks.slice(off, off + 1000).map(k => Object.fromEntries(sel.map(x => [x, x === 'path' ? k : x === 'data' ? st[k] : V(k)]))); log.push({ c: c || 'x', sel: sel.join(), n: out.length, b: JSON.stringify(out).length, inn: !!inn }); return J(200, out); }
    if (q.method === 'PATCH') { const { _pii, ...d } = B.data; st[eq('path')] = d; rev[eq('path')] = 'v' + ++rn; return J(200, [{ path: eq('path') }]); }
    if (q.method === 'POST') { for (const x of [].concat(B)) { const { _pii, ...d } = x.data; st[x.path] = d; rev[x.path] = 'v' + ++rn; } return J(201); }
    if (q.method === 'DELETE') { delete st[eq('path')]; return J(204); } }
  J(200, null);
}); }).listen(PORT);
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const first = (col, f) => Object.keys(st).find(k => k.startsWith(col + '/') && f(st[k]))?.split('/')[1];
(async () => {
  const br = await chromium.launch(), c = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await c.route(/^https:/, r => r.abort());
  await c.addInitScript(([uid]) => { localStorage.setItem('mq_auth', JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_at: Date.now() / 1000 + 36000, expires_in: 36000, user: { id: uid, email: 'x@x.org', user_metadata: { name: 'مستخدم' } } }));
    localStorage.setItem('mq_org', 'main'); localStorage.setItem('mq_cache_v', '3'); sessionStorage.setItem('mq-intro', '1'); }, [uid]);
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:' + PORT); await p.waitForSelector('#app:not(.hidden)', { timeout: 20000 }); await p.waitForTimeout(3500);
  p.setDefaultTimeout(6000);
  const go = async (v, a) => { await p.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a || null]); await p.waitForTimeout(500); };
  const ses = () => log.splice(0).filter(x => x.c === 'sessions' || x.inn), idle = () => p.waitForTimeout(4300);
  // ---- لا يُنزَّل إلا ما تغيّر
  await go('sessions'); await idle(); log.length = 0; await go('sessions'); let l = ses(); const tot = Object.keys(st).filter(k => k.startsWith('sessions/')).length;
  ok(l.length === 1 && l[0].sel === 'path,updated_at', 'unchanged list: fingerprints only ' + JSON.stringify(l));
  const nrows = () => p.evaluate(async () => (await Murtaqa.api.get('/sessions')).length);
  await idle(); st['sessions/zs1_0'] = { ...st['sessions/zs1_0'], material_1: 'مادّة معدّلة', date: day(0) }; rev['sessions/zs1_0'] = 'x1'; delete st['sessions/zs2_0']; log.length = 0;
  await go('sessions'); await p.waitForTimeout(700); l = ses(); ok(l.length === 2 && l[1].inn && l[1].n === 1, 'one changed: one fetched ' + JSON.stringify(l));
  ok(/مادّة معدّلة/.test(await p.innerText('#view tbody tr')), 'the change shows on the page'); ok(await nrows() === tot - 1, 'and the deleted one is gone');
  await idle(); await p.evaluate(async () => { const s = (await Murtaqa.api.get('/sessions')).find(x => x.id === 'zs3_0'); await Murtaqa.docOf('sessions', 'zs3_0').update({ material_1: 'من هذا الجهاز' }); }); log.length = 0;
  const m1 = await p.evaluate(async () => (await Murtaqa.api.get('/sessions')).find(x => x.id === 'zs3_0').material_1); l = ses();
  ok(m1 === 'من هذا الجهاز' && l.reduce((n, x) => n + x.b, 0) < 60000, 'after a save: the new value, without fetching the whole list ' + JSON.stringify(l));
  await p.reload(); await p.waitForSelector('#app:not(.hidden)'); await p.waitForTimeout(2500); l = ses(); ok(l.every(x => x.sel !== 'path,data,updated_at' || x.inn), 'reopening the app does not fetch it all again ' + JSON.stringify(l)); ok(await nrows() === tot - 1, 'same count after reopening');
  // ---- القوائم
  await go('sessions'); ok(await p.locator('#view tbody tr').count() === 25, 'sessions: 25 rows drawn'); await p.click('#more-ses'); ok(await p.locator('#view tbody tr').count() === 75, '... 50 more');
  const nth = await p.innerText('#view tbody tr:nth-child(60) .l1 b'); await p.click('#view tbody tr:nth-child(60) .l1'); await p.waitForTimeout(500); ok(await p.evaluate(() => Murtaqa.state.view) === 'session', 'a later row opens');
  await go('sessions'); const op = await p.$$eval('#f_s_group option', o => o.map(x => x.text).filter(x => /^فوج \d+ —/.test(x)).map(x => +x.match(/\d+/)[0])); ok(op.join() === [...op].sort((a, b) => a - b).join() && op.length === 40, 'groups sorted by number: 2 before 10');
  await p.selectOption('#f_s_group', 'zg7'); await p.waitForTimeout(500); ok(await p.locator('#view tbody tr').count() === 10, 'one group: its sessions only'); await p.click('#new'); ok(await p.inputValue('.modal [name=group_id]') === 'zg7', 'and a new session starts on it');
  await p.keyboard.press('Escape'); ok(!await p.$('.modal'), 'Escape closes the dialog'); ok(await p.evaluate(() => document.activeElement?.id) === 'new', 'and focus returns to its button');
  await p.click('#new'); await p.fill('.modal [name=month_label]', 'شهر'); await p.keyboard.press('Escape'); ok(await p.$('.modal [name=month_label]') !== null, 'Escape asks when something was typed');
  await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; document.querySelectorAll('.modal-bg').forEach(x => x.remove()); }); await p.selectOption('#f_s_group', ''); await p.waitForTimeout(400);
  await go('groups'); const H = () => p.evaluate(() => document.documentElement.scrollHeight); ok(await H() < 1700 && await p.locator('details.club-sec').count() > 3, 'groups: clubs folded, height ' + await H());
  await p.click('details.club-sec summary >> nth=1'); await p.waitForTimeout(200); await p.click('details.club-sec[open] .tile >> nth=0'); await p.waitForTimeout(500); await p.goBack(); await p.waitForTimeout(700); ok(await p.locator('details.club-sec[open]').count() === 1, 'back: the opened club stays open');
  await go('reports'); const vis = () => p.locator('#view .lite tbody tr:visible').count(); ok(await vis() === 15, 'reports: 15 groups first ' + await vis()); await p.click('#view .lite >> xpath=../following-sibling::div[contains(@class,"more-row")]//button'); ok(await vis() > 40, '... all on demand ' + await vis());
  // ---- زرّ البيانات الأحدث يزول بعد استعماله
  await p.evaluate(() => { const b = document.createElement('button'); b.id = 'fresh'; document.body.appendChild(b); }); await go('hub'); ok(!await p.$('#fresh'), 'the "newer data" button goes with the page');
  // ---- عودة الاتّصال
  const sid = 'zs5_0'; await go('session', sid); await p.click('#all-present'); await p.evaluate(() => dispatchEvent(new Event('online'))); ok(/عاد الاتّصال/.test(await p.innerText('.toast')), 'back online: told that the unsaved work is still here');
  // ---- النسخة الجديدة
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800); const born = () => p.evaluate(() => performance.timeOrigin), upd = async () => { swv++; await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await p.waitForTimeout(2500); };
  const hide = async (h) => { await p.evaluate((h) => { Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h).catch(() => {}); await p.waitForTimeout(1500); };
  let b0 = await born(); await upd(); ok(await born() === b0 && await p.$('.mq-update') !== null, 'new version while working: a button, no reload'); await hide(true); ok(await born() === b0, 'unsaved work: leaving the app does not reload'); await hide(false);
  await p.click('#save2'); await p.waitForTimeout(800); await hide(true); ok(await born() !== b0 && await p.evaluate(() => Murtaqa.state.view) === 'session', 'saved: the new version is taken on leaving, same page'); await p.waitForSelector('#app:not(.hidden)');
  await p.evaluate(() => sessionStorage.removeItem('mq_swap')); swv++; let navs = 0; p.on('load', () => navs++); await p.reload(); await p.waitForTimeout(4500); ok(navs === 2 && !await p.$('.mq-update'), 'opening the app: the new version comes in by itself, once ' + navs); ok(await p.evaluate(() => caches.keys().then(k => k.length)) === 1, 'the old copy is cleared');
  ok(!errs.length, 'no page errors ' + errs.join()); console.log(bad ? 'FAILED ' + bad : 'ERRORS: none'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
