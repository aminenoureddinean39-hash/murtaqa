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
