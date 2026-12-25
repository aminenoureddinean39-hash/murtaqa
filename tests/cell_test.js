// اختبار الخليّة: متابع النادي ← رئيس النادي ← المتابع المركزي، بصفحة واحدة تتبدّل صفتها
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8766);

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
  await pg.clock.setFixedTime('2026-12-24T10:00:00Z');   // التذكير بالتقرير مبنيّ على تاريخ اليوم
  const check = (n, ok, x = '') => console.log((ok ? 'ok   ' : 'FAIL ') + n + (x ? '  — ' + x : ''));
  const inbox = async () => { await pg.evaluate(() => Murtaqa.go('inbox')); await pg.waitForTimeout(500); return pg.$$eval('.inbox-i', e => e.map(x => x.textContent).join(' | ')); };
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message));
  pg.on('console', m => m.type() === 'error' && errors.push('CONSOLE ' + m.text()));
  const M = (fn, ...a) => pg.evaluate(fn, ...a);
  const shot = async (n, full = true) => { await pg.waitForTimeout(450); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: full }); };
  const as = async (role) => { await M((r) => localStorage.setItem('role', r), role); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(300); };
  const tryErr = (fn, ...a) => M(async ([src, a]) => { try { await eval(src)(...a); return 'ALLOWED'; } catch (e) { return e.message; } }, [fn.toString(), a]);

  await pg.goto('http://localhost:8766/'); await pg.waitForSelector('#app:not(.hidden)');
  const ids = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'حي 19 مارس' }); await api.post('/clubs', { name: 'نادي النور' }); await Murtaqa.loadRefs();
    const [c1, c2] = Murtaqa.state.clubs.map(c => c.id).sort((a, b) => Murtaqa.state.clubs.find(c => c.id === a).name.localeCompare(Murtaqa.state.clubs.find(c => c.id === b).name, 'ar'));
    const club = Murtaqa.state.clubs.find(c => c.name === 'حي 19 مارس').id, other = Murtaqa.state.clubs.find(c => c.name === 'نادي النور').id;
    await api.post('/groups', { name: 'فوج الأنصار', club_id: club, level: 'بنيان' });
    await api.post('/groups', { name: 'فوج الفتح', club_id: club, level: 'رواسي' });
    await Murtaqa.loadRefs();
    const g1 = Murtaqa.state.groups.find(g => g.name === 'فوج الأنصار').id, g2 = Murtaqa.state.groups.find(g => g.name === 'فوج الفتح').id;
    for (const n of ['أحمد', 'بلال', 'جابر']) await api.post('/members', { full_name: n, group_id: g1 });
    for (const n of ['خالد', 'زياد']) await api.post('/members', { full_name: n, group_id: g2 });
    const ms = await api.get('/members');
    const plan = [['2026-11-03', 'الشهر الأول', g1], ['2026-11-10', 'الشهر الأول', g1], ['2026-11-04', 'الشهر الأول', g2],
      ['2026-12-01', 'الشهر الثاني', g1], ['2026-12-08', 'الشهر الثاني', g1]];
    for (const [d, lb, g] of plan) {
      const r = await api.post('/sessions', { group_id: g, date: d, month_label: lb, session_no: 1 });
      await api.put('/sessions/' + r.id, { rows: ms.filter(m => m.group_id === g).map(m => ({ member_id: m.id, state: m.full_name === 'بلال' ? 'غائب' : 'حاضر' })) });
    }
    await api.post('/staff', { name: 'المربّي سالم', group_id: g1 });
    const acc = (id, o) => { window.__store['access/' + id] = { modules: ['manhal'], status: 'active', ...o }; };
    acc('officer', { name: 'المتابع ياسين', role: 'club_followup', club_id: club });
    acc('head', { name: 'الرئيس كريم', role: 'club_manager', club_id: club });
    acc('head2', { name: 'رئيس آخر', role: 'club_manager', club_id: other });
    acc('central', { name: 'المركزي حمزة', role: 'followup' });
    acc('mentor', { name: 'المربّي سالم', role: 'mentor', group_ids: [g1] });
    localStorage.setItem('st', JSON.stringify(window.__store));
    return { club, other, g1, g2 };
  });
  const K1 = 'l:الشهر الأول', K2 = 'l:الشهر الثاني';
  const R = (k) => `${ids.club}|${k}`;
  console.log('seeded');

  // ---------- 1) متابع النادي يكتب ويرفع ----------
  await as('officer');
  console.log('officer nav has cell:', await pg.$$eval('#nav button', b => b.map(x => x.dataset.k).includes('cell')), '| role label:', await pg.$eval('#who', e => e.textContent));
  await M(() => Murtaqa.go('cell')); await shot('cell-board-officer');
  check('board opens the month that is due, not the running one', /الشهر الأول[\s\S]*لم يُكتب/.test(await pg.innerText('#view')) && await pg.getAttribute('[data-cellrep]', 'data-cellrep') === R(K1));
  // ---------- التذكير بتقرير الشهر ----------
  let ib = await inbox();
  check('inbox (officer): last finished month asked for', ib.includes('اكتب تقرير المتابعة وارفعه') && ib.includes('الشهر الأول') && !ib.includes('الشهر الثاني'), ib);
  await pg.click('.inbox-i:has-text("تقرير المتابعة")'); await pg.waitForSelector('#crform');
  check('inbox opens that month', await M(() => Murtaqa.state.arg) === R(K1));
  const due = await M((cid) => { const g = Murtaqa.state.groups.find(x => x.club_id === cid).id, f = Murtaqa.cellDue;
    const s = (...d) => d.map(x => ({ group_id: g, date: x })), l = (...d) => d.map(([x, m]) => ({ group_id: g, date: x, month_label: m }));
    const rep = (period, status) => [{ club_id: cid, period, status }];
    return [f(cid, s('2026-11-05', '2026-11-26'), [], '2026-11-30'), f(cid, s('2026-11-05'), [], '2026-12-01'), f(cid, s('2026-11-05'), [], '2026-12-08'),
      f(cid, s('2026-11-05'), rep('m:2026-11', 'مسوّدة'), '2026-12-02'), f(cid, s('2026-11-05'), rep('m:2026-11', 'عند رئيس النادي'), '2026-12-02'),
      f(cid, l(['2026-11-05', 'أ']), [], '2026-12-02'), f(cid, l(['2026-11-05', 'أ']), [], '2026-12-03'), f(cid, l(['2026-11-05', 'أ']), rep('m:2026-11', 'معتمد'), '2026-12-03'),
      f(cid, s('2026-05-05'), [], '2026-12-03'), f(cid, [], [], '2026-12-03'), f(cid, s('2026-10-05', '2026-12-02'), [], '2026-12-05'), f(cid, s('2026-10-05'), rep('m:2026-11', 'عند رئيس النادي'), '2026-12-05'), f(cid, l(['2026-10-05', 'أ']), [], '2026-12-05')].map(x => x ? x.key + (x.late ? ' late' : '') + (x.begun ? ' begun' : '') : '-'); }, ids.club);
  check('due rules', due.join(',') === '-,m:2026-11,m:2026-11 late,m:2026-11 begun,-,-,l:أ,-,m:2026-11,-,m:2026-11,-,m:2026-11', due.join(','));
  // ---------- لا يضيع ما كُتب في التقرير ----------
  const sumOf = () => M(async (a) => (await Murtaqa.api.get('/cell/report?club_id=' + a.split('|')[0] + '&period=' + encodeURIComponent(a.split('|')[1]))).report.summary || '', R(K1));
  await M(() => Murtaqa.go('cell')); await pg.waitForTimeout(300);
  check('untouched report leaves without asking', !(await pg.$('#leave-ask')) && await M(() => Murtaqa.state.view) === 'cell');
  await M((a) => Murtaqa.go('cell_report', a), R(K1)); await pg.waitForSelector('#crform');
  await pg.fill('#f_summary', 'كتابة لم تُحفظ'); check('report marked unsaved', /لم تُحفظ بعد/.test(await pg.textContent('#cr-state')));
  await shot('cell-report-unsaved', false);
  await pg.selectOption('#cr-period', K2); await pg.waitForSelector('#leave-ask'); await pg.click('#leave-ask [data-b]');
  check('stay: text and month kept', await pg.inputValue('#f_summary') === 'كتابة لم تُحفظ' && await pg.inputValue('#cr-period') === K1);
  await pg.goBack().catch(() => {}); await pg.waitForSelector('#leave-ask'); await pg.click('#leave-ask [data-l]'); await pg.waitForTimeout(400);
  check('phone back asks; leaving returns to the cell, nothing stored', await M(() => Murtaqa.state.view) === 'cell' && await sumOf() === '');
  await M((a) => Murtaqa.go('cell_report', a), R(K1)); await pg.waitForSelector('#crform'); await pg.fill('#f_summary', 'مسوّدة محفوظة');
  await M(() => Murtaqa.go('hub')); await pg.click('#leave-ask [data-s]'); await pg.waitForTimeout(500);
  check('save and leave stores the draft', await M(() => Murtaqa.state.view) === 'hub' && await sumOf() === 'مسوّدة محفوظة');
  ib = await inbox(); check('inbox: a draft asks to be finished', ib.includes('أكمل تقرير المتابعة وارفعه'), ib);
  await M((a) => Murtaqa.go('cell_report', a), R(K1)); await pg.waitForSelector('#crform');
  console.log('submit button:', await pg.$eval('#cr-submit', e => e.textContent.trim()));
  await pg.selectOption(`tr[data-g="${ids.g1}"] [data-rate]`, 'جيّد');
  await pg.fill(`tr[data-g="${ids.g1}"] [data-gnote]`, 'انتظام جيّد، وغياب بلال يحتاج متابعة');
  await pg.selectOption(`tr[data-g="${ids.g2}"] [data-rate]`, 'يحتاج دعمًا');
  await pg.fill('#f_summary', 'شهر أوّل متوسّط: الأنصار منتظم، والفتح اجتمع مرّة واحدة.');
  await pg.fill('#f_concerns', 'فوج الفتح لم يُكمل حصصه.');
  // بلا حفظ يدويّ: التوجيه يحفظ المسوّدة قبل أن يُرسَل
  // توجيه للمربّي من جدول الأفواج
  await pg.click(`[data-gdir="${ids.g1}"]`); await pg.waitForSelector('.modal #f_title');
  await pg.fill('.modal #f_title', 'كتابة تقرير الشهر الأول للفوج');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500);
  await shot('cell-report-officer');
  console.log('after save+directive: rating kept =', await pg.$eval(`tr[data-g="${ids.g1}"] [data-rate]`, e => e.value), '| directives:', await pg.$$eval('.cr-dir', e => e.length));
  await pg.click('#cr-submit'); await pg.click('[data-y]');
  await pg.waitForTimeout(600);
  const r1 = await M((a) => Murtaqa.api.get('/cell/report?club_id=' + a.split('|')[0] + '&period=' + encodeURIComponent(a.split('|')[1])), R(K1));
  console.log('status after submit:', r1.report.status, '| frozen:', r1.frozen, '| snapshot groups:', r1.figures.groups.length);
  check('submitted: no question left behind, reminder gone', !(await inbox()).includes('تقرير المتابعة') && !(await pg.$('#leave-ask')));
  console.log('officer edit after submit:', await tryErr((c, k) => Murtaqa.api.put('/cell/report/' + c, { period: k, summary: 'x' }), ids.club, K1));

  // ---------- 2) رئيس النادي: اعتماد مع توجيه ----------
  await as('head');
  console.log('head badge on cell:', await pg.$eval('#nav [data-k="cell"] .badge', e => e.textContent).catch(() => 'none'), '| label:', await pg.$eval('#who', e => e.textContent));
  console.log('head can edit text?', await tryErr((c, k) => Murtaqa.api.put('/cell/report/' + c, { period: k, summary: 'x' }), ids.club, K1));
  await M(() => Murtaqa.go('cell')); await shot('cell-board-head');
  await pg.click('.cs-inbox [data-cellrep]'); await pg.waitForSelector('#cr-approve');
  console.log('head buttons:', await pg.$$eval('.cr-bar button', b => b.map(x => x.textContent.trim())));
  await shot('cell-report-head');
  await pg.click('#cr-approve'); await pg.waitForSelector('.modal #f_directives');
  await pg.fill('.modal #f_directives', 'زيارة فوج الفتح والجلوس مع مربّيه\nمتابعة غياب بلال مع الوليّ');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(600);
  console.log('toast:', await pg.$$eval('.msg', e => e.map(x => x.textContent).join(' | ')));
  // رئيس نادٍ آخر لا يرى ولا يعتمد
  await as('head2');
  console.log('other head report:', await tryErr((c, k) => Murtaqa.api.get('/cell/report?club_id=' + c + '&period=' + encodeURIComponent(k)), ids.club, K1));

  // ---------- 3) المتابع المركزي: إعادة بملاحظة ----------
  await as('central');
  console.log('central label:', await pg.$eval('#who', e => e.textContent), '| badge:', await pg.$eval('#nav [data-k="cell"] .badge', e => e.textContent).catch(() => 'none'));
  console.log('central writes session?', await tryErr((g) => Murtaqa.api.post('/sessions', { group_id: g, date: '2026-12-20' }), ids.g1));
  await M(() => Murtaqa.go('cell')); await shot('cell-board-central');
  check('cell board: no raw dates', !/\d{4}-\d{2}-\d{2}/.test(await pg.innerText('#view')));
  await M((a) => Murtaqa.go('cell_report', a), R(K1)); await pg.waitForSelector('#cr-return');
  await pg.click('#cr-return'); await pg.waitForSelector('.modal #f_note');
  console.log('return without note:', await (async () => { await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(300); return pg.$eval('.modal .err, .modal .msg', e => e.textContent).catch(() => 'no error shown'); })());
  await pg.fill('.modal #f_note', 'أضِف سبب تعثّر فوج الفتح وخطّة دعم مربّيه.');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(600);
  const r2 = await M((a) => Murtaqa.api.get('/cell/report?club_id=' + a.split('|')[0] + '&period=' + encodeURIComponent(a.split('|')[1])), R(K1));
  console.log('status after central return:', r2.report.status, '| history:', r2.report.history.map(h => h.action).join(' ← '));

  // ---------- 4) المتابع: يرى الإعادة، يعدّل، يعيد الرفع ----------
  await as('officer');
  console.log('officer badge:', await pg.$eval('#nav [data-k="cell"] .badge', e => e.textContent).catch(() => 'none'), '| tasks badge:', await pg.$eval('#nav [data-k="tasks"] .badge', e => e.textContent).catch(() => 'none'));
  await M(() => Murtaqa.go('cell')); await shot('cell-board-returned');
  await pg.click('.cs-inbox.ret [data-cellrep]'); await pg.waitForSelector('#crform');
  console.log('return note shown:', await pg.$eval('.cr-top .msg.err', e => e.textContent.trim()).catch(() => 'none'));
  await pg.fill('#f_proposals', 'زيارة أسبوعية لفوج الفتح، وتكوين لمربّيه في مدرسة الرواحل.');
  await pg.click('#cr-submit'); await pg.click('[data-y]'); await pg.waitForTimeout(600);
  // ينجز توجيهًا من «متابعة المتربّين»
  await M(() => Murtaqa.go('tasks')); await pg.waitForTimeout(500); await shot('cell-tasks-officer');
  await pg.click('[data-tclose]'); await pg.waitForSelector('.modal #f_content');
  await pg.fill('.modal #f_content', 'زرتُ فوج الفتح يوم الجمعة، واتّفقنا على موعد ثابت.'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500);

  // ---------- 5) الرئيس يعتمد ثمّ المركزي يعتمد نهائيًّا ----------
  await as('head');
  await M((a) => Murtaqa.go('cell_report', a), R(K1)); await pg.waitForSelector('#cr-approve');
  await pg.click('#cr-approve'); await pg.waitForSelector('.modal'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500);
  await as('central');
  await M((a) => Murtaqa.go('cell_report', a), R(K1)); await pg.waitForSelector('#cr-approve');
  console.log('central approve label:', await pg.$eval('#cr-approve', e => e.textContent.trim()));
  await pg.click('#cr-approve'); await pg.waitForSelector('.modal'); await pg.fill('.modal #f_note', 'أحسنت المتابعة.'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(600);
  await shot('cell-report-approved');
  const r3 = await M((a) => Murtaqa.api.get('/cell/report?club_id=' + a.split('|')[0] + '&period=' + encodeURIComponent(a.split('|')[1])), R(K1));
  console.log('final status:', r3.report.status, '| buttons:', await pg.$$eval('.cr-bar button', b => b.length));
  console.log('HISTORY:\n  ' + r3.report.history.map(h => `${h.at} ${h.by} (${h.role}): ${h.action}${h.note ? ' — ' + h.note : ''}`).join('\n  '));
  console.log('directives:', JSON.stringify(r3.directives.map(t => [t.title, t.assignee_name, t.status])));
  await M(() => Murtaqa.go('cell')); await shot('cell-board-final');
  console.log('officers table:', await pg.$$eval('.card:last-child tbody tr', r => r.map(x => x.textContent.replace(/\s+/g, ' ').trim())));
  await pg.click('#cr-dl').catch(() => {});
  await M((a) => Murtaqa.go('cell_report', a), R(K1)); await pg.waitForSelector('#cr-dl'); await pg.click('#cr-dl'); await pg.waitForTimeout(300);
  fs.writeFileSync(OUT + '/cell-report.html', await M(() => window.__saved.at(-1).data));
  console.log('download:', await M(() => window.__saved.at(-1).filename));

  // ---------- 6) الشهر الثاني: تظهر توجيهات الشهر السابق ----------
  await as('officer');
  await M((a) => Murtaqa.go('cell_report', a), R(K2)); await pg.waitForSelector('#crform');
  console.log('month 2 prev directives:', await pg.$$eval('.card h3', h => h.map(x => x.textContent).filter(t => t.includes('السابق'))), await pg.$$eval('.card:has(h3:text("السابق")) .cr-dir', e => e.length).catch(() => '?'));
  await shot('cell-report-month2');
  // ---------- شهر لم ينتهِ، والسحب، والنزول، والشهر الصامت ----------
  await M(async (g) => { await Murtaqa.docOf('visits', 'vk').set({ group_id: g.g1, club_id: g.club, date: '2026-12-05', by_id: 'officer', by_name: 'المتابع ياسين', scores: {}, total: 70 }); await Murtaqa.docOf('visits', 'vold').set({ group_id: g.g2, club_id: g.club, date: '2026-11-05', by_id: 'officer', scores: {}, total: 40 }); Murtaqa.render(); }, ids); await pg.waitForTimeout(500);
  const vw = await pg.innerText('#view'); check('visits of this month only, per group', /نُزل إلى 1 من 2/.test(vw) && /5 ديسمبر · 70٪/.test(vw) && !/40٪/.test(vw) && /لم يُزر/.test(vw));
  check('running month announced', /لم ينتهِ «الشهر الثاني» بعد/.test(vw)); await shot('cell-running-month', false);
  await pg.fill('#f_summary', 'حصيلة مبكّرة'); await pg.click('#cr-submit'); await pg.waitForTimeout(250); check('raising early asks first', /الشهر لم ينتهِ/.test(await pg.innerText('body'))); await pg.click('[data-n]'); await pg.waitForTimeout(250);
  const S2 = () => M(async (a) => Murtaqa.api.get('/cell/report?club_id=' + a.split('|')[0] + '&period=' + encodeURIComponent(a.split('|')[1])), R(K2));
  check('and may be put off', (await S2()).report.status !== 'عند رئيس النادي');
  await pg.click('#cr-submit'); await pg.waitForTimeout(250); await pg.click('[data-y]'); await pg.waitForTimeout(350); await pg.click('[data-y]'); await pg.waitForTimeout(600);
  let s2 = await S2(); check('raised, visits frozen with it', s2.report.status === 'عند رئيس النادي' && s2.report.snapshot.groups.find(g => g.id === ids.g1).visits.length === 1 && s2.powers.withdraw);
  await as('head'); await M((a) => Murtaqa.go('cell_report', a), R(K2)); await pg.waitForSelector('#cr-approve'); check('head cannot withdraw', !(await pg.$('#cr-withdraw')) && /ليس|لا يُسحب|عندك/.test(await tryErr((c, k) => Murtaqa.api.post('/cell/report/' + c + '/withdraw', { period: k }), ids.club, K2)));
  const seen = s2.report.history.length;
  await as('officer'); await M((a) => Murtaqa.go('cell_report', a), R(K2)); await pg.waitForSelector('#cr-withdraw'); await shot('cell-withdraw', false); await pg.click('#cr-withdraw'); await pg.waitForTimeout(250); await pg.click('[data-y]'); await pg.waitForTimeout(500);
  s2 = await S2(); check('withdrawn: back to a live draft, text kept', s2.report.status === 'مسوّدة' && !s2.frozen && s2.report.summary === 'حصيلة مبكّرة' && !!(await pg.$('#crform')));
  await as('head'); check('head: withdrawn report cannot be approved', /ليس هذا التقرير/.test(await tryErr((c, k) => Murtaqa.api.post('/cell/report/' + c + '/review', { period: k, decision: 'approve' }), ids.club, K2)));
  await as('officer'); await M((c, ) => Murtaqa.api.post('/cell/report/' + c[0] + '/submit', { period: c[1], summary: 'حصيلة ثانية' }), [ids.club, K2]);
  await as('head'); check('head: an older copy cannot be approved', /تغيّر التقرير بعد أن فتحته/.test(await tryErr((c, k, n) => Murtaqa.api.post('/cell/report/' + c + '/review', { period: k, decision: 'approve', seen: n }), ids.club, K2, seen)));
  await M((c) => Murtaqa.api.post('/cell/report/' + c[0] + '/review', { period: c[1], decision: 'approve' }), [ids.club, K2]);
  await as('officer'); check('officer: no withdrawing once approved', /بعد أن اعتُمد/.test(await tryErr((c, k) => Murtaqa.api.post('/cell/report/' + c + '/withdraw', { period: k }), ids.club, K2)));
  // نادٍ اجتمع في أكتوبر وديسمبر، ولم يجتمع في نوفمبر
  await M(async (o) => { await Murtaqa.docOf('groups', 'gs').set({ name: 'فوج الصمت', club_id: o, status: 'نشط' }); await Murtaqa.docOf('sessions', 'q1').set({ group_id: 'gs', date: '2026-10-10', rows: {} }); await Murtaqa.docOf('sessions', 'q2').set({ group_id: 'gs', date: '2026-12-10', rows: {} });
    await Murtaqa.docOf('access', 'off2').set({ name: 'متابع ثانٍ', role: 'club_followup', club_id: o, modules: ['manhal'], status: 'active' }); }, ids.other);
  await as('off2'); ib = await inbox(); check('month without any session is asked for', /نوفمبر 2026/.test(ib), ib); await pg.click('.inbox-i:has-text("تقرير المتابعة")'); await pg.waitForSelector('#crform');
  check('and opens, listed among the months, saying so', /لم تُسجَّل في هذا الشهر أيّ حصّة/.test(await pg.innerText('#view')) && await pg.inputValue('#cr-period') === 'm:2026-11'); await shot('cell-silent', false);
  await M((o) => Murtaqa.go('cell_report', o), ids.other); await pg.waitForTimeout(500); check('no month given: the due one', await pg.inputValue('#cr-period') === 'm:2026-11');
  await M(async () => { for (const p of ['groups/gs', 'sessions/q1', 'sessions/q2', 'access/off2']) await Murtaqa.docOf(...p.split('/')).delete(); });
  // ---------- 7) المربّي ----------
  await as('mentor');
  console.log('mentor nav has cell:', await pg.$$eval('#nav button', b => b.map(x => x.dataset.k).includes('cell')));
  console.log('mentor cell report:', await tryErr((c, k) => Murtaqa.api.get('/cell/report?club_id=' + c + '&period=' + encodeURIComponent(k)), ids.club, K1));
  const mt = await M(() => Murtaqa.api.get('/tasks?mine=1'));
  console.log('mentor directives:', JSON.stringify(mt.map(t => [t.kind, t.title, t.status])));
  await M(() => Murtaqa.go('tasks')); await shot('cell-tasks-mentor');
  await pg.click('[data-tclose]'); await pg.waitForSelector('.modal #f_content'); await pg.fill('.modal #f_content', 'كتبتُ التقرير.'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400);
  console.log('mentor closed:', JSON.stringify((await M(() => Murtaqa.api.get('/tasks?mine=1'))).map(t => t.status)));
  console.log('mentor monthly counts exclude directives:', JSON.stringify(await M((g) => Murtaqa.api.get('/reports/monthly?group_id=' + g + '&period=' + encodeURIComponent('l:الشهر الأول')).then(r => [r.summary.tasks_opened, r.summary.tasks_open]), ids.g1)));
  // ---------- تاريخ النزول مقروء ----------
  await as('officer'); await M(async (g) => { await Murtaqa.docOf('visits', 'v1').set({ group_id: g.g1, club_id: g.club, date: '2026-12-03', by_id: 'officer', by_name: 'المتابع ياسين', scores: {} }); Murtaqa.go('visit', 'v1'); }, ids);
  await pg.waitForTimeout(500); const vt = await pg.innerText('#view');
  check('visit: readable date', vt.includes('3 ديسمبر 2026') && !/\d{4}-\d{2}-\d{2}/.test(vt), (vt.match(/.{0,15}\d{4}-\d{2}-\d{2}/) || [''])[0]);
  // ---------- 8) الهاتف ----------
  await as('head'); await pg.setViewportSize({ width: 390, height: 844 });
  await M(() => Murtaqa.go('cell')); await shot('cell-phone-board');
  await M((a) => Murtaqa.go('cell_report', a), R(K1)); await shot('cell-phone-report', false);
  console.log('phone width:', await M(() => document.documentElement.scrollWidth));
  // ---------- 9) النسخة الاحتياطية تشمل التقارير ----------
  await as('owner');
  console.log('backup has cell_reports:', await M(() => Murtaqa.api.get('/backup').then(b => (b.data.cell_reports || []).length)));
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
