/* مُرتقى — رمضان: مواعيد الأفواج فيه، ومحاوره، والمعايشة، والإفطار الجماعيّ والتوأمة.
   الحساب كلّه (التقويم، والمقياس، والموعد القادم) في core.js، وهنا الصفحة والنوافذ. */
(() => {
  const M = Murtaqa, O = M.office, { $, $$, esc, icon, modal, field, vals, toast, today, api } = M, st = () => M.state;
  const B = (p) => `صحيح البخاري، ت البغا ${p}`;
  // محاور المحطّات أوّلًا بترتيبها، ثمّ محاور يُختار منها لمن أراد
  const AXES = [
    { k: 'maghza', t: 'المغزى الرمضانيّ: التقوى', ref: 'البقرة: 183', aim: 'أن يعرف المتربّي لماذا يصوم، فيراقب ربّه في السرّ كما يراقبه في العلن.', q: 'ما الذي يمنعك من الفطر وأنت وحدك؟', act: 'يختار كلّ واحد عادة يتركها هذا الشهر لله.' },
    { k: 'fiqh', t: 'أحكام الصيام على المذهب المالكي', ref: 'الرسالة لابن أبي زيد القيرواني، باب في الصيام، ص 59', aim: 'أن يُحسن ما يصحّ به صومه وما يفسده: النيّة، والمفطرات، وما يُقضى وما يُكفَّر عنه.', q: 'متى تلزمك النيّة؟ وماذا على من أكل ناسيًا في رمضان؟', act: 'مسائل من واقعهم يجيب عنها المربّي من المتن، وما أشكل يُسأل عنه أهل العلم.' },
    { k: 'munib', t: 'القلب المنيب', ref: 'ق: 33؛ الزمر: 54', aim: 'أن يدخل الشهر راجعًا إلى ربّه، لا بجسده وحده.', q: 'ما الذي تريد أن ترجع عنه إلى الله هذا الشهر؟', act: 'دقيقتا صمت ومحاسبة، ثمّ يكتب كلّ واحد نيّته لنفسه.' },
    { k: 'uhud', t: 'كيف عالج القرآن تبعات غزوة أحد', ref: 'آل عمران: من 121 إلى 179', aim: 'أن يرى كيف يربّي القرآن بعد الخطأ والمصاب: مواساة، ثمّ محاسبة، ثمّ نهوض.', q: 'حين تُخفق، بمَ تبدأ: باللوم أم بالعلاج؟', act: 'تُقرأ آيات مختارة، ويستخرج الفوج منها كيف أُجيب عن سؤال «أنّى هذا؟».' },
    { k: 'athar', t: 'أثر القرآن في تغيير النفس', ref: `الأنفال: 2؛ الزمر: 23؛ ${B('2/672')}`, aim: 'أن يكون له ورد يتدبّره ويعمل به، ومدارسة مع غيره.', q: 'أيّ آية غيّرت فيك شيئًا؟', act: 'يتّفق كلّ اثنين على ختمة أو قدر معلوم يتابعان عليه.' },
    { k: 'badr', t: 'غزوة بدر الكبرى', ref: 'آل عمران: 123؛ سورة الأنفال', aim: 'أن يرى رمضان شهر جدّ وثبات، ويعرف أنّ النصر من عند الله مع الأخذ بالأسباب.', q: 'ما الأسباب التي أخذ بها المسلمون يوم بدر؟', act: 'خريطة أو تمثيل مختصر لأحداث اليوم، ثمّ ثلاث فوائد عمليّة.' },
    { k: 'ashr', t: 'الهدي النبويّ في العشر الأواخر', ref: `سورة القدر؛ ${B('2/711')}`, aim: 'أن يجتهد في العشر، ويُعين أهله على ذلك.', q: 'كيف كان النبيّ ﷺ يستقبل العشر؟', act: 'يكتب كلّ واحد برنامج لياليه العشر.' },
    { k: 'fath', t: 'فتح مكّة', ref: 'سورة النصر', aim: 'أن يتعلّم تواضع المنتصر وعفوه، وأن يستغفر عند تمام العمل.', q: 'لماذا أُمر بالتسبيح والاستغفار بعد الفتح؟', act: 'يعفو كلّ واحد عمّن أساء إليه قبل العيد.' },
    { k: 'farah', t: 'فبذلك فليفرحوا', ref: 'يونس: 58', aim: 'أن يفرح بالعيد فرح الطاعة: بفضل الله ورحمته.', q: 'بمَ فرحت أكثر في رمضان؟', act: 'معايدة وتزاور، وصلة قريب أو مريض.' },
    { k: 'thabat', t: 'الثبات بعد رمضان', ref: 'الحجر: 99', aim: 'أن يبقى له بعد رمضان عمل واحد لا ينقطع.', q: 'ما العمل الذي تعد نفسك ألّا تتركه؟', act: 'يكتب عمله الواحد، ويُسأل عنه بعد شهر.' },
    { k: 'qiyam', t: 'القيام والدعاء', ref: `البقرة: 186؛ ${B('2/707')}`, aim: 'أن يحبّ التراويح ويثبت عليها، ويُحسن سؤال ربّه.', q: 'ما الدعاء الذي تريد ألّا تتركه هذا الشهر؟', act: 'يصلّي الفوج التراويح معًا ليلة، ثمّ يجلس قليلًا.' },
    { k: 'khuluq', t: 'خُلُق الصائم وحفظ اللسان', ref: B('2/673'), aim: 'أن يصوم لسانه وهاتفه كما يصوم بطنه.', q: 'ما الذي يُنقص أجر صومك في يومك المعتاد؟', act: 'يوم بلا جدال ولا لغو في الهاتف، ثمّ يُحكى ما كان.' },
    { k: 'sadaqa', t: 'الصدقة وتفطير الصائم', ref: B('2/672'), aim: 'أن يعتاد البذل ولو قليلًا.', q: 'كان ﷺ أجود ما يكون في رمضان: ما الذي تستطيع أن تجود به؟', act: 'إعانة على مائدة إفطار، أو قفّة لأسرة.' },
    { k: 'fitr', t: 'زكاة الفطر وآداب العيد', ref: B('2/547'), aim: 'أن يعرف حكمها ومن تلزمه.', q: 'لماذا جعلت الزكاة قبل صلاة العيد؟', act: 'يسأل كلّ واحد أهله: من يخرجها عنّا، ومتى؟' }];
  const ax = (k) => AXES.find(a => a.k === k);
  // محطّات البرنامج الخمس: واحدة قبل الشهر بأسبوع، وثلاث فيه، وواحدة بعده بأسبوع
  const STA = [
    { k: 's1', t: 'دورة أحكام الصيام', when: 'قبل رمضان بأسبوع', a: -7, z: -1, open: 'maghza', ax: ['fiqh'], kind: 'دورة', time: '' },
    { k: 's2', t: 'سمر أو لقاء مسائيّ', when: 'الأسبوع الأوّل', a: 0, z: 6, open: 'munib', ax: ['uhud'], fun: 'مسابقة ثقافيّة أو نشاط ترفيهيّ' },
    { k: 's3', t: 'إفطار جماعيّ', when: 'الأسبوع الثاني', a: 7, z: 13, open: 'athar', ax: ['badr'], kind: 'إفطار جماعي', time: 'بعد المغرب' },
    { k: 's4', t: 'سمر أو لقاء مسائيّ', when: 'الأسبوع الثالث', a: 14, z: 20, open: 'ashr', ax: ['fath'], fun: 'نشاط ترفيهيّ أو مسابقة' },
    { k: 's5', t: 'لقاء المعايدة', when: 'الأسبوع الأوّل بعد رمضان', end: 1, a: 1, z: 7, open: 'farah', ax: ['thabat'], kind: 'اجتماعي', time: '' }];
  const range = (s, R) => { const b = s.end ? R.to : R.from; return [M.plusDays(b, s.a), M.plusDays(b, s.z)]; };
  const staOf = (d, R) => STA.find(s => { const [a, z] = range(s, R); return d >= a && d <= z; });
  const inSta = (a, s, R) => a.status !== 'ملغى' && (a.ram === `${R.y}-${s.k}` || (a.kind === 'إفطار جماعي' && s.k === 's3' && !a.ram && a.start >= R.from && a.start <= R.to));
  const GOALS = ['معرفة فضائل الشهر، وحسن الاستعداد لاستقباله واستثماره', 'فقه الصيام وما يتعلّق برمضان من أحكام', 'الانتباه إلى مواسم الفضل والبركة، والدخول إليها بالمعرفة والعزيمة', 'الارتباط بالقرآن والسير في هديه طيلة الشهر وبعده'];
  const wd = (d) => `${M.dayOf(d)} ${M.dt(d)}`, S = (v, n = 200) => O.S(v, n);
  const near = () => M.ramOf(today(), 45, 10), inWin = (g, R) => g.ram?.y === R.y && g.ram.dates.length;
  const actG = () => st().groups.filter(g => !M.groupOff(g) && M.okGroup(g.id));
  const myG = () => st().admin || M.readOnly() || !M.has('mentor') ? [] : actG().filter(g => (st().scope?.groups || []).includes(g.id));
  const times = (n) => n === 1 ? 'مرّة' : n === 2 ? 'مرّتان' : n < 11 ? `${n} مرّات` : `${n} مرّة`;

  /* ---------- المعايشة: من حضر، وكيف كانت، ويُحفظ ---------- */
  async function askLive(gid) {
    const g = st().groups.find(x => x.id === gid); if (!g) return;
    const mem = (await M.rowsOf('members')).filter(m => m.group_id === gid && m.status === 'نشط'), ram = M.inRam(today());
    if (!mem.length) return toast('لا متربّين في هذا الفوج بعد', 'err');
    let kind = ram ? 'في التراويح' : '';
    modal({ title: 'معايشة ' + g.name, body: `<div class="field"><span class="lb">كيف كانت؟</span><div class="seg wrap" role="group" aria-label="كيف كانت؟">${M.LIVE_KINDS.filter(k => ram || k !== 'في التراويح').map(k => `<button type="button" data-sv="${k}" class="${k === kind ? 'on' : ''}" aria-pressed="${k === kind}">${k}</button>`).join('')}</div></div>
      <div class="field"><span class="lb">من كان معك؟</span><div class="chips">${mem.map(m => `<label class="chip"><input type="checkbox" data-w="${esc(m.id)}" checked>${esc(m.full_name || m.name)}</label>`).join('')}</div></div>
      ${field('اليوم', 'date', { type: 'date', value: today(), max: today() })}${field('ملاحظة (اختياريّ)', 'note', { placeholder: 'ما يحسن أن تتذكّره' })}`,
      onOpen: (b) => $$('[data-sv]', b).forEach(x => x.onclick = () => { kind = x.dataset.sv; M.segPick(x); }),
      actions: [{ label: 'حفظ', run: async (b) => { const v = vals(b); await api.post('/living', { group_id: gid, date: v.date, note: v.note, kind, who: $$('[data-w]', b).filter(x => x.checked).map(x => x.dataset.w) }); toast('سُجّلت المعايشة'); M.render(); } }] });
  }
  /* ---------- مواعيد الفوج في رمضان ---------- */
  function askDates(gid) {
    const g = st().groups.find(x => x.id === gid), R = near() || M.ramOf(today(), 355); if (!g || !R) return;
    const cur = g.ram?.y === R.y ? g.ram : null; let n = cur?.dates.length || 3, slot = cur?.slot || M.ramSlot(g);
    const box = (l) => Array.from({ length: n }, (_, i) => field(['الأولى', 'الثانية', 'الثالثة'][i], 'd' + i, { type: 'date', value: l[i] || '', min: R.from, max: R.to })).join('');
    modal({ title: `مواعيد ${g.name} في ${R.label}`, body: `${M.seg('كم حصّة في الشهر؟', [['2', 'حصّتان'], ['3', 'ثلاث حصص']], String(n), 'data-n')}
      ${M.seg('متى؟', M.RAM_SLOTS.map(x => [x, x]), slot, 'data-slot')}
      ${M.select('في أيّ يوم؟', 'day', M.dayOptions(M.fixDay(g.meeting_day)), M.fixDay(cur ? M.dayOf(cur.dates[0]) : g.meeting_day))}
      <div class="row" data-ds>${box(cur ? cur.dates : M.ramSuggest(g, R, n))}</div>
      ${M.timeField('الساعة (اختياريّ)', 'time', cur?.time || '', '21:30')}
      <p class="muted" style="margin:0">المقترح يتجنّب العشر الأواخر ما أمكن، ولك أن تغيّر أيّ تاريخ. ويعود الفوج إلى يومه المعتاد بعد رمضان وحده.</p>`,
      onOpen: (b) => { const re = () => { $('[data-ds]', b).innerHTML = box(M.ramSuggest(g, R, n, vals(b).day || g.meeting_day)); };
        $$('[data-n] [data-sv]', b).forEach(x => x.onclick = () => { n = +x.dataset.sv; M.segPick(x); re(); }); $$('[data-slot] [data-sv]', b).forEach(x => x.onclick = () => { slot = x.dataset.sv; M.segPick(x); });
        $('[name=day]', b).addEventListener('change', re); },
      actions: [{ label: 'حفظ المواعيد', run: async (b) => { const v = vals(b), dates = Array.from({ length: n }, (_, i) => v['d' + i]).filter(Boolean); if (new Set(dates).size !== n) throw new Error('لكلّ حصّة يومها: راجع التواريخ');
        await api.put(`/groups/${gid}/ram`, { dates, slot, time: v.time }); await M.loadRefs(); toast('حُفظت المواعيد'); M.render(); } }] });
  }
  const liveTxt = (x) => `${x.n ? times(x.n) : 'لم تُسجَّل بعد'}${x.min ? `، والمستحبّ ${times(x.min)}` : ''}`;
  // سطر المعايشة في صفحة الفوج
  const line = (g, live) => { const x = M.liveOf(g.id, live), R = near(), may = !M.readOnly() && M.okGroup(g.id);
    return `<div class="rm-l"><div><b>${x.ram ? 'المعايشة في رمضان' : 'المعايشة هذا الشهر'}</b><small>${esc(liveTxt(x))}</small></div>${may ? `<button class="btn-2 btn-s" data-live="${esc(g.id)}">سجّل معايشة</button>` : ''}</div>
      ${R ? `<div class="rm-l"><div><b>مواعيد ${esc(R.label)}</b><small>${inWin(g, R) ? esc(`${g.ram.dates.map(wd).join('، ')} · ${g.ram.slot}${g.ram.time ? ' ' + g.ram.time : ''}`) : 'لم تُحدَّد بعد'}</small></div>${M.ramMay(g.id) && !M.groupOff(g) ? `<button class="btn-2 btn-s" data-rdates="${esc(g.id)}">${inWin(g, R) ? 'تعديل' : 'حدّدها'}</button>` : ''}</div>` : ''}`; };
  const wire = (root) => { $$('[data-live]', root).forEach(b => b.onclick = () => askLive(b.dataset.live).catch(e => toast(e.message, 'err'))); $$('[data-rdates]', root).forEach(b => b.onclick = () => askDates(b.dataset.rdates)); };

  /* ---------- في الحصّة ---------- */
  // محوران مقترحان بلمسة، بحسب محطّة يوم الحصّة، إن لم يُختر شيء
  function titles(form, date) {
    const R = M.ramOf(date, 7, 7), a = $('[name=axis_1]', form), b = $('[name=axis_2]', form); if (!R || !a || !b || a.disabled || a.value || b.value) return;
    const s = staOf(date, R), [x, y] = (s ? [s.open, s.ax[0]] : ['fitr', 'thabat']).map(ax), p = document.createElement('p'); p.className = 'rm-sg';
    p.innerHTML = `المقترح لهذا الأسبوع: ${esc(x.t)}، ثمّ ${esc(y.t)}. <button type="button" class="btn-link">خذ المقترح</button>`;
    $('button', p).onclick = () => { a.value = x.t; b.value = y.t; [a, b].forEach(e => e.dispatchEvent(new Event('change', { bubbles: true }))); p.remove(); }; a.closest('fieldset').append(p);
    // مسوّدة استُعيدت أو اختيار باليد: لا حاجة إلى المقترح
    const chk = () => { if (a.value || b.value) p.remove(); }; form.addEventListener('change', chk); setTimeout(chk, 500); setTimeout(chk, 1500);
  }
  // النشاط التكميليّ توأمة: بطاقتها واحدة للناديين، فتُربط ولا تُكرَّر
  async function twin(box, type, s) {
    if (!box) return; if (type !== 'توأمة') { box.innerHTML = ''; return; }
    const l = (await M.rowsOf('activities').catch(() => [])).filter(a => a.org_by === 'twin' && a.status !== 'ملغى' && [a.group_id, a.group2].includes(s.group_id) && Math.abs(new Date(a.start) - new Date(s.date)) < 31 * 864e5).sort((x, y) => Math.abs(new Date(x.start) - new Date(s.date)) - Math.abs(new Date(y.start) - new Date(s.date))), a = l[0];
    box.innerHTML = a ? `<div class="rm-l"><div><b>${esc(a.title)}</b><small>${esc([wd(a.start), O.orgT(a), a.status].join(' · '))}</small></div><button type="button" class="btn-2 btn-s" data-go="activity" data-arg="${esc(a.id)}">بطاقة التوأمة</button></div>`
      : `<div class="rm-l"><div><b>للتوأمة بطاقة واحدة يشترك فيها الناديان</b><small>تُنشأ مرّة، وتظهر عندهما معًا.</small></div>${O.canPropose() ? '<button type="button" class="btn-2 btn-s" data-tw>أنشئ البطاقة</button>' : ''}</div>`;
    const b = $('[data-tw]', box); if (b) b.onclick = () => O.newActivity({ org: 'twin', gid: s.group_id, date: s.date });
  }

  const make = (s, R, cid) => { const [f, z] = range(s, R), d = today() > f ? today() : M.plusDays(f, 3); return O.newActivity({ org: 'club', cid, kind: s.kind, title: s.t, date: d > z ? z : d, time: s.time, ram: `${R.y}-${s.k}`, goals: [s.open, ...s.ax].map(k => ax(k).aim) }); };
  // رابط مادّة المحطّة: تضعه الإدارة مرّة، ويراه المربّون كلّهم
  const askLink = (s) => modal({ title: `مادّة ${s.t}`, body: `${field('الرابط', 'url', { value: st().ramx?.[s.k] || '', placeholder: 'https://', dir: 'ltr' })}<p class="muted" style="margin:0">رابط الملفّ أو المجلّد. ويُترك فارغًا لإزالته.</p>`,
    actions: [{ label: 'حفظ', run: async (b) => { const u = M.fixUrl(vals(b).url); await api.put('/config/ward', { ramx: { ...st().ramx, [s.k]: u || undefined } }); await M.loadRefs(); toast('حُفظ'); M.render(); } }] });

  /* ---------- «مهامّي» والرئيسيّة ---------- */
  async function pending() {
    const out = [], R = M.ramOf(today(), 21, 7); if (!R) return out;
    // ما ينظّمه النادي من المحطّات: يُذكَّر به رئيسه قبل موعده بأسبوعين
    const boss = O.canPropose() && !M.readOnly() ? st().clubs.filter(c => O.isHead(c.id) && M.has('club_manager')) : [];
    if (boss.length) { const acts = await M.rowsOf('activities').catch(() => []); for (const c of boss) for (const s of STA.filter(s => s.kind)) { const [f, z] = range(s, R);
      if (today() >= M.plusDays(f, -14) && today() <= z && !acts.some(a => O.actOf(a, c.id) && inSta(a, s, R))) { out.push({ g: 'ram', t: `خطّط: ${s.t}`, s: `${s.when}، من ${M.dt(f)} إلى ${M.dt(z)}`, urg: today() >= f ? 'warn' : '', run: () => make(s, R, c.id) }); break; } } }
    if (today() < M.plusDays(R.from, -10) || today() > R.to) return out;
    const mine = myG(), open = today() < M.plusDays(R.to, -6);
    if (open) for (const g of mine) if (!inWin(g, R) && M.ramMay(g.id)) out.push({ g: 'ram', t: `حدّد مواعيد ${g.name} في رمضان`, s: 'حصّتان أو ثلاث غير اليوم المعتاد', urg: M.inRam(today()) ? 'bad' : 'warn', run: () => askDates(g.id) });
    const lead = await O.leadsOf().catch(() => O.isHead), bare = open ? actG().filter(g => lead(g.club_id) && !mine.includes(g) && !inWin(g, R)) : [];
    if (bare.length) out.push({ g: 'ram', t: bare.length === 1 ? `${bare[0].name} بلا مواعيد في رمضان` : `${bare.length === 2 ? 'فوجان' : bare.length < 11 ? `${bare.length} أفواج` : `${bare.length} فوجًا`} بلا مواعيد في رمضان`, s: 'اعتمد المقترح لها دفعة واحدة، أو حدّدها فوجًا فوجًا', urg: 'warn', view: 'ramadan' });
    if (M.inRam(today()) && mine.length) { const lv = await M.rowsOf('living').catch(() => []); for (const g of mine) { const x = M.liveOf(g.id, lv); if (x.late) out.push({ g: 'ram', t: `معايشة ${g.name} في رمضان`, s: liveTxt(x), urg: '', run: () => askLive(g.id) }); } }
    return out;
  }
  const hub = () => { const R = near(); if (!R || today() > R.to) return ''; const n = Math.round((new Date(R.from) - new Date(today())) / 864e5);
    return `<button class="ops-hub" data-tg="ramadan"><span class="ops-hub-k">${icon('moon')} ${esc(R.label)}</span><b>${n > 1 ? `بقي عليه ${n === 2 ? 'يومان' : n < 11 ? `${n} أيّام` : `${n} يومًا`}` : n === 1 ? 'غدًا إن شاء الله' : `${M.hijri(today()).split(' ')[0]} رمضان`}</b><span class="muted">مواعيد الأفواج، والمحاور، والمعايشة، والإفطار الجماعيّ.</span></button>`; };

  /* ---------- الصفحة ---------- */
  M.route('ramadan', async (view) => {
    const R = near() || M.ramOf(today(), 355), t0 = today(), G = actG();
    const [live, ses, acts] = await Promise.all([api.get('/living').catch(() => []), M.rowsOf('sessions').catch(() => []), M.rowsOf('activities').catch(() => [])]);
    const clubs = [...new Set(G.map(g => g.club_id))], bare = G.filter(g => !inWin(g, R) && M.ramMay(g.id)), over = t0 > R.to;
    const lv = (g) => M.liveOf(g.id, live, t0 < R.from ? R.from : over ? R.to : t0), done = (g) => ses.filter(s => s.group_id === g.id && s.month_label === R.label).length;
    const seen = acts.filter(a => a.status !== 'ملغى' && O.actVisible(a)).sort((a, b) => a.start.localeCompare(b.start)), ev = seen.filter(a => a.org_by === 'twin' && a.start >= R.from && a.start <= R.to);
    const acLi = (a) => `<li><button class="btn-link" data-go="activity" data-arg="${esc(a.id)}"><b>${esc(a.title)}</b></button><small>${esc([wd(a.start), a.time, O.orgT(a), a.status].filter(Boolean).join(' · '))}</small></li>`;
    const cur = STA.find(s => t0 <= range(s, R)[1]), axP = (a, lead) => `<details class="opt"><summary>${lead ? `<small class="muted">${lead}</small> ` : ''}${esc(a.t)}</summary><div><p>${esc(a.aim)}</p><p><b>سؤال للحوار:</b> ${esc(a.q)}</p><p><b>عمل:</b> ${esc(a.act)}</p><p class="muted">${esc(a.ref)}</p></div></details>`;
    const sta = (s) => { const [f, z] = range(s, R), l = s.kind ? seen.filter(a => inSta(a, s, R)) : [], n = s.kind ? 0 : G.filter(g => g.ram?.y === R.y && g.ram.dates.some(d => d >= f && d <= z)).length, u = st().ramx?.[s.k];
      return `<details class="opt rm-st" ${s === cur ? 'open' : ''} data-s="${s.k}"><summary><b>${esc(s.t)}</b> <small class="muted">${esc(s.when)}</small>${t0 >= f && t0 <= z ? ' <span class="tag ok">الآن</span>' : ''}</summary><div>
        <p class="muted">من ${esc(wd(f))} إلى ${esc(wd(z))}${s.kind ? '' : `. ${n ? `أفواج موعدها فيه: ${n} من ${G.length}` : 'لا فوج موعده فيه بعد'}`}.</p>
        ${axP(ax(s.open), 'الكلمة التوجيهيّة:')}${s.ax.map(k => axP(ax(k), 'المحور:')).join('')}${s.fun ? `<p>ثمّ ${esc(s.fun)}.</p>` : ''}
        ${l.length ? `<ul class="nr-list">${l.map(acLi).join('')}</ul>` : ''}
        <div class="rm-b">${s.kind && O.canPropose() && t0 <= z ? `<button class="${l.length ? 'btn-link' : 'btn-2 btn-s'}" data-mk="${s.k}">${l.length ? 'أضف نشاطًا آخر' : 'أنشئ النشاط'}</button>` : ''}${u ? `<a class="btn-link" href="${esc(u)}" target="_blank" rel="noopener">افتح المادّة</a>` : ''}${st().admin && !M.readOnly() ? `<button class="btn-link" data-lk="${s.k}">${u ? 'تغيير رابط المادّة' : 'أضف رابط المادّة'}</button>` : ''}</div></div></details>`; };
    const li = (g) => { const x = lv(g), n = done(g), next = g.ram?.y === R.y && g.ram.dates.find(d => d >= t0 && !ses.some(s => s.group_id === g.id && s.date === d));
      return `<li class="rm-g"><div><b>${esc(g.name)}</b> <span class="muted">${esc(g.level || '')}</span>
        <small>${inWin(g, R) ? esc(`${g.ram.dates.map(wd).join('، ')} · ${g.ram.slot}${g.ram.time ? ' ' + g.ram.time : ''}`) : '<span class="tag warn">بلا مواعيد</span>'}</small>
        ${t0 < R.from ? '' : `<small>${inWin(g, R) ? `سُجّلت ${n} من ${g.ram.dates.length}${next ? `، والقادمة ${esc(wd(next))}` : ''} · ` : ''}المعايشة ${x.n} من ${x.min}</small>`}</div>
        <div class="sb-a">${M.ramMay(g.id) && !over ? `<button class="${inWin(g, R) ? 'btn-link' : 'btn-2 btn-s'}" data-rdates="${esc(g.id)}">${inWin(g, R) ? 'تعديل المواعيد' : 'حدّدها'}</button>` : ''}${t0 >= R.from && !over && !M.readOnly() && M.okGroup(g.id) ? `<button class="btn-2 btn-s" data-live="${esc(g.id)}">سجّل معايشة</button>` : ''}</div></li>`; };
    const set = G.filter(g => inWin(g, R)).length, okL = G.filter(g => { const x = lv(g); return x.n > 0; }).length;
    view.innerHTML = O.head(R.label, `${wd(R.from)} إلى ${wd(R.to)}`) + `
      <section class="nr-next"><div><small>${t0 < R.from ? 'قبل أن يدخل' : over ? 'انقضى' : 'نحن فيه'}</small><h2>${G.length ? (t0 < R.from ? `حُدّدت مواعيد ${set} من ${G.length}` : `سُجّلت معايشة في ${okL} من ${G.length}`) : 'لا أفواج في نطاقك'}</h2>
        <p>حصّتان أو ثلاث بمحاور رمضانيّة، ومعايشة يُستحبّ ألّا تقلّ عن ${times(st().live.r)}. ولا يصل تذكير باليوم المعتاد حتّى ينقضي الشهر.</p></div>
        ${bare.length > 1 && !over ? `<div class="sp"><button data-all>${icon('check')} اعتمد المقترح للباقي (${bare.length})</button></div>` : ''}</section>
      <div class="nr-h"><h3>محطّات البرنامج</h3></div><div class="rm-ax">${STA.map(sta).join('')}</div>
      <div class="nr-h"><h3>الأفواج</h3></div>${clubs.map(c => `${clubs.length > 1 ? `<h4 class="rm-c">${esc(M.clubName(c))}</h4>` : ''}<ul class="nr-list">${G.filter(g => g.club_id === c).map(li).join('')}</ul>`).join('') || '<p class="muted">لا أفواج نشطة.</p>'}
      <div class="nr-h"><h3>التوأمة</h3></div>
      ${ev.length ? `<ul class="nr-list">${ev.map(acLi).join('')}</ul>` : '<p class="muted" style="margin:.2rem 0 .6rem">بين فوجين من مسار واحد في ناديين، ويمكن أن تقوم مقام إحدى حصص الشهر.</p>'}
      ${O.canPropose() && !over ? `<div class="rm-b"><button class="btn-2" data-tw>${icon('plus')} توأمة</button></div>` : ''}
      <div class="nr-h"><h3>محاور أخرى يُختار منها</h3></div><div class="rm-ax">${AXES.slice(10).map(a => axP(a)).join('')}</div>
      <details class="opt" style="margin-top:1rem"><summary>أهداف البرنامج</summary><div><ul>${GOALS.map(g => `<li>${esc(g)}</li>`).join('')}</ul></div></details>
      <p class="muted" style="margin-top:1.4rem">أيّام الشهر محسوبة بالتقويم، والعبرة بالرؤية. فإن تقدّم يومًا أو تأخّر ضبطته الإدارة من «الإعدادات»، بند التاريخ الهجريّ.</p>`;
    wire(view);
    const day = t0 > R.from ? t0 : M.plusDays(R.from, 9), tb = $('[data-tw]', view), ab = $('[data-all]', view);
    $$('[data-mk]', view).forEach(b => b.onclick = () => make(STA.find(s => s.k === b.dataset.mk), R)); $$('[data-lk]', view).forEach(b => b.onclick = () => askLink(STA.find(s => s.k === b.dataset.lk)));
    if (tb) tb.onclick = () => O.newActivity({ org: 'twin', date: day });
    if (ab) ab.onclick = () => { const L = bare.map(g => ({ g, d: M.ramSuggest(g, R, 3) })).filter(x => x.d.length > 1);
      modal({ title: 'مواعيد مقترحة للباقي', body: `<ul class="nr-list" style="margin-top:0">${L.map(({ g, d }) => `<li><b>${esc(g.name)}</b><small>${esc(d.map(wd).join('، '))} · ${M.ramSlot(g)}</small></li>`).join('')}</ul><p class="muted">ويبقى لكلّ مربٍّ أن يعدّل موعد فوجه.</p>`,
        actions: [{ label: 'اعتمادها', run: async () => { let n = 0; for (const { g, d } of L) { await api.put(`/groups/${g.id}/ram`, { dates: d, slot: M.ramSlot(g) }); n++; } await M.loadRefs(); toast(`حُدّدت مواعيد ${n} من الأفواج`); M.render(); } }] }); };
  });
  M.ramadan = { AXES, STA, line, wire, titles, twin, pending, hub };
})();
