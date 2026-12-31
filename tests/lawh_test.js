// لوح واحد للجميع: مقدار واحد يُكتب مرّة، ولكلّ طالب سجلّه. والطريقة الفرديّة باقية كما كانت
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

async function open(br, role) {
  const store = Object.fromEntries(seed.map(x => [x.p, JSON.parse(JSON.stringify(x.d))]));
  const uid = Object.keys(store).filter(k => k.startsWith('access/')).find(k => { const d = store[k], r = d.roles || [d.role]; return r[0] === role && (role !== 'mentor' || d.group_ids?.length); }).split('/')[1];
  const ctx = await br.newContext({ viewport: { width: 360, height: 780 }, timezoneId: 'Africa/Algiers', locale: 'ar-DZ' });
  await ctx.route('https://**', r => r.fulfill({ body: '' })); await ctx.addInitScript(MOCK);
  await ctx.exposeFunction('__db', async (op, p, v) => { if (op === 'me') return uid; if (op === 'get') return store[p] ?? null;
    if (op === 'col') return Object.entries(store).filter(([k]) => k.startsWith(p + '/')); if (op === 'del') { delete store[p]; return; } store[p] = v; });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(+process.env.T || 15000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8795/'); await pg.waitForSelector('#app:not(.hidden)');
  const clr = () => pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  const go = async (v) => { await clr(); await pg.evaluate(v => Murtaqa.go(v), v); await pg.waitForTimeout(120); };
  return { store, pg, ctx, errs, go, clr };
}

srv.listen(8795, async () => {
  const br = await chromium.launch();
  try {
    const { store, pg, ctx, errs } = await open(br, 'admin'), M = (f, a) => pg.evaluate(f, a), w = (t) => pg.waitForTimeout(t);
    const S = (id) => store['circle_sessions/' + id], shot = (n) => process.env.SHOT && pg.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: true });
    const cid = await M(async () => { await Murtaqa.api.post('/circles', { name: 'حلقة اللوح', club_id: Murtaqa.state.clubs[0].id, riwaya: 'ورش' }); const c = (await Murtaqa.api.get('/circles')).find(x => x.name === 'حلقة اللوح');
      for (const n of ['أنس الأوّل', 'بدر الثاني', 'تميم الثالث', 'جابر الرابع', 'حسن الخامس']) await Murtaqa.api.post('/students', { full_name: n, circle_id: c.id }); return c.id; });
    const ids = Object.fromEntries(Object.entries(store).filter(([k, v]) => k.startsWith('students/') && v.circle_id === cid).map(([k, v]) => [v.full_name.split(' ')[0], k.split('/')[1]]));
    const start = async (n) => { const id = await M(async ([c, n]) => (await Murtaqa.api.post('/circle_sessions', { circle_id: c, date: Murtaqa.daysAgo(n) })).id, [cid, n]); await M((id) => Murtaqa.go('zad_session', id), id); await pg.waitForSelector('.zsc'); await w(150); return id; };
    const on = (n) => pg.$eval(`.zsc[data-st="${ids[n]}"] .zact .on`, b => b.textContent).catch(() => ''), tap = (n, a) => pg.click(`.zsc[data-st="${ids[n]}"] [data-act=${a}]`);
    const save = async () => { await pg.click('#save2'); await pg.waitForFunction(() => /حُفظت/.test(document.querySelector('#z-state')?.textContent)); await w(250); };

    const a = await start(6);
    ok(!(await pg.$('.zb')) && (await pg.$$('.zsc .states')).length === 5, 'الجلسة الجديدة تبدأ فرديّة كما كانت');
    await pg.click('[data-joint="1"]'); await pg.waitForSelector('.zb'); ok(S(a).joint === true, 'زرّ واحد يجعلها لوحًا واحدًا');
    await pg.click('#allok'); ok((await pg.$$('.zact .on')).length === 0, 'ولا يُسجَّل حفظ قبل تحديد اللوح');
    await pg.selectOption('.zb [data-r=board] [data-s1]', '2'); await pg.fill('.zb [data-r=board] [data-a1]', '1'); await w(80);
    const chips = await pg.$$eval('.zb .zr-q button', l => l.map(b => b.textContent)); ok(chips.join('|') === 'الثمن: 12|الربع: 24|آخر السورة: 285', 'النهايات الجاهزة: ' + chips.join('، '));
    await pg.click('.zb .zr-q button'); await pg.click('#allok');
    ok((await pg.$$('.zact .on[data-act=ok]')).length === 5, '«الجميع حفظوا» بلمسة');
    await tap('بدر', 'redo'); await tap('تميم', 'abs'); await tap('جابر', 'came'); await shot('l1');
    ok(await on('بدر') === 'يُعيد' && await on('تميم') === 'غائب' && await on('جابر') === 'حضر فقط', 'والمخالف وحده يُغيَّر'); await save();
    const r = S(a).rows, q = (n) => JSON.stringify(r[ids[n]].hifz);
    ok(String(S(a).board) === '2,1,2,12' && q('أنس') === '[2,1,2,12]' && q('حسن') === '[2,1,2,12]', 'واللوح في سجلّ كلّ من حفظ');
    ok(r[ids['بدر']].grade === 'يُعاد' && r[ids['تميم']].state === 'غائب' && !r[ids['تميم']].hifz && r[ids['جابر']].state === 'حاضر' && !r[ids['جابر']].hifz, 'والمعيد والغائب ومن حضر فقط كما هم');
    const got = async (n) => M(async (id) => (await Murtaqa.api.get('/zad/student/' + id)).summary.ayahs, ids[n]);
    ok(await got('أنس') === 12 && await got('بدر') === 0 && await got('تميم') === 0, 'وخريطة كلّ طالب بما حفظ هو');

    const b = await start(3);
    ok(!!(await pg.$('.zb')), 'الجلسة التالية تتذكّر الطريقة');
    ok(await pg.inputValue('.zb [data-r=board] [data-a1]') === '13', 'وتقترح الآية التالية للّوح السابق');
    ok((await pg.$$eval('.zb .zr-q button', l => l.map(b => b.textContent)))[0] === 'قدر المرّة الماضية: 24', 'وقدر المرّة الماضية بلمسة');
    ok((await pg.$$('[data-miss]')).length === 3, 'ومن فاته اللوح السابق يظهر ما بقي عليه');
    await pg.click('.zb .zr-q button'); await pg.click('#allok');
    await pg.click(`.zsc[data-st="${ids['تميم']}"] [data-miss]`); await shot('l2');
    ok(/1 إلى 24/.test(await pg.textContent(`.zsc[data-st="${ids['تميم']}"] .zown`)), 'فيُسمَّع مع لوح اليوم معًا');
    ok(!(await pg.isVisible(`.zsc[data-st="${ids['تميم']}"] [data-miss]`)) && await pg.isVisible(`.zsc[data-st="${ids['بدر']}"] [data-miss]`), 'ويختفي التذكير عمّن سمّعه وحده');
    await pg.fill('.zb [data-r=board] [data-a2]', '20'); await w(80); await save();
    ok(String(S(b).rows[ids['أنس']].hifz) === '2,13,2,20' && String(S(b).rows[ids['تميم']].hifz) === '2,1,2,24', 'تغيير اللوح يتبعه الجميع، ومن له لوح مختلف لا يُمَسّ');
    await pg.click('.zb [data-q2]'); await w(80); await save(); ok(String(S(b).brev || Object.values(S(b).rows)[0].rev) === '2,1,2,12' && await pg.$eval('.zb [data-q2]', x => x.classList.contains('on')), 'مراجعة الجميع بلمسة'); await shot('l9'); await pg.click('.zb [data-q2]'); await w(80);
    if (!(await pg.isVisible('[data-r=brev] [data-s1]'))) await pg.click('.zb details summary'); await pg.selectOption('[data-r=brev] [data-s1]', '1'); await pg.fill('[data-r=brev] [data-a1]', '1'); await pg.fill('[data-r=brev] [data-a2]', '7'); await w(80); await save();
    ok(Object.values(S(b).rows).every(x => String(x.rev) === '1,1,1,7'), 'والمراجعة المشتركة للحاضرين');
    await pg.click(`.zsc[data-st="${ids['حسن']}"] summary`); await pg.click(`.zsc[data-st="${ids['حسن']}"] .zg[data-g=grade] >> nth=0`); await pg.fill(`.zsc[data-st="${ids['حسن']}"] [data-note]`, 'أحسن'); await shot('l3'); await save();
    ok(S(b).rows[ids['حسن']].grade === 'ممتاز' && S(b).rows[ids['حسن']].note === 'أحسن', 'والتقدير والملاحظة باقيان لمن أرادهما');
    await tap('أنس', 'ok'); ok(await on('أنس') === '', 'لمسة ثانية تتراجع'); await tap('أنس', 'ok');
    await pg.fill('.zb [data-r=board] [data-a2]', '5'); await pg.click('#save'); await w(400); ok(/لوح اليوم/.test(await pg.textContent('body')) && String(S(b).board) === '2,13,2,20', 'واللوح المقلوب يُردّ برسالة');
    await pg.fill('.zb [data-r=board] [data-a2]', '20'); await save();

    await pg.click('[data-joint="0"]'); await pg.waitForFunction(() => !document.querySelector('.zb')); await w(150);
    ok(S(b).joint === false && String(S(b).rows[ids['أنس']].hifz) === '2,13,2,20' && await pg.inputValue(`.zsc[data-st="${ids['أنس']}"] [data-r=hifz] [data-a2]`) === '20', 'والرجوع إلى الفرديّ لا يُضيع شيئًا');
    const c = await start(1); await shot('l4');
    const A = `.zsc[data-st="${ids['أنس']}"] `; ok(await pg.inputValue(A + '[data-r=hifz] [data-a1]') === '21', 'الفرديّ: يقترح لكلّ طالب بدايته');
    await pg.click(A + '.fh-b'); await pg.click(A + '.zr-q button'); await pg.click(A + '.zg[data-g=grade] >> nth=1'); await pg.click(A + 'label >> nth=0'); await save();
    ok(String(S(c).rows[ids['أنس']].hifz) === '2,21,2,28', 'ونهايته بلمسة بلا كتابة رقم ' + S(c).rows[ids['أنس']].hifz);
    // لمسة واحدة لكلّ طالب: الحضور والمقدار معًا
    const Q = (n, i) => `.zsc[data-st="${ids[n]}"] .zq button >> nth=${i}`, st = (n) => pg.$eval(`.zsc[data-st="${ids[n]}"] input[type=radio]:checked`, x => x.value).catch(() => ''), row = (n) => S(c).rows[ids[n]];
    ok(/^إلى 28 كالماضية$/.test((await pg.textContent(Q('بدر', 0))).trim()) && !(await pg.$$eval('.zq button', l => l.some(b => /285/.test(b.textContent)))), 'النهاية المألوفة أوّلًا، ولا تُعرض نهاية سورة بعيدة');
    await pg.click(Q('بدر', 0)); ok(await st('بدر') === 'حاضر' && await pg.$eval(Q('بدر', 0).split(' >>')[0], b => b.classList.contains('on')) && /الحفظ: البقرة 21 إلى 28/.test(await pg.innerText(`.zsc[data-st="${ids['بدر']}"]`)), 'لمسة واحدة: حاضر، ومقداره مكتوب، والبطاقة مطويّة');
    const R0 = `.zsc[data-st="${ids['بدر']}"] [data-q2] >> nth=0`; await pg.click(R0); await pg.click(Q('بدر', 0)); ok(await st('بدر') === 'حاضر', 'من راجع ولم يحفظ يبقى حاضرًا'); await pg.click(R0); ok(await st('بدر') === '', 'والتراجع عنهما يمحو الحضور'); await pg.click(Q('بدر', 0));
    await pg.click(Q('بدر', 0)); ok(await st('بدر') === '' && await pg.inputValue(`.zsc[data-st="${ids['بدر']}"] [data-r=hifz] [data-a2]`) === '', 'ولمسة ثانية تتراجع'); await pg.click(Q('بدر', 0));
    await pg.click(`.zsc[data-st="${ids['جابر']}"] [data-q1=redo]`); await pg.click(`.zsc[data-st="${ids['حسن']}"] label >> nth=1`); await pg.click(Q('حسن', 0)); await pg.click(`.zsc[data-st="${ids['تميم']}"] label >> nth=3`); await shot('l5'); await save();
    ok(String(row('بدر').hifz) === '2,21,2,28' && row('بدر').state === 'حاضر' && !row('بدر').grade, 'ويُحفظ كما لو كُتب'); ok(row('جابر').grade === 'يُعاد' && row('جابر').state === 'حاضر', '«يُعيد» لا يُحسب في خريطته'); ok(row('حسن').state === 'متأخر' && !!row('حسن').hifz && row('تميم').state === 'غائب' && !row('تميم').hifz, 'والمتأخّر يبقى متأخّرًا، والغائب بلا حفظ');
    // والمراجعة لمسة مثلها: ما بعد آخر مراجعة بقدرها، ثمّ الدرس الماضي
    const R = (n, i) => `.zsc[data-st="${ids[n]}"] [data-q2] >> nth=${i}`, rt = (n) => pg.$$eval(`.zsc[data-st="${ids[n]}"] [data-q2]`, l => l.map(b => b.dataset.q2 + ' ' + b.querySelector('small').textContent).join('|'));
    ok(await rt('أنس') === '2,1,2,7 التالية|2,13,2,20 الدرس الماضي', 'المراجعة المقترحة: ' + await rt('أنس'));
    await pg.click(R('بدر', 0)); await pg.click(R('جابر', 1)); await save(); ok(String(row('بدر').rev) === '2,1,2,7' && String(row('بدر').hifz) === '2,21,2,28' && String(row('جابر').rev) === '2,13,2,20', 'وتُحفظ مع الحفظ');
    await pg.setViewportSize({ width: 360, height: 780 }); await w(200); ok(await M(() => document.documentElement.scrollWidth) <= 361, 'بلا تمرير أفقيّ'); await shot('l6'); await pg.setViewportSize({ width: 1180, height: 820 }); await w(200); await shot('l7'); await pg.emulateMedia({ colorScheme: 'dark' }); await w(200); await shot('l8'); await pg.emulateMedia({ colorScheme: 'light' }); await pg.setViewportSize({ width: 360, height: 780 });
    // الدورة: من بلغ آخر محفوظه عاد إلى أوّله، ومن أُعيدت مراجعته تُعرض هي نفسها، ومن قصار السور صاعدًا
    const revs = async (rows) => M(async ([cid, sid, rows]) => { const all = await Murtaqa.rowsOf('circle_sessions'); for (const s of all.filter(x => x.circle_id === cid)) await Murtaqa.docOf('circle_sessions', s.id).delete?.();
      for (const [i, r] of rows.entries()) await Murtaqa.docOf('circle_sessions', 'rv' + i).set({ circle_id: cid, date: Murtaqa.daysAgo(20 - i), rows: { [sid]: { state: 'حاضر', ...r } } });
      const id = (await Murtaqa.api.post('/circle_sessions', { circle_id: cid, date: Murtaqa.daysAgo(0) })).id; const d = await Murtaqa.api.get('/zad/session/' + id); return (d.rows.find(x => x.student_id === sid).revs || []).map(x => x.v.join() + ' ' + x.t).join('|'); }, [cid, ids['أنس'], rows]);
    for (const [rows, want, t] of [[[{ hifz: [2, 1, 2, 40] }], '2,1,2,40 الدرس الماضي|2,1,2,24 أوّل محفوظه', 'أوّل مراجعة'], [[{ hifz: [2, 1, 2, 20] }, { hifz: [2, 21, 2, 28], rev: [2, 19, 2, 28] }], '2,1,2,10 التالية|2,21,2,28 الدرس الماضي', 'بلغ آخر محفوظه فعاد إلى أوّله'],
      [[{ hifz: [2, 1, 2, 28], rev: [2, 1, 2, 10], rgrade: 'يُعاد' }], '2,1,2,10 أُعيدت|2,1,2,28 الدرس الماضي', 'أُعيدت مراجعته'], [[{ hifz: [114, 1, 105, 5], rev: [114, 1, 112, 4] }], '111,1,109,6 التالية|114,1,105,5 الدرس الماضي', 'من قصار السور صاعدًا'], [[{ state: 'غائب' }], '', 'لا سجلّ، فلا اقتراح']]) { const g = await revs(rows); ok(g === want, t + ': ' + g); for (const k of Object.keys(store)) if (k.startsWith('circle_sessions/') && store[k].circle_id === cid) delete store[k]; }
    ok(!errs.length, 'بلا أخطاء ' + (errs[0] || '')); await ctx.close();
  } catch (e) { ok(false, e.message.split('\n').slice(0, 3).join(' ')); }
  await br.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
});
