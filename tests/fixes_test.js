// يوم اللقاء بأيّ رسم، والبحث المتسامح، والحذف الآمن، وما لا يُحسب صفرًا
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const PORT = () => srv.address().port;

const today = new Date(), iso = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const SEED = {
  'clubs/c1': { name: 'نادي الفلاح' },
  'groups/g1': { name: 'فوج الأنصار', club_id: 'c1', level: 'بنيان', gender: 'ذكور', status: 'نشط', meeting_day: 'الاربعاء', notes: 'ملاحظة' },
  'groups/g2': { name: 'فوج البراء', club_id: 'c1', level: 'بنيان', gender: 'ذكور', status: 'نشط', meeting_day: 'الجمعة والسبت' },
  'members/m1': { code: 'MR-A1', full_name: 'أنس بن علي', group_id: 'g1', status: 'نشط', phone: '0550000001' },
  'members/m2': { code: 'MR-A2', full_name: 'إسحاق فاطمي', group_id: 'g1', status: 'نشط' },
  'axes/a1': { name: 'معرفة الله', active: 1, sort_order: 1 }, 'axes/a2': { name: 'محور قديم', active: 0, sort_order: 2 },
  'sessions/s1': { group_id: 'g1', date: iso(9), session_no: 1, axis_1: 'محور قديم', material_1: 'مادّة', rows: { m1: { state: 'حاضر', ward: { fajr: [1, 1, 1, 1, 1, 1, 1].map(Boolean) } } } }
};

let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  FAIL ') + m); if (!c) fails++; };

async function as(br, access, fn) {
  const pg = await br.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(([seed, acc]) => { window.MQ_MEDIA_TRACK = true;
    sessionStorage.setItem('mq-intro', '1');
    const s = JSON.parse(JSON.stringify(seed)); s['access/u1'] = acc;
    const snap = p => ({ exists: !!s[p], id: p.split('/').slice(1).join('/'), data: () => JSON.parse(JSON.stringify(s[p] || {})) });
    window.claude = { use: async n => n === 'db' ? { doc: p => ({ get: async () => snap(p), set: async v => { s[p] = JSON.parse(JSON.stringify(v)); },
      update: async v => { s[p] = { ...s[p], ...v }; }, delete: async () => { delete s[p]; } }),
      collection: c => ({ get: async () => ({ docs: Object.keys(s).filter(k => k.startsWith(c + '/')).map(snap) }) }) }
      : n === 'user' ? { me: async () => ({ name: 'مستخدم' }), isOwner: async () => acc.owner === true, id: async () => 'u1' } : null };
  }, [SEED, access]);
  await pg.goto(`http://localhost:${PORT()}/`);
  await pg.waitForFunction(() => typeof Murtaqa !== 'undefined' && Murtaqa.state.ready, null, { timeout: 15000 });
  const T = (code) => pg.evaluate(async (code) => { try { return { ok: true, v: await (new Function('M', 'api', 'return (async()=>{' + code + '})()'))(Murtaqa, Murtaqa.api) }; }
    catch (e) { return { ok: false, e: e.message }; } }, code);
  await fn(T, pg);
  ok(!errs.length, 'بلا أخطاء في الصفحة' + (errs.length ? ': ' + errs[0] : ''));
  await pg.close();
}


(async () => {
  const br = await chromium.launch();
  console.log('إدارة المنظومة:');
  await as(br, { owner: true, role: 'admin', name: 'إدارة', status: 'active' }, async (T, pg) => {
    const go = async (v, a) => { await pg.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a]); await pg.waitForTimeout(350); };
    const foot = async (t) => { await pg.click(`.modal .foot button:text-is("${t}")`); await pg.waitForTimeout(400); };
    const title = () => pg.textContent('.modal header h3').catch(() => '');
    // يوم اللقاء
    const days = (await T(`return ['الاربعاء','يوم الاربعاء','أربعاء','الإثنين','اثنين','الجمعة ','سبت','الجمعه','كلّ أسبوع',''].map(M.dayIdx)`)).v;
    ok(JSON.stringify(days) === JSON.stringify([3, 3, 3, 1, 1, 5, 6, 5, null, null]), 'يُعرف اليوم بأيّ رسم كُتب ' + JSON.stringify(days));
    ok((await T(`return (await api.get('/agenda')).some(x => x.arg === 'g1')`)).v, '«الاربعاء» بلا همزة تظهر في المواعيد');
    await go('group', 'g1'); await pg.click('#edit-group');
    ok(await pg.$eval('.modal [name=meeting_day]', e => e.tagName === 'SELECT' && e.value) === 'الأربعاء', 'اليوم قائمة، وقيمته القديمة مصحّحة');
    await foot('حفظ');
    ok((await T(`return (await api.get('/groups/g1')).group.meeting_day`)).v === 'الأربعاء', 'وتُحفظ مصحّحة');
    await go('group', 'g2'); await pg.click('#edit-group');
    ok(await pg.$eval('.modal [name=meeting_day]', e => e.value) === 'الجمعة والسبت', 'وما لا يُعرف يبقى كما كُتب');
    await pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
    // البحث
    await go('members');
    const found = async (q) => { await pg.fill('#q', q); await pg.waitForTimeout(80); return pg.$$eval('#list tbody tr', r => r.length); };
    ok(await found('انس علي') === 1 && await found('اسحاق') === 1 && await found('فاطمى') === 1 && await found('زيد') === 0, 'البحث لا تعوقه الهمزة ولا الترتيب');
    ok((await T(`return (await api.get('/search?q=' + encodeURIComponent('انصار'))).length + (await api.get('/search?q=' + encodeURIComponent('اسحاق'))).length`)).v === 2, 'وكذلك البحث العامّ');
    // الحصص دفعات
    await T(`for (let i = 0; i < 30; i++) await M.docOf('sessions', 'x' + i).set({ group_id: 'g2', date: '2025-01-' + String(i + 1).padStart(2, '0'), rows: {} })`);
    await go('sessions');
    const vis = () => pg.$$eval('#view tbody tr, main tbody tr', r => new Set(r.filter(x => x.offsetParent !== null)).size);
    const v1 = await vis(); await pg.click('#more-ses'); await pg.waitForTimeout(100); const v2 = await vis();
    ok(v1 === 25 && v2 === 31, `الحصص الطويلة تُعرض دفعات (${v1} ثمّ ${v2})`);
    await T(`for (let i = 0; i < 30; i++) await M.docOf('sessions', 'x' + i).delete()`);
    // المحور المحذوف
    await go('session', 's1');
    ok(await pg.$eval('#sform [name=axis_1]', e => e.value) === 'محور قديم', 'المحور المحذوف باقٍ في حصّته');
    await pg.click('#save'); await pg.waitForTimeout(400);
    ok((await T(`return (await api.get('/sessions/s1')).session.axis_1`)).v === 'محور قديم', 'ولا يمحوه الحفظ');
    // جهازان على الحصّة نفسها
    await go('session', 's1');
    await T(`const { id, ...x } = (await api.get('/sessions/s1')).session; await M.docOf('sessions', 's1').set({ group_id: 'g1', date: x.date, session_no: 1, axis_1: x.axis_1, guiding_word: 'كتبها المساعد', material_1: 'مادّة', rows: { ...x.rows, m2: { state: 'متأخر', note: 'من جهاز آخر' } } })`);
    await pg.fill('#sform [name=material_2]', 'مادّة ثانية'); await pg.click('#save'); await pg.waitForTimeout(400);
    const two = (await T(`return (await api.get('/sessions/s1')).session`)).v;
    ok(two.guiding_word === 'كتبها المساعد' && two.material_2 === 'مادّة ثانية' && two.rows.m2.note === 'من جهاز آخر' && two.rows.m1.state === 'حاضر' && !!two.rows.m1.ward, 'حفظان من جهازين لا يمحو أحدهما الآخر ' + JSON.stringify(two));
    await pg.click('.att-row[data-m=m1] label:has-text("متأخر")'); await pg.click('#save'); await pg.waitForTimeout(400);
    const th = (await T(`return (await api.get('/sessions/s1')).session.rows`)).v;
    ok(th.m1.state === 'متأخر' && !!th.m1.ward && th.m2.state === 'متأخر', 'وتغيير الحضور لا يُسقط الوِرد');
    // الشهر التربويّ
    ok(JSON.stringify((await T(`return ['الشهر الاول','شهر 1','الأوّل','الشهر الثانى','رمضان',''].map(x => M.fixMonth(x))`)).v) === JSON.stringify(['الشهر الأول', 'الشهر الأول', 'الشهر الأول', 'الشهر الثاني', 'رمضان', '']), 'اسم الشهر واحد مهما اختلف رسمه');
    await T(`for (let i = 1; i < 7; i++) await M.docOf('sessions', 'z' + i).set({ group_id: 'g2', date: '2026-01-0' + i, month_label: 'الشهر الأوّل', session_no: i, rows: {} })`);
    await pg.evaluate(() => Murtaqa.newSession('g2')); await pg.waitForTimeout(300);
    ok(await pg.$eval('.modal [name=month_label]', e => e.value) === 'الشهر الثاني' && await pg.$eval('.modal [name=session_no]', e => e.value) === '1', 'بعد الحصّة السادسة يُقترح الشهر التالي');
    await pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
    // الجاهزيّة
    await go('ready', 'c1');
    const rd = await pg.textContent('#view').catch(() => pg.textContent('main'));
    ok(/لم يُسنَد بعد/.test(rd) && /الأربعاء/.test(rd) && /اختر يومًا واحدًا/.test(rd) && /اكتمل \d+ من \d+/.test(rd), 'صفحة الجاهزيّة تبيّن ما بقي');
    await go('clubs'); ok(/٪|مكتملة/.test(await pg.textContent('[data-rc=c1]')), 'ونسبتها في بطاقة النادي');
    await T(`for (let i = 1; i < 7; i++) await M.docOf('sessions', 'z' + i).delete()`);
    // بند لا يخصّ المستوى
    ok((await T(`const w = (await api.get('/reports/overview')).ward.map(x => x.label), all = M.state.ward.filter(x => x.levels && !x.levels.includes('بنيان')).map(x => x.label); return all.length > 0 && all.every(l => !w.includes(l)) && w.length > 0`)).v, 'بند لا يخصّ مستوى الفوج لا يظهر صفرًا');
    // الحذف
    ok(!(await T(`return api.del('/members/m1')`)).ok, 'من له حضور لا يُحذف');
    await go('members'); await pg.click('[data-ed=m1]'); await foot('حذف');
    ok((await title()).startsWith('لا يُحذف'), 'وتبيّن النافذة السبب');
    await foot('اجعله منقطعًا');
    const m1 = (await T(`return (await api.get('/members/m1')).member`)).v;
    ok(m1.status === 'منقطع' && m1.phone === '0550000001', 'وتُغيَّر حالته ولا تضيع بياناته');
    ok(!(await T(`return api.del('/groups/g1')`)).ok, 'الفوج العامر لا يُحذف');
    await go('group', 'g1'); await pg.click('#edit-group'); await foot('حذف الفوج');
    ok((await title()).startsWith('لا يُحذف'), 'وتُعرض سجلّاته');
    await foot('إيقاف الفوج');
    const g1 = (await T(`return (await api.get('/groups/g1')).group`)).v;
    ok(g1.status === 'متوقف' && g1.notes === 'ملاحظة' && g1.meeting_day === 'الأربعاء', 'ويُوقف مع بقاء بياناته');
    ok(!(await T(`return api.del('/members/m2')`)).ok, 'ومن سُجّل غائبًا كذلك');
    await T(`await api.post('/members', { full_name: 'أُضيف خطأً', group_id: 'g2' })`);
    const mx = (await T(`return (await api.get('/members')).find(m => m.full_name === 'أُضيف خطأً').id`)).v;
    await go('members'); await pg.click(`[data-view="${mx}"]`); await pg.waitForTimeout(300); await pg.click('#mp-edit'); await foot('حذف');
    ok((await title()).startsWith('حذف المتربّي'), 'يُفتح التعديل والحذف من الملفّ');
    await foot('حذف');
    ok(!(await T(`return api.get('/members/${mx}')`)).ok, 'المضاف خطأً يُحذف');
    await go('group', 'g2'); await pg.click('#edit-group'); await foot('حذف الفوج');
    await pg.fill('.modal [name=sure]', 'غيره'); await foot('حذف نهائيًّا');
    ok((await T(`return api.get('/groups/g2')`)).ok, 'لا يُحذف الفوج باسم غير مطابق');
    await pg.fill('.modal [name=sure]', 'فوج البراء'); await foot('حذف نهائيًّا');
    ok(!(await T(`return api.get('/groups/g2')`)).ok, 'والفوج الفارغ يُحذف بعد كتابة اسمه');
  });
  console.log('المربّي:');
  await as(br, { role: 'mentor', roles: ['mentor'], name: 'مربٍّ', club_id: 'c1', group_ids: ['g1'], status: 'active' }, async (T, pg) => {
    ok(!(await T(`return api.get('/members/m2/usage')`)).ok && !(await T(`return api.del('/members/m2')`)).ok, 'لا يحذف متربّيًا');
    await pg.evaluate(() => Murtaqa.go('members')); await pg.waitForTimeout(350); await pg.click('[data-ed=m2]');
    ok(!(await pg.$('.modal .foot .btn-danger')), 'ولا يظهر له زرّ الحذف');
  });
  console.log('فحص ما يُكتب:');
  await as(br, { role: 'admin', roles: ['admin'], name: 'المدير', status: 'active' }, async (T, pg) => {
    const g = { name: 'فوج البراء', club_id: 'c1', level: 'بنيان', gender: 'ذكور', status: 'نشط' };
    for (const t of ['99:99', '15:66', '24:00', 'abc', '-5:00', '7:5:3']) ok(!(await T(`return api.put('/groups/g2', ${JSON.stringify({ ...g, meeting_time: t })})`)).ok, 'توقيت مرفوض: ' + t);
    for (const [t, w] of [['16:00', '16:00'], ['٩:٣٠', '09:30'], ['17', '17:00'], ['بعد المغرب', 'بعد المغرب'], ['عبد المغرب', 'بعد المغرب'], ['بعد المغرب بـ15 دقيقة', 'بعد المغرب بـ15 دقيقة'], ['09:00-12:00', '09:00 – 12:00'], ['16:30 بعد العصر', '16:30 بعد العصر']]) {
      const r = await T(`await api.put('/groups/g2', ${JSON.stringify({ ...g, meeting_time: t })}); return (await api.get('/groups/g2')).group.meeting_time`); ok(r.v === w, `توقيت مقبول: ${t} ← ${r.v}`); }
    ok(!(await T(`return api.put('/groups/g2', ${JSON.stringify({ ...g, meeting_day: 'الفلافاء' })})`)).ok, 'يوم مرفوض: الفلافاء');
    ok((await T(`await api.put('/groups/g2', ${JSON.stringify({ ...g, meeting_day: 'الاربعاء' })}); return (await api.get('/groups/g2')).group.meeting_day`)).v === 'الأربعاء', 'اليوم يُكتب برسمه الصحيح');
    for (const p of ['abc', '055', '055000000a']) ok(!(await T(`return api.post('/members', { full_name: 'س', group_id: 'g1', phone: '${p}' })`)).ok, 'هاتف مرفوض: ' + p);
    const m = await T(`const r = await api.post('/members', { full_name: 'بلا حصص', group_id: 'g2', phone: '٠٥٥٠ ١٢ ٣٤ ٥٦', guardian_phone: '0550123456/+213661223344' }); return (await api.get('/members/' + r.id)).member`);
    ok(m.v?.phone === '0550123456' && m.v.guardian_phone === '0550123456 / +213661223344', 'هاتف مقبول برسوم مختلفة ' + (m.v?.guardian_phone || JSON.stringify(m)));
    ok(!(await T(`return api.put('/sessions/s1', { duration_min: '-5' })`)).ok && !(await T(`return api.put('/sessions/s1', { duration_min: 9000 })`)).ok && (await T(`return api.put('/sessions/s1', { duration_min: 90 })`)).ok, 'مدّة الحصّة: من دقيقة إلى 600');
    ok(!(await T(`return api.post('/circles', { name: 'حلقة النور', club_id: 'c1', day: 'الفلافاء' })`)).ok && !(await T(`return api.post('/circles', { name: 'حلقة النور', club_id: 'c1', time: '15:66' })`)).ok && (await T(`return api.post('/circles', { name: 'حلقة النور', club_id: 'c1', day: 'الأحد والأربعاء', time: '18:30' })`)).ok, 'الحلقة: أيّامها وتوقيتها');
    // متربٍّ بلا حصص، والفوج المتوقّف
    await pg.evaluate(() => Murtaqa.go('members')); await pg.waitForTimeout(400); await pg.click(`[data-view="${m.v.id}"]`); await pg.waitForTimeout(400);
    const card = await pg.innerText('.modal'); ok(/لم تُسجَّل له حصّة بعد/.test(card) && !/0٪/.test(card) && !!(await pg.$('#mp-del')), 'ملفّ بلا حصص: لا صفر، وزرّ الحذف ظاهر');
    const ov0 = (await T(`return api.get('/reports/overview')`)).v;
    await T(`await api.put('/groups/g2', ${JSON.stringify({ ...g, status: 'متوقف' })}); await Murtaqa.loadRefs()`); const ov = (await T(`return api.get('/reports/overview')`)).v;
    ok(ov.totals.groups === ov0.totals.groups - 1 && ov.totals.off === 1 && ov.totals.members === ov0.totals.members - 1 && ov.totals.marks === ov0.totals.marks, 'الفوج المتوقّف خارج العدد، وحضوره القديم محفوظ');
    await pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; Murtaqa.go('dashboard'); }); await pg.waitForTimeout(500); ok(/وفوج متوقّف/.test(await pg.innerText('#view')), 'ويُذكر بجانب العدد');
    await pg.evaluate(() => Murtaqa.go('group', 'g2')); await pg.waitForTimeout(500); ok(!!(await pg.$('#drop-group')), 'زرّ حذف الفوج ظاهر في صفحته');
    await pg.evaluate(() => Murtaqa.go('reports')); await pg.waitForTimeout(500); ok(!(await pg.isVisible('#from')), 'التاريخان لا يظهران إلّا لمدّة أخرى'); await pg.selectOption('[name=rng]', 'own'); await pg.fill('#from', '2026-12-20'); await pg.fill('#to', '2026-12-01'); await pg.click('#apply'); await pg.waitForTimeout(200);
    ok(/بعد تاريخ/.test(await pg.innerText('body')), 'مدّة مقلوبة تُنبَّه');
    await pg.setViewportSize({ width: 390, height: 844 }); await pg.click('#tabbar [data-k=inbox]'); await pg.waitForTimeout(400);
    ok(await pg.evaluate(() => [...document.querySelectorAll('#tabbar [aria-current=page]')].map(b => b.dataset.k).join() === 'inbox' && document.querySelectorAll('#tabbar .active').length === 1), 'التحديد السفليّ على «مهامّي»');
  });
  console.log('السجلّ والتواريخ والأسماء:');
  await as(br, { role: 'admin', roles: ['admin'], name: 'المدير', status: 'active' }, async (T, pg) => {
    const no = async (code, m) => { const r = await T(code); ok(!r.ok, m + ' ← ' + (r.e || 'قُبل!')); }, yes = async (code, m) => { const r = await T(code); ok(r.ok, m + (r.e ? ' ← ' + r.e : '')); return r.v; };
    const go = async (v, a) => { await pg.evaluate(([v, a]) => { document.querySelector('#modal-root').innerHTML = ''; return Murtaqa.go(v, a); }, [v, a]); await pg.waitForTimeout(150); };
    for (const d of ['2026-13-45', '2025-02-30', '2099-01-01', '1900-01-01']) await no(`return api.post('/sessions', { group_id: 'g1', date: '${d}' })`, 'حصّة مرفوضة: ' + d);
    await no(`return api.post('/sessions', { group_id: 'g1', date: M.today(), session_no: -3 })`, 'رقم حصّة سالب');
    // من انقطع أو انتقل يبقى في حصصه
    await T(`const m = (await api.get('/members/m1')).member; await api.put('/members/m1', { ...m, status: 'منقطع' })`);
    let r1 = await yes(`return (await api.get('/sessions/s1')).rows.find(r => r.member_id === 'm1')`, 'حصّة المنقطع'); ok(r1?.state === 'حاضر' && r1.gone === 'منقطع', 'المنقطع يبقى في حصّته القديمة');
    await go('session', 's1'); ok(/أنس بن علي\s*منقطع/.test(await pg.innerText('#att')), 'وتُكتب حاله بجانب اسمه');
    await pg.click('#att label:text-is("غائب") >> nth=0'); await pg.click('#all-present'); ok(await pg.$eval('[name=st_m2][value="حاضر"]', e => e.checked), '«الجميع حاضرون» للحاليّين');
    await pg.click('#save'); await pg.waitForTimeout(400);
    await T(`const m = (await api.get('/members/m1')).member; await api.put('/members/m1', { ...m, status: 'نشط', group_id: 'g2' })`);
    ok((await T(`return (await api.get('/sessions/s1')).rows.find(r => r.member_id === 'm1')?.gone`)).v === 'انتقل إلى فوج آخر', 'ومن نُقل كذلك');
    ok(!(await T(`const r = await api.post('/sessions', { group_id: 'g1', date: M.daysAgo(1) }); return (await api.get('/sessions/' + r.id)).rows.some(x => x.member_id === 'm1')`)).v, 'ولا يظهر في حصّة جديدة لفوجه السابق');
    await T(`const m = (await api.get('/members/m1')).member; await api.put('/members/m1', { ...m, group_id: 'g1' })`);
    // تصحيح التاريخ
    await go('session', 's1'); await pg.click('#fix-date'); await pg.fill('.modal [name=date]', iso(8)); await pg.click('.modal .foot button:text-is("حفظ التاريخ")'); await pg.waitForTimeout(400);
    r1 = (await T(`return api.get('/sessions/s1')`)).v; ok(r1.session.date === iso(8) && r1.rows.find(r => r.member_id === 'm1').state && r1.session.material_1 === 'مادّة', 'صُحّح التاريخ وبقي الحضور والمضمون');
    await no(`return api.put('/sessions/s1', { date: M.daysAgo(1) })`, 'لا يُصحَّح إلى يوم فيه حصّة'); await no(`return api.put('/sessions/s1', { date: M.daysAgo(-3) })`, 'ولا إلى يوم لم يأتِ');
    // التاريخ القديم يُسأل عنه
    await pg.evaluate(() => Murtaqa.newSession('g1')); await pg.waitForTimeout(200); await pg.fill('.modal [name=date]', iso(100)); await pg.click('.modal .foot button >> nth=0'); await pg.waitForSelector('[data-n]');
    await pg.click('[data-n]'); await pg.waitForTimeout(150); ok(!(await T(`return (await api.get('/sessions')).some(s => s.date === '${iso(100)}')`)).v && !!(await pg.$('.modal [name=date]')), 'تاريخ قديم: يُسأل، والتراجع لا يُنشئ');
    // المتوقّف
    await T(`const g = (await api.get('/groups/g2')).group; await api.put('/groups/g2', { ...g, status: 'متوقف' }); await M.loadRefs()`);
    await no(`return api.post('/sessions', { group_id: 'g2', date: M.today() })`, 'لا حصّة لفوج متوقّف'); await no(`return api.post('/members', { full_name: 'زيد عمر', group_id: 'g2' })`, 'ولا متربّي');
    await no(`const m = (await api.get('/members/m1')).member; return api.put('/members/m1', { ...m, group_id: 'g2' })`, 'ولا نقل إليه');
    await pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; Murtaqa.newSession(); }); await pg.waitForTimeout(200); ok(!/البراء/.test(await pg.innerText('.modal [name=group_id]')), 'ولا يظهر في قائمة «حصّة جديدة»');
    await go('group', 'g2'); ok(!(await pg.$('#new-session')), 'ولا زرّ حصّة في صفحته');
    // الأسماء والميلاد والتكرار
    for (const n of ['12345', '.', '😀', 'أنس 2']) await no(`return api.post('/members', { full_name: '${n}', group_id: 'g1' })`, 'اسم مرفوض: ' + n);
    for (const b of ['2030-01-01', '1800-01-01', 'abc']) await no(`return api.post('/members', { full_name: 'زيد عمر', group_id: 'g1', birth_date: '${b}' })`, 'ميلاد مرفوض: ' + b);
    await yes(`return api.post('/members', { full_name: 'زيد عمر', group_id: 'g1', birth_date: '2010-05-05' })`, 'ميلاد معقول');
    await no(`return api.post('/members', { full_name: 'أنَس ابن علي', group_id: 'g1' })`, 'الاسم نفسه يُنبَّه إليه'); await yes(`return api.post('/members', { full_name: 'أنس بن علي', group_id: 'g1', same_ok: 1 })`, 'ويُضاف إن كان شخصًا آخر');
    await no(`return api.post('/clubs', { name: 'الفلاح' })`, 'نادٍ مكرّر'); await no(`return api.post('/groups', { name: 'الأنصار', club_id: 'c1', level: 'بنيان' })`, 'فوج مكرّر'); await no(`return api.post('/axes', { name: 'معرفة الله' })`, 'محور مكرّر');
    await yes(`const g = (await api.get('/groups/g1')).group; return api.put('/groups/g1', { ...g, notes: 'س' })`, 'وتعديل الفوج نفسه لا يُمنع');
    await no(`return api.post('/tasks', { member_id: 'm1', due: '2001-01-01', assignee_name: 'س' })`, 'مهمّة موعدها مضى'); await yes(`return api.post('/tasks', { member_id: 'm1', due: M.today(), assignee_name: 'س' })`, 'ومهمّة اليوم مقبولة');
    // زرّ الرجوع والتحديث
    const at = () => pg.evaluate(() => Murtaqa.state.view + ':' + (Murtaqa.state.arg || '')), back = async () => { await pg.goBack(); await pg.waitForTimeout(250); };
    await go('hub'); await go('members'); await go('group', 'g1'); await go('session', 's1');
    await back(); ok(await at() === 'group:g1', 'الرجوع من الحصّة إلى الفوج'); await back(); ok(await at() === 'members:', 'ثمّ إلى المتربّين');
    await pg.click('[data-view]'); await pg.waitForTimeout(300); await back(); ok(!(await pg.$('.modal')) && await at() === 'members:', 'ونافذة مفتوحة: يغلقها الرجوع وتبقى الصفحة');
    await pg.click('[data-view]'); await pg.waitForTimeout(300); await pg.click('.modal [data-x]'); await back(); ok(await at() === 'hub:', 'ونافذة أُغلقت لا تستهلك ضغطة رجوع');
    await go('members'); await pg.click('#add'); await pg.waitForTimeout(150); await pg.fill('.modal [name=full_name]', 'كلام'); await back(); ok(!!(await pg.$('[data-y]')) && !!(await pg.$('.modal [name=full_name]')), 'وما كُتب ولم يُحفظ يُسأل عنه'); await pg.click('[data-y]'); await pg.waitForTimeout(150);
    await go('session', 's1'); await pg.click('#att label:text-is("متأخر") >> nth=0'); await back(); ok(!!(await pg.$('#leave-ask')), 'وحصّة لم تُحفظ يُسأل عنها'); await pg.click('#leave-ask [data-l]'); await pg.waitForTimeout(400); ok(await at() === 'members:', 'ثمّ يعود إلى ما قبلها ← ' + await at());
    await go('group', 'g1'); await pg.reload(); await pg.waitForFunction(() => typeof Murtaqa !== 'undefined' && Murtaqa.state.ready); await pg.waitForTimeout(400); ok(await at() === 'group:g1', 'التحديث يبقى في الصفحة نفسها ← ' + await at());
    await back(); ok(await at() === 'members:', 'والرجوع بعده يعمل ← ' + await at());
  });
  console.log('الحلقات والنزول والاجتماعات والأنشطة والمداومة:');
  await as(br, { role: 'admin', roles: ['admin'], name: 'المدير', status: 'active' }, async (T, pg) => {
    const no = async (code, m, re) => { const r = await T(code); ok(!r.ok && (!re || re.test(r.e)), m + ' ← ' + (r.e || 'قُبل!')); }, yes = async (code, m) => { const r = await T(code); ok(r.ok, m + (r.e ? ' ← ' + r.e : '')); return r.v; };
    const go = async (v, a) => { await pg.evaluate(([v, a]) => { document.querySelector('#modal-root').innerHTML = ''; return Murtaqa.go(v, a); }, [v, a]); await pg.waitForTimeout(250); };
    await T(`const s = (c, d) => M.docOf(c, d.id).set(Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'id')));
      await s('circles', { id: 'k1', name: 'حلقة الفجر', club_id: 'c1', riwaya: 'ورش', status: 'نشطة' }); await s('circles', { id: 'k2', name: 'حلقة العصر', club_id: 'c1', riwaya: 'حفص', status: 'نشطة' }); await s('circles', { id: 'k3', name: 'حلقة قديمة', club_id: 'c1', riwaya: 'ورش', status: 'متوقّفة' });
      await s('students', { id: 't1', full_name: 'سالم بن عمر', circle_id: 'k1', status: 'نشط' }); await s('students', { id: 't2', full_name: 'هاني سعيد', circle_id: 'k1', status: 'نشط' });
      await s('circle_sessions', { id: 'z1', circle_id: 'k1', date: M.daysAgo(5), rows: { t1: { state: 'حاضر', hifz: [2, 1, 2, 285], grade: 'ممتاز', note: 'سرّ المعلّم' }, t2: { state: 'حاضر', hifz: [114, 1, 112, 4], grade: 'ممتاز' } } }); await s('circle_sessions', { id: 'z2', circle_id: 'k1', date: M.daysAgo(2), rows: {} })`);
    const st = async (id) => (await T(`return api.get('/zad/student/${id}')`)).v;
    // محفوظ الطالب ينتقل معه، ولو إلى حلقة برواية أخرى
    const b0 = await st('t1'); await yes(`const s = await M.oneOf('students', 't1'); await api.put('/students/t1', { ...s, circle_id: 'k2' })`, 'نقل الطالب إلى حلقة أخرى');
    const b1 = await st('t1'); ok(b1.summary.quarters === b0.summary.quarters && b1.summary.quarters > 15 && b1.surahs[0].got === 286 && b1.surahs[0].n === 286 && b1.history.length === 1 && b1.summary.present === 1, 'انتقل محفوظه وحضوره: ' + b0.summary.text + ' ← ' + b1.summary.text);
    ok(/سورة البقرة كاملة/.test(b1.history[0].hifz), 'وسجلّه كما كُتب: ' + b1.history[0].hifz);
    const past = (await T(`return (await M.oneOf('students', 't1')).past`)).v; ok(past.length === 1 && past[0].rw === 'ورش' && !JSON.stringify(past).includes('سرّ'), 'ونسخته في بطاقته، بلا ملاحظة معلّمه السابق');
    ok((await T(`await M.docOf('circle_sessions', 'zx').set((({ id, ...x }) => x)(await M.oneOf('circle_sessions', 'z1'))); await M.docOf('circle_sessions', 'z1').delete(); await M.docOf('circle_sessions', 'zx').delete(); return (await api.get('/zad/student/t1')).summary.quarters`)).v === b0.summary.quarters, 'ومن لا يرى جلسات حلقته الأولى يرى محفوظه');
    await no(`return api.del('/students/t1')`, 'ولا يُحذف وله سجلّ سابق'); await yes(`const s = await M.oneOf('students', 't1'); await api.put('/students/t1', { ...s, circle_id: 'k1' })`, 'والعودة إلى الأولى'); ok((await st('t1')).summary.text === b0.summary.text, 'بلا نقص ولا تكرار');
    await T(`await M.docOf('circle_sessions', 'z1').set({ circle_id: 'k1', date: M.daysAgo(5), rows: { t1: { state: 'حاضر', hifz: [2, 1, 2, 285], grade: 'ممتاز' }, t2: { state: 'حاضر', hifz: [114, 1, 112, 4], grade: 'ممتاز' } } }); const s = await M.oneOf('students', 't1'); await api.put('/students/t1', { ...s, circle_id: 'k2' })`);
    await go('zad_session', 'z1'); ok(/سالم بن عمر\s*نُقل إلى حلقة أخرى/.test(await pg.innerText('#view')), 'ويبقى اسمه في جلسته القديمة');
    // من الناس إلى الإخلاص: ثلاث سور كاملة
    ok((await st('t2')).surahs.filter(x => x.got === x.n).map(x => x.s).join() === '112,113,114', 'حفظ من الناس إلى الإخلاص: ثلاث سور كاملة ← ' + JSON.stringify((await st('t2')).surahs));
    const put = (r) => `return api.put('/zad/session/z2', { rows: [{ student_id: 't2', name: 'هاني', ${r} }] })`;
    await no(put(`state: 'غائب', rev: [2, 1, 2, 20]`), 'مراجعة لغائب', /غائب/); await no(put(`state: 'حاضر', hifz: [2, 20, 2, 1]`), 'نطاق مقلوب', /مقلوب/); await yes(put(`state: 'حاضر', hifz: [114, 1, 113, 5], rev: [2, 1, 2, 20]`), 'والصاعد في السور القصار مقبول');
    // المتوقّفة والمكرّر
    await no(`return api.post('/circle_sessions', { circle_id: 'k3', date: M.today() })`, 'جلسة لحلقة متوقّفة', /متوقّفة/); await no(`return api.post('/students', { circle_id: 'k3', full_name: 'زيد عمر' })`, 'طالب في حلقة متوقّفة', /متوقّفة/); await no(`const s = await M.oneOf('students', 't2'); return api.put('/students/t2', { ...s, circle_id: 'k3' })`, 'ونقل إليها', /متوقّفة/);
    await no(`return api.post('/circles', { name: 'الفجر', club_id: 'c1' })`, 'حلقة مكرّرة'); await no(`return api.post('/students', { circle_id: 'k1', full_name: 'هاني سعيد' })`, 'طالب مكرّر'); await no(`return api.post('/students', { circle_id: 'k2', full_name: 'هاني سعيد' })`, 'وطالب في حلقة أخرى', /غيّر حلقته/); await yes(`return api.post('/students', { circle_id: 'k2', full_name: 'هاني سعيد', same_ok: 1 })`, 'ويُقبل إن كان غيره');
    await yes(`const s = await M.oneOf('students', 't2'); await api.put('/students/t2', { ...s, notes: 'س' })`, 'وتعديل الطالب نفسه لا يُمنع');
    await yes(`await api.post('/trainees', { full_name: 'زيد عمر', club_id: 'c1', cohort: 'فوج السبت' })`, 'متكوّن'); await no(`return api.post('/trainees', { full_name: 'زيد عمر', club_id: 'c1', cohort: 'فوج السبت' })`, 'متكوّن مكرّر');
    ok((await T(`const a = await api.post('/lessons', { title: 'لقاء', date: M.today() }), b = await api.post('/lessons', { title: 'لقاء', date: M.today() }); return a.id === b.id && b.existed`)).v, 'ولقاء المدرسة يُفتح ولا يُكرَّر');
    await yes(`return api.post('/staff', { name: 'خالد سعيد', group_id: 'g1' })`, 'مربٍّ'); await no(`return api.post('/staff', { name: 'خالد سعيد', group_id: 'g1' })`, 'مربٍّ مكرّر');
    await go('zad'); await pg.click('[data-mt=students]'); await pg.waitForTimeout(250); await pg.click('[data-add]'); await pg.fill('.modal [name=full_name]', 'هاني سعيد'); await pg.selectOption('.modal [name=circle_id]', 'k1'); await pg.click('.modal .foot button >> nth=0'); await pg.waitForSelector('[data-n]'); await pg.click('[data-n]'); await pg.waitForTimeout(150);
    ok(await pg.inputValue('.modal [name=full_name]') === 'هاني سعيد', 'التراجع عن الاسم المكرّر يبقي النافذة');
    // المتابعات والمهامّ والنزول
    for (const d of ['2099-01-01', 'abc', '2025-02-30']) await no(`return api.post('/members/m1/followups', { content: 'س', date: '${d}' })`, 'متابعة بتاريخ ' + d);
    await no(`return api.post('/members/zz/followups', { content: 'س' })`, 'متابعة لمن لا وجود له'); await yes(`return api.post('/members/m1/followups', { content: 'س' })`, 'ومتابعة اليوم');
    await T(`await M.docOf('tasks', 'tk').set({ member_id: 'm1', group_id: 'g1', status: M.TASK_OPEN, assignee_name: 'س', created: M.daysAgo(3) })`); await no(`return api.post('/tasks/tk/close', { content: 'س', date: '2099-01-01' })`, 'إغلاق مهمّة بيوم لم يأتِ'); await yes(`return api.post('/tasks/tk/close', { content: 'س', date: M.today() })`, 'وإغلاقها اليوم');
    const V = (x) => `return api.post('/visits', { group_id: 'g1', date: M.today(), scores: Object.fromEntries(M.VISIT_SECTIONS.flatMap(s => s.items.map(i => [s.k + '.' + i.k, 3]))), ${x} })`;
    await no(V(`date: '2099-01-01'`), 'نزول لم يأتِ'); await no(V(`start: '18:00', end: '09:00'`), 'نهاية قبل البداية'); await no(V(`present: 50, enrolled: 5`), 'حاضرون أكثر من المسجّلين'); await no(V(`present: -4`), 'حضور سالب'); await yes(V(`start: '16:00', end: '17:30', present: 5, enrolled: 9`), 'ونزول صحيح');
    // الاجتماع
    const S = (c, id, d) => T(`await M.docOf('${c}', '${id}').set({ ...${JSON.stringify(d)}${d.date === 0 ? ', date: M.daysAgo(-9)' : ''} })`);
    const mt = { club_id: 'c1', kind: 'اجتماع دوري', status: 'مبرمج', agenda: [{ id: 'a', t: 'بند' }], invitees: [{ key: 'n:س', name: 'س' }], att: { 'n:س': 'حاضر' }, decisions: [] };
    await S('meetings', 'mt', { ...mt, date: 0 }); await go('meeting', 'mt'); await pg.click('[data-mheld]'); await pg.waitForTimeout(300); ok((await T(`return (await M.oneOf('meetings', 'mt')).status`)).v === 'مبرمج' && /لم يحن/.test(await pg.innerText('body')), 'اجتماع لم يأتِ لا يُسجَّل انعقاده');
    await pg.fill('[name=ag_m]', '-5'); await pg.click('[data-msave]'); await pg.waitForTimeout(250); ok(/مدّة «بند»/.test(await pg.innerText('body')), 'مدّة سالبة'); await pg.fill('[name=ag_m]', '15'); await pg.fill('[name=next_date]', '2020-01-01'); await pg.click('[data-msave]'); await pg.waitForTimeout(250); ok(/الاجتماع القادم قبل/.test(await pg.innerText('body')), 'والقادم قبل الحاليّ');
    await pg.fill('[name=next_date]', ''); await pg.click('[data-msave]'); await pg.waitForTimeout(400); ok((await T(`return (await M.oneOf('meetings', 'mt')).agenda[0].mins`)).v === 15, 'والصحيح يُحفظ');
    // النشاط
    await S('activities', 'av', { club_id: 'c1', project: 'awtad', kind: 'رحلة', title: 'رحلة', start: '2026-12-01', end: '2026-12-01', status: 'معتمد', participants: [{ k: 'x', name: 'أنس', state: 'مؤكَّد', gphone: 'قديم' }], staff: [{ name: 'عمر', role: 'مرافق' }], program: [{ day: 1, t: 'سير' }], goals: [] });
    await go('activity', 'av'); const bad = async (sel, v, re, good) => { await pg.fill(sel, v); await pg.click('[data-asave]'); await pg.waitForTimeout(200); ok(re.test(await pg.innerText('body')), `بطاقة النشاط ترفض «${v}»`); await pg.fill(sel, good); };
    await bad('[name=expected]', '-7', /العدد المتوقّع: اكتب/, '20'); await bad('[name=sf_p]', 'abc', /هاتف «عمر»/, '0550123456'); await bad('[name=pg_h]', '99:99', /برنامج «سير»/, '8'); await bad('[name=gather_time]', '25:70', /وقت الانطلاق/, '7:30');
    await pg.click('[data-asave]'); await pg.waitForTimeout(400); const av0 = (await T(`return M.oneOf('activities', 'av')`)).v; ok(!/phone/.test(JSON.stringify([av0.staff, av0.participants])) && /0550123456/.test(av0.contacts), 'الهواتف خارج القائمتين'); const av = (await T(`return M.actIn(await M.oneOf('activities', 'av'))`)).v; ok(av.expected === 20 && av.staff[0].phone === '0550123456' && av.program[0].time === '08:00' && av.gather_time === '07:30' && av.participants[0].gphone === 'قديم', 'والصحيح يُحفظ مرتّبًا، والقديم لا يمنع ← ' + JSON.stringify([av.expected, av.staff[0].phone, av.program[0].time, av.gather_time]));
    // المداومة
    await go('duty'); await pg.click('[data-dsched]'); await pg.waitForTimeout(150); const sv = async () => { await pg.click('.modal .foot button >> nth=0'); await pg.waitForTimeout(250); return pg.innerText('body'); };
    await pg.fill('[name=sf_0]', '17:00'); ok(/ونهايتها/.test(await sv()), 'فترة بلا نهاية'); await pg.fill('[name=st_0]', '09:00'); ok(/قبل بدايتها/.test(await sv()), 'فترة مقلوبة'); await pg.fill('[name=st_0]', '19:00');
    await pg.click('[data-dsadd]'); await pg.fill('[name=sf_1]', '20:00'); await pg.fill('[name=st_1]', '00:00'); await pg.click('[data-dsdel="0"]'); ok(await pg.inputValue('[name=sf_0]') === '20:00' && !(await pg.$('[name=sf_1]')), 'وحذف فترة بزرّ');
    ok(/اختر أيّام الفترة/.test(await sv()), 'وفترة بلا أيّام لا تُحفظ'); await pg.click('.modal [data-dy="0"]'); ok(!(await pg.$('.modal [data-sv]')) && await pg.isVisible('[name=sw_0]'), 'يوم واحد: مداوم واحد بلا سؤال');
    await pg.click('.modal [data-dy="2"]'); await pg.click('.modal [data-sv=each]'); ok((await pg.$$('.modal .dtm select')).length === 2 && !(await pg.$('[name=sw_0]')) && await pg.inputValue('[name=sf_0]') === '20:00', 'ولكلّ يوم مداومه باسم يومه'); process.env.SHOT && await pg.screenshot({ path: process.env.SHOT + '/duty.png' });
    await sv(); ok((await T(`return (await M.oneOf('office_cfg', 'c1')).duty.map(s => s.day + s.from + s.to).join()`)).v === 'الأحد20:0000:00,الثلاثاء20:0000:00', 'وتُحفظ الفترة لكلّ يوم'); await pg.click('[data-dsched]'); await pg.waitForTimeout(150);
    ok((await pg.$$('.modal [data-ds]')).length === 1 && (await pg.$$('.modal [data-dy].on')).length === 2, 'وتعود فترة واحدة بيومين'); await pg.click('.modal [data-dy="2"]'); await sv();
    ok((await T(`return (await M.oneOf('office_cfg', 'c1')).duty.length`)).v === 1, 'وحُفظ الجدول');
    await pg.setViewportSize({ width: 320, height: 700 }); for (const r of ['zad', 'reports', 'dashboard', 'members']) { await go(r); ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'لا تجاوز في الشاشة الضيّقة: ' + r); }
  });
  console.log('السنة والتكرار والروابط وما لم يُحفظ:');
  await as(br, { name: 'مدير', role: 'admin', roles: ['admin'], status: 'active', club_id: 'c1', modules: ['manhal', 'awtad', 'rawahil', 'sabili', 'nour', 'zad'] }, async (T, pg) => {
    const no = async (code, m) => { const r = await T(code); ok(!r.ok && !/undefined|null|not /.test(r.e), 'يُمنع: ' + m + (r.ok ? ' (قُبل)' : ' ← ' + r.e)); };
    const yes = async (code, m) => { const r = await T(code); ok(r.ok, 'يُقبل: ' + m + (r.ok ? '' : ' ← ' + r.e)); return r.v; };
    const FU = iso(-30), body = () => pg.innerText('body');
    await no(`return api.post('/media', { title: 'مادّة', club_id: 'c1', date: '2099-01-01' })`, 'مادّة سنة 2099');
    await yes(`return api.post('/media', { title: 'مادّة', club_id: 'c1', date: '${FU}' })`, 'مادّة بعد شهر');
    await no(`return api.post('/media', { title: 'مادّه', club_id: 'c1', date: '${FU}' })`, 'مادّة مكرّرة');
    await yes(`return api.post('/media', { title: 'مادّة', club_id: 'c1', date: '${iso(-23)}' })`, 'والعنوان نفسه في أسبوع آخر');
    await no(`return api.post('/lessons', { title: 'لقاء', date: '2099-01-01' })`, 'لقاء سنة 2099');
    await no(`return api.post('/centers', { season: 'صيف', club_id: 'c1', start: '${iso(-9)}', end: '${iso(-3)}' })`, 'مركز ينتهي قبل بدايته');
    await yes(`return api.post('/centers', { season: 'صيف', club_id: 'c1', start: '${iso(-3)}', end: '${iso(-9)}' })`, 'مركز صحيح');
    await no(`return api.post('/center_staff', { name: 'سعيد بن عمر' })`, 'عضو بلا مركز', /المركز مطلوب/);
    await yes(`await api.post('/centers', { season: 'صيف 2027', club_id: 'c1' }); await api.post('/center_staff', { name: 'سعيد بن عمر', center_id: (await M.rowsOf('centers'))[0].id })`, 'عضو مركز');
    await no(`const x = (await M.rowsOf('center_staff'))[0]; return api.put('/center_staff/' + x.id, { name: '', role: 'مدير', center_id: x.center_id })`, 'محو اسم العضو عند التعديل');
    await no(`return api.post('/tasks', { member_id: 'm1', assignee_name: 'سعيد', due: '2099-01-01' })`, 'مهمّة سنة 2099');
    await no(`return api.post('/groups', { name: 'فوج جديد', club_id: 'c1', level: 'بنيان', meeting_time: '##12 ' })`, 'توقيت برموز');
    await no(`const [a, b] = (await M.rowsOf('groups')).filter(g => g.club_id === 'c1'); return api.put('/groups/' + b.id, { name: a.name, level: 'بنيان' })`, 'فوج يأخذ اسم فوج آخر');
    await no(`const [a, b] = (await M.rowsOf('members')).filter(m => m.group_id === 'g1'); return api.put('/members/' + b.id, { full_name: a.full_name })`, 'متربٍّ يأخذ اسم زميله');
    await yes(`const [a, b] = (await M.rowsOf('members')).filter(m => m.group_id === 'g1'); return api.put('/members/' + b.id, { full_name: a.full_name, same_ok: 1 })`, 'والتشابه بعد التأكيد');
    await no(`return api.put('/members/m1', { join_date: '2099-01-01' })`, 'انتساب لم يأتِ');
    await no(`return api.put('/config/ward', { scale: ['جيّد', 'جيد', 'ضعيف'] })`, 'درجة مكرّرة');
    await no(`return api.post('/clubs', { name: '##12' })`, 'نادٍ باسم رموز'); await yes(`return api.post('/clubs', { name: 'نادي 5 جويلية' })`, 'ونادٍ في اسمه رقم');
    await no(`return api.put('/config/ward', { items: [] })`, 'ورد بلا بنود');
    await no(`return api.post('/backup', { app: 'murtaqa', data: null })`, 'نسخة فارغة');
    await no(`return api.put('/access/x9', { name: '##12', roles: ['mentor'], group_ids: ['g1'] })`, 'حساب باسم رموز');
    for (const [u, t] of [['javascript:alert(1)', 'رابط برمجيّ'], ['##12', 'رموز'], ['https://a b.c', 'رابط بفراغ']]) await no(`return M.fixUrl('${u}')`, t);
    ok((await T(`return M.fixUrl('t.me/nadi/5')`)).v === 'https://t.me/nadi/5', 'ورابط تلغرام المختصر يُكمَّل');
    // رابط قديم فاسد لا يُفتح
    await T(`await M.docOf('tg_posts', 'p1').set({ club_id: 'c1', title: 'منشور', kind: 'إعلان', status: 'منشور', date: '${iso(2)}', link: 'javascript:alert(1)' }); sessionStorage.setItem('mq-oclub', 'c1'); await M.go('tg')`);
    ok(!(await pg.$('#view a[href^="javascript"]')) && /منشور/.test(await body()), 'رابط فاسد محفوظ لا يصير زرًّا');
    const press = async () => { await pg.click('.modal .foot button >> nth=0'); await pg.waitForTimeout(200); };
    await T(`await M.go('meetings')`); await pg.click('[data-mnew]'); await pg.fill('.modal [name=date]', '2099-01-01'); await press();
    ok(/بعيد \(2099\)/.test(await body()), 'اجتماع سنة 2099 يُمنع');
    await pg.fill('.modal [name=date]', FU); await press();
    await T(`await M.go('meetings')`); await pg.click('[data-mnew]'); await pg.fill('.modal [name=date]', FU); await press();
    ok(/مسجَّل من قبل/.test(await body()) && (await T(`return (await M.rowsOf('meetings')).length`)).v === 1, 'واجتماع مكرّر يُمنع');
    await T(`document.querySelector('#modal-root').innerHTML = ''; await M.go('hub')`); await pg.waitForTimeout(200);
    // التحضير: ضغطتان وما لم يُحفظ والآية الخطأ
    await T(`await M.go('prep', 'new')`); await pg.fill('#pp-title', 'الصدق'); await pg.click('#pp-evadd');
    await pg.selectOption('[name=es]', '1'); await pg.fill('[name=ea]', '99'); await pg.click('#pp-save'); await pg.waitForTimeout(200);
    ok(/سورة الفاتحة 7/.test(await body()) && !(await T(`return (await M.rowsOf('preps')).length`)).v, 'آية خارج السورة تُنبَّه');
    await pg.click('#view [data-go=library]'); await pg.waitForTimeout(150); ok(await pg.$('#leave-ask'), 'الخروج من تحضير لم يُحفظ يُسأل عنه');
    await pg.click('#leave-ask [data-b]'); await pg.fill('[name=ea]', '5');
    await pg.evaluate(() => { const b = document.querySelector('#pp-save'); b.click(); b.click(); }); await pg.waitForTimeout(500);
    ok((await T(`return (await M.rowsOf('preps')).length`)).v === 1, 'وضغطتان تحفظان بطاقة واحدة');
    // التقرير الشهريّ: تغيير الشهر لا يُضيع التقييم
    await T(`await M.go('monthly', 'g1')`);
    const f = await pg.$('#mnote textarea'), nm = f && await f.getAttribute('name');
    if (f) { await f.fill('نصّ لم يُحفظ'); await pg.evaluate(() => document.querySelector('#period').dispatchEvent(new Event('change'))); await pg.waitForTimeout(150); }
    ok(await pg.$('#leave-ask'), 'وتغيير الشهر يُسأل عمّا كُتب');
    await pg.click('#leave-ask [data-s]'); await pg.waitForTimeout(400);
    ok((await T(`return (await M.rowsOf('monthly_notes'))[0]?.['${nm}']`)).v === 'نصّ لم يُحفظ', 'ويُحفظ حين يختار الحفظ');
    await T(`await M.go('ceval')`); await pg.fill('[name=strengths]', 'قوّة'); await pg.click('[data-cq] >> nth=1'); await pg.waitForTimeout(150);
    ok(await pg.$('#leave-ask'), 'وتقييم النادي كذلك'); await pg.click('#leave-ask [data-l]');
  });
  console.log('نسبة المحفوظ والشاشة الصغيرة:');
  await as(br, { name: 'مدير', role: 'admin', roles: ['admin'], status: 'active', modules: ['manhal', 'zad'] }, async (T, pg) => {
    const r = await T(`await M.docOf('circles', 'kz').set({ name: 'حلقة النور', club_id: 'c1', riwaya: 'ورش', status: 'نشطة' }); await M.docOf('students', 'sz').set({ full_name: 'سالم النوري', circle_id: 'kz', status: 'نشط' });
      await M.docOf('circle_sessions', 'zz').set({ circle_id: 'kz', date: '${iso(3)}', rows: { sz: { state: 'حاضر', hifz: [112, 2, 112, 2], grade: 'ممتاز' } } }); return (await api.get('/zad/student/sz')).summary`);
    ok(r.ok && r.v.pct > 0 && r.v.pct < 1 && r.v.strip[59] === 1, 'من حفظ آية لا يُكتب له 0٪ ' + JSON.stringify(r.v?.pct ?? r.e)); ok(/: الآية 2$/.test(r.v?.last_hifz || ''), 'والآية الواحدة: «الآية 2» ' + r.v?.last_hifz);
    await pg.setViewportSize({ width: 390, height: 844 }); await T(`await M.go('session', 's1')`); await pg.waitForTimeout(200);
    ok(await pg.$('#tabbar [data-k=sessions].active'), 'صفحة الحصّة تُعلّم «الحصص» في الشريط');
    const n = await T(`let k = 0; M.route('hub', async (v) => { v.innerHTML = '<button id="dbl">حفظ</button>'; document.querySelector('#dbl').onclick = async () => { k++; await new Promise(r => setTimeout(r, 120)); }; }); await M.go('hub'); const b = document.querySelector('#dbl'); b.click(); b.click(); b.click(); return k`);
    ok(n.v === 1, 'ثلاث ضغطات تُنفَّذ مرّة ' + JSON.stringify(n));
  });
  for (const [r, k] of [['activities', 'activities'], ['media', 'tg'], ['duty', 'duty'], ['secretary', 'creports'], ['training', 'rawahil'], ['sabili_lead', 'sabili']])
    await as(br, { name: 'عضو', role: r, roles: [r], status: 'active', club_id: 'c1', modules: ['rawahil', 'sabili', 'awtad'] }, async (T, pg) => { await pg.setViewportSize({ width: 360, height: 780 });
      const tabs = await pg.$$eval('#tabbar button', b => b.map(x => x.dataset.k || 'more')); ok(tabs.includes(k) && tabs.length <= 6, 'عمل «' + r + '» في الشريط السفليّ: ' + tabs.join('،')); });
  await br.close(); srv.close();
  console.log(fails ? `FAIL ${fails}` : 'ERRORS: none'); process.exit(fails ? 1 : 0);
})();
