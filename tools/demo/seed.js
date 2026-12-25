/* يصنع بيانات منظومة تجريبيّة كاملة: node tools/demo/seed.js [تاريخ اليوم] → tools/demo/seed.json
   الأسماء والأرقام كلّها خياليّة. تُدخَل الأفواج والمتربّين بأداة «الإدخال الجماعيّ» نفسها، وتمرّ التقارير بمساراتها في التطبيق،
   فتخرج السجلّات بأشكالها الصحيحة. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), TODAY = process.argv[2] || '2026-12-24';
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8795);
const MOCK = `(() => {
  window.MURTAQA_LABS = true;
  const role = localStorage.getItem('role') || 'owner', store = window.__store = JSON.parse(localStorage.getItem('st') || '{}');
  const J = (x) => JSON.parse(JSON.stringify(x)); window.__keep = () => localStorage.setItem('st', JSON.stringify(store));
  const snap = (p) => ({ exists: !!store[p], id: p.split('/')[1], data: () => J(store[p] || {}) });
  const db = { doc: (p) => ({ get: async () => snap(p), set: async (v) => { store[p] = J(v); }, update: async (v) => { store[p] = { ...(store[p] || {}), ...J(v) }; }, delete: async () => { delete store[p]; } }),
    collection: (c) => ({ get: async () => ({ docs: Object.keys(store).filter(k => k.startsWith(c + '/')).map(snap) }) }) };
  const user = { me: async () => ({ name: 'الإدارة العامة' }), isOwner: async () => role === 'owner', id: async () => role };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null };
})();`;

/* ---------- أسماء خياليّة ---------- */
let sd = 20261224; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
const FIRST = 'أنس،أيوب،إسلام،إلياس،أمجد،باسم،بلال،تميم،ثابت،جابر،جواد،حاتم،حسام،حكيم،خليل،رائد،رشيد،رضا،ريان،زكريا،زياد،سامي،سراج،سفيان،سليم،شهاب،صهيب،ضياء،طارق،عادل،عاصم،عماد،عمران،غسان،فارس،فؤاد،قيس،كمال،لقمان،لؤي،مازن،مالك،مراد،معاذ،منير،مهدي،نبيل،نزار،هاشم،هيثم،وائل،وسيم،ياسر،يونس'.split('،');
const LAST = 'الزيتوني،السهلي،المرجاني،الواحي،النخيلي،البستاني،الينبوعي،الربيعي،الأفقي،السنابلي،الكوثري،المشرقي،الريحاني،الغديري،الصفصافي،الياسميني'.split('،');
const used = new Set();
const person = () => { for (;;) { const n = FIRST[rnd() * FIRST.length | 0] + ' ' + LAST[rnd() * LAST.length | 0]; if (!used.has(n)) { used.add(n); return n; } } };
let ph = 100; const phone = () => '0000 00 ' + String(++ph).replace(/^(\d)(\d\d)$/, '0$1 $2');   // أرقام لا وجود لها

const GROUPS = [   // الفوج، النادي، المستوى، اليوم، الساعة، المكان
  ['الهمّة', 'نادي النور التجريبي', 'بنيان', 'السبت', '16:00', 'قاعة النور'], ['السنابل', 'نادي النور التجريبي', 'بنيان', 'الأحد', '17:30', 'قاعة النور'],
  ['الروّاد', 'نادي النور التجريبي', 'رواسي', 'الاربعاء', '17:30', 'قاعة النور'], ['الثبات', 'نادي النور التجريبي', 'رسوخ', 'الخميس', '18:00', 'قاعة النور'],
  ['البراعم', 'نادي الفرقان التجريبي', 'بنيان', 'الجمعة', '16:00', 'مقرّ الفرقان'], ['الأوفياء', 'نادي الفرقان التجريبي', 'رواسي', 'الاثنين', '17:30', 'مقرّ الفرقان'],
  ['القمم', 'نادي الفرقان التجريبي', 'رسوخ', 'الثلاثاء', '18:00', 'مقرّ الفرقان'], ['الضياء', 'نادي الفجر التجريبي', 'بنيان', 'السبت', '10:00', 'قاعة الفجر'],
  ['العزم', 'نادي الفجر التجريبي', 'رواسي', 'الأحد', '18:00', 'قاعة الفجر']].map(g => [...g, person()]);
const SCHOOL = { 'بنيان': ['الأولى متوسط', 'الثانية متوسط'], 'رواسي': ['الثالثة متوسط', 'الرابعة متوسط'], 'رسوخ': ['الأولى ثانوي', 'الثانية ثانوي'] }, BORN = { 'بنيان': 2014, 'رواسي': 2012, 'رسوخ': 2010 };
const MEMBERS = GROUPS.flatMap(g => Array.from({ length: 10 + (rnd() * 5 | 0) }, () => { const n = person(); return [n, g[0], g[1],
  `${1 + (rnd() * 28 | 0)}/${1 + (rnd() * 12 | 0)}/${BORN[g[2]] + (rnd() * 2 | 0)}`, SCHOOL[g[2]][rnd() * 2 | 0], FIRST[rnd() * FIRST.length | 0] + ' ' + n.split(' ')[1], phone()]; }));
const P = Object.fromEntries(['central', 'awtad', 'admin2', 'nHead', 'nOff', 'nSec', 'nAct', 'nMedia', 'nSab', 'nTrain', 'nDuty', 'fHead', 'fOff', 'fSec', 'fAct', 'jHead', 'asst'].map(k => [k, person()]));

(async () => {
  const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 1100, height: 900 } }), errs = [];
  await ctx.route('https://**', r => r.fulfill({ body: '' })); await ctx.addInitScript(MOCK);
  const pg = await ctx.newPage(); pg.setDefaultTimeout(8000); pg.on('pageerror', e => errs.push(e.message));
  const day = (n) => { const d = new Date(TODAY + 'T10:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const at = (d) => pg.clock.setFixedTime(d + 'T10:00:00Z');
  const M = (fn, a) => pg.evaluate(fn, a);
  const as = async (r) => { await M(r => { window.__keep?.(); localStorage.setItem('role', r); }, r); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); };
  const api = (m, u, b) => M(([m, u, b]) => Murtaqa.api[m](u, b), [m, u, b]);
  const act = async () => { await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400); };
  const T = (rows) => rows.map(r => r.join('\t')).join('\n');
  await at(day(70)); await pg.goto('http://localhost:8795/'); await pg.waitForSelector('#app:not(.hidden)');

  /* 1) الأفواج ثمّ المتربّين بأداة الإدخال */
  await M(() => Murtaqa.go('groups')); await pg.click('#bulk');
  await pg.fill('.modal [name=text]', T([['الفوج', 'النادي', 'المستوى', 'يوم اللقاء', 'الساعة', 'المكان', 'المربّي'], ...GROUPS])); await act();
  for (const k of await pg.$$eval('[data-need]', e => e.map(x => x.dataset.need))) await pg.selectOption(`[data-need="${k}"]`, 'new');
  await act(); await pg.waitForSelector('.modal .btn-danger'); await act();   // «إدخال المتربّين»
  await pg.fill('.modal [name=text]', T([['الاسم واللقب', 'الفوج', 'النادي', 'تاريخ الميلاد', 'المستوى الدراسي', 'اسم الولي', 'هاتف الولي'], ...MEMBERS])); await act(); await act();
  await pg.waitForSelector('.modal .btn-danger');
  const n = await M(() => ['clubs', 'groups', 'staff', 'members'].map(c => Object.keys(window.__store).filter(k => k.startsWith(c + '/')).length).join());
  if (n !== `3,${GROUPS.length},${GROUPS.length},${MEMBERS.length}`) throw new Error('الإدخال ناقص: ' + n);

  /* 2) الأشخاص والحصص والمتابعة */
  await at(TODAY);
  const ids = await M(({ P, TODAY, seed }) => {
    const S = window.__store, X = Murtaqa; let s = seed; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }, pick = (a) => a[rnd() * a.length | 0];
    const all = (c) => Object.entries(S).filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => ({ id: k.split('/')[1], ...v }));
    const put = (c, id, d) => { S[c + '/' + id] = d; return id; }; let k = 0; const nid = (p) => 'demo-' + p + (++k);
    const day = (n) => { const d = new Date(TODAY + 'T10:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
    const clubs = all('clubs'), C = (t) => clubs.find(c => c.name.includes(t)).id, nour = C('النور'), furq = C('الفرقان'), fajr = C('الفجر');
    [[nour, 'حيّ النخيل'], [furq, 'حيّ الواحة'], [fajr, 'حيّ السلام']].forEach(([id, c]) => { S['clubs/' + id].commune = c; });
    const ALLM = ['manhal', 'zad', 'rawahil', 'sabili', 'nour', 'awtad'];
    const acc = (id, name, roles, club, mods = ['manhal'], gids = []) => put('access', id, { name, role: roles[0], roles, club_id: club || null, group_ids: gids, modules: mods, status: 'active' });
    acc('demo-admin2', P.admin2, ['admin'], null, ALLM); acc('demo-central', P.central, ['followup'], null, ALLM); acc('demo-awtad', P.awtad, ['awtad_lead'], null, ['awtad']);
    acc('demo-nHead', P.nHead, ['club_manager'], nour, ALLM); acc('demo-nOff', P.nOff, ['club_followup'], nour, ALLM); acc('demo-nSec', P.nSec, ['secretary'], nour);
    acc('demo-nAct', P.nAct, ['activities'], nour, ['manhal', 'awtad']); acc('demo-nMedia', P.nMedia, ['media'], nour, ['manhal', 'sabili']); acc('demo-nSab', P.nSab, ['sabili_lead'], nour, ['manhal', 'sabili']);
    acc('demo-nTrain', P.nTrain, ['training'], nour, ['manhal', 'rawahil']); acc('demo-nDuty', P.nDuty, ['duty'], nour);
    acc('demo-fHead', P.fHead, ['club_manager'], furq, ALLM); acc('demo-fOff', P.fOff, ['club_followup'], furq, ALLM); acc('demo-fSec', P.fSec, ['secretary'], furq); acc('demo-fAct', P.fAct, ['activities'], furq, ['manhal', 'awtad']);
    acc('demo-jHead', P.jHead, ['club_manager'], fajr, ['manhal', 'zad']);
    const groups = all('groups'), staff = all('staff'), members = all('members'), byName = (n) => groups.find(g => g.name === n);
    staff.forEach((st, i) => { const g = groups.find(x => x.id === st.group_id); if (g.name === 'العزم') return;   // مربٍّ بلا حساب بعد
      acc('demo-m' + i, st.name, ['mentor'], g.club_id, ['manhal', 'zad'], [g.id]); S['staff/' + st.id].account_id = st.account_id = 'demo-m' + i; });
    acc('demo-asst', P.asst, ['assistant'], nour, ['manhal'], [byName('الهمّة').id]);
    put('staff', 'demo-asst-card', { name: P.asst, role: 'مساعد المربّي', group_id: byName('الهمّة').id, account_id: 'demo-asst' });
    put('access_requests', 'demo-req1', { name: 'سالم التجريبي', at: day(4) }); put('access_requests', 'demo-req2', { name: 'نادر التجريبي', at: day(0) });

    // الحصص: شهر تربويّ تامّ من ستّ، وثلاث من الثاني
    const MAT = [['الاستهداء بالقرآن', 'كيف أجعل للقرآن نصيبًا من يومي؟'], ['مع الحبيب (السيرة النبوية)', 'من أخبار الهجرة: الإعداد والتوكّل'], ['الفقه المالكي', 'صفة الوضوء: الفرائض والسنن'], ['الهدي النبوي والأخلاق', 'الصدق في القول والعمل'],
      ['البناء التزكوي', 'محاسبة النفس آخر النهار'], ['تحديات الجيل', 'الهاتف: متى يخدمني ومتى يستخدمني؟'], ['القدوات', 'شباب صنعوا أثرًا'], ['العقيدة', 'معنى التوكّل وأثره في الحياة'],
      ['قصص القرآن', 'من قصّة يوسف عليه السلام: العفّة والصبر'], ['المعارف المقدسية', 'بيت المقدس: المكان والمكانة'], ['البناء المهاري', 'كيف أنظّم أسبوعي؟'], ['التاريخ الإسلامي والسياقات الإصلاحية', 'من أعلام الإصلاح في الجزائر'],
      ['معرفة الله', 'أثر معرفة الله في العبادة'], ['الاستهداء بالسنة', 'النيّة روح العمل'], ['الفقه المالكي', 'أحكام صلاة الجماعة'], ['الهدي النبوي والأخلاق', 'برّ الوالدين في التفاصيل الصغيرة']];
    const DN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], sess = [];
    const rel = {}; for (const m of members) rel[m.id] = pick([.97, .97, .95, .95, .92, .9, .85, .7]);
    const drop = {}; for (const g of groups) { const ms = members.filter(m => m.group_id === g.id); drop[ms[2].id] = 3; if (ms.length > 11) drop[ms[7].id] = 2; }   // انقطعوا في آخر الحصص
    groups.forEach((g, gi) => {
      let b = 1; while (DN[new Date(day(b) + 'T10:00:00Z').getUTCDay()] !== g.meeting_day) b++;
      const ms = members.filter(m => m.group_id === g.id), skip = g.name === 'القمم' ? 1 : g.name === 'العزم' ? 2 : 0;
      const gs = [];
      for (let i = 0; i < 9 - skip; i++) {
        const date = day(b + 7 * (8 - i)), no = i < 6 ? i + 1 : i - 5, id = nid('s'), rows = {}, left = 8 - i;
        for (const m of ms) {
          const here = !(drop[m.id] && left - skip < drop[m.id]) && rnd() < rel[m.id];
          const state = here ? (rnd() < .08 ? 'متأخر' : 'حاضر') : rnd() < .45 ? 'غائب بعذر' : 'غائب', r = { state };
          if (here) { r.ward = {}; for (const w of X.wardFor(g.level)) r.ward[w.key] = X.modeOf(w) === 'scale' ? Math.min(3, 1 + (rnd() * 3 | 0)) : X.modeOf(w) === 'percent' ? { p: Math.min(100, 5 * Math.round((55 + i * 3 + rnd() * 30) / 5)) } : Array.from({ length: 7 }, () => rnd() < .55 + i * .03 + (rel[m.id] - .9) ? 1 : 0); }
          rows[m.id] = r;
        }
        const a = MAT[(gi * 3 + i * 2) % MAT.length], z = MAT[(gi * 3 + i * 2 + 1) % MAT.length], d = { group_id: g.id, date, month_label: i < 6 ? 'الشهر الأول' : 'الشهر الثاني', session_no: no, rows, recorder: staff.find(x => x.group_id === g.id).name };
        if (no <= 4) Object.assign(d, { material_1: a[1], axis_1: a[0], material_2: z[1], axis_2: z[0], duration_min: pick([75, 90, 90, 100]), guiding_word: i % 3 ? null : 'العمل القليل الدائم يبني ما لا يبنيه الكثير المنقطع.', activity: i % 2 ? 'حوار في مجموعات صغيرة' : 'مسابقة قصيرة على ما سبق' });
        if (no === 5) { d.impact = {}; const keys = gs.slice(0, 4).flatMap(x => [x + ':1', x + ':2']); for (const m of ms) if (/حاضر|متأخر/.test(rows[m.id].state)) d.impact[m.id] = Object.fromEntries(keys.map(q => [q, pick([1, 2, 2, 2, 1, 0])])); d.review_notes = 'أُعيد شرح ما لم يثبت، وتقرّر تلخيص كلّ مادّة في سطرين.'; d.duration_min = 90; }
        if (no === 6) Object.assign(d, { act_type: pick(['نشاط رياضي', 'زيارة', 'عمل تطوّعي']), act_place: 'ملعب الحيّ', act_goal: 'تقوية الأخوّة وتحمّل المسؤوليّة', duration_min: 150 });
        gs.push(id); sess.push({ id, ...d }); put('sessions', id, d);
      }
    });
    // متوقّف واحد في كلّ ثلاثة أفواج
    groups.forEach((g, i) => { if (i % 3 === 0) { const ms = members.filter(m => m.group_id === g.id); S['members/' + ms.at(-1).id].status = 'منقطع'; } });
    members.forEach((m, i) => { S['members/' + m.id].world_stage = pick(['الخروج من التفاهة', 'الاستقامة الراشدة', 'الاستقامة الراشدة', 'العطاء والثغرية']); S['members/' + m.id].join_date = day(70); if (i % 9 === 0) S['members/' + m.id].assignment = pick(['مساعد في التنظيم', 'مسؤول الوقت', 'مسؤول المكان']); });
    const mentorOf = (gid) => staff.find(x => x.group_id === gid);
    groups.forEach((g, gi) => {
      const ms = members.filter(m => m.group_id === g.id), mt = mentorOf(g.id);
      [['لقاء فردي', 'تحدّثنا عن وقت الدراسة والنوم، واتّفقنا على جدول بسيط.', 'مراجعة الجدول بعد أسبوعين'], ['مكالمة الوليّ', 'أخبر الوليّ بانشغال ابنه بالاختبارات، ووعد بانتظامه بعدها.', 'الاتّصال به بعد الاختبارات'], ['زيارة منزلية', 'زيارة ودّيّة للأسرة، ورحّبت بالبرنامج.', null]].forEach((f, i) => {
        const d = { member_id: ms[(i * 2 + 2) % ms.length].id, date: day(6 + i * 9 + gi), kind: f[0], content: f[1], author: mt.name }; if (f[2]) d.next_step = f[2]; put('followups', nid('f'), d); });
    });
    return { nour, furq, fajr, groups: groups.map(g => ({ id: g.id, name: g.name, club: g.club_id, mentor: mentorOf(g.id).account_id || null })), members: members.map(m => ({ id: m.id, name: m.full_name, g: m.group_id, gname: groups.find(g => g.id === m.group_id).name })), drop: Object.keys(drop) };
  }, { P, TODAY, seed: 77 });
  const gid = (n) => ids.groups.find(g => g.name === n), mem = (n) => ids.members.filter(m => m.gname === n);

  /* 3) ما يمرّ بمسار اعتماد: يكتبه أصحاب صفاته */
  const PER = 'l:الشهر الأول', RATES = ['متميّز', 'جيّد', 'جيّد', 'يحتاج دعمًا'];
  const cell = async (who, cid) => { await as(who); const gs = ids.groups.filter(g => g.club === cid);
    await api('post', `/cell/report/${cid}/submit`, { period: PER, groups: Object.fromEntries(gs.map((g, i) => [g.id, { rating: RATES[i], note: ['حضور ثابت ومادّة محضّرة.', 'يحسن ضبط وقت البداية.', 'الوِرد في تحسّن.', 'يحتاج مربّيه إلى مساعد.'][i] }])),
      summary: 'انتظمت حصص الشهر الأوّل في أفواج النادي، وارتفع الحضور في النصف الثاني منه.', strengths: 'التزام المربّين بالموعد، وتحضير مكتوب للمادّة.', concerns: 'تكرّر غياب بعض المتربّين أيّام الاختبارات.', proposals: 'لقاء مع الأولياء، وتكوين قصير في إدارة الحوار.' }); };
  await at(day(18)); await cell('demo-nOff', ids.nour); await at(day(16)); await as('demo-nHead');
  await api('post', `/cell/report/${ids.nour}/review`, { period: PER, decision: 'approve', note: 'تقرير واضح.', directives: ['زيارة فوج الثبات قبل نهاية الشهر', 'الاتّصال بأولياء من تكرّر غيابهم'], due: day(-5) });
  await at(day(14)); await as('demo-central'); await api('post', `/cell/report/${ids.nour}/review`, { period: PER, decision: 'approve', note: 'أحسنتم؛ واصلوا العناية بالغائبين.' });
  await at(day(5)); await cell('demo-fOff', ids.furq); await at(TODAY);
  for (const [g, who, d, base] of [['الهمّة', 'demo-nOff', 20, 4], ['الروّاد', 'demo-nOff', 13, 3], ['الثبات', 'demo-central', 28, 3], ['الأوفياء', 'demo-fOff', 9, 3]]) {
    await as(who); await M(async ({ g, d, base, m }) => { const sc = {}; let i = 0; for (const s of Murtaqa.VISIT_SECTIONS) for (const it of s.items) sc[s.k + '.' + it.k] = (++i % 5 === 0) ? base - 1 : (i % 3 ? base : Math.min(4, base + 1));
      await Murtaqa.api.post('/visits', { group_id: g, date: d, mentor_name: m, start: '17:30', end: '19:00', present: 10, enrolled: 12, scores: sc, strengths: 'جوّ أخويّ، وانتقال سلس بين الفقرات.', improve: 'إشراك الهادئين بأسئلة موجّهة.', recs: 'اختصار الإلقاء وزيادة الحوار.' }); },
      { g: gid(g).id, d: day(d), base, m: GROUPS.find(x => x[0] === g)[6] });
  }
  for (const [i, m] of ids.drop.slice(0, 6).entries()) { const x = ids.members.find(z => z.id === m), g = ids.groups.find(z => z.id === x.g); if (!g.mentor) continue;
    await as(g.club === ids.nour ? 'demo-nOff' : g.club === ids.furq ? 'demo-fOff' : 'demo-jHead'); await at(day(8 - i));
    const r = await api('post', '/tasks', { member_id: m, assignee_id: g.mentor, assignee_name: GROUPS.find(z => z[0] === g.name)[6], reason: 'تكرّر غيابه', note: 'ابدأ بالاتّصال به ثمّ بوليّه.', due: day(i < 2 ? 2 : -4 - i) });
    if (i === 3) { await at(day(2)); await as(g.mentor); await api('post', `/tasks/${r.id}/close`, { content: 'كان منشغلًا بالاختبارات، ووعد بالعودة إلى الحصّة القادمة.', kind: 'مكالمة' }); } }
  await at(TODAY); await as('owner');
  for (const g of ids.groups) { await api('put', '/monthly_notes/' + g.id, { period: PER, wins: 'ثبت الحضور، وتحسّن الورد القرآنيّ عند أكثرهم.', hard: 'التأخّر في أوّل اللقاء.', plan: 'لقاء مع الأولياء، ومراجعة الورد كلّ حصّة.', parents: 'نشكر الأولياء على حرصهم، ونرجو إعانتنا على انتظام الأبناء.' });
    for (const m of ids.members.filter(x => x.g === g.id).slice(0, 2)) await api('put', '/member_notes/' + m.id, { period: PER, word: 'ابنكم منتظم حسن الخلق، ونرجو تشجيعه على ورده اليوميّ.' }); }
  await api('put', '/club_notes/' + ids.nour, { period: PER, summary: 'شهر منتظم.', decisions: 'مواصلة الزيارات، ولقاء للأولياء.', needs: 'سبّورة وكتب للمسابقة.' });

  /* 4) الزاد ومدرسة الرواحل */
  const circ = [['حلقة الترتيل', ids.nour, 'ورش', 'الأحد والأربعاء', '18:30'], ['حلقة التدبّر', ids.nour, 'حفص', 'السبت', '10:00'], ['حلقة الإتقان', ids.furq, 'ورش', 'الاثنين والخميس', '18:30'], ['حلقة الفجر', ids.fajr, 'ورش', 'الجمعة', '08:00']];
  const RG = [[114, 1, 112, 4], [111, 1, 109, 6], [108, 1, 107, 6], [105, 1, 103, 3], [102, 1, 101, 8], [100, 1, 100, 11]], GR = ['ممتاز', 'جيّد جدًّا', 'جيّد', 'جيّد جدًّا', 'مقبول'];
  for (const [ci, c] of circ.entries()) {
    const id = await M(async ({ c, teacher, kids, day0 }) => { const X = Murtaqa, id = X.uid(); await X.docOf('circles', id).set({ name: c[0], club_id: c[1], teacher, inside: 'نعم', riwaya: c[2], place: 'مصلّى المقرّ', day: c[3], time: c[4], status: 'نشطة' });
      for (const k of kids) await X.docOf('students', X.uid()).set(X.clean({ full_name: k.name, circle_id: id, status: 'نشط', member_id: k.id })); return id; },
      { c, teacher: person(), kids: [...ids.members.filter(m => ids.groups.find(g => g.id === m.g).club === c[1]).slice(ci === 1 ? 14 : 3, ci === 1 ? 21 : 11).map(m => ({ name: m.name, id: m.id })), { name: person() }] });
    for (let w = 5; w >= 0; w--) { const s = await api('post', '/circle_sessions', { circle_id: id, date: day(w * 7 + 1 + ci) });
      const rows = (await api('get', '/zad/session/' + s.id)).rows.map((r, i) => (i + w) % 7 === 6 ? { student_id: r.student_id, state: 'غائب بعذر' } : { student_id: r.student_id, name: r.full_name, state: 'حاضر', hifz: RG[5 - w], grade: GR[(i + w) % 5], ...(w < 5 ? { rev: RG[4 - w], rgrade: GR[(i + w + 1) % 5] } : {}) });
      await api('put', '/zad/session/' + s.id, { rows }); }
  }
  const tr = []; for (let i = 0; i < 16; i++) tr.push([person(), i < 9 ? ids.nour : i < 14 ? ids.furq : ids.fajr, i % 2 ? 'فوج السبت' : 'فوج الخميس']);
  await M(async ({ tr, day0, TODAY }) => { const X = Murtaqa; for (const [i, t] of tr.entries()) await X.docOf('trainees', 'demo-t' + i).set({ full_name: t[0], club_id: t[1], cohort: t[2], status: i === 13 ? 'منقطع' : 'نشط' }); }, { tr, TODAY });
  const LES = [['البناء التزكوي', 'التزكية: معناها وضرورتها'], ['البناء العلمي الشرعي', 'مدخل إلى الفقه المالكي'], ['البناء المهاري', 'فنّ إدارة الحوار مع الفتيان'], ['البناء الفكري', 'قراءة الواقع قبل الحكم عليه'], ['التدريب على العطاء', 'كيف تبني مبادرة صغيرة؟']];
  for (const [i, l] of LES.entries()) for (const [co, off] of [['فوج الخميس', 7], ['فوج السبت', 5]]) { const wk = LES.length - i, r = await api('post', '/lessons', { date: day(wk * 7 - 7 + off), title: l[1], track: l[0], presenter: 'أ. ' + P.nTrain, reading: 'فصل من كتاب الشهر', listening: 'مادّة صوتيّة', cohort: co });
    await M(async ({ id, co, i }) => { const X = Murtaqa, d = await X.oneOf('lessons', id); delete d.id; const ts = (await X.rowsOf('trainees')).filter(t => t.cohort === co && t.status === 'نشط');
      ts.forEach((t, j) => { const a = (i * 3 + j) % 6 === 5; d.rows[t.id] = a ? { state: 'غائب بعذر' } : { state: 'حاضر', book: j % 3 !== 2, audio: j % 4 !== 3, exam: String(12 + (i + j * 3) % 8) }; }); await X.docOf('lessons', id).set(d); }, { id: r.id, co, i }); }

  /* 5) المكتب والأنشطة والإعلام والمشاريع */
  await M(async ({ P, ids, D, TODAY }) => {
    const X = Murtaqa, S = window.__store, put = (c, id, d) => { S[c + '/' + id] = X.clean(d); }, { nour, furq, fajr } = ids; let k = 0; const nid = () => 'demo-x' + (++k), d = (n) => D[n + 40];
    const who = { h: ['demo-nHead', P.nHead, 'رئيس النادي'], o: ['demo-nOff', P.nOff, 'متابع النادي'], s: ['demo-nSec', P.nSec, 'مسؤول الإدارة'], a: ['demo-nAct', P.nAct, 'مسؤول الأنشطة'], m: ['demo-nMedia', P.nMedia, 'مسؤول الإعلام'], b: ['demo-nSab', P.nSab, 'مسؤول هذه سبيلي'], t: ['demo-nTrain', P.nTrain, 'مسؤول التكوين'], u: ['demo-nDuty', P.nDuty, 'المداوم'] };
    const inv = Object.values(who).map(w => ({ key: w[0], name: w[1], post: w[2] })), task = (o) => { const id = nid(); put('tasks', id, { kind: 'office', status: 'مفتوحة', created: d(12), created_by: P.nHead, by_id: 'demo-nHead', club_id: nour, ...o }); return id; };
    const meet = (date, kind, title, status, agenda, decs, extra = {}) => { const id = nid(); const decisions = decs.map(([t, w, due, done]) => { const x = { id: nid(), t, owner_id: who[w][0], owner_name: who[w][1], due };
        if (status !== 'مبرمج') x.task_id = task({ title: t, assignee_id: who[w][0], assignee_name: who[w][1], due, source: 'meeting', meeting_id: id, meeting_title: title, created: date, reason: 'قرار من ' + title, ...(done ? { status: 'أُنجزت', closed: done, outcome: 'أُنجز كما اتُّفق عليه.', closed_by: who[w][1] } : {}) }); return x; });
      put('meetings', id, { club_id: nour, kind, title, date, time: '18:30', place: 'مقرّ النادي', status, agenda: agenda.map(([t, m, n]) => ({ id: nid(), t, mins: m, notes: n })), invitees: inv, att: status === 'مبرمج' ? {} : Object.fromEntries(inv.map((x, i) => [x.key, i === 6 ? 'غائب بعذر' : i === 4 ? 'متأخر' : 'حاضر'])),
        decisions, created: date, created_by: P.nSec, by_id: 'demo-nSec', scribe: P.nSec, chair: P.nHead, ...extra }); };
    meet(d(33), 'اجتماع شهري', 'اجتماع أوّل الشهر', 'معتمد', [['متابعة القرارات السابقة', 10, 'أُنجز أكثرها.'], ['تقارير المسؤولين', 30, 'عُرضت خمسة تقارير.'], ['خطّة الشهر المقبل', 25, 'رحلة ومسابقة ولقاء للأولياء.']],
      [['تنظيم لقاء للأولياء', 'h', d(15), d(17)], ['تجهيز ركن المكتبة', 's', d(12), d(13)], ['إعداد مسابقة ثقافيّة', 'a', d(10), d(11)]], { summary: 'اجتماع مثمر، ووُزّعت مهامّ الشهر بآجالها.', approved_by: P.nHead, approved_at: d(31), next_date: d(4) });
    meet(d(19), 'لقاء المربّين', 'لقاء المربّين', 'معتمد', [['انشغالات المربّين', 30, 'الوقت، وكثرة الغياب أيّام الاختبارات.'], ['تطوير الأداء', 30, 'تبادل الخبرات في الحوار.']], [['توزيع نموذج تحضير موحّد', 'o', d(9), d(10)]], { summary: 'اتّفق المربّون على تحضير مكتوب لكلّ حصّة.', approved_by: P.nHead, approved_at: d(18) });
    meet(d(4), 'اجتماع دوري', 'اجتماع منتصف الشهر', 'منعقد', [['متابعة القرارات', 10, 'أُنجزت كلّها.'], ['سير الأفواج', 20, 'الحضور مستقرّ.'], ['التحضير للرحلة', 20, 'الأذونات ناقصة.']], [['استكمال أذونات الأولياء', 'a', d(-3)], ['صيانة مكيّف القاعة', 'u', d(1)], ['تصوير أنشطة الشهر', 'm', d(-10)]], { summary: 'التركيز على الرحلة وصيانة القاعة.', next_date: d(-7) });
    meet(d(-7), 'اجتماع شهري', 'الاجتماع الشهري القادم', 'مبرمج', [['متابعة قرارات الاجتماع السابق', 10], ['تقارير المسؤولين', 30], ['خطّة الشهر القادم', 25]], []);
    task({ title: 'تحيين قائمة هواتف الأولياء', assignee_id: 'demo-nSec', assignee_name: P.nSec, due: d(-2) });
    // الأنشطة
    const SAF = ['consent', 'ratio', 'aid', 'transport', 'site', 'phones', 'plan'], safe = (n) => Object.fromEntries(SAF.map((s, i) => [s, i < n ? 1 : 0]));
    const pt = (names, ok) => ids.members.filter(m => names.includes(m.gname)).slice(0, 18).map((m, i) => ({ k: m.id, pid: m.id, name: m.name, group: m.gname, state: i % 9 === 8 ? 'معتذر' : 'مؤكَّد', consent: i < ok ? 1 : 0, team: ['أ', 'ب', 'ج'][i % 3] }));
    const actv = (o) => { const id = nid(); put('activities', id, { club_id: nour, owner: P.nAct, by_id: 'demo-nAct', created: d(30), created_by: P.nAct, goals: [], logistics: [], roles: [], safety: {}, ...o }); return id; };
    const LG = (n) => ['الإعلان', 'تجهيز المكان', 'الضيافة', 'التوثيق'].map((t, i) => ({ t, owner: P.nAct, done: i < n ? 1 : 0 })), okd = { approved_by: P.nHead, approved_at: d(25) };
    const quiz = actv({ title: 'مسابقة «اعرف نبيّك ﷺ»', project: 'club', kind: 'مسابقة', start: d(11), place: 'قاعة النور', status: 'مقيَّم', goals: ['تحبيب السيرة إلى الفتيان', 'إحياء روح التنافس الشريف'], target: 'أفواج بنيان ورواسي', expected: 40, logistics: LG(4), safety: safe(7), roles: [{ t: 'التقديم', who: 'متربّيان من فوج الروّاد' }], youth: 'تولّى المتربّون الاستقبال والتوقيت.', ...okd,
      eval: { actual: 37, rating: 'ممتاز', goals: ['تحقّق', 'تحقّق'], good: 'تفاعل كبير، وأسئلة متدرّجة.', bad: 'تأخّرت البداية ربع ساعة.', rec: 'تُعاد كلّ شهرين.' } });
    const trip = actv({ title: 'رحلة إلى الواحة', project: 'awtad', kind: 'رحلة', start: d(26), place: 'واحة النخيل', status: 'مقيَّم', goals: ['تقوية الأخوّة', 'التأمّل في خلق الله'], target: 'فوج الهمّة وفوج الروّاد', expected: 18, logistics: LG(4), safety: safe(7), ...okd, participants: pt(['الهمّة', 'الروّاد'], 18), staff: [{ name: P.nAct, role: 'مسؤول النشاط' }, { name: P.nOff, role: 'مسعف' }],
      program: [{ day: 1, time: '08:00', t: 'الانطلاق', who: P.nAct }, { day: 1, time: '10:00', t: 'مسير وتأمّل', who: P.nOff }, { day: 1, time: '13:00', t: 'الصلاة والغداء' }, { day: 1, time: '17:00', t: 'العودة' }], gather_place: 'أمام المقرّ', gather_time: '07:45', return_time: '18:00', transport: 'حافلة مرخّصة', packing: ['قارورة ماء', 'قبّعة', 'سجّادة'],
      eval: { actual: 16, rating: 'جيّد', goals: ['تحقّق', 'تحقّق جزئيًّا'], good: 'انضباط في الوقت والتعداد.', bad: 'البرنامج مزدحم.', rec: 'فقرتان تكفيان.' } });
    for (const p of S['activities/' + trip].participants) if (p.state === 'مؤكَّد') { const r = S['activities/' + trip].roll ||= { out: {}, back: {} }; r.out[p.k] = 1; r.back[p.k] = 1; }
    const next = actv({ title: 'خرجة رياضيّة', project: 'awtad', kind: 'نشاط رياضي', start: d(-9), place: 'الملعب البلديّ', status: 'معتمد', goals: ['صحّة البدن', 'روح الفريق'], target: 'فوج السنابل وفوج الثبات', expected: 20, logistics: LG(2), safety: safe(4), ...okd, participants: pt(['السنابل', 'الثبات'], 11), staff: [{ name: P.nAct, role: 'مسؤول النشاط' }], program: [{ day: 1, time: '09:00', t: 'إحماء ومباريات' }], gather_place: 'أمام المقرّ', gather_time: '08:30', transport: 'سيّارات المؤطّرين', packing: ['حذاء رياضيّ', 'ماء'] });
    actv({ title: 'ليلة إيمانيّة', project: 'awtad', kind: 'مبيت', start: d(-20), end: d(-21), place: 'مخيّم الشباب', status: 'مقترح', goals: ['قيام الليل جماعةً', 'قرب المربّي من فوجه'], target: 'فوج الثبات', expected: 12, logistics: LG(1), safety: safe(3), participants: pt(['الثبات'], 5), staff: [{ name: P.nHead, role: 'مسؤول النشاط' }, { name: P.nOff, role: 'مرافق' }], program: [{ day: 1, time: '18:00', t: 'الوصول' }], club_ok: { by: P.nHead, at: d(2) } });
    actv({ title: 'لقاء الأولياء', project: 'club', kind: 'اجتماعي', start: d(17), place: 'قاعة النور', status: 'منفّذ', goals: ['التواصل مع الأسر'], target: 'أولياء الأفواج الأربعة', expected: 30, logistics: LG(4), safety: safe(5), ...okd, eval: { actual: 24 } });
    actv({ title: 'أمسية ثقافيّة', project: 'club', kind: 'ثقافي', start: d(-14), place: 'قاعة النور', status: 'مقترح', goals: ['التعريف بأعلام الجزائر'], expected: 35, logistics: LG(0) });
    actv({ club_id: furq, owner: P.fAct, by_id: 'demo-fAct', created_by: P.fAct, title: 'حملة نظافة الحيّ', project: 'sabili', kind: 'اجتماعي', start: d(8), place: 'حيّ الواحة', status: 'مقيَّم', goals: ['خدمة المجتمع'], expected: 25, logistics: LG(4), safety: safe(7), approved_by: P.fHead, approved_at: d(14), eval: { actual: 28, rating: 'ممتاز', goals: ['تحقّق'], good: 'شارك الجيران.', rec: 'تُجعل فصليّة.' } });
    // الإعلام
    put('office_cfg', nour, { tags: '#نادي_النور_التجريبي', duty: [['السبت', P.nDuty], ['الأحد', P.nSec], ['الأربعاء', P.nDuty], ['الخميس', P.nAct]].map(([day, w]) => ({ day, from: '16:00', to: '20:00', who: w })) });
    [['تغطية: مسابقة «اعرف نبيّك ﷺ»', 'تغطية', 10, 'منشور', quiz], ['تغطية: رحلة إلى الواحة', 'تغطية', 24, 'منشور', trip], ['إعلان: خرجة رياضيّة', 'إعلان', 1, 'جاهز', next], ['فائدة الأسبوع', 'تصميم', 6, 'منشور'], ['حصيلة الشهر', 'حصيلة', 21, 'منشور'], ['مقطع: كلمة مربٍّ', 'مقطع', -3, 'قيد الإعداد']].forEach(p =>
      put('tg_posts', nid(), { club_id: nour, title: p[0], kind: p[1], date: d(p[2]), status: p[3], act_id: p[4] || null, text: p[0] + '\n\n#نادي_النور_التجريبي', by: P.nMedia, by_id: 'demo-nMedia', created: d(26) }));
    [['مكارم: الصدق', 'مكارم', 'نُشرت', nour], ['فتية عظماء (١)', 'فتية عظماء', 'جاهزة', nour], ['أنوار الفتح (١)', 'أنوار الفتح', 'قيد الإعداد', furq], ['مكارم: الأمانة', 'مكارم', 'فكرة', nour]].forEach((x, i) => put('media', nid(), { title: x[0], series: x[1], status: x[2], club_id: x[3], owner: P.nMedia, date: d(15 - i * 8) }));
    // هذه سبيلي
    [['متابعة مدرسة قرآنيّة في الحيّ', 'متابعة مدرسة قرآنية', nour, 'جارٍ', -12], ['شراكة مع مسجد الحيّ', 'شراكة مع مسجد أو جمعية', nour, 'أُنجز', 9], ['ركن كتاب في المقرّ', 'مبادرة مستمرّة', nour, 'أُنجز', 20], ['اتّفاق مع دار الشباب', 'اتّفاق مع إدارة', nour, 'متعثّر', 3], ['سلّة الخير', 'مبادرة مستمرّة', furq, 'مسنَد', -18]].forEach(x =>
      put('missions', nid(), { title: x[0], kind: x[1], club_id: x[2], status: x[3], due: d(x[4]), done_at: x[3] === 'أُنجز' ? d(x[4] + 1) : null, owner: ids.members[(k * 5) % ids.members.length].name }));
    // مركز النور
    put('centers', 'demo-c1', { season: 'المحضن الشتويّ', kind: 'شتوي', club_id: nour, director: P.nHead, start: d(-2), end: d(-12) });
    [['مدير', P.nHead], ['مسؤول النشاطات', P.nAct], ['معلّم القرآن', P.nOff], ['مسؤول الخدمات', P.nDuty]].forEach(x => put('center_staff', nid(), { name: x[1], role: x[0], center_id: 'demo-c1' }));
    ids.members.slice(20, 34).forEach((m, i) => put('campers', nid(), { full_name: m.name, center_id: 'demo-c1', age: 11 + i % 5 }));
    // المداومة
    [[19, P.nDuty, 0], [15, P.nDuty, 0], [12, P.nSec, 0], [8, P.nDuty, 1], [5, P.nSec, 0], [1, P.nDuty, 0]].forEach(([n, w, f], i) => put('duty_log', nid(), { club_id: nour, date: d(n), open: '16:05', close: '20:10', status: 'مُغلق', by: w, by_id: w === P.nSec ? 'demo-nSec' : 'demo-nDuty', checks: { clean: 1, rooms: 1, props: 1 }, visitors: [{ n: ids.members[i * 7].name, p: 'حضور الحصّة', t: '17:20' }, { n: 'وليّ أحد المتربّين', p: 'استفسار', t: '18:05' }],
      calls: 'اتّصال وليّ يسأل عن موعد الحصّة.', needs: i % 2 ? 'ماء للضيافة.' : null, faults: f ? 'تعطّل مكيّف القاعة الكبرى.' : null, reported: f ? P.nHead : null, handover: 'المفتاح عند ' + w + '، والقاعة الصغرى جاهزة.' }));
    // التخطيط الأسبوعيّ والتقارير والتقييم
    put('weekly', nour + '_' + X.office.isoWeek(), { club_id: nour, week: X.office.isoWeek(), checks: [true, true, true, false, false], note: 'الأولويّة لأذونات الخرجة.', by: P.nHead, at: d(1) });
    put('weekly', nour + '_' + X.office.isoWeek(d(7)), { club_id: nour, week: X.office.isoWeek(d(7)), checks: [true, true, true, true, true], by: P.nHead, at: d(7) });
    const mo = (n) => d(n).slice(0, 7), rid = (c, m, p) => `${c}_${m}_${p}`.replace(/[^A-Za-z0-9_-]/g, c => c.charCodeAt(0).toString(36));
    const F = { media: { posts: 'أربعة منشورات.', coverage: 'الرحلة ولقاء الأولياء.', docs: 'حُفظت الصور في الأرشيف.', notes: 'نحتاج مصوّرًا ثانيًا.' }, activities: { programs: 'رحلة ولقاء.', participation: 'مشاركة جيّدة.', results: 'تحقّقت أكثر الأهداف.', recs: 'تقليل الفقرات.' }, training: { courses: 'أربعة لقاءات.', attendance: 'فوق الثمانين بالمئة.', skills: 'إدارة الحوار.', needs: 'تكوين في التحضير.' },
      secretary: { docs: 'رُتّبت الملفّات.', minutes: 'محضران.', mail: 'مراسلة واحدة.', archive: 'حُيّنت القوائم.' }, sabili_lead: { initiatives: 'ركن الكتاب.', partners: 'مسجد الحيّ.', impact: 'إقبال من الجيران.', next: 'توسيع الركن.' }, duty: { summary: 'فُتح المقرّ في مواعيده.', needs: 'صيانة المكيّف.' } };
    const post = { media: 'm', activities: 'a', training: 't', secretary: 's', sabili_lead: 'b', duty: 'u' }, h = (n, by, action) => ({ at: d(n), by, action, note: null });
    for (const p in F) { const w = who[post[p]]; put('office_reports', rid(nour, mo(24), p), { club_id: nour, month: mo(24), post: p, fields: F[p], author: w[1], author_id: w[0], status: 'معتمد', updated: d(20), history: [h(22, w[1], 'رفعه إلى رئيس النادي'), h(20, P.nHead, 'استلمه واعتمده')] }); }
    put('office_reports', rid(nour, mo(24), 'general'), { club_id: nour, month: mo(24), post: 'general', fields: { summary: 'شهر منتظم في مجالاته كلّها.', results: 'رحلة ناجحة، ولقاء أولياء حضره أربعة وعشرون.', challenges: 'الغياب أيّام الاختبارات.', needs: 'صيانة القاعة.' }, author: P.nHead, author_id: 'demo-nHead', status: 'معتمد', updated: d(16), history: [h(19, P.nHead, 'رفعه إلى المتابع المركزي'), h(16, P.central, 'اعتمده اعتمادًا نهائيًّا')] });
    for (const p of ['media', 'secretary']) { const w = who[post[p]]; put('office_reports', rid(nour, mo(0), p), { club_id: nour, month: mo(0), post: p, fields: F[p], author: w[1], author_id: w[0], status: 'مرفوع', updated: d(1), history: [h(1, w[1], 'رفعه إلى رئيس النادي')] }); }
    const q = `${TODAY.slice(0, 4)}-Q${Math.floor((+TODAY.slice(5, 7) - 1) / 3) + 1}`;
    put('club_evals', `${nour}_${q}`, { club_id: nour, period: q, self: { edu: 'جيّد', mentors: 'جيّد', org: 'ممتاز', act: 'جيّد', admin: 'مقبول' }, notes: { edu: 'انتظمت الأفواج الأربعة.', org: 'القرارات تُنجز في آجالها.', admin: 'القوائم تحتاج تحيينًا.' }, impact: { iman: 'عناية أكبر بالصلاة في وقتها.', skills: 'جرأة في الحديث.' }, strengths: 'فريق متعاون.', gaps: 'نقص في التوثيق.', plan: ['تحيين القوائم', 'تكوين مساعد لكلّ مربٍّ'], author: P.nHead, status: 'عند المتابع المركزي', updated: d(1), history: [{ at: d(1), by: P.nHead, action: 'رفعه إلى المتابع المركزي', note: null }] });
    // التحضير واقتراح على الدليل
    [['الصدق في القول والعمل', 'الهمّة'], ['كيف أنظّم أسبوعي؟', 'الروّاد']].forEach(([t, g], i) => { const G = ids.groups.find(x => x.name === g); put('preps', nid(), { module: 'manhal', group_id: G.id, title: t, date: d(3 - i * 9), audience: 'فتيان 12–15 سنة', duration: '45 دقيقة', shared: true, goals_k: 'أن يعرف المعنى بأمثلة من يومه.', goals_w: 'أن يحبّ صاحب هذه الصفة.', goals_b: 'أن يطبّقها في موقف واحد هذا الأسبوع.', hook: 'موقف قصير من المدرسة.', concept: 'تعريف مختصر بلغة الفتيان.', points: 'المعنى\nلماذا نحتاجه؟\nكيف نبدأ؟', apply: 'موقف واحد يكتبه في دفتره.', assess: 'ثلاثة أسئلة سريعة.', evidence: [], by_id: G.mentor, by_name: window.__store['access/' + G.mentor].name, at: d(5) }); });
    put('guide_notes', nid(), { section: 'عامّ', text: 'نقترح إضافة نموذج موحّد لإذن الوليّ.', by: P.nAct, by_id: 'demo-nAct', at: d(6), status: 'open' });
    window.__keep();
  }, { P, ids, TODAY, D: Array.from({ length: 111 }, (_, i) => day(i - 40)) });

  const store = await M(() => window.__store);
  for (const k in store) if (k.startsWith('sync/') || k.startsWith('axes/') || k.startsWith('config/')) delete store[k];
  const out = JSON.stringify(Object.entries(store).map(([p, d]) => ({ p, d })));
  fs.writeFileSync(process.argv[3] || path.join(__dirname, 'seed.json'), out);
  const c = {}; for (const k in store) c[k.split('/')[0]] = (c[k.split('/')[0]] || 0) + 1;
  console.log(Object.entries(c).map(x => x.join(' ')).join(' | ')); console.log(out.length, 'bytes', errs.length ? errs.join('\n') : 'no page errors');
  await br.close(); srv.close();
})().catch(e => { console.log('Error:', e.message); process.exit(1); });
