// تجربة التسجيل بالصوت: صفحة قائمة بنفسها، بأسماء وهميّة. لا تقرأ من التطبيق شيئًا ولا تحفظ شيئًا.
// الجزء الأوّل (Hear) فهم الكلام بلا شاشة، ليُختبر وحده وليُنقل إلى التطبيق إن نجحت التجربة.
const Hear = (() => {
  const norm = (s) => String(s || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '')
    .replace(/[^\u0621-\u064A0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const dist = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = r; } return p[b.length]; };
  // أسماء شائعة قريبة من غيرها: إن قيلت بلفظها فهي هي، ولا تُحمَل على اسم يشبهها في الفوج
  const OTHER = new Set('احمد محمود حمد حامد حميد انيس ياسر ادريس ايمن امين سعيد سعد خالد وليد عمر عمار علي بلال حمزه ابراهيم اسماعيل كريم رضا سامي مراد نبيل طارق'.split(' '));
  const A = '[\\u0621-\\u064A]*', re = (s) => new RegExp('(^|\\s)[وف]?(?:' + s + ')(?=\\s|$)', 'g');
  const NOONE = '(حتي واحد|حتي احد|حتي حد|اي احد|احد|حد|والو|واحد)';
  // [العبارة، ما تعنيه]. الترتيب مقصود: الأطول أوّلًا
  const PH = [
    [`(لم يغب|ما غاب|ما غابش|مغابش|ماغاب|لا يوجد) ${NOONE}`, 'ALLP'], ['(لا يوجد|ما كانش|ماكانش|مكانش|بلا|لا) (غياب|غيابات|غايبين|غايب)', 'ALLP'],
    [`(لم يتاخر|ما تاخر|ماتاخر) ${NOONE}`, ''],
    [`(لم يحضر|ما حضر|ما جا|ماجا|لم يات) ${NOONE}`, 'ALLA'], ['(غاب|غابوا|غابو) (الجميع|الكل|كلهم)', 'ALLA'],
    ['(بدون|بلا|من غير|من دون|بغير|دون) (اي )?(عذر|سبب)|(غير|ليس|ماهوش|ماشي) (معذور|معذورين)|(ما|ليس|لا) (عنده|عندهم|له|لهم|لديه) (اي )?عذر|(ما ?عندوش|ما ?عندهمش|معندوش) (عذر|سبب)', 'NOx'],
    [`(ما|لم|لا|ما ?قدرش|لم يستطع ان) ?(حضر${A}|جاش|جاوش|جاوا|جاو|جا|يحضر${A}|يات|ياتوا|ياتيا|يجي${A})|ماجا${A}|مجاش|مجاوش|محضر(ش|وش)|ما ?كانش`, 'Av'],
    ['ما عدا|ماعدا|فيما عدا|عدا|الا|ما خلا|من غير|غير|باستثنا|سوي|ناقص', 'EXC'],
    ['(كل|جميع) (الطلاب|الطلبه|المتربين|الاعضا|الاولاد|الشباب|الفوج)|الجميع|جميعهم|جميعا|كلهم|الكل|كاملين|كامل|قاع|الفوج كامل', 'ALL'],
    ['فقط|برك|وحده|وحدهم|لا غير', 'ONLY'],
    ['(غاب|غابوا|غابو|غابا|يغيب|تغيب|تغيبوا|تخلف|تخلفوا|الغياب|غياب)', 'Av'], ['غايب|الغايب', 'Aa'], ['غايبين|غايبون|غايبان|الغايبين|الغايبون|الغايبان', 'Ap'],
    ['تاخر|تاخروا|تاخرو|تاخرا', 'Lv'], ['(حضر|جا|وصل|دخل) متاخر|متاخر|المتاخر', 'La'], ['متاخرين|متاخرون|متاخران|المتاخرون|المتاخرين', 'Lp'],
    ['مريض|مرض|مرضان', 'Ea:مرض'], ['مرضي|مراض|مريضان|مريضين', 'Ep:مرض'], ['مسافر|سافر', 'Ea:سفر'], ['مسافرين|سافروا|مسافران', 'Ep:سفر'],
    ['(عنده|عندو|له|لديه) (عذر|ظرف|ظروف)|بعذر|معذور|استاذن|مستاذن|عذره (مقبول|معروف)', 'Ea'], ['(عندهم|لهم|لهما|لديهم) (عذر|اعذار)|معذورين|معذوران|معذورون|استاذنوا|استاذنا|باعذار|كلاهما', 'Ep'],
    ['حضر|حضروا|حضرو|حضرا|جا|جاو|جاوا|الحضور|حضور|كان حاضر', 'Pv'], ['حاضر|موجود|كاين', 'Pa'], ['حاضرين|حاضرون|حاضران|موجودين|كاينين', 'Pp']
  ].map(([p, k]) => [re(p), k]);
  // للحفظ: نُرجع عباراته إلى عبارات الحضور، فيُفهم بالقواعد نفسها
  const hifz = (t) => norm(t).replace(re(`(ما|لم) ?(حفظ|حفض)(ش|وش)? ${NOONE}|لم يحفظ ${NOONE}`), ' ما حضر احد ').replace(re('(ما|لم|لا|م) ?(حفظ|حفض|يحفظ|يحفض)' + A + `|ما ?كمل${A}|لم يكمل${A}|لم يتم${A}`), ' غاب ').replace(re(`(حفظ|حفض|يحفظ|اتم|كمل)${A}`), ' حضر ');

  // الأسماء: الاسم وحده، أو مع اللقب، أو اللقب وحده؛ ومن اشترك اسمه مع غيره عاد بهما معًا
  function nameAt(tk, i, list, strict) {
    let best = null;
    for (let n = Math.min(4, tk.length - i); n >= 1 && !best; n--) {
      const raw = tk.slice(i, i + n).join(''), forms = [raw]; if (/^[وفبلك]/.test(raw)) forms.push(raw.slice(1)); for (const f of [...forms]) if (/^ال/.test(f)) forms.push(f.slice(2));
      let sc = 99, ids = [];
      for (const m of list) for (const w of m.w) for (const f of forms) {
        if (Math.abs(f.length - w.length) > 2) continue;
        const d = f === w ? 0 : strict || OTHER.has(f) || w.length < 4 || f.length < 4 || f[0] !== w[0] ? 99 : dist(f, w), max = w.length >= 9 ? 2 : 1;
        if (d > max) continue; if (d < sc) { sc = d; ids = [m.id]; } else if (d === sc && !ids.includes(m.id)) ids.push(m.id);
      }
      if (ids.length) best = { ids, n, sc };
    }
    return best;
  }
  const prep = (people) => people.map((p, id) => { const [a, b] = [norm(p.first).replace(/ /g, ''), norm(p.last).replace(/ /g, '')]; return { id, w: [a, a + b, b] }; });

  /* people: [{first,last}] ← {set:{id:'P'|'A'|'L'|'E'|'N'}, why:{id:نصّ}, all, only, ask:[[ids],حال], other:[أسماء ليست في الفوج], any} */
  function parse(text, people, { ctx = 'att', def = null } = {}) {
    let t = ' ' + (ctx === 'hifz' ? hifz(text) : norm(text)) + ' ';
    const list = prep(people), marks = [];
    if (ctx === 'exc') t = t.replace(re('لا|كلا|ليس|ماعندوش|ما عندوش'), ' §N ').replace(re('نعم|ايه|اي|واه|اجل|بلي'), ' §Y ');
    for (const [r, k] of PH) t = t.replace(r, () => { marks.push(k); return ` §${marks.length - 1} `; });
    const tk = t.trim().split(/\s+/).filter(Boolean), out = { set: {}, why: {}, all: null, only: false, ask: [], other: [], any: false, neg: false, far: 0 };
    let run = [], last = null, lead = false, just = null, got = [];
    const give = (nm, k, why) => { out.any = true; if (nm.ids.length > 1) { nm.k = k; nm.why = why; if (!out.ask.includes(nm)) out.ask.push(nm); } else { out.set[nm.ids[0]] = k; if (why) out.why[nm.ids[0]] = why; got.push(nm.ids[0]); } };
    const flush = () => { if (run.length && last) run.forEach(n => give(n, last.k, last.why)); run = []; };
    for (let i = 0; i < tk.length;) {
      const m = /^§(.+)$/.exec(tk[i]);
      if (!m) { const nm = nameAt(tk, i, list); if (nm) { run.push(nm); out.far += nm.sc; i += nm.n; just = null; } else { const w = [tk[i], tk[i].replace(/^ال/, ''), tk[i].replace(/^و(ال)?/, '')].find(x => OTHER.has(x)); if (w && !out.other.includes(w)) out.other.push(w); i++; } continue; }
      i++;
      let k = m[1] === 'N' ? 'Na' : m[1] === 'Y' ? 'Ea' : marks[+m[1]], why = ''; if (!k) continue;
      [k, why = ''] = k.split(':'); if (k === 'NOx') k = 'Na';
      if (k === 'ALLP') { out.all = 'P'; out.any = true; continue; } if (k === 'ALLA') { out.all = 'A'; out.any = true; continue; }
      if (k === 'ALL') { out.all = last && last.k === 'A' && !run.length ? 'A' : 'P'; out.any = true; continue; }
      if (k === 'ONLY') { out.only = true; continue; }
      if (k === 'EXC') { flush(); last = { k: out.all === 'A' ? 'P' : 'A', why: '' }; lead = true; out.neg = true; just = null; continue; }
      const c = { k: k[0], why }, kind = k[1]; if (run.length) got = []; if (c.k === 'A') out.neg = true;
      if (kind === 'v') { if (run.length && !lead) { run.forEach(n => give(n, c.k, why)); run = []; last = c; lead = false; just = 'v'; } else { flush(); last = c; lead = true; just = null; } }
      else if (run.length) { if (kind === 'p') run.forEach(n => give(n, c.k, why)); else { const z = run.pop(); if (lead) flush(); else run.forEach(n => give(n, c.k, why)); give(z, c.k, why); }
        just = 'a'; run = []; last = c; lead = false; }
      // «يوسف غائب بعذر»: وصفٌ يلحق من ذُكروا قبله مباشرة
      else if (just && 'ENL'.includes(c.k)) { for (const id of got) { out.set[id] = c.k; if (why) out.why[id] = why; } }
      else { last = c; lead = true; if (c.k === 'E' || c.k === 'N') out.bare = c; }
    }
    if (run.length) { if (last) flush(); else if (def) run.forEach(n => give(n, def, '')); else { run.forEach(n => give(n, '?', '')); } }
    if (last && !out.any && (last.k === 'P' || last.k === 'A')) out.verb = last.k;
    return out;
  }
  const yes = (t) => new RegExp('(^|\\s)(نعم|ايه|اي|واه|اجل|بلي|صحيح|صح|اكيد|طبعا|هيه)(\\s|$)').test(norm(t));
  const no = (t) => new RegExp('(^|\\s)(لا|كلا|لالا|ماكانش|مكانش|ما كانش|والو|لا شي|لا يوجد|بدون|شكرا)(\\s|$)').test(norm(t));
  const skip = (t) => /^(تخط|تخطي|تجاوز|التالي|التاليه|بعدها|ما نعرفش|لا اعرف|لا ادري)$/.test(norm(t));
  const pick = (list, people, t) => { const nm = nameAt(norm(t).split(' '), 0, prep(people).filter(x => list.includes(x.id))); if (nm?.ids.length === 1) return nm.ids[0];
    const tk = norm(t).split(' '); for (let i = 0; i < tk.length; i++) { const x = nameAt(tk, i, prep(people).filter(y => list.includes(y.id)).map(y => ({ id: y.id, w: y.w.slice(1) }))); if (x?.ids.length === 1) return x.ids[0]; }
    if (/(^|\s)(الاول|اول|الاولي)(\s|$)/.test(norm(t))) return list[0]; if (/(^|\s)(الثاني|ثاني|الاخر|الاخير)(\s|$)/.test(norm(t))) return list[1]; return null; };
  // من احتمالات المتصفّح: ما فيه أسماء وعبارات نعرفها أكثر
  const best = (alts, people, ctx) => { let b = alts[0], s = -99; for (const a of alts) { const r = parse(a, people, { ctx, def: 'A' }), v = Object.keys(r.set).length * 2 + r.ask.length * 2 + (r.all ? 1 : 0) + (r.any ? 1 : 0) - r.far * .5; if (v > s) { s = v; b = a; } } return b; };
  // كم كلمة من الجملة المطلوبة سُمعت بترتيبها
  const words = (want, got) => { const a = norm(want).split(' '), b = norm(got).split(' '); let p = Array(b.length + 1).fill(0); for (const x of a) { const r = [0]; for (let j = 1; j <= b.length; j++) r[j] = x === b[j - 1] ? p[j - 1] + 1 : Math.max(p[j], r[j - 1]); p = r; } return [p[b.length], a.length]; };
  const same = (a, b, people, ctx) => { const f = (t) => { const r = parse(t, people, { ctx, def: 'A' }); return JSON.stringify([r.all, Object.entries(r.set).sort(), r.ask.length]); }; return f(a) === f(b); };
  return { norm, parse, yes, no, skip, pick, best, words, same };
})();
if (typeof module !== 'undefined') module.exports = Hear;

// ===== الشاشة =====
if (typeof document !== 'undefined') (() => {
  const $ = (i) => document.getElementById(i), h = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PEOPLE = [['أنس', 'العيادي'], ['يوسف', 'قريشي'], ['محمد', 'بلقاسم'], ['محمد', 'رابحي'], ['عبد الرحمن', 'زروقي'], ['إلياس', 'حمدي'], ['زكرياء', 'مناصر'], ['أيوب', 'سعيدي'], ['إسحاق', 'طالبي'], ['ياسين', 'بوزيد']].map(([first, last]) => ({ first, last }));
  const twin = (i) => PEOPLE.some((p, j) => j !== i && p.first === PEOPLE[i].first), nm = (i) => PEOPLE[i].first + (twin(i) ? ' ' + PEOPLE[i].last : '');
  const names = (l) => l.map(nm).reduce((a, x, i) => a + (i ? ' و' : '') + x, ''), ST = { P: 'حاضر', L: 'متأخّر', A: 'غائب', E: 'غائب بعذر' };
  const count = (n) => n === 1 ? 'واحد' : n === 2 ? 'اثنان' : n;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let S, rec = null, mode = null, talk = 0;   // mode: say | hear | null
  const fresh = () => ({ q: 'att', att: null, hifz: null, mat: '', note: '', ask: [], log: [], miss: 0, done: false });

  /* --- الكلام والسماع --- */
  const paint = () => { const b = $('mic'); b.dataset.m = mode || ''; b.setAttribute('aria-pressed', mode === 'hear'); $('mic-t').textContent = mode === 'hear' ? 'أسمعك… اضغط حين تفرغ' : mode === 'say' ? 'اضغط لتقاطعني وتجيب' : 'اضغط وتكلّم'; };
  function say(t, then) {
    const id = ++talk, end = () => { if (id !== talk) return; talk++; mode = null; paint(); then?.(); };
    if (!$('voice').checked || !('speechSynthesis' in window)) return end();
    mode = 'say'; paint(); speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t), v = speechSynthesis.getVoices().find(x => /^ar/i.test(x.lang)); u.lang = v ? v.lang : 'ar-SA'; if (v) u.voice = v; u.onend = u.onerror = end;
    speechSynthesis.speak(u); setTimeout(end, 2500 + t.length * 130);   // بعض الأجهزة لا تُخبر بانتهاء الكلام
  }
  const hush = () => { talk++; if ('speechSynthesis' in window) speechSynthesis.cancel(); mode = null; };
  const ERR = { 'not-allowed': 'لم يُؤذن للميكروفون. اسمح به من إعدادات الموقع في المتصفّح، أو أجب كتابةً.', 'service-not-allowed': 'خدمة التعرّف على الصوت غير مفعّلة في هذا الجهاز. أجب كتابةً.', network: 'تعذّر الاتّصال بخدمة التعرّف. تأكّد من الإنترنت.', 'audio-capture': 'لم أجد ميكروفونًا.', 'language-not-supported': 'اللغة المختارة غير مدعومة هنا، فجرّب الأخرى من «الإعدادات».', 'no-speech': 'لم أسمع شيئًا. اضغط الميكروفون وأعد.' };
  const warn = (t) => { $('warn').textContent = t || ''; $('warn').hidden = !t; };
  function listen() {
    if (!SR || S.done) return; hush(); warn(''); let fin = [], live = '', failed = false, gone = false;
    const r = rec = new SR(); r.lang = $('lang').value; r.interimResults = true; r.continuous = false; r.maxAlternatives = 5;
    r.onresult = (e) => { fin = []; live = ''; for (const x of e.results) { live += x[0].transcript + ' '; if (x.isFinal) fin.push([...x].map(a => a.transcript)); } $('live').textContent = live; };
    r.onerror = (e) => { if (e.error === 'aborted') return; failed = true; warn(ERR[e.error] || 'توقّف الاستماع. اضغط وأعد.'); };
    r.onend = () => { if (gone || rec !== r) return; gone = true; rec = null; mode = null; paint(); $('live').textContent = '';
      // لكلّ مقطع أفضل احتمالاته؛ وما لم يكتمل نأخذه كما ظهر
      const ctx = S.q === 'exc' ? 'exc' : S.q === 'hifz' ? 'hifz' : 'att', t = (fin.length ? fin.map(a => ['mat', 'note'].includes(S.q) ? a[0] : Hear.best(a, PEOPLE, ctx)).join(' ') : live).trim();
      if (t) answer(t, false); else if (!failed) warn(ERR['no-speech']); };
    mode = 'hear'; paint(); try { r.start(); } catch { rec = null; mode = null; paint(); warn('توقّف الاستماع. اضغط وأعد.'); }
  }
  const stop = () => { const r = rec; if (!r) return; r.stop(); setTimeout(() => { if (rec === r) { rec = null; mode = null; paint(); } }, 4000); };

  /* --- الحوار --- */
  const bub = (who, t) => { const d = document.createElement('div'); d.className = 'b ' + who; d.textContent = t; $('chat').append(d); $('chat').scrollTop = $('chat').scrollHeight; };
  const Q = { att: 'كيف كان الحضور اليوم؟', mat: 'وما كانت مادّة الحصّة؟', hifz: 'وهل حفظ الجميع وردهم؟', note: 'هل عندك ملاحظة تضيفها؟' };
  const HINT = { att: 'مثال: «حضر الجميع إلا أنس ويوسف»', who: 'قل اللقب، أو «الأوّل» أو «الثاني»', exc: 'مثال: «يوسف مريض وأنس بلا عذر»', rest: 'قل «نعم» أو «لا»', mat: 'قل العنوان كما تكتبه', hifz: 'مثال: «كلّهم حفظوا إلا أيوب»', note: 'تكلّم بحرّيّة، أو قل «لا»' };
  const ask = (t, q) => { S.q = q; $('hint').textContent = HINT[q] || ''; $('skip').hidden = q === 'att' || S.done; bub('app', t); roll(); say(t, () => { const n = talk; if (SR && $('auto').checked && !S.done) setTimeout(() => { if (n === talk && !mode && !S.done && !$('work').hidden) listen(); }, 350); }); };
  const retry = (t) => { S.miss++; ask(t, S.q); choose(); };
  // لم يُفهم الجواب: الأسماء أمامه يلمسها، فلا يعلق في سؤال واحد
  function choose() {
    const q = S.q, L = { att: ['المس من غاب', () => PEOPLE.map((_, i) => i)], exc: ['المس من له عذر', () => of('A').filter(i => !S.noex.has(i))], hifz: ['المس من لم يحفظ', present] }[q]; if (!L) return;
    const on = new Set(), full = (i) => PEOPLE[i].first + ' ' + PEOPLE[i].last, box = $('pick'); box.hidden = false;
    box.innerHTML = `<b>${L[0]}</b><div>${L[1]().map(i => `<button type="button" data-n="${i}" aria-pressed="false">${h(nm(i))}</button>`).join('')}</div><button type="button" class="go" data-ok>تمّ</button>`;
    box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const i = +b.dataset.n; on.has(i) ? on.delete(i) : on.add(i); b.setAttribute('aria-pressed', on.has(i)); });
    box.querySelector('[data-ok]').onclick = () => { drop(); const l = [...on].map(full).join(' و'); answer(q === 'exc' ? (l ? l + ' لهم عذر' : 'بلا عذر') : (q === 'att' ? 'حضر الجميع' : 'حفظ الجميع') + (l ? ' إلا ' + l : ''), true); };
  }
  const drop = () => { if (rec) { const r = rec; rec = null; r.abort(); } mode = null; paint(); $('live').textContent = ''; };
  const present = () => PEOPLE.map((_, i) => i).filter(i => S.att && 'PL'.includes(S.att[i])), of = (k) => PEOPLE.map((_, i) => i).filter(i => S.att?.[i] === k);
  const told = () => { const A = of('A'), E = of('E'), L = of('L'), n = present().length, p = [!n ? 'لم يحضر أحد' : n === 1 ? 'حضر واحد' : n === 2 ? 'حضر اثنان' : `حضر ${n}`]; if (!A.length && !E.length && !L.length) return 'سجّلتُ أنّ الجميع حاضرون.';
    if (A.length) p.push('غاب ' + names(A)); if (E.length) p.push('غاب بعذر ' + names(E)); if (L.length) p.push('تأخّر ' + names(L)); return p.join('، و') + '.'; };
  // ما بقي ناقصًا هو السؤال التالي
  function next(pre = '') {
    S.miss = 0; const go = (t, q) => ask((pre + ' ' + t).trim(), q);
    if (!S.att) return go(Q.att, 'att');
    if (S.ask.length) { const a = S.ask[0]; return go(`أيّ ${PEOPLE[a.ids[0]].first} تقصد: ${a.ids.map(i => PEOPLE[i].last).join(' أم ')}؟`, 'who'); }
    if (S.rest) return go('وهل غاب البقيّة؟', 'rest');
    const A = of('A').filter(i => !S.noex.has(i)); if (A.length) return go(A.length === 1 ? `هل ل${nm(A[0])} عذر؟` : A.length === 2 ? `هل ل${nm(A[0])} أو ${nm(A[1])} عذر؟` : 'من منهم له عذر؟', 'exc');
    if (!S.mat) return go(Q.mat, 'mat');
    if (!S.hifz && present().length) return go(Q.hifz, 'hifz');
    if (!S.note) return go(Q.note, 'note');
    S.done = true; S.q = 'end'; $('skip').hidden = true; $('hint').textContent = ''; const t = (pre + ' اكتملت الحصّة. راجعها، ثمّ أخبرني أيّ جواب أخطأتُ فهمه.').trim(); bub('app', t); roll(); result(); say(t);
  }
  function answer(t, typed) {
    if (S.done) return; hush(); warn(''); $('pick').hidden = true; bub('me', t); const q = S.q, one = { q, heard: t, typed, ok: true, got: '' }; S.log.push(one);
    const said = (l) => l.map(w => '«' + (t.split(/\s+/).find(x => Hear.norm(x).endsWith(w)) || w).replace(/^و(?=.{4})/, '') + '»').join(' و'), lost = (r) => r.other.length ? `لا أجد ${said(r.other)} في الفوج.` : '';
    const fail = (m, got) => { one.got = got || 'لم يفهم'; one.ok = !!got; retry(m); }, good = (g, pre, r) => { const x = r ? lost(r) : ''; one.got = [g, x].filter(Boolean).join(' '); next([pre, x].filter(Boolean).join(' ')); };
    if (Hear.skip(t) && q !== 'att') { if (q === 'who') S.ask.shift(); else if (q === 'rest') S.rest = false; else if (q === 'exc') of('A').forEach(i => S.noex.add(i)); else if (q === 'mat') S.mat = '—'; else if (q === 'hifz') S.hifz = {}; else S.note = '—'; return good('تخطّى'); }
    if (q === 'att') {
      const r = Hear.parse(t, PEOPLE), n = Object.keys(r.set).length + r.ask.length;
      if (!n && r.other.length && r.all !== 'A') return fail(lost(r) + ' من تقصد؟', lost(r));
      if (!r.any) return fail(r.verb === 'A' ? 'من الذي غاب؟' : r.verb === 'P' && !n ? 'هل حضر الجميع، أم غاب أحد؟' : 'لم أفهم. من حضر ومن غاب؟');
      if (Object.values(r.set).includes('?') || r.ask.some(a => a.k === '?')) return fail('ما شأنهم، حضروا أم غابوا؟');
      const only = !r.all && !r.neg && Object.values(r.set).concat(r.ask.map(a => a.k)).every(k => k === 'P'), base = r.all || (only && r.only ? 'A' : 'P'); S.noex = new Set(); S.why = { ...r.why };
      S.att = PEOPLE.map((_, i) => { const k = r.set[i]; if (k === 'N') { S.noex.add(i); return 'A'; } return k || base; }); S.ask = r.ask; if (r.all === 'A') S.noex = new Set(of('A'));
      S.rest = only && !r.only && n < PEOPLE.length; S.named = Object.keys(r.set).map(Number); S.hifz = null;
      const open = S.ask.map(a => `${PEOPLE[a.ids[0]].first} (يُسأل أيّهما)`).concat(S.rest ? ['والبقيّة يُسأل عنهم'] : []).join('، '); return good(told() + (open ? ' ' + open : ''), open ? '' : told(), r); }
    if (q === 'who') { const a = S.ask[0], id = Hear.pick(a.ids, PEOPLE, t); if (id == null) return fail(`قل اللقب: ${a.ids.map(i => PEOPLE[i].last).join(' أم ')}؟`);
      S.ask.shift(); if (a.for === 'hifz') { S.hifz[id] = a.k; return good(nm(id)); } if (a.k === 'N') { S.noex.add(id); S.att[id] = 'A'; } else S.att[id] = a.k; if (a.why) S.why[id] = a.why; S.named.push(id); return good(nm(id), S.ask.length || S.rest ? '' : told()); }
    if (q === 'rest') { if (Hear.no(t)) { S.rest = false; return good('البقيّة حاضرون', told()); } if (!Hear.yes(t)) return fail('هل غاب من لم تذكرهم؟ قل: نعم، أو: لا.'); S.rest = false; S.att = S.att.map((k, i) => S.named.includes(i) ? k : 'A'); return good('البقيّة غائبون', told()); }
    if (q === 'exc') { const A = of('A').filter(i => !S.noex.has(i)), r = Hear.parse(t, PEOPLE, { ctx: 'exc', def: 'E' }), set = {};
      for (const a of r.ask) { const l = a.ids.filter(i => A.includes(i)); if (l.length === 1) set[l[0]] = a.k; } for (const [i, k] of Object.entries(r.set)) if (A.includes(+i)) set[i] = k;
      if (!Object.keys(set).length) { const b = r.bare || (r.all ? { k: 'E' } : null); if (!b) return fail(`${lost(r) || 'لم أفهم.'} من له عذر من ${names(A)}؟`, lost(r)); if (b.k === 'E' && A.length > 1 && Hear.yes(t) && !/كلا|كلهم|جميع/.test(Hear.norm(t)) && !b.why) return fail('من منهم؟'); A.forEach(i => { set[i] = b.k; if (b.why) S.why[i] = b.why; }); }
      for (const i of A) if (set[i] === 'E') { S.att[i] = 'E'; if (r.why[i]) S.why[i] = r.why[i]; } else S.noex.add(i);
      const E = A.filter(i => set[i] === 'E'); return good(E.length ? 'بعذر: ' + E.map(i => nm(i) + (S.why[i] ? ` (${S.why[i]})` : '')).join('، ') : 'بلا عذر', E.length ? `سجّلتُ العذر ل${names(E)}.` : 'سجّلتُ الغياب بلا عذر.', r); }
    if (q === 'mat') { S.mat = t; return good(t, 'تمام.'); }
    if (q === 'hifz') { const p = present(), r = Hear.parse(t, PEOPLE, { ctx: 'hifz', def: 'A' }); let all = r.all; if (!r.any) { if (Hear.yes(t) || r.verb === 'P') all = 'P'; else return fail(`${lost(r)} من الذي لم يحفظ؟`.trim(), lost(r) || (Hear.no(t) ? 'لم يحفظ الجميع، فيسأل: من؟' : '')); }
      if (Object.values(r.set).concat(r.ask.map(a => a.k)).includes('?')) return fail('من ذكرتهم، حفظوا أم لم يحفظوا؟');
      const base = all || (Object.values(r.set).includes('A') || r.ask.some(a => a.k === 'A') ? 'P' : 'A'); S.hifz = {}; p.forEach(i => { S.hifz[i] = r.set[i] === 'A' || r.set[i] === 'P' ? r.set[i] : base; });
      S.ask = r.ask.map(a => ({ ...a, ids: a.ids.filter(i => p.includes(i)), for: 'hifz' })).filter(a => a.ids.length); S.ask = S.ask.filter(a => { if (a.ids.length > 1) return true; S.hifz[a.ids[0]] = a.k; return false; });
      const no = p.filter(i => S.hifz[i] === 'A'), g = !no.length ? 'حفظ كلّ الحاضرين' : no.length === p.length ? 'لم يحفظ أحد' : 'لم يحفظ ' + names(no); return good(g, S.ask.length ? '' : `سجّلتُ: ${g}.`, r); }
    if (q === 'note') { S.note = Hear.no(t) && t.split(' ').length < 4 ? '—' : t; return good(S.note === '—' ? 'لا ملاحظة' : t); }
  }

  /* --- الاستمارة أمامه، ولمسة تصحّح --- */
  function roll() {
    $('roll').innerHTML = PEOPLE.map((p, i) => { const k = S.att?.[i], w = S.why?.[i]; return `<button type="button" class="p ${k || ''}" data-i="${i}" ${k ? '' : 'disabled'}><b>${h(p.first)} ${h(p.last)}</b><span>${k ? ST[k] + (w && k === 'E' ? ` (${h(w)})` : '') : 'لم يُسجَّل'}${S.hifz && S.hifz[i] && 'PL'.includes(k) ? (S.hifz[i] === 'P' ? ' · حفظ' : ' · لم يحفظ') : ''}</span></button>`; }).join('');
    $('roll').querySelectorAll('.p').forEach(b => b.onclick = () => { const i = +b.dataset.i, o = ['P', 'A', 'E', 'L']; S.att[i] = o[(o.indexOf(S.att[i]) + 1) % 4]; S.noex.add(i); if (S.hifz && !S.hifz[i]) S.hifz[i] = 'P'; roll(); });
    $('mat').textContent = S.mat || 'لم تُسجَّل'; $('note').textContent = S.note === '—' ? 'لا شيء' : S.note || 'لم تُسجَّل';
  }
  const QN = { att: 'الحضور', who: 'أيّهما تقصد', rest: 'البقيّة', exc: 'العذر', mat: 'المادّة', hifz: 'الحفظ', note: 'الملاحظة' };
  function result() {
    $('work').hidden = true; $('res').hidden = false; const l = S.log;
    const sc = () => { const n = l.filter(x => x.ok).length; $('score').textContent = `أصاب في ${n} من ${l.length}`; };
    $('rows').innerHTML = l.map((x, i) => `<li><div><small>${QN[x.q]}${x.typed ? ' · كتابةً' : ''}</small><p>سمع: «${h(x.heard)}»</p><p>فهم: <b>${h(x.got)}</b></p></div><button type="button" data-r="${i}" class="${x.ok ? 'y' : 'n'}" aria-pressed="${x.ok}">${x.ok ? 'صحيح' : 'خطأ'}</button></li>`).join('');
    $('rows').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const x = l[+b.dataset.r]; x.ok = !x.ok; b.className = x.ok ? 'y' : 'n'; b.textContent = x.ok ? 'صحيح' : 'خطأ'; b.setAttribute('aria-pressed', x.ok); sc(); }); sc();
    $('res').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('copy').onclick = async () => { const t = `تجربة الصوت: ${$('score').textContent} · ${$('lang').selectedOptions[0].textContent}\n` + S.log.map(x => `${x.ok ? '✓' : '✗'} ${QN[x.q]}${x.typed ? ' (كتابةً)' : ''} | سمع: ${x.heard} | فهم: ${x.got}`).join('\n') + '\n' + navigator.userAgent;
    try { await navigator.clipboard.writeText(t); $('copy').textContent = 'نُسخت، ألصقها في المحادثة'; } catch { $('copy').textContent = 'تعذّر النسخ، أرسل صورة للشاشة'; } };
  const begin = () => { S = fresh(); if (rec) { const r = rec; rec = null; r.abort(); } hush(); warn(''); $('intro').hidden = true; $('res').hidden = true; scrollTo(0, 0); $('work').hidden = false; $('chat').innerHTML = ''; $('pick').hidden = true; $('copy').textContent = 'انسخ النتيجة'; paint(); next('حصّة اليوم.'); };
  /* --- اختبار السمع: جمل مكتوبة تُقرأ، كلّ واحدة باللغتين. لا صوت من الجهاز، فيُعرف كم يصيب المتصفّح وحده --- */
  const LINES = [['حضر الجميع إلا أنس ويوسف', 'att'], ['غاب إلياس وتأخر أيوب', 'att'], ['كلهم حفظوا إلا ياسين', 'hifz'], ['غاب محمد رابحي بلا عذر', 'att'], ['مادة الحصة فضل الصدق مع الله'], ['كان الفوج منضبطا والتفاعل جيدا']], LG = ['ar-DZ', 'ar-SA'], LN = { 'ar-DZ': 'الجزائر', 'ar-SA': 'السعوديّة' };
  let E = null;
  const step = () => { const n = E.at, l = LINES[n >> 1]; return { l, lang: LG[((n >> 1) + n) % 2] }; };   // يتبدّل الأوّل بين اللغتين، فلا تُظلم إحداهما بالترتيب
  function draw(m) { const { l, lang } = step(); $('t-n').textContent = `${E.at + 1} من ${LINES.length * 2} · لغة ${LN[lang]}`; $('t-s').textContent = l[0]; $('t-m').textContent = m || ''; $('t-go').textContent = 'اضغط واقرأ الجملة'; $('t-go').disabled = false; }
  function hear() {
    const { l, lang } = step(), r = new SR(); let fin = '', live = '', alts = [], conf = 0, err = '', over = false; r.lang = lang; r.interimResults = true; r.continuous = false; r.maxAlternatives = 5; E.rec = r;
    r.onresult = (e) => { fin = ''; live = ''; alts = []; for (const x of e.results) { live += x[0].transcript + ' '; if (x.isFinal) { fin += x[0].transcript + ' '; conf = x[0].confidence || 0; alts.push([...x].map(a => a.transcript)); } } $('t-m').textContent = live; };
    r.onerror = (e) => { err = e.error; };
    r.onend = () => { if (over || !E || E.rec !== r) return; over = true; E.rec = null; const got = (fin || live).trim();
      if (!got) { E.miss = (E.miss || 0) + 1; if (E.miss < 3 && !['language-not-supported', 'not-allowed'].includes(err)) return draw(ERR[err] || ERR['no-speech']); }
      E.miss = 0; const best = alts.length ? alts.map(a => Hear.best(a, PEOPLE, l[1] || 'att')).join(' ') : got; E.log.push({ l, lang, got: got || `(${err || 'لا شيء'})`, w: got ? Hear.words(l[0], got) : [0, Hear.norm(l[0]).split(' ').length], u: l[1] ? !!got && Hear.same(l[0], best, PEOPLE, l[1]) : null, conf });
      if (++E.at < LINES.length * 2) draw(got ? `سمع: «${got}»` : 'لم يسمع، فانتقلنا إلى التي بعدها'); else tell(); };
    $('t-go').textContent = 'أسمعك…'; $('t-go').disabled = true; $('t-m').textContent = ''; try { r.start(); } catch { E.rec = null; draw('توقّف الاستماع. اضغط وأعد.'); }
  }
  const sum = (lang) => { const a = E.log.filter(x => x.lang === lang), u = a.filter(x => x.u !== null); return { w: Math.round(100 * a.reduce((n, x) => n + x.w[0], 0) / a.reduce((n, x) => n + x.w[1], 0)), u: u.filter(x => x.u).length, of: u.length }; };
  function tell() { $('t-run').hidden = true; $('t-res').hidden = false; $('t-sum').innerHTML = LG.map(g => { const s = sum(g); return `<li><b>لغة ${LN[g]}</b><span>سمع ${s.w}٪ من الكلمات، وفهم ${s.u} من ${s.of}</span></li>`; }).join('');
    $('t-rows').innerHTML = E.log.map(x => `<li><small>${LN[x.lang]}</small><p>قلتَ: ${h(x.l[0])}</p><p>سمع: <b>${h(x.got)}</b></p></li>`).join(''); }
  $('t-start').onclick = () => { E = { at: 0, log: [] }; $('intro').hidden = true; $('test').hidden = false; $('t-run').hidden = false; $('t-res').hidden = true; $('t-copy').textContent = 'انسخ النتيجة'; scrollTo(0, 0); draw(); };
  $('t-go').onclick = hear;
  $('t-back').onclick = () => { if (E?.rec) { const r = E.rec; E.rec = null; r.abort(); } E = null; $('test').hidden = true; $('intro').hidden = false; };
  $('t-copy').onclick = async () => { const t = 'اختبار السمع\n' + LG.map(g => { const s = sum(g); return `${LN[g]}: ${s.w}٪ من الكلمات، وفهم ${s.u} من ${s.of}`; }).join('\n') + '\n' + E.log.map(x => `${LN[x.lang]} | ${x.l[0]} ← ${x.got} (${x.w.join('/')}${x.conf ? '، ثقة ' + x.conf.toFixed(2) : ''})`).join('\n') + '\n' + navigator.userAgent;
    try { await navigator.clipboard.writeText(t); $('t-copy').textContent = 'نُسخت، ألصقها في المحادثة'; } catch { $('t-copy').textContent = 'تعذّر النسخ، أرسل صورة للشاشة'; } };
  if (!SR) $('t-box').hidden = true;
  $('who').textContent = PEOPLE.map(x => x.first + ' ' + x.last).join('، ') + '.';
  $('start').onclick = begin; $('again').onclick = begin;
  $('mic').onclick = () => mode === 'hear' ? stop() : listen();
  $('skip').onclick = () => { if (rec) { const r = rec; rec = null; r.abort(); mode = null; paint(); } answer('التالي', true); };
  $('form').onsubmit = (e) => { e.preventDefault(); const t = $('txt').value.trim(); if (!t || S.done) return; if (rec) { const r = rec; rec = null; r.abort(); } $('txt').value = ''; $('live').textContent = ''; answer(t, true); };
  addEventListener('pagehide', () => { hush(); rec?.abort(); });
  if (!SR) { $('nosr').hidden = false; $('mic').hidden = true; }
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
})();
