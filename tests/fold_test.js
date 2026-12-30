// الطيّ على الهاتف: جلسة التسميع، والمحضر، وبطاقة النشاط. يُحفظ ما في المطويّ، ويُفتح ما فيه خطأ، ولا يُطوى شيء على الشاشة الواسعة
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), st = {}; for (const x of JSON.parse(fs.readFileSync(ROOT + '/tools/demo/seed.json'))) st[x.p] = x.d;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { try { const f = path.join(ROOT, q.url.split('?')[0].replace(/^\/$/, '/index.html')), b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const first = (col, f) => Object.keys(st).find(k => k.startsWith(col + '/') && f(st[k]))?.split('/')[1];
(async () => {
  const br = await chromium.launch(), uid = Object.keys(st).find(k => k.startsWith('access/') && st[k].role === 'club_manager').slice(7), club = st['access/' + uid].club_id;
  const open = async (w) => { const c = await br.newContext({ viewport: { width: w, height: 844 } }); await c.route(/^https:/, r => r.abort());
    await c.addInitScript(`(()=>{sessionStorage.setItem('mq-intro','1');const store=window.__store=${JSON.stringify(st)};const snap=p=>{const d=store[p];return{exists:!!d,id:p.split('/')[1],data:()=>JSON.parse(JSON.stringify(d||{}))}};
      const db={doc:p=>({get:async()=>snap(p),set:async v=>{store[p]=JSON.parse(JSON.stringify(v))},update:async v=>{store[p]={...store[p],...v}},delete:async()=>{delete store[p]}}),collection:c=>({get:async()=>({docs:Object.keys(store).filter(k=>k.startsWith(c+'/')).map(snap)})})};
      window.claude={use:async n=>n==='db'?db:n==='user'?{me:async()=>({name:'مستخدم'}),isOwner:async()=>false,id:async()=>'${uid}'}:null}})()`);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)'); return p; };
  const go = async (p, v, a) => { await p.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a]); await p.waitForTimeout(400); };
  const shut = (p, s) => p.$$eval(s, e => e.map(x => x.classList.contains('shut')));
  const p = await open(390);
  // جلسة التسميع
  const circle = first('circles', c => c.club_id === club), kids = Object.keys(st).filter(k => k.startsWith('students/') && st[k].circle_id === circle).length;
  const sid = await p.evaluate(async (c) => { for (let i = 0; i < 40; i++) { const d = Murtaqa.daysAgo(i); if (!(await Murtaqa.rowsOf('circle_sessions')).some(x => x.circle_id === c && x.date === d)) return (await Murtaqa.api.post('/circle_sessions', { circle_id: c, date: d })).id; } }, circle);
  await go(p, 'zad_session', sid);
  let s = await shut(p, '.zsc'); ok(kids > 3 && s.length === kids && s.every(Boolean) && (await p.$$('.zq')).length > 0, 'new session: all folded, one tap records each'); await p.click('.zsc:nth-child(1) .fh-b');
  const N = (i) => `.zsc:nth-child(${i}) `;
  await p.click(N(1) + 'label >> nth=0'); await p.selectOption(N(1) + '[data-r=hifz] [data-s1]', '78'); await p.fill(N(1) + '[data-r=hifz] [data-a1]', '1'); await p.fill(N(1) + '[data-r=hifz] [data-a2]', '5'); await p.click(N(1) + '.zg >> nth=0');
  await p.click(N(1) + '[data-next]'); s = await shut(p, '.zsc');
  ok(s[0] && !s[1] && /الحفظ: النب. 1 إلى 5/.test(await p.innerText(N(1))), '«next» folds the recorded one with its summary and opens the following');
  await p.click(N(2) + 'label >> nth=3'); s = await shut(p, '.zsc'); ok(s[1] && !s[2], 'absent: moves on by itself');
  await p.click(N(4) + 'label >> nth=0'); s = await shut(p, '.zsc'); ok(!s[2] && s[3], 'marking attendance on a folded card does not open it');
  await p.click(N(1) + '.fh-b'); s = await shut(p, '.zsc'); ok(!s[0] && s[2], 'tapping opens one at a time');
  await p.fill(N(1) + '[data-r=hifz] [data-a2]', ''); await p.click(N(3) + '.fh-b'); await p.click('#save'); await p.waitForTimeout(300);
  s = await shut(p, '.zsc'); ok(!s[0], 'a mistake in a folded card opens it'); await p.fill(N(1) + '[data-r=hifz] [data-a2]', '5'); await p.click('#save'); await p.waitForTimeout(500);
  const rec = await p.evaluate((id) => JSON.stringify(__store['circle_sessions/' + id]), sid); ok(/\[78,1,78,5\]/.test(rec) && /غائب/.test(rec), 'folded cards are saved');
  // المحضر
  const mid = first('meetings', m => m.club_id === club && m.status === 'منعقد' && (m.agenda || []).length > 2); await go(p, 'meeting', mid);
  ok((await shut(p, '[data-ag]')).every(Boolean) && !(await p.isVisible('[name=ag_n] >> nth=0')), 'meeting: agenda shows titles only');
  await p.click('[data-ag] .fh-b >> nth=1'); await p.fill('[data-ag]:nth-child(2) [name=ag_n]', 'دار نقاش'); await p.fill('[data-ag]:nth-child(2) [name=ag_m]', '-3'); await p.click('[data-ag]:nth-child(2) .fh-b');
  ok(/كُتب ما دار/.test(await p.innerText('[data-ag]:nth-child(2)')), '... with a mark once written'); await p.click('[data-msave]'); await p.waitForTimeout(300);
  ok(!(await shut(p, '[data-ag]'))[1], 'a wrong duration opens its item'); await p.fill('[data-ag]:nth-child(2) [name=ag_m]', '10'); await p.click('[data-agadd]'); await p.waitForTimeout(500);
  s = await shut(p, '[data-ag]'); ok(!s.at(-1) && !s[1] && s[0], 'a new item comes open, and what was open stays');
  ok((await p.evaluate((id) => __store['meetings/' + id].agenda, mid))[1].notes === 'دار نقاش', 'notes saved');
  // بطاقة النشاط
  const aid = first('activities', a => a.club_id === club && a.project === 'awtad' && a.status === 'معتمد'); await go(p, 'activity', aid);
  s = await shut(p, '.a-sec'); ok(s.length > 8 && s.filter(x => !x).length <= 1, 'activity: at most one section open'); const h = await p.evaluate(() => document.documentElement.scrollHeight); ok(h < 3400, 'activity card height ' + h);
  const T = '[data-fold="التجمّع والنقل والأمتعة"]'; await p.click(T + ' .fh h2'); await p.fill('[name=gather_time]', '25:70'); await p.click(T + ' .fh-b'); ok(/عُدّل ولم يُحفظ/.test(await p.innerText(T)), 'folded with unsaved edits: said so');
  await p.click('[data-asave]'); await p.waitForTimeout(300); ok(!(await shut(p, T))[0], 'a wrong time opens its section'); await p.fill('[name=gather_time]', '7:30'); await p.click('[data-asave]'); await p.waitForTimeout(500);
  ok((await p.evaluate((id) => __store['activities/' + id].gather_time, aid)) === '07:30' && !(await shut(p, T))[0], 'saved, and the section stays open');
  await p.reload(); await p.waitForSelector('#app:not(.hidden)');
  await p.evaluate((id) => { const a = __store['activities/' + id], k = a.participants.filter(x => x.state === 'مؤكَّد').map(x => x.k); a.roll = { out: { [k[0]]: 1, [k[1]]: 1 }, back: { [k[0]]: 1 } }; }, aid);
  await go(p, 'activity', aid); ok(!(await shut(p, '.a-roll'))[0], 'someone not back yet: the roll is never folded');
  // الشاشة الواسعة
  const d = await open(1280); await go(d, 'activity', aid); ok(await d.isVisible('[name=gather_time]') && !(await d.isVisible('.fh-b >> nth=0')), 'wide screen: nothing folded');
  await d.click('.a-sec .fh h2 >> nth=1'); ok(await d.isVisible('[name=gather_time]'), '... and headings do nothing');
  ok(!errs.length, 'no page errors ' + errs.join()); console.log(bad ? 'FAILED ' + bad : 'ERRORS: none'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
