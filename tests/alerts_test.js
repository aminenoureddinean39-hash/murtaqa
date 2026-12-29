// «نبّه»: من ينبّه من، ومن يراها، وكيف تُغلق، ورقم الاتّصال. وحماية القاعدة نفسها في tests/alerts_test.sql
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
  await ctx.route('https://**', r => r.fulfill({ body: '' })); await ctx.addInitScript('window.MQ_ALERTS = true;' + MOCK);
  await ctx.exposeFunction('__db', async (op, p, v) => { if (op === 'me') return uid; if (op === 'get') return store[p] ?? null;
    if (op === 'col') return Object.entries(store).filter(([k]) => k.startsWith(p + '/')); if (op === 'del') { delete store[p]; return; } store[p] = v; });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(+process.env.T || 15000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8831/'); await pg.waitForSelector('#app:not(.hidden)');
  const clr = () => pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  const go = async (v) => { await clr(); await pg.evaluate(v => Murtaqa.go(v), v); await pg.waitForTimeout(120); };
  return { store, pg, ctx, errs, go, clr };
}

const col = (s, c) => Object.entries(s).filter(([k]) => k.startsWith(c + '/')).map(([, v]) => v);
srv.listen(8831, async () => {
  const br = await chromium.launch();
  try {
    const head = P('club_manager'), C = store['access/' + head].club_id, gOf = (a) => (a.group_ids || []).find(g => store['groups/' + g]?.club_id === C);
    const men = P('mentor', gOf), G = gOf(store['access/' + men]), far = P('mentor', a => a.group_ids?.length && !gOf(a)), cen = P('followup'), nm = (u) => store['access/' + u].name;
    const shot = (pg, n) => process.env.SHOT && pg.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: true });
    const opts = (pg) => pg.$$eval('.modal [name=who] option', l => l.map(o => o.value)), W = (pg) => pg.waitForTimeout(250);
    ok(!!(head && men && far && cen), 'في بيانات العرض من يلزم');
    // رئيس النادي
    let a = await open(br, head); await a.pg.evaluate(g => Murtaqa.go('group', g), G); await a.pg.waitForSelector('[data-nudge]'); await W(a.pg); await shot(a.pg, 'n1'); await a.pg.click('[data-nudge]'); await a.pg.waitForSelector('.modal [name=who]');
    let o = await opts(a.pg); ok(o[0] === men || (store['access/' + o[0]].group_ids || []).includes(G), 'صفحة الفوج: مربّيه هو المقترح الأوّل');
    ok(!o.includes(far) && !o.includes(cen) && !o.includes(head), 'لا من نادٍ آخر، ولا من فوقه، ولا نفسه');
    await a.pg.click('.modal .foot button >> nth=0'); await W(a.pg); ok(!col(store, 'alerts').length, 'لا تُرسل فارغة');
    await a.pg.selectOption('.modal [name=who]', men); await a.pg.fill('.modal [name=text]', 'الحضور يتناقص منذ أسبوعين\nاتّصل بالأولياء'); await shot(a.pg, 'n2'); await a.pg.click('.modal .foot button >> nth=0'); await W(a.pg);
    const x = col(store, 'alerts')[0]; ok(x && x.to_id === men && x.by_id === head && x.about.v === 'group' && x.about.a === G && !x.seen, 'أُرسلت، ومعها الصفحة التي كُتبت فيها');
    const mem = Object.keys(store).find(k => k.startsWith('members/') && store[k].group_id === G).split('/')[1]; await a.pg.evaluate(() => Murtaqa.go('members')); await a.pg.waitForSelector(`[data-view]`); await a.pg.evaluate((m) => { const b = document.querySelector(`[data-view="${m}"]`) || document.querySelector('[data-view]'); b.click(); }, mem);
    await a.pg.waitForSelector('.modal .foot [data-nudge]'); await a.pg.click('.modal .foot [data-nudge]'); await a.pg.waitForSelector('.modal [name=who]'); ok(/بخصوص/.test(await a.pg.innerText('.modal')), 'ومن ملفّ المتربّي أيضًا'); await a.ctx.close();
    // المربّي
    let m = await open(br, men); await m.go('inbox'); await m.pg.waitForSelector('.inbox-i'); await W(m.pg); const row = '.inbox-i:has-text("الحضور يتناقص")';
    ok(await m.pg.$(row), 'تظهر في «مهامّي» عند المربّي'); await shot(m.pg, 'n3'); await m.pg.click(row); await m.pg.waitForSelector('.modal [name=reply]'); await shot(m.pg, 'n4');
    await m.pg.click('.modal .foot button:text-is("اطّلعتُ")'); await W(m.pg); ok(col(store, 'alerts')[0].seen && !col(store, 'alerts')[0].done, '«اطّلعتُ»'); await m.pg.waitForSelector(row);
    ok(/اطّلعتَ عليها/.test(await m.pg.innerText(row)), 'وتبقى هادئة حتّى تُعالج'); await m.pg.click(row); await m.pg.fill('.modal [name=reply]', 'اتّصلتُ بهم'); await m.pg.click('.modal .foot button:text-is("عالجتُها")'); await W(m.pg); await W(m.pg);
    ok(col(store, 'alerts')[0].done && col(store, 'alerts')[0].reply === 'اتّصلتُ بهم' && !(await m.pg.$(row)), '«عالجتُها» بردّ، فتسقط من «مهامّي»');
    await m.go('alerts'); await m.pg.waitForSelector('#al-ph'); await m.pg.click('#al-ph'); await m.pg.fill('.modal [name=phone]', '12'); await m.pg.click('.modal .foot button >> nth=0'); await W(m.pg); ok(!store['contacts/' + men], 'الرقم الخطأ مردود');
    await m.pg.fill('.modal [name=phone]', '0550 12 34 56'); await m.pg.click('.modal .foot button >> nth=0'); await W(m.pg); ok(store['contacts/' + men]?.phone === '0550123456', 'والصحيح يُحفظ ' + store['contacts/' + men]?.phone); ok(!m.errs.length, 'بلا أخطاء ' + (m.errs[0] || '')); await m.ctx.close();
    // رئيس النادي يرى الجواب والرقم
    store['alerts/z'] = { to_id: men, to_name: nm(men), by_id: head, by_name: nm(head), text: 'ملاحظة لم تُقرأ', at: '2026-01-01T10:00:00Z' }; store['alerts/y'] = { to_id: far, to_name: 'غيره', by_id: cen, by_name: 'غيره', text: 'سرّ بين غيرهما', at: '2026-01-01T10:00:00Z' };
    a = await open(br, head); await a.go('inbox'); await a.pg.waitForSelector('.inbox-i:has-text("لم يقرأ")'); await a.pg.click('.inbox-i:has-text("لم يقرأ")'); await a.pg.waitForSelector('.al-l'); await W(a.pg); const tx = await a.pg.innerText('#view'); await shot(a.pg, 'n5');
    ok(/اتّصلتُ بهم/.test(tx) && /عولجت/.test(tx) && /لم تُقرأ بعد/.test(tx), 'المرسِل يرى الردّ والحال، ويُذكَّر بما لم يُقرأ'); ok(!/سرّ بين غيرهما/.test(tx), 'ولا يرى ما بين غيره');
    ok(await a.pg.$('.al-b a[href="https://wa.me/213550123456"]') && await a.pg.$('.al-b a[href="tel:0550123456"]'), 'وزرّا واتساب والاتّصال');
    await a.pg.click('[data-rm="z"]'); await a.pg.click('[data-y]'); await W(a.pg); ok(!store['alerts/z'], 'ويسحب ما أرسله'); ok(!a.errs.length, 'بلا أخطاء ' + (a.errs[0] || '')); await a.ctx.close();
    // المتابع المركزيّ: بالتسلسل
    let c = await open(br, cen); await c.go('alerts'); await c.pg.click('#al-new'); await c.pg.waitForSelector('.modal [name=who]'); o = await opts(c.pg); ok(o.includes(head) && !o.includes(men), 'المركزيّ ينبّه رئيس النادي لا المربّي');
    await c.ctx.close();
    for (const k of Object.keys(store)) if (k.startsWith('access/') && store[k].club_id === C && (store[k].roles || [store[k].role]).some(r => /club_manager|club_followup/.test(r))) delete store[k];
    c = await open(br, cen); await c.go('alerts'); await c.pg.click('#al-new'); await c.pg.waitForSelector('.modal [name=who]'); ok((await opts(c.pg)).includes(men), 'فإن لم يكن للنادي رئيس ولا متابع نبّه المربّي مباشرة'); await c.ctx.close();
    // من لا أحد دونه: لا زرّ. ومن صفته «متربٍّ» لا صفحة له
    const act = P('circle_teacher') || P('duty'); a = await open(br, act); await a.go('alerts'); await a.pg.waitForSelector('#al-ph'); ok(!(await a.pg.$('#al-new')), 'من لا أحد دونه: لا زرّ إرسال'); await a.ctx.close();
  } catch (e) { ok(false, e.stack.split('\n').slice(0, 5).join(' ')); }
  await br.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
});
