// الترابط بين المشاريع: أثر المتربّي في سائرها على بطاقته، وما للنادي منها في تقييمه الفصليّ
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), st = {}; for (const x of JSON.parse(fs.readFileSync(ROOT + '/tools/demo/seed.json'))) st[x.p] = x.d;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { try { const f = path.join(ROOT, q.url.split('?')[0].replace(/^\/$/, '/index.html')), b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const NOW = '2026-12-20', cols = (c) => Object.keys(st).filter(k => k.startsWith(c + '/')).map(k => ({ id: k.split('/')[1], ...st[k] }));
(async () => {
  for (const c of ['campers', 'centers', 'nour_meets', 'sab_visits', 'living', 'activities']) for (const x of cols(c)) delete st[c + '/' + x.id];
  const club = Object.values(st).find(d => (d.roles || [d.role])[0] === 'club_manager').club_id, gs = cols('groups').filter(g => g.club_id === club), ms = cols('members').filter(m => gs.some(g => g.id === m.group_id)), m = ms[0], twin = ms[1];
  const other = cols('clubs').find(c => c.id !== club).id;
  st['centers/z1'] = { club_id: club, season: 'مركز الشتاء', kind: 'شتوي', start: '2026-12-10', end: '2026-12-15', level: m.level }; st['centers/z2'] = { ...st['centers/z1'], club_id: other, season: 'مركز آخر' };
  st['campers/k1'] = { center_id: 'z1', member_id: m.id, full_name: m.full_name, club_id: club, work: { k: 'speech', t: 'كلمة في الصدق', done: true } }; st['campers/k2'] = { center_id: 'z2', full_name: 'غريب', club_id: other };
  ['حاضر', 'غائب', 'متأخر'].forEach((s, i) => { st['nour_meets/n' + i] = { center_id: 'z1', club_id: club, date: '2026-12-1' + i, rows: { k1: { state: s } } }; });
  st['activities/a1'] = { club_id: club, project: 'awtad', kind: 'رحلة', title: 'رحلة الشاطئ', start: '2026-11-07', status: 'منفّذ', participants: [{ k: 'p', pid: m.id, name: m.full_name, state: 'مؤكَّد' }] };
  st['activities/a2'] = { club_id: club, project: 'awtad', kind: 'رحلة', title: 'رحلة لم يحضرها', start: '2026-11-14', status: 'منفّذ', participants: [{ k: 'p', pid: m.id, name: m.full_name, state: 'معتذر' }] };
  [['v1', m.full_name, [], 'تمّت', club], ['v2', twin.full_name, [m.full_name], 'تمّت', club], ['v3', m.full_name, [], undefined, club], ['v4', m.full_name, [], 'تمّت', other]].forEach(([id, who, w, state, c]) => { st['sab_visits/' + id] = { club_id: c, place_id: 'x', date: '2026-12-05', who, with: w, state, n: 30 }; });
  st['living/l1'] = { group_id: m.group_id, club_id: club, date: '2026-12-08', kind: 'زيارة', who: [m.id] };
  const br = await chromium.launch(), who = (r) => Object.keys(st).find(k => k.startsWith('access/') && (st[k].roles || [st[k].role])[0] === r && (r !== 'club_manager' || st[k].club_id === club)).slice(7);
  const open = async (uid) => { const c = await br.newContext({ viewport: { width: 390, height: 844 } }); await c.route(/^https:/, r => r.abort());
    await c.addInitScript(`(()=>{sessionStorage.setItem('mq-intro','1');const store=${JSON.stringify(st)};const snap=p=>{const d=store[p];return{exists:!!d,id:p.split('/')[1],data:()=>JSON.parse(JSON.stringify(d||{}))}};
      const db={doc:p=>({get:async()=>snap(p),set:async v=>{store[p]=JSON.parse(JSON.stringify(v))},update:async v=>{store[p]={...store[p],...v}},delete:async()=>{delete store[p]}}),collection:c=>({get:async()=>({docs:Object.keys(store).filter(k=>k.startsWith(c+'/')).map(snap)})})};
      window.claude={use:async n=>n==='db'?db:n==='user'?{me:async()=>({name:'مستخدم'}),isOwner:async()=>false,id:async()=>'${uid}'}:null}})()`);
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(e.message)); await p.clock.setFixedTime(new Date(NOW + 'T12:00:00+01:00')); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)'); return p; };
  const go = async (p, v, a) => { await p.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a]); await p.waitForTimeout(500); };
  const card = async (p, id) => { await go(p, 'members'); await p.fill('#q', ms.find(x => x.id === id).full_name); await p.waitForTimeout(400); await p.click(`[data-view="${id}"]`); await p.waitForSelector('.modal .foot'); await p.waitForTimeout(500); return p.$eval('#mp-across', e => e.textContent); };
  const p = await open(who('admin')), t = await card(p, m.id);
  ok(/مركز النور: مركز الشتاء، حضر 2 من 3، وصنع: كلمة في الصدق/.test(t), 'المركز بحضوره وعمله: ' + t);
  ok(/رحلة الشاطئ/.test(t) && !/لم يحضرها/.test(t), 'والرحلة التي شارك فيها وحدها');
  ok(/قدّم في زيارة واحدة، ورافق في زيارة واحدة/.test(t), 'والزيارات التي تمّت في ناديه وحدها'); ok(/معايشة: مرّة واحدة/.test(t), 'والمعايشة');
  if (process.env.SHOT) await (await p.$('.modal')).screenshot({ path: process.env.SHOT + '/links-card.png' });
  const h = await open(who('club_manager')); await go(h, 'ceval'); const f = await h.textContent('#view');
  ok(/زيارات هذه سبيلي: 2/.test(f) && /من حضروها: 60/.test(f) && /مراكز النور: 1/.test(f) && /متربّوها: 1/.test(f) && /المعايشات: 1/.test(f), 'تقييم النادي يرى المشاريع، ومشاريع ناديه وحده');
  if (process.env.SHOT) await h.screenshot({ path: process.env.SHOT + '/links-ceval.png', fullPage: true });
  // سَميّان في النادي: لا تُنسب الزيارة إلى أحدهما
  st['members/' + twin.id].full_name = m.full_name; const q = await open(who('admin')); await go(q, 'members'); await q.fill('#q', m.full_name); await q.waitForTimeout(400); await q.click(`[data-view="${m.id}"]`); await q.waitForSelector('.modal .foot'); await q.waitForTimeout(500); ok(!/هذه سبيلي/.test(await q.$eval('#mp-across', e => e.textContent)), 'والسَميّان لا يُنسب إلى أحدهما');
  ok(!errs.length, 'بلا أخطاء ' + errs.join()); console.log(bad ? 'FAILED ' + bad : 'ALL PASS'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack.slice(0, 600)); process.exit(1); });
