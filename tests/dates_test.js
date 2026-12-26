// يفتح صفحات كلّ دور ويضغط أزرارها، ويتحقّق أنّ التاريخ لا يظهر بصيغته الرقمية (2027-01-15) في صفحة أو نافذة أو نصّ يُنسخ أو يُطبع
// DEEP=1 يضغط كلّ الأزرار بكلّ الأدوار الأساسية؛ وبدونه أزرار الإدارة العامة وصفحات بقيّة الأدوار
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), DEEP = !!process.env.DEEP;
const src = fs.readFileSync(path.join(__dirname, 'office_test.js'), 'utf8'), at = src.indexOf('const MOCK = `') + 13;
const MOCK = eval(src.slice(at, src.indexOf('`;', at) + 1)); // المخزن التجريبي نفسه
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, q.url.split('?')[0] === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(+process.env.PORT || 8796);

const NOW = '2027-02-10T10:00:00Z', P = '2027-01';
const d = (n) => `2027-01-${String(n).padStart(2, '0')}`, f = (n) => `2027-02-${n}`;
const S = {};
S['clubs/c1'] = { name: 'نادي النور' };
S['groups/g1'] = { name: 'فوج الأنصار', club_id: 'c1', status: 'نشط', meeting_day: 'الخميس', meeting_time: '16:00', level: 'بنيان', start_date: '2026-10-01', created: '2026-10-01' };
const acc = (id, name, roles, modules = ['manhal', 'zad', 'rawahil', 'sabili', 'nour', 'awtad'], o = {}) => { S['access/' + id] = { name, role: roles[0], roles, modules, status: 'active', club_id: 'c1', group_ids: [], created: d(2), added: d(2), at: d(2), ...o }; };
acc('head', 'كريم', ['club_manager']); acc('cf', 'نبيل', ['club_followup']); acc('ctr', 'سعيد', ['followup'], undefined, { club_id: null });
acc('sec', 'سمير', ['secretary']); acc('act', 'مراد', ['activities']); acc('media', 'هشام', ['media']); acc('sab', 'أيمن', ['sabili_lead']);
acc('trn', 'رشيد', ['training']); acc('duty', 'ياسر', ['duty']); acc('mentor', 'سالم', ['mentor'], undefined, { group_ids: ['g1'] });
acc('raheel', 'زيد', ['raheel'], []); acc('awt', 'لطفي', ['awtad_lead'], ['awtad'], { club_id: null }); acc('lead', 'جمال', ['module_lead'], undefined, { club_id: null });
['m0', 'm1', 'm2'].forEach((k, i) => { S['members/' + k] = { full_name: 'راحلة ' + (i + 1), group_id: 'g1', status: i === 2 ? 'منقطع' : 'نشط', join_date: '2026-10-08', birth_date: '2012-05-04', status_at: d(20), created: d(3) }; });
[d(7), d(14), d(21), d(28), f('04')].forEach((x, i) => { S['sessions/s' + i] = { group_id: 'g1', date: x, session_no: i % 4 + 1, month_label: i < 4 ? 'الأمانة' : 'الصدق', mentor_name: 'سالم', topic: 'محور', notes: 'ملاحظة',
  rows: { m0: { state: 'حاضر', memorization: 'ممتاز' }, m1: { state: i > 1 ? 'غائب' : 'حاضر' }, m2: { state: 'غائب' } } }; });
S['followups/f1'] = { member_id: 'm1', date: d(29), by: 'سالم', kind: 'اتّصال', result: 'وعد بالحضور', note: 'سفر' };
S['visits/v1'] = { club_id: 'c1', group_id: 'g1', group_name: 'فوج الأنصار', mentor_name: 'سالم', date: d(14), day: 'الخميس', start: '16:00', end: '17:30', by_id: 'cf', by_name: 'نبيل', at: d(15), edited: d(16) };
S['member_notes/n1'] = { member_id: 'm1', period: 'l:الأمانة', note: 'متابعة', by: 'سالم', at: d(29) };
S['monthly_notes/g1_l:الأمانة'] = { group_id: 'g1', period: 'l:الأمانة', note: 'خلاصة', by: 'سالم', at: d(29) };
S['cell_reports/c1_m-' + P] = { club_id: 'c1', period: 'm:' + P, status: 'draft', author_name: 'نبيل', at: d(30), history: [{ at: d(30), by: 'نبيل', action: 'كتب' }], groups: {} };
const inv = [{ key: 'head', name: 'كريم', post: 'رئيس النادي' }, { key: 'sec', name: 'سمير', post: 'مسؤول الإدارة' }];
const dec = [{ id: 'd1', t: 'تجهيز القاعة', owner_id: 'sec', owner_name: 'سمير', due: d(20), task_id: 't1' }, { id: 'd2', t: 'مراسلة', owner_id: 'head', owner_name: 'كريم', due: f('20') }];
S['meetings/mt1'] = { club_id: 'c1', kind: 'اجتماع دوري', title: 'اجتماع أوّل', date: d(5), time: '17:00', status: 'معتمد', approved_by: 'كريم', approved_at: d(6), invitees: inv, att: { head: 'حاضر', sec: 'حاضر' }, agenda: [{ id: 'a', t: 'بند' }], decisions: dec, next_date: d(19), summary: 'خلاصة' };
S['meetings/mt2'] = { ...S['meetings/mt1'], title: 'اجتماع ثانٍ', date: d(19), status: 'منعقد', approved_by: undefined, next_date: f('18') };
S['meetings/mt3'] = { ...S['meetings/mt1'], title: '', date: f('18'), status: 'مبرمج', approved_by: undefined, att: {}, decisions: [dec[1]] };
S['tasks/t1'] = { kind: 'office', source: 'meeting', club_id: 'c1', title: 'تجهيز القاعة', assignee_id: 'sec', assignee_name: 'سمير', due: d(20), date: d(5), created: d(5), created_by: 'كريم', reason: 'قرار اجتماع أوّل', meeting_id: 'mt1', meeting_title: `اجتماع أوّل (${d(5)})`, status: 'مفتوحة' };
S['tasks/t2'] = { ...S['tasks/t1'], title: 'مراسلة', assignee_id: 'head', assignee_name: 'كريم', due: f('20') };
S['tasks/t3'] = { member_id: 'm1', group_id: 'g1', club_id: 'c1', assignee_id: 'mentor', assignee_name: 'سالم', due: f('01'), date: d(28), created: d(28), created_by: 'نبيل', reason: 'غاب حصّتين', status: 'مفتوحة' };
S['activities/ac1'] = { club_id: 'c1', project: 'awtad', kind: 'مخيّم', title: 'مخيّم الشتاء', start: f('12'), end: f('14'), status: 'معتمد', by: 'مراد', by_id: 'act', at: d(20), participants: [{ k: 'm0', name: 'راحلة 1', state: 'مؤكَّد' }], staff: [{ name: 'سالم' }], program: [{ day: 1, time: '08:00', t: 'انطلاق' }], roll: {}, history: [{ at: d(20), by: 'مراد', action: 'اقترحه' }], logistics: [{ id: 'l', t: 'حافلة' }] };
S['activities/ac2'] = { club_id: 'c1', project: 'club', kind: 'ثقافي', title: 'أمسية', start: d(16), status: 'منفّذ', by: 'مراد', by_id: 'act', at: d(8), logistics: [] };
S['activities/ac3'] = { club_id: 'c1', project: 'manhal', kind: 'مسابقة', title: 'مسابقة', start: d(9), status: 'مقيَّم', by: 'مراد', by_id: 'act', at: d(3), rating: 'جيّد', evaluated_at: d(10), evaluated_by: 'مراد', logistics: [] };
['secretary', 'activities', 'media', 'sabili_lead', 'training', 'general'].forEach((k, i) => { S[`office_reports/c1_${P}_${k}`] = { club_id: 'c1', month: P, post: k, status: i % 2 ? 'مسوّدة' : 'مرفوع', author: 'سمير', author_id: 'sec', updated: d(31), fields: {}, history: [{ at: d(31), by: 'سمير', action: 'رفعه' }] }; });
S['tg_posts/p1'] = { club_id: 'c1', title: 'تغطية', kind: 'تغطية', date: d(17), status: 'نُشر', activity_id: 'ac2', by: 'هشام', at: d(17) };
S['tg_posts/p2'] = { club_id: 'c1', title: 'إعلان', kind: 'إعلان', date: f('11'), status: 'فكرة', by: 'هشام', at: f('01') };
S['duty_log/dl1'] = { club_id: 'c1', date: d(23), open: '16:00', close: '19:00', status: 'مُغلق', by: 'ياسر', by_id: 'duty', checks: {}, visitors: [], faults: 'مصباح', handover: 'المفتاح' };
S['duty_log/dl2'] = { club_id: 'c1', date: f('10'), open: '09:00', status: 'مفتوح', by: 'ياسر', by_id: 'duty', checks: {}, visitors: [{ n: 'زائر', p: 'سؤال', t: '09:30' }] };
S['pledges/sec'] = { name: 'سمير', roles: ['secretary'], club_id: 'c1', at: d(4), ver: 1, items: 5 };
S['guide_notes/gn'] = { section: 'x', text: 'اقتراح', by: 'سمير', by_id: 'sec', at: d(4), status: 'open' };
S['circles/z1'] = { name: 'حلقة الفجر', club_id: 'c1', teacher: 'عمر', riwaya: 'ورش', status: 'نشطة' };
S['students/st1'] = { full_name: 'ملتحق', circle_id: 'z1', birth_date: '2013-03-03', status: 'نشط', joined: d(2) };
S['circle_sessions/cs1'] = { circle_id: 'z1', date: d(18), rows: { st1: { state: 'حاضر', from: 'الملك 1', to: 'الملك 5', grade: 'ممتاز' } } };
S['circle_sessions/cs2'] = { circle_id: 'z1', date: f('08'), rows: { st1: { state: 'غائب' } } };
S['trainees/tr1'] = { full_name: 'متكوّن', club_id: 'c1', cohort: 'فوج الخميس', status: 'نشط' };
S['lessons/le1'] = { title: '', date: d(12), cohort: 'فوج الخميس', rows: { tr1: { state: 'حاضر' } } };
S['lessons/le2'] = { title: 'لقاء ثانٍ', date: d(26), rows: { tr1: { state: 'غائب' } } };
S['missions/mi1'] = { title: 'ثغر', club_id: 'c1', owner: 'زيد', due: d(27), status: 'جارٍ' };
S['media/me1'] = { title: 'مادّة', series: 'مكارم', date: d(11), status: 'نُشرت' };
S['centers/ce1'] = { season: 'الشتاء', kind: 'شتوي', club_id: 'c1', director: 'سعيد', start: d(2), end: d(30) };
S['campers/ca1'] = { full_name: 'ملتحق', center_id: 'ce1', age: 12 };
S['preps/pr1'] = { title: 'تحضير', date: d(13), by: 'المدير', by_id: 'owner', at: d(12), status: 'معتمد', approved_at: d(13), blocks: [] };
S['access_requests/rq'] = { name: 'طالب', role: 'mentor', at: d(22), status: 'pending' };

const ARGS = { meeting: ['mt1', 'mt2', 'mt3'], activity: ['ac1', 'ac2', 'ac3'], creport: ['secretary', 'activities', 'media', 'sabili_lead', 'training', 'general'].map(k => `c1|${P}|${k}`),
  session: ['s0', 's4'], group: ['g1'], visit: ['v1'], zad_session: ['cs1'], zad_student: ['st1'], rowdoc: ['lessons:le1', 'lessons:le2'], prep: ['pr1', 'new'], lesson: ['new'],
  cell_report: ['c1|m:' + P], ceval: ['2027-Q1'], monthly: ['g1'], parents: ['g1'], club_monthly: ['c1'], library: ['cur', 'preps', 'ask'] };
const ISO = /(?<!\d)(19|20)\d{2}-\d{2}-\d{2}(?!\d)/;

(async () => {
  const br = await chromium.launch(), found = new Map(), errs = new Set(); let pages = 0, clicks = 0;
  // جداول CSV تُفتح في Excel، فالصيغة الرقمية فيها مقصودة
  const roles = (process.env.ROLES || '').split(',').filter(Boolean).length ? process.env.ROLES.split(',') : ['owner', 'head', 'cf', 'ctr', 'sec', 'mentor', 'act', 'media', 'sab', 'trn', 'duty', 'awt', 'lead', 'raheel'];
  const press = DEEP ? roles : ['owner'];
  const run = async (role) => {
    const ctx = await br.newContext({ viewport: { width: 1200, height: 900 }, timezoneId: 'Africa/Algiers' });
    await ctx.route(/cdnjs|googleapis/, r => r.fulfill({ body: '' })); await ctx.addInitScript('window.MQ_MEDIA_TRACK = true;' + MOCK);
    const pg = await ctx.newPage(); await pg.clock.setFixedTime(NOW);
    pg.on('pageerror', e => errs.add(role + ': ' + e.message)); pg.on('dialog', x => x.accept().catch(() => {}));
    await pg.goto(`http://localhost:${+process.env.PORT || 8796}/`);
    await pg.evaluate(([S, role]) => { localStorage.setItem('st', JSON.stringify(S)); localStorage.setItem('role', role); }, [S, role]);
    await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
    await pg.evaluate(() => { window.__out = []; const O = Murtaqa.office, p = O.openPrint; O.copyText = async (t) => { __out.push(t); }; O.openPrint = (t, b) => { __out.push(t + ' ' + b); try { p(t, b); } catch { /* لا نافذة */ } }; window.print = () => {}; });
    const look = async (where) => {
      const hits = await pg.evaluate((re) => { const r = new RegExp(re, 'g'), o = [], plain = (h) => h.replace(/<[^>]*>/g, ' ');
        const add = (t) => { for (const m of String(t || '').matchAll(r)) o.push(t.slice(Math.max(0, m.index - 45), m.index + 14).replace(/\s+/g, ' ')); };
        add(document.body.innerText); document.querySelectorAll('option').forEach(e => add(e.textContent)); document.querySelectorAll('input:not([type=date]),textarea').forEach(e => add(e.value));
        (window.__out || []).forEach(x => add(plain(x))); (window.__saved || []).filter(x => !/\.csv$/.test(x.filename || x.name || '')).forEach(x => add(typeof x.data === 'string' && !x.data.startsWith('{') ? plain(x.data) : '')); __out.length = 0; __saved.length = 0; return o; }, ISO.source);
      hits.forEach(h => { if (!found.has(h)) found.set(h, `${role} · ${where}`); });
    };
    const open = (v, a) => pg.evaluate(async ([v, a, S]) => { document.querySelectorAll('.modal-bg').forEach(e => e.remove()); const s = window.__store; for (const k in s) delete s[k]; Object.assign(s, JSON.parse(JSON.stringify(S)));
      Murtaqa.go(v, a); document.querySelectorAll('#leave-ask [data-l]').forEach(b => b.click()); }, [v, a, S]);
    const views = await pg.evaluate(() => Murtaqa.allowedViews());
    for (const v of new Set(views)) for (const a of [...(['meeting', 'activity', 'creport', 'session', 'group', 'visit', 'zad_session', 'zad_student', 'rowdoc', 'prep', 'lesson'].includes(v) ? [] : [null]), ...(ARGS[v] || [])]) {
      await open(v, a); await pg.waitForTimeout(140); await look(v + (a ? ' ' + a : '')); pages++;
      if (role === 'owner' && await pg.$('#view .msg.err')) errs.add('owner cannot open ' + v + ' ' + a);
      if (!press.includes(role)) continue;
      const n = await pg.evaluate(() => document.querySelectorAll('#view button').length);
      for (let i = 0; i < Math.min(n, DEEP ? 60 : 24); i++) {
        await open(v, a); await pg.waitForTimeout(45);
        const nm = await pg.evaluate((i) => { const b = document.querySelectorAll('#view button')[i]; if (!b || b.disabled) return null; const t = b.innerText.trim().slice(0, 30); b.click(); return t; }, i);
        if (nm === null) continue;
        await pg.waitForTimeout(60); await look(`${v}${a ? ' ' + a : ''} ← «${nm}»`); clicks++;
      }
    }
    await ctx.close();
  };
  const queue = [...roles]; await Promise.all(Array.from({ length: 5 }, async () => { while (queue.length) await run(queue.shift()); }));
  console.log(`${roles.length} أدوار · ${pages} صفحة · ${clicks} ضغطة`);
  [...found].forEach(([h, w]) => console.log('FAIL raw date', w, '|', h));
  [...errs].forEach(e => console.log('FAIL page error', e));
  console.log(found.size || errs.size ? 'FAILED' : 'ok   no raw dates, no page errors');
  await br.close(); srv.close(); process.exit(found.size || errs.size ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
