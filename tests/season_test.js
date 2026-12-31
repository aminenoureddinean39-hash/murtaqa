// الموسم: مناسبة الأسبوع في الكلمة التوجيهيّة، والعطل المقترحة، وامتحان الطالب عند غير معلّمه
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/demo/seed.json'), 'utf8'));
const TYPE = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'text/html; charset=utf-8' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
let bad = 0; const ok = (c, t) => { console.log((c ? 'PASS ' : 'FAIL ') + t); if (!c) bad++; };
const MOCK = `(() => { const J = (x) => JSON.parse(JSON.stringify(x));
  const snap = (p, v) => ({ exists: v != null, id: p.split('/')[1], data: () => J(v || {}) });
  const db = { doc: (p) => ({ get: async () => snap(p, await __db('get', p)), set: async (v) => { await __db('set', p, J(v)); }, delete: async () => { await __db('del', p); }, update: async (v) => { await __db('set', p, { ...(await __db('get', p) || {}), ...J(v) }); } }),
    collection: (c) => ({ get: async () => ({ docs: (await __db('col', c)).map(([k, v]) => snap(k, v)) }) }) };
  const user = { me: async () => ({ name: 'سالم' }), isOwner: async () => false, id: async () => await __db('me') };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null }; })()`;
const store = Object.fromEntries(seed.map(x => [x.p, JSON.parse(JSON.stringify(x.d))])), all = (c) => Object.entries(store).filter(([k]) => k.startsWith(c + '/'));
async function open(br, uid, now, opt = {}) {
  const ctx = await br.newContext({ viewport: opt.wide ? { width: 1280, height: 850 } : { width: 360, height: 780 }, timezoneId: 'Africa/Algiers', locale: 'ar-DZ', colorScheme: opt.theme || 'light' });
  await ctx.route('https://**', r => r.fulfill({ body: '' })); await ctx.addInitScript(MOCK); if (opt.theme) await ctx.addInitScript(t => { try { localStorage.setItem('mq-theme', t); } catch { } }, opt.theme);
  await ctx.exposeFunction('__db', async (op, p, v) => { if (op === 'me') return uid; if (op === 'get') return store[p] ?? null; if (op === 'del') { delete store[p]; return; } if (op === 'col') return all(p); store[p] = v; });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(+process.env.T || 15000); await pg.clock.setFixedTime(new Date(now + 'T12:00:00+01:00')); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('http://localhost:8862/'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(400);
  return { pg, ctx, errs, t: () => pg.textContent('#view'), go: async (v, a) => { await pg.evaluate(([v, a]) => Murtaqa.go(v, a), [v, a]); await pg.waitForTimeout(500); }, foot: async (x) => { await pg.click(`.modal .foot button:text-is("${x}")`); await pg.waitForTimeout(500); } };
}
srv.listen(8862, async () => {
  const br = await chromium.launch(), shot = async (c, n, part) => { if (process.env.SHOT) { await c.pg.waitForTimeout(400); await c.pg.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: !part }); } };
  try {
    const role = (r, f = () => true) => all('access').find(([, d]) => (d.roles || [d.role])[0] === r && d.status !== 'suspended' && f(d))[0].split('/')[1];
    const men = role('mentor', d => (d.group_ids || []).length), gid = store['access/' + men].group_ids[0], club = store['groups/' + gid].club_id; store['access/' + men].roles = ['mentor'];
    const g = store['groups/' + gid]; g.meeting_day = 'الجمعة'; g.status = 'نشط';
    // أسبوع يوم العلم (الجمعة 16 أفريل 2027)
    const m = await open(br, men, '2027-04-16'), P = m.pg; const l = await P.evaluate(() => Murtaqa.season.between('2027-05-01', '2027-05-31').map(x => x.date + ' ' + x.t));
    ok(l.includes('2027-05-15 يوم عرفة') && l.includes('2027-05-16 عيد الأضحى') && l.includes('2027-05-08 مجازر 8 ماي 1945'), 'الهجريّ والميلاديّ في مواضعهما: ' + l.join('، '));
    const sid = await P.evaluate(async (id) => (await Murtaqa.api.post('/sessions', { group_id: id, date: '2027-04-16' })).id, gid); await m.go('session', sid); await P.waitForSelector('#sform .ssn');
    ok((await P.textContent('.ssn')).includes('يوم العلم') && (await P.textContent('.ssn')).includes('20 أفريل') === (await P.textContent('.ssn')).includes('اللسان'), 'مناسبة الأسبوع تحت الكلمة التوجيهيّة'); await P.$eval('.ssn', x => x.scrollIntoView({ block: 'center' })); await shot(m, 's1-hint', 1);
    await P.click('.ssn button'); ok((await P.inputValue('[name=guiding_word]')).startsWith('يوم العلم: ابن باديس') && !(await P.$('.ssn')), 'وبلمسة تُكتب ويختفي الاقتراح');
    await P.click('#save, [data-save], button:has-text("حفظ الحصة")'); await P.waitForTimeout(700); ok(store['sessions/' + sid].guiding_word.startsWith('يوم العلم'), 'وتُحفظ مع الحصّة'); ok(!m.errs.length, 'بلا أخطاء ' + m.errs.join()); await m.ctx.close();
    const n = await open(br, men, '2027-06-25'); const s2 = await n.pg.evaluate(async (id) => (await Murtaqa.api.post('/sessions', { group_id: id, date: '2027-06-25' })).id, gid); await n.go('session', s2); await n.pg.waitForSelector('#sform'); ok(!(await n.pg.$('.ssn')), 'وأسبوع بلا مناسبة لا يظهر فيه شيء'); await n.ctx.close();
    // العطل المقترحة
    const own = await open(br, all('access').find(([, d]) => (d.roles || [d.role])[0] === 'admin')?.[0].split('/')[1] || 'owner', '2027-03-01'), Q = own.pg; await own.go('settings'); await Q.click('#add-off'); await Q.waitForSelector('.modal [data-of]'); await shot(own, 's2-off', 1);
    ok((await Q.textContent('.modal [data-of="0"]')).includes('عيد الفطر'), 'أقربها عيد الفطر'); await Q.click('.modal [data-of="0"]'); await own.foot('حفظ');
    const o = store['config/ward'].off; ok(o.length === 1 && o[0].from === '2027-03-09' && o[0].to === '2027-03-11', 'ثلاثة أيّام بلمستين: ' + JSON.stringify(o)); await Q.click('#add-off'); await Q.waitForSelector('.modal [data-of]'); ok(!(await Q.textContent('.modal .chips')).includes('الفطر'), 'وما أُضيف لا يُقترح ثانية');
    await Q.click('.modal [data-of="0"]'); await own.foot('حفظ'); ok(store['config/ward'].off.some(x => x.name === 'عيد العمّال' && x.from === x.to), 'ويوم واحد يبقى يومًا واحدًا');
    // رزنامة الأنشطة
    await own.go('activities'); ok((await own.t()).includes('مناسبات قادمة في الموسم'), 'وفي رزنامة الأنشطة مطويّة'); await Q.click('details:has-text("مناسبات قادمة") summary'); await shot(own, 's3-list');
    // امتحان الطالب
    const cs = Object.entries(store).filter(([k]) => k.startsWith('circle_sessions/')); const st = all('students').find(([k, s]) => store['circles/' + s.circle_id] && (s.status || 'نشط') === 'نشط' && cs.some(([, r]) => r.rows?.[k.split('/')[1]])), id = st[0].split('/')[1], C = store['circles/' + st[1].circle_id]; C.teacher = C.teacher || 'المعلّم أحمد';
    await own.go('zad_student', id); await Q.waitForSelector('#zx-add'); await Q.click('#zx-add'); await Q.waitForSelector('.modal [name=what]'); await shot(own, 's4-exam', 1); await Q.fill('.modal [name=by]', C.teacher); await own.foot('حفظ'); ok(!store[st[0]].exams?.length && await Q.isVisible('.modal'), 'معلّم الحلقة لا يكون ممتحنًا لطالبه');
    await Q.fill('.modal [name=by]', 'الشيخ يوسف'); await own.foot('حفظ'); await Q.waitForTimeout(400); const ex = store[st[0]].exams; ok(ex?.length === 1 && ex[0].by === 'الشيخ يوسف' && ex[0].date === '2027-03-01', 'يُحفظ الامتحان بممتحنه ونتيجته'); ok((await Q.textContent('#zx')).includes('عند الشيخ يوسف'), 'ويظهر في صفحته'); await shot(own, 's5-student');
    await Q.evaluate(async ([id, n]) => { await Murtaqa.api.put('/students/' + id, { ...(await Murtaqa.api.get('/students')).find(x => x.id === id), notes: 'x' }).catch(e => { window.__e = e.message; }); }, [id]); ok(store[st[0]].exams?.length === 1, 'وتعديل بطاقته لا يمحوه');
    await Q.click('[data-zxdel]'); await Q.click('.modal .foot button:text-is("احذفه")'); await Q.waitForTimeout(500); ok(!store[st[0]].exams?.length, 'ويُحذف بتأكيد'); ok(!own.errs.length, 'بلا أخطاء ' + own.errs.join()); await own.ctx.close();
  } catch (e) { bad++; console.log('FAIL', e.stack.slice(0, 700)); }
  console.log(bad ? 'FAILED ' + bad : 'ALL PASS'); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
});
