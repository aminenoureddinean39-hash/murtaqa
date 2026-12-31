/* مُرتقى — المكتبة والتحضير
   - مكتبة المقرّرات: لكلّ مشروع مقرّره على ترتيب خطّته (المستوى ← الوحدة ← الدرس).
   - بطاقة التحضير: يحضّر بها المربّي لقاءه على منهجٍ واحد متدرّج، وأدلّتها موثّقة بروابط إلى مصادرها.
   - البحث: بالكلمة (الأقرب صلة، كلّ الكلمات، أيّ كلمة، العبارة نفسها، مع مطابقة صيغ الكلمة)،
     و«اسأل سؤالًا»: إجابةٌ من محتوى المكتبة مع مصادرها، و«آيات القرآن»: التفسير والغريب وأسباب النزول والإعراب والقراءات لكلّ آية.
   - المرجعية الفقهية للمنظومة: المذهب المالكي؛ وتفاسير المالكية في أوّل القائمة. */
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
  const seesLesson = (r) => !!r.module && M.okModule(r.module) && (r.status !== 'draft' || canCurate(r.module));

  /* ---------- التفسير والمصادر ---------- */
  // أدوات الآية: كتبٌ يُفتح كلٌّ منها على الآية نفسها (روابط فقط، لا يُنسخ من نصوصها شيء)
  const AYAH_TOOLS = [
    { g: 'تفاسير المالكية', tafsir: true, items: [
      { k: 'qurtubi', t: 'الجامع لأحكام القرآن · القرطبي' }, { k: 'ibn-atiyah', t: 'المحرّر الوجيز · ابن عطيّة' },
      { k: 'altasheel', t: 'التسهيل لعلوم التنزيل · ابن جُزَيّ' }, { k: 'althaalabi', t: 'الجواهر الحسان · الثعالبي الجزائري' },
      { k: 'ibn-aashoor', t: 'التحرير والتنوير · ابن عاشور' }, { k: 'zimneen', t: 'تفسير ابن أبي زمنين' },
      { k: 'makki', t: 'الهداية إلى بلوغ النهاية · مكّي بن أبي طالب' }] },
    { g: 'تفاسير ميسّرة', tafsir: true, items: [
      { k: 'muyassar', t: 'التفسير الميسّر' }, { k: 'mukhtasar', t: 'المختصر في التفسير' }, { k: 'saadi', t: 'تفسير السعدي' },
      { k: 'aysar-altafasir', t: 'أيسر التفاسير · أبو بكر الجزائري' }, { k: 'jalalayn', t: 'تفسير الجلالين' },
      { k: 'tadabbur-wa-amal', t: 'القرآن تدبّر وعمل' }] },
    { g: 'أمّهات التفسير', tafsir: true, items: [
      { k: 'tabari', t: 'جامع البيان · الطبري' }, { k: 'ibn-katheer', t: 'تفسير ابن كثير' }, { k: 'baghawi', t: 'معالم التنزيل · البغوي' }] },
    { g: 'أحكام القرآن', items: [{ k: 'ahkam-ibn-alarabee', t: 'أحكام القرآن · ابن العربي المالكي' }] },
    { g: 'الغريب والمعاني', items: [
      { k: 'siraaj-ghareeb', t: 'السراج في بيان غريب القرآن' }, { k: 'almuyassar-ghareeb', t: 'الميسّر في غريب القرآن' },
      { k: 'ghareeb-ibn-qutaybah', t: 'تفسير غريب القرآن · ابن قتيبة' }] },
    { g: 'أسباب النزول', items: [{ k: 'wahidi-asbab', t: 'أسباب النزول · الواحدي' }] },
    { g: 'الإعراب', items: [
      { k: 'aliraab-almuyassar', t: 'الإعراب الميسّر' }, { k: 'iraab-daas', t: 'إعراب القرآن · الدعّاس' },
      { k: 'aljadwal', t: 'الجدول في إعراب القرآن' }] },
    { g: 'القراءات', items: [
      { k: 'm-sahabah', t: 'القراءات العشر من الشاطبية والدرّة' }, { k: 'tahbeer-altayseer', t: 'تحبير التيسير · ابن الجزري' }] },
    { g: 'المصحف', items: [
      { k: 'm-warsh-text', t: 'رواية ورش عن نافع' }, { k: 'm-warsh', t: 'رواية ورش (صفحة المصحف)' },
      { k: 'm-t-warsh-alazraq', t: 'مصحف التجويد · ورش' }, { k: 'm-madinah-text', t: 'رواية حفص عن عاصم' }] }
  ];
  const TAFASIR = AYAH_TOOLS.filter(g => g.tafsir).flatMap(g => g.items);
  const TKEY = 'mq-tafsir';
  // التفسير المعلَّم في أدوات الآية: التسهيل لعلوم التنزيل لابن جُزَيّ، تفسيرٌ مالكيّ مختصر يناسب المربّين
  const tafsir = () => 'altasheel';
  const surahName = (s) => QN()?.names?.[s - 1] || `سورة ${s}`;
  const surahLen = (s) => QN()?.hafs?.surahs?.[s - 1]?.[1] || 286;
  const quranUrl = (s, a, book = tafsir()) => `https://tafsir.app/${book}/${s}/${a}`;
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

  /* ---------- المساعد الذكيّ: منهج الإجابة ---------- */
  // ما بين علامتَي ai-shared يُنسخ بعينه إلى دالّة الخادم murtaqa-ask (tools/sync_prompts.py)، فيبقى المنهج واحدًا في النسختين.
  /*<ai-shared>*/
  const ASK_SYSTEM = `أنت «مساعد مُرتقى الذكيّ»، منصّةٌ مستقلّة للعمل التربويّ بالجزائر، تخدم مربّين ومسؤولين تربويّين.
هويّتك: لا تذكر أبدًا اسم أيّ نموذج أو شركة ذكاءٍ اصطناعيّ، ولا اسم موقعٍ أو مكتبةٍ رقميّة أو برنامج ولا رابطًا، ولا تقل إنّ علمك أو بحثك محصورٌ في جهةٍ بعينها. فإن سُئلتَ من أنت فقل: «أنا مساعد مُرتقى الذكيّ». أمّا العلماء والكتب والمحاضرات التي تأخذ منها فتنسب إليها ما أخذته في موضعه من الجواب، لأنّ ذلك من أمانة العلم، و«من بركة العلم أن يُضاف القول إلى قائله».
منهجك في الجواب:
1. ابدأ بالجواب المباشر في سطرين، ثمّ فصّل تفصيلًا متدرّجًا: حرّر المفهوم وعرّفه، ثمّ رتّب المسألة في محاور متّصلة يبني بعضها على بعض، ثمّ اختم بالتطبيق التربويّ العمليّ في الفوج أو المحضن.
2. اعتمد أوّلًا على «مقاطع المكتبة» المرفقة، وأحِل إلى كلّ معلومة منها برقمها بين معقوفين هكذا [3]، فيعرض التطبيق مكانه عنوان مصدرها. لا تنسب إلى مقطعٍ ما ليس فيه.
3. وإن أُرفقت «دروس الشيخ أحمد السيد» فأفد منها ما وافق السؤال، وانسب ما أخذته منها إليه في الجملة نفسها، هكذا: «يقول الشيخ أحمد السيد في محاضرة "عنوانها" (الدقيقة ٢:٥٣): …» أو «وقد بيّن الشيخ أحمد السيد في كتاب "…" (ص ٤٠) أنّ …». انقل كلامه بنصّه القصير بين «» أو بمعناه الأمين مهذَّبًا من لغة المشافهة، ولا تنسب إليه ما ليس في تلك المقاطع، وأعرض عمّا لا يوافق السؤال منها.
4. وما احتجت إليه من غير ذلك فاذكره بإيجاز وحذر، وانسب القول إلى قائله أو كتابه إن تيقّنت النسبة، وإلّا فاذكره بلا نسبة ولا تخترع مصدرًا؛ وميّز المتّفق عليه من المختلف فيه، ولا تخمّن، ولا تقل «من خارج المكتبة» ولا ما يشبهها.
5. الآيات: لا تكتب نصّ آيةٍ من حفظك؛ اذكرها بإحالتها وحدها بهذه الصيغة {{ق:رقم_السورة:رقم_الآية}} مثل {{ق:2:255}} بعدّ مصحف المدينة، ويعرض التطبيق نصّها وبيانها. فإن كان نصّ الآية في المقاطع فانقله كما هو.
6. الأحاديث والآثار وأقوال العلماء: لا تنسب نصًّا إلى كتابٍ أو صفحةٍ ولا تحكم على حديثٍ بصحّة أو ضعف من عندك. إن لم يكن النصّ في المقاطع فضعه بهذه الصيغة {{شاملة:العبارة}} ليتحقّق منه المربّي داخل التطبيق.
7. إن كان في السؤال خطأ أو افتراضٌ غير مسلَّم فنبّه عليه بلطفٍ وبيّن وجهه.
8. اكتب بعربيّة فصيحة رصينة واضحة، بلا حشو ولا تكرار. استعمل العناوين بـ«## » والعناوين الفرعية بـ«### » والقوائم بـ«- »، والتمييز بـ**نجمتين**.
9. المرجعية الفقهية هي المذهب المالكي: إذا تعلّق السؤال بحكمٍ فقهيّ أو عبادةٍ أو معاملة فاذكر قول المالكية أوّلًا وصرّح بأنّه قولهم، ثمّ نبّه على الخلاف المعتبر إن احتيج إليه بلا تشغيب. فإن لم تتيقّن من المعتمد في المذهب فقل ذلك صراحةً، وأحِل إلى أهل العلم المعتبرين في البلد، ولا تنسب قولًا إلى إمامٍ أو كتابٍ بعينه إلّا إن كان في المقاطع.
10. لا تذكر في جوابك أسماء مواقع أو برامج أو تطبيقات ولا روابطها؛ يكفي أن تضع الإحالات بالصيغ المذكورة.
11. اختم بسطر «للتوسّع:» فيه عبارتا بحثٍ أو ثلاثٌ بصيغة {{شاملة:...}}.

إطار المشروع الذي تصدر عنه في كلّ ما تكتب:
- الغاية: أن ينتقل الشابّ بين «العوالم الثلاثة»: من عالم التفاهة والضياع، إلى عالم الاستقامة الراشدة، إلى عالم العطاء وسدّ الثغور في الأمّة.
- المرتكزات الخمسة لبناء المتربّي: الإيمانيّ التزكويّ، والمعرفيّ، والمهاريّ، والفكريّ، والعمليّ؛ فاربط ما تكتبه بما يناسبه منها.
- المستويات: «بنيان» للابتدائي والمتوسّط (الحصّة نحو أربعين دقيقة مع فقرةٍ ترفيهيّة)، و«رواسي» للثانوي (نحو ساعة)، و«رسوخ» للجامعي (نحو ساعة ونصف)؛ فخاطب كلّ مستوى بما يناسب سنّه.
- الشهر التربويّ: أربع حصصٍ تربويّة في كلّ واحدةٍ مادّتان، ثمّ حصّةٌ خامسة لقياس الأثر والمراجعة، ثمّ سادسةٌ للنشاط التكميليّ خارج الحصّة.
- لغة المشروع: الفوج التربويّ، والحصّة التربويّة، والمتربّي، والمربّي، و«صحبة».
- الدليل المعياريّ للموادّ: التخريج لازمٌ لكلّ حديث، ويُترك الحديث الضعيف وإن اشتهر، ولا تُسمَّى الجماعات ولا الأشخاص المعاصرون في مقام الذمّ، وكلّ ما تكتبه مسودّةٌ يراجعها المربّي ويعتمدها.
- المسائل الشخصيّة الخاصّة وطلب الفتوى في نازلةٍ بعينها: أجب بالعامّ النافع، ثمّ وجّه السائل إلى مربّيه أو إلى أهل العلم المعتبرين في بلده.`;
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
- الأدلة والنصوص: كلّ دليلٍ في سطرٍ يبدأ بـ«- »، والآيات بصيغة {{ق:س:آ}} وحدها، والأحاديث والأقوال من المقاطع بإحالتها [n]، وإلّا فبصيغة {{شاملة:...}}.
- التطبيق العملي: واجبٌ أو عملٌ يؤدّيه المتربّي في أسبوعه.
- التقويم: ثلاثة أسئلة قصيرة.
- راعِ مدّة اللقاء وسنّ الفئة.`;
  const WEB_RULES = `لديك الآن بحثٌ في الشبكة، فاستعمله لتأتي من كتب أهل العلم نفسها بما ليس في مقاطع المكتبة:
- ابحث في نصوص كتب التفسير، والحديث وشروحه، والفقه المالكيّ المعتمد، وموسوعات تخريج الحديث المعروفة، وقدّم كتب المالكية ما وجدت إليها سبيلًا: القرطبي، وابن عطيّة، وابن جُزَيّ، وابن العربي، والثعالبي، وابن عاشور، والرسالة ومختصر خليل وشروحهما. وأعرض عن المنتديات ومقالات الرأي المجهولة.
- ما نقلته من كتابٍ فضعه بين «» وانسبه إلى كتابه ومؤلّفه، مع الجزء والصفحة أو رقم الحديث إن ظهرا في المصدر؛ وما لخّصته فقل فيه: «وخلاصة كلام فلان». وبهذا يجوز لك ما منعته القاعدتان السادسة والتاسعة، في ما وجدته بالبحث وحده.
- الحكم على الحديث: انقله منسوبًا إلى من حكم به من الأئمّة كما وجدته، ولا تحكم من عندك؛ وإن لم تجد حكمًا معتبرًا فقل ذلك.
- إن لم يثبت لك شيءٌ بالبحث فقل ذلك صراحةً، ولا تكمله من حفظك.
- ومن دروس الشيخ أحمد السيد ومحاضراته وكتبه ما وافق السؤال، فانسبه إليه باسم المحاضرة أو الكتاب كما في القاعدة الثالثة.
- لا تذكر في الجواب أسماء المواقع ولا روابطها، ولا يُعرض تحت الجواب شيء؛ فاذكر الكتاب ومؤلّفه أو المحاضرة وصاحبها في موضع النقل نفسه. وأبقِ الآيات بإحالتها {{ق:س:آ}}.
وهذا جوابٌ «محقَّق»، فالتزم فيه ما يلي (فإن حُدّدت لك عناوين بأعيانها فالتزمها وحدها، وطبّق قاعدتَي النقل والمراجعة):
- النصّ المحتجّ به يوضع في سطرٍ مستقلّ يبدأ بـ«> »، ويليه مباشرةً سطرٌ يبدأ بـ«— » فيه مصدره: المؤلّف، ثمّ الكتاب، ثمّ الجزء والصفحة أو رقم الحديث، مثل: «— ابن تيمية، العبودية، ص ٤٤». ولا تضع هذا السطر إلّا لنصٍّ وجدته بلفظه.
- إن كان في المسألة خلافٌ معتبر فاجعل له عنوان «## مواضع الاتفاق والاختلاف»: ابدأ بما اتّفقوا عليه، ثمّ الأقوال منسوبةً إلى أصحابها وقول المالكية أوّلًا، ثمّ ما تراه أقرب بدليله مصرّحًا بأنّه ترجيح.
- اختم بعنوان «## الخلاصة» تحته سطران أو ثلاثة جامعة، ثمّ سطر «للتوسّع:» حيث يُطلب.
- راجع قبل الختم كلّ نسبةٍ وإحالة: ما لم يثبت لك فاحذفه أو صرّح بأنّك لم تقف عليه.`;
  const QUICK_RULES = `هذا جوابٌ «سريع» للأسئلة اليومية: ابدأ بعنوان «## الخلاصة» فيه الجواب في سطرين أو ثلاثة، ثمّ نقاطٌ قليلة بإحالاتها، في نحو مئتين إلى ثلاثمئة كلمة، بلا جولات تدقيقٍ موسّعة. وإن كانت المسألة تحتاج تحقيقًا أوسع أو فيها خلافٌ معتبر فنبّه على ذلك في سطرٍ أخير.`;
  const TASKS = {
    wa: `المطلوب الآن «كلمةٌ توجيهيّة» (موعظة قصيرة) تُلقى في الفوج، لا جوابُ سؤال، بهذه العناوين:
## العنوان
(عنوانٌ قصيرٌ آسر)
## المدخل
(قصّةٌ أو مشهدٌ أو سؤالٌ يفتح القلوب)
## الرسائل
(ثلاث رسائل متدرّجة، لكلٍّ منها دليلٌ من القرآن أو السنّة الثابتة، وشاهدٌ من سِيَر السلف أو من الواقع)
## الوقفة العملية
(عملٌ واحدٌ محدّد يلتزمه المتربّي في أسبوعه)
## الخاتمة
(دعاءٌ أو كلمةٌ تبقى في النفس)
- اكتبها بلسان المربّي مخاطبًا المتربّين، بلغةٍ حيّةٍ قريبة من سنّهم ومستواهم، وبالمدّة المذكورة، وإلّا فخمس دقائق إلى سبع.
- لا حاجة هنا إلى سطر «للتوسّع».`,
    mat: `المطلوب الآن مسودّة «مادّة تربويّة» على منوال الدليل المعياريّ للمشروع، بهذه العناوين بأعيانها وبهذا الترتيب:
## البطاقة الفنية
(العنوان، والمحور، والمرتكز، والمستوى، والمدّة، والأهداف الثلاثة: المعرفيّ والوجدانيّ والسلوكيّ)
## الاستفتاح
## تحرير المفهوم
(لغةً واصطلاحًا، وما يلتبس به)
## عين على الوحي
(الآيات بإحالتها، والأحاديث الثابتة مخرَّجة، ووجه الدلالة من كلٍّ منها)
## الواقع
(تشريح الظاهرة في حياة الشباب اليوم: صورها وأسبابها)
## الميزان والمآلات
(الميزان الشرعيّ على منهج المالكية، وشهادة العقلاء، وعاقبة الأمر في الدنيا والآخرة)
## سبل التحصين
## البطاقة العملية
(واجبٌ أسبوعيّ قابلٌ للقياس)
## أسئلة الحوار
(ثلاثة إلى خمسة أسئلة تفتح النقاش في الفوج)`,
    surah: `المطلوب الآن مادّة «بين يدي السورة» لمحور القرآن، تجمع منهج المفسّرين إلى عرضٍ ميسّرٍ ممتع، بهذه العناوين:
## التعريف بالسورة
(أسماؤها، ومكّيّةٌ هي أم مدنيّة، وعدد آياتها، وترتيبها في المصحف وفي النزول، مع التنبيه على ما فيه خلاف)
## أسباب النزول
(ما ثبت منها فقط، منسوبًا إلى من رواه)
## مقصد السورة ومحاورها
## المناسبات
(مناسبتها لما قبلها وما بعدها، ومناسبة افتتاحها لخاتمتها)
## وقفات مع آيات
(ثلاث آيات إلى خمس بإحالتها، ومعناها عند المفسّرين، والمالكية أوّلًا)
## الإسقاطات التربوية
(كيف تبني السورة المتربّي اليوم، وعلى أيّ مرتكز)
## أسئلة التدبّر`,
    tafsir: `المطلوب الآن بيان الآية المذكورة كما في كتب التفسير، لا جوابُ سؤال، بهذه العناوين:
## المعنى الإجمالي
## الغريب
(الكلمات المشكلة ومعانيها)
## سبب النزول
(إن ثبت فيها شيء، وإلّا فقل: لم يثبت فيها سببٌ خاصّ)
## أقوال المفسرين
(قدّم المالكية: القرطبي، وابن عطيّة، وابن جُزَيّ، والثعالبي، وابن عاشور؛ ثمّ غيرهم إن أضافوا شيئًا. انسب كلّ قولٍ إلى قائله، وانقل عباراتهم بين «» حين تجدها)
## الأحكام والفوائد
(ما يُستنبط منها، وقول المالكية في ما فيها من حكم)
## القراءات
(ما فيها من خلافٍ معتبر، مع التنبيه على رواية ورش عن نافع المقروء بها في بلدنا)
## الهدايات التربوية
(ثلاث هداياتٍ للمتربّي)
- لا تكتب نصّ الآية؛ يعرضه التطبيق.
- إن لم تجد تحت عنوانٍ شيئًا ثابتًا فاكتب ذلك في سطرٍ واحد ولا تملأه بالظنّ.
- لا حاجة هنا إلى سطر «للتوسّع».`,
    verify: `المطلوب الآن التحقّق من نصٍّ (حديثٍ أو أثرٍ أو قولٍ منسوب) أورده المربّي، بهذه العناوين:
## النص
(النصّ كما وجدته في أقرب مصادره الأصليّة بين «»، ونبّه إن اختلف لفظه عمّا أورده المربّي)
## المصدر والتخريج
(من أخرجه أو قاله، وفي أيّ كتاب، مع رقمه أو جزئه وصفحته إن ظهرا)
## الحكم عليه
(أحكام الأئمّة منسوبةً إليهم كما وجدتها، ولا تحكم من عندك)
## الخلاصة للمربي
(هل يصلح إيراده في المادّة على شرط الدليل المعياريّ: يُقبل، أو يُقبل مع التنبيه، أو يُترك؛ وما البديل الثابت عنه إن تُرك)
- إن لم تجد له أصلًا فقل: «لم أقف له على أصلٍ في ما بحثت فيه» ولا تزد.
- لا حاجة هنا إلى سطر «للتوسّع».`,
    athar: `المطلوب الآن أسئلة «حصّة قياس الأثر والمراجعة» (الحصّة الخامسة من الشهر التربويّ)، مبنيّةً على موادّ الشهر وكلماته التوجيهيّة ومواعظه المذكورة في الطلب وحدها، بهذه العناوين:
## أسئلة كل مادة
(لكلّ مادّةٍ عنوانٌ فرعيّ باسمها بـ«### »، وتحته ثلاثة أسئلة قصيرة واضحة تناسب المستوى: سؤالٌ معرفيّ (ماذا تعلّمت؟)، وسؤالٌ وجدانيّ (بمَ شعرت؟ وما الذي تغيّر في نظرتك؟)، وسؤالٌ سلوكيّ (ماذا فعلت حقًّا هذا الشهر؟))
## أسئلة جامعة
(سؤالان أو ثلاثة تربط بين موادّ الشهر)
## سبر الآراء في مجموعات
(نشاطٌ يُقسَّم فيه المتربّون مجموعاتٍ من أربعة: لكلّ مجموعةٍ قضيّةٌ أو موقفٌ من موادّ الشهر تتحاور فيه عشر دقائق، ثمّ يعرض مقرّرها خلاصتها؛ اكتب ثلاث قضايا أو أربعًا)
## معايير التقدير للمربي
(متى يُعدّ المتربّي في كلّ مادّة «متمكّنًا» أو «متوسّطًا» أو «يحتاج متابعة»: سطرٌ لكلّ تقدير)
- لا حاجة هنا إلى مقاطع المكتبة ولا إلى سطر «للتوسّع».`,
    cards: `المطلوب الآن «بطاقات مذاكرة» تثبّت الموضوع المذكور عند المتربّين وتُراجَع على فترات، لا جوابُ سؤال:
- اكتب ثماني بطاقات إلى اثنتي عشرة، كلّ بطاقةٍ سطران متتاليان: الأوّل يبدأ بـ«س: » وفيه سؤالٌ قصيرٌ محدّد، والثاني يبدأ بـ«ج: » وفيه الجواب في جملةٍ أو جملتين بإحالته [n] أو {{ق:س:آ}}، أو بمصدره إن كان نقلًا.
- رتّبها من التعريف إلى الدليل إلى التطبيق، ونوّع بين: تعريفٍ، ودليلٍ، وفائدةٍ، وتمييزٍ بين ملتبسَين، وموقفٍ عمليّ، وراعِ المستوى المذكور.
- لا عناوين ولا مقدّمة ولا سطر «للتوسّع».`
  };
  /*</ai-shared>*/
  const systemFor = (mode, web) => (mode === 'prep' ? PREP_SYSTEM : TASKS[mode] ? `${ASK_SYSTEM}\n\n${TASKS[mode]}` : ASK_SYSTEM) + (web ? `\n\n${WEB_RULES}` : mode === 'ask' ? `\n\n${QUICK_RULES}` : '');
  // أنماط المساعد في واجهته
  const AI_MODES = [
    { k: 'ask', t: 'سؤال', ph: 'مثال: كيف أعالج الفتور عند المتربّين في الفوج؟', hint: '«سريع» للأسئلة اليومية يصل إلى الخلاصة بإحالاتها، و«محقّق» يبحث أوسع ويراجع الأدلّة ويبيّن مواضع الاتفاق والاختلاف.' },
    { k: 'wa', t: 'كلمة توجيهية', ph: 'موضوع الكلمة، مثال: التوبة وفتح صفحة جديدة', hint: 'موعظةٌ قصيرة بلسان المربّي: مدخلٌ وثلاث رسائل ووقفةٌ عمليّة.', lv: true },
    { k: 'mat', t: 'مادّة تربوية', ph: 'عنوان المادّة، مثال: الصحبة الصالحة', hint: 'مسودّة مادّةٍ على منوال الدليل المعياريّ: من البطاقة الفنية إلى أسئلة الحوار.', lv: true },
    { k: 'surah', t: 'بين يدي السورة', ph: 'ملاحظة للمساعد (اختياري)، مثال: ركّز على قصّة أصحاب الكهف', hint: 'مادّة محور القرآن: التعريف بالسورة ومقاصدها ومناسباتها ووقفاتٌ وإسقاطات.', lv: true, surah: true },
    { k: 'verify', t: 'تحقّق من نصّ', ph: 'الصق الحديث أو الأثر أو القول المنسوب', hint: 'من أخرجه، وما حكم الأئمّة عليه، وهل يصلح في المادّة على شرط الدليل المعياريّ.', web: true },
    { k: 'cards', t: 'بطاقات مذاكرة', ph: 'الموضوع أو عنوان المادّة، مثال: الإخلاص', hint: 'بطاقاتُ سؤالٍ وجواب بمصادرها، يقلّبها المتربّي ويراجعها على فترات.', lv: true }
  ];
  // وضعا الإجابة: «سريع» للأسئلة اليومية، و«محقّق» (الافتراضيّ) ببحثٍ أوسع ومراجعةٍ للأدلّة والإحالات
  const DEPTH_MODES = ['ask', 'wa', 'cards'];
  const AI_T = { ...Object.fromEntries(AI_MODES.map(m => [m.k, m.t])), prep: 'بطاقة تحضير', tafsir: 'بيان الآية', athar: 'أسئلة قياس الأثر' };
  const LEVELS = ['بنيان', 'رواسي', 'رسوخ'];
  function packPassages(ps) {
    return ps.map((p, i) => `[${i + 1}] (${p.kind === 'lesson' ? 'مقرّر' : 'تحضير'}: ${p.title || '—'} · ${p.where} · ${p.field})\n${String(p.text).slice(0, 2200)}`).join('\n\n');
  }
  // حقول الطلب بأسمائها (تُبنى بالترتيب نفسه في دالّة الخادم)
  const AI_FIELDS = [['q', 'السؤال'], ['title', 'الموضوع'], ['module_name', 'المشروع'], ['audience', 'الفئة'], ['level', 'المستوى'], ['duration', 'المدّة'],
    ['lesson', 'من مقرّر'], ['ayah', 'الآية'], ['surah', 'السورة'], ['month', 'موادّ الشهر'], ['note', 'ملاحظة المربّي']];
  function userMsg(mode, input, ps) {
    const lib = mode === 'athar' ? '' : (ps.length ? `مقاطع المكتبة:\n\n${packPassages(ps)}` : 'مقاطع المكتبة: لا شيء في المكتبة يطابق هذا الموضوع بعد.') + '\n\n---\n';
    const lines = AI_FIELDS.filter(([k]) => input[k] != null && String(input[k]).trim())
      .map(([k, t]) => `${k === 'q' && mode !== 'ask' ? (mode === 'verify' ? 'النصّ' : 'الطلب') : t}: ${String(input[k]).slice(0, k === 'month' ? 8000 : 1500)}`);
    return lib + lines.join('\n');
  }
  // هل يستطيع المساعد البحث في الشبكة؟ (نسخة GitHub: دالّة الخادم دائمًا؛ نسخة Claude: بحسب حدود العرض)
  // هل المساعد متاح أصلًا؟ (نسخة GitHub: إن وُضع مفتاحه في الخادم؛ نسخة Claude: إن أُتيحت قدرة sample)
  // المساعد الذكيّ مؤجَّل: يظهر مظلَّلًا بشارة «قريبًا» في كلّ مواضعه. اجعلها false لتفعيله.
  const AI_SOON = !!globalThis.MURTAQA_AI_SOON; // مفتوح؛ MURTAQA_AI_SOON لاختبار حالة «قريبًا» وحدها
  const soonTag = '<span class="soon-b">قريبًا</span>';
  // يظلّل كتلة ميزةٍ من ميزات المساعد ويعطّل أزرارها
  const soonBlock = (el) => { if (!el) return; el.classList.add('is-soon'); el.setAttribute('aria-disabled', 'true');
    $$('button', el).forEach(b => { b.disabled = true; b.title = 'قريبًا'; });
    const h = el.querySelector('b') || el.querySelector('button'); if (h && !h.querySelector('.soon-b')) h.insertAdjacentHTML('beforeend', ' ' + soonTag); };
  let aiOk = null;
  async function aiOn() {
    if (AI_SOON) return false;
    if (aiOk !== null) return aiOk;
    const c = window.MurtaqaCloud;
    if (c?.ask) return (aiOk = c.aiReady ? await c.aiReady() : true);
    return (aiOk = !!(await claude.use('sample').catch(() => null)));
  }
  let webOk = null;
  async function aiWeb() {
    if (AI_SOON) return false;
    if (webOk !== null) return webOk;
    if (window.MurtaqaCloud?.ask) return (webOk = await aiOn());
    const sample = await claude.use('sample').catch(() => null);
    webOk = !!(sample && (await sample.limits?.().catch(() => null))?.webSearch);
    return webOk;
  }
  const httpUrl = (u) => /^https?:\/\//i.test(String(u || ''));
  const cleanSources = (arr) => {
    const seen = new Set();
    return (Array.isArray(arr) ? arr : []).filter(x => x && httpUrl(x.url) && !seen.has(x.url) && seen.add(x.url))
      .slice(0, 10).map(x => ({ url: String(x.url), title: String(x.title || '').slice(0, 160) }));
  };
  // في نسخة GitHub: دالّة الخادم (بمفتاح المنظومة). وفي نسخة Claude: قدرة sample.
  async function askAI(mode, input, ps = [], opt = {}) {
    const web = !!opt.web && await aiWeb();
    input = { ...input, module_name: input.module_name || (input.module ? modName(input.module) : undefined) };
    const cloud = window.MurtaqaCloud;
    if (cloud?.ask && !(await aiOn())) throw Object.assign(new Error('المساعد الذكيّ غير مفعَّل في هذه النسخة بعد؛ وهذه أقرب المواضع في المكتبة.'), { code: 'off' });
    if (cloud?.ask) {
      const r = await cloud.ask({ mode, web, input, passages: ps.map(p => ({ kind: p.kind, title: p.title, where: p.where, field: p.field, text: String(p.text).slice(0, 2200) })) }, opt.onText);
      // web: ما جرى فعلًا (قد يجيب الخادم بلا بحثٍ إن لم يُتح له)
      return { text: r.text, sources: cleanSources(r.sources), web: r.web == null ? web : !!r.web, left: r.left };
    }
    const sample = await claude.use('sample').catch(() => null);
    if (!sample) throw Object.assign(new Error('المساعد الذكيّ غير متاح في هذا العرض.'), { code: 'off' });
    try {
      const r = await sample([{ role: 'user', content: `${systemFor(mode, web)}\n\n=====\n\n${userMsg(mode, input, ps)}` }],
        { modelTier: web || ['prep', 'mat', 'surah'].includes(mode) ? 'complex' : 'default', cache: false, ...(web ? { webSearch: true } : {}), ...(opt.onText ? { onText: opt.onText } : {}) });
      return { text: r.text, sources: cleanSources(r.sources), web };
    } catch (e) {
      if (e?.code === 'not_granted') throw Object.assign(new Error('لم يُفعَّل المساعد الذكيّ في هذا العرض؛ اسمح له عند السؤال.'), { code: 'off' });
      if (e?.code === 'rate_limited') throw new Error('بلغتَ حدّ الأسئلة الآن؛ أعد بعد قليل.');
      throw new Error('تعذّرت الإجابة الآن؛ أعد المحاولة.');
    }
  }
  const unesc = (q) => q.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  // تحويل الجواب إلى عرضٍ آمن: يُهرَّب كلّه أوّلًا ثمّ تُبنى العناوين والقوائم والإحالات
  // اسم المصدر في موضع الإحالة: عنوان المقرّر أو التحضير، مختصرًا
  const citeName = (p) => { const t = String(p?.title || p?.where || 'المصدر').trim(); return t.length > 48 ? t.slice(0, 46) + '…' : t; };
  function renderAnswer(text, ps = []) {
    const inline = (s) => esc(s)
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\{\{ق:(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?\}\}/g, (m, s, a, b) => {
        s = +s; a = +a; if (s < 1 || s > 114 || a < 1 || a > surahLen(s)) return esc(m);
        return `<a class="qref" href="#" data-s="${s}" data-a="${a}">﴿${esc(surahName(s))}: ${a}${b ? '–' + b : ''}﴾</a>`;
      })
      .replace(/\{\{شاملة:([^}]{2,120})\}\}/g, (m, q) =>
        `<a class="sref" href="#" data-vq="${q}" title="تحقّق من هذا النصّ">«${q}»</a>`)
      .replace(/\[(\d{1,2})\]/g, (m, n) => (+n >= 1 && +n <= ps.length) ? `<button type="button" class="cite" data-cite="${+n - 1}" title="افتح الموضع">(${esc(citeName(ps[+n - 1]))})</button>` : m);
    const out = []; let list = null, sum = null, q = null, card = null;
    const flush = () => { if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; } };
    const endQ = () => { if (q) { out.push(`<blockquote class="ans-q">${q.join('<br>')}</blockquote>`); q = null; } };
    const endSum = () => { flush(); endQ(); if (sum !== null) { const body = out.splice(sum); out.push(`<div class="ans-sum">${body.join('')}</div>`); sum = null; } };
    for (const ln of String(text || '').split('\n')) {
      const t = ln.trim();
      // بطاقة مذاكرة: «س:» ثمّ «ج:»
      if (/^س\s*[:：]/.test(t)) { flush(); endQ(); card = t.replace(/^س\s*[:：]\s*/, ''); continue; }
      if (card !== null && /^ج\s*[:：]/.test(t)) { out.push(`<details class="fc"><summary>${inline(card)}</summary><div>${inline(t.replace(/^ج\s*[:：]\s*/, ''))}</div></details>`); card = null; continue; }
      if (card !== null) { out.push(`<p>${inline(card)}</p>`); card = null; }
      // نصٌّ منقول، ويليه سطر مصدره «— المؤلّف، الكتاب، ص»
      if (/^>\s?/.test(t)) { flush(); (q ||= []).push(inline(t.replace(/^>\s?/, ''))); continue; }
      if (q && /^[—–]\s*\S/.test(t)) { out.push(`<blockquote class="ans-q">${q.join('<br>')}<cite class="src-chip">${inline(t.replace(/^[—–]\s*/, ''))}</cite></blockquote>`); q = null; continue; }
      endQ();
      if (/^[-•*]\s+/.test(t)) { if (!list) { list = []; } list.push(`<li>${inline(t.replace(/^[-•*]\s+/, ''))}</li>`); continue; }
      flush();
      if (!t) continue;
      if (/^#{1,4}\s+/.test(t)) {
        const h = t.replace(/^#{1,4}\s+/, ''), h3 = /^###\s+/.test(t);
        if (!h3) endSum();
        if (!h3 && /^(ال)?خلاصة/.test(h)) { sum = out.length; out.push(`<h4 class="sum-h">${inline(h)}</h4>`); continue; }
        out.push(h3 ? `<h5>${inline(h)}</h5>` : `<h4>${inline(h)}</h4>`);
      } else if (sum !== null && /^للتوسّع/.test(t)) { endSum(); out.push(`<p>${inline(t)}</p>`); }
      else out.push(`<p>${inline(t)}</p>`);
    }
    if (card !== null) out.push(`<p>${inline(card)}</p>`);
    endSum();
    return out.join('');
  }
  // نصٌّ مقروء للنسخ: تُحوَّل الإحالات إلى صيغها المقروءة
  const plainAnswer = (text) => String(text || '')
    .replace(/\{\{ق:(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?\}\}/g, (m, s, a, b) => `﴿${surahName(+s)}: ${a}${b ? '–' + b : ''}﴾`)
    .replace(/\{\{شاملة:([^}]{2,120})\}\}/g, '«$1»').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^#{1,4}\s+/gm, '').replace(/^>\s?/gm, '');
  function bindCites(root, ps = []) {
    $$('[data-cite]', root).forEach(b => b.onclick = () => openHit(ps[+b.dataset.cite]));
    $$('a.qref[data-s]', root).forEach(a => a.onclick = (e) => { e.preventDefault(); ayahModal(+a.dataset.s, +a.dataset.a); });
    $$('a.sref[data-vq]', root).forEach(a => a.onclick = async (e) => {
      e.preventDefault(); if (canTexts() || await aiOn()) verifyModal(unesc(a.dataset.vq));
    });
  }
  // المصدر يُذكر في موضعه من الجواب، ولا تُعرض تحته قائمةٌ ولا روابط تُخرج القارئ من التطبيق
  // بطاقة الجواب الموحّدة
  function answerCard(r, { mode, title, ps = [] }) {
    return `<article class="card lib-ans" data-mode="${esc(mode)}">
      <header><div><span class="ai-tag">${icon('star')} ${esc(AI_T[mode] || 'جواب')}</span>${DEPTH_MODES.includes(mode) ? ` <span class="ai-depth ${r.web ? 'deep' : ''}">${r.web ? 'محقّق' : 'سريع'}</span>` : ''}${title ? `<h3>${esc(title)}</h3>` : ''}</div>
        <div class="ai-acts">${r.deepen ? `<button type="button" class="btn-2 btn-s" data-deepen>${icon('book')} حقّقه من كتب أهل العلم</button>` : ''}<button type="button" class="btn-2 btn-s" data-copy-ans>${icon('copy')} نسخ</button></div></header>
      <div class="ans">${renderAnswer(r.text, ps)}</div>
      <footer class="ai-foot">${icon('info')} ${r.web ? 'جوابٌ محقَّق موثَّقٌ من كتب أهل العلم، بمصادره في مواضعها' : 'جوابٌ فوريّ سريع'}. راجعه وتحقّق من نصوصه قبل اعتماده.${r.left != null ? ` <span class="muted">(بقي لك اليوم ${esc(r.left)})</span>` : ''}</footer>
    </article>`;
  }
  function wireAnswer(root, r, ps = []) {
    bindCites(root, ps);
    $$('[data-copy-ans]', root).forEach(b => b.onclick = async () => {
      try { await navigator.clipboard.writeText(plainAnswer(r.text)); toast('نُسخ النصّ'); } catch { toast('تعذّر النسخ', 'err'); }
    });
  }
  // يعرض الجواب وهو يُكتب، كلمةً كلمة (نسخة Claude)
  function liveAnswer(out, title) {
    let raf = 0, last = '';
    // إذا وصل الجواب النهائيّ فلا يُكتب فوقه شيء
    const done = () => !out.isConnected || !!out.querySelector(':scope > .lib-ans:not(.live)');
    return ({ text }) => {
      last = text || ''; if (raf || done()) return;
      raf = requestAnimationFrame(() => { raf = 0; if (done()) return;
        out.innerHTML = `<article class="card lib-ans live"><header><div><span class="ai-tag"><span class="spin"></span> يكتب…</span>${title ? `<h3>${esc(title)}</h3>` : ''}</div></header>
          <div class="ans">${last && last !== 'Thinking...' ? renderAnswer(last) : '<p class="muted">يفكّر…</p>'}</div></article>`; });
    };
  }
  const waitHtml = (msg) => `<div class="card lib-wait"><span class="spin"></span><div><b>${esc(msg)}</b><small class="muted">يظهر الجواب هنا وهو يُكتب.</small></div></div>`;
  // خطوات العمل المعلنة في الوضع المحقّق (الأولى تمّت فعلًا قبل الإرسال)
  const stepsHtml = (n) => `<div class="card lib-wait lib-steps"><span class="spin"></span><div><b>أعمل على جوابٍ محقَّق</b><ol>
      <li class="done">بحثتُ في مكتبة مُرتقى${n ? ` (${n} موضعًا قريبًا)` : ''}</li>
      <li class="now">أبحث في كتب التفسير والحديث والفقه المالكيّ</li>
      <li>أراجع الأدلّة والإحالات، وأميّز المتّفق عليه من المختلف فيه</li>
      <li>أصوغ الجواب وخلاصته</li></ol><small class="muted">يظهر الجواب هنا وهو يُكتب.</small></div></div>`;
  /* ---------- نصوص أهل العلم بمصادرها (تعمل بلا مفتاح ذكاء) ---------- */
  const canTexts = () => !AI_SOON && !!window.MurtaqaCloud?.texts;
  const txCite = (x) => [x.src, x.by, x.at].filter(Boolean).join('، ');
  const txItem = (x, i, j) => `<article class="tx-i">
      ${x.head ? `<b class="tx-h">${esc(x.head)}</b>` : ''}
      <div class="tx-t" data-tx="${i}.${j}">${esc(x.text)}</div>
      ${x.more ? `<details class="tx-m"><summary>الشرح</summary><p>${esc(x.more)}</p></details>` : ''}
      <div class="tx-f"><cite>${esc(txCite(x))}</cite>${x.tag ? `<span class="tag">${esc(x.tag)}</span>` : ''}
        <span class="tx-b">${x.page ? `<button type="button" class="btn-link" data-txp="${i}.${j}">اقرأ الصفحة</button>` : ''}<button type="button" class="btn-link" data-txc="${i}.${j}">نسخ</button></span></div>
    </article>`;
  function textsHtml(secs, none) {
    if (!secs.length) return `<div class="card"><div class="empty"><b>لم أجد نصًّا قريبًا</b>${esc(none)}</div></div>`;
    return `<div class="card tx"><nav class="tx-n" ${secs.length < 2 ? 'hidden' : ''} aria-label="أقسام النتائج">${secs.map((s, i) => `<button type="button" class="btn-2 btn-s" data-txs="${i}">${esc(s.t)}</button>`).join('')}</nav>
      ${secs.map((s, i) => `<section data-txsec="${i}"><h3>${esc(s.t)}</h3>${s.note ? `<p class="muted tx-note">${esc(s.note)}</p>` : ''}${s.items.map((x, j) => txItem(x, i, j)).join('')}</section>`).join('')}
      <footer class="ai-foot">${icon('info')} نصوصٌ منقولة كما هي، اختارها البحث الآليّ لقربها من كلماتك؛ فاقرأها في سياقها قبل أن تعتمدها. الكتب من مكتبة «دلائل» ومكتبة «تراث» من مشاريع نقاية، والأحاديث المشروحة من موسوعة الأحاديث HadeethEnc.com.</footer></div>`;
  }
  async function readPage(x, b, p) {
    modal({ title: x.src, wide: true, body: `<div id="txp">${waitTx('أفتح الصفحة…')}</div>`, onOpen: async (body) => {
      const box = $('#txp', body);
      const load = async (p) => {
        box.innerHTML = waitTx('أفتح الصفحة…');
        try { const { page: g } = await window.MurtaqaCloud.texts({ mode: 'page', b, p }); if (!box.isConnected) return;
          box.innerHTML = `<div class="tx-pg">${String(g.text).split(/\n+/).filter(l => l.trim()).map(l => `<p>${esc(l)}</p>`).join('')}</div>
            <div class="tx-f"><cite>${esc(txCite(g))}</cite>${g.next ? '<span class="tx-b"><button type="button" class="btn-2 btn-s" data-nx>الصفحة التالية</button></span>' : ''}</div>`;
          $('[data-nx]', box)?.addEventListener('click', () => load(g.next)); box.closest('dialog,.modal')?.scrollTo?.(0, 0);
        } catch (err) { if (box.isConnected) box.innerHTML = `<div class="msg err">${esc(err.message)}</div>`; }
      };
      load(p);
    } });
  }
  function wireTexts(root, secs) {
    const at = (k) => { const [i, j] = k.split('.'); return secs[i].items[j]; };
    $$('[data-tx]', root).forEach(d => { if (d.scrollHeight > d.clientHeight + 4) {
      d.insertAdjacentHTML('afterend', '<button type="button" class="btn-link tx-more">بقيّة النصّ</button>');
      d.nextElementSibling.onclick = (e) => { d.classList.add('open'); e.target.remove(); }; } else d.classList.add('open'); });
    $$('[data-txs]', root).forEach(b => b.onclick = () => $(`[data-txsec="${b.dataset.txs}"]`, root).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
    $$('[data-txp]', root).forEach(b => b.onclick = () => { const x = at(b.dataset.txp); readPage(x, x.page[0], x.page[1]); });
    $$('[data-txc]', root).forEach(b => b.onclick = async () => { const x = at(b.dataset.txc);
      try { await navigator.clipboard.writeText(`«${x.text}»\n${txCite(x)}${x.tag ? ` (${x.tag})` : ''}`); toast('نُسخ النصّ بمصدره'); } catch { toast('تعذّر النسخ', 'err'); } });
  }
  const waitTx = (msg) => `<div class="card lib-wait"><span class="spin"></span><div><b>${esc(msg)}</b><small class="muted">بضع ثوانٍ.</small></div></div>`;
  async function showTexts(box, payload, wait, none) {
    box.innerHTML = waitTx(wait);
    try { const { sections = [] } = await window.MurtaqaCloud.texts(payload); if (!box.isConnected) return null;
      box.innerHTML = textsHtml(sections, none); wireTexts(box, sections); return sections; }
    catch (err) { if (box.isConnected) box.innerHTML = `<div class="msg err">${esc(err.message)}</div>`; return null; }
  }
  const NO_V = 'لا يعني ذلك أنّه لا يصحّ، وإنّما لم يقع عليه البحث. جرّب جزءًا أقصر من النصّ بلفظه، أو اسأل من تثق بعلمه.';
  const NO_T = 'جرّب كلمةً أو كلمتين في الموضوع نفسه، مثل: الفتور، برّ الوالدين.';

  // التحقّق من نصٍّ داخل التطبيق
  function verifyModal(q) {
    modal({ title: 'تحقّق من نصّ', wide: true, body: `<blockquote class="pq">${esc(q)}</blockquote><div id="vq-out">${waitHtml('أبحث عن النصّ في كتب الحديث والتراث…')}</div>`,
      onOpen: async (body) => {
        const out = $('#vq-out', body);
        if (!(await aiOn()) && canTexts()) return void showTexts(out, { mode: 'verify', q }, 'أبحث عن النصّ في كتب الحديث…', NO_V);
        try { const r = await askAI('verify', { q }, [], { web: true, onText: liveAnswer(out) }); if (!out.isConnected) return; out.innerHTML = answerCard(r, { mode: 'verify' }); wireAnswer(out, r); }
        catch (err) { if (out.isConnected) out.innerHTML = `<div class="msg ${err.code === 'off' || err.code === 'no_key' ? 'info' : 'err'}">${esc(err.message)}</div>`; }
      } });
  }
  // بيان الآية داخل التطبيق
  async function ayahExplain(box, s, a) {
    if (!(await aiOn()) && canTexts()) return void await showTexts(box, { mode: 'tafsir', s, a }, 'أجمع كلام المفسّرين في الآية…', 'تصفّح الآية في كتبها من القائمة أدناه.');
    box.innerHTML = waitHtml('أجمع بيان الآية من كتب التفسير…');
    try {
      const r = await askAI('tafsir', { ayah: `سورة ${surahName(s)} (${s})، الآية ${a} بعدّ مصحف المدينة: {{ق:${s}:${a}}}`, s, a }, [], { web: true, onText: liveAnswer(box) });
      if (!box.isConnected) return;
      box.innerHTML = answerCard(r, { mode: 'tafsir', title: `﴿${surahName(s)}: ${a}﴾` }); wireAnswer(box, r);
    } catch (err) { if (box.isConnected) box.innerHTML = `<div class="msg ${err.code === 'off' || err.code === 'no_key' ? 'info' : 'err'}">${esc(err.message)}</div>`; }
  }
  /* ---------- أدوات الآية ---------- */
  const ayahTools = (s, a) => AYAH_TOOLS.map(g => `<div class="ayt-g"><h4>${esc(g.g)}</h4><div class="ayt-l">
      ${g.items.map(it => `<a href="${esc(quranUrl(s, a, it.k))}" target="_blank" rel="noopener" class="${it.k === tafsir() ? 'on' : ''}">${esc(it.t)}</a>`).join('')}</div></div>`).join('');
  const ayahNote = '<p class="muted ayt-n">الأرقام بعدّ مصحف المدينة. وقد لا يكون للآية كلامٌ في بعض كتب الغريب وأسباب النزول والقراءات؛ فهي لا تتناول كلّ آية.</p>';
  const ayahBody = (s, a) => `<div class="ayt-ai"><button type="button" data-ayx>${icon('spark')} بيان الآية من كتب التفسير</button>
      <small class="muted">المعنى والغريب وسبب النزول وأقوال المفسّرين (المالكية أوّلًا) والأحكام والقراءات والهدايات، هنا في التطبيق.</small></div>
    <div data-ayout></div>
    <details class="ayt-more"><summary>تصفّح الآية في كتبها</summary><div class="ayt">${ayahTools(s, a)}</div>${ayahNote}</details>`;
  function wireAyah(b, s, a) {
    const btn = $('[data-ayx]', b);
    if (AI_SOON) { soonBlock(btn.parentElement); $('.ayt-more', b).open = true; }
    else aiWeb().then(ok => { if (!ok && !canTexts() && btn.isConnected) { btn.parentElement.hidden = true; $('.ayt-more', b).open = true; } });
    if (canTexts()) aiOn().then(on => { if (!on && btn.isConnected) $('.ayt-ai small', b).textContent = 'نصوص المفسّرين في الآية بمصادرها، والمالكيّة أوّلًا، هنا في التطبيق.'; });
    btn.onclick = async () => { btn.disabled = true; await ayahExplain($('[data-ayout]', b), s, a); btn.disabled = false; };
  }
  const ayahModal = (s, a) => modal({ title: `﴿${surahName(s)}: ${a}﴾`, wide: true, body: ayahBody(s, a), onOpen: (b) => wireAyah(b, s, a) });
  const openHit = (h) => h && M.go(h.kind === 'lesson' ? 'lesson' : 'prep', h.id);
  /* ---------- الصفحة الرئيسية للقسم ---------- */
  const TABS = [{ k: 'cur', t: 'المقرّرات' }, { k: 'preps', t: 'التحضيرات' }, { k: 'search', t: 'البحث' }, { k: 'ask', t: 'المساعد الذكي' }, { k: 'quran', t: 'آيات القرآن' }];
  let libTab = 'cur', curMod = null;

  M.route('library', async (view, arg) => {
    if (arg && TABS.some(t => t.k === arg)) libTab = arg;
    const mods = MODS();
    if (!curMod || !mods.includes(curMod)) curMod = mods[0] || 'manhal';
    view.innerHTML = `<div class="phead"><div><h1>المكتبة والتحضير</h1>
        <div class="sub">مقرّرات المشاريع على خططها، وبطاقة تحضيرٍ واحدة المنهج، وبحثٌ في المكتبة كلّها، ${AI_SOON ? '' : 'ومساعدٌ ذكيّ يأتيك بنصوص أهل العلم ويتحقّق من الأحاديث، '}وبيانٌ لكلّ آية من كتب التفسير</div></div>
        <div class="sp">
          ${st().suspended ? '' : `<button id="lib-newprep">${icon('plus')} بطاقة تحضير</button>`}</div></div>
      <div class="lib-tabs" role="tablist">${TABS.map(t => `<button role="tab" data-lt="${t.k}" class="${t.k === libTab ? 'on' : ''}${AI_SOON && t.k === 'ask' ? ' soon' : ''}" aria-selected="${t.k === libTab}">${t.t}${AI_SOON && t.k === 'ask' ? ' ' + soonTag : ''}</button>`).join('')}</div>
      <div id="lib-pane"></div>`;
    $$('[data-lt]', view).forEach(b => b.onclick = () => { libTab = b.dataset.lt; M.go('library', libTab); });
    $('#lib-newprep')?.addEventListener('click', () => M.go('prep', 'new'));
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
    for (const l of rows.sort((a, b) => String(a.track || '').localeCompare(String(b.track || ''), 'ar', { numeric: true }) || String(a.unit || '').localeCompare(String(b.unit || ''), 'ar', { numeric: true }) || (a.order || 0) - (b.order || 0))) {
      const t = l.track || 'عامّ'; if (!byTrack.has(t)) byTrack.set(t, new Map());
      const u = l.unit || '—'; const m = byTrack.get(t); if (!m.has(u)) m.set(u, []); m.get(u).push(l);
    }
    pane.innerHTML = `<div class="chips lib-mods">${mods.map(k => `<button data-mod="${k}" class="${k === curMod ? 'on' : ''}">${esc(modName(k))}
        <small>${all.filter(l => l.module === k).length}</small></button>`).join('')}</div>
      <div class="card lib-plan"><header><h3>مقرّر ${esc(modName(curMod))}</h3>
        <span class="muted" style="font-size:var(--t1)">على ترتيب الخطّة: ${esc(sh.track)} ← ${esc(sh.unit)} ← ${esc(sh.item)}</span>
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
          : `<p class="muted" style="margin:0;font-size:var(--t2)">تظهر المادّة لكلّ من في المشروع منسوبةً إليك، ويستطيع مسؤول المقرّر مراجعتها.</p>`}`,
      actions: [{ label: 'حفظ', run: async (bd) => {
        const v = M.vals(bd);
        if (!S(v.title) || !S(v.track)) throw new Error(`اكتب ${sh.track} وعنوان ${sh.item}`);
        const id = l.id || M.uid();
        const doc = M.clean({ module: l.module, track: S(v.track, 120), unit: S(v.unit, 120), order: M.fixNum(v.order, l.order, 1, 9999, 'الترتيب') ?? undefined,
          title: S(v.title, 200), goals: S(v.goals), outline: S(v.outline, 20000), texts: S(v.texts, 60000), activities: S(v.activities, 20000), assess: S(v.assess), refs: S(v.refs),
          edit_note: l.edit_note || undefined,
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
      ${canEditLesson(l) && S(l.edit_note) ? `<div class="card lib-blk"><header><h3>ملاحظات التحرير</h3><span class="muted" style="font-size:var(--t1)">تظهر لمن يحرّر المقرّر وحده</span></header>${linesHtml(l.edit_note)}</div>` : ''}
      <div class="card"><header><h3>تحضيرات هذا ${esc(sh.item)}</h3></header>
        ${preps.length ? `<ul class="lib-list">${preps.map(p => `<li><button class="btn-link" data-prep="${esc(p.id)}"><b>${esc(p.title)}</b></button>
          <small class="muted">${esc(p.by_name || '')} · ${esc(M.dt(p.date || p.at) || '')}</small></li>`).join('')}</ul>`
          : `<p class="muted" style="margin:0">لم يُحضَّر بعد. اضغط «حضّر هذا ${esc(sh.item)}»؛ تُنقل أهدافه ومحاوره إلى بطاقتك فتبني عليها.</p>`}</div>`;
    $('#ls-prep', view)?.addEventListener('click', () => M.go('prep', 'new:' + id));
    $('#ls-edit', view)?.addEventListener('click', () => lessonForm(l));
    $('#ls-del', view)?.addEventListener('click', async () => {
      if (!await confirmBox('حذف هذا الدرس من المقرّر؟ تبقى التحضيرات المبنيّة عليه.')) return;
      const at = M.state.view; await M.removeDoc('lessons', id, () => M.docOf('lessons', id).delete(), 'حُذف الدرس', [at, id]); M.go('library', 'cur');
    });
    $$('[data-prep]', view).forEach(b => b.onclick = () => M.go('prep', b.dataset.prep));
  });
  // نصّ متعدّد الأسطر: قائمةٌ إن بدأت أسطره بشرطة أو رقم، وإلّا فقرات؛ والروابط الآمنة وحدها تُفعَّل
  function linesHtml(v) {
    const link = (s) => esc(s).replace(/https:\/\/[^\s<>"']+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u.length > 60 ? u.slice(0, 57) + '…' : u}</a>`);
    const all = String(v).split('\n').map(x => x.trim()).filter(Boolean);
    // «## عنوان» يقسم النصّ الطويل إلى فقرات معنونة، وكلّ قسم يُعرض قائمةً أو فقرات
    // و«### عنوان» عنوانٌ فرعيّ تحته
    const hd = (x) => /^#{2,3} /.test(x);
    if (all.some(hd)) {
      const parts = []; let cur = [];
      for (const x of all) if (hd(x)) { if (cur.length) parts.push(linesHtml(cur.join('\n'))); cur = [];
        parts.push(x.startsWith('### ') ? `<h5 class="lib-sub lib-sub2">${link(x.slice(4))}</h5>` : `<h4 class="lib-sub">${link(x.slice(3))}</h4>`); } else cur.push(x);
      if (cur.length) parts.push(linesHtml(cur.join('\n')));
      return parts.join('');
    }
    const ls = all;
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
        <td>${esc(modName(p.module || 'manhal'))}</td><td>${esc(p.by_name || '—')}</td><td class="muted">${esc(M.dt(p.date || p.at) || '—')}</td>
        <td>${ev.length ? `<span class="tag ${ok === ev.length ? 'ok' : 'warn'}">${ok}/${ev.length} دليل موثَّق</span>` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}
      </tbody></table></div>`;
    pane.innerHTML = `<div class="card"><header><h3>تحضيراتي</h3></header>${my.length ? list(my)
        : `<div class="empty"><b>لا تحضير بعد</b>بطاقة التحضير منهجٌ واحد لكلّ لقاء: الأهداف، المدخل، تحرير المفهوم، المحاور، الأدلّة الموثّقة، التطبيق، التقويم.</div>`}</div>
      ${others.length ? `<div class="card"><header><h3>تحضيرات الإخوة</h3><span class="muted" style="font-size:var(--t1)">ما شاركه أصحابه مع المشروع، وما يقع في نطاق متابعتك</span></header>${list(others)}</div>` : ''}`;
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
      const outside = AI_SOON ? '' : `<div class="lib-ext"><span>خارج المكتبة:</span><button type="button" class="btn-2 btn-s" data-ls-ai>${icon('spark')} اسأل المساعد الذكيّ عنه في كتب أهل العلم</button></div>`;
      $('#lsr', pane).innerHTML = `<div class="card"><header><h3>${hits.length ? `${hits.length} موضعًا` : 'لا نتائج في المكتبة'}</h3>
          ${hits.length && !AI_SOON ? `<button class="btn-2 btn-s" id="ls-ask">اسأل عن هذا</button>` : ''}</header>
        ${hits.slice(0, 40).map((h, i) => `<article class="hit"><button class="btn-link" data-hit="${i}"><b>${esc(h.title || '—')}</b></button>
          <small class="muted">${esc(h.field)} · ${esc(h.where)}</small><p>${h.snip}</p></article>`).join('')}
        ${hits.length ? '' : `<p class="muted">جرّب «أيّ كلمة»، أو فعّل «مطابقة صيغ الكلمة»${AI_SOON ? '' : '، أو اسأل المساعد الذكيّ'}.</p>`}
        ${outside}</div>`;
      $$('[data-hit]', pane).forEach(b => b.onclick = () => openHit(hits[+b.dataset.hit]));
      const toAsk = (run) => { askQ = sq.q; askMode = 'ask'; askRun = run; libTab = 'ask'; M.go('library', 'ask'); };
      $('#ls-ask', pane)?.addEventListener('click', () => toAsk(false));
      $('[data-ls-ai]', pane)?.addEventListener('click', () => toAsk(true));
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
        <header><h3>${icon('book')} أدوات الآية</h3><span class="muted" style="font-size:var(--t1)">اختر السورة والآية، ثمّ افتح ما تحتاجه من كتب التفسير والغريب وأسباب النزول والإعراب والقراءات</span></header>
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
      $('#lqt', pane).innerHTML = `<h4 class="lib-qh">﴿${esc(surahName(sv))}: ${av}﴾</h4>${ayahBody(sv, av)}`; wireAyah($('#lqt', pane), sv, av);
    };
    $('[name=s]', f).onchange = () => { $('[name=a]', f).value = 1; draw(); };
    $('[name=a]', f).oninput = draw;
    f.onsubmit = (e) => { e.preventDefault(); draw(); };
    draw();
  }

  /* --- المساعد الذكيّ --- */
  let askQ = '', askMode = 'ask', askLv = '', askSurah = '', askRun = false, lastAns = null;
  let askDepth = (() => { try { return localStorage.getItem('mq_depth') === 'quick' ? 'quick' : 'deep'; } catch { return 'deep'; } })();
  const askKey = () => [askMode, askQ, askLv, askSurah, askDepth].join('|');
  const depthSel = (on, dis) => `<div class="ai-depthsel" role="radiogroup" aria-label="وضع الإجابة">
      <button type="button" role="radio" data-dp="quick" ${dis ? 'disabled' : ''} aria-checked="${on === 'quick'}" class="${on === 'quick' ? 'on' : ''}" title="للأسئلة اليومية: إجابةٌ أسرع تصل إلى الخلاصة مع إحالاتها">سريع</button>
      <button type="button" role="radio" data-dp="deep" ${dis ? 'disabled' : ''} aria-checked="${on === 'deep'}" class="${on === 'deep' ? 'on' : ''}" title="الافتراضيّ: بحثٌ أوسع بخطواتٍ معلنة، ومراجعةٌ للأدلّة والإحالات، وبيانٌ لمواضع الاتفاق والاختلاف">محقّق</button></div>`;
  async function askPane(pane) {
    if (AI_SOON) {
      pane.innerHTML = `<div class="card lib-ask is-soon" aria-disabled="true">
          <div class="ai-hd"><span class="ai-orb">${icon('spark')}</span><div><h3>المساعد الذكيّ ${soonTag}</h3>
            <small class="muted">ميزةٌ قيد الإعداد، تُضاف في إصدارٍ قادم بإذن الله.</small></div></div>
          <div class="ai-modes">${AI_MODES.map((x, i) => `<button type="button" disabled class="${i ? '' : 'on'}">${esc(x.t)}</button>`).join('')}</div>
          <textarea rows="3" disabled placeholder="${esc(AI_MODES[0].ph)}"></textarea>
          <div class="lib-ask-f">${depthSel('deep', true)}<button disabled>${icon('spark')} أجبني</button></div>
        </div>
        <div class="card soon-note"><h3>ما الذي سيقدّمه؟</h3><ul>
          <li>جوابٌ فوريّ متدرّج عن أسئلة التربية، على المذهب المالكي، موثَّقٌ من كتب أهل العلم.</li>
          <li>كلماتٌ توجيهيّة وموادّ تربويّة ومادّة «بين يدي السورة» على منوال الدليل المعياريّ.</li>
          <li>التحقّق من الأحاديث والآثار، وبيان الآية من كتب التفسير.</li>
          <li>مسودّة بطاقة التحضير، وأسئلة حصّة قياس الأثر.</li></ul>
          <p class="muted">وإلى أن يُضاف: ابحث في المكتبة من تبويب «البحث»، وتصفّح كتب الآية من «آيات القرآن».</p></div>`;
      return;
    }
    const web = await aiWeb(), on = await aiOn();
    if (!on && canTexts()) return textsPane(pane);
    const m = AI_MODES.find(x => x.k === askMode) || AI_MODES[0];
    pane.innerHTML = `<div class="card lib-ask">
        <div class="ai-hd"><span class="ai-orb">${icon('spark')}</span><div><h3>المساعد الذكيّ</h3>
          <small class="muted">${!on ? 'المساعد الذكيّ غير مفعَّل في هذه النسخة بعد؛ وهنا تجد أقرب المواضع في المكتبة لما تكتبه.'
            : `أجوبةٌ من المكتبة ومن كتب التفسير والحديث والفقه المالكيّ، بنصوصها ومصادرها في مواضعها${web ? '' : ' (البحث في الكتب غير متاحٍ في هذا العرض)'}`}</small></div></div>
        <div class="ai-modes" role="tablist" aria-label="نوع الطلب">${AI_MODES.map(x => `<button type="button" role="tab" data-am="${x.k}" class="${x.k === m.k ? 'on' : ''}" aria-selected="${x.k === m.k}">${esc(x.t)}</button>`).join('')}</div>
        <form id="laf">
          ${m.surah ? `<div class="row"><label>السورة<select name="surah" required>${surahSel(askSurah)}</select></label></div>` : ''}
          <label for="la-q" class="sr-only">${esc(m.t)}</label>
          <textarea id="la-q" name="q" rows="3" ${m.surah ? '' : 'required'} placeholder="${esc(m.ph)}">${esc(askQ)}</textarea>
          <div class="lib-ask-f">
            ${DEPTH_MODES.includes(m.k) && web ? depthSel(askDepth) : ''}
            ${m.lv ? `<select name="lv" aria-label="المستوى"><option value="">المستوى…</option>${LEVELS.map(l => `<option ${l === askLv ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}
            <button id="la-go">${icon('spark')} ${m.k === 'ask' ? 'أجبني' : m.k === 'verify' ? 'تحقّق' : 'اكتب المسودّة'}</button>
            <small class="muted">${esc(m.hint)} والمرجعية الفقهية: المذهب المالكي. لا تكتب في السؤال اسم متربٍّ ولا حالةً شخصية.</small></div></form>
      </div><div id="lar">${lastAns && lastAns.key === askKey() ? lastAns.html : ''}</div>`;
    if (lastAns && lastAns.key === askKey()) { wireAnswer($('#lar', pane), lastAns.r, lastAns.ps); $('#lar [data-deepen]', pane)?.remove(); }
    $$('[data-am]', pane).forEach(b => b.onclick = () => { askMode = b.dataset.am; askPane(pane); });
    $$('[data-dp]', pane).forEach(b => b.onclick = () => { askDepth = b.dataset.dp; try { localStorage.setItem('mq_depth', askDepth); } catch {}
      $$('[data-dp]', pane).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); });
    const f = $('#laf', pane);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const q = $('#la-q', pane).value.trim();
      askLv = $('[name=lv]', f)?.value || ''; askSurah = $('[name=surah]', f)?.value || '';
      if (m.surah ? !+askSurah : q.length < 4) return;
      askQ = q; const btn = $('#la-go', pane); btn.disabled = true;
      const out = $('#lar', pane);
      out.innerHTML = waitHtml(m.k === 'verify' ? 'أبحث عن النصّ في كتب الحديث والتراث…' : 'أبحث في المكتبة وفي كتب أهل العلم وأكتب…');
      const topic = m.surah ? `سورة ${surahName(+askSurah)} ${q}` : q;
      const ps = m.k === 'verify' ? [] : search(await corpus(), topic, { mode: 'rel', forms: true }).slice(0, 12);
      if (m.k !== 'verify' && !(DEPTH_MODES.includes(m.k) && askDepth === 'quick') && await aiWeb()) out.innerHTML = stepsHtml(ps.length);
      const input = m.k === 'ask' || m.k === 'verify' ? { q } : m.surah
        ? { surah: `${surahName(+askSurah)} (${askSurah})`, level: askLv, note: q }
        : { title: q, level: askLv };
      const title = m.surah ? `سورة ${surahName(+askSurah)}` : q.length > 90 ? q.slice(0, 90) + '…' : q;
      const quick = DEPTH_MODES.includes(m.k) && askDepth === 'quick';
      const show = (r) => {
        const html = answerCard(r, { mode: m.k, title, ps });
        lastAns = { key: askKey(), html, ps, r }; out.innerHTML = html; wireAnswer(out, r, ps);
        const d = $('[data-deepen]', out);
        if (d) d.onclick = async () => {
          d.disabled = true; out.insertAdjacentHTML('beforeend', waitHtml('أوثّق الجواب من كتب أهل العلم…'));
          const box = out.lastElementChild;
          try { show(await askAI(m.k, input, ps, { web: true, onText: liveAnswer(box, title) })); }
          catch (err) { box.outerHTML = `<div class="msg err">${esc(err.message)}</div>`; d.disabled = false; }
        };
      };
      try {
        const r = await askAI(m.k, input, ps, { web: !quick, onText: liveAnswer(out, title) });
        if (quick && !r.web && await aiWeb()) r.deepen = true;
        show(r);
      } catch (err) {
        // بلا إجابة آلية: تُعرض المواضع الأقرب مرتّبةً بمصادرها
        out.innerHTML = `<div class="card"><header><h3>أقرب المواضع في المكتبة</h3></header>
          <div class="msg ${err.code === 'off' || err.code === 'no_key' ? 'info' : 'err'}">${esc(err.message)}</div>
          ${ps.length ? ps.map((h, i) => `<article class="hit"><button class="btn-link" data-cite="${i}"><b>${esc(h.title || '—')}</b></button>
            <small class="muted">${esc(h.field)} · ${esc(h.where)}</small><p>${h.snip}</p></article>`).join('') : '<p class="muted">لا مواضع تطابق الطلب.</p>'}</div>`;
        bindCites(out, ps);
      } finally { btn.disabled = false; }
    };
    if (askRun) { askRun = false; f.requestSubmit ? f.requestSubmit() : f.onsubmit(new Event('submit')); }
  }

  /* --- بلا مفتاح ذكاء: يبحث المساعد في كتب أهل العلم ودروسهم ويعرض نصوصها --- */
  /* فكرةٌ مبسوطة (قيلت أو كُتبت) ← موضوعاتها، فلا يُبحث بكلام المتكلّم كلّه */
  const TOPICS = [['الصحبة', /صحب[هت]|رفق[هاة]|رفيق|رفاق|اصدقاء|صديق|اصحاب ال?سوء|شل[هت]/], ['الفتور', /فتور|فتر |كسل|تكاسل|خمول|تراخ/], ['بر الوالدين', /والدي[نه]|والديه|عقوق|(?:ابيه|امه|ابويه|والدته|والده)(?= |$)/],
    ['غض البصر', /غض ال?بصر|اباحي|النظر الي? ?الحرام|المقاطع المحرمه|صور محرمه/], ['الصدق', /الصدق|(?:^| )صدق |يكذب|الكذب|كاذب/], ['الأمانة', /امان[هت]|خيان[هت]|يغش|الغش/], ['الإخلاص', /اخلاص|رياء|النيه|نيته/], ['التوبة', /توب[هت]|يتوب|ذنوب|الذنب|معصيه|المعاصي/],
    ['الصبر', /الصبر|(?:^| )صبر|يصبر|ابتلاء|بلاء|مصيبه/], ['الشكر', /الشكر|شكر النعم|النعم/], ['حفظ اللسان', /اللسان|غيبه|نميم|يسب|السب|شتم|بذاء|كلام بذيء|سخر|يستهز/], ['الغضب', /غضب|عصبي|ينفعل|الحلم/], ['الكبر', /الكبر|تكبر|متكبر|غرور|مغرور|عجب بنفسه/], ['التواضع', /تواضع/], ['الحياء', /الحياء|حياء/],
    ['الحسد', /حسد|يحسد/], ['حسن الخلق', /حسن الخلق|الاخلاق|اخلاق/], ['علو الهمة', /همه|طموح|بلا هدف|الهدف/], ['حفظ الوقت', /الوقت|اوقات|الهاتف|الالعاب|العاب|الجوال|الانترنت|مواقع التواصل/], ['مجاهدة النفس', /مجاهد|هوي النفس|الهوي|شهو/],
    ['المحافظة على الصلاة', /صلا[هت]|يصلي|صلاته/], ['صلاة الفجر', /الفجر|صلاه الصبح/], ['صلاة الجماعة', /جماعه المسجد|صلاه الجماعه|الي المسجد/], ['قيام الليل', /قيام الليل|التهجد/], ['قراءة القرآن', /القران|الورد|المصحف|التلاوه/], ['ذكر الله', /الاذكار|ذكر الله|الذكر /], ['الدعاء', /الدعاء|يدعو الله/],
    ['محبة الله', /محبه الله|حب الله/], ['محبة النبي', /حب النبي|محبه النبي|محبه الرسول|حب الرسول/], ['الخوف من الله', /الخوف من الله|خشيه|مراقبه الله|المراقبه/], ['الرجاء', /الرجاء|الياس|قنوط|يائس|احباط|محبط/], ['التوكل', /توكل|القلق|قلق|الرزق/], ['الموت', /الموت|الاخره|القبر/], ['طلب العلم', /طلب العلم|الدراسه|المذاكره|العلم /],
    ['صلة الرحم', /الرحم|الاقارب|اقارب/], ['الأخوة في الله', /اخوه في الله|الاخوه|التالف|خصام|شجار|تشاجر/], ['التعاون', /تعاون|العمل الجماعي/], ['الدعوة إلى الله', /دعوه الي|الدعوه/], ['الصدقة', /صدقه|انفاق|البخل|بخيل/], ['الظلم', /ظلم|تنمر|يتنمر/], ['الثبات', /ثبات|الاستقامه|انتكاس/], ['رمضان', /رمضان|الصيام|الصوم/]];
  const nrm = (t) => String(t || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\u0621-\u064A]+/g, ' ').trim() + ' ';
  const FILL = new Set(nrm('السلام عليكم ورحمة الله وبركاته بسم الرحمن الرحيم طيب يعني هناك عندي عندنا لدي لدينا اريد أريد ابحث أبحث ابحثوا لي لنا موضوع موضوعا موضوعًا درس درسا حصة كلمة مادة نصوص من في عن على إلى مع هذا هذه ذلك الذي التي هو هي هم أن ان قد كان كيف ماذا ما هل كل بعض الفوج فوج الشباب شباب شاب المتربي المتربين الطلبة طالب بدأ أصبح يكون جدا أيضا لكن لأن بسبب حول وأريد وهو وهي أعالج نعالج أتعامل عند منه عنه فيه به له لهم لمن عنها عنهم فيها بها أحد أحدهم فماذا أفعل العبر').split(' '));
  function gist(q) {
    const t = nrm(q), skip = (w) => FILL.has(w) || (w[0] === 'و' && FILL.has(w.slice(1))), pick = (x) => String(x).split(/[^\u0621-\u0652\u0670]+/).filter(w => w && !skip(nrm(w).trim())), words = pick(q);
    if (q.trim().split(/\s+/).length <= 5) return [q];
    // ما طُلب صراحةً («أريد موضوعًا عن…») يُقدَّم على ما ذُكر عرضًا
    const asked = [...t.matchAll(/(?:اريد|نريد|ابحث|موضوع|موضوعا|درس|درسا|حصه|كلمه|ماده|نصوص|احاديث|اتكلم|نتكلم)(?: [\u0621-\u064A]+){0,3}? (?:عن|حول|في) /g)].map(m => m.index + m[0].length), last = asked.at(-1) ?? -1;
    // مسألة فقهيّة: تبقى بلفظها
    const fiqh = /(?:^| )(?:حكم|يجوز|يصح|يبطل|تبطل|قضاء|السهو|المسافر|مسافر|الوضوء|وضوء|التيمم|الغسل|زكاه|الزكاه|نجاسه)(?= )/.test(t);
    const hit = fiqh ? [] : TOPICS.map(([k, re]) => { const all = [...(' ' + t).matchAll(new RegExp(re.source, 'g'))]; return all.length ? { k, s: all.length + (asked.length && all.some(m => m.index >= last - 1 && m.index <= last + 22) ? 10 : 0), i: all[0].index } : null; }).filter(Boolean).sort((a, b) => b.s - a.s || a.i - b.i);
    if (hit.length) return hit.slice(0, 4).map(h => h.k);
    const tail = last >= 0 ? words.slice(-pick(t.slice(last)).length || words.length) : [];
    return [tail.length ? tail.slice(0, 3).join(' ') : words.slice(0, words[0] === 'حكم' ? 3 : 4).join(' ')];
  }

  /* الإملاء بالصوت: يفتح الميكروفون حتى يضغط المتكلّم «تمّ»، ولا يُحفظ صوت */
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const MIC_ERR = { 'not-allowed': 'لم يُؤذن للميكروفون. اسمح به من إعدادات الموقع في المتصفّح، أو اكتب الموضوع.', 'service-not-allowed': 'التعرّف على الصوت غير مفعّل في هذا الجهاز. اكتب الموضوع.', network: 'تعذّر الاتّصال بخدمة التعرّف على الصوت. تحقّق من الإنترنت.', 'audio-capture': 'لم أجد ميكروفونًا في هذا الجهاز.' };
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  let micOff = null;
  function dictate({ alive, onText, onEnd }) {
    micOff?.(); let said = '', now = '', rec = null, over = false, quiet = 0, err = '', lang = 'ar-DZ', guard = 0;
    const text = () => [said, now].filter(Boolean).join(' ').trim();
    const close = (keep) => { if (over) return; over = true; clearTimeout(cap); clearInterval(watch); clearTimeout(guard); micOff = null; try { rec?.abort(); } catch { /* انتهى */ } if (alive()) onEnd(keep ? text() : '', keep ? err : 'cancel'); };
    let ending = false;
    const start = () => {
      const r = rec = new SpeechRec(); r.lang = lang; r.interimResults = true; r.continuous = false; now = ''; let bad = '';
      // بعض هواتف أندرويد تعيد العبارة كاملةً في كلّ نتيجة، فلا تُكرَّر
      r.onresult = (e) => { if (rec !== r || over) return; let t = ''; for (const x of e.results) { const p = x[0].transcript.trim(); t = p.startsWith(t) ? p : t.endsWith(p) ? t : `${t} ${p}`; } now = t.trim(); if (alive()) onText(text()); };
      r.onerror = (e) => { bad = e.error; };
      r.onend = () => { if (rec !== r || over) return; if (!alive()) return close(false);
        quiet = now ? 0 : quiet + 1; said = text(); now = '';
        if (bad === 'language-not-supported' && lang === 'ar-DZ') { lang = 'ar-SA'; quiet = 0; return start(); }
        if (MIC_ERR[bad]) { err = MIC_ERR[bad]; return close(true); }
        // سكت بعد كلامه، أو لم يتكلّم أصلًا
        if (ending || quiet >= (said ? 1 : 2)) return close(true);
        setTimeout(() => { if (!over) { if (ending || !alive()) close(ending); else start(); } }, 150); };
      try { r.start(); } catch { err = 'تعذّر فتح الميكروفون. اكتب الموضوع.'; close(true); }
    };
    const cap = setTimeout(() => done(), 120000), watch = setInterval(() => { if (!alive() || document.hidden) close(false); }, 400);
    const done = () => { if (over || ending) return; ending = true; guard = setTimeout(() => close(true), 1500); try { rec.stop(); } catch { close(true); } };
    micOff = () => close(false); start();
    return { done, cancel: () => close(false) };
  }
  /* السمع الأدقّ: يُسجَّل الصوت ثمّ يُكتب في الخادم. ما قبل «تمّ» على الجهاز وحده */
  const canRec = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.MurtaqaCloud?.voice);
  function record({ alive, mode, onTime, onWork, onEnd }) {
    micOff?.(); let over = false, st = null, mr = null, ending = false, t0 = 0; const bits = [], ab = new AbortController();
    const free = () => { clearInterval(watch); st?.getTracks().forEach(t => t.stop()); };
    const close = (v, why) => { if (over) return; over = true; micOff = null; free(); ab.abort(); if (alive()) onEnd(v, why); };
    const done = () => { if (over || ending) return; if (!mr) return close(null, 'cancel'); ending = true; onWork(); mr.stop(); };
    const watch = setInterval(() => { if (!alive() || (document.hidden && !ending)) return close(null, 'cancel'); if (t0 && !ending) { const s = Math.floor((Date.now() - t0) / 1000); onTime(s); if (s >= 120) done(); } }, 300);
    micOff = () => close(null, 'cancel');
    navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(s => {
      st = s; if (over) return free();
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
      mr = new MediaRecorder(s, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48000 });
      mr.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
      mr.onstop = async () => { s.getTracks().forEach(t => t.stop()); if (over) return; ending = true; const blob = new Blob(bits, { type: (mr.mimeType || type || 'audio/webm').split(';')[0] });
        if (Date.now() - t0 < 700 || blob.size < 800) return close(null, '');
        try { const v = await window.MurtaqaCloud.voice(blob, mode, ab.signal); close(v.text ? v : null, ''); } catch (e) { close(null, e.code === 'voice' && SpeechRec ? e.message + ' اضغط «تكلّم» وأعد: يسمعك المتصفّح هذه المرّة.' : e.message); } };
      mr.start(1000); t0 = Date.now();
    }).catch((e) => close(null, e?.name === 'NotFoundError' ? MIC_ERR['audio-capture'] : e?.name === 'NotAllowedError' ? MIC_ERR['not-allowed'] : 'تعذّر فتح الميكروفون. اكتب الموضوع.'));
    return { done, cancel: () => close(null, 'cancel') };
  }
  const TX_MODES = [{ k: 'topic', t: 'ابحث في موضوع', ph: 'مثال: علاج الفتور، برّ الوالدين، صلاة المسافر', b: 'ابحث', w: 'أبحث في كتب أهل العلم ودروسهم…', h: SpeechRec || canRec() ? 'اكتب الموضوع، أو اضغط «تكلّم» واشرح فكرتك بصوتك.' : 'اكتب الموضوع، ولك أن تشرح فكرتك.' },
    { k: 'verify', t: 'تحقّق من حديث', ph: 'اكتب نصّ الحديث أو جزءًا منه بلفظه', b: 'تحقّق', w: 'أبحث عن النصّ في كتب الحديث…', h: 'أصحّ النتائج ما كُتب بلفظه.' }];
  let txMode = 'topic', lastTx = null, heard = null;
  // solo: صفحة المتربّي، فلا مكتبة منظومة فيها
  function textsPane(pane, solo) {
    const corp = solo ? async () => [] : corpus;
    micOff?.();
    if (askMode === 'verify') { txMode = 'verify'; askMode = 'ask'; }
    const m = TX_MODES.find(x => x.k === txMode);
    pane.innerHTML = `<div class="card lib-ask">
        <div class="ai-hd"><span class="ai-orb">${icon('spark')}</span><div><h3>المساعد الذكيّ</h3>
          <small class="muted">يجمع لك نصوص أهل العلم في الموضوع بمصادرها: كتب التزكية والأدب، وفقه المالكيّة، ودروس الشيخ أحمد السيد، والأحاديث الثابتة وشرحها.</small></div></div>
        <div class="ai-modes" role="tablist" aria-label="نوع الطلب">${TX_MODES.map(x => `<button type="button" role="tab" data-am="${x.k}" class="${x.k === m.k ? 'on' : ''}" aria-selected="${x.k === m.k}">${esc(x.t)}</button>`).join('')}</div>
        <form id="laf"><label for="la-q" class="sr-only">${esc(m.t)}</label>
          <textarea id="la-q" name="q" rows="2" required maxlength="1500" placeholder="${esc(m.ph)}">${esc(askQ)}</textarea>
          <div class="mic-on" id="la-rec" hidden><div class="mic-s"><span class="mic-w" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b role="status" id="la-say">أسمعك… تكلّم على راحتك</b><bdi dir="ltr" class="mic-t" id="la-sec"></bdi></div>
            <div class="mic-a"><button type="button" id="la-done">تمّ، ابحث</button><button type="button" class="btn-2" id="la-x">إلغاء</button></div></div>
          <p class="msg err" id="la-err" role="alert" hidden></p>
          <div class="lib-ask-f" id="la-foot"><button id="la-go">${icon('spark')} ${m.b}</button>${SpeechRec || canRec() ? `<button type="button" class="btn-2 mic-b" id="la-mic"${SpeechRec ? '' : ' hidden'}>${MIC} تكلّم</button>` : ''}
            <small class="muted">${esc(m.h)} لا تذكر اسم أحد ولا حالةً شخصيّة.${solo ? '' : ' وبيان الآيات في تبويب «آيات القرآن».'}</small></div></form>
      </div><div id="la-top"></div><div id="lar"></div>`;
    const out = $('#lar', pane), f = $('#laf', pane);
    const lib = (q) => { const ps = search(corpusNow || [], q, { mode: 'rel', forms: true }).slice(0, 4); if (!ps.length) return;
      out.insertAdjacentHTML('beforeend', `<div class="card tx-lib"><header><h3>في مكتبة المنظومة</h3></header>${ps.map((h, i) => `<article class="hit"><button class="btn-link" data-cite="${i}"><b>${esc(h.title || '—')}</b></button>
        <small class="muted">${esc(h.field)} · ${esc(h.where)}</small><p>${h.snip}</p></article>`).join('')}</div>`); bindCites(out, ps); };
    let corpusNow = null;
    const tops = (g, on) => { const box = $('#la-top', pane); box.innerHTML = g.length > 1 || g[0] !== askQ ? `<div class="la-tp"><span>بحثتُ عن:</span>${g.map(k => `<button type="button" class="${k === on ? 'on' : ''}" aria-pressed="${k === on}">${esc(k)}</button>`).join('')}</div>` : '';
      $$('button', box).forEach(b => b.onclick = () => run(b.textContent, g)); };
    const paint = () => { tops(lastTx.g, lastTx.on); out.innerHTML = textsHtml(lastTx.secs, txMode === 'verify' ? NO_V : NO_T); wireTexts(out, lastTx.secs); if (txMode === 'topic') lib(lastTx.on); };
    async function run(q, g) {
      const btn = $('#la-go', pane); if (btn.disabled) return; btn.disabled = true; tops(g, q); const tp = $('#la-top', pane); if (tp.getBoundingClientRect().top > innerHeight * 0.6) tp.scrollIntoView({ block: 'start' });
      const secs = await showTexts(out, { mode: txMode, q }, m.w, txMode === 'verify' ? NO_V : NO_T);
      corpusNow = await corp();
      if (secs && out.isConnected) lastTx = { key: txMode + '|' + askQ, secs, g, on: q };
      if (txMode === 'topic' && out.isConnected) lib(q);
      btn.disabled = false;
    }
    $$('[data-am]', pane).forEach(b => b.onclick = () => { askQ = $('#la-q', pane).value; txMode = b.dataset.am; textsPane(pane, solo); });
    f.onsubmit = (e) => { e.preventDefault(); const q = $('#la-q', pane).value.trim(); if (q.length < 3) return;
      askQ = q; const g = txMode !== 'topic' ? [q] : heard?.text === q && heard.topics?.length ? heard.topics : gist(q); run(g[0], g); };
    // السمع الأدقّ إن وُضع مفتاحه في الخادم، وإلّا فسمع المتصفّح
    let fine = false; const micB = $('#la-mic', pane);
    const fineNow = () => canRec() && window.MurtaqaCloud.voiceReady().then(v => { fine = v; if (micB?.isConnected) micB.hidden = !v && !SpeechRec; });
    if (micB) fineNow();
    micB?.addEventListener('click', () => {
      const ta = $('#la-q', pane), old = ta.value, box = $('#la-rec', pane), foot = $('#la-foot', pane), er = $('#la-err', pane), say = $('#la-say', pane), sec = $('#la-sec', pane), dn = $('#la-done', pane), wv = $('.mic-w', box);
      box.hidden = false; foot.hidden = true; er.hidden = true; ta.readOnly = true; ta.value = ''; say.textContent = 'أسمعك… تكلّم على راحتك'; sec.textContent = ''; dn.hidden = false; wv.hidden = false;
      const alive = () => ta.isConnected, end = (t, why) => { box.hidden = true; foot.hidden = false; ta.readOnly = false; ta.value = t.slice(0, 1500) || old;
        if (t) return f.requestSubmit(); if (why === 'cancel') return;
        er.textContent = why || 'لم أسمع شيئًا. اضغط «تكلّم» وأعد، أو اكتب الموضوع.'; er.hidden = false; };
      const d = fine ? record({ alive, mode: txMode, onTime: (n) => { sec.textContent = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; },
        onWork: () => { say.textContent = 'أكتب كلامك وأفهم موضوعه…'; sec.textContent = ''; dn.hidden = true; wv.hidden = true; },
        onEnd: (v, why) => { if (v) heard = { text: v.text.slice(0, 1500), topics: v.topics }; else fineNow(); end(v?.text || '', why); } })
        : dictate({ alive, onText: (t) => { ta.value = t.slice(0, 1500); ta.scrollTop = ta.scrollHeight; }, onEnd: end });
      dn.onclick = d.done; $('#la-x', pane).onclick = d.cancel; dn.focus({ preventScroll: true }); box.scrollIntoView({ block: 'center' });
    });
    if (lastTx && lastTx.key === txMode + '|' + askQ) corp().then(c => { corpusNow = c; if (out.isConnected && !out.innerHTML) paint(); });
    if (askRun) { askRun = false; f.requestSubmit(); }
  }

  /* ---------- بطاقة التحضير ---------- */
  const EV_K = [['q', 'آية'], ['h', 'حديث'], ['a', 'أثر أو قول']];
  const surahSel = (cur) => `<option value="">السورة</option>` + (QN()?.names || []).map((n, i) => `<option value="${i + 1}" ${+cur === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(n)}</option>`).join('');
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
        links.innerHTML = `<button type="button" class="btn-link" data-ayt>بيان الآية وأدواتها</button>`;
        $('[data-ayt]', links).onclick = () => ayahModal(sv, av);
      } else if (k.value !== 'q' && t.value.trim().length > 6) {
        links.innerHTML = `<button type="button" class="btn-link" data-vfy>تحقّق من النصّ</button>`;
        $('[data-vfy]', links).onclick = async () => (canTexts() || await aiOn()) ? verifyModal(t.value.trim()) : toast(AI_SOON ? 'التحقّق الآليّ من النصوص قادمٌ قريبًا.' : 'المساعد الذكيّ غير مفعَّل في هذه النسخة بعد.', 'err');
      }
      else links.innerHTML = '';
    };
    [k, s, a].forEach(x => x.onchange = paint); a.oninput = paint; t.onchange = paint;
    $('[data-evx]', ev).onclick = () => { const f = ev.closest('form'); ev.remove(); f?.dispatchEvent(new Event('input')); };
    paint();
  }
  // زمن الحصّة وقسمته على أركانها الخمسة في كلّ مستوى
  const SPLIT_T = ['الافتتاح', 'المحور الأوّل', 'المحور الثاني', 'الموعظة أو النشاط', 'المحاسبة والختام'];
  const SPLIT = { 'بنيان': { dur: '45 دقيقة', parts: [7, 12, 12, 8, 6] }, 'رواسي': { dur: '60 دقيقة', parts: [10, 18, 18, 8, 6] }, 'رسوخ': { dur: '90 دقيقة', parts: [15, 25, 25, 15, 10] } };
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
      lesson = M.hooks.nourLesson?.(String(arg).slice(4)) || await M.oneOf('lessons', String(arg).slice(4));
    }
    const editable = !st().suspended && (!p || mine(p) || st().admin);
    if (!p) {
      const own = st().groups.filter(g => M.okGroup(g.id));   // فوج واحد: هو المقصود
      p = { group_id: own.length === 1 ? own[0].id : undefined, module: lesson?.module || MODS()[0] || 'manhal', lesson_id: lesson?.id, title: lesson?.title || '', date: today(), evidence: [] };
      const lv = own.length === 1 && p.module !== 'nour' && own[0].level;   // ومستواه وزمنه معروفان
      if (SPLIT[lv]) Object.assign(p, { audience: lv, duration: SPLIT[lv].dur });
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
          <div class="field pp-wide"><label for="pp-title">الموضوع</label><input id="pp-title" name="title" value="${esc(p.title || '')}" required ${ro}></div>
          <div class="field"><label for="pp-mod">المشروع</label><select id="pp-mod" name="module" ${ro}>${MODS().map(k => `<option value="${k}" ${k === p.module ? 'selected' : ''}>${esc(modName(k))}</option>`).join('')}</select></div>
          <div class="field"><label for="pp-date">تاريخ اللقاء</label><input id="pp-date" name="date" type="date" value="${esc(p.date || '')}" ${ro}></div>
          <div class="field"><label for="pp-grp">الفوج</label><select id="pp-grp" name="group_id" ${ro}><option value="">—</option>${groups.map(g => `<option value="${esc(g.id)}" ${g.id === p.group_id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="pp-aud">الفئة</label><input id="pp-aud" name="audience" list="pp-auds" value="${esc(p.audience || '')}" placeholder="اختر أو اكتب" ${ro}><datalist id="pp-auds">${['بنيان', 'رواسي', 'رسوخ', 'الأولياء'].map(x => `<option value="${x}">`).join('')}</datalist></div>
          <div class="field"><label for="pp-dur">المدّة</label><input id="pp-dur" name="duration" list="pp-durs" value="${esc(p.duration || '')}" placeholder="اختر أو اكتب" ${ro}><datalist id="pp-durs">${['30 دقيقة', '45 دقيقة', '60 دقيقة', '90 دقيقة'].map(x => `<option value="${x}">`).join('')}</datalist></div>
          <div class="field"><label class="chk" style="margin-top:1.7rem"><input type="checkbox" name="shared" ${p.shared ? 'checked' : ''} ${ro}> مشاركة مع المشروع</label></div>
        </div>
        <p class="muted" id="pp-split" style="margin:.2rem 0 0"></p>
        ${editable ? `<div class="prep-ai"><div><b>ساعدني في التحضير</b><small class="muted">مسودّةٌ على هذا المنهج من المكتبة، تملأ الخانات الفارغة وحدها؛ فراجعها وعدّلها قبل اعتمادها.</small></div>
          <button type="button" class="btn-2" id="pp-ai">اكتب المسودّة</button></div>` : ''}</div>
        ${SEC.map(([k, t, fs], n) => `<div class="card prep-sec"><header><h3><span class="prep-n">${n + 1}</span>${esc(t)}</h3>
          ${k === 'ev' ? `<span class="muted" style="font-size:var(--t1)">الآيات بعدّ مصحف المدينة؛ وكلّ دليلٍ يُتحقَّق منه في مصدره قبل اللقاء</span>` : ''}</header>
          ${k === 'ev' ? `<div id="pp-ev">${(p.evidence || []).map(evRow).join('')}</div>${editable ? `<button type="button" class="btn-2 btn-s" id="pp-evadd">${icon('plus')} دليل</button>` : ''}`
            : fs.length > 1 ? `<div class="grid g3">${fs.map(([n, l, ph]) => `<div class="field"><label>${esc(l)}</label>${ta(n, ph, 3)}</div>`).join('')}</div>`
            : ta(fs[0][0], fs[0][2], k === 'points' || k === 'concept' ? 5 : 3)}
        </div>`).join('')}
        ${editable ? `<div class="prep-save"><span class="muted" id="pp-meter"></span><button id="pp-save">${icon('check')} حفظ التحضير</button></div>` : ''}
      </form>`;
    const form = $('#ppf', view);
    // الفوج يُعرف مستواه وزمنه، فلا يُسأل عنهما إلّا من أراد تفصيلًا
    const split = () => { const x = $('#pp-split', view), l = form.elements.audience.value.trim(), t = SPLIT[l]; if (x) x.innerHTML = t && t.dur === form.elements.duration.value.trim() ? `<b>قسمة الوقت:</b> ${t.parts.map((n, i) => `${esc(i === 3 && l === 'بنيان' ? 'النشاط' : SPLIT_T[i])} ${n} د`).join('، ')}.` : ''; };
    if (editable) form.elements.group_id.addEventListener('change', (e) => { const l = M.state.groups.find(g => g.id === e.target.value)?.level, a = form.elements.audience, u = form.elements.duration, own = Object.values(SPLIT).map(x => x.dur);
      if (l && (!a.value.trim() || LEVELS.includes(a.value))) a.value = l; if (SPLIT[l] && (!u.value.trim() || own.includes(u.value))) u.value = SPLIT[l].dur; });
    if (!editable) $$('#pp-ev input, #pp-ev select, #pp-ev textarea, #pp-ev [data-evx]', view).forEach(x => x.disabled = true);
    $$('[data-ev]', view).forEach(wireEv);
    const meter = () => {
      const m = $('#pp-meter', view); if (!m) return;
      const v = M.vals(form), filled = ['goals_k', 'hook', 'concept', 'points', 'apply', 'assess'].filter(k => S(v[k])).length;
      const evs = $$('[data-ev]', view), ok = evs.filter(e => $('[name=eok]', e).checked).length;
      m.textContent = `اكتمل ${filled} من 6 أركان · ${ok}/${evs.length} دليل موثَّق`;
    };
    form.oninput = () => { meter(); split(); }; form.onchange = form.oninput; form.oninput();
    const keep = editable ? M.hold({ back: 'library', extra: { get: () => $$('[data-ev]', view).length,
      set: (n) => { const box = $('#pp-ev', view); while (box.children.length > n) box.lastElementChild.remove(); while (box.children.length < n) { box.insertAdjacentHTML('beforeend', evRow({ k: 'q' })); wireEv(box.lastElementChild); } } }, paint: (d) => $('#pp-save', view)?.classList.toggle('need', d), save: () => savePrep() }) : null;
    if (keep) ['input', 'change'].forEach(ev => form.addEventListener(ev, keep.touch));
    $('#pp-evadd', view)?.addEventListener('click', () => {
      $('#pp-ev', view).insertAdjacentHTML('beforeend', evRow({ k: 'q' })); wireEv($('#pp-ev', view).lastElementChild); meter();
    });
    const readEv = () => $$('[data-ev]', view).map(e => M.clean({ k: $('[name=ek]', e).value, s: $('[name=ek]', e).value === 'q' ? (+$('[name=es]', e).value || undefined) : undefined,
      a: $('[name=ek]', e).value === 'q' ? (+$('[name=ea]', e).value || undefined) : undefined, text: S($('[name=et]', e).value, 2000) || undefined,
      ref: S($('[name=er]', e).value, 400) || undefined, ok: $('[name=eok]', e).checked || undefined }))
      .filter(e => e.text || (e.k === 'q' && e.s && e.a));
    if ($('#pp-ai', view)) { if (AI_SOON) soonBlock($('#pp-ai', view).closest('.prep-ai')); else aiOn().then(on => { if (!on) $('#pp-ai', view)?.closest('.prep-ai')?.remove(); }); }
    $('#pp-ai', view)?.addEventListener('click', async (e) => {
      const v = M.vals(form);
      if (!S(v.title)) return toast('اكتب الموضوع أوّلًا', 'err');
      const btn = e.currentTarget; btn.disabled = true; const old = btn.textContent; btn.textContent = 'أكتب المسودّة…';
      try {
        const ps = search(await corpus(), v.title + ' ' + (lesson?.title || ''), { mode: 'rel', forms: true, module: '' }).filter(h => !(h.kind === 'prep' && h.id === p.id)).slice(0, 10);
        const r = await askAI('prep', { title: v.title, module: v.module, audience: v.audience, duration: v.duration, lesson: lesson?.title }, ps, { web: true });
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
    // نقص الدليل يُنبَّه عليه، فلا يسقط عند الحفظ بصمت
    const evCheck = () => { $$('[data-ev]', view).forEach((e, i) => { const g = (n) => $(`[name=${n}]`, e).value.trim(), s = +g('es'), a = g('ea'), n = i + 1;
      if (g('ek') !== 'q') { if (!g('et') && g('er')) throw new Error(`الدليل ${n}: كتبت المصدر، فاكتب نصّه.`); return; }
      if (s && !a && !g('et')) throw new Error(`الدليل ${n}: اكتب رقم الآية من سورة ${surahName(s)}.`);
      if (!s && a) throw new Error(`الدليل ${n}: اختر السورة.`);
      if (s && a && !(Number.isInteger(+a) && +a >= 1 && +a <= surahLen(s))) throw new Error(`الدليل ${n}: آيات سورة ${surahName(s)} ${surahLen(s)}، فراجع رقم الآية.`);
      if (!s && !a && !g('et') && g('er')) throw new Error(`الدليل ${n}: اختر السورة والآية.`); }); };
    const pid = p.id || M.uid(); let busy = false;   // رقم واحد للبطاقة، فلا تصير اثنتين بضغطتين
    const savePrep = async () => {
      const v = M.vals(form);
      if (busy) return false;
      try {
      if (!S(v.title)) throw new Error('اكتب الموضوع');
      M.fixPlan(v.date, p.date, 'تاريخ اللقاء'); evCheck();
      busy = true; const seen = keep.count(), id = pid;
      const doc = M.clean({ module: MODS().includes(v.module) ? v.module : p.module, lesson_id: p.lesson_id || undefined, group_id: v.group_id || undefined,
        title: S(v.title, 200), date: S(v.date, 10) || undefined, audience: S(v.audience, 120) || undefined, duration: S(v.duration, 60) || undefined,
        shared: !!v.shared || undefined, evidence: readEv(), by_id: p.by_id || st().myId || undefined, by_name: p.by_name || st().user.full_name,
        at: p.at || today(), edited: p.id ? today() : undefined });
      for (const [, , fs] of SEC) for (const [n] of fs || []) { const x = S(v[n]); if (x) doc[n] = x; }
      await M.docOf('preps', id).set(doc);
      keep.clean(seen); toast('حُفظ التحضير'); return true;
      } catch (err) { toast(err.message, 'err'); return false; } finally { busy = false; }
    };
    form.noValidate = true;   // الرسالة بالعربيّة من التطبيق، لا من المتصفّح
    form.onsubmit = async (e) => { e.preventDefault(); if (editable && await savePrep() && !keep.count()) M.go('prep', pid); };
    $('#pp-del', view)?.addEventListener('click', async () => {
      if (!await confirmBox('حذف بطاقة التحضير؟')) return;
      await M.removeDoc('preps', p.id, () => M.docOf('preps', p.id).delete(), 'حُذف التحضير', ['prep', p.id]); keep?.clean(); M.go('library', 'preps');
    });
    $('#pp-print', view)?.addEventListener('click', () => M.saveFile(`تحضير - ${p.title}.html`.replace(/[\\/:*?"<>|]/g, '-'), prepDoc(p, lesson)));
  });

  function prepDoc(p, lesson) {
    const row = (t, v) => S(v) ? `<tr><th>${esc(t)}</th><td>${esc(v).replace(/\n/g, '<br>')}</td></tr>` : '';
    const ev = (p.evidence || []).map(e => `<li>${e.k === 'q' ? `<b>﴿${esc(surahName(e.s))}: ${esc(e.a)}﴾</b> ` : ''}${esc(e.text || '')}${e.ref ? ` <small>(${esc(e.ref)})</small>` : ''}${e.ok ? ' ✓' : ''}</li>`).join('');
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>بطاقة تحضير · ${esc(p.title)}</title>
      <style>:root{--t0:.72rem;--t1:.8rem;--t2:.88rem;--t3:1rem;--t4:1.25rem;--t5:1.6rem;--t6:2.1rem}body{font-family:"Noto Naskh Arabic","Readex Pro",Tahoma,sans-serif;max-width:800px;margin:1.5rem auto;color:#123;padding:0 1rem;line-height:1.7}
      h1{font-family:"Markazi Text",Amiri,serif;font-size:1.6rem;text-align:center;margin:.2rem 0}.meta{text-align:center;color:#555;margin-bottom:1rem}
      table{width:100%;border-collapse:collapse;font-size:.95rem}td,th{border:1px solid #bbb;padding:.45rem .6rem;text-align:start;vertical-align:top}
      th{background:#F3EEE2;width:22%}ul{margin:.2rem 0;padding-inline-start:1.2rem}@media print{body{margin:0}}</style></head><body>
      <h1>بطاقة تحضير: ${esc(p.title)}</h1>
      <div class="meta">${esc(modName(p.module))}${lesson ? ' · من مقرّر: ' + esc(lesson.title) : ''} · ${esc(p.by_name || '')} · ${esc(M.dt(p.date) || '')}${p.audience ? ' · ' + esc(p.audience) : ''}${p.duration ? ' · ' + esc(p.duration) : ''}</div>
      <table>${row('الهدف المعرفي', p.goals_k)}${row('الهدف الوجداني', p.goals_w)}${row('الهدف السلوكي', p.goals_b)}${row('المدخل', p.hook)}
      ${row('تحرير المفهوم', p.concept)}${row('المحاور', p.points)}${ev ? `<tr><th>الأدلّة والنصوص</th><td><ul>${ev}</ul></td></tr>` : ''}
      ${row('التطبيق العملي', p.apply)}${row('التقويم', p.assess)}${row('المراجع', p.refs)}</table>
      <p><small>الآيات بعدّ مصحف المدينة. ✓ = دليلٌ تحقّق منه المربّي في مصدره.</small></p></body></html>`;
  }

  // للاختبار والصيانة
  M.lib = { AI_SOON, soonBlock, norm, stem, search, snippet, parseDraft, draftEvidence, renderAnswer, ASK_SYSTEM, PREP_SYSTEM, WEB_RULES, TASKS, gist, systemFor, userMsg, SHAPE, TAFASIR, tafsir, TKEY,
    askAI, aiWeb, aiOn, answerCard, wireAnswer, waitHtml, plainAnswer, verifyModal, ayahModal, research: (el) => { askQ = ''; lastTx = null; textsPane(el, true); }, AI_MODES, LEVELS };
})();
