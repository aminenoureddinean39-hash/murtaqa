// اختبار الإدارة العامة: صفة المدير نفسه، وحذف النادي وإيقافه، والنسخة، ومهامّ من يخرج، وطلبات الدخول
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8790);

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
  window.__saved = [];
  const names = { owner: 'المالك', adm: 'مدير ثانٍ', officer: 'المتابع ياسين', head: 'الرئيس كريم', central: 'المركزي حمزة', mentor: 'المربّي سالم', head2: 'رئيس آخر' };
  const user = { me: async () => ({ name: names[role] }), isOwner: async () => role === 'owner', id: async () => role };
  const dl = { save: async (o) => { window.__saved.push(o); } };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? dl : null };
})();`;

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }), errors = [];
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx.addInitScript(MOCK);
  const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
  await pg.clock.setFixedTime('2026-12-24T10:00:00Z');
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message)); pg.on('console', m => m.type() === 'error' && errors.push('CONSOLE ' + m.text()));
  const check = (n, ok, x = '') => console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok || x === '' ? '' : '  — ' + x));
  const M = (fn, a) => pg.evaluate(fn, a);
  const go = async (v, a) => { await M(([v, a]) => Murtaqa.go(v, a), [v, a]); await pg.waitForTimeout(450); };
  const as = async (r) => { await M((r) => localStorage.setItem('role', r), r); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(300); };
  const api = (m, u, b) => M(async ([m, u, b]) => { try { return { ok: await Murtaqa.api[m](u, b) }; } catch (e) { return { err: e.message }; } }, [m, u, b]);
  const D = (p) => M((p) => window.__store[p] || null, p);
  const modal = () => pg.$eval('.modal', e => e.innerText).catch(() => '');
  const shot = async (n) => { await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/${n}.png` }); };
  const act = async () => { await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(450); };

  await pg.goto('http://localhost:8790/');
  await M(() => { const a = (o) => ({ status: 'active', modules: ['manhal'], ...o });
    const S = { 'clubs/c1': { name: 'نادي النور', commune: 'أ' }, 'clubs/c2': { name: 'نادي الفتح' }, 'clubs/c3': { name: 'نادي خطأ' },
      'groups/g1': { name: 'فوج بدر', club_id: 'c1', status: 'نشط', level: 'رواسي', meeting_day: 'الخميس' }, 'groups/g3': { name: 'فوج فارغ', club_id: 'c3', status: 'نشط' },
      'members/m1': { full_name: 'أيمن', group_id: 'g1', status: 'نشط', code: 'A1' },
      'staff/s1': { name: 'سالم', role: 'المربّي', group_id: 'g1', account_id: 'mentor' }, 'office_cfg/c3': { tg: 'x' },
      'access/adm': a({ name: 'مدير ثانٍ', role: 'admin', roles: ['admin'] }), 'access/adm3': a({ name: 'مدير ثالث', role: 'admin', roles: ['admin'] }),
      'access/head': a({ name: 'الرئيس كريم', role: 'club_manager', roles: ['club_manager'], club_id: 'c1' }),
      'access/officer': a({ name: 'المتابع ياسين', role: 'club_followup', roles: ['club_followup'], club_id: 'c1' }),
      'access/mentor': a({ name: 'المربّي سالم', role: 'mentor', roles: ['mentor'], club_id: 'c1', group_ids: ['g1'] }),
      'access_requests/new1': { name: 'سالم بن علي', email: 'n@x.org', at: '2026-12-20' }, 'access_requests/head': { name: 'قديم', at: '2026-12-01' },
      'preps/p1': { title: 'تحضير', by_id: 'mentor', group_id: 'g1' }, 'visits/v1': { by_id: 'officer', group_id: 'g1', club_id: 'c1', date: '2026-12-01' },
      'meetings/mt': { club_id: 'c1', title: 'دوري', kind: 'دوري', status: 'منعقد', date: '2026-12-20' },
      'tasks/t1': { kind: 'cell', club_id: 'c1', group_id: 'g1', title: 'زر الفوج', assignee_id: 'officer', assignee_name: 'المتابع ياسين', status: 'مفتوحة', due: '2026-12-20', created: '2026-12-10' },
      'tasks/t2': { kind: 'office', club_id: 'c1', title: 'احجز القاعة', assignee_id: 'officer', assignee_name: 'المتابع ياسين', status: 'مفتوحة', due: '2026-12-30', created: '2026-12-10' },
      'tasks/t3': { member_id: 'm1', member_name: 'أيمن', group_id: 'g1', assignee_id: 'mentor', assignee_name: 'المربّي سالم', status: 'مفتوحة', due: '2026-12-30', created: '2026-12-10' } };
    for (const [k, d] of Object.entries({ q1: '2026-11-05', q2: '2026-11-12' })) S['sessions/' + k] = { group_id: 'g1', date: d, rows: { m1: { state: 'غائب' } } };
    localStorage.setItem('st', JSON.stringify(S)); });
  await as('adm');

  // 1) المدير وصفته
  const keep = { name: 'مدير ثانٍ', roles: ['admin'], modules: ['manhal'], status: 'active' };
  check('admin cannot remove self', /مدير آخر/.test((await api('del', '/access/adm')).err || '') && !!(await D('access/adm')));
  check('admin cannot demote self', /مدير آخر/.test((await api('put', '/access/adm', { ...keep, roles: ['mentor'] })).err || ''));
  check('admin cannot suspend self', /مدير آخر/.test((await api('put', '/access/adm', { ...keep, status: 'suspended' })).err || ''));
  await go('access');
  check('own row: marked, no remove button', /أنت/.test(await pg.textContent('[data-p=adm]')) && !/أنت/.test(await pg.textContent('[data-p=adm3]')));
  await pg.click('[data-edit=adm]'); await pg.waitForSelector('.modal');
  check('own form: admin role locked, no status field', await pg.isDisabled('#rpick [data-r=admin]') && !(await pg.$('.modal [name=status]')) && !(await pg.$('.modal .btn-danger')));
  await pg.selectOption('#f_preset', { label: 'مسؤول أوتاد المركزي' });
  check('a template does not drop own admin role', await pg.isChecked('#rpick [data-r=admin]'));
  await pg.fill('.modal [name=name]', 'مدير ثانٍ معدّل'); await act();
  check('own name still editable', (await D('access/adm')).name === 'مدير ثانٍ معدّل' && (await D('access/adm')).role === 'admin');
  check('another admin can be demoted', !(await api('put', '/access/adm3', { name: 'مدير ثالث', roles: ['followup'], modules: ['manhal'] })).err && (await D('access/adm3')).role === 'followup');

  // 5) طلبات الدخول أوّل «مهامّي»
  await go('inbox'); await shot('adm_inbox');
  const first = await pg.$eval('.inbox-g', e => e.innerText);
  check('access request comes first in inbox', /طلبات دخول/.test(first) && /سالم بن علي/.test(first) && !/قديم/.test(first), first);
  check('old request shown as late', !!(await pg.$('.inbox-i.bad')));
  await pg.click('.inbox-i'); await pg.waitForTimeout(400); check('it opens the access page', !!(await pg.$('[data-assign=new1]')));
  await go('hub'); check('and first on home', /طلب دخول: سالم بن علي/.test(await pg.textContent('#view')));

  // 4) مهامّ من يوقَف أو يُزال
  await go('access'); await pg.click('[data-edit=officer]'); await pg.waitForSelector('.modal');
  check('no task list while active', !(await pg.$('[data-ho]')));
  await pg.selectOption('.modal [name=status]', 'suspended'); await pg.waitForSelector('[data-ho]');
  check('suspending lists open tasks', (await pg.$$('[data-ho]')).length === 2 && !/ياسين/.test(await pg.$eval('[data-ho=t1]', e => e.innerText)));
  await pg.evaluate(() => document.querySelector('#ho-slot').scrollIntoView({ block: 'center' })); await shot('adm_suspend');
  await act(); check('cannot save before choosing', !!(await pg.$('.modal')) && (await D('access/officer')).status === 'active');
  const opt = (s, re) => pg.$eval(s, (e, re) => [...e.options].find(o => new RegExp(re).test(o.text)).value, re);
  await pg.selectOption('[data-ho=t1]', await opt('[data-ho=t1]', 'كريم')); await pg.selectOption('[data-ho=t2]', 'x'); await act();
  check('tasks handed over, then suspended', (await D('tasks/t1')).assignee_id === 'head' && (await D('tasks/t1')).assignee_name === 'الرئيس كريم' && (await D('tasks/t2')).status === 'أُلغيت' && (await D('access/officer')).status === 'suspended');
  await pg.click('[data-edit=mentor]'); await pg.click('.modal .btn-danger'); await pg.waitForFunction(() => /^إزالة/.test(document.querySelector('.modal h3')?.textContent || '')); await pg.waitForSelector('[data-ho=t3]'); await act();
  check('removal waits for a choice', !!(await D('access/mentor')));
  await pg.selectOption('[data-ho=t3]', await opt('[data-ho=t3]', 'كريم')); await act();
  check('removal hands over and frees the seat', !(await D('access/mentor')) && (await D('tasks/t3')).assignee_id === 'head' && !(await D('staff/s1')).account_id);
  await pg.click('[data-edit=adm3]'); await pg.click('.modal .btn-danger'); await pg.waitForFunction(() => /^إزالة/.test(document.querySelector('.modal h3')?.textContent || '')); check('no tasks → plain removal', !(await pg.$('[data-ho]')) && /إيقافه/.test(await modal())); await pg.click('.modal [data-x]');
  // تعديل التوجيه: من يتولّاه
  await M(() => sessionStorage.setItem('t_who', 'all')); await go('tasks'); await pg.click('[data-tedit=t1]'); await pg.waitForSelector('.modal [name=who]');
  check('directive shows current holder', /كريم/.test(await pg.$eval('.modal [name=who]', e => e.selectedOptions[0].text)));
  await pg.selectOption('.modal [name=who]', await opt('.modal [name=who]', 'أنت')); await act();
  check('directive reassigned', (await D('tasks/t1')).assignee_id === 'adm' && (await D('tasks/t1')).title === 'زر الفوج' && (await D('tasks/t1')).status === 'مفتوحة');

  // 2) حذف النادي وإيقافه
  await go('clubs'); await pg.click('[data-del=c1]'); await pg.waitForSelector('.modal'); const m1 = await modal(); await shot('adm_club_block');
  check('club with data: counts shown, no delete', /الحصص\s*2/.test(m1) && /المتربّون\s*1/.test(m1) && /الاجتماعات\s*1/.test(m1) && /كريم/.test(m1) && !/حذف نهائيًّا/.test(m1), m1);
  check('and refused in the API', /أوقفه/.test((await api('del', '/clubs/c1')).err || '') && !!(await D('clubs/c1')));
  await act(); check('stop from there', (await D('clubs/c1')).status === 'متوقف' && (await D('clubs/c1')).commune === 'أ');
  check('stopped club: last, tagged', /نادي النور\s*متوقّف/.test(await pg.$$eval('#view .card', e => e.at(-1).innerText)));
  check('stopped club leaves alerts, agenda, pickers', await M(async () => (await Murtaqa.api.get('/alerts')).length === 0 && !(await Murtaqa.api.get('/agenda')).some(x => /بدر/.test(x.t)) && !Murtaqa.liveClubs().some(c => c.id === 'c1') && Murtaqa.liveClubs('c1').some(c => c.id === 'c1')));
  check('no report due', await M(async () => Murtaqa.cellDue('c1', await Murtaqa.rowsOf('sessions'), []) === null));
  await go('cell'); check('cell board says stopped', /متوقّف/.test(await pg.textContent('#view')));
  await api('put', '/clubs/c1', { name: 'نادي النور ٢' }); check('editing keeps it stopped', (await D('clubs/c1')).status === 'متوقف');
  await as('adm'); await go('clubs'); await pg.click('[data-stop=c1]'); await pg.waitForTimeout(400);
  check('reactivated, everything back', !(await D('clubs/c1')).status && !!(await D('members/m1')) && (await M(async () => (await Murtaqa.api.get('/alerts')).length)) === 1);
  await pg.click('[data-del=c3]'); await pg.waitForSelector('.modal [name=sure]'); await shot('adm_club_del'); await pg.fill('.modal [name=sure]', 'نادي'); await act();
  check('wrong name → not deleted', !!(await D('clubs/c3'))); await pg.fill('.modal [name=sure]', 'نادي خطأ'); await act();
  check('typed name → empty club deleted with its groups', !(await D('clubs/c3')) && !(await D('groups/g3')) && !(await D('office_cfg/c3')) && !!(await D('groups/g1')));

  // 3) النسخة الكاملة
  const bk = (await api('get', '/backup')).ok;
  check('backup has preps and visits', bk.data.preps?.length === 1 && bk.data.visits?.length === 1);
  const cols = await M(() => [...new Set(Object.keys(window.__store).map(k => k.split('/')[0]))]);
  check('every stored collection is in the backup (but accounts)', cols.every(c => ['access', 'access_requests', 'config', 'sync'].includes(c) || c in bk.data), cols.filter(c => !(c in bk.data)).join());
  await M(async () => { await Murtaqa.docOf('preps', 'p1').delete(); await Murtaqa.docOf('visits', 'v1').delete(); }); await api('post', '/backup', bk);
  check('and restores them', !!(await D('preps/p1')) && !!(await D('visits/v1')));

  // من ليس مديرًا
  await as('head'); check('others: no usage, status, handover', !!(await api('get', '/clubs/c1/usage')).err && !!(await api('post', '/clubs/c1/status', { off: true })).err && !!(await api('get', '/access/head/tasks')).err && !!(await api('get', '/tasks/people?club_id=c2')).err);
  await go('inbox'); check('others do not see access requests', !/طلب دخول/.test(await pg.textContent('#view')));
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})();
