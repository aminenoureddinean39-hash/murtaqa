// الصفوف المتراصّة على الهاتف، والبحث في الحسابات، وما يُملأ وحده
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), st = {}; for (const x of JSON.parse(fs.readFileSync(ROOT + '/tools/demo/seed.json'))) st[x.p] = x.d;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { try { const f = path.join(ROOT, q.url.split('?')[0].replace(/^\/$/, '/index.html')), b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const first = (col, f) => Object.keys(st).find(k => k.startsWith(col + '/') && f(st[k]))?.split('/')[1];
(async () => {
  const br = await chromium.launch(), who = (r) => Object.keys(st).find(k => k.startsWith('access/') && st[k].role === r).slice(7);
  const open = async (uid, w = 390) => { const c = await br.newContext({ viewport: { width: w, height: 844 } }); await c.route(/^https:/, r => r.abort());
    await c.addInitScript(`(()=>{window.MQ_MEDIA_TRACK = true;sessionStorage.setItem('mq-intro','1');const store=window.__store=${JSON.stringify(st)};const snap=p=>{const d=store[p];return{exists:!!d,id:p.split('/')[1],data:()=>JSON.parse(JSON.stringify(d||{}))}};
      const db={doc:p=>({get:async()=>snap(p),set:async v=>{store[p]=JSON.parse(JSON.stringify(v))},update:async v=>{store[p]={...store[p],...v}},delete:async()=>{delete store[p]}}),collection:c=>({get:async()=>({docs:Object.keys(store).filter(k=>k.startsWith(c+'/')).map(snap)})})};
      window.claude={use:async n=>n==='db'?db:n==='user'?{me:async()=>({name:'مستخدم'}),isOwner:async()=>false,id:async()=>'${uid}'}:null}})()`);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)'); return p; };
  const go = async (p, v, a) => { await p.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a]); await p.waitForTimeout(400); };
  const H = (p) => p.evaluate(() => document.documentElement.scrollHeight), txt = (p, s = '#view') => p.innerText(s), rows = (p, s) => p.$$eval(s, e => e.filter(x => x.offsetParent).length);
  const a = await open(who('admin'));
  await go(a, 'members'); ok(await rows(a, '#list tbody tr') === 30 && /عرض المزيد/.test(await txt(a, '#list')), 'members: thirty at a time on a phone');
  const last = await a.evaluate(async () => { const m = await Murtaqa.api.get('/members'); return m.at(-1).full_name; });
  await a.fill('#q', last); ok(/./.test(last) && (await txt(a, '#list')).includes(last), '... and search covers those not shown');
  await go(a, 'members'); if (process.env.SHOT) await a.screenshot({ path: process.env.SHOT + '/mclub.png' }); ok(await a.evaluate(() => [...document.querySelectorAll('#list tbody tr')].every(r => Murtaqa.state.clubs.some(c => r.innerText.includes(c.name)))), 'members: each one shows his club');
  await go(a, 'access'); await a.$$eval('#acl .ac-sec', l => l.forEach(x => { x.open = true; })); await a.waitForTimeout(200); const n = await rows(a, '#acl .acr'); ok(n > 8 && (await H(a)) / n < 190, 'accounts: compact rows');
  await a.fill('#acq', 'رئيس النادي'); const n2 = await rows(a, '#acl .acr'); ok(n2 && n2 < n, `accounts: search narrows ${n} to ${n2}`);
  await a.fill('#acq', 'جابر المشرقي'); ok(await rows(a, '#acl .acr') === 1, '... down to one person');
  await go(a, 'roles'); ok((await H(a)) < 2200 && !(await a.isVisible('.role-sheet ul')), 'roles folded'); await a.click('.role-sheet .fh >> nth=0'); ok(await a.isVisible('.role-sheet ul >> nth=0'), '... a tap opens one');
  // لا يُقصّ شيء عن جانب الشاشة في الجداول المتراصّة
  const c = await open(who('club_manager')), club = st['access/' + who('club_manager')].club_id;
  for (const [p, v, x] of [[a, 'visits'], [a, 'rawahil'], [a, 'reports'], [a, 'settings'], [c, 'meetings'], [c, 'club_monthly'], [c, 'creports'], [c, 'tg']]) { await go(p, v, x);
    const r = await p.evaluate(() => { const t = document.querySelectorAll('.stack.tight'); return [t.length, [...document.querySelectorAll('.stack.tight td, .mr-screen')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.left < 0 || b.right > innerWidth + 1 || (e.matches('.mr-screen') && e.scrollWidth > e.clientWidth + 1)); }).length]; });
    ok(r[0] > 0 && !r[1], `${v}: compact, nothing cut off ${r}`); }
  await go(a, 'rawahil'); ok(/إضافة متكوّن/.test(await txt(a)) && !/إضافة المتكوّن/.test(await txt(a)), '«إضافة متكوّن» without the article');
  // النزول: ما يعرفه التطبيق يُملأ
  await go(a, 'visits'); await a.click('#vnew'); await a.waitForSelector('.vf');
  const G = await a.evaluate(async () => (await Murtaqa.api.get('/groups')).filter(g => g.meeting_day && g.staff.length)), f = (k) => a.inputValue(`.vf [name=${k}]`);
  await a.selectOption('.vf [name=group_id]', G[0].id); await a.waitForTimeout(300);
  ok(await f('day') === G[0].meeting_day && +(await f('enrolled')) === G[0].members_count && G[0].staff.some(s => s.name) && (await f('mentor_name')).length > 2, 'visit: day, mentor and number filled from the group');
  await a.fill('.vf [name=enrolled]', '99'); await a.selectOption('.vf [name=group_id]', G[1].id); await a.waitForTimeout(300);
  ok(await f('enrolled') === '99' && await f('day') === G[1].meeting_day, '... follows the group, and leaves what was typed');
  ok(await a.evaluate(() => [...document.querySelectorAll('.vf [name=day] option')].some(o => o.value === 'الاثنين')), 'one spelling of Monday');
  // التقييم
  await c.evaluate(() => { for (const k of Object.keys(__store)) if (k.startsWith('club_evals/')) delete __store[k]; });
  await go(c, 'ceval'); const S = () => c.$$eval('#ceform [data-fold]', e => e.map(x => !x.classList.contains('shut')));
  ok((await S()).join() === 'true,false,false,false,false,false,false', 'evaluation: the first area open'); await c.selectOption('#ceform select >> nth=0', 'جيّد');
  await c.click('#ceform .fh >> nth=0'); ok(/جيّد · بلا تعليل/.test(await txt(c, '#ceform [data-fold] >> nth=0')), '... folded, it shows the rating');
  await c.click('[data-ceup]'); await c.waitForTimeout(300); ok((await S())[1], 'sending up opens the first area without a rating');
  await c.click('[data-cesave]'); await c.waitForTimeout(500); ok((await c.evaluate(() => Object.keys(__store).filter(k => k.startsWith('club_evals/')).map(k => Object.values(__store[k].self).filter(Boolean).join()).join())) === 'جيّد', 'folded areas are saved');
  // نشاط معتمد مضى يومه
  const act = first('activities', x => x.club_id === club && x.status === 'معتمد');
  await c.evaluate(([id, d]) => { Object.assign(__store['activities/' + id], { start: d, end: d }); }, [act, day(-5)]);
  await go(c, 'activities'); const L = await c.$$eval(`[data-aopen="${act}"]`, e => e.map(x => x.innerText)); ok(L.length === 2 && L.every(t => /انقضى موعده/.test(t)), 'an approved activity whose day passed reads the same in both lists');
  // الاجتماع
  const mid = first('meetings', m => m.club_id === club && m.status === 'منعقد'); await c.evaluate((id) => { __store['meetings/' + id].att = {}; }, mid); await go(c, 'meeting', mid);
  ok(await c.evaluate(() => document.querySelector('[data-allp]').getBoundingClientRect().top < document.querySelector('.m-att').getBoundingClientRect().top), '«الكلّ حاضر» above the list');
  await c.click('[data-allp]'); ok(await c.$$eval('[name=att]', e => e.every(x => x.value === 'حاضر')), '... marks all');
  await c.click('.m-inv summary'); await c.fill('#f_invname', 'ضيف'); await c.click('[data-invadd]'); await c.waitForTimeout(500); ok(await c.isVisible('#f_invname'), 'adding a guest: the box stays open for the next');
  // مربٍّ له فوج واحد
  const m = await open(who('mentor')); await go(m, 'prep', 'new'); ok(await m.inputValue('#pp-grp') === st['access/' + who('mentor')].group_ids[0], 'preparation: his only group is chosen');
  { const lv = await m.inputValue('#pp-aud'), T = { 'بنيان': 45, 'رواسي': 60, 'رسوخ': 90 }, sp = () => m.textContent('#pp-split');
    ok(T[lv] && await m.inputValue('#pp-dur') === T[lv] + ' دقيقة', 'preparation: level and length follow the group: ' + lv);
    const n = ((await sp()).match(/(\d+) د/g) || []).map(x => parseInt(x)); ok(n.length === 5 && n.reduce((a, b) => a + b) === T[lv], 'preparation: the five parts add up to the length: ' + n);
    if (process.env.SHOT) await (await m.$('#ppf .card')).screenshot({ path: process.env.SHOT + '/prep.png' });
    await m.fill('#pp-dur', '30 دقيقة'); ok(!(await sp()), 'preparation: another length shows no split'); }
  await go(m, 'groups'); ok(!(await m.$('[data-lv]')), 'one group: no level filter');
  // الشاشة الواسعة كما كانت
  const d = await open(who('admin'), 1280); await go(d, 'roles'); ok(await d.isVisible('.role-sheet ul >> nth=3'), '... and nothing folded');
  ok(!errs.length, 'no page errors ' + errs.join()); console.log(bad ? 'FAILED ' + bad : 'ERRORS: none'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
