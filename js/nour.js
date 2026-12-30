/* مُرتقى — مركز النور التربوي
   نشاط محفّز في العطل (أيّام قليلة في القصيرة، وشهر إلى أربعين يومًا في الصيف)، ومحطّة عبور إلى الأفواج التربويّة:
   - متربّوه من الأفواج، أو من الحلقات القرآنيّة، أو من خارج نشاطنا. ويُنتقى منهم الجادّون فيُضمّون إلى منهل.
   - اليوم ساعتان إلى أربع، صباحًا أو مساءً: القرآن، ثمّ الترفيه، ثمّ الموادّ، ثمّ الانصراف. ولكلّ فقرة صاحبها.
   - لكلّ مركز موادّه. والموادّ الستّ والعشرون هنا مقترحة، وما لم يُقدَّم في يومه يبقى أوّل القائمة.
   - لكلّ يوم عمل واحد يُسأل عنه غدًا، وصورة المتربّي سلوك يُرى لا علامة تُعطى. */
(() => {
  const M = Murtaqa;
  const { esc, $, $$, today, icon, toast, modal, field, area, vals } = M;
  const S = (v, max = 600) => (v == null || String(v).trim() === '' ? null : String(v).trim().slice(0, max));
  const empty = (t, s, x = '') => `<div class="empty"><b>${esc(t)}</b>${esc(s || '')}${x}</div>`;
  const cnt = (n) => M.countAr(n, 'يوم واحد', 'يومان', 'أيّام', 'يومًا');
  const cntT = (n) => M.countAr(n, 'مادّة واحدة', 'مادّتان', 'موادّ', 'مادّة');

  /* ===================== المنهج ===================== */
  const VISION = 'صناعة جيل قرآنيّ ربّانيّ، راسخ الإيمان، واضح الهويّة، عميق الوعي، مستقيم السلوك، فاعل في مجتمعه، وحامل لرسالة الإصلاح.';
  const MISSION = 'توفير بيئة تربويّة آمنة ومحفّزة تسهم في بناء الناشئة إيمانيًّا ومعرفيًّا وسلوكيًّا، من خلال الاستهداء بالقرآن الكريم والسنّة النبويّة، والاقتداء بالنماذج المشرقة، وتعزيز الوعي بقضايا الأمّة وتاريخها، بما يؤهّلهم ليكونوا صالحين في أنفسهم، مصلحين في مجتمعاتهم.';
  const GOALS = [
    ['تعظيم الله وبناء العبوديّة', 'معرفة الله ومحبّته وخوفه ورجاؤه، حتّى تصير العبادات معاني حيّة تحكم الحياة.'],
    ['بناء الشخصيّة التعبّديّة', 'مركزيّة الصلاة وشأن الجماعة، والمحافظة على الأذكار، والارتباط بالمسجد.'],
    ['ترسيخ القيم الأسريّة والأخلاقيّة', 'حقّ الوالدين، والرحمة والاحترام والصدق والأمانة، وتحمّل المسؤوليّة.'],
    ['بناء الهويّة الإسلاميّة والوعي الحضاريّ', 'الاعتزاز بالإسلام والانتماء للأمّة، والوعي بتاريخها وما يواجهها.'],
    ['إعداد الشخصيّة الرساليّة', 'من صلاح الفرد إلى شابّ يحمل همّ الإصلاح والخدمة والعطاء.']];
  const MEANS = { live: ['المعايشة', 'وقت غير رسميّ مع المتربّين: طعام أو طريق أو سؤال عن الحال'], quran: ['حلقة القرآن', 'تلاوة ومراجعة وتحسين أداء، ولو ربع ساعة'],
    iman: ['مجلس إيمانيّ', 'تذكير وذكر ودعاء، قصير وصادق'], sport: ['رياضة وترفيه', 'نشاط بدنيّ هادف يفرّغ الطاقة ويقوّي التعاون'],
    team: ['مشروع جماعيّ', 'عمل يخطّطون له وينفّذونه معًا، وله أثر يُرى'], guest: ['استضافة', 'عالم أو داعية أو مربٍّ أو صاحب تجربة'] };
  // r: رتبة الموضوع في محوره حين تضيق اللقاءات (اقتراح، ويُغيَّر عند بناء الخطّة)
  const AXES = [
    { k: 'q', t: 'الاستهداء بالقرآن', idea: 'من التلاوة إلى الفهم والتدبّر والاستهداء، ثمّ بناء السلوك على هدايات الآيات. والعناية بالهداية العمليّة لا بتفاصيل القصص.',
      path: ['تلاوة', 'فهم', 'تدبّر', 'استهداء', 'تطبيق'], out: ['تعظيم القرآن', 'ربط الآيات بالواقع', 'بناء السلوك', 'صفاء القلب', 'وضوح الوجهة'], topics: [
      { k: 'q1', r: 1, t: 'وصايا لقمان لابنه', ref: 'سورة لقمان: 12 إلى 19', v: 'ترسيخ التوحيد وبرّ الوالدين', idea: 'نموذج قرآنيّ في تربية الابن: يبدأ بالتوحيد، ثمّ برّ الوالدين ومراقبة الله، فالصلاة والأمر بالمعروف والصبر، ثمّ حسن الخلق والتواضع.',
        q: ['لماذا بدأ لقمان بالتوحيد قبل الأخلاق؟', 'أيّ وصيّة منها يصعب عليك اليوم؟ وما الذي يصعّبها؟', 'لو كنت توصي أخاك الأصغر بوصيّة واحدة، فما هي؟'], act: 'اختر وصيّة واحدة، واعمل بها في البيت من اليوم.' },
      { k: 'q2', r: 3, t: 'قصّة ابني آدم', ref: 'سورة المائدة: 27 إلى 31', v: 'سلامة الصدر من الحسد', idea: 'كيف بدأت الجريمة بحسد لم يُعالَج، وكيف منع خوفُ الله الأخَ المؤمن من الانجرار إلى الظلم.',
        q: ['متى يتحوّل الشعور بالغيرة إلى أذى؟', 'ما الذي منع الأخ المؤمن أن يبسط يده؟', 'ماذا تفعل إذا وجدت في نفسك ضيقًا من نجاح غيرك؟'], act: 'ادعُ بالبركة لشخص تغار منه، وأثنِ عليه بخير أمامه أو أمام غيره.' },
      { k: 'q3', r: 5, t: 'أصحاب السبت', ref: 'سورة الأعراف: 163 إلى 166', v: 'الصدق مع أمر الله وتحمّل المسؤوليّة', idea: 'قوم لم يرفضوا الأمر صراحة، وإنّما احتالوا عليه. وفيها شأن من ينهى عن المنكر، وخطر السكوت.',
        q: ['ما الفرق بين المخالفة والتحايل؟ وأيّهما أخفى؟', 'هات مثالًا لحيلة نبرّر بها تقصيرًا في الدراسة أو الصلاة.', 'كيف تنصح صديقك دون أن تفضحه؟'], act: 'اترك عذرًا واحدًا تعوّدت أن تبرّر به تقصيرك.' },
      { k: 'q4', r: 4, t: 'أصحاب الأخدود', ref: 'سورة البروج: 4 إلى 10', v: 'الثبات على الحقّ', idea: 'مؤمنون ثبتوا على دينهم تحت الأذى. والفوز في السورة لمن ثبت، لا لمن نجا في الدنيا وحدها.',
        q: ['من الفائز في القصّة؟ ولماذا؟', 'ما صور الضغط التي يتعرّض لها شابّ متديّن اليوم؟', 'ما الذي يعينك على الثبات إذا سخر منك أصحابك؟'], act: 'اثبت على أمر صالح واحد كنت تتركه حياءً من الناس.' },
      { k: 'q5', r: 2, t: 'أصحاب الكهف', ref: 'سورة الكهف: 9 إلى 26', v: 'فقه الفتنة والصحبة الصالحة', idea: 'فتية آمنوا بربّهم في بيئة غلب عليها الشرك، فاعتزلوا ما يفسد دينهم، ولجؤوا إلى الله واجتمعوا على الحقّ.',
        q: ['ماذا طلب الفتية من الله قبل أن يدخلوا الكهف؟', 'ما «الكهف» الذي تحتاجه أنت: صحبة، أم وقت، أم ترك تطبيق؟', 'كيف تعرف أنّ صحبتك تعينك ولا تسحبك؟'], act: 'اقرأ سورة الكهف يوم الجمعة، واخرج يومًا واحدًا من مجموعة أو حساب يضرّك.' }] },
    { k: 's', t: 'الاستهداء بالسنّة النبويّة', idea: 'تعظيم السنّة وبناء ارتباط عمليّ بهدي النبيّ ﷺ: لا يكفي حفظ الحديث وفهم لفظه حتّى يصير قيمة وسلوكًا.',
      path: ['حفظ الحديث', 'فهم المعنى', 'ربطه بالواقع', 'محاسبة النفس', 'تطبيق عمليّ'], out: ['ارتباط عمليّ بالسنّة', 'حياء ظاهر', 'سلوك مستقيم', 'لسان عفيف', 'شخصيّة منضبطة'], topics: [
      { k: 's1', r: 2, t: 'المسؤوليّة وضبط السلوك', ref: '«من حسن إسلام المرء تركه ما لا يعنيه» (الموطّأ مرسلًا عن عليّ بن الحسين، والترمذيّ موصولًا عن أبي هريرة)', v: 'ضبط السلوك', idea: 'التركيز على ما ينفع، وحسن إدارة الوقت، والتمييز بين ما يعنيك وما لا يعنيك.',
        q: ['كم من يومك أمس ذهب فيما لا يعنيك؟', 'كيف تفرّق بين النصيحة والتدخّل؟', 'ما الذي ستكسبه لو تركت أمرًا واحدًا لا يعنيك؟'], act: 'انظر في هاتفك كم ساعة استعملته أمس، وأنقصها نصف ساعة كلّ يوم.' },
      { k: 's2', r: 1, t: 'مراقبة الله تعالى', ref: '«احفظ الله يحفظك، احفظ الله تجده تجاهك» (الترمذيّ عن ابن عبّاس)', v: 'استحضار مراقبة الله', idea: 'المؤمن لا يحتاج إلى رقيب بشريّ ليلتزم الحقّ؛ فالله مطّلع عليه في السرّ والعلن.',
        q: ['ما معنى أن «تحفظ الله»؟', 'هل يختلف سلوكك حين تكون وحدك مع هاتفك؟', 'ما العمل الذي بينك وبين الله ولا يعلمه أحد؟'], act: 'اعمل عملًا صالحًا لا يعلم به أحد، ولا تخبرنا به.' },
      { k: 's3', r: 4, t: 'الحياء', ref: '«إذا لم تستحي فاصنع ما شئت» (البخاريّ عن أبي مسعود)', v: 'بناء الحياء', idea: 'الحياء خلق يدفع إلى ترك القبيح، وتشتدّ الحاجة إليه مع كثرة ما يُعرض على الشاشات.',
        q: ['ما الفرق بين الحياء والخجل؟', 'ما الذي تعوّدنا رؤيته حتّى لم نعد نستنكره؟', 'كيف تحفظ حياءك في محادثات الهاتف؟'], act: 'احذف صورة أو حسابًا أو مجموعة تستحي أن يراها والداك.' },
      { k: 's4', r: 3, t: 'الاستقامة', ref: '«قل آمنت بالله فاستقم» (مسلم عن سفيان بن عبد الله الثقفيّ)', v: 'الثبات على الطاعة', idea: 'النجاح في الاستمرار لا في الحماس المؤقّت، وأحبّ الأعمال إلى الله أدومها وإن قلّ.',
        q: ['لماذا نبدأ بحماس ثمّ ننقطع؟', 'ما أصغر عبادة تستطيع أن تثبت عليها شهرًا؟', 'ماذا تفعل إذا انقطعت: تترك أم تعود؟'], act: 'اختر عملًا صغيرًا لا يزيد على خمس دقائق، وداوم عليه حتّى نهاية المركز.' },
      { k: 's5', r: 5, t: 'تعظيم الحرمات', ref: '«إنّ الله فرض فرائض فلا تضيّعوها، وحدّ حدودًا فلا تعتدوها» (ابن عبد البرّ في «جامع بيان العلم» عن أبي ثعلبة الخشنيّ مرفوعًا، والبيهقيّ من قوله)', v: 'تعظيم حدود الله', idea: 'احترام أوامر الله ونواهيه، فالدين التزام لا أهواء شخصيّة.',
        q: ['ما الفرق بين من يترك الحرام خوفًا من الناس ومن يتركه تعظيمًا لله؟', 'هات أمرًا يستهين به الشباب وهو عظيم.', 'كيف تجيب من يقول: «الدين في القلب»؟'], act: 'راجع فريضة واحدة تقصّر فيها، واضبط لها وقتًا ثابتًا.' }] },
    { k: 'p', t: 'القدوات', idea: 'نماذج الأنبياء في الدعوة والإصلاح: نستلهم منها الصبر والتسليم والشجاعة والرحمة، لا مجرّد معرفة الأحداث.',
      path: ['فهم القصّة', 'استخراج العبرة', 'ربطها بالواقع', 'التخلّق بالقيمة', 'التطبيق في الحياة'], out: ['شخصيّة رحيمة ثابتة', 'نفس مضحّية', 'قلب متوكّل', 'نموذج قدوة عمليّ'], topics: [
      { k: 'p1', r: 2, t: 'نوح عليه السلام: الصبر والثبات', ref: 'سورة نوح كاملة، وسورة هود: 25 إلى 49', v: 'الصبر', idea: 'دعا قومه ليلًا ونهارًا، سرًّا وجهرًا، وقلّ المستجيبون ولم يفتر. وقيمة العمل عند الله بصدق الثبات وأداء الأمانة، لا بالأرقام.',
        q: ['كيف نوّع نوح عليه السلام أساليبه؟', 'متى تركت أمرًا حسنًا لأنّ نتيجته تأخّرت؟', 'ما الذي يستحقّ أن تصبر عليه سنة؟'], act: 'عُد إلى عمل حسن تركته لأنّ نتيجته تأخّرت.' },
      { k: 'p2', r: 1, t: 'إبراهيم عليه السلام: التسليم والتضحية', ref: 'سورة الأنبياء: 51 إلى 70، وسورة الصافّات: 99 إلى 111', v: 'التسليم', idea: 'واجه أباه وقومه بالحجّة، وثبت حين أُلقي في النار، وقدّم أمر الله على أحبّ الناس إليه.',
        q: ['كيف حاور إبراهيم عليه السلام قومه؟', 'ما الشيء الذي يصعب عليك تركه لله؟', 'كيف تجمع بين الثبات على الحقّ والأدب مع الوالدين؟'], act: 'قدّم أمرًا يحبّه الله على شيء تحبّه، مرّة واحدة على الأقلّ.' },
      { k: 'p3', r: 3, t: 'موسى عليه السلام: الشجاعة والإصلاح', ref: 'سورة طه: 24 إلى 44، وسورة القصص: 3 إلى 33', v: 'الشجاعة', idea: 'نشأ في بيئة الطغيان ثمّ أُرسل إلى فرعون، فمضى مستعينًا بالله وبأخيه، وأُمر أن يقول قولًا ليّنًا.',
        q: ['بماذا دعا موسى عليه السلام قبل أن يذهب؟', 'لماذا طلب أن يكون أخوه معه؟', 'هل الشجاعة أن تصرخ أم أن تقول الحقّ بأدب؟'], act: 'قل كلمة حقّ بأدب في موقف كنت تسكت فيه.' },
      { k: 'p4', r: 4, t: 'عيسى عليه السلام: الرحمة والإخلاص', ref: 'سورة مريم: 30 إلى 34، وسورة المائدة: 110 إلى 118', v: 'الرحمة والإخلاص', idea: 'دعا إلى عبادة الله وحده بالرحمة والبرّ، ولم يكن جبّارًا. والتأثير في الناس لا يقوم على الغلظة.',
        q: ['بماذا وصف عيسى عليه السلام نفسه في المهد؟', 'من الذي يحتاج منك إلى رفق هذا الأسبوع؟', 'كيف تنصح دون قسوة؟'], act: 'ارفق بشخص تعوّدت أن تقسو عليه في البيت أو المدرسة.' }] },
    { k: 'm', t: 'ميادين العزّ', idea: 'قراءة تربويّة لمحطّات من تاريخ الأمّة: نربط الحدث بالمعنى، ونستنبط السنن، فلا نقف عند سرد الوقائع.',
      path: ['فهم الحدث', 'تحديد الدرس', 'ربطه بالواقع', 'تنزيله على النفس', 'صناعة الموقف'], out: ['العزّة', 'الثبات', 'الوحدة', 'الصبر', 'التضحية', 'الوعي بالتاريخ'], topics: [
      { k: 'm1', r: 6, t: 'حروب الردّة: الثبات على المبادئ', ref: 'البداية والنهاية لابن كثير، خلافة أبي بكر', v: 'الثبات', idea: 'أوّل اختبار كبير للأمّة بعد وفاة النبيّ ﷺ: ثبت أبو بكر رضي الله عنه على أنّ الزكاة لا تُفصل عن الصلاة.',
        q: ['لماذا لم يقبل أبو بكر رضي الله عنه التنازل عن الزكاة؟', 'ما المبدأ الذي لا تتنازل عنه ولو خالفك الناس؟', 'كيف نثبت دون أن نظلم؟'], act: 'اكتب مبدأً واحدًا لا تتنازل عنه، واعمل بمقتضاه في موقف واحد.' },
      { k: 'm2', r: 3, t: 'اليرموك: الإيمان والوحدة', ref: 'البداية والنهاية لابن كثير، وقعة اليرموك', v: 'الوحدة', idea: 'جيش أقلّ عددًا وعُدّة اجتمع على قيادة واحدة وتنظيم محكم، وبرز فيها خالد بن الوليد رضي الله عنه.',
        q: ['ما أثر وحدة الصفّ في النتيجة؟', 'متى فشل عمل جماعيّ لك؟ ولماذا؟', 'كيف تقدّم مصلحة الفريق على رأيك؟'], act: 'أصلح خلافًا صغيرًا، أو اعمل مع من لا تحبّ العمل معه.' },
      { k: 'm3', r: 5, t: 'القادسيّة: الإرادة', ref: 'البداية والنهاية لابن كثير، وقعة القادسيّة', v: 'العزّة', idea: 'من المعارك الفاصلة التي فتحت العراق. ومن رجالها سعد بن أبي وقّاص والقعقاع بن عمرو رضي الله عنهما.',
        q: ['ماذا قال رسل المسلمين لرستم عن غايتهم؟', 'ما الفرق بين العزّة والكِبر؟', 'ما الذي تريد أن تُعرف به بعد عشر سنين؟'], act: 'ضع هدفًا واحدًا لهذا الشهر، واكتب أوّل خطوة فيه وابدأها.' },
      { k: 'm4', r: 1, t: 'فتح بيت المقدس: العدل عند التمكين', ref: 'البداية والنهاية لابن كثير، فتح بيت المقدس على يدي عمر', v: 'العدل والتواضع', idea: 'دخلها المسلمون صلحًا في عهد عمر رضي الله عنه، وأُعطي أهلها الأمان. فالقوّة الحقّة تظهر في العدل بعد النصر.',
        q: ['كيف يتصرّف الإنسان عادةً حين يغلب خصمه؟', 'متى كانت لك سلطة على غيرك، فكيف استعملتها؟', 'ما معنى أن تتواضع وأنت الأقوى؟'], act: 'اعدل مع أخ أصغر منك، أو تنازل عن حقّ لك وأنت قادر على أخذه.' },
      { k: 'm5', r: 7, t: 'نهاوند: التخطيط والصبر', ref: 'البداية والنهاية لابن كثير، وقعة نهاوند', v: 'الصبر وحسن التدبير', idea: 'سمّيت «فتح الفتوح». وفيها الشورى وحسن التخطيط والصبر حتّى يأتي الوقت المناسب.',
        q: ['ما الفرق بين الشجاعة والتهوّر؟', 'من تستشير قبل قرار مهمّ؟', 'ما العمل الذي أفسدته العجلة؟'], act: 'خطّط لعمل أسبوعك كتابةً، واستشر فيه من تثق به.' },
      { k: 'm6', r: 2, t: 'حطّين: تحرير الإرادة قبل الأرض', ref: 'البداية والنهاية لابن كثير، وقعة حطّين', v: 'الإعداد والصبر', idea: 'سبقها إعداد طويل وجمع للكلمة حتّى جاء النصر على يد صلاح الدين. فالتغيير يبدأ من النفوس.',
        q: ['ماذا أعدّ صلاح الدين قبل حطّين؟', 'ما الذي ينبغي أن يتغيّر فينا قبل أن نطلب تغيير الواقع؟', 'ما العادة التي تأسر إرادتك؟'], act: 'اترك عادة تأسر إرادتك ثلاثة أيّام متتابعة.' },
      { k: 'm7', r: 4, t: 'عين جالوت: كسر الهزيمة النفسيّة', ref: 'البداية والنهاية لابن كثير، وقعة عين جالوت', v: 'اليقين والأمل', idea: 'ظنّ الناس أنّ المغول لا يُغلبون بعد سقوط بغداد، فكسر قطز ومن معه هذا الوهم وأوقفوا زحفهم.',
        q: ['كيف تُهزم أمّة قبل أن تقاتل؟', 'ما الأمر الذي أقنعت نفسك أنّك لا تقدر عليه؟', 'من الذي يرفع همّتك حين تضعف؟'], act: 'ابدأ أمرًا كنت تقول عنه «لا أستطيع»، ولو بخطوة.' }] },
    { k: 'a', t: 'المعارف المقدسيّة', idea: 'وعي راسخ بالمسجد الأقصى مكانةً وتاريخًا وواجبًا، على ضوء كتاب «دليل المسرى»، مع الصور والخرائط والحوار.',
      path: ['معرفة', 'ارتباط', 'وعي', 'دعاء', 'نصرة عمليّة'], out: ['محبّة صادقة للأقصى', 'وعي مقدسيّ', 'انتماء للأمّة', 'استعداد للخدمة بالعلم والعمل'], topics: [
      { k: 'a1', r: 1, t: 'المسجد الأقصى والبركة حوله', ref: 'سورة الإسراء: 1، وكتاب «دليل المسرى»', v: 'الارتباط العقديّ', idea: 'مكانته في القرآن والسنّة، وأنّ البركة تشمل ما حوله، والارتباط به ارتباط دين وعبادة قبل أن يكون تاريخًا أو سياسة.',
        q: ['لماذا كان الإسراء إلى المسجد الأقصى قبل المعراج؟', 'ما الذي يربطك أنت بالأقصى؟', 'كيف تشرح مكانته لطفل في ثلاث جمل؟'], act: 'احفظ الآية الأولى من سورة الإسراء، واشرحها لأحد في بيتك.' },
      { k: 'a2', r: 4, t: 'تاريخ المسجد الأقصى', ref: 'كتاب «دليل المسرى»', v: 'الوعي التاريخيّ', idea: 'المحطّات الكبرى: من ارتبط به من الأنبياء، ثمّ الفتح العمريّ، وتحرير صلاح الدين، إلى الزمن المعاصر.',
        q: ['ما المحطّة التي أثّرت فيك أكثر؟', 'ما الذي تكرّر قبل كلّ ضعف وقبل كلّ عودة؟', 'لماذا يهمّنا أن نعرف تاريخه؟'], act: 'ارسم خطًّا زمنيًّا من خمس محطّات، وعلّقه في غرفتك.' },
      { k: 'a3', r: 2, t: 'معالم المسجد الأقصى', ref: 'كتاب «دليل المسرى»، وخريطة المسجد', v: 'المعرفة الصحيحة', idea: 'المسجد الأقصى هو كلّ ما داخل السور، لا قبّة الصخرة وحدها ولا الجامع القبليّ وحده. ومن معالمه المصلّى المروانيّ وأبوابه وساحاته.',
        q: ['ما الذي يظنّه أكثر الناس حين يُقال «المسجد الأقصى»؟', 'لماذا يضرّ هذا الخطأ؟', 'أشر على الخريطة إلى خمسة معالم.'], act: 'صحّح المعلومة لثلاثة أشخاص بصورة أو خريطة.' },
      { k: 'a4', r: 5, t: 'الاعتداءات على المسجد وثبات أهله', ref: 'كتاب «دليل المسرى»', v: 'استحضار قضيّة الأمّة', idea: 'صور الاعتداء من اقتحام وتهويد وحفريّات، وصمود أهل القدس والمرابطين فيه.',
        q: ['كيف نتحقّق من الخبر قبل أن ننقله؟', 'ماذا تتعلّم من ثبات المرابطين؟', 'ما الفرق بين المتابعة النافعة والمتابعة التي تُحبط؟'], act: 'خصّص لأهل القدس دعاءً بعد صلاة كلّ يوم.' },
      { k: 'a5', r: 3, t: 'كيف ننصر المسجد الأقصى؟', ref: 'سورة محمّد: 7، وكتاب «دليل المسرى»', v: 'واجب النصرة', idea: 'النصرة ليست شعارًا: علم صحيح، ودعاء، ونشر للوعي، ودعم مشروع، وبناء إنسان قويّ في إيمانه وعلمه وخلقه.',
        q: ['ما الذي تستطيعه أنت من مكانك؟', 'لماذا يبدأ النصر من إصلاح النفس؟', 'ما المشروع الصغير الذي نقدر أن ننجزه معًا؟'], act: 'اتّفقوا على مشروع تعريفيّ صغير، ولكلّ واحد فيه مهمّة.' }] }];
  const TOPIC = {}, AX = {};
  for (const a of AXES) { AX[a.k] = a; for (const t of a.topics) TOPIC[t.k] = { ...t, ax: a }; }
  const ALL = Object.keys(TOPIC);
  /* صورة المتربّي: ثماني صفات، ولكلّ منها ما يُرى من السلوك. لا يُحكم على ما في القلب */
  const PORT = [['god', 'معظّم لله تعالى', 'يترك الخطأ إذا ذُكّر بحقّ الله، ولا يستخفّ بأمر دينه'], ['quran', 'مرتبط بالقرآن والسنّة', 'له ورد يحافظ عليه، ويستشهد بما حفظ في موضعه'],
    ['pray', 'محافظ على الصلاة والجماعة', 'يقوم إلى الصلاة عند الأذان دون أن يُنادى'], ['family', 'بارّ بوالديه', 'يشهد له أهله بحسن المعاملة، ويُسأل وليّه عنها'],
    ['tongue', 'عفيف اللسان', 'لا يسبّ ولا يسخر، ولو غضب في اللعب'], ['identity', 'معتزّ بهويّته', 'لا يستحي من شعائر دينه، ويفهم لماذا يعمل بها'],
    ['aware', 'واعٍ بقضايا أمّته', 'يسأل ويتحقّق من الخبر، ويفرّق بين العلم والإشاعة'], ['giver', 'إيجابيّ صاحب رسالة', 'يبادر إلى الخدمة، ويتمّ ما كُلّف به']];
  const LEVEL = { care: 'يحتاج عناية', grow: 'ينمو', clear: 'ظاهر' }, RANK = { care: 1, grow: 2, clear: 3 };
  const HERE = (s) => s === 'حاضر' || s === 'متأخر';

  /* ===================== الحساب ===================== */
  const may = (c) => !!c && !M.readOnly() && M.okClub(c.club_id);
  const centers = async () => (await M.rowsOf('centers')).filter(c => M.seesAll() || M.okClub(c.club_id)).sort((a, b) => String(b.start || '').localeCompare(String(a.start || '')));
  const meetsOf = async (id) => (await M.rowsOf('nour_meets')).filter(m => m.center_id === id).sort((a, b) => a.date.localeCompare(b.date));
  const campersOf = async (id) => (await M.rowsOf('campers')).filter(x => x.center_id === id).sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar'));
  // المركز الجاري، ثمّ أقرب مركز آتٍ، ثمّ آخر ما كان
  const current = (l) => { const t = today(); return l.find(c => c.id === sessionStorage.getItem('nour_c')) || l.find(c => c.start && c.start <= t && (!c.end || c.end >= t)) || l.filter(c => c.start > t).pop() || l[0]; };
  const plusDay = (d, n = 1) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  /* نظام الأيّام: لكلّ يوم من الأسبوع نوعه، وقد يكون يومًا بعد يوم، وقد يخالف يومٌ بعينه نظامَه (c.ex).
     sys = { alt, w: { 0..6: نوع } }، وما لا نوع له راحة. وبلا نظام: كلّ الأيّام عمل. والمركز في العطل عادةً، فلا تُسقط منه العطل */
  const KIND = { work: 'عمل', act: 'نشاط', host: 'استضافة', rest: 'راحة' }, SAT = [6, 0, 1, 2, 3, 4, 5];
  const dow = (d) => new Date(d + 'T12:00:00Z').getUTCDay(), gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  function baseKind(c, d) {
    const w = c.sys?.w; if (!w) return 'work'; const k = w[dow(d)] || 'rest'; if (k === 'rest' || !c.sys.alt || !c.start || d < c.start) return k;
    // يوم بعد يوم: تُعدّ أيّام العمل وحدها، فلا تُفسد الجمعةُ التناوب
    const n = gap(c.start, d), on = (x) => w[x] && w[x] !== 'rest', a = dow(c.start); let k2 = Math.floor(n / 7) * SAT.filter(on).length; for (let i = 0; i < n % 7; i++) if (on((a + i) % 7)) k2++;
    return k2 % 2 ? 'rest' : k;
  }
  const kindOf = (c, d) => c.ex?.[d]?.k || baseKind(c, d);
  const dayT = (c, d) => { const x = c.ex?.[d] || {}, k = kindOf(c, d); return { k, t: k === 'rest' ? KIND.rest : [KIND[k], x.t].filter(Boolean).join(': '), at: x.at || c.time || '' }; };
  // الأيّام الباقية من اليوم إلى نهاية المركز، دون الراحة وما سُجّل. null: لا تُعرف نهايته
  function daysLeft(c, meets = [], from = null) {
    if (!c.end) return null;
    const had = new Set(meets.map(m => m.date)), out = []; let d = from || (c.start && c.start > today() ? c.start : today());
    for (let i = 0; d <= c.end && i < 500; i++, d = plusDay(d)) if (!had.has(d) && kindOf(c, d) !== 'rest') out.push(d);
    return out;
  }
  const workLeft = (c, meets) => daysLeft(c, meets)?.filter(d => kindOf(c, d) === 'work') || null;
  const nextDay = (c, meets) => daysLeft(c, meets)?.[0] || null;
  const total = (c, meets = []) => c.start && c.end ? daysLeft(c, meets, c.start).length + meets.length : null;
  const isShort = (c) => !!c.start && !!c.end && gap(c.start, c.end) < 7;   // مركز العطلة القصيرة: يومان إلى أربعة
  // «السبت إلى الأربعاء»، أو «السبت والاثنين»
  const spanT = (l) => { const p = l.map(x => SAT.indexOf(x)), run = l.length > 2 && p.every((x, i) => !i || x === p[i - 1] + 1); return run ? `${M.WEEK[l[0]]} إلى ${M.WEEK[l[l.length - 1]]}` : l.map(x => M.WEEK[x]).join(' و'); };
  function sysT(c) {
    const w = c.sys?.w; if (!w) return 'كلّ يوم'; const of = (k) => SAT.filter(x => (w[x] || 'rest') === k), all = of('work').length === 7;
    if (all) return c.sys.alt ? 'يوم بعد يوم' : 'كلّ يوم';
    return [c.sys.alt ? 'يوم بعد يوم' : '', ...Object.keys(KIND).filter(k => !(c.sys.alt && k === 'work') && of(k).length).map(k => `${KIND[k]}: ${spanT(of(k))}`)].filter(Boolean).join(' · ');
  }
  // ما يُقترح لعدد من الموادّ: واحدة من كلّ محور بالتناوب، والأهمّ في محوره أوّلًا
  const BEST = (() => { const q = AXES.map(a => [...a.topics].sort((x, y) => x.r - y.r).map(t => t.k)), out = []; while (q.some(l => l.length)) for (const l of q) if (l.length) out.push(l.shift()); return out; })();
  const pick = (n, done = new Set()) => BEST.filter(k => !done.has(k)).slice(0, n);
  // mix: التنقّل بين المحاور. وإلا فمحور بعد محور. وموادّ المركز الخاصّة محور برأسها
  function order(keys, mix) {
    const g = [...AXES.map(a => a.topics.map(t => t.k).filter(k => keys.includes(k))), keys.filter(own)]; if (!mix) return g.flat();
    const out = []; while (g.some(l => l.length)) for (const l of g) if (l.length) out.push(l.shift()); return out;
  }
  // موادّ المركز من عند أهله تُحفظ بعنوانها: «x:العنوان»
  const own = (k) => typeof k === 'string' && k.startsWith('x:');
  const T = (k) => TOPIC[k] || (own(k) ? { k, t: k.slice(2), ax: { t: 'من موادّ المركز' }, own: 1 } : null);
  const topicsIn = (m) => [m.topic, m.topic2].filter(k => T(k)), doneOf = (meets) => new Set(meets.flatMap(topicsIn));
  const topicName = (m) => [m.kind ? [KIND[m.kind], m.what].filter(Boolean).join(': ') : '', topicsIn(m).map(k => T(k).t).join('، و')].filter(Boolean).join('. ') || 'بلا مادّة';
  const before = (meets, m) => meets.filter(x => x.date < m.date).pop() || null;
  const att = (m) => { const r = Object.values(m.rows || {}).filter(x => x.state); return [r.filter(x => HERE(x.state)).length, r.length]; };
  const wday = (d) => `${M.dayOf(d)} ${M.dt(d)}`;

  /* من أين جاء؟ ثلاثة أصناف، ومن ليس في فوج هو المقصود بالعبور */
  const SRC = { group: 'من فوج تربويّ', circle: 'من حلقة قرآنيّة', out: 'من خارج نشاطنا' };
  const srcOf = (p) => p.member_id && !p.joined ? 'group' : p.src === SRC.group ? 'group' : p.student_id || p.src === SRC.circle ? 'circle' : 'out';
  /* ما ظهر منه في أيّام المركز: قرائن للمربّي لا حكم. ولا يُنظر فيها قبل يومين */
  function signs(p, meets) {
    const r = meets.map((m, i) => ({ m, x: m.rows?.[p.id], task: before(meets, m)?.task })).filter(y => y.x?.state), here = r.filter(y => HERE(y.x.state));
    const hz = here.filter(y => y.m.hifz), did = here.filter(y => y.task), s = { n: r.length, att: here.length, hz: hz.filter(y => y.x.hz).length, hzN: hz.length, did: did.filter(y => y.x.did).length, didN: did.length, star: here.filter(y => y.x.star).length };
    s.on = { att: s.n && s.att / s.n >= .8, hz: s.hzN && s.hz / s.hzN >= .6, did: s.didN && s.did / s.didN >= .6, star: s.star >= Math.max(2, Math.ceil(s.att / 4)) };
    const k = Object.values(s.on).filter(Boolean).length; s.stage = s.n < 2 ? 'few' : k >= 3 ? 'hard' : k === 2 ? 'near' : 'path'; return s;
  }
  const STAGE = { hard: ['رقم صعب', 'gold'], near: ['قريب', 'ok'], path: ['يحتاج وقتًا', 'mut'], few: ['لم يُعرف بعد', 'mut'] };

  /* ===================== أجزاء مشتركة ===================== */
  const chooser = (l, c) => l.length > 1 ? `<div class="field" style="max-width:22rem"><label for="nc">المركز</label><select id="nc">${l.map(x => `<option value="${esc(x.id)}" ${x.id === c.id ? 'selected' : ''}>${esc(x.season)} · ${esc(M.clubName(x.club_id))}</option>`).join('')}</select></div>` : '';
  const wireChooser = (p) => { const s = $('#nc', p); if (s) s.onchange = () => { sessionStorage.setItem('nour_c', s.value); M.render(); }; };
  const tabTo = (k) => { sessionStorage.setItem('tab_nour', k); M.render(); };
  const path = (l) => `<div class="a-status nr-path">${l.map(x => `<span>${esc(x)}</span>`).join('<i aria-hidden="true">‹</i>')}</div>`;
  const cardBody = (t) => `<p class="nr-ref">${esc(t.ref)}</p><p>${esc(t.idea)}</p>
    <h4>أسئلة للحوار</h4><ol>${t.q.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <h4>عمل يخرجون به</h4><p>${esc(t.act)}</p>`;
  const topicCard = (k, mins = 45) => { const t = TOPIC[k], p = (x) => M.countAr(Math.max(5, Math.round(mins * x / 5) * 5), 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة'); modal({ title: t.t, body: `<div class="nr-card"><p class="muted" style="margin-top:0">${esc(t.ax.t)} · ${esc(t.v)}</p>${cardBody(t)}
      <details class="opt"><summary>كيف أدير المادّة في ${mins} دقيقة؟</summary><div><ol><li>${p(.1)}: من عمل بما اتّفقنا عليه؟ دون إحراج لمن لم يعمل.</li><li>${p(.22)}: النصّ أو القصّة، تُقرأ وتُحكى باختصار.</li>
        <li>${p(.46)}: الأسئلة الثلاثة. هم يتكلّمون أكثر منك.</li><li>${p(.22)}: الاتّفاق على العمل، ودعاء الختام.</li></ol></div></details>
      <p class="muted" style="font-size:var(--t1);margin-bottom:0">راجع النصّ في مصدره قبل إلقاء المادّة.</p></div>`,
    actions: M.allowedViews().includes('prep') ? [{ label: 'حضّر هذه المادّة', run: () => { M.go('prep', 'new:nour-' + k); } }] : [] }); };
  // تحضير مادّة من المقترح في بطاقة التحضير المعتادة
  M.hooks.nourLesson = (id) => { const t = TOPIC[String(id).replace(/^nour-/, '')]; return t ? { module: 'nour', title: t.t, goals: [t.idea, t.v, t.act].join('\n'), outline: t.q.join('\n'), refs: t.ref, activities: t.act } : null; };
  const noCenter = (pane) => { pane.innerHTML = empty('لا مركز بعد', 'أضف المركز بعطلته وتاريخي بدايته ونهايته، ثمّ تُبنى موادّه وبرنامج يومه.', M.addBtn('center', '')); };

  /* برنامج اليوم: القرآن، ثمّ الترفيه، ثمّ الموادّ، ثمّ الانصراف. من ساعتين إلى أربع، صباحًا أو مساءً على حسب المركز.
     الدقائق هي الأصل، والساعات تُحسب من وقت البداية، فلا تُكتب كلّ ساعة بيد */
  const DUR = { 120: 'ساعتان', 150: 'ساعتان ونصف', 180: '3 ساعات', 210: '3 ساعات ونصف', 240: '4 ساعات' }, MAT = 'مشرف مادّة';
  const SPLIT = { 120: [45, 30, 0, 40, 5], 150: [50, 40, 0, 50, 10], 180: [55, 45, 15, 50, 15], 210: [65, 50, 20, 60, 15], 240: [70, 60, 20, 75, 15] };
  const dayFor = (d) => [['حفظ القرآن وتسميعه', 'معلّم القرآن'], ['ترفيه ورياضة', 'مسؤول النشاطات'], ['استراحة وإطعام', 'مسؤول الخدمات'], ['الموادّ التربويّة', MAT], ['ختام وانصراف', 'مدير']].map(([t, who], i) => ({ t, who, min: SPLIT[d][i] })).filter(x => x.min);
  const progOf = (c) => c.prog?.length ? c.prog : dayFor(SPLIT[c.dur] ? c.dur : 180), sumMin = (l) => l.reduce((a, x) => a + (Number(x.min) || 0), 0);
  const startMin = (v) => { const m = /^(\d{1,2}):(\d\d)$/.exec(v || ''); return m ? m[1] * 60 + +m[2] : null; }, hm = (n) => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  const timed = (l, at) => { let n = startMin(at); return l.map(x => { const r = { ...x, at: n == null ? '' : hm(n) }; if (n != null) n += Number(x.min) || 0; return r; }); };
  const durT = (n) => DUR[n] || `${Math.floor(n / 60) ? M.countAr(Math.floor(n / 60), 'ساعة', 'ساعتان', 'ساعات', 'ساعة') : ''}${n % 60 ? `${n >= 60 ? ' و' : ''}${n % 60} دقيقة` : ''}`;
  const whenT = (c) => { const n = sumMin(progOf(c)), a = startMin(c.time); return a == null ? durT(n) : `من ${hm(a)} إلى ${hm(a + n)} (${durT(n)})`; };
  // كم مادّة يتّسع لها اليوم؟ المادّة بالحوار لا تقلّ عن 35 دقيقة
  const matMin = (c) => sumMin(progOf(c).filter(x => x.who === MAT)), perDay = (c) => matMin(c) >= 70 ? 2 : 1;
  const ROLES = () => M.entFields('center_staff').find(f => f.k === 'role').opts;
  const roleT = (r) => r === 'مسؤول الخدمات' ? 'مسؤول الخدمات والإطعام' : r;
  const DUTY = { 'مدير': 'يقود المركز، ويوزّع المهامّ، ويراجع اليوم مع فريقه في آخره', 'نائب المدير': 'ينوب عن المدير، ويتابع الحضور والانضباط', 'معلّم القرآن': 'يفتح اليوم بالحفظ والتسميع، ويضبط مقرّر كلّ يوم',
    'مسؤول الخدمات': 'الطعام والماء والنظافة والمكان والسلامة', 'مسؤول النشاطات': 'الرياضة والترفيه والمشاريع الجماعيّة', 'مشرف مادّة': 'يحضّر مادّته ويلقيها بالحوار' };
  function dayForm(c) {
    let rows = progOf(c).map(x => ({ ...x })), at = startMin(c.time) == null ? '' : hm(startMin(c.time)), touched = !!c.prog?.length;
    modal({ title: 'برنامج اليوم', wide: true, body: `<div class="nr-tm"><div data-per></div><div class="field"><label for="nd-at">يبدأ في</label><input id="nd-at" type="time" value="${at}"></div></div><div data-dur></div><div data-rows></div>
        <p class="nr-c" data-sum aria-live="polite"></p><p class="muted" style="font-size:var(--t1);margin:0">إن دخل وقت صلاة في أثناء البرنامج فأضفها فقرة في موضعها.</p>`, onOpen: (b) => {
      const box = $('[data-rows]', b), t0 = $('#nd-at', b), read = () => { rows = $$('.nr-dr', box).map(r => ({ t: $('[data-t]', r).value.trim(), min: Number($('[data-min]', r).value) || 0, who: $('[data-who]', r).value })); };
      const clock = () => { read(); const l = timed(rows, t0.value), n = sumMin(rows), a = startMin(t0.value); $$('.nr-dr', box).forEach((r, i) => { $('[data-at]', r).textContent = l[i].at || '–'; });
        $('[data-sum]', b).innerHTML = `المجموع <b>${durT(n) || '0'}</b>${a == null ? '' : `، والانصراف <b>${hm(a + n)}</b>`}${n > 240 ? '. أكثر من أربع ساعات طويل على المتربّين.' : ''}`; $('[data-sum]', b).classList.toggle('over', n > 240);
        $$('[data-dur] [data-sv]', b).forEach(x => { const on = +x.dataset.sv === n; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); per(); };
      const per = () => { const a = startMin(t0.value); $('[data-per]', b).innerHTML = M.seg('الوقت', [['am', 'صباحًا'], ['pm', 'مساءً']], a == null ? '' : a < 720 ? 'am' : 'pm'); $$('[data-per] [data-sv]', b).forEach(x => x.onclick = () => { t0.value = x.dataset.sv === 'am' ? '08:30' : '16:00'; clock(); }); };
      const draw = () => { box.innerHTML = rows.map((x, i) => `<div class="nr-dr"><b data-at></b><input data-t value="${esc(x.t)}" maxlength="80" placeholder="الفقرة" aria-label="الفقرة"><span class="nr-mn"><input type="number" data-min min="5" max="240" step="5" inputmode="numeric" value="${x.min || ''}" aria-label="الدقائق"> د</span>
          <select data-who aria-label="صاحبها"><option value="">صاحبها</option>${ROLES().map(r => `<option value="${esc(r)}" ${r === x.who ? 'selected' : ''}>${esc(roleT(r))}</option>`).join('')}</select><span class="nr-mv"><button type="button" class="btn-link" data-up="${i}" ${i ? '' : 'disabled'}>قدّم</button><button type="button" class="btn-link" data-rm="${i}">إزالة</button></span></div>`).join('')
          + `<div class="nr-ad"><button type="button" class="btn-2 btn-s" data-more="">${icon('plus')} فقرة أخرى</button><button type="button" class="btn-2 btn-s" data-more="الصلاة">${icon('plus')} الصلاة</button></div>`;
        $$('[data-rm]', box).forEach(x => x.onclick = () => { read(); rows.splice(+x.dataset.rm, 1); touched = true; draw(); });
        $$('[data-up]', box).forEach(x => x.onclick = () => { read(); const i = +x.dataset.up; [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; touched = true; draw(); });
        $$('[data-more]', box).forEach(x => x.onclick = () => { read(); const e = rows[rows.length - 1], n = { t: x.dataset.more, min: 15, who: '' }; e && /انصراف/.test(e.t) ? rows.splice(-1, 0, n) : rows.push(n); touched = true; draw(); });
        $$('input,select', box).forEach(x => x.addEventListener('input', () => { touched = true; clock(); })); clock(); };
      $('[data-dur]', b).innerHTML = M.seg('المدّة', Object.entries(DUR).map(([k, t]) => [k, t]), ''); $('[data-dur] .seg', b).classList.add('wrap');
      $$('[data-dur] [data-sv]', b).forEach(x => x.onclick = async () => { const d = +x.dataset.sv; read();
        // ما ضبطه بيده لا يُمحى: تُوزّع المدّة الجديدة على فقراته هو بنسبها
        if (touched && sumMin(rows)) { const k = d / sumMin(rows); rows.forEach(r => { r.min = Math.max(5, Math.round(r.min * k / 5) * 5); }); const big = rows.reduce((a, r) => r.min > a.min ? r : a); big.min += d - sumMin(rows); } else rows = dayFor(d); draw(); });
      t0.oninput = clock; draw(); b._read = () => { read(); return { rows, at: t0.value }; }; },
      actions: [{ label: 'حفظ البرنامج', run: async (b) => { const v = b._read(), l = v.rows.filter(x => x.t); if (!l.length) throw new Error('اكتب فقرة واحدة على الأقلّ'); const no = l.find(x => !(x.min > 0)); if (no) throw new Error(`كم دقيقة لـ«${no.t}»؟`);
        await saveCenter(c.id, { prog: l, time: v.at || undefined, dur: sumMin(l) }); toast('حُفظ البرنامج'); M.render(); } }] });
  }
  /* يوم واحد يخالف نظامه: راحة طارئة، أو خرجة، أو ضيف، أو ساعة أخرى. وما وافق النظام لا يُكتب */
  async function setDay(c, d, x) { const cur = await M.oneOf('centers', c.id), ex = { ...(cur?.ex || {}) }, v = M.clean({ k: x.k, t: x.t || undefined, at: x.at || undefined });
    if (x.k === baseKind(cur || c, d) && !v.t && !v.at) delete ex[d]; else ex[d] = v; await saveCenter(c.id, { ex }); }
  function oneDay(c, d) {
    const x = c.ex?.[d] || {}; let k = kindOf(c, d);
    modal({ title: wday(d), body: `<div data-k></div><div data-more>${field('ما النشاط؟ أو من الضيف؟', 't', { value: x.t || '', placeholder: 'مثل: خرجة إلى البستان' })}</div><div data-tm>${field('الساعة (إن خالفت المعتاد)', 'at', { type: 'time', value: x.at || '' })}</div>`, onOpen: (b) => {
      const draw = () => { $('[data-k]', b).innerHTML = M.seg('هذا اليوم', Object.entries(KIND), k); $('[data-more]', b).hidden = k === 'work' || k === 'rest'; $('[data-tm]', b).hidden = k === 'rest'; $$('[data-k] [data-sv]', b).forEach(y => y.onclick = () => { k = y.dataset.sv; draw(); }); }; draw(); },
      actions: [{ label: 'حفظ', run: async (b) => { const v = vals(b); await setDay(c, d, { k, t: k === 'act' || k === 'host' ? S(v.t, 120) : '', at: k === 'rest' ? '' : v.at }); toast('حُفظ'); M.render(); } }] });
  }
  /* أيّام الأسبوع: يبدأ من صورة جاهزة، ثمّ يغيّر أيّ يوم */
  const PRE = { all: ['كلّ يوم', 'wwwwwww'], six: ['5 أيّام وفي السادس نشاط', 'wwwwwar'], four: ['4 أيّام', 'wwwwrrr'], three: ['3 أيّام', 'wrwrwrr'], alt: ['يوم بعد يوم', 'wwwwwwr'] }, LET = { w: 'work', a: 'act', r: 'rest' };
  const preset = (p) => ({ alt: p === 'alt' || undefined, w: Object.fromEntries([...PRE[p][1]].map((x, i) => [SAT[i], LET[x]])) });
  function weekForm(c, meets) {
    const sys = c.sys ? { alt: c.sys.alt, w: { ...c.sys.w } } : preset('all');
    modal({ title: 'أيّام المركز في الأسبوع', wide: true, body: `<div data-p></div><p class="muted" style="margin:0 0 .6rem">ثمّ غيّر أيّ يوم على حسب المتاح:</p><div data-w></div><p class="nr-c" data-sum aria-live="polite"></p>`, onOpen: (b) => {
      const draw = () => { const cur = Object.keys(PRE).find(p => { const x = preset(p); return !!x.alt === !!sys.alt && SAT.every(i => x.w[i] === (sys.w[i] || 'rest')); }) || '';
        $('[data-p]', b).innerHTML = M.seg('ابدأ من', Object.entries(PRE).map(([k, x]) => [k, x[0]]), cur); $('[data-p] .seg', b).classList.add('wrap');
        $('[data-w]', b).innerHTML = SAT.map(i => `<div class="nr-wd" data-i="${i}">${M.seg(M.WEEK[i], Object.entries(KIND), sys.w[i] || 'rest')}</div>`).join('');
        $$('[data-p] [data-sv]', b).forEach(x => x.onclick = () => { Object.assign(sys, { alt: undefined }, preset(x.dataset.sv)); draw(); });
        $$('.nr-wd [data-sv]', b).forEach(x => x.onclick = () => { sys.w[x.closest('.nr-wd').dataset.i] = x.dataset.sv; draw(); });
        const y = { ...c, sys }, l = daysLeft(y, meets), n = (k) => l.filter(d => kindOf(y, d) === k).length;
        $('[data-sum]', b).innerHTML = `${sys.alt ? 'يوم بعد يوم، والراحة لا تدخل في التناوب. ' : ''}${!l ? 'اكتب نهاية المركز في بطاقته لنحسب أيّامه.' : `الباقي: <b>${cnt(n('work'))}</b> للعمل${n('act') ? `، و<b>${n('act')}</b> للنشاط` : ''}${n('host') ? `، و<b>${n('host')}</b> للاستضافة` : ''}. تتّسع لـ ${cntT(n('work') * perDay(c))}.`}`; };
      draw(); },
      actions: [{ label: 'حفظ الأيّام', run: async () => { if (!SAT.some(i => sys.w[i] && sys.w[i] !== 'rest')) throw new Error('اختر يومًا واحدًا على الأقلّ لغير الراحة'); await saveCenter(c.id, { sys: M.clean({ alt: sys.alt || undefined, w: sys.w }) }); toast('حُفظت الأيّام'); M.render(); } }] });
  }
  async function saveCenter(id, v) { const cur = await M.oneOf('centers', id); if (!may(cur)) throw new Error('هذا المركز خارج نطاقك'); const doc = { ...cur, ...v }; delete doc.id; await M.docOf('centers', id).set(M.clean(doc)); }

  /* ===================== البرنامج ===================== */
  async function progPane(pane) {
    const l = await centers(); if (!l.length) return noCenter(pane);
    const c = current(l), meets = await meetsOf(c.id), camp = (await campersOf(c.id)).filter(x => x.status !== 'منقطع'), staff = (await M.rowsOf('center_staff')).filter(x => x.center_id === c.id), ed = may(c);
    const done = doneOf(meets), plan = (c.plan || []).filter(k => T(k)), left = plan.filter(k => !done.has(k)), days = workLeft(c, meets), next = nextDay(c, meets), nx = next && !(c.end < today()) ? dayT(c, next) : null, other = nx && nx.k !== 'work', off = !next || next !== today(), over = c.end && c.end < today(), soon = c.start && c.start > today(), all = total(c, meets);
    const missed = c.start && c.end ? daysLeft(c, meets, c.start).filter(d => d < today() && gap(d, today()) < 15).pop() : null;
    const n = T(left[0]), last = meets[meets.length - 1], used = {}, open = meets.find(m => m.date === today());
    meets.forEach(m => (m.means || []).forEach(k => { used[k] = (used[k] || 0) + 1; }));
    const [ph, pt] = meets.reduce((a, m) => { const [h, t] = att(m); return [a[0] + h, a[1] + t]; }, [0, 0]);
    const free = camp.filter(p => srcOf(p) !== 'group' && !p.member_id && !p.later), joined = camp.filter(p => p.joined).length;
    // ما يحتاج إلى قرار، بلغة العمل
    const say = [], works = meets.filter(m => !m.kind);
    if (ed && !over) {
      if (!c.start || !c.end) say.push(['لا نعرف كم يومًا للمركز', 'اكتب بدايته ونهايته في بطاقته، فتُحسب أيّامه وتُقترح موادّه.', 'centers', 'بطاقة المركز']);
      else if (left.length > days.length * perDay(c)) say.push([`بقي ${cnt(days.length)}، وبقيت ${cntT(left.length)}`, 'لا تُسرع لتُكمل. احذف ما يمكن تأجيله، فمادّة يُعمل بها خير من ثلاث تُلقى.', 'plan', 'تخفيف الموادّ']);
      if (!c.sys && c.start && c.end && gap(c.start, c.end) > 7) say.push(['ما أيّام المركز في الأسبوع؟', 'نحسبها الآن كلّ يوم. اضبطها على حالكم: ثلاثة أيّام، أو خمسة وفي السادس نشاط، أو يومًا بعد يوم.', 'week', 'ضبط الأيّام']);
      if (missed && camp.length) say.push([`${wday(missed)} لم يُسجَّل`, 'سجّله إن انعقد. وإن لم ينعقد فقل ذلك، فلا يُحسب.', 'miss', 'تسجيله أو إسقاطه']);
      if (!camp.length) say.push(['لا متربّين في المركز بعد', 'اختر من الأفواج والحلقات، أو أضف من خارج نشاطنا.', 'campers', 'إضافة المتربّين']);
      if (meets.length >= 2 && !meets.slice(-2).some(m => m.kind === 'act' || (m.means || []).includes('sport'))) say.push(['يومان بلا ترفيه', 'الترفيه ركن في المركز، به يحبّه المتربّون ويعودون إليه. اجعل له وقتًا في اليوم القادم.', '', '']);
      if (works.length >= 2 && !works.slice(-2).some(m => m.hifz || (m.means || []).includes('quran'))) say.push(['يومان بلا حفظ', 'اليوم يبدأ بالقرآن. اكتب مقرّرًا يسيرًا ولو آيات قليلة.', '', '']);
    }
    if (ed && over && free.length) say.push([`انتهى المركز، وبقي ${M.countAr(free.length, 'متربٍّ واحد لم يُنظر', 'متربّيان لم يُنظر', 'متربّين لم يُنظر', 'متربّيًا لم يُنظر')} في أمرهم`, 'المركز باب إلى الأفواج. انظر من تضمّه إلى فوج، ومن تدعوه إلى النشاط القادم، قبل أن يبعد العهد.', 'cross', 'التعرّف والعبور']);
    pane.innerHTML = `${chooser(l, c)}
      <section class="nr-next"><div>
        <small>${over ? `انتهى ${esc(M.dt(c.end))}` : soon ? `يبدأ ${esc(wday(c.start))}${all ? ` · ${cnt(all)}` : ''}` : all ? `${open || !off ? 'اليوم' : next ? 'اليوم القادم: ' + esc(wday(next)) : 'آخر أيّامه'} · سُجّل ${meets.length} من ${all}` : esc(c.season)}</small>
        <h2>${over ? esc(c.season) : open ? esc(topicName(open)) : other ? esc(nx.t) : n ? esc(n.t) : plan.length ? 'اكتملت الموادّ' : 'اختر موادّ المركز'}</h2>
        <p>${over ? `${cnt(meets.length)} سُجّلت${joined ? `، وانتقل إلى الأفواج ${joined}` : ''}` : open ? n ? 'التالية: ' + esc(n.t) : 'سُجّل اليوم' : other ? `${nx.at ? `الساعة ${esc(nx.at)}. ` : ''}لا يُحسب من أيّام الموادّ.` : n ? esc(n.ax.t) : plan.length ? 'أضف مادّة أخرى، أو اجعل ما بقي للمراجعة والنشاط.' : 'لكلّ مركز موادّه. اكتب موادّك، أو خذ من 26 مادّة مقترحة في خمسة محاور.'}</p></div>
        <div class="sp">${ed && !soon ? `<button data-rec>${icon('check')} ${open ? 'افتح سجلّ اليوم' : over ? 'سجّل يومًا فات' : off ? 'سجّل يومًا' : 'سجّل اليوم'}</button>` : ''}${ed && !plan.length && !over ? `<button class="${soon ? '' : 'btn-2'}" data-plan>${icon('path')} اختيار الموادّ</button>` : ''}${n && !n.own && !over && !open && !other ? `<button class="btn-2" data-card="${n.k}">بطاقة المادّة</button>` : ''}</div></section>
      ${last?.task && !over && !open ? `<p class="nr-ask"><b>اسألهم أوّلًا عن عمل المرّة الماضية:</b> ${esc(last.task)}</p>` : ''}
      ${say.map(([t, s, go, b]) => `<div class="msg info nr-say"><div><b>${esc(t)}</b><br>${esc(s)}</div>${b ? `<button class="btn-2 btn-s" data-say="${go}">${esc(b)}</button>` : ''}</div>`).join('')}
      ${over ? '' : `<div class="nr-h"><h3>أيّام المركز</h3><span class="muted">${esc(sysT(c))}</span>${ed ? '<button class="btn-2 btn-s" data-week>ضبط الأيّام</button>' : ''}</div>${cal()}`}
      <div class="nr-h"><h3>${c.sys && Object.values(c.sys.w).some(k => k === 'act' || k === 'host') ? 'برنامج يوم العمل' : 'برنامج اليوم'}</h3><span class="muted">${c.prog?.length ? esc(whenT(c)) : 'مقترح لثلاث ساعات'}</span>${ed ? `<button class="btn-2 btn-s" data-day>${c.prog?.length ? 'تعديل' : 'ضبط الوقت والمدّة'}</button>` : ''}</div>
      <ul class="nr-day">${timed(progOf(c), c.time).map(x => { const w = staff.filter(s => s.role === x.who).map(s => s.name).join('، '); return `<li><b>${esc(x.t)}</b><small>${esc([x.at, `${x.min} د`, w || roleT(x.who || '')].filter(Boolean).join(' · '))}</small></li>`; }).join('')}</ul>
      ${plan.length ? `<div class="nr-h"><h3>الموادّ</h3><span class="muted">قُدّم ${plan.length - left.length} من ${plan.length}</span>${ed ? '<button class="btn-2 btn-s" data-plan>تعديل الموادّ</button>' : ''}</div>
        ${left.length ? `<ol class="nr-list">${left.slice(0, 5).map(row).join('')}</ol>${left.length > 5 ? `<details class="opt"><summary>بقيّة الموادّ (${left.length - 5})</summary><div><ol class="nr-list" start="6">${left.slice(5).map(row).join('')}</ol></div></details>` : ''}
        <p class="muted" style="font-size:var(--t1)">ما لم يُقدَّم في يومه يبقى أوّل القائمة، ولا يختلّ الباقي.</p>` : ''}` : ''}
      ${meets.length ? `<div class="nr-h"><h3>الأيّام المسجّلة</h3><span class="muted">${cnt(meets.length)}${pt ? ` · الحضور ${M.pct(ph, pt)}٪` : ''}</span><button class="btn-2 btn-s" data-rep>${icon('print')} تقرير المركز</button></div>
        <ul class="nr-list">${[...meets].reverse().slice(0, 7).map(mrow).join('')}</ul>${meets.length > 7 ? `<details class="opt"><summary>ما قبلها (${meets.length - 7})</summary><div><ul class="nr-list">${[...meets].reverse().slice(7).map(mrow).join('')}</ul></div></details>` : ''}
        <div class="nr-means">${Object.entries(MEANS).map(([k, x]) => `<span class="${used[k] ? '' : 'no'}">${esc(x[0])} <b>${used[k] || 0}</b></span>`).join('')}</div>` : ''}`;
    // الأسبوع القادم يومًا يومًا، ويُضغط اليوم ليُغيَّر وحده
    function cal() { if (!c.end) return ''; const l = [], had = new Map(meets.map(m => [m.date, m])); let d = soon ? c.start : today(); for (let i = 0; d <= c.end && i < 60; i++, d = plusDay(d)) l.push(d);
      const one = (d) => { const x = dayT(c, d), m = had.get(d), in_ = `<b>${esc(M.dayOf(d))}</b><small>${esc(M.dt(d))}</small><span>${m ? 'سُجّل' : esc(x.t)}${!m && x.k !== 'rest' && c.ex?.[d]?.at ? ' · ' + esc(x.at) : ''}</span>`; return `<li class="k-${x.k}">${ed && !m ? `<button type="button" data-dt="${d}">${in_}</button>` : `<div>${in_}</div>`}</li>`; };
      return `<ul class="nr-wk">${l.slice(0, 7).map(one).join('')}</ul>${l.length > 7 ? `<details class="opt"><summary>ما بعدها (${l.length - 7})</summary><div><ul class="nr-wk">${l.slice(7).map(one).join('')}</ul></div></details>` : ''}`; }
    function row(k) { const t = T(k); return `<li>${t.own ? `<b>${esc(t.t)}</b>` : `<button class="btn-link" data-card="${k}"><b>${esc(t.t)}</b></button>`}<small>${esc(t.ax.t)}</small></li>`; }
    function mrow(m) { const [h, t] = att(m); return `<li><button class="btn-link" data-meet="${esc(m.id)}"><b>${esc(wday(m.date))}</b></button><small>${esc(topicName(m))} · ${t ? `حضر ${h} من ${t}` : 'لم يُسجَّل الحضور'}</small></li>`; }
    wireChooser(pane);
    $$('[data-card]', pane).forEach(b => b.onclick = () => topicCard(b.dataset.card, Math.round(matMin(c) / perDay(c)) || 45));
    $$('[data-plan]', pane).forEach(b => b.onclick = () => planForm(c, meets));
    $$('[data-day]', pane).forEach(b => b.onclick = () => dayForm(c));
    $$('[data-week]', pane).forEach(b => b.onclick = () => weekForm(c, meets)); $$('[data-dt]', pane).forEach(b => b.onclick = () => oneDay(c, b.dataset.dt));
    $$('[data-meet]', pane).forEach(b => b.onclick = () => M.go('nour_meet', b.dataset.meet));
    $$('[data-rec]', pane).forEach(b => b.onclick = () => open ? M.go('nour_meet', open.id) : newMeet(c, left, missed));
    $$('[data-say]', pane).forEach(b => b.onclick = () => b.dataset.say === 'plan' ? planForm(c, meets) : b.dataset.say === 'week' ? weekForm(c, meets) : b.dataset.say === 'miss' ? pastDay(c, left, missed) : tabTo(b.dataset.say));
    if ($('[data-rep]', pane)) $('[data-rep]', pane).onclick = () => report(c, meets, camp);
  }

  /* الموادّ: كم؟ ثمّ أيّها، من عندك أو من المقترح؟ ثمّ على أيّ ترتيب؟ */
  function planForm(c, meets) {
    const done = doneOf(meets), days = workLeft(c, meets), had = (c.plan || []).filter(k => T(k)), room = Math.min(ALL.length, days ? days.length * perDay(c) : 4);
    let mix = c.plan_by !== 'axis', mine = had.filter(own); const on = new Set(had.filter(k => !done.has(k)));
    modal({ title: 'موادّ المركز', wide: true, body: `<div class="field"><label for="np-n">كم مادّة تستطيع أن تقدّم؟</label>
        <div class="nr-n"><input id="np-n" type="number" min="1" max="80" inputmode="numeric" value="${room || ''}"><button type="button" class="btn-2" data-sug>اقترح بهذا العدد</button></div>
        <small class="muted">${days ? `بقي للموادّ ${cnt(days.length)}. ووقت الموادّ في اليوم ${matMin(c)} دقيقة، فيتّسع لـ${perDay(c) === 2 ? 'مادّتين' : 'مادّة واحدة'}.` : 'لم تُكتب نهاية المركز، فاكتب تقديرك.'}</small></div>
      <p class="nr-c" data-c aria-live="polite"></p>
      <fieldset class="nr-ax"><legend>موادّ من عندك</legend><div data-own></div></fieldset>
      <div class="nr-n nr-own"><input id="np-x" maxlength="120" placeholder="عنوان المادّة" aria-label="عنوان مادّة من عندك"><button type="button" class="btn-2" data-addx>${icon('plus')} أضفها</button></div>
      <p class="muted" style="margin:1.2rem 0 .6rem">أو اختر من المقترح:</p>
      ${AXES.map(a => `<fieldset class="nr-ax"><legend>${esc(a.t)}</legend>${a.topics.map(t => box(t.k)).join('')}</fieldset>`).join('')}<div data-ord></div>`,
      onOpen: (b) => {
        const say = () => { const m = Number($('#np-n', b).value) || 0, x = on.size; $('[data-c]', b).innerHTML = !x ? 'لم تختر شيئًا بعد.' : `اخترت <b>${cntT(x)}</b>${!m || x === m ? '' : x > m ? `، وهي أكثر ممّا قدّرت بـ ${x - m}.` : `، ويبقى مكان لـ ${cntT(m - x)}.`}`; $('[data-c]', b).classList.toggle('over', !!m && x > m); };
        const paint = () => { $('[data-own]', b).innerHTML = mine.map(box).join('') || '<p class="muted" style="margin:0">لا شيء بعد.</p>';
          $$('.nr-ax input', b).forEach(i => { i.checked = on.has(i.value); i.onchange = () => { i.checked ? on.add(i.value) : on.delete(i.value); say(); }; }); say(); };
        const ord = () => { $('[data-ord]', b).innerHTML = M.seg('الترتيب', [['mix', 'التنويع بين المحاور'], ['axis', 'محور بعد محور']], mix ? 'mix' : 'axis'); $$('[data-sv]', b).forEach(x => x.onclick = () => { mix = x.dataset.sv === 'mix'; ord(); }); };
        const add = () => { const v = S($('#np-x', b).value, 120); if (!v) return; const k = 'x:' + v; if (!mine.includes(k)) mine.push(k); if (!done.has(k)) on.add(k); $('#np-x', b).value = ''; paint(); };
        $('[data-addx]', b).onclick = add; $('#np-x', b).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
        $('#np-n', b).oninput = say;
        // ما كتبه بنفسه يبقى، ويُكمل المقترح ما نقص
        $('[data-sug]', b).onclick = () => { const m = Number($('#np-n', b).value) || 0; if (!m) return toast('اكتب العدد', 'err'); const keep = [...on].filter(own); on.clear(); keep.forEach(k => on.add(k)); pick(Math.max(0, m - keep.length), done).forEach(k => on.add(k)); paint(); };
        ord(); paint(); b._add = add;
      },
      actions: [{ label: 'حفظ الموادّ', run: async (b) => { b._add?.();
        if (!on.size) throw new Error('اختر مادّة واحدة على الأقلّ');
        await saveCenter(c.id, { plan: [...had.filter(k => done.has(k)), ...order([...on], mix)], plan_by: mix ? 'mix' : 'axis' }); toast('حُفظت الموادّ'); M.render();
      } }] });
    function box(k) { return `<label><input type="checkbox" value="${esc(k)}" ${done.has(k) ? 'disabled' : ''}><span>${esc(T(k).t)}${done.has(k) ? ' <small class="muted">قُدّمت</small>' : ''}</span></label>`; }
  }

  /* ===================== تسجيل اليوم ===================== */
  const topicSel = (left, cur, name = 'topic', label = 'مادّة اليوم') => { const o = (k) => `<option value="${esc(k)}" ${k === cur ? 'selected' : ''}>${esc(T(k).t)}</option>`, rest = ALL.filter(k => !left.includes(k) && k !== cur);
    return `<div class="field"><label for="f_${name}">${label}</label><select id="f_${name}" name="${name}"><option value="">بلا مادّة</option>${cur && !left.includes(cur) ? o(cur) : ''}${left.length ? `<optgroup label="من موادّ المركز">${left.map(o).join('')}</optgroup>` : ''}<option value="x">مادّة أخرى (أكتبها)</option><optgroup label="من المقترح">${rest.map(o).join('')}</optgroup></select></div>
      <div data-own="${name}" hidden>${field('عنوان المادّة', name + '_x', { placeholder: 'مثل: آداب الطعام' })}</div>`; };
  const wireTopic = (b, name = 'topic') => { const s = $(`[name=${name}]`, b), f = () => { $(`[data-own=${name}]`, b).hidden = s.value !== 'x'; }; s.addEventListener('change', f); f(); };
  const readTopic = (v, name = 'topic') => { if (v[name] !== 'x') return v[name] || undefined; const t = S(v[name + '_x'], 120); if (!t) throw new Error('اكتب عنوان المادّة'); return 'x:' + t; };
  const checkDay = (c, d) => { if (!M.isDate(d)) throw new Error('التاريخ مطلوب'); if (d > today()) throw new Error('هذا اليوم لم يأتِ بعد. يُسجَّل اليوم في يومه أو بعده.');
    if (c.start && d < c.start) throw new Error('التاريخ قبل بداية المركز (' + M.dt(c.start) + ').'); if (c.end && d > c.end) throw new Error('التاريخ بعد نهاية المركز (' + M.dt(c.end) + ').'); };
  async function openDay(c, date, top) {
    const kind = kindOf(c, date), work = kind === 'work' || kind === 'rest', topic = work ? top : undefined;
    const same = (await meetsOf(c.id)).find(m => m.date === date); if (same) { toast('هذا اليوم مسجَّل من قبل'); return void M.go('nour_meet', same.id); }
    const id = M.uid();
    await M.docOf('nour_meets', id).set(M.clean({ center_id: c.id, club_id: c.club_id, date, topic, task: TOPIC[topic]?.act, kind: work ? undefined : kind, what: work ? undefined : c.ex?.[date]?.t, means: kind === 'host' ? ['guest'] : [], rows: {}, by_id: M.state.myId || undefined, by: M.state.user.full_name }));
    M.go('nour_meet', id);
  }
  // اليوم يُفتح بضغطة. ويوم فات يُسأل عن تاريخه
  function newMeet(c, left, missed) {
    const t = today(), in_ = (!c.start || c.start <= t) && (!c.end || c.end >= t);
    if (in_ && kindOf(c, t) !== 'rest') return openDay(c, t, left[0]).catch(e => toast(e.message, 'err'));
    pastDay(c, left, missed || (in_ ? t : c.end), in_ ? 'اليوم راحة في نظام المركز. إن انعقد مع ذلك فاكتب تاريخه.' : '');
  }
  function pastDay(c, left, d, why = '') {
    modal({ title: 'تسجيل يوم', body: (why ? `<p class="muted">${esc(why)}</p>` : '') + field('التاريخ', 'date', { type: 'date', value: d, required: true }),
      actions: [{ label: 'متابعة إلى الحضور', run: async (b) => { const v = vals(b); checkDay(c, v.date); await openDay(c, v.date, left[0]); } },
        { label: 'لم ينعقد', cls: 'btn-2', run: async (b) => { const v = vals(b); checkDay(c, v.date); if ((await meetsOf(c.id)).some(m => m.date === v.date)) throw new Error('هذا اليوم مسجَّل بحضوره. احذف سجلّه أوّلًا.');
          await setDay(c, v.date, { k: 'rest' }); toast('لن يُحسب هذا اليوم'); M.render(); } }] });
  }
  M.route('nour_meet', async (view, id) => {
    const m = id && await M.oneOf('nour_meets', id), c = m && await M.oneOf('centers', m.center_id);
    if (!m || !c || !(M.seesAll() || M.okClub(c.club_id))) { view.innerHTML = `<div class="card">${empty('اليوم غير موجود', 'حُذف، أو هو خارج نطاقك.')}</div>`; return; }
    const ed = may(c), dis = ed ? '' : 'disabled', meets = await meetsOf(c.id), prev = before(meets, m), task = prev?.task;
    const people = (await campersOf(c.id)).filter(x => x.status !== 'منقطع' || m.rows?.[x.id]?.state);
    const done = doneOf(meets.filter(x => x.id !== id)), left = (c.plan || []).filter(k => T(k) && !done.has(k));
    const tick = (r, k, t) => `<label><input type="checkbox" data-k="${k}" ${r[k] ? 'checked' : ''} ${dis}>${t}</label>`;
    view.innerHTML = `<div class="phead"><div><h1>${esc(wday(m.date))}</h1><div class="sub">${esc(c.season)} · ${esc(topicName(m))}</div></div>
        <div class="sp"><button class="btn-2" data-back>${icon('back')} رجوع</button>${ed ? `<button id="save">${icon('check')} حفظ</button><span class="tag ok" id="ls-state">حُفظ</span><button class="btn-danger" id="del">حذف</button>` : ''}</div></div>
      <form id="meta"><fieldset ${dis} class="nr-f"><div class="card">
        <div class="nr-tm"><div class="field"><label for="nm-k">نوع اليوم</label><select id="nm-k" name="kind">${['work', 'act', 'host'].map(k => `<option value="${k}" ${(m.kind || 'work') === k ? 'selected' : ''}>${KIND[k]}</option>`).join('')}</select></div><div data-what ${m.kind ? '' : 'hidden'}>${field('ما النشاط؟ أو من الضيف؟', 'what', { value: m.what || '', placeholder: 'مثل: خرجة إلى البستان' })}</div></div>
        ${field('مقرّر الحفظ اليوم', 'hifz', { value: m.hifz || '', placeholder: 'مثل: سورة الملك، 1 إلى 5' })}
        <div class="nr-mh"><span class="lb">ما الذي كان في اليوم؟</span><div class="chips">${Object.entries(MEANS).map(([k, x]) => `<label class="chip" title="${esc(x[1])}"><input type="checkbox" data-mean="${k}" ${(m.means || []).includes(k) ? 'checked' : ''}>${esc(x[0])}</label>`).join('')}</div></div></div>
      <div class="card"><header><h3>المتربّون</h3><div class="sp"><span class="tag mut" id="count"></span>${ed && people.length ? `<button type="button" class="btn-2 btn-s" id="all">${icon('check')} الباقون حاضرون</button>` : ''}</div></header>
        ${task ? `<p class="nr-ask"><b>عمل المرّة الماضية:</b> ${esc(task)}</p>` : ''}
        ${people.length ? `<div class="tw"><table id="rt" class="stack st1"><thead><tr><th>الاسم</th><th>الحضور</th><th>اليوم</th><th>ملاحظة</th></tr></thead><tbody>${people.map(p => { const r = m.rows?.[p.id] || {}; return `<tr data-p="${esc(p.id)}"><td><b>${esc(p.full_name)}</b></td>
          <td><div class="states">${['حاضر', 'متأخر', 'غائب بعذر', 'غائب'].map((s, i) => `<input type="radio" id="s_${esc(p.id)}_${i}" name="s_${esc(p.id)}" value="${s}" ${r.state === s ? 'checked' : ''} ${dis}><label for="s_${esc(p.id)}_${i}">${s}</label>`).join('')}</div></td>
          <td><div class="ward">${tick(r, 'hz', 'سمّع')}${task ? tick(r, 'did', 'عمل به') : ''}${tick(r, 'star', 'برز')}</div></td>
          <td><input data-note aria-label="ملاحظة عن ${esc(p.full_name)}" maxlength="300" value="${esc(r.note || '')}" placeholder="ملاحظة" ${dis}></td></tr>`; }).join('')}</tbody></table></div>
          <p class="muted" style="font-size:var(--t1);margin-bottom:0">«برز» لمن بادر أو قاد أو أعان غيره. بها تعرف الجادّين الذين يُنتقون للأفواج.</p>`
          : empty('لا متربّين في المركز بعد', 'أضفهم من لسان «المتربّون»، ثمّ سجّل حضورهم.')}</div>
      <div class="card">${topicSel(left, T(m.topic) ? m.topic : '')}<details class="opt" ${m.topic2 ? 'open' : ''}><summary>مادّة ثانية في اليوم نفسه</summary><div>${topicSel(left, T(m.topic2) ? m.topic2 : '', 'topic2', 'المادّة الثانية')}</div></details>
        ${area('عمل يخرجون به إلى المرّة القادمة', 'task', m.task || '')}
        ${area('ما الذي نجح؟ وما الذي نغيّره؟', 'note', m.note || '')}
        <details class="opt"><summary>تاريخ اليوم</summary><div>${field('التاريخ', 'date', { type: 'date', value: m.date })}</div></details></div></fieldset></form>
      ${topicsIn(m).filter(k => TOPIC[k]).map(k => `<details class="card opt nr-card"><summary>بطاقة المادّة: ${esc(TOPIC[k].t)}</summary><div>${cardBody(TOPIC[k])}</div></details>`).join('')}`;
    $('[data-back]', view).onclick = () => { sessionStorage.setItem('tab_nour', 'prog'); M.go('nour'); };
    $('#nm-k').onchange = (e) => { $('[data-what]', view).hidden = e.target.value === 'work'; }; wireTopic(view); wireTopic(view, 'topic2'); $('#meta').onsubmit = (e) => e.preventDefault();
    const read = () => $$('#rt tbody tr').map(tr => ({ id: tr.dataset.p, name: $('b', tr).textContent, state: $('input[type=radio]:checked', tr)?.value || null, ...Object.fromEntries($$('[data-k]', tr).map(i => [i.dataset.k, i.checked])), note: S($('[data-note]', tr).value, 300) }));
    const recount = () => { const r = read(), no = r.filter(x => !x.state).length; $('#count').textContent = r.length ? `${r.filter(x => HERE(x.state)).length} حاضر من ${r.length}${no ? ` · بقي ${no} بلا تسجيل` : ''}` : ''; if ($('#all')) $('#all').hidden = !no; };
    recount(); if (!ed) return;
    const save = async () => { const rs = read(), seen = keep.count(), some = (x) => x.did || x.hz || x.star, lost = rs.find(x => !x.state && (some(x) || x.note)), off = rs.find(x => x.state && !HERE(x.state) && some(x));
      if (lost) { toast(`سجّل حضور ${lost.name} أوّلًا، فقد كتبت له شيئًا`, 'err'); return false; }
      if (off) { toast(`${off.name} غائب، وأُشّر له «سمّع» أو «برز». راجعه`, 'err'); return false; }
      try {
        const v = vals($('#meta')), now = await M.oneOf('nour_meets', id); if (!now) throw new Error('حُذف هذا اليوم.');
        checkDay(c, v.date); let t1 = readTopic(v), t2 = readTopic(v, 'topic2'); if (!t1) { t1 = t2; t2 = undefined; } if (t1 === t2) t2 = undefined;
        if (v.date !== now.date && meets.some(x => x.id !== id && x.date === v.date)) throw new Error('هذا التاريخ مسجَّل من قبل.');
        const rows = { ...(now.rows || {}) };
        for (const r of rs) { if (!r.state) delete rows[r.id]; else rows[r.id] = M.clean({ state: r.state, hz: r.hz || undefined, did: (task ? r.did : now.rows?.[r.id]?.did) || undefined, star: r.star || undefined, note: r.note || undefined }); }
        // غيّر المادّة ولم يلمس العمل المقترح: يتبع العمل مادّته
        const task2 = t1 !== now.topic && (S(v.task) === (TOPIC[now.topic]?.act || null)) ? TOPIC[t1]?.act : S(v.task, 400), means = $$('[data-mean]:checked', view).map(i => i.dataset.mean), hifz = S(v.hifz, 160);
        if (hifz && !means.includes('quran')) means.unshift('quran');
        const kind = v.kind === 'work' ? undefined : v.kind; const doc = M.clean({ ...now, date: v.date, kind, what: (kind && S(v.what, 120)) || undefined, topic: t1, topic2: t2, hifz: hifz || undefined, task: task2 || undefined, note: S(v.note, 1500) || undefined, means, rows }); for (const k of ['id', ...(t1 ? [] : ['topic']), ...(t2 ? [] : ['topic2']), ...(kind ? [] : ['kind', 'what'])]) delete doc[k];
        await M.docOf('nour_meets', id).set(doc);
        const add = [t1, t2].filter(k => own(k) && !(c.plan || []).includes(k)); if (add.length) { c.plan = [...(c.plan || []), ...add]; await saveCenter(c.id, { plan: c.plan }); }   // ما كُتب هنا يصير من موادّ المركز
        const no = rs.filter(x => !x.state).length; toast(no ? `حُفظ، وبقي ${no} بلا تسجيل` : 'حُفظ'); keep.clean(seen);
        if (doc.date !== m.date || doc.kind !== m.kind || doc.what !== m.what || doc.topic !== m.topic || doc.topic2 !== m.topic2) M.render(); return true;
      } catch (e) { toast(e.message, 'err'); return false; } };
    const keep = M.hold({ save, back: 'nour', paint: (x) => { const t = $('#ls-state'); if (t) { t.textContent = x ? 'لم يُحفظ بعد' : 'حُفظ'; t.className = 'tag ' + (x ? 'warn' : 'ok'); } } });
    ['input', 'change'].forEach(e => $('#meta').addEventListener(e, () => { keep.touch(); recount(); }));
    if ($('#all')) $('#all').onclick = () => { $$('#rt tbody tr').forEach(tr => { if (!$('input[type=radio]:checked', tr)) $('input[value="حاضر"]', tr).checked = true; }); keep.touch(); recount(); };
    $('#save').onclick = async (e) => { const b = e.currentTarget; b.disabled = true; await save(); b.disabled = false; };
    $('#del').onclick = async () => { if (!(await M.confirmBox('حذف سجلّ هذا اليوم وحضوره؟ وتعود مادّته إلى القائمة.'))) return;
      try { await M.removeDoc('nour_meets', id, () => M.docOf('nour_meets', id).delete(), 'حُذف اليوم', ['nour_meet', id]); keep.clean(); M.go('nour'); } catch (e) { toast(e.message, 'err'); } };
  });

  /* ===================== المتربّون: الاختيار من الأفواج والحلقات ===================== */
  async function pickForm() {
    const cs = (await centers()).filter(may); if (!cs.length) return toast('أضف المركز أوّلًا', 'err');
    const c = current(cs), zad = M.okModule('zad'), [members, students, circles, had] = await Promise.all([M.rowsOf('members'), zad ? M.rowsOf('students') : [], zad ? M.rowsOf('circles') : [], M.rowsOf('campers')]);
    const live = (x) => (x.status || 'نشط') === 'نشط', src = [];
    M.state.groups.filter(g => g.status !== 'متوقف' && M.okGroup(g.id)).forEach(g => { const l = members.filter(m => m.group_id === g.id && live(m)); if (l.length) src.push({ v: 'g:' + g.id, t: /^فوج/.test(g.name) ? g.name : 'فوج ' + g.name, mine: g.club_id === c.club_id, l }); });
    circles.filter(x => M.okClub(x.club_id) && x.status !== 'متوقّفة').forEach(z => { const l = students.filter(s => s.circle_id === z.id && s.status !== 'منقطع'); if (l.length) src.push({ v: 'c:' + z.id, t: /^حلقة/.test(z.name) ? z.name : 'حلقة ' + z.name, mine: z.club_id === c.club_id, l }); });
    if (!src.length) return toast('لا أفواج ولا حلقات فيها أسماء في نطاقك', 'err'); src.sort((a, b) => b.mine - a.mine);
    const on = new Map();
    modal({ title: 'اختيار من الأفواج والحلقات', wide: true, body: (cs.length > 1 ? M.select('المركز', 'cid', cs.map(x => ({ v: x.id, t: `${x.season} · ${M.clubName(x.club_id)}` })), c.id) : '') + M.select('من أين؟', 'src', src.map(x => ({ v: x.v, t: `${x.t} (${x.l.length})` })), src[0].v) + '<div class="nr-ax" data-l></div><p class="nr-c" data-n aria-live="polite"></p>', onOpen: (b) => {
      const draw = () => { const s = src.find(x => x.v === $('[name=src]', b).value), cid = $('[name=cid]', b)?.value || c.id, circ = s.v[0] === 'c', inC = had.filter(x => x.center_id === cid), names = new Set(inC.map(x => M.nmKey(x.full_name)));
        const isIn = (p) => names.has(M.nmKey(p.full_name)), rest = s.l.filter(p => !isIn(p));
        $('[data-l]', b).innerHTML = `<label class="nr-all"><input type="checkbox" data-all ${rest.length ? '' : 'disabled'}><span><b>الكلّ</b></span></label>` + s.l.map(p => `<label><input type="checkbox" data-p="${esc(p.id)}" ${isIn(p) ? 'disabled checked' : on.has(p.id) ? 'checked' : ''}><span>${esc(p.full_name)}${isIn(p) ? ' <small class="muted">في المركز</small>' : ''}</span></label>`).join('');
        const set = (i) => { const p = s.l.find(x => x.id === i.dataset.p); i.checked ? on.set(p.id, { p, circ }) : on.delete(p.id); }, say = () => { $('[data-n]', b).textContent = on.size ? `اخترت ${on.size}` : ''; };
        $$('[data-p]:not(:disabled)', b).forEach(i => i.onchange = () => { set(i); say(); }); $('[data-all]', b).onchange = (e) => { $$('[data-p]:not(:disabled)', b).forEach(i => { i.checked = e.target.checked; set(i); }); say(); }; say(); };
      $('[name=src]', b).onchange = draw; if ($('[name=cid]', b)) $('[name=cid]', b).onchange = () => { on.clear(); draw(); }; draw(); },
      actions: [{ label: 'إضافة إلى المركز', run: async (b) => { if (!on.size) throw new Error('اختر متربّيًا واحدًا على الأقلّ'); const cid = $('[name=cid]', b)?.value || c.id, seen = new Set(), l = [];
        // طالب الحلقة الذي هو في فوج: يُعدّ من الأفواج. ولا يُضاف الاسم مرّتين إن اختير من الفوج والحلقة معًا
        for (const { p, circ } of on.values()) { const k = M.nmKey(p.full_name); if (seen.has(k)) continue; seen.add(k); const mid = circ ? p.member_id : p.id;
          l.push([ 'campers/' + M.uid(), M.clean({ full_name: p.full_name, center_id: cid, src: mid ? SRC.group : SRC.circle, member_id: mid || undefined, student_id: circ ? p.id : undefined, status: 'نشط' })]); }
        await M.setTogether(l.map(([path, data]) => ({ path, data }))); sessionStorage.setItem('nour_c', cid); toast(`أُضيف ${l.length} إلى المركز`); M.render(); } }] });
  }

  /* ===================== التعرّف والعبور إلى الأفواج ===================== */
  async function crossPane(pane) {
    const l = await centers(); if (!l.length) return noCenter(pane);
    const c = current(l), ed = may(c), meets = await meetsOf(c.id), camp = (await campersOf(c.id)).filter(x => x.status !== 'منقطع'), marks = Object.fromEntries((await M.rowsOf('nour_marks')).filter(x => x.center_id === c.id).map(x => [x.id, x]));
    const gs = M.state.groups.filter(g => g.status !== 'متوقف' && M.canManageGroup(g.id)), ORD = ['hard', 'near', 'path', 'few'], short = isShort(c);
    const all = camp.map(p => ({ p, src: srcOf(p), s: signs(p, meets) })), out = all.filter(x => x.src !== 'group' && !x.p.member_id), ins = all.filter(x => x.src === 'group'), won = all.filter(x => x.p.joined);
    let f = sessionStorage.getItem('nour_f') || 'out'; const F = { out: ['خارج الأفواج', out], won: ['انتقلوا', won], ins: ['من الأفواج', ins] }; if (!F[f][1].length) f = 'out';
    const list = [...F[f][1]].sort((a, b) => !!b.p.nom - !!a.p.nom || !!a.p.later - !!b.p.later || ORD.indexOf(a.s.stage) - ORD.indexOf(b.s.stage) || a.p.full_name.localeCompare(b.p.full_name, 'ar'));
    const n = (o) => PORT.filter(p => o?.[p[0]]).length, up = (x) => PORT.filter(([k]) => x?.s?.[k] && x?.e?.[k] && RANK[x.e[k]] > RANK[x.s[k]]).length;
    const sign = (on, t, s) => `<li class="${on ? 'on' : ''}">${on ? icon('check') : '<i></i>'}<span><b>${t}</b> ${s}</span></li>`;
    const card = ({ p, src, s }) => { const x = marks[p.id], [t, k] = STAGE[s.stage], free = src !== 'group' && !p.member_id;
      return `<div class="zs zo" data-c="${esc(p.id)}"><div class="zs-h"><b>${esc(p.full_name)}</b>${free ? `<span class="tag ${k}">${t}</span>` : ''}</div>
        <div class="muted" style="font-size:var(--t1)">${SRC[src]}${p.joined ? ` · ضُمّ إلى فوج ${esc(M.state.groups.find(g => g.id === p.joined_to)?.name || '')} ${esc(M.dt(p.joined))}` : p.later ? ' · يُدعى إلى النشاط القادم' : ''}</div>
        ${p.nom ? `<div class="msg info zo-n">رشّحه للفوج ${esc(p.nom.by)}</div>` : ''}
        <ul class="zo-l">${sign(s.on.att, 'مواظب:', s.n ? `حضر ${s.att} من ${s.n}` : 'لم يُسجَّل حضوره')}${sign(s.on.hz, 'حافظ:', s.hzN ? `سمّع ${s.hz} من ${s.hzN}` : 'لا مقرّر بعد')}${sign(s.on.did, 'عامل:', s.didN ? `عمل ${s.did} من ${s.didN}` : 'لا عمل بعد')}${sign(s.on.star, 'مبادر:', s.star ? `برز ${M.countAr(s.star, 'مرّة', 'مرّتين', 'مرّات', 'مرّة')}` : 'لم يبرز بعد')}</ul>
        ${up(x) ? `<div class="muted" style="font-size:var(--t1)">تحسّن في ${M.countAr(up(x), 'صفة واحدة', 'صفتين', 'صفات', 'صفة')}</div>` : ''}
        <div class="zo-a">${free && ed ? (gs.length ? `<button class="btn-s" data-join>${icon('users')} ضمّه إلى فوج</button>` : p.nom ? '<button class="btn-2 btn-s" data-nom>سحب الترشيح</button>' : `<button class="btn-s" data-nom>${icon('flag')} رشّحه للفوج</button>`) + (p.later ? '' : '<button class="btn-2 btn-s" data-later>للنشاط القادم</button>') : ''}
          ${short ? '' : `<button class="btn-2 btn-s" data-w="s">صفاته أوّلًا${n(x?.s) ? ` (${n(x.s)})` : ''}</button>`}<button class="btn-2 btn-s" data-w="e">${short ? 'صفاته' : 'صفاته آخرًا'}${n(x?.e) ? ` (${n(x.e)})` : ''}</button></div></div>`; };
    pane.innerHTML = `${chooser(l, c)}<p class="zo-h">المركز محطّة عبور: نعرف فيه الجادّين من طلبة الحلقات ومن خارج نشاطنا، ثمّ ننقلهم إلى الأفواج التربويّة في منهل.</p>
      ${camp.length ? `<div class="chips zo-f">${Object.entries(F).filter(([k, x]) => k === 'out' || x[1].length).map(([k, x]) => `<button class="chip ${f === k ? 'on' : ''}" data-f="${k}">${x[0]} ${x[1].length}</button>`).join('')}</div>
        ${list.length ? `<div class="zs-grid">${list.map(card).join('')}</div>` : empty(won.length ? 'انتقلوا كلّهم إلى الأفواج' : 'كلّ متربّي المركز من الأفواج', won.length ? '' : 'أضف من طلبة الحلقات أو من خارج نشاطنا، ليكون المركز بابًا لهم إلى الأفواج.')}
        <details class="zo-w"><summary>كيف تُحسب العلامات؟</summary><p>من أيّام المركز المسجّلة، ولا يُنظر فيها قبل يومين. <b>مواظب</b>: حضر 80٪ فأكثر. <b>حافظ</b>: سمّع في 60٪ من أيّام الحفظ التي حضرها. <b>عامل</b>: عمل بالمتّفق عليه في 60٪. <b>مبادر</b>: أُشّر له «برز» مرّتين فأكثر، في ربع أيّامه على الأقلّ. ومن اجتمعت له ثلاث فهو «رقم صعب». وهذه قرائن، والقرار لأهله.</p></details>` : empty('لا متربّين في المركز بعد', 'أضفهم من لسان «المتربّون».')}`;
    wireChooser(pane); $$('[data-f]', pane).forEach(b => b.onclick = () => { sessionStorage.setItem('nour_f', b.dataset.f); M.render(); });
    const put = async (id, v, t) => { const cur = await M.oneOf('campers', id), d = { ...cur, ...v }; delete d.id; await M.docOf('campers', id).set(M.clean(d)); toast(t); M.render(); }, me = () => ({ by: M.state.user.full_name, at: today() });
    $$('[data-c]', pane).forEach(el => { const p = camp.find(x => x.id === el.dataset.c), on = (q, fn) => { const b = $(q, el); if (b) b.onclick = () => Promise.resolve(fn()).catch(e => toast(e.message, 'err')); };
      on('[data-nom]', () => put(p.id, { nom: p.nom ? undefined : me(), later: undefined }, p.nom ? 'سُحب الترشيح' : 'رُشّح، ويراه رئيس النادي هنا'));
      on('[data-later]', () => put(p.id, { later: me(), nom: undefined }, 'سُجّل، ويُدعى إلى النشاط القادم'));
      on('[data-join]', () => joinForm(p, c, gs));
      $$('[data-w]', el).forEach(b => b.onclick = () => portForm(p, c, b.dataset.w, marks[p.id] || {}, ed, short)); });
  }
  function joinForm(p, c, gs) {
    const mine = [...gs].sort((a, b) => (b.club_id === c.club_id) - (a.club_id === c.club_id));
    modal({ title: 'ضمّ ' + p.full_name + ' إلى فوج', body: M.select('الفوج', 'group_id', [{ v: '', t: 'اختر' }, ...mine.map(g => ({ v: g.id, t: `${g.name} · ${g.club_name}` }))], '')
        + `<p class="muted" style="margin:0;font-size:var(--t2)">تُفتح له بطاقة متربٍّ في الفوج${p.student_id ? '، ويبقى في حلقته كما هو' : ''}. واستأذن وليّه قبل الضمّ.</p>`,
      actions: [{ label: 'ضمّه', run: async (b) => { const gid = vals(b).group_id; if (!gid) throw new Error('اختر الفوج'); const r = await M.api.post('/nour/promote', { camper_id: p.id, group_id: gid }); M.render(); M.joined(r, gid); return true; } }] });
  }
  function portForm(p, c, w, x, ed, short) {
    const cur = x[w] || {}, old = w === 'e' ? x.s || {} : {};
    modal({ title: `${p.full_name} · ${short ? 'صفاته' : w === 's' ? 'أوّل المركز' : 'آخر المركز'}`, wide: true, body: `<p class="muted" style="margin-top:0">سجّل ما رأيته منه، واترك ما لم تره. ولا يُحكم بها على أحد، بل يُعرف بها أين تكون العناية.</p>
        ${PORT.map(([k, t, s]) => `<div class="nr-tr"><div><b>${esc(t)}</b><small>${esc(s)}${old[k] ? ` · <span>كان: ${LEVEL[old[k]]}</span>` : ''}</small></div><div class="states">${[['', 'لم أره'], ...Object.entries(LEVEL)].map(([v, y]) => `<input type="radio" id="t_${k}_${v}" name="${k}" value="${v}" ${(cur[k] || '') === v ? 'checked' : ''} ${ed ? '' : 'disabled'}><label for="t_${k}_${v}">${y}</label>`).join('')}</div></div>`).join('')}`,
      actions: ed ? [{ label: 'حفظ', run: async (bd) => { const o = {}; for (const [k] of PORT) { const v = $(`[name=${k}]:checked`, bd)?.value; if (LEVEL[v]) o[k] = v; }
        const now = await M.oneOf('nour_marks', p.id) || {}; delete now.id;
        await M.docOf('nour_marks', p.id).set(M.clean({ ...now, center_id: c.id, club_id: c.club_id, [w]: o, [w + '_at']: today(), by_id: M.state.myId || undefined, by: M.state.user.full_name })); toast('حُفظ'); M.render(); } }] : [] });
  }

  /* ===================== الإدارة ===================== */
  async function staffTop(box) {
    const l = await centers(); if (!l.length) return; const c = current(l), st = (await M.rowsOf('center_staff')).filter(x => x.center_id === c.id);
    box.innerHTML = `${chooser(l, c)}<ul class="nr-g nr-du">${Object.entries(DUTY).map(([r, d]) => { const w = st.filter(s => s.role === r).map(s => s.name).join('، ') || (r === 'مدير' ? c.director : ''); return `<li><b>${esc(roleT(r))}</b> <span class="${w ? '' : 'no'}">${esc(w || 'لم يُحدَّد')}</span><small>${esc(d)}</small></li>`; }).join('')}</ul>`;
    wireChooser(box);
  }

  /* ===================== الموادّ المقترحة ===================== */
  const pathPane = (pane) => {
    pane.innerHTML = `<div class="nr-vis"><p><b>ما مركز النور؟</b>نشاط محفّز يقام في العطل: يومان إلى أربعة في عطل الخريف والشتاء والربيع، وشهر إلى أربعين يومًا في الصيف، كلّ يوم أو أيّامًا من الأسبوع على حسب المتاح. يجتمع فيه متربّو الأفواج وطلبة الحلقات ومن هم خارج نشاطنا، فنتعرّف على الجادّين وننقلهم إلى الأفواج التربويّة.</p>
        <p><b>الرؤية</b>${esc(VISION)}</p><p><b>الرسالة</b>${esc(MISSION)}</p></div>
      <div class="nr-h"><h3>موادّ مقترحة</h3><span class="muted">${ALL.length} مادّة في خمسة محاور</span></div><p class="muted" style="margin:0">لكلّ مركز موادّه، وهذه عيّنة تأخذ منها ما يناسبك.</p>
      ${AXES.map(a => `<details class="opt"><summary>${esc(a.t)} <small class="muted">${cntT(a.topics.length)}</small></summary><div><p style="margin-top:0">${esc(a.idea)}</p>${path(a.path)}
        <ul class="nr-list">${a.topics.map(t => `<li><button class="btn-link" data-card="${t.k}"><b>${esc(t.t)}</b></button><small>${esc(t.v)}</small></li>`).join('')}</ul>
        <p class="muted" style="margin-bottom:0"><b>الأثر المتوقّع:</b> ${a.out.map(esc).join('، ')}.</p></div></details>`).join('')}
      <div class="nr-h"><h3>الأهداف</h3></div><ol class="nr-g">${GOALS.map(([t, s]) => `<li><b>${esc(t)}</b><small>${esc(s)}</small></li>`).join('')}</ol>
      <div class="nr-h"><h3>الوسائل</h3></div><ul class="nr-g">${Object.values(MEANS).map(([t, s]) => `<li><b>${esc(t)}</b><small>${esc(s)}</small></li>`).join('')}</ul>
      <div class="nr-h"><h3>صورة المتربّي في نهاية البرنامج</h3></div><ul class="nr-g">${PORT.map(([, t, s]) => `<li><b>${esc(t)}</b><small>${esc(s)}</small></li>`).join('')}</ul>`;
    $$('[data-card]', pane).forEach(b => b.onclick = () => topicCard(b.dataset.card));
  };

  /* تقرير المركز: صفحة واحدة بالأعداد، بلا أسماء متربّين */
  async function report(c, meets, camp) {
    const w = window.open('', '_blank'), marks = (await M.rowsOf('nour_marks')).filter(x => x.center_id === c.id), done = doneOf(meets), by = (k) => camp.filter(p => srcOf(p) === k).length, free = camp.filter(p => srcOf(p) !== 'group'), won = camp.filter(p => p.joined).length;
    const [h, t] = meets.reduce((a, m) => { const x = att(m); return [a[0] + x[0], a[1] + x[1]]; }, [0, 0]), S2 = camp.map(p => signs(p, meets)), sum = (k) => S2.reduce((a, x) => a + x[k], 0), rate = (a, b, x) => b ? `${M.pct(a, b)}٪` : x;
    const both = marks.filter(x => PORT.some(([k]) => x.s?.[k] && x.e?.[k])), name = 'تقرير ' + c.season, mine = [...done].filter(own);
    const body = `<p>${esc(M.clubName(c.club_id))} · ${esc([c.start && 'من ' + M.dt(c.start), c.end && 'إلى ' + M.dt(c.end)].filter(Boolean).join(' '))}</p>
      <h3>المتربّون</h3><p><b>عددهم:</b> ${camp.length} · ${Object.entries(SRC).map(([k, x]) => `${x}: ${by(k)}`).join(' · ')}</p><p><b>انتقلوا إلى الأفواج:</b> ${won} من ${free.length} · <b>يُدعون إلى النشاط القادم:</b> ${camp.filter(p => p.later && !p.joined).length}</p>
      <h3>الأيّام</h3><p><b>نظامها:</b> ${esc(sysT(c))} · <b>وقت اليوم:</b> ${esc(whenT(c))} · <b>المسجّلة:</b> ${meets.length}${total(c, meets) ? ' من ' + total(c, meets) : ''} · <b>الحضور:</b> ${rate(h, t, 'لم يُسجَّل')} · <b>التسميع:</b> ${rate(sum('hz'), sum('hzN'), 'لا مقرّر')} · <b>العمل بالمتّفق عليه:</b> ${rate(sum('did'), sum('didN'), 'لا يُحسب')}</p>
      <h3>الموادّ</h3>${AXES.map(a => { const l = a.topics.filter(x => done.has(x.k)); return l.length ? `<p><b>${esc(a.t)}:</b> ${l.map(x => esc(x.t)).join('؛ ')}</p>` : ''; }).join('')}${mine.length ? `<p><b>موادّ المركز:</b> ${mine.map(k => esc(T(k).t)).join('؛ ')}</p>` : ''}
      <h3>الوسائل</h3><p>${Object.entries(MEANS).map(([k, x]) => `${esc(x[0])}: ${meets.filter(m => (m.means || []).includes(k)).length}`).join(' · ')}</p>
      ${both.length ? `<h3>صورة المتربّي</h3><p>قورن أوّل المركز بآخره في ${both.length} من ${camp.length}.</p>${PORT.map(([k, n]) => { const p = both.filter(x => x.s?.[k] && x.e?.[k]); return p.length ? `<p><b>${esc(n)}:</b> تحسّن ${p.filter(x => RANK[x.e[k]] > RANK[x.s[k]]).length} من ${p.length}</p>` : ''; }).join('')}` : ''}
      ${meets.some(m => m.note) ? `<h3>ما نجح وما يُغيَّر</h3>${meets.filter(m => m.note).map(m => `<p><b>${esc(wday(m.date))}:</b> ${esc(m.note)}</p>`).join('')}` : ''}`;
    if (!w) return M.saveFile(name + '.html', M.printable(name, body));
    w.document.write(M.printable(name, body)); w.document.close(); setTimeout(() => w.print(), 300);
  }

  M.nour = { prog: progPane, cross: crossPane, path: pathPane, staffTop, pickForm, AXES, TOPIC, PORT, MEANS, pick, order, daysLeft, workLeft, nextDay, kindOf, dayT, sysT, signs, dayFor, timed, perDay };
})();
