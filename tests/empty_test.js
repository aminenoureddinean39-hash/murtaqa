// منظومة فارغة على هاتف صغير: كلّ لسان ظاهر، وكلّ زرّ إضافة يفتح نموذجًا أو يدلّ على ما ينقص ومعه زرّه، ولا إحالة بلا زرّ
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/demo/seed.json'), 'utf8'));
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8793);
let bad = 0; const ok = (c, t) => { console.log((c ? 'PASS ' : 'FAIL ') + t); if (!c) bad++; };
const MOCK = `(() => { const J = (x) => JSON.parse(JSON.stringify(x));
  const snap = (p, v) => ({ exists: v != null, id: p.split('/')[1], data: () => J(v || {}) });
  const db = { doc: (p) => ({ get: async () => snap(p, await __db('get', p)), set: async (v) => { await __db('set', p, J(v)); }, update: async (v) => { await __db('set', p, { ...(await __db('get', p) || {}), ...J(v) }); }, delete: async () => { throw new Error('لا حذف في هذا الاختبار'); } }),
    collection: (c) => ({ get: async () => ({ docs: (await __db('col', c)).map(([k, v]) => snap(k, v)) }) }) };
  const user = { me: async () => ({ name: 'سالم' }), isOwner: async () => false, id: async () => await __db('me') };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null }; })()`;
const MODS = ['manhal', 'zad', 'rawahil', 'sabili', 'nour', 'awtad'];

async function open(br, role, extra = {}) {
  const store = Object.fromEntries(seed.filter(x => /^(config|guide)\//.test(x.p)).map(x => [x.p, x.d]));
  Object.assign(store, extra); store['access/u1'] = { name: 'سالم', status: 'active', role, roles: [role], modules: MODS, ...(role === 'admin' ? {} : { club_id: 'c1' }) };
  const ctx = await br.newContext({ viewport: { width: 360, height: 780 }, timezoneId: 'Africa/Algiers', locale: 'ar-DZ' });
  await ctx.route('https://**', r => r.fulfill({ body: '' })); await ctx.addInitScript(MOCK);
  await ctx.exposeFunction('__db', async (op, p, v) => { if (op === 'me') return 'u1'; if (op === 'get') return store[p] ?? null;
    if (op === 'col') return Object.entries(store).filter(([k]) => k.startsWith(p + '/')); store[p] = v; });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(+process.env.T || 15000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8793/'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(100);
  const go = async (v) => { await pg.evaluate(v => { document.querySelector('#modal-root').innerHTML = ''; return Murtaqa.go(v); }, v); await pg.waitForTimeout(110); };
  return { store, pg, ctx, errs, go };
}

async function sweep(br, role, extra) {
  const x = await open(br, role, extra), { pg, go } = x;
  const SKIP = /^(zad_session|zad_student|session|meeting|activity|creport|cell_report|visit|rowdoc|lesson|tg|about|prep|roles|settings)$/;
  const views = (await pg.evaluate(() => [...new Set(Murtaqa.allowedViews())])).filter(v => !SKIP.test(v));
  const hid = [], refer = [], dead = []; let presses = 0;
  const show = async (v, i) => { await go('hub');
    await pg.evaluate(() => ['zad', 'nour', 'rawahil', 'sabili'].forEach(k => sessionStorage.setItem('tab_' + k, ''))); await go(v);
    if (i) { await pg.evaluate(i => document.querySelectorAll('#view .tabs2 button')[i]?.click(), i); await pg.waitForTimeout(130); } };
  for (const v of views) {
    await show(v, 0); const n = Math.max(1, (await pg.$$('#view .tabs2 button')).length);
    for (let i = 0; i < n; i++) {
      if (i) await show(v, i);
      const r = await pg.evaluate(() => ({
        hid: [...document.querySelectorAll('#view .tabs2 button, #view .lib-tabs button')].filter(b => { const q = b.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth; }).map(b => b.textContent.trim()),
        refer: [...document.querySelectorAll('#view .empty')].filter(e => /من (لسان|صفحة)/.test(e.textContent) && !e.querySelector('button')).map(e => e.textContent.trim()),
        add: [...new Set([...document.querySelectorAll('#view button')].filter(b => b.offsetParent && /^(إضافة|تسجيل|إدخال)|جديدة?$|نشاط ميداني/.test(b.textContent.trim())).map(b => b.textContent.trim()))] }));
      r.hid.forEach(t => hid.push(`${v}/${i}: ${t}`)); r.refer.forEach(t => refer.push(`${v}/${i}: ${t}`));
      for (const [j, t] of r.add.entries()) {
        if (j) await show(v, i);
        presses++; await pg.evaluate(t => [...document.querySelectorAll('#view button')].find(b => b.offsetParent && b.textContent.trim() === t)?.click(), t);
        const w = await pg.waitForFunction(() => document.querySelector('#modal-root .modal'), null, { timeout: 2500 }).catch(() => null);
        if (!w) dead.push(`${v}/${i}: ${t}`);
      }
    }
  }
  ok(!hid.length, `${role}: لا لسان خارج الشاشة ${hid.join('، ')}`); ok(!refer.length, `${role}: لا إحالة بلا زرّ ${refer.join('، ')}`);
  ok(presses > 8 && !dead.length, `${role}: ${presses} زرّ إضافة، كلّها يفتح شيئًا ${dead.join('، ')}`); ok(!x.errs.length, `${role}: بلا أخطاء ${x.errs.join('، ')}`);
  await x.ctx.close();
}

async function chain(br) {
  const { pg, go, store, ctx } = await open(br, 'admin'), save = () => pg.click('#modal-root .foot button');
  const until = (t) => pg.waitForFunction(t => document.querySelector('#modal-root .modal h3')?.textContent === t, t).then(() => true, () => false);
  await go('zad'); await pg.click('[data-goadd=circle]'); ok(await until('لا نادي بعد'), 'حلقة بلا نادٍ: يُقال ما ينقص'); await save();
  ok(await until('إضافة نادٍ'), 'ومعه زرّ إضافة النادي'); await pg.fill('[name=name]', 'نادي الأمل'); await save();
  ok(await until('إضافة حلقة') && await pg.$eval('[name=club_id]', s => s.selectedOptions[0].textContent) === 'نادي الأمل', 'ثمّ يعود إلى نموذج الحلقة والنادي مختار');
  await pg.fill('[name=name]', 'حلقة الفجر'); await save(); await pg.waitForFunction(() => !document.querySelector('#modal-root .modal'));
  const c = Object.entries(store).find(([k]) => k.startsWith('circles/'))?.[1]; ok(c?.name === 'حلقة الفجر' && c.club_id && c.riwaya === 'ورش', 'حُفظت الحلقة بناديها، وروايتها ورش ما لم يُختر غيرها');
  await go('members'); await pg.click('#add'); await until('لا أفواج بعد'); await save(); await until('إضافة فوج تربوي'); await pg.fill('[name=name]', 'فوج السنابل'); await save();
  ok(await until('إضافة متربٍّ'), 'متربٍّ بلا فوج: يُضاف الفوج ثمّ يعود إلى نموذج المتربّي'); await ctx.close();
  // من لا يملك الإضافة يُقال له من يملكها، ولا زرّ يخدعه
  const t = await open(br, 'mentor', { 'clubs/c1': { name: 'نادي الأمل' } }); await t.go('zad');
  await t.pg.waitForFunction(() => /تُضيف الحلقاتِ/.test(document.querySelector('#pane')?.textContent || '')).catch(() => {});
  ok(await t.pg.evaluate(() => /تُضيف الحلقاتِ/.test(document.querySelector('#pane')?.textContent || '') && !document.querySelector('[data-goadd]')), 'المربّي: يُقال له من يضيف الحلقات'); await t.ctx.close();
}

(async () => {
  const br = await chromium.launch();
  try { await Promise.all([sweep(br, 'admin', {}), sweep(br, 'club_manager', { 'clubs/c1': { name: 'نادي الأمل' } }), chain(br)]); } catch (e) { ok(false, e.message.split('\n')[0]); }
  await br.close(); srv.close(); console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
