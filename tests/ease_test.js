// التيسير لا ينقص شيئًا: كلّ خانة باقية في نموذجها وإن طُويت، وكلّ خيار في «إضافة جديد» يفتح نموذجه، و«الأكثر فتحًا» لا يحذف من القائمة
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
  await pg.goto('http://localhost:8794/'); await pg.waitForSelector('#app:not(.hidden)');
  const clr = () => pg.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  const go = async (v) => { await clr(); await pg.evaluate(v => Murtaqa.go(v), v); await pg.waitForTimeout(120); };
  return { store, pg, ctx, errs, go, clr };
}
const names = (pg) => pg.$$eval('.modal .body [name]', l => l.map(x => x.name));
const col = (s, c) => Object.entries(s).filter(([k]) => k.startsWith(c + '/')).map(([, v]) => v);

async function menu(br, role, want) {
  const { pg, ctx, errs, go } = await open(br, role), dead = [];
  await go('hub'); await pg.click('#view [data-addmenu]');
  const ks = await pg.$$eval('[data-newof]', l => l.map(b => b.dataset.newof));
  ok(ks.join() === want, `${role}: القائمة بقدر الصلاحيّة (${ks.length})`);
  for (const k of ks) { await go('hub'); await pg.click('#view [data-addmenu]'); await pg.click(`[data-newof=${k}]`);
    await pg.waitForSelector('.modal .body [name]:visible', { timeout: 8000 }).catch(() => dead.push(k)); }
  ok(!dead.length, `${role}: كلّ خيار يفتح نموذجه ${dead.join()}`);
  ok(!errs.length, `${role}: بلا أخطاء ${errs[0] || ''}`); await ctx.close();
}

async function forms(br) {
  const { store, pg, ctx, errs, go } = await open(br, 'admin');
  await go('members'); await pg.click('#add');
  const n = await names(pg), all = ['full_name', 'group_id', 'guardian_phone', 'birth_date', 'phone', 'guardian_name', 'school_level', 'address', 'world_stage', 'assignment', 'join_date', 'notes'];
  ok(all.every(k => n.includes(k)), 'المتربّي: الخانات الاثنتا عشرة باقية ' + all.filter(k => !n.includes(k)));
  ok(await pg.$$eval('.modal .body [name]', l => l.filter(x => x.checkVisibility()).length) === 3, 'ولا يظهر أوّلًا إلا ثلاث');
  const gid = await pg.$eval('.modal [name=group_id]', x => [...x.options].filter(o => o.value).pop().value), before = col(store, 'members').length;
  for (const nm of ['سالم التجريبي الأوّل', 'نادر التجريبي الثاني']) {
    ok(await pg.$eval('.modal [name=world_stage]', x => x.value) === 'الاستقامة الراشدة', 'المرحلة المبدئيّة كما في الإدخال الجماعيّ');await pg.fill('.modal [name=full_name]', nm); await pg.selectOption('.modal [name=group_id]', gid);
    if (nm.startsWith('سالم')) await pg.fill('.modal [name=guardian_phone]', '0661234567');
    await pg.click('.modal .foot button:text-is("حفظ وإضافة المزيد")');
    await pg.waitForFunction(() => document.querySelector('.modal [name=full_name]')?.value === '' && !document.querySelector('.modal .foot [aria-busy]')); }
  const add = col(store, 'members').filter(m => /التجريبي (الأوّل|الثاني)$/.test(m.full_name));
  ok(col(store, 'members').length === before + 2 && add.every(m => m.group_id === gid), 'اثنان متتابعان في الفوج المختار نفسه');
  ok(!add.find(m => m.full_name.startsWith('نادر')).guardian_phone, 'وهاتف الأوّل لم ينتقل إلى الثاني');
  await pg.click('.modal .foot [data-x]'); await pg.waitForTimeout(150);
  ok(!(await pg.$('.modal')), 'والإغلاق بعدهما لا يسأل عن شيء محفوظ');
  await go('members'); await pg.click('#list [data-ed]'); await pg.waitForSelector('.modal');
  ok(await pg.$eval('.modal details.opt', d => d.open), 'وعند التعديل التفاصيل مفتوحة');
  await go('hub'); await pg.evaluate(() => Murtaqa.goAdd('circle')); await pg.waitForSelector('.modal [name=name]');
  const c = await names(pg); ok(['name', 'club_id', 'riwaya', 'place', 'day', 'time', 'notes'].every(k => c.includes(k)) && !c.includes('status'), 'الحلقة: خاناتها كلّها باقية');
  // التصفية مطويّة على الهاتف وتعمل
  await go('members'); ok(!(await pg.$eval('.flt', d => d.open)), 'التصفية مطويّة على الهاتف');
  await pg.click('.flt>summary'); const cnt = () => pg.$$eval('#list tbody tr', l => l.length), a = await cnt();
  await pg.selectOption('.flt select >> nth=1', { index: 1 }); await pg.waitForTimeout(250);
  ok(await pg.textContent('#flt-n') === '1' && await cnt() <= a, 'وتعمل، وعددها ظاهر وإن طُويت');
  // البحث يجد الصفحات
  await pg.click('#gsearch'); await pg.fill('.modal [name=q]', 'المداومة'); await pg.waitForSelector('[data-hit]');
  await pg.click('[data-hit]'); await pg.waitForTimeout(200); ok(await pg.evaluate(() => Murtaqa.state.view) === 'duty', 'البحث يفتح الصفحة باسمها');
  // الأكثر فتحًا
  const full = (await pg.$$('#nav button')).length;
  for (let i = 0; i < 4; i++) for (const v of ['reports', 'groups']) await go(v);
  await pg.click('#tabbar [data-more]');
  ok((await pg.$$('.more-fav button')).length === 2, 'الأكثر فتحًا في أوّل «المزيد»');
  ok((await pg.$$('.more-nav:not(.more-fav) button')).length === full, 'والقائمة الكاملة لم تنقص');
  ok(!errs.length, 'بلا أخطاء ' + (errs[0] || '')); await ctx.close();
}

srv.listen(8794, async () => {
  const br = await chromium.launch();
  const safe = (p) => p.catch(e => ok(false, e.message.split('\n')[0]));
  await Promise.all([safe(forms(br)), safe(menu(br, 'mentor', 'session,activity,visit,member')), safe(menu(br, 'club_manager', 'session,activity,meeting,visit,mission,member,student,trainee,group,circle,center,place'))]);
  await safe(menu(br, 'admin', 'session,activity,meeting,visit,mission,member,student,trainee,group,circle,club,center,place'));
  await br.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
});
