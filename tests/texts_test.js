// اختبار «المساعد الذكيّ» بلا مفتاح: نصوص أهل العلم بمصادرها داخل التطبيق، بلا روابط تُخرج القارئ
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'out');
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8838);
const MOCK = `(() => {
  const store = {}; const snap = (p) => ({ exists: !!store[p], id: p.split('/').pop(), data: () => JSON.parse(JSON.stringify(store[p] || {})) });
  const db = { doc: (p) => ({ get: async () => snap(p), set: async (v) => { store[p] = JSON.parse(JSON.stringify(v)); }, update: async (v) => { store[p] = { ...(store[p] || {}), ...v }; }, delete: async () => { delete store[p]; } }),
    collection: (c) => ({ get: async () => ({ docs: Object.keys(store).filter(k => k.startsWith(c + '/') && k.split('/').length === 2).map(snap) }) }) };
  const user = { me: async () => ({ name: 'المدير' }), isOwner: async () => true, id: async () => 'owner' };
  const long = 'وهي منزلة القوم الأعظم الذي منه تنشأ جميع منازل السالكين، والطريق الأقوم الذي من لم يسر عليه فهو من المنقطعين الهالكين. '.repeat(7);
  window.__tx = [];
  const S = { topic: [{ k: 'books', t: 'من كتب أهل العلم', items: [{ head: 'منزلة الصدق', text: long, src: 'مدارج السالكين', by: 'ابن القيم', at: 'ج ٢، ص ٦٢٧', page: [199, 1358] }, { text: 'نصّ <img src=x onerror="window.__xss=1"> قصير', src: 'المدخل', by: 'ابن الحاج', at: 'ج ٣، ص ٦٠', page: [11406, 700] }] },
      { k: 'sheikh', t: 'من دروس الشيخ أحمد السيد', note: 'نصّ مفرَّغ من المحاضرات، ففيه لغة المشافهة.', items: [{ text: 'وكما يكون بالجوارح. طيب، من يأتي بدليل على الصدق الذي باللسان؟', src: 'محاضرة «الصدق مع الله»', at: 'الدقيقة ١٥:٤٥' }] },
      { k: 'enc', t: 'أحاديث ثابتة في الموضوع', items: [{ text: '«عليكم بالصدق، فإنّ الصدق يهدي إلى البرّ»', src: 'متفق عليه', tag: 'صحيح', more: 'شرح الحديث.' }] }],
    verify: [{ k: 'takhrij', t: 'كلام أهل العلم في تخريجه', note: 'الحكم منقول من كلامهم.', items: [{ text: 'حديث «اطلبوا العلم ولو بالصين»: أسانيده ضعيفة.', src: 'تخريج أحاديث الإحياء', by: 'العراقي', at: 'ص ١٦', page: [1, 1] }] }],
    tafsir: [{ k: 'tafsir', t: 'من كتب التفسير', items: [{ text: long, src: 'تفسير القرطبي', by: 'القرطبي', at: 'ج ١، ص ٣٧١', tag: 'مالكيّ', page: [2, 2] }] }] };
  window.MurtaqaCloud = { ask: async () => { window.__asked = 1; }, aiReady: async () => false, texts: async (p) => { window.__tx.push(p); await new Promise(r => setTimeout(r, 60));
    if (p.q === 'خطأ') throw new Error('تعذّر البحث الآن.'); if (p.q === 'لا شيء') return { sections: [] };
    if (p.mode === 'page') return { page: { text: 'سطر أوّل من الصفحة ' + p.p + '\\n' + long, src: 'مدارج السالكين', by: 'ابن القيم', at: 'ج ٢، ص ' + p.p, next: p.p + 1 } };
    return { sections: S[p.mode] }; },
    voiceReady: async () => !!window.__fine, voice: async (b, mode) => { window.__vc = { size: b.size, type: b.type, mode }; await new Promise(r => setTimeout(r, 400)); const v = window.__vr; if (v === 'down') { window.__fine = 0; throw Object.assign(new Error('تعذّر السمع الدقيق الآن.'), { code: 'voice' }); } return v; } };
  // ميكروفون وهميّ: يعيد عبارتين على جلستين، والثانية تراكميّة كما في أندرويد
  window.__rec = []; 
  window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__rec.push(this); const me = window.__rec.length, L = window.__script?.[me - 1]; if (L === 'deny') return setTimeout(() => { this.onerror({ error: 'not-allowed' }); this.onend(); }, 20);
    if (L) setTimeout(() => this.onresult({ results: L.map(t => [{ transcript: t }]) }), 20); if (L) setTimeout(() => { if (!this.x) this.onend(); }, 60); }
    stop() { this.x = 1; setTimeout(() => this.onend(), 10); } abort() { this.x = 1; window.__aborted = (window.__aborted || 0) + 1; } };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null };
})();`;
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), ctx = await br.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone', 'clipboard-read', 'clipboard-write'] });
  await ctx.route(/^https:/, r => r.fulfill({ body: '' })); await ctx.addInitScript(MOCK);
  const pg = await ctx.newPage(), errors = [], fails = [];
  pg.on('pageerror', e => errors.push(e.message)); pg.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
  const T = (s) => pg.locator(s).innerText(), shot = (n) => pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
  const ask = async (q) => { await pg.fill('#la-q', q); await pg.click('#la-go'); await pg.waitForFunction(() => !document.querySelector('#la-go').disabled); };
  await pg.goto('http://localhost:8838/'); await pg.waitForSelector('#app:not(.hidden)');
  await pg.evaluate(() => Murtaqa.go('library', 'ask')); await pg.waitForSelector('#la-q');
  ok(!/غير مفعَّل/.test(await T('.lib-ask')), 'لا عبارة «غير مفعَّل»');
  await ask('الصدق'); let t = await T('#lar');
  ok(/مدارج السالكين، ابن القيم، ج ٢، ص ٦٢٧/.test(t) && /الصدق مع الله»، الدقيقة ١٥:٤٥/.test(t) && /صحيح/.test(t), 'النصوص بمصادرها: كتاب ودرس وحديث');
  ok(/دلائل/.test(t) && /نقاية/.test(t) && /HadeethEnc/.test(t), 'ذكر المصدرين كما تشترط شروطهما');
  ok(await pg.locator('#lar a[href^="http"]').count() === 0, 'لا روابط إلى الخارج');
  ok(!(await pg.evaluate(() => window.__xss)), 'النصّ مهرَّب');
  ok(await pg.locator('.tx-more').count() === 1, '«بقيّة النصّ» للطويل وحده'); await shot('texts-topic');
  await pg.click('.tx-more'); ok(await pg.locator('.tx-t').first().evaluate(e => e.scrollHeight <= e.clientHeight + 4), 'يُفتح النصّ كاملًا');
  await pg.locator('[data-txc]').first().click(); ok(/مدارج السالكين، ابن القيم، ج ٢، ص ٦٢٧$/.test(await pg.evaluate(() => navigator.clipboard.readText())), 'النسخ مع المصدر');
  await pg.locator('[data-txp]').first().click(); await pg.waitForSelector('.tx-pg'); ok(/الصفحة 1358/.test(await T('.tx-pg')), 'قراءة الصفحة داخل التطبيق'); await pg.waitForTimeout(500); await pg.screenshot({ path: OUT + '/texts-page.png' });
  await pg.click('[data-nx]'); await pg.waitForFunction(() => /الصفحة 1359/.test(document.querySelector('.tx-pg')?.innerText || '')); ok(true, 'الصفحة التالية');
  await pg.evaluate(() => Murtaqa.go('rawahil')); await pg.waitForTimeout(300); await pg.keyboard.press('Escape'); await pg.evaluate(() => Murtaqa.go('library', 'ask')); await pg.waitForSelector('#lar .tx');
  ok(true, 'تبقى النتائج عند العودة');
  await ask('لا شيء'); ok(/لم أجد نصًّا قريبًا/.test(await T('#lar')), 'عند الخلوّ: إرشاد');
  await ask('خطأ'); ok(/تعذّر البحث/.test(await T('#lar')) , 'عند الخطأ: رسالة، والزرّ يعود');
  // الإملاء بالصوت
  const mic = async (script) => { await pg.evaluate((s) => { window.__rec.length = 0; window.__script = s; }, script); await pg.click('#la-mic'); };
  const n0 = await pg.evaluate(() => window.__tx.length);
  await mic([['عندي شاب بدأ يتكاسل عن الصلاة بسبب رفقة السوء'], ['وأريد', 'وأريد موضوعا عن', 'وأريد موضوعا عن الصحبة الصالحة']]);
  ok(await pg.isVisible('#la-rec') && !(await pg.isVisible('#la-go')), 'يظهر «أسمعك» وزرّا «تمّ» و«إلغاء»');
  await pg.waitForFunction(() => /الصالحة$/.test(document.querySelector('#la-q').value)); await pg.screenshot({ path: OUT + '/texts-mic.png' });
  ok(await pg.evaluate(() => { const b = document.querySelector('#la-done').getBoundingClientRect(); return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.id === 'la-done'; }), 'زرّ «تمّ» ظاهر فوق شريط التنقّل');
  await pg.click('#la-done'); await pg.waitForSelector('.la-tp'); await pg.waitForFunction(() => !document.querySelector('#la-go').disabled);
  const said = await pg.inputValue('#la-q'); ok(said === 'عندي شاب بدأ يتكاسل عن الصلاة بسبب رفقة السوء وأريد موضوعا عن الصحبة الصالحة', 'النصّ المسموع بلا تكرار: ' + said);
  const tx = await pg.evaluate((n) => window.__tx.slice(n), n0); ok(tx.length === 1 && tx[0].q === 'الصحبة', 'يُرسل الموضوع المطلوب وحده لا الكلام كلّه: ' + JSON.stringify(tx));
  ok((await pg.locator('.la-tp button').allInnerTexts()).join() === 'الصحبة,الفتور,المحافظة على الصلاة', 'بقيّة الموضوعات بضغطة'); await pg.waitForTimeout(300); await pg.screenshot({ path: OUT + '/texts-said.png' });
  await pg.locator('.la-tp button').nth(1).click(); await pg.waitForFunction(() => !document.querySelector('#la-go').disabled); ok((await pg.evaluate(() => window.__tx.at(-1).q)) === 'الفتور' && (await pg.locator('.la-tp .on').innerText()) === 'الفتور', 'الانتقال إلى موضوع آخر');
  await mic([['كلام']]); await pg.waitForTimeout(40); await pg.click('#la-x'); ok((await pg.inputValue('#la-q')) === said && await pg.isVisible('#la-go'), '«إلغاء» يعيد ما كان مكتوبًا');
  await mic(['deny']); await pg.waitForSelector('#la-err:not([hidden])'); ok(/لم يُؤذن للميكروفون/.test(await T('#la-err')) && await pg.isVisible('#la-go'), 'رفض الإذن: رسالة واضحة');
  await mic([]); await pg.evaluate(() => window.__rec[0].onend()); await pg.waitForFunction(() => window.__rec.length === 2); await pg.evaluate(() => window.__rec[1].onend()); await pg.waitForSelector('#la-err:not([hidden])'); ok(/لم أسمع شيئًا/.test(await T('#la-err')), 'الصمت: يُغلق الميكروفون وحده');
  await mic([]); const ab = await pg.evaluate(() => window.__aborted); await pg.click('[data-am=verify]'); ok((await pg.evaluate(() => window.__aborted)) > ab, 'يُغلق الميكروفون عند ترك الصفحة');
  await pg.click('[data-am=topic]'); await mic([]); const ab2 = await pg.evaluate(() => window.__aborted); await pg.evaluate(() => Murtaqa.go('rawahil')); await pg.waitForFunction((n) => window.__aborted > n, ab2); ok(true, 'يُغلق عند فتح صفحة أخرى'); await pg.evaluate(() => Murtaqa.go('library', 'ask')); await pg.waitForSelector('#la-mic');
  // السمع الأدقّ: تسجيل يُكتب ويُفهم في الخادم
  await pg.evaluate(() => { window.__fine = 1; window.__vr = { text: 'أريد كلام على الصحبة، والدراري راهم فاترين شوية هاذ الأيام', topics: ['الصحبة الصالحة', 'الفتور'] }; Murtaqa.go('hub'); }); await pg.waitForTimeout(200);
  await pg.evaluate(() => Murtaqa.go('library', 'ask')); await pg.waitForSelector('#la-mic'); await pg.waitForTimeout(200); await pg.evaluate(() => { window.__rec.length = 0; });
  await pg.click('#la-mic'); await pg.waitForFunction(() => /0:0[1-9]/.test(document.querySelector('#la-sec')?.textContent)); await shot('texts_rec');
  ok(!(await pg.evaluate(() => window.__rec.length)), 'السمع الأدقّ لا يستعمل سمع المتصفّح'); await pg.click('#la-done'); await pg.waitForFunction(() => /أكتب كلامك/.test(document.querySelector('#la-say').textContent)); ok(!(await pg.isVisible('#la-done')) && await pg.isVisible('#la-x'), 'أثناء الانتظار: «إلغاء» وحده'); await shot('texts_rec_wait');
  await pg.waitForFunction(() => document.querySelectorAll('#la-top button').length === 2); await pg.waitForFunction(() => !document.querySelector('#la-go').disabled);
  const vc = await pg.evaluate(() => window.__vc), q1 = await pg.evaluate(() => window.__tx.at(-1).q);
  ok(vc.size > 800 && /^audio\/(webm|mp4|ogg)$/.test(vc.type) && q1 === 'الصحبة الصالحة' && /فاترين/.test(await pg.inputValue('#la-q')), 'يُكتب كلامه في الخانة ويُبحث في الموضوع الذي فُهم ' + JSON.stringify(vc)); await shot('texts_fine');
  await pg.click('#la-top button:nth-of-type(2)'); await pg.waitForFunction(() => window.__tx.at(-1).q === 'الفتور' && !document.querySelector('#la-go').disabled); ok(true, 'ولكلّ موضوع زرّ');
  await pg.fill('#la-q', 'برّ الوالدين'); await pg.click('#la-go'); await pg.waitForFunction(() => window.__tx.at(-1).q === 'برّ الوالدين' && !document.querySelector('#la-go').disabled); ok(true, 'ومن عدّل النصّ بحث التطبيق فيما كتبه');
  const nV = await pg.evaluate(() => { window.__vc = null; return window.__tx.length; }); await pg.click('#la-mic'); await pg.waitForTimeout(1200); await pg.click('#la-x'); await pg.waitForTimeout(300);
  ok(await pg.evaluate((n) => !window.__vc && window.__tx.length === n, nV) && await pg.inputValue('#la-q') === 'برّ الوالدين', 'الإلغاء: لا يُرسل شيء ويعود ما كان مكتوبًا');
  await pg.evaluate(() => { window.__vr = { text: '', topics: [] }; }); await pg.click('#la-mic'); await pg.waitForTimeout(1300); await pg.click('#la-done'); await pg.waitForSelector('#la-err:not([hidden])'); ok(/لم أسمع/.test(await T('#la-err')), 'تسجيل بلا كلام: رسالة');
  await pg.evaluate(() => { window.__vr = 'down'; }); await pg.click('#la-mic'); await pg.waitForTimeout(1300); await pg.click('#la-done'); await pg.waitForSelector('#la-err:not([hidden])'); ok(/يسمعك المتصفّح/.test(await T('#la-err')), 'تعطّلت الخدمة: يُخبَر'); await pg.waitForTimeout(100);
  await mic([['حديث عن الصدق']]); await pg.waitForFunction(() => /الصدق/.test(document.querySelector('#la-q').value)); await pg.click('#la-done'); ok(true, '... والضغطة التالية بسمع المتصفّح'); await pg.waitForFunction(() => /الصدق/.test(window.__tx.at(-1).q) && !document.querySelector('#la-go').disabled);
  const G = await pg.evaluate(() => ['صلاة المسافر', 'هل يجوز للمسافر أن يجمع بين الصلاتين في الحافلة قبل الوصول', 'أريد درسا عن الهجرة النبوية وما فيها من العبر للشباب'].map(q => Murtaqa.lib.gist(q)[0]));
  ok(G[0] === 'صلاة المسافر' && /للمسافر/.test(G[1]) && /^الهجرة النبوية/.test(G[2]), 'فهم الموضوع: ' + G.join(' | '));
  await pg.click('[data-am=verify]'); await ask('اطلبوا العلم ولو بالصين'); ok(/أسانيده ضعيفة/.test(await T('#lar')) && (await pg.evaluate(() => window.__tx.at(-1).mode)) === 'verify', 'التحقّق من حديث'); await shot('texts-verify');
  await pg.evaluate(() => Murtaqa.lib.ayahModal(2, 45)); await pg.waitForSelector('[data-ayx]'); await pg.waitForTimeout(200); await pg.click('[data-ayx]'); await pg.waitForSelector('[data-ayout] .tx');
  ok(/تفسير القرطبي/.test(await T('[data-ayout]')), 'بيان الآية من التفاسير'); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/texts-ayah.png' });
  ok(!(await pg.evaluate(() => window.__asked)), 'لا يُطلب المساعد بلا مفتاح');
  ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'لا تمرير أفقيّ');
  ok(!errors.length, 'لا أخطاء ' + errors.slice(0, 3).join(' | '));
  console.log(fails.length ? fails.length + ' FAIL' : 'ALL OK'); await br.close(); srv.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
