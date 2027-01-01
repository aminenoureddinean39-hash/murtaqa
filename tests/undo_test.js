// التراجع عن الحذف، واليوم الأوّل في منظومة فارغة، والهاتف ذو الخطّ المكبّر
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), st = {}; for (const x of JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/demo/seed.json')))) st[x.p] = x.d;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; try { const b = fs.readFileSync(path.join(ROOT, u === '/' ? 'index.html' : u)); r.writeHead(200, { 'content-type': MT[path.extname(u) || '.html'] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const by = (r) => Object.keys(st).find(k => k.startsWith('access/') && st[k].role === r).slice(7), first = (c, f = () => 1) => Object.keys(st).find(k => k.startsWith(c + '/') && f(st[k])).split('/')[1];
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
async function open(br, id, { w = 390, empty } = {}) {
  const c = await br.newContext({ viewport: { width: w, height: 844 }, hasTouch: true }); await c.route(/^https:/, r => r.abort());
  const s = JSON.parse(JSON.stringify(st)); if (empty) for (const k of Object.keys(s)) if (!['access', 'config', 'office_cfg', 'clubs', 'groups', 'circles', 'centers', 'staff'].includes(k.split('/')[0])) delete s[k];
  await c.addInitScript(`(()=>{sessionStorage.setItem('mq-intro','1');const S=window.__s=${JSON.stringify(s)};const J=x=>JSON.parse(JSON.stringify(x)),snap=p=>({exists:!!S[p],id:p.split('/')[1],data:()=>J(S[p]||{})});
    const db={doc:p=>({get:async()=>snap(p),set:async v=>{S[p]=J(v)},update:async v=>{S[p]={...S[p],...J(v)}},delete:async()=>{Reflect.deleteProperty(S,p)}}),collection:c=>({get:async()=>({docs:Object.keys(S).filter(k=>k.startsWith(c+'/')).map(snap)})})};
    window.claude={use:async n=>n==='db'?db:n==='user'?{me:async()=>({name:'مستخدم'}),isOwner:async()=>false,id:async()=>'${id}'}:null}})()`);
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)');
  p.at = async (v, a) => { await p.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a || null]); await p.waitForTimeout(350); }; p.doc = (k) => p.evaluate(k => JSON.stringify(window.__s[k] || null), k); p.yes = async () => { await p.waitForTimeout(150); await p.click('.modal-bg [data-y], .modal-bg .btn-danger, .modal-bg button:has-text("نعم")'); await p.waitForTimeout(400); }; return p; }
(async () => {
  const br = await chromium.launch(), g = st['access/' + by('mentor')].group_ids[0];
  const round = async (p, k, del, name) => { const was = await p.doc(k); await del(); ok(await p.doc(k) === 'null', name + ': removed'); const b = await p.$('.toast button'); ok(!!b, name + ': undo offered'); if (!b) return; await b.click(); await p.waitForTimeout(500); ok(await p.doc(k) === was, name + ': back exactly as it was'); };
  await Promise.all([async () => {
    const p = await open(br, by('mentor')), sid = first('sessions', x => x.group_id === g); await p.at('session', sid);
    await round(p, 'sessions/' + sid, async () => { await p.click('#del'); await p.yes(); }, 'session'); ok(await p.evaluate(() => Murtaqa.state.view + Murtaqa.state.arg) === 'session' + sid, 'and its page opens again');
  }, async () => {
    const p = await open(br, by('club_manager')), club = st['access/' + by('club_manager')].club_id, mt = Object.keys(st).find(k => k.startsWith('groups/') && st[k].club_id === club).slice(7);
    await p.evaluate(([g]) => { window.__s['members/zz'] = { full_name: 'طالب للحذف', group_id: g, status: 'نشط', code: 'MR-ZZZZ', phone: '0550000000' }; }, [mt]); await p.at('hub');
    const was = await p.doc('members/zz'); await p.evaluate(() => Murtaqa.removeDoc('members', 'zz', () => Murtaqa.api.del('/members/zz'), 'حُذف المتربّي')); ok(await p.doc('members/zz') === 'null', 'member removed'); await p.click('.toast button'); await p.waitForTimeout(400); ok(await p.doc('members/zz') === was, 'member back, phone included');
    await p.at('visits'); const vis = await p.evaluate(() => Object.keys(window.__s).find(k => k.startsWith('visits/'))); ok(!!vis, 'visits exist');
  }, async () => {
    const p = await open(br, by('club_followup')); const m = await p.evaluate(() => { const c = Murtaqa.state.user.club_id, g = Murtaqa.state.groups.find(x => x.club_id === c); window.__s['members/zz'] = { full_name: 'س', group_id: g.id, status: 'نشط', code: 'MR-ZZZZ' }; return 1; });
    await p.evaluate(() => Murtaqa.removeDoc('members', 'zz', async () => { Reflect.deleteProperty(window.__s, 'members/zz'); }, 'حُذف')); ok(m && !(await p.$('.toast button')), 'who cannot see the phone is not offered an undo that would lose it');
  }, async () => {
    const p = await open(br, by('mentor'), { empty: true }); await p.waitForTimeout(500); ok(/فوجك بلا متربّين بعد/.test(await p.innerText('#view')) && !await p.$('[data-reg]'), 'empty group: home says add members first'); await p.click('.next-b [data-tg=group]'); await p.waitForTimeout(400);
    await p.click('#add-first'); await p.fill('.modal [name=full_name]', 'متربٍّ أوّل'); await p.click('.modal .foot button'); await p.waitForTimeout(500); ok(/متربٍّ أوّل/.test(await p.innerText('#pane')), 'mentor: adds the first member of his own group');
  }, async () => {
    const p = await open(br, by('club_manager'), { empty: true }); await p.waitForTimeout(600); const t = await p.innerText('#view'); ok(/بلا متربّين بعد: 4 أفواج/.test(t) && /لا فوج تأخّر/.test(t), 'manager, first day: groups without members, not late ones'); await p.at('group', g); const b = await p.$('#add-first'), r = await b?.boundingBox(); ok(r && r.x >= 0 && r.x + r.width <= 390, 'the add button is in view'); await b.click(); ok(await p.isVisible('.modal [name=full_name]'), 'and opens the form');
  }, async () => {
    const p = await open(br, by('club_manager'), { w: 360 }); await p.at('group', g); const r = await (await p.$('#add-member')).boundingBox(); ok(r.x >= 0 && r.x + r.width <= 360, 'phone: "add" is on the screen, not past its edge'); ok(await p.$$eval('.tabs2 button', l => l.length > 3 && l.every(b => { const q = b.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth; })), 'phone: every tab is on the screen');
    await p.click('[data-tab=staff]'); await p.waitForTimeout(300); const s = await (await p.$('.tabs2 .on')).boundingBox(); ok(s.x >= -2 && s.x + s.width <= 362, 'the open tab is in view');
    await p.addStyleTag({ content: 'html{font-size:135%!important}' }); await p.at('hub'); await p.waitForTimeout(400); const cut = await p.$$eval('.doors button', bs => bs.filter(b => { const t = b.textContent.trim().split(/\s+/), w = document.createRange(); w.selectNodeContents(b); return new Set([...w.getClientRects()].filter(r => r.height > 8).map(r => Math.round(r.top / 20))).size > t.length + 1 || b.scrollWidth > b.clientWidth + 2; }).length); ok(!cut, 'large text: no shortcut word is cut');
    await p.screenshot({ path: path.join(__dirname, 'out/undo_big.png'), fullPage: true });
  }].map(f => f()));
  ok(!errs.length, 'no page errors ' + errs.join()); console.log(bad ? 'FAILED ' + bad : 'ERRORS: none'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
