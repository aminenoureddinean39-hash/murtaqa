// اختبار الإدخال الجماعيّ للأفواج والرواحل: قراءة القوائم، والمراجعة قبل الحفظ، والمكرّر، والتراجع، والصلاحيات
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8791);

const MOCK = `
(() => {
  const role = localStorage.getItem('role') || 'owner';
  const store = window.__store = JSON.parse(localStorage.getItem('st') || '{}');
  const persist = () => localStorage.setItem('st', JSON.stringify(store));
  const snap = (p) => { const id = p.split('/').pop(); const d = store[p];
    return { exists: !!d, id, data: () => JSON.parse(JSON.stringify(d || {})) }; };
  const db = {
    doc: (p) => ({ get: async () => snap(p), set: async (v) => { store[p] = JSON.parse(JSON.stringify(v)); persist(); },
      update: async (v) => { store[p] = { ...(store[p] || {}), ...JSON.parse(JSON.stringify(v)) }; persist(); },
      delete: async () => { delete store[p]; persist(); } }),
    collection: (c) => ({ get: async () => ({ docs: Object.keys(store).filter(k => k.startsWith(c + '/') && k.split('/').length === 2).map(snap) }) })
  };
  const user = { me: async () => ({ name: role }), isOwner: async () => role === 'owner', id: async () => role };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null };
})();`;

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }), errors = [];
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ body: fs.readFileSync(QR), contentType: 'text/javascript' }));
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await ctx.addInitScript(MOCK);
  const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
  await pg.clock.setFixedTime('2026-12-24T10:00:00Z');
  pg.on('pageerror', e => errors.push(e.message));
  let n = 0; const check = (t, ok, x = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + t + (ok ? '' : ' ' + x)); n++; };
  const M = (fn, a) => pg.evaluate(fn, a);
  const go = async (v) => { await M(v => Murtaqa.go(v), v); await pg.waitForTimeout(350); };
  const as = async (r) => { await M(r => localStorage.setItem('role', r), r); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(300); };
  const modal = () => pg.$eval('.modal', e => e.innerText).catch(() => '');
  const shot = async (n) => { await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/${n}.png` }); };
  const act = async () => { await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(450); };
  const all = (c) => M(c => Object.entries(window.__store).filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => ({ id: k.split('/')[1], ...v })), c);
  const paste = async (kind, text, sel = {}) => {
    await go(kind); await pg.click('#bulk'); await pg.fill('.modal [name=text]', text);
    for (const k in sel) await pg.selectOption(`.modal [name=${k}]`, sel[k]);
    await act();
  };
  const close = () => M(() => { document.querySelector('#modal-root').innerHTML = ''; });
  const tags = () => pg.$$eval('.modal tbody tr', t => t.map(r => r.innerText.replace(/\s+/g, ' ')));
  const sum = () => pg.textContent('[data-sum]');
  const T = (rows) => rows.map(r => r.join('\t')).join('\n');

  await pg.goto('http://localhost:8791/');
  await M(() => {
    const a = (o) => ({ status: 'active', modules: ['manhal'], ...o });
    localStorage.setItem('st', JSON.stringify({ 'clubs/c1': { name: 'نادي النور' }, 'clubs/c2': { name: 'نادي الفتح' },
      'groups/g1': { name: 'عبد الله ابن مسعود', club_id: 'c1', status: 'نشط', level: 'رواسي' },
      'groups/g2': { name: 'عبد الله بن مسعود', club_id: 'c2', status: 'نشط', level: 'بنيان' },
      'groups/g3': { name: 'الأرقم', club_id: 'c1', status: 'نشط', level: 'رسوخ' },
      'members/m1': { full_name: 'أحمد بن علي', group_id: 'g3', status: 'نشط', code: 'MR-AAAAAA' },
      'access/adm': a({ name: 'مدير', role: 'admin', roles: ['admin'] }),
      'access/officer': a({ name: 'المتابع ياسين', role: 'club_followup', roles: ['club_followup'], club_id: 'c1' }),
      'access/mentor': a({ name: 'المربّي سالم', role: 'mentor', roles: ['mentor'], club_id: 'c1', group_ids: ['g1'] }) }));
  });
  await as('adm'); await go('groups');
  check('hidden outside the demo orgs', !(await pg.$('#bulk')) && !!(await pg.$('#add')));
  await ctx.addInitScript(() => { window.MURTAQA_LABS = true; }); await as('adm');

  // القراءة
  const rd = await M(() => {
    const B = Murtaqa.bulk;
    return { tab: B.read('الاسم\tالفوج\n"أحمد\nعلي"\tبدر\n\n'), semi: B.read('أ;ب\nج;د'), one: B.read('أحمد علي، سالم عمر، يوسف زيد'), lines: B.read('1- أحمد\n2- سالم'),
      d: ['12/03/2012', '٢٠١٢-٠٣-١٢', '31/02/2012', '2012', '12/03/2090'].map(B.date), p: ['550000001', '٠٥٥٠ ٠٠ ٠٠ ٠١', '0000 00 00 01'].map(B.phone),
      day: ['الاربعاء', 'الأربعاء', 'اربعاء', 'الإثنين', 'يوم الجمعة', 'بعد المغرب'].map(B.isDay) };
  });
  check('quoted cell keeps its newline as a space', rd.tab.length === 2 && rd.tab[1][0] === 'أحمد علي', JSON.stringify(rd.tab));
  check('semicolon', rd.semi[1][1] === 'د');
  check('one line of names becomes rows', rd.one.length === 3);
  check('plain lines', rd.lines.length === 2);
  check('dates', JSON.stringify(rd.d) === '["2012-03-12","2012-03-12",null,null,null]', JSON.stringify(rd.d));
  check('phones: Excel zero, Arabic digits', rd.p.join() === '0550000001,0550000001,0000000001', JSON.stringify(rd.p));
  check('days whatever the spelling', rd.day.join() === 'الأربعاء,الأربعاء,الأربعاء,الاثنين,الجمعة,', JSON.stringify(rd.day));

  // الرواحل
  await paste('members', T([['الرقم', 'الاسم واللقب', 'الفوج', 'النادي', 'تاريخ الميلاد', 'رقم هاتف الولي'],
    ['1', 'سالم بن عمر', 'الارقم', '', '12/03/2012', '550000001'], ['2', 'احمد بن على', 'الأرقم', '', '', ''],
    ['3', 'يوسف حمدي', 'عبد الله بن مسعود', 'نادي النور', '', ''], ['4', 'زيد كمال', 'عبد الله بن مسعود', '', '', ''],
    ['5', 'عمر نبيل', 'المجهول', '', '31/02/2012', ''], ['6', 'سالم بن عمر', 'الأرقم', '', '', ''], ['7', '', 'الأرقم', '', '', '']]));
  const t1 = await tags(); await shot('bulk_members');
  check('already there, repeated and nameless are refused', t1.some(x => /احمد بن على.*مسجَّل/.test(x)) && t1.some(x => /مكرّر/.test(x)) && t1.some(x => /بلا اسم/.test(x)), t1.join(' | '));
  const need = await pg.$$eval('[data-need]', e => e.map(x => x.dataset.need));
  check('two unclear groups asked once each', need.length === 2);
  check('only the clear rows would be saved', /متربّيان/.test(await sum()), await sum());
  await pg.selectOption(`[data-need="${need[0]}"]`, 'g2'); await pg.selectOption(`[data-need="${need[1]}"]`, 'skip');
  check('choice applied', /3 متربّين/.test(await sum()) && (await tags()).some(x => /تركتَ فوجه/.test(x)), await sum());
  await pg.click('[data-row="2"]'); check('row can be unticked', /متربّيان/.test(await sum())); await pg.click('[data-row="2"]');
  check('nothing written before saving', (await all('members')).length === 1);
  await act(); await pg.waitForTimeout(200);
  let ms = await all('members'); const sal = ms.find(m => m.full_name === 'سالم بن عمر') || {};
  check('saved with the right group, date, phone', ms.length === 4 && sal.group_id === 'g3' && sal.birth_date === '2012-03-12' && sal.guardian_phone === '0550000001' && ms.find(m => /زيد/.test(m.full_name))?.group_id === 'g2', JSON.stringify(ms));
  check('unique codes, active, joined today', new Set(ms.map(m => m.code)).size === 4 && sal.status === 'نشط' && sal.join_date === '2026-12-24' && /^MR-/.test(sal.code));
  await shot('bulk_done'); await pg.click('.modal .btn-danger'); await pg.waitForTimeout(400); ms = await all('members');
  check('undo takes back this batch only', ms.length === 1 && ms[0].id === 'm1');

  // أسماء فقط، بلا عناوين
  await paste('members', '1- أنس سعيد\n2- بلال رضا\n٣) حمزة', { group: 'g1' }); const t2 = await tags();
  check('bare numbered list into the chosen group', t2.length === 3 && t2.every(x => /مسعود/.test(x) && !/[0-9٣]/.test(x)) && /بلا لقب/.test(t2[2]), t2.join('|'));
  await act(); await close();
  check('three added', (await all('members')).filter(m => m.group_id === 'g1').length === 3);
  await paste('members', 'أنس سعيد\nبلال رضا', { group: 'g1' });
  check('pasting again adds nothing', /لا شيء/.test(await sum()) && await pg.$eval('.modal .foot [data-i="0"]', b => b.disabled)); await close();
  await go('members'); await pg.click('#bulk'); check('text kept after closing by mistake', /أنس/.test(await pg.inputValue('.modal [name=text]'))); await close();
  await paste('members', T([['سعد مراد', 'الأرقم', '2011-05-06', '0550000002'], ['فهد مراد', 'الأرقم', '2011-05-07', '0550000003']]));
  const cols = await pg.$$eval('[data-col]', e => e.map(x => x.value).join());
  check('columns guessed without headers', cols === 'full_name,group,birth_date,guardian_phone', cols); await close();

  // لا تراجع بعد بدء العمل
  await paste('members', 'جمال ناصر', { group: 'g1' }); await act();
  await M(() => {
    const id = Object.keys(window.__store).find(k => window.__store[k].full_name === 'جمال ناصر').split('/')[1];
    return Murtaqa.docOf('sessions', 's9').set({ group_id: 'g1', date: '2026-12-24', rows: { [id]: { state: 'حاضر' } } });
  });
  await pg.click('.modal .btn-danger'); await pg.waitForTimeout(300);
  check('no undo once attendance is recorded', (await all('members')).some(m => m.full_name === 'جمال ناصر')); await close();

  // الأفواج
  await paste('groups', T([['الفوج', 'النادي', 'المستوى', 'يوم اللقاء', 'الساعة', 'المربي'], ['الأرقم', 'النور', 'رسوخ', '', '', ''],
    ['خالد', 'النور', 'رواسي', 'الاربعاء', '17:00', 'محمد عيسى'], ['سعد', 'نادي الهدى', 'بنيان', 'السبت', '', ''], ['معاذ', 'الفتح', 'متقدّم', '', '', '']]));
  await shot('bulk_groups'); const t3 = await tags();
  check('existing group and unknown level refused', t3.some(x => /الأرقم.*موجود/.test(x)) && t3.some(x => /مستوى غير معروف/.test(x)), t3.join('|'));
  await pg.selectOption('[data-need]', 'new'); await act(); await pg.waitForTimeout(200);
  const gs = await all('groups'), kh = gs.find(g => g.name === 'خالد') || {}, sd = gs.find(g => g.name === 'سعد') || {}, nc = (await all('clubs')).find(c => c.name === 'نادي الهدى');
  check('groups saved, day corrected, new club made', gs.length === 5 && kh.meeting_day === 'الأربعاء' && kh.club_id === 'c1' && nc && sd.club_id === nc.id, JSON.stringify(gs));
  check('mentor card created', (await all('staff')).some(s => s.name === 'محمد عيسى' && s.group_id === kh.id));
  await pg.click('.modal .btn-danger'); await pg.waitForTimeout(400);
  check('undo takes back groups, cards and the new club', (await all('groups')).length === 3 && !(await all('staff')).length && (await all('clubs')).length === 2);

  // قائمة طويلة
  const L = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي', long = (k) => Array.from({ length: k }, (_, i) => `سالم ${L[i % 28]}${L[(i / 28 | 0) % 28]}م`).join('\n');
  await paste('members', long(502), { group: 'g1' });
  check('more than 500 lines refused', !!(await pg.$('.modal [name=text]')) && !(await pg.$('[data-sum]'))); await close();
  await paste('members', long(500), { group: 'g1' }); check('long list shows a part', (await tags()).length === 60 && /500/.test(await sum()), await sum());
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('.modal .btn-danger', { timeout: 20000 });
  check('500 saved', (await all('members')).length === 505, String((await all('members')).length)); await close();

  // الصلاحيات
  await as('officer');
  await paste('members', T([['الاسم الكامل', 'الفوج', 'هاتف الولي'], ['نوح سامي', 'الأرقم', '0550000009'], ['ليث سامي', 'عبد الله بن مسعود', '']]));
  check('officer: told that phones are not saved', /لن تُحفظ/.test(await modal())); await act(); await close();
  ms = await all('members');
  check('officer: saved in own club, no phone', ms.some(m => m.full_name === 'نوح سامي' && !m.guardian_phone) && ms.find(m => m.full_name === 'ليث سامي')?.group_id === 'g1');
  const was = (await all('members')).length; await as('mentor'); await go('members'); check('mentor: import offered', !!(await pg.$('#bulk')));
  await paste('members', T([['الاسم الكامل', 'هاتف الولي'], ['هاشم نوري', '0550000011'], ['وائل نوري', '']]));
  check('mentor: names without a group go to his own', /مسعود/.test(await modal())); if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '/mbulk1.png' });
  await act(); ms = await all('members'); check('mentor: list saved in his group, with the phone', ms.length === was + 2 && ['هاشم نوري', 'وائل نوري'].every(n => ms.find(m => m.full_name === n)?.group_id === 'g1') && ms.some(m => m.guardian_phone === '0550000011'), String(ms.length - was));
  check('mentor: no undo that the server would refuse', !(await pg.$('.modal .btn-danger')) && /رئيس النادي/.test(await modal())); await pg.waitForTimeout(400); if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '/mbulk2.png' }); await close();
  await paste('members', T([['الاسم الكامل', 'الفوج'], ['غريب نوري', 'الأرقم']])); await pg.waitForTimeout(200); await pg.click('.modal .foot [data-i="0"]').catch(() => {}); await pg.waitForTimeout(400);
  check('mentor: a name for another group is not put there', !(await all('members')).some(m => m.full_name === 'غريب نوري' && m.group_id !== 'g1'), JSON.stringify((await all('members')).find(m => m.full_name === 'غريب نوري') || 0));
  await close(); await paste('members', T([['الاسم واللقب', 'هاتف الولي'], ['دركي إبراهيم', ''], ['بن سالم وائل', ''], ['نوري هاشم', '']])); await pg.waitForTimeout(200);
  check('surname first is pointed out', ((await modal()).match(/لعلّ اللقب مكتوب أوّلًا/g) || []).length === 2, await modal()); check('known person in reverse order is not picked', /بترتيب معكوس/.test(await modal()) && (await pg.textContent('.modal .foot [data-i="0"]')).includes('(2)'));
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '/turn1.png' });
  await pg.click('[data-turn1="0"]'); check('one row turned', /إبراهيم دركي/.test(await modal()) && /بن سالم وائل/.test(await modal()));
  await pg.click('[data-flip]'); const tx = await modal(); check('whole list turned', /إبراهيم دركي/.test(tx) && /وائل بن سالم/.test(tx) && /مسجَّل في الفوج من قبل/.test(tx), tx); await pg.waitForTimeout(300); if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '/turn2.png' });
  await act(); check('saved with the first name first', (await all('members')).some(m => m.full_name === 'وائل بن سالم')); await close();
  await pg.evaluate(() => document.querySelector('#add').click()); await pg.waitForSelector('.modal [name=full_name]'); check('turn button hidden while empty', !(await pg.isVisible('.modal [data-turn]')));
  await pg.fill('.modal [name=full_name]', 'بده زكري حسام'); await pg.click('.modal [data-turn]'); await pg.click('.modal [data-turn]'); check('compound surname: two touches', (await pg.inputValue('.modal [name=full_name]')) === 'حسام بده زكري'); await pg.waitForTimeout(400); if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '/turn3.png' });
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})().catch(e => { console.log('Error:', e.message); process.exit(1); });
