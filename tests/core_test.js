const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8765);

const MOCK = (role) => `
(() => {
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
  const user = { me: async () => ({ name: 'المدير' }), isOwner: async () => ${role === 'owner'}, id: async () => '${role}' };
  const dl = { save: async (o) => { window.__saved.push(o); } };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? dl : null };
})();`;

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1200, height: 900 } });
  const errors = [];
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx.addInitScript(MOCK('owner'));
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message));
  pg.on('console', m => m.type() === 'error' && errors.push('CONSOLE ' + m.text()));
  const toastOf = async () => (await pg.$$eval('.msg', els => els.map(e => e.textContent))).join(' | ');
  const M = (fn, ...a) => pg.evaluate(fn, ...a);

  await pg.goto('http://localhost:8765/');
  await pg.waitForSelector('#app:not(.hidden)');
  // seed through the app's own API
  const ids = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'نادي التجربة', commune: 'الوادي' }); await Murtaqa.loadRefs();
    const club = Murtaqa.state.clubs[0].id;
    await api.post('/groups', { name: 'فوج الأنصار', club_id: club, level: 'بنيان' }); await Murtaqa.loadRefs();
    const gid = Murtaqa.state.groups[0].id;
    for (const n of ['أحمد', 'بلال', 'جابر', 'داود']) await api.post('/members', { full_name: n, group_id: gid });
    const ms = await api.get('/members');
    const dates = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22'];
    for (const d of dates) {
      const r = await api.post('/sessions', { group_id: gid, date: d, session_no: 1 });
      await api.put('/sessions/' + r.id, { rows: ms.map(m => ({ member_id: m.id,
        state: m.full_name === 'بلال' && d >= '2026-11-15' ? 'غائب' : m.full_name === 'جابر' && d !== '2026-11-01' ? 'غائب بعذر' : 'حاضر', fajr: true })) });
    }
    await api.post('/staff', { name: 'مربٍّ', group_id: gid });
    await api.post(`/members/${ms[0].id}/followups`, { content: 'لقاء' });
    // zad
    await api.post('/circles', { name: 'حلقة الفجر', club_id: club }); const circ = (await api.get('/circles'))[0];
    await api.post('/students', { full_name: 'عمر', circle_id: circ.id });
    const cs = await api.post('/circle_sessions', { circle_id: circ.id, date: '2026-12-01' });
    const csd = await api.get('/circle_sessions/' + cs.id);
    await api.put('/circle_sessions/' + cs.id, { rows: csd.rows.map(r => ({ person_id: r.person_id, state: 'حاضر', from: 'الملك 1', to: 'الملك 10', grade: 'ممتاز' })) });
    // rawahil
    await api.post('/trainees', { full_name: 'يوسف', club_id: club, cohort: 'فوج الخميس' });
    const ls = await api.post('/lessons', { date: '2026-12-03', track: 'البناء الفكري', cohort: 'فوج الخميس' });
    const lsd = await api.get('/lessons/' + ls.id);
    await api.put('/lessons/' + ls.id, { title: 'درس', rows: lsd.rows.map(r => ({ person_id: r.person_id, state: 'حاضر', book: true, exam: '17' })) });
    await api.post('/missions', { title: 'ثغر', status: 'جارٍ', club_id: club, due: new Date(Date.now() + 864e5 * 5).toISOString().slice(0, 10) });
    return { gid, club };
  });
  console.log('seeded OK (rowdoc PUT works)');

  const alerts = await M(() => Murtaqa.api.get('/alerts'));
  console.log('alerts:', JSON.stringify(alerts.map(a => [a.full_name, a.reasons])));
  console.log('counts:', JSON.stringify(await M(() => Murtaqa.api.get('/hub/counts'))));
  console.log('zad:', JSON.stringify(await M(() => Murtaqa.api.get('/zad/progress'))).slice(0, 200));
  console.log('rawahil:', JSON.stringify(await M(() => Murtaqa.api.get('/rawahil/progress'))));

  const shot = async (n) => { await pg.waitForTimeout(250); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };
  for (const v of ['hub', 'dashboard', 'settings']) { await M((v) => Murtaqa.go(v), v); await pg.waitForTimeout(300); await shot(v); }
  await M((g) => Murtaqa.go('group', g), ids.gid); await pg.waitForTimeout(300); await shot('group');
  await pg.click('#cards'); await pg.waitForTimeout(200);
  const saved = await M(() => window.__saved.map(s => [s.filename, s.data.length, (s.data.match(/data:image\/png/g) || []).length]));
  console.log('cards saved:', JSON.stringify(saved));
  fs.writeFileSync(OUT + '/cards.html', await M(() => window.__saved.at(-1).data));
  // profile click from alert
  await pg.click('[data-prof]'); await pg.waitForSelector('.modal'); console.log('profile opened:', await pg.$eval('.modal h3', e => e.textContent));
  await pg.click('[data-x]');
  // zad + rawahil tabs
  await M(() => { sessionStorage.setItem('tab_zad', 'prog'); Murtaqa.go('zad'); }); await shot('zad');
  await M(() => { sessionStorage.setItem('tab_rawahil', 'prog'); Murtaqa.go('rawahil'); }); await shot('rawahil');
  // backup roundtrip
  const bk = await M(() => Murtaqa.api.get('/backup'));
  const n0 = Object.values(bk.data).reduce((a, x) => a + x.length, 0);
  await M(async () => { const c = Murtaqa.state.clubs[0].id; const gs = Murtaqa.state.groups.filter(g => g.club_id === c), ids = new Set(gs.map(g => g.id));
    // الفوج العامر لا يُحذف؛ فنُفرغه من القاعدة ثمّ نحذفه
    let stopped = 0; for (const g of gs) await Murtaqa.api.del('/groups/' + g.id).catch(() => stopped++);
    console.log('non-empty groups protected:', stopped > 0 ? 'ok' : 'FAIL');
    const mids = new Set();
    for (const [k, v] of Object.entries(window.__store)) if (ids.has(v.group_id)) { if (k.startsWith('members/')) mids.add(k.slice(8)); if (!/^(groups|staff)\//.test(k)) await Murtaqa.docOf(...k.split('/')).delete(); }
    for (const [k, v] of Object.entries(window.__store)) { if (k.startsWith('followups/') && mids.has(v.member_id)) await Murtaqa.docOf(...k.split('/')).delete();
      if (k.startsWith('access/') && (v.group_ids || []).some(x => ids.has(x))) await Murtaqa.docOf(...k.split('/')).set({ ...v, group_ids: [] }); }
    for (const g of gs) await Murtaqa.api.del('/groups/' + g.id); });
  const after = await M(() => Object.keys(window.__store).filter(k => /^(groups|members|sessions|staff|followups)\//.test(k)).length);
  console.log('cascade delete leftovers:', after);
  const rs = await M((b) => Murtaqa.api.post('/backup', b), bk);
  console.log('backup records', n0, 'restored', rs.count);
  await M(() => Murtaqa.loadRefs());
  console.log('groups after restore:', await M(() => Murtaqa.state.groups.length));
  // phone view
  await pg.setViewportSize({ width: 390, height: 844 });
  await M((g) => { sessionStorage.setItem('gtab', 'members'); Murtaqa.go('dashboard'); });
  await shot('phone-dashboard');
  // dark
  await M(() => document.documentElement.dataset.theme = 'dark'); await M(() => Murtaqa.go('hub')); await shot('phone-hub-dark');

  // ---- monthly report (owner)
  await M(async () => { const ss = (await Murtaqa.api.get('/sessions')).sort((a, b) => a.date.localeCompare(b.date));
    const ax = Murtaqa.state.axes;
    for (const [i, x] of ss.entries()) await Murtaqa.api.put('/sessions/' + x.id, { month_label: i < 2 ? 'الشهر الأول' : 'الشهر الثاني', session_no: (i % 2) + 1,
      material_1: 'سورة العصر ' + i, axis_1: ax.length ? 'الاستهداء بالقرآن' : null, guiding_word: 'كلمة عن الوقت', rows: [] }); });
  console.log('periods:', JSON.stringify(await M(() => Murtaqa.api.get('/reports/periods'))));
  await M((g) => Murtaqa.go('monthly', g), ids.gid); await pg.waitForTimeout(500);
  await pg.fill('#f_wins', 'انتظم الحضور في الحصتين الأوليين'); await pg.fill('#f_plan', 'زيارة بلال وجابر');
  await pg.click('#mnote button[type=submit]'); await pg.waitForTimeout(500);
  await shot('monthly');
  const mr = await M((g) => Murtaqa.api.get('/reports/monthly?group_id=' + g + '&period=' + encodeURIComponent('l:الشهر الثاني')), ids.gid);
  console.log('monthly summary:', JSON.stringify(mr.summary), 'prev:', JSON.stringify(mr.prev), 'note:', mr.note?.wins, 'axes never:', mr.axes.never.length, 'alerts:', mr.alerts.length);
  await pg.click('#dl'); await pg.waitForTimeout(300);
  fs.writeFileSync(OUT + '/monthly.html', await M(() => window.__saved.at(-1).data));
  await M(() => Murtaqa.go('reports')); await pg.waitForTimeout(500); await shot('reports');
  await pg.click('#mr-all'); await pg.waitForTimeout(300);
  console.log('all-groups file:', await M(() => [window.__saved.at(-1).filename, (window.__saved.at(-1).data.match(/class="mr"/g) || []).length]));
  const mrM = await M((g) => Murtaqa.api.get('/reports/monthly?group_id=' + g + '&period=m:2026-11'), ids.gid);
  console.log('calendar month:', JSON.stringify(mrM.summary));

  // ---- parent cards (owner)
  await M(async () => { const m = (await Murtaqa.api.get('/members')).find(x => x.full_name === 'أحمد');
    await Murtaqa.api.put('/members/' + m.id, { ...m, guardian_name: 'عبد الله', guardian_phone: '0661 23 45 67' }); });
  await M((g) => { sessionStorage.setItem('mr_' + g, 'l:الشهر الثاني'); Murtaqa.go('parents', g); }, ids.gid); await pg.waitForTimeout(500);
  await pg.fill('#pmsg', 'نرجو تشجيع أبنائكم على صلاة الصبح في المسجد.'); await pg.dispatchEvent('#pmsg', 'change'); await pg.waitForTimeout(300);
  const wid = await pg.$eval('[data-word]', e => e.dataset.word);
  await pg.fill(`#w_${wid}`, 'رأيت فيه حرصًا على الحضور المبكّر.'); await pg.dispatchEvent(`#w_${wid}`, 'change'); await pg.waitForTimeout(300);
  await M((g) => Murtaqa.render(), ids.gid); await pg.waitForTimeout(500);
  console.log('word persisted:', await pg.$eval(`#w_${wid}`, e => e.value), '| group msg persisted:', await pg.$eval('#pmsg', e => e.value));
  const note = await M((g) => Murtaqa.api.get('/reports/monthly?group_id=' + g + '&period=' + encodeURIComponent('l:الشهر الثاني')).then(r => r.note), ids.gid);
  console.log('assessment kept after parents msg:', note?.wins);
  await pg.click('[data-wa]', { modifiers: [] }).catch(() => {});
  console.log('wa href:', (await pg.$eval('[data-wa]', a => a.href)).slice(0, 60));
  await pg.click('[data-copy]'); await pg.waitForTimeout(300);
  const txt = await pg.$eval('#cp', e => e.value).catch(() => 'clipboard ok');
  console.log('MESSAGE:\n' + txt);
  await pg.click('[data-x]').catch(() => {});
  await shot('parents');
  await pg.click('[data-prev]'); await pg.waitForTimeout(300); await shot('parent-preview'); await pg.click('[data-x]');
  await pg.click('#dl'); await pg.waitForTimeout(300);
  fs.writeFileSync(OUT + '/parents.html', await M(() => window.__saved.at(-1).data));
  console.log('parent file:', await M(() => [window.__saved.at(-1).filename, (window.__saved.at(-1).data.match(/class="pc"/g) || []).length]));
  const pd = await M((g) => Murtaqa.api.get('/reports/parent?group_id=' + g + '&period=' + encodeURIComponent('l:الشهر الثاني')), ids.gid);
  console.log('leaks internal?', /تنبيه|متابعة فردية|غاب حصّتين/.test(await M(() => window.__saved.at(-1).data)));

  // ---- التاريخ الهجريّ
  {
    const bad = (m, x) => console.log('FAIL: hijri', m, x);
    const h = await M(() => ['2026-02-18', '2026-06-16', '2026-12-24', '', 'x', '1800-01-01'].map(d => Murtaqa.hijri(d)));
    if (JSON.stringify(h) !== JSON.stringify(['1 رمضان 1447 هـ', '1 محرّم 1448 هـ', '15 رجب 1448 هـ', '', '', ''])) bad('dates', h);
    await M(() => Murtaqa.go('sessions')); await pg.waitForTimeout(400); await pg.click('#new'); await pg.waitForSelector('#f_date');
    await pg.waitForTimeout(100);
    const hint = () => pg.$eval('#f_date + .hj', e => e.textContent);
    if (await hint() !== await M(() => Murtaqa.hijri(document.querySelector('#f_date').value)) || !(await hint())) bad('on open', await hint());
    await pg.fill('#f_date', '2026-02-18'); if (await hint() !== '1 رمضان 1447 هـ') bad('on change', await hint());
    await shot('hijri-form');
    await pg.fill('#f_date', ''); if (await hint() !== '') bad('cleared', await hint());
    await pg.click('[data-x]'); await pg.click('button:has-text("أغلق دون حفظ")'); await pg.waitForTimeout(200);   // الإغلاق يسأل لأنّ التاريخ تغيّر
    await M(() => Murtaqa.go('settings')); await pg.waitForSelector('[name=hijri]'); await pg.waitForTimeout(200); await shot('hijri-settings');
    await pg.selectOption('[name=hijri]', '-1'); await pg.waitForTimeout(500);
    const kept = await M(() => Murtaqa.api.get('/config/ward'));
    if (kept.hijri !== -1 || await M(() => Murtaqa.hijri('2026-06-17')) !== '1 محرّم 1448 هـ') bad('adjust', kept.hijri);
    await M(async () => { await Murtaqa.api.put('/config/ward', { items: Murtaqa.state.ward }); });   // حفظ البنود لا يمحو الضبط
    if ((await M(() => Murtaqa.api.get('/config/ward'))).hijri !== -1) bad('kept after ward save', '');
    if ((await M(() => Murtaqa.api.get('/backup'))).config.hijri !== -1) bad('backup', '');
    await M(async () => { await Murtaqa.api.put('/config/ward', { hijri: 0 }); await Murtaqa.loadRefs(); });
    if (await M(() => Murtaqa.state.hijri) !== 0) bad('reset', '');
    console.log('hijri checked');
  }

  // ---- daily ward (owner, real UI)
  await pg.setViewportSize({ width: 1200, height: 900 });
  await M(() => document.documentElement.dataset.theme = 'light');
  await M(async () => { await Murtaqa.api.put('/config/ward', { items: [...Murtaqa.state.ward, { key: 'dawah2', label: 'المطالعة', levels: ['بنيان'], mode: 'scale' }] }); await Murtaqa.loadRefs(); });
  const last = await M(() => Murtaqa.api.get('/sessions').then(r => r.sort((a, b) => b.date.localeCompare(a.date))[0]));
  await M((id) => Murtaqa.go('session', id), last.id); await pg.waitForTimeout(500);
  const ahmad = await pg.$eval('tr.att-row', tr => tr.dataset.m);
  console.log('legacy chip before:', await pg.$eval(`[data-wopen="${ahmad}"]`, e => e.textContent.replace(/\s+/g, ' ').trim()));
  await pg.click(`[data-wopen="${ahmad}"]`); await pg.waitForSelector('tr.wrow');
  console.log('week head:', await pg.$eval('.wg-head span', e => e.textContent));
  // fajr: clear row, then mark 5 days; dawah scale: جيّد
  await pg.click('tr.wrow [data-wclear]');
  for (const i of [0, 1, 2, 4, 6]) await pg.click(`tr.wrow [data-wk="fajr"][data-wi="${i}"]`);
  await pg.fill('tr.wrow [data-wp="prayers"]', '80');          // نسبة مكتوبة
  await pg.click('tr.wrow [data-wpk="rawatib_adhkar"][data-pi="75"]');
  if (await pg.$eval('tr.wrow [data-wcnt="fajr"]', e => e.textContent) !== '5/7') console.log('FAIL: fajr counter');
  await pg.click('tr.wrow [data-ws="dawah2"][data-si="2"]');
  console.log('chip after:', await pg.$eval(`[data-wopen="${ahmad}"]`, e => e.textContent.replace(/\s+/g, ' ').trim()));
  await shot('ward-grid');
  await pg.click('#save'); await pg.waitForTimeout(400);
  const sv = await M((id) => Murtaqa.api.get('/sessions/' + id), last.id);
  const ar = sv.rows.find(r => r.member_id === ahmad);
  console.log('stored ward:', JSON.stringify(ar.ward));
  if (ar.ward.prayers?.p !== 80 || ar.ward.rawatib_adhkar?.p !== 75 || !Array.isArray(ar.ward.fajr) || !Array.isArray(ar.ward.quran)) console.log('FAIL: percent ward not stored');
  // حدود النسبة، وقراءة ما سُجّل أيّامًا قبل التعديل
  const edge = await M(() => { const X = Murtaqa, it = X.state.ward.find(w => w.key === 'prayers'), a = (v) => X.wardAgg(v.map(x => ({ ward: { prayers: x } })), it);
    return [a([{ p: 80 }]).pct, a([{ p: 80 }, { p: 40 }]).pct, a([[1, 1, 1, 1, 1, 1, 1], { p: 50 }]).pct, a([]).text, a([{ p: 80 }]).text]; });
  if (JSON.stringify(edge) !== '[80,60,75,"—","80٪"]') console.log('FAIL: percent maths', JSON.stringify(edge));
  const other = sv.rows.find(r => r.member_id !== ahmad && r.state === 'حاضر');
  console.log('untouched member keeps legacy:', JSON.stringify({ fajr: other.fajr, ward: other.ward }));
  const prof = await M((id) => Murtaqa.api.get('/members/' + id), ahmad);
  console.log('wardDetail:', JSON.stringify(prof.wardDetail.map(w => [w.label, w.pct, w.text])));
  const pd2 = await M((g) => Murtaqa.api.get('/reports/parent?group_id=' + g + '&period=' + encodeURIComponent('l:الشهر الثاني')), ids.gid);
  console.log('parent ward:', JSON.stringify(pd2.members.find(m => m.id === ahmad).ward.map(w => [w.label, w.text])));
  const mr2 = await M((g) => Murtaqa.api.get('/reports/monthly?group_id=' + g + '&period=' + encodeURIComponent('l:الشهر الثاني')), ids.gid);
  console.log('monthly ward after:', mr2.summary.ward, JSON.stringify(mr2.ward.map(w => [w.label, w.value])));
  // reopen: grid restores what was saved
  await M(() => Murtaqa.render()); await pg.waitForTimeout(400);
  await pg.click(`[data-wopen="${ahmad}"]`); await pg.waitForSelector('tr.wrow');
  console.log('restored on-cells:', await pg.$$eval('tr.wrow .wday.on', e => e.length), 'scale on:', await pg.$eval('tr.wrow [data-ws].on', e => e.textContent), 'percent:', await pg.$eval('tr.wrow [data-wp="prayers"]', e => e.value));
  // phone layout of the grid
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(200);
  await M(() => Murtaqa.render()); await pg.waitForTimeout(400);
  await pg.click(`[data-wopen="${ahmad}"]`); await pg.waitForSelector('.modal .wgrid');
  await pg.click('.modal [data-wk="quran"][data-wi="3"]'); await pg.waitForTimeout(600);
  await pg.screenshot({ path: OUT + '/ward-phone.png' });
  console.log('grid overflow on phone:', await pg.$eval('.modal .wgrid .tw', e => e.scrollWidth - e.clientWidth),
    'chip:', await pg.$eval(`[data-wopen="${ahmad}"]`, e => e.textContent.replace(/\s+/g, ' ').trim()));
  await pg.click('.modal button:has-text("تمّ")'); await pg.click('#save'); await pg.waitForTimeout(400);
  console.log('phone edit saved quran:', JSON.stringify((await M((id) => Murtaqa.api.get('/sessions/' + id), last.id)).rows.find(r => r.member_id === ahmad).ward.quran));
  await pg.setViewportSize({ width: 1200, height: 900 });
  // profile + settings + scale editor
  await M((id) => { Murtaqa.go('members'); }, ahmad); await pg.waitForTimeout(400);
  await pg.click('button:has-text("الملفّ")'); await pg.waitForTimeout(700); await shot('ward-profile'); await pg.click('[data-x]').catch(() => {});
  await M(() => Murtaqa.go('settings')); await pg.waitForTimeout(400); await shot('ward-settings');
  await pg.click('#edit-scale'); await pg.fill('#f_scale', 'ممتاز، حسن، مقبول، ضعيف، لم يُنجَز');
  await pg.click('.modal footer button:not(.btn-2)').catch(async () => { await pg.click('.modal button:has-text("حفظ")'); });
  await pg.waitForTimeout(400);
  console.log('new scale:', JSON.stringify(await M(() => Murtaqa.state.scale)), 'items kept:', await M(() => Murtaqa.state.ward.length));
  await M(() => Murtaqa.api.put('/config/ward', { scale: Murtaqa.SCALE_DEFAULT })); await M(() => Murtaqa.loadRefs());
  // parent text with new shape
  await M((g) => { sessionStorage.setItem('mr_' + g, 'l:الشهر الثاني'); Murtaqa.go('parents', g); }, ids.gid); await pg.waitForTimeout(500);
  await pg.click(`[data-copy="${ahmad}"]`).catch(() => pg.click('[data-copy]')); await pg.waitForTimeout(300);
  console.log('PARENT TEXT:\n' + await pg.$eval('#cp', e => e.value).catch(() => 'clipboard ok'));
  await pg.click('[data-x]').catch(() => {});
  await pg.click(`[data-prev="${ahmad}"]`).catch(() => pg.click('[data-prev]')); await pg.waitForTimeout(300); await shot('ward-parent'); await pg.click('[data-x]').catch(() => {});

  // ---- club monthly (owner)
  await M(async (club) => { await Murtaqa.api.post('/groups', { name: 'فوج الفتح', club_id: club, level: 'رواسي' }); await Murtaqa.loadRefs(); }, ids.club);
  const cr = await M((c) => Murtaqa.api.get('/reports/club_monthly?club_id=' + c + '&period=' + encodeURIComponent('l:الشهر الثاني')), ids.club);
  console.log('club summary:', JSON.stringify(cr.summary), 'prev:', JSON.stringify(cr.prev), 'silent:', JSON.stringify(cr.silent), 'levels:', JSON.stringify(cr.levels), 'alerts:', cr.alerts.length);
  await M((c) => Murtaqa.go('club_monthly', c), ids.club); await pg.waitForTimeout(500);
  await pg.fill('#f_summary', 'شهر متوسّط، تراجع الحضور في الأنصار'); await pg.fill('#f_needs', 'مربٍّ لفوج الفتح');
  await pg.click('#cnote button[type=submit]'); await pg.waitForTimeout(500);
  await pg.setViewportSize({ width: 1200, height: 900 }); await shot('club');
  await pg.click('#dl-all'); await pg.waitForTimeout(300);
  console.log('club file:', await M(() => [window.__saved.at(-1).filename, (window.__saved.at(-1).data.match(/class="mr"/g) || []).length]));
  fs.writeFileSync(OUT + '/club.html', await M(() => window.__saved.at(-1).data));
  await M(() => window.__store['access/manager'] = { name: 'مدير النادي كريم', role: 'club_manager', club_id: null, modules: ['manhal'], status: 'active' });
  await M((c) => { window.__store['access/manager'].club_id = c; localStorage.setItem('st', JSON.stringify(window.__store)); }, ids.club);

  // ---- tasks (owner side)
  await M((g) => { window.__store['access/mentor'] = { name: 'المربّي سالم', role: 'mentor', group_ids: [g], modules: ['manhal'], status: 'active' };
    localStorage.setItem('st', JSON.stringify(window.__store)); }, ids.gid);
  await M(() => Murtaqa.go('dashboard')); await pg.waitForTimeout(400);
  await pg.click('[data-assign-task]'); await pg.waitForSelector('.modal #f_who');
  console.log('assignee options:', await pg.$$eval('#f_who option', o => o.map(x => x.textContent)));
  await pg.selectOption('#f_who', { label: 'المربّي سالم (مربّي الفوج · له حساب)' });
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400);
  await shot('dash-assigned');
  console.log('dup task:', await M(async () => { const a = (await Murtaqa.api.get('/alerts')).find(x => x.task);
    return Murtaqa.api.post('/tasks', { member_id: a.id, assignee_name: 'x' }).then(() => 'ALLOWED', e => e.message); }));
  console.log('owner myOpen:', await M(() => Murtaqa.state.myOpen));

  // ---- mentor scope: not owner, assigned to group only
  await M((g) => window.__store['access/mentor'] = { name: 'مربٍّ', role: 'mentor', group_ids: [g], modules: ['manhal'], status: 'active' }, ids.gid);
  await M(() => localStorage.setItem('st', JSON.stringify(window.__store)));
  const ctx2 = await br.newContext({ viewport: { width: 1200, height: 900 }, storageState: await ctx.storageState() });
  await ctx2.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx2.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx2.addInitScript(MOCK('mentor'));
  const p2 = await ctx2.newPage();
  p2.on('pageerror', e => errors.push('MENTOR PAGEERR ' + e.message));
  await p2.goto('http://localhost:8765/'); await p2.waitForSelector('#app:not(.hidden)');
  await p2.evaluate(() => Murtaqa.go('dashboard')); await p2.waitForTimeout(300);
  console.log('mentor sees clubs button:', !!(await p2.$('[data-go="clubs"]')));
  console.log('mentor alerts:', (await p2.evaluate(() => Murtaqa.api.get('/alerts'))).length);
  console.log('mentor backup:', await p2.evaluate(() => Murtaqa.api.get('/backup').then(() => 'ALLOWED', e => e.message)));
  console.log('mentor zad:', await p2.evaluate(() => Murtaqa.api.get('/zad/progress').then(() => 'ALLOWED', e => e.message)));
  await p2.screenshot({ path: OUT + '/mentor.png', fullPage: true });

  // ---- tasks (mentor side)
  console.log('mentor badge:', await p2.$eval('#nav [data-k="tasks"] .badge', e => e.textContent).catch(() => 'none'));
  await p2.evaluate(() => Murtaqa.go('tasks')); await p2.waitForTimeout(400);
  await p2.screenshot({ path: OUT + '/mentor-tasks.png', fullPage: true });
  await p2.click('[data-tclose]'); await p2.waitForSelector('.modal #f_content');
  await p2.fill('#f_content', 'اتصلت به؛ كان مريضًا وسيعود الأسبوع القادم');
  await p2.click('.modal .foot [data-i="0"]'); await p2.waitForTimeout(500);
  const tk = await p2.evaluate(() => Murtaqa.api.get('/tasks'));
  console.log('after close:', JSON.stringify(tk.map(t => [t.member_name, t.status, t.outcome, !!t.followup_id])));
  const al = await p2.evaluate(() => Murtaqa.api.get('/alerts'));
  console.log('alerts after:', JSON.stringify(al.map(a => [a.full_name, a.reasons, a.task ? 'task' : '-'])));
  console.log('mentor badge after:', await p2.$eval('#nav [data-k="tasks"] .badge', e => e.textContent).catch(() => 'none'));
  await p2.evaluate(() => { sessionStorage.setItem('t_st', 'أُنجزت'); Murtaqa.go('tasks'); }); await p2.waitForTimeout(400);
  await p2.screenshot({ path: OUT + '/mentor-done.png', fullPage: true });
  // profile shows task history
  const mid = tk[0].member_id;
  await p2.evaluate(() => Murtaqa.go('dashboard')); await p2.waitForTimeout(300);
  await p2.evaluate((id) => document.querySelector(`[data-prof="${id}"]`)?.click(), mid); await p2.waitForSelector('.modal');
  await p2.screenshot({ path: OUT + '/mentor-profile.png', fullPage: true });
  // phone tabbar
  await p2.setViewportSize({ width: 390, height: 844 }); await p2.evaluate(() => Murtaqa.go('tasks')); await p2.waitForTimeout(300);
  await p2.screenshot({ path: OUT + '/mentor-phone.png' });

  console.log('mentor monthly:', await p2.evaluate((g) => Murtaqa.api.get('/reports/monthly?group_id=' + g + '&period=m:2026-11').then(r => r.summary.sessions, e => e.message), ids.gid));
  console.log('mentor note other group:', await p2.evaluate(() => Murtaqa.api.put('/monthly_notes/zzz', { period: 'm:2026-11' }).then(() => 'ALLOWED', e => e.message)));
  // ---- club manager
  const ctx3 = await br.newContext({ viewport: { width: 1200, height: 900 }, storageState: await ctx2.storageState() });
  await ctx3.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx3.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx3.addInitScript(MOCK('manager'));
  const p3 = await ctx3.newPage();
  p3.on('pageerror', e => errors.push('MANAGER PAGEERR ' + e.message));
  await p3.goto('http://localhost:8765/'); await p3.waitForSelector('#app:not(.hidden)');
  await p3.evaluate(() => Murtaqa.go('dashboard')); await p3.waitForTimeout(300);
  console.log('manager dashboard button:', !!(await p3.$('.phead [data-go="club_monthly"]')));
  await p3.click('.phead [data-go="club_monthly"]'); await p3.waitForTimeout(600);
  console.log('manager sees note:', await p3.$eval('#f_summary', e => e.value).catch(() => 'NO FORM'));
  console.log('manager managers line:', await p3.$eval('.mr-head', e => e.textContent.includes('مدير النادي كريم')));
  console.log('manager other club note:', await p3.evaluate(() => Murtaqa.api.put('/club_notes/zzz', { period: 'm:2026-11' }).then(() => 'ALLOWED', e => e.message)));
  console.log('mentor club report:', await p2.evaluate((c) => Murtaqa.api.get('/reports/club_monthly?club_id=' + c + '&period=m:2026-11').then(() => 'ALLOWED', e => e.message), ids.club));
  console.log('mentor club note:', await p2.evaluate((c) => Murtaqa.api.put('/club_notes/' + c, { period: 'm:2026-11' }).then(() => 'ALLOWED', e => e.message), ids.club));
  await p3.setViewportSize({ width: 390, height: 844 }); await p3.waitForTimeout(200);
  await p3.screenshot({ path: OUT + '/manager-phone.png', fullPage: true });

  console.log('mentor parent card own group:', await p2.evaluate((g) => Murtaqa.api.get('/reports/parent?group_id=' + g + '&period=m:2026-11').then(r => r.members.length, e => e.message), ids.gid));
  console.log('mentor word other member:', await p2.evaluate(() => Murtaqa.api.put('/member_notes/nope', { period: 'm:2026-11', word: 'x' }).then(() => 'ALLOWED', e => e.message)));
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
