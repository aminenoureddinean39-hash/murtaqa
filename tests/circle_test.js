// اختبار الحلقات القرآنيّة المستقلّة: صفة معلّم الحلقة ونطاقه، والإدخال الجماعيّ، وجلسة التسميع، والتذكير
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const QR = path.resolve(__dirname, '..', 'web-src', 'vendor', 'qrcode.min.js');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8793);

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
  await pg.clock.setFixedTime('2026-12-26T10:00:00Z');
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
    await M(k => sessionStorage.setItem('tab_zad', k), kind); await go('zad'); await pg.click('[data-bulk]'); await pg.fill('.modal [name=text]', text);
    for (const k in sel) await pg.selectOption(`.modal [name=${k}]`, sel[k]);
    await act();
  };
  const close = () => M(() => { document.querySelector('#modal-root').innerHTML = ''; });
  const tags = () => pg.$$eval('.modal tbody tr', t => t.map(r => r.innerText.replace(/\s+/g, ' ')));
  const sum = () => pg.textContent('[data-sum]');
  const T = (rows) => rows.map(r => r.join('\t')).join('\n');

  await pg.goto('http://localhost:8793/');
  await M(() => {
    const a = (o) => ({ status: 'active', modules: ['manhal'], ...o });
    localStorage.setItem('st', JSON.stringify({ 'clubs/c1': { name: 'نادي النور' }, 'clubs/c2': { name: 'نادي الفتح' }, 'groups/g1': { name: 'الأرقم', club_id: 'c1', status: 'نشط' },
      'members/m1': { full_name: 'متربٍّ أوّل', group_id: 'g1', status: 'نشط' },
      'access/adm': a({ name: 'مدير', role: 'admin', roles: ['admin'] }),
      'access/head': a({ name: 'الرئيس', role: 'club_manager', roles: ['club_manager'], club_id: 'c1', modules: ['manhal', 'zad'] }),
      'access/officer': a({ name: 'المتابع', role: 'club_followup', roles: ['club_followup'], club_id: 'c1', modules: ['manhal', 'zad'] }),
      'access/mentor': a({ name: 'المربّي', role: 'mentor', roles: ['mentor'], club_id: 'c1', group_ids: ['g1'], modules: ['manhal', 'zad'] }),
      'access_requests/sheikh': { name: 'الشيخ عمر' } }));
    window.MURTAQA_LABS = true;
  });
  await ctx.addInitScript(() => { window.MURTAQA_LABS = true; });
  await as('adm');
  const dy = await M(() => ['السبت والثلاثاء', 'الاحد، الأربعاء', 'يوميًّا عدا الجمعة', 'من السبت إلى الأربعاء', 'كل يوم', 'بعد المغرب', '', 'يوم الإثنين', 'من الخميس الى السبت', 'السبت من 10 إلى 12'].map(x => Murtaqa.daysIn(x).join('')));
  check('days read from free text', JSON.stringify(dy) === JSON.stringify(['26', '03', '012346', '01236', '0123456', '', '', '1', '456', '6']), JSON.stringify(dy));

  // الحلقات
  await paste('circles', T([['الحلقة', 'النادي', 'المعلم', 'الرواية', 'الأيام', 'التوقيت'], ['حلقة ابن كثير', 'النور', 'الشيخ عمر', 'ورش عن نافع', 'السبت والثلاثاء', '17:00'],
    ['حلقة نافع', 'الفتح', 'الشيخ علي', 'حفص', 'بعد العصر', ''], ['ابن كثير', 'نادي النور', '', '', '', ''], ['حلقة حمزة', 'النور', '', '', 'الأحد', '']]));
  const t1 = await tags(); await shot('circle_bulk');
  check('circles: repeated refused, unreadable days flagged', t1.some(x => /مكرّرة/.test(x)) && t1.some(x => /حلقة نافع.*لم تُعرف الأيّام/.test(x)), t1.join('|'));
  await act(); await pg.waitForTimeout(200); await shot('circle_bulk_done');
  let cs = await all('circles'); const ik = cs.find(c => c.name === 'حلقة ابن كثير') || {}, nf = cs.find(c => c.name === 'حلقة نافع') || {}, hz = cs.find(c => c.name === 'حلقة حمزة') || {};
  check('three circles saved', cs.length === 3 && ik.club_id === 'c1' && ik.teacher === 'الشيخ عمر' && ik.riwaya === 'ورش' && nf.riwaya === 'حفص' && ik.status === 'نشطة' && !ik.level, JSON.stringify(cs));
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(500);
  check('next step opens the students list', /طلبة الحلقات/.test(await modal())); await close();
  await paste('students', T([['الاسم', 'الحلقة', 'هاتف الولي', 'المحفوظ'], ['أنس سعيد', 'ابن كثير', '550000001', 'جزء عمّ'], ['بلال رضا', 'حلقة ابن كثير', '', ''], ['سعد مراد', 'نافع', '', ''], ['أنس سعيد', 'ابن كثير', '', '']]));
  await shot('circle_bulk_st'); await act(); await pg.waitForTimeout(200); let sts = await all('students'); const anas = sts.find(s => s.full_name === 'أنس سعيد') || {};
  check('students saved in their circles', sts.length === 3 && anas.circle_id === ik.id && anas.guardian_phone === '0550000001' && anas.memorized === 'جزء عمّ' && !anas.group_id && !anas.code, JSON.stringify(sts));
  await close();
  await paste('students', 'مؤقّت واحد\nمؤقّت اثنان', { group: hz.id }); await act(); await pg.click('.modal .btn-danger'); await pg.waitForTimeout(400);
  check('undo takes the batch back', (await all('students')).length === 3);
  const delC = await M(async (id) => { try { await Murtaqa.api.del('/circles/' + id); return 'deleted'; } catch (e) { return e.message; } }, ik.id);
  check('circle with students is not deleted', /لا/.test(delC) && (await all('circles')).length === 3, delC);

  // إسناد الحلقة إلى معلّمها من طلب الدخول
  await go('access'); await pg.click('[data-assign="sheikh"]');
  await pg.selectOption('#f_preset', { label: 'معلّم حلقة قرآنيّة' }); await act();
  check('teacher without a circle is refused', !!(await pg.$('.modal #cpick')));
  await pg.check(`#cpick [data-c="${ik.id}"]`, { force: true }); await act(); await pg.waitForTimeout(200);
  const ac = await M(() => window.__store['access/sheikh']);
  check('access saved', ac && ac.roles.join() === 'circle_teacher' && ac.modules.join() === 'zad' && ac.circle_ids.join() === ik.id, JSON.stringify(ac));
  await shot('circle_access');

  // المعلّم: السبت 26 ديسمبر، وحلقته السبت والثلاثاء
  await as('sheikh'); await pg.waitForTimeout(500); await shot('circle_hub');
  const hub = await pg.innerText('#hub-office');
  check('teacher hub: today circle card', /تسميع اليوم/.test(hub) && /ابن كثير/.test(hub) && !/نافع/.test(hub), hub);
  const av = await M(() => Murtaqa.allowedViews());
  check('teacher: no group pages', !['members', 'groups', 'sessions', 'dashboard', 'office', 'access'].some(v => av.includes(v)) && av.includes('zad'));
  check('teacher tab bar has his circle', /حلقتي/.test(await pg.innerText('#tabbar')));
  const see = await M(async () => { const a = Murtaqa.api; return { c: (await a.get('/circles')).map(x => x.name), s: (await a.get('/students')).map(x => x.full_name), q: (await a.get('/search?q=سعد')).length }; });
  check('teacher sees his circle and students only', see.c.join() === 'حلقة ابن كثير' && see.s.length === 2 && see.q === 0, JSON.stringify(see));
  const deny = await M(async ({ nf, ik }) => { const a = Murtaqa.api, t = async (f) => { try { await f(); return 'BAD'; } catch { return 'no'; } };
    return [await t(() => a.post('/circle_sessions', { circle_id: nf, date: '2026-12-26' })), await t(() => a.post('/students', { full_name: 'س', circle_id: nf })), await t(() => a.put('/circles/' + ik, { name: 'س' })), await t(() => a.post('/circles', { name: 'س', club_id: 'c1' })), await t(() => a.get('/access'))].join(); }, { nf: nf.id, ik: ik.id });
  check('teacher cannot act elsewhere', deny === 'no,no,no,no,no', deny);
  await pg.click('[data-zreg]'); await pg.waitForSelector('.zsc');
  check('session opens in one tap', (await pg.$$('.zsc')).length === 2 && (await all('circle_sessions')).length === 1);
  await pg.click('#save'); await pg.waitForTimeout(400);
  check('unmarked students are not written absent', !Object.keys((await all('circle_sessions'))[0].rows || {}).length);
  const A = anas.id, B = sts.find(s => s.full_name === 'بلال رضا').id, z = (s, k) => `.zsc[data-st="${s}"] [data-r="hifz"] [data-${k}]`;
  await pg.selectOption(z(A, 's1'), '114'); await pg.fill(z(A, 'a1'), '1'); await pg.fill(z(A, 'a2'), '6');
  check('unsaved state shown', /لم تُحفظ/.test(await pg.innerText('#z-state')));
  await M(() => Murtaqa.go('hub')); await pg.waitForTimeout(200); check('asked before leaving', !!(await pg.$('#leave-ask'))); await pg.click('#leave-ask [data-b]');
  // طرف الآية: عرضه بعد الرقم، والبحث به، والبحث وحده لا يُعدّ تعديلًا
  const box = `.zsc[data-st="${A}"] [data-r="hifz"] `, hit = () => pg.$$eval(box + '.zr-hit', b => b.map(x => x.dataset.su + ':' + x.dataset.ay));
  await pg.waitForFunction(b => /قُلَ/.test(document.querySelector(b + '[data-t="1"]').textContent), box); check('ayah opening shown under the number', true);
  const seek = async (t, q) => { await pg.click(box + `[data-t="${t}"]`); await pg.fill(box + `[data-f="${t}"] [data-q]`, q); await pg.waitForTimeout(150); return hit(); };
  const unfold = (s) => pg.click(`.zsc[data-st="${s}"] .fh-b`); await unfold(B);   // على الهاتف بطاقة واحدة مفتوحة
  await pg.click(`.zsc[data-st="${B}"] [data-r="rev"] [data-t="1"]`); await pg.fill(`.zsc[data-st="${B}"] [data-r="rev"] [data-f="1"] [data-q]`, 'عم يتساءلون');
  await pg.waitForTimeout(150); check('search finds outside the chosen surah', (await pg.$eval(`.zsc[data-st="${B}"] .zr-hit`, b => b.dataset.su + ':' + b.dataset.ay)) === '78:1');
  check('typing a search changes nothing', (await pg.inputValue(`.zsc[data-st="${B}"] [data-r="rev"] [data-s1]`)) === '');
  await unfold(A);
  check('chosen surah comes first', (await seek(1, 'الذي يوسوس'))[0] === '114:5', JSON.stringify(await hit())); await pg.click(box + '.zr-hit');
  check('picking fills surah and number', (await pg.inputValue(z(A, 's1'))) === '114' && (await pg.inputValue(z(A, 'a1'))) === '5');
  check('a number works in the search too', (await seek(1, '١'))[0] === '114:1'); await shot('circle_ayah'); await pg.click(box + '[data-f="1"] .zr-hit');
  check('number beyond the surah explained', !(await seek(2, '9')).length && /ورش: 6/.test(await pg.innerText(box + '[data-f="2"]')));
  await pg.fill(box + '[data-f="2"] [data-q]', 'سيارة طائرة'); await pg.waitForTimeout(150);
  check('not found is said', !(await hit()).length && /لم أجدها/.test(await pg.innerText(box + '[data-f="2"]'))); await pg.click(box + '[data-t="2"]');
  const fa = await M(async () => { const Q = MurtaqaQuran; await Q.loadAyat('حفص'); const f = (r, q, o) => { const x = Q.findAyah(r, q, o).list[0]; return x ? x.surah + ':' + x.ayah : '-'; };
    return [f('ورش', 'الله لا اله الا هو الحي', { surah: 2 }), f('حفص', 'الله لا إله إلا هو الحي', { surah: 2 }), f('ورش', 'فبأي آلاء ربكما تكذبان', { surah: 55, after: 20 }), f('حفص', 'أئذا متنا وكنا', { surah: 50 }), f('ورش', 'يا أيها المزمل'), f('ورش', 'رحمة ربك', { surah: 19 })].join(' '); });
  check('ayah numbers follow the riwaya', fa === '2:253 2:255 55:21 50:3 73:1 19:1', fa);
  await pg.click(`label[for="z_${B}_3"]`); await pg.click('#save'); await pg.waitForTimeout(500);
  let rec = (await all('circle_sessions'))[0].rows;
  check('hifz implies present, absent kept', rec[A]?.state === 'حاضر' && rec[A].hifz.join() === '114,1,114,6' && rec[B]?.state === 'غائب', JSON.stringify(rec));
  await shot('circle_session');
  const same = await M(async (id) => (await Murtaqa.api.post('/circle_sessions', { circle_id: id, date: '2026-12-26' })).existed, ik.id);
  check('same day opens the same session', same === true && (await all('circle_sessions')).length === 1);
  // الجلسة التالية: الاقتراح الذي لم يُمَسّ لا يمنع الحفظ
  await pg.clock.setFixedTime('2026-12-29T10:00:00Z'); await M(async (id) => { const r = await Murtaqa.api.post('/circle_sessions', { circle_id: id, date: '2026-12-29' }); Murtaqa.go('zad_session', r.id); }, ik.id); await pg.waitForSelector('.zsc'); await pg.clock.setFixedTime('2026-12-26T10:00:00Z');
  check('suggested start is filled', await pg.inputValue(z(A, 's1')) !== '');
  await pg.click('#allp'); await pg.click('#save'); await pg.waitForTimeout(500);
  rec = (await all('circle_sessions')).find(s => s.date === '2026-12-29').rows;
  check('untouched suggestion does not block saving', rec[A]?.state === 'حاضر' && !rec[A].hifz && rec[B]?.state === 'حاضر', JSON.stringify(rec));
  const dl = await M(async (id) => { try { await Murtaqa.api.del('/students/' + id); return 'deleted'; } catch (e) { return e.message; } }, A);
  check('student with a record is not deleted', /منقطع/.test(dl), dl);
  await paste('students', 'زيد كمال'); await act(); await close();
  check('teacher adds his own list without choosing', (await all('students')).some(s => s.full_name === 'زيد كمال' && s.circle_id === ik.id));
  await M(() => sessionStorage.setItem('tab_zad', 'home')); await go('zad'); await shot('circle_zad');
  await go('inbox'); check('nothing left in inbox for today', !/تسميع اليوم/.test(await pg.innerText('#view, main')));
  await go('roles'); check('his role sheet comes first', /معلّم حلقة/.test(await pg.innerText('#view .role-sheet, main .role-sheet')));

  // رئيس النادي والمتابع والمربّي
  await as('head'); const hs = await M(async ({ nf }) => { const a = Murtaqa.api; let x = ''; try { await a.post('/circles', { name: 'ح', club_id: 'c2' }); x = 'BAD'; } catch { x = 'no'; }
    await a.post('/circles', { name: 'حلقة جديدة', club_id: 'c1' }); return { x, c: (await a.get('/circles')).length }; }, { nf: nf.id });
  check('head: circles of his club only', hs.x === 'no' && hs.c === 3, JSON.stringify(hs));
  await as('officer'); await M(() => sessionStorage.setItem('tab_zad', 'students')); await go('zad'); await pg.click('[data-eid]'); await pg.waitForTimeout(200);
  check('officer: no phone field', !(await pg.$('.modal [name=guardian_phone]')) && !!(await pg.$('.modal [name=full_name]'))); await close();
  await as('mentor'); await M(() => sessionStorage.setItem('tab_zad', 'home')); await go('zad');
  check('mentor: reads, does not record', !(await pg.$('[data-newsess]')) && /ابن كثير/.test(await pg.innerText('.zad')));
  const ov = await M(() => document.documentElement.scrollWidth - innerWidth); check('no overflow', ov <= 1, String(ov));
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})().catch(e => { console.log('Error:', e.message); process.exit(1); });
