// اختبار الزاد: متابع النادي ← رئيس النادي ← المتابع المركزي، بصفحة واحدة تتبدّل صفتها
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8767);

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
  const names = { owner: 'المدير', officer: 'المتابع ياسين', head: 'الرئيس كريم', central: 'المركزي حمزة', mentor: 'المربّي سالم', head2: 'رئيس آخر' };
  const user = { me: async () => ({ name: names[role] }), isOwner: async () => role === 'owner', id: async () => role };
  const dl = { save: async (o) => { window.__saved.push(o); } };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? dl : null };
})();`;


(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1200, height: 900 } });
  const errors = [];
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx.addInitScript(MOCK);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message));
  pg.on('console', m => m.type() === 'error' && errors.push('CONSOLE ' + m.text()));
  const M = (fn, ...a) => pg.evaluate(fn, ...a);
  const shot = async (n, full = true) => { await pg.waitForTimeout(500); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: full }); };
  const check = (c, msg) => { if (!c) errors.push('FAIL ' + msg); else console.log('ok', msg); };
  await pg.goto('http://localhost:8767/'); await pg.waitForSelector('#app:not(.hidden)');
  const ids = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'حي 19 مارس' }); await Murtaqa.loadRefs();
    const club = Murtaqa.state.clubs[0].id;
    await api.post('/groups', { name: 'فوج الأنصار', club_id: club, level: 'بنيان' }); await Murtaqa.loadRefs();
    const g1 = Murtaqa.state.groups[0].id;
    await api.post('/members', { full_name: 'أحمد بن علي', group_id: g1 });
    const mem = (await api.get('/members'))[0].id;
    await api.post('/circles', { name: 'حلقة ابن كثير', club_id: club, teacher: 'الشيخ عمر', riwaya: 'ورش', status: 'نشطة', day: 'السبت والثلاثاء' });
    await api.post('/circles', { name: 'حلقة حفص', club_id: club, riwaya: 'حفص', status: 'نشطة' });
    const cl = await api.get('/circles'); const c = cl.find(x => x.name === 'حلقة ابن كثير'), c2 = cl.find(x => x.name === 'حلقة حفص');
    for (const n of ['أحمد بن علي', 'يوسف', 'إلياس']) await api.post('/students', { full_name: n, circle_id: c.id, status: 'نشط' });
    const sts = await api.get('/students');
    const A = sts.find(s => s.full_name === 'أحمد بن علي').id, Y = sts.find(s => s.full_name === 'يوسف').id, I = sts.find(s => s.full_name === 'إلياس').id;
    return { club, g1, mem, c: c.id, c2: c2.id, A, Y, I };
  });
  console.log('seeded', ids);
  // جلسات
  const r1 = await M(async (ids) => {
    const api = Murtaqa.api; const out = [];
    const s1 = await api.post('/circle_sessions', { circle_id: ids.c, date: '2026-12-05' });
    await api.put('/zad/session/' + s1.id, { rows: [
      { student_id: ids.A, name: 'أحمد', state: 'حاضر', hifz: [114, 1, 112, 4], grade: 'ممتاز' },
      { student_id: ids.Y, name: 'يوسف', state: 'حاضر', hifz: [67, 1, 67, 31], grade: 'جيّد', rev: [78, 1, 78, 40], rgrade: 'جيّد جدًّا' },
      { student_id: ids.I, name: 'إلياس', state: 'غائب' } ] });
    const s2 = await api.post('/circle_sessions', { circle_id: ids.c, date: '2026-12-15' });
    const g = await api.get('/zad/session/' + s2.id);
    out.push(g.rows.map(r => r.full_name + '→' + JSON.stringify(r.suggest) + ' | ' + r.so_far).join(' ;; '));
    await api.put('/zad/session/' + s2.id, { rows: [
      { student_id: ids.A, name: 'أحمد', state: 'حاضر', hifz: [111, 1, 109, 6], grade: 'جيّد' },
      { student_id: ids.Y, name: 'يوسف', state: 'متأخر', hifz: [68, 1, 68, 52], grade: 'يُعاد' } ] });
    try { await api.put('/zad/session/' + s2.id, { rows: [{ student_id: ids.Y, name: 'يوسف', state: 'حاضر', hifz: [1, 1, 1, 8] }] }); out.push('BAD: accepted ayah 8 of Fatiha in Warsh?'); } catch (e) { out.push('err ok: ' + e.message); }
    await api.put('/zad/student/' + ids.A, { prior: [60, 59], member_id: ids.mem });
    const st = await api.get('/zad/student/' + ids.A);
    out.push(JSON.stringify({ text: st.summary.text, pct: st.summary.pct, month: st.summary.month_text, surahs: st.surahs.length, growth: st.growth, hist: st.history.map(h => h.hifz) }));
    const pr = await api.get('/zad/progress');
    out.push(JSON.stringify({ totals: pr.totals, quiet: pr.quiet.map(q => q.full_name), circles: pr.circles.map(c => [c.name, c.students, c.month_text, c.month_rate]) }));
    out.push(JSON.stringify(await api.get('/zad/member/' + ids.mem)));
    return { out, s1: s1.id, s2: s2.id };
  }, ids);
  r1.out.forEach(x => console.log(' ', x));
  check(!r1.out.some(x => x.startsWith('BAD')), 'Warsh Fatiha has 7 ayahs');
  // واجهات
  await M(() => Murtaqa.go('zad')); await pg.waitForSelector('.zad-hero'); await shot('z_home');
  for (const t of ['prog', 'circles', 'students', 'rec']) {
    const b = await pg.$(`.zad .tabs2 button[data-mt="${t}"]`);
    if (b) { await b.click(); await shot('z_tab_' + t); } else errors.push('no tab ' + t);
  }
  await M((id) => Murtaqa.go('zad_session', id), r1.s2); await pg.waitForSelector('.zsc'); await shot('z_session');
  // حفظ عبر الواجهة: سجّل إلياس حاضرًا مع حفظ من الاقتراح
  const card = await pg.$(`.zsc[data-st="${ids.I}"]`);
  await (await card.$(`label[for="z_${ids.I}_0"]`)).click();
  const save = await pg.$('button:has-text("حفظ")'); await save.click(); await pg.waitForTimeout(700);
  const after = await M((id) => Murtaqa.api.get('/zad/session/' + id), r1.s2);
  console.log('  ilyas after UI save:', JSON.stringify(after.rows.find(r => r.student_id === ids.I)));
  await M((id) => Murtaqa.go('zad_student', id), ids.A); await pg.waitForSelector('.zmap'); await shot('z_student');
  await M((id) => Murtaqa.go('zad_student', id), ids.Y); await pg.waitForSelector('.zmap'); await shot('z_student_y');
  // من الحلقة إلى الفوج: من خارج الأفواج، والترشيح، والضمّ
  { const out = () => M(async () => { const d = await Murtaqa.api.get('/zad/outside'); return { ...d, students: d.students.map(x => ({ id: x.id, n: x.full_name, stage: x.stage, nom: !!x.nom, same: x.same, tr: x.traits.length })) }; });
    const as = async (r) => { await M(r => localStorage.setItem('role', r), r); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(300); };
    const tab = async (t) => { await M(t => { sessionStorage.setItem('tab_zad', t); sessionStorage.removeItem('zad_circle'); sessionStorage.removeItem('zad_stage'); Murtaqa.go('zad'); }, t); await pg.waitForTimeout(500); };
    await M(async (ids) => { const D = (c, i, v) => Murtaqa.docOf(c, i).set(v);
      await D('circles', 'zc9', { name: 'حلقة الاختبار', club_id: ids.club, status: 'نشطة', riwaya: 'ورش' });
      for (const [i, n] of [['p1', 'المجدّ المواظب'], ['p2', 'كثير الغياب'], ['p3', 'جديد لم يكمل'], ['p4', 'أحمد بن عليّ الثاني']]) await D('students', i, { full_name: n, circle_id: 'zc9', status: 'نشط', guardian_phone: i === 'p1' ? '0550000001' : undefined });
      await D('members', 'twin', { full_name: 'احمد بن علي الثاني', group_id: ids.g1, status: 'نشط', code: 'TWIN01' });
      for (let k = 1; k <= 8; k++) await D('circle_sessions', 'zq' + k, { circle_id: 'zc9', date: '2026-11-0' + k, rows: { p1: { state: 'حاضر', hifz: [2, k * 5, 2, k * 5 + 4], grade: 'ممتاز' }, p2: k % 2 ? { state: 'غائب' } : { state: 'حاضر' }, ...(k > 6 ? { p3: { state: 'حاضر', hifz: [114, 1, 114, 3], grade: 'ممتاز' } } : {}), p4: { state: 'حاضر', hifz: [3, k, 3, k], grade: 'مقبول' } } });
      await D('access', 'tch', { name: 'الشيخ عمر', role: 'circle_teacher', roles: ['circle_teacher'], circle_ids: ['zc9'], modules: ['zad'], status: 'active' });
      await D('access', 'zhead', { name: 'رئيس الزاد', role: 'club_manager', roles: ['club_manager'], club_id: ids.club, modules: ['manhal', 'zad'], status: 'active' }); }, ids);
    let d = await out(); const of = (i) => d.students.find(x => x.id === i);
    check(of('p1').stage === 'hard' && of('p2').stage === 'path' && of('p3').stage === 'few' && of('p4').stage === 'near', 'outside: stages from the record ' + JSON.stringify(d.students));
    check(of('p4').same?.id === 'twin' && !d.students.some(x => x.id === ids.A && x.same === undefined), 'outside: same name in a group is pointed out, not guessed');
    await as('tch'); await tab('out'); check((await pg.$$('.zo')).length === 4 && !(await pg.$('[data-join]')), 'teacher: own circle only, cannot join to a group');
    check(!/الأنصار/.test(await pg.innerText('#pane')), 'teacher: group of the namesake not shown');
    await pg.click('[data-s=p1] [data-tr]'); for (const i of [0, 1, 4]) await pg.click(`.modal .zo-t >> nth=${i}`); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400);
    check(/جاهز للفوج/.test(await pg.innerText('[data-s=p1]')) && /المبادرة، حمل المسؤوليّة، علوّ الهمّة/.test(await pg.innerText('[data-s=p1]')), 'teacher marks the traits: ready');
    await pg.click('[data-s=p1] [data-nom]'); await pg.waitForTimeout(400); check(/رشّحه للفوج الشيخ عمر/.test(await pg.innerText('[data-s=p1]')) && !!(await pg.$('[data-s=p1] [data-unnom]')), 'teacher nominates');
    check(await M(async (g) => { try { await Murtaqa.api.post('/zad/promote', { student_id: 'p1', group_id: g }); return false; } catch { return true; } }, ids.g1), 'teacher cannot promote even by request');
    await as('zhead'); await M(() => Murtaqa.go('inbox')); await pg.waitForTimeout(600); check(/طالب رُشّح للفوج[\s\S]*المجدّ المواظب/.test(await pg.innerText('#view')), 'head: nomination in my tasks');
    await pg.click('.inbox-i:has-text("رُشّح للفوج")'); await pg.waitForTimeout(600); check((await pg.$$('.zo')).length === 1, 'opens on the nominated'); await shot('z_outside');
    await pg.click('[data-join]'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(200); check(!!(await pg.$('.modal [name=group_id]')), 'a group must be chosen');
    // تعثّر الحفظ الثاني: لا تبقى بطاقة بلا ربط
    const half = await M(async (g) => { const st = window.__store, was = st['students/p1'], n0 = (await Murtaqa.rowsOf('members')).length;
      Object.defineProperty(st, 'students/p1', { configurable: true, enumerable: true, get: () => was, set: () => { throw new Error('انقطع'); } });
      const e = await Murtaqa.api.post('/zad/promote', { student_id: 'p1', group_id: g }).then(() => '', x => x.message);
      Object.defineProperty(st, 'students/p1', { configurable: true, enumerable: true, writable: true, value: was });
      return { e, same: (await Murtaqa.rowsOf('members')).length === n0 }; }, ids.g1);
    check(half.e === 'انقطع' && half.same, 'join cut half-way: no stray card ' + JSON.stringify(half));
    await pg.selectOption('.modal [name=group_id]', ids.g1); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(600);
    check(/تمّ الحفظ[\s\S]*المجدّ المواظب[\s\S]*فوج الأنصار/.test(await pg.innerText('.modal')), 'saved: says who and where'); await shot('z_saved');
    await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500); check(/المجدّ المواظب/.test(await pg.innerText('#view')) && await M(() => Murtaqa.state.view) === 'group', 'saved: opens the group with his name');
    const m1 = await M(async () => { const s = (await Murtaqa.docOf('students', 'p1').get()).data(), m = (await Murtaqa.docOf('members', s.member_id).get()).data(); return { s, m }; });
    check(m1.m?.full_name === 'المجدّ المواظب' && m1.m.group_id === ids.g1 && m1.m.guardian_phone === '0550000001' && !!m1.m.code && !m1.s.nom && !!m1.s.joined && m1.s.circle_id === 'zc9', 'joined: member card linked, stays in the circle');
    d = await out(); check(!of('p1') && d.joined === 1, 'off the outside list, counted as joined');
    await M(() => Murtaqa.go('inbox')); await pg.waitForTimeout(400); check(!/رُشّح للفوج/.test(await pg.innerText('#view')), 'nomination gone from my tasks');
    await tab('out'); await pg.click('[data-s=p4] [data-same]'); await pg.click('[data-y]'); await pg.waitForTimeout(400); d = await out(); check(!of('p4'), 'namesake linked');
    await M(() => Murtaqa.docOf('members', 'twin').update({ status: 'منقطع' })); d = await out(); check(!!of('p4'), 'left his group: back on the list');
    const mob = { width: 390, height: 844 }; await pg.setViewportSize(mob); await tab('out'); check(await M(() => document.documentElement.scrollWidth - innerWidth) <= 1, 'outside: fits the phone'); await shot('z_m_outside'); await pg.setViewportSize({ width: 1200, height: 900 });
    await as('owner'); }
  // ملفّ الراحلة في المنهل
  await M(() => Murtaqa.go('members')); await pg.waitForTimeout(700);
  const prof = await pg.$('[data-prof], tr[data-id] button, .member-link');
  console.log('  members page loaded');
  // هاتف
  await pg.setViewportSize({ width: 390, height: 844 });
  for (const [r, a, n] of [['zad', null, 'z_m_home'], ['zad_session', r1.s2, 'z_m_session'], ['zad_student', ids.A, 'z_m_student']]) {
    await M(([r, a]) => Murtaqa.go(r, a), [r, a]); await pg.waitForTimeout(900);
    const ov = await M(() => document.documentElement.scrollWidth - window.innerWidth);
    check(ov <= 1, `${n} no horizontal overflow (${ov})`);
    await shot(n);
  }
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})();
