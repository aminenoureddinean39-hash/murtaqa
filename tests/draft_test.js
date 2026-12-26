// ما كُتب ولم يُحفظ يعود إن أُغلقت الصفحة، وحصّة بلمسة، والرسائل العابرة، والحقول اللازمة
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), st = {}; for (const x of JSON.parse(fs.readFileSync(ROOT + '/tools/demo/seed.json'))) st[x.p] = x.d;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { try { const f = path.join(ROOT, q.url.split('?')[0].replace(/^\/$/, '/index.html')), b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const first = (col, f) => Object.keys(st).find(k => k.startsWith(col + '/') && f(st[k]))?.split('/')[1];
(async () => {
  const br = await chromium.launch(), who = (r) => Object.keys(st).find(k => k.startsWith('access/') && st[k].role === r).slice(7);
  const open = async (uid, c0, w = 390) => { const c = c0 || await br.newContext({ viewport: { width: w, height: 844 } }); if (c0) { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)'); return p; } await c.route(/^https:/, r => r.abort());
    await c.addInitScript(`(()=>{sessionStorage.setItem('mq-intro','1');const store=window.__store=${JSON.stringify(st)};const snap=p=>{const d=store[p];return{exists:!!d,id:p.split('/')[1],data:()=>JSON.parse(JSON.stringify(d||{}))}};
      const db={doc:p=>({get:async()=>snap(p),set:async v=>{store[p]=JSON.parse(JSON.stringify(v))},update:async v=>{store[p]={...store[p],...v}},delete:async()=>{delete store[p]}}),collection:c=>({get:async()=>({docs:Object.keys(store).filter(k=>k.startsWith(c+'/')).map(snap)})})};
      window.claude={use:async n=>n==='db'?db:n==='user'?{me:async()=>({name:'مستخدم'}),isOwner:async()=>false,id:async()=>'${uid}'}:null}})()`);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)'); return p; };
  const go = async (p, v, a) => { await p.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a]); await p.waitForTimeout(400); };
  // الهاتف يُغلق الصفحة من نفسه: تُغلق بلا سؤال، ثمّ يُفتح التطبيق من جديد
  const kill = async (p) => { await p.waitForTimeout(700); await p.close({ runBeforeUnload: false }); };
  const drafts = (p) => p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('mq_draft|')).length);
  const mu = who('mentor'), g = st['access/' + mu].group_ids[0], sid = first('sessions', x => x.group_id === g);
  let m = await open(mu); const cx = m.context();
  await go(m, 'session', sid);
  const mem = await m.$$eval('#att tr.att-row', e => e.map(x => x.dataset.m)), stOf = (p, i) => p.evaluate(x => document.querySelector(`input[name="st_${x}"]:checked`)?.value, mem[i]);
  const was = await stOf(m, 0), to = was === 'غائب' ? 'حاضر' : 'غائب';
  await m.evaluate(([x, v]) => document.querySelector(`input[name="st_${x}"][value="${v}"]`).click(), [mem[0], to]);
  await m.evaluate(x => { const i = document.querySelector(`tr[data-m="${x}"] [data-note]`); i.value = 'اتّصل بوليّه'; i.dispatchEvent(new Event('input', { bubbles: true })); }, mem[1]);
  await m.click(`[data-wopen="${mem[2]}"]`); ok(await m.evaluate(() => { const b = document.querySelector('.modal .body').getBoundingClientRect(); return [...document.querySelectorAll('.modal .wday')].every(x => { const r = x.getBoundingClientRect(); return r.width >= 30 && r.height >= 30 && r.left >= b.left && r.right <= b.right; }); }), 'ward: all seven days are in view on a phone, wide enough to tap'); await m.click('[data-wclear]'); await m.click('.modal .foot button:not([data-x])');
  await kill(m);
  m = await open(mu, cx); await go(m, 'session', sid);
  ok(await stOf(m, 0) === to && await m.inputValue(`tr[data-m="${mem[1]}"] [data-note]`) === 'اتّصل بوليّه', 'session: attendance and note come back after the phone closed the page');
  ok(/استعدنا ما كتبته اليوم/.test(await m.innerText('#view')) && /لم تُحفظ بعد/.test(await m.innerText('#view')), '... it says so, and says it is not saved');
  await m.click('#save'); await m.waitForTimeout(500);
  const sv = await m.evaluate(async ([s, a, b, c]) => { const r = (await Murtaqa.oneOf('sessions', s)).rows; return [r[a].state, r[b].note, JSON.stringify(r[c].ward || {})]; }, [sid, ...mem]);
  ok(sv[0] === to && sv[1] === 'اتّصل بوليّه' && !/true|:[1-9]/.test(sv[2]), '... saving stores all of it, the ward too ' + sv[2].slice(0, 60));
  ok(await drafts(m) === 0, '... and nothing stays on the device'); await go(m, 'session', sid); ok(!(await m.$('.draft-n')), '... nor is offered again');
  // تغيّر الحقل في الخادم بعدها: لا يُكتب القديم فوقه
  await m.fill(`tr[data-m="${mem[3]}"] [data-note]`, 'قديم'); await kill(m); m = await open(mu, cx);
  await m.evaluate(([s, a]) => { const r = window.__store['sessions/' + s].rows; r[a] = { ...r[a], note: 'كتبه زميله' }; }, [sid, mem[3]]); await go(m, 'session', sid);
  ok(await m.inputValue(`tr[data-m="${mem[3]}"] [data-note]`) === 'كتبه زميله', 'a colleague changed the field since: his text stays');
  // اتركه، والخروج دون حفظ
  await m.fill(`tr[data-m="${mem[4]}"] [data-note]`, 'تجربة'); await kill(m); m = await open(mu, cx); await go(m, 'session', sid);
  ok(await m.isVisible('.draft-n'), 'offered'); await m.click('.draft-n button'); await m.waitForTimeout(400); ok(await m.inputValue(`tr[data-m="${mem[4]}"] [data-note]`) !== 'تجربة' && await drafts(m) === 0, '«leave it» puts the page back');
  await m.fill(`tr[data-m="${mem[4]}"] [data-note]`, 'تجربة'); await m.waitForTimeout(600); await m.evaluate(() => { Murtaqa.go('hub'); }); await m.click('#leave-ask [data-l]'); await m.waitForTimeout(300); ok(await drafts(m) === 0, 'leaving without saving drops it');
  // استمارة النزول الطويلة
  await go(m, 'visits'); await m.click('#vnew'); await m.waitForSelector('.vf'); await m.evaluate(() => { const r = document.querySelectorAll('.vf input[type=radio]'); r[1].click(); }); await m.fill('.vf [name=mentor_name]', 'اسم كُتب');
  const r1 = await m.evaluate(() => document.querySelectorAll('.vf input[type=radio]:checked').length); await kill(m);
  m = await open(mu, cx); await go(m, 'visits'); await m.click('#vnew'); await m.waitForSelector('.vf'); await m.waitForTimeout(200);
  ok(await m.inputValue('.vf [name=mentor_name]') === 'اسم كُتب' && await m.evaluate(() => document.querySelectorAll('.vf input[type=radio]:checked').length) === r1 && r1 > 0, 'visit form comes back ' + r1);
  await m.click('.modal [data-x]'); await m.waitForTimeout(200); await m.click('[data-y]'); await m.waitForTimeout(200); ok(await drafts(m) === 0, '... and closing it on purpose drops it');
  // الدليل المضاف في التحضير
  await go(m, 'prep', 'new'); await m.fill('#pp-title', 'لقاء الصدق'); await m.click('#pp-evadd'); await m.fill('#pp-ev [name=er]', 'رواه مسلم'); await kill(m);
  m = await open(mu, cx); await go(m, 'prep', 'new'); ok(await m.inputValue('#pp-title') === 'لقاء الصدق' && await m.inputValue('#pp-ev [name=er]').catch(() => '') === 'رواه مسلم', 'preparation: title and the added evidence come back'); await m.click('.draft-n button');
  // معلّم الحلقة
  const cid = first('circle_sessions', () => 1), ad = await open(who('admin')), ax = ad.context(); await go(ad, 'zad_session', cid);
  await ad.evaluate(() => { const c = document.querySelectorAll('.zsc')[1]; c.querySelector('.zg:not(.on)').click(); const n = c.querySelector('[data-note]'); n.value = 'أحسن'; n.dispatchEvent(new Event('input', { bubbles: true })); });
  const gr = (p) => p.evaluate(() => [...document.querySelectorAll('.zsc')[1].querySelectorAll('.zg.on')].map(x => x.dataset.g + x.dataset.v).join() + document.querySelectorAll('.zsc')[1].querySelector('[data-note]').value), g0 = await gr(ad); await kill(ad);
  const a2 = await open(who('admin'), ax); await go(a2, 'zad_session', cid); ok(await gr(a2) === g0, 'recitation: grade and note come back ' + g0);
  // حساب آخر على الجهاز نفسه لا يرى ما كتبه غيره
  ok(await a2.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('mq_draft|')).every(k => k.includes(Murtaqa.state.myId))), 'a draft belongs to its account');
  // حصّة بلمسة
  await m.evaluate(async (g) => { for (const k of Object.keys(window.__store)) if (k.startsWith('sessions/') && window.__store[k].group_id === g && window.__store[k].date >= Murtaqa.daysAgo(3)) delete window.__store[k]; const d = window.__store['groups/' + g]; d.meeting_day = Murtaqa.dayOf(Murtaqa.today()); }, g);
  await m.evaluate(() => Murtaqa.loadRefs()); await go(m, 'hub'); await m.waitForSelector('[data-reg]'); await m.click('[data-reg]'); await m.waitForSelector('#att');
  const ns = await m.evaluate(async () => { const s = await Murtaqa.oneOf('sessions', Murtaqa.state.arg); return [s.date === Murtaqa.today(), !!s.month_label, s.session_no]; });
  ok(ns[0] && ns[1] && ns[2], 'home: one tap opens the session, numbered ' + ns); ok(/فُتحت حصّة/.test(await m.innerText('.toast')), '... and says which');
  const t = await m.evaluate(() => { const b = document.querySelector('.toast').getBoundingClientRect(); return b.top < 20 && b.left >= 0 && b.right <= innerWidth; }); ok(t, 'message at the top edge'); await m.click('.toast'); ok(!(await m.$('.toast')), '... gone at a touch');
  await m.evaluate(() => { Murtaqa.toast('أ'); Murtaqa.toast('ب'); }); ok(await m.$$eval('.toast', e => e.length) === 1, 'one message at a time');
  // الحقل اللازم
  const c = await open(who('club_manager')); await go(c, 'activities'); await c.click('#view button:has-text("نشاط جديد")'); await c.waitForSelector('.modal'); ok(await c.evaluate(() => getComputedStyle(document.querySelector('.modal [name=title]').closest('.field').querySelector('label'), '::after').content.includes('*')), 'required fields are marked');
  await c.click('.modal .foot button:not([data-x])'); await c.waitForTimeout(200); ok(await c.evaluate(() => document.activeElement.name === 'title'), '... and the missing one gets the cursor');
  ok(!errs.length, 'no page errors ' + errs.join()); console.log(bad ? 'FAILED ' + bad : 'ERRORS: none'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
