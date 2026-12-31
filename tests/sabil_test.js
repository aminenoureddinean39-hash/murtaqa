// هذه سبيلي: أماكن تستضيف، وموعد يُثبَّت قبله بأسبوع، وزيارة تُسجَّل، ومادّة أسبوع لكلّ النوادي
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
  await pg.goto('http://localhost:8843/'); await pg.waitForSelector('#app:not(.hidden)');
  return { pg, ctx, errs };
}

srv.listen(8843, async () => {
  const br = await chromium.launch(), D = (n) => new Date(Date.now() + 36e5 + n * 864e5).toISOString().slice(0, 10);
  const shot = async (pg, n) => { if (process.env.SHOT) { await pg.waitForTimeout(450); await pg.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: true }); } };
  try {
    const store = Object.fromEntries(seed.map(x => [x.p, JSON.parse(JSON.stringify(x.d))]));
    for (const k of Object.keys(store)) if (/^sab_/.test(k)) delete store[k];
    const hk = Object.keys(store).find(k => k.startsWith('access/') && (store[k].roles || [])[0] === 'club_manager'), club = store[hk].club_id, other = Object.keys(store).filter(k => k.startsWith('clubs/')).map(k => k.split('/')[1]).find(c => c !== club);
    store[hk].modules = [...new Set([...(store[hk].modules || []), 'sabili'])];
    const { pg, ctx, errs } = await open(br, 'club_manager', store), t = () => pg.textContent('#view'), wt = (n) => pg.waitForTimeout(n), all = (c) => Object.entries(store).filter(([k]) => k.startsWith(c + '/'));
    const tab = async (k, p = pg) => { await p.evaluate(k => { sessionStorage.setItem('tab_sabili', k); Murtaqa.go('sabili'); }, k); await p.waitForTimeout(400); }, foot = (x, p = pg) => p.click(`.modal .foot button:text-is("${x}")`);
    const u = await pg.evaluate(() => { const T = Object.values(Murtaqa.sabil.TOPIC); return { n: T.length, full: T.every(t => t.t && t.ref && t.idea && t.kid && t.v && t.act && t.q.length === 3 && t.say.length === 3), ax: Murtaqa.sabil.AXES.map(a => a.t).join('،'), wk: ['2026-12-26', '2026-12-30', '2027-01-01', '2027-01-02'].map(Murtaqa.sabil.weekOf).join() }; });
    ok(u.n === 27 && u.full && u.ax === 'فتية عظماء،أنوار الفتح،مكارم،تحدّيات الجيل،فتعلّمنا الإيمان', 'الموادّ تامّة في محاورها الخمسة'); ok(u.wk === '2026-12-26,2026-12-26,2026-12-26,2027-01-02', 'والأسبوع من السبت إلى الجمعة');
    await pg.evaluate(() => { sessionStorage.removeItem('tab_sabili'); Murtaqa.go('sabili'); }); await pg.waitForSelector('.sb-hero'); await pg.waitForSelector('[data-place]'); ok((await t()).includes('يوسف: 108') && (await t()).includes('ابدأ بمكان واحد') && (await t()).includes('كلّ نادٍ يختار ما يناسبه'), 'أوّل الدخول: الآية، ثمّ «ابدأ بمكان واحد»'); ok(!(await pg.$('.sb-hero .zh-s')) && !(await pg.isVisible('.sb-why h4')) && (await pg.textContent('.sb-why')).includes('التنفيذ'), 'والآية وحدها في الواجهة، والفكرة مطويّة في قسمها'); await pg.click('.sb-why summary'); await shot(pg, 's1');
    ok(!(await pg.$('[data-week]')) && !(await pg.$('[data-pg]')), 'ورئيس النادي لا يختار مادّة الأسبوع ولا روابط الصفحة');
    await pg.click('[data-place]'); await pg.waitForSelector('.modal [name=name]'); await pg.fill('.modal [name=name]', 'مدرسة الفرقان التجريبيّة'); await pg.fill('.modal [name=contact]', 'المعلّم التجريبي'); await pg.fill('.modal [name=phone]', '0550112233'); await shot(pg, 's2'); await foot('حفظ'); await wt(400);
    ok(all('sab_places').length === 1 && all('sab_places')[0][1].club_id === club && all('sab_places')[0][1].every === 'حسب الظرف', 'المكان يُضاف من الزرّ نفسه، وناديه ودورته محدّدان'); const pid = all('sab_places')[0][0].split('/')[1];
    // مادّة الأسبوع يختارها المتابع المركزي
    const c2 = await open(br, 'followup', store), p2 = c2.pg; await tab('week', p2); await p2.waitForSelector('[data-week]'); await p2.click('[data-week]'); await p2.selectOption('#sb-t', 'f3'); await foot('اعتمادها لكلّ النوادي', p2); await p2.waitForTimeout(400); ok(all('sab_weeks').length === 1 && all('sab_weeks')[0][1].topic === 'f3', 'المتابع المركزي يعتمد مادّة الأسبوع'); 
    await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('week'); await pg.waitForSelector('.nr-next'); ok((await t()).includes('زيد بن ثابت') && (await t()).includes('أماكن بلا موعد') && (await t()).includes('لم نزرهم بعد'), 'فتظهر للنادي، ويُقترح المكان الذي لم يُزر'); await shot(pg, 's3');
    // موعد بعد خمسة أيّام: يُثبَّت أوّلًا
    await pg.click(`[data-new="${pid}"]`); await pg.waitForSelector('.modal [name=date]'); ok(await pg.inputValue('#sb-t') === 'f3', 'ومادّة الأسبوع مختارة سلفًا'); await pg.fill('.modal [name=date]', D(5)); ok((await pg.textContent('[data-tip]')).includes('تواصل معهم اليوم'), 'والموعد القريب يُنبَّه إليه'); await pg.fill('.modal [name=who]', 'راحلة أوّل'); await shot(pg, 's4'); await foot('حفظ'); await wt(400);
    const vk = () => all('sab_visits')[0]; ok(vk()[1].topic === 'f3' && vk()[1].club_id === club && vk()[1].who === 'راحلة أوّل', 'حُفظت الزيارة'); ok((await t()).includes('تواصل مع الإدارة') && !!(await pg.$('a[href="tel:0550112233"]')) && !(await t()).includes('أماكن بلا موعد'), 'قبلها بأسبوع: اتّصال وتثبيت، ولا يُقترح المكان مرّتين'); await shot(pg, 's5');
    await pg.evaluate(() => Murtaqa.go('hub')); await wt(600); const td = await pg.evaluate(async () => (await Murtaqa.sabil.pending('')).map(x => x.s.k).join()); ok(td === 'call', 'وهو في «مهامّي»');
    await tab('week'); await pg.click('[data-sure]'); await wt(400); ok(vk()[1].sure === D(0) && (await t()).includes('الموعد ثابت'), 'وبلمسة يثبت الموعد');
    const vid = vk()[0].split('/')[1]; await pg.evaluate(id => Murtaqa.go('sab_visit', id), vid); await pg.waitForSelector('#save'); ok(!(await t()).includes('هل تمّت؟') && (await t()).includes('قبل أن تخرجوا'), 'قبل الزيارة: لا يُسأل عمّا كان فيها'); await pg.fill('[name=wx]', 'رفيق ثانٍ'); await pg.click('[data-wa]'); await pg.click('text=راجعتُ المصدر'); await shot(pg, 's6'); await pg.click('#save'); await wt(300); ok(vk()[1].with.join() === 'رفيق ثانٍ' && vk()[1].prep.src === true && !!vk()[1].sure, 'المرافقون والتحضير يُحفظون');
    // جاء اليوم: يُسجَّل ما كان
    vk()[1].date = D(-1); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('week'); ok((await t()).includes('سجّل ما كان فيها'), 'بعدها: تُطلب خلاصتها'); await pg.evaluate(id => Murtaqa.go('sab_visit', id), vid); await pg.waitForSelector('[data-st]'); ok(!(await pg.isVisible('[name=n]')), 'ولا تظهر الأسئلة قبل الجواب عن «هل تمّت؟»');
    await pg.click('[data-st] [data-sv="لم تتمّ"]'); ok(await pg.isVisible('[name=why]') && !(await pg.isVisible('[name=n]')), 'لم تتمّ: سببها وحده'); await pg.click('[data-st] [data-sv="تمّت"]'); await pg.click('#save'); await wt(200); ok(!vk()[1].state, 'ولا تُحفظ بلا عدد الحاضرين');
    await pg.fill('[name=n]', '45'); await pg.click('label[for=r_recv_4]'); await pg.click('label[for=r_order_2]'); await pg.click('.chip:has-text("كثيرو الأسئلة")'); await pg.fill('[name=said]', 'استقبال كريم'); await pg.fill('[name=ask]', 'هل كان زيد حافظًا؟'); await pg.click('text=أخبرناهم بصفحة'); await shot(pg, 's7'); await pg.click('#save'); await wt(400);
    const v = vk()[1]; ok(v.state === 'تمّت' && v.n === 45 && v.rate.recv === 4 && v.rate.order === 2 && v.nat.join() === 'كثيرو الأسئلة' && v.page && !v.photo && v.who === 'راحلة أوّل', 'العدد والانطباع محفوظان'); ok(!/أسماء/.test(JSON.stringify(v)), 'ولا أسماء للحاضرين');
    await tab('week'); ok(await pg.$eval('.sb-hero .zh-figs', e => e.textContent.includes('45')) || D(-1).slice(0, 7) !== D(0).slice(0, 7), 'والأعداد في أعلى الصفحة'); await shot(pg, 's8');
    ok(await pg.evaluate(() => { const S = Murtaqa.sabil, p = { id: 'a', deal: 'اتّفقنا معهم', every: 'كلّ شهرين' }, v = [{ place_id: 'a', state: 'تمّت', date: '2026-12-01' }]; return S.dueOf(p, v).d === '2027-01-30' && !S.dueOf({ ...p, every: 'حسب الظرف' }, v) && !S.dueOf({ ...p, deal: 'توقّفت الزيارة' }, v) && !S.dueOf(p, [...v, { place_id: 'a', date: '2027-01-05' }]); }), 'الموعد القادم على ما اتُّفق عليه');
    await tab('team'); ok((await t()).includes('راحلة أوّل') && (await t()).includes('رفيق ثانٍ') && (await t()).includes('لم يُحدَّد'), 'الرواحل: من قدّم ومن رافق، والأسماء في الفريق فارغة'); await pg.click('[data-tm]'); await pg.fill('.modal [name=speak]', 'اسم تجريبي'); await foot('حفظ'); await wt(300); ok(store['sab_team/' + club].speak === 'اسم تجريبي', 'ويكتبها أهل النادي'); await shot(pg, 's9');
    await tab('topics'); await pg.click('[data-card=f3]'); await pg.waitForSelector('.modal'); ok((await pg.textContent('.modal')).includes('للصغار') && (await pg.textContent('.modal')).includes('سير الجلسة'), 'بطاقة المادّة'); await shot(pg, 's10'); await foot('إغلاق'); await wt(200); await shot(pg, 's11');
    await tab('sum'); ok((await t()).includes('45') || D(-1).slice(0, 7) !== D(0).slice(0, 7), 'الأثر بالشهر'); await pg.click('.sb-r [data-sv=w]'); await wt(300); if (!(await t()).includes('45')) { await pg.click('[data-k="1"]'); await wt(300); } ok((await t()).includes('45') && (await t()).includes('هل كان زيد حافظًا؟'), 'وبالأسبوع، والأسئلة التي تنتظر جوابًا'); await shot(pg, 's12');
    ok(await pg.evaluate(async (p) => { try { await Murtaqa.api.del('/sab_places/' + p); return false; } catch (e) { return e.message.includes('زيارات مسجّلة'); } }, pid), 'مكان زُرناه لا يُحذف'); await tab('missions'); ok((await t()).includes('الثغر') && !!(await pg.$('[data-add]')), 'والثغور باقية في لسانها'); await tab('sab_places'); await shot(pg, 's13');
    // نادٍ آخر لا يُرى، والمتابع المركزي يرى الجميع
    store['sab_places/ox'] = { name: 'مكان النادي الآخر', club_id: other, deal: 'اتّفقنا معهم', every: 'كلّ شهر' }; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await wt(300); await tab('sab_places'); ok(!(await t()).includes('مكان النادي الآخر'), 'أماكن نادٍ آخر لا تظهر');
    // الزيارات بلا وقت مشروط: تُوقَف لظرف ثمّ تعود، ولا يضيع شيء
    await tab('week'); await pg.click('[data-off]'); await pg.waitForSelector('.modal [name=why]'); await pg.fill('.modal [name=why]', 'فترة امتحانات'); await foot('إيقافها'); await wt(400);
    ok((await t()).includes('الزيارات متوقّفة الآن') && (await t()).includes('فترة امتحانات') && !(await t()).includes('أماكن بلا موعد') && !(await pg.$('[data-off]')) && store['sab_team/' + club].speak === 'اسم تجريبي', 'إيقاف الزيارات مؤقّتًا، والفريق محفوظ'); await shot(pg, 's15');
    store['sab_visits/zz'] = { place_id: pid, club_id: club, date: D(3), topic: '' }; ok(await pg.evaluate(async (c) => (await Murtaqa.sabil.pending(c)).length, club) === 0, 'ولا يُذكَّر من توقّف بموعد'); delete store['sab_visits/zz'];
    await p2.reload(); await p2.waitForSelector('#app:not(.hidden)'); await p2.waitForTimeout(300); await tab('week', p2); ok((await p2.textContent('#view')).includes('متوقّف مؤقّتًا'), 'ويعلم به المتابع المركزي'); await shot(p2, 's16');
    await tab('week'); await pg.click('[data-on]'); await wt(400); ok(!store['sab_team/' + club].off && !(await t()).includes('متوقّفة الآن'), 'وتُستأنف بلمسة');
    ok(await p2.evaluate(async () => { await Murtaqa.docOf('sab_weeks', '2026-10-03').set({ topic: 'f1' }); return true; }) && (await tab('week', p2), (await p2.textContent('.nr-next')).includes('زيد بن ثابت')), 'والمادّة المشتركة تبقى حتّى تُغيَّر');
    await p2.reload(); await p2.waitForSelector('#app:not(.hidden)'); await p2.waitForTimeout(300); await tab('week', p2); const t2 = await p2.textContent('#view'); ok(t2.includes('النوادي هذا الشهر') && t2.includes('قُدّمت'), 'والمتابع المركزي يرى النوادي ومن قدّم المادّة'); await shot(p2, 's14');
    for (const th of ['light', 'dark']) { await p2.emulateMedia({ colorScheme: th }); await pg.emulateMedia({ colorScheme: th }); await pg.setViewportSize({ width: 1180, height: 820 }); await p2.setViewportSize({ width: 1180, height: 820 }); await tab('week', p2); await shot(p2, 'd_week_' + th); await tab('week'); await shot(pg, 'd_club_' + th); await pg.evaluate(id => Murtaqa.go('sab_visit', id), vid); await wt(300); await shot(pg, 'd_visit_' + th); }
    await pg.setViewportSize({ width: 360, height: 780 }); for (const k of ['week', 'sab_places', 'topics', 'team', 'sum', 'missions']) { await tab(k); const w = await pg.evaluate(() => document.documentElement.scrollWidth); if (w > 361) ok(false, 'تمرير أفقيّ في ' + k + ': ' + w); }
    // الإدارة: روابط الصفحة
    const c3 = await open(br, 'admin', store); await tab('week', c3.pg); await c3.pg.click('[data-pg]'); await c3.pg.fill('.modal [name=u0]', 'facebook'); await foot('حفظ', c3.pg); await c3.pg.waitForTimeout(200); ok(!store['config/sabili'], 'رابط ناقص يُرفض'); await c3.pg.fill('.modal [name=u0]', 'https://www.facebook.com/example'); await foot('حفظ', c3.pg); await c3.pg.waitForTimeout(400); ok(store['config/sabili'].links[0].t === 'فيسبوك' && !!(await c3.pg.$('.sb-pg a[href^="https://www.facebook.com"]')), 'والصحيح يظهر للجميع');
    ok(!errs.length && !c2.errs.length && !c3.errs.length, 'لا خطأ في الصفحة ' + [...errs, ...c2.errs, ...c3.errs].join('|')); await ctx.close();
  } catch (e) { ok(false, e.message.slice(0, 600)); }
  console.log(bad ? 'FAILED ' + bad : 'ALL OK'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
});
