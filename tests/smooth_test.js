// السلاسة على شبكة بطيئة (350 م.ث لكلّ طلب): الصفحة تُعرض من ذاكرة الجهاز فورًا وتُحدَّث بهدوء، والحفظ لا يقفز بالقارئ إلى الأعلى
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'dist'), LAG = 350, PORT = 8799, KEY = 'sb_publishable_TESTKEY_abcdefghijklmnop';
const st = {}; for (const x of JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/demo/seed.json')))) st[x.p] = x.d;
const uid = Object.keys(st).find(k => k.startsWith('access/') && st[k].role === 'club_manager').slice(7), club = st['access/' + uid].club_id;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' }; let reqs = 0;
const srv = http.createServer((q, r) => { let b = ''; q.on('data', c => b += c); q.on('end', () => {
  const u = new URL(q.url, 'http://x'), J = (c, o) => setTimeout(() => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(o === undefined ? '' : JSON.stringify(o)); }, LAG);
  if (u.pathname === '/js/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(`window.MURTAQA_CONFIG={url:'http://localhost:${PORT}/sb',key:'${KEY}'}`); }
  if (!u.pathname.startsWith('/sb/')) { try { const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname), d = fs.readFileSync(f); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); return r.end(d); } catch { r.writeHead(404); return r.end(); } }
  const a = u.pathname.slice(4), eq = (k) => (u.searchParams.get(k) || '').replace(/^eq\./, ''), B = b ? JSON.parse(b) : {}; reqs++;
  if (a.endsWith('auth/v1/user')) return J(200, { id: uid, email: 'x@x.org', user_metadata: { name: 'مستخدم' } });
  if (a.endsWith('auth/v1/settings')) return J(200, { external: { email: true } });
  if (a.includes('/rpc/')) { const f = a.split('/').pop(), O = [{ id: 'main', name: 'المنظومة', kind: 'org', rel: 'member' }];
    return J(200, /murtaqa_(start|my_orgs)$/.test(f) ? O : f === 'murtaqa_is_owner' ? false : f === 'murtaqa_private' ? {} : null); }
  if (a === 'rest/v1/docs') {
    if (q.method === 'GET') { const p = eq('path'), c = eq('col'), ks = Object.keys(st).filter(k => p ? k === p : k.split('/')[0] === c).sort();
      return J(200, ks.map(k => ({ path: k, data: st[k], updated_at: String(JSON.stringify(st[k]).length) })).slice(+u.searchParams.get('offset') || 0)); }
    if (q.method === 'PATCH') { const { _pii, ...d } = B.data; st[eq('path')] = d; return J(200, [{ path: eq('path') }]); }
    if (q.method === 'POST') { for (const x of [].concat(B)) { const { _pii, ...d } = x.data; st[x.path] = d; } return J(201); }
    if (q.method === 'DELETE') { delete st[eq('path')]; return J(204); } }
  J(200, null);
}); }).listen(PORT);
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const first = (col, f) => Object.keys(st).find(k => k.startsWith(col + '/') && f(st[k]))?.split('/')[1];
(async () => {
  const br = await chromium.launch(), c = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  await c.route(/^https:/, r => r.abort());
  await c.addInitScript(([uid]) => { localStorage.setItem('mq_auth', JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_at: Date.now() / 1000 + 36000, expires_in: 36000, user: { id: uid, email: 'x@x.org', user_metadata: { name: 'مستخدم' } } }));
    localStorage.setItem('mq_org', 'main'); localStorage.setItem('mq_cache_v', '3'); sessionStorage.setItem('mq-intro', '1'); }, [uid]);
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:' + PORT); await p.waitForSelector('#app:not(.hidden)', { timeout: 20000 }); await p.waitForTimeout(3500);
  // زمن ظهور عنوان الصفحة الجديدة، وهل ظهرت دوّارة
  const nav = (v, a) => p.evaluate(([v, a]) => new Promise(done => { const t0 = performance.now(), view = document.querySelector('#view'), old = view.querySelector('.phead'); let spin = false;
    const it = setInterval(() => { if (view.querySelector('.boot')) spin = true; const h = view.querySelector('.phead,.today-h'); if (h && h !== old || performance.now() - t0 > 9000) { clearInterval(it); done({ ms: Math.round(performance.now() - t0), spin }); } }, 8);
    Murtaqa.go(v, a); }), [v, a]);
  const V = ['meetings', 'activities', 'members', 'hub', 'tasks', 'reports'], R1 = [], R2 = [];
  for (const v of V) { R1.push((await nav(v)).ms); await p.waitForTimeout(2500); }
  await p.waitForTimeout(4500);
  for (const v of V) { R2.push(await nav(v)); await p.waitForTimeout(4600); }
  console.log('     first', R1.join(' '), '| again', R2.map(x => x.ms + (x.spin ? '*' : '')).join(' '));
  ok(R2.every(x => x.ms < 250 && !x.spin), 'pages seen before come at once, with no spinner');
  // تغيير من جهاز آخر يصل وحده
  await nav('meetings'); await p.waitForTimeout(4600); await nav('hub'); await p.waitForTimeout(5800);
  const mid = first('meetings', m => m.club_id === club && m.status === 'معتمد'); st['meetings/' + mid].title = 'عنوان من جهاز آخر';
  await nav('meetings'); await p.waitForTimeout(2500); ok(/عنوان من جهاز آخر/.test(await p.innerText('#view')), 'a change from another device arrives by itself');
  // ومن بدأ يكتب لا تُعاد صفحته من تحته
  await nav('members'); await p.waitForTimeout(4600); await nav('hub'); await p.waitForTimeout(5800);
  const gs = Object.keys(st).filter(k => k.startsWith('groups/') && st[k].club_id === club).map(k => k.slice(7)), mb = first('members', m => gs.includes(m.group_id));
  await p.evaluate(() => 0); st['members/' + mb].full_name = 'اسم تغيّر الآن';
  await nav('members'); await p.fill('#q', 'ا'); await p.waitForTimeout(2500); ok(await p.inputValue('#q') === 'ا' && await p.isVisible('#fresh'), 'whoever started typing keeps the page, and is offered the newer data');
  await p.click('#fresh'); await p.waitForTimeout(900); await p.fill('#q', 'اسم تغير'); ok(/اسم تغيّر الآن/.test(await p.innerText('#view')) && !(await p.$('#fresh')), '... one tap brings it');
  // الموضع يبقى بعد التصفية والحفظ
  await nav('activities'); await p.waitForTimeout(5500); await p.evaluate(() => scrollTo(0, 700)); await p.waitForTimeout(100);
  const y0 = await p.evaluate(() => scrollY); const jump = await p.evaluate(() => new Promise(d => { let min = 1e9; const it = setInterval(() => { min = Math.min(min, scrollY); }, 8); Murtaqa.render(); setTimeout(() => { clearInterval(it); d([Math.round(min), Math.round(scrollY)]); }, 2500); }));
  ok(y0 > 600 && jump[0] > y0 - 5 && jump[1] > y0 - 5, `repainting keeps the place: ${y0} → ${jump}`);
  await nav('meetings'); await p.waitForTimeout(500); ok(await p.evaluate(() => scrollY) === 0, 'a new page starts at its top');
  // ما حُفظ لا يظهر قديمه، ولو كانت النسخة القديمة في الجهاز
  const seen = await p.evaluate(async (id) => { const m = await Murtaqa.oneOf('meetings', id), out = []; const it = setInterval(() => out.push(document.querySelector('#view').innerText.includes('عنوان ثالث')), 20);
    await Murtaqa.saveOver('meetings', id, m, { ...m, title: 'عنوان ثالث' }); await Murtaqa.go('meetings'); clearInterval(it); return document.querySelector('#view').innerText.includes('عنوان ثالث'); }, mid);
  ok(seen, 'what was just saved is what is shown');
  await p.waitForTimeout(1500);
  // فتح التطبيق من جديد: الرئيسيّة لا تنتظر سلسلة الطلبات
  await p.evaluate(() => Murtaqa.go('hub')); await p.waitForTimeout(1500); const t0 = Date.now(); await p.reload(); await p.waitForSelector('#view .today-h, #view .phead', { timeout: 20000 }); const open = Date.now() - t0; console.log('     reopen', open);
  ok(open < 4500, 'reopening the app: home in ' + open + ' ms'); await p.waitForTimeout(3000);
  // الزرّ يُظهر أنّ الحفظ جارٍ، ثمّ تأتي رسالته
  await nav('meeting', first('meetings', m => m.club_id === club && m.status === 'منعقد')); await p.waitForTimeout(1500);
  await p.evaluate(() => { const t = document.querySelector('[name=summary]') || document.querySelector('#view textarea'); t.value += ' س'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-msave]').click(); });
  await p.waitForTimeout(250);
  const b = await p.evaluate(() => { const x = document.querySelector('[data-msave]'), c = getComputedStyle(x, '::after'); return x.getAttribute('aria-busy') + ' ' + c.opacity + ' ' + c.animationName; });
  await p.waitForFunction(() => /حُفظ/.test([...document.querySelectorAll('body > .msg')].map(x => x.innerText).join()), null, { timeout: 5000 });
  ok(/^true 1 sp/.test(b), 'the pressed button shows it is working, then says it saved: ' + b);
  // صفحة طالب الحلقة: رحلة واحدة لا ثلاث
  const cs = Object.keys(st).filter(k => k.startsWith('circles/') && st[k].club_id === club).map(k => k.slice(8));
  await p.waitForTimeout(4300); const z = await nav('zad_student', first('students', x => cs.includes(x.circle_id))); ok(z.ms < 900, 'a circle student opens in ' + z.ms + ' ms');
  await nav('hub'); await p.waitForTimeout(1500);
  // الشبكة عند الضغط: علامة انتظار لا صفحة بيضاء
  const s = await p.evaluate((id) => new Promise(d => { Murtaqa.go('meeting', id); setTimeout(() => d([!!document.querySelector('#view').innerText.trim(), document.querySelector('#view').classList.contains('busy')]), 60); }), mid);
  ok(s[0] && s[1], 'while a page is fetched the old one stays, marked as waiting');
  await p.waitForTimeout(2500); ok(await p.evaluate(() => !document.querySelector('#view').classList.contains('busy') && !!document.querySelector('#view .phead')), '... then the new one, and the mark goes');
  ok(!errs.length, 'no page errors ' + errs.join()); console.log(bad ? 'FAILED ' + bad : 'ERRORS: none'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
