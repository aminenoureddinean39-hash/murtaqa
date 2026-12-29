// حساب المتربّي كاملًا: المتصفّح ← خادم صغير ← Postgres بالسياسات والدوالّ نفسها. يشغّله tests/private_test.sh member
const { chromium } = require('playwright'), { Pool } = require('pg'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', 'dist'), OUT = path.join(__dirname, 'out'), KEY = 'sb_publishable_TESTKEY_abcdefghijklmnop', PORT = 8791;
const db = new Pool({ user: 'postgres', max: 8 }); let fails = 0;
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const U = (n) => '00000000-0000-0000-0000-00000000000' + n, users = {};
const people = { 1: ['owner', 'صاحب المنظومة'], 2: ['mentor', 'المربّي سالم'], 3: ['head', 'رئيس النادي'], 4: ['saad', 'سعد'], 5: ['zayd', 'زيد'] };
const sess = (id) => ({ access_token: 'at_' + id, refresh_token: 'rt_' + id, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: users[id] });
let offline = false; const seenPaths = [];
async function as(uid, fn) { const c = await db.connect(); try { await c.query('begin'); await c.query("select set_config('request.uid', $1, true)", [uid]); await c.query('set local role authenticated'); const r = await fn(c); await c.query('commit'); return r; }
  catch (e) { await c.query('rollback'); throw e; } finally { c.release(); } }
const argT = { ward: 'jsonb', week: 'date', send: 'boolean', guardian: 'boolean', ok: 'boolean' };
const srv = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), send = (s, b) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(b === undefined ? '' : JSON.stringify(b)); };
  let body = ''; for await (const x of req) body += x; const B = body ? JSON.parse(body) : {}, uid = (req.headers.authorization || '').replace('Bearer at_', '');
  if (u.pathname === '/js/config.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(`window.MURTAQA_CONFIG={url:'http://localhost:${PORT}',key:'${KEY}'}`); }
  if (u.pathname.startsWith('/auth/v1/')) { const p = u.pathname.slice(9);
    if (p === 'settings') return send(200, { external: { google: true } });
    if (p === 'signup') { const id = Object.keys(users).find(i => users[i].email === B.email); return id ? send(200, sess(id)) : send(400, {}); }
    if (p === 'token') { const id = B.refresh_token ? B.refresh_token.slice(3) : Object.keys(users).find(i => users[i].email === B.email); return id ? send(200, sess(id)) : send(400, { error_code: 'invalid_credentials' }); }
    if (p === 'user') return send(200, users[uid]); return send(200, {}); }
  if (u.pathname.startsWith('/rest/v1/')) {
    if (offline) return req.socket.destroy(); const p = u.pathname.slice(9), q = u.searchParams; seenPaths.push([uid, p]);
    try {
      if (p.startsWith('rpc/')) { const ks = Object.keys(B), f = p.slice(4).replace(/\W/g, '');
        const r = await as(uid, c => c.query(`select public.${f}(${ks.map((k, i) => `"${k}" => $${i + 1}::${argT[k] || (['roles', 'mods'].includes(k) ? 'jsonb' : 'text')}`).join(',')}) r`, ks.map(k => argT[k] === 'jsonb' ? JSON.stringify(B[k]) : B[k]))); return send(200, r.rows[0]?.r); }
      const w = [], v = []; for (const [k, x] of q) { if (!['org', 'col', 'path', 'updated_at'].includes(k)) continue; const m = x.match(/^(eq|in)\.(.*)$/s); v.push(m[1] === 'eq' ? [m[2]] : JSON.parse('[' + m[2].slice(1, -1) + ']')); w.push(k === 'updated_at' ? `updated_at = any($${v.length}::timestamptz[])` : `${k} = any($${v.length}::text[])`); }
      const W = w.join(' and ') || 'true';
      if (req.method === 'GET') return send(200, (await as(uid, c => c.query(`select path, data, updated_at::text from docs where ${W} order by path limit ${+q.get('limit') || 1000} offset ${+q.get('offset') || 0}`, v))).rows);
      if (req.method === 'POST') { await as(uid, async c => { for (const x of [].concat(B)) await c.query('insert into docs (org, path, data) values ($1,$2,$3) on conflict (org, path) do update set data = excluded.data', [x.org, x.path, x.data]); }); return send(201); }
      if (req.method === 'PATCH') { v.push(B.data); return send(200, (await as(uid, c => c.query(`update docs set data = $${v.length} where ${W} returning path`, v))).rows); }
      if (req.method === 'DELETE') { await as(uid, c => c.query(`delete from docs where ${W}`, v)); return send(204); }
    } catch (e) { console.log('  sql:', u.pathname, e.message); return send(e.code === '42501' ? 403 : 400, { code: e.code, message: e.message }); } }
  const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
(async () => {
  for (const [n, [k, nm]] of Object.entries(people)) { users[U(n)] = { id: U(n), email: k + '@test.org', user_metadata: { name: nm } }; await db.query('insert into auth.users values ($1,$2,now(),$3)', [U(n), k + '@test.org', { name: nm }]); }
  await db.query('insert into app_owner values ($1)', [U(1)]); await db.query("insert into orgs (id, name, owner, kind) values ('main','منظومة التجربة',$1,'org') on conflict do nothing", [U(1)]);
  const DN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const iso = (n) => { const d = new Date(Date.now() + 36e5 + n * 864e5); return d.toISOString().slice(0, 10); }, today = iso(0), dow = new Date(today).getUTCDay();
  const put = (p, d) => db.query('insert into docs (path, data) values ($1,$2)', [p, d]);
  await put('clubs/n1', { name: 'نادي الأمل' }); await put('groups/g1', { name: 'فوج السنابل', club_id: 'n1', level: 'رواسي', status: 'نشط', meeting_day: DN[dow], meeting_time: 'بعد المغرب', place: 'القاعة الكبرى' });
  await put('groups/g2', { name: 'فوج البراعم', club_id: 'n1', level: 'بنيان', status: 'نشط', meeting_day: DN[dow] });
  for (const [i, n] of [['m1', 'سعد بن عمر'], ['m2', 'زيد بن خالد'], ['m3', 'أنس بن علي']]) await put('members/' + i, { full_name: n, group_id: 'g1', status: 'نشط', code: 'MR-' + i, world_stage: 'ثانوي' });
  await put('members/k1', { full_name: 'طفل صغير', group_id: 'g2', status: 'نشط', code: 'MR-k1', world_stage: 'ابتدائي' });
  await put('staff/t1', { name: 'سالم', group_id: 'g1', role: 'مربٍّ', account_id: U(2) });
  await put('access/' + U(2), { name: 'سالم', roles: ['mentor'], role: 'mentor', group_ids: ['g1', 'g2'], club_id: 'n1', modules: ['manhal'], status: 'active' });
  await put('access/' + U(3), { name: 'رئيس النادي', roles: ['club_manager'], role: 'club_manager', club_id: 'n1', modules: ['manhal'], status: 'active' });
  await put('sessions/old', { group_id: 'g1', date: iso(-7), session_no: 1, notes: 'سرّ', rows: { m1: { state: 'حاضر', note: 'ملاحظة خاصّة' }, m2: { state: 'غائب' } } });
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(z => srv.listen(PORT, z));
  const br = await chromium.launch(), errors = [];
  const ctxOf = async (id, w = 390, scheme = 'light') => { const c = await br.newContext({ viewport: { width: w, height: 844 }, locale: 'ar', colorScheme: scheme, serviceWorkers: 'block' }); if (id) await c.addInitScript(s => { if (!sessionStorage.t0) { sessionStorage.t0 = 1; localStorage.mq_auth ||= s; localStorage.mq_cache_v = '3'; } }, JSON.stringify(sess(U(id))));
    const p = await c.newPage(); (globalThis.pages ||= []).push(p); p.setDefaultTimeout(7000); p.on('pageerror', e => errors.push(id + ': ' + e.message)); p.on('dialog', d => d.accept()); return p; };
  const home = `http://localhost:${PORT}/`, shot = async (p, n) => { await p.waitForTimeout(350); return p.screenshot({ path: path.join(OUT, 'mb_' + n + '.png'), fullPage: true }); };
  const app = async (p) => { await p.goto(home); await p.waitForSelector('#app:not(.hidden)'); await p.waitForTimeout(400); };
  // المربّي: لا حسابات بعد
  const mt = await ctxOf(2); await app(mt); await mt.evaluate(() => Murtaqa.go('group', 'g1')); await mt.waitForSelector('#mb-box [data-acc]'); await shot(mt, '1_group_none');
  await mt.click('#mb-box [data-acc]'); await mt.waitForSelector('.modal .mb-list'); await shot(mt, '2_accounts');
  await mt.click('.modal [data-m="m1"]'); await mt.waitForSelector('.modal [name=mbok]'); await mt.click('.modal .foot [data-i="0"]'); await mt.waitForTimeout(400);
  check(!(await mt.$('.mb-url')), 'no link without the guardian confirmation');
  await mt.check('.modal [name=mbok]'); await mt.click('.modal .foot [data-i="0"]'); await mt.waitForSelector('.mb-url'); const link = await mt.innerText('.mb-url'); await shot(mt, '3_link');
  check(/\?mb=main\.[A-Z0-9]{12}$/.test(link), 'mentor gets a private link');
  await mt.click('.modal header [data-x]'); await mt.evaluate(() => Murtaqa.go('group', 'g2')); await mt.waitForSelector('[data-view="k1"]'); await mt.waitForTimeout(400); check(!(await mt.$('#mb-box > *')), 'nothing about accounts in a بنيان group');
  await mt.click('[data-view="k1"]'); await mt.waitForSelector('.modal #fu-list'); check(!(await mt.$('#mp-acc')), '... nor in the member file'); await mt.click('.modal [data-x]');
  // المربّي يفتح الرابط خطأً
  await mt.goto(link); await mt.waitForSelector('.mq-login [data-go]'); check(/أرسله إليه/.test(await mt.innerText('.mq-login')), 'mentor opening the link is told to send it'); await shot(mt, '4_mentor_opens'); await mt.click('[data-go]'); await mt.waitForSelector('#app:not(.hidden)');
  // المتربّي
  const sd = await ctxOf(0); await sd.goto(link); await sd.waitForSelector('.mq-form'); await sd.waitForTimeout(300); check(/أرسل إليك مربّيك/.test(await sd.innerText('.mq-form')) && !/مساحةً تجريبيّة/.test(await sd.innerText('.mq-form')), 'sign-up screen explains the link'); await shot(sd, '5_signup');
  await sd.fill('[name=fullname]', 'سعد بن عمر'); await sd.fill('[name=email]', 'saad@test.org'); await sd.fill('[name=password]', 'abcd12345'); await sd.click('.mq-go'); await sd.waitForSelector('#mine .wgrid'); await sd.waitForTimeout(1200); await shot(sd, '6_mine');
  const t0 = await sd.innerText('#mine');
  check(/سعد بن عمر/.test(t0) && /فوج السنابل/.test(t0) && /القاعة الكبرى/.test(t0) && /سالم/.test(t0) && !/ملاحظة خاصّة|زيد|سرّ/.test(t0), 'his page: his own things only');
  check(!(await sd.isVisible('#app')) && !sd.url().includes('mb='), 'the app itself is not loaded, link removed from the address');
  check(!seenPaths.some(([u, p]) => u === U(4) && p === 'docs'), 'his account never asks for documents');
  check((await db.query("select count(*)::int n from orgs where owner = $1", [U(4)])).rows[0].n === 0, 'no trial space made for him');
  await sd.click('[data-lib]'); await sd.waitForSelector('#mine-lib #la-q'); check(!(await sd.isVisible('#mine')) && !/آيات القرآن/.test(await sd.innerText('#mine-lib')), 'he can search a topic for what he was asked to present'); await shot(sd, '6b_lib');
  await sd.goBack(); await sd.waitForSelector('#mine .wgrid'); check(!(await sd.$('#mine-lib')) && await sd.isVisible('#mine'), '... and back returns to his page');
  await sd.click('.wday[data-k=fajr][data-d="6"]'); await sd.click('.wday[data-k=fajr][data-d="5"]'); await sd.click('.wsc[data-k=prayers][data-n="75"]'); await sd.waitForSelector('.mine-say.ok');
  const row = async (m) => (await db.query('select * from member_wards where member_id = $1 order by week_end desc limit 1', [m])).rows[0];
  let r = await row('m1'); check(r?.status === 'draft' && r.ward.fajr.filter(Boolean).length === 2 && r.ward.prayers.p === 75, 'saved by itself, not sent');
  offline = true; await sd.click('.wday[data-k=quran][data-d="6"]'); await sd.waitForSelector('.mine-say.bad'); check(/بقي في هاتفك/.test(await sd.innerText('.mine-say')), 'no network: told it is kept on the phone'); await shot(sd, '7_offline');
  offline = false; await sd.reload(); await sd.waitForSelector('#mine .wgrid'); await sd.waitForSelector('.mine-say.ok'); r = await row('m1'); check(r.ward.quran[6] === true, '... and saved when the network is back');
  await mt.evaluate(() => Murtaqa.go('group', 'g1')); await mt.waitForSelector('#mb-ask'); check(/لم يرسل بعد/.test(await mt.innerText('#mb-box')) && !(await mt.$('#mb-box [data-rev]')), 'mentor does not see what is not sent');
  await mt.fill('#mb-ask', 'حفظ الحديث الثاني من الأربعين'); await mt.click('#mb-box [data-ask]'); await mt.waitForTimeout(400);
  await sd.click('[data-send]'); await sd.waitForFunction(() => /أُرسل إلى مربّيك/.test(document.querySelector('#mine .card header .tag')?.textContent)); await shot(sd, '8_sent');
  // المراجعة والإعادة
  await mt.evaluate(() => Murtaqa.go('inbox')); await mt.waitForSelector('.inbox-g'); await mt.waitForTimeout(300);
  await mt.evaluate(() => Murtaqa.go('group', 'g1')); await mt.waitForSelector('#mb-box [data-rev]'); await shot(mt, '9_wait'); await mt.click('#mb-box [data-rev]'); await mt.waitForSelector('.modal .wgrid'); await shot(mt, '10_review');
  await mt.click('.modal .foot [data-i="1"]'); await mt.waitForTimeout(300); check(!!(await mt.$('.modal [name=mbnote]')), 'returning needs a note'); await mt.fill('.modal [name=mbnote]', 'راجع يوم الثلاثاء'); await mt.click('.modal .foot [data-i="1"]'); await mt.waitForFunction(() => /أعدته إليه/.test(document.querySelector('#mb-box')?.textContent));
  await sd.reload(); await sd.waitForSelector('#mine .mine-note'); let t = await sd.innerText('#mine'); check(/راجع يوم الثلاثاء/.test(t) && /الحديث الثاني/.test(t), 'member reads the note and what is asked'); await shot(sd, '11_returned');
  await sd.click('.wday[data-k=fajr][data-d="4"]'); await sd.click('[data-send]'); await sd.waitForFunction(() => /وصل إلى مربّيك/.test(document.querySelector("#mine").innerText));
  // حصّة اليوم سُجّلت قبل المراجعة، ثمّ روجع: ينتقل الوِرد إلى الكشف
  await mt.reload(); await mt.waitForSelector('#app:not(.hidden)'); const sid = await mt.evaluate((d) => Murtaqa.api.post('/sessions', { group_id: 'g1', date: d, session_no: 2 }).then(x => x.id), today);
  await mt.evaluate((id) => Murtaqa.go('session', id), sid); await mt.waitForSelector('.mb-ses [data-rev]'); await shot(mt, '12_session_wait');
  await mt.click('.mb-ses [data-rev]'); await mt.waitForSelector('.modal .wgrid'); await mt.fill('.modal [name=mbnote]', 'أحسنت'); await mt.click('.modal .foot [data-i="0"]'); await mt.waitForFunction(() => /مأخوذ ممّا راجعته/.test(document.querySelector('#mb-ses')?.textContent)); await shot(mt, '13_session_filled');
  await mt.click('#all-present'); await mt.click('#save'); await mt.waitForTimeout(900);
  const sdoc = async (id) => (await db.query('select data from docs where path = $1', ['sessions/' + id])).rows[0].data; let S = await sdoc(sid);
  check(S.rows.m1.ward?.fajr?.filter(Boolean).length === 3 && S.rows.m1.ward.prayers.p === 75 && !S.rows.m2.ward && S.rows.m1.state === 'حاضر', 'reviewed ward saved in the session, others untouched ' + JSON.stringify(S.rows.m1));
  await sd.reload(); await sd.waitForSelector('#mine .mine-note'); check(await sd.isDisabled('.wday[data-k=fajr][data-d="6"]') && !(await sd.$('[data-send]')) && /راجعه مربّيك/.test(await sd.innerText('#mine')), 'after review it is closed'); await shot(sd, '14_reviewed');
  // متربٍّ ثانٍ: روجع بعد حفظ الحصّة
  const code2 = await as(U(2), c => c.query("select murtaqa_member_code('main','m2',true) c")).then(x => x.rows[0].c); const zd = await ctxOf(5, 390, 'dark'); await zd.goto(home + '?mb=main.' + code2); await zd.waitForSelector('#mine .wgrid'); await zd.waitForTimeout(400); await zd.click('.wday[data-k=quran][data-d="6"]'); await zd.click('[data-send]'); await zd.waitForFunction(() => /وصل إلى مربّيك/.test(document.querySelector("#mine").innerText)); await shot(zd, '15_dark');
  await zd.goto(home + '?mb=main.' + code2); await zd.waitForSelector('#mine .wgrid'); check(true, 'opening the used link again goes to his page');
  await mt.evaluate(() => Murtaqa.go('group', 'g1')); await mt.waitForSelector('#mb-box [data-rev]'); await mt.click('#mb-box [data-rev]'); await mt.waitForSelector('.modal .wgrid'); await mt.click('.modal .foot [data-i="0"]'); await mt.waitForTimeout(1200); S = await sdoc(sid);
  check(S.rows.m2.ward?.quran?.[6] == 1 && S.rows.m2.state === 'حاضر' && S.rows.m1.ward.prayers.p === 75, 'reviewed after the session: copied into it'); await shot(mt, '16_group_done');
  // تسجيل المضمون وحده يبقى ممكنًا مع وِرد مأخوذ من المراجعة
  await db.query('delete from docs where path = $1', ['sessions/' + sid]); await mt.reload(); await mt.waitForSelector('#app:not(.hidden)'); const s2 = await mt.evaluate((d) => Murtaqa.api.post('/sessions', { group_id: 'g1', date: d, session_no: 2 }).then(x => x.id), iso(-1));
  await mt.evaluate((id) => Murtaqa.go('session', id), s2); await mt.waitForFunction(() => /مأخوذ ممّا راجعته/.test(document.querySelector('#mb-ses')?.textContent)); check(!(await mt.evaluate(() => Murtaqa.unsaved())), 'prefilled wards alone are not an unsaved change');
  await mt.fill('[name=guiding_word]', 'كلمة'); await mt.click('#save'); await mt.waitForTimeout(700); S = await sdoc(s2); check(S.guiding_word === 'كلمة' && !Object.keys(S.rows || {}).length, 'content can still be saved before attendance');
  await mt.click('#all-present'); await mt.click('#save'); await mt.waitForTimeout(800); S = await sdoc(s2); check(S.rows.m1.ward.fajr[6] == 1 && S.rows.m1.ward.fajr.filter(Boolean).length === 2, 'session a day early: days follow their dates ' + JSON.stringify(S.rows.m1.ward.fajr));
  // رئيس النادي
  const hd = await ctxOf(3, 1280); await app(hd); await hd.evaluate(() => Murtaqa.go('group', 'g1')); await hd.waitForSelector('#mb-box .card'); t = await hd.innerText('#mb-box'); check(/2 من 2 أرسلوا/.test(t) && !(await hd.$('#mb-box [data-one]')), 'club head: figures only ' + t.replace(/\s+/g, ' ')); await shot(hd, '17_head_group');
  await hd.evaluate(() => Murtaqa.go('tasks')); await hd.waitForSelector('#mb-sum .card'); await shot(hd, '18_head_tasks');
  await mt.setViewportSize({ width: 1280, height: 900 }); await mt.evaluate(() => Murtaqa.go('group', 'g1')); await mt.waitForSelector('#mb-box .mb-list'); await shot(mt, '19_group_wide');
  // الفصل
  await mt.click('[data-view="m1"]'); await mt.waitForSelector('#mp-acc'); await shot(mt, '20_profile'); await mt.click('#mp-acc'); await mt.waitForSelector('.modal .btn-danger'); await mt.click('.modal .btn-danger'); await mt.waitForTimeout(500);
  await sd.reload(); await sd.waitForTimeout(900); check(!(await sd.$('#mine .wgrid')), 'unlinked: his page is gone'); await shot(sd, '21_unlinked');
  // مربٍّ هو متربٍّ في فوج آخر: ينتقل بين عمله وصفحته
  await put('groups/g3', { name: 'فوج الرسوخ', club_id: 'n1', level: 'رسوخ', status: 'نشط', meeting_day: DN[dow] }); await put('members/m9', { full_name: 'سالم', group_id: 'g3', status: 'نشط', code: 'MR-9' });
  const c9 = await as(U(3), c => c.query("select murtaqa_member_code('main','m9',true) c")).then(x => x.rows[0].c); await mt.setViewportSize({ width: 390, height: 844 }); await mt.goto(home + '?mb=main.' + c9); await mt.waitForSelector('#mine [data-back]'); await shot(mt, '22_dual');
  await mt.click('[data-back]'); await mt.waitForSelector('#app:not(.hidden)'); check(true, 'mentor who is also a member: back to his work');
  check(!errors.length, 'no page errors ' + errors.join(' | '));
  await br.close(); srv.close(); await db.end(); console.log(fails ? 'FAILED ' + fails : 'ERRORS: none'); process.exit(fails ? 1 : 0);
})().catch(async e => { console.log('FAIL Error: ' + e.stack); console.log(await pages[0].evaluate(() => [document.querySelector('[name=mbnote]')?.value, document.querySelector('.toast,#toast,.toasts')?.outerHTML, document.querySelector('.modal .foot')?.outerHTML.slice(0,600), document.querySelector('#mb-box')?.innerText.slice(0,300)]).catch(e => e.message), seenPaths.slice(-6)); for (const p of globalThis.pages || []) await p.screenshot({ path: path.join(OUT, 'mb_err' + pages.indexOf(p) + '.png') }).catch(() => {}); process.exit(1); });
