/* مُرتقى — النواة: البيانات، الصلاحيات، التوجيه، أدوات الرسم */
const Murtaqa = (() => {
  const state = {
    user: null, clubs: [], groups: [], axes: [], ward: [],
    view: 'hub', arg: null, ready: false, writable: false, admin: false,
    me: null, myId: null, access: null, pending: false, myOpen: 0,
    scope: { all: true, clubs: [], groups: [], modules: [], write: true }
  };
  let db = null, userCap = null, dl = null;

  /* ---------- أدوات عامة ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const nz = (v, alt = '—') => (v == null || v === '' ? alt : v);
  // توحيد الرسم العربيّ للمقارنة والبحث: الهمزات والتاء المربوطة والألف المقصورة والتشكيل والتطويل
  const normAr = (v) => String(v ?? '').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه').replace(/[\s\u00A0]+/g, ' ').trim().toLowerCase();
  // كلّ كلمة من البحث يجب أن ترد، بأيّ ترتيب: «انس علي» تجد «أنس بن علي»
  const finder = (q) => { const ws = normAr(q).split(' ').filter(Boolean); return (v) => { const t = normAr(v); return ws.every(w => t.includes(w)); }; };
  const WEEK = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  // يوم اللقاء يُعرف وإن كُتب «الاربعاء» أو «يوم الجمعة» أو «سبت»؛ وما لا يُعرف: undefined
  const dayIdx = (v) => { const n = normAr(v).replace(/^يوم /, '').replace(/^ال/, ''); const i = WEEK.findIndex(d => normAr(d).replace(/^ال/, '') === n); return i < 0 ? undefined : i; };
  // أيّام الحلقة نصّ حرّ: «السبت والثلاثاء»، «يوميًّا عدا الجمعة»، «من السبت إلى الأربعاء» ← أرقام الأيّام
  const daysIn = (v) => {
    const names = WEEK.map(d => normAr(d).replace(/^ال/, '')), n = normAr(v).replace(/اثنين|اتنين/g, 'اثنين');
    const find = (t) => names.map((d, i) => [t.search(new RegExp('(^|[^\\u0621-\\u064A])[وب]?(ال|لل)?' + d + '(?![\\u0621-\\u064A])')), i]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const [on, off = ''] = n.split(/ما عدا|عدا|الا /);
    let l = find(on);
    if (/يوميا|كل يوم|كل الايام|طوال الاسبوع/.test(on)) l = [0, 1, 2, 3, 4, 5, 6];
    else if (l.length === 2 && /(^|\s)من\s/.test(on) && /\s(الي|حتي)\s/.test(on)) { const [a, b] = l; l = []; for (let i = a; ; i = (i + 1) % 7) { l.push(i); if (i === b) break; } }
    const no = find(off); return l.filter(i => !no.includes(i)).sort((a, b) => a - b);
  };
  // آخر موعد للحلقة إلى اليوم (في الأيّام السبعة الأخيرة)، وكم يومًا مضى عليه
  const lastDue = (v) => { const l = daysIn(v), t = new Date().getDay(); return l.length ? Math.min(...l.map(i => (t - i + 7) % 7)) : null; };
  // الشهر التربويّ: «الشهر الاول» و«شهر 1» و«الأوّل» شهرٌ واحد. وما سُمّي في المنظومة من قبل يُتبع رسمه، والاسم الخاصّ يبقى كما كُتب
  const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر'];
  const EDU_MONTHS = ORD.map(x => 'الشهر ' + x);
  /* الموسم من سبتمبر إلى أوت. وأشهر الموسم الأوّل (2026/2027) بأسمائها، وما بعده يحمل موسمه: «الشهر الأول 2027/2028»؛
     فلا تختلط حصص سنة بسنة، ولا يُحسب تقرير هذا العام مكتوبًا من العام الماضي */
  const seasonTag = (d) => { if (!/^\d{4}-\d{2}-\d{2}/.test(d || '')) return ''; const y = +d.slice(0, 4) - (+d.slice(5, 7) < 9 ? 1 : 0); return y > 2026 ? `${y}/${y + 1}` : ''; };
  const monParts = (v) => { const m = String(v ?? '').trim().match(/^(.*?)[\s·]*([\d٠-٩]{4}\/[\d٠-٩]{4})$/); return m && m[1] ? { b: m[1], tag: digits(m[2]) } : { b: v, tag: '' }; };
  const monNo = (v) => { const n = normAr(v).replace(/^(ال)?شهر /, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); const i = /^\d+$/.test(n) ? +n - 1 : ORD.findIndex(o => normAr(o) === n); return i >= 0 && i < 12 ? i : n; };
  const monKey = (v) => { const p = monParts(v); return monNo(p.b) + '|' + p.tag; }, tagged = (b, tag) => tag ? `${b} ${tag}` : b;
  const fixMonth = (v, known = []) => { if (!v) return v; const k = monKey(v), p = monParts(v), n = monNo(p.b); return known.find(x => x && monKey(x) === k) || tagged(typeof n === 'number' ? EDU_MONTHS[n] : p.b, p.tag); };
  const nextEduMonth = (v) => { const p = monParts(v), k = monNo(p.b); return typeof k === 'number' && k < 11 ? tagged(EDU_MONTHS[k + 1], p.tag) : ''; };
  // الشهر الذي كُتب بلا موسمه: يُزاد موسم الحصّة، إلّا شهرًا بدأه الفوج قبل سبتمبر ولم يفرغ منه
  const monthFor = (v, gid, date, all) => {
    const known = all.map(x => x.month_label), tag = seasonTag(date), p = monParts(v); if (!v || p.tag || !tag || isRamL(v)) return fixMonth(v, known);
    const n = monNo(p.b), going = all.some(x => x.group_id === gid && x.month_label && !monParts(x.month_label).tag && monNo(x.month_label) === n && x.date <= date && x.date >= plusDays(date, -60));
    return fixMonth(going ? v : tagged(v, tag), known); };
  const digits = (v) => String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim();
  /* ما يُكتب يُفحص قبل حفظه. و(cur) ما هو محفوظ من قبل: لا يُمنع حفظ سائر البطاقة لأجل قيمة قديمة لم تُلمس */
  // التوقيت: ساعة صحيحة (16:00 أو 16 أو 09:00 – 12:00) أو وصف بالصلاة (بعد العصر). softTime يردّ null إن لم يُفهم
  const softTime = (v) => {
    const s = digits(v).replace(/\s+/g, ' ').replace(/^عبد (?=ال?(فجر|صبح|ظهر|عصر|مغرب|عشاء))/, 'بعد '); if (!s) return '';
    if (/[^\s\d:.,،\/()–\-hH\u0600-\u06FF]/.test(s)) return null;   // رموز أو حروف لاتينيّة: ليست توقيتًا
    let n = 0, bad = /^-|\d:\d*:/.test(s); const words = /[\u0621-\u064A]{3}/.test(s);   // «بعد المغرب بـ15 دقيقة»: عدد في وصف، لا ساعة
    const out = s.replace(/-?\d+(?:\s*(?:[:.h]|س(?![\u0621-\u064A]))\s*\d*)?/g, (x) => {
      const m = /^(\d{1,2})(\s*[:.hس]\s*(\d{0,2}))?$/.exec(x.replace(/^-/, '')); n++;
      if (m && words && !m[2] && +m[1] < 60) return x;
      if (!m || +m[1] > 23 || +(m[3] || 0) > 59) { bad = true; return x; }
      return (x[0] === '-' ? '- ' : '') + m[1].padStart(2, '0') + ':' + (m[3] || '').padEnd(2, '0');
    }).replace(/(\d) ?- ?(?=\d)/g, '$1 – ');
    return bad || (!n && !/^(بعد|قبل|عند|بين|من|مع) \S+|^(الفجر|الصبح|الضحى|الظهر|العصر|المغرب|العشاء)/.test(s)) ? null : out;
  };
  const fixTime = (v, cur) => {
    if (cur && String(v ?? '') === String(cur)) return softTime(cur) || cur;
    const t = softTime(v); if (t === null) throw new Error('التوقيت غير صحيح. اكتب ساعة مثل 16:00، أو وصفًا مثل «بعد العصر».');
    return t ? t.slice(0, 40) : null;
  };
  // الهاتف: ثمانية أرقام إلى خمسة عشر، ويجوز رقمان بينهما /
  const fixPhone = (v, cur) => {
    if (cur && String(v ?? '') === String(cur)) return cur;
    const s = digits(v); if (!s) return null;
    return s.split(/[\/،,؛]/).filter(x => x.trim()).map(x => { const d = x.replace(/[\s.\-()]/g, '');
      if (!/^\+?\d{8,15}$/.test(d)) throw new Error('رقم الهاتف غير صحيح. اكتبه أرقامًا، مثل 0550123456.'); return d; }).join(' / ').slice(0, 40) || null;
  };
  const fixNum = (v, cur, lo, hi, what) => {
    if (v === '' || v == null) return null;
    const n = Number(digits(v)); if (cur != null && n === Number(cur)) return cur;
    if (!Number.isInteger(n) || n < lo || n > hi) throw new Error(`${what}: اكتب عددًا بين ${lo} و${hi}.`);
    return n;
  };
  // تاريخ موجود في التقويم فعلًا: لا 13 شهرًا ولا 31 فيفري
  const isDate = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return false;
    const d = new Date(+m[1], m[2] - 1, +m[3]); return +m[1] >= 1900 && d.getMonth() === m[2] - 1 && d.getDate() === +m[3]; };
  const yearsAgo = (n) => { const t = today(), y = +t.slice(0, 4) - n; return t.slice(5) === '02-29' && new Date(y, 1, 29).getMonth() !== 1 ? `${y}-02-28` : y + t.slice(4); };
  // ما وقع فعلًا (حصّة أو جلسة): لا يُسجَّل قبل يومه
  const fixDone = (v, what) => { if (!isDate(v) || v < '2000') throw new Error(`تاريخ ${what} غير صحيح.`); if (v > today()) throw new Error(`تاريخ ${what} لم يأتِ بعد. اختر اليوم أو يومًا قبله.`); return v; };
  const fixBirth = (v, cur) => { const s = S(v, 10); if (!s) return null; if (cur && s === String(cur)) return cur;
    if (!isDate(s) || s > yearsAgo(3) || s < yearsAgo(99)) throw new Error('تاريخ الميلاد غير صحيح: العمر بين 3 سنوات و99 سنة.'); return s; };
  const fixDue = (v, cur) => { const s = S(v, 10); if (!s) return null; if (cur && s === String(cur)) return cur;
    if (!isDate(s)) throw new Error('الموعد غير صحيح.'); if (s < today()) throw new Error('الموعد مضى. اختر اليوم أو ما بعده.'); return fixPlan(s, null, 'الموعد'); };
  // تاريخ يُخطَّط له أو يُؤرَّخ به (نشاط، اجتماع، مادّة): من سنة 2000 إلى سنتين بعد اليوم، فتُكشف السنة المكتوبة خطأً
  const fixPlan = (v, cur, what = 'التاريخ') => { const s = S(v, 10); if (!s) return null; if (cur && s === String(cur)) return cur;
    if (!isDate(s)) throw new Error(`${what} غير صحيح.`);
    if (s < '2000' || s > yearsAgo(-2)) throw new Error(`${what} بعيد (${s.slice(0, 4)}). راجع السنة.`); return s; };
  const fixJoin = (v, cur, birth) => { const s = S(v, 10); if (!s) return null; if (cur && s === String(cur)) return cur;
    fixDone(s, 'الانتساب'); if (birth && s < birth) throw new Error('تاريخ الانتساب قبل تاريخ الميلاد.'); return s; };
  // رابط يُفتح: عنوان صفحة صحيح لا غير
  const fixUrl = (v, cur, what = 'الرابط') => { let s = S(v, 300); if (!s || (cur && s === cur)) return s;
    if (/^(t\.me|www\.)/i.test(s)) s = 'https://' + s;
    try { const u = new URL(s); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || /\s/.test(s)) throw 0; } catch { throw new Error(`${what} غير صحيح. انسخه كاملًا، ويبدأ بـ https://`); }
    return s; };
  // اسم شخص: حرفان على الأقلّ، ولا أرقام فيه
  const fixName = (v, cur, what = 'الاسم') => { const s = S(v, 120); if (!s || (cur && s === cur)) return s;
    if ((s.match(/\p{L}/gu) || []).length < 2 || /\p{N}/u.test(s)) throw new Error(`${what} غير صحيح: اكتبه حروفًا، دون أرقام.`); return s; };
  // اسم شيء (نادٍ، فوج، محور، عنوان): قد يحمل رقمًا، ولا يكون رموزًا وحدها
  const fixTitle = (v, cur, what = 'الاسم') => { const s = S(v, 200); if (!s || (cur && s === cur)) return s;
    if ((s.match(/\p{L}/gu) || []).length < 2) throw new Error(`${what} غير واضح: اكتبه بالحروف.`); return s; };
  const nmKey = (v) => normAr(v).replace(/(^| )ابن(?= )/g, '$1بن').replace(/(^| )عبد (?=ال)/g, '$1عبد');
  // الاسم قبل اللقب في التطبيق كلّه. ومن كُتب لقبه أوّلًا فهو الشخص نفسه، فلا يُضاف مرّتين
  const personKey = (v) => nmKey(v).split(' ').sort().join(' ');
  // ينقل أوّل الاسم إلى آخره. واللقب المركّب من كلمات: لمسة لكلّ كلمة
  const turnName = (v) => { const w = S(v, 120).split(/\s+/).filter(Boolean), n = /^(بن|ابن|عبد|أبو|ابو|بو|ولد|أولاد|اولاد|آل)$/.test(w[0] || '') ? 2 : 1; return w.length > n ? [...w.slice(n), ...w.slice(0, n)].join(' ') : w.join(' '); };
  const groupKey = (v) => nmKey(v).replace(/^(ال)?فوج /, ''), clubKey = (v) => nmKey(v).replace(/^(ال)?نادي /, '');
  const askDay = (v, cur) => {
    const s = String(v ?? '').trim(); if (!s) return null; if (cur && s === String(cur).trim()) return fixDay(s);
    if (dayIdx(s) === undefined) throw new Error('يوم اللقاء غير معروف. اختر يومًا من أيّام الأسبوع.'); return fixDay(s);
  };
  const fixDay = (v) => { const i = dayIdx(v); return i === undefined ? v : WEEK[i]; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const bar = (a, b, cls = '') => `<div class="bar ${cls}" title="${pct(a, b)}٪"><i style="width:${pct(a, b)}%"></i></div>`;
  const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayOf = (d) => { try { return AR_DAYS[new Date(d + 'T00:00:00').getDay()]; } catch { return ''; } };

  /* ---------- الأيقونات ---------- */
  const ICON = {
    home: 'M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5',
    calendar: 'M7 3v3M17 3v3M3.5 9.5h17M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V7A1.5 1.5 0 0 1 5 5.5Z',
    users: 'M16 19v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V19M9 9.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM22 19v-1.5a4 4 0 0 0-3-3.87M16 2.6a4 4 0 0 1 0 7.75',
    layers: 'M12 2.5 2.5 7 12 11.5 21.5 7 12 2.5ZM2.5 12 12 16.5 21.5 12M2.5 17 12 21.5 21.5 17',
    building: 'M4 21V5.5A1.5 1.5 0 0 1 5.5 4h7A1.5 1.5 0 0 1 14 5.5V21M14 10h4.5A1.5 1.5 0 0 1 20 11.5V21M3 21h18M7.5 8h3M7.5 12h3M7.5 16h3',
    chart: 'M3 20h18M7 16V9M12 16V5M17 16v-5',
    gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z M19.4 13.5a7.6 7.6 0 0 0 0-3l1.7-1.3-1.8-3.1-2 .8a7.6 7.6 0 0 0-2.6-1.5L14.4 3h-3.6l-.3 2.4a7.6 7.6 0 0 0-2.6 1.5l-2-.8L4 9.2l1.7 1.3a7.6 7.6 0 0 0 0 3L4 14.8l1.8 3.1 2-.8a7.6 7.6 0 0 0 2.6 1.5l.3 2.4h3.6l.3-2.4a7.6 7.6 0 0 0 2.6-1.5l2 .8 1.8-3.1-1.6-1.3Z',
    plus: 'M12 5v14M5 12h14', back: 'm14 6-6 6 6 6', check: 'M20 6 9 17l-5-5',
    download: 'M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 20h16', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
    book: 'M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5v-15ZM4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    drop: 'M12 3s6.2 6.6 6.2 10.5A6.2 6.2 0 0 1 5.8 13.5C5.8 9.6 12 3 12 3Z',
    mushaf: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15ZM5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M12 7.5v6M9.5 10.5h5',
    compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z',
    path: 'M4.5 20c2.5-8.5 7-13 15-14.6M13.5 4h6v6',
    lamp: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 2v2.2M12 19.8V22M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2 12h2.2M19.8 12H22M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6',
    tent: 'M12 3 3 20.5h18L12 3ZM12 9.2 8.4 20.5h7.2L12 9.2Z',
    menu: 'M4 6.5h16M4 12h16M4 17.5h10',
    search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM15.5 15.5 21 21',
    clip: 'M9 4.5H7.5A1.5 1.5 0 0 0 6 6v13.5A1.5 1.5 0 0 0 7.5 21h9a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H15M9 3.5h6v2.5H9zM9 11l1.5 1.5L14 9M9 16.5h6',
    sun: 'M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
    moon: 'M20.2 14.6A8.2 8.2 0 0 1 9.4 3.8a8.2 8.2 0 1 0 10.8 10.8Z',
    lock: 'M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5ZM8 10.5V7.5a4 4 0 0 1 8 0v3',
    bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2ZM10 21h4',
    spark: 'M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1-5.1-1.9 5.1-1.9ZM18.5 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z',
    copy: 'M9 8.5h9.5a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H9A1.5 1.5 0 0 1 7.5 19.5V10A1.5 1.5 0 0 1 9 8.5ZM16.5 8.5V5A1.5 1.5 0 0 0 15 3.5H5.5A1.5 1.5 0 0 0 4 5v9.5A1.5 1.5 0 0 0 5.5 16h2',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5.5M12 7.6v.1',
    brief: 'M4.5 7.5h15A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5V9a1.5 1.5 0 0 1 1.5-1.5ZM9 7.5V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2M3 13h18',
    flag: 'M5 21V4M5 4.5h11.5l-2 4 2 4H5',
    send: 'M21 3.5 3 10.8l6.6 2.6L12.2 20 21 3.5ZM9.6 13.4 21 3.5',
    key: 'M14.5 13a4.5 4.5 0 1 0-4.4-5.4L3 14.7V18h3.3v-2.2h2.2v-2.2h2.1l1.1-1.1A4.5 4.5 0 0 0 14.5 13ZM16 7.8v.1',
    print: 'M7 8.5V3.5h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5.5A1.5 1.5 0 0 1 5 8.5h14a1.5 1.5 0 0 1 1.5 1.5v5.5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6.5H7z'
  };
  const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n] || ''}"/></svg>`;

  function toast(text, kind = 'ok', act) {
    const d = document.createElement('div');
    // رسالة واحدة في الوقت الواحد، تُقرأ لقارئ الشاشة، وتزول بلمسها، وتبقى بقدر طولها
    $$('.toast').forEach(x => x.remove());
    d.className = `msg toast ${kind}`; d.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    d.textContent = text; d.onclick = () => d.remove();
    if (act) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-s'; b.textContent = act.label; b.onclick = (e) => { e.stopPropagation(); b.disabled = true; act.run().catch(x => toast(errAr(x), 'err')); }; d.append(b); }
    document.body.appendChild(d);
    const ms = act ? 12000 : Math.min(9000, Math.max(3200, String(text).length * 75) + (kind === 'err' ? 1200 : 0));
    setTimeout(() => { d.style.opacity = '0'; d.style.transition = 'opacity .3s'; }, ms);
    setTimeout(() => d.remove(), ms + 400);
  }

  /* حذفٌ يُتراجع عنه: تُؤخذ نسخة السجلّ قبل حذفه، ويبقى زرّ «تراجع» بضع ثوانٍ يعيده كما كان في مكانه.
     ومن لا يرى هواتف السجلّ لا يُعرض عليه التراجع، لأنّ إعادته تنقصها */
  async function removeDoc(col, id, run, text, back) {
    let was = null; try { const s = await docOf(col, id).get(); if (s.exists) was = s.data(); } catch { /* يُحذف دون تراجع */ }
    // من يرى الهواتف في الخادم (murtaqa_private): الإدارة، ورئيس النادي، والمربّي في فوجه، والمعلّم في حلقته
    if (was && !state.admin && ['members', 'students', 'staff', 'trainees', 'campers', 'center_staff'].includes(col)) {
      const up = (c, k) => oneOf(c, k).then(x => x?.club_id, () => null);
      const cid = was.club_id || (col === 'students' ? await up('circles', was.circle_id) : was.center_id ? await up('centers', was.center_id) : state.groups.find(x => x.id === was.group_id)?.club_id);
      const own = !!cid && cid === state.user?.club_id && has('club_manager'), sc = state.scope || {};
      if (!(own || (col === 'members' && ['mentor', 'assistant'].some(has) && sc.groups?.includes(was.group_id)) || (col === 'students' && sc.circles?.includes(was.circle_id))
        || (CONTACT[col] && canSeeContact(col, cid)))) was = null; }
    await run();
    toast(text, 'ok', was && { label: 'تراجع', run: async () => {
      if ((await docOf(col, id).get()).exists) return toast('أُعيد من قبل');
      await docOf(col, id).set(was); toast('عاد كما كان'); if (unsaved()) return; if (back) go(...back); else render(); } });
  }

  /* ---------- الرسوم ---------- */
  // خطّ بياني لسلسلة واحدة: [{label, value}] القيم نسب مئوية
  function lineChart(points, { h = 150, label = '' } = {}) {
    if (!points.length) return '<div class="empty">لا بيانات بعد.</div>';
    const w = 600, padX = 48, padY = 20, innerW = w - padX * 2, innerH = h - padY * 2;
    const n = points.length;
    const x = (i) => padX + (n === 1 ? innerW / 2 : (innerW * i) / (n - 1));
    const y = (v) => padY + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
    const area = `${d} L${x(n - 1).toFixed(1)},${padY + innerH} L${x(0).toFixed(1)},${padY + innerH} Z`;
    const grid = [0, 50, 100].map(v =>
      `<line class="axis" x1="${padX}" x2="${w - padX}" y1="${y(v)}" y2="${y(v)}"/>
       <text x="${w - padX + 5}" y="${y(v) + 4}" font-size="17" text-anchor="end">${v}٪</text>`).join('');
    const dots = points.map((p, i) =>
      `<circle class="dot" cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="3.4"><title>${esc(p.label)}: ${p.value}٪</title></circle>`).join('');
    const labels = points.map((p, i) => (n <= 6 || i % 2 === (n - 1) % 2)
      ? `<text x="${x(i).toFixed(1)}" y="${h + 3}" font-size="17" text-anchor="middle">${esc(p.short || p.label)}</text>` : '').join('');
    return `<svg class="chart" viewBox="0 0 ${w} ${h + 6}" role="img" aria-label="${esc(label)}">
      ${grid}<path class="area" d="${area}"/><path class="line" d="${d}"/>${dots}${labels}</svg>`;
  }

  // أعمدة أفقية لسلسلة واحدة: [{label, value}] نسب مئوية
  function barChart(rows) {
    if (!rows.length) return '<div class="empty">لا بيانات بعد.</div>';
    return `<div style="display:grid;gap:.45rem">${rows.map(r => `
      <div style="display:grid;grid-template-columns:minmax(90px,30%) 1fr auto;gap:.5rem;align-items:center">
        <span style="font-size:var(--t2);color:var(--ink-2)">${esc(r.label)}</span>
        ${bar(r.value, 100)}
        <b style="font-size:var(--t2);font-variant-numeric:tabular-nums;min-width:38px;text-align:end">${r.value}٪</b>
      </div>`).join('')}</div>`;
  }

  /* ---------- قاعدة البيانات ---------- */
  const docOf = (name, id) => db.doc(name + '/' + id);
  /* حفظ دفعة وثائق جديدة [{id, data}]: طلبٌ واحد لكلّ مئة في الموقع، وأربعٌ معًا في غيره. progress(n) بعد كلّ جزء */
  const setMany = async (name, items, progress = () => {}) => {
    const size = db.setMany ? 100 : 4;
    for (let i = 0; i < items.length; i += size) {
      const part = items.slice(i, i + size);
      if (db.setMany) await db.setMany(part.map(x => ({ path: name + '/' + x.id, data: x.data })));
      else await Promise.all(part.map(x => docOf(name, x.id).set(x.data)));
      progress(Math.min(items.length, i + size));
    }
  };
  /* وثائق من مجموعات مختلفة لا معنى لبعضها دون بعض [{path, data}]: في الموقع طلبٌ واحد، تُحفظ كلّها أو لا يُحفظ منها شيء.
     وفي غيره واحدة بعد أخرى، ويُمحى ما كُتب إن تعثّر ما بعده */
  const setTogether = async (items) => {
    if (db.setMany) return db.setMany(items);
    const done = [];
    try { for (const x of items) { const d = db.doc(x.path), s = await d.get(); await d.set(x.data); done.push([d, s.exists ? s.data() : null]); } }
    catch (e) { for (const [d, was] of done.reverse()) await (was ? d.set(was) : d.delete()).catch(() => {}); throw e; }
  };
  /* تعديل وثيقة على أحدث نسخها: fn(النسخة الحاليّة أو null) تُرجع النسخة الجديدة. والتعديلات المتتابعة من الجهاز نفسه تُصَفّ */
  const mutQ = new Map();
  const mutate = (name, id, fn) => {
    const key = name + '/' + id, run = async () => {
      const d = docOf(name, id); if (d.mutate) return d.mutate(fn);
      const s = await d.get(), n = await fn(s.exists ? s.data() : null); await d.set(n); return n;
    };
    const p = (mutQ.get(key) || Promise.resolve()).catch(() => {}).then(run); mutQ.set(key, p); return p;
  };
  /* كاتبان على وثيقة واحدة (محضر، تقرير): يُدمج ما كتبه هذا الجهاز فيما حفظه غيره منذ فُتحت الصفحة، فلا يمحو آخرُهما أوّلَهما.
     base ما فُتحت عليه الصفحة، وmine ما يُراد حفظه، وcur ما في الخادم الآن */
  const nil = (v) => v == null || v === '' || (typeof v === 'object' && !Object.keys(v).length);
  const canon = (v) => nil(v) ? '' : Array.isArray(v) ? '[' + v.map(canon).join() + ']' : typeof v === 'object'
    ? '{' + Object.keys(v).filter(k => !nil(v[k])).sort().map(k => k + ':' + canon(v[k])).join() + '}' : JSON.stringify(v);
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), kid = (x) => obj(x) ? x.id || x.key : null;
  function merge3(base, mine, cur) {
    if (canon(mine) === canon(cur) || canon(base) === canon(cur)) return mine;
    if (canon(base) === canon(mine)) return cur;
    if (obj(mine) && obj(cur)) {
      const b = obj(base) ? base : {}, o = {};
      for (const k of new Set([...Object.keys(mine), ...Object.keys(cur)])) { const v = merge3(b[k], mine[k], cur[k]); if (v !== undefined) o[k] = v; }
      return o;
    }
    if (Array.isArray(mine) && Array.isArray(cur)) {
      const b = Array.isArray(base) ? base : [];
      if ([...mine, ...cur, ...b].every(kid)) {
        const at = (l, k) => l.find(x => kid(x) === k);
        return [...mine.filter(x => at(cur, kid(x)) || !at(b, kid(x)) || canon(at(b, kid(x))) !== canon(x)).map(x => at(cur, kid(x)) ? merge3(at(b, kid(x)), x, at(cur, kid(x))) : x),
          ...cur.filter(x => !at(mine, kid(x)) && !at(b, kid(x)))];
      }
      const had = new Set(b.map(canon)), now = new Set(cur.map(canon));
      return b.every(x => mine.some(y => canon(y) === canon(x))) ? [...cur, ...mine.filter(x => !had.has(canon(x)) && !now.has(canon(x)))] : mine;
    }
    // نصّان طويلان مختلفان في الخانة نفسها: يبقيان معًا، ويرتّبهما صاحب المحضر
    if (typeof mine === 'string' && typeof cur === 'string' && cur && mine && (mine + cur).length > 60) return mine.includes(cur) ? mine : cur.includes(mine) ? cur : cur + '\n' + mine;
    return mine;
  }
  const MOVED = 'تغيّرت حال هذه الصفحة من جهاز آخر (رُفعت أو اعتُمدت أو أُعيدت). انسخ ما كتبته، ثمّ أعد فتحها.';
  const saveOver = (name, id, base, next) => mutate(name, id, (cur) => {
    if (!cur && base.updated) throw new Error('حُذف هذا السجلّ من جهاز آخر');
    if (!cur) return clean(next);
    if (cur.status && base.status && cur.status !== base.status) throw new Error(MOVED);
    const { id: _i, ...b } = base; return clean(merge3(b, clean(next), cur));
  });
  let rowsCache = null; // ذاكرة مؤقّتة أثناء بناء التقارير المجمّعة وحدها
  const rowsOf = async (name) => {
    const load = async () => (await db.collection(name).get()).docs.map(d => ({ id: d.id, ...d.data() }));
    if (!rowsCache) return load();
    if (!rowsCache.has(name)) rowsCache.set(name, load());
    return (await rowsCache.get(name)).map(r => ({ ...r }));
  };
  const SCHOOL = 'central';   // لقاء أنشأته الإدارة أو المتابع المركزي
  const myLesson = (d) => okClub(d.club_id);
  async function cached(fn) {
    const outer = !rowsCache; if (outer) rowsCache = new Map();
    try { return await fn(); } finally { if (outer) rowsCache = null; }
  }
  const oneOf = async (name, id) => {
    // أثناء التقارير المجمّعة: قراءةٌ واحدة للمجموعة بدل قراءةٍ لكلّ فوج
    if (rowsCache && name === 'monthly_notes') return (await rowsOf(name)).find(r => r.id === id) || null;
    const s = await docOf(name, id).get();
    return s.exists ? { id: s.id, ...s.data() } : null;
  };
  const clean = (o) => { const r = {}; for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; };
  const S = (v, max = 400) => (v == null || v === '' ? null : String(v).trim().slice(0, max) || null);
  const N = (v) => (v === '' || v == null ? null : Number(v));
  const B = (v) => (v ? 1 : 0);
  const needWrite = () => { if (!state.writable) throw new Error('هذه النسخة مفتوحة لديك للاطّلاع فقط'); };

  // المحاور الأصليّة: لمنظومة لم تضبط قائمتها بعد، فلا يقف المربّي أمام قائمة فارغة
  const AXES_DEFAULT = ['الاستهداء بالقرآن', 'الاستهداء بالسنة', 'مع الحبيب (السيرة النبوية)', 'تحديات الجيل', 'المعارف المقدسية', 'الهدي النبوي والأخلاق', 'ميادين العزّ',
    'التاريخ الإسلامي والسياقات الإصلاحية', 'القدوات', 'الفقه المالكي', 'العقيدة', 'قصص القرآن', 'معرفة الله', 'البناء التزكوي', 'البناء المهاري'];
  const axesOr = (rows) => rows.length ? rows : AXES_DEFAULT.map((name, i) => ({ id: 'axd' + (i + 1), name, sort_order: i + 1, active: 1 }));
  const WARD_DEFAULT = [
    { key: 'fajr', label: 'صلاة الصبح', levels: ['بنيان', 'رواسي', 'رسوخ'], mode: 'daily' },
    { key: 'prayers', label: 'بقية الصلوات', levels: ['بنيان', 'رواسي', 'رسوخ'], mode: 'percent' },
    { key: 'rawatib_adhkar', label: 'الرواتب والأذكار', levels: ['بنيان', 'رواسي', 'رسوخ'], mode: 'percent' },
    { key: 'dawah', label: 'الكلمة الطيبة', levels: ['رواسي', 'رسوخ'], mode: 'scale' },
    { key: 'quran', label: 'الورد القرآني', levels: ['بنيان', 'رواسي', 'رسوخ'], mode: 'daily' },
    { key: 'birr_walidayn', label: 'أثر البر', levels: ['بنيان'], mode: 'daily' }
  ];
  const wardFor = (level) => state.ward.filter(w => !w.levels || !level || w.levels.includes(level));

  /* ---------- الوِرد: سبعة أيام، أو نسبة مئويّة تُحفظ {p: 80}، أو تقدير ---------- */
  // درجات التقدير من الأدنى (0) إلى الأعلى
  const SCALE_DEFAULT = ['لم يُنجَز', 'قليل', 'جيّد', 'كثير جدًّا'];
  const scaleMax = () => Math.max(1, (state.scale || SCALE_DEFAULT).length - 1);
  const hjAdj = (v) => [-2, -1, 1, 2].includes(+v) ? +v : 0;
  const WARD_MODES = ['daily', 'percent', 'scale'], isP = (v) => !!v && typeof v === 'object' && typeof v.p === 'number';
  const modeOf = (it) => WARD_MODES.includes(it.mode) ? it.mode : (it.key === 'dawah' ? 'scale' : 'daily');
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  /* الشهر التربوي: ستّ حصص — أربعٌ تربويّة، والخامسة لقياس الأثر والمراجعة، والسادسة نشاطٌ تكميليّ.
     الترتيب أَولى ولا يلزم. والحضور ووِرد المحاسبة في الستّ كلّها. */
  const MONTH_SESSIONS = 6;
  const sessionKind = (no) => (+no === 5 ? 'athar' : +no === 6 ? 'takmili' : 'tarbawi');
  const SESSION_KIND_T = { tarbawi: 'حصة تربوية', athar: 'قياس الأثر والمراجعة', takmili: 'النشاط التكميلي' };
  const sessionTitle = (no) => (no ? `الحصة ${no}${+no >= 5 ? ' · ' + SESSION_KIND_T[sessionKind(no)] : ''}` : 'حصة');
  const SESSION_NO_OPTS = [1, 2, 3, 4, 5, 6].map(n => ({ v: n, t: n <= 4 ? `${n}: حصة تربوية` : `${n} · ${SESSION_KIND_T[sessionKind(n)]}` }));
  const IMPACT = ['يحتاج متابعة', 'متوسّط', 'متمكّن'];
  const ACT_TYPES = ['رحلة', 'نشاط رياضي', 'زيارة', 'عمل تطوّعي', 'مسابقة', 'توأمة', 'إفطار جماعي', 'أمسية أو سهرة', 'مخيّم قصير', 'أخرى'];
  // حصص الشهر التربوية نفسه للفوج نفسه
  const monthSessions = (s, all) => {
    const same = (x) => x.group_id === s.group_id && x.id !== s.id && sessionKind(x.session_no) === 'tarbawi'
      && (s.month_label ? x.month_label === s.month_label : String(x.date || '').slice(0, 7) === String(s.date || '').slice(0, 7));
    return all.filter(same).sort((a, b) => (+a.session_no || 9) - (+b.session_no || 9) || String(a.date).localeCompare(String(b.date)));
  };
  // موادّ الحصص التربوية من الشهر نفسه (للحصة الخامسة)
  const monthMaterials = (s, all) => monthSessions(s, all)
      .flatMap(x => [[1, x.material_1, x.axis_1], [2, x.material_2, x.axis_2]].filter(m => m[1])
        .map(([i, t, a]) => ({ key: `${x.id}:${i}`, title: t, axis: a || null, session_no: x.session_no || null, date: x.date })));
  const cleanImpact = (o, keys, mids) => {
    const out = {};
    for (const [mid, v] of Object.entries(o || {})) {
      if (!mids.has(mid) || !v || typeof v !== 'object') continue;
      const r = {}; for (const [k, x] of Object.entries(v)) if (keys.has(k) && [0, 1, 2].includes(+x) && x !== '' && x !== null) r[k] = +x;
      if (Object.keys(r).length) out[mid] = r;
    }
    return out;
  };

  // أسبوع المحاسبة: الأيام السبعة المنتهية بيوم الحصة (حصة الثلاثاء تحاسب من الأربعاء إلى الثلاثاء)
  function weekDays(date) {
    const base = new Date(date + 'T00:00:00');
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base); d.setDate(base.getDate() - 6 + i);
      return { date: ymd(d), name: AR_DAYS[d.getDay()], dm: `${d.getDate()}/${d.getMonth() + 1}` };
    });
  }
  // نسبة إنجاز بند في صفّ واحد (0..1): مصفوفة أيام، أو درجة تقدير، أو علامة قديمة
  function rowFrac(r, it) {
    const v = r?.ward?.[it.key];
    if (Array.isArray(v)) return v.filter(Boolean).length / 7;
    if (isP(v)) return Math.min(1, v.p / 100);
    if (typeof v === 'number') return Math.min(1, v / scaleMax());
    if (r?.ward) return 0;
    return B(r?.[it.key]);
  }
  // سُجّل وِرده؟ ما لم يُسجَّل لا يدخل في المعدّل، فلا يظهر من لم يُسأل كأنّه مقصّر
  const wardRec = (r) => !!r?.ward || state.ward.some(it => B(r?.[it.key]));
  // «5 متربّين» و«12 متربّيًا»: المعدود يتبع عدده
  const memUnit = (n) => { const r = n % 100; return n === 2 ? 'متربّيان' : r >= 3 && r <= 10 ? 'متربّين' : r >= 11 ? 'متربّيًا' : 'متربٍّ'; };
  const grpUnit = (n) => { const r = n % 100; return n === 2 ? 'فوجان' : r >= 3 && r <= 10 ? 'أفواج' : r >= 11 ? 'فوجًا' : 'فوج'; };
  const memCount = (n) => n === 1 ? 'متربٍّ واحد' : n === 2 ? 'متربّيان' : `${n} ${memUnit(n)}`;
  const countAr = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
  // حصيلة بند على مجموعة صفوف (حصص حضرها المتربّي)
  function wardAgg(recs, it) {
    let days = 0, daysOf = 0, chk = 0, chkOf = 0; const sc = [];
    for (const r of recs) {
      const v = r?.ward?.[it.key];
      if (Array.isArray(v)) { days += v.filter(Boolean).length; daysOf += 7; }
      else if (isP(v)) { if (modeOf(it) === 'daily') { days += Math.round(v.p * 7 / 100); daysOf += 7; } else if (modeOf(it) === 'scale') sc.push(v.p / 100 * scaleMax()); }
      else if (typeof v === 'number') sc.push(v);
      else if (r?.ward) { if (modeOf(it) === 'daily') daysOf += 7; else if (modeOf(it) === 'scale') sc.push(0); }
      else { chkOf++; chk += B(r?.[it.key]); }
    }
    const fr = recs.reduce((a, r) => a + rowFrac(r, it), 0);
    const out = { key: it.key, label: it.label, mode: modeOf(it), pct: recs.length ? pct(fr, recs.length) : null, n: recs.length,
      days, daysOf, chk, chkOf };
    const labels = state.scale || SCALE_DEFAULT;
    const weeks = (n) => countAr(n, 'أسبوع واحد', 'أسبوعين', 'أسابيع', 'أسبوعًا');
    if (out.mode === 'percent') { out.text = recs.length ? `${out.pct}٪${recs.length > 1 ? ` (معدّل ${weeks(recs.length)})` : ''}` : '—'; return out; }
    if (sc.length) {
      out.avg = sc.reduce((a, b) => a + b, 0) / sc.length; out.scaleLabel = labels[Math.round(out.avg)] || '';
      // البند المقدَّر يُحسب على الأسابيع التي قُدِّر فيها فعلًا
      if (out.mode === 'scale') out.pct = Math.round(100 * out.avg / scaleMax());
    }
    const dayTxt = days === 0 ? `0 من ${daysOf}` : `${countAr(days, 'يوم واحد', 'يومان', 'أيام', 'يومًا')} من ${daysOf}`;
    const oldTxt = chkOf ? `${chk} من ${chkOf} بالتسجيل السابق` : '';
    if (daysOf && (out.mode === 'daily' || !sc.length)) out.text = dayTxt + (oldTxt ? `، و${oldTxt}` : '');
    else if (sc.length) out.text = `${out.scaleLabel}${sc.length > 1 ? ` (معدّل ${weeks(sc.length)})` : ''}`;
    else out.text = chkOf ? `${chk} من ${chkOf}` : '—';
    return out;
  }
  function cleanWard(src) {
    const w = {};
    for (const it of state.ward) {
      const v = src[it.key];
      if (Array.isArray(v)) w[it.key] = Array.from({ length: 7 }, (_, i) => B(v[i]));
      else if (isP(v)) { if (Number.isFinite(v.p)) w[it.key] = { p: Math.max(0, Math.min(100, Math.round(v.p))) }; }
      else if (v !== null && v !== '' && v !== undefined && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= scaleMax()) w[it.key] = Number(v);
    }
    return w;
  }


  /* ======== الكيانات العامّة لبقيّة المشاريع ======== */
  // كلّ كيان: حقوله، وما يظهر منها في الجدول. type: text|area|date|number|select|ref
  const ZAD_METHODS = ['الكتابة على اللوح', 'من المصحف', 'التلقين', 'السماع والترديد'];
  const ENT = {
    // ----- الزاد (تحفيظ القرآن) -----
    circles: { module: 'zad', label: 'الحلقة', fields: [
      { k: 'name', t: 'اسم الحلقة', type: 'text', req: 1, col: 1 },
      { k: 'club_id', t: 'النادي', type: 'ref', ref: 'clubs', col: 1, must: 1, def: 'club' },
      { k: 'teacher', t: 'المعلّم', type: 'text', col: 1, sug: 1 },
      { k: 'email', t: 'بريد المعلّم', type: 'email', priv: 1, ph: 'name@gmail.com' },
      { k: 'inside', t: 'هل المعلّم من أعضاء المنظومة؟', type: 'select', opts: ['نعم', 'لا'], x: 1 },
      { k: 'riwaya', t: 'الرواية', type: 'select', opts: ['ورش', 'حفص'], col: 1, def: 'ورش' },
      { k: 'place', t: 'المكان', type: 'text', x: 1, sug: 1 },
      { k: 'day', t: 'أيّام الحلقة', type: 'days', col: 1 },
      { k: 'time', t: 'التوقيت', type: 'clock', ph: '16:00 أو بعد العصر' },
      { k: 'status', t: 'الحالة', type: 'select', opts: ['نشطة', 'متوقّفة'], col: 1, def: 'نشطة', x: 1 },
      { k: 'notes', t: 'ملاحظات', type: 'area', x: 1 } ] },
    students: { module: 'zad', label: 'الطالب', fields: [
      { k: 'full_name', t: 'الاسم واللقب', type: 'text', req: 1, col: 1, person: 1 },
      { k: 'circle_id', t: 'الحلقة', type: 'ref', ref: 'circles', col: 1, must: 1 },
      { k: 'birth_date', t: 'تاريخ الميلاد', type: 'date', priv: 1, x: 1 },
      { k: 'guardian_phone', t: 'هاتف الوليّ', type: 'tel', col: 1, priv: 1 },
      { k: 'memorized', t: 'المحفوظ عند الالتحاق', type: 'text', x: 1, ph: 'اختر أو اكتب', list: ['لم يبدأ بعد', 'أقلّ من حزب', 'حزب', 'جزء عمّ', 'خمسة أحزاب', 'ربع القرآن', 'نصف القرآن', 'القرآن كاملًا'] },
      { k: 'method', t: 'طريقة الحفظ', type: 'select', opts: ZAD_METHODS, x: 1 },
      { k: 'status', t: 'الحالة', type: 'select', opts: ['نشط', 'منقطع'], col: 1, def: 'نشط', x: 1 },
      { k: 'notes', t: 'ملاحظات', type: 'area', x: 1 } ] },
    // ----- مدرسة الرواحل -----
    trainees: { module: 'rawahil', label: 'المتكوّن', fields: [
      { k: 'full_name', t: 'الاسم واللقب', type: 'text', req: 1, col: 1, person: 1 },
      { k: 'club_id', t: 'النادي', type: 'ref', ref: 'clubs', col: 1, must: 1, def: 'club' },
      { k: 'cohort', t: 'الفوج', type: 'select', opts: ['فوج الخميس', 'فوج السبت'], col: 1, must: 1 },
      { k: 'phone', t: 'الهاتف', type: 'tel', col: 1, priv: 1 },
      { k: 'status', t: 'الحالة', type: 'select', opts: ['نشط', 'منقطع'], col: 1, def: 'نشط', x: 1 },
      { k: 'notes', t: 'ملاحظات', type: 'area', x: 1 } ] },
    // ----- هذه سبيلي -----
    missions: { module: 'sabili', label: 'الثغر', fields: [
      { k: 'title', t: 'الثغر / المهمّة', type: 'text', req: 1, col: 1 },
      { k: 'kind', t: 'النوع', type: 'select', opts: ['متابعة مدرسة قرآنية', 'اتّفاق مع إدارة', 'شراكة مع مسجد أو جمعية', 'مبادرة مستمرّة', 'أخرى'], col: 1 },
      { k: 'owner', t: 'المتربّي المكلَّف', type: 'text', col: 1, sug: 1 },
      { k: 'club_id', t: 'النادي', type: 'ref', ref: 'clubs', col: 1, must: 1, def: 'club' },
      { k: 'due', t: 'الموعد', type: 'date', col: 1, must: 1 },
      { k: 'status', t: 'الحالة', type: 'select', opts: ['مسنَد', 'جارٍ', 'أُنجز', 'متعثّر'], col: 1, must: 1, def: 'مسنَد' },
      { k: 'notes', t: 'ملاحظات', type: 'area' } ] },
    media: { module: 'sabili', label: 'المادّة الإعلامية', shared: 1, fields: [   // shared: يقرؤها كلّ من له المشروع، ولا يغيّرها إلا ناديها
      { k: 'title', t: 'العنوان', type: 'text', req: 1, col: 1 },
      { k: 'series', t: 'السلسلة', type: 'select', opts: ['فتية عظماء', 'أنوار الفتح', 'مكارم'], col: 1 },
      { k: 'owner', t: 'المُعِدّ', type: 'text', col: 1, sug: 1 },
      { k: 'club_id', t: 'النادي', type: 'ref', ref: 'clubs', col: 1, must: 1, def: 'club' },
      { k: 'date', t: 'التاريخ', type: 'date', col: 1 },
      { k: 'status', t: 'الحالة', type: 'select', opts: ['فكرة', 'قيد الإعداد', 'جاهزة', 'نُشرت'], col: 1, def: 'فكرة' },
      { k: 'notes', t: 'ملاحظات', type: 'area' } ] },
    sab_places: { module: 'sabili', label: 'المكان', fields: [
      { k: 'name', t: 'اسم المكان', type: 'text', req: 1, col: 1, ph: 'مدرسة الفرقان القرآنيّة' },
      { k: 'kind', t: 'نوعه', type: 'select', opts: ['مدرسة قرآنيّة', 'مسجد', 'فوج كشفيّ', 'فوج قرآنيّ', 'مؤسّسة تعليميّة', 'جمعيّة', 'مشروع تربويّ آخر'], col: 1, def: 'مدرسة قرآنيّة' },
      { k: 'club_id', t: 'النادي', type: 'ref', ref: 'clubs', must: 1, def: 'club' },
      { k: 'contact', t: 'من يستقبلنا؟', type: 'text', col: 1, ph: 'المعلّم أو المدير' },
      { k: 'phone', t: 'هاتف الإدارة', type: 'tel', col: 1 },
      { k: 'every', t: 'كم نزورهم؟', type: 'select', opts: ['حسب الظرف', 'كلّ شهر', 'كلّ شهرين'], col: 1, def: 'حسب الظرف' },
      { k: 'deal', t: 'الاتّفاق', type: 'select', opts: ['اتّفقنا معهم', 'نتواصل معهم', 'توقّفت الزيارة'], col: 1, def: 'اتّفقنا معهم' },
      { k: 'area', t: 'العنوان', type: 'text', x: 1 },
      { k: 'level', t: 'أعمارهم', type: 'select', opts: ['ابتدائيّ', 'متوسّط', 'ثانويّ', 'جامعيّ', 'مختلطة'], x: 1 },
      { k: 'notes', t: 'ملاحظات', type: 'area', x: 1 } ] },
    // ----- مركز النور -----
    centers: { module: 'nour', label: 'المركز', fields: [
      { k: 'season', t: 'الموسم', type: 'text', req: 1, col: 1, ph: 'صيف 2027' },
      { k: 'level', t: 'الفئة المستهدفة', type: 'select', col: 1, opts: ['بنيان', 'رواسي', 'بنيان ورواسي'], def: 'بنيان' },
      { k: 'kind', t: 'نوع المحضن', type: 'select', col: 1, opts: ['صيفي', 'خريفي', 'شتوي', 'ربيعي', 'على مدار العام', 'مناسبة خاصّة'] },
      { k: 'club_id', t: 'النادي', type: 'ref', ref: 'clubs', col: 1, must: 1, def: 'club' },
      { k: 'director', t: 'المدير', type: 'text', col: 1, x: 1, sug: 1 },
      { k: 'start', t: 'البداية', type: 'date', col: 1 },
      { k: 'end', t: 'النهاية', type: 'date', col: 1 },
      { k: 'notes', t: 'ملاحظات', type: 'area', x: 1 } ] },
    center_staff: { module: 'nour', label: 'العضو', fields: [
      { k: 'name', t: 'الاسم', type: 'text', req: 1, col: 1 },
      { k: 'center_id', t: 'المركز', type: 'ref', ref: 'centers', must: 1 },
      { k: 'role', t: 'المهمّة', type: 'select', col: 1, opts: ['مدير', 'نائب المدير', 'مسؤول الخدمات', 'مسؤول النشاطات',
        'مشرف مادّة', 'مسؤول الترفيه', 'معلّم القرآن'] },
      { k: 'phone', t: 'الهاتف', type: 'tel', col: 1, priv: 1 } ] },
    campers: { module: 'nour', label: 'المتربّي', fields: [
      { k: 'full_name', t: 'الاسم واللقب', type: 'text', req: 1, col: 1, person: 1 },
      { k: 'center_id', t: 'المركز', type: 'ref', ref: 'centers', must: 1 },
      { k: 'src', t: 'من أين؟', type: 'select', opts: ['من خارج نشاطنا', 'من حلقة قرآنيّة', 'من فوج تربويّ'], col: 1, def: 'من خارج نشاطنا' },
      { k: 'age', t: 'السنّ', type: 'number', min: 3, max: 99, col: 1 },
      { k: 'level', t: 'فئته', type: 'select', opts: ['بنيان', 'رواسي'], col: 1, x: 1 },
      { k: 'phone', t: 'هاتف الوليّ', type: 'tel', col: 1, priv: 1 },
      { k: 'status', t: 'الحالة', type: 'select', opts: ['نشط', 'منقطع'], col: 1, def: 'نشط', x: 1 },
      { k: 'notes', t: 'ملاحظات', type: 'area' } ] }
  };
  // وثائق تحمل صفوفًا لكلّ شخص (تسميع الزاد، حضور مدرسة الرواحل)
  const ROWDOC = {
    circle_sessions: { module: 'zad', people: 'students', by: 'circle_id', parent: 'circle_id' },
    lessons: { module: 'rawahil', people: 'trainees', by: null, parent: null }
  };

  // الهاتف لا يُكتب ممّن لا يراه: الخادم يهمله، فيُقال ذلك بدل أن يضيع بصمت
  const phoneGate = async (name, doc, cur) => {
    if (!['trainees', 'campers', 'center_staff'].includes(name) || !doc.phone || doc.phone === cur?.phone) return;
    const c = name === 'trainees' ? doc.club_id : doc.center_id && (await oneOf('centers', doc.center_id))?.club_id;
    if (!canSeeContact(name, c)) throw new Error(name === 'trainees' ? 'هاتف المتكوّن يكتبه رئيس ناديه أو مسؤول التكوين أو الإدارة.' : 'الهاتف يكتبه رئيس نادي المركز أو الإدارة. اختر المركز أوّلًا، وتأكّد أنّ له ناديًا.');
  };
  const entFields = (name) => ENT[name]?.fields || [];
  const fixMail = (v) => { const m = S(v, 160)?.toLowerCase() || ''; if (m && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(m)) throw new Error('البريد غير مكتوب كما ينبغي، مثاله: name@gmail.com'); return m; };
  function entSanitize(name, body, cur = {}) {
    const o = { ...cur };
    delete o.id;
    for (const f of entFields(name)) {
      if (!Object.prototype.hasOwnProperty.call(body, f.k) && cur[f.k] !== undefined) continue;
      const v = !Object.prototype.hasOwnProperty.call(body, f.k) && f.k === 'status' ? f.def : body[f.k];   // السجلّ الجديد: حاله الأولى بلا سؤال
      if (f.type === 'days' && S(v) && v !== cur[f.k] && !daysIn(v).length) throw new Error(`لم تُعرف ${f.t}. اكتبها بأسمائها، مثل: الأحد والأربعاء.`);
      if (f.k === 'full_name' || (name === 'center_staff' && f.k === 'name')) { o[f.k] = fixName(v, cur[f.k], f.t); continue; }
      if (f.k === 'birth_date') { o[f.k] = fixBirth(v, cur[f.k]); continue; }
      if (f.req && ['title', 'season', 'name'].includes(f.k)) { o[f.k] = fixTitle(v, cur[f.k], f.t); continue; }
      if (f.type === 'date') { o[f.k] = fixPlan(v, cur[f.k], f.t); continue; }
      o[f.k] = f.type === 'number' ? fixNum(v, cur[f.k], f.min ?? 0, f.max ?? 100000, f.t) : f.type === 'tel' ? fixPhone(v, cur[f.k]) : f.type === 'email' ? fixMail(v) : f.type === 'clock' ? fixTime(v, cur[f.k]) : S(v, f.type === 'area' ? 3000 : 200);
    }
    // توقيت كلّ يوم على حدة، إن اختلفت الأوقات
    if (name === 'circles') {
      const l = daysIn(o.day), t = {}, asked = Object.prototype.hasOwnProperty.call(body, 'by_day');
      for (const i of l) {
        let x = cur.times?.[i];
        if (asked) try { x = body.by_day ? fixTime(body['tm_' + i], x) : null; } catch (e) { throw new Error(`${WEEK[i]}: ${e.message}`); }
        if (x) t[i] = x;
      }
      const v = Object.values(t), same = v.length === l.length && new Set(v).size === 1;
      o.times = v.length && !same ? t : undefined;
      if (v.length) o.time = same ? v[0] : null;
    }
    return clean(o);
  }
  // موعد الحلقة كما يُقرأ، وتوقيتها في يوم بعينه
  const circleWhen = (c) => c.times ? daysIn(c.day).map(i => WEEK[i] + (c.times[i] ? ' ' + c.times[i] : '')).join('، ') : [c.day, c.time].filter(Boolean).join(' ');
  const circleTime = (c, date) => (c.times ? c.times[new Date(date + 'T12:00:00').getDay()] : c.time) || '';

  const entCheck = (name, o) => {
    for (const f of entFields(name)) if (f.req && !S(o[f.k])) throw new Error(f.t + ' مطلوب');   // لا يُمحى الاسم عند التعديل
    if (name === 'centers' && o.start && o.end && o.end < o.start) throw new Error('نهاية المركز قبل بدايته.');
    for (const f of entFields(name)) if (f.must && !o[f.k]) throw new Error(f.t + ' مطلوب' + (f.k === 'status' ? 'ة' : ''));
    if (name === 'missions') { if (o.status === MISSION_DONE) o.done_at = o.done_at || today(); else delete o.done_at; }   // يوم الإنجاز، ليُحسب الثغر في شهره
    return o;
  };
  const MISSION_DONE = 'أُنجز';
  // اليوم الذي يُحسب فيه إنجاز الثغر، والثغر الذي فات موعده ولم يُنجز
  const missionDone = (m) => m.status === MISSION_DONE ? (m.done_at || m.due || '') : '';
  const missionLate = (m) => m.status !== MISSION_DONE && !!m.due && m.due < today();

  // من لا يرى البيانات الشخصيّة لا يغيّرها بالحفظ
  const memberPrivate = (body, cur, see) => {
    if (!see && ['birth_date', 'phone', 'guardian_phone', 'address'].some(k => body[k] && String(body[k]) !== String(cur[k] || '')))
      throw new Error('الهاتف والعنوان وتاريخ الميلاد يكتبها مربّي الفوج أو رئيس ناديه أو الإدارة');
    return see
    ? { birth_date: fixBirth(body.birth_date, cur.birth_date), phone: fixPhone(body.phone, cur.phone), guardian_phone: fixPhone(body.guardian_phone, cur.guardian_phone), address: S(body.address, 200) }
    : { birth_date: cur.birth_date, phone: cur.phone, guardian_phone: cur.guardian_phone, address: cur.address };
  };

  // الفوج المتوقّف لا يُضاف إليه شيء حتّى يُعاد تنشيطه
  const needLive = (gid) => { const g = groupOf(gid); if (g && groupOff(g)) throw new Error(g.status === 'متوقف' ? `«${g.name}» متوقّف. أعد تنشيطه من «تعديل الفوج» أوّلًا.` : `نادي «${g.name}» متوقّف. أعد تنشيط النادي أوّلًا.`); };
  // بطاقة متربٍّ جديدة، جاهزة للحفظ
  const newMember = async (body, was = {}) => clean({
    code: await newCode(await rowsOf('members')), full_name: fixName(body.full_name, was.full_name, 'اسم المتربّي'), guardian_name: S(body.guardian_name, 120),
    ...memberPrivate(body, was, canSeePrivate(String(body.group_id))), school_level: S(body.school_level, 80), group_id: String(body.group_id),
    world_stage: ['الخروج من التفاهة', 'الاستقامة الراشدة', 'العطاء والثغرية'].includes(body.world_stage) ? body.world_stage : 'الاستقامة الراشدة',
    assignment: S(body.assignment, 160), join_date: fixJoin(body.join_date, was.join_date, body.birth_date) || today(), status: 'نشط', notes: S(body.notes, 2000) });
  const oneName = async (col, name, key, id, msg, where = () => true) => { if ((await rowsOf(col)).some(x => x.id !== id && where(x) && key(x.name) === key(name))) throw new Error(msg); };
  async function newCode(members) {
    const used = new Set(members.map(m => m.code));
    const ab = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let t = 0; t < 60; t++) {
      let s = '';
      for (let i = 0; i < 6; i++) s += ab[Math.floor(Math.random() * ab.length)];
      if (!used.has('MR-' + s)) return 'MR-' + s;
    }
    return 'MR-' + uid().toUpperCase().slice(0, 6);
  }

  /* ======== الصلاحيات والنطاق ======== */
  const ROLES = {
    admin: 'الإدارة العامة', followup: 'المتابع المركزي', club_followup: 'متابع النادي', club_manager: 'رئيس النادي',
    mentor: 'مربّي فوج', module_lead: 'مسؤول مشروع', assistant: 'مساعد مربّي', raheel: 'متربٍّ',
    // مسؤول أوتاد المركزي: يرى نشاطات الأندية الميدانية كلّها، ويعتمد المبيت والمخيّم في مرحلته الثانية
    awtad_lead: 'مسؤول أوتاد المركزي',
    // مكتب النادي (دليل إدارة النادي التربوي): كلّ صفة مربوطة بنادي صاحبها
    secretary: 'مسؤول الإدارة', activities: 'مسؤول الأنشطة', media: 'مسؤول الإعلام', sabili_lead: 'مسؤول هذه سبيلي',
    training: 'مسؤول التكوين', duty: 'المداوم',
    // معلّم الحلقة القرآنيّة: حلقاته المسنَدة وحدها في الزاد
    circle_teacher: 'معلّم حلقة',
    // مدير المدرسة القرآنيّة: له في حلقات ناديه ما لرئيس النادي، في الزاد وحده
    quran_head: 'مدير المدرسة القرآنيّة',
    // نائب الرئيس: تُحفظ معها صفة الرئيس، فله صلاحيّاتها نفسها في الخادم والتطبيق، ويبقى للنادي رئيس واحد بالاسم
    club_deputy: 'نائب رئيس النادي'
  };
  /* الإعلام (notes/media.md): قسم عمليّ خفيف: صفة وصفحة ومنشورات وزرّ في بطاقة النشاط.
     وMEDIA_TRACK متابعته الدقيقة، وهي موقوفة حتّى يُتّفق على صورتها: المادّة الإعلامية في «هذه سبيلي»، والتقرير الشهريّ، والتذكير في «مهامّي» */
  const MEDIA = window.MQ_MEDIA !== false, MEDIA_TRACK = MEDIA && window.MQ_MEDIA_TRACK === true;
  const ROLE_ORDER = ['admin', 'followup', 'club_manager', 'club_deputy', 'club_followup', 'secretary', 'activities', 'media', 'sabili_lead', 'training', 'duty',
    'awtad_lead', 'module_lead', 'quran_head', 'mentor', 'assistant', 'circle_teacher', 'raheel'].filter(r => MEDIA || r !== 'media');
  // صفات المكتب: تعمل في نادي صاحبها، ولا تفتح بيانات الأفواج والمتربّين
  const OFFICE_ROLES = ['secretary', 'activities', 'media', 'sabili_lead', 'training', 'duty'].filter(r => MEDIA || r !== 'media');
  // من كانت صفته في الإعلام: تبقى في سجلّه لتعود معه، ولا يُعمل بها
  const heldMedia = (a) => !MEDIA && [...(Array.isArray(a?.roles) ? a.roles : []), a?.role].includes('media');
  const CLUB_HEADS = ['club_manager', 'club_followup'];
  // صفات لا تعمل إلّا في نادٍ بعينه
  const IN_CLUB = [...CLUB_HEADS, 'club_deputy', 'quran_head', ...OFFICE_ROLES];
  // صاحب صفة «متربٍّ» وحدها: يرى المشاريع ويملأ استمارة النزول، ولا يدخل غيرها
  const onlyRaheel = () => !state.admin && !!state.user && (state.user.roles || []).every(r => r === 'raheel');
  // أهل الميدان وحدهم: مربّي الفوج ومساعده ومعلّم الحلقة، دون صفة أخرى. شاشاتهم عمل اليوم وحده
  const fieldOnly = () => !state.admin && !!state.user && ['mentor', 'assistant', 'circle_teacher', 'quran_head'].some(has)
    && (state.user.roles || []).every(r => ['mentor', 'assistant', 'circle_teacher', 'quran_head', 'raheel'].includes(r));
  // صاحب صفات المكتب وحدها (دون صفة تربوية): لا يرى صفحات الأفواج والمتربّين
  const officeOnly = () => !state.admin && !!state.user && (state.user.roles || []).some(r => OFFICE_ROLES.includes(r))
    && (state.user.roles || []).every(r => OFFICE_ROLES.includes(r) || ['raheel', 'circle_teacher', 'quran_head'].includes(r));
  // أهل الحلقات وحدهم (المعلّم ومدير المدرسة القرآنيّة): الزاد وما يلزمه، دون صفحات الأفواج والمتربّين
  const teacherOnly = () => !state.admin && !!state.user && ['circle_teacher', 'quran_head'].some(has) && (state.user.roles || []).every(r => ['raheel', 'circle_teacher', 'quran_head'].includes(r));
  const quranOf = (cid) => has('quran_head') && !!cid && cid === state.user.club_id;
  // عضو مكتب نادٍ: رئيسه ومتابعه وأصحاب صفات المكتب، والإدارة والمتابع المركزي على كلّ النوادي
  const inOffice = () => !!state.user && (state.admin || has('followup') || [...CLUB_HEADS, ...OFFICE_ROLES].some(has));
  const rolesOf = (a) => {
    const r = (Array.isArray(a?.roles) && a.roles.length ? a.roles : [a?.role || 'mentor']).filter(x => ROLES[x]);
    if (r.includes('club_deputy') && !r.includes('club_manager')) r.push('club_manager');
    // من لا صفة له إلا الإعلام لا يصير مربّيًا بإيقافه
    if (heldMedia(a)) return ROLE_ORDER.filter(x => r.includes(x));
    return r.length ? ROLE_ORDER.filter(x => r.includes(x)) : ['mentor'];
  };
  const isDeputy = (a) => rolesOf(a).includes('club_deputy');
  // الصفات كما تُقرأ: النائب نائب، ولا يُكتب معها «رئيس النادي»
  const roleNames = (a) => { const r = rolesOf(a); return r.filter(x => x !== 'club_manager' || !r.includes('club_deputy')); };
  const has = (r) => !!state.user && (state.admin && r === 'admin' || (state.user.roles || [state.user.role]).includes(r));
  const MODULE_KEYS = { manhal: 'الأفواج التربوية', zad: 'الزاد', rawahil: 'مدرسة الرواحل',
    sabili: 'هذه سبيلي', nour: 'مركز النور التربوي', awtad: 'أوتاد' };

  const sc = () => state.scope;
  const seesAll = () => sc().all;
  const okClub = (id) => seesAll() || !id || sc().clubs.includes(id);
  /* سلّم الصفات في الأفواج التربوية: المتابع المركزي ← رئيس النادي ← متابع النادي ← المربّي ← مساعد المربّي.
     نطاق النادي كلّه لصفات النادي وحدها؛ أمّا المربّي ومساعده فنطاقهما أفواجهما، ولو سُجّل ناديهما في حسابهما. */
  const CLUB_LEVEL = ['club_manager', 'club_followup', 'module_lead'];
  const okClubLead = (id) => seesAll() || (!!sc().clubLevel && !!id && sc().clubs.includes(id));
  const okGroup = (id) => {
    if (seesAll()) return true;
    if (sc().groups.includes(id)) return true;
    const g = state.groups.find(x => x.id === id);
    return !!(g && sc().clubLevel && sc().clubs.includes(g.club_id));
  };
  const groupClub = (gid) => state.groups.find(x => x.id === gid)?.club_id;
  // إدارة الفوج نفسه (بياناته وطاقمه وحذف متربّيه ونقلهم بين الأفواج): لصفات النادي فما فوقها
  const canManageGroup = (gid) => !state.suspended && state.writable && (state.admin || has('followup')
    || (['club_manager', 'club_followup'].some(has) && okClubLead(groupClub(gid))));
  // البيانات الشخصيّة (الهاتف والعنوان وتاريخ الميلاد والبريد): للإدارة، ورئيس النادي في ناديه؛ وللمربّي ومساعده في متربّي فوجهما.
  // القاعدة نفسها مفروضة في الخادم (web-src/private.sql)، وهذه للواجهة
  const canSeeStaffPrivate = (gid) => state.admin || (has('club_manager') && !!state.user.club_id && groupClub(gid) === state.user.club_id);
  const canSeePrivate = (gid) => canSeeStaffPrivate(gid) || (['mentor', 'assistant'].some(has) && sc().groups.includes(gid));
  /* الحلقات القرآنيّة مستقلّة عن الأفواج، ولها معلّموها. القاعدة نفسها في الخادم (web-src/rules.sql).
     الكتابة: معلّم الحلقة في حلقته، وصفات النادي في ناديها، والمتابع المركزي والإدارة. والاطّلاع لمن له «الزاد» في النادي. */
  const zadWrite = (c) => !!c && !state.suspended && state.writable && (seesAll() || sc().circles.includes(c.id) || canCircle(c.club_id));
  const canCircle = (cid) => !state.suspended && state.writable && (seesAll() || (okModule('zad') && (okClubLead(cid) || quranOf(cid))));
  const canAddCircle = () => canCircle(state.user?.club_id);
  const canSeeStudent = (c) => state.admin || (!!c && (sc().circles.includes(c.id) || quranOf(c.club_id) || (has('club_manager') && !!state.user.club_id && c.club_id === state.user.club_id)));
  /* هواتف مدرسة الرواحل ومركز النور وبطاقات الأنشطة: للإدارة، ورئيس النادي ومن يُعدّ السجلّ في ناديه، ومسؤول المشروع. وهي في الخادم كذلك (web-src/private.sql) */
  const CONTACT = { trainees: ['rawahil', 'training'], campers: ['nour'], center_staff: ['nour'], activities: [null, 'activities'] };
  const canSeeContact = (kind, cid, project) => { const [m, ...posts] = CONTACT[kind], mod = m || project;
    return state.admin || (!!cid && cid === state.user?.club_id && ['club_manager', ...posts].some(has))
      || (has('module_lead') && okModule(mod) && (!state.user.club_id || state.user.club_id === cid)) || (kind === 'activities' && mod === 'awtad' && has('awtad_lead')); };
  // هواتف البطاقة في مفتاح واحد (contacts) يعزله الخادم: تُوضع في أماكنها عند العرض، وتُجمع عند الحفظ
  const actIn = (a) => { if (!a?.contacts) return a; let c; try { c = JSON.parse(a.contacts); } catch { return a; } const { contacts: _c, ...x } = a;
    if (x.participants) x.participants = x.participants.map(p => !p.pid && !p.gphone && c.p?.[p.k] ? { ...p, gphone: c.p[p.k] } : p);
    if (x.staff) x.staff = x.staff.map(s => !s.phone && c.s?.[s.name] ? { ...s, phone: c.s[s.name] } : s); return x; };
  const actOut = (a) => { const p = {}, s = {}, { contacts: _c, ...x } = a;
    if (x.participants) x.participants = x.participants.map(({ gphone, ...r }) => { if (gphone && !r.pid) p[r.k] = gphone; return r; });
    if (x.staff) x.staff = x.staff.map(({ phone, ...r }) => { if (phone) s[r.name] = phone; return r; });
    if (Object.keys(p).length || Object.keys(s).length) x.contacts = JSON.stringify({ p, s }); return x; };
  // إضافة المتربّين: لمن يدير الفوج، وللمربّي في فوجه وحده. والنقل والحذف لمن يدير الفوج (canManageGroup)
  const canAddMember = (gid) => canManageGroup(gid) || (!state.suspended && state.writable && has('mentor') && sc().groups.includes(gid));
  // مساعد المربّي يقترح متربّيًا لفوجه، فيُضاف بموافقة مربّيه أو رئيس ناديه أو نائبه. والموافق يرى هاتف الوليّ، فلا يضيع بالضمّ
  const canOfferMember = (gid) => !canAddMember(gid) && !state.suspended && state.writable && has('assistant') && sc().groups.includes(gid);
  // المربّي يضيف مساعده في فوجه. ودخول المساعد إلى حسابه تفعّله الإدارة العامة
  const AIDE = 'مساعد المربّي', canAddAide = (gid) => !canManageGroup(gid) && !state.suspended && state.writable && has('mentor') && sc().groups.includes(gid);
  const canStaff = (s) => canManageGroup(s.group_id) || (canAddAide(s.group_id) && s.role === AIDE && !s.account_id);
  const canPassMember = (gid) => canAddMember(gid) && canSeePrivate(gid);
  const canAddMembers = () => !state.suspended && state.writable && (state.admin || ['followup', 'club_manager', 'club_followup'].some(has) || state.groups.some(g => canAddMember(g.id)));
  // مساعد المربّي وحده (دون صفة أعلى): يسجّل الحصص والحضور والمتابعة، ولا يضيف متربّين ولا يحذف حصصًا
  /* ما يلزم قبل غيره: النادي ثمّ الفوج ثمّ المتربّون، والحلقة ثمّ طلبتها. لكلّ واحد موضع إضافته ومن يضيفه؛
     فالصفحة الفارغة تفتح نموذج الإضافة نفسه، ولا تُحيل إلى صفحة أخرى، ولا يقف زرّ عند «أضف كذا أوّلًا». */
  const ADD = {
    club: { t: 'إضافة نادٍ', v: 'clubs', may: () => canEditClubs(), no: 'لا نادي بعد', who: 'تُضيف النواديَ إدارةُ المنظومة أو المتابع المركزي.' },
    group: { t: 'إضافة فوج', v: 'groups', may: () => canAddGroup(), no: 'لا أفواج بعد', who: 'يُضيف الأفواجَ رئيسُ النادي أو متابعُه أو إدارة المنظومة.' },
    member: { t: 'إضافة متربٍّ', v: 'members', may: () => canAddMembers() || state.groups.some(g => canOfferMember(g.id)), no: 'لا متربّين بعد', who: 'يُضيف المتربّين مربّي الفوج أو رئيسُ النادي أو متابعُه أو إدارة المنظومة.' },
    circle: { t: 'إضافة حلقة', v: 'zad', tab: ['tab_zad', 'circles'], may: () => canAddCircle(), no: 'لا حلقات بعد', who: 'تُضيف الحلقاتِ إدارةُ المنظومة أو رئيسُ النادي ومتابعُه أو مديرُ المدرسة القرآنيّة.' },
    student: { t: 'إضافة طالب', v: 'zad', tab: ['tab_zad', 'students'], may: () => !readOnly() && (canAddCircle() || sc().circles.length > 0), no: 'لا طلبة بعد', who: 'يُضيف الطلبةَ معلّمُ الحلقة أو مديرُ المدرسة القرآنيّة أو رئيسُ النادي ومتابعُه.' },
    trainee: { t: 'إضافة متكوّن', v: 'rawahil', tab: ['tab_rawahil', 'trainees'], may: () => !readOnly(), no: 'لا متكوّنين بعد', who: 'يُضيف المتكوّنين مسؤولُ التكوين أو رئيسُ النادي.' },
    center: { t: 'إضافة مركز', v: 'nour', tab: ['tab_nour', 'centers'], may: () => !readOnly(), no: 'لا مركز بعد', who: 'يُضيف المراكزَ مسؤولُ المشروع أو رئيسُ النادي.' }
  };
  Object.assign(ADD, {
    session: { t: 'حصّة تربويّة', i: 'calendar', v: 'sessions', may: () => !readOnly(), sel: '#view #new' },
    activity: { t: 'نشاط', i: 'flag', v: 'activities', may: () => !!Murtaqa.office?.canPropose?.(), sel: '#view [data-anew]' },
    meeting: { t: 'اجتماع', i: 'users', v: 'meetings', may: () => !!Murtaqa.office?.canMeet?.(Murtaqa.office.curClub()), sel: '#view [data-mnew]' },
    visit: { t: 'نزول ميداني', i: 'clip', v: 'visits', may: () => !state.suspended, sel: '#vnew' },
    place: { t: 'مكان نزوره', i: 'building', v: 'sabili', tab: ['tab_sabili', 'sab_places'], may: () => !readOnly() },
    mission: { t: 'ثغر', i: 'path', v: 'sabili', tab: ['tab_sabili', 'missions'], may: () => !readOnly() }
  });
  // «ماذا تضيف؟»: ما يحقّ لصاحب الحساب وحده، الأكثر تكرارًا أوّلًا ثمّ ما يُنشأ مرّة
  const ADDS = [['العمل اليوميّ', [['session', 'حصّة تربويّة', 'calendar'], ['activity', 'نشاط', 'flag'], ['meeting', 'اجتماع', 'users'], ['visit', 'نزول ميداني', 'clip'], ['mission', 'ثغر', 'path']]],
    ['الأشخاص', [['member', 'متربٍّ', 'users'], ['student', 'طالب في حلقة', 'mushaf'], ['trainee', 'متكوّن', 'users']]],
    ['البناء', [['group', 'فوج', 'layers'], ['circle', 'حلقة قرآن', 'mushaf'], ['club', 'نادٍ', 'building'], ['center', 'مركز', 'home'], ['place', 'مكان لـ«هذه سبيلي»', 'flag']]]];
  const adds = () => state.suspended ? [] : ADDS.map(([s, l]) => [s, l.filter(([k]) => mayAdd(k))]).filter(([, l]) => l.length);
  const addMenu = () => modal({ title: 'ماذا تضيف؟', body: adds().map(([s, l]) => `<h4 class="add-h">${s}</h4><div class="add-g">${l.map(([k, t, i]) => `<button type="button" data-newof="${k}">${icon(i)}<span>${t}</span></button>`).join('')}</div>`).join(''),
    onOpen: (b, close) => $$('[data-newof]', b).forEach(x => x.onclick = () => { close(); goAdd(x.dataset.newof); }) });
  const mayAdd = (k) => ADD[k].may() && allowedViews().includes(ADD[k].v);
  const addBtn = (k, said = '') => mayAdd(k) ? `<div class="empty-a"><button data-goadd="${k}">${icon('plus')} ${ADD[k].t}</button></div>` : said === ADD[k].who ? '' : `<div>${ADD[k].who}</div>`;
  // الزرّ يُضغط بعد أن تُرسم صفحته هو، لا والصفحة السابقة ما زالت على الشاشة
  const press = async (sel) => { const v = state.view;
    for (let i = 0; i < 60 && state.view === v; i++) { if (renderSeq === doneSeq && String(painted).startsWith(v) && $(sel)) return $(sel).click(); await new Promise(r => setTimeout(r, 50)); } };
  const goAdd = async (k) => { const a = ADD[k]; if (a.tab) sessionStorage.setItem(...a.tab); await go(a.v); await press(a.sel || '#view #add, #pane [data-add]'); };
  // ينقص شيء قبل هذا: يُقال ما هو ولماذا، ومعه زرّه لمن يملكه، واسم من يملكه لغيره
  const howMany = async (k) => k === 'club' ? state.clubs.length : k === 'group' ? state.groups.length : (await api.get(`/${k}s`)).length;
  // أضاف ما كان ينقص: يعود من نفسه إلى النموذج الذي بدأ به
  const addThenBack = async (k, sel) => {
    const v = state.view, arg = state.arg, tabs = ['tab_zad', 'tab_nour', 'tab_rawahil'].map(t => [t, sessionStorage.getItem(t)]), n = await howMany(k);
    await goAdd(k); const at = state.view, root = $('#modal-root'); if (!root?.innerHTML) return;
    const seen = new MutationObserver(async () => { if (root.innerHTML) return; seen.disconnect();
      for (let i = 0; i < 50 && state.view === at; i++) { if (renderSeq === doneSeq && await howMany(k) > n) {   // بعد أن يتمّ رسم صفحته
        tabs.forEach(([t, x]) => x == null ? sessionStorage.removeItem(t) : sessionStorage.setItem(t, x)); await go(v, arg); return press(sel); }
        await new Promise(r => setTimeout(r, 120)); } });
    seen.observe(root, { childList: true });
  };
  const needFirst = (k, why = '', sel = '#view #add, #pane [data-add]') => { const a = ADD[k], may = mayAdd(k);
    modal({ title: a.no, body: `<p style="margin:0">${esc(why)} ${esc(may ? (k === 'circle' ? 'أضفها' : 'أضفه') + ' الآن، ثمّ نعود بك إلى هنا.' : a.who)}</p>`,
      actions: may ? [{ label: a.t, run: async () => { setTimeout(() => addThenBack(k, sel), 0); } }] : [] }); };
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-goadd]'); if (b) goAdd(b.dataset.goadd); });
  const assistantOnly = () => !state.admin && !!state.user && !['followup', 'club_manager', 'club_followup', 'module_lead', 'mentor'].some(has);
  const okModule = (k) => seesAll() || sc().modules.includes(k);
  const isMeeting = (r) => !r.module; // لقاء حضور في مدرسة الرواحل، لا مادّة من مقرّر المكتبة
  const skipId = (id, date) => `${id}_${date}`;
  // سُجّلت بعد أن قيل لم تنعقد: فالسجلّ أصدق
  const unSkip = async (id, date) => { if (await oneOf('skips', skipId(id, date)).catch(() => null)) await docOf('skips', skipId(id, date)).delete(); };
  const needWriteIn = (fn) => { needWrite(); if (!fn) throw new Error('هذا خارج نطاق صلاحيتك'); };
  // فتح الأفواج: للإدارة والمتابع المركزي، ولمتابع النادي ورئيسه في ناديهما؛ لا للمربّي ولا لغيره
  const GROUP_OPENERS = ['followup', 'club_followup', 'club_manager'];
  const canAddGroup = (cid) => {
    if (state.suspended || !state.user) return false;
    if (state.admin || has('followup')) return true;
    if (!GROUP_OPENERS.some(has) || !okModule('manhal')) return false;
    return cid ? sc().clubs.includes(cid) : sc().clubs.length > 0;
  };
  const canEditClubs = () => !state.suspended && (state.admin || has('followup'));
  const needGroupOpener = (cid) => {
    if (!canAddGroup(cid)) throw new Error('إضافة الأفواج ونقلها بين النوادي من صلاحية الإدارة والمتابع المركزي ومتابع النادي ورئيسه');
  };

  function applyAccess(doc, owner) {
    if (owner || doc?.role === 'admin') {
      state.scope = { all: true, clubs: [], groups: [], circles: [], modules: Object.keys(MODULE_KEYS), write: true };
      state.writable = true; state.admin = true; state.suspended = false;
      state.user = { full_name: state.me?.name || doc?.name || 'الإدارة', role: 'admin', roles: ['admin'], role_label: ROLES.admin };
      return;
    }
    const roles = rolesOf(doc), role = roles[0];
    const clubs = doc?.club_id ? [doc.club_id] : [];
    const groups = Array.isArray(doc?.group_ids) ? doc.group_ids : [];
    const teach = roles.includes('circle_teacher'), zad = teach || roles.includes('quran_head'), circles = teach && Array.isArray(doc?.circle_ids) ? doc.circle_ids : [];
    const modules = [...(Array.isArray(doc?.modules) && doc.modules.length ? doc.modules : zad && !roles.some(r => ['mentor', 'assistant', ...CLUB_LEVEL].includes(r)) ? ['zad'] : ['manhal'])];
    if (zad && !modules.includes('zad')) modules.push('zad');
    // مسؤول التكوين يعمل في مدرسة الرواحل، ومسؤول «هذه سبيلي» في مشروعها
    if (roles.includes('training') && !modules.includes('rawahil')) modules.push('rawahil');
    if (roles.includes('sabili_lead') && !modules.includes('sabili')) modules.push('sabili');
    // مسؤول الأنشطة هو ممثّل أوتاد في ناديه: يرى نشاطات ناديه الميدانية فيها
    if (roles.some(r => r === 'activities' || r === 'awtad_lead') && !modules.includes('awtad')) modules.push('awtad');
    state.scope = {
      // المتابع المركزي: يرى الكلّ ويضيف ويعدّل في الكلّ، ويعتمد التقارير نهائيًّا
      all: roles.includes('followup'), clubs, groups, circles, modules,
      clubLevel: roles.some(r => CLUB_LEVEL.includes(r)),
      write: true
    };
    state.writable = doc?.status !== 'suspended';
    state.suspended = doc?.status === 'suspended';
    state.admin = false;
    state.user = { full_name: doc?.name || state.me?.name || 'مستخدم', role, roles, club_id: doc?.club_id || null,
      role_label: roleNames(doc).map(r => ROLES[r]).join(' · ') };
  }


  /* ===================== استمارة النزول الميداني (متابعة الأفواج التربوية) =====================
     الأصل: استمارة «متابعة الأفواج التربوية» الورقية (المكان والزمان، المربّي، المتربّون)،
     وأُضيف إليها «دفتر المربّي» و«الخلاصة»، ولكلّ بند مؤشّر سلوكيّ يُقاس عليه بسلّم من أربع درجات. */
  const VISIT_SCALE = [
    { v: 4, t: 'ممتاز', d: 'متحقّق تمامًا وباستمرار' },
    { v: 3, t: 'جيّد', d: 'متحقّق مع ملاحظات يسيرة' },
    { v: 2, t: 'مقبول', d: 'متحقّق جزئيًّا، يحتاج تحسينًا' },
    { v: 1, t: 'يحتاج معالجة', d: 'غير متحقّق' }
  ];
  const VISIT_SECTIONS = [
    { k: 'place', t: 'المكان والزمان للقاء', w: 20, items: [
      { k: 'clean', t: 'نظافة المكان', i: 'المكان نظيف ومهيّأ قبل وصول الأفراد، ويُترك بعد اللقاء كما وُجد أو أحسن.' },
      { k: 'air', t: 'التهوية والتدفئة والتكييف', i: 'الحرارة والتهوية والإضاءة مناسبة للفصل، لا تشغل الأفراد ولا تُتعبهم.' },
      { k: 'shoes', t: 'ترتيب الأحذية', i: 'الأحذية مصفوفة في موضع مخصّص، ويتولّى الأفراد ترتيبها بأنفسهم.' },
      { k: 'setup', t: 'تهيئة المكان ووسائله', i: 'جلسة تتيح التواصل بالنظر (حلقة أو نصف دائرة)، ووسائل اللقاء حاضرة: مصاحف، لوح، أوراق.' },
      { k: 'time', t: 'الانضباط بالوقت', i: 'بدأ اللقاء في موعده المعلوم وانتهى في وقته، ووُزّع الوقت على فقراته دون إطالة.' }
    ] },
    { k: 'mentor', t: 'المربّي', w: 40, items: [
      { k: 'manage', t: 'تسيير اللقاء وإدارته', i: 'فقرات واضحة متسلسلة (افتتاح، مادّة، نشاط، ختام)، وانتقال سلس بينها، وحزم ليّن في الضبط.' },
      { k: 'prep', t: 'تحضير المادّة', i: 'مادّة محضّرة مكتوبة، لها هدف محدّد مرتبط بمحور البرنامج، مناسبة لسنّ الأفراد ومستواهم.' },
      { k: 'delivery', t: 'طريقة الإلقاء', i: 'وضوح وتشويق وأمثلة من واقع الأفراد، وأسئلة تُشركهم، ولغة سليمة قريبة منهم.' },
      { k: 'look', t: 'السمت والهندام', i: 'قدوة في المظهر والهيئة والكلام والجلسة، يُرى فيه ما يدعو إليه.' },
      { k: 'roll', t: 'ضبط الأفراد حضورًا وغيابًا وتأخّرًا', i: 'يسجّل الحضور في وقته، ويعرف الغائب وسببه، ويعالج التأخّر بلا تشهير.' },
      { k: 'embrace', t: 'استيعاب جميع الأفراد واحتواؤهم', i: 'يُشرك الجميع بالتساوي، ويحتوي الخجول والمشاغب، ولا يستأثر به بعضهم.' },
      { k: 'motivate', t: 'التحفيز والتعزيز', i: 'يثني على الإحسان بعينه، ويوجّه الخطأ بلطف وعلى انفراد، ويربط الأفراد بأهداف قريبة.' }
    ] },
    { k: 'book', t: 'دفتر المربّي', w: 15, items: [
      { k: 'exists', t: 'وجود الدفتر وانتظامه', i: 'دفتر (ورقيّ أو في مُرتقى) حاضر مع المربّي، مرتّب، مؤرَّخة صفحاته.' },
      { k: 'attendance', t: 'سجلّ الحضور محيَّن', i: 'الحضور والغياب مسجّلان لكلّ لقاء دون انقطاع، حتّى آخر لقاء.' },
      { k: 'plans', t: 'تحضير اللقاءات مكتوب', i: 'لكلّ لقاء خطّة: الهدف، المادّة، النشاط، الوقت؛ ويُدوَّن ما تحقّق منها.' },
      { k: 'follow', t: 'المتابعة الفردية', i: 'ملاحظات عن كلّ فرد: تقدّمه، حاجاته، التواصل مع وليّه، الزيارات والمكالمات.' },
      { k: 'ward', t: 'متابعة الوِرد والتكاليف', i: 'تُتابَع بطاقة المحاسبة والتكاليف وتُراجَع مع الأفراد بانتظام.' }
    ] },
    { k: 'members', t: 'المتربّون', w: 25, items: [
      { k: 'serious', t: 'الجدّية والانضباط', i: 'حضور في الموعد، إصغاء، التزام بآداب المجلس دون تنبيه متكرّر.' },
      { k: 'engage', t: 'الاستيعاب والتفاعل والتجاوب', i: 'يسألون ويجيبون ويشاركون في النشاط، ويُحسنون إعادة الفكرة بعباراتهم.' },
      { k: 'level', t: 'المستوى والوعي', i: 'فهم يناسب مرحلتهم، وربط لما يتعلّمونه بسلوكهم وواقعهم.' },
      { k: 'look', t: 'السمت والهندام', i: 'هيئة لائقة بمجلس العلم والتربية، ونظافة وحسن جلسة.' },
      { k: 'bond', t: 'الأخوّة والتعاون', i: 'احترام متبادل، وتعاون في الخدمة والترتيب، وغياب السخرية والتنابز.' }
    ] }
  ];
  const VISIT_BANDS = [[85, 'ممتاز', 'ok'], [70, 'جيّد', 'ok'], [50, 'مقبول', 'warn'], [0, 'يحتاج مرافقة', 'bad']];
  const visitBand = (p) => p == null ? null : VISIT_BANDS.find(([m]) => p >= m);
  // النسبة: مجموع الدرجات على أعلاها في البنود المقيَّمة، ثمّ متوسّط موزون للأقسام
  function visitScore(scores = {}) {
    const sec = {}; let wsum = 0, acc = 0;
    for (const s of VISIT_SECTIONS) {
      const got = s.items.map(it => +scores[s.k + '.' + it.k] || 0).filter(v => v >= 1 && v <= 4);
      sec[s.k] = got.length ? Math.round(got.reduce((a, b) => a + b, 0) / (got.length * 4) * 100) : null;
      if (sec[s.k] != null) { wsum += s.w; acc += sec[s.k] * s.w; }
    }
    return { sections: sec, total: wsum ? Math.round(acc / wsum) : null };
  }
  const VISIT_DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  function visitClean(body, groups) {
    const g = groups.find(x => x.id === String(body.group_id || ''));
    if (!g) throw new Error('اختر الفوج الذي نزلت إليه');
    const scores = {};
    for (const s of VISIT_SECTIONS) for (const it of s.items) {
      const v = +(body.scores || {})[s.k + '.' + it.k];
      if (v >= 1 && v <= 4) scores[s.k + '.' + it.k] = v;
    }
    if (Object.keys(scores).length < 3) throw new Error('قيّم ثلاثة بنود على الأقلّ');
    const notes = {};
    for (const s of VISIT_SECTIONS) { const t = S((body.notes || {})[s.k], 1500); if (t) notes[s.k] = t; }
    const present = fixNum(body.present, null, 0, 999, 'الحاضرون'), enrolled = fixNum(body.enrolled, null, 0, 999, 'المسجّلون في الفوج');
    if (present != null && enrolled != null && present > enrolled) throw new Error(`الحاضرون (${present}) أكثر من المسجّلين في الفوج (${enrolled}). راجع العددين.`);
    const start = fixTime(S(body.start, 5)) || undefined, end = fixTime(S(body.end, 5)) || undefined;
    if (start && end && end <= start) throw new Error(`نهاية اللقاء (${end}) قبل بدايته (${start}). راجع الوقتين.`);
    const sc = visitScore(scores);
    return clean({
      group_id: g.id, club_id: g.club_id || null, date: fixDone(S(body.date, 10) || today(), 'النزول'),
      mentor_name: S(body.mentor_name, 120), day: VISIT_DAYS.includes(fixDay(body.day)) ? fixDay(body.day) : undefined,
      start, end, present, enrolled,
      scores, notes, strengths: S(body.strengths, 2000), improve: S(body.improve, 2000), recs: S(body.recs, 2000),
      total: sc.total, sections: sc.sections
    });
  }

  /* زيارة الحلقة القرآنيّة: خمسة بنود بسلّم النزول نفسه، ثمّ توصية واحدة. والحضور من جلسة المعلّم، فلا يُكتب مرّتين */
  const CIRCLE_VISIT = [
    { k: 'zad.tilawa', t: 'ضبط التلاوة', i: 'يصحّح المعلّم المخارج والمدود والوقف بحسب رواية الحلقة، ولا يمرّ خطأ دون تنبيه.' },
    { k: 'zad.talqin', t: 'طريقة التلقين', i: 'يقرأ أوّلًا قراءة مثاليّة، ثمّ يردّد الطالب، ولا يحفظ وحده ما لم يصحّ أداؤه.' },
    { k: 'zad.review', t: 'المراجعة', i: 'تُسمع المراجعة من كلّ طالب في الجلسة، ولا يُزاد في الجديد مع ضعف القديم.' },
    { k: 'zad.time', t: 'إدارة الوقت', i: 'بدأت الجلسة في موعدها، ولكلّ طالب نصيبه، ومن ينتظر دوره مشغول بحفظه.' },
    { k: 'zad.care', t: 'معاملة الطلبة', i: 'رفق وتشجيع، وتوجيه الخطأ بلا إحراج، وعدل بين القويّ والضعيف.' }
  ];
  const circleVisitScore = (scores = {}) => { const got = CIRCLE_VISIT.map(x => +scores[x.k] || 0).filter(v => v >= 1 && v <= 4); return got.length ? Math.round(got.reduce((a, b) => a + b, 0) / (got.length * 4) * 100) : null; };
  const canVisitCircle = (c) => !!c && !state.suspended && (seesAll() || okClubLead(c.club_id) || quranOf(c.club_id));
  async function circleVisitClean(body) {
    const c = (await rowsOf('circles')).find(x => x.id === String(body.circle_id || ''));
    if (!c) throw new Error('اختر الحلقة التي زرتها');
    if (!canVisitCircle(c)) throw new Error('زيارة الحلقة لمتابع ناديها ورئيسه ومدير المدرسة القرآنيّة، وللإدارة والمتابع المركزي');
    const scores = {}; for (const { k } of CIRCLE_VISIT) { const v = +(body.scores || {})[k]; if (v >= 1 && v <= 4) scores[k] = v; }
    if (Object.keys(scores).length < 3) throw new Error('قيّم ثلاثة بنود على الأقلّ');
    const date = fixDone(S(body.date, 10) || today(), 'الزيارة'), rows = (await rowsOf('circle_sessions')).filter(s => s.circle_id === c.id && s.date === date).flatMap(s => Object.values(s.rows || {})).filter(r => r.state);
    return clean({ circle_id: c.id, club_id: c.club_id || null, date, mentor_name: c.teacher || undefined, scores, recs: S(body.recs, 2000), total: circleVisitScore(scores),
      present: rows.length ? rows.filter(r => PRESENT(r.state)).length : undefined, enrolled: rows.length || undefined });
  }

  const clubName = (id) => state.clubs.find(c => c.id === id)?.name || '—';
  const grpT = (n) => /^فوج/.test(n || '') ? n : 'فوج ' + (n || '');   // كثير من الأفواج اسمه «فوج كذا»: لا تُكتب الكلمة مرّتين
  // نادٍ أُوقف: تبقى سجلّاته، ولا يُنتظر منه تسجيل ولا تقرير، ولا يُعرض عند الإسناد
  const clubOff = (id) => state.clubs.find(c => c.id === id)?.status === 'متوقف';
  // الفوج المتوقّف، أو الذي توقّف ناديه: سجلّاته محفوظة، ولا يُعدّ في الأفواج العاملة ولا متربّوه في النشطين
  const groupOff = (g) => g?.status === 'متوقف' || clubOff(g?.club_id);
  const liveClubs = (cur) => state.clubs.filter(c => c.status !== 'متوقف' || (cur && c.id === cur));
  const groupOf = (id) => state.groups.find(g => g.id === id) || null;

  function tally(sessions) {
    let marks = 0, presents = 0;
    // لكلّ بند عدده: فبندٌ لا يخصّ مستوى الفوج لا يُحسب عليه صفرًا
    const w = { n: 0, of: {} };
    for (const s of sessions) for (const r of Object.values(s.rows || {})) {
      marks++;
      if (r.state !== 'حاضر' && r.state !== 'متأخر') continue;
      presents++;
      if (!wardRec(r)) continue;
      w.n++;
      for (const item of wardFor(groupOf(s.group_id)?.level)) { w[item.key] = (w[item.key] || 0) + rowFrac(r, item); w.of[item.key] = (w.of[item.key] || 0) + 1; }
    }
    return { marks, presents, w };
  }

  async function enrich() {
    const [members, sessions, skips] = await Promise.all([rowsOf('members'), rowsOf('sessions'), rowsOf('skips').catch(() => [])]);
    const rest = (state.off || []).filter(h => h.from <= today()).map(h => h.to < today() ? h.to : today());
    const groups = state.groups.map(g => {
      const ms = members.filter(m => m.group_id === g.id && m.status === 'نشط');
      const ss = sessions.filter(s => s.group_id === g.id);
      const t = tally(ss);
      return { ...g, club_name: clubName(g.club_id), members_count: ms.length, sessions_count: ss.length,
        last_session: ss.map(s => s.date).sort().pop() || null, last_seen: [...ss, ...skips.filter(x => x.group_id === g.id)].map(s => s.date).concat(ss.length ? rest : []).sort().pop() || null, marks: t.marks, presents: t.presents };
    }).sort((a, b) => (a.club_name + a.name).localeCompare(b.club_name + b.name, 'ar', { numeric: true }));
    return { members, sessions, groups };
  }

  // ما في النادي من أشخاص وسجلّات: يُعرض قبل حذفه، ويمنع الحذف ما دام فيه شيء
  const CLUB_RECS = { members: 'المتربّون', sessions: 'الحصص', trainees: 'المتكوّنون', meetings: 'الاجتماعات', activities: 'الأنشطة', cell_reports: 'تقارير المتابعة',
    office_reports: 'تقارير المكتب', club_evals: 'التقييمات', visits: 'استمارات النزول', duty_log: 'سجلّات المداومة', tg_posts: 'منشورات الإعلام', skips: 'حصص لم تنعقد', missions: 'الثغور', tasks: 'المهامّ' };
  async function clubUsage(cid) {
    if (!state.clubs.some(c => c.id === cid)) throw new Error('النادي غير موجود');
    // من القاعدة لا من الذاكرة: قد يكون غيري أضاف فوجًا قبل لحظات
    const gs = (await rowsOf('groups')).filter(g => g.club_id === cid), gids = new Set(gs.map(g => g.id));
    const inIt = (r) => r.club_id === cid || gids.has(r.group_id);
    const people = (await rowsOf('access')).filter(a => a.club_id === cid || (a.group_ids || []).some(x => gids.has(x)));
    const skip = ['clubs', 'groups', 'axes', 'staff', 'followups', 'office_cfg', 'guide', 'guide_notes'];
    const cols = BACKUP_COLS.filter(c => !skip.includes(c));
    const counts = await Promise.all(cols.map(async c => [c, (await rowsOf(c)).filter(inIt).length]));
    const records = Object.entries(CLUB_RECS).map(([c, t]) => ({ t, n: counts.find(x => x[0] === c)?.[1] || 0 })).filter(x => x.n);
    const other = counts.filter(([c]) => !CLUB_RECS[c]).reduce((n, x) => n + x[1], 0);
    if (other) records.push({ t: 'سجلّات أخرى', n: other });
    return { groups: gs.length, group_ids: [...gids], people: people.map(a => a.name || 'مستخدم'), records, blocked: !!(people.length || records.length) };
  }

  // ما سُجّل على متربٍّ: يمنع حذفه، لأنّ الحذف يُسقط اسمه من سجلّات قائمة
  async function memberUsage(mid) {
    const cols = ['sessions', 'followups', 'tasks', 'member_notes', 'students'];
    const [ses, fus, tasks, notes, studs] = await Promise.all(cols.map(c => c === 'students' ? rowsOf(c).catch(() => []) : rowsOf(c)));
    const of = (l) => l.filter(x => x.member_id === mid).length;
    const records = [{ t: 'حصص سُجّل فيها حضوره', n: ses.filter(s => s.rows?.[mid] || s.impact?.[mid]).length }, { t: 'متابعات فرديّة', n: of(fus) },
      { t: 'مهامّ متابعة', n: of(tasks) }, { t: 'ملاحظات شهريّة', n: of(notes) }, { t: 'ملفّ في الزاد', n: of(studs) }].filter(x => x.n);
    return { records, blocked: !!records.length };
  }
  // ما في الفوج من متربّين وسجلّات وصلاحيات
  async function groupUsage(gid) {
    const skip = ['skips', 'living', 'joins', 'clubs', 'groups', 'axes', 'staff', 'followups', 'office_cfg', 'guide', 'guide_notes'];
    const cols = BACKUP_COLS.filter(c => !skip.includes(c));
    const counts = await Promise.all(cols.map(async c => [c, (await rowsOf(c)).filter(r => r.group_id === gid).length]));
    const records = counts.filter(x => x[1]).map(([c, n]) => ({ t: CLUB_RECS[c] || 'سجلّات أخرى', n }));
    const people = (await rowsOf('access')).filter(a => (a.group_ids || []).includes(gid)).map(a => a.name || 'مستخدم');
    const staff = (await rowsOf('staff')).filter(s => s.group_id === gid).length;
    return { records, people, staff, blocked: !!(records.length || people.length) };
  }

  // حذف فوج بكلّ ما يتعلّق به: حصصه ومتربّيه ومتابعاتهم وطاقمه
  async function dropGroup(gid) {
    const [members, sessions, staff, fus] = await Promise.all([
      rowsOf('members'), rowsOf('sessions'), rowsOf('staff'), rowsOf('followups')]);
    const mids = new Set(members.filter(m => m.group_id === gid).map(m => m.id));
    for (const s of sessions.filter(x => x.group_id === gid)) await docOf('sessions', s.id).delete();
    for (const f of fus.filter(x => mids.has(x.member_id))) await docOf('followups', f.id).delete();
    for (const id of mids) await docOf('members', id).delete();
    for (const st of staff.filter(x => x.group_id === gid)) await docOf('staff', st.id).delete();
    for (const c of ['skips', 'living', 'joins']) for (const x of (await rowsOf(c).catch(() => [])).filter(x => x.group_id === gid)) await docOf(c, x.id).delete();
    await docOf('groups', gid).delete();
  }

  /* ---------- الإنذار المبكّر: من يحتاج متابعة ---------- */
  const PRESENT = (st) => st === 'حاضر' || st === 'متأخر';
  function alertsFor(members, sessions, followups) {
    const out = [];
    const bySess = {};
    for (const s of sessions) (bySess[s.group_id] = bySess[s.group_id] || []).push(s);
    for (const g in bySess) bySess[g].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    for (const m of members) {
      if (m.status !== 'نشط') continue;
      const recs = (bySess[m.group_id] || []).map(s => ({ date: s.date, st: s.rows?.[m.id]?.state })).filter(r => r.st);
      if (!recs.length) continue;
      const reasons = [];
      let streak = 0;
      for (const r of recs) { if (r.st === 'غائب') streak++; else break; }
      if (streak >= 2) reasons.push({ t: streak === 2 ? 'غاب حصّتين متتاليتين' : streak <= 10 ? `غاب ${streak} حصص متتالية` : `غاب ${streak} حصّة متتالية`, w: 3 });
      const last = recs.slice(0, 6);
      if (last.length >= 3) {
        const rate = pct(last.filter(r => PRESENT(r.st)).length, last.length);
        if (rate < 50) reasons.push({ t: `حضوره ${rate}٪ في آخر ${last.length} حصص`, w: 2 });
      }
      if (!reasons.length) continue;
      const fu = followups.filter(f => f.member_id === m.id).map(f => f.date).sort().pop() || null;
      if (fu && fu >= daysAgo(14)) reasons.push({ t: 'تُوبع حديثًا', w: -1 });
      const g = groupOf(m.group_id);
      out.push({ id: m.id, full_name: m.full_name, group_id: m.group_id, group_name: g?.name || '—',
        club_name: g ? clubName(g.club_id) : '—', reasons: reasons.map(r => r.t),
        weight: reasons.reduce((a, r) => a + r.w, 0), last_followup: fu, last_seen: recs.find(r => PRESENT(r.st))?.date || null });
    }
    return out.sort((a, b) => b.weight - a.weight || a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
  }

  /* ---------- التقرير الشهري ---------- */
  const AR_MONTHS = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  // «21 ديسمبر»، ومع السنة إن لم تكن سنتنا (أو طُلبت: للأوراق المطبوعة)
  const dt = (iso, year) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return iso || '';
    return `${+m[3]} ${AR_MONTHS[+m[2] - 1] || m[2]}${year || m[1] !== today().slice(0, 4) ? ' ' + m[1] : ''}`; };
  /* التاريخ الهجريّ: يُحسب من الميلاديّ بتقويم أمّ القرى ولا يُحفظ، فلا يختلفان أبدًا.
     والرؤية المحلّيّة قد تخالفه يومًا، فللإدارة ضبطه من الإعدادات (state.hijri: من -2 إلى 2). */
  const HJ_MONTHS = ['محرّم', 'صفر', 'ربيع الأوّل', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوّال', 'ذو القعدة', 'ذو الحجّة'];
  const HJ_FMT = (() => { try { const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
    return /^islamic/.test(f.resolvedOptions().calendar) ? f : null; } catch { return null; } })();
  const HJ_MEM = new Map();
  const hjParts = (iso, adj = state.hijri || 0) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m || !HJ_FMT || +m[1] < 1900 || +m[1] > 2076) return null;
    const k = m[0] + adj; if (HJ_MEM.has(k)) return HJ_MEM.get(k); if (HJ_MEM.size > 4000) HJ_MEM.clear();
    const p = {}; for (const x of HJ_FMT.formatToParts(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + adj)))) p[x.type] = x.value;
    const v = HJ_MONTHS[p.month - 1] ? { d: +p.day, m: +p.month, y: +p.year } : null; HJ_MEM.set(k, v); return v; };
  const hijri = (iso, adj = state.hijri || 0) => { const p = hjParts(iso, adj); return p ? `${p.d} ${HJ_MONTHS[p.m - 1]} ${p.y} هـ` : ''; };
  const withHijri = (txt, iso) => { const h = hijri(iso); return h ? `${txt} · ${h}` : txt; };
  // تحت كلّ خانة تاريخ في التطبيق كلّه: يظهر الهجريّ فور ضبط الميلاديّ ويتبعه إن تغيّر
  const hijriHint = (inp) => { let s = inp.nextElementSibling;
    if (!s?.classList?.contains('hj')) { s = document.createElement('small'); s.className = 'hj'; s.setAttribute('aria-live', 'polite'); inp.after(s); }
    const t = hijri(inp.value); if (s.textContent !== t) s.textContent = t; };
  function hijriWatch() {
    const sel = 'input[type="date"]', on = (e) => { if (e.target.matches?.(sel)) hijriHint(e.target); };
    document.addEventListener('input', on, true); document.addEventListener('change', on, true);
    new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches(sel)) hijriHint(n); else n.querySelectorAll(sel).forEach(hijriHint); } })
      .observe(document.body, { childList: true, subtree: true });
    document.querySelectorAll(sel).forEach(hijriHint);
  }
  // نصوص خُزّن فيها التاريخ بصيغته الرقمية (مثل عنوان الاجتماع داخل المهمّة) تُعرض مقروءة
  const dtIn = (s) => String(s ?? '').replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => dt(d));
  const monthName = (ym) => { const [y, m] = ym.split('-'); return `${AR_MONTHS[Number(m) - 1] || m} ${y}`; };
  // الفترات: الشهور التربوية (بالاسم) مرتّبة بأوّل حصة فيها، ثمّ الشهور الميلادية
  function periodsOf(sessions) {
    const first = {};
    for (const s of sessions) if (s.month_label) first[s.month_label] = !first[s.month_label] || s.date < first[s.month_label] ? s.date : first[s.month_label];
    const labels = Object.keys(first).sort((a, b) => first[a].localeCompare(first[b]))
      .map(l => ({ key: 'l:' + l, name: l, kind: 'label', start: first[l] }));
    const months = [...new Set(sessions.map(s => String(s.date || '').slice(0, 7)).filter(x => /^\d{4}-\d{2}$/.test(x)))].sort()
      .map(m => ({ key: 'm:' + m, name: monthName(m), kind: 'month', start: m + '-01' }));
    return { labels, months };
  }
  /* شهور النادي على خطّ الزمن، ومعها الشهر الميلاديّ الذي لم تُسجَّل فيه أيّ حصّة: هو أحوج الشهور إلى تقرير.
     الشهر التربوي ينتهي ببدء الذي بعده أو بمضيّ أربعة أسابيع على أوّل حصصه؛ والشهر الميلاديّ بانقضائه. */
  const plusDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const nextMonth = (m) => plusDays(m + '-01', 32).slice(0, 7);
  function clubPeriods(sessions, t0 = today()) {
    const past = sessions.filter(s => /^\d{4}-\d{2}-\d{2}/.test(s.date || '') && s.date <= t0), per = periodsOf(past), silent = [];
    const have = new Set(per.months.map(m => m.key.slice(2)));
    if (per.months.length) for (let m = nextMonth(per.months[0].key.slice(2)); m < t0.slice(0, 7); m = nextMonth(m))
      if (!have.has(m)) silent.push({ key: 'm:' + m, name: monthName(m), kind: 'month', start: m + '-01', silent: true });
    const byStart = (a, b) => a.start.localeCompare(b.start), end = (p) => nextMonth(p.start.slice(0, 7)) + '-01';
    const months = [...per.months, ...silent].map(p => ({ ...p, end: end(p) })).sort(byStart);
    const labels = per.labels.map((p, i) => { const four = plusDays(p.start, 28), next = per.labels[i + 1]?.start; const R = isRamL(p.name) && ramOf(p.start); if (R) return { ...p, start: R.from, end: plusDays(R.to, 1) }; return { ...p, end: next && next < four ? next : four }; });
    return { labels, months, line: labels.length ? [...labels, ...months.filter(m => m.silent)].sort(byStart) : months };
  }
  // للشهر التربويّ تقريرٌ قد يكون كُتب باسم شهره الميلاديّ
  const periodRep = (p, reps) => { const keys = p.kind === 'month' ? [p.key] : [p.key, 'm:' + p.start.slice(0, 7)]; return reps.find(x => x.period === p.key) || reps.find(x => keys.includes(x.period)) || null; };
  // تقرير المتابعة الذي حان وقته: آخر شهر انتهى ولم يُرفع تقريره
  /* ---------- الحصّة التي لم تنعقد ----------
     skips/<الفوج>_<التاريخ>: سببها المعلوم، فلا تُحسب تقصيرًا. والعطل العامّة (config/ward: off) تحدّدها الإدارة مرّة واحدة */
  const SKIP_WHY = ['عطلة', 'امتحانات', 'عذر المربّي', 'تعذّر المكان'];
  const offDay = (d, zad) => (state.off || []).find(h => h.from <= d && d <= h.to && (!zad || h.zad)) || null;
  const cleanOff = (l) => (Array.isArray(l) ? l : []).filter(h => h && isDate(h.from) && isDate(h.to) && h.from <= h.to && S(h.name)).map(h => ({ id: S(h.id, 40) || uid(), name: S(h.name, 60), from: h.from, to: h.to, zad: h.zad ? 1 : 0 }))
    .sort((a, b) => a.from.localeCompare(b.from)).slice(-60);
  const skipOf = (x, id) => x.group_id === id || x.circle_id === id;
  // آخر موعد حلّ في الأيّام السبعة: أسُجّل؟ أم عُذر بعطلة أو بسبب معلوم؟ أم فات؟
  function dueNow(day, id, recs, skips, zad) {
    const back = lastDue(day); if (back === null) return { back, date: null, done: false, off: null, miss: false };
    const date = daysAgo(back), h = offDay(date, zad), sk = skips.find(x => skipOf(x, id) && x.date >= date);
    const done = recs.some(r => skipOf(r, id) && r.date >= date), off = h ? { why: h.name, holiday: true } : sk ? { ...sk, why: sk.reason } : null;
    return { back, date, done, off, miss: !done && !off };
  }
  /* ---------- رمضان: برنامج مستقلّ ----------
     للفوج فيه مواعيد بأعيانها (groups.ram: السنة والتواريخ والوقت) غير يومه الأسبوعيّ؛ فلا يُذكَّر أحد فيه بيومه المعتاد ولا يُحسب عليه.
     وحصصه شهر تربويّ باسمه «رمضان <السنة>»، ومقياسه عدد مواعيده لا الستّ */
  const inRam = (iso) => hjParts(iso)?.m === 9;
  const isRamL = (l) => /^رمضان/.test(l || '');
  // رمضان اليوم المذكور، أو أقرب رمضان بعده في ahead يومًا، أو قبله في back يومًا
  const ramOf = (iso = today(), ahead = 0, back = 0) => {
    let a = null; for (let n = 0; n <= ahead && !a; n++) if (inRam(plusDays(iso, n))) a = plusDays(iso, n);
    for (let n = 1; n <= back && !a; n++) if (inRam(plusDays(iso, -n))) a = plusDays(iso, -n);
    if (!a) return null; let from = a, to = a;
    while (inRam(plusDays(from, -1))) from = plusDays(from, -1); while (inRam(plusDays(to, 1))) to = plusDays(to, 1);
    const y = hjParts(a).y; return { y, from, to, label: 'رمضان ' + y }; };
  const RAM_SLOTS = ['بعد التراويح', 'بعد الإفطار', 'مساءً'];
  const ramSlot = (g) => g?.level === 'بنيان' ? 'مساءً' : 'بعد التراويح';
  // أهذا يوم من مواعيد الفوج؟ المواعيد الرمضانيّة أوّلًا، ولا يوم أسبوعيّ في رمضان
  const meetsOn = (g, d) => !!g && (g.ram?.dates?.includes(d) || (!inRam(d) && daysIn(g.meeting_day).includes(new Date(d + 'T12:00:00Z').getUTCDay())));
  const meetTime = (g, d) => g?.ram?.dates?.includes(d) ? [g.ram.slot, g.ram.time].filter(Boolean).join(' ') : g?.meeting_time || '';
  // المقترح: يوم الفوج نفسه، أسبوعًا بعد أسبوع، مع اجتناب اليوم الأوّل والعشر الأواخر ما أمكن
  const ramSuggest = (g, R, n = 3, day = g.meeting_day) => {
    const w = dayIdx(day), t0 = today(), all = []; for (let d = R.from; d <= R.to; d = plusDays(d, 1)) if (d >= t0 && !offDay(d) && (w === undefined || new Date(d + 'T12:00:00Z').getUTCDay() === w)) all.push(d);
    const nice = all.filter(d => { const x = hjParts(d).d; return x > 1 && x <= 20; }), l = nice.length >= n ? nice : all;
    if (l.length <= n) return l; if (w !== undefined && n === 2) return [l[0], l[Math.min(2, l.length - 1)]];
    return w !== undefined ? l.slice(0, n) : Array.from({ length: n }, (_, i) => l[Math.min(l.length - 1, 2 + i * 7)]).filter((x, i, a) => a.indexOf(x) === i); };
  const groupDue = (g, recs, skips) => {
    for (let n = 0; n < 7; n++) { const date = daysAgo(n); if (!meetsOn(g, date)) continue;
      const h = offDay(date), sk = skips.find(x => skipOf(x, g.id) && x.date >= date), done = recs.some(x => skipOf(x, g.id) && x.date >= date), off = h ? { why: h.name, holiday: true } : sk ? { ...sk, why: sk.reason } : null;
      return { back: n, date, done, off, miss: !done && !off }; }
    return { back: null, date: null, done: false, off: null, miss: false }; };
  const groupNext = (g) => { for (let n = 1; n < 200; n++) { const d = daysAgo(-n); if (meetsOn(g, d) && !offDay(d)) return d; } return null; };
  // الشهر ورقم الحصّة التاليان: لرمضان شهره، وما قبله يُستأنف بعده من حيث وقف
  const nextSession = (gid, date, all) => {
    const mine = all.filter(x => x.group_id === gid && x.month_label), used = (l) => new Set(mine.filter(x => x.month_label === l).map(x => +x.session_no));
    if (inRam(date)) { const month = ramOf(date).label, u = used(month); return { month, no: [1, 2, 3, 4].find(n => !u.has(n)) || 4, ram: true }; }
    const reg = mine.filter(x => !isRamL(x.month_label)).sort((a, b) => String(b.date).localeCompare(String(a.date))), labels = all.map(x => x.month_label).filter(Boolean);
    if (!reg.length) return all.some(x => x.group_id === gid && !isRamL(x.month_label)) ? null : { month: fixMonth(tagged(EDU_MONTHS[0], seasonTag(date)), labels), no: 1, first: true };
    const month = reg[0].month_label, u = used(month), no = [1, 2, 3, 4, 5, 6].find(n => !u.has(n));
    // موسم جديد: يُبدأ بالشهر الأوّل، إلّا شهرًا لم يفرغ منه الفوج وما زال يجتمع عليه
    const tag = seasonTag(date); if (tag && seasonTag(reg[0].date) !== tag && (!no || reg[0].date < plusDays(date, -28))) return { month: fixMonth(tagged(EDU_MONTHS[0], tag), labels), no: 1, first: true, season: tag };
    if (no) return { month, no };
    const nm = nextEduMonth(month); return nm ? { month: fixMonth(nm, labels), no: 1 } : null; };
  // حصص الشهر المنتظرة من الفوج: ستّ، ولرمضان مواعيده (حصّتان إن لم تُحدَّد)
  const monthSize = (g, label) => isRamL(label) ? (g?.ram && 'رمضان ' + g.ram.y === label && g.ram.dates.length) || 2 : MONTH_SESSIONS;
  const sessionNoOpts = (label) => isRamL(label) ? [1, 2, 3, 4].map(n => ({ v: n, t: `${n}: حصّة رمضانيّة` })) : SESSION_NO_OPTS;
  /* ---------- المعايشة: وقت غير رسميّ مع المتربّين ----------
     living/<id>: مرّة واحدة للفوج بمن حضرها. والحدّ الأدنى تضبطه الإدارة (config/ward: live)، وهو في رمضان أعلى منه في غيره */
  // روابط موادّ محطّات رمضان: محطّة ← رابط
  const cleanRamx = (l) => { const o = {}; for (const k of ['s1', 's2', 's3', 's4', 's5']) if (l?.[k] && /^https?:\/\//.test(l[k])) o[k] = S(l[k], 300); return Object.keys(o).length ? o : undefined; };
  const LIVE_KINDS = ['في التراويح', 'إفطار أو سحور', 'طريق أو زيارة', 'رياضة أو فسحة', 'سؤال عن الحال'];
  const LIVE_DEF = { m: 1, r: 3 };
  const cleanLive = (v) => { const n = (x, d) => Number.isInteger(+x) && +x >= 0 && +x <= 12 && x !== '' && x != null ? +x : d, m = n(v?.m, LIVE_DEF.m); return { m, r: Math.max(m, n(v?.r, LIVE_DEF.r)) }; };
  const liveOf = (gid, rows, d = today()) => {
    const R = ramOf(d), from = R ? R.from : d.slice(0, 7) + '-01', to = R ? R.to : plusDays(nextMonth(d.slice(0, 7)) + '-01', -1), L = state.live || LIVE_DEF;
    const n = rows.filter(x => x.group_id === gid && x.date >= from && x.date <= to && (R || !inRam(x.date))).length, min = R ? L.r : L.m;
    const len = (new Date(to) - new Date(from)) / 864e5 + 1, gone = (new Date(d) - new Date(from)) / 864e5 + 1;
    return { n, min, ram: !!R, from, to, late: n < Math.min(min, Math.floor(min * gone / len + .25)) }; };
  const nextDue = (day, zad) => { const l = daysIn(day); if (!l.length) return null; for (let n = 1; n < 200; n++) { const d = daysAgo(-n); if (l.includes(new Date(d + 'T12:00:00').getDay()) && !offDay(d, zad)) return d; } return null; };
  // كم مرّة متتالية لم تنعقد منذ آخر حصّة، في غير العطل العامّة
  const skipRun = (id, recs, skips, zad) => { const last = recs.filter(r => skipOf(r, id)).map(r => r.date).sort().pop() || ''; return skips.filter(x => skipOf(x, id) && x.date > last && !offDay(x.date, zad)).length; };
  /* انتظام فوج في مدّة: من أوّل حصّة له لا من أوّل المدّة، بلا العطل ولا ما عُرف سبب تعذّره. ومن لم يبدأ بعد فلا نسبة له */
  function regular(g, recs, skips, from, to) {
    const mine = recs.filter(s => s.group_id === g.id && s.date).map(s => s.date).sort(), t0 = today(), end = to < t0 ? to : t0;
    if (!mine.length || mine[0] > end) return null;
    const days = daysIn(g.meeting_day), sk = new Set(skips.filter(x => x.group_id === g.id).map(x => x.date)), inR = mine.filter(d => d >= from && d <= end), a = mine[0] > from ? mine[0] : from;
    let due = 0, skipped = 0;
    for (let d = a, i = 0; d <= end; d = plusDays(d, 1), i++) {
      if (days.length || inRam(d) ? !meetsOn(g, d) : i % 7) continue;
      if ((d === t0 && !inR.includes(d)) || offDay(d)) continue;
      if (days.length || inRam(d) ? sk.has(d) : [0, 1, 2, 3, 4, 5, 6].some(n => sk.has(plusDays(d, n)))) skipped++; else due++;
    }
    return { due, held: Math.min(inR.length, due), skipped };
  }
  function cellDue(cid, sessions, cells, t0 = today()) {
    if (clubOff(cid)) return null;
    const gids = new Set(state.groups.filter(g => g.club_id === cid).map(g => g.id));
    const p = clubPeriods(sessions.filter(s => gids.has(s.group_id)), t0).line.filter(x => x.end <= t0 && x.start >= plusDays(t0, -75)).at(-1);
    if (!p) return null;
    const rep = periodRep(p, cells.filter(x => x.club_id === cid));
    if (rep?.status && rep.status !== 'مسوّدة') return null;
    return { key: rep?.period || p.key, name: rep?.period_name || p.name, begun: !!rep, late: plusDays(p.end, 7) <= t0 };
  }
  // ما تفتحه الخليّة: ما حان تقريره، وإلّا فآخر شهر انتهى، وإلّا فالجاري
  function cellNow(cid, sessions, cells, t0 = today()) {
    const gids = new Set(state.groups.filter(g => g.club_id === cid).map(g => g.id)), line = clubPeriods(sessions.filter(s => gids.has(s.group_id)), t0).line;
    const due = cellDue(cid, sessions, cells, t0); if (due) return { ...due, ended: true };
    const p = line.filter(x => x.end <= t0).at(-1) || line.at(-1); if (!p) return null;
    const rep = periodRep(p, cells.filter(x => x.club_id === cid));
    return { key: rep?.period || p.key, name: rep?.period_name || p.name, ended: p.end <= t0 };
  }
  const inPeriod = (s, key) => key.startsWith('l:') ? s.month_label === key.slice(2) : String(s.date || '').startsWith(key.slice(2));
  const noteId = (gid, key) => (gid + '_' + key).replace(/[^A-Za-z0-9_-]/g, c => c.charCodeAt(0).toString(36)).slice(0, 120);

  async function monthlyReport(gid, key) {
    const g = groupOf(gid); if (!g) throw new Error('الفوج غير موجود');
    if (!okGroup(gid)) throw new Error('هذا الفوج خارج نطاقك');
    const [members, allS, staff, fus, tasks, note] = await Promise.all([rowsOf('members'), rowsOf('sessions'), rowsOf('staff'),
      rowsOf('followups'), rowsOf('tasks'), oneOf('monthly_notes', noteId(gid, key))]);
    const gs = allS.filter(s => s.group_id === gid).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const per = periodsOf(gs);
    const list = key.startsWith('l:') ? per.labels : per.months;
    const idx = list.findIndex(x => x.key === key);
    const cur = idx >= 0 ? list[idx] : { key, name: key.startsWith('l:') ? key.slice(2) : monthName(key.slice(2)), kind: key.startsWith('l:') ? 'label' : 'month' };
    const prev = idx > 0 ? list[idx - 1] : null;
    const ss = gs.filter(s => inPeriod(s, key));
    const ps = prev ? gs.filter(s => inPeriod(s, prev.key)) : [];
    const rate = (arr) => { const t = tally(arr); return t.marks ? pct(t.presents, t.marks) : null; };
    const items = wardFor(g.level);
    const dates = ss.map(s => s.date);
    const from = dates[0] || null, to = dates[dates.length - 1] || null;
    const ids = new Set(ss.flatMap(s => Object.keys(s.rows || {})));
    const people = members.filter(m => m.group_id === gid && (m.status === 'نشط' || ids.has(m.id)))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
    const fuIn = (f) => from && f.date >= from && f.date <= (key.startsWith('m:') ? key.slice(2) + '-31' : to);
    const rows = people.map(m => {
      const recs = ss.map(s => s.rows?.[m.id]).filter(r => r && r.state);
      const c = (st) => recs.filter(r => r.state === st).length;
      const wrecs = recs.filter(r => PRESENT(r.state) && wardRec(r));
      const wardDone = wrecs.reduce((a, r) => a + items.reduce((b, it) => b + rowFrac(r, it), 0), 0);
      const wardMax = wrecs.length * items.length;
      return { id: m.id, full_name: m.full_name, code: m.code, status: m.status, world_stage: m.world_stage,
        total: recs.length, present: c('حاضر'), late: c('متأخر'), excused: c('غائب بعذر'), absent: c('غائب'),
        rate: recs.length ? pct(c('حاضر') + c('متأخر'), recs.length) : null,
        ward: wardMax ? pct(wardDone, wardMax) : null,
        followups: fus.filter(f => f.member_id === m.id && fuIn(f)).length };
    });
    const t = tally(ss);
    const wardItems = items.map(it => ({ label: it.label, value: pct(t.w[it.key] || 0, t.w.n || 0) }));
    const coveredNow = new Set(ss.flatMap(s => [s.axis_1, s.axis_2]).filter(Boolean));
    const coveredEver = new Set(gs.filter(s => !to || s.date <= to).flatMap(s => [s.axis_1, s.axis_2]).filter(Boolean));
    const mids = new Set(people.map(m => m.id));
    const tIn = tasks.filter(x => x.group_id === gid && x.kind !== 'cell');
    const inside = (d) => from && d && d >= from && d <= (key.startsWith('m:') ? key.slice(2) + '-31' : (to || from));
    return {
      group: { id: g.id, name: g.name, club_name: clubName(g.club_id), level: g.level, gender: g.gender,
        meeting_day: g.meeting_day, meeting_time: g.meeting_time, place: g.place },
      staff: staff.filter(x => x.group_id === gid).map(x => ({ name: x.name, role: x.role })),
      period: { ...cur, from, to, expected: cur.kind === 'label' ? monthSize(g, cur.name) : null, ram: isRamL(cur.name) },
      prev: prev ? { key: prev.key, name: prev.name, sessions: ps.length, rate: rate(ps) } : null,
      periods: per,
      summary: { sessions: ss.length, rate: rate(ss), marks: t.marks, presents: t.presents, members: people.length,
        ward: t.w.n ? Math.round(wardItems.reduce((a, x) => a + x.value, 0) / (wardItems.length || 1)) : null, ward_n: t.w.n,
        followups: fus.filter(f => mids.has(f.member_id) && fuIn(f)).length,
        tasks_opened: tIn.filter(x => inside(x.created)).length,
        tasks_closed: tIn.filter(x => x.status === TASK_DONE && inside(x.closed)).length,
        tasks_open: tIn.filter(x => x.status === TASK_OPEN).length },
      sessions: ss.map(s => { const v = Object.values(s.rows || {});
        return { id: s.id, date: s.date, session_no: s.session_no, kind: sessionKind(s.session_no), material_1: s.material_1, axis_1: s.axis_1,
          material_2: s.material_2, axis_2: s.axis_2, guiding_word: s.guiding_word, activity: s.activity,
          act_type: s.act_type, act_place: s.act_place, act_goal: s.act_goal,
          marked: v.length, present: v.filter(r => PRESENT(r.state)).length }; }),
      impact: (() => {
        const ath = ss.filter(s => sessionKind(s.session_no) === 'athar' && s.impact);
        if (!ath.length) return null;
        const mats = ath.flatMap(s => monthMaterials(s, gs).map(m => {
          const vs = Object.values(s.impact).map(r => r[m.key]).filter(x => x != null);
          return { title: m.title, axis: m.axis, n: vs.length, good: vs.filter(x => x === 2).length, mid: vs.filter(x => x === 1).length, low: vs.filter(x => x === 0).length };
        })).filter(m => m.n);
        const byM = people.map(m => {
          const vs = ath.flatMap(s => Object.values(s.impact[m.id] || {}));
          return { full_name: m.full_name, n: vs.length, low: vs.filter(x => x === 0).length, score: vs.length ? Math.round(vs.reduce((a, x) => a + x, 0) / (2 * vs.length) * 100) : null };
        });
        const all = mats.reduce((a, m) => a + m.good * 2 + m.mid, 0), mx = mats.reduce((a, m) => a + m.n * 2, 0);
        return { score: mx ? Math.round(all / mx * 100) : null, materials: mats, weak: byM.filter(x => x.low > 0).sort((a, b) => b.low - a.low), notes: ath.map(s => s.review_notes).filter(Boolean) };
      })(),
      axes: { any: state.axes.length > 0, now: [...coveredNow], never: state.axes.map(a => a.name).filter(n => !coveredEver.has(n)) },
      ward: wardItems, rows,
      alerts: alertsFor(people, gs.filter(s => !to || s.date <= to), fus).map(a => ({ full_name: a.full_name, reasons: a.reasons.filter(r => r !== 'تُوبع حديثًا') })).filter(a => a.reasons.length),
      note: note ? { wins: note.wins, hard: note.hard, plan: note.plan, author: note.author, updated: note.updated } : null
    };
  }

  /* ---------- تقرير النادي الشهري ---------- */
  async function clubReport(cid, key) {
    const c = state.clubs.find(x => x.id === cid); if (!c) throw new Error('النادي غير موجود');
    if (!okClubLead(cid)) throw new Error('هذا النادي خارج نطاقك');
    const [allS, acc, tasks, note] = await Promise.all([rowsOf('sessions'), rowsOf('access'), rowsOf('tasks'),
      oneOf('monthly_notes', noteId('club_' + cid, key))]);
    const gids = state.groups.filter(g => g.club_id === cid && okGroup(g.id)).map(g => g.id);
    const cs = allS.filter(s => gids.includes(s.group_id));
    const per = periodsOf(cs);
    const list = key.startsWith('l:') ? per.labels : per.months;
    const idx = list.findIndex(x => x.key === key);
    const cur = idx >= 0 ? list[idx] : { key, name: key.startsWith('l:') ? key.slice(2) : monthName(key.slice(2)), kind: key.startsWith('l:') ? 'label' : 'month' };
    const prev = idx > 0 ? list[idx - 1] : null;
    const reps = await cached(() => Promise.all(gids.map(gid => monthlyReport(gid, key))));
    const active = reps.filter(r => r.summary.sessions || (groupOf(r.group.id)?.status || 'نشط') === 'نشط');
    const met = active.filter(r => r.summary.sessions);
    const sum = (f) => met.reduce((a, r) => a + f(r), 0);
    const marks = sum(r => r.summary.marks), presents = sum(r => r.summary.presents);
    const pt = tally(prev ? cs.filter(s => inPeriod(s, prev.key)) : []);
    const wardW = met.filter(r => r.summary.ward != null);
    const ward = wardW.length ? Math.round(wardW.reduce((a, r) => a + r.summary.ward * r.summary.ward_n, 0) / (wardW.reduce((a, r) => a + r.summary.ward_n, 0) || 1)) : null;
    const dates = met.flatMap(r => [r.period.from, r.period.to]).filter(Boolean).sort();
    const levels = ['بنيان', 'رواسي', 'رسوخ'].map(lv => {
      const rs = met.filter(r => r.group.level === lv);
      const m = rs.reduce((a, r) => a + r.summary.marks, 0), pr = rs.reduce((a, r) => a + r.summary.presents, 0);
      return { level: lv, groups: active.filter(r => r.group.level === lv).length, met: rs.length, rate: m ? pct(pr, m) : null };
    }).filter(x => x.groups);
    const to = dates[dates.length - 1] || null;
    const everAxes = new Set(cs.filter(s => !to || s.date <= to).flatMap(s => [s.axis_1, s.axis_2]).filter(Boolean));
    const nowAxes = {};
    for (const r of met) for (const a of r.axes.now) nowAxes[a] = (nowAxes[a] || 0) + 1;
    const t0 = today();
    const ctasks = tasks.filter(t => gids.includes(t.group_id) && t.kind !== 'cell');
    const open = ctasks.filter(t => t.status === TASK_OPEN);
    return {
      club: { id: c.id, name: c.name, commune: c.commune },
      managers: acc.filter(a => rolesOf(a).includes('club_manager') && a.club_id === cid && a.status !== 'suspended' && !isDeputy(a)).map(a => a.name).filter(Boolean),
      period: { ...cur, from: dates[0] || null, to, expected: cur.kind === 'label' ? active.reduce((n, r) => n + monthSize(groupOf(r.group.id), cur.name), 0) : null },
      prev: prev ? { name: prev.name, rate: pt.marks ? pct(pt.presents, pt.marks) : null } : null,
      periods: per,
      summary: { groups: active.length, met: met.length, sessions: sum(r => r.summary.sessions), marks, presents,
        rate: marks ? pct(presents, marks) : null, ward, members: active.reduce((a, r) => a + r.summary.members, 0),
        followups: sum(r => r.summary.followups), alerts: active.reduce((a, r) => a + r.alerts.length, 0),
        tasks_open: open.length, tasks_overdue: open.filter(t => t.due && t.due < t0).length,
        notes: active.filter(r => r.note && (r.note.wins || r.note.hard || r.note.plan)).length },
      groups: active.map(r => ({ id: r.group.id, name: r.group.name, level: r.group.level, gender: r.group.gender,
        staff: r.staff.filter(x => x.role !== 'مساعد المربّي').map(x => x.name), sessions: r.summary.sessions, expected: r.period.expected,
        rate: r.summary.rate, prev_rate: r.prev?.rate ?? null, prev_name: r.prev?.name || null, ward: r.summary.ward,
        members: r.summary.members, alerts: r.alerts.length, note: r.note })),
      silent: active.filter(r => !r.summary.sessions).map(r => ({ name: r.group.name, level: r.group.level })),
      levels,
      axes: { now: Object.entries(nowAxes).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n })),
        never: state.axes.map(a => a.name).filter(n => !everAxes.has(n)) },
      alerts: active.flatMap(r => r.alerts.map(a => ({ ...a, group: r.group.name }))),
      overdue: open.filter(t => t.due && t.due < t0).map(t => ({ member: t.member_name, group: groupOf(t.group_id)?.name || '—',
        assignee: t.assignee_name, due: t.due })),
      note: note ? { summary: note.summary, decisions: note.decisions, needs: note.needs, author: note.author, updated: note.updated } : null,
      reports: reps
    };
  }

  const TASK_OPEN = 'مفتوحة', TASK_DONE = 'أُنجزت', TASK_CANCEL = 'أُلغيت';

  /* ---------- النسخ الاحتياطي ---------- */
  const BACKUP_COLS = ['clubs', 'groups', 'members', 'sessions', 'staff', 'followups', 'axes',
    'circles', 'students', 'circle_sessions', 'trainees', 'lessons', 'missions', 'media',
    'centers', 'center_staff', 'campers', 'nour_meets', 'nour_marks', 'sab_places', 'sab_visits', 'sab_weeks', 'sab_team', 'trips', 'trip_members', 'tasks', 'monthly_notes', 'member_notes', 'cell_reports', 'ops',
    'guide', 'guide_notes', 'pledges', 'meetings', 'activities', 'office_reports', 'tg_posts', 'duty_log', 'weekly', 'office_cfg', 'club_evals',
    'preps', 'visits', 'skips', 'living', 'joins'];

  /* ---------- الخليّة: متابع النادي ← رئيس النادي ← المتابع المركزي ---------- */
  const CR = { DRAFT: 'مسوّدة', HEAD: 'عند رئيس النادي', CENTRAL: 'عند المتابع المركزي', RET: 'مُعاد للتعديل', OK: 'معتمد' };
  const GROUP_RATES = ['متميّز', 'جيّد', 'يحتاج دعمًا', 'متعثّر'];
  const crId = (cid, key) => noteId('cr_' + cid, key);
  const periodName = (key) => key.startsWith('l:') ? key.slice(2) : monthName(key.slice(2));
  const activeAcc = (acc, role, cid) => acc.filter(a => rolesOf(a).includes(role) && a.status !== 'suspended' && (!cid || a.club_id === cid));
  // ما يحقّ للمستخدم في تقرير نادٍ: كتابته، أو اعتماده في مرحلته
  function cellPowers(cid, rep, acc) {
    const live = !state.suspended, mine = !!state.user.club_id && state.user.club_id === cid;
    const officers = activeAcc(acc, 'club_followup', cid), heads = activeAcc(acc, 'club_manager', cid);
    // دور النادي يعمل في نادي صاحبه وحده (ولو كان متابعًا مركزيًّا أيضًا)
    const asOfficer = has('club_followup') && (mine || okClub(cid) && !has('followup'));
    const asHead = has('club_manager') && (mine || okClub(cid) && !has('followup'));
    const author = live && (state.admin || asOfficer || (asHead && !officers.length));
    const st = rep?.status || CR.DRAFT;
    let act = null;
    if (live && st === CR.HEAD && (state.admin || asHead || (has('followup') && !heads.length))) act = 'head';
    if (live && st === CR.CENTRAL && (state.admin || has('followup'))) act = 'central';
    return { author, editable: author && (st === CR.DRAFT || st === CR.RET), act,
      officers: officers.map(a => a.name).filter(Boolean), heads: heads.map(a => a.name).filter(Boolean),
      // السحب: ما دام أحدٌ لم يبتّ فيه بعد رفعه
      withdraw: live && (asOfficer || (asHead && !officers.length) || (state.admin && !!rep?.author_id && rep.author_id === state.myId))
        && (st === CR.HEAD || st === CR.CENTRAL) && (rep.history || []).at(-1)?.kind === 'submit',
      next: asHead || !heads.length ? CR.CENTRAL : CR.HEAD };
  }
  // صورة الأرقام: تُحسب حيّةً للمسوّدة، وتُجمَّد لحظة الرفع
  const cellSnap = (c) => ({ at: today(), summary: { ...c.summary }, prev: c.prev,
    period: { name: c.period.name, from: c.period.from, to: c.period.to, expected: c.period.expected },
    groups: c.groups.map(g => ({ id: g.id, name: g.name, level: g.level, staff: g.staff, sessions: g.sessions, expected: g.expected,
      rate: g.rate, prev_rate: g.prev_rate, ward: g.ward, members: g.members, alerts: g.alerts,
      noted: !!(g.note && (g.note.wins || g.note.hard || g.note.plan)) })),
    silent: c.silent, overdue: c.overdue });
  // أرقام التقرير، ومعها ما نُزل إليه من الأفواج في الشهر نفسه
  async function cellFigures(cid, key) {
    const [rep, visits, sessions] = await Promise.all([clubReport(cid, key), rowsOf('visits'), rowsOf('sessions')]);
    const gids = state.groups.filter(g => g.club_id === cid).map(g => g.id), per = clubPeriods(sessions.filter(s => gids.includes(s.group_id)));
    const p = [...per.labels, ...per.months].find(x => x.key === key) || (key.startsWith('m:') ? { start: key.slice(2) + '-01', end: nextMonth(key.slice(2)) + '-01' } : null);
    const f = cellSnap(rep);
    for (const g of f.groups) g.visits = p ? visits.filter(v => v.group_id === g.id && v.date >= p.start && v.date < p.end)
      .sort((a, b) => a.date.localeCompare(b.date)).map(v => ({ id: v.id, date: v.date, total: v.total ?? null, by: v.by_name || null })) : [];
    f.circles = p ? await cellCircles(cid, p.start, p.end, visits) : [];
    return f;
  }
  // حلقات النادي في الشهر: جلساتها وحضورها وما زِيد في الحفظ وزياراتها. والمتوقّفة لا تُذكر إلّا إن انعقدت فيه
  async function cellCircles(cid, from, end, visits) {
    const mine = (await rowsOf('circles')).filter(c => c.club_id === cid); if (!mine.length) return [];
    const [recs, students, all] = await Promise.all([rowsOf('circle_sessions'), rowsOf('students'), rowsOf('circles')]), inP = (d) => d >= from && d < end;
    return mine.map(c => {
      const ss = recs.filter(r => r.circle_id === c.id && inP(r.date)), marks = ss.flatMap(s => Object.values(s.rows || {})).filter(r => r.state), rw = rwOf(c);
      const st = students.filter(x => x.circle_id === c.id && x.status !== 'منقطع'); let q = 0, ay = 0;
      for (const x of st) { const rows = zadRowsOf(x, c, recs, all), at = (d) => zadCoverage(rw, zadGot(rows.filter(r => r.date < d)), x.prior || []), a = at(end), b = at(from);
        q += Math.max(0, a.done - b.done); ay += Math.max(0, a.ayahs - b.ayahs); }
      return { id: c.id, name: c.name, teacher: c.teacher || null, off: c.status === 'متوقّفة', students: st.length, sessions: ss.length, rate: marks.length ? pct(marks.filter(r => PRESENT(r.state)).length, marks.length) : null,
        gain: q || ay ? gainText(q, ay) : null, visits: visits.filter(v => v.circle_id === c.id && inP(v.date)).sort((a, b) => a.date.localeCompare(b.date)).map(v => ({ id: v.id, date: v.date, total: v.total ?? null, by: v.by_name || null })) };
    }).filter(c => !c.off || c.sessions).sort((a, b) => a.name.localeCompare(b.name, 'ar', { numeric: true }));
  }
  // بريد حساب المربّي في مقعده: صيغة سليمة، ولا يتكرّر بين شخصين
  async function seatMail(v, selfId) {
    const m = String(v || '').trim().toLowerCase().slice(0, 160);
    if (!m) return null;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) throw new Error('صيغة البريد غير صحيحة');
    const me = selfId ? await oneOf('staff', selfId) : null;
    if ((await rowsOf('staff')).some(s => s.id !== selfId && s.email === m && !s.account_id && !(me && me.account_id)))
      throw new Error('هذا البريد مسجَّل لمربٍّ آخر لم يدخل بعد');
    return m;
  }
  const decoTask = (t) => ({ ...t, overdue: t.status === TASK_OPEN && !!t.due && t.due < today(),
    mine: !!state.myId && t.assignee_id === state.myId,
    group_name: groupOf(t.group_id)?.name || '—', club_name: clubName(t.club_id || groupOf(t.group_id)?.club_id) });
  // من يصلح أن تُسند إليه مهمّة في نادٍ: أهله، ثمّ المتابع المركزي والإدارة، وأنا
  function taskPeople(cid, acc, except) {
    const gids = new Set(state.groups.filter(g => g.club_id === cid).map(g => g.id)), out = [];
    const add = (id, name, note) => { if (id && name && id !== except && !out.some(x => x.id === id)) out.push({ id, name, note }); };
    const live = acc.filter(a => a.status !== 'suspended'), txt = (a) => roleNames(a).map(r => ROLES[r]).join('، ');
    const home = live.filter(a => cid && (a.club_id === cid || (a.group_ids || []).some(x => gids.has(x))) && !onlyR(a));
    for (const a of [...home.filter(a => rolesOf(a).includes('club_manager')), ...home, ...live.filter(a => rolesOf(a).some(r => r === 'followup' || r === 'admin'))]) add(a.id, a.name, a.id === state.myId ? 'أنت' : txt(a));
    add(state.myId, state.user.full_name, 'أنت');
    return out;
  }
  const onlyR = (a) => rolesOf(a).every(r => r === 'raheel');
  const cellTaskOk = (t) => okClubLead(t.club_id) || (t.group_id && okGroup(t.group_id)) || (state.myId && t.assignee_id === state.myId);
  // مهامّ المكتب (قرارات الاجتماعات، أعطال المداومة): يراها مكتب النادي ومن أُسندت إليه، ويديرها الرئيس ومسؤول الإدارة ومتابع النادي
  const myClub = (cid) => state.admin || has('followup') || (!!cid && state.user?.club_id === cid);
  const officeTaskOk = (t) => (inOffice() && myClub(t.club_id)) || (state.myId && t.assignee_id === state.myId);
  const canManageOffice = (t) => !state.suspended && state.writable && myClub(t.club_id)
    && (state.admin || ['followup', 'club_manager', 'club_followup', 'secretary'].some(has) || (state.myId && t.by_id === state.myId));
  const canManageCell = (t) => !state.suspended && (state.admin || (okClubLead(t.club_id) && (state.writable || has('followup'))));
  const clubsInScope = () => state.clubs.filter(c => state.admin || state.scope.all || (state.scope.clubLevel && state.scope.clubs.includes(c.id)));
  function inboxOf(reps, acc) {
    const out = { review: [], returned: [] };
    for (const r of reps) {
      if (!state.clubs.some(c => c.id === r.club_id) || !okClubLead(r.club_id)) continue;
      const pw = cellPowers(r.club_id, r, acc);
      const item = { club_id: r.club_id, club_name: clubName(r.club_id), period: r.period, period_name: r.period_name,
        status: r.status, author_name: r.author_name, since: r.status_at || r.updated, last: (r.history || []).at(-1) || null };
      if (pw.act) out.review.push(item);
      else if (r.status === CR.RET && pw.author && (state.admin ? false : true)) out.returned.push(item);
    }
    return out;
  }

  /* ---------- الزاد: خريطة الحفظ ---------- */
  const ZAD_GRADES = ['ممتاز', 'جيّد جدًّا', 'جيّد', 'مقبول', 'يُعاد'];
  const NO_HIFZ = 'لم يحفظ';   // مقدار طُلب ولم يُحفظ: يُحفظ في owe لا في hifz، فلا يُحسب في الخريطة ويبقى دَينًا
  const QD = () => window.MurtaqaQuran;
  const rwOf = (c) => c?.riwaya === 'حفص' ? 'حفص' : 'ورش';
  const QR = (rw) => QD()[rw === 'حفص' ? 'hafs' : 'warsh'];
  const surahLen = (rw, s) => QR(rw).surahs[s - 1]?.[1] || 0;
  const surahName = (s) => QD().names[s - 1] || '';
  const gAyah = (rw, s, a) => QR(rw).surahs[s - 1][0] + a - 1;
  function cleanRange(rw, v) {
    if (!Array.isArray(v) || v.length !== 4) return null;
    const [s1, a1, s2, a2] = v.map(Number);
    const okS = (x) => Number.isInteger(x) && x >= 1 && x <= 114;
    if (!okS(s1) || !okS(s2)) return null;
    if (!Number.isInteger(a1) || a1 < 1 || a1 > surahLen(rw, s1) || !Number.isInteger(a2) || a2 < 1 || a2 > surahLen(rw, s2)) return null;
    return [s1, a1, s2, a2];
  }
  const rangeText = (r, rw = 'ورش') => !r ? '' : r[0] === r[2]
    ? (r[1] === 1 && r[3] === surahLen(rw, r[0]) ? `سورة ${surahName(r[0])} كاملة` : r[1] === r[3] ? `${surahName(r[0])}: الآية ${r[1]}` : `${surahName(r[0])}: ${r[1]} إلى ${r[3]}`)
    : `${surahName(r[0])} ${r[1]} إلى ${surahName(r[2])} ${r[3]}`;
  const ahzabText = (q) => {
    const h = Math.floor(q / 4), r = q % 4, part = ['', 'ربع', 'نصف', 'ثلاثة أرباع'][r];
    if (!h) return r ? part + ' حزب' : 'لا شيء بعد';
    return countAr(h, 'حزب واحد', 'حزبان', 'أحزاب', 'حزبًا') + (r ? ' و' + part : '');
  };
  // حصيلة مدّة: بالأحزاب إن اكتمل ربع فأكثر، وإلّا بالآيات حتى لا يُبخَس من حفظ سورة لم تُتمّ ربعًا
  const gainText = (q, ay) => q > 0 ? ahzabText(q) : ay > 0 ? countAr(ay, 'آية واحدة', 'آيتان', 'آيات', 'آية') : 'لا شيء بعد';
  // تغطية الحفظ: ما سُمِّع مقبولًا + ما حُفظ قبل الالتحاق (بالأحزاب)
  // ما بين الطرفين آياتٍ. ومن حفظ صاعدًا من الناس إلى الفلق فقد حفظ كلّ سورة من أوّلها، لا ما بين آخر الفلق وأوّل الناس
  function zadSpans(rw, [s1, a1, s2, a2]) {
    if (s1 <= s2) { const a = gAyah(rw, s1, a1), b = gAyah(rw, s2, a2); return [a > b ? [b, a] : [a, b]]; }
    const out = [[gAyah(rw, s1, a1), gAyah(rw, s1, surahLen(rw, s1))]];
    for (let s = s1 - 1; s > s2; s--) out.push([gAyah(rw, s, 1), gAyah(rw, s, surahLen(rw, s))]);
    return [...out, [gAyah(rw, s2, 1), gAyah(rw, s2, a2)]];
  }
  /* ما سُمّع برواية يُنقل إلى عدّ الأخرى إذا انتقل الطالب إلى حلقة بغير روايته: أوّل السورة وآخرها وحدود الأرباع تنطبق تمامًا،
     وما سواها يُقرَّب بموضعه من السورة. والنصّ المعروض يبقى كما سُجّل */
  function reRange(from, to, v) {
    if (!Array.isArray(v) || from === to) return v;
    const F = QR(from), T = QR(to), at = (g) => { let i = 113; while (T.surahs[i][0] > g) i--; return [i + 1, g - T.surahs[i][0] + 1]; };
    const end = (s, a, last) => { const n = surahLen(from, s), m = surahLen(to, s), g = gAyah(from, s, a);
      if (a === (last ? n : 1)) return [s, last ? m : 1];
      const q = F.quarters.indexOf(last ? g + 1 : g); if (q >= 0) return at(T.quarters[q] - (last ? 1 : 0));
      return [s, Math.min(m, Math.max(1, Math.round(a * m / n)))]; };
    let [s1, a1, s2, a2] = v; if (s1 === s2 && a1 > a2) [a1, a2] = [a2, a1];
    return [...end(s1, a1, false), ...end(s2, a2, true)];
  }
  function zadCoverage(rw, entries, prior = []) {
    const R = QR(rw), N = R.ayahs, on = new Uint8Array(N + 2), pre = new Uint8Array(N + 2);
    const qEnd = (i) => (i < 239 ? R.quarters[i + 1] : N + 1);
    for (const h of prior) if (h >= 1 && h <= 60) for (let g = R.quarters[(h - 1) * 4]; g < qEnd(h * 4 - 1); g++) { on[g] = 1; pre[g] = 1; }
    for (const e of entries) for (const [a, b] of zadSpans(rw, e)) for (let g = a; g <= b; g++) on[g] = 1;
    const q = [], qp = [];
    let done = 0;
    for (let i = 0; i < 240; i++) {
      let c = 0, pp = 0; const st = R.quarters[i], en = qEnd(i);
      for (let g = st; g < en; g++) if (on[g]) { c++; if (pre[g]) pp++; }
      const f = c / (en - st);
      q.push(Math.round(f * 100) / 100); if (f === 1) done++;
      if (pp === en - st) qp.push(i);
    }
    const surahs = R.surahs.map(([st, n], i) => { let c = 0; for (let g = st; g < st + n; g++) if (on[g]) c++; return c; });
    let ayahs = 0; for (let g = 1; g <= N; g++) if (on[g]) ayahs++;
    return { q, qp, done, surahs, ayahs };
  }
  // معلّم الحلقة لا يرى إلا حلقاته، ما لم تكن له صفة في النادي كلّه
  const zadOk = (c) => okModule('zad') && (seesAll() || (!!c && (sc().circles.includes(c.id) || quranOf(c.club_id) || ((!has('circle_teacher') || sc().clubLevel) && okClub(c.club_id)))));
  const zadCircles = async () => (await rowsOf('circles')).filter(zadOk);
  /* سجلّات طالب مرتّبة زمنيًّا. وسجلّه يتبعه: من نُقل إلى حلقة أخرى بقي له ما سمّعه في الأولى.
     ومن لا يرى جلسات حلقته السابقة يقرأ نسختها التي حُفظت في بطاقته ساعة نقله (past) */
  function zadRowsOf(st, circle, recs, circles) {
    const rw = rwOf(circle), live = recs.filter(r => r.rows?.[st.id]?.state).map(r => {
      const c = r.circle_id === circle?.id ? circle : circles.find(x => x.id === r.circle_id);
      return { date: r.date, session_id: r.id, rw: c ? rwOf(c) : rw, ...(r.joint && Array.isArray(r.board) ? { brd: r.board } : {}), ...r.rows[st.id] }; });
    const have = new Set(live.map(r => r.session_id));
    return [...live, ...(st.past || []).filter(r => !have.has(r.session_id))].sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .map(r => !r.rw || r.rw === rw ? r : { ...r, hifz: reRange(r.rw, rw, r.hifz), rev: reRange(r.rw, rw, r.rev), owe: reRange(r.rw, rw, r.owe), brd: reRange(r.rw, rw, r.brd), pay: r.pay?.map(v => reRange(r.rw, rw, v)),
        src: { rw: r.rw, hifz: r.hifz, rev: r.rev, owe: r.owe, brd: r.brd, pay: r.pay } });
  }
  const rowText = (r, k, rw) => !r[k] ? null : r.src ? rangeText(r.src[k], r.src.rw) : rangeText(r[k], rw);
  // الحلقة تُنشأ وتُعدَّل بصفة ناديها، والطالب بمن يكتب في حلقته (قديمها وجديدها)
  // حلقة متوقّفة، أو توقّف ناديها: سجلّها محفوظ، ولا يُزاد عليها
  const liveCircle = (c) => { if (c.status === 'متوقّفة') throw new Error(`«${c.name}» متوقّفة. أعد تنشيطها من لسان «الحلقات» أوّلًا.`);
    if (clubOff(c.club_id)) throw new Error(`نادي «${c.name}» متوقّف، فلا يُزاد عليها.`); };
  // التكرار، والحلقة المتوقّفة، ونقل الطالب بسجلّه
  async function entLogic(name, doc, cur, body) {
    if (name === 'circles') {
      // بريد المعلّم: تفعّله الإدارة، فإن كتبه غيرها انتظرها في «مهامّي»
      if ((doc.email || '') !== (cur?.email || '')) {
        if (!doc.email && cur?.mail === 'ok' && !state.admin) throw new Error('هذا البريد مفعَّل. اكتب البريد الصحيح مكانه، أو اطلب من الإدارة العامة إلغاءه.');
        if (cur?.mail === 'ok' && cur.email) doc.email_old = cur.email;   // ليُلغى إن لم يدخل به صاحبه
        doc.mail = doc.email ? 'wait' : undefined; }
      const key = (v) => nmKey(v).replace(/^(ال)?حلقه /, '');
      if (!cur || key(cur.name) !== key(doc.name) || cur.club_id !== doc.club_id)
        await oneName('circles', doc.name, key, cur?.id, 'في هذا النادي حلقة بهذا الاسم.', c => (c.club_id || '') === (doc.club_id || ''));
      return;
    }
    if (name === 'media' || name === 'missions' || name === 'centers') {
      const k = name === 'centers' ? 'season' : 'title', in1 = (x) => (x.club_id || '') === (doc.club_id || '');
      const open = (x) => name === 'missions' ? x.status !== MISSION_DONE && x.due === doc.due : (x.date || x.start || null) === (doc.date || doc.start || null);   // عنوان يتكرّر كلّ أسبوع ليس تكرارًا
      if (!cur || nmKey(cur[k]) !== nmKey(doc[k]) || cur.club_id !== doc.club_id)
        if ((await rowsOf(name)).some(x => x.id !== cur?.id && in1(x) && open(x) && nmKey(x[k]) === nmKey(doc[k])))
          throw new Error({ media: 'في هذا النادي مادّة بهذا العنوان في التاريخ نفسه.', missions: 'هذا الثغر مسجَّل من قبل بالموعد نفسه.', centers: 'هذا المركز مسجَّل من قبل لهذا النادي.' }[name]);
      if (name === 'centers' && cur && cur.club_id !== doc.club_id && (await rowsOf('nour_meets')).some(x => x.center_id === cur.id)) throw new Error('للمركز أيّام مسجّلة، فلا يُنقل إلى نادٍ آخر.');
      return;
    }
    if (name !== 'students' && name !== 'trainees') return;
    const twin = (msg, off) => { throw Object.assign(new Error(msg), { code: 'same_name', off }); };
    const same = async () => !cur || personKey(cur.full_name) !== personKey(doc.full_name) ? (await rowsOf(name)).filter(x => x.id !== cur?.id && personKey(x.full_name) === personKey(doc.full_name)) : [];
    if (name === 'trainees') {
      if (!body.same_ok && (await same()).some(x => x.club_id === doc.club_id && x.cohort === doc.cohort)) twin('في هذا الفوج من المدرسة متكوّن بهذا الاسم.');
      return;
    }
    const circles = await rowsOf('circles'), at = (id) => circles.find(c => c.id === id), to = at(doc.circle_id), moved = cur && cur.circle_id !== doc.circle_id;
    if (to && (!cur || moved)) liveCircle(to);
    if (!body.same_ok) { const xs = (await same()).filter(x => at(x.circle_id) && zadOk(at(x.circle_id))), here = xs.find(x => x.circle_id === doc.circle_id);
      if (here) twin('في هذه الحلقة طالب بهذا الاسم' + (here.status === 'منقطع' ? '، وحالته «منقطع». إن كان هو نفسه فغيّر حالته إلى «نشط» بدل إضافته.' : '.'));
      if (xs[0]) twin(`في «${at(xs[0].circle_id).name}» طالب بهذا الاسم. إن كان هو نفسه فافتح بطاقته وغيّر حلقته، فينتقل محفوظه معه.`); }
    if (moved) { const from = at(cur.circle_id), rw = rwOf(from || to);
      const rows = zadRowsOf(cur, from || to, await rowsOf('circle_sessions'), circles);
      doc.past = rows.length ? rows.map(r => clean({ date: r.date, session_id: r.session_id, rw: r.src?.rw || rw, state: r.state, hifz: (r.src || r).hifz, grade: r.grade, rev: (r.src || r).rev, rgrade: r.rgrade,
        owe: (r.src || r).owe, brd: (r.src || r).brd, pay: (r.src || r).pay })) : undefined; }
  }
  async function zadGate(name, cur, body) {
    needWrite();
    const has = (k) => body && Object.prototype.hasOwnProperty.call(body, k), no = () => { throw new Error('هذا خارج نطاق صلاحيتك'); };
    if (name === 'circles') {
      if (cur && !canCircle(cur.club_id)) no();
      if (body && (!cur || has('club_id')) && !canCircle(S(body.club_id, 60))) { if (!S(body.club_id, 60) && canAddCircle()) throw new Error('اختر نادي الحلقة'); no(); }
      return;
    }
    const cs = await rowsOf('circles'), at = (id) => cs.find(c => c.id === id);
    if (cur && !(zadWrite(at(cur.circle_id)) || (seesAll() && !at(cur.circle_id)))) no();
    if (body && (!cur || has('circle_id'))) { const c = at(S(body.circle_id, 60)); if (!c) throw new Error('اختر حلقة الطالب'); if (!zadWrite(c)) no(); }
  }
  const accepted = (r) => PRESENT(r.state) && Array.isArray(r.hifz) && r.grade !== 'يُعاد';
  // ما صار محفوظًا: الحفظ الجديد المقبول، وما قُضي من الديون
  const zadGot = (rows) => rows.flatMap(r => [...(accepted(r) ? [r.hifz] : []), ...(PRESENT(r.state) ? r.pay || [] : [])]);
  function zadSummary(st, circle, rows) {
    const rw = rwOf(circle), m0 = today().slice(0, 7) + '-01';
    const ent = zadGot(rows), debts = zadDebts(rw, st, rows);
    const cov = zadCoverage(rw, ent, st.prior || []);
    const before = zadCoverage(rw, zadGot(rows.filter(r => r.date < m0)), st.prior || []);
    const att = rows.filter(r => PRESENT(r.state)).length;
    const lastH = [...rows].reverse().find(r => Array.isArray(r.hifz));
    const strip = Array.from({ length: 60 }, (_, h) => { const q = cov.q.slice(h * 4, h * 4 + 4); return q.filter(x => x === 1).length || (q.some(x => x > 0) ? 1 : 0); });
    const share = cov.q.reduce((a, x) => a + x, 0) / 2.4;   // أرباع الأحزاب وأجزاؤها: فلا يُقال «0٪» لمن حفظ قصار السور
    return { id: st.id, full_name: st.full_name, status: st.status || 'نشط', circle_id: st.circle_id, circle: circle?.name || '—', riwaya: rw,
      member_id: st.member_id || null, quarters: cov.done, text: gainText(cov.done, cov.ayahs), pct: share >= 10 ? Math.floor(share) : cov.ayahs ? Math.max(.1, Math.round(share * 10) / 10) : 0,
      month: Math.max(0, cov.done - before.done), month_ayahs: Math.max(0, cov.ayahs - before.ayahs),
      month_text: gainText(Math.max(0, cov.done - before.done), Math.max(0, cov.ayahs - before.ayahs)), ayahs: cov.ayahs, strip,
      debts, debt_n: debts.reduce((a, x) => a + x.n, 0), prior: (st.prior || []).length, total: rows.length, present: att, rate: rows.length ? pct(att, rows.length) : null,
      last_date: rows.at(-1)?.date || null, last_hifz: lastH ? rowText(lastH, 'hifz', rw) : null, last_grade: lastH?.grade || null,
      surahs_done: cov.surahs.filter((c, i) => c === QR(rw).surahs[i][1]).length };
  }
  /* من الحلقة إلى الفوج: الحلقة باب مفتوح، والفوج يُنتقى له المواظب المتقن الذي فيه سمات الراحلة.
     ثلاث علامات يحسبها السجلّ من آخر 12 جلسة، والرابعة رأي المعلّم. لا رقم يختزل الطالب، والقرار لأهله. */
  const TRAITS = [['mubadir', 'المبادرة', 'يقوم بالعمل قبل أن يُطلب منه'], ['amana', 'حمل المسؤوليّة', 'إذا كُلّف بأمر أتمّه'], ['khuluq', 'حسن الخلق', 'مع معلّمه وأقرانه'],
    ['athar', 'التأثير', 'يسمع له أقرانه ويقتدون به'], ['himma', 'علوّ الهمّة', 'يطلب الزيادة ويصبر على الصعب']];
  const nameKey = (v) => String(v || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  function zadSigns(st, rows) {
    const last = rows.slice(-12), att = last.filter(r => PRESENT(r.state)), fresh = last.filter(accepted).length;
    const gr = last.flatMap(r => [r.hifz && r.grade, r.rev && r.rgrade]).filter(Boolean), top = gr.filter(g => g === 'ممتاز' || g === 'جيّد جدًّا').length;
    const signs = { n: last.length, att: att.length, fresh, gr: gr.length, top, steady: last.length >= 6 && att.length / last.length >= .8,
      going: last.length >= 6 && !!att.length && fresh / att.length >= .6, good: gr.length >= 4 && top / gr.length >= .6 };
    const k = [signs.steady, signs.going, signs.good].filter(Boolean).length, tr = (st.traits || []).filter(x => TRAITS.some(t => t[0] === x));
    return { signs, traits: tr, traits_at: st.traits_at || null, traits_by: st.traits_by || null, nom: st.nom || null, nom_off: st.nom_off || null,
      stage: last.length < 6 ? 'few' : k === 3 ? (tr.length >= 3 ? 'ready' : 'hard') : k === 2 ? 'near' : 'path' };
  }
  // اقتراح بداية الحفظ الجديد: الآية التالية لآخر ما سُمِّع، أو السورة التالية في اتّجاه حفظه
  function zadSuggest(rw, rows) {
    const hs = rows.map(r => r.hifz || !r.owe ? r : { hifz: r.owe }).filter(r => Array.isArray(r.hifz));   // ما صار دَينًا لا يوقف الدرس الجديد
    const last = hs.at(-1)?.hifz; if (!last) return null;
    const [, , s2, a2] = last;
    if (a2 < surahLen(rw, s2)) return [s2, a2 + 1];
    const prev = hs.at(-2)?.hifz;
    const desc = prev && prev[2] !== s2 ? prev[2] > s2 : s2 >= 78;
    const ns = desc ? s2 - 1 : s2 + 1;
    return ns >= 1 && ns <= 114 ? [ns, 1] : null;
  }

  /* نهايات مألوفة لبداية معلومة: الثمن والربع والسورة وقدر المرّة الماضية. وما جاوز السورة لا يُعرض، فمن يحفظ صاعدًا من الناس لا ينتقل إلى ما بعدها */
  function zadEnds(rw, s, a, lastN) {
    const n = surahLen(rw, s); if (!n || !(a >= 1 && a <= n)) return [];
    const R = QR(rw), g = gAyah(rw, s, a), out = [], add = (t, e) => { if (e >= a && e <= n && !out.some(x => x.a === e)) out.push({ t, a: e }); };
    const upto = (l) => { const x = l.find(v => v > g); return x ? a + x - 1 - g : 0; };
    if (lastN > 0) add('قدر المرّة الماضية', a + lastN - 1);
    if (R.mid) add('الثمن', upto([...R.quarters, ...R.mid].sort((x, y) => x - y)));
    add('الربع', upto(R.quarters)); add('آخر السورة', n);
    return out;
  }
  /* المراجعة المقترحة: ما بعد آخر مراجعة بقدرها من محفوظه، ثمّ الدرس الماضي. ومن أُعيدت له مراجعته تُعرض هي نفسها */
  function zadRevs(rw, st, hist) {
    const R = QR(rw), on = zadHeld(rw, st, hist), out = [], add = (t, v) => { if (v && !out.some(x => String(x.v) === String(v))) out.push({ t, v }); };
    const at = (g) => { const i = R.surahs.findIndex(([b, n]) => g >= b && g < b + n); return [i + 1, g - R.surahs[i][0] + 1]; }, G = (s, a) => gAyah(rw, s, a);
    const last = hist.filter(r => PRESENT(r.state) && Array.isArray(r.rev)).at(-1), less = hist.filter(accepted).at(-1)?.hifz;
    if (last?.rgrade === 'يُعاد') add('أُعيدت', last.rev);
    else if (last) { const [s1, a1, s2, a2] = last.rev;
      if (s1 > s2) { const k = s1 - s2, a = s2 - 1, b = Math.max(1, a - k); if (a >= 1 && on.has(G(a, 1)) && on.has(G(b, 1))) add('التالية', [a, 1, b, R.surahs[b - 1][1]]); }   // من قصار السور صاعدًا
      else { const lo = G(s1, a1), hi = G(s2, a2), known = on.has(hi); let g = hi + 1;
        if (known) { while (g <= R.ayahs && !on.has(g)) g++; if (g > R.ayahs) for (g = 1; !on.has(g); g++); }
        if (g <= R.ayahs) { let e = g; while (e < g + hi - lo && e < R.ayahs && (!known || on.has(e + 1))) e++; add('التالية', [...at(g), ...at(e)]); } } }
    if (less) add('الدرس الماضي', less);
    if (!last && on.size) { const g = Math.min(...on), end = R.quarters.find(q => q > g) || R.ayahs + 1; let e = g; while (e + 1 < end && on.has(e + 1)) e++; add('أوّل محفوظه', [...at(g), ...at(e)]); }
    return out.slice(0, 2);
  }
  const rangeN = (v) => Array.isArray(v) && v[0] === v[2] ? v[3] - v[1] + 1 : 0;
  function zadHeld(rw, st, hist) {
    const on = new Set(); for (const v of zadGot(hist)) for (const [x, y] of zadSpans(rw, v)) for (let g = x; g <= y; g++) on.add(g);
    const R = QR(rw); for (const h of st.prior || []) for (let g = R.quarters[(h - 1) * 4]; g < (h < 60 ? R.quarters[h * 4] : R.ayahs + 1); g++) on.add(g);
    return on;
  }
  /* ديون الحفظ: ما طُلب من الطالب ولم يُحفظ بعد. مصادرها أربعة: «لم يحفظ»، و«يُعيد»، ولوح الحلقة الذي فاته (بغياب أو غيره)، وما أضافه المعلّم.
     وتُقضى وحدها متى سمّعها، ولو في حفظ جديد أو على دفعات. ومن جُعل له لوح غير لوح الحلقة فلوحه هو المطلوب منه. والأقدم أوّلًا، ولا تُعدّ الآية مرّتين */
  function zadDebts(rw, st, rows) {
    const owed = [];
    for (const r of rows) { if (!r.state) continue; const put = (v, why) => owed.push({ v, why, at: r.date }), away = !PRESENT(r.state);
      if (r.owe && !r.hifz) put(r.owe, NO_HIFZ); else if (r.hifz && r.grade === 'يُعاد') put(r.hifz, 'يُعيد');
      if (r.brd && !r.owe) { const b = zadSpans(rw, r.brd); if (!r.hifz) put(r.brd, away ? 'غائب' : NO_HIFZ);
        else if (accepted(r) && zadSpans(rw, r.hifz).some(([x, y]) => b.some(([p, q]) => x <= q && p <= y))) put(r.brd, 'حفظ بعضه'); } }
    for (const x of st.debts || []) owed.push({ v: reRange(x.rw || rw, rw, x.v), why: 'أضافه المعلّم', at: x.at, note: x.note });
    if (!owed.length) return [];
    const R = QR(rw), on = zadHeld(rw, st, rows), seen = new Set(), out = [], all = (v) => zadSpans(rw, v).flatMap(([x, y]) => Array.from({ length: y - x + 1 }, (_, i) => x + i));
    const off = (st.debt_off || []).map(x => ({ at: x.at, on: new Set(all(reRange(x.rw || rw, rw, x.v))) }));
    const pos = (g) => { const i = R.surahs.findIndex(([b, n]) => g >= b && g < b + n); return [i + 1, g - R.surahs[i][0] + 1]; };
    for (const o of owed.sort((a, b) => String(a.at).localeCompare(String(b.at)))) {
      const full = all(o.v), left = full.filter(g => !on.has(g) && !seen.has(g) && !off.some(x => x.at >= o.at && x.on.has(g))).sort((a, b) => a - b); if (!left.length) continue;
      left.forEach(g => seen.add(g)); const add = (v, n) => out.push(clean({ v, n, text: rangeText(v, rw), why: o.why, at: o.at, note: o.note }));
      if (left.length === full.length) { add(o.v, full.length); continue; }
      for (let i = 0, k = 0; i < left.length; i = k) { for (k = i + 1; k < left.length && left[k] === left[k - 1] + 1; k++); add([...pos(left[i]), ...pos(left[k - 1])], k - i); } }
    return out;
  }

  /* ---------- المسارات ---------- */
  async function routeApi(method, path, q, body) {
    const p = path.split('/').filter(Boolean);

    if (path === '/me') return { user: state.user, scope: state.scope };

    /* --- إدارة الصلاحيات (للإدارة العامة وحدها) --- */
    if (path === '/access' && method === 'GET') {
      if (!state.admin) throw new Error('هذه الصفحة للإدارة العامة');
      return (await rowsOf('access')).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ar', { numeric: true }));
    }
    // المهامّ المفتوحة لشخص، ومن يصلح أن يتولّى كلًّا منها بعده
    if (p[0] === 'access' && p[1] && p[2] === 'tasks' && method === 'GET') {
      if (!state.admin) throw new Error('هذه الصفحة للإدارة العامة');
      const [ts, acc] = await Promise.all([rowsOf('tasks'), rowsOf('access')]);
      return ts.filter(t => t.status === TASK_OPEN && t.assignee_id === p[1]).map(decoTask).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')))
        .map(t => ({ id: t.id, title: t.title || 'متابعة ' + (t.member_name || 'متربٍّ'), due: t.due || null, overdue: t.overdue, club_name: t.club_name,
          people: taskPeople(t.club_id || groupOf(t.group_id)?.club_id, acc, p[1]) }));
    }
    if (p[0] === 'access' && p[1] && p.length === 2 && method === 'PUT') {
      if (!state.admin) throw new Error('هذه الصفحة للإدارة العامة');
      const [reqDoc, curDoc] = await Promise.all([oneOf('access_requests', p[1]).catch(() => null), oneOf('access', p[1]).catch(() => null)]);
      // لا يُخرج المدير نفسه من الإدارة: يفعل ذلك مدير آخر، فلا تبقى المنظومة بلا إدارة
      if (p[1] === state.myId && rolesOf(curDoc).includes('admin')
        && (body.status === 'suspended' || !rolesOf({ roles: Array.isArray(body.roles) ? body.roles : [], role: body.role }).includes('admin')))
        throw new Error('لا يغيّر المدير صفته بنفسه ولا يوقف حسابه؛ يفعل ذلك مدير آخر');
      const name0 = fixName(body.name, curDoc?.name, 'الاسم');   // قبل أيّ حفظ، فلا يُربط مقعد بحساب لم يُحفظ
      if (S(body.club_id, 60) && !state.clubs.some(x => x.id === S(body.club_id, 60))) throw new Error('النادي غير موجود');
      // ربط الحساب بمقعده في الفوج (مربٍّ أو مساعد): الاسم الرسميّ ما سجّلته الإدارة، والفوج والصفة منه
      let seat = null;
      if (body.staff_id !== undefined) {
        const staff = await rowsOf('staff');
        seat = body.staff_id ? staff.find(x => x.id === String(body.staff_id)) : null;
        if (body.staff_id && !seat) throw new Error('المقعد غير موجود');
        if (seat?.account_id && seat.account_id !== p[1]) throw new Error('هذا المقعد مربوط بحساب آخر؛ افكّ ربطه أوّلًا');
        for (const st of staff.filter(x => x.account_id === p[1] && x.id !== seat?.id)) { const { id, ...d } = st; delete d.account_id; await docOf('staff', id).set(d); }
        if (seat && seat.account_id !== p[1]) { const { id, ...d } = seat; await docOf('staff', id).set({ ...d, account_id: p[1] }); }
      }
      let roles = rolesOf({ roles: Array.isArray(body.roles) ? body.roles : [], role: body.role });
      let group_ids = Array.isArray(body.group_ids) ? body.group_ids.map(String) : [];
      if (seat) {
        const r = seat.role === 'مساعد المربّي' ? 'assistant' : 'mentor';
        if (!roles.includes(r)) roles = rolesOf({ roles: [...roles.filter(x => !(x === 'mentor' && r === 'assistant')), r] });
        if (!group_ids.includes(seat.group_id)) group_ids.push(seat.group_id);
      }
      if (heldMedia(curDoc)) roles = [...roles, 'media'];
      const name = name0 || seat?.name;
      const seatClub = seat ? groupOf(seat.group_id)?.club_id : null;
      await docOf('access', p[1]).set(clean({
        name, email: S(reqDoc?.email || curDoc?.email, 160) || undefined,
        account_name: S(reqDoc?.name || curDoc?.account_name, 120) || undefined,
        role: roles[0], roles,
        club_id: S(body.club_id, 60) || seatClub || undefined, group_ids,
        circle_ids: roles.includes('circle_teacher') && Array.isArray(body.circle_ids) ? body.circle_ids.map(String) : undefined,
        modules: Array.isArray(body.modules) ? body.modules : ['manhal'],
        status: body.status === 'suspended' ? 'suspended' : 'active',
        updated: today()
      }));
      await docOf('access_requests', p[1]).delete().catch(() => {});
      return { ok: true };
    }
    if (p[0] === 'access' && p[1] && p.length === 2 && method === 'DELETE') {
      if (!state.admin) throw new Error('هذه الصفحة للإدارة العامة');
      if (p[1] === state.myId) throw new Error('لا يزيل المدير نفسه؛ يفعل ذلك مدير آخر');
      for (const st of (await rowsOf('staff')).filter(x => x.account_id === p[1])) { const { id, ...d } = st; delete d.account_id; await docOf('staff', id).set(d); }
      await docOf('access', p[1]).delete();
      return { ok: true };
    }
    if (path === '/access_requests' && method === 'GET') {
      if (!state.admin) throw new Error('هذه الصفحة للإدارة العامة');
      // طلب من له صلاحية فعلًا (أو طلبي أنا) لا ينتظر شيئًا
      const [reqs, acc] = await Promise.all([rowsOf('access_requests'), rowsOf('access')]);
      return reqs.filter(r => r.id !== state.myId && !acc.some(a => a.id === r.id));
    }
    if (p[0] === 'access_requests' && p[1] && method === 'DELETE') {
      if (!state.admin) throw new Error('هذه الصفحة للإدارة العامة');
      await docOf('access_requests', p[1]).delete();
      return { ok: true };
    }

    /* بريد معلّم الحلقة: إن كان له حساب أُسندت إليه الحلقة، وإلّا أُضيف بريده مسبقًا فيدخل إلى حلقته مباشرة */
    if (p[0] === 'circles' && p[2] === 'mail' && method === 'POST') {
      if (!state.admin) throw new Error('هذه الصفحة للإدارة العامة');
      const c = await oneOf('circles', p[1]), rpc = window.MurtaqaCloud?.rpcOrg; if (!c || !rpc) throw new Error('السجلّ غير موجود');
      const m = S(c.email, 160)?.toLowerCase() || '', is = (x) => String(x.email || '').toLowerCase() === m, mine = (v) => (v.data?.circle_ids || []).includes(c.id);
      const [acc, reqs, info] = await Promise.all([rowsOf('access'), rowsOf('access_requests'), rpc('murtaqa_org_info')]), inv = info?.invites || [];
      const a = m && acc.find(is), r = m && !a && reqs.find(is), had = m && inv.find(is); let how = 'none';
      if (a?.status === 'suspended') throw new Error(`هذا البريد لحساب موقوف (${a.name}). نشّطه أوّلًا من «الصلاحيات».`);
      if (!a && !r && had && !mine(had)) throw new Error('لهذا البريد دعوة سابقة لم يدخل بها صاحبها بعد. فإذا دخل فأسند إليه الحلقة من «الصلاحيات».');
      const old = S(c.email_old, 160)?.toLowerCase(); for (const v of inv) if (old && mine(v) && !is(v) && String(v.email).toLowerCase() === old) await rpc('murtaqa_uninvite', { mail: v.email });   // بريد سابق صُحّح
      if (a || r) { const o = a || r, roles = a ? rolesOf(a) : [];
        await routeApi('PUT', '/access/' + o.id, {}, { name: a ? a.name : r.name || c.teacher, roles: [...new Set([...roles, 'circle_teacher'])], club_id: a?.club_id || c.club_id, group_ids: a?.group_ids || [],
          circle_ids: [...new Set([...(a && roles.includes('circle_teacher') ? a.circle_ids || [] : []), c.id])], modules: [...new Set([...(a?.modules || []), 'zad'])], status: 'active' }); how = 'account'; }
      else if (m) { await rpc('murtaqa_invite', { mail: m, roles: ['circle_teacher'], club: c.club_id || null, circle: c.id, mods: ['zad'] }); how = 'invite'; }
      const { id, email_old, ...d } = c; if (m || email_old) await docOf('circles', id).set(clean({ ...d, mail: m ? 'ok' : undefined }));
      return { ok: true, how, name: a?.name || c.teacher || '' };
    }

    /* --- الكيانات العامّة --- */
    if (ENT[p[0]]) {
      const name = p[0];
      const mod = ENT[name].module;
      if (mod && !okModule(mod)) throw new Error('هذا المشروع خارج نطاقك');
      const clubScoped = entFields(name).some(f => f.k === 'club_id');
      if (p.length === 1 && method === 'GET') {
        let rows = await rowsOf(name);
        if (name === 'circles') rows = rows.filter(zadOk);
        else if (name === 'students') { const vis = new Set((await zadCircles()).map(c => c.id)); rows = rows.filter(r => seesAll() || vis.has(r.circle_id)); }
        else if (clubScoped && !ENT[name].shared && !seesAll()) rows = rows.filter(r => okClub(r.club_id));
        else if (mod === 'nour' && !seesAll()) { const vis = new Set((await rowsOf('centers')).filter(c => okClub(c.club_id)).map(c => c.id)); rows = rows.filter(r => vis.has(r.center_id)); }
        for (const k in q) if (q[k]) rows = rows.filter(r => String(r[k] || '') === q[k]);
        const key = entFields(name)[0]?.k || 'id';
        return rows.sort((a, b) => String(a[key] || '').localeCompare(String(b[key] || ''), 'ar', { numeric: true }));
      }
      if (p.length === 1 && method === 'POST') {
        if (mod === 'zad') await zadGate(name, null, body); else needWriteIn(!clubScoped || okClub(S(body.club_id, 60)));
        const first = entFields(name)[0];
        if (first?.req && !S(body[first.k])) throw new Error(first.t + ' مطلوب');
        if (name === 'missions' && body.status !== MISSION_DONE) fixDue(body.due);   // وما أُنجز يُسجَّل بتاريخه
        const doc = entCheck(name, entSanitize(name, body)); await entLogic(name, doc, null, body); await phoneGate(name, doc, null);
        const nid = uid(); await docOf(name, nid).set(clean(doc));
        return { ok: true, id: nid };
      }
      if (p.length === 2 && method === 'PUT') {
        const cur = await oneOf(name, p[1]); if (!cur) throw new Error('السجلّ غير موجود');
        if (mod === 'zad') await zadGate(name, cur, body); else needWriteIn(!clubScoped || (okClub(cur.club_id) && (body.club_id === undefined || okClub(S(body.club_id, 60)))));
        const doc = entCheck(name, entSanitize(name, body, cur)); await entLogic(name, doc, cur, body); await phoneGate(name, doc, cur);
        await docOf(name, p[1]).set(clean(doc));
        return { ok: true };
      }
      if (p.length === 2 && method === 'DELETE') {
        const cur = await oneOf(name, p[1]);
        if (mod === 'zad') {
          await zadGate(name, cur, null);
          const ss = await rowsOf('circle_sessions');
          if (name === 'circles' && ((await rowsOf('students')).some(x => x.circle_id === p[1]) || ss.some(x => x.circle_id === p[1])))
            throw new Error('في الحلقة طلبة أو جلسات، فلا تُحذف. غيّر حالتها إلى «متوقّفة»، أو انقل طلبتها أوّلًا');
          if (name === 'students' && (cur?.past?.length || ss.some(x => x.rows?.[p[1]]?.state))) throw new Error('له سجلّ تسميع، فلا يُحذف. غيّر حالته إلى «منقطع» ويبقى سجلّه');
        } else needWriteIn(!clubScoped || (cur && okClub(cur.club_id)));
        if (mod === 'nour') {
          const ms = await rowsOf('nour_meets');
          if (name === 'centers' && (ms.some(x => x.center_id === p[1]) || (await rowsOf('campers')).some(x => x.center_id === p[1]))) throw new Error('في المركز متربّون أو أيّام مسجّلة، فلا يُحذف. اجعل له تاريخ نهاية، ويبقى سجلّه');
          if (name === 'campers' && (ms.some(x => x.rows?.[p[1]]?.state) || await oneOf('nour_marks', p[1]))) throw new Error('له حضور أو صورة مسجّلة، فلا يُحذف. غيّر حالته إلى «منقطع» ويبقى سجلّه');
        }
        if (name === 'sab_places' && (await rowsOf('sab_visits')).some(x => x.place_id === p[1])) throw new Error('لهذا المكان زيارات مسجّلة، فلا يُحذف. اجعل الاتّفاق «توقّفت الزيارة»، ويبقى سجلّه');
        await docOf(name, p[1]).delete(); return { ok: true };
      }
    }

    /* --- وثائق الصفوف (تسميع الزاد، حضور المدرسة) --- */
    if (ROWDOC[p[0]]) {
      const name = p[0], cfg = ROWDOC[name];
      if (cfg.module && !okModule(cfg.module)) throw new Error('هذا المشروع خارج نطاقك');
      if (p.length === 1 && method === 'GET') {
        let rows = await rowsOf(name);
        // مجموعة «lessons» تحمل لقاءات المدرسة وموادّ المكتبة معًا؛ مادّة المكتبة لها «module»
        if (name === 'lessons') rows = rows.filter(isMeeting);
        else { const vis = new Set((await zadCircles()).map(c => c.id)); rows = rows.filter(r => seesAll() || vis.has(r.circle_id)); }
        for (const k in q) if (q[k]) rows = rows.filter(r => String(r[k] || '') === q[k]);
        return rows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      }
      if (p.length === 1 && method === 'POST') {
        needWrite();
        if (!isDate(body.date)) throw new Error('التاريخ مطلوب');
        if (name === 'lessons') fixPlan(body.date, null, 'تاريخ اللقاء');
        if (name === 'circle_sessions') {
          fixDone(body.date, 'الجلسة');
          const c = await oneOf('circles', S(body.circle_id, 60)); if (!c) throw new Error('اختر الحلقة');
          if (!zadWrite(c)) throw new Error('هذه الحلقة خارج نطاقك');
          liveCircle(c);
          const same = (await rowsOf(name)).find(x => x.circle_id === c.id && x.date === body.date);   // جلسة اليوم نفسه تُفتح ولا تُكرَّر
          if (same) return { ok: true, id: same.id, existed: true };
        }
        if (name === 'lessons') {   // لقاء المدرسة نفسه في اليوم نفسه يُفتح ولا يُكرَّر
          const t = (x) => [nmKey(x.title), S(x.cohort)].join('|'), same = S(body.title) && (await rowsOf(name)).find(x => isMeeting(x) && x.date === body.date && t(x) === t(body));
          if (same) return { ok: true, id: same.id, existed: true };
        }
        const id = uid();
        const doc = { date: body.date, rows: {}, recorder: state.user.full_name };
        for (const k of ['title', 'track', 'presenter', 'reading', 'listening', 'notes', 'circle_id', 'cohort'])
          if (body[k] !== undefined) doc[k] = S(body[k], 500);
        if (name === 'lessons') { doc.club_id = seesAll() ? SCHOOL : state.user?.club_id || sc().clubs[0] || SCHOOL; doc.by_id = state.myId || null; }
        await docOf(name, id).set(clean(doc));
        if (name === 'circle_sessions') await unSkip(doc.circle_id, doc.date);
        return { ok: true, id };
      }
      if (p.length === 2 && method === 'GET') {
        const d = await oneOf(name, p[1]); if (!d) throw new Error('السجلّ غير موجود');
        if (d.circle_id && !zadOk(await oneOf('circles', d.circle_id))) throw new Error('هذه الحلقة خارج نطاقك');
        let people = await rowsOf(cfg.people);
        if (cfg.parent && d[cfg.parent]) people = people.filter(x => x[cfg.parent] === d[cfg.parent]);
        const has = (x) => !!d.rows?.[x.id]?.state;   // من سُجّل له شيء يبقى في الكشف ولو انقطع بعدها أو تغيّر فوجه
        if (name === 'lessons') people = people.filter(x => okClub(x.club_id) && (!d.cohort || !x.cohort || x.cohort === d.cohort || has(x)));
        people = people.filter(x => x.status !== 'منقطع' || (name === 'lessons' && has(x)))
          .sort((a, b) => String(a.full_name || a.name).localeCompare(String(b.full_name || b.name), 'ar', { numeric: true }));
        return { doc: d, may_edit: name !== 'lessons' || myLesson(d), rows: people.map(x => ({ person_id: x.id, name: x.full_name || x.name, club_id: x.club_id || null, ...(d.rows?.[x.id] || {}) })) };
      }
      if (p.length === 2 && method === 'PUT') {
        needWrite();
        const cur = await oneOf(name, p[1]); if (!cur) throw new Error('السجلّ غير موجود');
        if (cur.circle_id && !zadWrite(await oneOf('circles', cur.circle_id))) throw new Error('هذه الحلقة خارج نطاقك');
        const rows = { ...(cur.rows || {}) }, school = name === 'lessons', mineP = school ? new Set((await rowsOf('trainees')).filter(x => okClub(x.club_id)).map(x => x.id)) : null;
        for (const r of (body.rows || [])) {
          if (!r.person_id || (school && !mineP.has(r.person_id))) continue;
          // من لم يُؤشَّر لا يُكتب غائبًا: يبقى بلا تسجيل
          if (school && !r.state) { delete rows[r.person_id]; continue; }
          rows[r.person_id] = clean({
            state: ['حاضر', 'متأخر', 'غائب بعذر', 'غائب'].includes(r.state) ? r.state : 'غائب',
            from: S(r.from, 80), to: S(r.to, 80), review: S(r.review, 120),
            grade: S(r.grade, 40), exam: S(r.exam, 40), book: B(r.book), audio: B(r.audio), note: S(r.note, 300)
          });
        }
        const next = { ...cur, rows }; delete next.id;
        if (!school || myLesson(cur)) for (const k of ['title', 'track', 'presenter', 'reading', 'listening', 'notes', ...(school ? ['cohort'] : [])])
          if (Object.prototype.hasOwnProperty.call(body, k)) next[k] = S(body[k], 500);
        if (school && myLesson(cur) && body.date !== undefined) {
          if (!S(body.date)) throw new Error('التاريخ مطلوب');
          next.date = fixPlan(body.date, cur.date, 'تاريخ اللقاء');
          if (next.date !== cur.date && next.date > today() && Object.values(rows).some(r => r.state)) throw new Error('سُجّل حضور هذا اللقاء، فلا يُنقل إلى يوم لم يأتِ.');
        }
        await docOf(name, p[1]).set(clean(next));
        return { ok: true };
      }
      if (p.length === 2 && method === 'DELETE') {
        needWrite();
        if (name === 'circle_sessions' && !seesAll()) { const cur = await oneOf(name, p[1]); if (!zadWrite(await oneOf('circles', cur?.circle_id))) throw new Error('هذه الحلقة خارج نطاقك'); }
        if (name === 'lessons' && !seesAll()) {
          const cur = await oneOf(name, p[1]); if (!cur) throw new Error('السجلّ غير موجود');
          if (!isMeeting(cur) || !myLesson(cur)) throw new Error('هذا اللقاء أنشأه غير ناديك، فلا يُحذف من هنا');
          const others = (await rowsOf('trainees')).some(x => !okClub(x.club_id) && cur.rows?.[x.id]?.state);
          if (others) throw new Error('سجّل فيه نادٍ آخر حضور متكوّنيه، فلا تحذفه إلا الإدارة أو المتابع المركزي');
        }
        await docOf(name, p[1]).delete(); return { ok: true };
      }
    }

    /* --- الإعدادات --- */
    if (path === '/config/ward' && method === 'GET') {
      const d = await db.doc('config/ward').get();
      const x = d.exists ? d.data() : {};
      // أسماء تغيّرت («الدعوة الفردية» ← «الكلمة الطيبة»، «قبلة للوالدين» ← «أثر البر»)؛ المفتاح باقٍ فتبقى التسجيلات السابقة مرتبطة بالبند
      const RENAMED = { dawah: ['الدعوة الفردية', 'الكلمة الطيبة'], birr_walidayn: ['قبلة للوالدين', 'أثر البر'] };
      const rn = (it) => RENAMED[it.key] && it.label === RENAMED[it.key][0] ? { ...it, label: RENAMED[it.key][1] } : it;
      return { items: Array.isArray(x.items) && x.items.length ? x.items.map(rn) : WARD_DEFAULT,
        scale: Array.isArray(x.scale) && x.scale.length >= 2 ? x.scale : SCALE_DEFAULT, hijri: hjAdj(x.hijri), off: cleanOff(x.off), live: cleanLive(x.live), ramx: cleanRamx(x.ramx) || {} };
    }
    if (path === '/config/ward' && method === 'PUT') {
      needWrite();
      if (!state.admin) throw new Error('الإعدادات للإدارة العامة');
      const d = await db.doc('config/ward').get();
      const x = d.exists ? d.data() : {};
      const items = Array.isArray(body.items) ? body.items.map(it => clean({ key: S(it.key, 40), label: S(it.label, 80),
        levels: Array.isArray(it.levels) ? it.levels : undefined, mode: WARD_MODES.includes(it.mode) ? it.mode : 'daily' })).filter(it => it.key && it.label)
        : (x.items || WARD_DEFAULT);
      const scale = Array.isArray(body.scale) ? body.scale.map(v => S(v, 30)).filter(Boolean) : (x.scale || SCALE_DEFAULT);
      if (scale.length < 2) throw new Error('درجتان على الأقلّ في التقدير');
      if (Array.isArray(body.scale) && new Set(scale.map(v => nmKey(v) || v)).size < scale.length) throw new Error('في درجات التقدير درجة مكرّرة.');
      if (!items.length) throw new Error('بند واحد على الأقلّ في وِرد المحاسبة');
      if (Array.isArray(body.items)) for (const it of items) fixTitle(it.label, (x.items || WARD_DEFAULT).find(o => o.key === it.key)?.label, 'اسم البند');
      const twice = items.find((a, i) => items.some((b, j) => j < i && nmKey(b.label) === nmKey(a.label)));
      if (Array.isArray(body.items) && twice) throw new Error(`البند «${twice.label}» مكرّر.`);
      await db.doc('config/ward').set(clean({ items, scale, hijri: hjAdj(body.hijri ?? x.hijri) || undefined, off: cleanOff(body.off ?? x.off), live: body.live || x.live ? cleanLive(body.live ?? x.live) : undefined, ramx: cleanRamx(body.ramx ?? x.ramx) }));
      return { ok: true };
    }

    /* --- النوادي --- */
    if (path === '/clubs' && method === 'GET') {
      const { members, groups } = await enrich();
      return state.clubs.map(c => {
        const gs = groups.filter(g => g.club_id === c.id);
        const t = gs.reduce((a, g) => ({ marks: a.marks + g.marks, presents: a.presents + g.presents,
          sessions: a.sessions + g.sessions_count }), { marks: 0, presents: 0, sessions: 0 });
        const on = gs.filter(g => g.status !== 'متوقف');
        return { ...c, groups_count: on.length, groups_off: gs.length - on.length, sessions_count: t.sessions, marks: t.marks, presents: t.presents,
          members_count: members.filter(m => m.status === 'نشط' && on.some(g => g.id === m.group_id)).length };
      }).filter(c => okClub(c.id));   // بترتيب state.clubs: المتوقّفة آخرًا
    }
    if (path === '/clubs' && method === 'POST') {
      needWriteIn(canEditClubs());
      if (!S(body.name)) throw new Error('اسم النادي مطلوب');
      await oneName('clubs', body.name, clubKey, null, 'يوجد نادٍ بهذا الاسم.');
      await docOf('clubs', uid()).set(clean({ name: fixTitle(body.name, null, 'اسم النادي'), commune: S(body.commune, 120), notes: S(body.notes, 2000) }));
      return { ok: true };
    }
    if (p[0] === 'clubs' && p[1] && p.length === 2 && method === 'PUT') {
      needWriteIn(canEditClubs());
      const cur = await oneOf('clubs', p[1]); if (!cur) throw new Error('النادي غير موجود');
      if (S(body.name) && clubKey(body.name) !== clubKey(cur.name)) await oneName('clubs', body.name, clubKey, p[1], 'يوجد نادٍ بهذا الاسم.');
      await docOf('clubs', p[1]).set(clean({ name: fixTitle(body.name, cur.name, 'اسم النادي') || cur.name, commune: S(body.commune, 120), notes: S(body.notes, 2000),
        status: cur.status, stopped: cur.stopped }));
      return { ok: true };
    }
    // إيقاف النادي أو إعادته: لا يمسّ سجلًّا ولا حسابًا
    if (p[0] === 'clubs' && p[1] && p[2] === 'status' && method === 'POST') {
      needWriteIn(state.admin);
      const cur = await oneOf('clubs', p[1]); if (!cur) throw new Error('النادي غير موجود');
      const { id, ...d } = cur; delete d.status; delete d.stopped;
      await docOf('clubs', p[1]).set(clean(body.off ? { ...d, status: 'متوقف', stopped: today() } : d));
      return { ok: true };
    }
    if (p[0] === 'clubs' && p[1] && p[2] === 'usage' && method === 'GET') {
      needWriteIn(state.admin);
      return clubUsage(p[1]);
    }
    if (p[0] === 'clubs' && p[1] && p.length === 2 && method === 'DELETE') {
      needWriteIn(state.admin);
      const u = await clubUsage(p[1]);
      if (u.blocked) throw new Error('لا يُحذف نادٍ فيه أشخاص أو سجلّات؛ أوقفه بدل حذفه');
      for (const gid of u.group_ids) await dropGroup(gid);
      await docOf('office_cfg', p[1]).delete().catch(() => {});
      await docOf('clubs', p[1]).delete();
      return { ok: true };
    }

    /* --- الأفواج --- */
    if (path === '/groups' && method === 'GET') {
      const { groups } = await enrich();
      const staff = await rowsOf('staff');
      let rows = groups.map(g => ({ ...g, staff: staff.filter(s => s.group_id === g.id) })).filter(g => okGroup(g.id));
      if (q.club_id) rows = rows.filter(g => g.club_id === q.club_id);
      return rows;
    }
    if (path === '/groups' && method === 'POST') {
      if (!S(body.name) || !body.club_id) throw new Error('اسم الفوج والنادي مطلوبان');
      needGroupOpener(String(body.club_id));
      if (!state.clubs.some(c => c.id === String(body.club_id))) throw new Error('النادي غير موجود');
      if (!['بنيان', 'رواسي', 'رسوخ'].includes(body.level)) throw new Error('المستوى مطلوب');
      await oneName('groups', body.name, groupKey, null, 'في هذا النادي فوج بهذا الاسم.', g => g.club_id === String(body.club_id));
      await docOf('groups', uid()).set(clean({
        name: fixTitle(body.name, null, 'اسم الفوج'), club_id: String(body.club_id), level: body.level,
        gender: body.gender === 'إناث' ? 'إناث' : 'ذكور', meeting_day: askDay(body.meeting_day),
        meeting_time: fixTime(body.meeting_time), place: S(body.place, 160), status: 'نشط', notes: S(body.notes, 2000)
      }));
      return { ok: true };
    }
    if (p[0] === 'groups' && p[1] && p.length === 2 && method === 'GET') {
      const g = await oneOf('groups', p[1]); if (!g) throw new Error('الفوج غير موجود');
      if (!okGroup(p[1])) throw new Error('هذا الفوج خارج نطاقك');
      const members = (await rowsOf('members')).filter(m => m.group_id === p[1])
        .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
      const sessions = (await rowsOf('sessions')).filter(s => s.group_id === p[1])
        .sort((a, b) => String(b.date).localeCompare(String(a.date)));
      // بريد المربّي لمن يدير الفوج وحده؛ ومن له حساب ولم يُكتب بريده يُؤخذ من حسابه
      const acc = canManageGroup(p[1]) ? await rowsOf('access') : [];
      const staff = (await rowsOf('staff')).filter(s => s.group_id === p[1])
        .map(s => { if (canStaff(s)) return s.email || !s.account_id ? s : { ...s, email: acc.find(a => a.id === s.account_id)?.email }; const { email, invited, ...r } = s; return r; });
      const t = tally(sessions);
      const coverage = state.axes.map(a => ({ name: a.name,
        count: sessions.filter(s => s.axis_1 === a.name || s.axis_2 === a.name).length }));
      return { group: { ...g, club_name: clubName(g.club_id) }, members, sessions, staff, coverage,
        stats: { marks: t.marks, presents: t.presents, members: members.filter(m => m.status === 'نشط').length } };
    }
    if (p[0] === 'groups' && p[1] && p.length === 2 && method === 'PUT') {
      const cur = await oneOf('groups', p[1]); if (!cur) throw new Error('الفوج غير موجود');
      const moveTo = body.club_id ? String(body.club_id) : cur.club_id;
      if (moveTo !== cur.club_id) { needGroupOpener(cur.club_id); needGroupOpener(moveTo); }
      else if (!canManageGroup(p[1])) {
        // المربّي في فوجه: موعد اللقاء ومكانه وحدهما؛ وسائر بيانات الفوج لصفات النادي فما فوقها
        needWriteIn(okGroup(p[1]) && has('mentor') && !assistantOnly());
        await docOf('groups', p[1]).set(clean({ ...cur, id: undefined, club_name: undefined,
          meeting_day: askDay(body.meeting_day, cur.meeting_day), meeting_time: fixTime(body.meeting_time, cur.meeting_time), place: S(body.place, 160) }));
        return { ok: true, limited: true };
      }
      if ((S(body.name) && groupKey(body.name) !== groupKey(cur.name)) || moveTo !== cur.club_id)
        await oneName('groups', S(body.name) || cur.name, groupKey, p[1], 'في هذا النادي فوج بهذا الاسم.', g => g.club_id === moveTo);
      await docOf('groups', p[1]).set(clean({
        name: fixTitle(body.name, cur.name, 'اسم الفوج') || cur.name, club_id: moveTo,
        level: ['بنيان', 'رواسي', 'رسوخ'].includes(body.level) ? body.level : cur.level,
        gender: body.gender === 'إناث' ? 'إناث' : 'ذكور', meeting_day: askDay(body.meeting_day, cur.meeting_day),
        meeting_time: fixTime(body.meeting_time, cur.meeting_time), place: S(body.place, 160),
        status: body.status === 'متوقف' ? 'متوقف' : 'نشط', notes: S(body.notes, 2000), ram: cur.ram
      }));
      return { ok: true };
    }
    // مواعيد الفوج في رمضان: لمن يضبط موعده المعتاد
    if (p[0] === 'groups' && p[1] && p[2] === 'ram' && method === 'PUT') {
      const cur = await oneOf('groups', p[1]); if (!cur) throw new Error('الفوج غير موجود');
      needWriteIn(ramMay(p[1])); needLive(p[1]);
      const dates = [...new Set((body.dates || []).filter(isDate))].sort(), R = dates[0] && ramOf(dates[0]);
      if (!R || dates.some(d => d < R.from || d > R.to)) throw new Error('المواعيد كلّها في رمضان: راجع التواريخ');
      if (dates.length < 2 || dates.length > 3) throw new Error('حصّتان أو ثلاث، كلّ واحدة في يومها');
      const slot = RAM_SLOTS.includes(body.slot) ? body.slot : ramSlot(cur);
      await docOf('groups', p[1]).set(clean({ ...cur, id: undefined, club_name: undefined, ram: clean({ y: R.y, dates, slot, time: fixTime(body.time) || undefined }) }));
      return { ok: true };
    }
    if (p[0] === 'groups' && p[1] && p.length === 2 && method === 'DELETE') {
      needWriteIn(state.admin);
      if ((await groupUsage(p[1])).blocked) throw new Error('لا يُحذف فوج فيه متربّون أو سجلّات أو أصحاب صلاحيات؛ اجعل حالته «متوقف»');
      await dropGroup(p[1]);
      return { ok: true };
    }
    if (p[0] === 'groups' && p[1] && p[2] === 'usage' && method === 'GET') {
      needWriteIn(state.admin);
      return groupUsage(p[1]);
    }

    /* --- الطاقم (المربّون) --- */
    if (path === '/staff' && method === 'POST') {
      const aide = canAddAide(String(body.group_id)); if (aide) body = { ...body, role: AIDE }; needWriteIn(aide || canManageGroup(String(body.group_id)));
      if (!S(body.name)) throw new Error('اسم المربّي مطلوب');
      await oneName('staff', body.name, nmKey, null, 'هذا المربّي مسجّل في الفوج من قبل.', s => s.group_id === String(body.group_id));
      const see = aide || canSeeStaffPrivate(String(body.group_id));
      const id = uid(), email = see ? await seatMail(body.email) : null;
      await docOf('staff', id).set(clean({ name: fixName(body.name, null, 'اسم المربّي'), phone: see ? fixPhone(body.phone) : undefined, email: email || undefined,
        role: body.role === 'مساعد المربّي' ? 'مساعد المربّي' : 'مربٍّ', group_id: String(body.group_id) }));
      return { ok: true, id, email };
    }
    // تعديل بطاقة المربّي؛ والصفة لا تتغيّر بعد ربط الحساب لأنّ صلاحيته بُنيت عليها
    if (p[0] === 'staff' && p[1] && method === 'PUT') {
      const st = await oneOf('staff', p[1]); needWriteIn(st && canStaff(st)); const aide = canAddAide(st.group_id); if (aide) { const { invited, ...b } = body; body = { ...b, role: AIDE }; }
      if (!S(body.name)) throw new Error('اسم المربّي مطلوب');
      if (nmKey(body.name) !== nmKey(st.name)) await oneName('staff', body.name, nmKey, st.id, 'هذا المربّي مسجّل في الفوج من قبل.', s => s.group_id === st.group_id);
      const see = aide || canSeeStaffPrivate(st.group_id);
      const { id, ...d } = st, email = see ? await seatMail(body.email, id) : st.email;
      const role = st.account_id ? st.role : body.role === 'مساعد المربّي' ? 'مساعد المربّي' : 'مربٍّ';
      const next = { ...d, name: fixName(body.name, st.name, 'اسم المربّي'), phone: see ? fixPhone(body.phone, st.phone) || undefined : st.phone, email: email || undefined, role };
      if (body.invited !== undefined) next.invited = S(body.invited, 160) || undefined;
      await docOf('staff', id).set(clean(next));
      return { ok: true, id, email };
    }
    if (p[0] === 'staff' && p[1] && method === 'DELETE') {
      const st = await oneOf('staff', p[1]); needWriteIn(st && canStaff(st));
      await docOf('staff', p[1]).delete(); return { ok: true };
    }

    /* --- المتربّين --- */
    // استمارات النزول: يملؤها كلّ من له حساب؛ ويراها صاحبها، ومن يتولّى الفوج أو ناديه، والمتابع المركزي
    if (path === '/visits' || p[0] === 'visits') {
      const mine = (v) => !!state.myId && v.by_id === state.myId;
      const sees = (v) => seesAll() || mine(v) || okClubLead(v.club_id) || (v.group_id && okGroup(v.group_id)) || (v.circle_id && (sc().circles.includes(v.circle_id) || quranOf(v.club_id)));
      const cs = await rowsOf('circles').catch(() => []);
      const cleanAny = (b) => b.circle_id !== undefined ? circleVisitClean(b) : visitClean(b, state.groups);
      const canEdit = (v) => !state.suspended && (state.admin || mine(v));
      const deco = (v) => ({ ...v, group_name: (v.circle_id ? cs.find(c => c.id === v.circle_id) : groupOf(v.group_id))?.name || '—', club_name: clubName(v.club_id), mine: mine(v), editable: canEdit(v) });
      if (path === '/visits' && method === 'GET') {
        let rows = (await rowsOf('visits')).filter(sees);
        if (q.group_id) rows = rows.filter(v => v.group_id === q.group_id);
        if (q.circle_id) rows = rows.filter(v => v.circle_id === q.circle_id);
        return rows.map(deco).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      }
      if (path === '/visits' && method === 'POST') {
        if (state.suspended || !state.user) throw new Error('هذا خارج نطاق صلاحيتك');
        const id = uid();
        await docOf('visits', id).set(clean({ ...await cleanAny(body), by_id: state.myId || undefined, by_name: state.user.full_name, at: today() }));
        return { ok: true, id };
      }
      const cur = p[1] ? await oneOf('visits', p[1]) : null;
      if (!cur || !sees(cur)) throw new Error('الاستمارة غير موجودة');
      if (method === 'GET') return deco(cur);
      if (!canEdit(cur)) throw new Error('يعدّل الاستمارة صاحبها أو الإدارة العامة');
      if (method === 'PUT') {
        await docOf('visits', p[1]).set(clean({ ...await cleanAny({ ...body, circle_id: cur.circle_id ? body.circle_id || cur.circle_id : undefined }), by_id: cur.by_id, by_name: cur.by_name, at: cur.at, edited: today() }));
        return { ok: true };
      }
      if (method === 'DELETE') { await docOf('visits', p[1]).delete(); return { ok: true }; }
    }

    if (path === '/members' && method === 'GET') {
      let rows = (await rowsOf('members')).filter(m => okGroup(m.group_id));
      if (q.group_id) rows = rows.filter(m => m.group_id === q.group_id);
      return rows.map(m => {
        const g = groupOf(m.group_id);
        return { ...m, group_name: g?.name || null, level: g?.level || null,
          club_id: g?.club_id || null, club_name: g ? clubName(g.club_id) : null };
      }).sort((a, b) => String(a.club_name + a.group_name + a.full_name)
        .localeCompare(String(b.club_name + b.group_name + b.full_name), 'ar', { numeric: true }));
    }
    /* متربّون اقترحهم المساعد: لا يدخلون كشفًا ولا عددًا حتّى يوافق مربّي الفوج أو رئيس النادي أو نائبه */
    if (path === '/joins' && method === 'GET') return (await rowsOf('joins')).filter(x => okGroup(x.group_id)).map(x => ({ ...x, mine: !!state.myId && x.by_id === state.myId, may: canPassMember(x.group_id) })).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    if (p[0] === 'joins' && p[1]) {
      const cur = await oneOf('joins', p[1]); if (!cur) throw new Error('سبق أن نُظر في هذا الاسم. حدّث الصفحة.');
      if (method === 'DELETE') { needWriteIn(canPassMember(cur.group_id) || (!!state.myId && cur.by_id === state.myId)); await docOf('joins', p[1]).delete(); return { ok: true }; }
      needWriteIn(canPassMember(cur.group_id)); const { id, by, by_id, at, no, club_id, ...d } = cur;
      if (p[2] === 'no' && method === 'POST') { await docOf('joins', id).set(clean({ ...cur, id: undefined, no: clean({ by: state.user.full_name, at: today(), note: S(body.note, 300) }) })); return { ok: true }; }
      if (p[2] === 'ok' && method === 'POST') {
        needLive(cur.group_id); const all = await rowsOf('members');
        if (!body.same_ok) { const x = all.find(m => m.group_id === cur.group_id && personKey(m.full_name) === personKey(cur.full_name));
          if (x) throw Object.assign(new Error('في هذا الفوج متربٍّ بهذا الاسم.'), { code: 'same_name', off: x.status !== 'نشط' ? x.status : '' }); }
        await docOf('members', id).set(clean({ ...d, code: await newCode(all), status: 'نشط' })); await docOf('joins', id).delete(); return { ok: true, id };
      }
    }
    if (path === '/members' && method === 'POST') {
      const offer = canOfferMember(String(body.group_id)); needWriteIn(offer || canAddMember(String(body.group_id)));
      if (!S(body.full_name)) throw new Error('اسم المتربّي مطلوب');
      if (!body.group_id) throw new Error('الفوج مطلوب');
      needLive(String(body.group_id));
      if (!body.same_ok) { const x = (await rowsOf('members')).find(m => m.group_id === String(body.group_id) && personKey(m.full_name) === personKey(body.full_name));
        if (x) throw Object.assign(new Error('في هذا الفوج متربٍّ بهذا الاسم.'), { code: 'same_name', off: x.status !== 'نشط' ? x.status : '' }); }
      const mid = uid();
      if (offer) { const gid = String(body.group_id);
        if ((await rowsOf('joins')).some(x => x.group_id === gid && !x.no && personKey(x.full_name) === personKey(body.full_name))) throw new Error('هذا الاسم أُرسل من قبل، وهو ينتظر الموافقة.');
        const { code, status, ...d } = await newMember(body); await docOf('joins', mid).set(clean({ ...d, club_id: groupOf(gid)?.club_id || undefined, by: state.user.full_name, by_id: state.myId, at: today() }));
        return { ok: true, id: mid, wait: true }; }
      await docOf('members', mid).set(await newMember(body));
      return { ok: true, id: mid };
    }
    if (p[0] === 'members' && p[1] && p.length === 2 && method === 'PUT') {
      const cur = await oneOf('members', p[1]); if (!cur) throw new Error('المتربّي غير موجود');
      needWriteIn(okGroup(cur.group_id) && !assistantOnly());
      // نقل المتربّي إلى فوجٍ آخر: لمن يدير الفوجين معًا
      if (body.group_id && String(body.group_id) !== cur.group_id) needWriteIn(canManageGroup(cur.group_id) && canManageGroup(String(body.group_id)));
      if (body.group_id && String(body.group_id) !== cur.group_id) needLive(String(body.group_id));
      if (!body.same_ok) { const to = body.group_id ? String(body.group_id) : cur.group_id, nm = S(body.full_name) || cur.full_name;
        if (to !== cur.group_id || personKey(nm) !== personKey(cur.full_name)) {
          const x = (await rowsOf('members')).find(m => m.id !== p[1] && m.group_id === to && personKey(m.full_name) === personKey(nm));
          if (x) throw Object.assign(new Error('في هذا الفوج متربٍّ بهذا الاسم.'), { code: 'same_name', off: '' }); } }
      await docOf('members', p[1]).set(clean({
        ...cur, id: undefined, full_name: fixName(body.full_name, cur.full_name, 'اسم المتربّي') || cur.full_name,
        ...memberPrivate(body, cur, canSeePrivate(cur.group_id)), guardian_name: S(body.guardian_name, 120), school_level: S(body.school_level, 80),
        group_id: body.group_id ? String(body.group_id) : cur.group_id,
        world_stage: ['الخروج من التفاهة', 'الاستقامة الراشدة', 'العطاء والثغرية'].includes(body.world_stage)
          ? body.world_stage : cur.world_stage,
        assignment: S(body.assignment, 160), join_date: fixJoin(body.join_date, cur.join_date, body.birth_date || cur.birth_date),
        status: ['نشط', 'منقطع', 'منتقل'].includes(body.status) ? body.status : cur.status,
        notes: S(body.notes, 2000)
      }));
      return { ok: true };
    }
    if (p[0] === 'members' && p[1] && p.length === 2 && method === 'DELETE') {
      const cur0 = await oneOf('members', p[1]);
      needWriteIn(cur0 && canManageGroup(cur0.group_id));
      if ((await memberUsage(p[1])).blocked) throw new Error('لا يُحذف متربٍّ له حضور أو متابعات مسجَّلة؛ اجعل حالته «منقطع» أو «منتقل»');
      await docOf('members', p[1]).delete(); return { ok: true };
    }
    if (p[0] === 'members' && p[1] && p[2] === 'usage' && method === 'GET') {
      const cur0 = await oneOf('members', p[1]);
      needWriteIn(cur0 && canManageGroup(cur0.group_id));
      return memberUsage(p[1]);
    }
    if (p[0] === 'members' && p[1] && p.length === 2 && method === 'GET') {
      const m = await oneOf('members', p[1]); if (!m) throw new Error('المتربّي غير موجود');
      if (!okGroup(m.group_id)) throw new Error('هذا خارج نطاقك');
      const g = groupOf(m.group_id);
      const sessions = (await rowsOf('sessions')).filter(s => s.group_id === m.group_id)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const history = sessions.map(s => ({ id: s.id, date: s.date, session_no: s.session_no,
        material_1: s.material_1, material_2: s.material_2, ...(s.rows?.[p[1]] || {}) }));
      const marked = history.filter(h => h.state);
      const presentH = marked.filter(h => PRESENT(h.state));
      const wardH = presentH.filter(wardRec);
      const w = { n: wardH.length };
      for (const item of state.ward) w[item.key] = wardH.reduce((a, h) => a + rowFrac(h, item), 0);
      const wardDetail = wardFor(g?.level).map(it => wardAgg(wardH, it));
      const followups = (await rowsOf('followups')).filter(f => f.member_id === p[1])
        .sort((a, b) => String(b.date).localeCompare(String(a.date)));
      return {
        member: { ...m, group_name: g?.name || null, level: g?.level || null, club_name: g ? clubName(g.club_id) : null },
        history, followups, ward: w, wardDetail,
        stats: { total: marked.length, present: marked.filter(h => h.state === 'حاضر' || h.state === 'متأخر').length }
      };
    }
    if (p[0] === 'members' && p[2] === 'followups' && method === 'POST') {
      needWrite();
      const m = await oneOf('members', p[1]); if (!m || !okGroup(m.group_id)) throw new Error('المتربّي غير موجود في نطاقك');
      if (!S(body.content)) throw new Error('اكتب مضمون المتابعة');
      await docOf('followups', uid()).set(clean({ member_id: p[1], date: fixDone(S(body.date, 10) || today(), 'المتابعة'),
        kind: S(body.kind, 60) || 'لقاء فردي', content: S(body.content, 4000), next_step: S(body.next_step, 1000),
        author: state.user.full_name }));
      return { ok: true };
    }

    /* --- المحاور --- */
    if (path === '/axes' && method === 'GET')
      return axesOr(await rowsOf('axes')).filter(a => a.active !== 0).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    if (path === '/axes' && method === 'POST') {
      needWrite();
      if (!S(body.name)) throw new Error('اسم المحور مطلوب');
      const ax = await rowsOf('axes');
      if (!ax.length) for (const a of axesOr([])) { await docOf('axes', a.id).set({ name: a.name, sort_order: a.sort_order, active: 1 }); ax.push(a); }   // أوّل تعديل على القائمة الأصليّة يحفظها كلّها
      if (ax.some(a => a.active !== 0 && nmKey(a.name) === nmKey(body.name))) throw new Error('هذا المحور موجود في القائمة.');
      await docOf('axes', uid()).set({ name: fixTitle(body.name, null, 'اسم المحور'), sort_order: ax.length + 1, active: 1 });
      return { ok: true };
    }
    if (p[0] === 'axes' && p[1] && method === 'DELETE') { needWrite();
      if (!(await rowsOf('axes')).length) for (const a of axesOr([])) await docOf('axes', a.id).set({ name: a.name, sort_order: a.sort_order, active: 1 });
      await docOf('axes', p[1]).update({ active: 0 }); return { ok: true }; }

    /* --- حصّة لم تنعقد، وسببها --- */
    if (path === '/skips' && method === 'GET') {
      const cs = okModule('zad') ? (await rowsOf('circles')).filter(zadOk).map(c => c.id) : [];
      return (await rowsOf('skips')).filter(x => x.group_id ? okGroup(x.group_id) : cs.includes(x.circle_id)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    }
    if (path === '/skips' && method === 'POST') {
      const cid = S(body.circle_id, 60), gid = cid ? null : S(body.group_id, 60), c = cid ? await oneOf('circles', cid) : groupOf(gid), what = cid ? 'جلسة' : 'حصّة';
      if (!c) throw new Error(cid ? 'اختر الحلقة' : 'اختر الفوج');
      needWriteIn(cid ? zadWrite(c) : okGroup(gid)); if (cid) liveCircle(c); else needLive(gid);
      const date = fixDone(body.date, what === 'حصّة' ? 'الحصّة' : 'الجلسة'), days = daysIn(cid ? c.day : c.meeting_day), reason = S(body.reason, 80);
      if (!reason) throw new Error('اختر السبب أو اكتبه');
      if (date < daysAgo(60)) throw new Error('مضى على هذا التاريخ أكثر من شهرين');
      if (gid && inRam(date) && !meetsOn(c, date)) throw new Error(`${dt(date)} ليس من مواعيد «${c.name}» في رمضان`);
      if (days.length && !(gid && meetsOn(c, date)) && !days.includes(new Date(date + 'T12:00:00').getDay())) throw new Error(`${dayOf(date)} ليس يوم لقاء «${c.name}» (${cid ? c.day : c.meeting_day})`);
      if ((await rowsOf(cid ? 'circle_sessions' : 'sessions')).some(s => skipOf(s, cid || gid) && s.date === date)) throw new Error(`سُجّلت ${what} في هذا اليوم، فهي منعقدة`);
      await docOf('skips', skipId(cid || gid, date)).set(clean({ group_id: gid || undefined, circle_id: cid || undefined, club_id: c.club_id || null, date, reason, by: state.user.full_name, by_id: state.myId || null, at: today() }));
      return { ok: true };
    }
    if (p[0] === 'skips' && p[1] && method === 'DELETE') {
      const x = await oneOf('skips', p[1]); if (!x) return { ok: true };
      needWriteIn(x.circle_id ? zadWrite(await oneOf('circles', x.circle_id)) : okGroup(x.group_id));
      await docOf('skips', p[1]).delete(); return { ok: true };
    }

    /* --- المعايشة --- */
    if (path === '/living' && method === 'GET') return (await rowsOf('living')).filter(x => okGroup(x.group_id)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (path === '/living' && method === 'POST') {
      const g = groupOf(S(body.group_id, 60)); if (!g) throw new Error('اختر الفوج'); needWriteIn(okGroup(g.id)); needLive(g.id);
      const date = fixDone(body.date, 'المعايشة'), kind = LIVE_KINDS.includes(body.kind) ? body.kind : null; if (!kind) throw new Error('اختر كيف كانت المعايشة');
      const ids = new Set((await rowsOf('members')).filter(m => m.group_id === g.id).map(m => m.id)), who = [...new Set(body.who || [])].filter(x => ids.has(x)); if (!who.length) throw new Error('أشّر من كان معك من المتربّين');
      if ((await rowsOf('living')).some(x => x.group_id === g.id && x.date === date && x.kind === kind)) throw new Error('هذه المعايشة مسجَّلة من قبل في اليوم نفسه');
      const id = uid(); await docOf('living', id).set(clean({ group_id: g.id, club_id: g.club_id || null, date, kind, who, note: S(body.note, 300) || undefined, by: state.user.full_name, by_id: state.myId || null })); return { ok: true, id };
    }
    if (p[0] === 'living' && p[1] && method === 'DELETE') { const x = await oneOf('living', p[1]); if (!x) return { ok: true }; needWriteIn(okGroup(x.group_id)); await docOf('living', p[1]).delete(); return { ok: true }; }

    /* --- الحصص --- */
    if (path === '/sessions' && method === 'GET') {
      let rows = (await rowsOf('sessions')).filter(s => okGroup(s.group_id));
      if (q.group_id) rows = rows.filter(s => s.group_id === q.group_id);
      return rows.map(s => {
        const g = groupOf(s.group_id);
        const vals = Object.values(s.rows || {});
        return { ...s, group_name: g?.name || '—', club_name: g ? clubName(g.club_id) : '—', level: g?.level || null,
          marked: vals.length, present: vals.filter(r => r.state === 'حاضر' || r.state === 'متأخر').length };
      }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    }
    if (path === '/sessions' && method === 'POST') {
      needWriteIn(okGroup(String(body.group_id)));
      if (!body.group_id || !body.date) throw new Error('الفوج والتاريخ مطلوبان');
      fixDone(body.date, 'الحصّة'); needLive(String(body.group_id));
      if ((await rowsOf('sessions')).some(s => s.group_id === String(body.group_id) && s.date === body.date))
        throw new Error('توجد حصة مسجَّلة لهذا الفوج في هذا التاريخ');
      const id = uid();
      await docOf('sessions', id).set(clean({
        group_id: String(body.group_id), date: body.date, month_label: monthFor(S(body.month_label, 60), String(body.group_id), body.date, await rowsOf('sessions')),
        session_no: fixNum(body.session_no, null, 1, 60, 'رقم الحصّة'), material_1: null, axis_1: null, material_2: null, axis_2: null,
        guiding_word: null, sermon: null, activity: null, duration_min: null, notes: null,
        rows: {}, recorder: state.user.full_name
      }));
      await unSkip(body.group_id, body.date);
      return { ok: true, id };
    }
    if (p[0] === 'sessions' && p[1] && p.length === 2 && method === 'GET') {
      const s = await oneOf('sessions', p[1]); if (!s) throw new Error('الحصة غير موجودة');
      if (!okGroup(s.group_id)) throw new Error('هذه الحصة خارج نطاقك');
      const g = groupOf(s.group_id);
      // من سُجّل في الحصّة يبقى في كشفها، وإن انقطع بعدها أو انتقل
      const members = (await rowsOf('members')).filter(m => (m.group_id === s.group_id && m.status === 'نشط') || s.rows?.[m.id]?.state || s.impact?.[m.id])
        .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
      return { session: { ...s, group_name: g?.name || '—', club_name: g ? clubName(g.club_id) : '—', level: g?.level || null },
        ...(sessionKind(s.session_no) === 'athar' ? await (async () => {
          const all = await rowsOf('sessions');
          return { materials: monthMaterials(s, all),
            month_talks: monthSessions(s, all).map(x => ({ session_no: x.session_no || null, guiding_word: x.guiding_word || null, sermon: x.sermon || null }))
              .filter(x => x.guiding_word || x.sermon) };
        })() : { materials: [], month_talks: [] }),
        rows: members.map(m => ({ member_id: m.id, full_name: m.full_name, code: m.code, gone: m.status !== 'نشط' ? m.status : m.group_id !== s.group_id ? 'انتقل إلى فوج آخر' : undefined, ...(s.rows?.[m.id] || {}) })) };
    }
    if (p[0] === 'sessions' && p[1] && p.length === 2 && method === 'PUT') {
      const cur0 = await oneOf('sessions', p[1]); if (!cur0) throw new Error('الحصة غير موجودة');
      needWriteIn(okGroup(cur0.group_id));
      const allSes = body.month_label || body.impact || body.impact_set ? await rowsOf('sessions') : [];
      const memIds = body.impact || body.impact_set ? new Set((await rowsOf('members')).filter(m => m.group_id === cur0.group_id || cur0.rows?.[m.id] || cur0.impact?.[m.id]).map(m => m.id)) : null;
      if (body.date && body.date !== cur0.date) {
        fixDone(body.date, 'الحصّة');
        if ((await rowsOf('sessions')).some(x => x.id !== p[1] && x.group_id === cur0.group_id && x.date === body.date)) throw new Error('للفوج حصّة أخرى مسجَّلة في هذا التاريخ');
      }
      // على أحدث نسخة في الخادم: المربّي ومساعده يسجّلان الحصّة نفسها من جهازين، فلا يمحو أحدهما عمل الآخر
      await mutate('sessions', p[1], (cur) => {
      if (!cur) throw new Error('حُذفت هذه الحصة من جهاز آخر');
      const rows = { ...(cur.rows || {}) };
      for (const r of (body.rows || [])) {
        if (!r.member_id) continue;
        if (r.blank && cur.rows?.[r.member_id]?.state) continue;   // لم يؤشّره هذا الجهاز، وسجّله غيره
        const o = { state: ['حاضر', 'متأخر', 'غائب بعذر', 'غائب'].includes(r.state) ? r.state : 'غائب', note: S(r.note, 300) };
        const prev = cur.rows?.[r.member_id] || {};
        if (r.ward && typeof r.ward === 'object') o.ward = cleanWard(r.ward);
        else if (prev.ward) o.ward = prev.ward;
        else for (const item of state.ward) { const v = r[item.key] ?? prev[item.key]; if (v) o[item.key] = 1; }
        rows[r.member_id] = clean(o);
      }
      const has = (k) => Object.prototype.hasOwnProperty.call(body, k);
      const keep = (k, f = (v) => S(v, 400)) => (has(k) ? f(body[k]) : cur[k]);
      return clean({
        ...cur, id: undefined, rows, date: body.date || cur.date,
        month_label: keep('month_label', v => S(v, 60) === cur.month_label ? cur.month_label : monthFor(S(v, 60), cur.group_id, body.date || cur.date, allSes.filter(x => x.id !== p[1]))), session_no: keep('session_no', v => fixNum(v, cur.session_no, 1, 60, 'رقم الحصّة')),
        material_1: keep('material_1', v => S(v, 200)), axis_1: keep('axis_1', v => S(v, 120)),
        material_2: keep('material_2', v => S(v, 200)), axis_2: keep('axis_2', v => S(v, 120)),
        guiding_word: keep('guiding_word', v => S(v, 2000)), sermon: keep('sermon', v => S(v, 2000)),
        activity: keep('activity', v => S(v, 500)), duration_min: keep('duration_min', v => fixNum(v, cur.duration_min, 1, 600, 'مدّة الحصّة بالدقائق')),
        notes: keep('notes', v => S(v, 2000)),
        review_notes: keep('review_notes', v => S(v, 2000)),
        act_type: keep('act_type', v => (ACT_TYPES.includes(v) ? v : null)), act_place: keep('act_place', v => S(v, 200)),
        act_goal: keep('act_goal', v => S(v, 600)),
        impact: has('impact') || has('impact_set') ? (() => {
          const no = has('session_no') ? N(body.session_no) : cur.session_no;
          if (sessionKind(no) !== 'athar') return cur.impact || null;
          const keys = new Set(monthMaterials({ ...cur, id: p[1], session_no: no, month_label: has('month_label') ? S(body.month_label, 60) : cur.month_label }, allSes).map(m => m.key));
          let src = body.impact;
          if (has('impact_set')) { src = JSON.parse(JSON.stringify(cur.impact || {})); for (const [m, o] of Object.entries(body.impact_set || {})) src[m] = { ...(src[m] || {}), ...o }; }
          const v = cleanImpact(src, keys, memIds); return Object.keys(v).length ? v : null;
        })() : cur.impact
      });
      });
      return { ok: true };
    }
    if (p[0] === 'sessions' && p[1] && p.length === 2 && method === 'DELETE') {
      const s0 = await oneOf('sessions', p[1]);
      needWriteIn(s0 && okGroup(s0.group_id) && !assistantOnly());
      await docOf('sessions', p[1]).delete(); return { ok: true };
    }
    if (p[0] === 'sessions' && p[2] === 'scan' && method === 'POST') {
      const s = await oneOf('sessions', p[1]); if (!s) throw new Error('الحصة غير موجودة');
      needWriteIn(okGroup(s.group_id));
      const code = S(body.code, 40)?.toUpperCase();
      const m = (await rowsOf('members')).find(x => x.code === code);
      if (!m) throw new Error('رمز غير معروف');
      if (m.group_id !== s.group_id) throw new Error(`${m.full_name} ليس من هذا الفوج`);
      await mutate('sessions', p[1], (cur) => { if (!cur) throw new Error('حُذفت هذه الحصة من جهاز آخر');
        return clean({ ...cur, id: undefined, rows: { ...(cur.rows || {}), [m.id]: { ...(cur.rows?.[m.id] || {}), state: 'حاضر' } } }); });
      return { ok: true, member: { id: m.id, full_name: m.full_name } };
    }

    /* --- من يحتاج متابعة --- */
    if (path === '/alerts' && method === 'GET') {
      if (!okModule('manhal')) return [];
      const [members, sessions, fus, tasks] = await Promise.all([rowsOf('members'), rowsOf('sessions'), rowsOf('followups'), rowsOf('tasks')]);
      let list = alertsFor(members.filter(m => okGroup(m.group_id) && !clubOff(groupOf(m.group_id)?.club_id)), sessions.filter(s => okGroup(s.group_id)), fus);
      if (q.group_id) list = list.filter(a => a.group_id === q.group_id);
      const open = tasks.filter(t => t.status === TASK_OPEN);
      return list.map(a => {
        const t = open.find(x => x.member_id === a.id);
        return t ? { ...a, task: { id: t.id, assignee_name: t.assignee_name, due: t.due } } : a;
      });
    }

    /* --- مهامّ المتابعة --- */
    if (path === '/tasks/assignees' && method === 'GET') {
      const g = groupOf(q.group_id); if (!g) throw new Error('الفوج غير موجود');
      if (!okGroup(g.id)) throw new Error('هذا الفوج خارج نطاقك');
      const [acc, staff] = await Promise.all([rowsOf('access'), rowsOf('staff')]);
      const out = [];
      const add = (id, name, note) => { if (name && !out.some(x => (id && x.id === id) || x.name === name)) out.push({ id, name, note }); };
      // المربّون أوّلًا، ثمّ متابع النادي، ثمّ رئيسه
      const live = acc.filter(a => a.status !== 'suspended');
      for (const a of live) if (rolesOf(a).includes('mentor') && (a.group_ids || []).includes(g.id)) add(a.id, a.name, 'مربّي الفوج · له حساب');
      for (const a of live) if (rolesOf(a).includes('assistant') && (a.group_ids || []).includes(g.id)) add(a.id, a.name, 'مساعد المربّي · له حساب');
      for (const a of live) if (rolesOf(a).includes('club_followup') && a.club_id === g.club_id) add(a.id, a.name, 'متابع النادي · له حساب');
      for (const a of live) if (rolesOf(a).includes('club_manager') && a.club_id === g.club_id) add(a.id, a.name, (isDeputy(a) ? ROLES.club_deputy : 'رئيس النادي') + ' · له حساب');
      if (state.myId) add(state.myId, state.user.full_name, 'أنت');
      for (const st of staff.filter(x => x.group_id === g.id && !x.account_id)) add(null, st.name, st.role + ' · بلا حساب');
      return out;
    }
    if (path === '/tasks/people' && method === 'GET') {
      const cid = String(q.club_id || ''); if (!okClub(cid) && !myClub(cid)) throw new Error('هذا النادي خارج نطاقك');
      return taskPeople(cid, await rowsOf('access'));
    }
    if (path === '/tasks' && method === 'GET') {
      let rows = (await rowsOf('tasks')).filter(t => t.kind === 'cell' ? cellTaskOk(t) : t.kind === 'office' ? officeTaskOk(t)
        : (okGroup(t.group_id) || (state.myId && t.assignee_id === state.myId)));
      if (q.mine) rows = rows.filter(t => state.myId && t.assignee_id === state.myId);
      if (q.status) rows = rows.filter(t => t.status === q.status);
      if (q.member_id) rows = rows.filter(t => t.member_id === q.member_id);
      if (q.group_id) rows = rows.filter(t => t.group_id === q.group_id);
      if (q.kind) rows = rows.filter(t => (t.kind || 'member') === q.kind);
      return rows.map(decoTask)
        .sort((a, b) => (a.status === TASK_OPEN ? 0 : 1) - (b.status === TASK_OPEN ? 0 : 1)
          || String(a.status === TASK_OPEN ? a.due || '9' : '').localeCompare(String(b.status === TASK_OPEN ? b.due || '9' : ''))
          || String(b.closed || b.created).localeCompare(String(a.closed || a.created)));
    }
    if (path === '/tasks' && method === 'POST' && body.kind === 'cell') {
      // توجيه في الخليّة: من كاتب التقرير أو مراجِعه، إلى مربٍّ أو متابع
      const g = body.group_id ? groupOf(String(body.group_id)) : null;
      const cid = g ? g.club_id : String(body.club_id || '');
      if (!state.clubs.some(c => c.id === cid)) throw new Error('النادي غير موجود');
      const rid = S(body.report_id, 140);
      const rp = rid ? await oneOf('cell_reports', rid) : null;
      const pw = cellPowers(cid, rp, await rowsOf('access'));
      if (!(pw.author || pw.act || (has('followup') && !state.suspended)) || !okClub(cid)) throw new Error('هذا خارج نطاق صلاحيتك');
      if (!S(body.title)) throw new Error('اكتب التوجيه');
      if (!S(body.assignee_name)) throw new Error('اختر من يتولّاه');
      const id = uid();
      await docOf('tasks', id).set(clean({ kind: 'cell', club_id: cid, group_id: g?.id || null, report_id: rid, period: S(body.period, 80),
        title: S(body.title, 300), note: S(body.note, 1000), assignee_id: S(body.assignee_id, 80), assignee_name: S(body.assignee_name, 120),
        reason: 'توجيه من ' + state.user.role_label, due: fixDue(body.due) || daysAgo(-7),
        status: TASK_OPEN, created: today(), created_by: state.user.full_name }));
      return { ok: true, id };
    }
    if (path === '/tasks' && method === 'POST') {
      const m = await oneOf('members', String(body.member_id || '')); if (!m) throw new Error('المتربّي غير موجود');
      needWriteIn(okGroup(m.group_id));
      if (!S(body.assignee_name)) throw new Error('اختر من يتولّى المتابعة');
      if ((await rowsOf('tasks')).some(t => t.member_id === m.id && t.status === TASK_OPEN))
        throw new Error('لهذا المتربّي مهمّة متابعة مفتوحة؛ أغلقها أو عدّلها أوّلًا');
      const id = uid();
      await docOf('tasks', id).set(clean({
        member_id: m.id, member_name: m.full_name, group_id: m.group_id,
        assignee_id: S(body.assignee_id, 80), assignee_name: S(body.assignee_name, 120),
        reason: S(body.reason, 300), note: S(body.note, 1000),
        due: fixDue(body.due) || daysAgo(-7),
        status: TASK_OPEN, created: today(), created_by: state.user.full_name
      }));
      return { ok: true, id };
    }
    if (p[0] === 'tasks' && p[1] && p[2] === 'close' && method === 'POST') {
      const t = await oneOf('tasks', p[1]); if (!t) throw new Error('المهمّة غير موجودة');
      if (t.kind === 'cell' || t.kind === 'office') {
        const mgr = t.kind === 'office' ? canManageOffice(t) : canManageCell(t);
        if (state.suspended || !((state.myId && t.assignee_id === state.myId) || (mgr && state.writable))) throw new Error('هذا خارج نطاق صلاحيتك');
        if (t.status !== TASK_OPEN) throw new Error('هذه المهمّة مغلقة من قبل');
        if (!S(body.content)) throw new Error('اكتب ما أُنجز');
        const { id: _i, ...rest } = t;
        await docOf('tasks', t.id).set(clean({ ...rest, status: TASK_DONE, closed: fixDone(S(body.date, 10) || today(), 'الإنجاز'),
          outcome: S(body.content, 1000), closed_by: state.user.full_name }));
        return { ok: true };
      }
      needWriteIn(okGroup(t.group_id) || (state.myId && t.assignee_id === state.myId));
      if (t.status !== TASK_OPEN) throw new Error('هذه المهمّة مغلقة من قبل');
      if (!S(body.content)) throw new Error('اكتب ما جرى في المتابعة');
      const fid = uid(), date = fixDone(S(body.date, 10) || today(), 'المتابعة');
      await docOf('followups', fid).set(clean({ member_id: t.member_id, date,
        kind: S(body.kind, 60) || 'لقاء فردي', content: S(body.content, 4000), next_step: S(body.next_step, 1000),
        author: state.user.full_name, task_id: t.id }));
      const { id: _i, ...rest } = t;
      await docOf('tasks', t.id).set(clean({ ...rest, status: TASK_DONE, closed: date, followup_id: fid,
        outcome: S(body.content, 300), closed_by: state.user.full_name }));
      return { ok: true };
    }
    if (p[0] === 'tasks' && p[1] && p.length === 2 && method === 'PUT') {
      const t = await oneOf('tasks', p[1]); if (!t) throw new Error('المهمّة غير موجودة');
      if (t.kind === 'cell') { if (!canManageCell(t)) throw new Error('هذا خارج نطاق صلاحيتك'); }
      else if (t.kind === 'office') { if (!canManageOffice(t)) throw new Error('هذا خارج نطاق صلاحيتك'); }
      else needWriteIn(okGroup(t.group_id));
      const { id: _i, ...next } = t;
      if (body.cancel) { next.status = TASK_CANCEL; next.closed = today(); next.closed_by = state.user.full_name; }
      else {
        if (t.status !== TASK_OPEN) throw new Error('هذه المهمّة مغلقة');
        if (S(body.assignee_name)) { next.assignee_name = S(body.assignee_name, 120); next.assignee_id = S(body.assignee_id, 80); }
        if (S(body.due)) next.due = fixDue(body.due, t.due);
        if (Object.prototype.hasOwnProperty.call(body, 'note')) next.note = S(body.note, 1000);
        if ((t.kind === 'cell' || t.kind === 'office') && S(body.title)) next.title = S(body.title, 300);
      }
      await docOf('tasks', t.id).set(clean(next));
      return { ok: true };
    }

    /* --- الخليّة --- */
    if (path === '/cell/inbox' && method === 'GET') {
      if (!state.admin && !['followup', 'club_followup', 'club_manager'].some(has)) return { review: [], returned: [] };
      const [reps, acc] = await Promise.all([rowsOf('cell_reports'), rowsOf('access')]);
      return inboxOf(reps, acc);
    }
    if (path === '/cell/board' && method === 'GET') {
      const [reps, acc, sessions, tasks] = await Promise.all([rowsOf('cell_reports'), rowsOf('access'), rowsOf('sessions'), rowsOf('tasks')]);
      const t0 = today();
      const dirs = tasks.filter(t => t.kind === 'cell');
      const clubs = clubsInScope().map(c => {
        const gids = state.groups.filter(g => g.club_id === c.id).map(g => g.id);
        const latest = cellNow(c.id, sessions, reps);
        const mine = reps.filter(r => r.club_id === c.id).sort((a, b) => String(b.status_at || b.updated).localeCompare(String(a.status_at || a.updated)));
        const lr = latest ? mine.find(r => r.period === latest.key) : null;
        const pw = cellPowers(c.id, lr, acc);
        const open = dirs.filter(t => t.club_id === c.id && t.status === TASK_OPEN);
        return { id: c.id, name: c.name, officers: pw.officers, heads: pw.heads, groups: gids.length,
          latest: latest ? { key: latest.key, name: latest.name } : null,
          off: clubOff(c.id), latest_status: latest ? (lr?.status || (clubOff(c.id) ? 'النادي متوقّف' : latest.ended ? 'لم يُكتب' : 'لم ينتهِ الشهر')) : null, latest_at: lr?.status_at || lr?.updated || null,
          reports: mine.map(r => ({ period: r.period, period_name: r.period_name, status: r.status, at: r.status_at || r.updated })),
          directives_open: open.length, directives_overdue: open.filter(t => t.due && t.due < t0).length };
      });
      const ids = new Set(clubs.map(c => c.id));
      const officers = activeAcc(acc, 'club_followup').filter(a => ids.has(a.club_id)).map(a => {
        const rs = reps.filter(r => r.club_id === a.club_id && r.author_id === a.id);
        const open = dirs.filter(t => t.assignee_id === a.id && t.status === TASK_OPEN);
        return { id: a.id, name: a.name, club_id: a.club_id, club_name: clubName(a.club_id),
          written: rs.length, approved: rs.filter(r => r.status === CR.OK).length,
          pending: rs.filter(r => r.status === CR.HEAD || r.status === CR.CENTRAL).length,
          returns: rs.reduce((n, r) => n + (r.history || []).filter(h => h.kind === 'return').length, 0),
          last: rs.map(r => r.submitted).filter(Boolean).sort().at(-1) || null,
          directives_open: open.length, directives_overdue: open.filter(t => t.due && t.due < t0).length,
          directives_done: dirs.filter(t => t.assignee_id === a.id && t.status === TASK_DONE).length };
      });
      return { clubs, officers, inbox: inboxOf(reps, acc), role: state.user.role,
        counts: Object.fromEntries(Object.values(CR).map(st => [st, reps.filter(r => ids.has(r.club_id) && r.status === st).length])) };
    }
    // الشهر الذي يُفتح إن لم يُعيَّن شهر
    if (path === '/cell/now' && method === 'GET') {
      const cid = String(q.club_id || ''); if (!okClubLead(cid)) throw new Error('هذا النادي خارج نطاقك');
      const [ss, reps] = await Promise.all([rowsOf('sessions'), rowsOf('cell_reports')]); return cellNow(cid, ss, reps);
    }
    if (path === '/cell/report' && method === 'GET') {
      const cid = String(q.club_id || ''), key = String(q.period || '');
      if (!state.clubs.some(c => c.id === cid)) throw new Error('النادي غير موجود');
      if (!okClubLead(cid)) throw new Error('هذا النادي خارج نطاقك');
      if (!/^[lm]:.+/.test(key)) throw new Error('اختر الشهر');
      const id = crId(cid, key);
      const [rp, reps, acc, tasks, sessions, hnote] = await Promise.all([oneOf('cell_reports', id), rowsOf('cell_reports'), rowsOf('access'), rowsOf('tasks'),
        rowsOf('sessions'), oneOf('monthly_notes', noteId('club_' + cid, key))]);
      const pw = cellPowers(cid, rp, acc);
      const frozen = !!(rp && rp.snapshot && (rp.status === CR.HEAD || rp.status === CR.CENTRAL || rp.status === CR.OK));
      const figures = frozen ? rp.snapshot : await cellFigures(cid, key);
      const gids = state.groups.filter(g => g.club_id === cid).map(g => g.id);
      const per = clubPeriods(sessions.filter(s => gids.includes(s.group_id)));
      const list = per.line.some(x => x.key === key) ? per.line : per.months;
      const i = list.findIndex(x => x.key === key), end = list[i]?.end || (key.startsWith('m:') ? nextMonth(key.slice(2)) + '-01' : null), due = cellDue(cid, sessions, reps);
      const prevKey = i > 0 ? list[i - 1].key : null;
      const prevRep = prevKey ? await oneOf('cell_reports', crId(cid, prevKey)) : null;
      const dirs = tasks.filter(t => t.kind === 'cell').map(decoTask);
      const { id: _x, ...report } = rp || { status: CR.DRAFT, groups: {}, history: [] };
      return { id, club: { id: cid, name: clubName(cid) }, period: { key, name: periodName(key), ended: !end || end <= today(), last: end ? plusDays(end, -1) : null, silent: !!list[i]?.silent }, periods: { labels: per.labels, months: per.months },
        due: due && due.key !== key ? due : null,
        report, figures, frozen, powers: pw, rates: GROUP_RATES, statuses: CR,
        prev: prevKey ? { key: prevKey, name: periodName(prevKey), status: prevRep?.status || null } : null,
        directives: dirs.filter(t => t.report_id === id),
        prev_directives: prevKey ? dirs.filter(t => t.report_id === crId(cid, prevKey)) : [],
        head_note: hnote && (hnote.summary || hnote.decisions || hnote.needs)
          ? { summary: hnote.summary, decisions: hnote.decisions, needs: hnote.needs, author: hnote.author, updated: hnote.updated } : null };
    }
    if (p[0] === 'cell' && p[1] === 'report' && p[2] && (method === 'PUT' || method === 'POST')) {
      const cid = p[2], key = String(body.period || ''), action = p[3] || 'save';
      if (!state.clubs.some(c => c.id === cid)) throw new Error('النادي غير موجود');
      if (!okClubLead(cid)) throw new Error('هذا النادي خارج نطاقك');
      if (!/^[lm]:.+/.test(key)) throw new Error('الشهر مطلوب');
      const id = crId(cid, key);
      const acc = await rowsOf('access'), allC = body.circles ? await rowsOf('circles') : [], snap = action === 'submit' ? await cellFigures(cid, key) : null;
      let pw, base;
      const load = (cur) => { pw = cellPowers(cid, cur, acc);
        base = cur ? (({ id: _i, ...r }) => r)(cur) : { club_id: cid, period: key, status: CR.DRAFT, groups: {}, history: [] }; };
      const stamp = (kind, action, note) => ({ at: today(), by: state.user.full_name, role: state.user.role_label, kind, action, note: note || null });
      if (action === 'withdraw') {
        await mutate('cell_reports', id, (cur) => { load(cur);
          if (!pw.withdraw) throw new Error(base.status === CR.DRAFT || base.status === CR.RET ? 'التقرير عندك من قبل' : 'لا يُسحب التقرير بعد أن اعتُمد');
          const back = (base.history || []).some(h => h.kind === 'return') ? CR.RET : CR.DRAFT;
          return clean({ ...base, status: back, status_at: today(), submitted: null, snapshot: null, updated: today(), history: [...base.history, stamp('withdraw', 'سحب التقرير ليعدّله', null)] }); });
        return { ok: true };
      }
      if (action === 'save' || action === 'submit') {
        const next = await mutate('cell_reports', id, (cur) => { load(cur);
        if (!pw.editable) throw new Error(pw.author ? 'التقرير في مرحلة المراجعة؛ لا يُعدَّل حتى يُعاد إليك' : 'كتابة هذا التقرير لمتابع النادي');
        const gids = state.groups.filter(g => g.club_id === cid).map(g => g.id);
        const groups = { ...(base.groups || {}) };
        for (const [gid, v] of Object.entries(body.groups || {})) if (gids.includes(gid))
          groups[gid] = clean({ rating: GROUP_RATES.includes(v?.rating) ? v.rating : null, note: S(v?.note, 600) });
        const circles = { ...(base.circles || {}) }, cids = allC.filter(c => c.club_id === cid).map(c => c.id);
        for (const [k, v] of Object.entries(body.circles || {})) if (cids.includes(k)) circles[k] = clean({ rating: GROUP_RATES.includes(v?.rating) ? v.rating : null, note: S(v?.note, 600) });
        const next = { ...base, club_id: cid, period: key, period_name: periodName(key), groups, ...(Object.keys(circles).length ? { circles } : {}),
          author_id: state.myId || base.author_id || null, author_name: state.user.full_name, updated: today() };
        for (const k of ['summary', 'strengths', 'concerns', 'proposals'])
          if (Object.prototype.hasOwnProperty.call(body, k)) next[k] = S(body[k], 3000);
        if (action === 'submit') {
          if (!next.summary) throw new Error('اكتب الحصيلة العامّة قبل الرفع');
          const was = base.status;
          next.snapshot = snap;
          next.status = pw.next; next.status_at = today(); next.submitted = today();
          next.history = [...(base.history || []), stamp('submit', was === CR.RET ? 'أعاد رفع التقرير بعد التعديل' : 'رفع التقرير', null)];
        }
        return clean(next); });
        return { ok: true, status: next.status };
      }
      if (action === 'review') {
        const ret = body.decision === 'return', note = S(body.note, 2000);
        const next = await mutate('cell_reports', id, (cur) => { load(cur);
        if (!pw.act) throw new Error('ليس هذا التقرير في مرحلة تعود إليك');
        if (ret && !note) throw new Error('اكتب ملاحظة الإعادة: ما الذي ينبغي تعديله؟');
        if (Number.isInteger(body.seen) && body.seen !== (base.history || []).length) throw new Error('تغيّر التقرير بعد أن فتحته: أعد فتحه وراجعه، ثمّ قرّر');
        const next = { ...base, status: ret ? CR.RET : pw.act === 'head' ? CR.CENTRAL : CR.OK, status_at: today() };
        next.history = [...(base.history || []), stamp(ret ? 'return' : 'approve',
          ret ? 'أعاده للتعديل' : pw.act === 'head' ? 'اعتمده ورفعه إلى المتابع المركزي' : 'اعتمده اعتمادًا نهائيًّا', note)];
        if (ret) next.returned = { by: state.user.full_name, role: state.user.role_label, at: today(), note };
        return clean(next); });
        const lines = (Array.isArray(body.directives) ? body.directives : String(body.directives || '').split('\n'))
          .map(x => S(x, 300)).filter(Boolean).slice(0, 12);
        const due = /^\d{4}-\d{2}-\d{2}$/.test(body.due || '') ? body.due : daysAgo(-7);
        for (const title of lines) await docOf('tasks', uid()).set(clean({ kind: 'cell', club_id: cid, report_id: id, period: key,
          title, assignee_id: base.author_id || null, assignee_name: base.author_name || 'متابع النادي',
          reason: 'توجيه من ' + state.user.role_label, due, status: TASK_OPEN, created: today(), created_by: state.user.full_name }));
        return { ok: true, status: next.status, directives: lines.length };
      }
      throw new Error('طلب غير معروف');
    }

    /* --- أرقام المشاريع في الواجهة الرئيسية --- */
    if (path === '/hub/counts' && method === 'GET') {
      const out = {};
      const cnt = async (col, f = () => true) => {
        let rows = await rowsOf(col);
        if (entFields(col).some(x => x.k === 'club_id') && !seesAll()) rows = rows.filter(r => okClub(r.club_id));
        return rows.filter(f).length;
      };
      const t = today(), ss = +t.slice(0, 4) - (+t.slice(5, 7) < 9 ? 1 : 0) + '-09-01';
      // العدد يوافق معدوده: «حلقة واحدة»، «حلقتان»، «4 حلقات»، «47 طالبًا»
      const u = (n, one, two, few, many) => n === 1 ? ['', one] : n === 2 ? ['', two] : [n, !n || (n % 100 >= 3 && n % 100 <= 10) ? few : many];
      if (okModule('zad')) { const cs = await zadCircles(), vis = new Set(cs.map(c => c.id));
        out.zad = [u(cs.filter(c => c.status !== 'متوقّفة').length, 'حلقة واحدة', 'حلقتان', 'حلقات', 'حلقة'), u(await cnt('students', r => r.status !== 'منقطع' && (seesAll() || vis.has(r.circle_id))), 'طالب واحد', 'طالبان', 'طلبة', 'طالبًا')]; }
      if (okModule('rawahil')) out.rawahil = [u(await cnt('trainees', r => r.status !== 'منقطع'), 'متكوّن واحد', 'متكوّنان', 'متكوّنين', 'متكوّنًا'), u(await cnt('lessons', isMeeting), 'لقاء واحد', 'لقاءان', 'لقاءات', 'لقاءً')];
      if (okModule('sabili')) out.sabili = [u(await cnt('sab_visits', r => r.state === 'تمّت' && String(r.date).startsWith(today().slice(0, 7))), 'زيارة هذا الشهر', 'زيارتان هذا الشهر', 'زيارات هذا الشهر', 'زيارة هذا الشهر'), u(await cnt('missions', r => r.status !== 'أُنجز'), 'ثغر مفتوح', 'ثغران مفتوحان', 'ثغور مفتوحة', 'ثغرًا مفتوحًا'), ...(MEDIA_TRACK ? [[await cnt('media', r => r.status === 'نُشرت'), 'مادّة منشورة']] : [])];
      if (okModule('nour')) out.nour = [u(await cnt('centers'), 'مركز واحد', 'مركزان', 'مراكز', 'مركزًا'), u(await cnt('campers', r => r.status !== 'منقطع'), 'متربٍّ واحد', 'متربّيان', 'متربّين', 'متربّيًا')];
      if (okModule('awtad')) {
        const aw = (await rowsOf('activities')).filter(a => a.project === 'awtad' && a.status !== 'ملغى' && (okClub(a.club_id) || okClub(a.club2) || Murtaqa.office?.awCentral?.()));
        out.awtad = [u(aw.filter(a => (a.end || a.start || '') >= t).length, 'نشاط قادم', 'نشاطان قادمان', 'أنشطة قادمة', 'نشاطًا قادمًا'),
          u(aw.filter(a => (a.end || a.start || t) >= ss).reduce((n, a) => n + (a.participants || []).filter(p => p.state === 'مؤكَّد').length, 0), 'مشاركة هذا الموسم', 'مشاركتان هذا الموسم', 'مشاركات هذا الموسم', 'مشاركة هذا الموسم')];
      }
      return out;
    }

    /* --- الزاد --- */
    if (path === '/zad/progress' && method === 'GET') {
      if (!okModule('zad')) throw new Error('هذا المشروع خارج نطاقك');
      const [students, circles, recs] = await Promise.all([rowsOf('students'), rowsOf('circles'), rowsOf('circle_sessions')]);
      const vis = circles.filter(zadOk);
      const out = students.filter(st => vis.some(c => c.id === st.circle_id) && (!q.circle_id || st.circle_id === q.circle_id))
        .map(st => { const c = vis.find(x => x.id === st.circle_id); return zadSummary(st, c, zadRowsOf(st, c, recs, circles)); })
        .sort((a, b) => (a.status === 'منقطع') - (b.status === 'منقطع') || b.quarters - a.quarters || b.ayahs - a.ayahs || a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
      const m0 = today().slice(0, 7);
      const cs = vis.filter(c => !q.circle_id || c.id === q.circle_id).map(c => {
        const mine = out.filter(x => x.circle_id === c.id && x.status !== 'منقطع');
        const ss = recs.filter(r => r.circle_id === c.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
        const mrows = ss.filter(r => String(r.date).startsWith(m0)).flatMap(r => Object.values(r.rows || {})).filter(r => r.state);
        return { id: c.id, name: c.name, teacher: c.teacher || null, riwaya: rwOf(c), status: c.status || 'نشطة', may: zadWrite(c), club: clubName(c.club_id),
          club_id: c.club_id || null, visitable: canVisitCircle(c), day: c.day || null, time: c.time || null, times: c.times || undefined, students: mine.length, quarters: mine.reduce((a, x) => a + x.quarters, 0),
          month: mine.reduce((a, x) => a + x.month, 0), month_ayahs: mine.reduce((a, x) => a + x.month_ayahs, 0),
          month_text: gainText(mine.reduce((a, x) => a + x.month, 0), mine.reduce((a, x) => a + x.month_ayahs, 0)),
          sessions: ss.length, month_sessions: ss.filter(r => String(r.date).startsWith(m0)).length,
          month_rate: mrows.length ? pct(mrows.filter(r => PRESENT(r.state)).length, mrows.length) : null,
          last: ss[0]?.date || null, last_id: ss[0]?.id || null };
      });
      const t0 = daysAgo(14);
      return { students: out, circles: cs,
        quiet: out.filter(x => x.status !== 'منقطع' && (!x.last_date || x.last_date < t0)).map(x => ({ id: x.id, full_name: x.full_name, circle: x.circle, last_date: x.last_date })),
        totals: { students: out.filter(x => x.status !== 'منقطع').length, circles: cs.filter(c => c.status !== 'متوقّفة').length,
          month: cs.reduce((a, c) => a + c.month, 0), month_ayahs: cs.reduce((a, c) => a + c.month_ayahs, 0),
          month_text: gainText(cs.reduce((a, c) => a + c.month, 0), cs.reduce((a, c) => a + c.month_ayahs, 0)),
          quarters: out.reduce((a, x) => a + x.quarters, 0) } };
    }
    if (path === '/zad/outside' && method === 'GET') {
      if (!okModule('zad')) throw new Error('هذا المشروع خارج نطاقك');
      const [students, circles, recs, members] = await Promise.all([rowsOf('students'), rowsOf('circles'), rowsOf('circle_sessions'), rowsOf('members').catch(() => [])]);
      const vis = circles.filter(zadOk), act = new Map(members.filter(m => (m.status || 'نشط') === 'نشط').map(m => [m.id, m]));
      const taken = new Set(students.map(s => s.member_id).filter(Boolean)), byName = new Map();
      for (const m of act.values()) if (!taken.has(m.id)) byName.set(nameKey(m.full_name), m);
      const live = students.filter(s => (s.status || 'نشط') !== 'منقطع' && vis.some(c => c.id === s.circle_id));
      const order = ['ready', 'hard', 'near', 'path', 'few'];
      const out = live.filter(s => !act.has(s.member_id)).map(s => { const c = vis.find(x => x.id === s.circle_id), rows = zadRowsOf(s, c, recs, circles), same = byName.get(nameKey(s.full_name));
        return { ...zadSummary(s, c, rows), ...zadSigns(s, rows), club_id: c.club_id || null, may: zadWrite(c), was: !!s.member_id,
          same: !same ? null : okModule('manhal') && okGroup(same.group_id) ? { id: same.id, group: groupOf(same.group_id)?.name || '—' } : { hidden: 1 } }; })
        .sort((a, b) => !!b.nom - !!a.nom || order.indexOf(a.stage) - order.indexOf(b.stage) || b.traits.length - a.traits.length || b.month_ayahs - a.month_ayahs || a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
      return { students: out, total: live.length, inside: live.length - out.length, joined: live.filter(s => s.joined && act.has(s.member_id)).length,
        circles: vis.filter(c => c.status !== 'متوقّفة').map(c => { const l = live.filter(s => s.circle_id === c.id), o = out.filter(s => s.circle_id === c.id).length; return { id: c.id, name: c.name, total: l.length, out: o }; }).filter(c => c.total) };
    }
    // ضمّ الطالب إلى فوج: بطاقة متربٍّ باسمه، مربوطة بملفّه في الحلقة. وهو باقٍ في حلقته
    if (path === '/zad/promote' && method === 'POST') {
      if (!okModule('zad')) throw new Error('هذا المشروع خارج نطاقك');
      const gid = String(body.group_id || ''), st = await oneOf('students', String(body.student_id || '')); if (!st) throw new Error('الطالب غير موجود');
      const c = await oneOf('circles', st.circle_id);
      if (!groupOf(gid)) throw new Error('اختر الفوج'); needLive(gid);
      if (!zadWrite(c) || !canManageGroup(gid)) throw new Error('الضمّ إلى الفوج لرئيس النادي ومتابعه والإدارة');
      const old = st.member_id && await oneOf('members', st.member_id);
      if (old && (old.status || 'نشط') === 'نشط') throw new Error('هو في فوج من قبل: ' + (groupOf(old.group_id)?.name || ''));
      // معرّف البطاقة من معرّف الطالب: فلو أُعيد الضمّ بعد انقطاع، أو ضمّه اثنان معًا، لم تُفتح له بطاقتان
      const see = canSeePrivate(gid), mid = st.member_id ? uid() : 'z' + st.id, next = { ...st, member_id: mid, joined: today() };
      delete next.id; delete next.nom; delete next.nom_off;
      const card = await newMember({ full_name: st.full_name, group_id: gid, notes: S(body.notes, 500), ...(see ? { birth_date: st.birth_date, guardian_phone: st.guardian_phone } : {}) }, see ? { full_name: st.full_name, guardian_phone: st.guardian_phone, birth_date: st.birth_date } : { full_name: st.full_name });
      await setTogether([{ path: 'members/' + mid, data: card }, { path: 'students/' + st.id, data: clean(next) }]);   // معًا: لا بطاقة بلا ربط
      // ثمّ يُقرأ ما حُفظ فعلًا: فلا يُقال «ضُمّ» إلا وهو في الفوج
      const [m1, s1] = await Promise.all([oneOf('members', mid), oneOf('students', st.id)]).catch(() => []);
      if (m1?.group_id !== gid || s1?.member_id !== mid) throw new Error('لم يتأكّد حفظ الضمّ. افتح صفحة الفوج: فإن لم تجد اسمه فيها فأعد المحاولة.');
      return { ok: true, id: mid, full_name: st.full_name, group: groupOf(gid).name, circle: c?.name || '' };
    }
    // عبور متربّي مركز النور إلى فوج: بطاقة متربٍّ، تُربط بملفّه في المركز، وبملفّه في الحلقة إن كان من طلبتها
    if (path === '/nour/promote' && method === 'POST') {
      if (!okModule('nour')) throw new Error('هذا المشروع خارج نطاقك');
      const gid = String(body.group_id || ''), cp = await oneOf('campers', String(body.camper_id || '')); if (!cp) throw new Error('المتربّي غير موجود');
      const ce = await oneOf('centers', cp.center_id); if (!groupOf(gid)) throw new Error('اختر الفوج'); needLive(gid);
      if (!ce || !okClub(ce.club_id) || !canManageGroup(gid)) throw new Error('الضمّ إلى الفوج لرئيس النادي ومتابعه والإدارة');
      const st = cp.student_id ? await oneOf('students', cp.student_id) : null, live = async (id) => { const m = id && await oneOf('members', id); return m && (m.status || 'نشط') === 'نشط' ? m : null; };
      const had = await live(st?.member_id) || await live(cp.member_id); if (had) throw new Error('هو في فوج من قبل: ' + (groupOf(had.group_id)?.name || ''));
      const same = (await rowsOf('members')).find(m => (m.status || 'نشط') === 'نشط' && nameKey(m.full_name) === nameKey(cp.full_name)); if (same) throw new Error(`في الأفواج متربٍّ بالاسم نفسه${okGroup(same.group_id) ? ` (فوج «${groupOf(same.group_id)?.name || ''}»)` : ''}. إن كان غيره فميّز اسمه في المركز أوّلًا.`);
      const see = canSeePrivate(gid), mid = cp.member_id || st?.member_id ? uid() : 'n' + cp.id, phone = canSeeContact('campers', ce.club_id) && cp.phone || st?.guardian_phone || undefined;
      const card = await newMember({ full_name: cp.full_name, group_id: gid, notes: 'جاء من مركز النور: ' + ce.season, ...(see ? { guardian_phone: phone, birth_date: st?.birth_date } : {}) }, see ? { full_name: cp.full_name, guardian_phone: phone, birth_date: st?.birth_date } : { full_name: cp.full_name });
      const next = { ...cp, member_id: mid, joined: today(), joined_to: gid }; delete next.id; delete next.nom; delete next.later;
      const docs = [{ path: 'members/' + mid, data: card }, { path: 'campers/' + cp.id, data: clean(next) }];
      if (st) { const s2 = { ...st, member_id: mid, joined: today() }; delete s2.id; delete s2.nom; delete s2.nom_off; docs.push({ path: 'students/' + st.id, data: clean(s2) }); }
      await setTogether(docs);
      const [m1, c1] = await Promise.all([oneOf('members', mid), oneOf('campers', cp.id)]).catch(() => []);
      if (m1?.group_id !== gid || c1?.member_id !== mid) throw new Error('لم يتأكّد حفظ الضمّ. افتح صفحة الفوج: فإن لم تجد اسمه فيها فأعد المحاولة.');
      return { ok: true, id: mid, full_name: cp.full_name, group: groupOf(gid).name, circle: st ? (await oneOf('circles', st.circle_id))?.name || '' : '' };
    }
    /* رسائل الأولياء: ما حُفظ في الحصّة أو الجلسة لكلّ واحد، ورقم وليّه لمن يحقّ له أن يراه */
    if (p[0] === 'notify' && p[1] === 'sessions' && p[2] && method === 'GET') {
      const s = await oneOf('sessions', p[2]); if (!s) throw new Error('الحصة غير موجودة');
      if (!okGroup(s.group_id)) throw new Error('هذه الحصة خارج نطاقك');
      const g = groupOf(s.group_id), see = canSeePrivate(s.group_id);
      return { kind: 'members', see, may: see && !assistantOnly() && !state.suspended && state.writable, date: s.date, group: g?.name || '', by: state.user?.full_name || '',
        topics: sessionKind(s.session_no) === 'takmili' ? [s.activity].filter(Boolean) : [s.material_1, s.material_2].filter(Boolean),
        rows: (await rowsOf('members')).filter(m => m.group_id === s.group_id && m.status === 'نشط' && s.rows?.[m.id]?.state)
          .map(m => ({ id: m.id, name: m.full_name, guardian: m.guardian_name || '', phone: see ? m.guardian_phone || '' : '', state: s.rows[m.id].state, note: s.rows[m.id].note || '' })) };
    }
    if (p[0] === 'notify' && p[1] === 'zad' && p[2] && method === 'GET') {
      const s = okModule('zad') && await oneOf('circle_sessions', p[2]); if (!s) throw new Error('الجلسة غير موجودة');
      const [students, all, circles] = await Promise.all([rowsOf('students'), rowsOf('circle_sessions'), rowsOf('circles')]);
      const c = circles.find(x => x.id === s.circle_id); if (!zadOk(c)) throw new Error('هذه الحلقة خارج نطاقك');
      const rw = rwOf(c), see = canSeeStudent(c), recs = all.filter(r => r.date <= s.date);
      // من كان متربّيًا في فوج أيضًا: يكفي رقم وليّه المسجَّل في بطاقة الفوج
      const cards = new Map((see && okModule('manhal') ? await rowsOf('members').catch(() => []) : []).filter(m => okGroup(m.group_id) && canSeePrivate(m.group_id)).map(m => [m.id, m]));
      return { kind: 'students', see, may: see && zadWrite(c), date: s.date, group: c.name, by: c.teacher || state.user?.full_name || '', topics: [], talk: s.talk || null,
        rows: students.filter(st => st.circle_id === s.circle_id && st.status !== 'منقطع' && s.rows?.[st.id]?.state).map(st => { const r = s.rows[st.id];
          const m = cards.get(st.member_id);
          return { id: st.id, name: st.full_name, guardian: m?.guardian_name || '', phone: see ? st.guardian_phone || m?.guardian_phone || '' : '', state: r.state, note: r.note || '', hifz: r.hifz ? rangeText(r.hifz, rw) : '', grade: r.hifz && r.grade || '',
            rev: r.rev ? rangeText(r.rev, rw) : '', rgrade: r.rev && r.rgrade || '', method: st.method || '', owe: r.owe && !r.hifz ? rangeText(r.owe, rw) : '', pay: (r.pay || []).map(v => rangeText(v, rw)),
            ...((sm) => ({ total: sm.text, debts: sm.debts.map(x => x.text) }))(zadSummary(st, c, zadRowsOf(st, c, recs, circles))) }; }) };
    }
    if (p[0] === 'notify' && p[1] === 'phone' && ['members', 'students'].includes(p[2]) && p[3] && method === 'PUT') {
      const x = await oneOf(p[2], p[3]); if (!x) throw new Error('البطاقة غير موجودة');
      if (p[2] === 'members') needWriteIn(okGroup(x.group_id) && canSeePrivate(x.group_id) && !assistantOnly());
      else { const c = await oneOf('circles', x.circle_id); if (!zadWrite(c) || !canSeeStudent(c)) throw new Error('رقم الوليّ يكتبه معلّم الحلقة أو مدير المدرسة القرآنيّة أو رئيس النادي أو الإدارة'); }
      const ph = fixPhone(body.phone); if (!ph) throw new Error('اكتب رقم الوليّ');
      await mutate(p[2], p[3], (cur) => clean({ ...(cur || x), id: undefined, guardian_phone: ph })); return { phone: ph };
    }
    if (p[0] === 'zad' && p[1] === 'session' && p[2]) {
      if (!okModule('zad')) throw new Error('هذا المشروع خارج نطاقك');
      const sess = await oneOf('circle_sessions', p[2]); if (!sess) throw new Error('الجلسة غير موجودة');
      const circle = await oneOf('circles', sess.circle_id);
      if (!zadOk(circle)) throw new Error('هذه الحلقة خارج نطاقك');
      const rw = rwOf(circle);
      if (method === 'GET') {
        const [students, recs, circles] = await Promise.all([rowsOf('students'), rowsOf('circle_sessions'), rowsOf('circles')]);
        // من سُجّل له في الجلسة شيء يبقى فيها ولو نُقل بعدها إلى حلقة أخرى
        const people = students.filter(x => sess.rows?.[x.id]?.state || (x.circle_id === sess.circle_id && x.status !== 'منقطع'))
          .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
        const before = recs.filter(r => r.date < sess.date);
        // لوح واحد للجميع أم لكلّ طالب لوحه: ما اختير في هذه الجلسة، وإلّا فما كان في آخر جلسة للحلقة
        const mine = before.filter(r => r.circle_id === circle.id).sort((a, b) => String(a.date).localeCompare(String(b.date)));
        const joint = sess.joint ?? [...mine].reverse().find(r => r.joint !== undefined)?.joint ?? false, boards = mine.filter(r => r.joint && Array.isArray(r.board));
        const common = (l) => { const n = {}; l.filter(Boolean).forEach(x => { n[x] = (n[x] || 0) + 1; }); const k = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return k ? k.split(',').map(Number) : null; };
        const boardOf = () => ({ v: sess.board || null, rev: sess.brev || null, n: rangeN(boards.at(-1)?.board), revs: zadRevs(rw, {}, boards.map(r => ({ state: 'حاضر', hifz: r.board, rev: r.brev }))),
          suggest: zadSuggest(rw, boards.map(r => ({ hifz: r.board }))) || common(people.map(st => zadSuggest(rw, zadRowsOf(st, circle, before, circles)))) });
        return { may: zadWrite(circle), joint, ...(joint ? { board: boardOf() } : {}), talk: sess.talk || null, session: { id: sess.id, date: sess.date, notes: sess.notes || '', recorder: sess.recorder || '' },
          circle: { id: circle.id, name: circle.name, riwaya: rw, teacher: circle.teacher || null }, grades: ZAD_GRADES, no_hifz: NO_HIFZ,
          rows: people.map(st => { const hist = zadRowsOf(st, circle, before, circles);
            const sm = zadSummary(st, circle, hist), own = sess.rows?.[st.id];
            return { student_id: st.id, full_name: st.full_name, moved: st.circle_id !== sess.circle_id || undefined, ...(sess.rows?.[st.id] || {}),
              suggest: zadSuggest(rw, hist), last_n: rangeN(hist.filter(r => Array.isArray(r.hifz)).at(-1)?.hifz), debts: sm.debts, ...(own?.owe && !own.hifz ? { hifz: own.owe, grade: NO_HIFZ } : {}), ...(joint ? {} : { revs: zadRevs(rw, st, hist) }), so_far: sm.text, last_hifz: sm.last_hifz }; }) };
      }
      if (method === 'PUT') {
        needWrite(); if (!zadWrite(circle)) throw new Error('هذه الحلقة خارج نطاقك');
        const rows = {}, day = {};
        if (typeof body.joint === 'boolean') day.joint = body.joint;
        for (const [k, t] of [['board', 'لوح اليوم'], ['brev', 'المراجعة المشتركة']]) if (Object.prototype.hasOwnProperty.call(body, k)) {
          const v = body[k] ? cleanRange(rw, body[k]) : null;
          if (body[k] && !v) throw new Error(`${t}: راجع رقم الآية في رواية ${rw}`);
          if (v && v[0] === v[2] && v[1] > v[3]) throw new Error(`${t}: النطاق مقلوب، يبدأ من الآية ${v[1]} وينتهي عند ${v[3]}.`);
          day[k] = v || undefined; }
        // الكلمة التربوية: اختياريّة. من قدّمها (المعلّم، أو طالب بمعرّفه، أو ضيف باسمه) وموضوعها
        if (Object.prototype.hasOwnProperty.call(body, 'talk')) { const x = body.talk || {}, by = ['teacher', 'student', 'guest'].includes(x.by) ? x.by : undefined, topic = S(x.topic, 160) || undefined;
          if (by === 'student' && (await oneOf('students', String(x.sid || '')))?.circle_id !== circle.id && sess.talk?.sid !== x.sid) throw new Error('الطالب الذي قدّم الكلمة ليس في هذه الحلقة');
          day.talk = by || topic ? clean({ by, sid: by === 'student' ? String(x.sid) : undefined, name: by === 'guest' ? S(x.name, 80) || undefined : undefined, topic }) : undefined; }
        for (const r of (body.rows || [])) {
          if (!r.student_id || !r.state) continue;   // من لم يُؤشَّر لا يُكتب غائبًا
          const hifz = cleanRange(rw, r.hifz), rev = cleanRange(rw, r.rev);
          if (r.hifz && !hifz) throw new Error(`نطاق الحفظ غير صحيح عند ${S(r.name, 60) || 'أحد الطلبة'}: راجع رقم الآية في رواية ${rw}`);
          const who = S(r.name, 60) || 'أحد الطلبة';
          for (const [v, t] of [[hifz, 'الحفظ'], [rev, 'المراجعة']]) if (v && v[0] === v[2] && v[1] > v[3]) throw new Error(`${who}: نطاق ${t} مقلوب، يبدأ من الآية ${v[1]} وينتهي عند ${v[3]}.`);
          if ((hifz || rev) && !PRESENT(r.state)) throw new Error(`${who}: ${hifz ? 'سُجِّل له حفظ' : 'سُجِّلت له مراجعة'} وهو غائب.`);
          const no = r.grade === NO_HIFZ, pay = (Array.isArray(r.pay) ? r.pay : []).map(v => cleanRange(rw, v)).filter(Boolean).slice(0, 40);
          if (pay.length && !PRESENT(r.state)) throw new Error(`${who}: سُجِّل له قضاء دَين وهو غائب.`);
          if (r.rev && !rev) throw new Error(`نطاق المراجعة غير صحيح عند ${S(r.name, 60) || 'أحد الطلبة'}`);
          rows[r.student_id] = clean({ state: ['حاضر', 'متأخر', 'غائب بعذر', 'غائب'].includes(r.state) ? r.state : 'غائب',
            hifz: !no && hifz || undefined, owe: no && hifz || undefined, pay: pay.length ? pay : undefined, grade: hifz && ZAD_GRADES.includes(r.grade) ? r.grade : undefined,
            rev: rev || undefined, rgrade: rev && ZAD_GRADES.includes(r.rgrade) ? r.rgrade : undefined, note: S(r.note, 300) });
        }
        // على أحدث نسخة: معلّمان في الحلقة لا يمحو أحدهما تسميع الآخر
        await mutate('circle_sessions', sess.id, (cur) => { const { id: _i, ...rest } = cur || sess;
          return clean({ ...rest, ...day, rows: { ...(rest.rows || {}), ...rows }, notes: Object.prototype.hasOwnProperty.call(body, 'notes') ? S(body.notes, 1000) : rest.notes }); });
        return { ok: true };
      }
    }
    if (p[0] === 'zad' && p[1] === 'student' && p[2]) {
      if (!okModule('zad')) throw new Error('هذا المشروع خارج نطاقك');
      const st = await oneOf('students', p[2]); if (!st) throw new Error('الطالب غير موجود');
      const circle = method === 'GET' ? (await rowsOf('circles')).find(c => c.id === st.circle_id) : await oneOf('circles', st.circle_id);
      if (!zadOk(circle)) throw new Error('هذه الحلقة خارج نطاقك');
      const rw = rwOf(circle);
      if (method === 'PUT') {
        needWrite(); if (!zadWrite(circle)) throw new Error('هذه الحلقة خارج نطاقك');
        const next = { ...st }; delete next.id;
        if (Array.isArray(body.prior)) next.prior = [...new Set(body.prior.map(Number).filter(h => Number.isInteger(h) && h >= 1 && h <= 60))].sort((a, b) => a - b);
        if (body.exam) { const x = body.exam, date = fixDone(x.date, 'الامتحان'), by = S(x.by, 120), what = S(x.what, 40);
          if (!by) throw new Error('اكتب اسم الممتحن'); if (normAr(by) === normAr(circle.teacher || '')) throw new Error('الامتحان عند غير معلّم الحلقة، فاكتب اسم من امتحنه'); if (!what || !ZAD_GRADES.includes(x.grade)) throw new Error('حدّد ما امتُحن فيه ونتيجته');
          next.exams = [...(st.exams || []), clean({ id: uid(), what, by, grade: x.grade, date, note: S(x.note, 300), rec: state.user?.full_name })].slice(-80); }
        /* الديون تُحسب من الجلسات. وهذان ما لا تعرفه الجلسات: دَين سبق التطبيق، ودَين أسقطه المعلّم */
        if (body.debt) { const x = body.debt, s = Number(x.s), v = cleanRange(rw, [s, Number(x.a1), s, Number(x.a2)]);
          if (!v || v[1] > v[3]) throw new Error(s ? `راجع رقمَي الآيتين: سورة ${surahName(s)} ${surahLen(rw, s)} آية في رواية ${rw}` : 'اختر السورة');
          const sm = zadSummary(st, circle, zadRowsOf(st, circle, await rowsOf('circle_sessions'), await rowsOf('circles'))), id = uid();
          next.debts = [...(st.debts || []), clean({ id, v, rw, at: today(), by: state.user?.full_name, note: S(x.note, 200) })].slice(-80);
          if (zadSummary(next, circle, zadRowsOf(st, circle, await rowsOf('circle_sessions'), await rowsOf('circles'))).debt_n <= sm.debt_n) throw new Error('هذا المقدار محفوظ عنده في السجلّ، أو هو في ديونه من قبل.'); }
        if (body.debt_off) { const v = cleanRange(rw, body.debt_off); if (!v) throw new Error('السجلّ غير موجود');
          next.debt_off = [...(st.debt_off || []), clean({ id: uid(), v, rw, at: today(), by: state.user?.full_name })].slice(-120); }
        if (body.debt_on) next.debt_off = (st.debt_off || []).filter(x => x.id !== body.debt_on);
        if (body.exam_del) next.exams = (st.exams || []).filter(x => x.id !== body.exam_del);
        if (Object.prototype.hasOwnProperty.call(body, 'member_id')) {
          const mid = S(body.member_id, 80);
          if (mid && mid !== st.member_id) { const m = await oneOf('members', mid); if (!m || !okGroup(m.group_id)) throw new Error('المتربّي غير موجود في نطاقك'); }
          next.member_id = mid || undefined;
          if (mid) { delete next.nom; delete next.nom_off; }
        }
        if (Array.isArray(body.traits)) Object.assign(next, { traits: TRAITS.map(t => t[0]).filter(k => body.traits.includes(k)), traits_at: today(), traits_by: state.user?.full_name });
        if (body.nom === true) { next.nom = clean({ at: today(), by: state.user?.full_name, by_id: state.me?.id }); delete next.nom_off; }
        if (body.nom === false) { delete next.nom; next.nom_off = body.later ? today() : undefined; }
        await docOf('students', st.id).set(clean(next));
        return { ok: true };
      }
      const [recs, circles] = await Promise.all([rowsOf('circle_sessions'), rowsOf('circles')]);
      const rows = zadRowsOf(st, circle, recs, circles);
      const sm = zadSummary(st, circle, rows);
      const cov = zadCoverage(rw, zadGot(rows), st.prior || []);
      // نموّ الحفظ شهرًا بشهر
      const months = [...new Set(rows.map(r => String(r.date).slice(0, 7)))].sort();
      let prev = zadCoverage(rw, [], st.prior || []);
      const growth = months.map(m => { const c = zadCoverage(rw, zadGot(rows.filter(r => String(r.date).slice(0, 7) <= m)), st.prior || []);
        const dq = Math.max(0, c.done - prev.done), da = Math.max(0, c.ayahs - prev.ayahs);
        const g = { month: m, name: monthName(m), quarters: dq, ayahs: da, text: gainText(dq, da) }; prev = c; return g; });
      const R = QR(rw);
      const member = st.member_id ? (await rowsOf('members').catch(() => [])).find(m => m.id === st.member_id) : null;
      return { may: zadWrite(circle), student: { id: st.id, full_name: st.full_name, status: st.status || 'نشط', memorized: st.memorized || null,
          guardian_phone: st.guardian_phone || null, birth_date: st.birth_date || null, prior: st.prior || [],
          debt_off: (st.debt_off || []).map(x => ({ id: x.id, text: rangeText(reRange(x.rw || rw, rw, x.v), rw), at: x.at, by: x.by || '' })),
          exams: [...(st.exams || [])].sort((a, b) => String(b.date).localeCompare(String(a.date))) },
        grades: ZAD_GRADES, circle: { id: circle.id, name: circle.name, teacher: circle.teacher || null, riwaya: rw }, summary: sm,
        map: { q: cov.q, qp: cov.qp, hizbStart: Array.from({ length: 60 }, (_, h) => { const g = R.quarters[h * 4];
          let si = 0; while (si < 113 && R.surahs[si + 1][0] <= g) si++; return [si + 1, g - R.surahs[si][0] + 1]; }),
          juzStart: R.juz },
        surahs: R.surahs.map(([, n], i) => ({ s: i + 1, name: surahName(i + 1), n, got: cov.surahs[i] })).filter(x => x.got),
        growth, talks: recs.filter(r => r.talk?.sid === st.id).sort((a, b) => String(b.date).localeCompare(String(a.date))).map(r => ({ date: r.date, topic: r.talk.topic || '' })), history: [...rows].reverse().map(r => ({ date: r.date, state: r.state, hifz: rowText(r, 'hifz', rw) || rowText(r, 'owe', rw), grade: r.hifz ? r.grade || null : r.owe ? NO_HIFZ : null,
          pay: (r.src?.pay || r.pay || []).map(v => rangeText(v, r.src?.rw || rw)),
          rev: rowText(r, 'rev', rw), rgrade: r.rgrade || null, note: r.note || null })),
        member: member && okModule('manhal') && okGroup(member.group_id) ? { id: member.id, full_name: member.full_name, group: groupOf(member.group_id)?.name || '—' } : null };
    }
    if (p[0] === 'zad' && p[1] === 'member' && p[2] && method === 'GET') {
      // ملفّ الشخص الواحد: ما في الزاد لمتربٍّ من المنهل
      if (!okModule('zad')) return null;
      const [students, circles, recs] = await Promise.all([rowsOf('students'), rowsOf('circles'), rowsOf('circle_sessions')]);
      const st = students.find(x => x.member_id === p[2]); if (!st) return null;
      const c = circles.find(x => x.id === st.circle_id); if (!zadOk(c)) return null;
      return zadSummary(st, c, zadRowsOf(st, c, recs, circles));
    }

    /* --- سجلّ متكوّني مدرسة الرواحل --- */
    if (path === '/rawahil/progress' && method === 'GET') {
      if (!okModule('rawahil')) throw new Error('هذا المشروع خارج نطاقك');
      const [trainees, all] = await Promise.all([rowsOf('trainees'), rowsOf('lessons')]);
      const lessons = all.filter(isMeeting);
      lessons.sort((a, b) => String(b.date).localeCompare(String(a.date)));
      return trainees.filter(t => seesAll() || okClub(t.club_id)).map(t => {
        const rows = lessons.filter(l => !l.cohort || !t.cohort || l.cohort === t.cohort)
          .map(l => ({ date: l.date, ...(l.rows?.[t.id] || {}) })).filter(r => r.state);
        const pres = rows.filter(r => PRESENT(r.state));
        return { id: t.id, full_name: t.full_name, cohort: t.cohort, status: t.status, club: clubName(t.club_id),
          total: rows.length, present: pres.length,
          book: pres.filter(r => r.book).length, audio: pres.filter(r => r.audio).length,
          exam: rows.find(r => r.exam)?.exam || null };
      }).sort((a, b) => String(a.cohort || '').localeCompare(String(b.cohort || ''), 'ar', { numeric: true }) || a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
    }

    /* --- النسخة الاحتياطية (للإدارة العامة) --- */
    if (path === '/backup' && method === 'GET') {
      if (!state.admin) throw new Error('هذه للإدارة العامة');
      const data = {};
      for (const c of BACKUP_COLS) data[c] = await rowsOf(c);
      const w = await db.doc('config/ward').get();
      return { app: 'murtaqa', version: 1, exported: today(), data, config: { ward: w.exists ? w.data().items : null, scale: w.exists ? w.data().scale || null : null, hijri: w.exists ? hjAdj(w.data().hijri) : 0, off: w.exists ? cleanOff(w.data().off) : [], ramx: w.exists ? w.data().ramx || null : null, live: w.exists ? w.data().live || null : null } };
    }
    if (path === '/backup' && method === 'POST') {
      if (!state.admin) throw new Error('هذه للإدارة العامة');
      if (body?.app !== 'murtaqa' || !body.data || typeof body.data !== 'object') throw new Error('هذا الملفّ ليس نسخة من مُرتقى');
      let n = 0;
      for (const c of BACKUP_COLS) {
        const rows = Array.isArray(body.data[c]) ? body.data[c] : [];
        for (const r of rows) {
          if (!r || typeof r !== 'object' || !/^[A-Za-z0-9_-]{1,64}$/.test(String(r.id || ''))) continue;
          const { id, ...rest } = r;
          await docOf(c, id).set(JSON.parse(JSON.stringify(rest)));
          n++;
        }
      }
      if (Array.isArray(body.config?.ward) && body.config.ward.length)
        await db.doc('config/ward').set(clean({ items: body.config.ward, scale: Array.isArray(body.config.scale) ? body.config.scale : undefined, hijri: hjAdj(body.config.hijri) || undefined, off: cleanOff(body.config.off), live: body.config.live ? cleanLive(body.config.live) : undefined, ramx: cleanRamx(body.config.ramx) }));
      return { ok: true, count: n };
    }

    /* --- التقرير الشهري --- */
    if (path === '/reports/periods' && method === 'GET') {
      const ss = (await rowsOf('sessions')).filter(s => okGroup(s.group_id) && (!q.group_id || s.group_id === q.group_id));
      return periodsOf(ss);
    }
    if (path === '/reports/monthly' && method === 'GET') {
      if (!/^[lm]:.+/.test(q.period || '')) throw new Error('اختر الشهر');
      if (q.group_id) return await monthlyReport(q.group_id, q.period);
      return cached(async () => {
        const gs = state.groups.filter(x => okGroup(x.id) && (!q.club_id || x.club_id === q.club_id));
        const all = await Promise.all(gs.map(g => monthlyReport(g.id, q.period)));
        return all.filter(r => r.summary.sessions || q.all);
      });
    }
    if (path === '/reports/club_monthly' && method === 'GET') {
      if (!/^[lm]:.+/.test(q.period || '')) throw new Error('اختر الشهر');
      return cached(() => clubReport(String(q.club_id || ''), q.period));
    }
    if (path === '/reports/club_periods' && method === 'GET') {
      if (!okClubLead(q.club_id)) throw new Error('هذا النادي خارج نطاقك');
      const gids = state.groups.filter(g => g.club_id === q.club_id && okGroup(g.id)).map(g => g.id);
      return periodsOf((await rowsOf('sessions')).filter(s => gids.includes(s.group_id)));
    }
    /* --- بطاقة الوليّ الشهرية --- */
    if (path === '/reports/parent' && method === 'GET') {
      const gid = String(q.group_id || ''), key = q.period || '';
      const g = groupOf(gid); if (!g) throw new Error('الفوج غير موجود');
      if (!okGroup(gid)) throw new Error('هذا الفوج خارج نطاقك');
      if (!/^[lm]:.+/.test(key)) throw new Error('اختر الشهر');
      const [members, allS, staff, mnotes, gnote] = await Promise.all([rowsOf('members'), rowsOf('sessions'), rowsOf('staff'),
        rowsOf('member_notes'), oneOf('monthly_notes', noteId(gid, key))]);
      const ss = allS.filter(s => s.group_id === gid && inPeriod(s, key)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const items = wardFor(g.level);
      const ids = new Set(ss.flatMap(s => Object.keys(s.rows || {})));
      const people = members.filter(m => m.group_id === gid && (m.status === 'نشط' || ids.has(m.id)))
        .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar', { numeric: true }));
      const topics = [];
      for (const s of ss) for (const [m, a] of [[s.material_1, s.axis_1], [s.material_2, s.axis_2]])
        if (m && !topics.some(t => t.title === m)) topics.push({ title: m, axis: a || null });
      return {
        group: { id: g.id, name: g.name, club_name: clubName(g.club_id), gender: g.gender, level: g.level },
        mentors: staff.filter(x => x.group_id === gid && x.role !== 'مساعد المربّي').map(x => x.name),
        period: { key, name: key.startsWith('l:') ? key.slice(2) : monthName(key.slice(2)), held: ss.length },
        topics, guiding: ss.map(s => s.guiding_word).filter(Boolean).map(w => String(w).slice(0, 200)),
        parents: gnote?.parents || '',
        members: people.map(m => {
          const recs = ss.map(s => s.rows?.[m.id]).filter(r => r && r.state);
          const pres = recs.filter(r => PRESENT(r.state));
          const c = (st) => recs.filter(r => r.state === st).length;
          return { id: m.id, full_name: m.full_name, guardian_name: m.guardian_name || null, guardian_phone: m.guardian_phone || null,
            held: ss.length, marked: recs.length, present: c('حاضر'), late: c('متأخر'), excused: c('غائب بعذر'), absent: c('غائب'),
            ward: pres.some(wardRec) ? items.map(it => wardAgg(pres.filter(wardRec), it)) : [],
            word: mnotes.find(n => n.id === noteId(m.id, key))?.word || '' };
        })
      };
    }
    if (p[0] === 'member_notes' && p[1] && method === 'PUT') {
      const m = await oneOf('members', p[1]); if (!m) throw new Error('المتربّي غير موجود');
      needWriteIn(okGroup(m.group_id));
      if (!/^[lm]:.+/.test(body.period || '')) throw new Error('الشهر مطلوب');
      await docOf('member_notes', noteId(m.id, body.period)).set(clean({ member_id: m.id, period: body.period,
        word: S(body.word, 1500), author: state.user.full_name, updated: today() }));
      return { ok: true };
    }

    if (p[0] === 'club_notes' && p[1] && method === 'PUT') {
      needWriteIn(state.admin || (has('club_manager') && okClub(p[1])));
      if (!/^[lm]:.+/.test(body.period || '')) throw new Error('الشهر مطلوب');
      await docOf('monthly_notes', noteId('club_' + p[1], body.period)).set(clean({ club_id: p[1], period: body.period,
        summary: S(body.summary, 3000), decisions: S(body.decisions, 3000), needs: S(body.needs, 3000),
        author: state.user.full_name, updated: today() }));
      return { ok: true };
    }
    if (p[0] === 'monthly_notes' && p[1] && method === 'PUT') {
      needWriteIn(okGroup(p[1]));
      if (!/^[lm]:.+/.test(body.period || '')) throw new Error('الشهر مطلوب');
      const nid = noteId(p[1], body.period);
      const cur = (await oneOf('monthly_notes', nid)) || {}; delete cur.id;
      const next = { ...cur, group_id: p[1], period: body.period };
      for (const k of ['wins', 'hard', 'plan', 'parents'])
        if (Object.prototype.hasOwnProperty.call(body, k)) next[k] = S(body[k], 3000);
      if (['wins', 'hard', 'plan'].some(k => Object.prototype.hasOwnProperty.call(body, k))) { next.author = state.user.full_name; next.updated = today(); }
      await docOf('monthly_notes', nid).set(clean(next));
      return { ok: true };
    }


    /* --- المواعيد القادمة --- */
    if (path === '/agenda') {
      const out = [], sks = await rowsOf('skips').catch(() => []);
      const now = new Date(); now.setHours(0, 0, 0, 0);
      const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      for (const g of state.groups.filter(x => okGroup(x.id) && x.status !== 'متوقف' && !clubOff(x.club_id))) {
        let d = null; for (let n = 0; n < 7 && !d; n++) if (meetsOn(g, daysAgo(-n))) d = daysAgo(-n);
        if (!d || offDay(d) || sks.some(x => x.group_id === g.id && x.date === d)) continue;
        const tm = meetTime(g, d); out.push({ date: d, t: `حصة ${g.name}`, s: `${g.club_name || clubName(g.club_id)}${tm ? ' · ' + tm : ''}`,
          view: 'group', arg: g.id });
      }
      if (okModule('sabili')) for (const m of (await rowsOf('missions')).filter(x => okClub(x.club_id)))
        if (m.due && m.due >= iso(now) && ['مسنَد', 'جارٍ'].includes(m.status))
          out.push({ date: m.due, t: `ثغر: ${m.title}`, s: m.owner || 'هذه سبيلي', view: 'sabili' });
      if (okModule('sabili')) out.push(...await Murtaqa.sabil.agenda());
      if (okModule('awtad')) for (const a of (await rowsOf('activities')).filter(x => x.project === 'awtad' && x.status !== 'ملغى' && (okClub(x.club_id) || okClub(x.club2))))
        if (a.start && a.start >= iso(now)) out.push({ date: a.start, t: `${a.kind || 'نشاط'}: ${a.title}`, s: a.place || 'أوتاد', view: 'activity', arg: a.id });
      // أنشطة النادي غير الميدانية، والاجتماعات المبرمجة لأعضاء المكتب ومن دُعي إليها
      for (const a of (await rowsOf('activities')).filter(x => x.project !== 'awtad' && x.status !== 'ملغى' && (seesAll() || !x.club_id || sc().clubs.includes(x.club_id) || sc().clubs.includes(x.club2))))
        if (a.start && a.start >= iso(now)) out.push({ date: a.start, t: `نشاط: ${a.title}`, s: a.club_id ? clubName(a.club_id) : (a.place || 'نشاط'), view: 'activity', arg: a.id });
      if (allowedViews().includes('meeting')) for (const m of (await rowsOf('meetings')).filter(x => x.status === 'مبرمج' && myClub(x.club_id)
          && (inOffice() || (x.invitees || []).some(i => i.key === state.myId))))
        if (m.date && m.date >= iso(now)) out.push({ date: m.date, t: m.title || m.kind || 'اجتماع', s: `${clubName(m.club_id)}${m.time ? ' · ' + m.time : ''}`, view: 'meeting', arg: m.id });
      if (okModule('nour')) for (const c of (await rowsOf('centers')).filter(x => okClub(x.club_id)))
        if (c.start && c.start >= iso(now)) out.push({ date: c.start, t: `انطلاق مركز النور · ${c.season}`, s: clubName(c.club_id), view: 'nour' });
        else if (c.start && c.end && c.end >= today()) { const N = Murtaqa.nour, d = N?.nextDay(c, (await rowsOf('nour_meets')).filter(m => m.center_id === c.id)), x = d && N.dayT(c, d); if (d) out.push({ date: d, t: `مركز النور · ${x.k === 'work' ? c.season : x.t}`, s: [clubName(c.club_id), x.at].filter(Boolean).join(' · '), view: 'nour' }); }
      return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
    }

    /* --- بحث شامل --- */
    if (path === '/search') {
      const needle = String(q.q || '').trim();
      if (needle.length < 2) return [];
      const hit = finder(needle);
      const res = [];
      const push = (kind, label, sub, view, arg) => { if (res.length < 30) res.push({ kind, label, sub, view, arg }); };
      if (okModule('manhal')) {
        for (const m of (await rowsOf('members')).filter(x => okGroup(x.group_id)))
          if (hit(m.full_name) || String(m.code).toUpperCase() === needle.toUpperCase()) {
            const g = groupOf(m.group_id);
            push('متربٍّ', m.full_name, g ? `${g.name} · ${clubName(g.club_id)}` : '', 'members', m.group_id);
          }
        for (const g of state.groups.filter(x => okGroup(x.id))) if (hit(g.name)) push('فوج', g.name, g.club_name || clubName(g.club_id), 'group', g.id);
        for (const c of state.clubs.filter(x => okClub(x.id))) if (hit(c.name)) push('نادٍ', c.name, c.commune || '', 'clubs');
      }
      if (okModule('zad')) {
        for (const c of (await zadCircles())) if (hit(c.name)) push('حلقة', c.name, c.teacher || 'الزاد', 'zad');
        for (const st of await routeApi('GET', '/students', {}, {})) if (hit(st.full_name)) push('طالب في الزاد', st.full_name, 'الزاد', 'zad_student', st.id);
      }
      if (okModule('rawahil')) for (const t of (await rowsOf('trainees')).filter(x => okClub(x.club_id)))
        if (hit(t.full_name)) push('متكوّن', t.full_name, 'مدرسة الرواحل', 'rawahil');
      if (okModule('sabili')) for (const m of (await rowsOf('missions')).filter(x => okClub(x.club_id)))
        if (hit(m.title) || hit(m.owner)) push('ثغر', m.title, m.owner || 'هذه سبيلي', 'sabili');
      if (okModule('sabili')) for (const x of (await rowsOf('sab_places')).filter(x => okClub(x.club_id))) if (hit(x.name) || hit(x.contact)) push('مكان', x.name, 'هذه سبيلي', 'sabili');
      if (okModule('awtad')) for (const a of (await rowsOf('activities')).filter(x => x.project === 'awtad' && okClub(x.club_id))) if (hit(a.title)) push('نشاط', a.title, 'أوتاد', 'activity', a.id);
      if (okModule('nour')) for (const c of await rowsOf('campers')) if (hit(c.full_name)) push('متربٍّ في النور', c.full_name, 'مركز النور', 'nour');
      return res;
    }

    /* --- التقارير --- */
    if (path === '/reports/overview') {
      const from = /^\d{4}-\d{2}-\d{2}$/.test(q.from || '') ? q.from : '2000-01-01';
      const to = /^\d{4}-\d{2}-\d{2}$/.test(q.to || '') ? q.to : '2999-12-31';
      const { members, sessions, groups } = await enrich();
      const inRange = sessions.filter(s => s.date >= from && s.date <= to && okGroup(s.group_id));
      const rows = groups.filter(g => okGroup(g.id)).map(g => {
        const ss = inRange.filter(s => s.group_id === g.id);
        const t = tally(ss);
        return { ...g, sessions_count: ss.length, marks: t.marks, presents: t.presents };
      });
      const all = tally(inRange);
      const totals = rows.reduce((t, g) => ({ groups: t.groups + (groupOff(g) ? 0 : 1), off: t.off + (groupOff(g) ? 1 : 0), members: t.members + (groupOff(g) ? 0 : g.members_count),
        sessions: t.sessions + g.sessions_count, marks: t.marks + g.marks, presents: t.presents + g.presents }),
        { groups: 0, off: 0, members: 0, sessions: 0, marks: 0, presents: 0 });
      // اتّجاه الحضور: آخر عشرة تواريخ
      const byDate = {};
      for (const s of inRange) {
        const v = Object.values(s.rows || {});
        if (!v.length) continue;
        byDate[s.date] = byDate[s.date] || { marks: 0, presents: 0 };
        byDate[s.date].marks += v.length;
        byDate[s.date].presents += v.filter(r => r.state === 'حاضر' || r.state === 'متأخر').length;
      }
      const trend = Object.keys(byDate).sort().slice(-10)
        .map(d => ({ label: dt(d), short: `${+d.slice(8)}/${+d.slice(5, 7)}`, value: pct(byDate[d].presents, byDate[d].marks) }));
      // العوالم الثلاثة
      const mine = members.filter(m => okGroup(m.group_id) && !groupOff(groupOf(m.group_id)));
      const stages = ['الخروج من التفاهة', 'الاستقامة الراشدة', 'العطاء والثغرية']
        .map(st => ({ label: st, count: mine.filter(m => m.status === 'نشط' && m.world_stage === st).length }));
      // النوادي، كلٌّ على حدة
      const clubs = state.clubs.filter(c => okClubLead(c.id)).map(c => {
        const gs = rows.filter(g => g.club_id === c.id);
        const t = gs.reduce((a, g) => ({ marks: a.marks + g.marks, presents: a.presents + g.presents,
          sessions: a.sessions + g.sessions_count, members: a.members + (groupOff(g) ? 0 : g.members_count) }),
          { marks: 0, presents: 0, sessions: 0, members: 0 });
        return { ...c, groups_count: gs.filter(g => !groupOff(g)).length, groups_all: gs.length, ...t };
      }).filter(c => c.groups_all > 0);
      const ward = state.ward.filter(it => all.w.of[it.key]).map(it => ({ label: it.label, value: pct(all.w[it.key] || 0, all.w.of[it.key]) }));
      return { groups: rows, totals, ward, wardN: all.w.n, trend, stages, clubs, range: { from: from === '2000-01-01' ? null : from, to: to === '2999-12-31' ? null : to } };
    }

    throw new Error('طلب غير معروف: ' + method + ' ' + path);
  }

  function parse(url) {
    const [path, qs] = url.split('?');
    const q = {};
    if (qs) for (const kv of qs.split('&')) { const [a, b] = kv.split('='); q[a] = decodeURIComponent(b || ''); }
    return { path, q };
  }
  const call = async (method, url, body) => {
    if (!db) throw new Error('قاعدة البيانات غير متاحة في هذا العرض');
    const { path, q } = parse(url);
    return routeApi(method, path, q, body || {});
  };
  const api = { get: (u) => call('GET', u), post: (u, b) => call('POST', u, b),
    put: (u, b) => call('PUT', u, b), del: (u) => call('DELETE', u) };

  /* ---------- التنزيل ---------- */
  async function saveCsv(filename, rows) {
    if (!rows.length) return toast('لا بيانات للتصدير', 'err');
    const head = Object.keys(rows[0]);
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [head.map(cell).join(','), ...rows.map(r => head.map(h => cell(r[h])).join(','))].join('\r\n');
    if (!dl) return toast('التنزيل غير متاح في هذا العرض', 'err');
    try { await dl.save({ filename, data: csv }); toast('حُفظ الملفّ'); }
    catch { toast('لم يُحفظ الملفّ', 'err'); }
  }

  async function saveFile(filename, data) {
    if (!dl) return toast('التنزيل غير متاح في هذا العرض', 'err');
    try { await dl.save({ filename, data }); toast('حُفظ الملفّ'); }
    catch { toast('لم يُحفظ الملفّ', 'err'); }
  }

  /* ---------- النافذة والتأكيد ---------- */
  /* نافذة فيها ما كُتب ولم يُحفظ: يُسأل صاحبها قبل إغلاقها بلمسة خارجها، أو بزرّ الإغلاق، أو بزرّ الرجوع في الهاتف */
  let win = null;
  const winDirty = () => !!(win && win.body.isConnected && [...win.touched].some(e =>
    e.type === 'checkbox' || e.type === 'radio' ? e.checked !== e.defaultChecked
      : e.tagName === 'SELECT' ? e.value !== win.first.get(e) : e.value !== e.defaultValue));
  async function askClose() {
    if (!win || win.asking) return;
    const w = win; w.asking = true;
    const yes = await confirmBox('في هذه النافذة ما كتبتَه ولم يُحفظ. أتغلقها وتتركه؟', { title: 'لم يُحفظ بعد', yes: 'أغلق دون حفظ', no: 'ارجع إلى النافذة' });
    w.asking = false;
    if (yes && w.body.isConnected) w.close();
  }
  function modal({ title, body, actions = [], onOpen, wide, draft }) {
    const from = document.activeElement;
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" ${wide ? 'style="max-width:860px"' : ''}>
      <header><h3>${esc(title)}</h3><button type="button" data-x aria-label="إغلاق">&times;</button></header>
      <div class="body">${body}</div>
      <div class="foot">${actions.map((a, i) =>
        `<button type="button" class="${a.cls || ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}
        <button type="button" class="btn-2" data-x>إغلاق</button></div></div></div>`;
    const close = () => { w.d?.drop(); root.innerHTML = ''; if (from?.isConnected && from !== document.body) from.focus({ preventScroll: true }); };
    const box = $('.modal .body', root), w = win = { body: box, close, touched: new Set(), first: new Map(), trap: false, asking: false };
    const leave = () => { if (win === w && winDirty()) askClose(); else close(); };
    w.leave = leave;
    // النافذة التي لا زرّ حفظ فيها للعرض أو البحث، فلا يُسأل عنها
    if (actions.length) {
      const seen = (e) => { if (e.target.tagName === 'SELECT' && !w.first.has(e.target)) w.first.set(e.target, e.target.value); };
      ['focusin', 'pointerdown'].forEach(k => box.addEventListener(k, seen));
      const touch = (e) => {
        const t = e.target; if (!/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.type === 'search') return;
        if (t.tagName === 'SELECT' && !w.first.has(t)) w.first.set(t, ([...t.options].find(o => o.defaultSelected) || t.options[0])?.value);
        w.touched.add(t);
        if (!w.trap && winDirty()) w.trap = guard();
      };
      box.addEventListener('input', touch); box.addEventListener('change', touch);
    }
    $$('[data-x]', root).forEach(b => b.onclick = leave);
    $('.modal-bg', root).onclick = (e) => { if (e.target.classList.contains('modal-bg')) leave(); };
    actions.forEach((a, i) => {
      const btn = $(`[data-i="${i}"]`, root);
      btn.onclick = async () => {
        btn.disabled = true; btn.setAttribute('aria-busy', 'true');
        try { const keep = await a.run($('.modal .body', root), close); if (!keep) close(); else btn.disabled = false; }
        catch (e) { toast(errAr(e), 'err'); btn.disabled = false; $$('details.opt:not([data-adv])', box).forEach(d => { d.open = true; });
          const miss = $$(':required', box).find(x => !x.value.trim() && x.offsetParent); if (miss) { miss.scrollIntoView({ block: 'center' }); miss.focus({ preventScroll: true }); } }
        finally { btn.removeAttribute('aria-busy'); }
      };
    });
    if (onOpen) onOpen($('.modal .body', root), close);
    if (draft) { w.d = drafter(box, dkey('win|' + draft)); const r = w.d.restore();
      if (r) { $$('input,select,textarea', box).forEach(x => w.touched.add(x)); draftNote((el) => box.prepend(el), r, () => { w.d.drop(); modal(arguments[0]); }); }
      ['input', 'change'].forEach(ev => box.addEventListener(ev, () => w.d.later())); }
    nameFields(box); w.trap = guard();   // زرّ الرجوع يغلق النافذة، ولا يغادر الصفحة
    return close;
  }

  // مفتاح Esc في الحاسوب يغلق النافذة كزرّ الإغلاق، ويسأل إن كان فيها ما لم يُحفظ
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || e.defaultPrevented || !win?.leave || !win.body.isConnected) return;
    if ([...document.querySelectorAll('.modal-bg')].pop() !== win.body.closest('.modal-bg')) return; e.preventDefault(); win.leave(); });

  function confirmBox(text, { title = 'تأكيد', yes = 'نعم، تابع', no = 'تراجع', soft } = {}) {
    return new Promise((resolve) => {
      const root = document.createElement('div');
      root.innerHTML = `<div class="modal-bg"><div class="modal" style="max-width:420px">
        <header><h3>${esc(title)}</h3></header><div class="body"><p style="margin:0">${esc(text)}</p></div>
        <div class="foot"><button ${soft ? '' : 'class="btn-danger"'} data-y>${esc(yes)}</button>
        <button class="btn-2" data-n>${esc(no)}</button></div></div></div>`;
      document.body.appendChild(root);
      const done = (v) => { root.remove(); resolve(v); };
      root.querySelector('[data-y]').onclick = () => done(true);
      root.querySelector('[data-n]').onclick = () => done(false);
      root.querySelector('.modal-bg').onclick = (e) => { if (e.target.classList.contains('modal-bg')) done(false); };
    });
  }

  /* ---------- الحقول ---------- */
  // اسم شخص: الاسم أوّلًا، وزرّ يقلب ما كُتب معكوسًا
  const nameField = (label, name, o = {}) => field(label, name, { placeholder: 'الاسم أوّلًا ثمّ اللقب', ...o }).replace(/<\/div>\s*$/, '<button type="button" class="btn-link turn" data-turn>اللقب مكتوب أوّلًا؟ اقلبه</button></div>');
  document.addEventListener('click', (e) => { const i = e.target.closest?.('[data-turn]')?.parentElement.querySelector('input'); if (!i) return; i.value = turnName(i.value); i.dispatchEvent(new Event('input', { bubbles: true })); });
  const field = (label, name, o = {}) => `
    <div class="field"><label for="f_${name}">${esc(label)}</label>
    <input id="f_${name}" name="${name}" type="${o.type || 'text'}" value="${esc(o.value ?? '')}"
      ${o.required ? 'required' : ''} ${o.min != null ? `min="${esc(o.min)}"` : ''} ${o.max != null ? `max="${esc(o.max)}"` : ''} ${o.type === 'tel' ? 'dir="ltr" inputmode="tel" maxlength="40"' : o.type === 'email' ? 'dir="ltr" autocomplete="off"' : ''} ${o.list ? `list="l_${name}"` : ''} ${o.placeholder ? `placeholder="${esc(o.placeholder)}"` : ''}>${o.list ? `<datalist id="l_${name}">${o.list.map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist>` : ''}</div>`;
  const TIMES = ['بعد الفجر', 'بعد الظهر', 'بعد العصر', 'بعد المغرب', 'بعد العشاء'];
  const timeField = (label, name, value, ph = '16:00 أو بعد العصر') => field(label, name, { value: softTime(value) || value, placeholder: ph, list: TIMES }).replace('<input ', '<input data-clk ');
  // «05:00» قد يُقصد بها الخامسة مساءً: نقرؤها لصاحبها، ونصحّحها بلمسة
  const clkHint = (e) => {
    const i = e.target; if (!i.matches?.('input[data-clk]')) return;
    const f = i.closest('.field') || i.parentNode, m = /^0?([1-6])(?::([0-5]\d)?)?$/.exec(digits(i.value)), pm = m && `${+m[1] + 12}:${m[2] || '00'}`;
    let b = $('.clk', f); if (!b) { if (!m) return; b = document.createElement('div'); b.className = 'clk'; f.append(b); }
    b.innerHTML = m ? `<span>هذه ساعة من الصباح.</span> <button type="button" class="btn-link">للمساء: <bdi dir="ltr">${pm}</bdi></button>` : '';
    if (m) $('button', b).onclick = () => { i.value = pm; i.dispatchEvent(new Event('input', { bubbles: true })); };
  };
  ['input', 'focusin'].forEach(k => document.addEventListener(k, clkHint));
  /* السؤال قبل الخانات: يختار صاحب الاستمارة الحال أوّلًا، فلا يرى إلّا الخانات التي تخصّه */
  const seg = (label, opts, value, attr = '') => `<div class="field" ${attr}><span class="lb">${esc(label)}</span><div class="seg" role="group" aria-label="${esc(label)}">${opts.map(([v, t]) =>
    `<button type="button" data-sv="${esc(v)}" class="${v === value ? 'on' : ''}" aria-pressed="${v === value}">${esc(t)}</button>`).join('')}</div></div>`;
  const segPick = (b) => $$('[data-sv]', b.parentNode).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  const fire = (i) => ['input', 'change'].forEach(k => i.dispatchEvent(new Event(k, { bubbles: true })));
  // المدّة: يوم واحد أم أيّام متتابعة
  const span = ({ start = 'start', end = 'end', from = '', to = '', many = !!to && to !== from, ask = 'المدّة', req = true } = {}) =>
    `<div data-span="${end}">${seg(ask, [['one', 'يوم واحد'], ['many', 'أيّام متتابعة']], many ? 'many' : 'one')}
      <div class="row">${field(many ? 'من' : 'التاريخ', start, { type: 'date', value: from, required: req })}${field('إلى', end, { type: 'date', value: many ? to : '' }).replace('<div class="field"', many ? '<div class="field"' : '<div class="field" hidden')}</div></div>`;
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-span] [data-sv]'); if (!b) return;
    const w = b.closest('[data-span]'), end = $(`[name="${w.dataset.span}"]`, w), many = b.dataset.sv === 'many'; segPick(b);
    if (!many) { w.dataset.was = end.value; end.value = ''; } else if (!end.value) end.value = w.dataset.was || '';
    end.closest('.field').hidden = !many; $('.row label', w).textContent = many ? 'من' : 'التاريخ'; fire(end);
  });
  // أيّام الأسبوع تُختار بلمسة. وما كُتب قديمًا بصيغة أخرى يُقرأ كما هو
  const daysField = (label, name, value) => { const on = daysIn(value);
    return `<div class="field" data-days><span class="lb">${esc(label)}</span><div class="seg wrap" role="group" aria-label="${esc(label)}">${[6, 0, 1, 2, 3, 4, 5].map(i =>
      `<button type="button" data-dy="${i}" class="${on.includes(i) ? 'on' : ''}" aria-pressed="${on.includes(i)}">${WEEK[i]}</button>`).join('')}</div>
      ${value && !on.length ? `<small class="muted">المكتوب من قبل: ${esc(value)}</small>` : ''}<input type="hidden" name="${name}" value="${esc(value ?? '')}"></div>`; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-dy]'); if (!b) return;
    const w = b.closest('[data-days]'), i = $('input', w), on = b.classList.toggle('on'); b.setAttribute('aria-pressed', on);
    i.value = $$('.on', w).map(x => WEEK[+x.dataset.dy]).join(' و'); fire(i);
  });
  // خانات لا معنى لها إلّا بعد جواب: تبقى مخفيّة حتّى يأتي الجواب
  const when = (b, test, ...names) => { const f = () => { const on = !!test(vals(b)); for (const n of names) { const x = $(`[name="${n}"]`, b)?.closest('.field,label'); if (x) x.hidden = !on; } };
    ['input', 'change'].forEach(k => b.addEventListener(k, f)); f(); };
  // اتّصالٌ بمن؟ قائمة واحدة لنوع المتابعة في كلّ التطبيق
  const FOLLOW = ['لقاء فردي', { v: 'اتصال', t: 'اتصال بالمتربّي' }, 'اتصال بالوليّ', 'زيارة', 'ملاحظة', 'تكليف'];
  // ما كُتب من قبل يُقترح، فلا يُكتب الاسم الواحد بصيغتين
  const suggest = (root, name, list) => { const i = $(`[name="${name}"]`, root), l = [...new Set(list.map(x => String(x ?? '').trim()).filter(Boolean))].slice(0, 60); if (!i || !l.length) return;
    $('#sg_' + name, root)?.remove(); const d = document.createElement('datalist'); d.id = 'sg_' + name; d.innerHTML = l.map(x => `<option value="${esc(x)}">`).join(''); i.after(d); i.setAttribute('list', d.id); i.autocomplete = 'off'; };
  const area = (label, name, value = '', ph = '') => `
    <div class="field"><label for="f_${name}">${esc(label)}</label>
    <textarea id="f_${name}" name="${name}" placeholder="${esc(ph)}">${esc(value)}</textarea></div>`;
  const select = (label, name, options, value) => `
    <div class="field"><label for="f_${name}">${esc(label)}</label>
    <select id="f_${name}" name="${name}">${options.map(o => {
      const v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o;
      return `<option value="${esc(v)}" ${String(v) === String(value ?? '') ? 'selected' : ''}>${esc(t)}</option>`;
    }).join('')}</select></div>`;
  /* ما لا يلزم للحفظ يُطوى تحت سطر واحد: النموذج قصير لمن يستعجل، وخاناته كلّها باقية لمن يريد. وعند التعديل يُفتح */
  const more = (html, open) => html.trim() ? `<details class="opt"${open ? ' open' : ''}><summary>تفاصيل أخرى <small>اختياريّة</small></summary>${html}</details>` : '';
  // «حفظ وإضافة المزيد»: يفرغ النموذج ويبقى الفوج أو الحلقة أو النادي كما اختير
  const again = (box) => { $$('input,textarea,select', box).forEach(i => { if (i.tagName === 'SELECT') { if (!/_id$|^cohort$/.test(i.name)) i.value = ([...i.options].find(o => o.defaultSelected) || i.options[0])?.value; } else if (i.type !== 'checkbox') i.value = i.defaultValue; });
    const n = $('input[required]', box); if (n) { n.value = ''; n.focus(); } box.scrollTop = 0;
    if (win?.body === box) { win.touched.clear(); win.first.clear(); $$('select', box).forEach(x => win.first.set(x, x.value)); } };
  const vals = (root) => {
    const o = {};
    $$('input,select,textarea', root).forEach(i => { if (i.name) o[i.name] = i.type === 'checkbox' ? i.checked : i.value; });
    return o;
  };


  /* ---------- استمارة النزول: البناء والقراءة (تُستعمل داخل التطبيق وفي شاشة الانتظار) ---------- */
  function visitFormHtml(v = {}, groups = [], mentorsOf = () => []) {
    const sc = v.scores || {}, nt = v.notes || {};
    const clubs = [...new Set(groups.map(g => g.club_name || '—'))];
    const gsel = `<div class="field"><label for="f_group_id">الفوج</label><select id="f_group_id" name="group_id" required>
      <option value="">اختر الفوج</option>${clubs.map(c => `<optgroup label="${esc(c)}">${groups.filter(g => (g.club_name || '—') === c)
        .map(g => `<option value="${esc(g.id)}" ${g.id === v.group_id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</optgroup>`).join('')}
      </select></div>`;
    const pick = (key) => `<div class="vf-pick" role="radiogroup">${VISIT_SCALE.map(o => `
      <label title="${esc(o.d)}"><input type="radio" name="s:${key}" value="${o.v}" ${+sc[key] === o.v ? 'checked' : ''}><span>${o.t}</span></label>`).join('')}
      <label class="na" title="لم يُلاحَظ أو لا ينطبق"><input type="radio" name="s:${key}" value="0" ${sc[key] ? '' : 'checked'}><span>—</span></label></div>`;
    return `<div class="vf">
      <div class="vf-meta">
        ${gsel}
        ${field('تاريخ النزول', 'date', { type: 'date', value: v.date || today(), max: today() })}
        <div class="field"><label for="f_mentor_name">اسم المربّي</label>
          <input id="f_mentor_name" name="mentor_name" list="vf-mentors" value="${esc(v.mentor_name || '')}"><datalist id="vf-mentors"></datalist></div>
        ${select('يوم اللقاء التربوي', 'day', [{ v: '', t: '—' }, ...VISIT_DAYS], fixDay(v.day) || '')}
        ${field('بداية اللقاء فعليًّا', 'start', { type: 'time', value: v.start || '' })}
        ${field('نهايته', 'end', { type: 'time', value: v.end || '' })}
        ${field('الحاضرون', 'present', { type: 'number', min: 0, value: v.present ?? '' })}
        ${field('المسجّلون في الفوج', 'enrolled', { type: 'number', min: 0, value: v.enrolled ?? '' })}
      </div>
      <details class="vf-help"><summary>سلّم القياس وكيف تُحسب النتيجة</summary>
        <ul>${VISIT_SCALE.map(o => `<li><b>${o.v} · ${o.t}:</b> ${o.d}</li>`).join('')}<li><b>(—):</b> لم يُلاحَظ أو لا ينطبق، فلا يدخل في الحساب.</li></ul>
        <p>نسبة كلّ قسم = مجموع درجاته ÷ أعلى درجاته الممكنة. والنتيجة العامّة متوسّط موزون:
        ${VISIT_SECTIONS.map(s => `${s.t} ${s.w}٪`).join('، ')}.
        التقدير: ${VISIT_BANDS.map(([m, t]) => m ? `${t} من ${m}٪` : `${t} دون 50٪`).join('، ')}.</p>
        <p>قِس كلّ بند بمؤشّره المكتوب تحته، لا بالانطباع العامّ؛ واكتب في الملاحظات الواقعة التي بنيت عليها الدرجة.</p></details>
      ${VISIT_SECTIONS.map((s, n) => `<fieldset class="vf-sec" data-sec="${s.k}">
        <legend><span class="vf-n">${n + 1}</span>${esc(s.t)} <small>وزنه ${s.w}٪</small><output data-out="${s.k}"></output></legend>
        ${s.items.map(it => `<div class="vf-it"><div class="vf-q"><b>${esc(it.t)}</b><small>${esc(it.i)}</small></div>${pick(s.k + '.' + it.k)}</div>`).join('')}
        ${area('ملاحظات أخرى', 'n:' + s.k, nt[s.k] || '', 'الوقائع التي بُنيت عليها الدرجات، وما لم يرد في البنود')}
      </fieldset>`).join('')}
      <fieldset class="vf-sec"><legend><span class="vf-n">${VISIT_SECTIONS.length + 1}</span>الخلاصة</legend>
        ${area('نقاط القوّة', 'strengths', v.strengths || '', 'ما يُثنى عليه ويُحافظ عليه')}
        ${area('ما يحتاج تحسينًا', 'improve', v.improve || '')}
        ${area('التوصيات والتوجيهات', 'recs', v.recs || '', 'توجيهات عملية محدّدة بموعد إن أمكن')}
      </fieldset>
      <div class="vf-live" aria-live="polite"></div>
    </div>`;
  }
  function visitRead(root) {
    const o = { scores: {}, notes: {} };
    $$('input,select,textarea', root).forEach(i => {
      if (!i.name) return;
      if (i.name.startsWith('s:')) { if (i.checked && +i.value) o.scores[i.name.slice(2)] = +i.value; return; }
      if (i.name.startsWith('n:')) { o.notes[i.name.slice(2)] = i.value; return; }
      if (i.type !== 'radio') o[i.name] = i.value;
    });
    return o;
  }
  // استمارة زيارة الحلقة: الحلقة وتاريخها، وخمسة بنود، وتوصية
  function circleVisitHtml(v = {}, circles = []) {
    const sc = v.scores || {};
    return `<div class="vf"><div class="vf-meta">${select('الحلقة', 'circle_id', [...(circles.length > 1 ? [{ v: '', t: 'اختر الحلقة' }] : []), ...circles.map(c => ({ v: c.id, t: [c.name, c.teacher].filter(Boolean).join(' · ') }))], v.circle_id || '')}
        ${field('تاريخ الزيارة', 'date', { type: 'date', value: v.date || today(), max: today() })}</div>
      <fieldset class="vf-sec">${CIRCLE_VISIT.map(it => `<div class="vf-it"><div class="vf-q"><b>${esc(it.t)}</b><small>${esc(it.i)}</small></div><div class="vf-pick" role="radiogroup" aria-label="${esc(it.t)}">${VISIT_SCALE.map(o => `
        <label title="${esc(o.d)}"><input type="radio" name="s:${it.k}" value="${o.v}" ${+sc[it.k] === o.v ? 'checked' : ''}><span>${o.t}</span></label>`).join('')}
        <label class="na" title="لم يُلاحَظ"><input type="radio" name="s:${it.k}" value="0" ${sc[it.k] ? '' : 'checked'}><span>—</span></label></div></div>`).join('')}</fieldset>
      ${area('توصية واحدة للمعلّم', 'recs', v.recs || '', 'أهمّ ما يعمل به في الأسابيع القادمة')}
      <div class="vf-live" aria-live="polite"></div></div>`;
  }
  function circleVisitWire(root) {
    const live = () => { const t = circleVisitScore(visitRead(root).scores), b = visitBand(t); $('.vf-live', root).innerHTML = t == null ? '<span class="muted">قيّم البنود لتظهر النتيجة</span>' : `النتيجة <b>${t}٪</b> <span class="tag ${b[2]}">${b[1]}</span>`; };
    root.addEventListener('change', live); live();
  }
  // يربط الحساب الحيّ واقتراح أسماء المربّين بالاستمارة بعد عرضها
  function visitWire(root, mentorsOf = () => []) {
    const live = () => {
      const r = visitScore(visitRead(root).scores);
      for (const s of VISIT_SECTIONS) { const o = $(`[data-out="${s.k}"]`, root); if (o) o.textContent = r.sections[s.k] == null ? '' : r.sections[s.k] + '٪'; }
      const b = visitBand(r.total);
      $('.vf-live', root).innerHTML = r.total == null ? '<span class="muted">قيّم البنود لتظهر النتيجة</span>'
        : `النتيجة العامّة <b>${r.total}٪</b> <span class="tag ${b[2]}">${b[1]}</span>`;
    };
    const ms = () => { const dl = $('#vf-mentors', root); if (dl) dl.innerHTML = mentorsOf($('[name=group_id]', root).value).map(n => `<option value="${esc(n)}">`).join(''); };
    root.addEventListener('change', live); live();
    $('[name=group_id]', root)?.addEventListener('change', ms); ms();
  }

  const readOnly = () => !state.writable;
  const canEditStructure = () => state.writable;
  const is = (...r) => r.some(has);

  async function loadRefs() {
    const [clubs, groups, axes, ward] = await Promise.all([
      rowsOf('clubs'), rowsOf('groups'), rowsOf('axes'), api.get('/config/ward')
    ]);
    const off = (c) => c.status === 'متوقف' ? 1 : 0;
    state.clubs = clubs.sort((a, b) => off(a) - off(b) || a.name.localeCompare(b.name, 'ar', { numeric: true }));
    state.groups = groups.map(g => ({ ...g, meeting_day: fixDay(g.meeting_day), meeting_time: softTime(g.meeting_time) || g.meeting_time, club_name: clubs.find(c => c.id === g.club_id)?.name || '—' }))
      .sort((a, b) => (a.club_name + a.name).localeCompare(b.club_name + b.name, 'ar', { numeric: true }));
    state.axes = axesOr(axes).filter(a => a.active !== 0).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    state.ward = (Array.isArray(ward?.items) && ward.items.length ? ward.items : WARD_DEFAULT).map(it => ({ ...it, mode: modeOf(it) }));
    state.scale = Array.isArray(ward?.scale) && ward.scale.length >= 2 ? ward.scale : SCALE_DEFAULT;
    state.hijri = hjAdj(ward?.hijri);
    state.off = cleanOff(ward?.off); state.live = cleanLive(ward?.live); state.ramx = ward?.ramx || {};
    await zadForHeads();
  }
  // في النادي حلقة: يُفتح الزاد لرئيسه ومتابعه من نفسه، فلا ينتظران أن يُؤشَّر لهما. والخادم يأذن لهما أصلًا (rules.sql)
  async function zadForHeads() {
    if (state.admin || !CLUB_HEADS.some(has) || okModule('zad')) return;
    if ((await rowsOf('circles').catch(() => [])).some(c => c.club_id && c.club_id === state.user.club_id)) state.scope.modules.push('zad');
  }
  // قوائم الإضافة: الأفواج العاملة، ومعها فوج السجلّ المفتوح إن كان متوقّفًا
  const groupOptions = (cur) => state.groups.filter(g => !groupOff(g) || g.id === cur).map(g => ({ v: g.id, t: `${g.name} · ${g.club_name}` }));
  // والمحور المسجَّل من قبل يبقى خيارًا وإن حُذف من القائمة، فلا يمحوه حفظ الحصة
  const axisOptions = (cur, ram) => [{ v: '', t: '—' }, ...(ram ? (Murtaqa.ramadan?.AXES || []).map(a => ({ v: a.t, t: a.t })) : []), ...state.axes.map(a => ({ v: a.name, t: a.name })),
    ...(cur && !state.axes.some(a => a.name === cur) && !(ram && Murtaqa.ramadan?.AXES.some(a => a.t === cur)) ? [{ v: cur, t: cur + ' (ليس في القائمة)' }] : [])];
  const dayOptions = (cur) => [{ v: '', t: 'لم يُحدَّد' }, ...['السبت', ...WEEK.slice(0, 6)], ...(cur && dayIdx(cur) === undefined ? [cur] : [])];

  /* ---------- التوجيه ---------- */
  const routes = {};
  const defRoute = (n, fn) => { routes[n] = fn; };
  // الهويّة البصريّة: لكلّ صفحةٍ مشروعها، فتأخذ ألوانه وشعاره
  const MOD_ID = { murtaqa: ['مُرتقى', 'منظومة العمل التربوي'], manhal: ['مَنهل', 'العملية التربوية'], zad: ['الزاد', 'لتحفيظ القرآن الكريم'],
    rawahil: ['مدرسة الرواحل', 'تكوين المربّين'], sabili: ['هذه سبيلي', ''], nour: ['مركز النور التربوي', 'المحاضن والمواسم التربوية'],
    awtad: ['أوتاد', 'للنشاطات والرحلات'] };
  const VIEW_MOD = { dashboard: 'manhal', sessions: 'manhal', members: 'manhal', groups: 'manhal', reports: 'manhal', session: 'manhal',
    group: 'manhal', ramadan: 'manhal', monthly: 'manhal', parents: 'manhal', club_monthly: 'manhal', ready: 'manhal', cell: 'manhal', cell_report: 'manhal',
    zad: 'zad', zad_session: 'zad', zad_student: 'zad', rawahil: 'rawahil', sabili: 'sabili', nour: 'nour', nour_meet: 'nour', sab_visit: 'sabili', awtad: 'awtad' };
  const modOf = (view, arg) => view === 'rowdoc' ? (String(arg || '').startsWith('circle_sessions:') ? 'zad' : 'rawahil') : (VIEW_MOD[view] || 'murtaqa');
  const modLogo = (k, cls = 'logo') => `<img class="${cls}" src="logos/${k}-mark.webp" alt="" onerror="this.remove()">`;
  function paintMod(view, arg) {
    const k = modOf(view, arg), [nm, sub] = MOD_ID[k];
    document.documentElement.dataset.proj = k;
    const br = $('.brand');
    if (br && br.dataset.proj !== k) {
      br.dataset.proj = k;
      br.innerHTML = `${modLogo(k)}<span>${nm}</span> <small>${k === 'murtaqa' ? sub : `${sub ? sub + ' · ' : ''}ضمن منظومة مُرتقى`}</small>`;
    }
  }
  const LOGO = modLogo('murtaqa');
  const NAV = [
    { k: 'hub', t: 'الرئيسية', i: 'home' }, { k: 'inbox', t: 'مهامّي', i: 'bell' },
    { k: 'dashboard', t: 'اللوحة', i: 'grid' }, { k: 'tasks', t: 'متابعة المتربّين', i: 'check' },
    { k: 'alerts', t: 'الملاحظات والتنبيهات', i: 'send' },
    { k: 'sessions', t: 'الحصص', i: 'calendar', sec: 'العمل التربوي' },
    { k: 'ramadan', t: 'رمضان', i: 'moon', only: () => !!ramOf(today(), 45, 10) },
    { k: 'zad', get t() { return has('quran_head') ? 'الحلقات' : 'حلقتي'; }, i: 'mushaf', only: () => !state.admin && ['circle_teacher', 'quran_head'].some(has) },
    { k: 'members', t: 'المتربّون', i: 'users' }, { k: 'groups', t: 'الأفواج', i: 'layers' },
    { k: 'clubs', t: 'النوادي', i: 'building' }, { k: 'cell', t: 'الخليّة', i: 'path', sec: 'التقارير والتقييم' },
    { k: 'visits', t: 'النزول الميداني', i: 'clip' }, { k: 'reports', t: 'التقارير', i: 'chart' },
    { k: 'office', t: 'مكتبي', i: 'brief', sec: 'مكتب النادي' }, { k: 'meetings', t: 'الاجتماعات', i: 'users' },
    { k: 'activities', t: 'رزنامة الأنشطة', i: 'flag' }, { k: 'creports', t: 'تقارير المكتب', i: 'clip' }, { k: 'ceval', t: 'تقييم النادي', i: 'chart' },
    { k: 'tg', t: 'الإعلام', i: 'send' }, { k: 'duty', t: 'المداومة', i: 'key' }, { k: 'guide', t: 'دليل النادي', i: 'book' }, { k: 'roles', t: 'الأدوار والمسارات', i: 'path' },
    { k: 'library', t: 'المكتبة والتحضير', i: 'book', sec: 'العلم والتحضير' },
    { k: 'access', t: 'الصلاحيات', i: 'users', sec: 'الإدارة' },
    { k: 'settings', t: 'الإعدادات', i: 'gear' }
  ];
  // والباقي كلّه في «المزيد». والمربّي أحوج إلى أسماء متربّيه منه إلى لوحة الأرقام
  const TABS = ['hub', 'inbox', 'dashboard', 'sessions', 'zad'], FIELD_TABS = ['hub', 'sessions', 'zad', 'members', 'inbox'];
  // عضو المكتب: صفحة عمله أمام إبهامه، لا داخل «المزيد»
  const POST_TAB = { activities: 'activities', media: 'tg', duty: 'duty', sabili_lead: 'sabili', training: 'rawahil', awtad_lead: 'awtad', secretary: 'creports', circle_teacher: 'zad', quran_head: 'zad' };
  const TAB_T = { activities: 'الأنشطة', creports: 'التقارير' };
  // المشاريع ليست في القائمة الجانبيّة، فلها هنا اسمها ورمزها
  const TAB_X = { rawahil: { t: 'المدرسة', i: 'book' }, sabili: { t: 'هذه سبيلي', i: 'path' }, awtad: { t: 'أوتاد', i: 'flag' } };
  const tabKeys = () => { if (fieldOnly()) return FIELD_TABS;
    const own = [...new Set(Object.keys(POST_TAB).filter(has).map(r => POST_TAB[r]))];
    return !state.admin && own.length && !['followup', 'club_manager', 'club_followup', 'mentor', 'assistant'].some(has) ? ['hub', ...own.slice(0, 2), 'meetings', 'inbox'].filter((k, i, a) => a.length < 5 || k !== 'meetings') : TABS; };

  /* طيّ ما لا يُحتاج إليه الآن على الهاتف وحده: الحقول تبقى في الصفحة فيقرؤها الحفظ، والعنوان يفتحها، وما فُتح يبقى مفتوحًا بعد إعادة الرسم.
     العنصر [data-fold]، وعنوانه .fh، وزرّه .fh-b، وخلاصته .fh-s. sum: خلاصة حيّة تُحسب من الحقول، وبدونها يُقال إنّه عُدّل */
  const foldMem = new Map();
  const isPhone = () => matchMedia('(max-width:600px)').matches;
  const foldSet = (scope, key, on) => foldMem.set(scope + '|' + key, on);
  const folds = (root, scope, { sum = null, one = false } = {}) => {
    const els = [...root.querySelectorAll('[data-fold]')];
    const head = (el) => el.querySelector('.fh'), btn = (el) => el.querySelector('.fh-b');
    const paint = (el) => { const s = el.querySelector('.fh-s'); if (s && sum) s.innerHTML = sum(el); };
    const set = (el, on, see) => {
      el.classList.toggle('shut', !on); btn(el)?.setAttribute('aria-expanded', on); foldSet(scope, el.dataset.fold, on); paint(el);
      if (on && one) els.forEach(x => { if (x !== el && !x.classList.contains('shut')) set(x, false); });
      if (on && see) el.scrollIntoView({ block: 'start' });
    };
    els.forEach(el => {
      const was = foldMem.get(scope + '|' + el.dataset.fold), on = was ?? el.hasAttribute('data-open');
      el.classList.toggle('shut', !on); btn(el)?.setAttribute('aria-expanded', on); paint(el);
      head(el).addEventListener('click', (e) => { if (!isPhone()) return; const b = e.target.closest('button,a,input,select,textarea,label'); if (b && b !== btn(el)) return;
        set(el, el.classList.contains('shut'), one); });
      if (!sum) ['input', 'change'].forEach(ev => el.addEventListener(ev, () => { const s = el.querySelector('.fh-s'); if (s) s.innerHTML = '<span class="tag warn">عُدّل ولم يُحفظ</span>'; }));
    });
    // خطأ في حقل مطويّ: يُفتح ما هو فيه
    const forMsg = (msg) => { const q = [...String(msg).matchAll(/«([^»]+)»/g)].map(x => x[1]), low = String(msg);
      const el = els.find(x => x.classList.contains('shut') && [...x.querySelectorAll('input,textarea')].some(f => q.includes(f.value.trim()))
        || x.classList.contains('shut') && [...x.querySelectorAll('.field label')].some(l => l.textContent.trim() && low.startsWith(l.textContent.trim())));
      if (el && isPhone()) set(el, true, true); };
    return { set, els, forMsg };
  };
  /* عمل لم يُحفظ في الصفحة المفتوحة: hold({ save }) تُرجع أداة تعلّم التعديل والحفظ، ويُسأل صاحبها قبل الخروج.
     وزرّ الرجوع في الهاتف يُعترض بخطوة في سجلّ التصفّح، وإغلاق النافذة بتنبيه المتصفّح. */
  let held = null;
  const unsaved = () => !!(held && held.n);
  function hold({ save, paint, back = 'sessions', extra }) {
    const h = held = { n: 0, save, back, trap: false, extra, touch() { h.n++; paint(true); h.d?.later();
      if (!h.trap && held === h) h.trap = guard(); } };
    return {
      touch: h.touch,
      count: () => h.n,
      clean(n) { if (n === undefined || n === h.n) { h.n = 0; h.d?.drop(true); paint(false); } }
    };
  }
  /* ما كُتب ولم يُحفظ يبقى نسخةً على هذا الجهاز وحده: فإن أغلق الهاتف الصفحة من نفسه (مكالمة، ذاكرة ممتلئة، بطّاريّة) عاد عند فتحها.
     تُمحى بالحفظ، وبالخروج دون حفظ عن قصد، وبالخروج من الحساب، وبعد ثلاثة أيّام. ولا يُستعاد حقلٌ تغيّر في الخادم بعد كتابتها. */
  const DR = 'mq_draft|', dkey = (s) => DR + pageOwner() + '|' + s;
  const drKeys = () => { try { return Object.keys(localStorage).filter(k => k.startsWith(DR)); } catch { return []; } };
  function drafter(root, key, extra) {
    const list = () => { const seen = {}; return $$('input,select,textarea', root).filter(e => !['search', 'file', 'password', 'button'].includes(e.type) && !e.matches('[data-q],[id^=f_inv]')).map(e => {
      const own = e.name || e.id || '', near = own && e.type === 'radio' ? '' : Object.values(e.closest('[data-m],[data-st],[data-dc],[data-ag],[data-ev],[data-g]')?.dataset || {}).join();
      let k = [e.tagName, own, e.type === 'radio' ? e.value : '', Object.entries(e.dataset).join(), near].join('~'); const n = seen[k] = (seen[k] || 0) + 1; return [k + '~' + n, e]; }); };
    const val = (e) => e.type === 'checkbox' || e.type === 'radio' ? (e.checked ? 1 : 0) : e.value;
    const snap = () => Object.fromEntries(list().map(([k, e]) => [k, val(e)]));
    const x = () => extra ? JSON.stringify(extra.get()) : '';
    let base = snap(), bx = x(), t = 0, on = true;
    const o = {
      flush() { clearTimeout(t); t = 0; if (!on || !root.isConnected) return;
        const d = {}, now = snap(); for (const k in now) if (now[k] !== base[k]) d[k] = [base[k] ?? null, now[k]];
        const nx = x(); try { if (!Object.keys(d).length && nx === bx) localStorage.removeItem(key);
          else localStorage.setItem(key, JSON.stringify({ t: Date.now(), d, x: nx === bx ? undefined : [bx, nx] })); } catch { /* الجهاز ممتلئ أو يمنع الحفظ */ } },
      later() { if (!t && on) t = setTimeout(o.flush, 500); },
      drop(rebase) { clearTimeout(t); t = 0; try { localStorage.removeItem(key); } catch { /* لا شيء */ } if (rebase) { base = snap(); bx = x(); } else on = false; },
      restore() {
        let s = null; try { s = JSON.parse(localStorage.getItem(key) || 'null'); } catch { /* لا شيء */ }
        if (!s || Date.now() - s.t > 3 * 864e5) return null;
        let did = 0, skip = 0; const hit = [];
        if (s.x) { if (s.x[0] === bx) { extra?.set(JSON.parse(s.x[1])); did++; } else if (s.x[1] !== bx) skip++; }
        const now = Object.fromEntries(list());
        for (const k in s.d) { const e = now[k], [was, v] = s.d[k]; if (!e || e.disabled && !e.closest('[hidden]')) { skip++; continue; }
          const c = val(e); if (c === v) continue; if (was !== null && c !== was) { skip++; continue; }
          if (e.type === 'checkbox' || e.type === 'radio') e.checked = !!v; else e.value = v;
          did++; if (e.type !== 'radio' || v) hit.push(e); }
        Murtaqa.restoring = true;
        try { for (const e of hit) for (const ev of ['input', 'change']) e.dispatchEvent(new Event(ev, { bubbles: true })); } finally { Murtaqa.restoring = false; }
        return did ? { t: s.t, skip } : (o.drop(true), null);
      }
    };
    return o;
  }
  // سطر يخبر بما استُعيد، وزرّ يتركه
  function draftNote(at, r, undo) {
    const d = new Date(r.t), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const el = document.createElement('div'); el.className = 'msg info draft-n'; el.setAttribute('role', 'status');
    el.innerHTML = `<span>استعدنا ما كتبته ${iso === today() ? 'اليوم' : esc(dt(iso))} الساعة <bdi>${hm}</bdi> ولم تحفظه. راجعه ثمّ احفظ.${r.skip ? ' وبعضه لم يُستعد لأنّ الصفحة تغيّرت بعده.' : ''}</span> <button type="button" class="btn-link">اتركه</button>`;
    $('button', el).onclick = undo; at(el);
  }
  function heldDraft(view) {
    const h = held; if (!h || h.d) return;
    h.d = drafter(view, dkey(state.view + '|' + (state.arg ?? '') + '|' + ($('.phead h1', view)?.textContent || '') + '|' + ($('.phead .sub', view)?.textContent || '').slice(0, 90)), h.extra);
    const r = h.d.restore(); if (!r) return;
    if (!h.n) h.touch();
    draftNote((el) => { const p = $('.phead', view); if (p) p.after(el); else view.prepend(el); }, r, () => { h.d.drop(); h.n = 0; held = null; render(); });
  }
  const flushDrafts = () => { held?.n && held.d?.flush(); win?.d?.flush(); };
  addEventListener('pagehide', flushDrafts); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushDrafts(); });
  for (const k of drKeys()) try { if (Date.now() - JSON.parse(localStorage.getItem(k)).t > 3 * 864e5) localStorage.removeItem(k); } catch { localStorage.removeItem(k); }
  let asking = false;
  function askLeave(then) {
    if (asking) return; asking = true;
    const h = held, root = document.createElement('div');
    root.innerHTML = `<div class="modal-bg" id="leave-ask"><div class="modal" role="alertdialog" aria-label="لم تُحفظ بعد" style="max-width:420px">
      <header><h3>لم تُحفظ بعد</h3></header><div class="body"><p style="margin:0">سجّلت في هذه الصفحة ما لم يُحفظ. ماذا تريد؟</p></div>
      <div class="foot"><button data-s>احفظ واخرج</button><button class="btn-2" data-b>ابقَ في الصفحة</button><button class="btn-danger" data-l>اخرج دون حفظ</button></div></div></div>`;
    document.body.appendChild(root);
    const close = () => { root.remove(); asking = false; };
    root.querySelector('[data-b]').onclick = close;
    root.querySelector('[data-l]').onclick = () => { close(); h.d?.drop(); held = null; then(); };
    root.querySelector('[data-s]').onclick = async (e) => { e.target.disabled = true; const ok = await h.save(); close(); if (ok && !h.n) { held = null; then(); } };
    root.querySelector('[data-s]').focus();
  }
  // ما يعيد رسم الصفحة (تغيير النادي أو الشهر) يسأل عمّا لم يُحفظ، كالخروج منها
  const leave = (then) => { if (unsaved()) askLeave(then); else then(); };
  addEventListener('beforeunload', (e) => { if (unsaved() || winDirty()) { e.preventDefault(); e.returnValue = ''; } });
  /* زرّ الرجوع: كلّ صفحة خطوة في سجلّ التصفّح، تحمل اسمها وعمقها وصاحبها. فالرجوع يعود صفحةً واحدة، وتحديث المتصفّح يبقى في الصفحة نفسها.
     وخطوة mqHold فوق الصفحة تحرس ما لم يُحفظ. */
  const pageOwner = () => (state.myId || '') + '|' + (window.MurtaqaCloud?.orgKey?.() || '');
  const here = (n) => ({ mq: { v: state.view, a: state.arg, n, o: pageOwner() } });
  const samePage = (q) => !!q && q.v === state.view && (q.a ?? null) === (state.arg ?? null);
  let depth = 0;
  const mark = () => { const st = here(depth); st.mq.y = Math.round(scrollY); return st; };
  // خطوة حراسة واحدة فوق الصفحة لا أكثر؛ وتحمل اسم صفحتها، فيبقى التحديث في مكانه
  function guard() { if (!state.ready) return false; if (history.state?.mqHold) return true;
    try { const st = mark(); history.replaceState(st, ''); history.pushState({ mqHold: 1, at: st.mq }, ''); return true; } catch { return false; } }
  const step = (rep) => { try { if (rep) history.replaceState(here(depth), ''); else history.pushState(here(++depth), ''); } catch { /* لا شيء */ } };
  function firstStep() {
    const q = history.state?.mq || history.state?.at;
    if (q && samePage(q) && q.o === pageOwner()) { depth = q.n || 0; return; }
    depth = 0;
    // فُتح على غير الرئيسيّة (إشعار): الرجوع يمرّ بالرئيسيّة قبل الخروج
    if (state.view !== 'hub') { const v = state.view, a = state.arg; state.view = 'hub'; state.arg = null; step(true); state.view = v; state.arg = a; step(); } else step(true);
  }
  addEventListener('popstate', (e) => {
    const q = e.state?.mq, box = $$('.modal-bg').find(x => x.id !== 'leave-ask' && !x.closest('#modal-root'));
    // نافذة مفتوحة: الرجوع يغلقها هي، وتبقى الصفحة
    const stay = () => { if (!samePage(q)) step(); };
    if (state.ready && !asking && !win?.asking) {
      if (box) { $('[data-n]', box)?.click(); return stay(); }
      if ($('.more-sheet')) { closeMore(); return stay(); }
      if ($('#modal-root')?.innerHTML && !winDirty()) { if (win) win.trap = false; $('#modal-root').innerHTML = ''; return stay(); }
    }
    if (win && win.trap && win.body.isConnected) {
      win.trap = false;
      if (!winDirty()) return win.close();
      win.trap = guard();
      return askClose();
    }
    if (!held?.n) {
      if (held) held.trap = false;
      if (!state.ready || !q) return;
      if (samePage(q)) return history.back();   // كانت فوقها خطوة حراسة انتهى أمرها
      depth = q.n || 0; state.view = q.v; state.arg = q.a ?? null; const y = q.y || 0;
      return void render().then(() => { if (samePage(q)) window.scrollTo({ top: y }); });
    }
    held.trap = guard();
    const back = held.back;
    askLeave(() => { if (depth > 0) return history.go(-2); go(allowedViews().includes(back) ? back : 'hub'); });
  });

  function go(view, arg, rep) {
    if (unsaved()) return askLeave(() => go(view, arg, rep));
    if (!allowedViews().includes(view)) { toast('هذا خارج نطاق صلاحيتك', 'err'); view = 'hub'; arg = null; }
    const hold = !!history.state?.mqHold, same = samePage({ v: view, a: arg ?? null });
    if (!hold && !same && !rep) try { history.replaceState(mark(), ''); } catch { /* لا شيء */ }
    state.view = view; state.arg = arg ?? null;
    if (!same) { if (hold && !rep) depth++; step(hold || rep); used(state.view); }
    if (same) window.scrollTo({ top: 0 });   // والصفحة الجديدة تبدأ من أعلاها حين تُعرض
    return render();
  }

  // «نبّه» يحتاج إلى حسابات وقاعدة تحمي الرسائل، فهو في الموقع وحده
  const alertsOn = () => !!(window.MurtaqaCloud || window.MQ_ALERTS) && !!state.myId && !onlyRaheel();
  function allowedViews() { const v = viewsOf(); if (alertsOn()) v.push('alerts'); return v; }
  function viewsOf() {
    if (onlyRaheel()) return ['hub', 'visits', 'visit', 'about', 'ops'];
    const OFF = ['office', 'meetings', 'meeting', 'activities', 'activity', 'creports', 'creport', 'ceval', 'guide'];
    const tg = MEDIA && (state.admin || ['followup', 'club_manager', 'media'].some(has));
    const duty = state.admin || ['followup', 'club_manager', 'secretary', 'duty'].some(has);
    if (officeOnly()) {
      const v = ['hub', 'inbox', 'tasks', ...OFF, 'roles', 'about', 'ops', 'library', 'lesson', 'prep', 'rowdoc'];
      if (tg) v.push('tg'); if (duty) v.push('duty');
      for (const k of ['rawahil', 'sabili', 'nour', 'awtad']) if (okModule(k)) v.push(k);
      if (okModule('sabili')) v.push('sab_visit'); if (okModule('nour')) v.push('nour_meet');
      if (has('circle_teacher') || has('quran_head')) v.push('zad', 'zad_session', 'zad_student', ...(has('quran_head') ? ['visits', 'visit'] : []));
      return v;
    }
    if (teacherOnly()) return ['hub', 'inbox', 'zad', 'zad_session', 'zad_student', 'tasks', 'visits', 'visit', 'roles', 'about', 'ops'];
    const v = ['hub', 'inbox', 'tasks', 'visits', 'visit', 'guide', 'activities', 'activity'];
    if (inOffice()) v.push(...OFF.filter(x => !v.includes(x)));
    if (tg) v.push('tg'); if (duty) v.push('duty');
    if (okModule('manhal')) v.push('dashboard', 'sessions', 'members', 'groups', 'reports', 'session', 'group', 'monthly', 'parents', 'ramadan');
    if (state.admin || state.scope.all) v.push('clubs');
    if (okModule('manhal') && (state.admin || state.scope.all || (state.scope.clubLevel && state.scope.clubs.length))) v.push('club_monthly', 'ready');
    if (okModule('manhal') && (state.admin || ['followup', 'club_followup', 'club_manager'].some(has))) v.push('cell', 'cell_report');
    if (state.admin) v.push('settings', 'access');
    for (const k of ['zad', 'rawahil', 'sabili', 'nour', 'awtad']) if (okModule(k)) v.push(k);
    if (okModule('zad')) v.push('zad_session', 'zad_student');
    if (okModule('nour')) v.push('nour_meet');
    if (okModule('sabili')) v.push('sab_visit');
    v.push('rowdoc', 'library', 'lesson', 'prep', 'roles', 'about', 'ops');
    return v;
  }

  const hooks = {};

  // الأقسام المطويّة افتراضيًّا: ما بعُد عن صفة صاحب الحساب. الإدارة والمتابع المركزي يرون الأقسام كلّها مفتوحة.
  function navFold(items) {
    const secs = [...new Set(items.map(n => n.s).filter(Boolean))];
    let saved = {}; try { saved = JSON.parse(localStorage.getItem('mq-navfold') || '{}'); } catch { /* لا تخزين */ }
    const main = new Set();
    if (state.admin || has('followup')) secs.forEach(x => main.add(x));
    if (['mentor', 'assistant', 'club_manager', 'club_followup', 'module_lead', 'awtad_lead', 'circle_teacher', 'quran_head'].some(has)) { main.add('العمل التربوي'); main.add('التقارير والتقييم'); }
    if (inOffice()) main.add('مكتب النادي');
    if (['mentor', 'assistant', 'module_lead'].some(has)) main.add('العلم والتحضير');
    const cur = (() => { let s0 = ''; for (const n of NAV) { if (n.sec) s0 = n.sec; if (n.k === state.view) return s0; } return ''; })();
    const out = {};
    for (const x of secs) out[x] = x === cur ? false : (x in saved ? !!saved[x] : !main.has(x) && items.filter(n => n.s === x).length > 1);
    return out;
  }

  function renderShell() {
    const allow = allowedViews();
    // كلّ صفحة تتبع قسمها ولو لم يظهر أوّل القسم لصاحب الحساب؛ وتُطوى الأقسام البعيدة عن عمله، ويبقى فتحها بنقرة
    let secNow = '';
    const items = NAV.map(n => { if (n.sec) secNow = n.sec; return { ...n, s: secNow }; }).filter(n => allow.includes(n.k) && (!n.only || n.only()));
    const fold = navFold(items);
    let last = null;
    $('#nav').innerHTML = items.map(n => {
      const h = n.s && n.s !== last ? `<div class="nav-sec${fold[n.s] ? ' folded' : ''}" data-sec="${esc(n.s)}" role="button" tabindex="0" aria-expanded="${fold[n.s] ? 'false' : 'true'}">${n.s}<i aria-hidden="true"></i></div>` : '';
      last = n.s;
      return `${h}<button data-k="${n.k}" ${n.s ? `data-in="${esc(n.s)}"` : ''} class="${n.s && fold[n.s] ? 'nav-hid' : ''}">${icon(n.i)}<span>${n.t}</span></button>`;
    }).join('');
    $$('#nav button').forEach(b => b.onclick = () => go(b.dataset.k));
    $$('#nav [data-sec]').forEach(h => h.onclick = h.onkeydown = (e) => {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      const k = h.dataset.sec, open = h.classList.toggle('folded');
      h.setAttribute('aria-expanded', open ? 'false' : 'true');
      $$(`#nav button[data-in="${k}"]`).forEach(b => b.classList.toggle('nav-hid', open));
      try { const m = JSON.parse(localStorage.getItem('mq-navfold') || '{}'); m[k] = open; localStorage.setItem('mq-navfold', JSON.stringify(m)); } catch { /* لا تخزين */ }
    });
    $('#tabbar').innerHTML = tabKeys().filter(k => allow.includes(k) && (NAV.find(x => x.k === k) || TAB_X[k]) && (NAV.find(x => x.k === k)?.only?.() ?? true)).slice(0, fieldOnly() ? 4 : 5).map(k => {
      const n = NAV.find(x => x.k === k) || TAB_X[k];
      return `<button data-k="${k}">${icon(n.i)}<span>${tabKeys() === TABS || fieldOnly() ? n.t : TAB_T[k] || n.t}</span></button>`;
    }).join('') + `<button data-more aria-haspopup="dialog">${icon('menu')}<span>المزيد</span></button>`;
    $$('#tabbar button[data-k]').forEach(b => b.onclick = () => go(b.dataset.k));
    $('#tabbar [data-more]').onclick = openMore;
    $('#who').innerHTML = `<button type="button" class="btn-2 btn-s" id="gsearch" title="بحث شامل" aria-label="بحث شامل">${icon('search')}</button><span><b>${esc(state.user.full_name)}</b><small class="role">${esc(state.user.role_label)}</small></span><button type="button" class="th-btn" data-theme-btn></button>`;
    const gsb = $('#gsearch');
    if (gsb) gsb.onclick = () => hooks.search && hooks.search();
    $('#who [data-theme-btn]').onclick = () => setTheme(curTheme() === 'dark' ? 'light' : 'dark');
    paintTheme();
    window.MurtaqaCloud?.decorate?.($('#who'));
    paintOrg();
    const br = $('.brand');
    if (br) { br.dataset.proj = ''; br.onclick = () => go('hub'); paintMod(state.view, state.arg); }
  }

  /* أين أنا؟ سطر ثابت تحت الرأس في كلّ صفحة: اسم المنظومة، وتنبيه إن كانت بياناتها وهميّة، فلا تُكتب بيانات حقيقيّة في غير مكانها */
  const orgNow = () => window.MurtaqaCloud?.orgNow ? window.MurtaqaCloud.orgNow() : { name: 'نسخة Claude', note: 'بياناتها منفصلة عن الموقع', kind: 'trial' };
  function paintOrg() {
    const bar = $('.topbar'), o = orgNow(); $('#orgline')?.remove(); if (!bar || !o) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'orgline'; b.className = 'orgline' + (o.kind ? ' ' + o.kind : '');
    b.innerHTML = `<i aria-hidden="true"></i><b>${esc(o.name)}</b>${o.note ? `<span>${esc(o.note)}</span>` : ''}`;
    b.setAttribute('aria-label', `المنظومة الحاليّة: ${o.name}${o.note ? '، ' + o.note : ''}`);
    if (window.MurtaqaCloud?.accountSheet) b.onclick = () => window.MurtaqaCloud.accountSheet(); else b.disabled = true;
    bar.appendChild(b);
  }

  /* الوضعان: النهاري والليلي. يتبع الجهاز حتى يختار المستخدم، ثم يُحفظ اختياره */
  const THEME_KEY = 'mq-theme';
  const curTheme = () => document.documentElement.dataset.theme
    || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function paintTheme() {
    const dark = curTheme() === 'dark';
    $$('[data-theme-btn]').forEach(b => {
      b.innerHTML = `${icon(dark ? 'sun' : 'moon')}<span>${dark ? 'الوضع النهاري' : 'الوضع الليلي'}</span>`;
      b.setAttribute('aria-label', dark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي');
      b.title = b.getAttribute('aria-label');
    });
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#120F22' : '#FBF7EE');
  }
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem(THEME_KEY, t); } catch { /* المتصفّح يمنع الحفظ: يبقى للجلسة */ }
    paintTheme();
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', paintTheme);

  /* ما يفتحه صاحب الجهاز كثيرًا، يُعرض في أوّل «المزيد». يُحفظ في جهازه وحده */
  const useKey = () => 'mq-use-' + (state.myId || '');
  const useOf = () => { try { return JSON.parse(localStorage.getItem(useKey()) || '{}') || {}; } catch { return {}; } };
  const used = (v) => { const k = PARENT[v] || v; if (!NAV.some(n => n.k === k)) return; const u = useOf(); u[k] = (u[k] || 0) + 1;
    if (u[k] > 60) for (const x in u) u[x] = Math.round(u[x] / 2);   // فيغلب الجديد القديم
    try { localStorage.setItem(useKey(), JSON.stringify(u)); } catch { /* لا تخزين */ } };
  const favs = () => { const u = useOf(), on = $$('#tabbar [data-k]').map(b => b.dataset.k), ok = allowedViews();
    const l = NAV.filter(n => u[n.k] >= 3 && !on.includes(n.k) && ok.includes(n.k) && (n.only?.() ?? true)).sort((a, b) => u[b.k] - u[a.k]).slice(0, 4); return l.length > 1 && ok.length > 14 ? l : []; };
  // البحث يجد الصفحات بأسمائها أيضًا
  const findPages = (q) => { const hit = finder(q), ok = allowedViews(), P = [...NAV.map(n => [n.k, n.t]), ...Object.entries(MODULE_KEYS).filter(([k]) => k !== 'manhal' && okModule(k))];
    return [...new Map(P.filter(([k, t]) => ok.includes(k) && hit(t)).map(([k, t]) => [k, { kind: 'صفحة', label: t, sub: '', view: k }])).values()].slice(0, 6); };
  function openMore() {
    closeMore();
    const d = document.createElement('div');
    d.className = 'more-sheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'كلّ الصفحات');
    d.innerHTML = `<div class="more-in"><div class="more-grip" aria-hidden="true"></div>
      <div class="more-who"><span><b>${esc(state.user.full_name)}</b><small>${esc(state.user.role_label)}</small></span><button type="button" class="th-btn" data-theme-btn></button></div>
      ${window.MurtaqaCloud?.moreLine?.() || ''}
      ${adds().length ? `<button type="button" class="more-add" data-addmenu>${icon('plus')} إضافة جديد</button>` : ''}
      ${((l) => l.length ? `<nav class="more-nav more-fav" aria-label="الأكثر فتحًا"><div class="nav-sec">الأكثر فتحًا</div>${l.map(n => `<button data-k="${n.k}">${icon(n.i)}<span>${n.t}</span></button>`).join('')}</nav>` : '')(favs())}
      <nav class="more-nav">${$('#nav').innerHTML}</nav>
      <button type="button" class="more-about" data-about>حول مُرتقى · الفيديو التعريفي</button></div>`;
    $$('.more-nav button', d).forEach(b => b.onclick = () => { closeMore(); go(b.dataset.k); });
    $('[data-theme-btn]', d).onclick = () => setTheme(curTheme() === 'dark' ? 'light' : 'dark');
    $('[data-about]', d).onclick = () => { closeMore(); go('about'); };
    if ($('[data-addmenu]', d)) $('[data-addmenu]', d).onclick = () => { closeMore(); addMenu(); };
    $('[data-mq-org]', d)?.addEventListener('click', () => { closeMore(); window.MurtaqaCloud?.accountSheet?.(); });
    d.onclick = (e) => { if (e.target === d) closeMore(); };
    document.body.appendChild(d); guard();
    document.addEventListener('keydown', escMore);
    paintTheme();
    requestAnimationFrame(() => d.classList.add('on'));
    $('.more-nav button.active, .more-nav button', d)?.focus({ preventScroll: true });
  }
  const escMore = (e) => { if (e.key === 'Escape') closeMore(); };
  function closeMore() { $$('.more-sheet').forEach(x => x.remove()); document.removeEventListener('keydown', escMore); }
  // نقطة على «المزيد» إن كان فيما خلفه عدد ينتظر
  function moreBadge() {
    const b = $('#tabbar [data-more]'); if (!b) return;
    const n = $$('#nav button').filter(x => !TABS.includes(x.dataset.k))
      .reduce((a, x) => a + (+(x.querySelector('.badge')?.textContent || 0)), 0);
    let i = b.querySelector('.badge');
    if (!n) { if (i) i.remove(); return; }
    if (!i) { i = document.createElement('i'); i.className = 'badge'; b.appendChild(i); }
    i.textContent = n;
  }

  // عدد مهامّي المفتوحة على زرّ «متابعة المتربّين»
  const setBadge = (k, n) => $$(`#nav [data-k="${k}"], #tabbar [data-k="${k}"]`).forEach(b => {
    let i = b.querySelector('.badge');
    if (!n) { if (i) i.remove(); return; }
    if (!i) { i = document.createElement('i'); i.className = 'badge'; b.appendChild(i); }
    i.textContent = n;
  });
  async function refreshBadge() {
    // طلبات الانضمام المنتظرة على زرّ «الصلاحيات» (للإدارة). والثلاثة معًا لا واحدًا بعد واحد
    const b1 = async () => { if (state.admin) try {
      const [reqs, acc] = await Promise.all([rowsOf('access_requests'), rowsOf('access')]);
      setBadge('access', reqs.filter(r => r.id !== state.myId && !acc.some(a => a.id === r.id)).length);
    } catch { /* لا شيء */ } };
    const b2 = async () => { try {
      const n = (await routeApi('GET', '/tasks', { mine: '1', status: TASK_OPEN }, {})).length;
      state.myOpen = n;
      $$('#nav [data-k="tasks"], #tabbar [data-k="tasks"]').forEach(b => {
        let i = b.querySelector('.badge');
        if (!n) { if (i) i.remove(); return; }
        if (!i) { i = document.createElement('i'); i.className = 'badge'; b.appendChild(i); }
        i.textContent = n;
      });
    } catch { /* لا شيء */ } };
    const b3 = async () => { try {
      if (!allowedViews().includes('cell')) return;
      const ib = await routeApi('GET', '/cell/inbox', {}, {});
      const n = ib.review.length + ib.returned.length;
      state.cellInbox = ib;
      $$('#nav [data-k="cell"], #tabbar [data-k="cell"]').forEach(b => {
        let i = b.querySelector('.badge');
        if (!n) { if (i) i.remove(); return; }
        if (!i) { i = document.createElement('i'); i.className = 'badge'; b.appendChild(i); }
        i.textContent = n;
      });
    } catch { /* لا شيء */ } };
    db.lazy?.(1);
    try { await Promise.all([b1(), b2(), b3()]); } finally { db.lazy?.(-1); moreBadge(); }
  }

  // تسلسل العرض: إن انتهى عرض قديم بعد عرض أحدث (اتّصال بطيء ونقر سريع) أُعيد عرض الصفحة الأخيرة
  // ما تقرؤه الصفحة من قوائم، ليُطلب معًا من البداية
  const NEED = {
    hub: () => [...(allowedViews().includes('dashboard') || state.scope?.groups?.length ? ['members', 'sessions', 'skips', 'joins'] : []), ...(okModule('zad') ? ['circles', 'students'] : []), ...(okModule('rawahil') ? ['trainees', 'lessons'] : []),
      ...(okModule('sabili') ? ['missions', 'media', 'sab_visits'] : []), ...(okModule('nour') ? ['centers', 'campers'] : []), ...(okModule('awtad') ? ['activities'] : []),
      ...(Murtaqa.inOffice?.() ? ['meetings', 'office_reports', 'activities'] : [])],
    zad_student: () => ['circles', 'circle_sessions', 'members'],
    group: () => ['members', 'sessions', 'followups', 'staff', 'skips', 'living', 'joins'],
    ramadan: () => ['members', 'sessions', 'skips', 'living', 'activities'],
    parents: () => ['members', 'sessions', 'staff', 'member_notes'],
  };
  let renderSeq = 0, staleIn = 0, doneSeq = 0, painted = null, touched = false;
  /* وصلت من الخادم نسخة أحدث ممّا عُرض: يُعاد الرسم في مكانه. ومن لمس شيئًا في الصفحة لا تُعاد من تحته، بل يُعرض عليه زرّ التحديث */
  async function fresh(cols) {
    if (!state.ready || painted === null || renderSeq !== doneSeq) { if (state.ready && painted !== null) setTimeout(() => renderSeq === doneSeq && fresh(cols), 400); return; }
    if (cols.some(c => ['clubs', 'groups', 'axes', 'circles'].includes(c))) await loadRefs().catch(() => {});
    if (unsaved()) return;
    if (!touched && !$('#modal-root')?.innerHTML && !$('.modal-bg,.more-sheet')) return render();
    if ($('#fresh')) return;
    const b = document.createElement('button'); b.id = 'fresh'; b.type = 'button'; b.textContent = 'وصلت بيانات أحدث · حدّث';
    b.onclick = () => { b.remove(); if (!unsaved()) render(); }; document.body.appendChild(b);
  }
  ['input', 'change', 'click'].forEach(ev => addEventListener(ev, (e) => { if (e.isTrusted && e.target.closest?.('#view')) touched = true; }, true));
  // علامة الصفحة الحاليّة في القائمتين، ويقرؤها قارئ الشاشة أيضًا
  function paintTabs() {
    const key = (routes[state.view] && allowedViews().includes(state.view)) ? state.view : 'hub', tk = key !== 'rowdoc' && PARENT[key] || key;
    const mark = (b, on) => { b.classList.toggle('active', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); return on; };
    $$('#nav button').forEach(b => mark(b, b.dataset.k === key));
    const onTab = $$('#tabbar button[data-k]').filter(b => mark(b, b.dataset.k === tk)).length;
    $('#tabbar [data-more]')?.classList.toggle('active', !onTab);
  }
  async function render() {
    const my = ++renderSeq; held?.d?.drop(); held = null; $('#fresh')?.remove();   // من أعاد رسم الصفحة فقد حفظ ما فيها أو تركه
    const view = $('#view');
    const key = (routes[state.view] && allowedViews().includes(state.view)) ? state.view : 'hub';
    paintTabs();
    // الصفحة المعروضة تبقى حتّى تجهز التالية، وعليها علامة انتظار؛ وإعادة رسم الصفحة نفسها لا تحرّك موضع القارئ
    const pk = key + '|' + (state.arg ?? ''), same = painted === pk;
    const swap = () => { if (!mo) return; mo.disconnect(); mo = null; view.classList.remove('busy');
      paintMod(key, state.arg); document.documentElement.dataset.page = key; if (!same) window.scrollTo({ top: 0 }); };
    let mo = new MutationObserver(swap);
    if (painted === null || !view.firstElementChild) { swap(); view.innerHTML = '<div class="boot"><div><div class="spin"></div><div class="muted">جارٍ التحميل…</div></div></div>'; }
    else { view.classList.add('busy'); if (same) view.style.minHeight = view.offsetHeight + 'px'; mo.observe(view, { childList: true }); }
    if (NEED[key] && db.want) { db.lazy(1); try { db.want(NEED[key]()); } finally { db.lazy(-1); } }
    const badge = refreshBadge(); if (key === 'dashboard') await badge;
    db.lazy?.(1);
    try { await routes[key](view, state.arg); }
    catch (e) { view.innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
    finally { db.lazy?.(-1); }
    // عرضٌ تجاوزه القارئ إلى صفحة أخرى قد يكتب فوقها: إن انتهى بعدها أُعيد رسمها، وإن انتهى قبل تمامها أعادت هي رسم نفسها
    if (my !== renderSeq) { if (doneSeq === renderSeq) return render(); staleIn = renderSeq; return; }
    if (staleIn === my) return render();
    swap(); view.style.minHeight = ''; painted = pk; touched = false;
    heldDraft(view); doneSeq = my; paintTabs();
    $$('[data-go]', view).forEach(b => b.onclick = () => go(b.dataset.go, b.dataset.arg || null));
    $$('.tabs2', view).forEach(t => { const on = $('.on', t), edge = () => t.classList.toggle('more', t.scrollWidth - t.clientWidth - Math.abs(t.scrollLeft) > 8);
      if (on && t.scrollWidth > t.clientWidth) { const a = on.getBoundingClientRect(), b = t.getBoundingClientRect(); if (a.left < b.left || a.right > b.right) t.scrollLeft += (a.left + a.right - b.left - b.right) / 2; }
      edge(); t.addEventListener('scroll', edge, { passive: true }); });
    $$('button', view).forEach(b => { if (/^[×✕]$/.test(b.textContent.trim()) && !b.getAttribute('aria-label')) b.setAttribute('aria-label', 'حذف'); });
    polish(view, key);
  }

  /* لمسات الإخراج: عنوان القسم فوق عنوان الصفحة */
  const PARENT = { meeting: 'meetings', activity: 'activities', creport: 'creports', group: 'groups', session: 'sessions', visit: 'visits', cell_report: 'cell', monthly: 'reports',
    club_monthly: 'clubs', ready: 'clubs', parents: 'members', zad_session: 'zad', zad_student: 'zad', nour_meet: 'nour', sab_visit: 'sabili', rowdoc: 'hub', lesson: 'library', prep: 'library' };
  function sectionOf(k) {
    const key = PARENT[k] || k; let sec = 'مُرتقى';
    for (const n of NAV) { if (n.sec) sec = n.sec; if (n.k === key) return ['hub', 'dashboard', 'tasks', 'alerts'].includes(key) ? 'مُرتقى' : sec; }
    return 'مُرتقى';
  }
  // خانة بلا اسم: يُربط بها عنوانها الظاهر، فيقرؤه قارئ الشاشة وتُفتح بلمس العنوان
  let nameSeq = 0;
  function nameFields(root) {
    $$('input:not([type=hidden]),select,textarea', root).forEach(e => {
      if (e.labels?.length || e.getAttribute('aria-label') || e.title) return;
      const f = e.closest('.field'), l = f && $('label', f);
      if (l && !l.htmlFor && $$('input,select,textarea', f).length === 1) { e.id ||= 'nf_' + ++nameSeq; l.htmlFor = e.id; return; }
      const td = e.closest('td'), tr = td?.parentElement, th = td && tr.closest('table')?.tHead?.rows[0]?.cells[td.cellIndex]?.textContent.trim();
      const who = tr && [...tr.cells].find(c => c !== td && c.textContent.trim())?.textContent.trim().slice(0, 60);
      const t = [th || l?.textContent.trim() || (td ? '' : e.closest('.card,section')?.querySelector('h3,h2')?.textContent.trim()), th && who].filter(Boolean).join(': ') || e.placeholder;
      if (t) e.setAttribute('aria-label', t);
    });
  }
  const errAr = (x) => { const m = String(x?.message || ''); return /[\u0600-\u06FF]/.test(m) ? m : 'تعذّر إتمام العملية. تحقّق من الاتّصال ثمّ أعد المحاولة.'; };
  function polish(view, key) {
    nameFields(view);
    // لمستان متتابعتان على زرٍّ يحفظ أو يُنشئ: تُنفَّذ الأولى وحدها حتّى تتمّ، فلا يتكرّر السجلّ والشبكة بطيئة
    $$('button', view).forEach(b => { const f = b.onclick;
      if (!f || f.constructor.name !== 'AsyncFunction') return;
      let on = false;
      b.onclick = async function (e) { if (on) return; on = true; b.setAttribute('aria-busy', 'true');
        try { return await f.call(b, e); } catch (x) { toast(errAr(x), 'err'); } finally { on = false; b.removeAttribute('aria-busy'); } }; });
    $$('.stack td', view).forEach(td => { if (td.textContent.trim() === '—') td.classList.add('nil'); });
    const h = $('.phead > div:first-child', view);
    // «ما هذه الصفحة؟»: سطران مطويّان، ورابط إلى الأدوار والمسارات
    const help = hooks.pageHelp && hooks.pageHelp(key);
    if (help && h && !$('.pg-help', view)) {
      $('.phead', view).insertAdjacentHTML('afterend', `<details class="pg-help"><summary>ما هذه الصفحة؟</summary><p>${esc(help)}${allowedViews().includes('roles') ? ' <button class="btn-link" data-go="roles">الأدوار والمسارات</button>' : ''}</p></details>`);
      const b = $('.pg-help [data-go]', view); if (b) b.onclick = () => go('roles');
    }
    hooks.nudge?.(view, key, state.arg);
    // في القوائم المختصرة على الهاتف: السطر كلّه يفتح ما يفتحه زرّه الأوّل
    if (!view.dataset.rowtap) { view.dataset.rowtap = '1'; view.addEventListener('click', (e) => {
      const tr = e.target.closest('.lite tbody tr'); if (!tr || e.target.closest('button,a,input,select') || !matchMedia('(max-width:600px)').matches) return;
      tr.querySelector('[data-go],[data-view]')?.click(); }); }
  }

  async function pendingVisit(screen, nm, myId) {
    let groups = [];
    try {
      const [clubs, gs] = await Promise.all([rowsOf('clubs'), rowsOf('groups')]);
      groups = gs.map(g => ({ ...g, club_name: clubs.find(c => c.id === g.club_id)?.name || '—' }))
        .sort((a, b) => (a.club_name + a.name).localeCompare(b.club_name + b.name, 'ar', { numeric: true }));
    } catch { /* لا شيء */ }
    if (!groups.length) return toast('لم تُسجَّل أفواج بعد، أو تعذّر جلبها', 'err');
    const box = document.createElement('div');
    box.className = 'pv-wrap';
    box.innerHTML = `<div class="card" style="text-align:start"><h3 style="margin-top:0">استمارة النزول الميداني</h3>
      <p class="muted" style="margin-top:0">باسم: ${esc(nm)}</p>${visitFormHtml({}, groups)}
      <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1rem"><button id="pv-save">${icon('check')} حفظ الاستمارة</button>
      <button class="btn-2" id="pv-x">رجوع</button></div></div>`;
    screen.innerHTML = ''; screen.appendChild(box);
    visitWire(box);
    window.MurtaqaCloud?.decorate?.(box);
    window.scrollTo({ top: 0 });
    $('#pv-x', box).onclick = () => location.reload();
    $('#pv-save', box).onclick = async (e) => {
      e.target.disabled = true;
      try {
        const v = visitClean(visitRead(box), groups);
        await docOf('visits', uid()).set(clean({ ...v, by_id: myId || undefined, by_name: nm, at: today() }));
        const b = visitBand(v.total);
        box.innerHTML = `<div class="card" style="text-align:start"><h3 style="margin-top:0">حُفظت الاستمارة، بارك الله فيك</h3>
          <p>النتيجة العامّة: <b>${v.total ?? '—'}٪</b> ${b ? `<span class="tag ${b[2]}">${b[1]}</span>` : ''}</p>
          <p class="muted">تصل إلى المتابع المركزي ومسؤولي النادي ومربّي الفوج.</p>
          <button id="pv-more">استمارة أخرى</button> <button class="btn-2" onclick="location.reload()">انتهيت</button></div>`;
        $('#pv-more', box).onclick = () => pendingVisit(screen, nm, myId);
        window.MurtaqaCloud?.decorate?.(box);
      } catch (err) { toast(err.message || 'تعذّر الحفظ', 'err'); e.target.disabled = false; }
    };
  }

  /* ---------- مزامنة النسختين: Claude ↔ السحابة (Supabase) ----------
     يشغّلها المالك وحده عبر موصّل Supabase في حسابه. سجلّ الحالة في sync/<col>
     يحفظ لكلّ مستند [بصمة النسخة المحلّية، بصمة السحابة] عند آخر مزامنة؛
     فما تغيّر في جهة واحدة يُنقل إلى الأخرى، وما تغيّر في الجهتين تُقدَّم فيه السحابة. */
  const SB_PROJECT = 'dtuxrhnnwmygwpgqpqih';
  const SB_PATH = /^[A-Za-z0-9_]+\/[A-Za-z0-9_|:.\-]+$/;
  const SYNC_SKIP = new Set(['access', 'access_requests', 'sync']);
  const syncCols = () => [...new Set([...BACKUP_COLS, ...Object.keys(ENT)])].filter(c => !SYNC_SKIP.has(c)).sort();
  let mcpCap;
  const mcpOf = async () => (mcpCap === undefined ? (mcpCap = await claude.use('mcp').catch(() => null)) : mcpCap);
  const stableJson = (v) => v === null || typeof v !== 'object' ? JSON.stringify(v)
    : Array.isArray(v) ? '[' + v.map(x => x === undefined ? 'null' : stableJson(x)).join(',') + ']'
    : '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stableJson(v[k])).join(',') + '}';
  const hashOf = (v) => {
    const s = stableJson(v); let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36) + '.' + s.length.toString(36);
  };
  const syncErr = (m, code) => Object.assign(new Error(m), { code });

  // وثيقة السحابة كاملة: مع بياناتها الشخصيّة من جدولها المستقلّ
  const SB_FULL = "(d.data || coalesce((select v.data from public.docs_private v where v.org = d.org and v.path = d.path), '{}'::jsonb))";
  async function sbSql(query) {
    const mcp = await mcpOf();
    if (!mcp) throw syncErr('موصّل Supabase غير متاح في هذا العرض', 'off');
    let r;
    try { r = await mcp.callTool('Supabase', 'execute_sql', { project_id: SB_PROJECT, query }); }
    catch (e) {
      const c = e?.code || '';
      if (c === 'server_not_connected' || c === 'not_granted') throw syncErr('اربط موصّل Supabase بحسابك في Claude ثمّ أعد المحاولة', 'off');
      if (c === 'approval_required') throw syncErr('وافق على استعمال موصّل Supabase حين يُطلب منك ثمّ أعد المحاولة', c);
      if (c === 'response_too_large') throw syncErr('ردّ السحابة أكبر من المسموح', c);
      throw syncErr('تعذّر الاتّصال بالسحابة: ' + String(e?.message || c).slice(0, 160), c || 'tool_error');
    }
    const rows = sbRows(r);
    if (rows) return rows;
    const shape = r?.payload === undefined ? 'content' : typeof r.payload;
    throw syncErr('تعذّر قراءة ردّ السحابة (' + shape + ': ' + String(sbText(r)).replace(/\s+/g, ' ').slice(0, 140) + ')', 'parse');
  }
  const sbText = (r) => typeof r?.payload === 'string' ? r.payload
    : (r?.content || []).map(c => c?.text || '').join('\n') || (() => { try { return JSON.stringify(r?.payload); } catch { return ''; } })();
  // ردّ execute_sql قد يأتي مصفوفة، أو {result: نصّ}، أو نصًّا فيه JSON مغلَّف، أو نصًّا مُهرَّبًا داخل JSON
  function sbRows(r) {
    // الوسم يُذكر أوّلًا في جملة التمهيد، فالبيانات بين آخر وسم فتح قبل وسم الإغلاق وبين وسم الإغلاق
    const tagged = (t) => {
      const c = t.match(/<\/untrusted-data-([\w-]+)>/); if (!c) return null;
      const end = c.index, open = '<untrusted-data-' + c[1] + '>';
      const start = t.lastIndexOf(open, end); if (start < 0) return null;
      return t.slice(start + open.length, end).trim();
    };
    const cands = [r?.payload, ...(r?.content || []).map(c => c?.text), r?.structuredContent];
    for (let v of cands) {
      for (let depth = 0; depth < 6 && v != null; depth++) {
        if (Array.isArray(v)) {
          if (v.length && v.every(x => x && typeof x === 'object' && 'type' in x && 'text' in x)) { v = v.map(x => x.text).join('\n'); continue; }
          return v;
        }
        if (typeof v === 'object') {
          if (v.error) throw syncErr('رفضت السحابة الطلب: ' + String(v.error?.message || v.error).slice(0, 200), 'sql');
          v = v.result ?? v.rows ?? v.data ?? v.text ?? v.content; continue;
        }
        if (typeof v !== 'string') break;
        try { v = JSON.parse(v); continue; } catch { /* ليس JSON خالصًا */ }
        const inner = tagged(v);
        if (inner == null) { if (/^\s*(ERROR|error)/.test(v)) throw syncErr('رفضت السحابة الطلب: ' + v.slice(0, 200), 'sql'); break; }
        try { v = JSON.parse(inner); continue; } catch { /* قد يكون مُهرَّبًا */ }
        try { v = JSON.parse(JSON.parse('"' + inner + '"')); continue; } catch { break; }
      }
    }
    return null;
  }
  const sqlList = (paths) => 'array[' + paths.map(p => "'" + String(p).replace(/'/g, "''") + "'").join(',') + ']::text[]';
  const dollar = (s) => { let t; do t = '$m' + Math.random().toString(36).slice(2, 10) + '$'; while (s.includes(t)); return t + s + t; };
  const QUIET = "select set_config('murtaqa.sync', 'on', true) v";

  async function syncSupabase(onStep = () => {}) {
    if (!state.admin) throw new Error('المزامنة للإدارة العامة');
    needWrite();
    const cols = syncCols();
    const colOf = (p) => p.split('/')[0];
    // 1) النسخة المحلّية
    onStep('قراءة بيانات هذه النسخة…');
    const L = new Map();
    for (const c of cols) for (const r of await rowsOf(c)) { const { id, ...d } = r; L.set(c + '/' + id, d); }
    const w = await db.doc('config/ward').get();
    if (w.exists) L.set('config/ward', w.data());
    // 2) سجلّ آخر مزامنة
    const B = new Map(), ledger = {};
    for (const c of [...cols, 'config']) {
      const s = await db.doc('sync/' + c).get();
      ledger[c] = s.exists ? (s.data().p || {}) : {};
      for (const [id, v] of Object.entries(ledger[c])) if (Array.isArray(v)) B.set(c + '/' + id, v);
    }
    // 3) بصمات السحابة
    onStep('قراءة بصمات السحابة…');
    const R = new Map();
    const colArr = 'array[' + cols.map(c => "'" + c + "'").join(',') + ']::text[]';
    let last = '';
    for (;;) {
      const rows = await sbSql(`select d.path, md5(${SB_FULL}::text) h from public.docs d where org = 'main' and (col = any(${colArr}) or path = 'config/ward') and path > ${"'" + last.replace(/'/g, "''") + "'"} order by path limit 2000`);
      for (const x of rows) if (x?.path) R.set(x.path, x.h);
      if (rows.length < 2000) break;
      last = rows[rows.length - 1].path;
    }
    // 4) القرار لكلّ مستند
    const pull = [], pullDel = [], push = [], pushDel = [], check = [];
    const st = { pulled: 0, pushed: 0, deletedHere: 0, deletedThere: 0, conflicts: 0, skipped: 0, same: 0 };
    const lh = new Map([...L].map(([p, d]) => [p, hashOf(d)]));
    const next = new Map(B);
    for (const p of new Set([...L.keys(), ...R.keys(), ...B.keys()])) {
      const l = lh.get(p) || null, r = R.get(p) || null, b = B.get(p) || [null, null];
      if (b[1] === 'skip' && l === b[0] && !r) { st.same++; continue; } // تُرك من قبل ولم يتغيّر
      const lc = l !== b[0], rc = r !== b[1];
      if (!lc && !rc) { st.same++; continue; }
      if (!l && !r) { next.delete(p); continue; }
      if (lc && !rc) { l ? push.push(p) : pushDel.push(p); continue; }
      if (!lc && rc) { r ? pull.push(p) : pullDel.push(p); continue; }
      // تغيّر في الجهتين (أو أوّل مزامنة)
      if (!r) push.push(p);
      else if (!l) pull.push(p);
      else check.push(p);
    }
    // 5) جلب ما يُسحب أو يُقارن
    const fetched = new Map();
    const need = [...pull, ...check];
    for (let i = 0; i < need.length;) {
      let n = 60, rows;
      for (;;) {
        try { rows = await sbSql(`select d.path, ${SB_FULL} data, md5(${SB_FULL}::text) h from public.docs d where org = 'main' and path = any(${sqlList(need.slice(i, i + n))})`); break; }
        catch (e) { if (e.code === 'response_too_large' && n > 1) { n = Math.max(1, n >> 2); continue; } throw e; }
      }
      for (const x of rows) fetched.set(x.path, x);
      i += n;
      onStep(`جلب من السحابة… ${Math.min(i, need.length)} / ${need.length}`);
    }
    for (const p of check) {
      const x = fetched.get(p);
      if (x && hashOf(x.data) === lh.get(p)) { next.set(p, [lh.get(p), x.h]); st.same++; }
      else { pull.push(p); st.conflicts++; }
    }
    // 6) الكتابة هنا
    let k = 0;
    for (const p of new Set(pull)) {
      const x = fetched.get(p); if (!x || !x.data || typeof x.data !== 'object') continue;
      if (p !== 'config/ward' && !cols.includes(colOf(p))) continue;
      await db.doc(p).set(x.data);
      next.set(p, [hashOf(x.data), x.h]); st.pulled++;
      if (++k % 25 === 0) onStep(`حفظ في هذه النسخة… ${k}`);
    }
    for (const p of pullDel) { await db.doc(p).delete(); next.delete(p); st.deletedHere++; }
    // 7) الكتابة في السحابة
    onStep('رفع التعديلات إلى السحابة…');
    const items = [];
    for (const p of push) {
      const d = L.get(p), s = JSON.stringify(d);
      if (!SB_PATH.test(p) || s.length >= 400000) { st.skipped++; next.set(p, [lh.get(p), 'skip']); continue; }
      items.push({ p, d, n: s.length + p.length + 16 });
    }
    for (let i = 0; i < items.length;) {
      const batch = []; let size = 0;
      while (i < items.length && (batch.length === 0 || size + items[i].n < 900000)) { batch.push(items[i]); size += items[i].n; i++; }
      const json = JSON.stringify(batch.map(x => ({ p: x.p, d: x.d })));
      await sbSql(`with q as (${QUIET}), x as (select e->>'p' path, e->'d' data from jsonb_array_elements(${dollar(json)}::jsonb) e)
insert into public.docs(org, path, data) select 'main', x.path, x.data from x, q on conflict (org, path) do update set data = excluded.data returning path`);
      // البصمة تُقرأ بعد الحفظ، لأنّ السحابة تعزل البيانات الشخصيّة عن الوثيقة
      const rows = await sbSql(`select d.path, md5(${SB_FULL}::text) h from public.docs d where org = 'main' and path = any(${sqlList(batch.map(x => x.p))})`);
      const hs = new Map(rows.map(x => [x.path, x.h]));
      for (const x of batch) if (hs.has(x.p)) { next.set(x.p, [lh.get(x.p), hs.get(x.p)]); st.pushed++; }
      onStep(`رفع إلى السحابة… ${st.pushed} / ${items.length}`);
    }
    for (let i = 0; i < pushDel.length; i += 300) {
      const part = pushDel.slice(i, i + 300);
      await sbSql(`with q as (${QUIET}) delete from public.docs d using q where d.org = 'main' and d.path = any(${sqlList(part)})`);
      for (const p of part) { next.delete(p); st.deletedThere++; }
    }
    // 8) حفظ السجلّ
    const out = {};
    for (const c of [...cols, 'config']) out[c] = {};
    for (const [p, v] of next) { const c = colOf(p); if (out[c]) out[c][p.slice(c.length + 1)] = v; }
    for (const c of Object.keys(out)) {
      if (stableJson(out[c]) !== stableJson(ledger[c])) await db.doc('sync/' + c).set({ p: out[c] });
    }
    await db.doc('sync/meta').set({ at: new Date().toISOString(), ...st });
    if (st.pulled || st.deletedHere) await loadRefs();
    return st;
  }
  // مزامنة واحدة في كلّ مرّة: الزرّ والمزامنة التلقائية يشتركان فيها
  let syncing = null;
  const runSync = (onStep) => syncing || (syncing = syncSupabase(onStep).finally(() => { syncing = null; }));
  // عند فتح نسخة Claude: مزامنة تلقائية في الخلفية للإدارة العامة
  async function autoSync() {
    try {
      const info = await syncInfo();
      if (!info.can) return;
      if (info.meta?.at && Date.now() - Date.parse(info.meta.at) < 60000) return; // لتوّها زومنت
      state.syncAuto = 'run';
      const st = await runSync();
      state.syncAuto = 'done'; state.syncErr = null;
      const parts = [];
      if (st.pulled || st.deletedHere) parts.push(`وصل من نسخة التثبيت ${st.pulled + st.deletedHere}`);
      if (st.pushed || st.deletedThere) parts.push(`رُفع إليها ${st.pushed + st.deletedThere}`);
      if (st.conflicts) parts.push(`تعارض ${st.conflicts} قُدّمت فيه نسخة التثبيت`);
      if (!parts.length) return;
      // لا نعيد رسم الصفحة والمستعمل يكتب في نموذج أو نافذة مفتوحة
      const busy = document.querySelector('.modal-bg, .modal, dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
      if ((st.pulled || st.deletedHere) && !busy && !unsaved()) await render();
      toast('مزامنة تلقائية: ' + parts.join('، ') + (busy && (st.pulled || st.deletedHere) ? '، تظهر عند الانتقال إلى صفحة أخرى' : ''));
    } catch (e) {
      state.syncAuto = 'err'; state.syncErr = e.message || 'تعذّرت المزامنة التلقائية';
    }
  }
  async function syncInfo() {
    const mcp = await mcpOf();
    let can = !!mcp;
    if (mcp?.listTools) {
      try {
        const t = await mcp.listTools('Supabase');
        const arr = Array.isArray(t) ? t : (t?.tools || []);
        can = !arr.length || arr.some(x => (x?.name || x) === 'execute_sql');
      } catch { can = false; }
    }
    let meta = null;
    try { const s = await db.doc('sync/meta').get(); meta = s.exists ? s.data() : null; } catch { /* لا شيء */ }
    return { can, meta };
  }

  let hjOn = false;
  async function boot() {
    if (!hjOn) { hjOn = true; hijriWatch(); }
    const screen = $('#boot');
    db = await claude.use('db').catch(() => null);
    userCap = await claude.use('user').catch(() => null);
    dl = await claude.use('downloads').catch(() => null);
    if (!db) {
      screen.innerHTML = `<div><div class="display" style="font-size:var(--t6);color:var(--brand)">مُرتقى</div>
        <div class="msg info" style="margin-top:1rem">لا يمكن فتح قاعدة البيانات في هذا العرض.
        افتح الصفحة من حسابك في Claude.</div></div>`;
      return;
    }

    // معًا لا واحدًا بعد واحد: من هو، وصفته، وما تحتاجه كلّ صفحة
    let owner = false, myId = null, doc = null;
    try { [state.me, myId] = await Promise.all([userCap?.me?.(), userCap?.id?.()]).then(x => x.map(v => v || null)); } catch { /* نكمل بما توفّر */ }
    db.lazy?.(1);
    const warm = Promise.allSettled(['clubs', 'groups', 'axes'].map(c => rowsOf(c)).concat(docOf('config', 'ward').get())).finally(() => db.lazy?.(-1));
    await Promise.all([
      (async () => { try { owner = (await userCap?.isOwner?.()) ?? false; } catch { /* نكمل بما توفّر */ } })(),
      (async () => { if (myId) try { doc = await oneOf('access', myId); } catch { /* لا شيء */ } })()]);

    // لا إسناد ولا ملكية: نسجّل طلب دخول وننتظر
    if (!owner && !doc) {
      const nm = state.me?.name || 'مستخدم';
      if (myId) {
        try { await docOf('access_requests', myId).set(clean({ name: nm, email: state.me?.email || undefined, at: today() })); } catch { /* قد يُمنع */ }
      }
      screen.innerHTML = `<div style="max-width:30rem">
        <div class="display" style="font-size:var(--t6);font-weight:700;color:var(--brand)">مُرتقى</div>
        <div class="muted" style="margin-bottom:1rem">منظومة العمل التربوي</div>
        <div class="card" style="text-align:start">
          <h3 style="margin-top:0">مرحبًا ${esc(nm)}</h3>
          <p class="muted">وصل طلبك إلى الإدارة العامة. حين يُسنَد إليك نطاقك (ناديك أو أفواجك أو مشروعك)
          تفتح الصفحة فتجد عملك أمامك.</p>
          <button onclick="location.reload()">تحديث</button>
        </div>
        <div class="card" style="text-align:start;margin-top:1rem" id="pv">
          <h3 style="margin-top:0">استمارة النزول الميداني</h3>
          <p class="muted">إن كُلّفت بزيارة فوج تربويّ فلا تنتظر الإسناد: يكفي حسابك لتملأ استمارة المتابعة.</p>
          <button id="pv-go">${icon('clip')} ملء استمارة النزول</button>
        </div></div>`;
      state.pending = true;
      state.myId = myId;
      $('#pv-go').onclick = () => pendingVisit(screen, nm, myId);
      return;
    }

    if (doc?.status === 'suspended') {
      screen.innerHTML = `<div class="card" style="max-width:26rem"><h3 style="margin-top:0">حسابك موقوف</h3>
        <p class="muted">راجع الإدارة العامة.</p></div>`;
      return;
    }

    state.myId = myId;
    applyAccess(doc, owner);
    state.ready = true;
    screen.classList.add('hidden');
    $('#app').classList.remove('hidden');
    renderShell();
    await warm; db.lazy?.(1); try { await loadRefs(); } finally { db.lazy?.(-1); }
    // فتح صفحة بعينها من رابط (مثل الضغط على إشعار): ?v=access
    try {
      const qv = new URLSearchParams(location.search).get('v');
      const was = history.state?.mq || history.state?.at;
      if (qv) { state.view = qv; history.replaceState(null, '', location.pathname + location.hash); }
      else if (was && was.o === pageOwner()) { state.view = was.v; state.arg = was.a ?? null; }
    } catch { /* لا شيء */ }
    if (!routes[state.view] || !allowedViews().includes(state.view)) { state.view = 'hub'; state.arg = null; }
    firstStep();
    await render();
    if (state.admin) setInterval(() => { if (document.visibilityState === 'visible') refreshBadge(); }, 90000);
    if (state.admin && state.writable && !window.MurtaqaCloud) setTimeout(autoSync, 800);
  }

  // التطبيق المثبَّت يبقى مفتوحًا أيّامًا: عند العودة إليه في يوم آخر أو بعد غياب تُجدَّد صفحات العرض، فلا تبقى «حصّة اليوم» حصّةَ أمس
  let shownOn = today(), hidAt = 0;
  const FRESH = ['hub', 'inbox', 'dashboard', 'sessions', 'groups', 'clubs', 'ready', 'cell', 'zad', 'activities', 'meetings', 'awtad'];
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') { hidAt = Date.now(); return; }
    if (!state.ready || !(today() !== shownOn || (hidAt && Date.now() - hidAt > 15 * 60e3))) return;
    const busy = unsaved() || $('#modal-root')?.innerHTML || $('#leave-ask') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    if (busy || !FRESH.includes(state.view) || navigator.onLine === false) return;
    shownOn = today(); hidAt = 0; render();
  });

  window.addEventListener('unhandledrejection', (e) => {
    if (!state.ready) return;
    toast(errAr(e.reason), 'err');
  });

  // من يضبط موعد الفوج يضبط مواعيده في رمضان
  const ramMay = (gid) => canManageGroup(gid) || (!readOnly() && okGroup(gid) && has('mentor') && !assistantOnly());
  return { hjParts, inRam, isRamL, ramOf, RAM_SLOTS, ramSlot, ramSuggest, ramMay, meetsOn, meetTime, groupDue, groupNext, nextSession, monthSize, sessionNoOpts, LIVE_KINDS, liveOf, plusDays, MEDIA, MEDIA_TRACK, heldMedia, removeDoc, unsaved, saveOver, merge3, MOVED, dt, grpUnit, memUnit, memCount, hijri, withHijri, wardRec, hold, state, api, esc, $, $$, today, daysAgo, pct, nz, bar, icon, toast, confirmBox, modal, lineChart, barChart, leave, fixPlan, fixUrl, fixName, nmKey,
    field, area, select, vals, is, readOnly, canEditStructure, loadRefs, groupOptions, axisOptions, dayOptions, EDU_MONTHS, fixMonth, nextEduMonth, seasonTag, monParts, dayIdx, fixDay, daysIn, lastDue, normAr, finder,
    alertsOn, SKIP_WHY, offDay, dueNow, nextDue, skipRun, regular, zadEnds, rangeText, more, again, adds, addMenu, findPages, needFirst, addBtn, goAdd, whoAdds: (k) => ADD[k].who, zadWrite, canSeeContact, actIn, actOut, folds, foldSet, isPhone, fresh, seesAll, okClubLead, TRAITS, canCircle, canAddMember, canAddCircle, canSeeStudent, teacherOnly,
    wardFor, weekDays, MONTH_SESSIONS, sessionKind, sessionTitle, SESSION_KIND_T, SESSION_NO_OPTS, IMPACT, ACT_TYPES, rowFrac, wardAgg, modeOf, isP, scaleMax, SCALE_DEFAULT, countAr, saveCsv, saveFile, dayOf, hooks, route: defRoute, render, go, boot, WARD_DEFAULT, LOGO, ENT, entFields,
    CIRCLE_VISIT, IN_CLUB, canVisitCircle, circleVisitHtml, circleVisitWire,
    canOfferMember, canPassMember, canAddAide, canStaff, nameField, grpT, isDeputy, roleNames, turnName, personKey, ROLES, ROLE_ORDER, groupOff, isDate, yearsAgo, softTime, fixTime, WEEK, seg, segPick, span, daysField, suggest, when, FOLLOW, circleWhen, circleTime, fixPhone, fixNum, timeField, mutate, fieldOnly, orgNow, missionDone, missionLate, okClub, rolesOf, has, onlyRaheel, periodsOf, cellDue, dtIn, visitFormHtml, visitRead, visitWire, VISIT_SCALE, VISIT_SECTIONS, VISIT_BANDS, VISIT_DAYS, visitBand, visitScore, visitClean, docOf, setMany, newCode, rowsOf, oneOf, uid, clean, setTogether, nmKey, okGroup, seesAll, MODULE_KEYS, okModule, okClubLead, canManageGroup, canSeePrivate, canSeeStaffPrivate, canAddMembers, assistantOnly, canEditMeeting: (gid) => canManageGroup(gid) || (state.writable && okGroup(gid) && has('mentor') && !assistantOnly()), canAddGroup, canEditClubs, clubOff, liveClubs, allowedViews, TASK_OPEN, TASK_DONE, TASK_CANCEL, monthName, OFFICE_ROLES, CLUB_HEADS, officeOnly, inOffice, myClub, canManageOffice, activeAcc, clubName, groupOf, alertsFor, needWrite, syncSupabase: runSync, syncInfo };
})();
