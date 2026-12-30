// الإعلام (notes/media.md): قسم عمليّ دون متابعة دقيقة؛ فإن أُوقف كلّه لم يبق له أثر في صفحة ولا صفة، وبياناته باقية
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), st = {}; for (const x of JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/demo/seed.json')))) st[x.p] = x.d;
const MT = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; try { const b = fs.readFileSync(path.join(ROOT, u === '/' ? 'index.html' : u)); r.writeHead(200, { 'content-type': MT[path.extname(u) || '.html'] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const by = (r) => Object.keys(st).find(k => k.startsWith('access/') && st[k].role === r).slice(7), first = (c, f = () => 1) => Object.keys(st).find(k => k.startsWith(c + '/') && f(st[k])).split('/')[1];
let bad = 0; const errs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
async function open(br, id, { w = 390, empty, on } = {}) {
  const c = await br.newContext({ viewport: { width: w, height: 844 }, hasTouch: true }); await c.route(/^https:/, r => r.abort());
  const s = JSON.parse(JSON.stringify(st)); if (empty) for (const k of Object.keys(s)) if (!['access', 'config', 'office_cfg', 'clubs', 'groups', 'circles', 'centers', 'staff'].includes(k.split('/')[0])) delete s[k];
  await c.addInitScript(`(()=>{sessionStorage.setItem('mq-intro','1');${on ? '' : 'window.MQ_MEDIA=false;'}const S=window.__s=${JSON.stringify(s)};const J=x=>JSON.parse(JSON.stringify(x)),snap=p=>({exists:!!S[p],id:p.split('/')[1],data:()=>J(S[p]||{})});
    const db={doc:p=>({get:async()=>snap(p),set:async v=>{S[p]=J(v)},update:async v=>{S[p]={...S[p],...J(v)}},delete:async()=>{Reflect.deleteProperty(S,p)}}),collection:c=>({get:async()=>({docs:Object.keys(S).filter(k=>k.startsWith(c+'/')).map(snap)})})};
    window.claude={use:async n=>n==='db'?db:n==='user'?{me:async()=>({name:'مستخدم'}),isOwner:async()=>false,id:async()=>'${id}'}:null}})()`);
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://localhost:' + srv.address().port); await p.waitForSelector('#app:not(.hidden)');
  p.at = async (v, a) => { await p.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a || null]); await p.waitForTimeout(300); }; return p; }
// الكلمة بوصفها عملًا في المنظومة؛ أمّا «إعلام الأولياء» (إخبارهم) فليس منها، وما كتبه الناس في محاضرهم يبقى
const RX = /مسؤول الإعلام|الإعلامي|إلى الإعلام|سجلّ الإعلام|تلغرام|(^|[\s،(«])الإعلام([\s،)».]|$)/m;
(async () => {
  const br = await chromium.launch(), roles = ['admin', 'followup', 'club_manager', 'club_followup', 'activities', 'sabili_lead', 'secretary', 'mentor'].filter(r => Object.keys(st).some(k => k.startsWith('access/') && st[k].role === r));
  const club = st['access/' + by('club_manager')].club_id, act = first('activities', x => x.club_id === club), T = Object.keys(st).filter(k => /^(tg_posts|media)\//.test(k)).length;
  st['guide/club'] = { title: 'الدليل', sections: [{ id: 's1', title: 'المهامّ', parts: [{ id: 'a', title: 'مسؤول الإعلام', post: 'media', items: ['خطّة'] }, { id: 'b', title: 'التقارير', items: ['التقرير الإعلامي: المنشورات.', 'التقرير الإداري: المراسلات.'] }] }] };
  const o = club, m = first('office_reports', x => x.post === 'media' && x.club_id === club).split('_')[1];
  st['office_reports/' + first('office_reports', x => x.post === 'media')].status = 'مرفوع';
  await Promise.all(roles.map(async (r) => {
    const p = await open(br, by(r)), hits = []; const views = await p.evaluate(() => Murtaqa.allowedViews().filter(v => !['session', 'group', 'member', 'monthly', 'parents', 'club_monthly', 'ready', 'cell_report', 'visit', 'meeting', 'lesson', 'prep', 'rowdoc', 'zad_session', 'zad_student', 'creport', 'activity'].includes(v)));
    ok(!views.includes('tg'), r + ': no media page');
    for (const [v, a] of [...views.map(v => [v]), ...(views.includes('activities') ? [['activity', act]] : []), ...(views.includes('creports') ? [['creport', `${o}|${m}|general`], ['creport', `${o}|${m}|media`]] : [])]) {
      if (v === 'meetings') continue;
      await p.at(v, a); const t = await p.evaluate(() => document.querySelector('#view, main')?.textContent + '\n' + (document.querySelector('nav')?.textContent || '')), x = t.match(RX); if (x) hits.push(v + ': ' + t.slice(Math.max(0, x.index - 40), x.index + 40).replace(/\s+/g, ' ')); }
    ok(!hits.length, r + ': no trace in ' + views.length + ' pages ' + hits.slice(0, 4).join(' | '));
    if (r === 'admin') {
      await p.at('guide'); ok(/التقرير الإداري/.test(await p.innerText('#view')), 'the rest of the guide is there');
      await p.click('[data-gedit="0"]'); ok(await p.inputValue('.modal [name=pp_0]') === 'media', 'editing the guide keeps the hidden part'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      const id = by('media'); await p.at('access'); ok(!await p.$('#rpick [value=media]') , 'the role is not offered');
      await p.evaluate(([id, c]) => Murtaqa.api.put('/access/' + id, { name: 'اسم', roles: ['mentor'], club_id: c, group_ids: [] }), [id, club]);
      const d = await p.evaluate(id => window.__s['access/' + id], id); ok(d.role === 'mentor' && d.roles.includes('media') && d.roles.includes('mentor'), 'held in the record for later, with the new role first');
      ok(await p.evaluate(() => Object.keys(window.__s).filter(k => /^(tg_posts|media)\//.test(k)).length) === T, 'the data is untouched'); } await p.context().close(); }));
  const p = await open(br, by('media')); ok(await p.evaluate(() => !Murtaqa.has('mentor') && !Murtaqa.allowedViews().includes('members') && !Murtaqa.allowedViews().includes('office')), 'who had only this role does not become a mentor');
  const text = (p) => p.evaluate(() => document.querySelector('#view, main').textContent), post = first('tg_posts', x => x.club_id === club && x.status !== 'منشور');
  Object.assign(st['tg_posts/' + post], { status: 'جاهز', date: '2026-01-01', media_id: 'keep' });
  { const q = await open(br, by('media'), { on: 1 }), v = await q.evaluate(() => Murtaqa.allowedViews()); ok(v.includes('tg') && v.includes('office') && !v.includes('members'), 'on: the role has its page, not the members');
    await q.at('hub'); const dr = await q.innerText('.doors'); ok(/الإعلام/.test(dr) && !/تقريري/.test(dr), 'on: home leads to the page, not to a report that is not asked for');
    await q.at('tg'); ok(/الأرشيف الإعلامي/.test(await text(q)), 'on: plan and archive'); await q.click(`[data-tedit="${post}"]`); await q.fill('.modal [name=title]', 'عنوان جديد'); await q.click('.modal .foot button:text-is("حفظ")'); await q.waitForTimeout(400);
    const d = await q.evaluate(k => window.__s[k], 'tg_posts/' + post); ok(d.title === 'عنوان جديد' && d.media_id === 'keep', 'on: a post is edited, its old link kept');
    await q.at('inbox'); ok(!/التقرير الإعلامي|القناة|قبل النشر/.test(await text(q)), 'on: no media chasing in the tasks page'); }
  { const q = await open(br, by('club_manager'), { on: 1 }); await q.at('activity', act); ok(!!await q.$('[data-atg]'), 'on: button in the activity card');
    await q.at('creports'); ok(!/الإعلامي/.test(await text(q)), 'on: no monthly media report'); await q.at('creport', `${o}|${m}|general`); ok(!/التقرير الإعلامي/.test(await text(q)), 'on: nor in the general one'); await q.at('inbox'); ok(!/التقرير الإعلامي|القناة/.test(await text(q)), 'on: head is not chased either'); }
  { const q = await open(br, by('sabili_lead'), { on: 1 }); await q.evaluate(() => sessionStorage.setItem('tab_sabili', 'missions')); await q.at('sabili'); ok(/الثغور/.test(await text(q)) && !/الإعلامية/.test(await text(q)), 'on: this project has no media tab');
    const go = async (t) => { await q.click('[data-stg]'); await q.fill('.modal [name=title]', t); await q.fill('.modal [name=text]', 'نصّ المادّة'); await q.check('.modal [name=photos]'); if (t) await q.screenshot({ path: path.join(ROOT, 'tests/out/media_send.png') }); await q.click('.modal .foot button:text-is("إرسال")'); await q.waitForTimeout(400); };
    const sent = () => q.evaluate(() => Object.keys(window.__s).filter(k => k.startsWith('tg_posts/') && window.__s[k].src === 'sabili').map(k => window.__s[k]));
    await go('مكارم: الصدق'); const x = await sent(), club2 = await q.evaluate(() => Murtaqa.state.user.club_id); ok(x.length === 1 && x[0].status === 'فكرة' && x[0].club_id === club2 && x[0].photos === 1 && !x[0].consent && !await q.$('.modal'), 'on: one button sends the item to the media page');
    ok(await q.evaluate(() => Murtaqa.state.view) === 'sabili', 'on: and the sender stays where they were');
    await go('مكارم: الصدق'); ok((await sent()).length === 1 && !!await q.$('.modal'), 'on: not sent twice'); st['tg_posts/sab'] = x[0]; }
  { const q = await open(br, by('media'), { on: 1 }); await q.at('tg'); ok(/مكارم: الصدق/.test(await text(q)) && /من «هذه سبيلي»/.test(await text(q)), 'on: it arrives, with where it came from'); await q.screenshot({ path: path.join(ROOT, 'tests/out/media_got.png'), fullPage: true });
    await q.click('[data-tedit="sab"]'); await q.selectOption('.modal [name=status]', 'منشور'); await q.click('.modal .foot button:text-is("حفظ")'); await q.waitForTimeout(300); ok((await q.evaluate(() => window.__s['tg_posts/sab'].status)) === 'فكرة', 'on: people in pictures: not published before consent'); }
  { const q = await open(br, by('mentor'), { on: 1 }); if (await q.evaluate(() => Murtaqa.allowedViews().includes('sabili'))) await q.at('sabili'); ok(!await q.$('[data-stg]'), 'on: a mentor has no such button'); }
  { const q = await open(br, by('admin'), { on: 1 }); await q.at('guide'); ok(/مسؤول الإعلام/.test(await text(q)), 'on: the guide is whole again'); }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await br.close(); srv.close(); console.log(bad || errs.length ? 'ERRORS: ' + bad : 'ERRORS: none'); process.exit(bad ? 1 : 0);
})();
