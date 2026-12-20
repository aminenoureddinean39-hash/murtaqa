// اختبار النسخة المستقلّة: خادم يحاكي Supabase (Auth + REST + سياسات RLS نفسها) ويخدم web/
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', 'docs'), OUT = path.join(__dirname, 'out');
const KEY = 'sb_publishable_TESTKEY_abcdefghijklmnop';
const users = {}, tokens = {}, docs = new Map(), askLog = []; let owner = null; const hits = { refresh: 0, rest: 0 };
const sess = (u) => { const at = 'at_' + crypto.randomBytes(8).toString('hex'), rt = 'rt_' + crypto.randomBytes(8).toString('hex');
  tokens[at] = u.id; tokens[rt] = u.id;
  return { access_token: at, refresh_token: rt, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: pub(u) }; };
const pub = (u) => ({ id: u.id, email: u.email, user_metadata: u.meta });
const isMember = (uid) => { const d = docs.get('access/' + uid); return !!d && (d.status || 'active') !== 'suspended'; };
const isAdmin = (uid) => uid === owner || (isMember(uid) && docs.get('access/' + uid).role === 'admin');
const canRead = (uid, p) => uid === owner || isMember(uid) || p === 'access/' + uid || p === 'access_requests/' + uid;
const canWrite = (uid, p) => { const col = p.split('/')[0];
  if (col === 'access') return isAdmin(uid);
  if (col === 'access_requests') return p === 'access_requests/' + uid || isAdmin(uid);
  return uid === owner || isMember(uid); };
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const send = (r, code, obj, h = {}) => { r.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...h }); r.end(obj === undefined ? '' : JSON.stringify(obj)); };

const fileHits = {};
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); let body = ''; fileHits[u.pathname] = (fileHits[u.pathname] || 0) + 1;
  q.on('data', c => body += c); q.on('end', () => {
    const B = body ? JSON.parse(body) : {};
    if (u.pathname === '/test/owner') { owner = Object.values(users).find(x => x.email === B.email).id; return send(r, 200, { ok: true }); }
    if (u.pathname === '/test/bulk') { for (let i = 0; i < B.n; i++) docs.set(`members/bulk${String(i).padStart(5, '0')}`, { full_name: 'عضو ' + i, group_id: B.g }); return send(r, 200, { ok: true }); }
    if (u.pathname === '/sb/functions/v1/murtaqa-ask') {
      if (q.method === 'GET' && u.searchParams.has('usage')) {
        const uid = tokens[(q.headers.authorization || '').replace('Bearer ', '')];
        if (!uid || uid !== owner) return send(r, 403, { error: 'member' });
        const z = { req: 0, users: 0, in: 0, out: 0, s: 0, usd: 0 };
        return send(r, 200, { today: { ...z, req: 4, users: 2, usd: 0.27 }, month: { ...z, req: 40, users: 6, usd: 3.9 }, prev: z, cap: 10, budget: 20, day: 10, days: 31, provider: 'claude' });
      }
      if (q.method === 'GET') return send(r, 200, { ready: true });
      askLog.push(B);
      if (!B.stream) return send(r, 200, { text: 'جوابٌ كامل', sources: [], web: false, left: 9 });
      r.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8' });
      const parts = ['## الجواب', '\nأوّلُ ', 'الكلام ', 'وآخرُه ﴿'.slice(0, 7), '{{ق:2:153}}'];
      let i = 0; const tick = () => { if (i < parts.length) { r.write(`data: ${JSON.stringify({ d: parts[i++] })}\n\n`); setTimeout(tick, 250); }
        else { r.write(`data: ${JSON.stringify({ done: true, sources: B.web ? [{ url: 'https://x.org/k', title: 'كتاب' }] : [], web: !!B.web, left: 8 })}\n\n`); r.end(); } };
      return tick();
    }
    if (u.pathname.startsWith('/sb/')) {
      if (q.headers.apikey !== KEY) return send(r, 401, { message: 'no apikey' });
      const uid = tokens[(q.headers.authorization || '').replace('Bearer ', '')];
      const a = u.pathname.slice(4);
      if (a === 'auth/v1/signup') {
        if (Object.values(users).some(x => x.email === B.email)) return send(r, 422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
        if ((B.password || '').length < 6) return send(r, 422, { code: 422, error_code: 'weak_password', msg: 'weak' });
        const nu = { id: crypto.randomUUID(), email: B.email, pw: B.password, meta: B.data || {} }; users[nu.id] = nu; return send(r, 200, sess(nu));
      }
      if (a === 'auth/v1/token') {
        if (u.searchParams.get('grant_type') === 'password') {
          const x = Object.values(users).find(x => x.email === B.email && x.pw === B.password);
          return x ? send(r, 200, sess(x)) : send(r, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
        }
        hits.refresh++; const id = tokens[B.refresh_token]; if (!id) return send(r, 400, { error_code: 'refresh_token_not_found' });
        delete tokens[B.refresh_token]; return send(r, 200, sess(users[id]));
      }
      if (a === 'auth/v1/user') return uid ? send(r, 200, pub(users[uid])) : send(r, 401, { msg: 'invalid JWT' });
      if (a === 'auth/v1/logout') return send(r, 204);
      if (!uid) return send(r, 401, { message: 'JWT expired' });
      hits.rest++;
      if (a === 'rest/v1/rpc/murtaqa_is_owner') return send(r, 200, uid === owner);
      if (a === 'rest/v1/docs') {
        const eq = (k) => { const v = u.searchParams.get(k); return v && v.startsWith('eq.') ? v.slice(3) : null; };
        if (q.method === 'GET') {
          let rows = [...docs.entries()].filter(([p]) => canRead(uid, p));
          if (eq('path')) rows = rows.filter(([p]) => p === eq('path'));
          if (eq('col')) rows = rows.filter(([p]) => p.split('/')[0] === eq('col'));
          rows.sort((x, y) => x[0] < y[0] ? -1 : 1);
          const off = +(u.searchParams.get('offset') || 0), lim = Math.min(+(u.searchParams.get('limit') || 1000), 1000);
          rows = rows.slice(off, off + lim);
          const sel = u.searchParams.get('select');
          return send(r, 200, rows.map(([p, d]) => sel === 'data' ? { data: d } : { path: p, data: d }));
        }
        if (q.method === 'POST') {
          if (!/^[A-Za-z0-9_]+\/[A-Za-z0-9_|:.\-]+$/.test(B.path)) return send(r, 400, { code: '23514', message: 'check' });
          if (!canWrite(uid, B.path)) return send(r, 403, { code: '42501', message: 'new row violates row-level security policy' });
          docs.set(B.path, B.data); return send(r, 201);
        }
        if (q.method === 'DELETE') { const p = eq('path'); if (canWrite(uid, p)) docs.delete(p); return send(r, 204); }
      }
      return send(r, 404, { message: 'nope' });
    }
    if (u.pathname === '/js/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' });
      return r.end(`window.MURTAQA_CONFIG = { url: 'http://localhost:8780/sb', key: '${KEY}' };`); }
    const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }
    catch { r.writeHead(404); r.end(); }
  });
}).listen(8780);

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1200, height: 860 }, acceptDownloads: true });
  await ctx.addInitScript(() => { globalThis.MURTAQA_AI_ON = true; });
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  const errors = [];
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 4).join(' / ')));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push('CONSOLE ' + m.text()); });
  const M = (fn, a) => pg.evaluate(fn, a);
  const check = (c, msg) => { if (!c) errors.push('FAIL ' + msg); else console.log('ok', msg); };
  const shot = async (n) => { await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };
  const signup = async (name, email, pw) => {
    await pg.click('[data-m="up"]'); await pg.fill('input[name=fullname]', name); await pg.fill('input[name=email]', email);
    await pg.fill('input[name=password]', pw); await pg.click('.mq-go'); };
  const signin = async (email, pw) => { await pg.fill('input[name=email]', email); await pg.fill('input[name=password]', pw); await pg.click('.mq-go'); await pg.waitForTimeout(150); await pg.waitForSelector('#app:not(.hidden), #boot .card h3, [data-err]:not(.hidden)', { timeout: 8000 }).catch(() => {}); await pg.waitForTimeout(900); };
  const out = async () => { await pg.click('[data-mq-out]'); await pg.waitForSelector('.mq-form'); };
  const post = (p, b) => new Promise(ok => { const q = http.request({ port: 8780, path: p, method: 'POST', headers: { 'content-type': 'application/json' } }, s => { s.resume(); s.on('end', ok); }); q.end(JSON.stringify(b)); });

  await pg.goto('http://localhost:8780/'); await pg.waitForSelector('.mq-form');
  await shot('w_login');
  // كلمة مرور قصيرة ثمّ خاطئة
  await signin('nobody@x.org', '123'); check(/ثمانية/.test(await pg.textContent('[data-err]')), 'short password rejected client-side');
  await signin('nobody@x.org', '12345678'); await pg.waitForTimeout(300);
  check(/غير صحيحة/.test(await pg.textContent('[data-err]')), 'wrong credentials → Arabic message');
  // المالك يسجّل: ينتظر
  await signup('أمين المدير', 'owner@x.org', 'pass-1234'); await pg.waitForSelector('#boot .card h3');
  check(/وصل طلبك/.test(await pg.textContent('#boot')), 'new user sees pending screen');
  check(!!(await pg.$('#boot [data-mq-out]')), 'pending screen has sign-out');
  await shot('w_pending');
  check([...docs.keys()].some(k => k.startsWith('access_requests/')) && JSON.stringify([...docs.values()]).includes('owner@x.org'), 'request stored with email');
  // ثبّت المالك (الخطوة الأخيرة في SQL) ثمّ حدّث
  await post('/test/owner', { email: 'owner@x.org' });
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  check(/أمين المدير/.test(await pg.textContent('#who')) && !!(await pg.$('#who [data-mq-out]')), 'owner enters, header has sign-out');
  const ids = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'حي 19 مارس' }); await Murtaqa.loadRefs();
    const club = Murtaqa.state.clubs[0].id;
    await api.post('/groups', { name: 'فوج الأنصار', club_id: club, level: 'بنيان' }); await Murtaqa.loadRefs();
    const g1 = Murtaqa.state.groups[0].id;
    for (const n of ['أحمد', 'بلال']) await api.post('/members', { full_name: n, group_id: g1 });
    const ms = await api.get('/members');
    const s = await api.post('/sessions', { group_id: g1, date: '2026-12-15', month_label: 'الشهر الأول', session_no: 1 });
    await api.put('/sessions/' + s.id, { rows: ms.map(m => ({ member_id: m.id, state: 'حاضر' })) });
    return { club, g1, members: ms.length };
  });
  check(ids.members === 2, 'writes and reads through REST');
  await M(() => Murtaqa.go('dashboard')); await pg.waitForTimeout(800); await shot('w_dash');
  // ترقيم الصفحات: 1200 وثيقة إضافية
  await post('/test/bulk', { n: 1200, g: ids.g1 }); await pg.waitForTimeout(4200);
  const n = await M(async () => (await Murtaqa.api.get('/members')).length);
  check(n === 1202, `pagination beyond 1000 rows (${n})`);
  for (const k of [...docs.keys()]) if (k.startsWith('members/bulk')) docs.delete(k);
  // المربّي يسجّل
  await out(); await signup('سالم المربّي', 'mentor@x.org', 'pass-5678'); await pg.waitForSelector('#boot .card h3');
  const mentorId = [...docs.keys()].find(k => k.startsWith('access_requests/') && docs.get(k).email === 'mentor@x.org').split('/')[1];
  const forged = await M(async () => { try { await (await claude.use('db')).doc('clubs/evil').set({ name: 'x' }); return 'ALLOWED'; } catch (e) { return e.message; } });
  check(forged !== 'ALLOWED' && !docs.has('clubs/evil'), 'pending user cannot write data: ' + forged);
  // المالك يرى الطلب ببريده ويسند النطاق
  await out(); await signin('owner@x.org', 'pass-1234'); await pg.waitForSelector('#app:not(.hidden)');
  console.log('DBG', await M(async () => { const db = await claude.use('db'); const out = {};
    for (const c of ['access', 'access_requests', 'groups']) { try { out[c] = (await db.collection(c).get()).docs.length; } catch (e) { out[c] = 'ERR ' + e.message; } }
    const r = await fetch('/sb/rest/v1/docs?select=path,data&col=eq.access_requests&order=path.asc&limit=1000&offset=0', { headers: { apikey: 'sb_publishable_TESTKEY_abcdefghijklmnop', authorization: 'Bearer ' + JSON.parse(localStorage.mq_auth).access_token } });
    out.raw = (await r.text()).slice(0, 300); return out; }));
  await M(() => Murtaqa.go('access')); await pg.waitForTimeout(700);
  console.log('VIEW', JSON.stringify(errors.slice(-1)), (await pg.textContent('#view')).replace(/\s+/g, ' ').slice(0, 300));
  check((await pg.textContent('#view')).includes('mentor@x.org'), 'access page shows requester email');
  { const t = (await pg.textContent('#mq-ai-use')).replace(/\s+/g, ' ');
    check(t.includes('استهلاك المساعد الذكيّ') && t.includes('$3.90') && t.includes('$0.27') && t.includes('$12.09') && t.includes('10 طلبات') && t.includes('الميزانية الشهرية: $20.00'), 'owner sees assistant usage card: ' + t.slice(0, 200)); }
  await shot('w_access');
  await M(async ([id, g]) => Murtaqa.api.put('/access/' + id, { name: 'سالم المربّي', role: 'mentor', group_ids: [g], modules: ['manhal'] }), [mentorId, ids.g1]);
  check(docs.get('access/' + mentorId)?.email === 'mentor@x.org' && !docs.has('access_requests/' + mentorId), 'grant keeps email, clears request');
  // نسخة احتياطية: تصدير واسترجاع
  const bk = await M(async () => { const b = await Murtaqa.api.get('/backup'); const r = await Murtaqa.api.post('/backup', b); return r.count; });
  check(bk >= 4, 'backup export + restore through REST (' + bk + ')');
  // تنزيل ملفّ
  // Chromium المرفق بالاختبار يُسقط الأسماء غير اللاتينية من التنزيل، فنتحقّق من الحفظ باسم لاتيني،
  // ومن أنّ الاسم العربي يصل كما هو إلى خاصّية download في الرابط.
  const [dlEv] = await Promise.all([pg.waitForEvent('download', { timeout: 5000 }).catch(() => null), M(() => Murtaqa.saveFile('test.csv', 'a,b\n1,2'))]);
  console.log('DLNAME', dlEv && JSON.stringify(dlEv.suggestedFilename()));
  check(dlEv && dlEv.suggestedFilename() === 'test.csv', 'download saves a file');
  const arName = await M(async () => { let n = null; const c = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { n = this.download; };
    try { await Murtaqa.saveFile('اختبار.csv', 'a'); } finally { HTMLAnchorElement.prototype.click = c; } return n; });
  check(arName === 'اختبار.csv', 'download keeps the Arabic file name: ' + arName);
  if (!dlEv) console.log('DL', await M(async () => { const d = await claude.use('downloads'); try { await d.save({ filename: 't.csv', data: 'x' }); return 'saved-no-throw ' + document.querySelectorAll('.msg').length; } catch (e) { return 'ERR ' + e.message; } }), await pg.textContent('body').then(t => t.includes('حُفظ الملفّ')));
  // تجديد الجلسة المنتهية
  const r0 = hits.refresh;
  await M(() => { const a = JSON.parse(localStorage.mq_auth); a.expires_at = 1; localStorage.mq_auth = JSON.stringify(a); });
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  check(hits.refresh > r0, 'expired token refreshed silently');
  // المربّي يدخل
  await out(); await signin('mentor@x.org', 'pass-5678'); await pg.waitForSelector('#app:not(.hidden)');
  check(/مربّي فوج/.test(await pg.textContent('#who')), 'mentor enters with his scope');
  const esc = await M(async (id) => { try { await (await claude.use('db')).doc('access/' + id).set({ role: 'admin', status: 'active' }); return 'ALLOWED'; } catch (e) { return e.message; } }, mentorId);
  check(esc !== 'ALLOWED' && docs.get('access/' + mentorId).role === 'mentor', 'mentor cannot raise own role: ' + esc);
  // دون اتّصال: عامل الخدمة + ذاكرة الجهاز
  await pg.evaluate(() => navigator.serviceWorker.ready);
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  for (const k in fileHits) delete fileHits[k];
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  const shellHits = ['/', '/index.html', '/js/core.js', '/js/views.js', '/js/library.js', '/css/app.css'].filter(k => fileHits[k]);
  check(!shellHits.length, 'app files open from the device, not the network: ' + shellHits.join(','));
  await M(() => Murtaqa.go('members')); await pg.waitForTimeout(800);
  await ctx.setOffline(true);
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)', { timeout: 15000 }).catch(() => errors.push('FAIL app did not open offline'));
  await M(() => Murtaqa.go('members')); await pg.waitForTimeout(1000);
  const offTxt = await pg.textContent('body');
  console.log('OFF', offTxt.includes('أحمد'), !!(await pg.$('#mq-offline')), offTxt.replace(/\s+/g, ' ').slice(0, 160));
  check(offTxt.includes('أحمد') && !!(await pg.$('#mq-offline')), 'offline: app shell + cached data + banner');
  await shot('w_offline');
  const offSave = await M(async () => { try { await Murtaqa.api.post('/members', { full_name: 'جديد', group_id: Murtaqa.state.groups[0]?.id }); return 'ALLOWED'; } catch (e) { return e.message; } });
  check(/لا اتّصال/.test(offSave), 'offline save refused with Arabic message');
  await ctx.setOffline(false);
  // هاتف
  await out();
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(300); await shot('w_m_login');
  await signin('owner@x.org', 'pass-1234'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(500);
  const ov = await M(() => document.documentElement.scrollWidth - innerWidth);
  check(ov <= 1, 'phone header no overflow (' + ov + ')'); await shot('w_m_home');
  // المساعد الذكيّ في نسخة التثبيت: كتابةٌ حيّة من الخادم، ثمّ التوثيق
  await M(() => Murtaqa.go('library', 'ask')); await pg.waitForSelector('#la-q');
  await pg.click('[data-dp="quick"]').catch(() => {});
  await pg.fill('#la-q', 'كيف أعالج الفتور عند الرواحل؟'); await pg.click('#la-go');
  await pg.waitForFunction(() => /أوّل/.test(document.querySelector('.lib-ans.live .ans')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
  const midTxt = await M(() => document.querySelector('.lib-ans.live .ans')?.textContent || '');
  check(/أوّل/.test(midTxt) && !/﴿البقرة/.test(midTxt), 'web ask: text appears while streaming (' + midTxt.slice(0, 40) + ')');
  await pg.waitForSelector('#lar > .lib-ans:not(.live)', { timeout: 8000 });
  check(await M(() => /﴿البقرة: 153﴾/.test(document.querySelector('#lar .ans').textContent) && !!document.querySelector('[data-deepen]')), 'web ask: final answer + document button');
  check(askLog.at(-1)?.stream === true && askLog.at(-1)?.web === false, 'web ask: first request streams without web search');
  await pg.click('[data-deepen]'); await pg.waitForFunction(() => /موثَّق/.test(document.querySelector('.ai-foot')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  check(askLog.at(-1)?.web === true && await M(() => !document.querySelector('.lib-wsrc, .lib-ans a[href^="http"]')), 'web ask: documenting searches, no outside links under the answer');
  await shot('w_m_ask');
  await pg.click('#who [data-mq-out]').catch(() => {});
  console.log('REST calls:', hits.rest);
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})();
