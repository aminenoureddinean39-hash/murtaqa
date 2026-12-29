// الحصّة التي لم تنعقد والعطل العامّة: لا تُحسب تقصيرًا، ولا يختفي الانقطاع
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/demo/seed.json'), 'utf8'));
const TYPE = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'text/html; charset=utf-8' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
let bad = 0; const ok = (c, t) => { console.log((c ? 'PASS ' : 'FAIL ') + t); if (!c) bad++; };
const MOCK = `(() => { const J = (x) => JSON.parse(JSON.stringify(x));
  const snap = (p, v) => ({ exists: v != null, id: p.split('/')[1], data: () => J(v || {}) });
  const db = { doc: (p) => ({ get: async () => snap(p, await __db('get', p)), set: async (v) => { await __db('set', p, J(v)); }, update: async (v) => { await __db('set', p, { ...(await __db('get', p) || {}), ...J(v) }); }, delete: async () => { await __db('del', p); } }),
    collection: (c) => ({ get: async () => ({ docs: (await __db('col', c)).map(([k, v]) => snap(k, v)) }) }) };
  const user = { me: async () => ({ name: 'سالم' }), isOwner: async () => false, id: async () => await __db('me') };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null }; })()`;

const store = Object.fromEntries(seed.map(x => [x.p, JSON.parse(JSON.stringify(x.d))])), P = (r, f = () => 1) => { const k = Object.keys(store).find(k => k.startsWith('access/') && (store[k].roles || [store[k].role])[0] === r && f(store[k])); return k && k.split('/')[1]; };
async function open(br, uid) {
  const ctx = await br.newContext({ viewport: { width: 360, height: 780 }, timezoneId: 'Africa/Algiers', locale: 'ar-DZ' });
  await ctx.route('https://**', r => r.fulfill({ body: '' })); await ctx.addInitScript('' + MOCK);
  await ctx.exposeFunction('__db', async (op, p, v) => { if (op === 'me') return uid; if (op === 'get') return store[p] ?? null;
    if (op === 'col') return Object.entries(store).filter(([k]) => k.startsWith(p + '/')); if (op === 'del') { delete store[p]; return; } store[p] = v; });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(+process.env.T || 15000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8833/'); await pg.waitForSelector('#app:not(.hidden)');
  const clr = () => pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  const go = async (v) => { await clr(); await pg.evaluate(v => Murtaqa.go(v), v); await pg.waitForTimeout(120); };
  return { store, pg, ctx, errs, go, clr };
}

const col = (s, c) => Object.entries(s).filter(([k]) => k.startsWith(c + '/')).map(([, v]) => v);

const D = (n) => { const d = new Date(Date.now() + 36e5); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], dayN = (n) => WD[new Date(D(n) + 'T12:00:00Z').getUTCDay()];
srv.listen(8833, async () => {
  const br = await chromium.launch(), W = (pg) => pg.waitForTimeout(250);
  try {
    const head = P('club_manager'), C = store['access/' + head].club_id, gOf = (a) => (a.group_ids || []).find(g => store['groups/' + g]?.club_id === C), men = P('mentor', gOf), G = gOf(store['access/' + men]);
    const shot = (pg, n) => process.env.SHOT && pg.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: true });
    // الفوج يلتقي في مثل يوم أوّل أمس، ولم تُسجَّل حصّته الأخيرة
    store['access/' + men].group_ids = [G]; store['access/' + men].roles = ['mentor']; store['access/' + men].role = 'mentor'; store['groups/' + G].meeting_day = dayN(2);
    for (const k of Object.keys(store)) { if (k.startsWith('sessions/') && store[k].group_id === G) delete store[k]; if (k.startsWith('access/') && store[k].club_id === C && (store[k].roles || [store[k].role]).includes('club_followup')) delete store[k]; }
    const ses = (id, n) => { store['sessions/' + id] = { group_id: G, date: D(n), rows: {} }; };
    const mid = Object.keys(store).find(k => k.startsWith('members/') && store[k].group_id === G).split('/')[1];
    ses('s1', 23); store['sessions/s1'].rows = { [mid]: { state: 'حاضر' } };
    let m = await open(br, men); await m.go('inbox'); await m.pg.waitForSelector('.inbox-i:has-text("لم تُسجَّل حصّة")'); ok(true, 'الحصّة الفائتة تظهر أوّلًا');
    await m.go('hub'); await m.pg.waitForSelector('[data-skip]'); await shot(m.pg, 'k1'); await m.pg.click('[data-skip]'); await m.pg.waitForSelector('[data-why]'); await W(m.pg); await shot(m.pg, 'k2');
    await m.pg.fill('.modal [name=date]', D(3)); await m.pg.click('[data-why="امتحانات"]'); await W(m.pg); ok(!col(store, 'skips').length, 'يوم ليس موعد الفوج: مردود');
    await m.pg.fill('.modal [name=date]', D(2)); await m.pg.click('[data-why="امتحانات"]'); await W(m.pg); await W(m.pg);
    const sk = store[`skips/${G}_${D(2)}`]; ok(sk && sk.reason === 'امتحانات' && sk.club_id === C && !(await m.pg.$('.modal')), 'سبب بضغطة واحدة');
    await m.pg.waitForSelector('.next.ok'); ok(/لم تنعقد حصّة .*امتحانات/.test(await m.pg.innerText('.next.ok')), 'البطاقة تذكر السبب ولا تلوم'); await shot(m.pg, 'k3');
    await m.go('inbox'); await m.pg.waitForSelector('#view h1'); await W(m.pg); ok(!(await m.pg.$('.inbox-i:has-text("لم تُسجَّل حصّة")')), 'وسقط التنبيه الأحمر');
    await m.pg.evaluate(g => { sessionStorage.setItem('gtab', 'sessions'); Murtaqa.go('group', g); }, G); await m.pg.waitForSelector('[data-unskip]'); await shot(m.pg, 'k4'); await m.pg.click('[data-unskip]'); await W(m.pg); await m.pg.waitForSelector('.due-m'); ok(!col(store, 'skips').length, 'التراجع يعيدها'); await shot(m.pg, 'k5');
    await m.pg.click('[data-dskip]'); await m.pg.fill('.modal [name=other]', 'مناسبة في الحيّ'); await m.pg.click('.modal .foot button >> nth=0'); await W(m.pg); ok(col(store, 'skips')[0]?.reason === 'مناسبة في الحيّ', 'وسبب مكتوب');
    const r1 = await m.pg.evaluate(async ([g, d]) => { try { await Murtaqa.api.post('/sessions', { group_id: g, date: d }); return ''; } catch (e) { return e.message; } }, [G, D(2)]); ok(!r1 && !col(store, 'skips').length, 'تسجيل الحصّة يزيل «لم تنعقد» ' + r1);
    const r2 = await m.pg.evaluate(async ([g, d]) => { try { await Murtaqa.api.post('/skips', { group_id: g, date: d, reason: 'عطلة' }); return ''; } catch (e) { return e.message; } }, [G, D(2)]); ok(/منعقدة/.test(r2), 'ولا يُقال «لم تنعقد» لحصّة مسجَّلة');
    ok(!m.errs.length, 'بلا أخطاء ' + (m.errs[0] || '')); await m.ctx.close();
    for (const k of Object.keys(store)) if (k.startsWith('sessions/') && store[k].group_id === G && k !== 'sessions/s1') delete store[k];
    // الحساب: من أوّل حصّة، بلا العطل ولا ما عُرف سببه (المواعيد: 23 و16 و9 و2)
    const reg = (pg, off, skips) => pg.evaluate(([g, off, sk, f, t]) => { const o = Murtaqa.state.off; Murtaqa.state.off = off; const r = Murtaqa.regular(Murtaqa.groupOf(g), [{ group_id: g, date: f }], sk.map(d => ({ group_id: g, date: d })), '2000-01-01', t); Murtaqa.state.off = o; return r && [r.held, r.due, r.skipped].join('/'); }, [G, off, skips, D(23), D(0)]);
    let a = await open(br, head); ok(await reg(a.pg, [], []) === '1/4/0', 'الانتظام من أوّل حصّة: واحدة من أربع'); ok(await reg(a.pg, [], [D(9)]) === '1/3/1', 'ما عُرف سببه يخرج من المنتظر');
    ok(await reg(a.pg, [{ name: 'x', from: D(17), to: D(8), zad: 1 }], []) === '1/2/0', 'والعطلة كذلك');
    ok(await a.pg.evaluate(g => Murtaqa.regular(Murtaqa.groupOf(g), [], [], '2000-01-01', '2999-01-01') === null, G), 'وفوج لم يبدأ لا يُعطى نسبة');
    // مرّتان متتاليتان: يُنبَّه رئيس النادي حين لا متابع له
    store[`skips/${G}_${D(9)}`] = { group_id: G, club_id: C, date: D(9), reason: 'عذر المربّي' }; await a.ctx.close(); a = await open(br, head); await a.go('inbox'); await a.pg.waitForSelector('.inbox-i'); await W(a.pg); ok(!(await a.pg.$('.inbox-i:has-text("متتاليتين")')), 'مرّة واحدة لا تنبّه');
    store[`skips/${G}_${D(2)}`] = { group_id: G, club_id: C, date: D(2), reason: 'امتحانات' }; await a.ctx.close(); a = await open(br, head); await a.go('inbox'); await a.pg.waitForSelector('.inbox-i:has-text("مرّتين متتاليتين")'); ok(true, 'ومرّتان متتاليتان تنبّهان متابع النادي أو رئيسه'); await shot(a.pg, 'k6');
    await a.go('sessions'); await a.pg.waitForSelector('details:has-text("حصص لم تنعقد")'); ok(true, 'وتظهر أسبابها في صفحة الحصص');
    store['sessions/s1'].rows = Object.fromEntries(['a', 'b', 'c', 'd'].map((x, i) => [x, { state: ['حاضر', 'حاضر', 'غائب', 'غائب بعذر'][i] }])); store['sessions/s1'].date = D(0);
    for (const k of Object.keys(store)) if (k.startsWith('sessions/') && k !== 'sessions/s1' && store['groups/' + store[k].group_id]?.club_id === C) delete store[k];
    await a.ctx.close(); a = await open(br, head); await a.go('ceval'); await a.pg.waitForSelector('.cr-auto'); const ev = await a.pg.evaluate(() => document.querySelector('.cr-auto').textContent); ok(/دون المعذورين: 67٪/.test(ev) && /الغياب بعذر: 1/.test(ev) && /لم تبدأ حصصها/.test(ev), 'تقييم النادي: المعذور لا يُنقص النسبة، ويُذكر وحده'); await shot(a.pg, 'k7'); ok(!a.errs.length, 'بلا أخطاء ' + (a.errs[0] || '')); await a.ctx.close();
    // العطلة: تضيفها الإدارة مرّة، فلا يُطالَب أحد
    for (const k of Object.keys(store)) if (k.startsWith('skips/') || k === 'sessions/s1') delete store[k]; ses('s0', 9);
    const adm = P('admin'); a = await open(br, adm); await a.go('settings'); await a.pg.click('#add-off'); await a.pg.fill('.modal [name=name]', 'عطلة الشتاء'); await a.pg.fill('.modal [name=from]', D(4)); await a.pg.fill('.modal [name=to]', D(6)); await a.pg.click('.modal .foot button >> nth=0'); await W(a.pg); ok(!store['config/ward']?.off?.length, 'نهاية قبل البداية: مردودة');
    await a.pg.fill('.modal [name=to]', D(-3)); await a.pg.click('.modal .foot button >> nth=0'); await a.pg.waitForSelector('[data-offdel]'); await W(a.pg); await a.pg.locator('#off-c').scrollIntoViewIfNeeded(); process.env.SHOT && await a.pg.screenshot({ path: process.env.SHOT + '/k8.png' });
    ok(store['config/ward'].off[0].name === 'عطلة الشتاء' && store['config/ward'].items.length, 'حُفظت العطلة، وبقي الوِرد'); await a.pg.evaluate(() => Murtaqa.api.put('/config/ward', { hijri: 1 })); ok(store['config/ward'].off.length === 1, 'وتعديل إعداد آخر لا يمحوها'); await a.ctx.close();
    m = await open(br, men); await m.go('hub'); await m.pg.waitForSelector('.next.ok'); ok(/عطلة الشتاء/.test(await m.pg.innerText('.next.ok')), 'في العطلة لا يُطالَب المربّي'); await m.go('inbox'); await W(m.pg); ok(!(await m.pg.$('.inbox-i:has-text("لم تُسجَّل حصّة")')), 'ولا تنبيه في «مهامّي»'); ok(!m.errs.length, 'بلا أخطاء ' + (m.errs[0] || '')); await m.ctx.close();
    // الحلقة
    const te = 'teach1', zc = Object.keys(store).find(k => k.startsWith('circles/') && store[k].status !== 'متوقّفة'), Z = zc && zc.split('/')[1];
    store['access/' + te] = { name: 'معلّم الحلقة', role: 'circle_teacher', roles: ['circle_teacher'], club_id: store[zc].club_id || null, circle_ids: [Z], group_ids: [], modules: ['zad'] };
    if (Z) { store['config/ward'].off[0].zad = 0; store['circles/' + Z].day = dayN(1); for (const k of Object.keys(store)) if (k.startsWith('circle_sessions/') && store[k].circle_id === Z && store[k].date >= D(1)) delete store[k];
      a = await open(br, te); await a.go('hub'); await a.pg.waitForSelector('[data-skip][data-kind=circle]'); ok(true, 'الحلقة المستمرّة في العطلة تُطالَب بجلستها'); await a.pg.click(`[data-skip="${Z}"]`); await a.pg.click('[data-why="عذر المعلّم"]'); await W(a.pg); await W(a.pg);
      ok(store[`skips/${Z}_${D(1)}`]?.circle_id === Z && !(await a.pg.$(`[data-skip="${Z}"]`)), 'ولمعلّمها أن يذكر السبب'); await a.go('zad'); await W(a.pg); ok(!a.errs.length, 'بلا أخطاء ' + (a.errs[0] || '')); await a.ctx.close(); } else ok(false, 'لا معلّم حلقة في البيانات');
  } catch (e) { ok(false, e.stack.split('\n').slice(0, 6).join(' ')); }
  await br.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
});
