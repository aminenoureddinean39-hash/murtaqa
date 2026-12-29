// رسائل الأولياء بعد الحصّة وجلسة التسميع: النصّ والرقم والخصوصيّة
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
  await pg.goto('http://localhost:8840/'); await pg.waitForSelector('#app:not(.hidden)');
  return { pg, ctx, errs };
}

srv.listen(8840, async () => {
  const br = await chromium.launch(), shot = (pg, n) => process.env.SHOT && pg.screenshot({ path: `${process.env.SHOT}/${n}.png` });
  try {
    const store = Object.fromEntries(seed.map(x => [x.p, JSON.parse(JSON.stringify(x.d))]));
    const mk = Object.keys(store).find(k => k.startsWith('access/') && (store[k].roles || [])[0] === 'mentor' && store[k].group_ids?.length), gid = store[mk].group_ids[0];
    store['groups/' + gid].level = 'بنيان';
    const nm = (m) => store['members/' + m].full_name, row = (m) => `[data-g="${m}"]`;
    const mem = Object.keys(store).filter(k => k.startsWith('members/') && store[k].group_id === gid && store[k].status === 'نشط').map(k => k.split('/')[1]);
    mem.forEach((m, i) => { store['members/' + m].guardian_phone = i ? '0550 11 22 3' + (i % 10) : ''; });
    const [none, away, came] = mem;
    store['sessions/gs'] = { group_id: gid, date: '2026-01-06', session_no: 1, material_1: 'الصدق', rows: {} };
    const tx = async (pg, id) => decodeURIComponent((await pg.getAttribute(row(id) + ' [data-wa]', 'href')).split('?text=')[1]);
    {
      const { pg, ctx, errs } = await open(br, 'mentor', store), w = (t) => pg.waitForTimeout(t);
      await pg.evaluate(() => Murtaqa.go('session', 'gs')); await pg.waitForSelector('#to-par');
      await pg.click('#to-par'); await w(300); ok(!(await pg.$('.gm')), 'لا رسائل قبل تأشير الحضور');
      await pg.click('#all-present'); await pg.click(`label[for="st_${away}_3"]`);
      await pg.fill(`tr[data-m="${away}"] [data-note]`, 'ملاحظة داخليّة'); await pg.click('#to-par'); await pg.waitForSelector('.gm');
      ok(store['sessions/gs'].rows[away].state === 'غائب', '«أبلغ الأولياء» يحفظ الحصّة أوّلًا');
      ok((await pg.$$('.gm li')).length === mem.length && await pg.$eval('.gm li', x => x.dataset.g) === away, 'الغائب أوّلًا، والكلّ في القائمة');
      const href = await pg.getAttribute(row(away) + ' [data-wa]', 'href'), t = await tx(pg, away);
      ok(href.startsWith('https://wa.me/213550112231?text='), 'رقم الوليّ بصيغته الدوليّة');
      ok(t.includes('بغياب ' + nm(away)) && !t.includes('ملاحظة داخليّة'), 'نصّ الغياب بلا الملاحظة');
      ok(!mem.some(m => m !== away && t.includes(nm(m))), 'ولا يُذكر غيره');
      if (process.env.SHOT) console.log(t + '\n---\n' + await tx(pg, came));
      await pg.check(row(away) + ' [data-nt]'); ok((await pg.inputValue(row(away) + ' [data-tx]')).includes('ملاحظة داخليّة'), 'والملاحظة لمن اختار إضافتها');
      ok((await tx(pg, came)).includes('بحضور') && (await tx(pg, came)).includes('الصدق'), 'ونصّ الحضور فيه موضوع الحصّة');
      ok(!(await pg.$(row(none) + ' [data-wa]')), 'من لا رقم له يُطلب رقمه'); await shot(pg, 'g1');
      await pg.fill(row(none) + ' [data-ph]', '12'); await pg.click(row(none) + ' [data-sv]'); await w(200); ok(!store['members/' + none].guardian_phone, 'رقم ناقص لا يُحفظ');
      await pg.fill(row(none) + ' [data-ph]', '0661 22 33 44'); await shot(pg, 'g1b'); await pg.click(row(none) + ' [data-sv]'); await pg.waitForSelector(row(none) + ' [data-wa]');
      ok(store['members/' + none].guardian_phone === '0661223344' && !!nm(none), 'ويُحفظ الرقم في بطاقته من مكانه');
      await pg.click(row(away) + ' summary'); await pg.fill(row(away) + ' [data-tx]', 'نصّ معدّل');
      const [req, pop] = await Promise.all([ctx.waitForEvent('request', r => r.url().startsWith('https://wa.me/')), ctx.waitForEvent('page'), pg.click(row(away) + ' [data-wa]')]);
      ok(decodeURIComponent(req.url()).endsWith('نصّ معدّل'), 'يُفتح واتساب بالنصّ بعد تعديله'); await pop.close();
      await pg.waitForSelector(row(away) + ' .gm-d'); await shot(pg, 'g2');
      await pg.click('[data-f="1"]'); ok((await pg.$$('.gm li')).length === 1, 'والغائبون وحدهم بلمسة');
      await pg.click('.modal [data-x]'); await pg.click(`label[for="st_${away}_1"]`); await pg.click('#to-par'); await pg.waitForSelector('.gm');
      ok(!(await pg.$(row(away) + ' .gm-d')), 'وإن صُحّح الحضور عادت رسالته غير مرسلة');
      store['groups/' + gid].level = 'رسوخ'; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.evaluate(() => Murtaqa.go('session', 'gs')); await pg.waitForSelector('#save2');
      ok(!(await pg.$('#to-par')), 'ولا زرّ في رسوخ'); store['groups/' + gid].level = 'بنيان'; ok(!errs.length, 'بلا أخطاء ' + (errs[0] || '')); await ctx.close();
    }
    {
      const { pg, ctx, errs } = await open(br, 'admin', store, 'dark');
      const [cid, sid] = await pg.evaluate(async () => { const A = Murtaqa.api; await A.post('/circles', { name: 'حلقة النور', club_id: Murtaqa.state.clubs[0].id, riwaya: 'ورش', teacher: 'الشيخ سالم' });
        const c = (await A.get('/circles')).find(x => x.name === 'حلقة النور');
        await A.post('/students', { full_name: 'أنس الأوّل', circle_id: c.id, guardian_phone: '0770112233', method: 'الكتابة على اللوح' }); await A.post('/students', { full_name: 'بدر الثاني', circle_id: c.id });
        const s = (await A.post('/circle_sessions', { circle_id: c.id, date: Murtaqa.daysAgo(1) })).id, st = (await A.get('/students')).filter(x => x.circle_id === c.id), id = (n) => st.find(x => x.full_name.startsWith(n)).id;
        await A.put('/zad/session/' + s, { rows: [{ student_id: id('أنس'), state: 'حاضر', hifz: [2, 1, 2, 12], grade: 'ممتاز', rev: [1, 1, 1, 7], rgrade: 'جيّد' }, { student_id: id('بدر'), state: 'غائب' }] }); return [c.id, s]; });
      const st = Object.fromEntries(Object.entries(store).filter(([k, v]) => k.startsWith('students/') && v.circle_id === cid).map(([k, v]) => [v.full_name.split(' ')[0], k.split('/')[1]]));
      await pg.evaluate((s) => Murtaqa.go('zad_session', s), sid); await pg.waitForSelector('#to-par'); await pg.$eval('#to-par', x => x.scrollIntoView({ block: 'center' })); await shot(pg, 'g3');
      await pg.click('#to-par'); await pg.waitForSelector('.gm');
      const t = await tx(pg, st['أنس']); if (process.env.SHOT) console.log(t);
      ok(['البقرة: 1 إلى 12', 'ممتاز', 'سورة الفاتحة كاملة', 'الكتابة على اللوح', 'مجموع المحفوظ', 'الشيخ سالم'].every(x => t.includes(x)), 'رسالة الحلقة: الحفظ والتقدير والمراجعة والطريقة والمجموع');
      await pg.fill(row(st['بدر']) + ' [data-ph]', '0550998877'); await pg.click(row(st['بدر']) + ' [data-sv]'); await pg.waitForSelector(row(st['بدر']) + ' [data-wa]');
      ok((await tx(pg, st['بدر'])).includes('غياب بدر الثاني') && store['students/' + st['بدر']].guardian_phone === '0550998877', 'والغائب تصل رسالة غيابه');
      await pg.click(row(st['أنس']) + ' summary'); await shot(pg, 'g4');
      ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'بلا تمرير أفقيّ'); ok(!errs.length, 'بلا أخطاء ' + (errs[0] || '')); await ctx.close();
      // أوقات الحلقة تختلف بين أيّامها
      const y = await open(br, 'admin', store), q = y.pg, C = () => store['circles/' + cid], F = '.modal ';
      const edit = async () => { await q.evaluate(() => { sessionStorage.setItem('tab_zad', 'circles'); Murtaqa.go('hub'); Murtaqa.go('zad'); }); await q.waitForSelector(`[data-eid="${cid}"]`); await q.click(`[data-eid="${cid}"]`); await q.waitForSelector(F + '[name=by_day]', { state: 'attached' }); };
      const saveC = async () => { await q.click(F + '.foot [data-i="0"]'); await q.waitForFunction(() => !document.querySelector('.modal')); };
      await edit(); ok(!(await q.$(F + '[data-sv]')), 'بلا أيّام لا يُسأل عن التوقيت');
      ok(store['circles/' + cid].status === 'نشطة' && Object.entries(store).filter(([k, v]) => k.startsWith('students/') && v.circle_id === cid).every(([, v]) => v.status === 'نشط'), 'السجلّ الجديد نشط بلا سؤال');
      { const f = await q.evaluate(async () => { const M = Murtaqa, el = document.createElement('div'); el.innerHTML = '<label><input type="checkbox" name="a"></label><div class="field"><input name="b"></div>'; document.body.append(el); M.when(el, v => v.a, 'b'); const x = el.querySelector('.field'), r = [x.hidden]; const c = el.querySelector('[name=a]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); r.push(x.hidden); el.remove(); return r; }); ok(f[0] && !f[1], 'الخانة التابعة تظهر بعد الجواب وحده'); }
      const D = (n) => q.click(F + `[data-dy="${n}"]`);
      await D(0); ok(!(await q.$(F + '[data-sv]')), 'ولا مع يوم واحد'); await D(3); await D(5); ok(await q.getAttribute(F + '[data-sv=one]', 'aria-pressed') === 'true', 'ومع الأيّام يبدأ بتوقيت موحّد'); await shot(q, 'g6'); await q.fill(F + '[name=time]', '05:00');
      await q.click(F + '.clk button'); ok(await q.inputValue(F + '[name=time]') === '17:00' && !(await q.$(F + '.clk button')), '«05:00» تُقرأ صباحًا وتُصحَّح بلمسة');
      await q.click(F + '[data-sv=each]'); ok(!(await q.isVisible(F + '[name=time]')), 'ومع الاختلاف تُخفى الخانة الموحّدة'); await q.fill(F + '[name=tm_5]', '9'); await q.fill(F + '[name=tm_3]', 'بعد العصر'); await q.$eval(F + '[data-days]', x => x.scrollIntoView({ block: 'start' })); await shot(q, 'g5'); await saveC();
      ok(JSON.stringify(C().times) === '{"0":"17:00","3":"بعد العصر","5":"09:00"}' && !C().time, 'يُحفظ لكلّ يوم توقيته ' + JSON.stringify(C().times));
      ok(await q.evaluate((c) => Murtaqa.circleWhen(c) + '|' + Murtaqa.circleTime(c, '2027-01-01'), C()) === 'الأحد 17:00، الأربعاء بعد العصر، الجمعة 09:00|09:00', 'ويُعرض مع يومه');
      await edit(); await q.fill(F + '[name=tm_5]', 'كلام'); await q.click(F + '.foot [data-i="0"]'); await q.waitForTimeout(300); ok(!!(await q.$('.modal')) && C().times[5] === '09:00', 'توقيت غير مفهوم لا يُحفظ');
      await q.fill(F + '[name=tm_5]', '09:00'); await D(5); await saveC(); ok(Object.keys(C().times).join() === '0,3', 'وحذف يوم يحذف توقيته');
      await edit(); await q.click(F + '[data-sv=one]'); await saveC(); ok(!C().times && C().time === '17:00', 'والرجوع إلى توقيت واحد'); ok(!y.errs.length, 'بلا أخطاء ' + (y.errs[0] || '')); await y.ctx.close();
      const x = await open(br, 'club_followup', store);
      const v = await x.pg.evaluate(async () => { try { const d = await Murtaqa.api.get('/notify/sessions/gs'); return [d.see, d.may, d.rows.some(r => r.phone)].join(); } catch (e) { return e.message; } });
      const u = await x.pg.evaluate(async (m) => { try { await Murtaqa.api.put('/notify/phone/members/' + m, { phone: '0550000000' }); return 'saved'; } catch { return 'no'; } }, none);
      ok(!/true/.test(v) && u === 'no', 'ومن لا يرى الأرقام لا تصله ولا يكتبها: ' + v); await x.ctx.close();
    }
  } catch (e) { ok(false, e.message.split('\n').slice(0, 4).join(' ')); }
  await br.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
});
