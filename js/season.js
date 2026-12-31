/* مُرتقى — مناسبات الموسم: ما يصلح موضوعًا للكلمة التوجيهيّة في أسبوعه، والعطل الرسميّة المقترحة.
   اقتراح لا إلزام: يظهر سطرًا في الحصّة، ولا يُسأل عنه أحد. والهجريّ محسوب بتقويم المنظومة نفسه (core.js). */
(() => {
  const M = Murtaqa, { $, $$, esc, today } = M;
  // h: شهر هجريّ ويومه، وd: شهر ميلاديّ ويومه
  const DAYS = [
    { h: [1, 1], t: 'أوّل السنة الهجريّة', w: 'الهجرة: ترك ما تحبّ لما هو خير، والأخذ بالأسباب مع التوكّل.' },
    { h: [1, 10], t: 'عاشوراء', w: 'يوم نجّى الله فيه موسى وقومه، وصيامه يكفّر السنة التي قبله (صحيح مسلم). ويحسن التذكير به قبله بأيّام.' },
    { h: [3, 12], t: 'المولد النبويّ', w: 'السيرة: ماذا نعرف عنه ﷺ، وبمَ نقتدي به هذا الأسبوع؟' },
    { h: [7, 27], t: 'ذكرى الإسراء والمعراج', w: 'المسجد الأقصى ومكانته، والصلاة التي فُرضت في تلك الليلة. وتعيين الليلة بهذا التاريخ مشهور لا مقطوع به.' },
    { h: [8, 15], t: 'منتصف شعبان: استعداد لرمضان', w: 'كان ﷺ يكثر الصيام في شعبان (متّفق عليه): ما الذي تبدأ به من الآن؟' },
    { h: [10, 1], t: 'عيد الفطر', w: 'الفرح بتمام الطاعة، وصلة الرحم.' },
    { h: [12, 1], t: 'عشر ذي الحجّة', w: 'العمل الصالح فيها أفضل منه في غيرها (صحيح البخاري): عمل واحد يلتزمه كلّ متربٍّ.' },
    { h: [12, 9], t: 'يوم عرفة', w: 'صيامه يكفّر سنتين (صحيح مسلم)، ويوم دعاء.' },
    { h: [12, 10], t: 'عيد الأضحى', w: 'قصّة إبراهيم وإسماعيل عليهما السلام: التسليم لأمر الله.' },
    { d: [10, 17], t: 'مظاهرات 17 أكتوبر 1961', w: 'التضحية في الغربة، والثبات على الهويّة.' },
    { d: [11, 1], t: 'أوّل نوفمبر 1954', w: 'القلّة المؤمنة والقرار الصعب.' },
    { d: [12, 11], t: 'مظاهرات 11 ديسمبر 1960', w: 'أثر الموقف الجماعيّ.' },
    { d: [2, 18], t: 'يوم الشهيد', w: 'ثمن ما ننعم به، وأمانة من جاء بعدهم.' },
    { d: [2, 24], t: 'ذكرى تأميم المحروقات 1971', w: 'السيادة: أن نملك قرارنا وما في أيدينا.' },
    { d: [3, 19], t: 'عيد النصر 1962', w: 'ثمرة الصبر الطويل.' },
    { d: [4, 16], t: 'يوم العلم', w: 'ابن باديس وأثر العلم في نهضة أمّة.' },
    { d: [4, 20], t: 'اللسان والهويّة', w: 'تنوّع الألسنة آية، والدين يجمع.' },
    { d: [5, 1], t: 'عيد العمّال', w: 'شرف العمل وكسب اليد.' },
    { d: [5, 8], t: 'مجازر 8 ماي 1945', w: 'الوعي بالتاريخ: لماذا نحفظ ما جرى؟' },
    { d: [7, 5], t: 'عيد الاستقلال', w: 'الأمانة بعد التحرّر: ماذا نبني؟' },
    { d: [8, 20], t: 'يوم المجاهد', w: 'هجوم الشمال القسنطينيّ 1955 ومؤتمر الصومام 1956: الإقدام والتنظيم معًا.' }
  ];
  // مناسبات مدّة من يوم إلى يوم، مرتّبة
  const between = (from, to) => { const out = []; for (let d = from, i = 0; d <= to && i < 420; d = M.plusDays(d, 1), i++) { const h = M.hjParts(d), m = +d.slice(5, 7), y = +d.slice(8, 10);
    for (const x of DAYS) if (x.h ? h && h.m === x.h[0] && h.d === x.h[1] : x.d[0] === m && x.d[1] === y) out.push({ ...x, date: d }); } return out; };

  // في الحصّة: مناسبة الأيّام الستّة القادمة، أو ما مضى قبل يومين
  function hint(form, date) {
    const a = $('[name=guiding_word]', form); if (!a || !M.isDate(date) || a.value.trim()) return; const l = between(M.plusDays(date, -2), M.plusDays(date, 6)).slice(0, 2); if (!l.length) return;
    const p = document.createElement('div'); p.className = 'rm-sg ssn'; p.innerHTML = l.map((x, i) => `<p><b>${esc(x.t)}</b> <span class="muted">${esc(M.dt(x.date))}</span><br>${esc(x.w)} <button type="button" class="btn-link" data-i="${i}">اكتبها في الكلمة</button></p>`).join('');
    $$('[data-i]', p).forEach(b => b.onclick = () => { const x = l[+b.dataset.i]; a.value = `${x.t}: ${x.w}`; a.dispatchEvent(new Event('input', { bubbles: true })); p.remove(); a.focus(); }); a.closest('.field').append(p);
    const chk = () => { if (a.value.trim()) p.remove(); }; a.addEventListener('input', chk); setTimeout(chk, 500); setTimeout(chk, 1500);
  }
  // في رزنامة الأنشطة: ما بقي من الموسم، مطويًّا
  const list = () => { const l = between(today(), M.plusDays(today(), 200)); return l.length ? `<details class="opt" style="margin-top:1rem"><summary>مناسبات قادمة في الموسم</summary><div><ul class="nr-list" style="margin-top:0">${l.map(x => `<li><b>${esc(x.t)}</b> <small>${esc(M.dt(x.date, 1))}</small><small>${esc(x.w)}</small></li>`).join('')}</ul></div></details>` : ''; };

  // العطل الرسميّة القادمة: بلمسة تُملأ الخانات، ثمّ يراجعها من يضيفها
  const OFF = [{ d: [1, 1], t: 'رأس السنة الميلاديّة', n: 1 }, { d: [1, 12], t: 'ينّاير', n: 1 }, { d: [5, 1], t: 'عيد العمّال', n: 1 }, { d: [7, 5], t: 'عيد الاستقلال', n: 1 }, { d: [11, 1], t: 'أوّل نوفمبر', n: 1 },
    { h: [1, 1], t: 'أوّل محرّم', n: 1 }, { h: [1, 10], t: 'عاشوراء', n: 1 }, { h: [3, 12], t: 'المولد النبويّ', n: 1 }, { h: [10, 1], t: 'عيد الفطر', n: 3 }, { h: [12, 10], t: 'عيد الأضحى', n: 3 }];
  const nextOff = () => { const out = []; for (let d = today(), i = 0; i < 366; d = M.plusDays(d, 1), i++) { const h = M.hjParts(d); for (const x of OFF) if (x.h ? h && h.m === x.h[0] && h.d === x.h[1] : x.d[0] === +d.slice(5, 7) && x.d[1] === +d.slice(8, 10)) out.push({ t: x.t, from: d, to: M.plusDays(d, x.n - 1) }); }
    return out.filter(x => !(M.state.off || []).some(o => o.from <= x.to && o.to >= x.from)).slice(0, 5); };
  let offs = [];
  const offChips = () => { offs = nextOff(); return offs.length ? `<p class="muted" style="margin:0 0 .4rem">القريبة منها، أو اكتب غيرها:</p><div class="chips" style="margin-bottom:.8rem">${offs.map((x, i) => `<button type="button" class="chip" data-of="${i}">${esc(x.t)} · ${esc(M.dt(x.from))}</button>`).join('')}</div>` : ''; };
  const offWire = (b) => $$('[data-of]', b).forEach(k => k.onclick = () => { const x = offs[+k.dataset.of], many = x.from !== x.to; $$('[data-of]', b).forEach(z => z.classList.toggle('on', z === k));
    $(`[data-span] [data-sv=${many ? 'many' : 'one'}]`, b).click(); for (const [n, v] of [['name', x.t], ['from', x.from], ['to', many ? x.to : '']]) { const i = $(`[name="${n}"]`, b); i.value = v; ['input', 'change'].forEach(e => i.dispatchEvent(new Event(e, { bubbles: true }))); } });

  M.season = { between, hint, list, offChips, offWire };
})();
