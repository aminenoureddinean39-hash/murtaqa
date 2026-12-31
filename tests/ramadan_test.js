// رمضان: مواعيد غير اليوم المعتاد، ومقياس خاصّ، ومعايشة بحدّ أدنى، وتوأمة ببطاقة واحدة للناديين
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/demo/seed.json'), 'utf8'));
const TYPE = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'text/html; charset=utf-8' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
let bad = 0; const ok = (c, t) => { console.log((c ? 'PASS ' : 'FAIL ') + t); if (!c) bad++; };
const MOCK = `(() => { const J = (x) => JSON.parse(JSON.stringify(x));
  const snap = (p, v) => ({ exists: v != null, id: p.split('/')[1], data: () => J(v || {}) });
  const db = { doc: (p) => ({ get: async () => snap(p, await __db('get', p)), set: async (v) => { await __db('set', p, J(v)); }, delete: async () => { await __db('del', p); }, update: async (v) => { await __db('set', p, { ...(await __db('get', p) || {}), ...J(v) }); } }),
    collection: (c) => ({ get: async () => ({ docs: (await __db('col', c)).map(([k, v]) => snap(k, v)) }) }) };
  const user = { me: async () => ({ name: 'سالم' }), isOwner: async () => false, id: async () => await __db('me') };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null }; })()`;
const store = Object.fromEntries(seed.map(x => [x.p, JSON.parse(JSON.stringify(x.d))])), all = (c) => Object.entries(store).filter(([k]) => k.startsWith(c + '/'));
async function open(br, uid, now, opt = {}) {
  const ctx = await br.newContext({ viewport: opt.wide ? { width: 1280, height: 850 } : { width: 360, height: 780 }, timezoneId: 'Africa/Algiers', locale: 'ar-DZ', colorScheme: opt.theme || 'light' });
  await ctx.route('https://**', r => r.fulfill({ body: '' })); await ctx.addInitScript(MOCK); if (opt.theme) await ctx.addInitScript(t => { try { localStorage.setItem('mq-theme', t); } catch { } }, opt.theme);
  await ctx.exposeFunction('__db', async (op, p, v) => { if (op === 'me') return uid; if (op === 'get') return store[p] ?? null; if (op === 'del') { delete store[p]; return; } if (op === 'col') return all(p); store[p] = v; });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(+process.env.T || 15000); await pg.clock.setFixedTime(new Date(now + 'T12:00:00+01:00')); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8861/'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(400);
  return { pg, ctx, errs, t: () => pg.textContent('#view'), go: async (v, a) => { await pg.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a]); await pg.waitForTimeout(500); }, foot: async (x) => { await pg.click(`.modal .foot button:text-is("${x}")`); await pg.waitForTimeout(500); } };
}
srv.listen(8861, async () => {
  const br = await chromium.launch(), shot = async (c, n) => { if (process.env.SHOT) { await c.pg.waitForTimeout(400); await c.pg.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: true }); } };
  try {
    const role = (r, f = () => true) => all('access').find(([, d]) => (d.roles || [d.role])[0] === r && d.status !== 'suspended' && f(d))[0].split('/')[1];
    const men = role('mentor', d => (d.group_ids || []).length), gid = store['access/' + men].group_ids[0], G = store['groups/' + gid], club = G.club_id; store['access/' + men].roles = ['mentor'];
    G.meeting_day = 'الجمعة'; G.level = 'رواسي'; G.status = 'نشط'; const head = role('club_manager', d => d.club_id === club), adm = role('followup');
    const og = all('groups').find(([, g]) => g.club_id !== club)[0], OG = store[og]; Object.assign(OG, { level: 'رواسي', gender: G.gender, status: 'نشط' });
    for (const [k, x] of all('groups')) if (k !== og && k !== 'groups/' + gid && x.club_id !== club && x.level === 'رواسي') x.level = 'رسوخ';
    // قبل رمضان بأسبوع: يُطلب تحديد المواعيد
    const m = await open(br, men, '2027-02-02'), P = m.pg;
    const R = await P.evaluate(() => Murtaqa.ramOf('2027-02-02', 45)); ok(R.y === 1448 && R.from === '2027-02-08' && R.to === '2027-03-08', `رمضان 1448 من ${R.from} إلى ${R.to}`);
    ok((await m.t()).includes('رمضان 1448') && (await m.t()).includes('بقي عليه 6 أيّام'), 'بطاقته في الرئيسيّة قبل أن يدخل'); await m.go('inbox'); ok((await m.t()).includes(`حدّد مواعيد ${G.name} في رمضان`), 'وفي «مهامّي»: حدّد مواعيد فوجك');
    ok(await P.evaluate((id) => { const g = Murtaqa.state.groups.find(x => x.id === id); return !Murtaqa.meetsOn(g, '2027-02-12') && Murtaqa.meetsOn(g, '2027-02-05') && Murtaqa.meetsOn(g, '2027-03-12'); }, gid), 'يوم الفوج المعتاد صامت في رمضان، وقائم قبله وبعده');
    await m.go('ramadan'); ok(!(await m.t()).includes(OG.name), 'ولا يرى المربّي غير فوجه'); await shot(m, 'r1-before'); await P.click(`[data-rdates="${gid}"]`); await P.waitForSelector('.modal [name=d0]'); ok((await P.$eval('.modal [data-slot] .on', e => e.textContent)) === 'بعد التراويح', 'رواسي: بعد التراويح سلفًا');
    const d = await P.$$eval('.modal [data-ds] input', l => l.map(x => x.value)); ok(d.length === 3 && d.every(x => new Date(x).getUTCDay() === 5), 'ثلاثة تواريخ مقترحة في يوم الفوج: ' + d.join(' '));
    await shot(m, 'r2-dates'); await P.click('.modal [data-n] [data-sv="2"]'); ok((await P.$$('.modal [data-ds] input')).length === 2, 'وحصّتان إن اختير ذلك'); await P.click('.modal [data-n] [data-sv="3"]'); await P.fill('.modal [name=d1]', '2027-02-20'); await P.fill('.modal [name=time]', '21:30'); await m.foot('حفظ المواعيد');
    ok(G !== store['groups/' + gid] && store['groups/' + gid].ram.dates.includes('2027-02-20') && store['groups/' + gid].meeting_day === 'الجمعة', 'حُفظت، واليوم المعتاد باقٍ');
    ok(await P.evaluate(async (id) => { try { await Murtaqa.api.put(`/groups/${id}/ram`, { dates: ['2027-02-20', '2027-03-20'] }); return false; } catch (e) { return e.message.includes('كلّها في رمضان'); } }, gid), 'وتاريخ خارج رمضان يُرفض'); ok(!m.errs.length, 'بلا أخطاء ' + m.errs.join()); await m.ctx.close();
    // تعديل الفوج من رئيس النادي لا يمحو مواعيده
    const h = await open(br, head, '2027-02-19'); await h.pg.evaluate(async (id) => { const g = Murtaqa.state.groups.find(x => x.id === id); const { ram: _, ...x } = g; await Murtaqa.api.put('/groups/' + id, { ...x, notes: 'x' }); }, gid); ok(store['groups/' + gid].ram?.dates.length === 3, 'تعديل بطاقة الفوج لا يمحو مواعيد رمضان');
    const bn = all('groups').find(([k, g]) => g.club_id === club && k !== 'groups/' + gid && g.status === 'نشط'); if (bn) bn[1].level = 'بنيان'; await h.pg.reload(); await h.pg.waitForTimeout(800); await h.go('ramadan'); await shot(h, 'r3-head');
    if (await h.pg.$('[data-all]')) { await h.pg.click('[data-all]'); await h.pg.waitForSelector('.modal li'); await h.foot('اعتمادها'); ok(!bn || store[bn[0]].ram?.slot === 'مساءً', 'رئيس النادي يعتمد المقترح دفعة واحدة، وبنيان مساءً'); }
    // محطّات البرنامج الخمس
    await h.go('ramadan'); ok((await h.pg.$$('[data-s]')).length === 5 && await h.pg.$eval('[data-s=s3]', e => e.open) && !(await h.pg.$('[data-lk]')), 'خمس محطّات، ومحطّة هذا الأسبوع مفتوحة'); await h.go('inbox'); ok((await h.t()).includes('خطّط: إفطار جماعيّ'), 'ويُذكَّر رئيس النادي بالإفطار');
    await h.go('ramadan'); await h.pg.click('[data-mk=s3]'); await h.pg.waitForSelector('.modal [name=title]'); ok((await h.pg.inputValue('.modal [name=title]')) === 'إفطار جماعيّ' && (await h.pg.inputValue('.modal [name=start]')) === '2027-02-19', 'والنموذج جاهز'); await h.foot('إنشاء البطاقة');
    const IF = all('activities').find(([, a]) => a.kind === 'إفطار جماعي')?.[1]; ok(IF?.ram === '1448-s3' && IF.goals.length === 2 && IF.club_id === club, 'بطاقته بهدفي المحطّة'); await h.go('ramadan'); ok((await h.pg.textContent('[data-s=s3]')).includes('أضف نشاطًا آخر'), 'ويظهر في محطّته'); await h.go('inbox'); ok(!(await h.t()).includes('خطّط: '), 'فيسقط تذكيره');
    // التوأمة
    await h.go('ramadan'); await h.pg.click('[data-tw]'); await h.pg.waitForSelector('.modal [name=group2]'); await h.pg.selectOption('.modal [name=group_id]', gid); await h.pg.waitForTimeout(150);
    const g2 = await h.pg.$$eval('.modal [name=group2] option', l => l.map(x => x.value)); ok(g2.length === 1 && g2[0] === og.split('/')[1], 'الفوج الآخر من المسار نفسه وفي نادٍ آخر وحده'); ok(!(await h.pg.isVisible('.modal [name=project]')) && !(await h.pg.isVisible('.modal [name=club_id]')), 'ولا تظهر إلّا خانات التوأمة');
    await h.pg.fill('.modal [name=title]', 'لقاء الفوجين'); await h.pg.click('.modal [data-rs] [data-sv]:nth-child(2)'); await shot(h, 'r4-twin'); await h.foot('إنشاء البطاقة');
    const tw = all('activities').find(([, a]) => a.org_by === 'twin'), T = tw[1]; ok(T.kind === 'توأمة' && T.club_id === OG.club_id && T.club2 === club && T.group2 === gid && T.level === 'رواسي', 'بطاقة واحدة، ومسؤولها رئيس النادي الذي اختير'); await shot(h, 'r5-twin-card');
    const who = await h.pg.evaluate(async ([a, b]) => { const x = (await Murtaqa.rowsOf('activities')).find(x => x.org_by === 'twin'); return [Murtaqa.office.actOf(x, a), Murtaqa.office.actOf(x, b)].join(); }, [club, OG.club_id]); ok(who === 'true,true', 'وتُعدّ في الناديين');
    await h.go('ramadan'); await h.pg.click('[data-tw]'); await h.pg.waitForSelector('.modal [name=group2]'); await h.pg.selectOption('.modal [name=group_id]', gid); await h.pg.fill('.modal [name=title]', 'باسم آخر'); await h.pg.click('.modal .foot button:text-is("إنشاء البطاقة")'); await h.pg.waitForTimeout(400); ok(all('activities').filter(([, a]) => a.org_by === 'twin').length === 1, 'ولا تُسجَّل مرّتين');
    // الجهات الأربع
    await h.pg.click('.modal [data-org] [data-sv=project]').catch(() => {}); if (await h.pg.$('.modal [data-org] [data-sv=project]')) ok(await h.pg.isVisible('.modal [name=project]') && !(await h.pg.isVisible('.modal [name=group_id]')), 'مشروع: خانة المشروع وحدها');
    await h.pg.click('.modal [data-org] [data-sv=group]'); ok(await h.pg.isVisible('.modal [name=group_id]') && !(await h.pg.isVisible('.modal [name=group2]').catch(() => false)), 'فوج: الفوج وحده'); await shot(h, 'r6-group'); ok(!h.errs.length, 'بلا أخطاء ' + h.errs.join()); await h.ctx.close();
    // يوم الموعد الرمضانيّ
    const q = await open(br, men, '2027-02-20'), Q = q.pg; await Q.waitForSelector('[data-reg]'); ok((await q.t()).includes('بعد التراويح'), 'بطاقة اليوم: الموعد الرمضانيّ'); await shot(q, 'r7-hub'); await q.go('inbox'); const ib = await q.t(); ok(ib.includes('سجّل حصّة اليوم') && !ib.includes('لم تُسجَّل حصّة الجمعة'), 'والتذكير بموعد رمضان لا بيوم الجمعة'); ok(ib.includes('معايشة ' + G.name), 'ومعايشة رمضان متأخّرة فتُذكَر');
    await q.go('hub'); await Q.click(`[data-reg="${gid}"]`); await Q.waitForSelector('#sform'); const s = all('sessions').find(([, x]) => x.group_id === gid && x.date === '2027-02-20')[1]; ok(s.month_label === 'رمضان 1448' && +s.session_no === 1, 'الحصّة الأولى من «رمضان 1448»');
    ok((await Q.$$('[name=session_no] option')).length === 4 && (await Q.textContent('.rm-sg')).includes('أثر القرآن'), 'بلا أثر ولا تكميليّ، ومحوران مقترحان'); await shot(q, 'r8-session'); await Q.click('.rm-sg button'); ok((await Q.inputValue('[name=axis_2]')).includes('بدر'), 'والمقترح بلمسة');
    await Q.click('#save, [data-save], button:has-text("حفظ الحصة")'); await Q.waitForTimeout(700); await q.go('group', gid); await shot(q, 'r9-group'); ok((await q.t()).includes('المعايشة في رمضان'), 'المعايشة في صفحة الفوج'); await Q.click('[data-live]'); await Q.waitForSelector('.modal [data-w]'); await shot(q, 'r10-live'); await q.foot('حفظ'); await Q.waitForTimeout(700); const L = all('living'); ok(L.length === 1 && L[0][1].kind === 'في التراويح' && L[0][1].who.length > 0 && L[0][1].club_id === club, 'تُسجَّل بلمستين، والكلّ مؤشَّر');
    ok((await q.t()).includes('مرّة، والمستحبّ 3 مرّات'), 'والعدّ مع المستحبّ');
    const nx = await Q.evaluate(async (id) => { const a = await Murtaqa.api.get('/sessions'), x = Murtaqa.nextSession(id, '2027-03-12', a), g = Murtaqa.state.groups.find(z => z.id === id); return [Murtaqa.isRamL(x.month), Murtaqa.monthSize(g, 'رمضان 1448'), Murtaqa.monthSize(g, x.month)].join(); }, gid); ok(nx === 'false,3,6', 'بعد رمضان يُستأنف الشهر السابق: ' + nx);
    await q.go('monthly', gid).catch(() => {}); await q.go('ramadan'); await shot(q, 'r11-in'); ok((await q.t()).includes('سُجّلت 1 من 3'), 'والصفحة تحسب ما سُجّل'); ok(!q.errs.length, 'بلا أخطاء ' + q.errs.join()); await q.ctx.close();
    // قبل الشهر وبعده: محطّتاه مفتوحتان، والإدارة تضع رابط المادّة
    const e = await open(br, head, '2027-03-10'); await e.go('ramadan'); ok(await e.pg.$eval('[data-s=s5]', x => x.open), 'بعد رمضان: لقاء المعايدة'); await e.go('inbox'); ok((await e.t()).includes('خطّط: لقاء المعايدة'), 'ويُذكَّر به رئيس النادي'); await shot(e, 'r14-after'); ok(!e.errs.length, 'بلا أخطاء ' + e.errs.join()); await e.ctx.close();
    const own = await open(br, all('access').find(([, d]) => (d.roles || [d.role])[0] === 'admin')?.[0].split('/')[1] || 'owner', '2027-02-02'); await own.go('ramadan'); ok(await own.pg.$eval('[data-s=s1]', x => x.open), 'قبل رمضان بأسبوع: دورة الأحكام'); await shot(own, 'r13-admin');
    if (await own.pg.$('[data-lk=s1]')) { await own.pg.click('[data-lk=s1]'); await own.pg.fill('.modal [name=url]', 'https://example.org/fiqh'); await own.foot('حفظ'); await own.pg.waitForTimeout(400); ok(store['config/ward']?.ramx?.s1 === 'https://example.org/fiqh' && await own.pg.$('[data-s=s1] a[href*=example]'), 'رابط المادّة يظهر للجميع'); } else ok(false, 'زرّ رابط المادّة للإدارة'); await own.ctx.close();
    // المتابع المركزيّ على شاشة عريضة وفي الوضع الليليّ، وخارج موسمه لا يظهر
    const f = await open(br, adm, '2027-02-20', { wide: 1, theme: 'dark' }); await f.go('ramadan'); await shot(f, 'r12-dark'); ok((await f.t()).includes(store['clubs/' + club].name), 'المتابع المركزيّ يرى النوادي'); ok(!f.errs.length, 'بلا أخطاء ' + f.errs.join()); await f.ctx.close();
    const z = await open(br, men, '2026-10-02'); ok(!(await z.t()).includes('رمضان 1448'), 'وخارج موسمه لا يزاحم الصفحة'); await z.ctx.close();
  } catch (e) { bad++; console.log('FAIL', e.stack.slice(0, 700)); }
  console.log(bad ? 'FAILED ' + bad : 'ALL PASS'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
});
