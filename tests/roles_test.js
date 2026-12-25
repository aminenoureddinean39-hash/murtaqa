// اختبار النسخة المستقلّة: خادم يحاكي Supabase (Auth + REST + سياسات RLS نفسها) ويخدم web/
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', 'dist'), OUT = path.join(__dirname, 'out');
const KEY = 'sb_publishable_TESTKEY_abcdefghijklmnop';
const users = {}, tokens = {}, docs = new Map(); let owner = null; const hits = { refresh: 0, rest: 0 };
const sess = (u) => { const at = 'at_' + crypto.randomBytes(8).toString('hex'), rt = 'rt_' + crypto.randomBytes(8).toString('hex');
  tokens[at] = u.id; tokens[rt] = u.id;
  return { access_token: at, refresh_token: rt, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: pub(u) }; };
const pub = (u) => ({ id: u.id, email: u.email, user_metadata: u.meta });
const isMember = (uid) => { const d = docs.get('access/' + uid); return !!d && (d.status || 'active') !== 'suspended'; };
const isAdmin = (uid) => uid === owner || (isMember(uid) && docs.get('access/' + uid).role === 'admin');
const canRead = (uid, p) => uid === owner || isMember(uid) || p === 'access/' + uid || p === 'access_requests/' + uid || ['clubs', 'groups'].includes(p.split('/')[0]) || (p.startsWith('visits/') && docs.get(p)?.by_id === uid);
const canWrite = (uid, p, d) => { const col = p.split('/')[0];
  if (col === 'access') return isAdmin(uid);
  if (col === 'access_requests') return p === 'access_requests/' + uid || isAdmin(uid);
  if (col === 'visits') return isAdmin(uid) || (d ? d.by_id === uid : docs.get(p)?.by_id === uid);
  return uid === owner || isMember(uid); };
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const send = (r, code, obj, h = {}) => { r.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...h }); r.end(obj === undefined ? '' : JSON.stringify(obj)); };

const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); let body = '';
  q.on('data', c => body += c); q.on('end', () => {
    const B = body ? JSON.parse(body) : {};
    if (u.pathname === '/test/owner') { owner = Object.values(users).find(x => x.email === B.email).id; return send(r, 200, { ok: true }); }
    if (u.pathname === '/test/bulk') { for (let i = 0; i < B.n; i++) docs.set(`members/bulk${String(i).padStart(5, '0')}`, { full_name: 'عضو ' + i, group_id: B.g }); return send(r, 200, { ok: true }); }
    if (u.pathname === '/sb/functions/v1/murtaqa-push') return send(r, 200, u.searchParams.get('op') === 'key' ? { key: 'BIxhxLY_TblKKtKpYa4RnnXPsD_jdVe9CodvU5atWMg_evHXxbVyhB2L_xPW0OVboGGF4uax2dAcGPzTqtlTjpI' } : { sent: 1, devices: 1 });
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
      if (a === 'rest/v1/rpc/murtaqa_private') return send(r, 200, Object.fromEntries([...docs].filter(([p, d]) => p.startsWith(B.c + '/') && (!B.p || p === B.p) && canRead(uid, p) && d._pii).map(([p, d]) => [p, d._pii])));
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
          return send(r, 200, rows.map(([p, d]) => sel === 'data' ? { data: { ...d, _pii: undefined } } : { path: p, data: { ...d, _pii: undefined } }));
        }
        if (q.method === 'POST') {
          if (!/^[A-Za-z0-9_]+\/[A-Za-z0-9_|:.\-]+$/.test(B.path)) return send(r, 400, { code: '23514', message: 'check' });
          if (!canWrite(uid, B.path, B.data) || (B.path.startsWith('visits/') && docs.has(B.path) && !canWrite(uid, B.path))) return send(r, 403, { code: '42501', message: 'new row violates row-level security policy' });
          docs.set(B.path, B.data); return send(r, 201);
        }
        if (q.method === 'DELETE') { const p = eq('path'); if (canWrite(uid, p)) docs.delete(p); return send(r, 204); }
      }
      if (a === 'rest/v1/push_subs') { hits.push = (hits.push || 0) + 1; return send(r, 201); }
      return send(r, 404, { message: 'nope' });
    }
    if (u.pathname === '/js/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' });
      return r.end(`window.MURTAQA_CONFIG = { url: 'http://localhost:8781/sb', key: '${KEY}' };`); }
    const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }
    catch { r.writeHead(404); r.end(); }
  });
}).listen(8781);


(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1200, height: 860 }, permissions: ['notifications'] });
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx.addInitScript(() => {
    let perm = 'default', sub = null;
    Object.defineProperty(Notification, 'permission', { get: () => perm });
    Notification.requestPermission = async () => (perm = 'granted');
    if (self.PushManager) {
      PushManager.prototype.getSubscription = async () => sub;
      PushManager.prototype.subscribe = async (o) => { window.__subKeyLen = o.applicationServerKey.length;
        sub = { endpoint: 'https://push.example/abc', toJSON: () => ({ endpoint: 'https://push.example/abc', keys: { p256dh: 'x', auth: 'y' } }), unsubscribe: async () => { sub = null; return true; } }; return sub; };
    }
  });
  const errors = [];
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE ' + m.text()); });
  const M = (fn, a) => pg.evaluate(fn, a);
  const check = (c, msg) => { if (!c) errors.push('FAIL ' + msg); else console.log('ok', msg); };
  const shot = async (n) => { await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };
  const signup = async (name, email, pw) => {
    await pg.click('[data-m="up"]'); await pg.fill('input[name=fullname]', name); await pg.fill('input[name=email]', email);
    await pg.fill('input[name=password]', pw); await pg.click('.mq-go'); await pg.waitForSelector('#boot .card h3'); };
  const signin = async (email, pw) => { await pg.fill('input[name=email]', email); await pg.fill('input[name=password]', pw); await pg.click('.mq-go'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(700); };
  const out = async () => { await pg.click('#who [data-mq-out], #boot [data-mq-out]'); await pg.waitForSelector('.mq-form'); };
  const post = (p, b) => new Promise(ok => { const q = http.request({ port: 8781, path: p, method: 'POST', headers: { 'content-type': 'application/json' } }, s => { s.resume(); s.on('end', ok); }); q.end(JSON.stringify(b)); });
  const reqId = (email) => [...docs.keys()].find(k => k.startsWith('access_requests/') && docs.get(k)._pii?.email === email)?.split('/')[1];
  const tryApi = (fn, arg) => M(async ([src, arg]) => { try { await (0, eval)(src)(Murtaqa.api, arg); return 'ALLOWED'; } catch (e) { return 'DENIED: ' + e.message; } }, [fn.toString(), arg]);

  await pg.goto('http://localhost:8781/'); await pg.waitForSelector('.mq-form');
  await signup('أمين', 'owner@x.org', 'pass-1234'); await post('/test/owner', { email: 'owner@x.org' });
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  const ids = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'نادي أ' }); await api.post('/clubs', { name: 'نادي ب' }); await Murtaqa.loadRefs();
    const [A, B] = ['نادي أ', 'نادي ب'].map(n => Murtaqa.state.clubs.find(c => c.name === n).id);
    await api.post('/groups', { name: 'فوج أ1', club_id: A, level: 'بنيان' }); await Murtaqa.loadRefs();
    return { A, B, g1: Murtaqa.state.groups[0].id };
  });
  // ثلاثة إخوة يسجّلون
  const people = [['سالم', 'mentor@x.org'], ['خالد', 'cf@x.org'], ['يوسف', 'central@x.org']];
  for (const [n, e] of people) { await out(); await signup(n, e, 'pass-0000'); }
  await out(); await signin('owner@x.org', 'pass-1234');
  const badge = await pg.textContent('#nav [data-k="access"] .badge').catch(() => '');
  check(badge === '3', 'admin sees pending-requests badge on الصلاحيات (' + badge + ')');
  // رابط مباشر من الإشعار
  await pg.goto('http://localhost:8781/?v=access'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(900);
  check(/طلبات دخول جديدة/.test(await pg.textContent('#view')), 'deep link ?v=access opens the access page');
  check(await M(() => location.search) === '', 'deep link cleaned from address bar');
  const card = await pg.textContent('#mq-push').catch(() => '');
  check(/الإشعارات/.test(card) && /طلب أحدٌ الالتحاق/.test(card) && /تفعيل الإشعارات/.test(card), 'notification card offered on access page');
  console.log('CARD', JSON.stringify(card), await M(() => !!document.querySelector('#mq-push')), await M(async () => window.MurtaqaCloud.push.status()));
  await shot('r_access');
  await pg.click('#mq-push [data-p="on"]'); await pg.waitForTimeout(2500);
  console.log('ENABLE', JSON.stringify((await pg.textContent('body')).match(/فُعّلت[^<]{0,40}|تعذّر[^<]{0,80}|Registration[^<]{0,80}|push service[^<]{0,80}/gi)), 'pushPOSTs', hits.push || 0, 'keyLen', await M(() => window.__subKeyLen), JSON.stringify((await pg.textContent('#mq-push')).slice(0, 80)));
  check(hits.push >= 1 && /مفعّلة على هذا الجهاز/.test(await pg.textContent('#mq-push')), 'enabling notifications saves the device subscription');
  await shot('r_push_on');
  await pg.click('#mq-push [data-p="test"]'); await pg.waitForTimeout(800);
  check(/أُرسل/.test(await pg.textContent('body')), 'test notification button reports success');
  await M(async ([a, ids]) => {
    await Murtaqa.api.put('/access/' + a.m, { name: 'سالم', role: 'mentor', club_id: ids.A, group_ids: [ids.g1], modules: ['manhal'] });
    await Murtaqa.api.put('/access/' + a.cf, { name: 'خالد', role: 'club_followup', club_id: ids.A, modules: ['manhal'] });
    await Murtaqa.api.put('/access/' + a.c, { name: 'يوسف', role: 'followup', modules: ['manhal'] });
  }, [{ m: reqId('mentor@x.org'), cf: reqId('cf@x.org'), c: reqId('central@x.org') }, ids]);
  await M(() => Murtaqa.render()); await pg.waitForTimeout(600);
  check(!(await pg.$('#nav [data-k="access"] .badge')), 'badge clears once all requests are handled');

  // المربّي
  await out(); await signin('mentor@x.org', 'pass-0000');
  const mods = await M(() => ({ all: document.querySelectorAll('.mods .mod').length, locked: document.querySelectorAll('.mods .mod.locked').length }));
  check(mods.all === 6 && mods.locked === 5, `mentor sees all 6 projects, 5 locked (${mods.all}/${mods.locked})`);
  await shot('r_hub_mentor');
  // الشاشة الأولى لأهل الميدان: عمل اليوم وأبوابه، بلا لافتة، وكلّ باب يفتح
  const doors = await M(() => [...document.querySelectorAll('.doors [data-q]')].map(b => b.innerText.trim()));
  check(doors.length === 4 && !(await pg.isVisible('.hub .hub-logo')) && !(await pg.isVisible('.mods .mod')), 'mentor home: four doors, projects folded: ' + doors.join('|'));
  for (let i = 0; i < doors.length; i++) { await M(() => Murtaqa.go('hub')); await pg.waitForTimeout(350); await pg.click(`[data-q="${i}"]`); await pg.waitForTimeout(450);
    check(await M(() => Murtaqa.state.view) !== 'hub' && !(await pg.$('#view .msg.err')) && (await pg.innerText('#view')).trim().length > 20, 'door opens: ' + doors[i] + ' → ' + await M(() => Murtaqa.state.view)); }
  await M(() => Murtaqa.go('hub')); await pg.waitForTimeout(400);
  await pg.click('.mods-x > summary'); await pg.click('.mods .mod.locked'); await pg.waitForTimeout(300);
  check(/ليس ضمن صلاحيتك/.test(await pg.textContent('body')), 'tapping a locked project explains it');
  check(await M(() => Murtaqa.state.view) === 'hub', 'locked project does not open');
  await M(() => Murtaqa.go('groups')); await pg.waitForTimeout(600);
  check(!(await pg.$('#add')), 'mentor: no «إضافة فوج» button');
  const mAdd = await tryApi((api, ids) => api.post('/groups', { name: 'فوج دخيل', club_id: ids.A, level: 'بنيان' }), ids);
  check(mAdd.startsWith('DENIED'), 'mentor cannot add a group via API: ' + mAdd);
  const mMove = await tryApi((api, ids) => api.put('/groups/' + ids.g1, { name: 'فوج أ1', club_id: ids.B, level: 'بنيان' }), ids);
  check(mMove.startsWith('DENIED'), 'mentor cannot move his group to another club');
  const mEdit = await tryApi((api, ids) => api.put('/groups/' + ids.g1, { name: 'فوج أ1 المعدَّل', club_id: ids.A, level: 'بنيان', meeting_day: 'الجمعة' }), ids);
  check(mEdit === 'ALLOWED', 'mentor can still set his group\'s meeting day/time/place');
  await M((ids) => Murtaqa.go('group', ids.g1), ids); await pg.waitForTimeout(600);
  check(!(await pg.$('#edit-group')) && !!(await pg.$('#edit-meet')), 'mentor sees «موعد اللقاء ومكانه» only, not full group edit');
  if (await pg.$('#edit-group')) { await pg.click('#edit-group'); await pg.waitForTimeout(300);
    const opts = await M(() => [...document.querySelectorAll('.modal select[name=club_id] option, dialog select[name=club_id] option, select[name=club_id] option')].map(o => o.textContent));
    check(opts.length === 1 && opts[0] === 'نادي أ', 'mentor edit form shows his club only: ' + opts.join('|')); await M(() => { document.querySelector('#modal-root').innerHTML = ''; }); }

  // متابع النادي
  await out(); await signin('cf@x.org', 'pass-0000');
  await M(() => Murtaqa.go('groups')); await pg.waitForTimeout(600);
  check(!!(await pg.$('#add')), 'club follow-up: «إضافة فوج» button shown');
  await pg.click('#add'); await pg.waitForTimeout(300);
  const cfOpts = await M(() => [...document.querySelectorAll('select[name=club_id] option')].map(o => o.textContent));
  check(cfOpts.join('|') === 'نادي أ', 'club follow-up can pick only his club: ' + cfOpts.join('|'));
  await shot('r_add_cf'); await M(() => { document.querySelector('#modal-root').innerHTML = ''; });
  check((await tryApi((api, ids) => api.post('/groups', { name: 'فوج أ2', club_id: ids.A, level: 'رواسي' }), ids)) === 'ALLOWED', 'club follow-up adds a group in his club');
  check((await tryApi((api, ids) => api.post('/groups', { name: 'فوج ب؟', club_id: ids.B, level: 'رواسي' }), ids)).startsWith('DENIED'), 'club follow-up cannot add in another club');

  // المتابع المركزي
  await out(); await signin('central@x.org', 'pass-0000');
  await M(() => Murtaqa.go('groups')); await pg.waitForTimeout(600);
  check(!!(await pg.$('#add')), 'central follow-up: «إضافة فوج» button shown');
  check((await tryApi((api, ids) => api.post('/groups', { name: 'فوج ب1', club_id: ids.B, level: 'رسوخ' }), ids)) === 'ALLOWED', 'central follow-up adds a group in any club');
  // صلاحيات المتابع المركزي الواسعة
  check((await tryApi((api) => api.post('/clubs', { name: 'نادي ج' }))) === 'ALLOWED', 'central follow-up adds a club');
  check((await tryApi((api, ids) => api.put('/clubs/' + ids.B, { name: 'نادي ب المعدَّل' }), ids)) === 'ALLOWED', 'central follow-up edits a club');
  check((await tryApi((api, ids) => api.del('/clubs/' + ids.B), ids)).startsWith('DENIED'), 'central follow-up cannot delete a club');
  check((await tryApi((api, ids) => api.post('/members', { full_name: 'راحلة جديدة', group_id: ids.g1 }), ids)) === 'ALLOWED', 'central follow-up adds a member');
  check((await tryApi((api) => api.get('/access'))).startsWith('DENIED'), 'central follow-up has no access to الصلاحيات');
  await M(() => Murtaqa.loadRefs()); await M(() => Murtaqa.go('clubs')); await pg.waitForTimeout(600);
  check(!!(await pg.$('#add')) && (await pg.$$('[data-ed]')).length === 3 && !(await pg.$('[data-del]')), 'clubs page: add + edit shown, delete hidden for central');
  check(!(await M(() => Murtaqa.allowedViews().includes('access') || Murtaqa.allowedViews().includes('settings'))), 'central: no الصلاحيات/الإعدادات pages');
  await pg.screenshot({ path: `${OUT}/r_central_clubs.png`, fullPage: true });
  // متابع النادي لا يضيف نوادي
  await out(); await signin('cf@x.org', 'pass-0000');
  check((await tryApi((api) => api.post('/clubs', { name: 'نادي دخيل' }))).startsWith('DENIED'), 'club follow-up cannot add a club');
  // تعدّد الأدوار: رئيس نادي ومربٍّ في آن
  await out(); await signin('owner@x.org', 'pass-1234');
  await M(async ([uid, ids]) => Murtaqa.api.put('/access/' + uid, { name: 'خالد', roles: ['mentor', 'club_manager'], club_id: ids.A, group_ids: [ids.g1], modules: ['manhal'] }),
    [Object.keys(Object.fromEntries(docs)).find(k => k.startsWith('access/') && docs.get(k).name === 'خالد').split('/')[1], ids]);
  const kd = [...docs.values()].find(d => d.name === 'خالد');
  check(kd.role === 'club_manager' && JSON.stringify(kd.roles) === '["club_manager","mentor"]', 'multi-role stored, highest first: ' + JSON.stringify(kd.roles));
  await M(() => Murtaqa.go('access')); await pg.waitForTimeout(700);
  check(/رئيس النادي[\s\S]{0,80}مربّي فوج/.test(await pg.textContent('#view')), 'access list shows both roles');
  await out(); await signin('cf@x.org', 'pass-0000');
  check(await M(() => Murtaqa.has('club_manager') && Murtaqa.has('mentor') && !Murtaqa.has('club_followup')), 'has() reflects both roles');
  check(/رئيس النادي · مربّي فوج/.test(await pg.textContent('#who')), 'header shows both roles');
  check((await tryApi((api, ids) => api.post('/groups', { name: 'فوج أ3', club_id: ids.A, level: 'رواسي' }), ids)) === 'ALLOWED', 'manager+mentor adds a group in his club');
  // الوضعان
  const th0 = await M(() => document.documentElement.dataset.theme || '');
  await pg.click('#who [data-theme-btn]'); await pg.waitForTimeout(200);
  const th1 = await M(() => [document.documentElement.dataset.theme, localStorage.getItem('mq-theme'), getComputedStyle(document.body).backgroundColor]);
  await pg.click('#who [data-theme-btn]'); await pg.waitForTimeout(200);
  const th2 = await M(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor]);
  check(th1[0] && th1[0] === th1[1] && th2[0] !== th1[0] && th1[2] !== th2[1], 'theme toggles and persists: ' + JSON.stringify([th0, th1, th2]));
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  check(await M(() => document.documentElement.dataset.theme) === th2[0], 'theme survives reload');
  // جرس الإشعارات لكلّ مستخدم
  await pg.click('#who [data-mq-bell]'); await pg.waitForTimeout(500);
  const bell = await pg.textContent('.mq-bell').catch(() => '');
  check(/أُسندت إليك صلاحية أو مهمّة/.test(bell) && !/طلب أحدٌ الالتحاق/.test(bell), 'non-admin bell sheet offers assignment notifications');
  await pg.click('.mq-bell [data-x]');
  // الهاتف: «المزيد» فيها كلّ الصفحات
  await pg.setViewportSize({ width: 390, height: 844 }); await M(() => Murtaqa.render()); await pg.waitForTimeout(500);
  check(await pg.isVisible('#tabbar [data-more]'), 'phone: «المزيد» tab visible');
  await pg.click('#tabbar [data-more]'); await pg.waitForTimeout(500);
  const navK = await M(() => [...document.querySelectorAll('#nav button')].map(b => b.dataset.k).join(','));
  const moreK = await M(() => [...document.querySelectorAll('.more-nav button')].map(b => b.dataset.k).join(','));
  check(navK === moreK && moreK.includes('groups') && moreK.includes('cell'), 'more sheet = full panel: ' + moreK);
  await pg.screenshot({ path: `${OUT}/r_more_phone.png` });
  console.log('MOREK', moreK); await pg.click('.more-nav [data-k="cell"]'); await pg.waitForTimeout(600);
  check(await M(() => Murtaqa.state.view === 'cell' && !document.querySelector('.more-sheet') && document.querySelector('#tabbar [data-more]').classList.contains('active')), 'more → clubs opens page, sheet closes, «المزيد» active');
  await pg.setViewportSize({ width: 1200, height: 860 });
  // ===== استمارة النزول =====
  // حساب بلا إسناد يملؤها من شاشة الانتظار
  await out(); await signup('مراد', 'visitor@x.org', 'pass-0000');
  await pg.reload(); await pg.waitForSelector('#pv-go');
  await pg.click('#pv-go'); await pg.waitForSelector('.pv-wrap .vf');
  const gopts = await M(() => [...document.querySelectorAll('[name=group_id] option')].map(o => o.textContent).filter(Boolean));
  check(gopts.length >= 3, 'pending user sees groups list: ' + gopts.join('|'));
  await pg.selectOption('[name=group_id]', ids.g1);
  await pg.fill('[name=mentor_name]', 'سالم');
  for (const [k, v] of [['place.clean', 4], ['place.time', 2], ['mentor.prep', 3], ['mentor.delivery', 4], ['book.exists', 1], ['members.serious', 3]])
    await pg.click(`.pv-wrap label:has(> input[name="s:${k}"][value="${v}"])`);
  const live = await pg.textContent('.vf-live');
  check(/النتيجة العامّة/.test(live), 'live score shown: ' + live.trim());
  await pg.screenshot({ path: `${OUT}/r_visit_pending.png`, fullPage: true });
  await pg.click('#pv-save'); await pg.waitForTimeout(800);
  const vk = [...docs.keys()].filter(k => k.startsWith('visits/'));
  const vd = docs.get(vk[0]) || {};
  // place: (4+2)/8=75 ; mentor: 7/8=87.5→88 ; book: 1/4=25 ; members: 3/4=75 → (75*20+88*40+25*15+75*25)/100 = 72.7 → 73
  check(vk.length === 1 && vd.by_name === 'مراد' && vd.total === 73 && vd.sections.book === 25, 'pending visit saved with weighted score: ' + JSON.stringify([vd.total, vd.sections]));
  check(/حُفظت الاستمارة/.test(await pg.textContent('#boot')), 'pending user sees thanks');
  // المربّي يرى ما كُتب عن فوجه
  await out(); await signin('mentor@x.org', 'pass-0000');
  await M(() => Murtaqa.go('visits')); await pg.waitForTimeout(700);
  check(/مراد/.test(await pg.textContent('#view')) && /73٪/.test(await pg.textContent('#view')), 'mentor sees the visit on his group');
  await pg.click('[data-v]'); await pg.waitForTimeout(700);
  check(/دفتر المربّي/.test(await pg.textContent('#view')) && !(await pg.$('#ved')), 'mentor sees detail, cannot edit');
  await pg.screenshot({ path: `${OUT}/r_visit_detail.png`, fullPage: true });
  // المتابع المركزي يملأ استمارة من داخل التطبيق
  await out(); await signin('central@x.org', 'pass-0000');
  await M(() => Murtaqa.go('visits')); await pg.waitForTimeout(600);
  await pg.click('#vnew'); await pg.waitForSelector('.modal .vf');
  await pg.selectOption('.modal [name=group_id]', ids.g1);
  for (const k of ['place.clean', 'mentor.manage', 'members.engage']) await pg.click(`.modal label:has(> input[name="s:${k}"][value="4"])`);
  await pg.screenshot({ path: `${OUT}/r_visit_modal.png` });
  await pg.click('.modal .foot button'); await pg.waitForTimeout(900);
  check(await M(() => Murtaqa.state.view) === 'visit' && /100٪/.test(await pg.textContent('#view')), 'central fills visit in-app → detail 100٪');
  check(!!(await pg.$('#ved')), 'author can edit own visit');
  await M(() => Murtaqa.go('visits')); await pg.waitForTimeout(600);
  await pg.screenshot({ path: `${OUT}/r_visits_list.png`, fullPage: true });
  check((await pg.$$('[data-v]')).length === 2, 'central sees both visits');
  // صفة «راحلة» وحدها
  await out(); await signin('owner@x.org', 'pass-1234');
  const vUid = [...docs.keys()].find(k => k.startsWith('access_requests/') && docs.get(k)._pii?.email === 'visitor@x.org').split('/')[1];
  await M(async (u) => Murtaqa.api.put('/access/' + u, { name: 'مراد', roles: ['raheel'], modules: ['manhal'] }), vUid);
  await out(); await signin('visitor@x.org', 'pass-0000');
  const nav = await M(() => [...document.querySelectorAll('#nav button')].map(b => b.dataset.k).join(','));
  check(nav === 'hub,visits', 'راحلة sees only hub + visits: ' + nav);
  await M(() => Murtaqa.go('visits')); await pg.waitForTimeout(600);
  check((await pg.$$('[data-v]')).length === 1, 'راحلة sees only his own visit');
  const names = [...docs.entries()].filter(([k]) => k.startsWith('groups/')).map(([, d]) => d.name).sort();
  check(names.join('|') === ['فوج أ1', 'فوج أ2', 'فوج أ3', 'فوج ب1'].sort().join('|'), 'exact groups in DB (mentor could not rename his group): ' + names.join('|'));
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})();
