// كلّ بند في «مهامّي» يُفتح لصاحبه: لا يُذكَّر أحد بعملٍ ثمّ يقال له «خارج نطاق صلاحيتك»
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), st = {}; for (const x of JSON.parse(fs.readFileSync(ROOT + '/tools/demo/seed.json'))) st[x.p] = x.d;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { try { const f = path.join(ROOT, q.url.split('?')[0].replace(/^\/$/, '/index.html')), b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
let bad = 0; const errs = [], ok = (c, t) => { if (!c) { bad++; console.log('FAIL ' + t); } };
const club = Object.values(st).find(d => (d.roles || [d.role])[0] === 'club_manager').club_id, gs = Object.keys(st).filter(k => k.startsWith('groups/') && st[k].club_id === club).map(k => k.slice(7));
st['sab_places/p1'] = { club_id: club, name: 'مدرسة الاختبار', kind: 'مدرسة' };
for (const [id, d] of [['a', '2026-12-18'], ['b', '2026-12-22'], ['c', '2027-02-05']]) st['sab_visits/' + id] = { club_id: club, place_id: 'p1', date: d, who: 'راحلة' };
st['centers/z1'] = { club_id: club, season: 'مركز الشتاء', kind: 'شتوي', start: '2026-12-18', end: '2026-12-26', level: 'بنيان' };
// كلّ صفة وحدها، ثمّ أزواج شائعة
const known = new Set(Object.values(st).flatMap(d => d.roles || (d.role && d.status ? [d.role] : [])));
const sets = [...known].filter(r => r !== 'raheel').map(r => [r]).concat([['quran_head'], ['quran_head', 'circle_teacher'], ['mentor', 'quran_head'], ['duty', 'quran_head'], ['sabili_lead', 'secretary'], ['sabili_lead', 'circle_teacher'], ['mentor', 'sabili_lead']]);
(async () => {
  const br = await chromium.launch(); let n = 0;
  const one = async ([roles, day]) => {
    const like = Object.values(st).find(d => d.status && (d.roles || [d.role]).includes(roles[0])), uid = 'u-reach', store = { ...st, ['access/' + uid]: { name: 'مستخدم', role: roles[0], roles, status: 'active', club_id: like?.club_id === undefined ? club : like.club_id && club, group_ids: roles.includes('mentor') || roles.includes('assistant') ? gs.slice(0, 2) : [], ...(roles.length > 1 ? {} : like?.modules ? { modules: like.modules } : {}) } };
    const c = await br.newContext({ viewport: { width: 390, height: 844 } }); await c.route(/^https:/, r => r.abort());
    await c.addInitScript(`(()=>{sessionStorage.setItem('mq-intro','1');const store=${JSON.stringify(store)};const snap=p=>{const d=store[p];return{exists:!!d,id:p.split('/')[1],data:()=>JSON.parse(JSON.stringify(d||{}))}};
      const db={doc:p=>({get:async()=>snap(p),set:async v=>{store[p]=JSON.parse(JSON.stringify(v))},update:async v=>{store[p]={...store[p],...v}},delete:async()=>{delete store[p]}}),collection:c=>({get:async()=>({docs:Object.keys(store).filter(k=>k.startsWith(c+'/')).map(snap)})})};
      window.claude={use:async n=>n==='db'?db:n==='user'?{me:async()=>({name:'مستخدم'}),isOwner:async()=>false,id:async()=>'${uid}'}:null}})()`);
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(roles + ' ' + e.message)); await p.clock.setFixedTime(new Date(day + 'T12:00:00+01:00')); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)');
    await p.evaluate(() => { window.__t = []; const o = new MutationObserver(l => { for (const m of l) for (const x of m.addedNodes) if (/خارج نطاق صلاحيتك/.test(x.textContent)) window.__t.push(1); }); o.observe(document.body, { childList: true, subtree: true }); });
    const list = async () => { const x = await p.$('.modal .x, .modal [aria-label="إغلاق"]'); if (x) { await x.click(); await p.waitForTimeout(150); } await p.evaluate(() => Murtaqa.go('inbox')); await p.waitForFunction(() => /مهامّي/.test(document.querySelector('#view h1')?.textContent || '')); await p.waitForTimeout(120); await p.evaluate(() => { const d = document.querySelector('#ib-old'); if (d) d.open = true; }); return p.$$eval('.inbox-i', l => l.map(x => x.innerText.split('\n')[0])); };
    const l = await list(), seen = new Set();
    for (let i = 0; i < l.length; i++) { const k = l[i].replace(/[«"].*|\d+/g, '').slice(0, 26); if (seen.has(k)) continue; seen.add(k); n++; await list(); await p.evaluate(() => { window.__t = []; }); await p.click(`.inbox-i >> nth=${i}`); await p.waitForTimeout(150);
      ok(!(await p.evaluate(() => window.__t.length)), `${roles.join('+')} · ${day}: «${l[i]}» لا تُفتح له`); }
    if (roles.join() === 'sabili_lead' && day === '2026-12-20') { if (![...seen].some(x => /سجّل ما كان/.test(x))) ok(false, 'مسؤول هذه سبيلي يُذكَّر بخلاصة الزيارة: ' + l.join('|')); else { const i = (await list()).findIndex(x => /سجّل ما كان/.test(x)); await p.click(`.inbox-i >> nth=${i}`); await p.waitForSelector('[data-st]'); } }
    await c.close();
  };
  const jobs = sets.flatMap(r => ['2026-12-20', '2027-01-31'].map(d => [r, d])); await Promise.all([0, 1, 2].map(async () => { while (jobs.length) { const j = jobs.shift(); try { await one(j); } catch (e) { ok(false, j + ' ' + e.message.split('\n')[0]); } } }));
  ok(n > 30, 'عدد البنود المفتوحة قليل: ' + n); ok(!errs.length, 'أخطاء: ' + errs.join(' | ')); console.log(sets.length + ' صفة، ' + n + ' بندًا فُتح'); console.log(bad ? 'FAILED ' + bad : 'ALL PASS'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
