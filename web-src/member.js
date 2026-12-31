/* =====================================================================
   مُرتقى — حساب المتربّي (الموقع وحده، لا نسخة Claude)
   • صفحة المتربّي: وِرده يومًا بيوم، وإرساله إلى مربّيه، وحضوره، وموعد لقائه، وما طُلب منه.
     حسابه ليس عضوًا في المنظومة، فلا يُحمَّل له التطبيق؛ وكلّ ما يصله من murtaqa_mine (web-src/member.sql).
   • جهة المربّي: رابط الحساب، والمراجعة، ونقل ما رُوجع إلى كشف الحصّة. وجهة من يقود النادي: نسب الأفواج وحدها.
   ===================================================================== */
window.MurtaqaMember = (() => {
  const M = Murtaqa, C = window.MurtaqaCloud, { esc } = M;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LEVELS = ['رواسي', 'رسوخ'];
  const ERR = { 'mb closed': 'راجع مربّيك هذا الأسبوع، فلا يُعدَّل بعد المراجعة.', 'mb week': 'انتهى هذا الأسبوع وبدأ غيره. أعد فتح الصفحة.', 'mb level': 'حساب المتربّي لمستويَي رواسي ورسوخ وحدهما، ولمن حالته «نشط».',
    'mb guardian': 'أكّد أنّه بلغ 18 سنة أوّلًا.', 'mb age': 'تاريخ ميلاده في بطاقته يدلّ على أنّه دون 18 سنة. إن كان خطأً فصحّحه في بطاقته، وإلّا فسجّل أنت وِرده في كشف الحصّة.', 'mb linked': 'لهذا المتربّي حساب مربوط من قبل.', 'mb note': 'اكتب ملاحظة تبيّن له سبب الإعادة.' };
  const call = async (fn, body) => { try { return await C.rpcOrg(fn, body); }
    catch (e) { const k = Object.keys(ERR).find(x => String(e.message).includes(x)); throw k ? Object.assign(new Error(ERR[k]), { mb: k }) : e; } };
  const toD = (s) => new Date(s + 'T00:00:00'), pad = (n) => String(n).padStart(2, '0');
  const add = (s, n) => { const d = toD(s); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const diff = (a, b) => Math.round((toD(a) - toD(b)) / 864e5);

  /* ---------- شبكة الأسبوع: هي نفسها التي في كشف الحصّة ---------- */
  const norm = (items, w = {}) => Object.fromEntries(items.map(it => { const v = w?.[it.key], m = M.modeOf(it);
    return [it.key, m === 'daily' ? Array.from({ length: 7 }, (_, i) => !!(Array.isArray(v) && v[i])) : m === 'percent' ? (M.isP(v) ? { p: v.p } : null) : typeof v === 'number' ? v : null]; }));
  const empty = (w) => Object.values(w).every(v => v === null || (Array.isArray(v) && !v.some(Boolean)));
  function grid(items, w, week, { ro, today } = {}) {
    const days = M.weekDays(week), scale = M.state.scale || M.SCALE_DEFAULT, dis = ro ? 'disabled' : '';
    const td = (i) => today && days[i].date === today ? ' now' : '', later = (i) => today && days[i].date > today;
    return `<div class="wgrid mb-grid"><div class="tw"><table class="wg"><thead><tr><th></th>${days.map((d, i) => `<th class="wd${td(i)}"><span>${esc(d.name)}</span><small>${esc(d.dm)}</small></th>`).join('')}</tr></thead><tbody>
      ${items.map(it => { const m = M.modeOf(it), v = w[it.key];
        if (m === 'daily') return `<tr><th><span class="wlbl">${esc(it.label)}</span> <bdi dir="ltr" class="wcnt" data-c="${esc(it.key)}">${v.filter(Boolean).length}/7</bdi></th>${days.map((d, i) => `<td class="${td(i)}"><button type="button" class="wday${v[i] ? ' on' : ''}" data-k="${esc(it.key)}" data-d="${i}" aria-pressed="${v[i]}" aria-label="${esc(it.label)} · ${esc(d.name)}" ${ro || later(i) ? 'disabled' : ''}></button></td>`).join('')}</tr>`;
        const opt = m === 'percent' ? [100, 75, 50, 25, 0].map(n => [n, n + '٪', v?.p === n]) : scale.map((t, i) => [i, t, v === i]).reverse();
        return `<tr><th><span class="wlbl">${esc(it.label)}</span></th><td colspan="7"><div class="wscale">${opt.map(([n, t, on]) => `<button type="button" class="wsc${on ? ' on' : ''}" data-k="${esc(it.key)}" data-n="${n}" aria-pressed="${on}" ${dis}>${esc(t)}</button>`).join('')}${m === 'percent' && v && ![100, 75, 50, 25, 0].includes(v.p) ? `<span class="tag">${v.p}٪</span>` : ''}</div></td></tr>`; }).join('')}
      </tbody></table></div></div>`;
  }
  function wire(root, items, w, changed) {
    $$('.wday[data-k]', root).forEach(b => b.onclick = () => { const a = w[b.dataset.k], i = +b.dataset.d; a[i] = !a[i]; b.classList.toggle('on', a[i]); b.setAttribute('aria-pressed', a[i]);
      const c = $(`[data-c="${b.dataset.k}"]`, root); if (c) c.textContent = a.filter(Boolean).length + '/7'; changed(); });
    $$('.wsc[data-k]', root).forEach(b => b.onclick = () => { const k = b.dataset.k, n = +b.dataset.n, pc = M.modeOf(items.find(x => x.key === k)) === 'percent', on = pc ? w[k]?.p === n : w[k] === n;
      w[k] = on ? null : pc ? { p: n } : n;
      $$('.wsc', b.parentNode).forEach(x => { const y = x === b && !on; x.classList.toggle('on', y); x.setAttribute('aria-pressed', y); }); $('.tag', b.parentNode)?.remove(); changed(); });
  }

  /* المساعد في صفحة المتربّي: صفحة فوق صفحته، وزرّ الرجوع يعود منها */
  function openLib(root) {
    const y = scrollY, el = document.createElement('main'); el.id = 'mine-lib'; el.className = 'mine-w';
    el.innerHTML = '<div class="mine-top"><b>موادّي</b><button type="button" class="btn-2 btn-s" data-x>رجوع إلى صفحتي</button></div><div data-pane></div>';
    root.hidden = true; root.after(el); window.scrollTo(0, 0); M.lib.research($('[data-pane]', el));
    const pop = () => { const mr = $('#modal-root'); if (mr?.innerHTML && location.hash !== '#lib') { mr.innerHTML = ''; try { history.pushState(null, '', '#lib'); } catch { /* لا سجلّ */ } return; }
      if (location.hash === '#lib') return; removeEventListener('popstate', pop); el.remove(); root.hidden = false; window.scrollTo(0, y); };
    try { history.pushState(null, '', '#lib'); addEventListener('popstate', pop); $('[data-x]', el).onclick = () => history.back(); } catch { $('[data-x]', el).onclick = () => { el.remove(); root.hidden = false; }; }
  }

  /* ===================== صفحة المتربّي ===================== */
  const ST = { draft: ['لم يُرسل بعد', 'mut'], sent: ['أُرسل إلى مربّيك', 'gold'], returned: ['أعاده إليك مربّيك', 'warn'], reviewed: ['راجعه مربّيك', 'ok'] };
  const stTag = (s) => `<span class="tag ${ST[s][1]}">${ST[s][0]}</span>`;
  async function page({ back, account, install }) {
    $('#boot').classList.add('hidden'); $('#mine')?.remove();
    const root = document.createElement('main'); root.id = 'mine'; document.body.insertBefore(root, $('#modal-root'));
    const top = `<header class="mine-top"><div><b class="display">مُرتقى</b><small>${esc(C.orgNow()?.name || '')}</small></div>
      <span class="mine-acts">${back ? '<button type="button" class="btn-2 btn-s" data-back>العودة إلى عملي</button>' : ''}<button type="button" class="btn-2 btn-s" data-inst>تثبيت</button><button type="button" class="btn-2 btn-s" data-acc>حسابي</button></span></header>`;
    const bind = () => { const b = $('[data-back]', root); if (b) b.onclick = back; $('[data-inst]', root).onclick = install; $('[data-acc]', root).onclick = account; };
    const msg = (t, s) => { root.innerHTML = top + `<div class="card"><h3 style="margin-top:0">${t}</h3><p>${s}</p><button type="button" onclick="location.reload()">أعد المحاولة</button></div>`; bind(); };
    root.innerHTML = top + '<div class="card"><p class="muted" style="margin:0">جارٍ فتح صفحتك…</p></div>'; bind();
    let d; try { d = await C.mine(); } catch (e) { return msg('تعذّر فتح صفحتك', esc(e.message)); }
    if (!d) return msg('لم يعد هذا الحساب مربوطًا', 'اطلب من مربّيك رابطًا جديدًا لحسابك.');
    if (d.off) return msg('حسابك متوقّف الآن', 'حساب المتربّي يعمل ما دمت في فوج من مستوى رواسي أو رسوخ. راجع مربّيك.');
    M.state.ward = (Array.isArray(d.config?.items) && d.config.items.length ? d.config.items : M.WARD_DEFAULT).map(it => ({ ...it, mode: M.modeOf(it) }));
    M.state.scale = Array.isArray(d.config?.scale) && d.config.scale.length >= 2 ? d.config.scale : M.SCALE_DEFAULT;
    if (d.config?.hijri) M.state.hijri = +d.config.hijri || 0;
    const items = M.wardFor(d.level), rec = (w) => d.wards.find(x => x.week === w);
    // الأسبوع الماضي يبقى مفتوحًا ما لم يراجعه المربّي
    const old = d.wards.find(x => x.week < d.week && x.week >= add(d.week, -13) && x.status !== 'reviewed')?.week || (d.wards.some(x => x.week < d.week && x.week >= add(d.week, -7)) ? null : add(d.week, -7));
    let sel = d.week, w, timer = 0, busy = null, ver = 0;
    const dk = (k) => `mq_draft|mine|${C.uid()}|${C.orgId()}|${k}`;
    const local = (k) => { try { return JSON.parse(localStorage.getItem(dk(k)) || 'null'); } catch { return null; } };
    const mdt = (s) => M.dt(s);
    const say = (t, k = '') => { const e = $('[data-say]', root); if (e) { e.textContent = t; e.className = 'mine-say ' + k; } };

    async function save(send) {
      clearTimeout(timer); timer = 0;
      if (busy) await busy.catch(() => {});
      const k = sel, v = ++ver, body = JSON.parse(JSON.stringify(w));
      say(send ? 'جارٍ الإرسال…' : 'جارٍ الحفظ…');
      busy = call('murtaqa_mine_save', { week: k, ward: body, send: !!send });
      try {
        const r = await busy; if (v === ver && !timer) try { localStorage.removeItem(dk(k)); } catch { /* لا تخزين */ }
        let x = rec(k); if (!x) { x = { week: k }; d.wards.push(x); d.wards.sort((a, b) => b.week.localeCompare(a.week)); } Object.assign(x, { ward: body, status: r.status, pct: r.pct }); C.mineKeep(d);
        if (!timer) say('حُفظ', 'ok'); return true;
      } catch (e) {
        if (e.mb) { try { localStorage.removeItem(dk(k)); } catch { /* لا تخزين */ } M.toast(e.message, 'err'); setTimeout(() => location.reload(), 2200); }
        else say(e.offline ? 'لا اتّصال: بقي في هاتفك، ويُحفظ حين يعود الإنترنت' : e.message, 'bad');
        return false;
      } finally { busy = null; }
    }
    const touch = () => { try { localStorage.setItem(dk(sel), JSON.stringify(w)); } catch { /* لا تخزين */ } say('…'); clearTimeout(timer); timer = setTimeout(() => save(), 700); };
    addEventListener('online', () => { if (local(sel)) save(); });

    const bar = (p) => `<span class="mine-bar"><i style="width:${p || 0}%"></i></span><b dir="ltr">${p == null ? '—' : p + '٪'}</b>`;
    function paint() {
      const x = rec(sel), st = x?.status || 'draft', ro = st === 'reviewed', kept = ro ? null : local(sel);
      w = norm(items, kept || x?.ward);
      // في رمضان مواعيده وحدها، وقبله وبعده اليوم المعتاد
      const rd = (d.meeting?.ram?.dates || []).find(y => y >= d.today), wk = d.meeting?.day && !M.inRam(d.week) && !(rd && rd < d.week), on = wk ? d.week : rd;
      const meet = on ? `${esc(wk ? M.fixDay(d.meeting.day) : M.dayOf(on))}${on === d.today ? ' (اليوم)' : ' ' + esc(mdt(on))}` : '';
      const past = d.wards.filter(y => y.week !== d.week && y.status !== 'draft').slice(0, 8), pres = d.attendance.filter(a => a.state === 'حاضر' || a.state === 'متأخر').length;
      root.innerHTML = top + `
        <section class="mine-hi"><h1>السلام عليكم، ${esc(d.name)}</h1><p>${esc(d.group)}${d.club ? ' · ' + esc(d.club) : ''}${d.mentors?.length ? ` · مع ${esc(d.mentors.join('، '))}` : ''}</p></section>
        ${meet ? `<div class="card mine-meet"><b>اللقاء القادم: ${meet}</b><span>${[wk ? d.meeting.time : [d.meeting.ram.slot, d.meeting.ram.time].filter(Boolean).join(' '), d.meeting.place].filter(Boolean).map(esc).join(' · ')}</span></div>` : ''}
        ${d.ask?.txt ? `<div class="card mine-ask"><h3>المطلوب منك</h3><p>${esc(d.ask.txt)}</p></div>` : ''}
        <div class="card"><header><h3>وِرد المحاسبة</h3><div class="sp">${stTag(st)}</div></header>
          ${old ? `<div class="chips" style="margin-bottom:.6rem"><button type="button" class="chip${sel === d.week ? ' on' : ''}" data-w="${d.week}">هذا الأسبوع</button><button type="button" class="chip${sel === old ? ' on' : ''}" data-w="${old}">الأسبوع الماضي</button></div>` : ''}
          ${x?.note ? `<div class="msg ${st === 'returned' ? 'err' : 'ok'} mine-note"><b>كتب لك مربّيك:</b> ${esc(x.note)}</div>` : ''}
          ${grid(items, w, sel, { ro, today: d.today })}
          ${ro ? '<p class="muted mine-tip">راجعه مربّيك، فلا يُعدَّل. ويبدأ أسبوعك الجديد بعد اللقاء.</p>'
            : `<p class="muted mine-tip">سجّل ما كان كما كان: تعرف به حالك وتستدرك، ولا تُقارَن فيه بأحد. ${st === 'sent' ? 'وصل إلى مربّيك، ولك أن تكمله أو تصحّحه إلى أن يراجعه، ويصله ما تغيّره.' : 'وما تؤشّره يُحفظ وحده، ولا يراه مربّيك حتى ترسله.'}</p>
              <div class="mine-send">${st === 'sent' ? '' : `<button type="button" data-send>${st === 'returned' ? 'أعد إرساله إلى مربّيك' : 'أرسله إلى مربّيك'}</button>`}<span class="mine-say" data-say role="status"></span></div>
              ${st !== 'sent' && d.meeting?.day ? '<p class="muted mine-tip">أرسله قبل اللقاء، ليراجعه مربّيك معك.</p>' : ''}`}</div>
        ${past.length ? `<div class="card"><h3 style="margin-top:0">أسابيعي السابقة</h3><ul class="mine-past">${past.map(y => `<li><span>${'إلى ' + esc(mdt(y.week))}</span>${bar(y.pct)}</li>`).join('')}</ul></div>` : ''}
        ${d.attendance.length ? `<div class="card"><header><h3>حضوري</h3><div class="sp"><span class="tag">${pres} من ${d.attendance.length}</span></div></header><ul class="mine-att">${d.attendance.map(a => `<li><span>${esc(mdt(a.date))}</span><span class="tag ${a.state === 'حاضر' ? 'ok' : a.state === 'غائب' ? 'bad' : 'warn'}">${esc(a.state)}</span></li>`).join('')}</ul></div>` : ''}
        ${M.lib?.research && C.texts ? `<div class="card mine-lib"><h3>موادّي</h3><p>كُلّفتَ بكلمة أو مادّة؟ ابحث في موضوعها في كتب أهل العلم، كتابةً أو بصوتك.</p><button type="button" class="btn-2" data-lib>ابحث في موضوع</button></div>` : ''}
        <p class="mine-foot"><a href="privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a></p>`;
      bind(); const lb = $('[data-lib]', root); if (lb) lb.onclick = () => openLib(root); if (ro) return;
      wire(root, items, w, touch);
      $$('[data-w]', root).forEach(b => b.onclick = async () => { if (b.dataset.w === sel) return; if (timer) await save(); sel = b.dataset.w; paint(); });
      if (st !== 'sent') $('[data-send]', root).onclick = async (e) => { const b = e.currentTarget;
        if (empty(w) && !(await M.confirmBox('لم تؤشّر شيئًا في هذا الأسبوع. أترسله كما هو؟', { title: 'وِرد فارغ', yes: 'نعم، أرسله', no: 'أعود إليه' }))) return;
        b.disabled = true; try { localStorage.setItem(dk(sel), JSON.stringify(w)); } catch { /* لا تخزين */ }
        if (await save(true)) { M.toast('أُرسل إلى مربّيك'); paint(); } else b.disabled = false; };
      if (kept) save();
    }
    paint();
    // عاد إلى الصفحة بعد غياب: قد يكون المربّي راجع وِرده
    let seen = Date.now(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (timer) save(); return; } if (Date.now() - seen > 3e5 && !timer && !busy) { seen = Date.now(); location.reload(); } });
  }

  /* ===================== جهة المربّي ===================== */
  const fits = (g) => !!g && LEVELS.includes(g.level) && !!C?.rpcOrg;
  const may = (gid) => !M.readOnly() && fits(M.state.groups.find(g => g.id === gid)) && (M.canManageGroup(gid) || (M.has('mentor') && M.okGroup(gid)));
  let sumAt = 0, sumV = null;
  const summary = () => { const mine = M.state.groups.some(g => fits(g) && M.okGroup(g.id)); if (!mine) return Promise.resolve([]);
    if (sumV && Date.now() - sumAt < 6e4) return sumV; sumAt = Date.now(); sumV = call('murtaqa_mb_summary').then(x => x || []); sumV.catch(() => { sumV = null; }); return sumV; };
  const stale = () => { sumV = null; };

  // الأيّام بتواريخها: وِرد المتربّي قد ينتهي في غير يوم الحصّة إن قُدّمت أو أُخّرت
  function align(ws, date, items) {
    const near = ws.filter(x => Math.abs(diff(x.week, date)) <= 3).sort((a, b) => Math.abs(diff(a.week, date)) - Math.abs(diff(b.week, date)))[0]; if (!near) return null;
    const n = norm(items, near.ward);
    if (near.week !== date) for (const it of items) if (M.modeOf(it) === 'daily') n[it.key] = M.weekDays(date).map(({ date: dd }) => ws.some(x => { const i = 6 - diff(x.week, dd); return i >= 0 && i < 7 && !!x.ward?.[it.key]?.[i]; }));
    return n;
  }
  // رُوجع بعد أن سُجّلت الحصّة: يُنقل إلى كشفها إن خلا فيه وِرده
  async function toSession(gid, x, all, items) {
    const ss = (await M.api.get('/sessions?group_id=' + encodeURIComponent(gid))).filter(s => Math.abs(diff(s.date, x.week)) <= 3 && s.rows?.[x.member]?.state && !Object.keys(s.rows[x.member].ward || {}).length);
    if (!ss[0]) return; const r = ss[0].rows[x.member], ward = align(all.filter(y => y.member === x.member && y.status === 'reviewed'), ss[0].date, items);
    if (ward) await M.api.put('/sessions/' + ss[0].id, { rows: [{ member_id: x.member, state: r.state, note: r.note, ward }] });
  }
  const waitT = (n) => n === 1 ? 'وِرد ينتظر مراجعتك' : n === 2 ? 'وِردان ينتظران مراجعتك' : n < 11 ? `${n} أوراد تنتظر مراجعتك` : `${n} وِردًا ينتظر مراجعتك`;
  const names = (members) => Object.fromEntries(members.map(m => [m.id || m.member_id, m.full_name]));
  // مراجعة ما أُرسل، واحدًا بعد واحد
  function review(g, r, nm, list, done) {
    const items = M.wardFor(g.level), x = list[0]; if (!x) return done?.();
    const next = () => review(g, r, nm, list.slice(1), done), dates = M.weekDays(x.week);
    const act = (ok) => async (b) => { const note = $('[name=mbnote]', b).value.trim(); if (!ok && !note) throw new Error(ERR['mb note']);
      const a = await call('murtaqa_mb_review', { member: x.member, week: x.week, ok, note, seen: x.seen }); stale();
      if (a !== 'ok') { M.toast(a === 'changed' ? 'عدّل المتربّي وِرده قبل قليل. افتحه من جديد لترى آخر ما كتبه.' : 'لم يعد هذا الوِرد في انتظار المراجعة.', 'err'); done?.(); return; }
      x.status = ok ? 'reviewed' : 'returned'; x.note = note;
      if (ok && !done?.session) await toSession(g.id, x, r.wards, items).catch(() => {});
      M.toast(ok ? 'رُوجع' : 'أُعيد إليه بملاحظتك'); setTimeout(next, 0); };
    M.modal({ title: 'وِرد ' + (nm[x.member] || ''), body: `<p class="muted" style="margin:0 0 .5rem">من ${esc(dates[0].name)} ${esc(dates[0].dm)} إلى ${esc(dates[6].name)} ${esc(dates[6].dm)}${x.pct == null ? '' : ` · ${x.pct}٪`}${list.length > 1 ? ` · وبعده ${list.length - 1}` : ''}</p>
        ${grid(items, norm(items, x.ward), x.week, { ro: true })}
        <div class="field" style="margin-top:.7rem"><label for="mbnote">كلمة له (يقرؤها المتربّي)</label><textarea id="mbnote" name="mbnote" maxlength="600" placeholder="تشجيع أو تنبيه؛ وتلزم إن أعدته إليه">${esc(x.status === 'sent' ? '' : x.note || '')}</textarea></div>`,
      actions: [{ label: 'راجعته', run: act(true) }, { label: 'أعده إليه', cls: 'btn-2', run: act(false) }] });
  }

  // رابط الحساب: لمتربٍّ واحد، ويُستعمل مرّة واحدة
  function account(m, link, done) {
    if (link === 'on') return M.modal({ title: 'حساب ' + m.full_name, body: '<p style="margin-top:0">حسابه مربوط ببطاقته: يملأ وِرده من هاتفه ويرسله إليك.</p><p class="muted" style="margin-bottom:0">إن ضاع بريده أو رُبط بحساب غيره فافصله، ثمّ أعطه رابطًا جديدًا. يبقى ما راجعته من وِرده، ويُحذف ما لم تراجعه.</p>',
      actions: [{ label: 'افصل الحساب', cls: 'btn-danger', run: async () => { await call('murtaqa_member_unlink', { member: m.id }); stale(); M.toast('فُصل الحساب'); done?.(); } }] });
    M.modal({ title: 'حساب ' + m.full_name, body: `<p style="margin-top:0">يفتح المتربّي الرابط من هاتفه هو، ويسجّل ببريده، فيملأ وِرده بنفسه ثمّ يرسله إليك لتراجعه. ولا يرى ملاحظاتك الخاصّة ولا شيئًا عن زملائه.</p>
        ${link === 'code' ? '<p class="msg info">أُعطي رابطًا لم يستعمله بعد. والرابط الجديد يُبطل القديم.</p>' : ''}
        <label class="mb-ok"><input type="checkbox" name="mbok"> <span>بلغ 18 سنة، ووليّه موافق على فتح الحساب إن كان دون 19 (سنّ الرشد).</span></label><div data-link></div>`,
      actions: [{ label: link === 'code' ? 'أنشئ رابطًا جديدًا' : 'أنشئ الرابط', run: async (b) => {
        const c = $('[name=mbok]', b); if (!c.checked) throw new Error(ERR['mb guardian']);
        const code = await call('murtaqa_member_code', { member: m.id, guardian: true }), url = `${location.origin}${location.pathname}?mb=${C.orgId()}.${code}`;
        const txt = `رابط حسابك في مُرتقى يا ${m.full_name}. افتحه من هاتفك وسجّل ببريدك. يعمل مرّة واحدة، فلا ترسله إلى غيرك.`;
        const canShare = !!navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent);
        const box = $('[data-link]', b); box.innerHTML = `<div class="msg ok mb-link"><b>الرابط جاهز</b><bdi dir="ltr" class="mb-url">${esc(url)}</bdi><span class="mb-btns">${canShare ? '<button type="button" class="btn-s" data-sh>أرسله إليه</button>' : ''}<button type="button" class="btn-2 btn-s" data-cp>انسخه</button></span><small>أرسله إلى ${esc(m.full_name)} وحده في رسالة خاصّة، ولا تفتحه أنت. يعمل مرّة واحدة وتنتهي مدّته بعد 14 يومًا.</small></div>`;
        if (canShare) $('[data-sh]', box).onclick = () => navigator.share({ title: 'مُرتقى', text: txt, url }).catch(() => {});
        $('[data-cp]', box).onclick = async (e) => { const x = e.currentTarget; try { await navigator.clipboard.writeText(txt + '\n' + url); x.textContent = 'نُسخ'; } catch { prompt('انسخ الرابط:', url); } };
        c.checked = false; c.closest('label').remove(); $('.modal .foot [data-i="0"]')?.remove(); done?.(true); return true; } }] });
  }
  async function forMember(m) { let r; try { r = await call('murtaqa_mb_group', { g: m.group_id }); } catch (e) { return M.toast(e.message, 'err'); } if (r?.issue) account(m, r.links[m.id]); }
  const LT = { on: ['له حساب', 'ok'], code: ['أُعطي الرابط', 'gold'], old: ['انتهى الرابط', 'warn'] };
  function accounts(g, r, members, done) {
    M.modal({ title: 'حسابات المتربّين', body: `<p class="muted" style="margin-top:0">لكلّ متربٍّ رابط يخصّه. ومن لا هاتف له تسجّل أنت وِرده في كشف الحصّة كما كان.</p><ul class="mb-list">${members.map(m => { const l = r.links[m.id];
      return `<li><b>${esc(m.full_name)}</b>${l ? `<span class="tag ${LT[l][1]}">${LT[l][0]}</span>` : ''}<button type="button" class="btn-link" data-m="${esc(m.id)}">${l === 'on' ? 'إدارة' : l ? 'رابط جديد' : 'أعطه رابطًا'}</button></li>`; }).join('')}</ul>`,
      onOpen: (b) => $$('[data-m]', b).forEach(x => x.onclick = () => account(members.find(m => m.id === x.dataset.m), r.links[x.dataset.m], done)) });
  }
  const sumLine = (s) => `${s.sent} من ${s.linked} أرسلوا هذا الأسبوع${s.last_pct == null ? '' : ` · الأسبوع الماضي: ${s.last_pct}٪ (${s.last_sent} من ${s.linked})`}`;

  // بطاقة «محاسبة المتربّين» في صفحة الفوج
  async function groupCard(box, g, members) {
    if (!box || !fits(g) || !members.length) return;
    let r; try { r = await call('murtaqa_mb_group', { g: g.id }); } catch { return; }
    if (!r || !box.isConnected) return;
    const again = () => { if (box.isConnected) groupCard(box, g, members); }, nm = names(members), on = members.filter(m => r.links[m.id] === 'on'), acc = r.issue && !M.readOnly() ? '<button type="button" class="btn-2 btn-s" data-acc>حسابات المتربّين</button>' : '';
    const wireAcc = () => { const b = $('[data-acc]', box); if (b) b.onclick = () => accounts(g, r, members, again); };
    if (!on.length) { if (!acc) return; box.innerHTML = `<div class="card mb-thin"><span>يمكن للمتربّي أن يملأ وِرده من هاتفه ثمّ يرسله إليك لتراجعه.</span>${acc}</div>`; return wireAcc(); }
    if (r.role === 'lead') { const s = (await summary().catch(() => [])).find(x => x.id === g.id); if (!s || !box.isConnected) return;
      box.innerHTML = `<div class="card"><header><h3>محاسبة المتربّين</h3><div class="sp">${acc}</div></header><p style="margin:0">${sumLine(s)}</p>${s.need.length ? `<p style="margin:.4rem 0 0"><b>لم يرسلوا أسبوعين متتاليين:</b> ${s.need.map(esc).join('، ')}</p>` : ''}</div>`; return wireAcc(); }
    const wait = r.wards.filter(x => x.status === 'sent' && nm[x.member]).sort((a, b) => a.week.localeCompare(b.week));
    const cur = (m) => r.wards.find(x => x.member === m.id && x.week > add(r.week, -7));
    box.innerHTML = `<div class="card"><header><h3>محاسبة المتربّين</h3><div class="sp">${wait.length ? `<span class="tag gold">${waitT(wait.length)}</span>` : ''}${acc}</div></header>
      ${wait.length ? '<p style="margin:0 0 .6rem"><button type="button" data-rev>راجعها الآن</button></p>' : ''}
      <ul class="mb-list">${on.map(m => { const x = cur(m); return `<li><b>${esc(m.full_name)}</b><span class="tag ${!x ? 'mut' : x.status === 'reviewed' ? 'ok' : x.status === 'sent' ? 'gold' : 'warn'}">${!x ? 'لم يرسل بعد' : x.status === 'reviewed' ? 'راجعته' : x.status === 'sent' ? 'ينتظر مراجعتك' : 'أعدته إليه'}</span>${x ? `<bdi dir="ltr">${x.pct == null ? '—' : x.pct + '٪'}</bdi><button type="button" class="btn-link" data-one="${esc(m.id)}">${x.status === 'sent' ? 'راجع' : 'عرض'}</button>` : ''}</li>`; }).join('')}</ul>
      <div class="field" style="margin:.7rem 0 0"><label for="mb-ask">المطلوب من المتربّين هذا الأسبوع (يظهر في صفحاتهم)</label><textarea id="mb-ask" maxlength="600" placeholder="حفظ، أو قراءة، أو إحضار شيء إلى اللقاء">${esc(r.ask || '')}</textarea></div>
      <button type="button" class="btn-2 btn-s" data-ask hidden>احفظ المطلوب</button></div>`;
    wireAcc();
    const rv = $('[data-rev]', box); if (rv) rv.onclick = () => review(g, r, nm, wait, again);
    $$('[data-one]', box).forEach(b => b.onclick = () => { const x = cur(on.find(m => m.id === b.dataset.one));
      if (x.status !== 'returned') return review(g, r, nm, [x], again);
      const it = M.wardFor(g.level); M.modal({ title: 'وِرد ' + nm[x.member], body: grid(it, norm(it, x.ward), x.week, { ro: true }) + `<p><b>ملاحظتك له:</b> ${esc(x.note || '')}</p><p class="muted" style="margin:0">ينتظر أن يعدّله ويعيد إرساله.</p>` }); });
    const a = $('#mb-ask', box), sv = $('[data-ask]', box); a.oninput = () => { sv.hidden = a.value.trim() === (r.ask || ''); };
    sv.onclick = async () => { sv.disabled = true; try { await call('murtaqa_mb_ask', { g: g.id, txt: a.value }); r.ask = a.value.trim(); sv.hidden = true; M.toast(r.ask ? 'حُفظ، ويراه المتربّون في صفحاتهم' : 'أُزيل المطلوب'); } catch (e) { M.toast(e.message, 'err'); } sv.disabled = false; };
  }
  // كشف الحصّة: ما راجعه المربّي يُملأ في خانة من لم يُسجَّل وِرده، وما لم يراجعه يُنبَّه إليه
  async function session(s, rows, box, put) {
    if (!box || !rows.length || !fits(M.state.groups.find(g => g.id === s.group_id))) return;
    let r; try { r = await call('murtaqa_mb_group', { g: s.group_id }); } catch { return; }
    if (r?.role !== 'review' || !r.wards.length || !box.isConnected) return;
    const g = M.state.groups.find(x => x.id === s.group_id), items = M.wardFor(g.level), nm = names(rows);
    const of = (id) => align(r.wards.filter(x => x.member === id && x.status === 'reviewed'), s.date, items);
    const draw = (user) => { if (!box.isConnected) return; let n = 0; for (const x of rows) { const v = of(x.member_id); if (v && put(x.member_id, v, user)) n++; }
      const wait = r.wards.filter(x => x.status === 'sent' && nm[x.member] && Math.abs(diff(x.week, s.date)) <= 3);
      const full = rows.filter(x => of(x.member_id)).length; if (!wait.length && !full) { box.innerHTML = ''; return; }
      box.innerHTML = `<div class="msg info mb-ses">${full ? `<span>وِرد ${M.memCount(full)} مأخوذ ممّا راجعته، ويُحفظ مع الحصّة.</span>` : ''}${wait.length ? `<span>${waitT(wait.length)}.</span><button type="button" class="btn-s" data-rev>راجعها الآن</button>` : ''}</div>`;
      const b = $('[data-rev]', box); if (b) b.onclick = () => { const done = () => draw(true); done.session = true; review(g, r, nm, wait, done); }; };
    draw(false);
  }
  // حصيلة الأفواج في «متابعة المتربّين»
  async function summaryCard(box) {
    const l = await summary().catch(() => []); if (!box?.isConnected || !l.length) return;
    box.innerHTML = `<div class="card"><h3 style="margin-top:0">محاسبة المتربّين في الأفواج</h3><ul class="mb-list wide">${l.map(s => `<li><button type="button" class="btn-link" data-g="${esc(s.id)}">${esc(s.name)}</button><span>${sumLine(s)}</span>${s.need.length ? `<span class="tag warn">يحتاجون متابعة: ${s.need.map(esc).join('، ')}</span>` : ''}</li>`).join('')}</ul></div>`;
    $$('[data-g]', box).forEach(b => b.onclick = () => M.go('group', b.dataset.g));
  }
  const waiting = async () => (await summary()).filter(s => s.role === 'review' && +s.wait && (M.state.scope?.groups || []).includes(s.id));
  return { page, waitT, groupCard, session, summaryCard, waiting, forMember, may };
})();
