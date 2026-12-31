// اختبار مكتب النادي: الصفات الجديدة ونطاقها، الدليل والميثاق، الاجتماعات وقراراتها، بطاقة النشاط، الإعلام، المداومة، تقارير المكتب
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8772);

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
  const names = { owner: 'المدير', head: 'الرئيس كريم', sec: 'الكاتب سمير', act: 'منشّط الأنشطة', media: 'الإعلامي مراد', duty: 'المداوم نبيل', mentor: 'المربّي سالم', other: 'رئيس آخر', awl: 'مسؤول أوتاد المركزي', ctr: 'المركزي حمزة' };
  const user = { me: async () => ({ name: names[role] }), isOwner: async () => role === 'owner', id: async () => role };
  window.__saved = [];
  const dl = { save: async (o) => { window.__saved.push(o); } };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? dl : null };
  window.open = () => null;
})();`;

const log = (...a) => console.log(...a);
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? '  — ' + extra : '')); };

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1200, height: 900 }, timezoneId: 'Africa/Algiers' });
  const errors = [];
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx.addInitScript('window.MQ_MEDIA_TRACK = true;' + MOCK);
  const pg = await ctx.newPage(); await pg.clock.setFixedTime('2026-12-31T10:00:00Z');
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message));
  pg.on('console', m => m.type() === 'error' && errors.push('CONSOLE ' + m.text()));
  const M = (fn, ...a) => pg.evaluate(fn, ...a);
  const shot = async (n, full = true) => { await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: full }); };
  const as = async (role) => { await M((r) => localStorage.setItem('role', r), role); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(250); };
  const go = async (v, a) => { await M(([v, a]) => Murtaqa.go(v, a), [v, a ?? null]); await pg.waitForTimeout(350); };
  const appr = async () => { await pg.click('[data-aappr]'); await pg.waitForTimeout(250); if (await pg.$('[data-y]')) await pg.click('[data-y]'); };
  const err = async () => (await pg.$$eval('body > .msg', e => e.map(x => x.textContent).join(' | ')).catch(() => ''));

  await pg.goto('http://localhost:8772/'); await pg.waitForSelector('#app:not(.hidden)');
  const ids = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'نادي الفتح' }); await api.post('/clubs', { name: 'نادي النور' }); await Murtaqa.loadRefs();
    const club = Murtaqa.state.clubs.find(c => c.name === 'نادي الفتح').id, other = Murtaqa.state.clubs.find(c => c.name === 'نادي النور').id;
    await api.post('/groups', { name: 'فوج الأنصار', club_id: club, level: 'بنيان' }); await Murtaqa.loadRefs();
    const g1 = Murtaqa.state.groups.find(g => g.name === 'فوج الأنصار').id;
    for (const n of ['أحمد', 'بلال']) await api.post('/members', { full_name: n, group_id: g1 });
    const acc = (id, o) => { window.__store['access/' + id] = { modules: ['manhal'], status: 'active', ...o }; };
    acc('head', { name: 'الرئيس كريم', role: 'club_manager', roles: ['club_manager'], club_id: club });
    acc('sec', { name: 'الكاتب سمير', role: 'secretary', roles: ['secretary'], club_id: club });
    acc('act', { name: 'منشّط الأنشطة', role: 'activities', roles: ['activities'], club_id: club });
    acc('trn', { name: 'أيمن', role: 'training', roles: ['training'], club_id: club, modules: ['rawahil'] });
    acc('sab', { name: 'طارق', role: 'sabili_lead', roles: ['sabili_lead'], club_id: club, modules: ['sabili'] });
    acc('media', { name: 'الإعلامي مراد', role: 'media', roles: ['media'], club_id: club });
    acc('duty', { name: 'المداوم نبيل', role: 'duty', roles: ['duty'], club_id: club });
    acc('mentor', { name: 'المربّي سالم', role: 'mentor', roles: ['mentor'], group_ids: [g1], club_id: club });
    acc('other', { name: 'رئيس آخر', role: 'club_manager', roles: ['club_manager'], club_id: other });
    acc('awl', { name: 'مسؤول أوتاد المركزي', role: 'awtad_lead', roles: ['awtad_lead'], modules: [] });
    localStorage.setItem('st', JSON.stringify(window.__store));
    return { club, other, g1 };
  });
  log('seeded');

  // ---------- 1) الدليل: الإدارة تنشئه وتعدّله ----------
  await go('guide'); await pg.click('[data-gstart]'); await pg.waitForTimeout(500);
  check('guide skeleton created', await M(async () => !!(await Murtaqa.oneOf('guide', 'club'))));
  await M(async () => {
    const g = await Murtaqa.oneOf('guide', 'club'); delete g.id;
    for (const s of g.sections) for (const p of s.parts) {
      if (p.post === 'activities') p.items = ['إعداد رزنامة الأنشطة', 'تقييم الأنشطة'];
      if (p.post === 'duty') p.items = ['فتح المقرّ', 'إغلاق المقرّ بعد التأكّد من سلامته'];
      if (p.kind === 'charter') p.items = ['الإخلاص في العمل', 'الالتزام بالمواعيد', 'المحافظة على خصوصية المتربّين'];
    }
    await Murtaqa.docOf('guide', 'club').set(g);
  });
  await go('guide');
  await pg.click('[data-gedit="0"]'); await pg.waitForSelector('.modal [name=pi_0]');
  await pg.fill('.modal [name=pi_0]', 'بناء جيل صالح\nتأهيل المربّين');
  await pg.fill('.modal [name=note]', 'أضفت أهداف النادي');
  await pg.click('.modal .foot [data-i="1"]'); await pg.waitForTimeout(500);
  const g1 = await M(async () => await Murtaqa.oneOf('guide', 'club'));
  check('guide section edited + history', g1.sections[0].parts[0].items.length === 2 && g1.history[0].note === 'أضفت أهداف النادي');
  await shot('office-guide');

  // ---------- 2) نطاق صفات المكتب ----------
  await as('duty');
  const dv = await M(() => Murtaqa.allowedViews());
  check('duty: office views, no member pages', dv.includes('duty') && dv.includes('office') && !dv.includes('members') && !dv.includes('dashboard') && !dv.includes('tg'), dv.join(','));
  check('duty: role label', (await pg.$eval('#who', e => e.textContent)).includes('المداوم'));
  check('duty: hub CTA is office', await pg.$eval('.pill-cta', e => e.dataset.go === 'office'));
  await go('members'); check('duty: members blocked', await M(() => Murtaqa.state.view) === 'hub');
  await as('media');
  const mv = await M(() => Murtaqa.allowedViews());
  check('media: tg yes, duty no', mv.includes('tg') && !mv.includes('duty'));
  await as('mentor');
  const tv = await M(() => Murtaqa.allowedViews());
  check('mentor: activities yes, office no', tv.includes('activities') && !tv.includes('office') && !tv.includes('meetings'));

  // ---------- 3) الميثاق ومكتبي ----------
  await as('act');
  await go('hub'); check('hub: charter asked for in my tasks', !!(await pg.waitForSelector('#hub-office .inbox-i:has-text("ميثاق")', { timeout: 4000 }).catch(() => null)));
  await go('office'); await shot('office-mine-act');
  check('office: my duties from guide', (await pg.$$eval('.of-duties li', e => e.length)) === 2);
  await pg.click('[data-sign]'); await pg.waitForSelector('.modal [name=ok]');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(300);
  check('charter needs tick', (await M(async () => await Murtaqa.oneOf('pledges', 'act'))) === null);
  await pg.check('.modal [name=ok]'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400);
  check('charter signed', !!(await M(async () => await Murtaqa.oneOf('pledges', 'act'))));

  // ---------- 4) الاجتماع: الحضور والقرارات تصير مهامّ ----------
  await as('head');
  await go('meetings'); await pg.click('[data-mnew]'); await pg.waitForSelector('.modal [name=kind]');
  await pg.selectOption('.modal [name=kind]', 'اجتماع شهري');
  await pg.fill('.modal [name=place]', 'مقرّ النادي');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('#mform');
  const mid = await M(() => Murtaqa.state.arg);
  const inv = await pg.$$eval('[name=att]', e => e.map(x => x.dataset.k));
  check('meeting: office invited (not mentor)', inv.includes('sec') && inv.includes('duty') && !inv.includes('mentor'), inv.join(','));
  check('meeting: template agenda', (await pg.$$eval('[data-ag]', e => e.length)) === 5);
  await pg.click('[data-dcadd]'); await pg.waitForTimeout(400);
  await pg.fill('[data-dc] [name=dc_t]', 'إعداد رزنامة الفصل الثاني');
  await pg.selectOption('[data-dc] [name=dc_o]', { label: 'منشّط الأنشطة (مسؤول الأنشطة)' });
  await pg.fill('[data-dc] [name=dc_d]', '2027-01-15');
  await pg.click('[data-allp]');
  await pg.selectOption('[name=att][data-k="duty"]', 'غائب بعذر');
  await pg.fill('[name=summary]', 'قُيّم الشهر ووُزّعت مهامّ الشهر القادم.');
  await pg.click('[data-mheld]'); await pg.waitForTimeout(600);
  const m1 = await M(async (id) => await Murtaqa.oneOf('meetings', id), mid);
  const t1 = await M(async () => (await Murtaqa.rowsOf('tasks')).filter(t => t.kind === 'office'));
  check('meeting held + decision task', m1.status === 'منعقد' && t1.length === 1 && t1[0].assignee_id === 'act' && m1.decisions[0].task_id === t1[0].id);
  check('meeting: attendance saved', m1.att.duty === 'غائب بعذر' && m1.att.sec === 'حاضر');
  await shot('office-meeting');
  await pg.click('[data-mok]'); await pg.waitForTimeout(400);
  check('minutes approved', (await M(async (id) => await Murtaqa.oneOf('meetings', id), mid)).status === 'معتمد');
  // رئيس نادٍ آخر لا يرى
  await as('other');
  await go('meeting', mid);
  check('other club cannot open meeting', !!(await pg.$('.msg.err')));

  // ---------- 5) المكلَّف ينجز القرار ----------
  await as('act');
  await go('tasks');
  check('act sees decision task', (await pg.$$eval('[data-tclose]', e => e.length)) === 1);
  await pg.click('[data-tclose]'); await pg.waitForSelector('.modal [name=content]');
  await pg.fill('.modal [name=content]', 'أُعدّت الرزنامة وعُرضت على الرئيس');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400);
  check('decision done', (await M(async () => (await Murtaqa.rowsOf('tasks')).find(t => t.kind === 'office'))).status === 'أُنجزت');

  // ---------- 6) بطاقة النشاط ----------
  await go('activities'); await pg.click('[data-anew]'); await pg.waitForSelector('.modal [name=title]');
  await pg.fill('.modal [name=title]', 'خرجة إلى الواحة');
  await pg.selectOption('.modal [name=kind]', 'خرجة');
  await pg.fill('.modal [name=start]', '2026-12-10');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('#aform');
  const aid = await M(() => Murtaqa.state.arg);
  await pg.fill('[name=goals]', 'تقوية الأخوّة\nالتأمّل في خلق الله');
  await pg.click('[data-lgdef]'); await pg.waitForTimeout(400);
  await pg.waitForTimeout(400); const nlg = await pg.$$eval('[data-lg]', e => e.length); check('logistics suggested', nlg === 6, String(nlg));
  await pg.check('[name=sf_consent]');
  await pg.click('[data-asave]'); await pg.waitForTimeout(400);
  const a1 = await M(async (id) => await Murtaqa.oneOf('activities', id), aid);
  check('activity saved', a1.goals.length === 2 && a1.safety.consent === 1 && a1.status === 'مقترح');
  check('activities officer cannot approve', !(await pg.$('[data-aappr]')));
  await as('head'); await go('activity', aid);
  await appr(); await pg.waitForTimeout(400);
  await go('activity', aid);
  check('approved; past date opens evaluation', (await M(async (id) => (await Murtaqa.oneOf('activities', id)).status, aid)) === 'معتمد' && !!(await pg.$('[name=ev_actual]')));
  await pg.fill('[name=ev_actual]', '14'); await pg.selectOption('[name=ev_rating]', 'جيّد'); await pg.selectOption('[name=ev_g0]', 'تحقّق');
  await pg.fill('[name=ev_good]', 'انضباط الرواحل في الطريق');
  await pg.click('[data-aeval]'); await pg.waitForTimeout(400);
  const a2 = await M(async (id) => await Murtaqa.oneOf('activities', id), aid);
  check('evaluated', a2.status === 'مقيَّم' && a2.eval.actual === 14 && a2.eval.goals[0] === 'تحقّق' && a2.logistics.length === 6, JSON.stringify({ s: a2.status, e: a2.eval, l: a2.logistics.length }));
  await shot('office-activity');

  // ---------- 7) الإعلام ----------
  await as('media'); await go('activity', aid);
  await pg.click('[data-atg]'); await pg.waitForTimeout(600);
  check('coverage drafted from activity', await M(() => Murtaqa.state.view) === 'tg' && (await M(async () => (await Murtaqa.rowsOf('tg_posts')).length)) === 1);
  await pg.click('[data-tcfg]'); await pg.waitForSelector('.modal [name=tg]');
  await pg.fill('.modal [name=tg]', '@nadi_alfath'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400);
  await pg.click('[data-tedit]'); await pg.waitForSelector('.modal [name=status]');
  await pg.selectOption('.modal [name=status]', 'منشور');
  await pg.click('.modal .foot [data-i="1"]'); await pg.waitForTimeout(300);
  check('privacy: photos need consent', (await M(async () => (await Murtaqa.rowsOf('tg_posts'))[0].status)) === 'فكرة', await err());
  await pg.check('.modal [name=consent]'); await pg.click('.modal .foot [data-i="1"]'); await pg.waitForTimeout(400);
  check('published with consent', (await M(async () => (await Murtaqa.rowsOf('tg_posts'))[0].status)) === 'منشور');
  await shot('office-tg');

  // ---------- 8) المداومة ----------
  await as('duty'); await go('duty');
  await pg.click('[data-dopen]'); await pg.waitForSelector('#dcard');
  await pg.fill('#f_vn', 'وليّ أحمد'); await pg.click('[data-vadd]'); await pg.waitForTimeout(400);
  await pg.fill('#f_faults', 'عطل في إنارة القاعة الكبرى');
  await pg.click('[data-dreport]'); await pg.waitForSelector('.modal [name=to]'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500);
  const ft = await M(async () => (await Murtaqa.rowsOf('tasks')).find(t => t.source === 'duty'));
  check('fault became task for head', !!ft && ft.assignee_id === 'head');
  await pg.fill('#f_handover', 'المفتاح الاحتياطي عند الرئيس');
  await pg.click('[data-dclose]'); await pg.waitForTimeout(300);
  check('close needs safety tick', (await M(async () => (await Murtaqa.rowsOf('duty_log'))[0].status)) === 'مفتوح');
  await pg.check('[name=safe]'); await pg.click('[data-dclose]'); await pg.waitForTimeout(400);
  const dl = await M(async () => (await Murtaqa.rowsOf('duty_log'))[0]);
  check('duty closed', dl.status === 'مُغلق' && dl.visitors.length === 1 && dl.handover && dl.close);
  await go('duty'); check('handover shown next time', (await pg.$eval('.msg.info', e => e.textContent).catch(() => '')).includes('المفتاح الاحتياطي'));
  await shot('office-duty');
  // المداوم الإداريّ: يُكلَّف فيستلم الحضور والتقارير بالعدد، ومن لم يُكلَّف لا يرى شيئًا
  check('duty: no desk unless entrusted', !(await pg.$('#desk')) && !(await pg.$('[data-desk]')));
  await M(async () => { const g = Murtaqa.state.groups.find(x => x.name === 'فوج الأنصار') || (await Murtaqa.rowsOf('groups')).find(x => x.name === 'فوج الأنصار'), n = { ...g }; delete n.id; await Murtaqa.docOf('groups', g.id).set({ ...n, meeting_day: Murtaqa.WEEK[new Date(Murtaqa.today() + 'T12:00:00').getDay()], meeting_time: '15:00' });
    await Murtaqa.docOf('circles', 'dkc').set({ name: 'حلقة الفجر', club_id: g.club_id, day: Murtaqa.WEEK[(new Date(Murtaqa.today() + 'T12:00:00').getDay() + 2) % 7], riwaya: 'ورش' }); });
  await as('head'); await go('duty'); await pg.click('[data-desk]'); await pg.waitForSelector('.modal [name=dk_0]'); await pg.click('.modal .chip:has-text("المداوم نبيل")'); await shot('office-desk-who'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400);
  await as('duty'); await go('duty'); await pg.click('[data-dopen]'); await pg.waitForSelector('#desk');
  check('desk: today group listed, other-day circle not', await pg.$$eval('#desk [data-t]', l => l.map(x => x.dataset.t).join()) === 'فوج الأنصار' && !(await pg.isVisible('#desk [data-n]')));
  await pg.click('#desk .chip:has([data-att])'); await pg.fill('#desk [data-n]', '9'); await pg.fill('#desk [data-of]', '7'); await pg.click('[data-dsave]'); await pg.waitForTimeout(250);
  check('desk: present cannot exceed total', !(await M(async () => (await Murtaqa.rowsOf('duty_log')).some(l => l.got))));
  await pg.fill('#desk [data-of]', '12'); await pg.selectOption('#dk-add', { index: 1 }); await pg.click('#desk li:nth-child(2) .chip:has([data-rep])'); await pg.click('[data-dsave]'); await pg.waitForTimeout(400);
  const dg = await M(async () => (await Murtaqa.rowsOf('duty_log')).find(l => l.got));
  check('desk: saved by numbers', JSON.stringify(Object.values(dg.got)) === JSON.stringify([{ t: 'فوج الأنصار', att: 1, n: 9, of: 12 }, { t: 'حلقة الفجر', rep: 1 }]), JSON.stringify(dg.got)); await shot('office-desk');
  await pg.setViewportSize({ width: 360, height: 780 }); await pg.waitForTimeout(200); check('desk: phone fits', await M(() => document.documentElement.scrollWidth) <= 361); await shot('office-desk-m'); await pg.setViewportSize({ width: 1180, height: 820 });
  check('desk: opens no member pages', !(await M(() => Murtaqa.allowedViews().includes('members'))));
  await pg.check('[name=safe]'); await pg.click('[data-dclose]'); await pg.waitForTimeout(400); await as('head'); await go('duty'); await pg.click(`[data-dsee="${dg.id}"]`); await pg.waitForSelector('.modal'); check('desk: head reads it', (await pg.textContent('.modal')).includes('الحضور 9 من 12')); await M(() => { document.querySelector('#modal-root').innerHTML = ''; });
  await M(async (id) => { delete window.__store['duty_log/' + id]; delete window.__store['circles/dkc']; localStorage.setItem('st', JSON.stringify(window.__store)); }, dg.id); await as('duty'); await go('duty');

  // ---------- 9) التقارير ----------
  await as('act'); await go('creports');
  const mo = await M(() => Murtaqa.today().slice(0, 7));
  await go('creport', `${ids.club}|${mo}|activities`);
  check('activities report editable', !!(await pg.$('[name=programs]')));
  await pg.fill('[name=programs]', 'خرجة إلى الواحة'); await pg.click('[data-crup]'); await pg.waitForTimeout(400);
  await go('creport', `${ids.club}|${mo}|media`);
  check('act cannot write media report', !(await pg.$('[name=posts]')));
  await as('head'); await go('creport', `${ids.club}|${mo}|general`);
  check('general shows post report', (await pg.$$eval('.cr-part', e => e.filter(x => x.textContent.includes('خرجة إلى الواحة')).length)) === 1);
  await pg.fill('[name=summary]', 'شهر منتظم'); await pg.click('[data-crup]'); await pg.waitForTimeout(400);
  await shot('office-report-general');
  await as('owner'); await go('creport', `${ids.club}|${mo}|general`);
  await pg.click('[data-crok]'); await pg.waitForTimeout(400);
  check('central approved general', (await M(async (a) => (await Murtaqa.rowsOf('office_reports')).find(r => r.post === 'general').status, null)) === 'معتمد');

  // ---------- 9ب) أوتاد للنشاطات والرحلات: سجلّ واحد، واعتماد على مرحلتين للمبيت ----------
  check('field kind went to awtad', (await M(async (id) => (await Murtaqa.oneOf('activities', id)).project, aid)) === 'awtad');
  await as('act');
  check('act: awtad allowed', (await M(() => Murtaqa.allowedViews())).includes('awtad'));
  await go('awtad'); await pg.click('[data-awnew]'); await pg.waitForSelector('.modal [name=title]');
  const fut = await M(() => [Murtaqa.daysAgo(-10), Murtaqa.daysAgo(-11)]);
  await pg.fill('.modal [name=title]', 'مبيت الأخوّة'); await pg.selectOption('.modal [name=kind]', 'مبيت');
  await pg.fill('.modal [name=start]', fut[0]); await pg.fill('.modal [name=end]', fut[1]);
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('#aform');
  const wid = await M(() => Murtaqa.state.arg);
  await pg.click('[data-ptpick]'); await pg.waitForSelector('.modal [data-pall]');
  await pg.click('.modal [data-pall]'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500);
  check('participants from groups', (await pg.$$eval('[data-pt]', e => e.length)) === 2);
  await pg.click('[data-ptadd]'); await pg.waitForTimeout(400);
  await pg.fill('[data-pt]:nth-child(3) [name=pt_n]', 'ضيف من الحيّ');
  for (const i of [1, 2]) await pg.selectOption(`[data-pt]:nth-child(${i}) [name=pt_s]`, 'مؤكَّد');
  await pg.check('[data-pt]:nth-child(1) [name=pt_c]');
  check('member guardian phone: not shown to activities officer, not copied to the card', !(await pg.$('[data-pt]:nth-child(1) [name=pt_ph]')) && (await pg.textContent('[data-pt]:nth-child(1)')).includes('عند مربّيه'));
  await pg.fill('[data-pt]:nth-child(3) [name=pt_ph]', '0550000000');
  await pg.fill('[data-pt]:nth-child(1) [name=pt_t]', 'مجموعة الصدّيق');
  await pg.selectOption('[data-pt]:nth-child(3) [name=pt_s]', 'معتذر');
  await pg.click('[data-sfadd]'); await pg.waitForTimeout(400);
  await pg.fill('[data-sf] [name=sf_n]', 'المربّي سالم');
  await pg.click('[data-pgadd]'); await pg.waitForTimeout(400);
  await pg.selectOption('[data-pg] [name=pg_d]', '2'); await pg.fill('[data-pg] [name=pg_h]', '05:30'); await pg.fill('[data-pg] [name=pg_t]', 'صلاة الفجر وأذكار الصباح');
  await pg.fill('[name=gather_place]', 'مقرّ النادي'); await pg.fill('[name=packing]', 'غطاء\nمصحف');
  await pg.click('[data-asave]'); await pg.waitForTimeout(500);
  const w1 = await M(async (id) => await Murtaqa.oneOf('activities', id), wid);
  check('awtad card saved', w1.project === 'awtad' && w1.participants.length === 3 && w1.participants[0].consent === 1 && w1.participants[0].group === 'فوج الأنصار'
    && w1.participants[2].name === 'ضيف من الحيّ' && w1.staff.length === 1 && w1.program[0].day === 2 && w1.packing.length === 2, JSON.stringify(w1.participants));
  await shot('awtad-activity');
  // الرئيس يعتمد، فيبقى ينتظر أوتاد المركزي
  await as('head'); await go('activity', wid);
  await appr(); await pg.waitForTimeout(400);
  const w2 = await M(async (id) => await Murtaqa.oneOf('activities', id), wid);
  check('overnight: club approved, waits central', w2.status === 'مقترح' && !!w2.club_ok && !w2.central_ok);
  await go('activity', wid); check('head cannot approve twice', !(await pg.$('[data-aappr]')));
  check('health notes are never stored', !(await pg.$('[name=pt_h]')) && !JSON.stringify(w2.participants).includes('health'));
  await go('activities');
  check('head follows awtad in club calendar', (await pg.$$eval('.a-attn', e => e.map(x => x.textContent).join(' '))).includes('ينتظر اعتماد أوتاد المركزي'));
  await shot('awtad-head-calendar');
  // المربّي لا يرى أوتاد، ورئيس نادٍ آخر لا يفتح البطاقة
  await as('mentor'); check('mentor: no awtad', !(await M(() => Murtaqa.allowedViews())).includes('awtad'));
  await go('activity', wid); check('mentor (same club) sees card without guardian phone', !(await pg.$('[name=pt_ph]')) && !(await pg.content()).includes('0550000000'));
  await as('other'); await go('activity', wid); check('other club blocked', !!(await pg.$('.msg.err')));
  await as('owner'); await go('awtad');
  check('central sees attention', (await pg.$$eval('.a-attn', e => e.map(x => x.textContent).join(' '))).includes('ينتظر اعتماد أوتاد المركزي'));
  await go('activity', wid); await appr(); await pg.waitForTimeout(400);
  check('central approved', (await M(async (id) => (await Murtaqa.oneOf('activities', id)).status, wid)) === 'معتمد');
  await go('awtad');
  check('attention: consent missing', (await pg.$$eval('.a-attn', e => e.map(x => x.textContent).join(' '))).includes('أذونات أولياء ناقصة: 1'));
  await shot('awtad-page');
  // التعداد
  await as('act'); await go('activity', wid);
  await pg.check('.a-roll tbody tr:nth-child(1) [name=ro]'); await pg.waitForTimeout(250);
  const r2 = '.a-roll tbody tr:nth-child(2)'; check('roll shows who has no consent', await pg.isVisible(r2 + ' [data-nc]') && !(await pg.isVisible('.a-roll tbody tr:nth-child(1) [data-nc]')));
  await pg.click(r2 + ' [name=ro]'); await pg.waitForSelector('.modal [data-n]'); check('departing without consent asks by name', /لا إذن مسجَّلًا/.test(await pg.innerText('.modal'))); await shot('awtad-consent', false);
  await pg.click('.modal [data-n]'); await pg.waitForTimeout(200);
  check('going back: not counted as departed', !(await pg.isChecked(r2 + ' [name=ro]')) && Object.keys((await M(async (id) => await Murtaqa.oneOf('activities', id), wid)).roll.out).length === 1);
  await pg.click(r2 + ' [name=ro]'); await pg.click('.modal [data-y]'); await pg.waitForTimeout(300);
  check('confirmed: consent and departure stored together', (await M(async (id) => { const a = await Murtaqa.oneOf('activities', id); return a.participants[1].consent === 1 && !!a.roll.out[a.participants[1].k]; }, wid)) && !(await pg.isVisible(r2 + ' [data-nc]')));
  await pg.check('.a-roll tbody tr:nth-child(1) [name=rb]'); await pg.waitForTimeout(400);
  const w3 = await M(async (id) => await Murtaqa.oneOf('activities', id), wid);
  check('roll saved', Object.keys(w3.roll.out).length === 2 && Object.keys(w3.roll.back).length === 1 && w3.participants.length === 3);
  await go('awtad');
  check('attention: missing return', (await pg.$$eval('.a-attn', e => e.map(x => x.textContent).join(' '))).includes('لم يُسجَّل رجوع 1'));
  await pg.setViewportSize({ width: 390, height: 844 }); await go('activity', wid); await shot('awtad-roll-phone'); await pg.setViewportSize({ width: 1200, height: 900 });
  const hc = await M(async () => await Murtaqa.api.get('/hub/counts'));
  check('hub counts awtad', hc.awtad && /^مشاركتان/.test(hc.awtad[1][1]), JSON.stringify(hc.awtad));

  // ---------- 9ج) المواعيد القادمة، وربط الإعلام بمادّة هذه سبيلي، وتقييم النادي ----------
  await M(async (c) => {
    await Murtaqa.docOf('meetings', 'mfut').set({ club_id: c, kind: 'اجتماع دوري', title: 'اجتماع الأسبوع القادم', date: Murtaqa.daysAgo(-3), status: 'مبرمج', invitees: [] });
    await Murtaqa.docOf('activities', 'afut').set({ club_id: c, project: 'club', kind: 'ثقافي', title: 'مسابقة ثقافية', start: Murtaqa.daysAgo(-4), status: 'معتمد' });
    await Murtaqa.docOf('media', 'md1').set({ title: 'فتية عظماء: مصعب بن عمير', series: 'فتية عظماء', status: 'جاهزة' });
  }, ids.club);
  await as('head');
  const ag = await M(async () => (await Murtaqa.api.get('/agenda')).map(x => x.t).join(' | '));
  check('agenda: meeting + club activity', ag.includes('اجتماع الأسبوع القادم') && ag.includes('نشاط: مسابقة ثقافية'), ag);
  await as('media'); await go('tg'); await pg.click('[data-tnew]'); await pg.waitForSelector('.modal [name=media_id]');
  await pg.fill('.modal [name=title]', 'نشر حلقة مصعب'); await pg.selectOption('.modal [name=media_id]', 'md1'); await pg.selectOption('.modal [name=status]', 'منشور');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500);
  check('sabili media marked published', (await M(async () => (await Murtaqa.oneOf('media', 'md1')).status)) === 'نُشرت', await err());
  await as('head'); await go('ceval'); await pg.waitForSelector('#ceform');
  check('eval: five domains with figures', (await pg.$$eval('.ce-dom .cr-auto', e => e.length)) === 5);
  for (const k of ['edu', 'mentors', 'org', 'act']) await pg.selectOption(`[name=r_${k}]`, 'جيّد');
  await pg.click('[data-ceup]'); await pg.waitForTimeout(300);
  check('eval: needs all five', !(await M(async (c) => (await Murtaqa.rowsOf('club_evals')).length, ids.club)));
  await pg.selectOption('[name=r_admin]', 'مقبول'); await pg.fill('[name=n_edu]', 'انتظام جيّد في فوج الأنصار');
  await pg.fill('[name=i_give]', 'تطوّع رواحل في تنظيم الخرجة'); await pg.fill('[name=plan]', 'رفع نسبة الحضور\nنزول ميداني لكلّ فوج');
  await pg.click('[data-ceup]'); await pg.waitForTimeout(500);
  const ev1 = await M(async () => (await Murtaqa.rowsOf('club_evals'))[0]);
  check('eval submitted', ev1 && ev1.status === 'عند المتابع المركزي' && ev1.self.admin === 'مقبول' && ev1.plan.length === 2, JSON.stringify(ev1 && ev1.status));
  await shot('office-eval');
  await as('owner'); await M((c) => sessionStorage.setItem('mq-oclub', c), ids.club); await go('ceval');
  await pg.selectOption('[name=c_org]', 'ممتاز'); await pg.click('[data-ceok]'); await pg.waitForTimeout(500);
  const ev2 = await M(async () => (await Murtaqa.rowsOf('club_evals'))[0]);
  check('eval approved by central', ev2.status === 'معتمد' && ev2.central.ratings.org === 'ممتاز' && ev2.central.ratings.edu === 'جيّد');
  await as('head'); await go('ceval'); await pg.click('[data-ceplan]'); await pg.waitForTimeout(600);
  check('plan became tasks', (await M(async () => (await Murtaqa.rowsOf('tasks')).filter(t => t.source === 'eval').length)) === 2);

  // ---------- 9د) التبسيط: «الخطوة التالية»، ومهامّي، وصفة أوتاد المركزي، والقوالب، والسلّم الموحّد ----------
  await M(async (c) => {
    await Murtaqa.docOf('meetings', 'mheld').set({ club_id: c, kind: 'اجتماع دوري', title: 'اجتماع منعقد', date: Murtaqa.daysAgo(1), status: 'منعقد', invitees: [], agenda: [], decisions: [] });
    await Murtaqa.docOf('activities', 'anight').set({ club_id: c, project: 'awtad', kind: 'مخيّم', title: 'مخيّم الربيع', start: Murtaqa.daysAgo(-20), status: 'مقترح', club_ok: { by: 'الرئيس كريم', at: Murtaqa.today() } });
  }, ids.club);
  await as('head'); await go('meeting', 'mheld');
  check('flow: head is asked to approve minutes', (await pg.$eval('.flow-next', e => e.className + ' ' + e.textContent).catch(() => '')).includes('me'));
  await M(async (c) => { const d = new Date(); await Murtaqa.docOf('duty_log', 'began').set({ club_id: c, date: new Date(Date.UTC(d.getFullYear(), d.getMonth() - 1, 3)).toISOString().slice(0, 10), status: 'مُغلق', by: 'x', by_id: 'x', checks: {} }); }, ids.club);   // النادي يعمل منذ الشهر الماضي
  await go('inbox');
  const hin = await pg.$$eval('.inbox-i', e => e.map(x => x.textContent).join(' | '));
  check('inbox (head): minutes + club eval', hin.includes('اعتمد محضر الاجتماع') && hin.includes('التقرير العامّ'), hin);
  await go('hub'); await pg.waitForTimeout(500);
  check('hub shows inbox count', +(await pg.textContent('#hub-office .hub-inbox .n').catch(() => 0)) > 0 && !!(await pg.$('#hub-office [data-tg="inbox"]')) && !!(await pg.$('#hub-office .eye')));
  await as('sec'); await go('inbox');
  check('inbox (secretary): monthly report', (await pg.$$eval('.inbox-i', e => e.map(x => x.textContent).join(' | '))).includes('تقرير'));
  await M(() => Murtaqa.docOf('duty_log', 'began').delete().catch(() => {}));
  check('nav: office section open for office member', !(await pg.$('#nav .nav-sec.folded[data-sec="مكتب النادي"]')));
  await as('awl');
  const av = await M(() => Murtaqa.allowedViews());
  check('awtad lead: awtad + inbox', av.includes('awtad') && av.includes('inbox') && !av.includes('meetings'));
  await go('inbox');
  check('inbox (awtad lead): second-stage approval', (await pg.$$eval('.inbox-i', e => e.map(x => x.textContent).join(' | '))).includes('المرحلة الثانية'));
  await shot('inbox-awtad-lead');
  await go('activity', 'anight');
  check('flow on activity: awtad lead asked', (await pg.$eval('.flow-next', e => e.textContent).catch(() => '')).includes('مطلوب منك'));
  await appr(); await pg.waitForTimeout(400);
  check('awtad lead approves overnight', (await M(async () => (await Murtaqa.oneOf('activities', 'anight')).status)) === 'معتمد');
  await as('owner'); await go('access');
  await pg.$$eval('.ac-sec', l => l.forEach(x => { x.open = true; })); await pg.waitForTimeout(200); await pg.click('.acr:has(.tag:text-is("رئيس النادي")) [data-edit]'); await pg.waitForSelector('.modal #f_preset');
  await pg.selectOption('.modal #f_preset', { label: 'مسؤول أوتاد المركزي' }); await pg.waitForTimeout(200);
  check('preset fills roles and clears club', await M(() => document.querySelector('.modal #rpick input[data-r="awtad_lead"]').checked
    && [...document.querySelectorAll('.modal #rpick input:checked')].length === 1 && document.querySelector('.modal [name=club_id]').value === ''
    && document.querySelector('.modal #mpick input[data-m="awtad"]').checked));
  await pg.keyboard.press('Escape');
  await as('act'); await go('roles');
  check('roles page: own sheet first + flow map', (await pg.$$eval('.role-sheet h2', e => e[0]?.textContent)) === 'مسؤول الأنشطة' && (await pg.$$eval('.fmap', e => e.length)) === 5);
  await shot('roles-page');
  await go('awtad'); check('page help on awtad', !!(await pg.$('.pg-help summary')));
  check('visit scale unified', (await M(() => Murtaqa.VISIT_SCALE.map(x => x.t).join(','))) === 'ممتاز,جيّد,مقبول,يحتاج معالجة');

  // ---------- 10) مكتبي للرئيس، والهاتف ----------
  await as('head'); await go('office'); await shot('office-mine-head');
  check('head: weekly + composition', !!(await pg.$('[data-wksave]')) && (await pg.$$eval('.card h2', e => e.some(x => x.textContent.includes('تشكيلة المكتب')))));
  await pg.setViewportSize({ width: 390, height: 844 });
  await go('meeting', mid); await shot('office-meeting-phone');
  await go('activity', aid); await shot('office-activity-phone');
  await pg.setViewportSize({ width: 1200, height: 900 });

  // ---------- عمل لم يُحفظ في صفحة الحصّة: زرّ حفظ تحت الحضور، وسؤال قبل الخروج ----------
  await as('mentor'); await pg.setViewportSize({ width: 390, height: 780 });
  const hs = await M(async () => { const g = Murtaqa.state.scope.groups[0]; await Murtaqa.docOf('members', 'hm1').set({ full_name: 'تجربة أ', group_id: g, status: 'نشط' });
    await Murtaqa.docOf('sessions', 'hs1').set({ group_id: g, date: '2026-01-03', session_no: 1, rows: {} }); await Murtaqa.loadRefs(); Murtaqa.go('session', 'hs1'); return 'hs1'; });
  await pg.waitForSelector('#save2'); await pg.waitForTimeout(300);
  const stOf = () => M(async () => (await Murtaqa.api.get('/sessions/hs1')).rows.find(r => r.member_id === 'hm1').state);
  const ask = () => pg.$('#leave-ask');
  check('save under attendance: below the list, full width on phone', await M(() => { const b = document.querySelector('#save2').getBoundingClientRect(), t = document.querySelector('#att').getBoundingClientRect(); return b.top >= t.bottom && b.width > 260; }));
  await M(() => Murtaqa.go('sessions')); await pg.waitForTimeout(300);
  check('clean page leaves without asking', !(await ask()) && await M(() => Murtaqa.state.view) === 'sessions');
  await M((i) => Murtaqa.go('session', i), hs); await pg.waitForSelector('#all-present'); await pg.click('#all-present');
  check('edited: marked unsaved', /لم تُحفظ بعد/.test(await pg.textContent('#save-state')));
  await shot('hold_unsaved');
  await pg.click('#tabbar [data-k=hub]'); await pg.waitForSelector('#leave-ask'); await shot('hold_ask'); await pg.click('#leave-ask [data-b]');
  check('stay keeps the page and the marks', !(await ask()) && await M(() => Murtaqa.state.view === 'session' && document.querySelector('#att input:checked').value === 'حاضر'));
  await pg.goBack().catch(() => {}); await pg.waitForSelector('#leave-ask');
  check('phone back button asks too', await M(() => Murtaqa.state.view) === 'session');
  await pg.click('#leave-ask [data-l]'); await pg.waitForTimeout(400);
  check('leave without saving: nothing stored', await M(() => Murtaqa.state.view) === 'sessions' && await stOf() !== 'حاضر');
  await M((i) => Murtaqa.go('session', i), hs); await pg.waitForSelector('#all-present'); await pg.click('#all-present');
  await pg.click('#tabbar [data-k=hub]'); await pg.click('#leave-ask [data-s]'); await pg.waitForTimeout(500);
  check('save and leave', await M(() => Murtaqa.state.view) === 'hub' && await stOf() === 'حاضر');
  await M((i) => Murtaqa.go('session', i), hs); await pg.waitForSelector('#att'); await pg.waitForTimeout(200);
  await pg.click('#att tr[data-m="hm1"] label:has-text("متأخر")'); await pg.click('#save2'); await pg.waitForTimeout(400);
  check('bottom button saves and clears the mark', /حُفظت/.test(await pg.textContent('#save-state')) && await stOf() === 'متأخر');
  await M(() => Murtaqa.go('hub')); await pg.waitForTimeout(200); check('after saving: no question', !(await ask()));

  // ---------- الرئيسية بحسب الدور، والحضور أوّلًا ----------
  const home = async (cls) => { await go('hub'); await pg.waitForSelector('#hub-office .next' + (cls || '')).catch(() => {}); return pg.$eval('#hub-office .next', e => e.className + ' ' + e.textContent.replace(/\s+/g, ' ')).catch(() => ''); };
  const hg = await M(() => Murtaqa.state.scope.groups[0]);
  const setDay = (n) => M(async ([g, n]) => { const d = await Murtaqa.docOf('groups', g).get(); await Murtaqa.docOf('groups', g).set({ ...d.data(), meeting_day: Murtaqa.dayOf(Murtaqa.daysAgo(n)), meeting_time: '16:00' }); await Murtaqa.loadRefs(); }, [hg, n]);
  await setDay(2); const h1 = await home(); await shot('home-mentor-late');
  check('home: missed session comes first', /bad/.test(h1) && h1.includes('لم تُسجَّل') && await M(() => document.querySelector('#hub-office').getBoundingClientRect().top < document.querySelector('.hub').getBoundingClientRect().top), h1);
  check('home: not repeated in my tasks', !(await pg.textContent('#hub-office .card:not(.next)')).includes('لم تُسجَّل حصّة'));
  await pg.click('#hub-office [data-reg]'); await pg.waitForSelector('.modal [name=date]');
  check('home: registers on the session own date', await pg.inputValue('.modal [name=date]') === await M(() => Murtaqa.daysAgo(2)));
  await pg.click('.modal button:has-text("إنشاء وفتح")'); await pg.waitForSelector('#att'); await pg.waitForTimeout(300);
  const nid = await M(() => Murtaqa.state.arg);
  check('session: attendance before content', await M(() => document.querySelector('#att').getBoundingClientRect().bottom <= document.querySelector('#content').getBoundingClientRect().top && document.querySelector('#att').getBoundingClientRect().top < 520));
  await pg.fill('#sform [name=notes]', 'ملاحظة قبل الحضور'); await pg.click('#save3'); await pg.waitForTimeout(400);
  const bare = await M(async (i) => { const d = (await Murtaqa.docOf('sessions', i).get()).data(); return { n: Object.keys(d.rows || {}).length, notes: d.notes }; }, nid);
  check('content saved before attendance: nobody marked absent', bare.n === 0 && bare.notes === 'ملاحظة قبل الحضور', JSON.stringify(bare));
  const h2 = await home('.warn'); check('home: asks to complete attendance', h2.includes('ينقصها الحضور'), h2);
  await pg.click('#hub-office .next [data-tg=session]'); await pg.waitForSelector('#att');
  await pg.fill('#att tr[data-m="hm1"] [data-note]', 'سؤال'); await pg.click('#save2'); await pg.waitForTimeout(300);
  check('note without attendance: refused, still unsaved', await M(async (i) => !Object.keys((await Murtaqa.docOf('sessions', i).get()).data().rows || {}).length, nid) && /لم تُحفظ/.test(await pg.textContent('#save-state')));
  await pg.click('#att tr[data-m="hm1"] label:has-text("متأخر")'); await pg.click('#save2'); await pg.waitForTimeout(400);
  check('partly marked: the rest shown as absent', await M(() => [...document.querySelectorAll('#att .att-row')].every(t => t.querySelector('input:checked')) && document.querySelector('#att tr[data-m="hm1"] input:checked').value === 'متأخر'));
  const h3 = await home('.ok'); await shot('home-mentor-next'); check('home: next date after registering', h3.includes('القادمة') && h3.includes(await M(() => Murtaqa.dt(Murtaqa.daysAgo(-5)))), h3);
  await M((i) => Murtaqa.api.put('/sessions/' + i, {}), nid);
  const agd = await M(async (g) => (await Murtaqa.api.get("/agenda")).find(a => a.arg === g)?.date, hg);
  check("agenda date is the local day", agd === await M(() => Murtaqa.daysAgo(-5)), agd);

  // ---------- صدق الأرقام: ما لم يُسجَّل لا يظهر صفرًا، ولا «undefined» ولا تاريخ خام ----------
  const tr = await M(async () => { const g = Murtaqa.state.scope.groups[0], a = Murtaqa.api, q = '?group_id=' + g + '&period=' + encodeURIComponent('m:2026-01');
    const one = async () => { const m = await a.get('/reports/monthly' + q), p = await a.get('/reports/parent' + q), f = await a.get('/members/hm1');
      return { ward: m.summary.ward, n: m.summary.ward_n, pres: m.summary.presents, row: m.rows.find(x => x.id === 'hm1').ward, par: p.members.find(x => x.id === 'hm1').ward.length, prof: f.ward.n }; };
    const before = await one(); const s = await a.get('/sessions/hs1'), key = Murtaqa.wardFor(s.session.level)[0].key;
    await a.put('/sessions/hs1', { rows: s.rows.map(r => r.member_id === 'hm1' ? { ...r, state: 'حاضر', ward: { [key]: [1, 1, 1, 1, 1, 1, 1] } } : { ...r, state: 'حاضر' }) });
    return { before, after: await one() }; });
  check('ward not recorded: no figure anywhere', tr.before.ward === null && tr.before.n === 0 && tr.before.row === null && tr.before.par === 0 && tr.before.prof === 0, JSON.stringify(tr.before));
  check('ward recorded for one: counted for that one only', tr.after.n === 1 && tr.after.pres > 1 && tr.after.ward > 0 && tr.after.row === tr.after.ward && tr.after.par > 0, JSON.stringify(tr.after));
  const raw = []; for (const [v, a] of [['sessions'], ['session', hs], ['group', await M(() => Murtaqa.state.scope.groups[0])], ['monthly', await M(() => Murtaqa.state.scope.groups[0])], ['reports'], ['dashboard'], ['members']]) {
    await go(v, a); const x = await pg.textContent('#view'); if (/undefined|NaN|\b\d{4}-\d\d-\d\d\b/.test(x)) raw.push(v + ': ' + x.match(/.{12}(undefined|NaN|\d{4}-\d\d-\d\d)/)?.[0]); }
  check('no raw values or raw dates on the mentor pages', !raw.length, raw.join(' | '));
  await go('session', hs); await pg.waitForSelector('#att');
  check('attendance: every box inside the card on phone', await M(() => { const c = document.querySelector('#att').closest('.tw').getBoundingClientRect(); return [...document.querySelectorAll('#att input:not([type=radio]), #att .wtoggle')].every(e => { const r = e.getBoundingClientRect(); return r.left >= c.left && r.right <= c.right; }); }));
  await go('sessions'); await pg.click('.lite tbody tr td.l1'); await pg.waitForTimeout(300);
  check('phone list: tapping the row opens the session', await M(() => Murtaqa.state.view) === 'session');

  // ---------- رئيس النادي: لا تاريخ خام في صفحاته ----------
  await as('head'); const rawH = [];
  const hgid = await M(async () => { const g = Murtaqa.state.groups[0].id, D = Murtaqa.daysAgo; await Murtaqa.docOf('members', 'hz').set({ full_name: 'غائب مثال', group_id: g, status: 'نشط' });
    for (const [i, n, st] of [['z1', 20, 'حاضر'], ['z2', 6, 'غائب'], ['z3', 5, 'غائب']]) await Murtaqa.docOf('sessions', i).set({ group_id: g, date: D(n), rows: { hz: { state: st } } }); return g; });
  for (const [v, a] of [['hub'], ['dashboard'], ['groups'], ['group', hgid], ['inbox'], ['tasks'], ['club_monthly'], ['cell']]) { await go(v, a); const x = await pg.innerText('#view');
    if (v === 'dashboard') check('head: absent member listed', x.includes('غائب مثال'));
    if (/undefined|NaN|\b\d{4}-\d\d-\d\d\b/.test(x)) rawH.push(v + ': ' + x.match(/.{0,12}(undefined|NaN|\d{4}-\d\d-\d\d)/)?.[0]); }
  check('head: no raw values or dates', !rawH.length, rawH.join(' | '));

  // ---------- المتابع المركزي: ما يخصّه وحده، ومن تأخّر ----------
  await as('owner'); await pg.clock.setFixedTime('2027-02-10T10:00:00Z');
  await M(async (ids) => { const D = (c, i, v) => Murtaqa.docOf(c, i).set(v);
    await D('access', 'ctr', { name: 'المركزي حمزة', role: 'followup', roles: ['followup'], modules: ['manhal', 'awtad'], status: 'active' });
    await D('clubs', 'c3', { name: 'نادي بلا رئيس' }); await D('groups', 'g3', { name: 'فوج س', club_id: 'c3', status: 'نشط' });
    await D('clubs', 'c4', { name: 'نادٍ لم يبدأ' }); await D('groups', 'g4', { name: 'فوج ص', club_id: 'c4', status: 'نشط' });
    await D('sessions', 'cs1', { group_id: ids.g1, date: '2027-01-12', rows: {} }); await D('sessions', 'cs3', { group_id: 'g3', date: '2027-01-12', rows: {} }); await D('sessions', 'cs4', { group_id: 'g4', date: '2027-02-03', rows: {} });
    for (const [k, c] of [['h', ids.club], ['n', 'c3']]) {
      await D('meetings', 'cm' + k, { club_id: c, kind: 'اجتماع دوري', title: 'محضر-' + k, date: '2027-02-01', status: 'منعقد' }); await D('meetings', 'cp' + k, { club_id: c, kind: 'اجتماع دوري', title: 'فائت-' + k, date: '2027-02-02', status: 'مبرمج' });
      await D('activities', 'ca' + k, { club_id: c, project: 'manhal', kind: 'نشاط رياضي', title: 'نشاط-' + k, start: '2027-02-20', status: 'مقترح' }); await D('activities', 'cr' + k, { club_id: c, project: 'manhal', kind: 'نشاط رياضي', title: 'تحضير-' + k, start: '2027-02-15', status: 'معتمد' });
      await D('tg_posts', 'ct' + k, { club_id: c, title: 'منشور-' + k, date: '2027-02-01', status: 'جاهز' });
    } }, ids);
  await as('ctr'); await go('inbox'); const cin = () => pg.$$eval('.inbox-i', e => e.map(x => x.innerText.replace(/\s+/g, ' ')).join(' | '));
  let ci = await cin();
  check('central inbox: nothing that belongs to a present head', !/-h\b/.test(ci), ci);
  check('central inbox: club without a head still reaches the central', ['محضر-n', 'فائت-n', 'نشاط-n', 'تحضير-n', 'منشور-n'].every(x => ci.includes(x)), ci);
  check('central inbox: late clubs in one line, not-started club left out', /ناديان لم يرفعا التقرير العامّ/.test(ci) && ci.includes('نادي بلا رئيس') && !ci.includes('نادٍ لم يبدأ'), ci);
  await shot('inbox-central'); await pg.click('.inbox-i:has-text("لم يرفعا")'); await pg.waitForTimeout(400);
  check('late line opens the reports of that month', await M(() => Murtaqa.state.view) === 'creports' && /جانفي 2027/.test(await pg.textContent('[data-cmo].on, [data-cmo][aria-pressed=true]').catch(() => '')));
  await go('creport', `${ids.club}|2027-01|general`); let ct = await pg.innerText('#view');
  check('general report at the head: central reads only', !ct.includes('مطلوب منك') && !(await pg.$('[data-crup]')) && !(await pg.$('#crform textarea')));
  await go('creport', 'c3|2027-01|general'); check('no head: central can write it', !!(await pg.$('[data-crup]')));
  await M((c) => sessionStorage.setItem('mq-oclub', c), ids.club); await go('ceval', '2027-Q1'); ct = await pg.innerText('#view');
  check('evaluation at the head: central reads only', !ct.includes('مطلوب منك') && !(await pg.$('[data-ceup]')) && ct.includes('الأندية في هذه الفترة'));
  await M(() => sessionStorage.setItem('mq-oclub', 'c3')); await go('ceval', '2027-Q1'); check('no head: central can evaluate', !!(await pg.$('[data-ceup]')));
  await go('activity', 'cah'); check('central can still open a club activity', (await pg.innerText('#view')).includes('نشاط-h'));
  await as('head'); await go('inbox'); ci = await cin();
  check('the head keeps his own items', ['محضر-h', 'فائت-h', 'نشاط-h'].every(x => ci.includes(x)) && !ci.includes('لم يرفع'), ci);
  await pg.clock.setFixedTime('2027-02-07T10:00:00Z'); await as('ctr'); await go('inbox'); ci = await cin();
  check('first week: no club is late yet', !/لم يرفع|لم يُرفع/.test(ci), ci);

  // ---------- شهرٌ من العمل: لا مطالبة بما سبق البداية، ولا لقاء يفوت بلا منبِّه ----------
  await as('owner'); await pg.clock.setFixedTime('2027-02-10T10:00:00Z');
  await M(async () => { const D = (c, i, v) => Murtaqa.docOf(c, i).set(v), dn = (n) => Murtaqa.dayOf(Murtaqa.daysAgo(n));
    await D('clubs', 'c5', { name: 'نادٍ جديد' }); await D('groups', 'g5', { name: 'فوج بلا حساب', club_id: 'c5', status: 'نشط', meeting_day: dn(2), ram: { y: 1448, dates: [Murtaqa.daysAgo(2)], slot: 'مساءً' } }); await D('groups', 'g6', { name: 'فوج منتظم', club_id: 'c5', status: 'نشط', meeting_day: dn(2), ram: { y: 1448, dates: [Murtaqa.daysAgo(2)], slot: 'مساءً' } });
    await D('circles', 'z5', { name: 'حلقة بلا معلّم', club_id: 'c5', day: dn(2) }); await D('circles', 'z6', { name: 'حلقة منتظمة', club_id: 'c5', day: dn(2) });
    await D('access', 'nh', { name: 'رئيس الجديد', role: 'club_manager', roles: ['club_manager'], club_id: 'c5', modules: ['manhal', 'zad'], status: 'active' });
    await D('sessions', 'ns1', { group_id: 'g6', date: Murtaqa.daysAgo(2), rows: {} }); await D('circle_sessions', 'nz1', { circle_id: 'z6', date: Murtaqa.daysAgo(2), rows: {} }); });
  await as('nh'); await go('inbox'); ci = await cin();
  check('new club: no report or evaluation for months before it began', !/حرّر التقرير العامّ|قيّم ناديك/.test(ci), ci);
  check('head told of the group and circle nobody recorded', ci.includes('فوج بلا حساب') && ci.includes('حلقة بلا معلّم') && !ci.includes('فوج منتظم') && !ci.includes('حلقة منتظمة'), ci);
  await as('owner'); await M(async () => { await Murtaqa.docOf('access', 'nf').set({ name: 'متابع الجديد', role: 'club_followup', roles: ['club_followup'], club_id: 'c5', modules: ['manhal', 'zad'], status: 'active' }); });
  await as('nf'); await go('inbox'); ci = await cin(); check('with a follow-up officer: the officer is told', ci.includes('فوج بلا حساب') && ci.includes('حلقة بلا معلّم'), ci);
  await as('nh'); await go('inbox'); ci = await cin(); check('and the head no longer is', !ci.includes('فوج بلا حساب'), ci);
  await pg.clock.setFixedTime('2027-03-10T10:00:00Z'); await as('nh'); await go('inbox'); ci = await cin(); check('next month: first real report is asked for', /حرّر التقرير العامّ/.test(ci) && ci.includes('فيفري 2027'), ci);
  check('org without its own axes: default list offered', await M(async () => (await Murtaqa.rowsOf('axes')).length > 0 || Murtaqa.state.axes.length === 15));
  await as('owner'); await pg.clock.setFixedTime('2027-02-07T10:00:00Z'); await M(async () => { for (const [c, i] of [['clubs', 'c5'], ['groups', 'g5'], ['groups', 'g6'], ['circles', 'z5'], ['circles', 'z6'], ['access', 'nh'], ['access', 'nf'], ['sessions', 'ns1'], ['circle_sessions', 'nz1']]) await Murtaqa.docOf(c, i).delete(); });
  // زرّ حفظ استمارة النزول لا يغطّيه شريط النتيجة في الهاتف
  await as('ctr'); { const vp = pg.viewportSize(); await pg.setViewportSize({ width: 390, height: 844 }); await go('visits'); await pg.click('#vnew'); await pg.waitForSelector('.modal .vf-live');
    check('visit form on a phone: save button never covered', await M(() => { const b = document.querySelector('.modal .foot button').getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!t.closest('.foot button'); }));
    await M(() => { document.querySelector('#modal-root').innerHTML = ''; }); await pg.setViewportSize(vp); }

  // ---------- المحضر والتقرير لا يضيعان، والقرار بلا مسؤول يُنبَّه إليه ----------
  await as('sec'); await go('hub'); await pg.waitForTimeout(300);
  check('office member: no false zeros, groups project shown closed', await M(() => !/0\s*فوج/.test(document.querySelector('.mods').innerText) && !document.querySelector('[data-mod=manhal]') && !!document.querySelector('.mod.locked')));
  await go('meetings'); await pg.click('[data-mnew]'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('#mform');
  const gm = await M(() => Murtaqa.state.arg), mrow = () => M(async (id) => await Murtaqa.oneOf('meetings', id), gm);
  await go('hub'); check('untouched meeting leaves without asking', !(await ask())); await go('meeting', gm);
  await pg.click('.m-inv summary'); await pg.fill('#f_invname', 'ضيف'); await go('hub'); check('half-typed guest name is not unsaved work', !(await ask())); await go('meeting', gm);
  await pg.click('[data-dcadd]'); await pg.waitForTimeout(300); await pg.click('[data-dcadd]'); await pg.waitForTimeout(300);
  check('adding a row saves, nothing left unsaved', !(await pg.textContent('#m-state')));
  await pg.locator('[name=dc_t]').nth(0).fill('قرار له صاحب'); await pg.locator('[name=dc_o]').nth(0).selectOption({ index: 1 }); await pg.locator('[name=dc_t]').nth(1).fill('قرار يتيم');
  check('meeting marked unsaved', /لم يُحفظ بعد/.test(await pg.textContent('#m-state')));
  await go('hub'); check('leaving an unsaved meeting asks', !!(await ask()) && await M(() => Murtaqa.state.view) === 'meeting'); await pg.click('#leave-ask [data-b]');
  check('stay keeps the text', await pg.locator('[name=dc_t]').nth(1).inputValue() === 'قرار يتيم');
  await go('hub'); await pg.click('#leave-ask [data-s]'); await pg.waitForTimeout(400);
  check('save and leave stores the minutes', await M(() => Murtaqa.state.view) === 'hub' && (await mrow()).decisions[1].t === 'قرار يتيم');
  await go('meeting', gm); await pg.click('[data-allp]'); check('«الكلّ حاضر» counts as unsaved', /لم يُحفظ بعد/.test(await pg.textContent('#m-state')));
  await pg.click('[data-mheld]'); await pg.waitForSelector('.modal [data-n]'); const od = await pg.innerText('.modal');
  check('ownerless decision named before recording', od.includes('«قرار يتيم»') && !od.includes('له صاحب'), od); await shot('meeting-orphan', false);
  await pg.click('.modal [data-n]'); check('going back records nothing and keeps the page', (await mrow()).status === 'مبرمج' && await pg.locator('[name=dc_t]').nth(1).inputValue() === 'قرار يتيم');
  await pg.click('[data-mheld]'); await pg.click('.modal [data-y]'); await pg.waitForTimeout(500); const gx = await mrow();
  check('recorded: only the owned decision becomes a task', gx.status === 'منعقد' && !!gx.decisions[0].task_id && !gx.decisions[1].task_id && !(await ask()));
  // جهازان على المحضر نفسه، ولمستان على زرّ الحفظ، والعودة في يوم آخر
  await go('meetings'); await pg.click('[data-mnew]'); await pg.fill('.modal [name=time]', '21:15'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('#mform'); const two = await M(() => Murtaqa.state.arg);
  const keys = await pg.$$eval('[name=att]', e => e.map(x => x.dataset.k));
  await M(async ([id, k]) => { const c = await Murtaqa.oneOf('meetings', id); delete c.id; await Murtaqa.docOf('meetings', id).set({ ...c, att: { [k]: 'غائب' }, scribe: 'كاتب آخر', decisions: [{ id: 'dx', t: 'قرار من جهاز آخر' }] }); }, [two, keys[1]]);
  await pg.locator('[name=att]').nth(0).selectOption('حاضر'); await pg.fill('[name=summary]', 'خلاصتي'); await pg.click('[data-msave]'); await pg.waitForTimeout(400);
  const t2 = await M(async (id) => await Murtaqa.oneOf('meetings', id), two);
  check('two devices on one minutes: both kept', t2.att[keys[0]] === 'حاضر' && t2.att[keys[1]] === 'غائب' && t2.scribe === 'كاتب آخر' && t2.summary === 'خلاصتي' && t2.decisions.length === 1, JSON.stringify([t2.att, t2.scribe]));
  await M(async (id) => { const c = await Murtaqa.oneOf('meetings', id); delete c.id; await Murtaqa.docOf('meetings', id).set({ ...c, status: 'معتمد' }); }, two);
  await pg.fill('[name=summary]', 'بعد الاعتماد'); await pg.click('[data-msave]'); await pg.waitForTimeout(300);
  check('approved meanwhile: refused with a message, text stays', /جهاز آخر/.test(await err()) && await pg.inputValue('[name=summary]') === 'بعد الاعتماد' && (await M(async (id) => await Murtaqa.oneOf('meetings', id), two)).summary === 'خلاصتي');
  await M(async (id) => { const c = await Murtaqa.oneOf('meetings', id); delete c.id; await Murtaqa.docOf('meetings', id).set({ ...c, status: 'منعقد', decisions: [{ id: 'd1', t: 'قرار مكرّر', owner_name: 'فلان' }] }); }, two);
  await M(() => Murtaqa.render()); await pg.waitForTimeout(300); if (await ask()) await pg.click('#leave-ask [data-l]').catch(() => {}); await pg.waitForTimeout(300);
  await pg.locator('[name=dc_o]').nth(0).selectOption({ index: 1 });
  await M(() => { const b = document.querySelector('[data-msave]'); b.click(); b.click(); b.click(); }); await pg.waitForTimeout(500);
  check('triple tap on save makes one task', (await M(async () => (await Murtaqa.rowsOf('tasks')).filter(t => t.title === 'قرار مكرّر').length)) === 1);
  check('merge keeps deletions and additions', await M(() => { const r = Murtaqa.merge3({ l: [{ id: 1, a: 1 }, { id: 2 }], h: ['x'] }, { l: [{ id: 1, a: 1 }], h: ['x', 'm'] }, { h: ['x', 'c'], l: [{ a: 5, id: 1 }, { id: 2 }, { id: 3 }] }); return r.l.map(x => x.id + ':' + (x.a || '')).join() === '1:5,3:' && r.h.join() === 'x,c,m'; }));
  await go('hub'); await M(() => { document.querySelector('#view').dataset.old = '1'; window.__h = document.querySelector('#view').innerHTML.length; document.querySelector('#view .phead,#view > *').id = 'stale-mark';
    const real = Date.now; window.__vis = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis }); document.dispatchEvent(new Event('visibilitychange'));
    document.activeElement?.blur?.(); Date.now = () => real() + 20 * 60e3; window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); Date.now = real; });
  await pg.waitForTimeout(500); check('back after a while: page refreshed', !(await pg.$('#stale-mark')));
  await M(() => { delete document.visibilityState; });
  await go('meetings'); await pg.click('[data-mnew]'); await pg.fill('.modal [name=time]', '22:30'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('#mform'); const dm = await M(() => Murtaqa.state.arg);
  await pg.fill('[name=summary]', 'سيُحذف'); await pg.click('[data-mdel]'); await pg.click('.modal [data-y]'); await pg.waitForTimeout(400);
  check('deleting an edited meeting does not ask nor bring it back', !(await ask()) && !(await M(async (id) => await Murtaqa.oneOf('meetings', id), dm)));
  await go('creport', `${ids.club}|2027-01|secretary`); await pg.fill('#crform textarea >> nth=0', 'وثائق الشهر');
  await go('hub'); check('leaving an unsaved office report asks', !!(await ask())); await pg.click('#leave-ask [data-s]'); await pg.waitForTimeout(400);
  const orep = (k) => M(async (id) => await Murtaqa.oneOf('office_reports', id), `${ids.club}_2027-01_${k}`);
  check('save and leave stores the report as a draft', Object.values((await orep('secretary'))?.fields || {}).includes('وثائق الشهر') && !(await orep('secretary')).history?.length);
  await go('creport', `${ids.club}|2027-01|secretary`); await pg.click('[data-crup]'); await pg.waitForTimeout(400); await go('hub'); check('submitted report leaves without asking', !(await ask()));
  await as('head'); await go('creport', `${ids.club}|2027-01|general`); await pg.fill('#crform [name=summary]', 'حصيلة تُكتب'); await pg.click('[data-ret=secretary]'); await pg.fill('.modal [name=note]', 'أكمل'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500);
  check('returning a part keeps the general report text', (await orep('general')).fields.summary === 'حصيلة تُكتب' && await pg.inputValue('#crform [name=summary]') === 'حصيلة تُكتب' && (await orep('secretary')).returned?.note === 'أكمل');

  // ---------- بطاقة النشاط: لا تضيع، ولا تُغلق قبل عودة الجميع، ولا يتجاوز المبيت اعتماده الثاني ----------
  const aRow = (id) => M(async (id) => await Murtaqa.oneOf('activities', id), id), put = (id, o) => M(async ([id, o]) => { await Murtaqa.docOf('activities', id).set(o); }, [id, o]);
  const pts = [{ k: 'p1', name: 'بلال', state: 'مؤكَّد', consent: 1 }, { k: 'p2', name: 'حمزة', state: 'مؤكَّد', consent: 1 }], okA = { club_id: ids.club, project: 'awtad', kind: 'خرجة', status: 'معتمد', club_ok: { by: 'كريم', at: '2027-02-01' }, approved_by: 'كريم', approved_at: '2027-02-01', by_id: 'act', logistics: [], participants: pts };
  await as('act'); await put('xa', { ...okA, title: 'خرجة الغد', start: '2027-02-09' }); await put('xb', { ...okA, title: 'خرجة اليوم', start: '2027-02-07' });
  await go('activity', 'xa'); await go('hub'); check('untouched card leaves without asking', !(await ask()));
  await go('activity', 'xa'); await pg.fill('[name=goals]', 'هدف يُحفظ'); await go('hub'); check('leaving an unsaved card asks', !!(await ask())); await pg.click('#leave-ask [data-s]'); await pg.waitForTimeout(400);
  check('save and leave stores the card', (await aRow('xa')).goals[0] === 'هدف يُحفظ' && await M(() => Murtaqa.state.view) === 'hub');
  await go('activity', 'xa'); await pg.click('[data-adone]'); await pg.waitForTimeout(300); check('not recorded as done before its day', (await aRow('xa')).status === 'معتمد' && /لم يحن/.test(await err()), await err());
  const kind = async (k) => { await pg.click('[data-ainfo]'); await pg.selectOption('.modal [name=kind]', k); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500); };
  await kind('مبيت'); let xa = await aRow('xa'); check('approved outing turned overnight waits for the central again', xa.status === 'مقترح' && !!xa.club_ok && !xa.central_ok && !xa.approved_by && !(await pg.$('.a-roll')));
  await as('ctr'); await go('inbox'); check('central is asked for the second stage', (await cin()).includes('فيه مبيت (المرحلة الثانية)') && (await cin()).includes('خرجة الغد'));
  await as('act'); await go('activity', 'xa'); await kind('رحلة'); xa = await aRow('xa'); check('back to a day trip: the head approval stands', xa.status === 'معتمد' && xa.approved_by === 'كريم');
  await kind('مخيّم'); await as('ctr'); await go('activity', 'xa'); await appr(); await pg.waitForTimeout(400); check('central approves the camp', (await aRow('xa')).status === 'معتمد' && !!(await aRow('xa')).central_ok);
  await as('act'); await go('activity', 'xb'); for (const n of [1, 2]) { await pg.check(`.a-roll tbody tr:nth-child(${n}) [name=ro]`); await pg.waitForTimeout(200); }
  await pg.check('.a-roll tbody tr:nth-child(1) [name=rb]'); await pg.waitForTimeout(200); check('roll ticks leave nothing unsaved', !/لم يُحفظ/.test(await pg.textContent('#m-state')));
  if (await pg.isVisible('.a-sec.shut:has([data-pt]) .fh-b')) await pg.click('.a-sec.shut:has([data-pt]) .fh-b');
  await pg.click('[data-pt]:nth-child(2) [data-ptdel]'); await pg.waitForTimeout(200); check('someone still out cannot be removed', (await aRow('xb')).participants.length === 2);
  await pg.selectOption('[data-pt]:nth-child(2) [name=pt_s]', 'معتذر'); await pg.click('[data-asave]'); await pg.waitForTimeout(400); check('nor hidden by «معتذر»', (await pg.innerText('.a-roll')).includes('حمزة') && !!(await aRow('xb')).roll.out.p2);
  await pg.click('[data-acancel]'); await pg.waitForTimeout(200); check('nor by cancelling', !(await pg.$('.modal [data-y]')) && (await aRow('xb')).status === 'معتمد');
  await pg.click('[data-adone]'); await pg.waitForTimeout(400); await pg.selectOption('[name=ev_rating]', 'جيّد'); await pg.click('[data-aeval]'); await pg.waitForTimeout(300);
  check('evaluation refused while someone is out, named', (await aRow('xb')).status === 'منفّذ' && /حمزة/.test(await err()), await err()); await go('hub'); await pg.click('#leave-ask [data-s]'); await pg.waitForTimeout(400);
  await go('inbox'); check('the missing return stays in my tasks', /لم يُسجَّل رجوع 1/.test(await cin()));
  await go('activity', 'xb'); await pg.check('.a-roll tbody tr:nth-child(2) [name=rb]'); await pg.waitForTimeout(200); await pg.click('[data-aeval]'); await pg.waitForTimeout(400); check('everyone back: evaluation accepted', (await aRow('xb')).status === 'مقيَّم');

  // ---------- أكثر من يوم: سؤال المبيت والاعتماد الثاني ----------
  await as('act'); await go('awtad'); await pg.click('[data-awnew]'); await pg.fill('.modal [name=title]', 'رحلة يومين'); await pg.selectOption('.modal [name=kind]', 'رحلة'); await pg.fill('.modal [name=start]', '2027-02-20');
  const qs = () => pg.isVisible('.modal [name=sleep]'); check('one day: no overnight question', !(await qs()));
  check('one day: no end date asked', !(await pg.isVisible('.modal [name=end]'))); await pg.click('.modal [data-sv=many]'); await pg.fill('.modal [name=end]', '2027-02-21'); check('two days: overnight question appears', await qs()); await shot('awtad-sleep', false);
  await pg.selectOption('.modal [name=kind]', 'مخيّم'); check('camp: no need to ask', !(await qs())); await pg.selectOption('.modal [name=kind]', 'رحلة');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(300); check('not created without an answer', await M(() => Murtaqa.state.view) === 'awtad' && /هل يبيت/.test(await pg.innerText('.modal')));
  await pg.selectOption('.modal [name=sleep]', 'نعم'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('#aform'); const sl = await M(() => Murtaqa.state.arg);
  await pg.setViewportSize({ width: 1200, height: 900 });   // المحتوى هنا، والطيّ على الهاتف في fold_test
  check('card says they sleep out, ratio 8', /يبيت المشاركون خارج بيوتهم/.test(await pg.innerText('#view')) && /مؤطّر لكلّ 8/.test(await pg.innerText('#view')));
  await as('head'); await go('activity', sl); await appr(); await pg.waitForTimeout(400); check('two-day trip with sleep waits for the central', (await aRow(sl)).status === 'مقترح' && !!(await aRow(sl)).club_ok);
  const edit = async (o) => { await pg.click('[data-ainfo]'); if (o.end) await pg.click('.modal [data-sv=many]'); for (const k in o) await (k === 'end' ? pg.fill(`.modal [name=${k}]`, o[k]) : pg.selectOption(`.modal [name=${k}]`, o[k])); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500); };
  await as('act'); await go('activity', sl); await edit({ sleep: 'لا' }); check('answer turned to «no»: the head looks again, no silent approval', (await aRow(sl)).status === 'مقترح' && !(await aRow(sl)).club_ok);
  await as('head'); await go('activity', sl); check('head sees that they go home daily', /يعود المشاركون كلّ يوم/.test(await pg.innerText('#view'))); await appr(); await pg.waitForTimeout(400); check('without sleep the head approval is enough', (await aRow(sl)).status === 'معتمد');
  await as('act'); await put('xc', { ...okA, title: 'خرجة امتدّت', start: '2027-02-07', roll: { out: { p1: 1, p2: 1 }, back: {} } }); await go('activity', 'xc'); await edit({ end: '2027-02-08', sleep: 'نعم' }).catch(() => {});
  check('extended overnight on the way: approval again, roll call stays open', (await aRow('xc')).status === 'مقترح' && !!(await pg.$('.a-roll [name=rb]'))); await go('inbox'); check('and those out stay in my tasks', /لم يُسجَّل رجوع 2/.test(await cin()));
  await put('xd', { ...okA, title: 'قديم', start: '2027-02-20', end: '2027-02-22', status: 'مقترح', approved_by: null }); await as('ctr'); await go('activity', 'xd'); check('older multi-day card without an answer needs the central', !!(await pg.$('[data-aappr]')) && /لم يُجب/.test(await pg.innerText('#view')));

  // ---------- الإعلام: ما يمنع النشر، والنافذة التي فيها ما لم يُحفظ ----------
  const posts = () => M(() => Murtaqa.rowsOf('tg_posts')), pRow = async (id) => (await posts()).find(p => p.id === id), putP = (id, o) => M(async ([id, o]) => { await Murtaqa.docOf('tg_posts', id).set(o); }, [id, o]);
  await as('media'); await put('ma', { ...okA, title: 'خرجة الواحة', status: 'مقيَّم', start: '2027-02-01', eval: { good: 'سرّ المكتب', actual: 9 } }); await put('mb', { ...okA, title: 'رحلة مقترحة', status: 'مقترح', start: '2027-02-20', approved_by: null }); await put('mc', { ...okA, title: 'رحلة ملغاة', status: 'ملغى' });
  for (let i = 0; i < 2; i++) { await go('activity', 'ma'); await pg.click('[data-atg]'); await pg.waitForTimeout(400); }
  const cov = (await posts()).filter(p => p.activity_id === 'ma'); check('one coverage per activity, internal evaluation stays out', cov.length === 1 && !/سرّ المكتب/.test(cov[0].text) && /9/.test(cov[0].text), cov.map(p => p.text).join('|'));
  const cb = { club_id: cov[0].club_id, kind: 'إعلان', status: 'جاهز', text: 'نصّ', photos: 0, consent: 0 };
  await putP('pb', { ...cb, title: 'إعلان مقترح', date: '2027-02-06', activity_id: 'mb' }); await putP('pc', { ...cb, title: 'إعلان ملغى', date: '2027-02-06', activity_id: 'mc' }); await putP('pd', { ...cb, title: 'إعلان سليم', date: '2027-02-20' });
  await go('inbox'); check('my tasks say what is missing', /أكمل ما ينقصه قبل النشر/.test(await cin())); await go('tg');
  const tgr = (t) => pg.evaluate((t) => { const r = [...document.querySelectorAll('#view tbody tr')].find(r => r.textContent.includes(t)); return { a: !!r.querySelector('a[href*="share/url"]'), no: r.querySelector('[data-tno]')?.dataset.tno, h: r.offsetHeight }; }, t);
  check('telegram blocked: photos, unapproved, cancelled; open when clean', !(await tgr('خرجة الواحة')).a && !(await tgr('إعلان مقترح')).a && !(await tgr('إعلان ملغى')).a && (await tgr('إعلان سليم')).a);
  check('telegram icon keeps its size', await pg.evaluate(() => [...document.querySelectorAll('#view .btn-link svg')].every(s => s.getBoundingClientRect().width < 20))); await shot('tg-blocked', false);
  await pg.click('[data-tno=pb]'); check('and says why', /لم يُعتمد بعد/.test(await err()));
  const X = '.modal .foot button:has-text("حفظ")', bg = () => pg.mouse.click(2, 2), op = () => pg.isVisible('#modal-root .modal');
  await pg.click('[data-tedit=pc]'); check('cancelled activity stays linked in the form', (await pg.inputValue('.modal [name=activity_id]')) === 'mc'); await pg.selectOption('.modal [name=status]', 'منشور'); await pg.click(X); await pg.waitForTimeout(200); check('cancelled activity not published', (await pRow('pc')).status === 'جاهز'); await pg.click('#modal-root .foot [data-x]'); await pg.click('[data-y]');
  await pg.click('[data-tedit=pd]'); await bg(); check('untouched window closes at once', !(await op()));
  await pg.click('[data-tedit=pd]'); await pg.fill('.modal [name=text]', 'نصّ طويل'); await bg(); check('touch outside asks first', (await op()) && /لم يُحفظ/.test(await pg.innerText('body > div:last-of-type'))); await shot('win-ask', false);
  await pg.click('[data-n]'); check('text still there', (await pg.inputValue('.modal [name=text]')) === 'نصّ طويل');
  await pg.evaluate(() => history.back()); await pg.waitForTimeout(300); check('phone back button asks too', (await op()) && await pg.isVisible('[data-y]')); await pg.click('[data-n]');
  await pg.selectOption('.modal [name=status]', 'منشور'); check('published early takes today', (await pg.inputValue('.modal [name=date]')) === '2027-02-07');
  await pg.fill('.modal [name=date]', '2027-03-01'); await pg.click(X); await pg.waitForTimeout(200); check('no publishing in the future', (await pRow('pd')).status === 'جاهز');
  await pg.fill('.modal [name=date]', '2027-02-07'); await pg.click(X); await pg.waitForTimeout(400); check('saved, window closed without asking', (await pRow('pd')).status === 'منشور' && (await pRow('pd')).text === 'نصّ طويل' && !(await pg.$('.modal-bg')));

  // ---------- هذه سبيلي: مواعيد الثغور، وما لا يُحفظ ناقصًا، وأرقام الشهر، وموادّ النوادي ----------
  await as('sab'); const C = await M(() => Murtaqa.state.user.club_id), one = (c, id) => M(([c, id]) => Murtaqa.oneOf(c, id), [c, id]), setD = (c, id, o) => M(async ([c, id, o]) => { await Murtaqa.docOf(c, id).set(o); }, [c, id, o]);
  await setD('clubs', 'cx', { name: 'نادي الجوار' }); await M(() => sessionStorage.setItem('tab_sabili', 'missions'));
  await setD('missions', 'z1', { title: 'ثغر فائت', club_id: C, owner: 'سعد', due: '2027-02-01', status: 'جارٍ' }); await setD('missions', 'z2', { title: 'ثغر قادم', club_id: C, due: '2027-02-20', status: 'مسنَد' });
  await setD('missions', 'z3', { title: 'ثغر قديم', club_id: C, due: '2026-11-10', status: 'أُنجز' }); await setD('missions', 'z4', { title: 'ثغر الجوار', club_id: 'cx', due: '2027-01-01', status: 'جارٍ' });
  await setD('media', 'n1', { title: 'مادّة الجوار', club_id: 'cx', status: 'نُشرت' });
  await go('inbox'); check('overdue thaghr in my tasks, mine only', /ثغر فات موعده: ثغر فائت/.test(await cin()) && !/ثغر قادم|ثغر الجوار|ثغر قديم/.test(await cin()), (await cin()).slice(0, 300));
  await go('sabili'); const vt = () => pg.innerText('#view'); check('overdue first and marked', /ثغر فائت[\s\S]*فات موعده[\s\S]*ثغر قادم[\s\S]*ثغر قديم/.test(await vt()) && !/ثغر الجوار/.test(await vt())); await shot('sabili', false);
  check('phone: edit is within the screen', await pg.evaluate(() => { const b = document.querySelector('[data-eid]').getBoundingClientRect(); return innerWidth > 600 || (b.left >= 0 && b.right <= innerWidth); }));
  await pg.click('[data-add]'); check('new thaghr: my club and «assigned» filled, no other club offered', (await pg.inputValue('.modal [name=club_id]')) === C && (await pg.inputValue('.modal [name=status]')) === 'مسنَد' && !(await pg.$('.modal [name=club_id] option[value=cx]')));
  await pg.fill('.modal [name=title]', 'ثغر جديد'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(200); check('no saving without a due date', /الموعد مطلوب/.test(await err()) && !!(await pg.$('.modal [name=due]')));
  await pg.fill('.modal [name=due]', '2027-02-25'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400); check('then saved', /ثغر جديد/.test(await vt()));
  await pg.click('[data-eid=z1]'); await pg.selectOption('.modal [name=status]', 'أُنجز'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400); check('done day recorded', (await one('missions', 'z1')).done_at === '2027-02-07'); await go('inbox'); check('and it leaves my tasks', !/ثغر فائت/.test(await cin()));
  await setD('activities', 'zi', { ...okA, club_id: C, project: 'sabili', kind: 'دعوي', title: 'محاضرة المسجد', start: '2027-02-03', status: 'منفّذ' }); await go('creport', `${C}|2027-02|sabili_lead`);
  check('report: this month only, initiatives counted', /المبادرات المنفّذة في الشهر: 1/.test(await vt()) && /الثغور المنجزة في الشهر: 1/.test(await vt()), (await vt()).slice(0, 400));
  await go('sabili'); await pg.click('[data-mt=media]'); await pg.waitForTimeout(300); check('another club material: read only', /مادّة الجوار/.test(await vt()) && !(await pg.$('[data-eid=n1]')) && /للاطّلاع/.test(await vt()));
  check('and refused underneath', await M(async () => { try { await Murtaqa.api.put('/media/n1', { title: 'x', club_id: 'cx' }); return false; } catch { return true; } }));
  await pg.click('[data-add]'); await pg.fill('.modal [name=title]', 'مادّتنا'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400); check('my material belongs to my club', await M(async (c) => (await Murtaqa.rowsOf('media')).some(m => m.title === 'مادّتنا' && m.club_id === c), C));

  // ---------- مدرسة الرواحل: مدرسة واحدة، وحضور كلّ نادٍ لأهله ----------
  await as('trn'); const api = (m, p, b) => M(async ([m, p, b]) => { try { return await Murtaqa.api[m](p, b); } catch (e) { return { err: e.message }; } }, [m, p, b]), K = 'فوج الخميس';
  for (const [k, n, c] of [['r1', 'متكوّن أ', C], ['r2', 'متكوّن ب', C], ['r3', 'متكوّن ج', C], ['r9', 'متكوّن الجوار', 'cx']]) await setD('trainees', k, { full_name: n, club_id: c, cohort: K, status: 'نشط' });
  await setD('lessons', 'lx', { date: '2027-02-02', title: 'لقاء الجوار', cohort: K, club_id: 'cx', rows: { r9: { state: 'حاضر', note: 'ملاحظة الجوار' } } });
  await M(() => sessionStorage.setItem('tab_rawahil', 'trainees')); await go('rawahil'); await pg.click('[data-add]'); check('trainee: my club filled, status not asked', (await pg.inputValue('.modal [name=club_id]')) === C && !(await pg.$('.modal [name=status]')));
  await pg.fill('.modal [name=full_name]', 'بلا فوج'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(200); check('trainee needs a cohort', /الفوج مطلوب/.test(await err())); await pg.click('#modal-root .foot [data-x]'); await pg.click('[data-y]');
  await pg.click('[data-mt=lessons]'); await pg.waitForSelector('#new'); check('list says my club is not recorded yet', /لقاء الجوار[\s\S]*لم يُسجَّل/.test(await vt()));
  await pg.click('#new'); await pg.fill('.modal [name=title]', 'آداب المربّي'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('#rt'); const lid = (await M(() => Murtaqa.state.arg)).split(':')[1];
  const mark = (p, st) => pg.click(`tr[data-p=${p}] .states label:has-text("${st}") >> nth=0`), rowsL = async (id = lid) => (await one('lessons', id)).rows || {};
  check('sheet lists my trainees only', (await pg.$$('#rt tbody tr')).length === 3 && !/متكوّن الجوار/.test(await vt()));
  await mark('r1', 'حاضر'); check('counter names who is left', /بقي 2 بلا تسجيل/.test(await pg.innerText('#count'))); await shot('lesson-sheet', false);
  check('phone: everything within the screen', await pg.evaluate(() => { const t = document.querySelector('#rt').closest('.tw'); return t.scrollWidth <= t.clientWidth + 1; }));
  await M(() => Murtaqa.go('inbox')); await pg.waitForTimeout(200); check('leaving asks first', !!(await pg.$('#leave-ask'))); await pg.click('#leave-ask [data-b]');
  await pg.click('#save'); await pg.waitForTimeout(400); check('unmarked stay unrecorded, not absent', JSON.stringify(Object.keys(await rowsL())) === '["r1"]', JSON.stringify(await rowsL()));
  await pg.check('tr[data-p=r2] [data-c=book]'); await pg.click('#save'); await pg.waitForTimeout(200); check('homework without attendance is not dropped silently', /سجّل حضور متكوّن ب/.test(await err()));
  await mark('r2', 'غائب بعذر'); await pg.click('#all'); await pg.fill('#meta [name=date]', '2027-02-04'); await pg.click('#save'); await pg.waitForTimeout(600); const rl = await rowsL();
  check('the rest present, marked ones untouched, date corrected', rl.r2.state === 'غائب بعذر' && rl.r3.state === 'حاضر' && (await one('lessons', lid)).date === '2027-02-04', JSON.stringify(rl));
  await go('rowdoc', 'lessons:lx'); check('another club lesson: details locked, no delete', await pg.evaluate(() => document.querySelector('#meta fieldset').disabled && !document.querySelector('#del') && !!document.querySelector('#save')));
  await mark('r1', 'متأخر'); await pg.click('#save'); await pg.waitForTimeout(400); check('I add mine, theirs is kept', (await rowsL('lx')).r1?.state === 'متأخر' && (await rowsL('lx')).r9?.note === 'ملاحظة الجوار');
  await api('put', '/lessons/lx', { title: 'x', rows: [{ person_id: 'r9', state: 'غائب' }] }); check('refused underneath too', (await rowsL('lx')).r9.state === 'حاضر' && (await one('lessons', 'lx')).title === 'لقاء الجوار' && !!(await api('del', '/lessons/lx')).err);
  await setD('lessons', 'ly', { date: '2027-02-05', title: 'لا يخصّنا', cohort: 'فوج السبت', club_id: 'cx', rows: { r9: { state: 'حاضر' } } }); await go('creport', `${C}|2027-02|training`);
  check('report counts my club only', /سُجّل فيها متكوّنو النادي: 2/.test(await vt()) && /الحضور: 3 من 4/.test(await vt()), (await vt()).slice(0, 500));

  // ---------- المداومة: ما نُسي مفتوحًا، والحفظ، والبلاغ الواحد، والتذكير، وتفاصيل السجلّ ----------
  await as('duty'); const dLogs = () => M(() => Murtaqa.rowsOf('duty_log')), fTasks = async () => (await M(() => Murtaqa.rowsOf('tasks'))).filter(t => t.source === 'duty'), t00 = (await fTasks()).length, foot = (s) => pg.click(`#modal-root .foot button:has-text("${s}")`);
  await setD('office_cfg', C, { ...(await one('office_cfg', C) || {}), duty: [{ day: 'الأحد', from: '00:00', to: '23:59', who: 'المداوم نبيل' }, { day: 'السبت', from: '09:00', who: 'المداوم نبيل' }] });
  for (const l of (await dLogs()).filter(l => l.club_id === C && l.date === '2027-02-07')) await setD('duty_log', l.id, { ...l, date: '2027-02-01' });
  await setD('duty_log', 'old', { club_id: C, date: '2027-02-04', open: '16:00', status: 'مفتوح', by: 'كمال', by_id: 'kk', checks: {}, visitors: [{ n: 'زائر كمال', p: 'سؤال' }], handover: 'تسليم كمال' });
  await go('inbox'); check('my duty today is in my tasks, another man\'s forgotten one is not', (await cin()).match(/مداومتك اليوم/g)?.length === 1 && !/كمال/.test(await cin()), (await cin()).slice(0, 300));
  await go('duty'); check('forgotten duty: day named, opening not blocked', /بقيت مداومة كمال \(الخميس 4 فيفري|بقيت مداومة كمال \(الخميس/.test(await vt()) && !!(await pg.$('[data-dopen]'))); await shot('duty-stale', false);
  await pg.click('[data-dopen]'); await pg.click('[data-y]'); await pg.waitForSelector('#dcard'); const old = await one('duty_log', 'old');
  check('closed as «not closed by its owner», nothing invented', old.status === 'مُغلق' && old.unclosed === 1 && !old.close && !old.closed_safe && old.handover === 'تسليم كمال', JSON.stringify(old));
  check('only my own duties open in the register', !(await pg.$('[data-dsee=old]')) && (await pg.$$('[data-dsee]')).length >= 1 && !/زائر كمال/.test(await vt()));
  await go('inbox'); check('reminder now is to close', /المقرّ مفتوح: أغلقه قبل انصرافك/.test(await cin()) && !/مداومتك اليوم/.test(await cin())); await go('duty');
  await pg.fill('#f_needs', 'ورق'); await pg.fill('#f_vn', 'زائر بلا ضغط تسجيل'); await M(() => Murtaqa.go('inbox')); await pg.waitForTimeout(200); check('leaving asks first', !!(await pg.$('#leave-ask'))); await pg.click('#leave-ask [data-b]');
  await pg.click('[data-dsave]'); await pg.waitForTimeout(400); let cur = (await dLogs()).find(l => l.status === 'مفتوح'); check('save keeps the typed visitor too', cur.needs === 'ورق' && cur.visitors.length === 1 && /زائر بلا ضغط/.test(await pg.innerText('#dcard')) && (await pg.inputValue('#f_vn')) === '');
  await pg.fill('#f_faults', 'مصباح'); await pg.check('[name=safe]'); await pg.click('[data-dclose]'); await pg.waitForSelector('#modal-root .modal'); check('closing with an untold fault stops', /لم يُبلَّغ به أحد/.test(await pg.innerText('#modal-root')) && (await one('duty_log', cur.id)).status === 'مفتوح'); await foot('إغلاق دون إبلاغ'); await pg.waitForTimeout(500);
  cur = await one('duty_log', cur.id); check('may close without telling, and it shows', cur.status === 'مُغلق' && !cur.reported && (await fTasks()).length === t00);
  await go('duty'); await pg.click('[data-dopen]'); await pg.waitForSelector('#dcard'); await pg.fill('#f_faults', 'قفل الباب'); await pg.click('[data-dreport]'); await foot('إبلاغ'); await pg.waitForTimeout(500);
  await pg.click('[data-dreport]'); await pg.waitForTimeout(300); check('told once only', !(await pg.$('#modal-root .modal')) && (await fTasks()).length === t00 + 1);
  await pg.fill('#f_faults', 'قفل الباب والنافذة'); await pg.check('[name=safe]'); await pg.click('[data-dclose]'); await pg.waitForTimeout(600); const ts = await fTasks();
  check('changed fault updates the same task, then closes', ts.length === t00 + 1 && ts.some(t => t.note === 'قفل الباب والنافذة') && !(await dLogs()).some(l => l.club_id === C && l.status === 'مفتوح'));
  await pg.click(`[data-dsee="${(await dLogs()).find(l => l.faults === 'قفل الباب والنافذة').id}"]`); check('details window', /تفقّد المقرّ[\s\S]*قفل الباب والنافذة/.test(await pg.innerText('#modal-root'))); await shot('duty-details', false); await pg.click('#modal-root .foot [data-x]');
  await go('creport', `${C}|2027-02|duty`); check('report tells written from told, and the unclosed', /لم يُغلقها أصحابها: 1/.test(await vt()) && /أُبلغ بها المسؤول/.test(await vt()));
  await setD('duty_log', 'old2', { club_id: C, date: '2027-02-05', open: '16:00', status: 'مفتوح', by: 'كمال', by_id: 'kk', checks: {}, visitors: [] });
  await as('sec'); await go('inbox'); check('secretary sees the forgotten duty', /لم تُغلق مداومة كمال/.test(await cin())); await go('duty'); check('and reads any details', !!(await pg.$('[data-dsee=old]')) && !!(await pg.$('#dcard [data-dclose]')));

  // ---------- أوتاد المركزي: بطاقة يعمل عليها أكثر من واحد، والنقص، والإعادة، والتغيير بعد الاعتماد ----------
  const P = (k, n, x = {}) => ({ k, name: n, state: 'مؤكَّد', consent: 1, ...x }), safe1 = { consent: 1, ratio: 1, aid: 1, transport: 1, site: 1, phones: 1, plan: 1 }, chg = (id, f) => M(async ([id, f]) => { const d = Murtaqa.docOf('activities', id), a = (await d.get()).data(); await d.set(new Function('a', f + ';return a')(a)); }, [id, f]);
  const camp = { project: 'awtad', club_id: C, kind: 'مخيّم', title: 'مخيّم الاختبار', start: '2027-02-20', end: '2027-02-22', place: 'الغابة', transport: 'حافلة', status: 'مقترح', club_ok: { by: 'الرئيس كريم', at: '2027-02-06' }, goals: ['هدف'], roles: [], roll: {},
    safety: safe1, program: [{ day: 1, t: 'فقرة' }], logistics: [{ t: 'النقل', done: 0 }], staff: [{ name: 'سالم', role: 'مرافق' }], participants: [P('p1', 'أوّل'), P('p2', 'ثانٍ')], by_id: 'act' };
  await setD('activities', 'w1', camp); await as('awl'); await go('activity', 'w1'); check('complete card: no gaps listed', !/ينقص البطاقة/.test(await vt()) && !!(await pg.$('[data-aback]')));
  await chg('w1', "a.participants.push({ k: 'p3', name: 'منضمّ', state: 'مؤكَّد', consent: 0 }); a.place = 'المكان الجديد'"); await pg.click('[data-aappr]'); await pg.waitForTimeout(400);
  let w = await one('activities', 'w1'); check('approval stops when the card changed meanwhile, nothing erased', w.status === 'مقترح' && w.participants.length === 3 && w.place === 'المكان الجديد' && /عدّل غيرك هذه البطاقة/.test(await err()), JSON.stringify(w).slice(0, 200));
  check('and shows it with what is missing', /أذونات أولياء ناقصة: 1 من 3/.test(await vt()) && /المكان الجديد/.test(await vt())); await shot('aw-gaps', false);
  await pg.click('[data-aappr]'); await pg.waitForTimeout(300); check('approving with gaps asks', /اعتماد مع نقص/.test(await pg.innerText('body'))); await pg.click('[data-n]'); check('and may be declined', (await one('activities', 'w1')).status === 'مقترح');
  await pg.click('[data-aback]'); check('reason suggested from the gaps', /أذونات أولياء ناقصة/.test(await pg.inputValue('.modal [name=why]'))); await pg.fill('.modal [name=why]', ''); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(200); check('no return without a reason', /اكتب السبب/.test(await err()));
  await pg.fill('.modal [name=why]', 'ينقص إذن منضمّ'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400); w = await one('activities', 'w1'); check('returned to the club', !w.club_ok && w.returned.why === 'ينقص إذن منضمّ' && w.participants.length === 3); await shot('aw-returned', false);
  await go('inbox'); check('off my list once returned', !/مخيّم الاختبار/.test(await cin()));
  await as('act'); await go('inbox'); check('activities officer sees it with the reason', /أُعيد للاستكمال من أوتاد المركزي[\s\S]*ينقص إذن منضمّ/.test(await cin()), (await cin()).slice(0, 300));
  // مسؤول الأنشطة وزميله على البطاقة نفسها
  await go('activity', 'w1'); await pg.check('[data-k=p3] [name=pt_c]'); await pg.fill('[name=lg_t]', 'النقل بالحافلة');
  await chg('w1', "a.participants.push({ k: 'p4', name: 'رابع', state: 'مؤكَّد', consent: 1 }); a.participants[0].team = 'أ'; a.logistics[0].done = 1; a.needs = 'خيام'"); await pg.click('[data-asave]'); await pg.waitForTimeout(400); w = await one('activities', 'w1');
  check('two people save: both kept', w.participants.length === 4 && w.participants[2].consent === 1 && w.participants[0].team === 'أ' && w.logistics.length === 1 && w.logistics[0].t === 'النقل بالحافلة' && w.logistics[0].done === 1 && w.needs === 'خيام', JSON.stringify(w).slice(0, 700));
  await chg('w1', "a.staff.push({ name: 'مؤطّر الزميل' })"); await pg.click('[data-ptadd]'); await pg.waitForTimeout(400); w = await one('activities', 'w1'); check('adding a row keeps the other man\'s row', w.staff.length === 2 && w.participants.length === 5); await pg.click('tr[data-pt]:last-child [data-ptdel]'); await pg.waitForTimeout(400); check('removing removes only that one', (await one('activities', 'w1')).participants.length === 4);
  await as('head'); await go('inbox'); check('head sees the return', /أعاده إليك أوتاد المركزي/.test(await cin())); await go('activity', 'w1'); await appr(); await pg.waitForTimeout(400); w = await one('activities', 'w1'); check('head approves again: back to the centre', !!w.club_ok && !w.returned && w.status === 'مقترح');
  await as('awl'); await go('activity', 'w1'); await appr(); await pg.waitForTimeout(400); check('centre approves', (await one('activities', 'w1')).status === 'معتمد');
  await as('act'); await go('activity', 'w1'); await pg.click('[data-ainfo]'); await pg.fill('.modal [name=owner]', 'مسؤول آخر'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400); check('changing the owner needs no new approval', (await one('activities', 'w1')).status === 'معتمد');
  await pg.click('[data-ainfo]'); await pg.fill('.modal [name=end]', '2027-02-25'); await pg.fill('.modal [name=place]', 'مدينة أخرى'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500); w = await one('activities', 'w1');
  check('moved after approval: back to the centre, club approval stays', w.status === 'مقترح' && !w.central_ok && !!w.club_ok && w.recheck.what.length === 2, JSON.stringify(w.recheck));
  await as('awl'); await go('inbox'); check('centre told what changed', /أعد النظر: تغيّر النشاط بعد اعتمادك[\s\S]*مدينة أخرى/.test(await cin())); await go('activity', 'w1'); await shot('aw-recheck', false); await appr(); await pg.waitForTimeout(400); w = await one('activities', 'w1'); check('approved again, note cleared', w.status === 'معتمد' && !w.recheck);
  // تعداد من هاتفين
  await setD('activities', 'w2', { ...camp, kind: 'خرجة', title: 'خرجة التعداد', start: '2027-02-07', end: null, status: 'معتمد' }); await as('act'); await go('activity', 'w2');
  await chg('w2', "a.roll = { out: { p2: 1 }, back: {} }"); await pg.check('[data-rk=p1] [name=ro]'); await pg.waitForTimeout(400); w = await one('activities', 'w2'); check('two phones ticking: both ticks stay', w.roll.out.p1 === 1 && w.roll.out.p2 === 1 && await pg.isChecked('[data-rk=p2] [name=ro]'), JSON.stringify(w.roll));
  await pg.check('[data-rk=p1] [name=rb]'); await pg.check('[data-rk=p2] [name=rb]'); await pg.waitForTimeout(300); await chg('w2', 'delete a.roll.back.p2'); await pg.click('[data-adone]'); await pg.waitForTimeout(500);
  await pg.selectOption('[name=ev_rating]', 'جيّد'); await pg.check('[data-rk=p2] [name=rb]'); await pg.waitForTimeout(300); await chg('w2', 'delete a.roll.back.p2'); await pg.click('[data-aeval]'); await pg.waitForTimeout(400); check('evaluation refused by the latest count', (await one('activities', 'w2')).status === 'منفّذ' && /لم يُسجَّل رجوع: ثانٍ/.test(await err()));
  await pg.check('[data-rk=p2] [name=rb]'); await pg.waitForTimeout(300); await pg.selectOption('[name=ev_rating]', 'جيّد'); await pg.click('[data-aeval]'); await pg.waitForTimeout(400); w = await one('activities', 'w2'); check('then accepted, suggested number stored', w.status === 'مقيَّم' && w.eval.actual === 2 && w.eval.rating === 'جيّد', JSON.stringify(w.eval));
  await as('awl'); { const n = await M(async () => (await Murtaqa.api.get('/hub/counts')).awtad[0][0]), real = await M(async () => (await Murtaqa.rowsOf('activities')).filter(a => a.project === 'awtad' && a.status !== 'ملغى' && a.club_id && (a.end || a.start) >= Murtaqa.today()).length); check('home counts the clubs\' activities for the centre', real > 0 && n >= real, n + '/' + real); }

  check('no page errors', !errors.length, errors.slice(0, 5).join(' | '));
  log(fails ? `FAILED: ${fails}` : 'ALL OK');
  log('ERRORS: ' + (errors.length ? errors.join(' | ') : 'none'));
  await br.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
