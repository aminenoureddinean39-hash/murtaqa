// السنة الثانية: موسم لا يختلط بموسم، ومتأخّرات قديمة في سطر، ووِرد ينتقل من متربٍّ إلى الذي بعده
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), st = {}; for (const x of JSON.parse(fs.readFileSync(ROOT + '/tools/demo/seed.json'))) st[x.p] = x.d;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { try { const f = path.join(ROOT, q.url.split('?')[0].replace(/^\/$/, '/index.html')), b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const uid = Object.keys(st).find(k => k.startsWith('access/') && (st[k].roles || [st[k].role])[0] === 'mentor' && st[k].group_ids?.length).slice(7), gid = st['access/' + uid].group_ids[0];
(async () => {
  const br = await chromium.launch();
  const open = async (who, day, more = {}) => { const store = { ...st, ...more }, c = await br.newContext({ viewport: { width: 390, height: 844 } }); await c.route(/^https:/, r => r.abort());
    await c.addInitScript(`(()=>{sessionStorage.setItem('mq-intro','1');const store=window.__s=${JSON.stringify(store)};const snap=p=>{const d=store[p];return{exists:!!d,id:p.split('/')[1],data:()=>JSON.parse(JSON.stringify(d||{}))}};
      const db={doc:p=>({get:async()=>snap(p),set:async v=>{store[p]=JSON.parse(JSON.stringify(v))},update:async v=>{store[p]={...store[p],...v}},delete:async()=>{delete store[p]}}),collection:c=>({get:async()=>({docs:Object.keys(store).filter(k=>k.startsWith(c+'/')).map(snap)})})};
      window.claude={use:async n=>n==='db'?db:n==='user'?{me:async()=>({name:'مستخدم'}),isOwner:async()=>false,id:async()=>'${who}'}:null}})()`);
    const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(e.message)); await p.clock.setFixedTime(new Date(day + 'T12:00:00+01:00')); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)'); return p; };
  const S = (d, l, n) => ({ group_id: gid, date: d, month_label: l, session_no: n, rows: {} });
  let p = await open(uid, '2027-09-20');
  const u = await p.evaluate(([gid]) => { const M = Murtaqa, s = (d, l, n) => ({ group_id: gid, date: d, month_label: l, session_no: n }), N = (d, a) => { const x = M.nextSession(gid, d, a); return x && x.month + '/' + x.no; };
    return { tag: ['2027-08-31', '2027-09-01', '2028-08-31', '2028-09-01', ''].map(M.seasonTag), a: N('2027-09-20', [s('2027-06-01', 'الشهر الثامن', 3)]), b: N('2027-09-05', [3, 2, 1].map(n => s('2027-08-2' + (6 + n), 'الشهر الثامن', n))), c: N('2027-09-05', [1, 2, 3, 4, 5, 6].map(n => s('2027-08-2' + n, 'الشهر الثامن', n))),
      d: N('2027-09-20', [s('2027-09-13', 'الشهر الأول 2027/2028', 1), s('2026-10-01', 'الشهر الأول', 2)]), e: N('2027-05-20', [6, 5, 4, 3, 2, 1].map(n => s('2027-05-1' + n, 'الشهر السابع', n))), f: M.nextEduMonth('الشهر الأول 2027/2028'), g: M.fixMonth('شهر ٢ 2027/2028', ['الشهر الثاني']), h: M.fixMonth('الشهر الاول', ['الشهر الأول 2027/2028']) }; }, [gid]);
  ok(u.tag.join() === ',2027/2028,2027/2028,2028/2029,', 'الموسم من سبتمبر إلى أوت: ' + u.tag); ok(u.a === 'الشهر الأول 2027/2028/1', 'موسم جديد يبدأ بشهره الأوّل: ' + u.a);
  ok(u.b === 'الشهر الثامن/4', 'وشهر لم يفرغ منه الفوج يتمّه: ' + u.b); ok(u.c === 'الشهر الأول 2027/2028/1', 'فإن فرغ منه بدأ الموسم: ' + u.c); ok(u.d === 'الشهر الأول 2027/2028/2', 'ولا تُحسب عليه حصص العام الماضي: ' + u.d);
  ok(u.e === 'الشهر الثامن/1' && u.f === 'الشهر الثاني 2027/2028', 'وداخل الموسم يتوالى كما كان'); ok(u.g === 'الشهر الثاني 2027/2028' && u.h === 'الشهر الأول', 'والاسم لا يلتبس بين موسمين');
  // من كتب «الشهر الأول» في الموسم الثاني بلا موسمه، ومن أتمّ شهرًا قبله
  const w = await p.evaluate(async ([gid]) => { const M = Murtaqa, r = await M.api.post('/sessions', { group_id: gid, date: '2027-09-13', month_label: 'الشهر الأول', session_no: '1' }); const rows = await M.rowsOf('sessions'), y1 = rows.filter(x => x.group_id === gid && x.month_label === 'الشهر الأول').length;
    await M.api.put('/sessions/' + r.id, { month_label: 'الشهر الأول 2027/2028', notes: 'س' }); return { l: rows.find(x => x.id === r.id).month_label, l2: (await M.rowsOf('sessions')).find(x => x.id === r.id).month_label, y1 }; }, [gid]);
  ok(w.l === 'الشهر الأول 2027/2028' && w.l2 === w.l && w.y1 > 0, 'يُحفظ بموسمه، وحصص العام الماضي باسمها: ' + JSON.stringify(w));
  await p.evaluate((g) => { Murtaqa.newSession(g); }, gid); await p.waitForFunction(() => document.querySelector('.modal [name=month_label]')?.value); ok(/2027\/2028/.test(await p.inputValue('.modal [name=month_label]')), 'ونافذة الحصّة تقترحه'); await p.click('.modal [data-x]');
  // الوِرد: التالي
  p = await open(uid, '2026-12-20'); const ses = await p.evaluate(async g => (await Murtaqa.rowsOf('sessions')).filter(x => x.group_id === g).sort((a, b) => b.date.localeCompare(a.date))[0].id, gid); await p.evaluate(id => Murtaqa.go('session', id), ses); await p.waitForSelector('#att');
  const ids = await p.$$eval('.att-row', l => l.map(x => x.dataset.m)); await p.click('#all-present'); await p.click(`label[for="st_${ids[1]}_3"]`); await p.click(`[data-wopen="${ids[0]}"]`); await p.click('.modal [data-wfull]'); if (process.env.SHOT) await p.waitForTimeout(700); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/ward-next.png' });
  const t0 = await p.textContent('.modal h3'); await p.click('.modal .w-next'); await p.waitForTimeout(200); const t1 = await p.textContent('.modal h3'), n2 = await p.textContent(`.att-row[data-m="${ids[2]}"] b`); ok(t0 !== t1 && t1.includes(n2), 'التالي يتجاوز الغائب: ' + t1);
  await p.click('.modal [data-wfull]'); let n = 0; while (await p.$('.modal .w-next')) { await p.click('.modal .w-next'); await p.waitForTimeout(80); if (++n > 40) break; } ok(await p.$$eval('.modal .foot button', l => l[0].textContent === 'تمّ'), 'وينتهي عند آخرهم'); await p.click('.modal [data-i="0"]'); await p.waitForTimeout(150); ok(!(await p.$('.modal')), 'فتُغلق النافذة');
  await p.click('#save2'); await p.waitForTimeout(400); const rows = await p.evaluate(id => __s['sessions/' + id].rows, ses); ok(rows[ids[0]].ward && rows[ids[2]].ward && !Object.keys(rows[ids[1]].ward || {}).length || !!st['sessions/' + ses].rows?.[ids[1]]?.ward, 'ويُحفظ وِرد من سُجّل له');
  // المتأخّرات القديمة
  const adm = Object.keys(st).find(k => k.startsWith('access/') && (st[k].roles || [st[k].role])[0] === 'admin').slice(7); p = await open(adm, '2027-05-20'); await p.evaluate(() => Murtaqa.go('inbox')); await p.waitForSelector('#ib-old'); const o = await p.$$eval('#ib-old .inbox-i', l => l.length), now = await p.$$eval('.inbox-i', l => l.length) - o;
  ok(o >= 2, 'ما مضى عليه شهر في سطر واحد: ' + o + ' قديم، و' + now + ' حاضر'); if (process.env.SHOT) await p.waitForTimeout(900); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/ib-old.png', fullPage: true });
  await p.click('#ib-old summary'); await p.click('#ib-old .inbox-i >> nth=0'); await p.waitForTimeout(300); ok(await p.evaluate(() => Murtaqa.state.view !== 'inbox'), 'ويُفتح كلّ بند منه');
  await p.evaluate(() => Murtaqa.go('hub')); await p.waitForTimeout(500); ok((await p.evaluate(() => Murtaqa.office.pending())).filter(x => x.olds).length === 1, 'وفي الرئيسيّة يُعدّ بندًا واحدًا');
  ok(!errs.length, 'بلا أخطاء ' + errs.join()); console.log(bad ? 'FAILED ' + bad : 'ALL PASS'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack.slice(0, 600)); process.exit(1); });
