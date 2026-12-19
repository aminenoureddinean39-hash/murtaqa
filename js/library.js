/* مُرتقى — المكتبة والتحضير
   - مكتبة المقرّرات: لكلّ مشروع مقرّره على ترتيب خطّته (المستوى ← الوحدة ← الدرس).
   - بطاقة التحضير: يحضّر بها المربّي لقاءه على منهجٍ واحد متدرّج، وأدلّتها موثّقة بروابط إلى مصادرها.
   - البحث: بالكلمة (الأقرب صلة، كلّ الكلمات، أيّ كلمة، العبارة نفسها، مع مطابقة صيغ الكلمة)،
     و«اسأل سؤالًا»: إجابةٌ من محتوى المكتبة مع مصادرها، و«آيات القرآن»: التفسير والغريب وأسباب النزول والإعراب والقراءات لكلّ آية.
   - المرجعية الفقهية للجمعية: المذهب المالكي؛ وتفاسير المالكية في أوّل القائمة. */
(() => {
  const M = Murtaqa;
  const { esc, $, $$, today, icon, toast, modal, confirmBox } = M;
  const S = (v, max = 6000) => (v == null || String(v).trim() === '' ? null : String(v).trim().slice(0, max));
  const QN = () => window.MurtaqaQuran;

  /* ---------- كلّ مشروعٍ بترتيب خطّته ---------- */
  const SHAPE = {
    manhal:  { track: 'المرحلة', unit: 'الوحدة', item: 'اللقاء' },
    zad:     { track: 'المستوى', unit: 'المقرّر', item: 'الدرس' },
    rawahil: { track: 'المستوى التكويني', unit: 'المساق', item: 'المحاضرة' },
    sabili:  { track: 'المجال', unit: 'البرنامج', item: 'النشاط' },
    nour:    { track: 'الموسم', unit: 'الأسبوع', item: 'الفقرة' },
    awtad:   { track: 'المخيّم أو الرحلة', unit: 'اليوم', item: 'الفقرة' }
  };
  const MODS = () => Object.keys(SHAPE).filter(k => M.okModule(k));
  const modName = (k) => M.MODULE_KEYS[k] || k;

  /* ---------- الصلاحيات (والحماية الأصل على الخادم) ---------- */
  const st = () => M.state;
  const canCurate = (mod) => !st().suspended && (st().admin || M.has('followup') || (M.has('module_lead') && M.okModule(mod)));
  const mine = (r) => !!st().myId && r.by_id === st().myId;
  // إضافة الموادّ: للمربّي ومساعده ومسؤولي النادي في مشاريعهم، وتُنسب إلى من أضافها؛ ويعدّل كلٌّ ما أضافه
  const ADDERS = ['mentor', 'assistant', 'club_manager', 'club_followup', 'module_lead', 'followup'];
  const canAdd = (mod) => !st().suspended && M.okModule(mod) && (st().admin || ADDERS.some(M.has));
  const canEditLesson = (l) => canCurate(l.module) || (canAdd(l.module) && mine(l));
  const seesPrep = (r) => mine(r) || st().admin || M.seesAll() || (r.shared && M.okModule(r.module || 'manhal'))
    || (r.group_id && M.okGroup(r.group_id) && ['club_manager', 'club_followup', 'followup'].some(M.has));
  const seesLesson = (r) => M.okModule(r.module) && (r.status !== 'draft' || canCurate(r.module));

  /* ---------- التفسير والمصادر ---------- */
  // أدوات الآية: كتبٌ يُفتح كلٌّ منها على الآية نفسها (روابط فقط، لا يُنسخ من نصوصها شيء)
  const AYAH_TOOLS = [
    { g: 'تفاسير المالكية', tafsir: true, items: [
      { k: 'qurtubi', t: 'الجامع لأحكام القرآن — القرطبي' }, { k: 'ibn-atiyah', t: 'المحرّر الوجيز — ابن عطيّة' },
      { k: 'altasheel', t: 'التسهيل لعلوم التنزيل — ابن جُزَيّ' }, { k: 'althaalabi', t: 'الجواهر الحسان — الثعالبي الجزائري' },
      { k: 'ibn-aashoor', t: 'التحرير والتنوير — ابن عاشور' }, { k: 'zimneen', t: 'تفسير ابن أبي زمنين' },
      { k: 'makki', t: 'الهداية إلى بلوغ النهاية — مكّي بن أبي طالب' }] },
    { g: 'تفاسير ميسّرة', tafsir: true, items: [
      { k: 'muyassar', t: 'التفسير الميسّر' }, { k: 'mukhtasar', t: 'المختصر في التفسير' }, { k: 'saadi', t: 'تفسير السعدي' },
      { k: 'aysar-altafasir', t: 'أيسر التفاسير — أبو بكر الجزائري' }, { k: 'jalalayn', t: 'تفسير الجلالين' },
      { k: 'tadabbur-wa-amal', t: 'القرآن تدبّر وعمل' }] },
    { g: 'أمّهات التفسير', tafsir: true, items: [
      { k: 'tabari', t: 'جامع البيان — الطبري' }, { k: 'ibn-katheer', t: 'تفسير ابن كثير' }, { k: 'baghawi', t: 'معالم التنزيل — البغوي' }] },
    { g: 'أحكام القرآن', items: [{ k: 'ahkam-ibn-alarabee', t: 'أحكام القرآن — ابن العربي المالكي' }] },
    { g: 'الغريب والمعاني', items: [
      { k: 'siraaj-ghareeb', t: 'السراج في بيان غريب القرآن' }, { k: 'almuyassar-ghareeb', t: 'الميسّر في غريب القرآن' },
      { k: 'ghareeb-ibn-qutaybah', t: 'تفسير غريب القرآن — ابن قتيبة' }] },
    { g: 'أسباب النزول', items: [{ k: 'wahidi-asbab', t: 'أسباب النزول — الواحدي' }] },
    { g: 'الإعراب', items: [
      { k: 'aliraab-almuyassar', t: 'الإعراب الميسّر' }, { k: 'iraab-daas', t: 'إعراب القرآن — الدعّاس' },
      { k: 'aljadwal', t: 'الجدول في إعراب القرآن' }] },
    { g: 'القراءات', items: [
      { k: 'm-sahabah', t: 'القراءات العشر من الشاطبية والدرّة' }, { k: 'tahbeer-altayseer', t: 'تحبير التيسير — ابن الجزري' }] },
    { g: 'المصحف', items: [
      { k: 'm-warsh-text', t: 'رواية ورش عن نافع' }, { k: 'm-warsh', t: 'رواية ورش (صفحة المصحف)' },
      { k: 'm-t-warsh-alazraq', t: 'مصحف التجويد — ورش' }, { k: 'm-madinah-text', t: 'رواية حفص عن عاصم' }] }
  ];
  const TAFASIR = AYAH_TOOLS.filter(g => g.tafsir).flatMap(g => g.items);
  const TKEY = 'mq-tafsir';
  const tafsir = () => { try { const t = localStorage.getItem(TKEY); return TAFASIR.some(x => x.k === t) ? t : 'muyassar'; } catch { return 'muyassar'; } };
  const surahName = (s) => QN()?.names?.[s - 1] || `سورة ${s}`;
  const surahLen = (s) => QN()?.hafs?.surahs?.[s - 1]?.[1] || 286;
  const quranUrl = (s, a, book = tafsir()) => `https://tafsir.app/${book}/${s}/${a}`;
  const shamelaUrl = (q) => 'https://shamela.ws/search?q=' + encodeURIComponent(q);
  const ext = (href, label, cls = 'btn-2 btn-s') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

  /* ---------- النصّ العربيّ: التطبيع ومطابقة صيغ الكلمة ---------- */
  const norm = (s) => String(s || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase();
  const PRE = ['وبال', 'وكال', 'فبال', 'وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل', 'ك'];
  const SUF = ['هما', 'كما', 'ات', 'ون', 'ين', 'ان', 'ها', 'هم', 'هن', 'كم', 'كن', 'نا', 'ية', 'يه', 'ه', 'ي'];
  function stem(w) {
    for (const p of PRE) if (w.startsWith(p) && w.length - p.length >= 3) { w = w.slice(p.length); break; }
    for (const x of SUF) if (w.endsWith(x) && w.length - x.length >= 3) { w = w.slice(0, -x.length); break; }
    return w;
  }
  const STOP = new Set(['في', 'من', 'الي', 'علي', 'عن', 'ما', 'ماذا', 'كيف', 'هل', 'لماذا', 'متي', 'اين', 'هو', 'هي', 'ان', 'او', 'ثم', 'مع', 'هذا', 'هذه', 'ذلك', 'التي', 'الذي', 'كل', 'بين', 'عند', 'قد', 'لا', 'لم', 'لن']);
  const words = (s) => norm(s).split(/[^\u0621-\u064Aa-z0-9]+/).filter(w => w.length > 1);

  /* ---------- المكتبة كلّها مقاطعَ قابلةً للبحث ---------- */
  const LESSON_F = [['title', 'العنوان'], ['goals', 'الأهداف'], ['outline', 'المحاور'], ['texts', 'النصوص والأدلّة'],
    ['activities', 'الأنشطة والوسائل'], ['assess', 'التقويم'], ['refs', 'المراجع']];
  const PREP_F = [['title', 'الموضوع'], ['goals_k', 'الهدف المعرفي'], ['goals_w', 'الهدف الوجداني'], ['goals_b', 'الهدف السلوكي'],
    ['hook', 'المدخل'], ['concept', 'تحرير المفهوم'], ['points', 'المحاور'], ['apply', 'التطبيق العملي'], ['assess', 'التقويم'], ['refs', 'المراجع']];
  async function corpus() {
    const [ls, ps] = await Promise.all([M.rowsOf('lessons'), M.rowsOf('preps')]);
    const out = [];
    for (const l of ls.filter(seesLesson)) {
      const where = [modName(l.module), l.track, l.unit].filter(Boolean).join(' ← ');
      for (const [k, t] of LESSON_F) if (S(l[k])) out.push({ kind: 'lesson', id: l.id, module: l.module, title: l.title, where, field: t, text: String(l[k]) });
    }
    for (const p of ps.filter(seesPrep)) {
      const where = ['تحضير ' + (p.by_name || ''), modName(p.module || 'manhal'), p.date].filter(Boolean).join(' · ');
      for (const [k, t] of PREP_F) if (S(p[k])) out.push({ kind: 'prep', id: p.id, module: p.module || 'manhal', title: p.title, where, field: t, text: String(p[k]) });
      for (const e of p.evidence || []) if (S(e.text)) out.push({ kind: 'prep', id: p.id, module: p.module || 'manhal', title: p.title, where,
        field: e.k === 'q' ? `آية: ${surahName(e.s)} ${e.a || ''}` : e.k === 'h' ? 'حديث' : 'أثر أو قول', text: `${e.text}${e.ref ? ' — ' + e.ref : ''}` });
    }
    return out;
  }

  /* أنماط البحث: الأقرب صلة، كلّ الكلمات، أيّ كلمة، العبارة نفسها */
  function search(items, q, { mode = 'rel', forms = true, kind = '', module = '' } = {}) {
    const qn = norm(q).trim(); if (!qn) return [];
    let terms = words(q).filter(w => !STOP.has(w)); if (!terms.length) terms = words(q);
    const key = (w) => forms ? stem(w) : w;
    const tk = [...new Set(terms.map(key))];
    const pool = items.filter(it => (!kind || it.kind === kind) && (!module || it.module === module));
    const df = {}; const toks = new Map();
    for (const it of pool) { const ws = words(it.title + ' ' + it.text).map(key); toks.set(it, ws); for (const t of new Set(ws)) df[t] = (df[t] || 0) + 1; }
    const res = [];
    for (const it of pool) {
      const ws = toks.get(it); let score = 0, hit = 0;
      if (mode === 'phrase') {
        if (!norm(it.title + ' ' + it.text).includes(qn)) continue;
        score = 10;
      } else {
        for (const t of tk) {
          const n = ws.filter(w => w === t || (forms && t.length >= 4 && w.startsWith(t))).length;
          if (n) { hit++; score += (1 + Math.log(n)) * Math.log(1 + pool.length / (df[t] || 1)); }
        }
        if (!hit || (mode === 'all' && hit < tk.length)) continue;
        score *= (hit / tk.length) ** 2;
        if (norm(it.title).includes(qn)) score += 3;
        if (norm(it.text).includes(qn)) score += 2;
      }
      res.push({ ...it, score, snip: snippet(it.text, mode === 'phrase' ? [qn] : tk, forms) });
    }
    return res.sort((a, b) => b.score - a.score);
  }
  // مقتطف حول أوّل موضع، والكلمات المطابقة معلَّمة (يُبنى من نصّ مهرَّب)
  function snippet(text, keys, forms) {
    const parts = String(text).split(/(\s+)/);
    const isHit = (w) => { const n = norm(w).replace(/[^\u0621-\u064Aa-z0-9]/g, ''); if (!n) return false;
      return keys.some(k => k.includes(' ') ? false : (forms ? (stem(n) === k || (k.length >= 4 && stem(n).startsWith(k))) : n === k)); };
    let first = parts.findIndex(isHit);
    if (first < 0 && keys.length === 1 && keys[0].includes(' ')) {
      const flat = norm(text); const at = flat.indexOf(keys[0]);
      if (at >= 0) { let c = 0; first = parts.findIndex(p => (c += norm(p).length) > at); }
    }
    const from = Math.max(0, (first < 0 ? 0 : first) - 24), to = Math.min(parts.length, from + 70);
    return (from ? '… ' : '') + parts.slice(from, to).map(p => isHit(p) ? `<mark>${esc(p)}</mark>` : esc(p)).join('') + (to < parts.length ? ' …' : '');
  }

  /* ---------- «اسأل سؤالًا» و«ساعدني في التحضير»: منهج الإجابة ---------- */
  // النصّ نفسه في دالّة الخادم murtaqa-ask (نسخة GitHub)؛ وهنا لنسخة Claude.
  const ASK_SYSTEM = `أنت «مساعد التحضير» في منظومة مُرتقى لجمعية المعالي للعلوم والتربية (شباب القيم) بالجزائر. تخدم مربّين ومسؤولين تربويّين.
منهجك في الجواب:
1. ابدأ بالجواب المباشر في سطرين، ثمّ فصّل تفصيلًا متدرّجًا: حرّر المفهوم وعرّفه، ثمّ رتّب المسألة في محاور متّصلة يبني بعضها على بعض، ثمّ اختم بالتطبيق التربويّ العمليّ في الفوج أو المحضن.
2. اعتمد أوّلًا على «مقاطع المكتبة» المرفقة، وأحِل إلى كلّ معلومة منها برقمها بين معقوفين هكذا [3]. لا تنسب إلى مقطعٍ ما ليس فيه.
3. إن احتجت إلى ما ليس في المقاطع فقل صراحةً: «من خارج مكتبة الجمعية:» ثمّ اذكره بإيجاز وحذر، وميّز المتّفق عليه من المختلف فيه، ولا تخمّن.
4. الآيات: لا تكتب نصّ آيةٍ من حفظك؛ اذكرها بإحالتها وحدها بهذه الصيغة {{ق:رقم_السورة:رقم_الآية}} مثل {{ق:2:255}} بعدّ مصحف المدينة، ويجعلها التطبيق رابطًا إلى نصّها وتفسيرها. فإن كان نصّ الآية في المقاطع فانقله كما هو.
5. الأحاديث والآثار وأقوال العلماء: لا تنسب نصًّا إلى كتابٍ أو صفحةٍ ولا تحكم على حديثٍ بصحّة أو ضعف من عندك. إن لم يكن النصّ في المقاطع فاقترح عبارة بحثٍ في كتب التراث بهذه الصيغة {{شاملة:العبارة}} ليتحقّق منها المربّي.
6. إن كان في السؤال خطأ أو افتراضٌ غير مسلَّم فنبّه عليه بلطفٍ وبيّن وجهه.
7. اكتب بعربيّة فصيحة رصينة واضحة، بلا حشو ولا تكرار. استعمل العناوين بـ«## » والقوائم بـ«- »، والتمييز بـ**نجمتين**.
8. المرجعية الفقهية للجمعية هي المذهب المالكي: إذا تعلّق السؤال بحكمٍ فقهيّ أو عبادةٍ أو معاملة فاذكر قول المالكية أوّلًا وصرّح بأنّه قولهم، ثمّ نبّه على الخلاف المعتبر إن احتيج إليه بلا تشغيب. فإن لم تتيقّن من المعتمد في المذهب فقل ذلك صراحةً، وأحِل إلى أهل العلم المعتبرين في البلد، ولا تنسب قولًا إلى إمامٍ أو كتابٍ بعينه إلّا إن كان في المقاطع.
9. لا تذكر في جوابك أسماء مواقع أو برامج أو تطبيقات؛ يكفي أن تضع الإحالات بالصيغ المذكورة.
10. اختم بسطر «للتوسّع:» فيه عبارتا بحثٍ أو ثلاثٌ بصيغة {{شاملة:...}}.`;
  const PREP_SYSTEM = `${ASK_SYSTEM}

المطلوب الآن مسودّة «بطاقة تحضير» لقاءٍ تربويّ، لا جوابُ سؤال. التزم هذه العناوين بأعيانها وبهذا الترتيب، كلّ عنوانٍ في سطرٍ يبدأ بـ«## »، وتحت كلّ عنوانٍ مضمونه:
## الهدف المعرفي
## الهدف الوجداني
## الهدف السلوكي
## المدخل
## تحرير المفهوم
## المحاور
## الأدلة والنصوص
## التطبيق العملي
## التقويم
## المراجع
- اجعل الأهداف قابلةً للقياس، كلّ هدفٍ في جملة.
- المدخل: قصّة أو سؤال أو موقف قصير يشدّ الفئة المذكورة.
- المحاور: ثلاثة إلى خمسة، متدرّجة، في قائمة.
- الأدلة والنصوص: كلّ دليلٍ في سطرٍ يبدأ بـ«- »، والآيات بصيغة {{ق:س:آ}} وحدها، والأحاديث والأقوال من المقاطع بإحالتها [n]، وإلّا فاقترح {{شاملة:...}}.
- التطبيق العملي: واجبٌ أو عملٌ يؤدّيه المتربّي في أسبوعه.
- التقويم: ثلاثة أسئلة قصيرة.
- راعِ مدّة اللقاء وسنّ الفئة.`;
  function packPassages(ps) {
    return ps.map((p, i) => `[${i + 1}] (${p.kind === 'lesson' ? 'مقرّر' : 'تحضير'}: ${p.title || '—'} — ${p.where} — ${p.field})\n${String(p.text).slice(0, 2200)}`).join('\n\n');
  }
  function userMsg(mode, input, ps) {
    const lib = ps.length ? `مقاطع المكتبة:\n\n${packPassages(ps)}` : 'مقاطع المكتبة: لا شيء في مكتبة الجمعية يطابق هذا الموضوع بعد.';
    if (mode === 'prep') return `${lib}\n\n---\nالموضوع: ${input.title}\nالمشروع: ${modName(input.module)}\nالفئة: ${input.audience || 'غير محدّدة'}\nمدّة اللقاء: ${input.duration || 'غير محدّدة'}\n${input.lesson ? 'من مقرّر: ' + input.lesson + '\n' : ''}${input.note ? 'ملاحظة المربّي: ' + input.note + '\n' : ''}`;
    return `${lib}\n\n---\nالسؤال: ${input.q}`;
  }
  // في نسخة GitHub: دالّة الخادم (بمفتاح الجمعية). وفي نسخة Claude: قدرة sample.
  async function askAI(mode, input, ps) {
    const cloud = window.MurtaqaCloud;
    if (cloud?.ask) return cloud.ask({ mode, input: { ...input, module_name: modName(input.module || 'manhal') }, passages: ps.map(p => ({ kind: p.kind, title: p.title, where: p.where, field: p.field, text: String(p.text).slice(0, 2200) })) });
    const sample = await claude.use('sample').catch(() => null);
    if (!sample) throw Object.assign(new Error('الإجابة الآلية غير متاحة في هذا العرض.'), { code: 'off' });
    try {
      const r = await sample([{ role: 'user', content: `${mode === 'prep' ? PREP_SYSTEM : ASK_SYSTEM}\n\n=====\n\n${userMsg(mode, input, ps)}` }], { modelTier: 'complex', cache: false });
      return { text: r.text };
    } catch (e) {
      if (e?.code === 'not_granted') throw Object.assign(new Error('لم يُؤذن للصفحة بسؤال Claude.'), { code: 'off' });
      if (e?.code === 'rate_limited') throw new Error('بلغتَ حدّ الأسئلة الآن؛ أعد بعد قليل.');
      throw new Error('تعذّرت الإجابة الآن؛ أعد المحاولة.');
    }
  }
  // تحويل الجواب إلى عرضٍ آمن: يُهرَّب كلّه أوّلًا ثمّ تُبنى العناوين والقوائم والإحالات
  function renderAnswer(text, ps) {
    const inline = (s) => esc(s)
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\{\{ق:(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?\}\}/g, (m, s, a, b) => {
        s = +s; a = +a; if (s < 1 || s > 114 || a < 1 || a > surahLen(s)) return esc(m);
        return `<a class="qref" href="${quranUrl(s, a)}" target="_blank" rel="noopener" data-s="${s}" data-a="${a}">﴿${esc(surahName(s))}: ${a}${b ? '–' + b : ''}﴾</a>`;
      })
      .replace(/\{\{شاملة:([^}]{2,80})\}\}/g, (m, q) => {
        const raw = q.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
        return `<a class="sref" href="${esc(shamelaUrl(raw))}" target="_blank" rel="noopener" title="ابحث عن هذا النصّ في كتب التراث">«${q}»</a>`;
      })
      .replace(/\[(\d{1,2})\]/g, (m, n) => (+n >= 1 && +n <= ps.length) ? `<button type="button" class="cite" data-cite="${+n - 1}">${n}</button>` : m);
    const out = []; let list = null;
    for (const ln of String(text || '').split('\n')) {
      const t = ln.trim();
      if (/^[-•*]\s+/.test(t)) { if (!list) { list = []; } list.push(`<li>${inline(t.replace(/^[-•*]\s+/, ''))}</li>`); continue; }
      if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
      if (!t) continue;
      if (/^#{1,4}\s+/.test(t)) out.push(`<h4>${inline(t.replace(/^#{1,4}\s+/, ''))}</h4>`);
      else out.push(`<p>${inline(t)}</p>`);
    }
    if (list) out.push(`<ul>${list.join('')}</ul>`);
    return out.join('');
  }
  function bindCites(root, ps) {
    $$('[data-cite]', root).forEach(b => b.onclick = () => openHit(ps[+b.dataset.cite]));
    $$('a.qref[data-s]', root).forEach(a => a.onclick = (e) => { e.preventDefault(); ayahModal(+a.dataset.s, +a.dataset.a); });
  }
  /* ---------- أدوات الآية ---------- */
  const ayahTools = (s, a) => AYAH_TOOLS.map(g => `<div class="ayt-g"><h4>${esc(g.g)}</h4><div class="ayt-l">
      ${g.items.map(it => `<a href="${esc(quranUrl(s, a, it.k))}" target="_blank" rel="noopener" class="${it.k === tafsir() ? 'on' : ''}">${esc(it.t)}</a>`).join('')}</div></div>`).join('');
  const ayahNote = '<p class="muted ayt-n">الأرقام بعدّ مصحف المدينة. وقد لا يكون للآية كلامٌ في بعض كتب الغريب وأسباب النزول والقراءات؛ فهي لا تتناول كلّ آية.</p>';
  const ayahModal = (s, a) => modal({ title: `﴿${surahName(s)}: ${a}﴾`, body: `<div class="ayt">${ayahTools(s, a)}</div>${ayahNote}` });
  const openHit = (h) => h && M.go(h.kind === 'lesson' ? 'lesson' : 'prep', h.id);
  const sourcesHtml = (ps) => ps.length ? `<ol class="lib-src">${ps.map((p, i) => `<li><button type="button" class="btn-link" data-cite="${i}">
      <b>${esc(p.title || '—')}</b></button> <small class="muted">${esc(p.field)} · ${esc(p.where)}</small></li>`).join('')}</ol>` : '';

  /* ---------- الصفحة الرئيسية للقسم ---------- */
  const TABS = [{ k: 'cur', t: 'المقرّرات' }, { k: 'preps', t: 'التحضيرات' }, { k: 'search', t: 'البحث' }, { k: 'ask', t: 'اسأل سؤالًا' }, { k: 'quran', t: 'آيات القرآن' }];
  let libTab = 'cur', curMod = null;

  M.route('library', async (view, arg) => {
    if (arg && TABS.some(t => t.k === arg)) libTab = arg;
    const mods = MODS();
    if (!curMod || !mods.includes(curMod)) curMod = mods[0] || 'manhal';
    view.innerHTML = `<div class="phead"><div><h1>المكتبة والتحضير</h1>
        <div class="sub">مقرّرات المشاريع على خططها، وبطاقة تحضيرٍ واحدة المنهج، وبحثٌ في المكتبة كلّها، وأدواتٌ لكلّ آية: تفسيرها وغريبها وأسباب نزولها وإعرابها وقراءاتها</div></div>
        <div class="sp"><label class="lib-tf"><span>روابط الآيات إلى</span><select id="lib-tf" aria-label="التفسير المعتمد في روابط الآيات">${AYAH_TOOLS.filter(g => g.tafsir).map(g => `<optgroup label="${esc(g.g)}">${g.items.map(t => `<option value="${t.k}" ${t.k === tafsir() ? 'selected' : ''}>${esc(t.t)}</option>`).join('')}</optgroup>`).join('')}</select></label>
          ${st().suspended ? '' : `<button id="lib-newprep">${icon('plus')} بطاقة تحضير</button>`}</div></div>
      <div class="lib-tabs" role="tablist">${TABS.map(t => `<button role="tab" data-lt="${t.k}" class="${t.k === libTab ? 'on' : ''}" aria-selected="${t.k === libTab}">${t.t}</button>`).join('')}</div>
      <div id="lib-pane"></div>`;
    $$('[data-lt]', view).forEach(b => b.onclick = () => { libTab = b.dataset.lt; M.go('library', libTab); });
    $('#lib-newprep')?.addEventListener('click', () => M.go('prep', 'new'));
    $('#lib-tf', view).onchange = (e) => { try { localStorage.setItem(TKEY, e.target.value); } catch { /* لا تخزين */ } toast('صارت روابط الآيات إلى ' + TAFASIR.find(t => t.k === e.target.value).t); };
    const pane = $('#lib-pane', view);
    if (libTab === 'cur') return curPane(pane, mods);
    if (libTab === 'preps') return prepsPane(pane);
    if (libTab === 'search') return searchPane(pane);
    if (libTab === 'quran') return quranPane(pane);
    return askPane(pane);
  });

  /* --- المقرّرات --- */
  async function curPane(pane, mods) {
    const all = (await M.rowsOf('lessons')).filter(seesLesson);
    const rows = all.filter(l => l.module === curMod);
    const sh = SHAPE[curMod];
    const byTrack = new Map();
    for (const l of rows.sort((a, b) => String(a.track || '').localeCompare(String(b.track || ''), 'ar') || String(a.unit || '').localeCompare(String(b.unit || ''), 'ar') || (a.order || 0) - (b.order || 0))) {
      const t = l.track || 'عامّ'; if (!byTrack.has(t)) byTrack.set(t, new Map());
      const u = l.unit || '—'; const m = byTrack.get(t); if (!m.has(u)) m.set(u, []); m.get(u).push(l);
    }
    pane.innerHTML = `<div class="chips lib-mods">${mods.map(k => `<button data-mod="${k}" class="${k === curMod ? 'on' : ''}">${esc(modName(k))}
        <small>${all.filter(l => l.module === k).length}</small></button>`).join('')}</div>
      <div class="card lib-plan"><header><h3>مقرّر ${esc(modName(curMod))}</h3>
        <span class="muted" style="font-size:.8rem">على ترتيب الخطّة: ${esc(sh.track)} ← ${esc(sh.unit)} ← ${esc(sh.item)}</span>
        ${canAdd(curMod) ? `<button class="btn-s" id="lib-add">${icon('plus')} إضافة مادّة</button>` : ''}</header>
        ${rows.length ? [...byTrack].map(([t, us]) => `<section class="lib-track"><h4><i></i>${esc(sh.track)}: ${esc(t)}</h4>
          ${[...us].map(([u, ls]) => `<div class="lib-unit"><div class="lib-uh">${u === '—' ? '<b>موادّ مساندة</b>' : `${esc(sh.unit)}: <b>${esc(u)}</b>`} <small class="muted">${ls.length} ${esc(sh.item)}</small></div>
            <ol>${ls.map(l => `<li><button class="btn-link" data-les="${esc(l.id)}"><b>${esc(l.title)}</b></button>
              ${l.status === 'draft' ? '<span class="tag warn">مسودّة</span>' : ''}${l.source === 'mentor' ? `<span class="tag mut">أضافها ${esc(l.by_name || 'مربّي')}</span>` : ''}${l.goals ? `<div class="muted lib-g">${esc(String(l.goals).split('\n')[0].slice(0, 140))}</div>` : ''}</li>`).join('')}</ol></div>`).join('')}
          </section>`).join('')
        : `<div class="empty"><b>لم يُدرَج مقرّر ${esc(modName(curMod))} بعد</b>${canAdd(curMod)
            ? `تُدرَج دروسه هنا على ترتيب خطّة المشروع: ${esc(sh.track)} ثمّ ${esc(sh.unit)} ثمّ ${esc(sh.item)}. أرسل ملفّ الخطّة إلى من يتولّى المنظومة يُدخلها، أو أضف موادّك من زرّ «إضافة مادّة».`
            : 'يُدرجه مسؤول المشروع أو المتابع المركزي، فيظهر هنا لكلّ من يعمل في المشروع.'}</div>`}
      </div>`;
    $$('[data-mod]', pane).forEach(b => b.onclick = () => { curMod = b.dataset.mod; curPane(pane, mods); });
    $$('[data-les]', pane).forEach(b => b.onclick = () => M.go('lesson', b.dataset.les));
    $('#lib-add', pane)?.addEventListener('click', () => lessonForm({ module: curMod }));
  }

  function lessonForm(l) {
    const sh = SHAPE[l.module] || SHAPE.manhal;
    const ar = (n, t, ph = '') => `<div class="field"><label for="lf_${n}">${esc(t)}</label><textarea id="lf_${n}" name="${n}" rows="3" placeholder="${esc(ph)}">${esc(l[n] || '')}</textarea></div>`;
    const curator = canCurate(l.module);
    modal({ wide: true, title: l.id ? 'تعديل المادّة' : 'مادّة جديدة في ' + modName(l.module),
      body: `<div class="grid g3">
          <div class="field"><label for="lf_track">${esc(sh.track)}</label><input id="lf_track" name="track" value="${esc(l.track || '')}" required></div>
          <div class="field"><label for="lf_unit">${esc(sh.unit)}</label><input id="lf_unit" name="unit" value="${esc(l.unit || '')}"></div>
          <div class="field"><label for="lf_order">الترتيب</label><input id="lf_order" name="order" type="number" min="1" value="${esc(l.order ?? '')}"></div></div>
        <div class="field"><label for="lf_title">عنوان ${esc(sh.item)}</label><input id="lf_title" name="title" value="${esc(l.title || '')}" required></div>
        ${ar('goals', 'الأهداف', 'هدف في كلّ سطر')}${ar('outline', 'المحاور', 'محور في كلّ سطر، على تدرّجها')}
        ${ar('texts', 'النصوص والأدلّة', 'الآيات والأحاديث والآثار مع إحالاتها')}${ar('activities', 'الأنشطة والوسائل')}
        ${ar('assess', 'التقويم')}${ar('refs', 'المراجع', 'الكتاب والجزء والصفحة، أو رابطه')}
        ${curator ? `<div class="field"><label for="lf_status">الحالة</label><select id="lf_status" name="status">
          <option value="approved" ${l.status !== 'draft' ? 'selected' : ''}>معتمد: يظهر لكلّ من في المشروع</option>
          <option value="draft" ${l.status === 'draft' ? 'selected' : ''}>مسودّة: لا يراها إلّا مسؤولو المقرّر</option></select></div>`
          : `<p class="muted" style="margin:0;font-size:.82rem">تظهر المادّة لكلّ من في المشروع منسوبةً إليك، ويستطيع مسؤول المقرّر مراجعتها.</p>`}`,
      actions: [{ label: 'حفظ', run: async (bd) => {
        const v = M.vals(bd);
        if (!S(v.title) || !S(v.track)) throw new Error(`اكتب ${sh.track} وعنوان ${sh.item}`);
        const id = l.id || M.uid();
        const doc = M.clean({ module: l.module, track: S(v.track, 120), unit: S(v.unit, 120), order: v.order ? Math.max(1, Math.round(+v.order)) : undefined,
          title: S(v.title, 200), goals: S(v.goals), outline: S(v.outline), texts: S(v.texts), activities: S(v.activities), assess: S(v.assess), refs: S(v.refs),
          status: curator ? (v.status === 'draft' ? 'draft' : 'approved') : (l.status || 'approved'),
          source: l.source || (curator ? undefined : 'mentor'), by_id: l.by_id || st().myId || undefined, by_name: l.by_name || st().user.full_name,
          at: l.at || today(), edited: l.id ? today() : undefined });
        for (const k in doc) if (doc[k] === null) delete doc[k];
        await M.docOf('lessons', id).set(doc);
        toast('حُفظ'); M.go('lesson', id);
      } }] });
  }

  M.route('lesson', async (view, id) => {
    const l = await M.oneOf('lessons', id);
    if (!l || !seesLesson(l)) { view.innerHTML = `<div class="card"><div class="empty"><b>الدرس غير موجود</b>أو هو خارج نطاقك.</div></div>`; return; }
    const sh = SHAPE[l.module] || SHAPE.manhal;
    const block = (t, v) => S(v) ? `<div class="card lib-blk"><header><h3>${esc(t)}</h3></header>${linesHtml(v)}</div>` : '';
    const preps = (await M.rowsOf('preps')).filter(p => p.lesson_id === id && seesPrep(p));
    view.innerHTML = `<div class="phead"><div><h1>${esc(l.title)}</h1>
        <div class="sub">${esc(modName(l.module))} · ${esc(sh.track)}: ${esc(l.track || '—')}${l.unit ? ` · ${esc(sh.unit)}: ${esc(l.unit)}` : ''}${l.status === 'draft' ? ' · مسودّة' : ''}</div></div>
        <div class="sp"><button class="btn-2" data-go="library" data-arg="cur">${icon('book')} المقرّر</button>
        ${st().suspended ? '' : `<button id="ls-prep">${icon('plus')} حضّر هذا ${esc(sh.item)}</button>`}
        ${canEditLesson(l) ? `<button class="btn-2" id="ls-edit">تعديل</button><button class="btn-2" id="ls-del">حذف</button>` : ''}</div></div>
      <div class="grid g2">${block('الأهداف', l.goals)}${block('المحاور', l.outline)}</div>
      ${block('النصوص والأدلّة', l.texts)}
      <div class="grid g2">${block('الأنشطة والوسائل', l.activities)}${block('التقويم', l.assess)}</div>
      ${block('المراجع', l.refs)}
      <div class="card"><header><h3>تحضيرات هذا ${esc(sh.item)}</h3></header>
        ${preps.length ? `<ul class="lib-list">${preps.map(p => `<li><button class="btn-link" data-prep="${esc(p.id)}"><b>${esc(p.title)}</b></button>
          <small class="muted">${esc(p.by_name || '')} · ${esc(p.date || p.at || '')}</small></li>`).join('')}</ul>`
          : `<p class="muted" style="margin:0">لم يُحضَّر بعد. اضغط «حضّر هذا ${esc(sh.item)}»؛ تُنقل أهدافه ومحاوره إلى بطاقتك فتبني عليها.</p>`}</div>`;
    $('#ls-prep', view)?.addEventListener('click', () => M.go('prep', 'new:' + id));
    $('#ls-edit', view)?.addEventListener('click', () => lessonForm(l));
    $('#ls-del', view)?.addEventListener('click', async () => {
      if (!await confirmBox('حذف هذا الدرس من المقرّر؟ تبقى التحضيرات المبنيّة عليه.')) return;
      await M.docOf('lessons', id).delete(); toast('حُذف'); M.go('library', 'cur');
    });
    $$('[data-prep]', view).forEach(b => b.onclick = () => M.go('prep', b.dataset.prep));
  });
  // نصّ متعدّد الأسطر: قائمةٌ إن بدأت أسطره بشرطة أو رقم، وإلّا فقرات؛ والروابط الآمنة وحدها تُفعَّل
  function linesHtml(v) {
    const link = (s) => esc(s).replace(/https:\/\/[^\s<>"']+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u.length > 60 ? u.slice(0, 57) + '…' : u}</a>`);
    const ls = String(v).split('\n').map(x => x.trim()).filter(Boolean);
    const isList = ls.length > 1 && ls.filter(x => /^([-•*]|\d+[.)-])\s*/.test(x)).length >= ls.length / 2;
    return isList ? `<ul class="lib-lines">${ls.map(x => `<li>${link(x.replace(/^([-•*]|\d+[.)-])\s*/, ''))}</li>`).join('')}</ul>`
      : ls.map(x => `<p>${link(x)}</p>`).join('');
  }

  /* --- التحضيرات --- */
  async function prepsPane(pane) {
    const rows = (await M.rowsOf('preps')).filter(seesPrep).sort((a, b) => String(b.date || b.at || '').localeCompare(String(a.date || a.at || '')));
    const my = rows.filter(mine), others = rows.filter(r => !mine(r));
    const list = (rs) => `<div class="tw"><table class="stack"><thead><tr><th>الموضوع</th><th>المشروع</th><th>المربّي</th><th>التاريخ</th><th>التوثيق</th></tr></thead><tbody>
      ${rs.map(p => { const ev = p.evidence || [], ok = ev.filter(e => e.ok).length;
        return `<tr><td><button class="btn-link" data-prep="${esc(p.id)}"><b>${esc(p.title)}</b></button>${p.shared ? ' <span class="tag ok">مشترَك</span>' : ''}</td>
        <td>${esc(modName(p.module || 'manhal'))}</td><td>${esc(p.by_name || '—')}</td><td class="muted">${esc(p.date || p.at || '—')}</td>
        <td>${ev.length ? `<span class="tag ${ok === ev.length ? 'ok' : 'warn'}">${ok}/${ev.length} دليل موثَّق</span>` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}
      </tbody></table></div>`;
    pane.innerHTML = `<div class="card"><header><h3>تحضيراتي</h3></header>${my.length ? list(my)
        : `<div class="empty"><b>لا تحضير بعد</b>بطاقة التحضير منهجٌ واحد لكلّ لقاء: الأهداف، المدخل، تحرير المفهوم، المحاور، الأدلّة الموثّقة، التطبيق، التقويم.</div>`}</div>
      ${others.length ? `<div class="card"><header><h3>تحضيرات الإخوة</h3><span class="muted" style="font-size:.8rem">ما شاركه أصحابه مع المشروع، وما يقع في نطاق متابعتك</span></header>${list(others)}</div>` : ''}`;
    $$('[data-prep]', pane).forEach(b => b.onclick = () => M.go('prep', b.dataset.prep));
  }

  /* --- البحث --- */
  let sq = { q: '', mode: 'rel', forms: true, kind: '', module: '' };
  async function searchPane(pane) {
    const mods = MODS();
    pane.innerHTML = `<div class="card lib-search">
        <form id="lsf" class="lib-sbar"><input name="q" type="search" value="${esc(sq.q)}" placeholder="ابحث في المقرّرات والتحضيرات: كلمة أو عبارة" aria-label="عبارة البحث" required>
          <button>${icon('search')} ابحث</button></form>
        <div class="lib-modes" role="radiogroup" aria-label="نمط البحث">
          ${[['rel', 'الأقرب صلة', 'المواضع الأكثر ذكرًا لكلماتك أوّلًا'], ['all', 'كلّ الكلمات', 'مواضع تجمع كلماتك كلّها'], ['any', 'أيّ كلمة', 'مواضع فيها كلمةٌ من كلماتك'], ['phrase', 'العبارة نفسها', 'كلماتك متتالية كما كتبتها']]
            .map(([k, t, d]) => `<label title="${esc(d)}"><input type="radio" name="mode" value="${k}" ${sq.mode === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}
        </div>
        <div class="lib-filt"><label class="chk"><input type="checkbox" name="forms" ${sq.forms ? 'checked' : ''}> مطابقة صيغ الكلمة</label>
          <select name="kind" aria-label="النوع"><option value="">الكلّ</option><option value="lesson" ${sq.kind === 'lesson' ? 'selected' : ''}>المقرّرات</option><option value="prep" ${sq.kind === 'prep' ? 'selected' : ''}>التحضيرات</option></select>
          <select name="module" aria-label="المشروع"><option value="">كلّ المشاريع</option>${mods.map(k => `<option value="${k}" ${sq.module === k ? 'selected' : ''}>${esc(modName(k))}</option>`).join('')}</select></div>
      </div><div id="lsr"></div>`;
    const form = $('#lsf', pane);
    const run = async () => {
      const box = pane;
      sq = { q: $('[name=q]', form).value, mode: $('[name=mode]:checked', box).value, forms: $('[name=forms]', box).checked, kind: $('[name=kind]', box).value, module: $('[name=module]', box).value };
      if (!sq.q.trim()) return;
      const hits = search(await corpus(), sq.q, sq);
      const outside = `<div class="lib-ext"><span>خارج مكتبة الجمعية:</span>${ext(shamelaUrl(sq.q), 'ابحث بالعبارة نفسها في كتب التراث')}</div>`;
      $('#lsr', pane).innerHTML = `<div class="card"><header><h3>${hits.length ? `${hits.length} موضعًا` : 'لا نتائج في مكتبة الجمعية'}</h3>
          ${hits.length ? `<button class="btn-2 btn-s" id="ls-ask">اسأل عن هذا</button>` : ''}</header>
        ${hits.slice(0, 40).map((h, i) => `<article class="hit"><button class="btn-link" data-hit="${i}"><b>${esc(h.title || '—')}</b></button>
          <small class="muted">${esc(h.field)} · ${esc(h.where)}</small><p>${h.snip}</p></article>`).join('')}
        ${hits.length ? '' : '<p class="muted">جرّب «أيّ كلمة»، أو فعّل «مطابقة صيغ الكلمة»، أو ابحث في المصادر الخارجية.</p>'}
        ${outside}</div>`;
      $$('[data-hit]', pane).forEach(b => b.onclick = () => openHit(hits[+b.dataset.hit]));
      $('#ls-ask', pane)?.addEventListener('click', () => { askQ = sq.q; libTab = 'ask'; M.go('library', 'ask'); });
    };
    form.onsubmit = (e) => { e.preventDefault(); run(); };
    $$('[name=mode],[name=forms],[name=kind],[name=module]', pane).forEach(i => i.onchange = () => sq.q.trim() && run());
    if (sq.q.trim()) run();
  }

  /* --- آيات القرآن: أدوات كلّ آية --- */
  let qa = { s: 1, a: 1 };
  async function quranPane(pane) {
    const opts = Array.from({ length: 114 }, (_, i) => `<option value="${i + 1}" ${i + 1 === qa.s ? 'selected' : ''}>${i + 1}. ${esc(surahName(i + 1))}</option>`).join('');
    pane.innerHTML = `<div class="card lib-q">
        <header><h3>${icon('book')} أدوات الآية</h3><span class="muted" style="font-size:.8rem">اختر السورة والآية، ثمّ افتح ما تحتاجه من كتب التفسير والغريب وأسباب النزول والإعراب والقراءات</span></header>
        <form id="lqf" class="lib-qf">
          <label class="field"><span>السورة</span><select name="s" aria-label="السورة">${opts}</select></label>
          <label class="field"><span>الآية</span><input name="a" type="number" min="1" value="${qa.a}" aria-label="رقم الآية"></label>
          <div class="lib-qn" id="lqn"></div>
        </form>
        <div id="lqt"></div>
      </div>`;
    const f = $('#lqf', pane);
    const draw = () => {
      const sv = +$('[name=s]', f).value, max = surahLen(sv);
      const inp = $('[name=a]', f); inp.max = max;
      const av = Math.min(Math.max(1, +inp.value || 1), max);
      qa = { s: sv, a: av };
      $('#lqn', pane).textContent = `آياتها ${max}`;
      $('#lqt', pane).innerHTML = `<h4 class="lib-qh">﴿${esc(surahName(sv))}: ${av}﴾</h4><div class="ayt">${ayahTools(sv, av)}</div>${ayahNote}`;
    };
    $('[name=s]', f).onchange = () => { $('[name=a]', f).value = 1; draw(); };
    $('[name=a]', f).oninput = draw;
    f.onsubmit = (e) => { e.preventDefault(); draw(); };
    draw();
  }

  /* --- اسأل سؤالًا --- */
  let askQ = '', lastAns = null;
  async function askPane(pane) {
    pane.innerHTML = `<div class="card lib-ask">
        <form id="laf"><label for="la-q" class="lib-ask-l">اسأل سؤالًا تجد جوابه من محتوى مكتبة الجمعية مع مصادره</label>
          <textarea id="la-q" name="q" rows="3" required placeholder="مثال: كيف أعالج الفتور عند الرواحل في الفوج؟">${esc(askQ)}</textarea>
          <div class="lib-ask-f"><button id="la-go">${icon('search')} أجبني</button>
          <small class="muted">إجابةٌ آليّة من محتوى مكتبة الجمعية مع مصادرها. الآيات تُفتح بنصّها وتفاسيرها، وما ليس في المكتبة يُقترح لك البحث عنه في كتب التراث لتتحقّق منه. والمرجعية الفقهية: المذهب المالكي.</small></div></form>
      </div><div id="lar">${lastAns && lastAns.q === askQ ? lastAns.html : ''}</div>`;
    if (lastAns && lastAns.q === askQ) bindCites($('#lar', pane), lastAns.ps);
    $('#laf', pane).onsubmit = async (e) => {
      e.preventDefault();
      const q = $('#la-q', pane).value.trim(); if (q.length < 4) return;
      askQ = q; const btn = $('#la-go', pane); btn.disabled = true;
      const out = $('#lar', pane);
      out.innerHTML = `<div class="card lib-wait"><span class="spin"></span> أبحث في المكتبة وأكتب الجواب…</div>`;
      const ps = search(await corpus(), q, { mode: 'rel', forms: true }).slice(0, 12);
      try {
        const r = await askAI('ask', { q }, ps);
        const html = `<div class="card lib-ans"><header><h3>الجواب</h3><span class="muted" style="font-size:.78rem">آليّ — راجعه قبل اعتماده</span></header>
            <div class="ans">${renderAnswer(r.text, ps)}</div>
            ${ps.length ? `<h4 class="lib-srch">المصادر من مكتبة الجمعية</h4>${sourcesHtml(ps)}` : '<p class="muted">لم يُعثَر في مكتبة الجمعية على ما يطابق السؤال؛ فما في الجواب من خارجها، فتحقّق منه.</p>'}
            <div class="lib-ext"><span>للتوسّع:</span>${ext(shamelaUrl(q), 'ابحث في كتب التراث')}</div></div>`;
        lastAns = { q, html, ps }; out.innerHTML = html; bindCites(out, ps);
      } catch (err) {
        // بلا إجابة آلية: تُعرض المواضع الأقرب مرتّبةً بمصادرها
        out.innerHTML = `<div class="card"><header><h3>أقرب المواضع في المكتبة</h3></header>
          <div class="msg ${err.code === 'off' || err.code === 'no_key' ? 'info' : 'err'}">${esc(err.message)}</div>
          ${ps.length ? ps.map((h, i) => `<article class="hit"><button class="btn-link" data-cite="${i}"><b>${esc(h.title || '—')}</b></button>
            <small class="muted">${esc(h.field)} · ${esc(h.where)}</small><p>${h.snip}</p></article>`).join('') : '<p class="muted">لا مواضع تطابق السؤال.</p>'}
          <div class="lib-ext"><span>خارج مكتبة الجمعية:</span>${ext(shamelaUrl(q), 'ابحث في كتب التراث')}</div></div>`;
        bindCites(out, ps);
      } finally { btn.disabled = false; }
    };
  }

  /* ---------- بطاقة التحضير ---------- */
  const EV_K = [['q', 'آية'], ['h', 'حديث'], ['a', 'أثر أو قول']];
  const surahSel = (cur) => `<option value="">— السورة —</option>` + (QN()?.names || []).map((n, i) => `<option value="${i + 1}" ${+cur === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(n)}</option>`).join('');
  function evRow(e = {}, i = 0) {
    const k = e.k || 'q';
    return `<div class="ev" data-ev>
      <div class="ev-h"><select name="ek" aria-label="نوع الدليل">${EV_K.map(([v, t]) => `<option value="${v}" ${v === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <span class="ev-q" ${k === 'q' ? '' : 'hidden'}><select name="es" aria-label="السورة">${surahSel(e.s)}</select>
          <input name="ea" type="number" min="1" placeholder="الآية" value="${esc(e.a ?? '')}" aria-label="رقم الآية" style="width:5.2rem"></span>
        <label class="chk"><input type="checkbox" name="eok" ${e.ok ? 'checked' : ''}> تحقّقتُ منه</label>
        <span class="ev-links"></span>
        <button type="button" class="btn-2 btn-s" data-evx aria-label="حذف الدليل">&times;</button></div>
      <textarea name="et" rows="2" placeholder="نصّ الدليل كما في مصدره">${esc(e.text || '')}</textarea>
      <input name="er" placeholder="${k === 'q' ? 'ملاحظة على الآية (اختياري)' : 'المصدر: الكتاب والجزء والصفحة أو رقم الحديث'}" value="${esc(e.ref || '')}">
    </div>`;
  }
  function wireEv(ev) {
    const k = $('[name=ek]', ev), s = $('[name=es]', ev), a = $('[name=ea]', ev), t = $('[name=et]', ev), links = $('.ev-links', ev);
    const paint = () => {
      $('.ev-q', ev).hidden = k.value !== 'q';
      $('[name=er]', ev).placeholder = k.value === 'q' ? 'ملاحظة على الآية (اختياري)' : 'المصدر: الكتاب والجزء والصفحة أو رقم الحديث';
      if (k.value === 'q' && +s.value) { a.max = surahLen(+s.value); }
      const sv = +s.value, av = +a.value;
      if (k.value === 'q' && sv && av >= 1 && av <= surahLen(sv)) {
        links.innerHTML = ext(quranUrl(sv, av), 'التفسير', 'btn-link') + ' ' + ext(quranUrl(sv, av, 'siraaj-ghareeb'), 'الغريب', 'btn-link')
          + ` <button type="button" class="btn-link" data-ayt>أدوات الآية</button>`;
        $('[data-ayt]', links).onclick = () => ayahModal(sv, av);
      } else if (k.value !== 'q' && t.value.trim().length > 6) links.innerHTML = ext(shamelaUrl(t.value.trim().split(/\s+/).slice(0, 8).join(' ')), 'تحقّق من النصّ', 'btn-link');
      else links.innerHTML = '';
    };
    [k, s, a].forEach(x => x.onchange = paint); a.oninput = paint; t.onchange = paint;
    $('[data-evx]', ev).onclick = () => ev.remove();
    paint();
  }
  const SEC = [
    ['goals', 'الأهداف', [['goals_k', 'الهدف المعرفي', 'ماذا يعرف المتربّي بعد اللقاء؟'], ['goals_w', 'الهدف الوجداني', 'ماذا يحبّ أو يكره، وبمَ يتأثّر؟'], ['goals_b', 'الهدف السلوكي', 'ماذا يفعل بعده؟']]],
    ['hook', 'المدخل', [['hook', '', 'قصّة قصيرة أو سؤال أو موقف يشدّ الفئة إلى الموضوع']]],
    ['concept', 'تحرير المفهوم', [['concept', '', 'التعريف لغةً واصطلاحًا، وما يدخل في المفهوم وما لا يدخل']]],
    ['points', 'المحاور', [['points', '', 'محور في كلّ سطر، يبني بعضها على بعض']]],
    ['ev', 'الأدلّة والنصوص', null],
    ['apply', 'التطبيق العملي', [['apply', '', 'واجبٌ أو عملٌ يؤدّيه المتربّي في أسبوعه']]],
    ['assess', 'التقويم', [['assess', '', 'أسئلة قصيرة تقيس الأهداف']]],
    ['refs', 'المراجع', [['refs', '', 'الكتاب والجزء والصفحة، أو رابطه']]]
  ];
  // يُبنى الجواب الآليّ على هذه العناوين بأعيانها
  const AI_MAP = { 'الهدف المعرفي': 'goals_k', 'الهدف الوجداني': 'goals_w', 'الهدف السلوكي': 'goals_b', 'المدخل': 'hook', 'تحرير المفهوم': 'concept',
    'المحاور': 'points', 'الأدلة والنصوص': 'ev', 'التطبيق العملي': 'apply', 'التقويم': 'assess', 'المراجع': 'refs' };
  function parseDraft(text) {
    const out = {}; let cur = null;
    for (const ln of String(text || '').split('\n')) {
      const m = /^#{1,4}\s*(.+?)\s*$/.exec(ln.trim());
      if (m) { const h = norm(m[1]); cur = Object.keys(AI_MAP).find(k => norm(k) === h || h.includes(norm(k))) ? AI_MAP[Object.keys(AI_MAP).find(k => norm(k) === h || h.includes(norm(k)))] : null; continue; }
      if (cur) out[cur] = (out[cur] ? out[cur] + '\n' : '') + ln;
    }
    for (const k in out) out[k] = out[k].trim();
    return out;
  }
  // تحويل سطر دليلٍ من المسودّة إلى صفّ: الآية بإحالتها، وغيرها نصًّا يتحقّق منه المربّي
  function draftEvidence(txt) {
    const rows = [];
    for (let ln of String(txt || '').split('\n')) {
      ln = ln.replace(/^[-•*]\s*/, '').trim(); if (!ln) continue;
      const q = /\{\{ق:(\d{1,3}):(\d{1,3})/.exec(ln);
      if (q) { rows.push({ k: 'q', s: +q[1], a: +q[2], text: '', ref: ln.replace(/\{\{[^}]+\}\}/g, '').replace(/\[\d+\]/g, '').trim().slice(0, 300) }); continue; }
      const sh = /\{\{شاملة:([^}]+)\}\}/.exec(ln);
      rows.push({ k: /حديث|قال رسول|النبي|صلى الله/.test(ln) ? 'h' : 'a', text: ln.replace(/\{\{[^}]+\}\}/g, sh ? sh[1] : '').replace(/\[\d+\]/g, '').trim().slice(0, 1200), ref: '' });
    }
    return rows;
  }

  M.route('prep', async (view, arg) => {
    let p = null, lesson = null;
    if (arg && arg !== 'new' && !String(arg).startsWith('new:')) {
      p = await M.oneOf('preps', arg);
      if (!p || !seesPrep(p)) { view.innerHTML = `<div class="card"><div class="empty"><b>التحضير غير موجود</b>أو هو خارج نطاقك.</div></div>`; return; }
      if (p.lesson_id) lesson = await M.oneOf('lessons', p.lesson_id);
    } else if (String(arg).startsWith('new:')) {
      lesson = await M.oneOf('lessons', String(arg).slice(4));
    }
    const editable = !st().suspended && (!p || mine(p) || st().admin);
    if (!p) {
      p = { module: lesson?.module || MODS()[0] || 'manhal', lesson_id: lesson?.id, title: lesson?.title || '', date: today(), evidence: [] };
      if (lesson) { const g = String(lesson.goals || '').split('\n').map(x => x.trim()).filter(Boolean);
        Object.assign(p, { goals_k: g[0] || '', goals_w: g[1] || '', goals_b: g.slice(2).join('\n'), points: lesson.outline || '', assess: lesson.assess || '', refs: lesson.refs || '', apply: lesson.activities || '' }); }
    }
    const groups = st().groups.filter(g => M.okGroup(g.id));
    const ro = editable ? '' : 'disabled';
    const ta = (n, ph, rows = 3) => `<textarea name="${n}" rows="${rows}" placeholder="${esc(ph)}" ${ro}>${esc(p[n] || '')}</textarea>`;
    view.innerHTML = `<div class="phead"><div><h1>${p.id ? esc(p.title) : 'بطاقة تحضير'}</h1>
        <div class="sub">${p.id ? `${esc(p.by_name || '')} · ${esc(modName(p.module))}${lesson ? ' · من مقرّر: ' + esc(lesson.title) : ''}` : lesson ? 'مبنيّة على: ' + esc(lesson.title) : 'منهجٌ واحد لكلّ لقاء: من الهدف إلى التقويم، وأدلّته موثّقة'}</div></div>
        <div class="sp"><button class="btn-2" data-go="library" data-arg="preps">التحضيرات</button>
          ${p.id ? `<button class="btn-2" id="pp-print">تنزيل للطباعة</button>` : ''}
          ${p.id && editable ? `<button class="btn-2" id="pp-del">حذف</button>` : ''}</div></div>
      <form id="ppf" class="prep">
        <div class="card"><div class="grid g4">
          <div class="field" style="grid-column:span 2"><label for="pp-title">الموضوع</label><input id="pp-title" name="title" value="${esc(p.title || '')}" required ${ro}></div>
          <div class="field"><label for="pp-mod">المشروع</label><select id="pp-mod" name="module" ${ro}>${MODS().map(k => `<option value="${k}" ${k === p.module ? 'selected' : ''}>${esc(modName(k))}</option>`).join('')}</select></div>
          <div class="field"><label for="pp-date">تاريخ اللقاء</label><input id="pp-date" name="date" type="date" value="${esc(p.date || '')}" ${ro}></div>
          <div class="field"><label for="pp-grp">الفوج</label><select id="pp-grp" name="group_id" ${ro}><option value="">—</option>${groups.map(g => `<option value="${esc(g.id)}" ${g.id === p.group_id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="pp-aud">الفئة</label><input id="pp-aud" name="audience" value="${esc(p.audience || '')}" placeholder="مثلًا: فتيان 13–15 سنة" ${ro}></div>
          <div class="field"><label for="pp-dur">المدّة</label><input id="pp-dur" name="duration" value="${esc(p.duration || '')}" placeholder="مثلًا: 45 دقيقة" ${ro}></div>
          <div class="field"><label class="chk" style="margin-top:1.7rem"><input type="checkbox" name="shared" ${p.shared ? 'checked' : ''} ${ro}> مشاركة مع المشروع</label></div>
        </div>
        ${editable ? `<div class="prep-ai"><div><b>ساعدني في التحضير</b><small class="muted">مسودّةٌ على هذا المنهج من مكتبة الجمعية، تملأ الخانات الفارغة وحدها؛ فراجعها وعدّلها قبل اعتمادها.</small></div>
          <button type="button" class="btn-2" id="pp-ai">اكتب المسودّة</button></div>` : ''}</div>
        ${SEC.map(([k, t, fs], n) => `<div class="card prep-sec"><header><h3><span class="prep-n">${n + 1}</span>${esc(t)}</h3>
          ${k === 'ev' ? `<span class="muted" style="font-size:.78rem">الآيات بعدّ مصحف المدينة؛ وكلّ دليلٍ يُتحقَّق منه في مصدره قبل اللقاء</span>` : ''}</header>
          ${k === 'ev' ? `<div id="pp-ev">${(p.evidence || []).map(evRow).join('')}</div>${editable ? `<button type="button" class="btn-2 btn-s" id="pp-evadd">${icon('plus')} دليل</button>` : ''}`
            : fs.length > 1 ? `<div class="grid g3">${fs.map(([n, l, ph]) => `<div class="field"><label>${esc(l)}</label>${ta(n, ph, 3)}</div>`).join('')}</div>`
            : ta(fs[0][0], fs[0][2], k === 'points' || k === 'concept' ? 5 : 3)}
        </div>`).join('')}
        ${editable ? `<div class="prep-save"><span class="muted" id="pp-meter"></span><button id="pp-save">${icon('check')} حفظ التحضير</button></div>` : ''}
      </form>`;
    const form = $('#ppf', view);
    if (!editable) $$('#pp-ev input, #pp-ev select, #pp-ev textarea, #pp-ev [data-evx]', view).forEach(x => x.disabled = true);
    $$('[data-ev]', view).forEach(wireEv);
    const meter = () => {
      const m = $('#pp-meter', view); if (!m) return;
      const v = M.vals(form), filled = ['goals_k', 'hook', 'concept', 'points', 'apply', 'assess'].filter(k => S(v[k])).length;
      const evs = $$('[data-ev]', view), ok = evs.filter(e => $('[name=eok]', e).checked).length;
      m.textContent = `اكتمل ${filled} من 6 أركان · ${ok}/${evs.length} دليل موثَّق`;
    };
    form.oninput = meter; form.onchange = meter; meter();
    $('#pp-evadd', view)?.addEventListener('click', () => {
      $('#pp-ev', view).insertAdjacentHTML('beforeend', evRow({ k: 'q' })); wireEv($('#pp-ev', view).lastElementChild); meter();
    });
    const readEv = () => $$('[data-ev]', view).map(e => M.clean({ k: $('[name=ek]', e).value, s: $('[name=ek]', e).value === 'q' ? (+$('[name=es]', e).value || undefined) : undefined,
      a: $('[name=ek]', e).value === 'q' ? (+$('[name=ea]', e).value || undefined) : undefined, text: S($('[name=et]', e).value, 2000) || undefined,
      ref: S($('[name=er]', e).value, 400) || undefined, ok: $('[name=eok]', e).checked || undefined }))
      .filter(e => e.text || (e.k === 'q' && e.s && e.a));
    $('#pp-ai', view)?.addEventListener('click', async (e) => {
      const v = M.vals(form);
      if (!S(v.title)) return toast('اكتب الموضوع أوّلًا', 'err');
      const btn = e.currentTarget; btn.disabled = true; const old = btn.textContent; btn.textContent = 'أكتب المسودّة…';
      try {
        const ps = search(await corpus(), v.title + ' ' + (lesson?.title || ''), { mode: 'rel', forms: true, module: '' }).filter(h => !(h.kind === 'prep' && h.id === p.id)).slice(0, 10);
        const r = await askAI('prep', { title: v.title, module: v.module, audience: v.audience, duration: v.duration, lesson: lesson?.title }, ps);
        const d = parseDraft(r.text); let n = 0;
        for (const k of Object.keys(d)) {
          if (k === 'ev') continue;
          const el = $(`[name=${k}]`, form);
          if (el && !el.value.trim() && d[k]) { el.value = d[k].replace(/\{\{ق:(\d{1,3}):(\d{1,3})[^}]*\}\}/g, (m, s, a) => `﴿${surahName(+s)}: ${a}﴾`).replace(/\{\{شاملة:([^}]+)\}\}/g, '«$1»'); n++; }
        }
        if (d.ev && !$$('[data-ev]', view).length) {
          for (const row of draftEvidence(d.ev)) { $('#pp-ev', view).insertAdjacentHTML('beforeend', evRow(row)); wireEv($('#pp-ev', view).lastElementChild); n++; }
        }
        meter();
        toast(n ? `مُلئت ${n} خانة من المسودّة؛ راجعها قبل الحفظ` : 'الخانات مملوءة من قبل؛ لم يُغيَّر شيء');
      } catch (err) { toast(err.message, 'err'); }
      finally { btn.disabled = false; btn.textContent = old; }
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!editable) return;
      const v = M.vals(form);
      if (!S(v.title)) return toast('اكتب الموضوع', 'err');
      const id = p.id || M.uid();
      const doc = M.clean({ module: MODS().includes(v.module) ? v.module : p.module, lesson_id: p.lesson_id || undefined, group_id: v.group_id || undefined,
        title: S(v.title, 200), date: S(v.date, 10) || undefined, audience: S(v.audience, 120) || undefined, duration: S(v.duration, 60) || undefined,
        shared: !!v.shared || undefined, evidence: readEv(), by_id: p.by_id || st().myId || undefined, by_name: p.by_name || st().user.full_name,
        at: p.at || today(), edited: p.id ? today() : undefined });
      for (const [, , fs] of SEC) for (const [n] of fs || []) { const x = S(v[n]); if (x) doc[n] = x; }
      await M.docOf('preps', id).set(doc);
      toast('حُفظ التحضير'); M.go('prep', id);
    };
    $('#pp-del', view)?.addEventListener('click', async () => {
      if (!await confirmBox('حذف بطاقة التحضير؟')) return;
      await M.docOf('preps', p.id).delete(); toast('حُذف'); M.go('library', 'preps');
    });
    $('#pp-print', view)?.addEventListener('click', () => M.saveFile(`تحضير - ${p.title}.html`.replace(/[\\/:*?"<>|]/g, '-'), prepDoc(p, lesson)));
  });

  function prepDoc(p, lesson) {
    const row = (t, v) => S(v) ? `<tr><th>${esc(t)}</th><td>${esc(v).replace(/\n/g, '<br>')}</td></tr>` : '';
    const ev = (p.evidence || []).map(e => `<li>${e.k === 'q' ? `<b>﴿${esc(surahName(e.s))}: ${esc(e.a)}﴾</b> ` : ''}${esc(e.text || '')}${e.ref ? ` <small>(${esc(e.ref)})</small>` : ''}${e.ok ? ' ✓' : ''}</li>`).join('');
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>بطاقة تحضير — ${esc(p.title)}</title>
      <style>body{font-family:"Noto Naskh Arabic","Readex Pro",Tahoma,sans-serif;max-width:800px;margin:1.5rem auto;color:#123;padding:0 1rem;line-height:1.7}
      h1{font-family:"Markazi Text",Amiri,serif;font-size:1.6rem;text-align:center;margin:.2rem 0}.meta{text-align:center;color:#555;margin-bottom:1rem}
      table{width:100%;border-collapse:collapse;font-size:.95rem}td,th{border:1px solid #bbb;padding:.45rem .6rem;text-align:start;vertical-align:top}
      th{background:#F3EEE2;width:22%}ul{margin:.2rem 0;padding-inline-start:1.2rem}@media print{body{margin:0}}</style></head><body>
      <h1>بطاقة تحضير: ${esc(p.title)}</h1>
      <div class="meta">${esc(modName(p.module))}${lesson ? ' · من مقرّر: ' + esc(lesson.title) : ''} · ${esc(p.by_name || '')} · ${esc(p.date || '')}${p.audience ? ' · ' + esc(p.audience) : ''}${p.duration ? ' · ' + esc(p.duration) : ''}</div>
      <table>${row('الهدف المعرفي', p.goals_k)}${row('الهدف الوجداني', p.goals_w)}${row('الهدف السلوكي', p.goals_b)}${row('المدخل', p.hook)}
      ${row('تحرير المفهوم', p.concept)}${row('المحاور', p.points)}${ev ? `<tr><th>الأدلّة والنصوص</th><td><ul>${ev}</ul></td></tr>` : ''}
      ${row('التطبيق العملي', p.apply)}${row('التقويم', p.assess)}${row('المراجع', p.refs)}</table>
      <p><small>الآيات بعدّ مصحف المدينة. ✓ = دليلٌ تحقّق منه المربّي في مصدره.</small></p></body></html>`;
  }

  // للاختبار والصيانة
  M.lib = { norm, stem, search, snippet, parseDraft, draftEvidence, renderAnswer, ASK_SYSTEM, PREP_SYSTEM, userMsg, SHAPE, TAFASIR, tafsir, TKEY };
})();
