// مركز النور: أيّام متتابعة في العطل، وبرنامج يُحسب من الوقت والمدّة، وموادّ من أهله، وعبور إلى الأفواج
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/demo/seed.json'), 'utf8'));
const TYPE = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'text/html; charset=utf-8' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
let bad = 0; const ok = (c, t) => { console.log((c ? 'PASS ' : 'FAIL ') + t); if (!c) bad++; };
const MOCK = `(() => { const J = (x) => JSON.parse(JSON.stringify(x));
  const snap = (p, v) => ({ exists: v != null, id: p.split('/')[1], data: () => J(v || {}) });
  const db = { doc: (p) => ({ get: async () => snap(p, await __db('get', p)), set: async (v) => { await __db('set', p, J(v)); }, update: async (v) => { await __db('set', p, { ...(await __db('get', p) || {}), ...J(v) }); } }),
    collection: (c) => ({ get: async () => ({ docs: (await __db('col', c)).map(([k, v]) => snap(k, v)) }) }) };
  const user = { me: async () => ({ name: 'سالم' }), isOwner: async () => false, id: async () => await __db('me') };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null }; })()`;

async function open(br, role, store, theme) {
  const uid = Object.keys(store).filter(k => k.startsWith('access/')).find(k => { const d = store[k], r = d.roles || [d.role]; return r[0] === role && (role !== 'mentor' || d.group_ids?.length); }).split('/')[1];
  const ctx = await br.newContext({ viewport: { width: 360, height: 780 }, timezoneId: 'Africa/Algiers', locale: 'ar-DZ', colorScheme: theme || 'light' });
  await ctx.route('https://**', r => r.fulfill({ body: '' })); await ctx.addInitScript(MOCK);
  await ctx.exposeFunction('__db', async (op, p, v) => { if (op === 'me') return uid; if (op === 'get') return store[p] ?? null;
    if (op === 'col') return Object.entries(store).filter(([k]) => k.startsWith(p + '/')); store[p] = v; });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(+process.env.T || 15000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8842/'); await pg.waitForSelector('#app:not(.hidden)');
  return { pg, ctx, errs };
}

srv.listen(8842, async () => {
  const br = await chromium.launch(), D = (n) => new Date(Date.now() + 36e5 + n * 864e5).toISOString().slice(0, 10);
  const shot = async (pg, n) => { if (process.env.SHOT) { await pg.waitForTimeout(450); await pg.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: true }); } };
  try {
    const store = Object.fromEntries(seed.map(x => [x.p, JSON.parse(JSON.stringify(x.d))]));
    for (const k of Object.keys(store)) if (/^(centers|campers|center_staff)\//.test(k)) delete store[k];
    const clubs = Object.keys(store).filter(k => k.startsWith('clubs/')).map(k => k.split('/')[1]), hk = Object.keys(store).find(k => k.startsWith('access/') && (store[k].roles || [])[0] === 'club_manager' && (store[k].modules || []).includes('nour')), club = store[hk].club_id, other = clubs.find(c => c !== club);
    store['config/ward'] = { ...(store['config/ward'] || {}), off: [{ id: 'h', name: 'عطلة الشتاء', from: D(-10), to: D(30) }] };
    store['centers/c1'] = { season: 'مركز الشتاء', level: 'بنيان ورواسي', kind: 'شتوي', club_id: club, start: D(-1), end: D(2) }; store['centers/cx'] = { season: 'مركز آخر', kind: 'شتوي', club_id: other, start: D(-1), end: D(2) };
    store['campers/px'] = { full_name: 'غريب التجريبي', center_id: 'cx', age: 12 };
    const gid = Object.keys(store).find(k => k.startsWith('groups/') && store[k].club_id === club && store[k].status !== 'متوقف').split('/')[1];
    store['circles/zz'] = { name: 'حلقة التجربة', club_id: club, day: 'الأحد', riwaya: 'ورش', status: 'نشطة' }; store['students/z1'] = { full_name: 'سعد الحلقيّ التجريبي', circle_id: 'zz', status: 'نشط', guardian_phone: '0550112233' };
    const { pg, ctx, errs } = await open(br, 'club_manager', store), t = () => pg.textContent('#view'), wt = (n) => pg.waitForTimeout(n), meets = () => Object.entries(store).filter(([k]) => k.startsWith('nour_meets/')), camp = () => Object.entries(store).filter(([k, v]) => k.startsWith('campers/') && v.center_id === 'c1');
    const tab = async (k) => { await pg.evaluate(k => { sessionStorage.setItem('tab_nour', k); Murtaqa.go('nour'); }, k); await wt(350); }, foot = (x) => pg.click(`.modal .foot button:text-is("${x}")`);
    const u = await pg.evaluate(() => { const N = Murtaqa.nour, ks = Object.keys(N.TOPIC), day = [120, 150, 180, 210, 240].map(d => N.dayFor(d)); return { n: ks.length, five: N.pick(5).map(k => k[0]).sort().join(''), dup: new Set(N.pick(99)).size, mix: N.order(['x:أ', ...N.pick(10)], true).map(k => k[0]).join(''), full: ks.every(k => { const t = N.TOPIC[k]; return t.t && t.ref && t.idea && t.v && t.act && t.q.length === 3; }),
      sum: day.map(l => l.reduce((a, x) => a + x.min, 0)).join(), ord: day.every(l => /القرآن/.test(l[0].t) && /ترفيه/.test(l[1].t) && /انصراف/.test(l[l.length - 1].t) && /الموادّ/.test(l[l.length - 2].t)), two: N.perDay({ dur: 240 }) + '' + N.perDay({ dur: 120 }), at: N.timed(N.dayFor(120), '16:00').map(x => x.at).join() }; });
    ok(u.n === 26 && u.full && u.five === 'ampqs' && u.dup === 26 && u.mix === 'qspmaxqspma', 'المقترح تامّ متنوّع، ومادّة أهل المركز بينه'); ok(u.sum === '120,150,180,210,240' && u.ord, 'من ساعتين إلى أربع: القرآن فالترفيه فالموادّ فالانصراف');
    ok(u.at === '16:00,16:45,17:15,17:55' && u.two === '21', 'والساعات تُحسب من البداية، وعدد الموادّ من وقتها');
    // من ضغط قسمًا والرئيسيّة لم تكتمل يصل إليه، ولا تُكتب الرئيسيّة فوقه
    for (const d of [0, 5, 15, 30, 60]) { const bad = await pg.evaluate(async (d) => { sessionStorage.setItem('tab_nour', 'prog'); Murtaqa.go('hub'); await new Promise(r => setTimeout(r, d)); Murtaqa.go('nour'); const t0 = performance.now(); let ok = 0; while (performance.now() - t0 < 6000 && ok < 6) { await new Promise(r => setTimeout(r, 100)); ok = document.querySelector('.nr-next') ? ok + 1 : 0; } return ok < 6; }, d); if (bad) ok(false, 'الانتقال السريع بعد ' + d); }
    await tab('prog'); await pg.waitForSelector('.nr-next'); ok((await t()).includes('النشاطات والترفيه') && (await t()).includes('الموادّ التربويّة') && !(await t()).includes('مركز آخر'), 'البداية: أركان اليوم الثلاثة معًا، ولا يظهر مركز نادٍ آخر'); await shot(pg, 'n1');
    // أيّام الأسبوع: على حسب المتاح
    const w = await pg.evaluate(() => { const N = Murtaqa.nour, c = { start: '2027-01-02', end: '2027-01-31' }, W = (s) => Object.fromEntries([...s].map((x, i) => [[6, 0, 1, 2, 3, 4, 5][i], { w: 'work', a: 'act', h: 'host', r: 'rest' }[x]])), n = (y, k) => N.daysLeft(y, [], c.start).filter(d => N.kindOf(y, d) === k).length;
      const six = { ...c, sys: { w: W('wwwwwar') } }, alt = { ...c, sys: { alt: true, w: W('wwwwwwr') } }, three = { ...c, sys: { w: W('wrwrwrr') } }, l = N.daysLeft(alt, [], c.start), one = { ...six, ex: { '2027-01-03': { k: 'rest' }, '2027-01-07': { k: 'host', t: 'الشيخ', at: '18:00' } } };
      return { all: n(c, 'work'), six: [n(six, 'work'), n(six, 'act')].join(), alt: l.length, seq: l.slice(0, 5).join(), three: n(three, 'work'), one: [n(one, 'work'), n(one, 'act'), n(one, 'host')].join(), t: N.dayT(one, '2027-01-07'), s: N.sysT(six), s3: N.sysT(three) }; });
    ok(w.all === 30 && w.six === '22,4' && w.three === 13, 'كلّ يوم 30، وخمسة أيّام مع نشاط السادس 22 و4، وثلاثة أيّام 13'); ok(w.alt === 13 && w.seq === '2027-01-02,2027-01-04,2027-01-06,2027-01-09,2027-01-11', 'ويوم بعد يوم لا تُفسده الجمعة');
    ok(w.one === '21,3,1' && w.t.t === 'استضافة: الشيخ' && w.t.at === '18:00', 'ويوم بعينه يخالف نظامه'); ok(w.s === 'عمل: السبت إلى الأربعاء · نشاط: الخميس · راحة: الجمعة' && w.s3.startsWith('عمل: السبت والاثنين والأربعاء'), 'ويُقرأ النظام بأسماء الأيّام');
    store['centers/c1'].end = D(33); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('prog'); ok((await t()).includes('ما أيّام المركز في الأسبوع؟'), 'مركز طويل بلا نظام: يُسأل عن أيّامه');
    await pg.click('[data-say=week]'); await pg.waitForSelector('.nr-wd'); await pg.click('[data-p] [data-sv=six]'); await pg.click('.nr-wd[data-i="4"] [data-sv=host]'); await shot(pg, 'k1'); await foot('حفظ الأيّام'); await wt(300); ok(store['centers/c1'].sys.w[4] === 'host' && store['centers/c1'].sys.w[5] === 'rest', 'صورة جاهزة، ثمّ يغيّر أيّ يوم');
    await pg.click(`[data-dt="${D(2)}"]`); await pg.click('.modal [data-sv=act]'); await pg.fill('.modal [name=t]', 'خرجة إلى البستان'); await shot(pg, 'k2'); await foot('حفظ'); await wt(300); ok(store['centers/c1'].ex[D(2)].t === 'خرجة إلى البستان' && (await t()).includes('نشاط: خرجة إلى البستان'), 'ويوم واحد يُغيَّر وحده'); await shot(pg, 'k3');
    ok(await pg.evaluate(async () => { const r = (await Murtaqa.api.get('/centers')).find(x => x.id === 'c1'); await Murtaqa.api.put('/centers/c1', r); return !!(await Murtaqa.oneOf('centers', 'c1')).sys; }), 'وتعديل بطاقة المركز لا يمحو نظامه');
    // اليوم راحة، ثمّ يوم فات لم ينعقد، ثمّ يوم نشاط
    store['centers/c1'].ex = { [D(0)]: { k: 'rest' } }; store['centers/c1'].sys = undefined; delete store['centers/c1'].sys; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('prog'); await pg.click('[data-rec]'); await pg.waitForSelector('.modal [name=date]'); ok(!meets().length && (await pg.textContent('.modal')).includes('راحة') && await pg.inputValue('.modal [name=date]') === D(-1), 'لا يُفتح سجلّ في يوم راحة إلّا بتاريخ يُكتب');
    await foot('لم ينعقد'); await wt(300); ok(store['centers/c1'].ex[D(-1)].k === 'rest', 'و«لم ينعقد» يُسقط اليوم من الحساب');
    store['centers/c1'].ex = { [D(0)]: { k: 'act', t: 'مباراة' } }; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('prog'); ok((await pg.textContent('.nr-next')).includes('نشاط: مباراة'), 'يوم النشاط يتقدّم على الموادّ'); await pg.click('[data-rec]'); await pg.waitForSelector('#nm-k'); await wt(200);
    ok(meets()[0][1].kind === 'act' && meets()[0][1].what === 'مباراة' && !meets()[0][1].topic, 'وسجلّه بلا مادّة'); await shot(pg, 'k4'); await pg.selectOption('#nm-k', 'work'); await pg.click('#save'); await wt(300); ok(!meets()[0][1].kind && !meets()[0][1].what, 'ويُغيَّر نوعه من سجلّه');
    delete store[meets()[0][0]]; delete store['centers/c1'].ex; store['centers/c1'].end = D(2); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('prog'); await pg.waitForSelector('.nr-next');
    // النشاطات والترفيه بأسمائها، على قدر الفئة
    const gg = await pg.evaluate(() => { const N = Murtaqa.nour, G = Object.values(N.GAME), b = { level: 'بنيان' }, r = { level: 'رواسي' }, m = [], ty = []; for (let i = 0; i < 6; i++) { const g = N.nextGame(b, m); m.push({ games: [g.k] }); ty.push(g.ty); }
      return { n: G.length, full: G.every(g => g.t && g.how && g.tool && /^[br]+$/.test(g.lv)), fit: m.every(x => N.GAME[x.games[0]].lv.includes('b')), uniq: new Set(m.map(x => x.games[0])).size, var: ty.every((x, i) => !i || x !== ty[i - 1]), five: new Set(ty.slice(0, 5)).size, r: N.GAME[N.nextGame(r, []).k].lv.includes('r'), per: [N.perDay({ dur: 180, level: 'بنيان' }), N.perDay({ dur: 180, level: 'رواسي' }), N.perDay({ dur: 240, per: 1 })].join() }; });
    ok(gg.n === 18 && gg.full && gg.fit && gg.r && gg.uniq === 6 && gg.var && gg.five === 5, 'الألعاب تامّة، والمقترح على قدر الفئة ويتنوّع'); ok(gg.per === '2,1,1', 'مادّة أو مادّتان: على الفئة والوقت، أو كما اختار أهل المركز');
    // برنامج اليوم
    await pg.click('[data-day]'); await pg.waitForSelector('.nr-dr'); await pg.click('[data-per] [data-sv=pm]'); await pg.click('[data-dur] [data-sv="150"]'); ok((await pg.textContent('[data-sum]')).includes('18:30'), 'مساءً ساعتين ونصفًا: الانصراف 18:30');
    await pg.click('[data-more="الصلاة"]'); ok((await pg.textContent('[data-sum]')).includes('18:45') && await pg.inputValue('.nr-dr:nth-last-child(2) [data-t]') === 'ختام وانصراف', 'والصلاة تُضاف قبل الانصراف');
    await pg.click('[data-dur] [data-sv="180"]'); ok((await pg.$$('.nr-dr')).length === 5 && (await pg.textContent('[data-sum]')).includes('19:00'), 'وتغيير المدّة يوزّع على فقراته ولا يمحوها'); await shot(pg, 'n2'); await foot('حفظ البرنامج'); await wt(300);
    ok(store['centers/c1'].dur === 180 && store['centers/c1'].time === '16:00' && (await t()).includes('من 16:00 إلى 19:00'), 'حُفظ وقت المركز');
    // الموادّ
    await pg.click('[data-plan]'); await pg.waitForSelector('#np-n'); ok(await pg.inputValue('#np-n') === '3', 'بقي ثلاثة أيّام وإن كانت كلّها عطلة، فثلاث موادّ');
    await pg.fill('#np-x', 'آداب الطعام'); await pg.click('[data-addx]'); await pg.click('[data-sug]'); ok((await pg.$$('.nr-ax input:checked')).length === 3 && await pg.isChecked('.nr-ax input[value="x:آداب الطعام"]'), 'مادّة من عندك، والمقترح يُكمل ما نقص'); await shot(pg, 'n3');
    await foot('حفظ الموادّ'); await wt(300); ok(store['centers/c1'].plan.length === 3 && store['centers/c1'].plan.includes('x:آداب الطعام') && store['centers/c1'].dur === 180, 'حُفظت الموادّ مع البرنامج');
    // المتربّون من الأصناف الثلاثة
    await tab('campers'); ok(!(await t()).includes('غريب'), 'متربّو نادٍ آخر لا يظهرون'); await pg.click('[data-pick]'); await pg.waitForSelector('[name=src]');
    await pg.selectOption('.modal [name=src]', 'g:' + gid); for (const x of (await pg.$$('[data-p]:not(:disabled)')).slice(0, 2)) await x.check(); await pg.selectOption('.modal [name=src]', 'c:zz'); await pg.check('[data-p=z1]'); await shot(pg, 'n4'); await foot('إضافة إلى المركز'); await wt(400);
    ok(camp().length === 3 && camp().filter(([, x]) => x.src === 'من فوج تربويّ' && x.member_id).length === 2 && camp().some(([, x]) => x.student_id === 'z1' && !x.member_id && !x.phone), 'اختيار من الفوج والحلقة دفعة واحدة');
    await pg.click('[data-pick]'); await pg.waitForSelector('[name=src]'); await pg.selectOption('.modal [name=src]', 'c:zz'); ok(await pg.isDisabled('[data-p=z1]'), 'ومن أُضيف لا يُضاف ثانية'); await foot('إغلاق').catch(() => {});
    store['campers/ext'] = { full_name: 'خالد الجديد التجريبي', center_id: 'c1', age: 14, phone: '0661223344', src: 'من خارج نشاطنا', status: 'نشط' }; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('campers'); await shot(pg, 'n5');
    const z = camp().find(([, x]) => x.student_id === 'z1')[0].split('/')[1], gm = camp().find(([, x]) => x.member_id)[0].split('/')[1];
    // يوم فات بيومه، ثمّ اليوم
    store['nour_meets/d1'] = { center_id: 'c1', club_id: club, date: D(-1), topic: store['centers/c1'].plan[0], hifz: 'الملك 1 إلى 5', task: 'برّ الوالدين', means: ['quran'], rows: { ext: { state: 'حاضر', hz: true, star: true }, [z]: { state: 'غائب' } } }; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300);
    await tab('prog'); ok((await t()).includes('اسألهم أوّلًا') && (await t()).includes('قُدّم 1 من 3'), 'يذكّر بعمل الأمس، وتسقط المادّة التي قُدّمت'); await shot(pg, 'n6');
    await pg.click('[data-rec]'); await pg.waitForSelector('#rt'); ok(meets().length === 2 && meets().some(([, x]) => x.date === D(0) && x.topic === store['centers/c1'].plan[1]), 'اليوم يُفتح بضغطة، بمادّته التالية');
    const tk = (p, k) => pg.check(`tr[data-p="${p}"] [data-k=${k}]`); await pg.fill('[name=hifz]', 'الملك 6 إلى 10'); await tk('ext', 'star'); await pg.click('#save'); await wt(250); ok(!meets().find(([, x]) => x.date === D(0))[1].rows.ext, 'لا يُحفظ «برز» بلا حضور');
    await pg.click(`label[for="s_${z}_3"]`); await pg.click('#all'); await tk('ext', 'hz'); await tk('ext', 'did'); await tk(z, 'hz'); await pg.click('#save'); await wt(250); ok(!meets().find(([, x]) => x.date === D(0))[1].rows.ext, 'ولا لغائب');
    await pg.uncheck(`tr[data-p="${z}"] [data-k=hz]`); await pg.click('[data-gq]'); await pg.selectOption('[data-gs]', 'x'); await pg.fill('[data-gi]', 'لعبة الكراسي'); await pg.click('[data-ga]'); await pg.click('[data-games] [data-game]'); await pg.waitForSelector('.modal .nr-card'); await shot(pg, 'g1'); await foot('إغلاق').catch(() => {}); await pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; }); await pg.selectOption('[name=topic2]', 'x'); await pg.fill('[name=topic2_x]', 'سيرة مختصرة'); await shot(pg, 'n7'); await pg.click('#save'); await wt(350);
    const m = meets().find(([, x]) => x.date === D(0))[1]; ok(m.rows.ext.hz && m.rows.ext.did && m.rows.ext.star && m.means.includes('quran') && m.topic2 === 'x:سيرة مختصرة' && store['centers/c1'].plan.includes('x:سيرة مختصرة'), 'حُفظ التسميع والعمل والبروز ومادّة ثانية');
    ok(m.games.length === 2 && m.games[1] === 'x:لعبة الكراسي' && m.means.includes('sport'), 'والألعاب تُسجَّل بأسمائها، من المقترح أو من عندك'); await tab('prog'); ok((await t()).includes('لعبة الكراسي') && !(await t()).includes('يومان بلا نشاط ولا ترفيه'), 'وتظهر في برنامج اليوم مع الحفظ والموادّ'); await shot(pg, 'n8');
    // العبور
    await tab('cross'); const card = `[data-c=ext]`; ok((await pg.$$('[data-c]')).length === 2 && (await pg.textContent(card)).includes('رقم صعب') && await pg.$eval('[data-c]', x => x.dataset.c) === 'ext', 'خارج الأفواج وحدهم، والجادّ أوّلًا');
    ok(!(await pg.$(`${card} [data-w=s]`)), 'مركز قصير: الصفات مرّة واحدة'); await shot(pg, 'n9'); await pg.click(`${card} [data-w=e]`); await pg.waitForSelector('.nr-tr'); await pg.click('label[for=t_pray_clear]'); await shot(pg, 'n10'); await foot('حفظ'); await wt(300); ok(store['nour_marks/ext'].e.pray === 'clear', 'حُفظت صفاته');
    await pg.click(`[data-c="${z}"] [data-later]`); await wt(300); ok(!!store['campers/' + z].later, '«للنشاط القادم» لمن لم يحن وقته');
    await pg.click(`${card} [data-join]`); await pg.selectOption('.modal [name=group_id]', gid); await foot('ضمّه'); await pg.waitForSelector('.saved'); await shot(pg, 'n11');
    const M1 = store['members/n' + 'ext']; ok(M1.group_id === gid && M1.guardian_phone === '0661223344' && store['campers/ext'].joined_to === gid && store['campers/ext'].phone === '0661223344', 'ضُمّ إلى الفوج ببطاقته ورقم وليّه');
    await pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; }); const pro = (id) => pg.evaluate(async ([i, g]) => { try { await Murtaqa.api.post('/nour/promote', { camper_id: i, group_id: g }); return ''; } catch (e) { return e.message; } }, [id, gid]);
    ok((await pro('ext')).includes('في فوج من قبل') && (await pro('px')).includes('لرئيس النادي'), 'ولا يُضمّ مرّتين، ولا من مركز نادٍ آخر'); ok(await pro(z) === '' && store['students/z1'].member_id === store['campers/' + z].member_id && store['students/z1'].circle_id === 'zz', 'وطالب الحلقة يُربط ملفّه، ويبقى في حلقته');
    await tab('cross'); await pg.click('[data-f=won]'); await wt(250); ok((await pg.$$('[data-c]')).length === 2, 'ويظهران فيمن انتقل'); await shot(pg, 'n12');
    await tab('path'); await pg.waitForSelector('[data-page] a'); ok((await pg.$$eval('[data-page] a', l => l.map(x => x.href).join(' '))) === 'https://www.facebook.com/share/1Fmmp62KmC/ https://www.instagram.com/al_no__or/', 'وصفحتا المركز في فيسبوك وإنستغرام'); await shot(pg, 'n13'); await pg.click('details.opt>summary'); await pg.click('[data-card=q1]'); await pg.waitForSelector('.nr-card'); ok((await pg.textContent('.nr-card')).includes('سورة لقمان: 12 إلى 19'), 'بطاقة المادّة بنصّها');
    await foot('حضّر هذه المادّة'); await wt(500); ok((await pg.$$eval('#view input, #view textarea', l => l.map(x => x.value).join('|'))).includes('وصايا لقمان'), 'والتحضير يبدأ منها');
    const err = (p) => pg.evaluate(async (p) => { try { await Murtaqa.api.del(p); return ''; } catch (e) { return e.message; } }, p); ok((await err('/centers/c1')).includes('فلا يُحذف') && (await err('/campers/ext')).includes('منقطع'), 'ما له سجلّ لا يُحذف');
    if (process.env.SHOT) { await tab('prog'); const [p2] = await Promise.all([ctx.waitForEvent('page'), pg.click('[data-rep]')]); await p2.waitForTimeout(500); await p2.screenshot({ path: process.env.SHOT + '/r1.png', fullPage: true }); await p2.close();
      const mid = meets().find(([, x]) => x.date === D(0))[0].split('/')[1];
      for (const th of ['light', 'dark']) { await pg.emulateMedia({ colorScheme: th }); await pg.setViewportSize({ width: 1180, height: 820 }); for (const k of ['prog', 'cross', 'center_staff']) { await tab(k); await shot(pg, `w_${th}_${k}`); } await tab('prog'); await pg.click('[data-day]'); await wt(300); await shot(pg, `w_${th}_day`); await pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; }); await pg.evaluate(id => Murtaqa.go('nour_meet', id), mid); await pg.waitForSelector('#rt'); await shot(pg, `w_${th}_meet`); }
      await pg.emulateMedia({ colorScheme: 'light' }); await pg.setViewportSize({ width: 360, height: 780 }); }
    // بعد انتهائه
    store['centers/c1'].end = D(0); store['centers/c1'].start = D(-9); store['nour_meets/d1'].date = D(-2); store['centers/c1'].end = D(-1); store['campers/new'] = { full_name: 'رابع التجريبي', center_id: 'c1', src: 'من خارج نشاطنا', status: 'نشط' }; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('prog');
    ok((await t()).includes('متربٍّ واحد لم يُنظر') && (await t()).includes('انتقل إلى الأفواج 2'), 'وبعد انتهائه يذكّر بمن لم يُنظر في أمره'); await shot(pg, 'n14'); await tab('centers'); await shot(pg, 'n15'); await tab('center_staff'); await shot(pg, 'n16');
    // ما يصنعه بيده، ومن بقي في فوجه بعد شهرين
    await tab('cross'); await pg.click('[data-f=out]'); await wt(250); await pg.click('[data-c=new] [data-work]'); await pg.waitForSelector('.modal [data-k]'); await shot(pg, 'n17'); await foot('حفظ'); await wt(200); ok(!store['campers/new'].work, 'لا يُحفظ عمل بلا نوع');
    await pg.click('.modal [data-k=speech]'); await pg.fill('.modal [name=sup]', 'مشرف تجريبيّ'); await foot('حفظ'); await wt(300); ok(store['campers/new'].work?.k === 'speech' && !store['campers/new'].work.done && (await pg.textContent('[data-c=new]')).includes('كلمة يلقيها'), 'عمل واحد يصنعه المتربّي بيده');
    await pg.click('[data-c=new] [data-work]'); await pg.check('.modal [name=done]'); await foot('حفظ'); await wt(300); ok(store['campers/new'].work.done === D(0) && store['campers/new'].work.sup === 'مشرف تجريبيّ', 'ويؤشَّر حين يُنجَز'); await shot(pg, 'n18');
    for (const i of ['ext', z]) store['campers/' + i].joined = D(-70); store[`members/${store['campers/' + z].member_id}`].status = 'منقطع'; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('cross'); await pg.click('[data-f=won]'); await wt(300);
    ok((await t()).includes('مرّ شهران على ضمّ 2، وما زال في الأفواج منهم 1'), 'وبعد شهرين يُعرف من بقي في فوجه'); await shot(pg, 'n19');
    await pg.evaluate(() => Murtaqa.go('hub')); await wt(300); ok((await t()).includes('مركز النور'), 'والرئيسيّة سليمة');
    ok(!errs.length, 'بلا أخطاء ' + (errs[0] || '')); await ctx.close();
  } catch (e) { ok(false, e.message); }
  await br.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
});
