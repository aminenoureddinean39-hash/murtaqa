// ديون الحفظ: ما طُلب ولم يُحفظ يبقى على الطالب حتّى يسمّعه. والكلمة التربوية في الجلسة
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
  await pg.goto('http://localhost:8797/'); await pg.waitForSelector('#app:not(.hidden)');
  const clr = () => pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  const go = async (v) => { await clr(); await pg.evaluate(v => Murtaqa.go(v), v); await pg.waitForTimeout(120); };
  return { store, pg, ctx, errs, go, clr };
}

srv.listen(8797, async () => {
  const br = await chromium.launch();
  try {
    const { store, pg, ctx, errs } = await open(br, 'admin'), M = (f, a) => pg.evaluate(f, a), w = (t) => pg.waitForTimeout(t);
    const shot = (n) => process.env.SHOT && pg.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: true });
    const { cid, ids } = await M(async () => { const A = Murtaqa.api; await A.post('/circles', { name: 'حلقة الديون', club_id: Murtaqa.state.clubs[0].id, riwaya: 'ورش' }); const c = (await A.get('/circles')).find(x => x.name === 'حلقة الديون'), ids = {};
      for (const n of ['أنس الأوّل', 'بدر الثاني', 'تميم الثالث']) await A.post('/students', { full_name: n, circle_id: c.id }); for (const s of await A.get('/students')) if (s.circle_id === c.id) ids[s.full_name.split(' ')[0]] = s.id; return { cid: c.id, ids }; });
    const put = (n, rows, day = {}) => M(async ([cid, n, rows, day]) => { const id = (await Murtaqa.api.post('/circle_sessions', { circle_id: cid, date: Murtaqa.daysAgo(n) })).id; await Murtaqa.api.put('/zad/session/' + id, { rows, ...day }); return id; }, [cid, n, rows, day]);
    const R = (n, state, o = {}) => ({ student_id: ids[n], name: n, state, ...o }), file = (n) => M((id) => Murtaqa.api.get('/zad/student/' + id), ids[n]);
    const D = async (n) => (await file(n)).summary.debts.map(x => x.v.join() + ' ' + x.why).join('|');
    // اللوح الواحد
    const s1 = await put(9, [R('أنس', 'حاضر', { hifz: [2, 1, 2, 12] }), R('بدر', 'غائب'), R('تميم', 'حاضر')], { joint: true, board: [2, 1, 2, 12] });
    ok(await D('أنس') === '' && await D('بدر') === '2,1,2,12 غائب' && await D('تميم') === '2,1,2,12 لم يحفظ', 'لوح الحلقة: من غاب ومن حضر ولم يحفظ عليهما دَين');
    await put(8, [R('أنس', 'حاضر', { hifz: [2, 13, 2, 15] }), R('بدر', 'حاضر', { hifz: [2, 13, 2, 20], pay: [[2, 1, 2, 5]] }), R('تميم', 'حاضر', { hifz: [3, 1, 3, 9] })], { joint: true, board: [2, 13, 2, 20] });
    ok(await D('أنس') === '2,16,2,20 حفظ بعضه', 'من حفظ بعض اللوح يبقى عليه باقيه'); ok(await D('بدر') === '2,6,2,12 غائب', 'والدَّين يُقضى على دفعات'); ok(await D('تميم') === '2,1,2,12 لم يحفظ', 'ومن جُعل له لوح آخر لا يُطالَب بلوح الحلقة');
    // لكلّ طالب لوحه
    const s3 = await put(7, [R('أنس', 'حاضر', { hifz: [2, 21, 2, 28], grade: 'لم يحفظ' }), R('بدر', 'حاضر', { hifz: [2, 21, 2, 28], grade: 'يُعاد' }), R('تميم', 'غائب')], { joint: false });
    const r3 = store['circle_sessions/' + s3].rows[ids['أنس']]; ok(!r3.hifz && !r3.grade && String(r3.owe) === '2,21,2,28', '«لم يحفظ» لا يُكتب حفظًا');
    ok(await D('أنس') === '2,16,2,20 حفظ بعضه|2,21,2,28 لم يحفظ' && await D('بدر') === '2,6,2,12 غائب|2,21,2,28 يُعيد' && await D('تميم') === '2,1,2,12 لم يحفظ', 'الفرديّ: «لم يحفظ» و«يُعيد» دَين، والغياب بلا مقدار لا');
    ok((await file('أنس')).summary.ayahs === 15 && (await file('بدر')).summary.ayahs === 13, 'والدَّين لا يُحسب في المحفوظ، وما قُضي يُحسب');
    await put(6, [R('أنس', 'حاضر', { hifz: [2, 16, 2, 28] })]); ok(await D('أنس') === '', 'ويسقط وحده متى سُمّع في حفظ جديد');
    const err = (f, a) => M(f, a).then(() => '', e => e.message);
    ok(/وهو غائب/.test(await err(async ([c, r]) => { const id = (await Murtaqa.api.post('/circle_sessions', { circle_id: c, date: Murtaqa.daysAgo(5) })).id; await Murtaqa.api.put('/zad/session/' + id, { rows: [r] }); }, [cid, R('بدر', 'غائب', { pay: [[2, 6, 2, 12]] })])), 'لا قضاء لغائب');
    // الشاشة: دَين وقضاؤه وكلمة تربوية
    const id = await M(async (c) => (await Murtaqa.api.post('/circle_sessions', { circle_id: c, date: Murtaqa.daysAgo(1) })).id, cid); await M((id) => Murtaqa.go('zad_session', id), id); await pg.waitForSelector('.zsc'); await w(200);
    const C = (n) => `.zsc[data-st="${ids[n]}"] `, state = (n) => pg.$eval(C(n) + 'input[type=radio]:checked', x => x.value).catch(() => ''), row = (n) => store['circle_sessions/' + id].rows?.[ids[n]];
    const save = async () => { await pg.click('#save2'); await pg.waitForFunction(() => /حُفظت/.test(document.querySelector('#z-state')?.textContent)); await w(250); };
    ok((await pg.$$(C('بدر') + '[data-pay]')).length === 2 && !(await pg.$(C('أنس') + '[data-pay]')), 'الديون تحت اسم صاحبها وحده');
    await pg.click(C('بدر') + '[data-pay]'); ok(await state('بدر') === 'حاضر', 'لمسة واحدة: قضى الدَّين وهو حاضر'); await pg.click(C('أنس') + '[data-q1=none]'); await shot('d1');
    await pg.click('#talk summary'); await pg.selectOption('#f_talk_by', 'guest'); ok(await pg.isVisible('#f_talk_name'), 'الكلمة: الضيف يُكتب اسمه'); await pg.selectOption('#f_talk_by', 's:' + ids['تميم']); ok(!(await pg.isVisible('#f_talk_name')), 'والطالب يُختار من حلقته'); await pg.fill('#f_talk_topic', 'برّ الوالدين'); await shot('d2'); await save();
    ok(String(row('بدر').pay) === '2,6,2,12' && !row('بدر').hifz && String(row('أنس').owe).startsWith('2,29'), 'ويُحفظان'); const tk = store['circle_sessions/' + id].talk; ok(tk.by === 'student' && tk.sid === ids['تميم'] && tk.topic === 'برّ الوالدين' && !tk.name, 'والكلمة محفوظة مع صاحبها');
    ok(await pg.$eval(C('بدر') + '[data-pay]', b => b.classList.contains('on')) && await pg.$eval(C('أنس') + '[data-q1=none]', b => b.classList.contains('on')), 'ويبقيان ظاهرين بعد الحفظ'); ok(await pg.inputValue('#f_talk_topic') === 'برّ الوالدين' && await pg.isVisible('#f_talk_topic'), 'والكلمة كذلك');
    await pg.click(C('بدر') + '[data-pay]'); await save(); ok(!row('بدر')?.pay, 'ولمسة ثانية تتراجع'); await pg.click(C('بدر') + '[data-pay]'); await save();
    const n = await M((id) => Murtaqa.api.get('/notify/zad/' + id), id), me = (x) => n.rows.find(r => r.id === ids[x]); ok(me('أنس').owe && me('بدر').pay.length === 1 && me('بدر').debts.length === 1 && n.talk.topic === 'برّ الوالدين', 'ورسالة الوليّ تعلم به');
    // النظرة العامّة والملفّ
    await M(() => { sessionStorage.setItem('tab_zad', 'home'); Murtaqa.go('zad'); }); await pg.waitForSelector('#zdebt'); ok(/بدر الثاني/.test(await pg.textContent('#zdebt')), 'نظرة عامّة: «عليهم ديون في الحفظ»'); await shot('d3');
    await M(() => { sessionStorage.setItem('tab_zad', 'rec'); Murtaqa.render(); }); await pg.waitForSelector('table'); ok(/الكلمة التربوية: برّ الوالدين/.test(await pg.textContent('#view, body')), 'والكلمة في سجلّ الجلسات');
    await M((id) => Murtaqa.go('zad_student', id), ids['تميم']); await pg.waitForSelector('#zd'); ok(/برّ الوالدين/.test(await pg.textContent('#zt')), 'وفي ملفّ الطالب كلماته'); await shot('d4');
    await pg.click('[data-zoff]'); await pg.click('[data-y]'); await w(300); ok(await D('تميم') === '' && /ما أُسقط عنه/.test(await pg.textContent('#zd')), 'إسقاط الدَّين'); await pg.click('#zd summary'); await pg.click('[data-zon]'); await w(300); ok(await D('تميم') === '2,1,2,12 لم يحفظ', 'وإعادته');
    const add = (b) => err(([id, b]) => Murtaqa.api.put('/zad/student/' + id, { debt: b }), [ids['تميم'], b]);
    await pg.click('#zd-add'); await pg.selectOption('#zd_s', '36'); await pg.fill('#modal-root [name=a2]', '20'); await shot('d5'); await pg.click('#modal-root .foot button'); await w(300); ok(/36,1,36,20 أضافه المعلّم/.test(await D('تميم')), 'ودَين سابق يُضاف باليد');
    ok(/من قبل/.test(await add({ s: 36, a1: 1, a2: 10 })) && /راجع/.test(await add({ s: 36, a1: 1, a2: 400 })) && /اختر/.test(await add({ s: '', a1: 1, a2: 4 })), 'ولا يتكرّر ولا يُقبل خارج السورة');
    await M((id) => Murtaqa.api.put('/students/' + id, { full_name: 'تميم الثالث', circle_id: undefined, method: 'لوح' }), ids['تميم']).catch(() => {}); ok((store['students/' + ids['تميم']].debts || []).length === 1, 'وتعديل البطاقة لا يمحوه');
    for (const [v, k] of [['zad_session', id], ['zad_student', ids['تميم']]]) { await M(([v, k]) => Murtaqa.go(v, k), [v, k]); await w(300); ok(await M(() => document.documentElement.scrollWidth) <= 361, 'بلا تمرير أفقيّ ' + v); }
    await pg.emulateMedia({ colorScheme: 'dark' }); await M((id) => Murtaqa.go('zad_session', id), s1); await w(300); await shot('d6');
    ok(!errs.length, 'بلا أخطاء ' + (errs[0] || '')); await ctx.close();
  } catch (e) { ok(false, e.message.split('\n').slice(0, 3).join(' ')); }
  await br.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
});
