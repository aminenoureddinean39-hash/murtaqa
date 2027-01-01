// سلّم الصفات في الأفواج التربوية: المتابع المركزي ← رئيس النادي ← متابع النادي ← المربّي ← مساعد المربّي
// المربّي ومساعده نطاقهما أفواجهما وحدها، ولو سُجّل ناديهما في حسابهما (كما يقع عند ربط الحساب بمقعده)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const PORT = () => srv.address().port;

// بيانات مشتركة: ناديان، وفي الأوّل فوجان، وفي الثاني فوج
const SEED = {
  'clubs/c1': { name: 'نادي الفلاح' }, 'clubs/c2': { name: 'نادي الهدى' },
  'groups/g1': { name: 'فوج الأنصار', club_id: 'c1', level: 'بنيان', gender: 'ذكور', status: 'نشط' },
  'groups/g2': { name: 'فوج البراء', club_id: 'c1', level: 'رواسي', gender: 'ذكور', status: 'نشط' },
  'groups/g3': { name: 'فوج الفاروق', club_id: 'c2', level: 'بنيان', gender: 'ذكور', status: 'نشط' },
  'members/m1': { code: 'MR-A1', full_name: 'أنس', group_id: 'g1', status: 'نشط' },
  'members/m2': { code: 'MR-A2', full_name: 'بلال', group_id: 'g2', status: 'نشط' },
  'members/m3': { code: 'MR-A3', full_name: 'حمزة', group_id: 'g3', status: 'نشط' },
  'staff/s1': { name: 'عمر', role: 'مربٍّ', group_id: 'g1' },
  'staff/s2': { name: 'زيد', role: 'مساعد المربّي', group_id: 'g1' }
};

let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  FAIL ') + m); if (!c) fails++; };

async function as(br, access, fn) {
  const pg = await br.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(([seed, acc]) => {
    sessionStorage.setItem('mq-intro', '1');
    const s = JSON.parse(JSON.stringify(seed)); s['access/u1'] = acc;
    const snap = p => ({ exists: !!s[p], id: p.split('/').slice(1).join('/'), data: () => JSON.parse(JSON.stringify(s[p] || {})) });
    window.claude = { use: async n => n === 'db' ? { doc: p => ({ get: async () => snap(p), set: async v => { s[p] = JSON.parse(JSON.stringify(v)); },
      update: async v => { s[p] = { ...s[p], ...v }; }, delete: async () => { delete s[p]; } }),
      collection: c => ({ get: async () => ({ docs: Object.keys(s).filter(k => k.startsWith(c + '/')).map(snap) }) }) }
      : n === 'user' ? { me: async () => ({ name: 'مستخدم' }), isOwner: async () => false, id: async () => 'u1' } : null };
  }, [SEED, access]);
  await pg.goto(`http://localhost:${PORT()}/`);
  await pg.waitForFunction(() => typeof Murtaqa !== 'undefined' && Murtaqa.state.ready, null, { timeout: 15000 });
  const T = (code) => pg.evaluate(async (code) => { try { return { ok: true, v: await (new Function('M', 'api', 'return (async()=>{' + code + '})()'))(Murtaqa, Murtaqa.api) }; }
    catch (e) { return { ok: false, e: e.message }; } }, code);
  await fn(T, pg);
  ok(!errs.length, 'بلا أخطاء في الصفحة' + (errs.length ? ': ' + errs[0] : ''));
  await pg.close();
}

const sessOK = (g, d) => `const r = await api.post('/sessions', { group_id: '${g}', date: '${d}', session_no: 1 }); return r.id;`;

(async () => {
  const br = await chromium.launch();

  console.log('مربّي فوج سُجّل ناديه في حسابه (كما بعد ربط المقعد):');
  await as(br, { role: 'mentor', roles: ['mentor'], name: 'عمر', group_ids: ['g1'], club_id: 'c1', status: 'active' }, async (T, pg) => {
    const gs = await T(`return (await api.get('/groups')).map(g => g.id)`);
    ok(gs.ok && gs.v.join() === 'g1', 'يرى فوجه وحده لا أفواج ناديه: ' + JSON.stringify(gs.v));
    const ms = await T(`return (await api.get('/members')).map(m => m.id)`);
    ok(ms.ok && ms.v.join() === 'm1', 'يرى رواحل فوجه وحدهم');
    ok((await T(sessOK('g1', '2026-12-01'))).ok, 'يسجّل حصّة في فوجه');
    ok(!(await T(sessOK('g2', '2026-12-01'))).ok, 'لا يسجّل حصّة في فوجٍ آخر من ناديه');
    const nw = await T(`return api.post('/members', { full_name: 'جديد', group_id: 'g1' })`); ok(nw.ok, 'يضيف متربّيًا إلى فوجه');
    ok(!(await T(`return api.post('/members', { full_name: 'جديد', group_id: 'g2' })`)).ok, 'ولا يضيف إلى فوج آخر من ناديه'); ok(!(await T(`return api.del('/members/${nw.v.id}')`)).ok, 'ولا يحذف من أضافه');
    ok((await T(`return api.put('/members/m1', { full_name: 'أنس بن علي', group_id: 'g1' })`)).ok, 'يصحّح بيانات راحلة في فوجه');
    await T(`return api.put('/groups/g1', { name: 'تغيير', level: 'رسوخ', status: 'متوقف', meeting_day: 'السبت', place: 'المسجد' })`);
    const g1 = (await T(`await M.loadRefs(); return (await api.get('/groups')).find(g => g.id === 'g1')`)).v;
    ok(g1.name === 'فوج الأنصار' && g1.level === 'بنيان' && g1.status === 'نشط', 'لا يغيّر اسم الفوج ولا مستواه ولا حالته');
    ok(g1.meeting_day === 'السبت' && g1.place === 'المسجد', 'ويضبط موعد لقاء فوجه ومكانه');
    ok(!(await T(`return api.post('/staff', { name: 'س', group_id: 'g1' })`)).ok, 'لا يضيف إلى الطاقم');
    ok(!(await T(`return api.del('/staff/s1')`)).ok, 'لا يزيل مربّيًا من الطاقم');
    ok((await T(`return api.del('/staff/s2')`)).ok, 'ويزيل مساعده الذي لا حساب له');
    ok(!(await T(`return api.put('/members/m1', { full_name: 'أنس', group_id: 'g2' })`)).ok, 'لا ينقل راحلةً إلى فوجٍ آخر');
    ok(!(await T(`return api.del('/members/m1')`)).ok, 'لا يحذف راحلة');
    ok((await T(`return M.allowedViews().includes('club_monthly')`)).v === false, 'لا يرى تقرير النادي الشهري');
    ok(!(await T(`return api.get('/reports/club_monthly?club_id=c1')`)).ok, 'تقرير ناديه ممنوعٌ عليه من الخادم');
    ok(!(await T(`return api.get('/reports/club_periods?club_id=c1')`)).ok, 'وأشهر تقارير النادي كذلك');
    ok((await T(`return M.allowedViews().includes('cell')`)).v === false, 'لا يدخل الخليّة');
    await pg.evaluate(() => Murtaqa.go('group', 'g1')); await pg.waitForTimeout(600);
    ok(!!(await pg.$('#add-member')) && !!(await pg.$('#edit-meet')) && !(await pg.$('#edit-group')), 'في صفحة فوجه: زرّ إضافة متربٍّ، وموعد اللقاء ومكانه، ولا تعديل للفوج');
    await pg.evaluate(() => Murtaqa.go('members')); await pg.waitForTimeout(600);
    await pg.click('#add'); await pg.waitForSelector('.modal [name=group_id]'); ok((await pg.$$eval('.modal [name=group_id] option', o => o.map(x => x.value).join())) === 'g1', 'والنموذج لا يعرض إلّا فوجه');
    if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '/madd.png' });
  });

  console.log('مساعد المربّي:');
  await as(br, { role: 'assistant', roles: ['assistant'], name: 'زيد', group_ids: ['g1'], club_id: 'c1', status: 'active' }, async (T, pg) => {
    const id = await T(sessOK('g1', '2026-12-02'));
    ok(id.ok, 'يسجّل حصّة في فوجه');
    ok((await T(`return api.put('/sessions/${id.v}', { rows: [{ member_id: 'm1', state: 'حاضر' }] })`)).ok, 'يسجّل الحضور');
    ok(!(await T(`return api.del('/sessions/${id.v}')`)).ok, 'لا يحذف الحصّة');
    const sg = await T(`const r = await api.post('/members', { full_name: 'جديد', group_id: 'g1' }); return [r.wait, (await api.get('/members')).some(m => m.full_name === 'جديد')].join()`); ok(sg.ok && sg.v === 'true,false', 'يقترح متربّيًا ولا يدخله الفوج');
    ok(!(await T(`return api.put('/members/m1', { full_name: 'تغيير', group_id: 'g1' })`)).ok, 'لا يعدّل بيانات الرواحل');
    ok(!(await T(`return api.put('/groups/g1', { name: 'تغيير' })`)).ok, 'لا يعدّل الفوج');
    await pg.evaluate(() => Murtaqa.go('group', 'g1')); await pg.waitForTimeout(600);
    ok(!(await pg.$('#edit-group')) && /اقتراح/.test(await pg.innerText('#add-member')), 'لا يعدّل الفوج، وزرّه «اقتراح متربٍّ»');
    ok(!!(await pg.$('#new-session')), 'يظهر له زرّ تسجيل الحصّة');
  });

  console.log('متابع النادي:');
  await as(br, { role: 'club_followup', roles: ['club_followup'], name: 'متابع', club_id: 'c1', status: 'active' }, async (T, pg) => {
    const gs = await T(`return (await api.get('/groups')).map(g => g.id).sort()`);
    ok(gs.ok && gs.v.join() === 'g1,g2', 'يرى أفواج ناديه كلّها');
    ok((await T(`return api.put('/groups/g2', { name: 'فوج البراء' })`)).ok, 'يعدّل فوجًا في ناديه');
    ok((await T(`return api.post('/members', { full_name: 'جديد', group_id: 'g2' })`)).ok, 'يضيف راحلةً في ناديه');
    ok(!(await T(`return api.post('/members', { full_name: 'جديد', group_id: 'g3' })`)).ok, 'ولا يضيف في نادٍ آخر');
    ok(!(await T(`return api.put('/groups/g3', { name: 'x' })`)).ok, 'لا يعدّل فوجًا في نادٍ آخر');
    ok((await T(`return api.post('/staff', { name: 'سعد', group_id: 'g2' })`)).ok, 'يضيف إلى طاقم فوجٍ في ناديه');
    ok((await T(`return api.put('/members/m1', { full_name: 'أنس', group_id: 'g2' })`)).ok, 'ينقل راحلةً بين أفواج ناديه');
    ok((await T(`return M.allowedViews().includes('club_monthly')`)).v === true, 'يرى تقرير النادي الشهري');
    ok((await T(`return api.get('/reports/club_periods?club_id=c1')`)).ok, 'ويفتح أشهر تقارير ناديه');
    await pg.evaluate(() => Murtaqa.go('group', 'g1')); await pg.waitForTimeout(600);
    ok(!!(await pg.$('#edit-group')), 'يظهر له زرّ تعديل الفوج');
  });

  console.log('رئيس النادي:');
  await as(br, { role: 'club_manager', roles: ['club_manager'], name: 'رئيس', club_id: 'c1', status: 'active' }, async (T) => {
    ok((await T(`return api.put('/groups/g1', { name: 'فوج الأنصار' })`)).ok, 'يعدّل فوجًا في ناديه');
    ok(!(await T(`return api.put('/groups/g3', { name: 'x' })`)).ok, 'لا يتجاوز ناديه');
    ok((await T(`return api.post('/members', { full_name: 'جديد', group_id: 'g1' })`)).ok, 'يضيف راحلةً في ناديه');
    ok((await T(`return api.del('/members/m2')`)).ok, 'يحذف راحلةً في ناديه');
  });

  console.log('المتابع المركزي:');
  await as(br, { role: 'followup', roles: ['followup'], name: 'مركزي', status: 'active' }, async (T) => {
    const gs = await T(`return (await api.get('/groups')).length`);
    ok(gs.v === 3, 'يرى الأفواج كلّها');
    ok((await T(`return api.put('/groups/g3', { name: 'فوج الفاروق' })`)).ok, 'يعدّل في أيّ نادٍ');
    ok((await T(`return api.put('/members/m3', { full_name: 'حمزة', group_id: 'g1' })`)).ok, 'ينقل راحلةً بين النوادي');
  });

  await br.close(); srv.close();
  console.log(fails ? `FAIL: ${fails}` : 'كلّ شيء سليم');
  process.exit(fails ? 1 : 0);
})();
