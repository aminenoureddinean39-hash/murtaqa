// تجربة التسجيل بالصوت: فهم الكلام وحده، ثمّ الصفحة بميكروفون مُحاكى
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const H = require('../web-src/pages/voice.js');
const P = 'أنس العيادي|يوسف قريشي|محمد بلقاسم|محمد رابحي|عبد الرحمن زروقي|إلياس حمدي|زكرياء مناصر|أيوب سعيدي|إسحاق طالبي|ياسين بوزيد'.split('|').map(x => { const a = x.split(' '); return { last: a.pop(), first: a.join(' ') }; });
const n = ['أنس', 'يوسف', 'محمدب', 'محمدر', 'عبدالرحمن', 'إلياس', 'زكرياء', 'أيوب', 'إسحاق', 'ياسين'];
let bad = 0;
const ok = (c, t) => { console.log((c ? 'PASS ' : 'FAIL ') + t); if (!c) bad++; };
const T = (t, want, o = {}) => {
  const r = H.parse(t, P, o);
  const g = [r.all ? 'كل' + r.all : '', ...Object.entries(r.set).map(([i, k]) => n[i] + k + (r.why[i] ? '/' + r.why[i] : '')), ...r.ask.map(a => '؟' + a.k), r.only ? 'فقط' : '', ...r.other.map(x => '#' + x), !r.any && r.verb ? 'فعل' + r.verb : '', !r.any && r.bare ? 'عام' + r.bare.k : ''].filter(Boolean).join(' ');
  ok(g === want, `«${t}» ${g}${g === want ? '' : ' / المنتظر: ' + want}`);
};
T('حضر الجميع إلا أنس ويوسف', 'كلP أنسA يوسفA'); T('حضر الجميع', 'كلP'); T('كلهم جاو', 'كلP'); T('ما غاب حتى واحد', 'كلP'); T('لا يوجد غياب', 'كلP'); T('لم يغب أحد', 'كلP');
T('الكل حضر ما عدا زكريا وأيوب وعبد الرحمان', 'كلP عبدالرحمنA زكرياءA أيوبA');
T('غاب أنس ويوسف مريض', 'أنسA يوسفE/مرض'); T('أنس ما جاش ويوسف مريض', 'أنسA يوسفE/مرض'); T('أنس ويوسف لم يحضرا', 'أنسA يوسفA'); T('أنس ويوسف ماجاوش', 'أنسA يوسفA');
T('غاب محمد', '؟A'); T('غاب محمد بلقاسم', 'محمدبA'); T('غاب بلقاسم وتأخر ياسين', 'محمدبA ياسينL');
T('كلهم حضروا غير إلياس غاب وإسحاق جا متأخر', 'كلP إلياسA إسحاقL'); T('حضر أنس ويوسف وأيوب فقط', 'أنسP يوسفP أيوبP فقط');
T('غاب أحمد', '#احمد فعلA'); T('حضر جميع الشباب الا خالد ويوسف هو السعيد', 'كلP يوسفA #خالد #سعيد'); T('غاب وليد', '#وليد فعلA'); T('غاب اثنان', 'فعلA'); T('يوسف غائب بعذر', 'يوسفE'); T('غاب يوسف بعذر', 'يوسفE'); T('غاب يوسف بدون عذر', 'يوسفN');
T('حضر أنس وغاب يوسف', 'أنسP يوسفA'); T('إلياس مسافر وأيوب مريض والباقي حضروا كلهم', 'كلP إلياسE/سفر أيوبE/مرض'); T('الغائبون أنس وإسحاق', 'أنسA إسحاقA');
T('قاع جاو الا ياسين', 'كلP ياسينA'); T('ما حضر أحد', 'كلA'); T('غاب الجميع إلا أنس', 'كلA أنسP'); T('حضر كل الطلاب باستثناء عبد الرحمن زروقي ومحمد رابحي', 'كلP محمدرA عبدالرحمنA');
const e = { ctx: 'exc', def: 'E' };
T('يوسف مريض', 'يوسفE/مرض', e); T('لا', 'عامN', e); T('نعم', 'عامE', e); T('يوسف نعم وأنس لا', 'أنسN يوسفE', e); T('يوسف فقط', 'يوسفE فقط', e); T('أنس بدون عذر ويوسف مسافر', 'أنسN يوسفE/سفر', e); T('بدون عذر', 'عامN', e); T('كلاهما مريض', 'عامE', e); T('مريض', 'عامE', e);
const h = { ctx: 'hifz', def: 'A' };
T('نعم حفظوا كلهم', 'كلP', h); T('كلهم حفظوا إلا أيوب', 'كلP أيوبA', h); T('أيوب ما حفظش', 'أيوبA', h); T('ما حفظ حتى واحد', 'كلA', h); T('حفظ الجميع ما عدا ياسين وإلياس', 'كلP إلياسA ياسينA', h); T('لم يحفظ أيوب وإسحاق', 'أيوبA إسحاقA', h);
ok(H.pick([2, 3], P, 'رابحي') === 3 && H.pick([2, 3], P, 'محمد بلقاسم') === 2 && H.pick([2, 3], P, 'الثاني') === 3 && H.pick([2, 3], P, 'لا أدري') === null, 'التمييز بين متشابهَي الاسم');

const ROOT = path.join(__dirname, '../web-src/pages'), TYPE = { '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0]);
  try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'text/html; charset=utf-8' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
function mock(no) {
  window.__say = []; window.__q = [];
  Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, getVoices: () => [], speak(u) { window.__say.push(u.text); setTimeout(() => u.onend && u.onend(), 5); } } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  const R = no ? undefined : function () {
    this.stop = this.abort = () => {};
    this.start = () => { const x = window.__q.shift(); setTimeout(() => {
      if (x == null || x.err) { this.onerror({ error: x ? x.err : 'no-speech' }); return this.onend(); }
      const a = [].concat(x).map(t => ({ transcript: t })); a.isFinal = true; this.onresult({ results: [a] }); this.onend(); }, 15); };
  };
  window.SpeechRecognition = window.webkitSpeechRecognition = R;
}
srv.listen(8834, async () => {
  const br = await chromium.launch(), D = process.env.SHOT;
  const open = async (no) => { const c = await br.newContext({ viewport: { width: 360, height: 780 } }), p = await c.newPage(); p.setDefaultTimeout(8000); p.errs = []; p.on('pageerror', x => p.errs.push(x.message));
    await p.addInitScript(mock, !!no); await p.goto('http://localhost:8834/voice.html'); return p; };
  const queue = (p, l) => p.evaluate(l => { window.__q = l; }, l), txt = (p, s) => p.innerText(s), shot = async (p, f, full) => { if (D) { await p.waitForTimeout(600); await p.screenshot({ path: `${D}/${f}.png`, fullPage: !!full }); } };
  const say = async (p, t) => { await p.fill('#txt', t); await p.press('#txt', 'Enter'); await p.waitForTimeout(60); };
  try {
    let p = await open(); await shot(p, 'v1', true);
    await queue(p, ['حضر الجميع إلا أنس ومحمد', 'رابحي', 'أنس مريض', 'فضل الصدق مع الله', 'كلهم حفظوا إلا أيوب', 'لا شكرا']); await p.click('#start'); await p.waitForSelector('#res:not([hidden])');
    const said = await p.evaluate(() => window.__say); ok(/أيّ محمد تقصد/.test(said[1]) && /عذر/.test(said[2]) && /مادّة/.test(said[3]) && /حفظ الجميع/.test(said[4]), 'يسأل عن كلّ ناقص بدوره');
    const roll = await p.evaluate(() => [...document.querySelectorAll('#roll .p')].map(b => b.children[0].textContent + '=' + b.children[1].textContent).join('|'));
    ok(['أنس العيادي=غائب بعذر (مرض)', 'محمد رابحي=غائب', 'محمد بلقاسم=حاضر · حفظ', 'أيوب سعيدي=حاضر · لم يحفظ'].every(x => roll.split('|').includes(x)), 'الاستمارة كما قيل');
    ok(await p.evaluate(() => document.getElementById('mat').textContent === 'فضل الصدق مع الله' && document.getElementById('note').textContent === 'لا شيء'), 'المادّة والملاحظة'); ok(/6 من 6/.test(await txt(p, '#score')), 'النتيجة');
    await p.click('[data-r="1"]'); ok(/5 من 6/.test(await txt(p, '#score')), 'وله أن يحكم بالخطأ'); await shot(p, 'v3', true); ok(!p.errs.length, 'بلا أخطاء ' + (p.errs[0] || '')); await p.context().close();

    p = await open(); await queue(p, ['الجو جميل', ['غاب الياسمين', 'غاب إلياس']]); await p.click('#start'); await p.waitForSelector('#warn:not([hidden])');
    ok(/لم أفهم/.test(await txt(p, '#chat')) && /هل لإلياس عذر/.test(await txt(p, '#chat')), 'يعيد السؤال، ويختار الاحتمال الأقرب إلى أسماء الفوج'); await shot(p, 'v2');
    ok(/لم أسمع/.test(await txt(p, '#warn')), 'والصمت لا يُحسب جوابًا'); await p.evaluate(() => { document.getElementById('auto').checked = false; });
    await say(p, 'بلا عذر'); ok(/سجّلتُ الغياب بلا عذر/.test(await txt(p, '#chat')), 'والكتابة تُغني عن الصوت'); await p.click('.p[data-i="0"]'); ok(/غائب/.test(await txt(p, '.p[data-i="0"]')), 'واللمس يصحّح');
    for (let i = 0; i < 3; i++) { await p.click('#skip'); await p.waitForTimeout(60); } ok(await p.isVisible('#res'), 'والتخطّي يُتمّ الحصّة'); ok(!p.errs.length, 'بلا أخطاء ' + (p.errs[0] || '')); await p.context().close();

    p = await open(); await queue(p, [{ err: 'not-allowed' }]); await p.click('#start'); await p.waitForSelector('#warn:not([hidden])'); ok(/لم يُؤذن/.test(await txt(p, '#warn')), 'رفض الميكروفون: يشرح البديل');
    await p.evaluate(() => { document.getElementById('auto').checked = false; });
    await say(p, 'غاب أحمد'); ok(/لا أجد «أحمد»/.test(await txt(p, '#chat')), 'اسم ليس في الفوج لا يُحمَل على شبيهه');
    await say(p, 'حضر أنس ويوسف وأيوب'); ok(/وهل غاب البقيّة/.test(await txt(p, '#chat')), 'ذُكر بعضهم فقط: يسأل عن البقيّة'); await say(p, 'نعم'); ok((await p.$$('.p.A')).length === 7, 'والبقيّة غائبون');
    await say(p, 'كلهم بلا عذر'); await say(p, 'التوكل'); ok(/حفظ الجميع/.test(await txt(p, '#chat')), 'ثمّ يتابع'); ok(!p.errs.length, 'بلا أخطاء ' + (p.errs[0] || '')); await p.context().close();

    // من تجربة حقيقيّة: أسماء من خارج الفوج، وجواب لم يُفهم
    p = await open(); await p.evaluate(() => { document.getElementById('auto').checked = false; }); await p.click('#start'); await say(p, 'حضر جميع الشباب الا خالد ويوسف والسعيد');
    ok(/لا أجد «خالد» و«السعيد» في الفوج/.test(await txt(p, '#chat')), 'ومن ليس في الفوج يُذكر ولا يُسقط بصمت'); await say(p, 'بلا عذر'); await say(p, 'الصدق'); await say(p, 'لا'); ok(/من الذي لم يحفظ/.test(await txt(p, '#chat')) && await p.isVisible('#pick'), '«لا» وحدها: يسأل من، ويعرض الأسماء'); await shot(p, 'v5');
    await p.click('#pick [data-n="3"]'); await p.click('#pick [data-ok]'); ok(/لم يحفظ محمد رابحي/.test(await txt(p, '#chat')) && !(await p.isVisible('#pick')), 'واللمس يُغني إن لم يُفهم الصوت'); ok(!p.errs.length, 'بلا أخطاء ' + (p.errs[0] || '')); await p.context().close();
    // اختبار السمع باللغتين
    p = await open(); await p.click('#t-start'); await shot(p, 'v4'); const L = ['حضر الجميع إلا أنس ويوسف', 'غاب إلياس وتأخر أيوب', 'كلهم حفظوا إلا ياسين', 'غاب محمد رابحي بلا عذر', 'مادة الحصة فضل الصدق مع الله', 'كان الفوج منضبطا والتفاعل جيدا'];
    await queue(p, L.flatMap((x, i) => [x, i === 5 ? 'كان الفوج' : x])); for (let i = 0; i < 12; i++) { await p.waitForFunction(() => !document.getElementById('t-go').disabled); await p.click('#t-go'); await p.waitForTimeout(45); }
    await p.waitForSelector('#t-res:not([hidden])'); const sm = await txt(p, '#t-sum'); ok(/100٪/.test(sm) && /9\d٪/.test(sm) && (sm.match(/وفهم 4 من 4/g) || []).length === 2, 'اختبار السمع: نسبة لكلّ لغة ' + sm.replace(/\s+/g, ' ')); await shot(p, 'v6', true); ok(!p.errs.length, 'بلا أخطاء ' + (p.errs[0] || '')); await p.context().close();

    p = await open(true); ok(await p.isVisible('#nosr'), 'متصفّح لا يدعم الصوت: يقول ذلك'); await p.click('#start'); ok(!(await p.isVisible('#mic')) && await p.isVisible('#txt'), 'ويبقى الحوار كتابةً'); await p.context().close();
  } catch (x) { ok(false, x.stack.split('\n').slice(0, 5).join(' ')); }
  await br.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
});
