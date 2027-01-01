/* مُرتقى — الصفحات */
(() => {
  const M = Murtaqa;
  const { api, esc, $, $$, today, pct, nz, bar, icon, toast, modal, field, area, select, vals } = M;

  const stat = (k, v, s = '', cls = '') =>
    `<div class="stat ${cls}"><div class="k">${esc(k)}</div><div class="v">${esc(String(v))}</div>
     ${s ? `<div class="s">${esc(s)}</div>` : ''}</div>`;
  const stateTag = (st) => {
    const c = st === 'حاضر' ? 'ok' : st === 'غائب' ? 'bad' : st === 'غائب بعذر' ? 'warn' : st === 'متأخر' ? 'gold' : 'mut';
    return `<span class="tag ${c}">${esc(st || 'لم يُسجَّل')}</span>`;
  };
  const head = (title, sub, actions = '') => `<div class="phead">
    <div><h1>${esc(title)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
    ${actions ? `<div class="sp">${actions}</div>` : ''}</div>`;
  const empty = (t, s, add) => `<div class="empty"><b>${esc(t)}</b>${esc(s || '')}${add ? M.addBtn(add, s) : ''}</div>`;

  /* ---------- من يحتاج متابعة ---------- */
  function alertsTable(list, { showGroup = true, limit = 0 } = {}) {
    const rows = limit ? list.slice(0, limit) : list;
    return `<div class="tw"><table class="stack"><thead><tr><th>المتربّي</th>${showGroup ? '<th>الفوج</th>' : ''}
      <th>السبب</th><th>آخر حضور</th><th>آخر متابعة</th><th>المهمّة</th></tr></thead><tbody>
      ${rows.map(a => `<tr>
        <td><button class="btn-link" data-prof="${esc(a.id)}"><b>${esc(a.full_name)}</b></button></td>
        ${showGroup ? `<td class="muted">${esc(a.group_name)}<div style="font-size:var(--t1)">${esc(a.club_name)}</div></td>` : ''}
        <td>${a.reasons.map(r => `<span class="tag ${r === 'تُوبع حديثًا' ? 'ok' : /متتالي/.test(r) ? 'bad' : 'warn'}">${esc(r)}</span>`).join(' ')}</td>
        <td class="muted">${esc(M.dt(a.last_seen) || 'لم يحضر')}</td>
        <td class="muted">${a.last_followup ? esc(M.dt(a.last_followup)) : '<span class="tag mut">لا متابعة</span>'}</td>
        <td>${a.task ? `<span class="tag gold">عند ${esc(a.task.assignee_name)}${a.task.due ? ' · حتى ' + esc(M.dt(a.task.due)) : ''}</span>`
          : M.readOnly() ? '<span class="muted">—</span>'
          : `<button class="btn-2 btn-s" data-assign-task="${esc(a.id)}" data-nm="${esc(a.full_name)}" data-g="${esc(a.group_id)}"
              data-why="${esc(a.reasons.filter(r => r !== 'تُوبع حديثًا').join('، '))}">إسناد متابعة</button>`}</td>
      </tr>`).join('')}</tbody></table></div>
      ${limit && list.length > limit ? `<p class="muted" style="margin:.6rem 0 0;font-size:var(--t1)">و${list.length - limit} غيرهم.</p>` : ''}`;
  }
  const bindProfiles = (root = document) => {
    $$('[data-prof]', root).forEach(b => b.onclick = () => memberProfile(b.dataset.prof));
    $$('[data-assign-task]', root).forEach(b => b.onclick = () =>
      assignTask({ id: b.dataset.assignTask, full_name: b.dataset.nm, group_id: b.dataset.g }, b.dataset.why));
  };

  /* ---------- مهامّ المتابعة: إسناد، تعديل، إغلاق ---------- */
  async function assignTask(member, reason = '', task = null) {
    const people = await api.get('/tasks/assignees?group_id=' + encodeURIComponent(member.group_id));
    if (!people.length) return toast('لا مربّي لهذا الفوج بعد؛ أضفه من لسان «الطاقم» أو أسنِد إليه حسابًا', 'err');
    const cur = task ? people.findIndex(x => (task.assignee_id && x.id === task.assignee_id) || x.name === task.assignee_name) : 0;
    modal({ title: (task ? 'تعديل مهمّة متابعة · ' : 'إسناد متابعة · ') + member.full_name,
      body: select('من يتولّاها', 'who', people.map((x, i) => ({ v: i, t: `${x.name} (${x.note})` })), Math.max(cur, 0)) +
        field('الموعد', 'due', { type: 'date', min: task ? null : today(), value: task?.due || M.daysAgo(-7) }) +
        (task ? '' : field('السبب', 'reason', { value: reason, placeholder: 'اختر أو اكتب', list: ['غياب متكرّر', 'فتور', 'ظرف عائليّ', 'تراجع في الورد', 'تعثّر في الدراسة'] })) +
        area('توجيه لمن يتولّاها', 'note', task?.note || '', 'ما المطلوب تحديدًا: اتصال بالوليّ، زيارة، لقاء فردي…') +
        `<p class="muted" style="margin:0;font-size:var(--t1)">من له حساب يجدها في «مهامّي» حين يفتح التطبيق. ومن لا حساب له تبقى المهمّة باسمه، ويغلقها عنه المدير.</p>`,
      actions: [{ label: task ? 'حفظ' : 'إسناد', run: async (b) => {
        const v = vals(b), who = people[Number(v.who)];
        const payload = { assignee_id: who.id, assignee_name: who.name, due: v.due, note: v.note };
        if (task) await api.put('/tasks/' + task.id, payload);
        else await api.post('/tasks', { ...payload, member_id: member.id, reason: v.reason });
        toast(task ? 'حُفظت المهمّة' : `أُسندت المتابعة إلى ${who.name}`); M.render();
      } }] });
  }

  function closeTask(t) {
    if (t.kind === 'cell' || t.kind === 'office') return modal({ title: t.kind === 'office' ? 'إنجاز مهمّة' : 'إنجاز توجيه',
      body: `<div class="msg info" style="margin-top:0"><b>التوجيه:</b> ${esc(t.title)}${t.note ? `<br>${esc(t.note)}` : ''}
          <br><span class="muted">${esc(nz(t.reason, ''))}${t.created_by ? ' · ' + esc(t.created_by) : ''}</span></div>
        ${field('تاريخ الإنجاز', 'date', { type: 'date', value: today(), max: today() })}
        ${area('ما الذي أُنجز؟', 'content', '', 'ما الذي فعلته، ومع من، وما النتيجة…')}
        <p class="muted" style="margin:0;font-size:var(--t1)">${t.kind === 'office' ? 'يظهر ما كتبته في الاجتماع القادم تحت «متابعة قرارات الاجتماع السابق».' : 'يظهر ما كتبته لمن وجّهك، وفي تقرير الشهر القادم تحت «ما وُجِّه في التقرير السابق».'}</p>`,
      actions: [{ label: 'حفظ الإنجاز', run: async (b) => {
        const v = vals(b);
        if (!v.content.trim()) throw new Error('اكتب ما أُنجز');
        await api.post(`/tasks/${t.id}/close`, v); toast('سُجِّل الإنجاز'); M.render();
      } }] });
    modal({ title: 'إغلاق المهمّة · ' + t.member_name,
      body: `${t.reason ? `<div class="msg info" style="margin-top:0"><b>السبب:</b> ${esc(t.reason)}${t.note ? `<br><b>التوجيه:</b> ${esc(t.note)}` : ''}</div>` : ''}
        <div class="row">${field('تاريخ المتابعة', 'date', { type: 'date', value: today(), max: today() })}
        ${select('نوعها', 'kind', M.FOLLOW, 'لقاء فردي')}</div>
        ${area('ما الذي جرى؟', 'content', '', 'ماذا قال، وما سبب غيابه، وكيف تفاعل…')}
        ${field('الخطوة التالية', 'next_step', { placeholder: 'اختياري' })}
        <p class="muted" style="margin:0;font-size:var(--t1)">تُحفظ هذه في ملفّ المتربّي متابعةً فرديّة، وتُغلَق المهمّة.</p>`,
      actions: [{ label: 'حفظ وإغلاق', run: async (b) => {
        const v = vals(b);
        if (!v.content.trim()) throw new Error('اكتب ما جرى في المتابعة');
        await api.post(`/tasks/${t.id}/close`, v); toast('أُغلقت المهمّة وسُجّلت المتابعة'); M.render();
      } }] });
  }

  async function cancelTask(t) {
    if (!(await M.confirmBox(t.kind === 'cell' || t.kind === 'office' ? 'إلغاء هذا التوجيه؟ يبقى في السجلّ ملغًى.' : `إلغاء مهمّة متابعة ${t.member_name}؟ تبقى في السجلّ ملغاة.`))) return;
    await api.put('/tasks/' + t.id, { cancel: true }); toast('أُلغيت'); M.render();
  }

  async function editDirective(t) {
    const cid = t.club_id || M.groupOf(t.group_id)?.club_id || '';
    let people = await api.get('/tasks/people?club_id=' + encodeURIComponent(cid)).catch(() => []);
    let cur = people.findIndex(x => t.assignee_id ? x.id === t.assignee_id : x.name === t.assignee_name);
    if (cur < 0) { people = [{ id: t.assignee_id, name: t.assignee_name, note: 'الحاليّ' }, ...people]; cur = 0; }
    modal({ title: 'تعديل التوجيه',
      body: field('التوجيه', 'title', { value: t.title }) +
        select('يتولّاها', 'who', people.map((x, i) => ({ v: i, t: `${x.name} (${x.note})` })), cur) + field('الموعد', 'due', { type: 'date', value: t.due || '' }) +
        area('تفصيل', 'note', t.note || ''),
      actions: [{ label: 'حفظ', run: async (b) => { const { who, ...v } = vals(b), p = people[+who];
        await api.put('/tasks/' + t.id, +who === cur ? v : { ...v, assignee_id: p.id, assignee_name: p.name });
        toast(+who === cur ? 'حُفظ' : `أُسندت إلى ${p.name}`); M.render(); } }] });
  }

  const dueTag = (t) => !t.due ? '<span class="muted">—</span>'
    : t.overdue ? `<span class="tag bad">متأخّرة · ${esc(M.dt(t.due))}</span>`
    : t.due === today() ? `<span class="tag warn">اليوم</span>` : `<span class="muted">${esc(M.dt(t.due))}</span>`;

  function bindTasks(root, tasks) {
    const find = (id) => tasks.find(x => x.id === id);
    $$('[data-tclose]', root).forEach(b => b.onclick = () => closeTask(find(b.dataset.tclose)));
    $$('[data-tedit]', root).forEach(b => b.onclick = () => { const t = find(b.dataset.tedit);
      if (t.kind === 'cell' || t.kind === 'office') return editDirective(t);
      assignTask({ id: t.member_id, full_name: t.member_name, group_id: t.group_id }, '', t); });
    $$('[data-cellrep]', root).forEach(b => b.onclick = () => M.go('cell_report', b.dataset.cellrep));
    $$('[data-tmeet]', root).forEach(b => b.onclick = () => M.go('meeting', b.dataset.tmeet));
    $$('[data-tcancel]', root).forEach(b => b.onclick = () => cancelTask(find(b.dataset.tcancel)));
    $$('[data-tprof]', root).forEach(b => b.onclick = () => memberProfile(b.dataset.tprof));
  }

  /* ---------- بطاقات المتربّين للطباعة ---------- */
  function memberCards(title, members) {
    if (!members.length) return toast('لا متربّين لطباعة بطاقاتهم', 'err');
    const qr = (text) => {
      if (!window.QRCode) return '';
      const box = document.createElement('div');
      try {
        new QRCode(box, { text, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M });
        const c = box.querySelector('canvas');
        return c ? c.toDataURL('image/png') : (box.querySelector('img')?.src || '');
      } catch { return ''; }
    };
    const cards = members.map(m => {
      const src = qr(m.code);
      return `<div class="c"><div class="h">مُرتقى</div>
        ${src ? `<img src="${src}" alt="">` : ''}
        <div class="n">${esc(m.full_name)}</div>
        <div class="g">${esc(nz(m.group_name, ''))}${m.club_name ? ' · ' + esc(m.club_name) : ''}</div>
        <div class="k">${esc(m.code)}</div></div>`;
    }).join('');
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>بطاقات المتربّين · ${esc(title)}</title>
<style>:root{--t0:.72rem;--t1:.8rem;--t2:.88rem;--t3:1rem;--t4:1.25rem;--t5:1.6rem;--t6:2.1rem}
@page{size:A4;margin:10mm}
body{font-family:"Noto Naskh Arabic","Readex Pro",Tahoma,sans-serif;margin:0;color:#16201C}
h1{font-size:15px;margin:0 0 6mm;color:#352B5E}
.w{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm}
.c{border:1.2px solid #352B5E;border-radius:4mm;padding:4mm;text-align:center;break-inside:avoid;height:80mm;display:flex;flex-direction:column;align-items:center;justify-content:space-between}
.h{background:#352B5E;color:#fff;border-radius:2mm;padding:1mm 4mm;font-weight:700;font-size:12px;letter-spacing:.5px}
img{width:34mm;height:34mm}
.n{font-weight:700;font-size:14px}.g{font-size:11px;color:#55605A}
.k{font-family:monospace;font-size:12px;border-top:1px dashed #A67C2E;padding-top:1.5mm;width:100%}
</style></head><body><h1>بطاقات المتربّين · ${esc(title)} (${members.length})</h1><div class="w">${cards}</div></body></html>`;
    M.saveFile(`بطاقات-${title}.html`, html);
  }



  /* ===================== الصلاحيات ===================== */
  M.route('access', async (view) => {
    const [people, reqs, groups, circles] = await Promise.all([
      api.get('/access'), api.get('/access_requests'), api.get('/groups'), api.get('/circles')
    ]);
    const clubs = M.state.clubs, inClub = (id) => clubs.find(c => c.id === id)?.name || '—';
    // مقاعد الأفواج: المربّون والمساعدون كما سجّلتهم الإدارة في كلّ فوج
    const seats = groups.flatMap(g => (g.staff || []).map(s => ({ ...s, group: g })));
    const seatOf = (id) => seats.find(s => s.account_id === id);
    const seatName = (s) => `${s.name} · ${s.role} · ${s.group.name} (${s.group.club_name || '—'})`;
    const seatRole = (s) => s.role === 'مساعد المربّي' ? 'assistant' : 'mentor';
    // اقتراح: مقعدٌ غير مربوط يحمل اسمه جزءًا من اسم الحساب («ياسين» في «أحمد ياسين»)
    const norm = (t) => String(t || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
    const guessSeat = (nm, mail) => {
      const m = String(mail || '').trim().toLowerCase(), byMail = m ? seats.filter(s => !s.account_id && s.email === m) : [];
      if (byMail.length === 1) return byMail[0];
      const n = norm(nm); if (!n) return null;
      const c = seats.filter(s => !s.account_id && norm(s.name) && (n.includes(norm(s.name)) || norm(s.name).includes(n)));
      return c.length === 1 ? c[0] : null; };
    const MENT = ['mentor', 'assistant'], WIDE = ['admin', 'followup', 'club_manager', 'club_deputy', 'club_followup', 'module_lead'], SEAT = [...M.CLUB_HEADS, 'club_deputy', 'quran_head'];
    const has1 = (p, ...r) => M.rolesOf(p).some(x => r.includes(x));
    // ينقصه مكان: فلا يستطيع أن يعمل
    const lacks = (p) => has1(p, 'circle_teacher') && !circles.some(c => (p.circle_ids || []).includes(c.id)) ? 'بلا حلقة: لا يستطيع تسجيل التسميع'
      : has1(p, ...MENT) && !p.group_ids?.length && !has1(p, ...WIDE) ? 'بلا فوج: لا يستطيع تسجيل الحصص'
      : has1(p, ...M.IN_CLUB) && !p.club_id ? 'بلا نادٍ: لا يرى شيئًا' : '';
    const roleTag = (r) => `<span class="tag ${r === 'admin' ? 'gold' : r === 'followup' ? 'mut' : ''}">${esc(M.ROLES[r] || r)}</span>`;
    const names = (l, one, two, few, many) => l.length > 2 ? M.countAr(l.length, one, two, few, many) : l.map(x => esc(x.name)).join('، ');
    const clubOfP = (p) => has1(p, 'admin', 'followup', 'awtad_lead') ? '*' : p.club_id || groups.find(g => (p.group_ids || []).includes(g.id))?.club_id || circles.find(c => (p.circle_ids || []).includes(c.id))?.club_id || '';
    const scopeText = (p) => {
      if (has1(p, 'admin')) return 'كلّ المنظومة';
      const bits = [];
      if (has1(p, 'followup')) bits.push('كلّ النوادي');
      const gs = groups.filter(g => (p.group_ids || []).includes(g.id)), cs = circles.filter(c => (p.circle_ids || []).includes(c.id));
      if (gs.length) bits.push((gs.length > 2 || /^فوج/.test(gs[0].name) ? '' : 'فوج ') + names(gs, '', '', 'أفواج', 'فوجًا'));
      if (has1(p, 'circle_teacher') && cs.length) bits.push(names(cs, '', '', 'حلقات', 'حلقة'));
      if (lacks(p)) bits.push(`<span class="tag bad">${lacks(p)}</span>`);
      const mods = (p.modules || []).filter(k => k !== 'manhal' && !(k === 'zad' && cs.length)).map(k => M.MODULE_KEYS[k]).filter(Boolean);
      if (mods.length && !has1(p, 'followup')) bits.push(mods.length > 3 ? M.countAr(mods.length, '', '', 'مشاريع أخرى', 'مشروعًا آخر') : mods.join('، '));
      return bits.join(' · ');
    };
    const personRow = (p) => `<div class="acr" data-p="${esc(p.id)}"><div><b>${esc(p.name || 'مستخدم')}</b>${p.id === M.state.myId ? ' <span class="tag ok">أنت</span>' : ''} ${M.roleNames(p).map(roleTag).join(' ')}${p.status === 'suspended' ? ' <span class="tag bad">موقوف</span>' : ''}</div>
      <div class="s">${scopeText(p)}${p.account_name && p.account_name !== p.name ? `<div style="font-size:var(--t1)">اسم حسابه: ${esc(p.account_name)}</div>` : ''}${p.email ? `<div style="font-size:var(--t1)"><span dir="ltr">${esc(p.email)}</span></div>` : ''}</div>
      <button class="btn-link" data-edit="${esc(p.id)}">تعديل</button></div>`;

    const tab = sessionStorage.getItem('tab_access') === 'places' ? 'places' : 'people';
    // الأماكن: لكلّ نادٍ رئيسه ومتابعه وأفواجه وحلقاته، ومن يقوم على كلٍّ منها
    const act = people.filter(p => p.status !== 'suspended');
    const placesOf = (c) => [
      { k: 'club_manager', t: 'رئيس النادي', who: act.filter(p => p.club_id === c.id && has1(p, 'club_manager') && !M.isDeputy(p)) },
      ...(act.some(p => p.club_id === c.id && M.isDeputy(p)) ? [{ k: 'club_deputy', t: M.ROLES.club_deputy, who: act.filter(p => p.club_id === c.id && M.isDeputy(p)) }] : []),
      { k: 'club_followup', t: 'متابع النادي', who: act.filter(p => p.club_id === c.id && has1(p, 'club_followup')) },
      // مقعد المدرسة القرآنيّة يظهر حيث الحلقات
      ...(circles.some(x => x.club_id === c.id && x.status !== 'متوقّفة') || act.some(p => p.club_id === c.id && has1(p, 'quran_head')) ? [{ k: 'quran_head', t: M.ROLES.quran_head, main: true, no: 'شاغر', who: act.filter(p => p.club_id === c.id && has1(p, 'quran_head')) }] : []),
      ...groups.filter(g => g.club_id === c.id && !M.groupOff(g)).map(g => ({ k: 'mentor', id: g.id, t: M.grpT(g.name), no: 'بلا مربٍّ', who: act.filter(p => has1(p, ...MENT) && (p.group_ids || []).includes(g.id)),
        main: act.some(p => has1(p, 'mentor') && (p.group_ids || []).includes(g.id)), wait: (g.staff || []).filter(s => !s.account_id).map(s => s.name) })),
      ...circles.filter(x => (x.club_id || '') === c.id && x.status !== 'متوقّفة').map(x => ({ k: 'circle_teacher', id: x.id, t: x.name, no: 'بلا معلّم', who: act.filter(p => has1(p, 'circle_teacher') && (p.circle_ids || []).includes(x.id)), wait: x.teacher ? [x.teacher] : [] }))
    ].map(x => ({ ...x, club: c.id, empty: x.main === undefined ? !x.who.length : !x.main })).filter(x => c.id || x.id);
    const places = [...M.liveClubs().map(c => ({ c, l: placesOf(c) })), { c: { id: '', name: 'حلقات بلا نادٍ' }, l: placesOf({ id: '' }) }].filter(x => x.l.length);
    const gaps = places.reduce((n, x) => n + x.l.filter(y => y.empty).length, 0);

    view.innerHTML = head('الصلاحيات', 'كلٌّ يدخل إلى ما يعنيه وحده',
      `<button class="btn-2" data-go="hub">${icon('back')} المشاريع</button>`) + `

      <div id="mq-push"></div>
      <div id="mq-ai-use"></div>
      ${reqs.length ? `<div class="card" id="acrq"><header><h3>طلبات دخول جديدة (${reqs.length})</h3>${reqs.length > 1 ? '<button class="btn-s" id="rq-many" disabled>أسند المحدَّدين معًا</button>' : ''}</header>
        <p class="muted" style="margin-top:0">سجّل هؤلاء، ولم تُسنَد إليهم صفة بعد.${reqs.length > 1 ? ' ومن كانت صفتهم وناديهم واحدًا فأشّر عليهم وأسندهم دفعة.' : ''}</p>
        ${reqs.map((r, i) => `<div class="ac-rq${reqs.length > 1 ? '' : ' one'}" ${i > 5 ? 'hidden' : ''}>${reqs.length > 1 ? `<input type="checkbox" data-rq="${esc(r.id)}" aria-label="تحديد ${esc(r.name || 'مستخدم')}">` : ''}
          <div><b>${esc(r.name || 'مستخدم')}</b><div class="muted" style="font-size:var(--t1)">${r.email ? `<span dir="ltr">${esc(r.email)}</span> · ` : ''}${esc(M.dt(r.at) || '')}</div>
            ${(() => { const s = guessSeat(r.name, r.email); return !s ? '' : r.email && s.email === r.email.trim().toLowerCase()
              ? `<div style="font-size:var(--t1)"><span class="tag ok">مطابق ببريده</span> <b>${esc(seatName(s))}</b></div>`
              : `<div style="font-size:var(--t1)">لعلّه: <b>${esc(seatName(s))}</b></div>`; })()}</div>
          <div class="a"><button class="btn-s" data-assign="${esc(r.id)}" data-nm="${esc(r.name || '')}" data-em="${esc(r.email || '')}">إسناد</button>
            <button class="btn-link bad" data-rej="${esc(r.id)}">تجاهل</button></div>
        </div>`).join('')}${reqs.length > 6 ? `<button class="btn-link" id="rq-rest">أظهر البقيّة (${reqs.length - 6})</button>` : ''}</div>` : ''}

      <div class="card"><div class="tabs2"><button class="${tab === 'people' ? 'on' : ''}" data-at="people">الأشخاص (${people.length})</button><button class="${tab === 'places' ? 'on' : ''}" data-at="places">النوادي والأفواج${gaps ? ` <span class="tag warn">${gaps} شاغرة</span>` : ''}</button></div>
        ${tab === 'people' ? (people.length ? `<input id="acq" type="search" placeholder="ابحث باسم أو صفة أو نادٍ أو فوج" aria-label="بحث في الحسابات"><div class="ac-t" id="acf" role="group" aria-label="فرز"></div><div id="acl"></div>`
          : empty('لم يُسنَد أحد بعد', 'شارك الرابط مع المربّين؛ من يفتحه يظهر هنا طلبًا فتُسنِد إليه نطاقه.')) : '<div id="acp"></div>'}
        <p class="muted" style="margin:.9rem 0 0;font-size:var(--t1)">
          الإدارة العامة وحدها تملك تعديل هذه الصفحة. ولا يزيل المدير نفسه ولا يغيّر صفته؛ يفعل ذلك مدير آخر.</p>
      </div>`;
    $$('[data-at]').forEach(b => b.onclick = () => { sessionStorage.setItem('tab_access', b.dataset.at); M.render(); });

    /* --- الأشخاص: أقسام بالنادي، وفرز بالصفة، وبحث يصل إلى الواحد من المئات --- */
    const CAP = 25, keepOpen = (key) => { let s; try { s = new Set(JSON.parse(sessionStorage.getItem(key) || '[]')); } catch { s = new Set(); } return s; };
    const track = (box, key) => $$('.ac-sec', box).forEach(d => d.addEventListener('toggle', () => { const s = keepOpen(key); s[d.open ? 'add' : 'delete'](d.dataset.k); sessionStorage.setItem(key, JSON.stringify([...s])); }));
    const FILT = [['all', 'الكلّ', () => true], ['mentor', 'المربّون', (p) => has1(p, 'mentor')], ['assistant', 'المساعدون', (p) => has1(p, 'assistant')], ['teacher', 'معلّمو الحلقات', (p) => has1(p, 'circle_teacher')],
      ['heads', 'الرؤساء والمتابعون', (p) => has1(p, ...SEAT)], ['office', 'أعضاء المكاتب', (p) => has1(p, ...M.OFFICE_ROLES)], ['top', 'المركز', (p) => has1(p, 'admin', 'followup', 'awtad_lead', 'module_lead')],
      ['raheel', 'المتربّون', (p) => has1(p, 'raheel')], ['lacks', 'ينقصه مكان', (p) => p.status !== 'suspended' && !!lacks(p)], ['off', 'موقوف', (p) => p.status === 'suspended']];
    const rank = (p) => Math.min(...M.rolesOf(p).map(r => M.ROLE_ORDER.indexOf(r)).filter(i => i >= 0), 99) + (M.isDeputy(p) ? .5 : 0);
    const blob = new Map(people.map(p => { const c = clubOfP(p), gs = groups.filter(g => (p.group_ids || []).includes(g.id)), cs = circles.filter(x => (p.circle_ids || []).includes(x.id));
      return [p.id, [p.name, p.account_name, p.email, ...M.roleNames(p).map(r => M.ROLES[r]), c && c !== '*' ? 'نادي ' + inClub(c) : '', ...gs.map(g => g.name), ...cs.map(x => x.name), p.status === 'suspended' ? 'موقوف' : 'نشط'].filter(Boolean).join(' ')]; }));
    let q = '', f = sessionStorage.getItem('acf') || 'all'; const shown = new Set();
    const drawPeople = () => {
      const box = $('#acl'); if (!box) return;
      const hit = M.finder(q), found = people.filter(p => hit(blob.get(p.id))), cnt = Object.fromEntries(FILT.map(([k, , t]) => [k, found.filter(t).length]));
      if (f !== 'all' && !people.some(FILT.find(x => x[0] === f)?.[2] || (() => false))) f = 'all';
      const list = found.filter(FILT.find(x => x[0] === f)[2]).sort((a, b) => rank(a) - rank(b) || String(a.name || '').localeCompare(String(b.name || ''), 'ar', { numeric: true }));
      $('#acf').innerHTML = FILT.filter(([k, , t]) => k === 'all' || people.some(t)).map(([k, t]) => `<button type="button" class="chip${f === k ? ' on' : ''}" aria-pressed="${f === k}" data-f="${k}">${t}<b>${cnt[k]}</b></button>`).join('');
      $$('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; sessionStorage.setItem('acf', f); drawPeople(); });
      const secs = [['*', 'على مستوى المنظومة'], ...clubs.map(c => [c.id, c.name]), ['', 'بلا نادٍ']].map(([k, t]) => ({ k, t, l: list.filter(p => { const c = clubOfP(p); return c === k || (k === '' && c && c !== '*' && !clubs.some(x => x.id === c)); }) })).filter(s => s.l.length);
      // قليل أو مطلوب بعينه: مفتوح كلّه. وكثير: أقسام مطويّة يُفتح منها ما يُراد
      const all = list.length <= 12 || secs.length === 1 || !!q.trim(), open = keepOpen('ac_open');
      const rows = (s) => { const few = shown.has(s.k) || s.l.length <= CAP + 5 ? s.l : s.l.slice(0, CAP); return few.map(personRow).join('') + (few.length < s.l.length ? `<button class="btn-link" data-rest="${esc(s.k)}">أظهر البقيّة (${s.l.length - few.length})</button>` : ''); };
      box.innerHTML = secs.map(s => `<details class="ac-sec" data-k="${esc(s.k)}" ${all || open.has(s.k) ? 'open' : ''}><summary>${esc(s.t)}<span class="muted">${M.countAr(s.l.length, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا')}</span></summary><div class="ac-in">${all || open.has(s.k) ? rows(s) : ''}</div></details>`).join('')
        || `<p class="muted" style="margin:.8rem 0">لا أحد بهذا الوصف.${q.trim() ? ' جرّب جزءًا من الاسم أو اسم النادي.' : ''}</p>`;
      const wire = (el) => { $$('[data-edit]', el).forEach(b => b.onclick = () => edit(b.dataset.edit)); $$('[data-rest]', el).forEach(b => b.onclick = () => { shown.add(b.dataset.rest); drawPeople(); }); };
      wire(box);
      // محتوى القسم يُبنى حين يُفتح، فتبقى الصفحة خفيفة ولو كثر الناس
      $$('.ac-sec', box).forEach(d => d.addEventListener('toggle', () => { const i = $('.ac-in', d); if (d.open && !i.innerHTML) { i.innerHTML = rows(secs.find(s => s.k === d.dataset.k)); wire(i); } }));
      if (!all) track(box, 'ac_open');
    };
    if ($('#acq')) $('#acq').oninput = (e) => { q = e.target.value; shown.clear(); drawPeople(); };

    /* --- الأماكن: تبدأ بالفوج أو الحلقة، ثمّ تختار صاحبه --- */
    const drawPlaces = () => {
      const box = $('#acp'); if (!box) return;
      const only = sessionStorage.getItem('acp_gap') === '1' && gaps > 0, open = keepOpen('acp_open'), few = places.length <= 2;
      const L = places.map(x => ({ ...x, l: only ? x.l.filter(y => y.empty) : x.l })).filter(x => x.l.length);
      box.innerHTML = `${gaps ? `<div class="ac-t"><button type="button" class="chip${only ? '' : ' on'}" data-gap="" aria-pressed="${!only}">الكلّ</button><button type="button" class="chip${only ? ' on' : ''}" data-gap="1" aria-pressed="${only}">الشاغرة وحدها<b>${gaps}</b></button></div>` : ''}
        ${L.map(({ c, l }) => { const e = l.filter(x => x.empty).length; return `<details class="ac-sec" data-k="${esc(c.id)}" ${few || only || open.has(c.id) ? 'open' : ''}><summary>${esc(c.name)}<span class="muted">${e ? M.countAr(e, 'مكان شاغر', 'مكانان شاغران', 'أماكن شاغرة', 'مكانًا شاغرًا') : 'مكتمل'}</span></summary>
          ${l.map(x => `<div class="acr pl"><div><b>${esc(x.t)}</b>${x.empty ? ` <span class="tag warn">${x.no || 'شاغر'}</span>` : ''}</div>
            <div class="s">${x.who.map(p => `<button class="btn-link" data-edit="${esc(p.id)}">${esc(p.name || 'مستخدم')}</button>${x.k === 'mentor' && !has1(p, 'mentor') ? ' (مساعد)' : ''}`).join('، ')}${!x.who.length && x.wait?.length ? `المسجَّل فيه: ${x.wait.map(esc).join('، ')}، ولم يُربط بحساب` : ''}</div>
            <button class="btn-link" data-place="${esc([x.k, x.club, x.id || ''].join('|'))}">${x.who.length ? 'أضف' : 'أسند'}</button></div>`).join('')}</details>`; }).join('') || empty('لا نوادي بعد', '', 'club')}`;
      $$('[data-gap]', box).forEach(b => b.onclick = () => { sessionStorage.setItem('acp_gap', b.dataset.gap); drawPlaces(); });
      $$('[data-edit]', box).forEach(b => b.onclick = () => edit(b.dataset.edit));
      $$('[data-place]', box).forEach(b => b.onclick = () => placeForm(...b.dataset.place.split('|')));
      if (!few && !only) track(box, 'acp_open');
    };
    const bodyOf = (p) => ({ name: p.name || '', roles: M.rolesOf(p).filter(r => p.roles?.length || p.role || r !== 'mentor'), club_id: p.club_id || '', group_ids: [...(p.group_ids || [])], circle_ids: [...(p.circle_ids || [])], modules: [...(p.modules || [])], status: p.status || 'active' });
    const placeForm = (k, club, id) => {
      const t = k === 'mentor' ? M.grpT(groups.find(g => g.id === id).name) : k === 'circle_teacher' ? circles.find(c => c.id === id).name : `${M.ROLES[k]} في ${inClub(club)}`;
      const inIt = (p) => k === 'mentor' ? has1(p, ...MENT) && (p.group_ids || []).includes(id) : k === 'circle_teacher' ? has1(p, k) && (p.circle_ids || []).includes(id) : has1(p, k) && p.club_id === club && !(k === 'club_manager' && M.isDeputy(p));
      // الطلبات الجديدة أوّلًا، ثمّ أهل النادي، ثمّ غيرهم
      const L = [...reqs.map(r => ({ id: r.id, name: r.name || 'مستخدم', s: 'طلب دخول جديد', o: 0, r })),
        ...act.filter(p => !inIt(p)).map(p => ({ id: p.id, name: p.name || 'مستخدم', s: M.roleNames(p).map(r => M.ROLES[r]).join('، ') + (clubOfP(p) && clubOfP(p) !== '*' ? ' · ' + inClub(clubOfP(p)) : ''), o: clubOfP(p) === club ? 1 : 2, p }))].sort((a, b) => a.o - b.o || a.name.localeCompare(b.name, 'ar', { numeric: true }));
      if (!L.length) return modal({ title: 'إسناد: ' + t, body: '<p style="margin:0">لا حسابات أخرى بعد. أرسل رابط المنظومة إلى صاحب هذا المكان؛ فإذا سجّل ظهر اسمه هنا.</p>' });
      let pick = null, role = 'mentor';
      modal({ title: 'إسناد: ' + t, body: `${k === 'mentor' ? M.seg('صفته في الفوج', [['mentor', 'المربّي'], ['assistant', 'مساعد المربّي']], 'mentor') : ''}
          <input type="search" id="pkq" placeholder="ابحث بالاسم" aria-label="ابحث بالاسم"><div class="ac-pk" id="pk"></div>`,
        onOpen: (b) => { const draw = () => { const hit = M.finder($('#pkq', b).value), l = L.filter(x => hit(x.name + ' ' + x.s));
            $('#pk', b).innerHTML = l.slice(0, 40).map(x => `<label><input type="radio" name="pk" value="${esc(x.id)}" ${pick === x.id ? 'checked' : ''}><span><b>${esc(x.name)}</b><small>${esc(x.s)}</small></span></label>`).join('') + (l.length > 40 ? `<p class="muted">وغيرهم ${l.length - 40}. اكتب جزءًا من الاسم.</p>` : '') || '<p class="muted">لا أحد بهذا الاسم.</p>';
            $$('[name=pk]', b).forEach(i => i.onchange = () => { pick = i.value; }); };
          $('#pkq', b).oninput = draw; draw(); $$('[data-sv]', b).forEach(x => x.onclick = () => { M.segPick(x); role = x.dataset.sv; }); },
        actions: [{ label: 'إسناد', run: async () => {
          const x = L.find(y => y.id === pick); if (!x) throw new Error('اختر شخصًا من القائمة');
          const rl = k === 'mentor' ? role : k, o = x.p ? bodyOf(x.p) : { name: x.r.name || '', roles: [], club_id: '', group_ids: [], circle_ids: [], modules: [], status: 'active' };
          // نادٍ آخر لصاحب صفة في ناديه: لا يُنقل دون علم من يُسند
          if (club && SEAT.includes(k) && o.club_id && o.club_id !== club && !(await M.confirmBox(`${x.name} في ${inClub(o.club_id)}. بهذا الإسناد ينتقل إلى ${inClub(club)}.`, { title: 'نقل من نادٍ إلى نادٍ', yes: 'انقله', no: 'رجوع' }))) return true;
          if (rl === 'club_manager') o.roles = o.roles.filter(r => r !== 'club_deputy');   // صار رئيسًا بعد أن كان نائبًا
          if (!o.roles.includes(rl)) o.roles = [...o.roles.filter(r => r !== 'raheel' && !(rl === 'mentor' && r === 'assistant' && !o.group_ids.length)), rl];
          if (k === 'mentor') { o.group_ids = [...new Set([...o.group_ids, id])]; if (!o.club_id) o.club_id = club;
            const st = seats.filter(s => !s.account_id && s.group.id === id && seatRole(s) === rl), g1 = guessSeat(x.name, x.r?.email); if (!seatOf(x.id) && g1 && st.some(s => s.id === g1.id)) o.staff_id = g1.id; }
          else if (k === 'circle_teacher') { o.circle_ids = [...new Set([...o.circle_ids, id])]; if (!o.club_id && club) o.club_id = club; }
          else o.club_id = club;
          o.modules = [...new Set([...o.modules, ...(PRESETS.find(z => z.roles[0] === rl)?.mods || [])])];
          await api.put('/access/' + x.id, o); M.render(); toast(`أُسند إلى ${x.name}`);
        } }] });
    };

    /* --- نموذج الإسناد: ماذا يعمل؟ ثمّ أين؟ ولا يظهر إلّا ما يخصّ جوابه --- */
    const PRESETS = [
      { g: 'الأفواج والحلقات', t: 'مربّي فوج', roles: ['mentor'], mods: ['manhal'], need: 'يسجّل حصص أفواجه ومتابعة متربّيها، ولا يرى غيرها.' },
      { g: 'الأفواج والحلقات', t: 'مساعد مربّي', roles: ['assistant'], mods: ['manhal'], need: 'يعين المربّي في تسجيل الحصّة والمتابعة في أفواجه وحدها، ويقترح المتربّين فيُضافون بموافقته.' },
      { g: 'الأفواج والحلقات', t: 'معلّم حلقة قرآنيّة', roles: ['circle_teacher'], mods: ['zad'], need: 'يسجّل التسميع في حلقاته ويضيف طلبتها، ولا يدخل الأفواج التربويّة.' },
      { g: 'قيادة النادي', t: 'رئيس النادي', roles: ['club_manager'], mods: ['manhal', 'awtad'], need: 'يرى ناديه كلّه، ويعتمد تقرير متابعه أو يعيده بملاحظة.' },
      { g: 'قيادة النادي', t: M.ROLES.club_deputy, roles: ['club_deputy'], mods: ['manhal', 'awtad'], need: 'يعين الرئيس ويقوم مقامه إن غاب: له صلاحيّاته نفسها، وما يعتمده يُسجَّل باسمه.' },
      { g: 'قيادة النادي', t: 'متابع النادي', roles: ['club_followup'], mods: ['manhal'], need: 'يتابع أفواج ناديه وحلقاته، ويزورها، ويرفع تقرير المتابعة الشهريّ.' },
      { g: 'قيادة النادي', t: M.ROLES.quran_head, roles: ['quran_head'], mods: ['zad'], need: 'له في حلقات ناديه ما لرئيس النادي: يضيف الحلقات والطلبة ويعدّلها، ويرى التسميع والتقدّم، ويزور المعلّمين. ولا يدخل الأفواج التربويّة.' },
      ...M.OFFICE_ROLES.map(r => ({ g: 'مكتب النادي', t: 'عضو مكتب: ' + M.ROLES[r], roles: [r], mods: [], need: 'يعمل في مكتب ناديه، ولا تُفتح له بيانات الأفواج والمتربّين.' + (r === 'activities' ? ' وهو ممثّل أوتاد في ناديه.' : '') })),
      { g: 'المركز', t: 'المتابع المركزي', roles: ['followup'], mods: Object.keys(M.MODULE_KEYS), club: false, need: 'يرى النوادي كلّها ويضيف ويعدّل ويعتمد التقارير نهائيًّا؛ والحذف والصلاحيات للإدارة العامة.' },
      { g: 'المركز', t: 'مسؤول أوتاد المركزي', roles: ['awtad_lead'], mods: ['awtad'], club: false, need: 'يرى نشاطات الأندية الميدانية كلّها، ويعتمد المبيت والمخيّم.' },
      { g: 'المركز', t: 'متربٍّ (استمارة النزول وحدها)', roles: ['raheel'], mods: [], club: false, need: 'يملأ استمارة النزول ويرى ما ملأه وحده.' }];
    const selfAdm = (p) => !!p.id && p.id === M.state.myId && M.rolesOf(p).includes('admin');
    const chip = (attr, id, on, label, dis = '') => `<label class="chip ${on ? 'on' : ''}"><input type="checkbox" data-${attr}="${esc(id)}" ${on ? 'checked' : ''} ${dis} style="width:auto;margin-inline-end:.3rem">${label}</label>`;
    const formFor = (p = {}, many = 0) => {
      const fresh = !p.id, cur = p.id ? seatOf(p.id) : (p.seat || null), roles = fresh ? (cur ? [seatRole(cur)] : []) : M.roleNames(p);
      const mods = p.modules || ['manhal'], now = PRESETS.findIndex(x => x.roles[0] === roles[0] && roles.length === 1), free = seats.filter(s => !s.account_id || s.account_id === p.id);
      const club0 = p.club_id || (fresh && M.liveClubs().length === 1 ? M.liveClubs()[0].id : ''), gs = [...new Set(PRESETS.map(x => x.g))];
      return `
        ${many ? '' : M.nameField('الاسم واللقب', 'name', { value: cur?.name || p.name || '' })}
        <div class="field"><label for="f_preset">ماذا ${many ? 'يعملون' : 'يعمل'}؟</label>
          <select id="f_preset"><option value="">${roles.length ? (roles.length > 1 ? 'أكثر من صفة' : esc(M.ROLES[roles[0]])) : 'اختر صفته'}</option>${gs.map(g => `<optgroup label="${g}">${PRESETS.map((x, i) => x.g !== g ? '' : `<option value="${i}" ${i === now ? 'selected' : ''}>${esc(x.t)}</option>`).join('')}</optgroup>`).join('')}</select>
          <div class="muted" id="preset-hint" style="font-size:var(--t2);margin-top:.25rem">${now >= 0 ? esc(PRESETS[now].need) : ''}</div></div>
        <div data-for="club">${select('النادي', 'club_id', [{ v: '', t: 'اختر النادي' }, ...M.liveClubs(p.club_id).map(c => ({ v: c.id, t: c.name + (M.clubOff(c.id) ? ' (متوقّف)' : '') }))], club0)}</div>
        ${seats.length && !many ? `<div class="field" data-for="seat"><label for="f_staff_id">اسمه في قائمة الفوج</label>
          <select id="f_staff_id" name="staff_id"><option value="">غير مكتوب في القائمة</option>
          ${free.map(s => `<option value="${esc(s.id)}" ${cur?.id === s.id ? 'selected' : ''}>${esc(seatName(s))}</option>`).join('')}</select>
          <div class="muted" style="font-size:var(--t1);margin-top:.25rem">إن سبق أن كتبتم اسمه مربّيًا أو مساعدًا فاختره، فيُربط بفوجه.</div></div>` : ''}
        <div class="field" data-for="groups"><span class="lb">${many ? 'أفواجهم' : 'أفواجه'}</span><div class="chips" id="gpick">${groups.map(g => chip('g', g.id, (p.group_ids || []).includes(g.id), `${esc(g.name)} <span class="muted ac-club">${esc(g.club_name)}</span>`)).join('')}</div><p class="muted" data-none style="margin:.2rem 0"></p></div>
        ${circles.length ? `<div class="field" data-for="circles"><span class="lb">${many ? 'حلقاتهم' : 'حلقاته'}</span><div class="chips" id="cpick">${circles.map(c => chip('c', c.id, (p.circle_ids || []).includes(c.id), `${esc(c.name)} <span class="muted ac-club">${esc([c.teacher, c.club_id && inClub(c.club_id)].filter(Boolean).join(' · '))}</span>`)).join('')}</div></div>` : ''}
        ${many || fresh ? '' : selfAdm(p) ? '<div class="msg info">هذا حسابك: صفة «الإدارة العامة» وحالته لا يغيّرهما إلا مدير آخر.</div>'
          : select('الحالة', 'status', [{ v: 'active', t: 'نشط' }, { v: 'suspended', t: 'موقوف: لا يدخل، ويبقى سجلّه' }], p.status || 'active') + '<div id="ho-slot"></div>'}
        <details class="opt" data-adv ${roles.length > 1 ? 'open' : ''}><summary>ضبط متقدّم <small>أكثر من صفة، والمشاريع</small></summary>
          <div class="field"><span class="lb">الصفات</span><div class="chips" id="rpick">${M.ROLE_ORDER.map(k => chip('r', k, roles.includes(k), esc(M.ROLES[k]), k === 'admin' && selfAdm(p) ? 'disabled' : '')).join('')}</div></div>
          <div class="field"><span class="lb">المشاريع التي يدخلها</span><div class="chips" id="mpick">${Object.entries(M.MODULE_KEYS).map(([k, t]) => chip('m', k, mods.includes(k), esc(t))).join('')}</div></div>
        </details>`;
    };
    const on = (b, id, at) => $$(`#${id} input:checked`, b).map(i => i.dataset[at]);
    const setChips = (b, id, fn) => $$(`#${id} input:not(:disabled)`, b).forEach(i => { i.checked = fn(i.dataset.r || i.dataset.m || i.dataset.g || i.dataset.c, i.checked); i.closest('.chip')?.classList.toggle('on', i.checked); });
    // ما يخصّ الصفة يظهر، وما لا يخصّها يغيب؛ والأفواج والحلقات للنادي المختار وحده
    const fit = (b) => {
      const roles = on(b, 'rpick', 'r'), club = $('[name=club_id]', b).value, ment = roles.some(r => MENT.includes(r)), teach = roles.includes('circle_teacher'), hideAll = !roles.length;
      const vis = { club: !hideAll && !roles.every(r => ['admin', 'followup', 'awtad_lead', 'raheel'].includes(r)), seat: ment, groups: ment || on(b, 'gpick', 'g').length > 0, circles: teach || on(b, 'cpick', 'c').length > 0 };
      $$('[data-for]', b).forEach(x => { x.hidden = !vis[x.dataset.for]; });
      const oneClub = M.liveClubs().length < 2;
      let n = 0; $$('#gpick input', b).forEach(i => { const g = groups.find(x => x.id === i.dataset.g), s = i.checked || g.club_id === club || oneClub; i.closest('.chip').hidden = !s; $('.ac-club', i.closest('.chip')).hidden = oneClub || g.club_id === club; if (s) n++; });
      const none = $('[data-none]', b); if (none) none.textContent = n ? '' : club ? 'لا أفواج في هذا النادي بعد.' : 'اختر النادي أوّلًا، فتظهر أفواجه.';
      $$('#cpick input', b).forEach(i => { const c = circles.find(x => x.id === i.dataset.c); i.closest('.chip').hidden = !(i.checked || !club || !c.club_id || c.club_id === club); });
    };
    const wireForm = (b) => {
      const pre = $('#f_preset', b), seat = $('#f_staff_id', b), cs = $('[name=club_id]', b);
      pre.addEventListener('change', () => { const x = PRESETS[+pre.value]; if (!x || pre.value === '') return;
        setChips(b, 'rpick', k => x.roles.includes(k)); setChips(b, 'mpick', k => (x.mods.length ? x.mods : ['manhal']).includes(k));
        if (x.club === false) cs.value = '';
        if (!x.roles.some(r => MENT.includes(r))) { setChips(b, 'gpick', () => false); if (seat) seat.value = ''; }
        if (!x.roles.includes('circle_teacher')) setChips(b, 'cpick', () => false);
        $('#preset-hint', b).textContent = x.need; fit(b); });
      seat?.addEventListener('change', () => { const st = seats.find(x => x.id === seat.value); if (!st) return;
        const nm = $('[name=name]', b); if (nm) nm.value = st.name;
        setChips(b, 'rpick', (k, was) => was || k === seatRole(st)); if (!cs.value && st.group.club_id) cs.value = st.group.club_id;
        setChips(b, 'gpick', (k, was) => was || k === st.group.id); fit(b); });
      cs.addEventListener('change', () => fit(b)); $('#rpick', b).addEventListener('change', (e) => { const pair = { club_manager: 'club_deputy', club_deputy: 'club_manager' }[e.target.dataset.r];   // رئيس أو نائب، لا كلاهما
        if (pair && e.target.checked) setChips(b, 'rpick', (k, was) => was && k !== pair); });
      ['rpick', 'gpick', 'cpick'].forEach(id => $('#' + id, b)?.addEventListener('change', () => fit(b)));
      if (seat?.value) seat.dispatchEvent(new Event('change')); fit(b);
    };

    // من يخرج من العمل وفي يده مهامّ مفتوحة: يُختار لكلّ مهمّة من يتولّاها قبل خروجه
    const handHtml = (ts) => !ts.length ? '' : `<div class="card" style="margin:.6rem 0 0"><h3 style="margin:0 0 .3rem">مهامّه المفتوحة (${ts.length})</h3>
      <p class="muted" style="margin:0 0 .5rem;font-size:var(--t2)">اختر من يتولّى كلًّا منها بعده.</p>
      ${ts.map(t => `<div class="field"><label for="ho_${esc(t.id)}">${esc(t.title)}${t.club_name !== '—' ? ` <span class="muted">· ${esc(t.club_name)}</span>` : ''}${t.due ? ` · <span class="${t.overdue ? 'tag bad' : 'muted'}">${esc(M.dt(t.due))}</span>` : ''}</label>
        <select id="ho_${esc(t.id)}" data-ho="${esc(t.id)}"><option value="">اختر</option>${t.people.map((x, i) => `<option value="${i}">${esc(x.name)} (${esc(x.note)})</option>`).join('')}<option value="x">تُلغى المهمّة</option></select></div>`).join('')}</div>`;
    const handCheck = (b) => { if ($$('[data-ho]', b).some(s => !s.value)) throw new Error('اختر من يتولّى كلّ مهمّة من مهامّه المفتوحة'); };
    const handSave = async (b, ts) => { for (const s of $$('[data-ho]', b)) { const t = ts.find(x => x.id === s.dataset.ho), w = t.people[+s.value];
      await api.put('/tasks/' + t.id, s.value === 'x' ? { cancel: true } : { assignee_id: w.id, assignee_name: w.name }); } };
    let hand = [];
    const wireStatus = (p) => { const sel = $('.modal [name=status]'), slot = $('#ho-slot'); hand = []; if (!sel || !p?.id || p.status === 'suspended') return;
      sel.addEventListener('change', async () => {
        if (sel.value !== 'suspended') { slot.innerHTML = ''; return; }
        const btn = $('.modal .foot [data-i]'); btn.disabled = true;
        try { hand = await api.get(`/access/${p.id}/tasks`); if (sel.value === 'suspended') slot.innerHTML = handHtml(hand); } catch (e) { toast(e.message, 'err'); sel.value = 'active'; }
        btn.disabled = false; }); };

    const readForm = (b) => {
      const v = vals(b), roles = on(b, 'rpick', 'r'), group_ids = on(b, 'gpick', 'g'), circle_ids = on(b, 'cpick', 'c'), modules = on(b, 'mpick', 'm');
      if (!roles.length) throw new Error('اختر صفته من «ماذا يعمل؟»');
      if (roles.some(r => MENT.includes(r)) && !roles.some(r => WIDE.includes(r)) && !group_ids.length && !v.staff_id) throw new Error('اختر فوج المربّي؛ فبه يسجّل حصصه وموادّها');
      if (roles.includes('circle_teacher') && !circle_ids.length) throw new Error(circles.length ? 'اختر حلقة المعلّم' : 'أنشئ الحلقة أوّلًا في «الزاد»، ثمّ أسندها إلى معلّمها');
      if (roles.some(r => M.IN_CLUB.includes(r)) && !v.club_id) throw new Error('هذه الصفة تعمل في نادٍ بعينه: اختر النادي');
      return { ...v, staff_id: v.staff_id ?? '', roles, group_ids, circle_ids, modules: modules.length ? modules : [...(roles.some(r => ['circle_teacher', 'quran_head'].includes(r)) ? ['zad'] : []), ...(roles.every(r => ['circle_teacher', 'quran_head', 'raheel'].includes(r)) ? [] : ['manhal'])] };
    };
    const saveFor = async (id, b) => { const v = readForm(b); handCheck(b); await handSave(b, hand); await api.put('/access/' + id, v); M.render(); toast('حُفظ النطاق'); };
    const edit = (id) => { const p = people.find(x => x.id === id); hand = [];
      modal({ wide: true, title: p.name || 'مستخدم', body: formFor(p), onOpen: (b) => wireForm(b),
        actions: [{ label: 'حفظ', run: (bd) => saveFor(p.id, bd) }, ...(p.id === M.state.myId ? [] : [{ label: 'إزالة', cls: 'btn-danger', run: () => { setTimeout(() => remove(p), 0); } }])] }); wireStatus(p); };
    const remove = async (p) => {
      const ts = await api.get(`/access/${p.id}/tasks`).catch(e => { toast(e.message, 'err'); }); if (!ts) return;
      modal({ title: 'إزالة: ' + (p.name || 'مستخدم'), body: `<p style="margin-top:0">لن يدخل بعدها إلى شيء، وتُمحى صفته. فإن كان قد يعود فالأولى إيقافه من «تعديل».</p>${handHtml(ts)}`,
        actions: [{ label: 'إزالة', cls: 'btn-danger', run: async (bd) => { handCheck(bd); await handSave(bd, ts); await api.del('/access/' + p.id); M.render(); toast('أُزيل'); } }] });
    };

    window.MurtaqaCloud?.pushCard?.($('#mq-push'));
    window.MurtaqaCloud?.aiUseCard?.($('#mq-ai-use'));
    drawPeople(); drawPlaces();
    $$('[data-assign]').forEach(b => b.onclick = () => { hand = []; modal({ wide: true,
      title: 'إسناد: ' + (b.dataset.nm || 'مستخدم'), body: formFor({ name: b.dataset.nm, seat: guessSeat(b.dataset.nm, b.dataset.em) }), onOpen: (bd) => wireForm(bd),
      actions: [{ label: 'حفظ', run: (bd) => saveFor(b.dataset.assign, bd) }] }); });
    $('#rq-rest')?.addEventListener('click', (e) => { $$('.ac-rq[hidden]').forEach(x => { x.hidden = false; }); e.target.remove(); });
    // عدّة طلبات بصفة واحدة في مكان واحد
    const mb = $('#rq-many'), sel = () => $$('[data-rq]:checked').map(i => reqs.find(r => r.id === i.dataset.rq));
    $$('[data-rq]').forEach(i => i.onchange = () => { const n = sel().length; mb.disabled = n < 2; mb.textContent = n > 1 ? `أسند المحدَّدين معًا (${n})` : 'أسند المحدَّدين معًا'; });
    if (mb) mb.onclick = () => { const L = sel(); hand = []; modal({ wide: true, title: `إسناد ${M.countAr(L.length, 'شخص', 'شخصين', 'أشخاص', 'شخصًا')} معًا`, body: `<p style="margin-top:0">${L.map(r => esc(r.name || 'مستخدم')).join('، ')}</p>` + formFor({}, L.length), onOpen: (bd) => wireForm(bd),
      actions: [{ label: 'حفظ للجميع', run: async (bd) => { const v = readForm(bd), bad = []; delete v.staff_id;
        for (const r of L) try { await api.put('/access/' + r.id, { ...v, name: r.name || '' }); } catch (e) { bad.push(`${r.name || 'مستخدم'}: ${e.message}`); }
        M.render(); if (bad.length) setTimeout(() => modal({ title: 'بقي من لم يُسنَد', body: `<p style="margin-top:0">أُسند ${L.length - bad.length} من ${L.length}. والباقي أسنده وحده بعد تصحيحه:</p><ul>${bad.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` }), 0); else toast(`أُسند إلى ${M.countAr(L.length, 'شخص', 'شخصين', 'أشخاص', 'شخصًا')}`); } }] }); };
    $$('[data-rej]').forEach(b => b.onclick = async () => {
      if (!(await M.confirmBox('تجاهل هذا الطلب؟'))) return;
      await api.del('/access_requests/' + b.dataset.rej); M.render();
    });
  });

  /* ===================== محرّك الكيانات العامّ ===================== */
  const refCache = {};
  async function refRows(col) {
    if (col === 'clubs') return M.state.clubs;
    if (!refCache[col]) refCache[col] = await api.get('/' + col);
    return refCache[col];
  }
  const refLabel = (rows, id) => {
    const r = rows.find(x => x.id === id);
    if (!r) return '—';
    return r.name || r.full_name || r.title || r.season || '—';
  };
  const qsOf = (o) => {
    const e = Object.entries(o || {}).filter(([, v]) => v);
    return e.length ? '?' + e.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&') : '';
  };

  // قد يتشابه اسمان: يُنبَّه ولا يُمنع. وتبقى النافذة مفتوحة لمن تراجع
  async function sameAsk(first, again) {
    try { await first(); } catch (e) { if (e.code !== 'same_name') throw e;
      if (!(await M.confirmBox(e.message, { title: 'اسم مكرّر', yes: 'شخص آخر، احفظه', no: 'رجوع' }))) return true;
      await again(); }
    return false;
  }
  async function entityPane(box, name, opts = {}) {
    const allF = M.entFields(name), fields = opts.hide ? allF.filter(f => !opts.hide(f)) : allF;
    const label = M.ENT[name].label, one = label.replace(/(^| )ال/g, '$1');   // «إضافة متكوّن» لا «إضافة المتكوّن»
    const rows = await api.get('/' + name + qsOf(opts.filter));
    const refs = {};
    for (const f of fields) if (f.type === 'ref') refs[f.k] = await refRows(f.ref);
    const cols = fields.filter(f => f.col);
    if (opts.sort) rows.sort(opts.sort);
    // سجلّ نادٍ آخر يُقرأ ولا يُغيَّر، ولا يُختار في السجلّ الجديد إلا ناديك
    const mayEdit = opts.mayEdit || ((r) => !fields.some(f => f.k === 'club_id') || M.okClub(r.club_id));
    const choices = (f, v) => opts.choices?.[f.k] ? refs[f.k].filter(x => opts.choices[f.k](x) || x.id === v) : f.ref === 'clubs' ? refs[f.k].filter(x => M.okClub(x.id) || x.id === v) : refs[f.k];
    const firstVal = (f) => f.def === 'club' ? (choices(f).length === 1 ? choices(f)[0].id : M.state.user?.club_id || '') : f.ref === 'circles' && choices(f).length === 1 ? choices(f)[0].id : f.def || '';

    const cell = (r, f) => {
      const v = r[f.k];
      if (v == null || v === '') return '<span class="muted">—</span>';
      if (f.type === 'ref') return esc(refLabel(refs[f.k], v));
      if (f.type === 'date') return esc(M.dt(v) || '—') + (opts.late && opts.late(r) && f.k === 'due' ? ' <span class="tag bad">فات موعده</span>' : '');
      if (f.type === 'select') return `<span class="tag ${/أُنجز|نشط|جاهزة|نُشرت/.test(v) ? 'ok'
        : /متعثّر|متوقّف|منقطع/.test(v) ? 'bad' : 'mut'}">${esc(v)}</span>`;
      return esc(String(v));
    };

    box.innerHTML = `${opts.hideAdd || M.readOnly() ? '' :
        `<div style="margin-bottom:.7rem;display:flex;gap:.5rem;flex-wrap:wrap"><button class="btn-2 btn-s" data-add>${icon('plus')} إضافة ${esc(one)}</button>${opts.extra || ''}</div>`}
      ${rows.length ? `<div class="tw"><table class="stack st1 tight"><thead><tr>
        ${cols.map(f => `<th>${esc(f.t)}</th>`).join('')}${M.readOnly() ? '' : '<th></th>'}</tr></thead><tbody>
        ${rows.map(r => `<tr>${cols.map((f, i) => `<td class="${[f.type === 'select' && 'nl', r[f.k] === 'نشط' && 'px', i && (r[f.k] == null || r[f.k] === '') && 'nil'].filter(Boolean).join(' ')}">${i === 0 ? `<b>${cell(r, f)}</b>` : cell(r, f)}</td>`).join('')}
          ${M.readOnly() ? '' : `<td style="white-space:nowrap">
            ${mayEdit(r) ? `<button class="btn-link" data-eid="${r.id}">تعديل</button>
            <button class="btn-link bad" data-did="${r.id}">حذف</button>` : '<span class="muted">للاطّلاع</span>'}</td>`}</tr>`).join('')}
      </tbody></table></div>` : empty(`لا ${one} بعد`, opts.hideAdd && opts.who ? opts.who : opts.emptyHint || '')}`;

    const formHtml = (r = {}) => { const fs = fields.filter(f => !(f.priv && r.id && opts.noPriv?.(r)) && !(f.k === 'status' && f.x && !r.id)); return fs.filter(f => !f.x).map(f => fieldHtml(f, r)).join('') + M.more(fs.filter(f => f.x).map(f => fieldHtml(f, r)).join(''), !!r.id); };
    const fieldHtml = (f, r) => {
      const v = r[f.k] ?? (opts.filter && opts.filter[f.k]) ?? (r.id ? '' : firstVal(f));
      if (f.type === 'area') return area(f.t, f.k, v);
      if (f.type === 'select') return select(f.t, f.k, ['', ...f.opts], v);
      if (f.type === 'ref') return select(f.t, f.k,
        [{ v: '', t: '—' }, ...choices(f, v).map(x => ({ v: x.id, t: x.name || x.full_name || x.title || x.season }))], v);
      if (f.type === 'clock') return M.timeField(f.t, f.k, v);
      if (f.type === 'days') return M.daysField(f.t, f.k, v);
      return (f.person ? M.nameField : field)(f.t, f.k, { value: v, type: ['number', 'date', 'tel', 'email'].includes(f.type) ? f.type : 'text', min: f.min, max: f.max, ...(f.ph ? { placeholder: f.ph } : {}), required: f.req, list: f.list });
    };

    // موعد الحلقة: الأيّام أوّلًا، ثمّ أموحّد توقيتها أم يختلف، ثمّ خانة واحدة أو خانة لكلّ يوم باسمه
    const formOpen = (b, r = {}) => {
      for (const f of fields) if (f.sug) M.suggest(b, f.k, rows.map(x => x[f.k]));
      if (name !== 'circles') return;
      // بريد المعلّم: ما حاله، وما الذي يكون بعد الحفظ
      const em = $('[name=email]', b), tn = $('[name=teacher]', b), say = (x, t) => x.closest('.field').insertAdjacentHTML('beforeend', `<div class="muted" style="font-size:var(--t1);margin-top:.25rem">${t}</div>`);
      const who = r.id ? teachers.filter(a => (a.circle_ids || []).includes(r.id)).map(a => a.name).filter(Boolean) : [];
      if (who.length && tn) say(tn, `الحساب المسجَّل معلّمًا لهذه الحلقة: ${esc(who.join('، '))}.`);
      if (em) say(em, r.mail === 'ok' ? 'مفعَّل: إذا دخل صاحبه بهذا البريد وجد حلقته أمامه.' : r.mail === 'wait' && !M.state.admin ? 'ينتظر تفعيل الإدارة العامة.'
        : M.state.admin ? 'اختياريّ. إذا دخل بهذا البريد وجد حلقته أمامه، دون طلب ولا موافقة؛ فتأكّد من كتابته.' : 'اختياريّ. تفعّله الإدارة العامة بضغطة، فإذا دخل المعلّم به وجد حلقته أمامه.');
      const dayI = $('[name=day]', b), timeI = $('[name=time]', b), one = timeI.closest('.field'), had = { ...(r.times || {}) }, ask = document.createElement('div'), each = document.createElement('div');
      let by = !!r.times; one.before(ask); one.after(each); each.className = 'dtm';
      const keep = () => $$('[name^=tm_]', each).forEach(i => { had[i.name.slice(3)] = i.value; });
      const draw = () => {
        keep(); const l = M.daysIn(dayI.value), on = by && l.length > 1; one.hidden = on;
        ask.innerHTML = l.length > 1 ? M.seg('هل التوقيت واحد في كلّ الأيّام؟', [['one', 'توقيت موحّد'], ['each', 'يختلف من يوم إلى يوم']], on ? 'each' : 'one') : '';
        each.innerHTML = `<input type="hidden" name="by_day" value="${on ? 1 : ''}">` + (on ? l.map(i => M.timeField('جلسة ' + M.WEEK[i], 'tm_' + i, had[i] ?? timeI.value, '16:00')).join('') : '');
        $$('[data-sv]', ask).forEach(x => x.onclick = () => { keep(); by = x.dataset.sv === 'each'; if (!by && !timeI.value) timeI.value = l.map(i => had[i]).find(Boolean) || ''; draw(); $(`[data-sv=${x.dataset.sv}]`, ask).focus(); });
      };
      draw(); dayI.addEventListener('input', draw);
    };
    const teachers = name === 'circles' ? (await M.rowsOf('access').catch(() => [])).filter(a => a.status !== 'suspended' && M.rolesOf(a).includes('circle_teacher')) : [];
    // الإدارة تفعّل بريد المعلّم مع الحفظ، وغيرها ينتظرها. ورسالة تقول ما كان
    const mailed = async (id, v, was = {}) => { const m = String(v.email || '').trim().toLowerCase();
      if (name !== 'circles' || v.email === undefined || !id || (m === (was.email || '') && !(M.state.admin && was.mail === 'wait'))) return '';
      if (!M.state.admin) return m ? '، والبريد ينتظر تفعيل الإدارة العامة' : '';
      try { const x = await api.post(`/circles/${id}/mail`, {}); return x.how === 'account' ? `، وأُسندت الحلقة إلى حساب ${x.name}` : x.how === 'invite' ? '، وسيجد المعلّم حلقته عند دخوله بهذا البريد' : ''; }
      catch (e) { toast('حُفظت الحلقة، ولم يُفعَّل البريد: ' + e.message, 'err'); return null; } };
    const reload = async () => { delete refCache[name]; await entityPane(box, name, opts); if (opts.after) opts.after(); };
    const addBtn = box.querySelector('[data-add]');
    if (opts.wire) opts.wire(box);
    // سجلّ لا يقوم إلا بغيره (طالب بلا حلقة، حلقة بلا نادٍ): يُفتح طريق إضافة ما ينقص
    const lack = fields.find(f => f.type === 'ref' && f.must && !choices(f).length), KIND = { clubs: 'club', circles: 'circle', centers: 'center' };
    if (addBtn) addBtn.onclick = () => lack ? M.needFirst(KIND[lack.ref], { circles: 'الحلقة تتبع ناديًا.', students: 'الطالب في حلقة.', trainees: 'المتكوّن من نادٍ.', missions: 'الثغر يتبع ناديًا.', sab_places: 'المكان يتبع ناديًا.', centers: 'المركز يتبع ناديًا.', center_staff: 'العضو في مركز.', campers: 'المتربّي في مركز.' }[name] || '') : modal({ title: 'إضافة ' + one, body: formHtml(), onOpen: (b) => formOpen(b),
      actions: [{ label: 'حفظ', run: (b) => save(b) }, ...(['students', 'trainees', 'campers', 'center_staff'].includes(name) ? [{ label: 'حفظ وإضافة المزيد', cls: 'btn-2', run: (b) => save(b, true) }] : [])] });
    const save = async (b, next) => { const v = vals(b); let res; if (await sameAsk(async () => { res = await api.post('/' + name, v); }, () => api.post('/' + name, { ...v, same_ok: 1 }))) return true;
      const ml = await mailed(res?.id, v); await reload(); if (ml !== null) toast((next ? 'أُضيف: ' + (v.full_name || v.name) : 'أُضيف') + ml); if (next) { M.again(b); return true; } };
    $$('[data-eid]', box).forEach(b => b.onclick = () => {
      const r = rows.find(x => x.id === b.dataset.eid);
      modal({ title: 'تعديل ' + label, body: formHtml(r), onOpen: (b) => formOpen(b, r),
        actions: [{ label: 'حفظ', run: async (bd) => { const to = name === 'students' && vals(bd).circle_id !== r.circle_id;
          if (await sameAsk(() => api.put(`/${name}/${r.id}`, vals(bd)), () => api.put(`/${name}/${r.id}`, { ...vals(bd), same_ok: 1 }))) return true; const ml = await mailed(r.id, vals(bd), r); await reload(); if (ml !== null) toast(to ? 'نُقل الطالب، وانتقل محفوظه وحضوره معه' : 'حُفظ' + ml); } }] });
    });
    $$('[data-did]', box).forEach(b => b.onclick = async () => {
      if (!(await M.confirmBox('حذف هذا السجلّ؟'))) return;
      await M.removeDoc(name, b.dataset.did, () => api.del(`/${name}/${b.dataset.did}`), 'حُذف السجلّ'); await reload();
    });
    $$('[data-go]', box).forEach(b => b.onclick = () => M.go(b.dataset.go, b.dataset.arg || null));
  }

  // خانة الهاتف: تختفي كلّها عمّن لا يراها في أيّ نادٍ، وتختفي من تعديل سجلّ لا يرى هاتفه
  const phoneOpt = (kind, clubs, cidOf) => ({ hide: (f) => f.k === 'phone' && !clubs.some(c => M.canSeeContact(kind, c.id)) && !M.canSeeContact(kind, null), noPriv: (r) => !M.canSeeContact(kind, cidOf(r)) });

  // صفحة وحدة بألسنة
  function modulePage(view, { title, sub, tabs, key }) {
    const saved = sessionStorage.getItem('tab_' + key) || tabs[0].k;
    const tab = tabs.find(t => t.k === saved) || tabs[0];
    view.innerHTML = head(title, sub, `<button class="btn-2" data-go="hub">${icon('back')} المشاريع</button>`) + `
      <div class="card"><div class="tabs2">
        ${tabs.map(t => `<button class="${t.k === tab.k ? 'on' : ''}" data-mt="${t.k}">${esc(t.t)}</button>`).join('')}
      </div><div id="pane"><div class="empty">…</div></div></div>`;
    $$('[data-mt]').forEach(b => b.onclick = () => { sessionStorage.setItem('tab_' + key, b.dataset.mt); M.render(); });
    $$('[data-go]').forEach(b => b.onclick = () => M.go(b.dataset.go, b.dataset.arg || null));
    return { tab, pane: $('#pane') };
  }

  /* ===================== الزاد — تحفيظ القرآن ===================== */
  const QN = () => window.MurtaqaQuran;
  const sLen = (rw, s) => QN()[rw === 'حفص' ? 'hafs' : 'warsh'].surahs[s - 1]?.[1] || 0;
  const surahOpts = (cur) => QN().names.map((n, i) => `<option value="${i + 1}" ${Number(cur) === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(n)}</option>`).join('');
  const ayT = (n) => M.countAr(n, 'آية واحدة', 'آيتان', 'آيات', 'آية');
  const GRADE_TAG = { 'ممتاز': 'ok', 'جيّد جدًّا': 'ok', 'جيّد': '', 'مقبول': 'warn', 'يُعاد': 'bad' };
  // شريط الأحزاب الستّين: كلّ خليّة حزب، وعمقها بعدد أرباعه المحفوظة
  const zadStrip = (strip) => `<span class="zstrip" aria-hidden="true">${strip.map(n => `<i class="z${n}"></i>`).join('')}</span>`;
  const zadHero = (t) => `<div class="zad-hero">
      <div class="zh-txt"><h2>﴿وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ فَهَلْ مِن مُّدَّكِرٍ﴾ <small class="zh-ref">[القمر: 17]</small></h2>
        <div class="zh-s">حلقات التحفيظ: ما يُحفَظ كلّ أسبوع، وما يُراجَع، وخريطة كلّ طالب في المصحف.</div></div>
      ${t ? `<div class="zh-figs">
        <div><b>${t.circles}</b><span>حلقة نشطة</span></div>
        <div><b>${t.students}</b><span>الطلبة</span></div>
        <div><b>${esc(t.month_text)}</b><span>حُفظ هذا الشهر</span></div></div>` : ''}
    </div>`;

  // «لم تنعقد»: سبب بضغطة واحدة، فلا تُحسب الحصّة تقصيرًا
  M.skipAsk = ({ kind, id, date, pick }) => { const z = kind === 'circle', what = z ? 'الجلسة' : 'الحصّة';
    const why = z ? M.SKIP_WHY.map(x => x === 'عذر المربّي' ? 'عذر المعلّم' : x) : M.SKIP_WHY;
    const send = async (b, reason) => { await api.post('/skips', { [z ? 'circle_id' : 'group_id']: id || vals(b).skip_g, date: vals(b).date, reason }); toast('سُجّل السبب، ولا تُحسب تقصيرًا'); };
    modal({ title: `لم تنعقد ${what}`, body: (pick ? select('الفوج', 'skip_g', pick) : '') + field('التاريخ', 'date', { type: 'date', value: date || today(), max: today() }) + `<div class="field"><label>السبب</label><div class="skip-why">${why.map(x => `<button type="button" class="btn-2" data-why="${x}">${x}</button>`).join('')}</div></div>` + field('أو سبب آخر', 'other', { placeholder: 'مثال: مناسبة في الحيّ' }),
      actions: [{ label: 'حفظ السبب المكتوب', cls: 'btn-2', run: async (b) => { const t = String(vals(b).other || '').trim(); if (!t) throw new Error('اختر سببًا من الأزرار، أو اكتبه'); await send(b, t); M.render(); } }],
      onOpen: (b, close) => $$('[data-why]', b).forEach(x => x.onclick = async () => { $$('[data-why]', b).forEach(y => { y.disabled = true; });
        try { await send(b, x.dataset.why); close(); M.render(); } catch (e) { toast(e.message, 'err'); $$('[data-why]', b).forEach(y => { y.disabled = false; }); } }) }); };
  // قائمة ما لم ينعقد، ولمن يسجّل أن يتراجع
  const skipList = (l, name, may) => `<ul class="skip-l">${l.map(x => `<li><span><b>${esc(M.dayOf(x.date))} ${esc(M.dt(x.date))}</b>${name ? ' · ' + esc(name(x)) : ''} · ${esc(x.reason)}${x.by ? ` <small class="muted">${esc(x.by)}</small>` : ''}</span>${may(x) ? `<button type="button" class="btn-link" data-unskip="${esc(x.id)}">تراجع</button>` : ''}</li>`).join('')}</ul>`;
  const bindUnskip = (view) => $$('[data-unskip]', view).forEach(b => b.onclick = async () => { b.disabled = true; try { await api.del('/skips/' + b.dataset.unskip); toast('حُذف السبب'); M.render(); } catch (e) { b.disabled = false; toast(e.message, 'err'); } });

  // جلسة تسميع جديدة من أيّ مكان: الزاد والرئيسية و«مهامّي». وجلسة اليوم نفسه تُفتح ولا تُكرَّر
  M.newCircleSession = async (preset, date) => {
    const cs = (await api.get('/circles')).filter(c => M.zadWrite(c) && c.status !== 'متوقّفة');
    if (!cs.length) return toast('لا حلقة نشطة لك تسجّل فيها', 'err');
    const make = async (v) => { const r = await api.post('/circle_sessions', v); if (r.existed) toast('جلسة هذا اليوم مفتوحة من قبل'); M.go('zad_session', r.id); };
    if (date && preset) return make({ circle_id: preset, date });
    modal({ title: 'جلسة تسميع جديدة',
      body: select('الحلقة', 'circle_id', cs.map(c => ({ v: c.id, t: c.name })), cs.some(c => c.id === preset) ? preset : cs[0].id) + field('التاريخ', 'date', { type: 'date', value: date && date <= today() ? date : today(), max: today(), required: true }),
      actions: [{ label: 'إنشاء وفتح', run: async (b) => make(vals(b)) }] });
  };

  // ===== من الحلقة إلى الفوج: من ليس في فوج تربويّ، وأيّهم أهل للانتقال =====
  const STAGE = { ready: ['جاهز للفوج', 'ok', 'مواظب ومتقدّم ومتقن، وشهد له معلّمه بثلاث سمات فأكثر.'], hard: ['رقم صعب', 'gold', 'اجتمعت فيه علامات السجلّ الثلاث، وبقي رأي معلّمه في السمات.'],
    near: ['قريب', '', 'فيه علامتان من ثلاث.'], path: ['في الطريق', '', 'يحتاج وقتًا وتشجيعًا.'], few: ['جديد', '', 'سُجّل له أقلّ من ستّ جلسات، فلا يُحكم عليه بعد.'] };
  async function outsidePane(pane, circleSel, cid) {
    const D = await api.get('/zad/outside'), all = D.students.filter(x => !cid || x.circle_id === cid), gs = M.state.groups.filter(g => g.status !== 'متوقف' && M.canManageGroup(g.id));
    let f = sessionStorage.getItem('zad_stage') || '';
    const n = (k) => all.filter(x => k === 'nom' ? x.nom : x.stage === k).length;
    if (f && !n(f)) f = '';
    const list = all.filter(x => !f || (f === 'nom' ? x.nom : x.stage === f)), cs = D.circles.filter(c => !cid || c.id === cid);
    const total = cs.reduce((a, c) => a + c.total, 0), ins = total - all.length;
    const sign = (on, t, s) => `<li class="${on ? 'on' : ''}">${on ? icon('check') : '<i></i>'}<span><b>${t}</b> ${s}</span></li>`;
    const card = (x) => { const g = x.signs, [t, c] = STAGE[x.stage], can = gs.length && x.may;
      return `<div class="zs zo" data-s="${esc(x.id)}"><div class="zs-h"><b>${esc(x.full_name)}</b><span class="tag ${c}">${t}</span></div>
        <div class="muted" style="font-size:var(--t1)">${esc(x.circle)} · المحفوظ: ${esc(x.text)}${x.month_ayahs ? ` · <b class="up">+${esc(x.month_text)}</b> هذا الشهر` : ''}</div>
        ${x.nom ? `<div class="msg info zo-n">رشّحه للفوج ${esc(nz(x.nom.by, 'معلّمه'))} · ${esc(M.dt(x.nom.at))}</div>` : x.nom_off ? `<div class="muted" style="font-size:var(--t1)">أُجّل ضمّه في ${esc(M.dt(x.nom_off))}</div>` : ''}
        ${x.same ? `<div class="msg zo-n">${x.same.hidden ? 'في الأفواج متربٍّ بالاسم نفسه. اسأل رئيس النادي أهو هو.' : `في فوج «${esc(x.same.group)}» متربٍّ بالاسم نفسه. ${x.may ? '<button class="btn-link" data-same>هو نفسه، اربطهما</button>' : ''}`}</div>` : ''}
        ${x.was ? '<div class="muted" style="font-size:var(--t1)">كان في فوج ثمّ انقطع عنه.</div>' : ''}
        <ul class="zo-l">${sign(g.steady, 'مواظب:', `حضر ${g.att} من آخر ${g.n}`)}${sign(g.going, 'متقدّم:', `حفظ جديدًا في ${g.fresh} منها`)}${sign(g.good, 'متقن:', g.gr ? `${g.top} من ${g.gr} تقديرات عالية` : 'لا تقديرات بعد')}
          ${sign(x.traits.length >= 3, 'سمات الراحلة:', x.traits_at ? (x.traits.length ? M.TRAITS.filter(k => x.traits.includes(k[0])).map(k => k[1]).join('، ') : 'لم تظهر بعد') : 'لم يُسجَّل رأي المعلّم')}</ul>
        <div class="zo-a">${can ? `<button class="btn-s" data-join>${icon('users')} ضمّه إلى فوج</button>${x.nom ? '<button class="btn-2 btn-s" data-later>ليس الآن</button>' : ''}`
          : x.may ? (x.nom ? '<button class="btn-2 btn-s" data-unnom>سحب الترشيح</button>' : `<button class="btn-s" data-nom>${icon('flag')} رشّحه للفوج</button>`) : ''}
          ${x.may ? '<button class="btn-2 btn-s" data-tr>السمات</button>' : ''}<button class="btn-link" data-zst="${esc(x.id)}">ملفّه</button></div></div>`; };
    pane.innerHTML = `<div class="toolbar">${circleSel}${all.length ? '<button class="btn-2" id="ocsv">تنزيل القائمة</button>' : ''}</div>
      <p class="zo-h">الحلقة باب مفتوح لكلّ طالب، والفوج يُنتقى له. قال ﷺ: «إنّما الناس كالإبل المائة، لا تكاد تجد فيها راحلة» <small class="muted" style="white-space:nowrap">[متّفق عليه]</small></p>
      ${total ? `<div class="zo-sum"><b>${all.length}</b> من ${total} خارج الأفواج<span class="muted"> · ${ins} في الأفواج${D.joined && !cid ? ` · ضُمّ من الحلقات ${D.joined}` : ''}</span>
        <div class="zo-bar" role="img" aria-label="${ins} في الأفواج من ${total}"><i style="width:${Math.round(100 * ins / total)}%"></i></div>
        ${cs.length > 1 ? `<div class="muted" style="font-size:var(--t1)">${cs.filter(c => c.out).map(c => `${esc(c.name)}: ${c.out} من ${c.total}`).join(' · ')}</div>` : ''}</div>` : ''}
      ${all.length ? `<div class="chips zo-f"><button class="chip ${f ? '' : 'on'}" data-st="">الكلّ ${all.length}</button>${[['nom', 'مرشّحون'], ...Object.keys(STAGE).map(k => [k, STAGE[k][0]])].filter(([k]) => n(k)).map(([k, t]) => `<button class="chip ${f === k ? 'on' : ''}" data-st="${k}">${t} ${n(k)}</button>`).join('')}</div>
        ${f && STAGE[f] ? `<p class="muted" style="margin:.2rem 0 .6rem;font-size:var(--t2)">${STAGE[f][2]}</p>` : ''}
        <div class="zs-grid">${list.map(card).join('')}</div>
        <details class="zo-w"><summary>كيف تُحسب العلامات؟</summary><p>من آخر 12 جلسة للطالب، ولا يُحكم عليه قبل ستّ. <b>مواظب</b>: حضر 80٪ فأكثر. <b>متقدّم</b>: سمّع حفظًا جديدًا مقبولًا في 60٪ من الجلسات التي حضرها. <b>متقن</b>: 60٪ من تقديراته «ممتاز» أو «جيّد جدًّا».
          أمّا <b>سمات الراحلة</b> فيراها المعلّم لا الجهاز. وهذه قرائن تعين على الاختيار، والقرار لأهله.</p></details>`
        : empty(total ? 'كلّ الطلبة في الأفواج' : 'لا طلبة بعد', total ? 'لا أحد في هذه الحلقات خارج الأفواج التربويّة.' : 'أضف طلبة الحلقات، فيظهر هنا من ليس منهم في فوج.', total ? '' : 'student')}`;
    $('#c').onchange = (e) => { sessionStorage.setItem('zad_circle', e.target.value); M.render(); };
    $$('[data-st]', pane).forEach(b => b.onclick = () => { sessionStorage.setItem('zad_stage', b.dataset.st); M.render(); });
    $$('[data-zst]', pane).forEach(b => b.onclick = () => M.go('zad_student', b.dataset.zst));
    if ($('#ocsv')) $('#ocsv').onclick = () => M.saveCsv('خارج الأفواج.csv', list.map(x => ({ 'الاسم': x.full_name, 'الحلقة': x.circle, 'الحال': STAGE[x.stage][0], 'مرشّح': x.nom ? 'نعم' : '', 'المحفوظ': x.text, 'الحضور': `${x.signs.att} من ${x.signs.n}`,
      'مواظب': x.signs.steady ? 'نعم' : '', 'متقدّم': x.signs.going ? 'نعم' : '', 'متقن': x.signs.good ? 'نعم' : '', 'السمات': M.TRAITS.filter(k => x.traits.includes(k[0])).map(k => k[1]).join('، ') })));
    const put = async (id, v, t) => { await api.put('/zad/student/' + id, v); toast(t); M.render(); };
    $$('.zo', pane).forEach(el => { const x = all.find(y => y.id === el.dataset.s), on = (q, fn) => { const b = $(q, el); if (b) b.onclick = fn; };
      on('[data-nom]', async () => put(x.id, { nom: true }, 'رُشّح، ويصل ترشيحك إلى رئيس النادي'));
      on('[data-unnom]', async () => put(x.id, { nom: false }, 'سُحب الترشيح'));
      on('[data-later]', async () => put(x.id, { nom: false, later: true }, 'أُجّل، وهو باقٍ في حلقته'));
      on('[data-same]', async () => { if (await M.confirmBox(`«${x.full_name}» في الحلقة هو نفسه المتربّي في فوج «${x.same.group}»؟ يُربط الملفّان، ويخرج من هذه القائمة.`, { title: 'ربط الملفّين', yes: 'نعم، هو نفسه' })) await put(x.id, { member_id: x.same.id }, 'رُبط الملفّان'); });
      on('[data-tr]', () => modal({ title: 'سمات الراحلة · ' + x.full_name, body: `<p class="muted" style="margin-top:0">أشّر ما رأيتَه منه مرارًا، لا ما ترجوه له.</p>
          ${M.TRAITS.map(([k, t, s]) => `<label class="zo-t"><input type="checkbox" value="${k}" ${x.traits.includes(k) ? 'checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`).join('')}${x.traits_at ? `<p class="muted" style="margin-bottom:0;font-size:var(--t1)">آخر تأشير: ${esc(nz(x.traits_by, ''))} · ${esc(M.dt(x.traits_at))}</p>` : ''}`,
        actions: [{ label: 'حفظ', run: async (b) => put(x.id, { traits: $$('.zo-t input:checked', b).map(i => i.value) }, 'حُفظ رأيك') }] }));
      on('[data-join]', () => { const mine = [...gs].sort((a, b) => (b.club_id === x.club_id) - (a.club_id === x.club_id));
        modal({ title: 'ضمّ ' + x.full_name + ' إلى فوج', body: (x.same ? `<div class="msg" style="margin-top:0">في الأفواج متربٍّ بالاسم نفسه${x.same.group ? ` (فوج «${esc(x.same.group)}»)` : ''}. إن كان هو نفسه فلا تضمّه من هنا، بل اربط الملفّين.</div>` : '')
            + select('الفوج', 'group_id', [{ v: '', t: 'اختر' }, ...mine.map(g => ({ v: g.id, t: `${g.name} · ${g.club_name}` }))], '')
            + '<p class="muted" style="margin:0;font-size:var(--t2)">تُفتح له بطاقة متربٍّ في الفوج مربوطة بملفّه القرآنيّ. ويبقى في حلقته كما هو. واستأذن وليّه قبل الضمّ.</p>',
          actions: [{ label: 'ضمّه', run: async (b) => { const v = vals(b); if (!v.group_id) throw new Error('اختر الفوج'); const r = await api.post('/zad/promote', { student_id: x.id, group_id: v.group_id }); M.render(); joined(r, v.group_id); return true; } }] }); });
    });
  }

  // تأكيدٌ لا يفوت: من ضُمّ، وإلى أين، وفي أيّ منظومة، وبابٌ يُرى منه
  M.joined = joined;
  function joined(r, gid) {
    const o = M.orgNow();
    modal({ title: 'تمّ الحفظ', body: `<div class="saved"><span class="saved-i">${icon('check')}</span>
        <p><b>${esc(r.full_name)}</b> صار من متربّي <b>${esc(M.grpT(r.group))}</b>${r.circle ? `، وهو باقٍ في <b>${esc(r.circle)}</b>` : ''}.</p>
        ${o ? `<p class="muted">حُفظ في: ${esc(o.name)}${o.note ? ` (${esc(o.note)})` : ''}</p>` : ''}</div>`,
      actions: [{ label: 'افتح الفوج', run: async () => { sessionStorage.setItem('gtab', 'members'); M.go('group', gid); } }] });
  }

  M.route('zad', async (view) => {
    const tabs = [{ k: 'home', t: 'نظرة عامّة' }, { k: 'circles', t: 'الحلقات' }, { k: 'students', t: 'الطلبة' }, { k: 'rec', t: 'جلسات التسميع' },
      { k: 'prog', t: 'تقدّم الطلبة' }, { k: 'out', t: 'خارج الأفواج' }];
    const saved = sessionStorage.getItem('tab_zad');
    const tab = tabs.find(t => t.k === saved) || tabs[0];
    const needData = ['home', 'prog'].includes(tab.k);
    const P = needData ? await api.get('/zad/progress' + qsOf({ circle_id: sessionStorage.getItem('zad_circle') || '' })) : null;
    view.innerHTML = `<div class="zad">${head('الزاد', 'مشروع تحفيظ القرآن', `<button class="btn-2" data-go="hub">${icon('back')} المشاريع</button>`)}
      ${zadHero(P?.totals)}
      <div class="card"><div class="tabs2">${tabs.map(t => `<button class="${t.k === tab.k ? 'on' : ''}" data-mt="${t.k}">${esc(t.t)}</button>`).join('')}</div>
      <div id="pane"></div></div></div>`;
    $$('[data-mt]').forEach(b => b.onclick = () => { sessionStorage.setItem('tab_zad', b.dataset.mt); M.render(); });
    const pane = $('#pane'), circles = refCache.circles = await api.get('/circles'), cOf = (id) => circles.find(c => c.id === id);
    // الإدخال الجماعيّ: للحلقات عند من ينشئها، وللطلبة عند من يكتب في حلقة
    const blk = (k, t) => M.bulk?.on() ? { extra: `<button class="btn-2 btn-s" data-bulk>${icon('clip')} ${t}</button>`, wire: (b) => { const x = $('[data-bulk]', b); if (x) x.onclick = () => M.bulk.open(k); } } : {};
    if (tab.k === 'circles') return entityPane(pane, 'circles', { hideAdd: !M.canAddCircle(), who: M.whoAdds('circle'), mayEdit: (c) => M.canCircle(c.club_id), choices: { club_id: (c) => M.canCircle(c.id) }, hide: (f) => f.k === 'email' && !window.MurtaqaCloud?.rpcOrg, ...blk('circles', 'إدخال جماعيّ'),
      emptyHint: 'الحلقة هي وحدة الزاد: معلّمها ومكانها وأيّامها وروايتها (ورش أو حفص).' });
    // قبل أوّل حلقة: زرّ الإضافة أمامك في كلّ لسان، لا إحالة إلى لسان آخر
    if (!circles.length) { pane.innerHTML = empty('لا حلقات بعد', M.canAddCircle() ? 'أضف أوّل حلقة، ثمّ أدخل طلبتها.' : M.whoAdds('circle'), 'circle'); return; }
    if (tab.k === 'students') return entityPane(pane, 'students', { hideAdd: !circles.some(M.zadWrite), mayEdit: (x) => M.zadWrite(cOf(x.circle_id)) || M.seesAll(), noPriv: (x) => !M.canSeeStudent(cOf(x.circle_id)),
      hide: (f) => f.priv && !circles.some(M.canSeeStudent) && !M.state.admin, choices: { circle_id: M.zadWrite }, ...blk('students', 'إدخال جماعيّ'), emptyHint: 'أضف الطلبة بعد إنشاء الحلقات.' });

    const cid = sessionStorage.getItem('zad_circle') || '';
    const circleSel = `<div class="field"><label>الحلقة</label><select id="c"><option value="">كلّ الحلقات</option>
      ${circles.map(c => `<option value="${esc(c.id)}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>`;
    const newSess = (preset) => M.newCircleSession(preset || cid);
    if (tab.k === 'out') return outsidePane(pane, circleSel, cid);

    if (tab.k === 'home') {
      const seen = {}; for (const v of await api.get('/visits').catch(() => [])) if (v.circle_id && !seen[v.circle_id]) seen[v.circle_id] = v;   // أحدث زيارة لكلّ حلقة
      pane.innerHTML = `
        ${M.canAddCircle() ? `<div style="margin-bottom:.7rem"><button class="btn-2 btn-s" data-goadd="circle">${icon('plus')} إضافة حلقة</button></div>` : ''}
        ${P.circles.length ? `<div class="zc-grid">${P.circles.map(c => `<div class="zc ${c.status === 'متوقّفة' ? 'off' : ''}">
            <div class="zc-h"><b>${esc(c.name)}</b><span class="tag">${esc(c.riwaya)}</span></div>
            <div class="muted" style="font-size:var(--t1)">${esc(nz(c.teacher, 'بلا معلّم مسجَّل'))}${M.circleWhen(c) ? ' · ' + esc(M.circleWhen(c)) : ''}</div>
            <div class="zc-f"><div><b>${c.students}</b><span>الطلبة</span></div>
              <div><b>${c.month_ayahs ? esc(c.month_text) : '—'}</b><span>هذا الشهر</span></div>
              <div><b>${c.month_rate == null ? '—' : c.month_rate + '٪'}</b><span>الحضور</span></div></div>
            <div class="zc-a"><span class="muted" style="font-size:var(--t1)">${c.last ? 'آخر جلسة ' + esc(M.dt(c.last)) : 'لا جلسات بعد'}</span>
              ${c.status === 'متوقّفة' ? '' : `<span class="zc-b">${c.visitable ? `<button class="btn-2 btn-s" data-cvisit="${esc(c.id)}">زيارة</button>` : ''}${c.may ? `<button class="btn-s" data-newsess="${esc(c.id)}">${icon('plus')} جلسة</button>` : ''}</span>`}</div>
            ${seen[c.id] ? `<button class="zc-v" data-vis="${esc(seen[c.id].id)}">آخر زيارة ${esc(M.dt(seen[c.id].date))} · ${seen[c.id].total}٪${seen[c.id].recs ? `<span>${esc(seen[c.id].recs)}</span>` : ''}</button>` : ''}
          </div>`).join('')}</div>`
          : empty('لا حلقات بعد', 'أضف حلقة، ثمّ أدخل طلبتها.')}
        <div class="grid g2" style="margin-top:1rem">
          <div class="card flat"><header><h3>الأكثر حفظًا</h3></header>
            ${P.students.filter(x => x.ayahs).slice(0, 6).map(x => `<button class="zrow" data-zst="${esc(x.id)}">
              <span><b>${esc(x.full_name)}</b><small>${esc(x.circle)}</small></span>${zadStrip(x.strip)}<em>${esc(x.text)}</em></button>`).join('')
              || '<p class="muted" style="margin:0">يظهر هنا الطلبة بعد أوّل تسميع مقبول.</p>'}</div>
          ${((l) => !l.length ? '' : `<div class="card flat" id="zdebt"><header><h3>عليهم ديون في الحفظ</h3><span class="tag warn">${l.length}</span></header>
            ${((row) => l.slice(0, 6).map(row).join('') + (l.length > 6 ? `<details class="opt"><summary>البقيّة <small>${l.length - 6}</small></summary>${l.slice(6).map(row).join('')}</details>` : ''))((x) => `<button class="zrow" data-zst="${esc(x.id)}"><span><b>${esc(x.full_name)}</b><small>${esc(x.circle)} · ${esc(x.debts[0].text)}${x.debts.length > 1 ? ` و${M.countAr(x.debts.length - 1, 'دين آخر', 'دينان آخران', 'ديون أخرى', 'دينًا آخر')}` : ''}</small></span>
              <em>${esc(ayT(x.debt_n))}<small class="muted">منذ ${esc(M.dt(x.debts[0].at))}</small></em></button>`)}</div>`)(P.students.filter(x => x.debt_n && x.status !== 'منقطع').sort((a, b) => b.debt_n - a.debt_n))}
          <div class="card flat"><header><h3>لم يسمّعوا منذ أسبوعين</h3>${P.quiet.length ? `<span class="tag warn">${P.quiet.length}</span>` : ''}</header>
            ${P.quiet.slice(0, 8).map(x => `<button class="zrow" data-zst="${esc(x.id)}"><span><b>${esc(x.full_name)}</b><small>${esc(x.circle)}</small></span>
              <em class="muted">${x.last_date ? 'آخر مرّة ' + esc(M.dt(x.last_date)) : 'لم يسمّع بعد'}</em></button>`).join('')
              || '<p class="muted" style="margin:0">الجميع يسمّع بانتظام.</p>'}</div>
        </div>`;
      $$('[data-newsess]', pane).forEach(b => b.onclick = () => newSess(b.dataset.newsess));
      $$('[data-cvisit]', pane).forEach(b => b.onclick = () => openCircleVisit(null, b.dataset.cvisit));
      $$('[data-vis]', pane).forEach(b => b.onclick = () => M.go('visit', b.dataset.vis));
      $$('[data-zst]', pane).forEach(b => b.onclick = () => M.go('zad_student', b.dataset.zst));
      return;
    }
    if (tab.k === 'prog') {
      pane.innerHTML = `<div class="toolbar">${circleSel}
          <div class="zlegend"><span><i class="z4"></i> حزب كامل</span><span><i class="z2"></i> بعضه</span><span><i class="z0"></i> لم يُحفظ</span></div></div>
        ${P.students.length ? `<div class="zs-grid">${P.students.map(x => `<button class="zs ${x.status === 'منقطع' ? 'off' : ''}" data-zst="${esc(x.id)}">
            <div class="zs-h"><b>${esc(x.full_name)}</b><span class="zs-p">${x.pct}٪</span></div>
            <div class="muted" style="font-size:var(--t1)">${esc(x.circle)} · ${esc(x.riwaya)}${x.status === 'منقطع' ? ' · منقطع' : ''}</div>
            ${zadStrip(x.strip)}
            <div class="zs-f"><span><b>${esc(x.text)}</b> محفوظ</span><span>${x.month_ayahs ? `<b class="up">+${esc(x.month_text)}</b> هذا الشهر` : '<span class="muted">لا جديد هذا الشهر</span>'}</span></div>
            <div class="zs-l">${x.last_hifz ? `آخر حفظ: ${esc(x.last_hifz)}${x.last_grade ? ` <span class="tag ${GRADE_TAG[x.last_grade] || ''}">${esc(x.last_grade)}</span>` : ''}` : '<span class="muted">لم يسمّع حفظًا جديدًا بعد</span>'}</div>
            ${x.debt_n ? `<div class="zs-l"><span class="tag warn">ديون: ${esc(ayT(x.debt_n))}</span></div>` : ''}
            <div class="zs-l muted">الحضور ${x.rate == null ? '—' : x.rate + '٪'} (${x.present} من ${x.total})</div>
          </button>`).join('')}</div>`
          : empty('لا طلبة بعد', 'يظهر هنا تقدّم كلّ طالب بعد جلسات التسميع.', 'student')}`;
      $('#c').onchange = (e) => { sessionStorage.setItem('zad_circle', e.target.value); M.render(); };
      $$('[data-zst]', pane).forEach(b => b.onclick = () => M.go('zad_student', b.dataset.zst));
      return;
    }
    const [list, zsk0] = await Promise.all([api.get('/circle_sessions' + qsOf({ circle_id: cid })), api.get('/skips').catch(() => [])]), zsk = zsk0.filter(x => x.circle_id && (!cid || x.circle_id === cid) && x.date >= M.daysAgo(92));
    pane.innerHTML = `<div class="toolbar">${circleSel}
        ${!circles.some(M.zadWrite) ? '' : `<button id="new">${icon('plus')} جلسة تسميع</button>`}</div>
      ${list.length ? `<div class="tw"><table class="stack"><thead><tr><th>التاريخ</th><th>اليوم</th><th>الحلقة</th><th class="num">حضروا</th><th class="num">سمّعوا حفظًا</th><th></th></tr></thead>
        <tbody>${list.map(x => { const rs = Object.values(x.rows || {});
          return `<tr><td><b>${esc(M.dt(x.date))}</b></td><td class="muted">${esc(M.dayOf(x.date))}</td>
          <td class="muted">${esc(refLabel(circles, x.circle_id))}${x.talk ? `<br><small>الكلمة التربوية${x.talk.topic ? ': ' + esc(x.talk.topic) : ''}</small>` : ''}</td>
          <td class="num">${rs.length ? `${rs.filter(r => r.state === 'حاضر' || r.state === 'متأخر').length} من ${rs.length}` : '—'}</td>
          <td class="num">${rs.filter(r => r.hifz).length || '—'}</td>
          <td><button class="btn-link" data-open="${esc(x.id)}">فتح</button></td></tr>`; }).join('')}
        </tbody></table></div>` : empty('لا جلسات بعد', 'الجلسة تسجّل الحفظ الجديد والمراجعة والتقدير لكلّ طالب.')}${zsk.length ? `<h4 style="margin:1rem 0 .4rem">لم تنعقد (${zsk.length})</h4>${skipList(zsk, x => refLabel(circles, x.circle_id), x => M.zadWrite(circles.find(c => c.id === x.circle_id)))}` : ''}`;
    bindUnskip(pane);
    $('#c').onchange = (e) => { sessionStorage.setItem('zad_circle', e.target.value); M.render(); };
    $$('[data-open]').forEach(b => b.onclick = () => M.go('zad_session', b.dataset.open));
    if ($('#new')) $('#new').onclick = () => newSess();
  });

  /* ---------- جلسة التسميع ---------- */
  M.route('zad_session', async (view, id) => {
    if (!id) return M.go('zad');
    const d = await api.get('/zad/session/' + id);
    const rw = d.circle.riwaya, ro = !d.may, joint = d.joint && !ro && d.rows.length > 0;
    const dis = ro ? 'disabled' : '';
    // تحت كلّ رقم: طرف الآية المختارة، ولمسه يفتح البحث عنها بكلماتها
    const findBox = (n) => ro ? `<p class="zr-t ${rw === 'حفص' ? 'hafs' : ''}" data-t="${n}"></p>`
      : `<button type="button" class="zr-t ${rw === 'حفص' ? 'hafs' : ''}" data-t="${n}" aria-expanded="false">أو اكتب طرف الآية</button>
        <div class="zr-f" data-f="${n}" hidden><input type="search" data-q autocomplete="off" enterkeyhint="search" aria-label="طرف الآية أو رقمها" placeholder="كلمات من الآية، أو رقمها">
          <div class="zr-hits" aria-live="polite"></div></div>`;
    // اللمسة الواحدة: مقدار اليوم من حيث وقف الطالب إلى نهاية مألوفة. ونهاية السورة البعيدة لا تُعرض، فقد تُلمس خطأً
    const quick = (r) => ro || joint || !r.suggest ? [] : M.zadEnds(rw, r.suggest[0], r.suggest[1], r.last_n).filter(x => x.t !== 'آخر السورة' || x.a - r.suggest[1] < 30);
    const revBtns = (l) => (l || []).map(x => `<button type="button" data-q2="${x.v.join()}">${esc(M.rangeText(x.v, rw))} <small>${x.t}</small></button>`).join('');
    const quickRow = (r) => { const l = quick(r), rv = ro ? '' : revBtns(r.revs); return (!l.length ? '' : `<div class="zq" role="group" aria-label="الحفظ: ${esc(r.full_name)}"><span>الحفظ: ${esc(QN().names[r.suggest[0] - 1])} من ${r.suggest[1]}</span>${l.map(x => `<button type="button" data-q1="${[...r.suggest, r.suggest[0], x.a].join()}">إلى ${x.a} <small>${x.t === 'قدر المرّة الماضية' ? 'كالماضية' : x.t}</small></button>`).join('')}<button type="button" data-q1="redo">يُعيد</button><button type="button" data-q1="none">${d.no_hifz}</button></div>`)
      + (rv ? `<div class="zq" role="group" aria-label="المراجعة: ${esc(r.full_name)}"><span>المراجعة</span>${rv}</div>` : ''); };
    /* ديونه: يقضيها بلمسة مع درسه الجديد أو دونه. وما قُضي في هذه الجلسة يبقى ظاهرًا فيها ليُتراجع عنه */
    const payRow = (r) => { const l = [...(r.debts || []).map(x => ({ k: x.v.join(), t: x.text }))], mine = (r.pay || []).map(v => v.join()); for (const k of mine) if (!l.some(x => x.k === k)) l.push({ k, t: M.rangeText(k.split(',').map(Number), rw) });
      if (!l.length) return ''; const top = l.filter((x, i) => i < 3 || mine.includes(x.k)), more = l.length - top.length;
      return `<div class="zq zpay" role="group" aria-label="ديون ${esc(r.full_name)}"><span>ديون سابقة${ro ? '' : ': المس ما سمّعه منها اليوم'}</span>${top.map(x => `<button type="button" data-pay="${x.k}" ${dis}>${esc(x.t)}</button>`).join('')}${more ? `<small class="muted">و${M.countAr(more, 'دين آخر', 'دينان آخران', 'ديون أخرى', 'دينًا آخر')} في ملفّه</small>` : ''}</div>`; };
    const next1 = ro || joint ? null : ((r) => r && !quick(r).length ? r : null)(d.rows.find(r => !r.state));   // على الهاتف تُفتح بطاقة أوّل من لم يُسجَّل، إلّا إن كفته لمسة
    const rangeBox = (key, r, sug, label, gkey, grade) => {
      const v = r || (sug ? [sug[0], sug[1], sug[0], ''] : null);
      return `<div class="zr" data-r="${key}"${sug && !r ? ` data-sug="${sug[0]},${sug[1]}"` : ''}>
        <div class="zr-h"><b>${label}</b>${!ro ? `<button type="button" class="btn-link" data-clear="${key}">مسح</button>` : ''}</div>
        <div class="zr-row"><span class="zr-l">من</span>
          <select data-s1 aria-label="${label}: من سورة" ${dis}><option value="">السورة</option>${surahOpts(v?.[0])}</select>
          <input data-a1 aria-label="${label}: من آية" type="number" min="1" inputmode="numeric" placeholder="آية" value="${v?.[1] ?? ''}" ${dis}></div>${findBox(1)}
        <div class="zr-row"><span class="zr-l">إلى</span>
          <select data-s2 aria-label="${label}: إلى سورة" ${dis}><option value="">السورة</option>${surahOpts(v?.[2])}</select>
          <input data-a2 aria-label="${label}: إلى آية" type="number" min="1" inputmode="numeric" placeholder="آية" value="${v?.[3] ?? ''}" ${dis}></div>${findBox(2)}
        ${ro || key === 'rev' || key === 'brev' ? '' : '<div class="zr-q" role="group" aria-label="نهاية جاهزة"></div>'}
        ${!gkey ? '' : `<div class="zr-g">${(gkey === 'grade' ? [...d.grades, d.no_hifz] : d.grades).map(g => `<button type="button" class="zg ${grade === g ? 'on' : ''} ${g === 'يُعاد' || g === d.no_hifz ? 'bad' : ''}" data-g="${gkey}" data-v="${esc(g)}" ${dis}>${esc(g)}</button>`).join('')}</div>`}
      </div>`;
    };
    const ACTS = [['ok', 'حفظ'], ['redo', 'يُعيد'], ['came', 'لم يحفظ'], ['abs', 'غائب']];
    view.innerHTML = `<div class="zad">${head(`${d.circle.name} · ${M.dt(d.session.date)}`, `${M.dayOf(d.session.date)} · رواية ${rw}${d.circle.teacher ? ' · ' + d.circle.teacher : ''}`,
      `<button class="btn-2" id="back">${icon('back')} الزاد</button>${ro ? '' : `<button id="save">${icon('check')} حفظ الجلسة</button>
       <button class="btn-danger" id="del">حذف</button>`}`)}
      <div class="card flat"><div class="toolbar" style="margin:0"><span class="tag mut" id="cnt">—</span>${ro ? '' : '<span class="tag ok" id="z-state">حُفظت</span>'}
        ${ro || joint ? '' : `<button class="btn-2 btn-s" id="allp">${icon('check')} الجميع حاضرون</button>`}
        ${ro || !d.rows.length ? '' : `<div class="zmode" role="group" aria-label="طريقة الحفظ">${[[1, 'لوح واحد للجميع'], [0, 'لكلّ طالب لوحه']].map(([v, t]) => `<button type="button" data-joint="${v}" aria-pressed="${!!v === joint}" class="${!!v === joint ? 'on' : ''}">${t}</button>`).join('')}</div>`}
        <span class="muted" style="font-size:var(--t1)">${joint ? 'حدّد لوح اليوم مرّة، ثمّ «الجميع حفظوا»، وغيّر من خالفهم وحده. ومن فاته اللوح بقي دَينًا عليه حتّى يسمّعه، ومن لم تؤشّر له يبقى بلا تسجيل.' : `لمسة للحفظ ولمسة للمراجعة، والحضور يُسجَّل معهما. وللتقدير أو مقدار آخر افتح بطاقته. و«يُعيد» و«لم يحفظ» يبقيان دَينًا عليه حتّى يسمّعهما، ومن لم تؤشّر حضوره يبقى بلا تسجيل.`}</span></div></div>
      ${joint ? `<div class="card zb"><h3>لوح اليوم</h3>${rangeBox('board', d.board.v, d.board.v ? null : d.board.suggest, 'المقدار الجديد')}
        ${d.board.revs?.length ? `<div class="zq" role="group" aria-label="مراجعة الجميع"><span>مراجعة الجميع</span>${revBtns(d.board.revs)}</div>` : ''}
        <details class="opt"${d.board.rev ? ' open' : ''}><summary>مراجعة مشتركة <small>اختياريّة</small></summary>${rangeBox('brev', d.board.rev, null, 'مراجعة الجميع')}</details>
        <button type="button" id="allok">${icon('check')} الجميع حفظوا</button></div>` : ''}
      ${joint ? `<div class="zss zj1">${d.rows.map(r => `<article class="zsc" data-st="${esc(r.student_id)}" data-name="${esc(r.full_name)}">
          <header><div><b>${esc(r.full_name)}</b>${r.moved ? ' <span class="tag mut">نُقل إلى حلقة أخرى</span>' : ''} <small class="zown"></small></div></header>
          <div class="zact" role="group" aria-label="${esc(r.full_name)}">${ACTS.map(([k, t]) => `<button type="button" data-act="${k}">${t}</button>`).join('')}</div>
          ${payRow(r)}
          <details class="opt"><summary>تفصيل <small>تقدير، تأخّر، عذر، لوح مختلف، ملاحظة</small></summary>
            <small class="muted">محفوظه: ${esc(r.so_far)}${r.last_hifz ? ' · آخر حفظ: ' + esc(r.last_hifz) : ''}</small>
            <div class="states">${['حاضر', 'متأخر', 'غائب بعذر', 'غائب'].map((st, i) => `<input type="radio" id="z_${r.student_id}_${i}" name="z_${r.student_id}" value="${st}"
              ${r.state === st ? 'checked' : ''}><label for="z_${r.student_id}_${i}">${st}</label>`).join('')}</div>
            <div class="zsc-b">${rangeBox('hifz', r.hifz, null, 'حفظه', 'grade', r.grade)}${rangeBox('rev', r.rev, null, 'مراجعته', 'rgrade', r.rgrade)}</div>
            <input data-note aria-label="ملاحظة للمعلّم أو الوليّ" value="${esc(r.note || '')}" placeholder="ملاحظة للمعلّم أو الوليّ (اختياري)">
          </details>
        </article>`).join('')}</div>`
        : d.rows.length ? `<div class="zss">${d.rows.map(r => `<article class="zsc" data-st="${esc(r.student_id)}" data-name="${esc(r.full_name)}" data-fold="${esc(r.student_id)}" ${r === next1 ? 'data-open' : ''}>
          <header class="fh"><div><b>${esc(r.full_name)}</b><button type="button" class="fh-b" aria-label="تسميع ${esc(r.full_name)}"></button>${r.moved ? ' <span class="tag mut">نُقل إلى حلقة أخرى</span>' : ''}<small>محفوظه: ${esc(r.so_far)}${r.last_hifz ? ' · آخر حفظ: ' + esc(r.last_hifz) : ''}</small><small class="fh-s"></small></div>
            <div class="states">${['حاضر', 'متأخر', 'غائب بعذر', 'غائب'].map((st, i) => `<input type="radio" id="z_${r.student_id}_${i}" name="z_${r.student_id}" value="${st}"
              ${r.state === st ? 'checked' : ''} ${dis}><label for="z_${r.student_id}_${i}">${st}</label>`).join('')}</div>${quickRow(r)}${payRow(r)}</header>
          <div class="zsc-b">
            ${rangeBox('hifz', r.hifz, r.hifz ? null : r.suggest, 'الحفظ الجديد', 'grade', r.grade)}
            ${rangeBox('rev', r.rev, null, 'المراجعة', 'rgrade', r.rgrade)}
          </div>
          <input data-note aria-label="ملاحظة للمعلّم أو الوليّ" value="${esc(r.note || '')}" placeholder="ملاحظة للمعلّم أو الوليّ (اختياري)" ${dis}>
          ${ro ? '' : '<button type="button" class="btn-2 zsc-n" data-next></button>'}
        </article>`).join('')}</div>`
        : empty('لا طلبة في هذه الحلقة', 'أضف طلبة الحلقة، ثمّ سجّل تسميعهم.', 'student')}
      ${ro && !d.talk ? '' : `<div class="card flat" id="talk"><details class="opt"${d.talk ? ' open' : ''}><summary>الكلمة التربوية <small>اختياريّة</small></summary>
        <div class="row"><div class="field"><label for="f_talk_by">من قدّمها؟</label><select id="f_talk_by" ${dis}><option value="">اختر</option><option value="teacher" ${d.talk?.by === 'teacher' ? 'selected' : ''}>المعلّم${d.circle.teacher ? ': ' + esc(d.circle.teacher) : ''}</option>
            <optgroup label="أحد الطلبة">${d.rows.map(r => `<option value="s:${esc(r.student_id)}" ${d.talk?.sid === r.student_id ? 'selected' : ''}>${esc(r.full_name)}</option>`).join('')}${d.talk?.sid && !d.rows.some(r => r.student_id === d.talk.sid) ? `<option value="s:${esc(d.talk.sid)}" selected>طالب غادر الحلقة</option>` : ''}</optgroup><option value="guest" ${d.talk?.by === 'guest' ? 'selected' : ''}>ضيف أو غيره</option></select></div>
          <div class="field"><label for="f_talk_topic">موضوعها</label><input id="f_talk_topic" maxlength="160" placeholder="مثل: برّ الوالدين" value="${esc(d.talk?.topic || '')}" ${dis}></div></div>
        <div class="field" id="talk-g" ${d.talk?.by === 'guest' ? '' : 'hidden'}><label for="f_talk_name">اسم من قدّمها</label><input id="f_talk_name" maxlength="80" value="${esc(d.talk?.name || '')}" ${dis}></div></details></div>`}
      <div class="card flat">${area('ملاحظات الجلسة', 'snotes', d.session.notes || '')}${ro || !d.rows.length ? '' : `<div class="save-foot"><button type="button" id="save2">${icon('check')} حفظ الجلسة</button><button type="button" class="btn-2" id="to-par">${icon('send')} أبلغ الأولياء</button></div>`}</div></div>`;
    $('#back').onclick = () => { sessionStorage.setItem('tab_zad', 'rec'); M.go('zad'); };
    const grades = {};
    d.rows.forEach(r => { grades[r.student_id] = { grade: r.grade || '', rgrade: r.rgrade || '', pay: (r.pay || []).map(v => v.join()) }; });
    const paid = (c) => grades[c.dataset.st].pay, paintPay = () => $$('.zsc [data-pay]', view).forEach(b => { const on = paid(b.closest('.zsc')).includes(b.dataset.pay); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const recount = () => { const cs = $$('.zsc'); const p = cs.filter(c => { const v = $(`input[name="z_${c.dataset.st}"]:checked`, c)?.value; return v === 'حاضر' || v === 'متأخر'; }).length;
      const no = cs.filter(c => !$(`input[name="z_${c.dataset.st}"]:checked`, c)).length;
      if ($('#cnt')) $('#cnt').textContent = cs.length ? `${p} حاضر من ${cs.length}${no ? ` · بقي ${no}` : ''}` : '—'; };
    recount();
    const said = (c, k, t) => { const v = ['s1', 'a1', 's2', 'a2'].map(x => $(`[data-r="${k}"] [data-${x}]`, c).value); if (v.some(x => !x)) return '';
      const nm = (i) => QN().names[Number(v[i]) - 1], g = grades[c.dataset.st][k === 'hifz' ? 'grade' : 'rgrade'];
      return `<span class="tag ${g === 'يُعاد' || g === d.no_hifz ? 'warn' : 'ok'}">${t}: ${esc(nm(0))} ${v[1]} إلى ${v[0] === v[2] ? '' : esc(nm(2)) + ' '}${v[3]}${g ? ' · ' + esc(g) : ''}</span>`; };
    const fold = joint ? { set: (c, on, see) => { const x = $('details', c); x.open = on; if (see) c.scrollIntoView({ block: 'start' }); } } : M.folds(view, 'zad|' + id, { one: true, sum: (c) => said(c, 'hifz', 'الحفظ') + said(c, 'rev', 'المراجعة') + (paid(c).length ? '<span class="tag ok">قضى من ديونه</span>' : '') });
    const cards = $$('.zsc'), after = (c) => { const i = cards.indexOf(c), left = (x) => !$('input[type=radio]:checked', x) || (['حاضر', 'متأخر'].includes($('input[type=radio]:checked', x).value) && !said(x, 'hifz', '') && !said(x, 'rev', '') && !paid(x).length);
      return cards.slice(i + 1).find(left) || cards.slice(0, i).find(left); };
    const advance = (c) => { const n = after(c); if (n) fold.set(n, true, true); else fold.set(c, false); };
    const nameNext = () => cards.forEach(c => { const b = $('[data-next]', c), n = after(c); if (b) b.textContent = n ? 'التالي: ' + n.dataset.name : 'تمّ'; });
    nameNext(); view.addEventListener('change', nameNext);
    $$('[data-next]').forEach(b => b.onclick = () => { advance(b.closest('.zsc')); nameNext(); });
    $$('.zsc input[type=radio]').forEach(x => x.onchange = () => { recount(); const c = x.closest('.zsc');
      if (!M.restoring && !joint && M.isPhone() && x.value.startsWith('غائب') && !c.classList.contains('shut')) advance(c); });   // لا تسميع لغائب
    // طرف الآية: عرضه تحت الرقم، والبحث به. والرقم يبقى كما كان لمن أراده
    const short = (ws, end) => ws.length <= 9 ? ws.join(' ') : end ? '… ' + ws.slice(-8).join(' ') : ws.slice(0, 8).join(' ') + ' …';
    const latin = (x) => x.trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const paints = [];
    const wireFind = (box, el) => [1, 2].forEach(n => {
      const s = el['s' + n], a = el['a' + n], t = $(`[data-t="${n}"]`, box), f = $(`[data-f="${n}"]`, box);
      const paint = () => { const x = QN().ayahText(rw, Number(s.value), Number(a.value));
        t.classList.toggle('has', !!x); t.textContent = x ? short(x.split(' '), n === 2) : ro ? '' : 'أو اكتب طرف الآية'; };
      paints.push(paint); paint(); a.addEventListener('input', paint); s.addEventListener('change', paint);
      if (ro) return;
      const q = $('[data-q]', f), out = $('.zr-hits', f);
      const show = (on) => { f.hidden = !on; t.setAttribute('aria-expanded', on); q.value = ''; out.innerHTML = ''; if (on) q.focus(); };
      const pick = (su, ay) => { s.value = su; a.value = ay; show(false);
        s.dispatchEvent(new Event('change', { bubbles: true })); a.dispatchEvent(new Event('input', { bubbles: true })); t.focus(); };
      const row = (su, ay, text) => `<button type="button" class="zr-hit ${rw === 'حفص' ? 'hafs' : ''}" data-su="${su}" data-ay="${ay}"><b>${esc(text)}</b><small>${esc(QN().names[su - 1])} ${ay}</small></button>`;
      const seek = async () => {
        const v = latin(q.value), cur = Number(s.value) || Number(el.s1.value) || 0;
        if (!v) { out.innerHTML = ''; return; }
        try { await QN().loadAyat(rw); } catch (err) { out.innerHTML = `<p class="muted">${esc(err.message)}</p>`; return; }
        if (latin(q.value) !== v) return;
        if (/^\d+$/.test(v)) { const x = QN().ayahText(rw, cur, Number(v));
          out.innerHTML = x ? row(cur, Number(v), short(x.split(' '), n === 2)) : `<p class="muted">${cur ? `آيات سورة ${esc(QN().names[cur - 1])} في رواية ${esc(rw)}: ${sLen(rw, cur)}` : 'اختر السورة أوّلًا، أو اكتب كلمات من الآية'}</p>`; return; }
        const r = QN().findAyah(rw, v, { surah: cur, after: n === 2 && el.s1.value === String(cur) ? Number(el.a1.value) || 0 : 0 });
        const more = r.total - r.list.length;
        out.innerHTML = r.list.map(h => { const ws = h.text.split(' '); return row(h.surah, h.ayah, h.start ? short(ws) : '… ' + ws.slice(h.word, h.word + 8).join(' ') + (h.word + 8 < ws.length ? ' …' : '')); }).join('')
          + (more > 0 ? `<p class="muted">ومواضع أخرى (${more}): زد كلمة لتضييق البحث</p>` : '')
          || '<p class="muted">لم أجدها. جرّب كلمة أو كلمتين من أوّل الآية</p>'; };
      t.onclick = () => show(f.hidden);
      ['input', 'change'].forEach(ev => q.addEventListener(ev, e => e.stopPropagation()));   // البحث ليس تعديلًا في الجلسة
      q.addEventListener('input', seek);
      q.onkeydown = (e) => { if (e.key === 'Escape') { show(false); t.focus(); } if (e.key === 'Enter') { e.preventDefault(); $('.zr-hit', out)?.click(); } };
      out.onclick = (e) => { const b = e.target.closest('.zr-hit'); if (b) pick(b.dataset.su, b.dataset.ay); };
    });
    // حدّ رقم الآية بطول السورة في هذه الرواية
    $$('.zr').forEach(box => {
      const fit = (sel, inp) => { const n = sLen(rw, Number(sel.value)); inp.max = n || ''; inp.placeholder = n ? `1 – ${n}`.replace('–', 'إلى') : 'آية'; };
      const s1 = $('[data-s1]', box), s2 = $('[data-s2]', box), a1 = $('[data-a1]', box), a2 = $('[data-a2]', box);
      fit(s1, a1); fit(s2, a2);
      let was = s1.value;   // «إلى» تتبع سورة «من» ما لم تُكتب آيتها
      s1.onchange = () => { fit(s1, a1); if (!s2.value || (!a2.value && s2.value === was)) { s2.value = s1.value; fit(s2, a2); s2.dispatchEvent(new Event('change', { bubbles: true })); } was = s1.value; };
      s2.onchange = () => fit(s2, a2);
      wireFind(box, { s1, s2, a1, a2 });
      // نهاية بلمسة: الثمن أو الربع أو قدر المرّة الماضية، فلا يُبحث عن رقم الآية
      const q = $('.zr-q', box); if (!q) return;
      const lastN = box.dataset.r === 'board' ? d.board.n : d.rows.find(r => r.student_id === box.closest('.zsc').dataset.st)?.last_n;
      let was2 = null; const ends = () => { const l = M.zadEnds(rw, Number(s1.value), Number(a1.value), lastN);
        const h = l.map(x => `<button type="button" class="ze ${s2.value === s1.value && Number(a2.value) === x.a ? 'on' : ''}" data-end="${x.a}">${x.t}: ${x.a}</button>`).join('');
        if (h !== was2) q.innerHTML = was2 = h; };   // لا يُعاد رسمها تحت الإصبع فتضيع اللمسة
      ends(); [s1, a1, s2, a2].forEach(x => ['input', 'change'].forEach(ev => x.addEventListener(ev, ends)));
      q.onclick = (e) => { const b = e.target.closest('[data-end]'); if (!b) return; s2.value = s1.value; a2.value = b.dataset.end;
        s2.dispatchEvent(new Event('change', { bubbles: true })); a2.dispatchEvent(new Event('input', { bubbles: true })); };
    });
    const a1of = (box) => $('[data-a1]', box);
    $$('[data-clear]').forEach(b => b.onclick = () => { const box = b.closest('.zr');
      $$('select,input', box).forEach(x => x.value = ''); $$('.zr-f', box).forEach(x => x.hidden = true); paints.forEach(p => p()); $$('.zg', box).forEach(x => x.classList.remove('on')); a1of(box).dispatchEvent(new Event('input'));
      if (!b.closest('.zsc')) return;
      grades[b.closest('.zsc').dataset.st][box.dataset.r === 'hifz' ? 'grade' : 'rgrade'] = ''; });
    $$('.zg[data-g]').forEach(b => b.onclick = () => { const sid = b.closest('.zsc').dataset.st, k = b.dataset.g;
      grades[sid][k] = grades[sid][k] === b.dataset.v ? '' : b.dataset.v;
      $$(`.zg[data-g="${k}"]`, b.closest('.zr')).forEach(x => x.classList.toggle('on', x.dataset.v === grades[sid][k])); });
    if (d.rows.length) QN().loadAyat(rw).then(() => paints.forEach(p => p())).catch(() => {});   // بلا نصّ يبقى الرقم عاملًا
    if ($('#allp')) $('#allp').onclick = () => { $$('.zsc').forEach(c => { const x = $(`input[value="حاضر"]`, c); if (x && !$('input[type=radio]:checked', c)) x.checked = true; }); keep.touch(); recount(); };
    const readRange = (box) => { const v = ['s1', 'a1', 's2', 'a2'].map(k => $(`[data-${k}]`, box).value);
      if (v.every(x => !x)) return null;
      // اقتراحٌ لم يُمَسّ ليس حفظًا
      if (!v[3] && box.dataset.sug === v[0] + ',' + v[1] && v[2] === v[0]) return null;
      if (v.some(x => !x)) throw new Error('أكمِل النطاق: السورة والآية في «من» و«إلى»');
      return v.map(Number); };
    /* لوح واحد للجميع: الأزرار السريعة تكتب في خانات الطالب نفسها، فيبقى لكلّ طالب سجلّه وخريطته كما لو سُجّل وحده */
    const boxOf = (c, k) => $(`[data-r="${k}"]`, c), four = (box) => ['s1', 'a1', 's2', 'a2'].map(k => $(`[data-${k}]`, box));
    const getR = (box) => { const v = four(box).map(x => x.value); return v.every(Boolean) ? v.join() : ''; };
    const putR = (box, v) => { const f = four(box), l = v ? v.split(',') : ['', '', '', '']; f.forEach((x, i) => { x.value = l[i]; }); f.forEach((x, i) => x.dispatchEvent(new Event(i % 2 ? 'input' : 'change'))); };
    const setSt = (c, v) => { $$('input[type=radio]', c).forEach(x => { x.checked = x.value === v; }); };
    const stOf = (c) => $('input[type=radio]:checked', c)?.value || '';
    const setG = (c, k, v) => { grades[c.dataset.st][k] = v; $$(`.zg[data-g="${k}"]`, c).forEach(x => x.classList.toggle('on', x.dataset.v === v)); };
    /* اللمسة الواحدة لكلّ طالب: تكتب في الخانات نفسها، ولمسة ثانية تتراجع */
    const paintQ = (c) => { const v = getR(boxOf(c, 'hifz')), w = getR(boxOf(c, 'rev')), gr = grades[c.dataset.st].grade, re = gr === 'يُعاد' && !!v, no = gr === d.no_hifz && !!v;
      $$('.zq:not(.zpay) button', c).forEach(b => { const on = b.dataset.q2 ? b.dataset.q2 === w : b.dataset.q1 === 'redo' ? re : b.dataset.q1 === 'none' ? no : b.dataset.q1 === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); };
    $$('.zsc [data-pay]', view).forEach(b => b.onclick = () => { const c = b.closest('.zsc'), g = grades[c.dataset.st], k = b.dataset.pay;
      if (g.pay.includes(k)) g.pay = g.pay.filter(x => x !== k); else { g.pay = [...g.pay, k]; if (!['حاضر', 'متأخر'].includes(stOf(c))) setSt(c, 'حاضر'); }
      keep.touch(); paintPay(); recount(); nameNext(); if (joint) paintActs(); });
    paintPay();
    $$('.zsc .zq:not(.zpay) button', view).forEach(b => b.onclick = () => { const c = b.closest('.zsc'), box = boxOf(c, 'hifz'), rbox = boxOf(c, 'rev'), redo = { redo: 'يُعاد', none: d.no_hifz }[b.dataset.q1], on = b.classList.contains('on'), sug = (box.dataset.sug || '').split(',');
      const here = () => { if (!['حاضر', 'متأخر'].includes(stOf(c))) { setSt(c, 'حاضر'); c.dataset.q = 1; } }, gone = (other) => { if (c.dataset.q && !getR(other) && !paid(c).length) { setSt(c, ''); delete c.dataset.q; } };
      if (b.dataset.q2) { if (on) { putR(rbox, ''); setG(c, 'rgrade', ''); gone(box); } else { here(); putR(rbox, b.dataset.q2); } }
      else if (on && redo) setG(c, 'grade', '');
      else if (on) { putR(box, sug[1] ? [sug[0], sug[1], sug[0], ''].join() : ''); setG(c, 'grade', ''); gone(rbox); }
      else { here(); if (!redo || !getR(box)) putR(box, redo ? $('[data-q1]', c).dataset.q1 : b.dataset.q1);
        if (redo) setG(c, 'grade', redo); }
      keep.touch(); recount(); nameNext(); if (M.isPhone()) fold.set(c, false); });
    if (!joint) { const all = () => cards.forEach(paintQ); ['input', 'change', 'click'].forEach(ev => view.addEventListener(ev, all)); all(); }
    const bBox = joint ? $('[data-r="board"]', view) : null, vBox = joint ? $('[data-r="brev"]', view) : null;
    let bWas = joint ? getR(bBox) : '', vWas = joint ? getR(vBox) : '';
    const actOf = (c) => { const s = stOf(c); return !s ? '' : s.startsWith('غائب') ? 'abs' : !getR(boxOf(c, 'hifz')) || grades[c.dataset.st].grade === d.no_hifz ? 'came' : grades[c.dataset.st].grade === 'يُعاد' ? 'redo' : 'ok'; };
    const paintActs = () => { if (!joint) return; recount(); $$('.zsc').forEach(c => { const a = actOf(c), v = getR(boxOf(c, 'hifz')), g = grades[c.dataset.st].grade, s = stOf(c);
      $$('[data-act]', c).forEach(b => { b.classList.toggle('on', b.dataset.act === a); b.setAttribute('aria-pressed', b.dataset.act === a); });
      $('.zown', c).textContent = [v && v !== getR(bBox) ? 'لوحه: ' + M.rangeText(v.split(',').map(Number), rw) : '', g && g !== 'يُعاد' ? g : '', s === 'متأخر' || s === 'غائب بعذر' ? s : ''].filter(Boolean).join(' · '); }); };
    const act = (c, k, own) => {
      if (k === 'abs') { if (stOf(c) !== 'غائب بعذر') setSt(c, 'غائب'); ['hifz', 'rev'].forEach(x => putR(boxOf(c, x), '')); setG(c, 'grade', ''); setG(c, 'rgrade', ''); grades[c.dataset.st].pay = []; paintPay(); return true; }
      const b = own || getR(bBox); if (k !== 'came' && !b) { toast('حدّد لوح اليوم أوّلًا: من أين، وإلى أين', 'err'); bBox.scrollIntoView({ block: 'center' }); return false; }
      if (stOf(c) !== 'متأخر') setSt(c, 'حاضر');
      const g = grades[c.dataset.st].grade; putR(boxOf(c, 'hifz'), k === 'came' ? '' : b); setG(c, 'grade', k === 'redo' ? 'يُعاد' : k === 'came' || g === 'يُعاد' || g === d.no_hifz ? '' : g);
      if (getR(vBox) && !getR(boxOf(c, 'rev'))) putR(boxOf(c, 'rev'), getR(vBox));
      return true; };
    if (joint) {
      $$('[data-act]', view).forEach(b => b.onclick = () => { const c = b.closest('.zsc');
        if (b.classList.contains('on')) { setSt(c, ''); ['hifz', 'rev'].forEach(x => putR(boxOf(c, x), '')); setG(c, 'grade', ''); setG(c, 'rgrade', ''); grades[c.dataset.st].pay = []; paintPay(); }   // لمسة ثانية تتراجع
        else if (!act(c, b.dataset.act)) return; keep.touch(); paintActs(); });
      $('#allok').onclick = () => { for (const c of $$('.zsc')) if (!actOf(c) && !act(c, 'ok')) return; keep.touch(); paintActs(); };
      // تغيّر لوح اليوم: يتبعه من كان على اللوح السابق، ومن له لوح مختلف لا يُمَسّ
      const follow = () => { const b = getR(bBox), v = getR(vBox); if (!M.restoring) $$('.zsc').forEach(c => { const p = ['ok', 'redo', 'came'].includes(actOf(c));
          if (b && bWas && b !== bWas && getR(boxOf(c, 'hifz')) === bWas) putR(boxOf(c, 'hifz'), b);
          if (p && v !== vWas && (v || !four(vBox).some(x => x.value)) && getR(boxOf(c, 'rev')) === vWas) putR(boxOf(c, 'rev'), v); });
        $$('.zb [data-q2]', view).forEach(x => { x.classList.toggle('on', x.dataset.q2 === v); x.setAttribute('aria-pressed', x.dataset.q2 === v); });
        if (b) bWas = b; if (v || !four(vBox).some(x => x.value)) vWas = v; paintActs(); };
      ['input', 'change'].forEach(ev => $('.zb', view).addEventListener(ev, () => { keep.touch(); follow(); }));
      $('.zb', view).addEventListener('click', (e) => { if (e.target.closest('[data-clear]')) { keep.touch(); follow(); } });
      $('.zj1', view).addEventListener('input', paintActs); $('.zj1', view).addEventListener('change', paintActs); $('.zj1', view).addEventListener('click', (e) => { if (e.target.closest('.zg,[data-clear]')) paintActs(); });
      $$('.zb [data-q2]', view).forEach(x => x.onclick = () => { putR(vBox, x.classList.contains('on') ? '' : x.dataset.q2); keep.touch(); follow(); });
      setTimeout(follow);
    }
    $$('[data-joint]', view).forEach(b => b.onclick = async () => { if (b.classList.contains('on')) return;
      if (keep.count() && !(await save())) return;
      try { await api.put('/zad/session/' + id, { rows: [], joint: b.dataset.joint === '1' }); M.render(); } catch (e) { toast(e.message, 'err'); } });
    const save = async () => {
      const n = keep.count();
      try {
        const day = {}; if (joint) for (const [k, x, t] of [['board', bBox, 'لوح اليوم'], ['brev', vBox, 'المراجعة المشتركة']]) try { day[k] = readRange(x); } catch (err) { throw new Error(t + ': ' + err.message); }
        if (joint) day.joint = true;
        const rows = $$('.zsc').map(c => { const sid = c.dataset.st, name = c.dataset.name;
          let hifz, rev;
          try { hifz = readRange($('[data-r="hifz"]', c)); rev = readRange($('[data-r="rev"]', c)); }
          catch (err) { fold.set(c, true, true); throw new Error(name + ': ' + err.message); }
          const state = $(`input[name="z_${sid}"]:checked`, c)?.value || (hifz || rev || paid(c).length ? 'حاضر' : '');
          if (hifz && !(state === 'حاضر' || state === 'متأخر')) fold.set(c, true, true); if (hifz && !(state === 'حاضر' || state === 'متأخر')) throw new Error(name + ': سُجِّل له حفظ وهو غائب');
          return { student_id: sid, name, state, hifz, grade: grades[sid].grade, rev, rgrade: grades[sid].rgrade, pay: state.startsWith('غائب') ? [] : paid(c).map(x => x.split(',').map(Number)), note: $('[data-note]', c).value }; });
        await api.put('/zad/session/' + id, { rows, ...day, talk: talkOf(), notes: $('#f_snotes').value });
        keep.clean(n); toast('حُفظت الجلسة'); return true;
      } catch (err) { toast(err.message, 'err'); return false; }
    };
    const tkBy = $('#f_talk_by'), talkOf = () => { const v = tkBy.value; return { by: v.startsWith('s:') ? 'student' : v, sid: v.startsWith('s:') ? v.slice(2) : '', name: $('#f_talk_name').value, topic: $('#f_talk_topic').value }; };
    if (tkBy && !ro) tkBy.onchange = () => { $('#talk-g').hidden = tkBy.value !== 'guest'; if (M.restoring) $('#talk details').open = true; };
    const marks = { get: () => grades, set: (o) => { for (const k in o) if (grades[k]) Object.assign(grades[k], o[k]);
      paintPay();
      $$('.zg[data-g]').forEach(b => b.classList.toggle('on', grades[b.closest('.zsc').dataset.st][b.dataset.g] === b.dataset.v)); } };
    const keep = ro ? null : M.hold({ save, back: 'zad', extra: marks, paint: (x) => { const t = $('#z-state'); if (t) { t.textContent = x ? 'لم تُحفظ بعد' : 'حُفظت'; t.className = 'tag ' + (x ? 'warn' : 'ok'); } } });
    if (keep) { ['input', 'change'].forEach(ev => $$('.zsc, #talk, #f_snotes', view).forEach(x => x.addEventListener(ev, keep.touch)));
      $$('.zg, [data-clear]', view).forEach(x => x.addEventListener('click', keep.touch)); }
    ['#save', '#save2'].forEach(k => { if ($(k, view)) $(k, view).onclick = async (e) => { const b = e.currentTarget; b.disabled = true; const ok = await save(); b.disabled = false; if (ok && !keep.count()) M.render(); }; });
    if ($('#to-par')) $('#to-par').onclick = () => askGuardians(keep, save, 'zad/' + id);
    if ($('#del')) $('#del').onclick = async () => {
      if (!(await M.confirmBox('حذف جلسة التسميع هذه؟'))) return;
      await M.removeDoc('circle_sessions', id, () => api.del('/circle_sessions/' + id), 'حُذفت الجلسة', ['zad_session', id]); keep.clean(); sessionStorage.setItem('tab_zad', 'rec'); M.go('zad');
    };
  });

  /* ---------- ملفّ الطالب وخريطة حفظه ---------- */
  M.route('zad_student', async (view, id) => {
    if (!id) return M.go('zad');
    const d = await api.get('/zad/student/' + id);
    const st = d.student, sm = d.summary, mp = d.map, ro = !d.may;
    let editPrior = false;
    const prior = new Set(st.prior);
    // أجزاء أتمّها في الحلقة ولم يُمتحن فيها بعد
    const due = Array.from({ length: 30 }, (_, j) => j + 1).filter(j => mp.q.slice((j - 1) * 8, j * 8).every(x => x === 1) && ![2 * j - 1, 2 * j].some(h => prior.has(h)) && !st.exams.some(x => x.what === `الجزء ${j}` || x.what === 'ختمة كاملة'));
    const tile = (h) => {
      const qs = mp.q.slice((h - 1) * 4, h * 4), full = qs.every(x => x === 1), pre = prior.has(h);
      const [s, a] = mp.hizbStart[h - 1];
      return `<button type="button" class="zt ${full ? 'full' : qs.some(x => x > 0) ? 'part' : ''} ${pre ? 'pre' : ''}" data-h="${h}"
          title="الحزب ${h}: يبدأ من ${esc(QN().names[s - 1])} ${a}">
        <span class="zt-n">${h}</span><span class="zt-s">${esc(QN().names[s - 1])}</span>
        <span class="zt-q">${qs.map((x, i) => `<i class="${x === 1 ? 'on' : x > 0 ? 'half' : ''} ${mp.qp.includes((h - 1) * 4 + i) ? 'pre' : ''}"></i>`).join('')}</span></button>`;
    };
    const draw = () => {
      view.innerHTML = `<div class="zad">${head(st.full_name, `${d.circle.name} · رواية ${d.circle.riwaya}${d.circle.teacher ? ' · ' + d.circle.teacher : ''}`,
        `<button class="btn-2" id="back">${icon('back')} الزاد</button>`)}
        <div class="zp-top">
          <div class="zp-ring" style="--p:${sm.pct}"><div><b>${sm.pct}٪</b><span>من القرآن</span></div></div>
          <div class="zp-figs">
            <div><span>المحفوظ</span><b>${esc(sm.text)}</b><small>${sm.surahs_done ? `أتمّ ${M.countAr(sm.surahs_done, 'سورة واحدة', 'سورتين', 'سور', 'سورة')}` : ''}</small></div>
            <div><span>هذا الشهر</span><b>${sm.month_ayahs ? '+' + esc(sm.month_text) : '—'}</b></div>
            <div><span>الحضور</span><b>${sm.rate == null ? '—' : sm.rate + '٪'}</b><small>${sm.total ? `${sm.present} من ${M.countAr(sm.total, 'جلسة واحدة', 'جلستين', 'جلسات', 'جلسة')}` : ''}</small></div>
            <div><span>آخر حفظ</span><b class="sm">${esc(nz(sm.last_hifz, '—'))}</b><small>${sm.last_grade ? esc(sm.last_grade) : ''}</small></div>
          </div>
        </div>

        <div class="card" id="zd"><header><h3>ديون الحفظ${sm.debt_n ? ` <span class="tag warn">${esc(ayT(sm.debt_n))}</span>` : ''}</h3>${ro ? '' : `<button class="btn-2 btn-s" id="zd-add">${icon('plus')} دَين</button>`}</header>
          ${sm.debts.length ? `<ul class="skip-l">${sm.debts.map(x => `<li><span><b>${esc(x.text)}</b><br><small class="muted">${esc([{ 'غائب': 'غاب عن لوحه', 'يُعيد': 'سمّعه ولم يُقبل', 'حفظ بعضه': 'حفظ بعض اللوح' }[x.why] || x.why, M.dt(x.at), x.note].filter(Boolean).join(' · '))}</small></span>${ro ? '' : `<button type="button" class="btn-link" data-zoff="${x.v.join()}">أسقطه</button>`}</li>`).join('')}</ul>
            <p class="muted" style="margin:.6rem 0 0;font-size:var(--t1)">${ro ? '' : 'يقضيها في جلسة التسميع: تظهر تحت اسمه، فالمس ما سمّعه منها.'}</p>` : '<p class="muted" style="margin:0">لا دَين عليه. وما لم يحفظه من المطلوب يظهر هنا وحده حتّى يسمّعه.</p>'}
          ${st.debt_off.length ? `<details class="opt"><summary>ما أُسقط عنه <small>${st.debt_off.length}</small></summary><ul class="skip-l">${[...st.debt_off].reverse().map(x => `<li><span>${esc(x.text)}<br><small class="muted">${esc([M.dt(x.at), x.by].filter(Boolean).join(' · '))}</small></span>${ro ? '' : `<button type="button" class="btn-link" data-zon="${esc(x.id)}">أعده</button>`}</li>`).join('')}</ul></details>` : ''}
        </div>

        <div class="card"><header><h3>${icon('mushaf')} خريطة الحفظ: الأحزاب الستّون</h3>
          ${ro ? '' : `<button class="btn-2 btn-s" id="prior">${editPrior ? `${icon('check')} تمّ` : 'تحديد المحفوظ قبل الالتحاق'}</button>`}</header>
          ${editPrior ? `<div class="msg info" style="margin-top:0">انقر الأحزاب التي كان يحفظها قبل التحاقه بالحلقة، ثمّ «تمّ». تُحسب في خريطته دون أن تُنسب إلى الحلقة.</div>` : ''}
          <div class="zmap ${editPrior ? 'editing' : ''}">${Array.from({ length: 30 }, (_, j) => `<div class="zj"><span class="zj-n">الجزء ${j + 1}</span>
            ${tile(j * 2 + 1)}${tile(j * 2 + 2)}</div>`).join('')}</div>
          <div class="zlegend" style="margin-top:.7rem"><span><i class="z4"></i> حُفظ في الحلقة</span><span><i class="zpre"></i> قبل الالتحاق</span><span><i class="z2"></i> بعض الحزب</span><span><i class="z0"></i> لم يُحفظ</span></div>
        </div>

        <div class="grid g2">
          <div class="card"><header><h3>السور</h3><span class="muted" style="font-size:var(--t1)">${d.surahs.filter(x => x.got === x.n).length} كاملة من ${d.surahs.length}</span></header>
            ${d.surahs.length ? `<div class="zsur">${d.surahs.sort((a, b) => (b.got === b.n) - (a.got === a.n) || b.s - a.s).map(x => `<span class="${x.got === x.n ? 'done' : ''}" style="--p:${Math.round(100 * x.got / x.n)}%">
              ${esc(x.name)}${x.got === x.n ? '' : ` <small>${x.got} من ${x.n}</small>`}</span>`).join('')}</div>` : '<p class="muted" style="margin:0">لا شيء بعد.</p>'}</div>
          <div class="card"><header><h3>الحفظ شهرًا بشهر</h3></header>
            ${d.growth.length ? (() => { const mx = Math.max(1, ...d.growth.map(g => g.ayahs));
              return `<div class="zgrow">${d.growth.map(g => `<div><span>${esc(g.name)}</span><i><u style="width:${Math.round(100 * g.ayahs / mx)}%"></u></i>
                <b>${g.ayahs > 0 ? esc(g.text) : '—'}</b></div>`).join('')}</div>`; })() : '<p class="muted" style="margin:0">لا جلسات بعد.</p>'}</div>
        </div>

        ${d.talks.length ? `<div class="card" id="zt"><header><h3>كلماته التربوية <span class="tag">${d.talks.length}</span></h3></header>
          <ul class="skip-l">${d.talks.slice(0, 12).map(x => `<li><span><b>${esc(x.topic || 'بلا موضوع مكتوب')}</b><br><small class="muted">${esc(M.dt(x.date))}</small></span></li>`).join('')}</ul></div>` : ''}

        <div class="card" id="zx"><header><h3>الامتحانات</h3>${ro ? '' : `<button class="btn-2 btn-s" id="zx-add">${icon('plus')} امتحان</button>`}</header>
          ${due.length ? `<p style="margin-top:0">${due.length === 1 ? `أتمّ الجزء ${due[0]} ولم يُمتحن فيه بعد.` : `أتمّ أجزاء لم يُمتحن فيها بعد: ${due.join('، ')}.`}</p>` : ''}
          ${st.exams.length ? `<ul class="skip-l">${st.exams.map(x => `<li><span><b>${esc(x.what)}</b> <span class="tag ${GRADE_TAG[x.grade] || ''}">${esc(x.grade)}</span><br><small class="muted">${esc([M.dt(x.date), 'عند ' + x.by, x.note].filter(Boolean).join(' · '))}</small></span>${ro ? '' : `<button type="button" class="btn-link bad" data-zxdel="${esc(x.id)}">حذف</button>`}</li>`).join('')}</ul>` : due.length ? '' : '<p class="muted" style="margin:0">يُمتحن الطالب إذا أتمّ جزءًا أو ختم موسمه، عند غير معلّمه.</p>'}
        </div>

        <div class="card"><header><h3>${icon('users')} ملفّ الشخص الواحد</h3></header>
          ${d.member ? `<div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap"><span>مرتبط في المنهل بالمتربّي <b>${esc(d.member.full_name)}</b> · ${esc(d.member.group)}</span>
              ${ro ? '' : '<button class="btn-link bad" id="unlink">فكّ الربط</button>'}</div>`
            : `<div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap"><span class="muted">إن كان هذا الطالب متربّيًا في أحد أفواج المنهل فاربطهما، ليظهر حفظه في ملفّه التربويّ.</span>
              ${ro || !M.allowedViews().includes('members') ? '' : '<button class="btn-2 btn-s" id="link">ربط بمتربٍّ</button>'}</div>`}
        </div>

        <div class="card"><header><h3>سجلّ التسميع</h3></header>
          ${d.history.length ? `<div class="tw"><table class="stack"><thead><tr><th>التاريخ</th><th>الحضور</th><th>الحفظ الجديد</th><th>المراجعة</th><th>ملاحظة</th></tr></thead><tbody>
            ${d.history.map(h => `<tr><td><b>${esc(M.dt(h.date))}</b></td><td>${stateTag(h.state)}</td>
              <td>${h.hifz ? `${esc(h.hifz)} ${h.grade ? `<span class="tag ${GRADE_TAG[h.grade] || ''}">${esc(h.grade)}</span>` : ''}` : h.pay.length ? '' : '<span class="muted">—</span>'}${h.pay.length ? `${h.hifz ? '<br>' : ''}<small>قضى دَينًا: ${esc(h.pay.join('، '))}</small>` : ''}</td>
              <td>${h.rev ? `${esc(h.rev)} ${h.rgrade ? `<span class="tag ${GRADE_TAG[h.rgrade] || ''}">${esc(h.rgrade)}</span>` : ''}` : '<span class="muted">—</span>'}</td>
              <td class="muted">${esc(nz(h.note, ''))}</td></tr>`).join('')}</tbody></table></div>` : empty('لا جلسات بعد', '')}
        </div></div>`;
      $('#back').onclick = () => { sessionStorage.setItem('tab_zad', 'prog'); M.go('zad'); };
      if ($('#prior')) $('#prior').onclick = async () => {
        if (editPrior) { await api.put('/zad/student/' + id, { prior: [...prior] }); toast('حُفظ المحفوظ قبل الالتحاق'); return M.render(); }
        editPrior = true; draw();
      };
      if (editPrior) $$('.zt').forEach(b => b.onclick = () => { const h = Number(b.dataset.h); prior.has(h) ? prior.delete(h) : prior.add(h); b.classList.toggle('pre'); });
      const put = async (b, t) => { await api.put('/zad/student/' + id, b); toast(t); M.render(); };
      if ($('#zd-add')) $('#zd-add').onclick = () => modal({ title: 'دَين على ' + st.full_name,
        body: '<p class="msg info" style="margin-top:0">لما سبق التسجيل في التطبيق. وما فات في الجلسات يُحسب وحده.</p>'
          + `<div class="field"><label for="zd_s">السورة</label><select id="zd_s" name="s"><option value="">السورة</option>${surahOpts()}</select></div>`
          + field('من الآية', 'a1', { type: 'number', value: 1, min: 1 }) + field('إلى الآية', 'a2', { type: 'number', min: 1 }) + field('ملاحظة', 'note', { placeholder: 'اختياريّة' }),
        actions: [{ label: 'حفظ', run: async (b) => { await put({ debt: vals(b) }, 'أُضيف الدَّين'); } }] });
      $$('[data-zoff]', view).forEach(b => b.onclick = async () => { const v = b.dataset.zoff.split(',').map(Number);
        if (await M.confirmBox(`إسقاط «${M.rangeText(v, d.circle.riwaya)}» عن الطالب؟ لا يُطالَب به، ولا يُحسب في محفوظه.`, { title: 'إسقاط دَين', yes: 'أسقطه', soft: true })) await put({ debt_off: v }, 'أُسقط الدَّين'); });
      $$('[data-zon]', view).forEach(b => b.onclick = () => put({ debt_on: b.dataset.zon }, 'عاد إلى ديونه'));
      if ($('#zx-add')) $('#zx-add').onclick = () => modal({ title: 'امتحان ' + st.full_name,
        body: select('في ماذا؟', 'what', [...Array.from({ length: 30 }, (_, j) => `الجزء ${j + 1}`), 'ختام الموسم', 'ختمة كاملة'], due.length ? `الجزء ${due[due.length - 1]}` : 'ختام الموسم')
          + field('من امتحنه؟', 'by', { required: true, placeholder: 'اسم الممتحن، وهو غير معلّمه' }) + select('النتيجة', 'grade', d.grades, d.grades[0])
          + field('التاريخ', 'date', { type: 'date', value: today(), max: today() }) + field('ملاحظة', 'note', { placeholder: 'اختياريّة' }),
        actions: [{ label: 'حفظ', run: async (b) => { await api.put('/zad/student/' + id, { exam: vals(b) }); toast('حُفظ الامتحان'); M.render(); } }] });
      $$('[data-zxdel]', view).forEach(b => b.onclick = async () => { if (!(await M.confirmBox('حذف هذا الامتحان من سجلّ الطالب؟', { yes: 'احذفه' }))) return; await api.put('/zad/student/' + id, { exam_del: b.dataset.zxdel }); toast('حُذف'); M.render(); });
      if ($('#unlink')) $('#unlink').onclick = async () => { await api.put('/zad/student/' + id, { member_id: '' }); toast('فُكّ الربط'); M.render(); };
      if ($('#link')) $('#link').onclick = async () => {
        const ms = (await api.get('/members')).filter(m => m.status === 'نشط');
        if (!ms.length) return toast('لا متربّين في نطاقك', 'err');
        const guess = ms.find(m => m.full_name.trim() === st.full_name.trim());
        modal({ title: 'ربط ' + st.full_name + ' بمتربٍّ في المنهل',
          body: select('المتربّي', 'member_id', ms.map(m => ({ v: m.id, t: `${m.full_name} · ${m.group_name || ''}` })), guess?.id || ms[0].id)
            + (guess ? '<p class="muted" style="margin:0;font-size:var(--t1)">اخترنا المتربّي الذي يحمل الاسم نفسه؛ تأكّد أنّه هو.</p>' : ''),
          actions: [{ label: 'ربط', run: async (b) => { await api.put('/zad/student/' + id, vals(b)); toast('رُبط الملفّان'); M.render(); } }] });
      };
    };
    draw();
  });

  /* ===================== مدرسة الرواحل ===================== */
  M.route('rawahil', async (view) => {
    const { tab, pane } = modulePage(view, { key: 'rawahil', title: 'مدرسة الرواحل',
      sub: 'إعداد المربّين: المتكوّنون واللقاءات الأسبوعية',
      tabs: [{ k: 'trainees', t: 'المتكوّنون' }, { k: 'lessons', t: 'اللقاءات' }, { k: 'prog', t: 'سجلّ المتكوّنين' }, { k: 'tracks', t: 'المسارات' }] });

    if (tab.k === 'trainees') return entityPane(pane, 'trainees',
      { ...phoneOpt('trainees', M.state.clubs, (r) => r.club_id), emptyHint: 'المتكوّنون يأتون من النوادي المختلفة.' });

    if (tab.k === 'prog') {
      const rows = await api.get('/rawahil/progress');
      pane.innerHTML = rows.length ? `<p class="muted" style="margin-top:0">الواجبان محسوبان من الحصص التي حضرها المتكوّن.</p>
        <div class="tw"><table class="stack st1 tight"><thead><tr><th>المتكوّن</th><th>الفوج</th><th>النادي</th><th class="num">الحضور</th>
        <th class="num">الكتاب</th><th class="num">المادّة المسموعة</th><th>آخر امتحان</th></tr></thead><tbody>
        ${rows.map(x => `<tr${x.status === 'منقطع' ? ' style="opacity:.55"' : ''}><td><b>${esc(x.full_name)}</b></td>
          <td class="muted">${esc(nz(x.cohort))}</td><td class="muted">${esc(x.club)}</td>
          <td class="num">${x.total ? `${x.present}/${x.total} <span class="muted">(${pct(x.present, x.total)}٪)</span>` : '—'}</td>
          <td class="num">${x.present ? `${x.book}/${x.present}` : '—'}</td>
          <td class="num">${x.present ? `${x.audio}/${x.present}` : '—'}</td>
          <td>${esc(nz(x.exam))}</td></tr>`).join('')}</tbody></table></div>`
        : empty('لا متكوّنين بعد', 'أضف المتكوّنين، فيُبنى سجلّهم من اللقاءات.', 'trainee');
      return;
    }

    if (tab.k === 'tracks') {
      const lessons = await api.get('/lessons');
      const TRACKS = ['البناء التزكوي', 'البناء العلمي الشرعي', 'البناء الفكري', 'البناء المهاري', 'التدريب على العطاء'];
      pane.innerHTML = `<p class="muted" style="margin-top:0">المسارات الخمسة، وما قُدّم في كلّ مسار من مواد.</p>
        <div class="grid g2">${TRACKS.map(t => {
          const ls = lessons.filter(l => l.track === t);
          return `<div style="border:1px solid var(--line);border-radius:var(--r-s);padding:.7rem .85rem;background:var(--surface-2)">
            <div style="display:flex;align-items:center;gap:.5rem"><b>${esc(t)}</b>
              <span class="tag ${ls.length ? 'ok' : 'mut'}" style="margin-inline-start:auto">${ls.length ? M.countAr(ls.length, 'مادّة واحدة', 'مادّتان', 'موادّ', 'مادّة') : 'لا شيء بعد'}</span></div>
            ${ls.length ? `<div class="muted" style="font-size:var(--t1);margin-top:.3rem">${ls.map(l => esc(l.title || M.dt(l.date))).join(' • ')}</div>` : ''}
          </div>`;
        }).join('')}</div>`;
      return;
    }

    const [lessons, trainees] = await Promise.all([api.get('/lessons'), api.get('/trainees')]);
    const clubsN = new Set(trainees.map(t => t.club_id)).size;
    // الحضور لمتكوّني نطاقك وحدهم
    const attOf = (l) => {
      const st = trainees.map(t => l.rows?.[t.id]?.state).filter(Boolean), pr = st.filter(s => s === 'حاضر' || s === 'متأخر').length;
      const exp = trainees.filter(t => t.status !== 'منقطع' && (!l.cohort || !t.cohort || t.cohort === l.cohort)).length;
      return st.length ? `${pr}/${st.length}${exp > st.length ? ` <span class="tag warn">بقي ${exp - st.length}</span>` : ''}` : exp && l.date <= today() ? '<span class="tag warn">لم يُسجَّل</span>' : '—';
    };
    pane.innerHTML = `${M.readOnly() ? '' : `<div style="margin-bottom:.7rem">
        <button class="btn-2 btn-s" id="new">${icon('plus')} لقاء جديد</button></div>`}
      ${lessons.length ? `<p class="muted" style="margin-top:0">المدرسة واحدة ولقاءاتها مشتركة بين النوادي. ${clubsN > 1 ? 'والحضور هنا لكلّ من في نطاقك.' : 'والحضور هنا لمتكوّني ناديك وحدهم.'}</p>
        <div class="tw"><table class="stack st1 tight"><thead><tr><th>المادّة</th><th>التاريخ</th><th>الفوج</th><th>المسار</th>
        <th>المقدّم</th><th>الحضور</th><th></th></tr></thead><tbody>
        ${lessons.map(l => `<tr><td><b>${esc(nz(l.title, 'لقاء بلا عنوان'))}</b></td><td>${esc(M.dt(l.date))}</td><td>${esc(nz(l.cohort, '—'))}</td>
            <td><span class="tag">${esc(nz(l.track, '—'))}</span></td><td>${esc(nz(l.presenter, '—'))}</td>
            <td>${attOf(l)}</td>
            <td><button class="btn-link" data-open="lessons:${l.id}">فتح</button></td></tr>`).join('')}</tbody></table></div>` : empty('لا لقاءات بعد', 'اللقاء كلّ خميس: مادّة من مسار، وواجبٌ كتابٌ ومادّة مسموعة.')}`;
    $$('[data-open]').forEach(b => b.onclick = () => M.go('rowdoc', b.dataset.open));
    // يوم اللقاء يدلّ على فوجه
    const cohortOf = (d) => ({ 4: 'فوج الخميس', 6: 'فوج السبت' })[new Date(d + 'T12:00:00').getDay()];
    if ($('#new')) $('#new').onclick = () => modal({ title: 'لقاء جديد',
      onOpen: (b) => { $('[name=date]', b).addEventListener('change', (e) => { const c = M.isDate(e.target.value) && cohortOf(e.target.value); if (c) $('[name=cohort]', b).value = c; });
        M.rowsOf('lessons').then(l => { if (b.isConnected) M.suggest(b, 'presenter', l.map(x => x.presenter)); }).catch(() => {}); },
      body: field('التاريخ', 'date', { type: 'date', value: today(), required: true }) +
        select('الفوج', 'cohort', ['فوج الخميس', 'فوج السبت'], cohortOf(today()) || 'فوج الخميس') +
        select('المسار', 'track', [{ v: '', t: 'اختر المسار' }, 'البناء التزكوي', 'البناء العلمي الشرعي', 'البناء الفكري', 'البناء المهاري', 'التدريب على العطاء'], '') +
        field('عنوان المادّة', 'title') + field('المقدّم', 'presenter') +
        `<div class="row">${field('الكتاب المقرَّر', 'reading')}${field('المادّة المسموعة', 'listening')}</div>`,
      actions: [{ label: 'إنشاء وفتح', run: async (b) => {
        const r = await api.post('/lessons', vals(b)); if (r.existed) toast('هذا اللقاء مفتوح من قبل'); M.go('rowdoc', 'lessons:' + r.id);
      } }] });
  });

  /* ===================== هذه سبيلي ===================== */
  M.route('sabili', async (view) => {
    const { tab, pane } = modulePage(view, { key: 'sabili', title: 'هذه سبيلي', sub: 'كلمة طيّبة نحملها إلى الناشئة حيث هم',
      tabs: [{ k: 'week', t: 'الزيارات' }, { k: 'sab_places', t: 'الأماكن' }, { k: 'topics', t: 'الموادّ' }, { k: 'team', t: 'الرواحل' }, { k: 'sum', t: 'الأثر' }, { k: 'missions', t: 'الثغور' }, ...(M.MEDIA_TRACK ? [{ k: 'media', t: 'المادّة الإعلامية' }] : [])] });
    if (tab.k === 'week') { const top = document.createElement('div'); $('.phead', view).after(top); top.outerHTML = await M.sabil.hero(); }
    if (M.sabil[tab.k]) return M.sabil[tab.k](pane);
    if (tab.k === 'sab_places') return entityPane(pane, 'sab_places', { sort: (a, b) => (a.deal === 'توقّفت الزيارة') - (b.deal === 'توقّفت الزيارة') || a.name.localeCompare(b.name, 'ar'),
      emptyHint: 'أضف كلّ مكان وافق أن يستضيفكم: مدرسة قرآنيّة، أو مسجد، أو فوج كشفيّ. ومنه تُحدَّد مواعيد الزيارات.' });
    const rank = (m) => M.missionLate(m) ? 0 : m.status === 'أُنجز' ? 2 : 1;
    const send = M.hooks.sabiliCan?.();
    if (tab.k === 'missions') return entityPane(pane, 'missions',
      { extra: send ? `<button class="btn-2 btn-s" data-stg>${icon('send')} إلى الإعلام</button>` : '', wire: (b) => { const t = $('[data-stg]', b); if (t) t.onclick = () => M.hooks.tgFromSabili(); },
        late: M.missionLate, sort: (a, b) => rank(a) - rank(b) || (rank(a) === 2 ? String(b.due || '').localeCompare(String(a.due || '')) : String(a.due || '9').localeCompare(String(b.due || '9'))),
        emptyHint: 'الثغر تكليفٌ مستمرّ يُسنَد إلى متربٍّ بموعدٍ وحالة، فالتدريب على العطاء عملٌ لا كلام. أمّا الفعاليات (محاضرة، مبادرة، خرجة) فتُسجَّل بطاقةَ نشاط في رزنامة الأنشطة أو في أوتاد.' });
    return entityPane(pane, 'media',
      { emptyHint: 'السلاسل الثلاث: فتية عظماء (القدوات)، أنوار الفتح (ميادين العزّ)، مكارم (الآداب). وتُنشر المادّة في قناة النادي من صفحة «الإعلام»، فتصير هنا «نُشرت» تلقائيًّا. وموادّ النوادي الأخرى تظهر لك للاطّلاع.' });
  });

  /* ===================== مركز النور ===================== */
  M.route('nour', async (view) => {
    const { tab, pane } = modulePage(view, { key: 'nour', title: 'مركز النور التربوي',
      sub: 'نشاط محفّز في العطل: قرآن وترفيه وموادّ تربويّة',
      tabs: [{ k: 'prog', t: 'البرنامج' }, { k: 'campers', t: 'المتربّون' }, { k: 'cross', t: 'المتابعة' }, { k: 'path', t: 'الموادّ والنشاطات' }, { k: 'center_staff', t: 'الإدارة' }, { k: 'centers', t: 'المراكز' }] });
    if (M.nour[tab.k]) return M.nour[tab.k](pane);
    if (tab.k === 'centers') return entityPane(pane, 'centers',
      { emptyHint: 'المركز في العطل: يومان إلى أربعة في القصيرة، وشهر إلى أربعين يومًا في الصيف، كلّ يوم أو أيّامًا من الأسبوع.' });
    const cens = await api.get('/centers'), pOpt = (k) => phoneOpt(k, cens.map(c => ({ id: c.club_id })), (r) => cens.find(c => c.id === r.center_id)?.club_id);
    if (tab.k === 'center_staff') { const top = document.createElement('div'), box = document.createElement('div'); pane.innerHTML = ''; pane.append(top, box); await M.nour.staffTop(top); return entityPane(box, 'center_staff',
      { ...pOpt('center_staff'), emptyHint: 'الإدارة الكاملة فرصةُ تعوّدٍ على العطاء: مدير ونائبه ومسؤولو الخدمات والنشاطات والمواد.' }); }
    return entityPane(pane, 'campers', { ...pOpt('campers'), extra: M.readOnly() ? '' : `<button class="btn-2 btn-s" data-pick>${icon('users')} من الأفواج والحلقات</button>`, wire: (b) => { const t = $('[data-pick]', b); if (t) t.onclick = () => M.nour.pickForm(); },
      emptyHint: 'اختر من الأفواج والحلقات دفعة واحدة، أو أضف من هو خارج نشاطنا.' });
  });

  /* ===================== أوتاد ===================== */
  // أوتاد للنشاطات والرحلات: في js/office.js (بطاقة النشاط نفسها، بطبقتها الميدانية)

  /* ===================== محرّر جلسة (تسميع / لقاء) ===================== */
  M.route('rowdoc', async (view, arg) => {
    if (!arg || !arg.includes(':')) return M.go('hub');
    const [name, id] = arg.split(':');
    if (name === 'circle_sessions') return M.go('zad_session', id);
    const d = await api.get(`/lessons/${id}`), doc = d.doc;
    const ro = M.readOnly(), meta = !ro && d.may_edit;   // بيانات اللقاء وحذفه لنادي من أنشأه؛ والحضور لكلّ نادٍ في متكوّنيه
    const many = new Set(d.rows.map(r => r.club_id)).size > 1;
    const owner = doc.club_id && doc.club_id !== 'central' ? M.clubName(doc.club_id) : 'الإدارة المركزية';

    view.innerHTML = head(`لقاء مدرسة الرواحل · ${M.dt(doc.date)}`, [doc.track, doc.title, doc.presenter].filter(Boolean).join(' · '),
      `<button class="btn-2" data-go="rawahil">${icon('back')} رجوع</button>
       ${ro ? '' : `<button id="save">${icon('check')} حفظ</button><span class="tag ok" id="ls-state">حُفظ</span>`}
       ${meta ? '<button class="btn-danger" id="del">حذف</button>' : ''}`) + `
      <div class="card">${meta || ro ? '' : `<p class="muted" style="margin-top:0">أنشأ هذا اللقاء: ${esc(owner)}. بياناته للاطّلاع، وتسجّل أنت حضور متكوّني ناديك.</p>`}
        <form id="meta"><fieldset ${meta ? '' : 'disabled'} style="border:0;padding:0;margin:0;min-width:0">
        <div class="row">${field('التاريخ', 'date', { type: 'date', value: doc.date })}${select('الفوج', 'cohort', [{ v: '', t: 'الأفواج كلّها' }, 'فوج الخميس', 'فوج السبت'], doc.cohort)}
        ${select('المسار', 'track', ['', 'البناء التزكوي', 'البناء العلمي الشرعي', 'البناء الفكري', 'البناء المهاري', 'التدريب على العطاء'], doc.track)}</div>
        <div class="row">${field('عنوان المادّة', 'title', { value: doc.title })}${field('المقدّم', 'presenter', { value: doc.presenter })}</div>
        <div class="row">${field('الكتاب المقرَّر', 'reading', { value: doc.reading })}
        ${field('المادّة المسموعة', 'listening', { value: doc.listening })}</div>
      </fieldset></form></div>
      <div class="card"><header><h3>الحضور والواجبات</h3>
        <div class="sp"><span class="tag mut" id="count">—</span>
        ${ro ? '' : `<button class="btn-2 btn-s" id="all">${icon('check')} الباقون حاضرون</button>`}</div></header>
      ${d.rows.length ? `<div class="tw"><table id="rt" class="stack st1"><thead><tr><th>الاسم</th><th>الحضور</th><th>الواجبان</th><th>علامة الامتحان</th><th>ملاحظة</th></tr></thead><tbody>
        ${d.rows.map(r => `<tr data-p="${esc(r.person_id)}">
          <td><b>${esc(r.name)}</b>${many ? ` <span class="muted" style="font-size:var(--t1)">${esc(M.clubName(r.club_id))}</span>` : ''}</td>
          <td><div class="states">${['حاضر', 'متأخر', 'غائب بعذر', 'غائب'].map((st, i) => `
            <input type="radio" id="s_${esc(r.person_id)}_${i}" name="s_${esc(r.person_id)}" value="${st}"
              ${r.state === st ? 'checked' : ''} ${ro ? 'disabled' : ''}>
            <label for="s_${esc(r.person_id)}_${i}">${st}</label>`).join('')}</div></td>
          <td><div class="ward">
            <label><input type="checkbox" data-c="book" ${r.book ? 'checked' : ''} ${ro ? 'disabled' : ''}>الكتاب</label>
            <label><input type="checkbox" data-c="audio" ${r.audio ? 'checked' : ''} ${ro ? 'disabled' : ''}>المادّة</label></div></td>
          <td><input data-f="exam" aria-label="علامة الامتحان" value="${esc(r.exam || '')}" placeholder="—" ${ro ? 'disabled' : ''}></td>
          <td><input data-f="note" aria-label="ملاحظة" value="${esc(r.note || '')}" placeholder="—" ${ro ? 'disabled' : ''}></td>
        </tr>`).join('')}</tbody></table></div>`
        : empty('لا متكوّنين من نطاقك في هذا الفوج', 'أضفهم، ثمّ سجّل حضورهم.', 'trainee')}</div>`;
    $$('[data-go]').forEach(b => b.onclick = () => M.go(b.dataset.go));

    const collect = () => $$('#rt tbody tr').map(tr => {
      const o = { person_id: tr.dataset.p, name: $('b', tr).textContent, state: $('input[type=radio]:checked', tr)?.value || null };
      $$('[data-f]', tr).forEach(i => o[i.dataset.f] = i.value.trim());
      $$('[data-c]', tr).forEach(i => o[i.dataset.c] = i.checked);
      return o;
    });
    const recount = () => {
      const rows = collect(), p = rows.filter(r => r.state === 'حاضر' || r.state === 'متأخر').length, left = rows.filter(r => !r.state).length;
      $('#count').textContent = rows.length ? `${p} حاضر من ${rows.length}${left ? ` · بقي ${left} بلا تسجيل` : ''}` : '—';
      if ($('#all')) $('#all').hidden = !left;
    };
    recount();
    if (ro) return;
    const save = async () => {
      const rows = collect(), seen = keep.count(), left = rows.filter(r => !r.state);
      // واجب أو علامة أو ملاحظة لمن لم يُسجَّل حضوره: لا تُحفظ وحدها، فلا تسقط بصمت
      const lost = left.find(r => r.book || r.audio || r.exam || r.note);
      if (lost) { toast(`سجّل حضور ${lost.name} أوّلًا، فقد كتبت له واجبًا أو ملاحظة`, 'err'); return false; }
      try {
        await api.put(`/lessons/${id}`, { ...(meta ? vals($('#meta')) : {}), rows });
        toast(left.length ? `حُفظ، وبقي ${left.length} بلا تسجيل` : 'حُفظ'); keep.clean(seen); return true;
      } catch (e) { toast(e.message, 'err'); return false; }
    };
    const keep = M.hold({ save, back: 'rawahil', paint: (x) => { const t = $('#ls-state'); if (t) { t.textContent = x ? 'لم يُحفظ بعد' : 'حُفظ'; t.className = 'tag ' + (x ? 'warn' : 'ok'); } } });
    ['input', 'change'].forEach(ev => view.querySelectorAll('#meta, #rt').forEach(x => x.addEventListener(ev, () => { keep.touch(); recount(); })));
    $('#all').onclick = () => {
      $$('#rt tbody tr').forEach(tr => { if (!$('input[type=radio]:checked', tr)) $('input[value="حاضر"]', tr).checked = true; });
      keep.touch(); recount();
    };
    $('#save').onclick = async (e) => { e.target.disabled = true; const ok = await save(); e.target.disabled = false; if (ok && meta && ($('#meta [name=cohort]').value !== (doc.cohort || '') || $('#meta [name=date]').value !== doc.date)) M.render(); };
    if ($('#del')) $('#del').onclick = async () => {
      if (!(await M.confirmBox('حذف هذا اللقاء وحضوره وواجباته؟'))) return;
      try { const at = M.state.view; await M.removeDoc('lessons', id, () => api.del(`/lessons/${id}`), 'حُذف اللقاء', [at, id]); keep.clean(); M.go('rawahil'); } catch (e) { toast(e.message, 'err'); }
    };
  });

  /* ===================== المتابعة: مهامّ مُسنَدة ===================== */
  M.route('tasks', async (view) => {
    const all = await api.get('/tasks');
    const mineN = all.filter(t => t.mine && t.status === M.TASK_OPEN).length;
    let who = sessionStorage.getItem('t_who') || (M.state.admin || !mineN ? 'all' : 'mine');
    let st = sessionStorage.getItem('t_st') || M.TASK_OPEN;
    const open = all.filter(t => t.status === M.TASK_OPEN);
    const m0 = today().slice(0, 7);
    const shown = all.filter(t => (who === 'all' || t.mine) && (st === 'all' || t.status === st));
    const chip = (k, v, cur, t) => `<button class="chip ${cur === v ? 'on' : ''}" data-${k}="${v}">${t}</button>`;

    view.innerHTML = head('متابعة المتربّين', 'كلّ تنبيه يُسنَد إلى من يتولّاه ويُغلَق بمتابعة مكتوبة، ومعه ما أُسند من قرارات وتوجيهات') + `
      <div class="grid g4" style="margin-bottom:1rem">
        ${stat('المسندة إليّ', mineN)}
        ${stat('المفتوحة في نطاقي', open.length)}
        ${stat('المتأخّرة', open.filter(t => t.overdue).length, 'تجاوزت موعدها', open.some(t => t.overdue) ? 'gold' : '')}
        ${stat('أُنجزت هذا الشهر', all.filter(t => t.status === M.TASK_DONE && String(t.closed || '').startsWith(m0)).length)}
      </div><div id="mb-sum"></div>
      <div class="card">
        <div class="chips" style="margin-bottom:.5rem">
          ${chip('who', 'mine', who, 'المسندة إليّ')}${chip('who', 'all', who, 'كلّ المهامّ في نطاقي')}
          <span style="width:1px;background:var(--line);margin-inline:.3rem"></span>
          ${chip('st', M.TASK_OPEN, st, 'مفتوحة')}${chip('st', M.TASK_DONE, st, 'أُنجزت')}${chip('st', M.TASK_CANCEL, st, 'أُلغيت')}${chip('st', 'all', st, 'الكلّ')}
        </div>
        ${shown.length ? `<div class="tw"><table class="stack"><thead><tr><th>المتربّي / التوجيه</th><th>الفوج</th><th>يتولّاها</th>
          <th>السبب</th><th>${st === M.TASK_OPEN ? 'الموعد' : 'الحال'}</th><th></th></tr></thead><tbody>
          ${shown.map(t => `<tr${t.overdue ? ' class="late"' : ''}>
            <td>${t.kind === 'office'
                ? `<span class="tag">${esc(t.source === 'duty' ? 'من المداومة' : t.source === 'eval' ? 'من تقييم النادي' : 'قرار')}</span> <b>${esc(t.title)}</b>${t.meeting_id ? `<div><button class="btn-link" style="font-size:var(--t1)" data-tmeet="${esc(t.meeting_id)}">من ${esc(M.dtIn(t.meeting_title || 'الاجتماع'))}</button></div>` : ''}`
                : t.kind === 'cell'
                ? `<span class="tag gold">توجيه</span> <b>${esc(t.title)}</b>${t.report_id ? `<div><button class="btn-link" style="font-size:var(--t1)" data-cellrep="${esc(t.club_id)}|${esc(t.period || '')}">من تقرير ${esc(t.period ? t.period.replace(/^[lm]:/, '') : '')}</button></div>` : ''}`
                : `<button class="btn-link" data-tprof="${esc(t.member_id)}"><b>${esc(t.member_name)}</b></button>`}
              <div class="muted" style="font-size:var(--t1)">أُسندت ${esc(M.dt(t.created))}${t.created_by ? ' · ' + esc(t.created_by) : ''}</div></td>
            <td class="muted">${esc(t.group_name)}<div style="font-size:var(--t1)">${esc(t.club_name)}</div></td>
            <td>${t.mine ? '<span class="tag ok">أنت</span>' : esc(t.assignee_name)}</td>
            <td>${esc(nz(t.reason))}${t.note ? `<div class="muted" style="font-size:var(--t1)">${esc(t.note)}</div>` : ''}</td>
            <td>${t.status === M.TASK_OPEN ? dueTag(t)
              : t.status === M.TASK_DONE ? `<span class="tag ok">أُنجزت ${esc(M.dt(t.closed) || '')}</span>
                  <div class="muted" style="font-size:var(--t1);max-width:22rem">${esc(nz(t.outcome, ''))}</div>`
              : `<span class="tag mut">أُلغيت ${esc(M.dt(t.closed) || '')}</span>`}</td>
            <td style="white-space:nowrap">${t.status === M.TASK_OPEN && !M.readOnly() ? `
              <button class="btn-s" data-tclose="${esc(t.id)}">${icon('check')} ${t.kind === 'cell' || t.kind === 'office' ? 'إنجاز' : 'إغلاق بمتابعة'}</button>
              <button class="btn-link" data-tedit="${esc(t.id)}">تعديل</button>
              <button class="btn-link bad" data-tcancel="${esc(t.id)}">إلغاء</button>` : ''}</td>
          </tr>`).join('')}</tbody></table></div>`
          : empty(st === M.TASK_OPEN ? (who === 'mine' ? 'لا مهامّ مفتوحة عندك' : 'لا مهامّ مفتوحة') : 'لا شيء هنا',
              'تُسنَد المهمّة من قائمة «يحتاجون متابعة» في اللوحة أو صفحة الفوج، أو من ملفّ المتربّي.')}
      </div>`;
    window.MurtaqaMember?.summaryCard($('#mb-sum'));
    $$('[data-who]').forEach(b => b.onclick = () => { sessionStorage.setItem('t_who', b.dataset.who); M.render(); });
    $$('[data-st]').forEach(b => b.onclick = () => { sessionStorage.setItem('t_st', b.dataset.st); M.render(); });
    bindTasks(view, all);
  });

  /* ===================== صيغ العدد والأسطر المشتركة ===================== */
  const N = { club: (n) => M.countAr(n, 'نادٍ واحد', 'ناديان', 'نوادٍ', 'ناديًا'), group: (n) => M.countAr(n, 'فوج واحد', 'فوجان', 'أفواج', 'فوجًا'),
    member: (n) => M.memCount(n), sess: (n) => M.countAr(n, 'حصة واحدة', 'حصّتان', 'حصص', 'حصة') };
  const dots = (...x) => x.map(v => String(v ?? '').trim()).filter(Boolean).join(' · ');

  /* ===================== التقرير الشهري ===================== */
  const pctTxt = (v) => v == null ? '—' : v + '٪';
  // على كم تسجيلة بُني معدّل الوِرد؟ فالمعدّل من تسجيلتين غير المعدّل من ثلاثين
  const wardNote = (sm) => !sm.presents ? '' : !sm.ward_n ? 'لم يُسجَّل بعد' : sm.ward_n < sm.presents ? `سُجّل ${sm.ward_n} من ${sm.presents}` : '';
  const delta = (r) => {
    if (!r.prev || r.prev.rate == null || r.summary.rate == null) return '';
    const d = r.summary.rate - r.prev.rate;
    const w = Math.abs(d) === 1 ? 'نقطة' : Math.abs(d) === 2 ? 'نقطتان' : Math.abs(d) <= 10 ? 'نقاط' : 'نقطة';
    return d === 0 ? `مثل «${esc(r.prev.name)}»` : `${d > 0 ? '+' : '−'}${Math.abs(d) === 2 ? '' : Math.abs(d) + ' '}${w} عن «${esc(r.prev.name)}»`;
  };
  const sessWord = (n) => n === 1 ? 'حصة واحدة' : n === 2 ? 'حصّتان' : n >= 3 && n <= 10 ? `${n} حصص` : `${n} حصة`;

  // جسم التقرير: يُستعمل في الشاشة وفي ملفّ الطباعة
  function reportBody(r, { withNote = true } = {}) {
    const g = r.group, sm = r.summary, pd = r.period;
    const range = pd.from ? (pd.from === pd.to ? M.dt(pd.from, 1) : `${M.dt(pd.from)} إلى ${M.dt(pd.to, 1)}`) : 'لا حصص في هذه المدّة';
    const fig = (k, v, s = '', cls = '') => `<div class="mr-fig ${cls}"><span>${esc(k)}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
    const lead = !sm.sessions ? `لم تُسجَّل لهذا الفوج حصص في «${esc(pd.name)}».`
      : `انعقدت ${sessWord(sm.sessions)}${pd.expected ? ` من ${pd.expected}` : ''}، وبلغ الحضور ${pctTxt(sm.rate)}${r.prev && r.prev.rate != null ? ` (${delta(r)})` : ''}`
        + `${sm.ward != null ? `، ومعدّل وِرد المحاسبة ${sm.ward}٪` : ''}.`
        + (r.alerts.length ? ` وفي دائرة التنبيه ${r.alerts.length === 1 ? 'متربٍّ واحد' : r.alerts.length === 2 ? 'متربّيان' : r.alerts.length + ' من المتربّين'}.` : ' ولا أحد في دائرة التنبيه.');
    const nt = r.note || {};
    return `<section class="mr">
      <header class="mr-head">
        <div><div class="mr-kicker">التقرير الشهري · ${esc(pd.name)}</div>
          <h2>${esc(g.name)}</h2>
          <div class="mr-sub">${esc(dots(g.club_name, g.level, g.gender, g.meeting_day && `${g.meeting_day} ${g.meeting_time || ''}`))}</div>
          ${r.staff.length ? `<div class="mr-sub">${r.staff.map(x => `${esc(x.role)}: ${esc(x.name)}`).join(' · ')}</div>` : ''}</div>
        <div class="mr-range">${esc(range)}</div>
      </header>
      <p class="mr-lead">${lead}</p>
      <div class="mr-figs">
        ${fig('الحصص', sm.sessions, pd.expected ? `من ${pd.expected} في ${pd.ram ? 'رمضان' : 'الشهر التربوي'}` : '')}
        ${r.impact && r.impact.score != null ? fig('أثر الموادّ', r.impact.score + '٪', 'درجة التمكّن في حصّة القياس', 'gold') : ''}
        ${fig('الحضور', pctTxt(sm.rate), delta(r), 'gold')}
        ${fig('وِرد المحاسبة', pctTxt(sm.ward), wardNote(sm))}
        ${fig('المتربّون', sm.members)}
        ${fig('المتابعات الفردية', sm.followups, sm.tasks_opened || sm.tasks_closed ? `مهامّ: ${sm.tasks_opened} أُسندت · ${sm.tasks_closed} أُنجزت` : '')}
      </div>

      ${r.sessions.length ? `<h3>الحصص ومضمونها</h3>
      <table class="mr-t stack st1 tight"><thead><tr><th>التاريخ</th><th>#</th><th>المادّة الأولى</th><th>المادّة الثانية</th><th>الكلمة التوجيهية</th><th>الحضور</th></tr></thead><tbody>
        ${r.sessions.map(x => `<tr><td>${esc(M.dt(x.date))}<div class="mr-m">${esc(M.dayOf(x.date))}</div></td><td>${esc(nz(x.session_no))}</td>
          ${x.kind === 'athar' ? `<td colspan="2" class="nl fw"><b>قياس الأثر والمراجعة</b><div class="mr-m">مراجعة موادّ الشهر وتقدير أثرها في المتربّين</div></td>`
          : x.kind === 'takmili' ? `<td colspan="2" class="nl fw"><b>النشاط التكميلي</b>${x.activity || x.act_type ? `: ${esc(x.activity || x.act_type)}` : ''}<div class="mr-m">${esc([x.act_type && x.activity ? x.act_type : '', x.act_place].filter(Boolean).join(' · '))}</div></td>`
          : `<td>${esc(nz(x.material_1))}${x.axis_1 ? `<div class="mr-m">${esc(x.axis_1)}</div>` : ''}</td>
          <td>${esc(nz(x.material_2))}${x.axis_2 ? `<div class="mr-m">${esc(x.axis_2)}</div>` : ''}</td>`}
          <td class="mr-wrap fw">${esc(nz(String(x.guiding_word || '').slice(0, 140)))}</td>
          <td>${x.marked ? `${x.present}/${x.marked}` : '—'}</td></tr>`).join('')}
      </tbody></table>` : ''}

      ${r.impact ? `<h3>أثر موادّ الشهر${r.impact.score != null ? ` · درجة التمكّن العامّة ${r.impact.score}٪` : ''}</h3>
      <table class="mr-t stack st1 tight"><thead><tr><th>المادّة</th><th>متمكّن</th><th>متوسّط</th><th>يحتاج متابعة</th><th>التمكّن</th></tr></thead><tbody>
        ${r.impact.materials.map(m => `<tr${m.low * 2 >= m.n ? ' class="mr-low"' : ''}><td><b>${esc(m.title)}</b>${m.axis ? `<div class="mr-m">${esc(m.axis)}</div>` : ''}</td>
          <td>${m.good}</td><td>${m.mid}</td><td>${m.low}</td>
          <td><span class="mr-bar"><i style="width:${Math.round(m.good / m.n * 100)}%"></i></span> ${Math.round(m.good / m.n * 100)}٪</td></tr>`).join('')}
      </tbody></table>
      ${r.impact.weak.length ? `<p class="mr-m"><b>يحتاجون متابعةً في بعض الموادّ:</b> ${r.impact.weak.map(w => `${esc(w.full_name)} (${w.low})`).join('، ')}</p>` : ''}
      ${r.impact.notes.length ? `<p class="mr-m"><b>ملاحظات المراجعة:</b> ${r.impact.notes.map(esc).join(' · ')}</p>` : ''}` : ''}

      ${r.sessions.length ? `<div class="mr-two">
        <div><h3>المحاور المطروقة هذا الشهر</h3>${r.axes.now.length ? `<div class="mr-chips">${r.axes.now.map(a => `<span class="on">${esc(a)}</span>`).join('')}</div>` : '<p class="mr-m">لم تُحدَّد محاور المادّتين.</p>'}</div>
        <div><h3>محاور لم تُطرق بعدُ في هذا الفوج</h3>${r.axes.never.length ? `<div class="mr-chips">${r.axes.never.map(a => `<span>${esc(a)}</span>`).join('')}</div>` : `<p class="mr-m">${M.state.axes.length ? 'طُرقت المحاور كلّها.' : 'لم تُضبط قائمة المحاور بعد، وتُضاف من «الإعدادات».'}</p>`}</div>
      </div>

      <h3>المتربّون</h3>
      <table class="mr-t stack st1 tight"><thead><tr><th>المتربّي</th><th>نسبة الحضور</th><th>الوِرد</th><th>حضر</th><th>تأخّر</th><th>بعذر</th><th>غاب</th><th>متابعات</th></tr></thead><tbody>
        ${r.rows.map(x => `<tr${x.rate != null && x.rate < 50 ? ' class="mr-low"' : ''}><td><b>${esc(x.full_name)}</b>${x.status !== 'نشط' ? ` <span class="mr-m">(${esc(x.status)})</span>` : ''}</td>
          <td class="mr-r"><span class="mr-bar"><i style="width:${x.rate || 0}%"></i></span> ${pctTxt(x.rate)}</td><td>${pctTxt(x.ward)}</td>
          <td>${x.present}</td><td>${x.late}</td><td>${x.excused}</td><td>${x.absent}</td>
          <td>${x.followups || '—'}</td></tr>`).join('')}
      </tbody></table>

      <div class="mr-two">
        <div><h3>بنود وِرد المحاسبة</h3>${!sm.ward_n ? '<p class="mr-m">لم يُسجَّل الوِرد في هذه المدّة.</p>' : r.ward.map(w => `<div class="mr-row"><span>${esc(w.label)}</span><span class="mr-bar"><i style="width:${w.value}%"></i></span><b>${w.value}٪</b></div>`).join('')}</div>
        <div><h3>في دائرة التنبيه</h3>${r.alerts.length ? r.alerts.map(a => `<div class="mr-row"><b>${esc(a.full_name)}</b><span class="mr-m">${esc(a.reasons.join('، '))}</span></div>`).join('')
          : '<p class="mr-m">لا أحد.</p>'}
          ${sm.tasks_open ? `<p class="mr-m">مهامّ متابعة مفتوحة الآن: ${sm.tasks_open}</p>` : ''}</div>
      </div>` : ''}

      ${withNote ? `<h3>تقييم المربّي</h3>
      <div class="mr-notes">
        <div><b>ما تحقّق</b><p>${esc(nz(nt.wins, '—'))}</p></div>
        <div><b>الصعوبات</b><p>${esc(nz(nt.hard, '—'))}</p></div>
        <div><b>خطة الشهر القادم</b><p>${esc(nz(nt.plan, '—'))}</p></div>
      </div>
      ${nt.author ? `<p class="mr-m">كتبه ${esc(nt.author)} · ${esc(M.dt(nt.updated) || '')}</p>` : ''}` : ''}
    </section>`;
  }

  const MR_CSS = `@page{size:A4;margin:12mm}
body{font-family:"Noto Naskh Arabic","Readex Pro",Tahoma,sans-serif;color:#16201C;margin:0;font-size:11.5px;line-height:1.6}
.mr{break-after:page}.mr:last-child{break-after:auto}
.mr-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;background:#352B5E;color:#fff;padding:12px 16px;border-radius:8px}
.mr-head h2{margin:2px 0;font-size:22px}.mr-kicker{color:#E8C97A;font-weight:700;font-size:11px}.mr-sub{opacity:.85;font-size:11px}
.mr-range{white-space:nowrap;font-weight:600;font-size:11px;background:rgba(255,255,255,.12);padding:3px 9px;border-radius:99px}
.mr-lead{font-size:13px;margin:10px 0}
.mr-figs{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:10px}
.mr-fig{border:1px solid #E6E1D6;border-radius:6px;padding:6px 8px}.mr-fig span{display:block;color:#55605A;font-size:10px}
.mr-fig b{font-size:19px;color:#352B5E}.mr-fig.gold b{color:#A67C2E}.mr-fig small{display:block;color:#55605A;font-size:9.5px}
h3{font-size:12.5px;color:#352B5E;margin:12px 0 5px;border-bottom:1px solid #E6E1D6;padding-bottom:3px}
.mr-t{width:100%;border-collapse:collapse}.mr-t th,.mr-t td{border-bottom:1px solid #F0ECE3;padding:3px 5px;text-align:start;vertical-align:top}
.mr-t th{background:#F7F5F0;font-size:10px;color:#55605A}.mr-low td{background:#FAE9E8}
.mr-m{color:#55605A;font-size:10px}.mr-wrap{max-width:220px}
.mr-two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.mr-chips span{display:inline-block;border:1px solid #E6E1D6;border-radius:99px;padding:0 7px;margin:2px;font-size:10px;color:#55605A}
.mr-chips span.on{background:#ECE9F4;border-color:#C9C2E2;color:#352B5E}
.mr-row{display:grid;grid-template-columns:minmax(0,1.3fr) 1fr auto;gap:6px;align-items:center;margin:2px 0}
.mr-bar{display:inline-block;width:70px;height:6px;background:#EEE9DF;border-radius:9px;vertical-align:middle;overflow:hidden}
.mr-row .mr-bar{width:100%}.mr-bar i{display:block;height:100%;background:#6456A0}
.mr-notes{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.mr-notes div{border:1px solid #E6E1D6;border-radius:6px;padding:6px 8px}
.mr-notes p{margin:3px 0 0;white-space:pre-wrap}`;

  function saveMonthly(list, title) {
    if (!list.length) return toast('لا حصص مسجَّلة في هذا الشهر', 'err');
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>:root{--t0:.72rem;--t1:.8rem;--t2:.88rem;--t3:1rem;--t4:1.25rem;--t5:1.6rem;--t6:2.1rem}${MR_CSS}</style></head><body>${list.map(r => reportBody(r)).join('')}</body></html>`;
    M.saveFile(`${title}.html`.replace(/[\\/:*?"<>|]/g, '-'), html);
  }

  const optG = (t, l, cur) => `<optgroup label="${esc(t)}">${l.map(x => `<option value="${esc(x.key)}" ${x.key === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`;
  // كلّ موسم وحده، وأحدثها أوّلًا؛ وما دام الموسم واحدًا فلا عنوان له
  const seasons = (l) => { const by = new Map(); for (const x of l) { const t = M.seasonTag(x.start); by.has(t) || by.set(t, []); by.get(t).push(x); }
    return by.size < 2 ? [...by.values()].map(x => ['', x]) : [...by].reverse().map(([t, x]) => [' · موسم ' + (t || '2026/2027'), x]); };
  const periodSelect = (per, cur, id = 'period') => `<select id="${id}" aria-label="الشهر">
    ${seasons(per.labels).map(([t, l]) => optG('الشهر التربوي' + t, l, cur)).join('')}${seasons(per.months).map(([t, l]) => optG('الشهر الميلادي' + t, l, cur)).join('')}
  </select>`;
  const latestPeriod = (per) => {
    const all = [...per.labels, ...per.months].sort((a, b) => String(b.start).localeCompare(String(a.start)));
    return per.labels.length ? per.labels[per.labels.length - 1].key : all[0]?.key || null;
  };

  // تقييم مكتوب في أسفل التقرير: يُسأل صاحبه قبل الخروج إن لم يحفظه، ولا يُحفظ مرّتين بضغطتين
  function noteForm(f, back, put) {
    if (!f) return;
    const btn = f.querySelector('button[type=submit]'), save = async () => {
      if (btn.disabled) return false; btn.disabled = true; const seen = keep.count();
      try { await put(vals(f)); keep.clean(seen); toast('حُفظ التقييم'); return true; } catch (err) { toast(err.message, 'err'); return false; } finally { btn.disabled = false; } };
    const keep = M.hold({ save, back, paint: (d) => btn.classList.toggle('need', d) });
    f.addEventListener('input', keep.touch);
    f.onsubmit = async (e) => { e.preventDefault(); if (await save() && !keep.count()) M.render(); };
  }

  M.route('monthly', async (view, gid) => {
    if (!gid) return M.go('groups');
    const per = await api.get('/reports/periods?group_id=' + encodeURIComponent(gid));
    const all = [...per.labels, ...per.months];
    let key = sessionStorage.getItem('mr_' + gid);
    if (!all.some(x => x.key === key)) key = latestPeriod(per);
    const g = M.state.groups.find(x => x.id === gid);
    if (!key) {
      view.innerHTML = head('التقرير الشهري', g?.name || '', `<button class="btn-2" data-go="group" data-arg="${esc(gid)}">${icon('back')} الفوج</button>`)
        + empty('لا حصص مسجَّلة بعد', 'يُبنى التقرير من حصص الفوج. واكتب «الشهر التربوي» في كلّ حصة ليُجمَع التقرير على أشهر الخطة.');
      return;
    }
    const r = await api.get(`/reports/monthly?group_id=${encodeURIComponent(gid)}&period=${encodeURIComponent(key)}`);
    const nt = r.note || {}, ro = M.readOnly();
    view.innerHTML = head('التقرير الشهري', `${r.group.name} · ${r.group.club_name}`,
      `<button class="btn-2" data-go="group" data-arg="${esc(gid)}">${icon('back')} الفوج</button>
       <button class="btn-2" data-go="parents" data-arg="${esc(gid)}">بطاقات الأولياء</button>
       <button id="dl">${icon('download')} تنزيل للطباعة</button>`) + `
      <div class="card"><div class="toolbar" style="margin:0">
        <div class="field"><label>الشهر</label>${periodSelect(per, key)}</div>
        ${per.labels.length ? '' : '<p class="muted" style="margin:0;font-size:var(--t1)">لا أسماء للشهور التربوية في الحصص بعد، فالتقرير على الشهر الميلادي.</p>'}
      </div></div>
      <div class="card mr-screen">${reportBody(r, { withNote: ro })}</div>
      ${ro ? '' : `<div class="card"><header><h3>تقييم المربّي لهذا الشهر</h3></header>
        <p class="muted" style="margin-top:0">يُحفظ مع التقرير ويظهر في الملفّ المطبوع.</p>
        <form id="mnote">
          <div class="row">${area('ما تحقّق', 'wins', nt.wins || '', 'ما الذي نجح؟ أيّ أثر لمسته في المتربّين؟')}
          ${area('الصعوبات', 'hard', nt.hard || '', 'ما الذي تعثّر، ولماذا؟')}</div>
          ${area('خطة الشهر القادم', 'plan', nt.plan || '', 'ما الذي ستركّز عليه؟')}
          <button type="submit">${icon('check')} حفظ التقييم</button>
          ${nt.author ? `<span class="muted" style="margin-inline-start:.6rem;font-size:var(--t1)">آخر حفظ: ${esc(nt.author)} · ${esc(M.dt(nt.updated) || '')}</span>` : ''}
        </form></div>`}`;
    $('#period').onchange = (e) => { const to = e.target.value; e.target.value = key; M.leave(() => { sessionStorage.setItem('mr_' + gid, to); M.render(); }); };
    noteForm($('#mnote'), 'reports', (o) => api.put('/monthly_notes/' + gid, { ...o, period: key }));
    $('#dl').onclick = () => saveMonthly([r], `تقرير ${r.group.name} · ${r.period.name}`);
  });

  /* ===================== بطاقة الوليّ الشهرية ===================== */
  // رقم واتساب: يُقبل الدولي كما هو، والمحلّي الجزائري (0XXXXXXXXX) يُحوَّل إلى 213
  const waNum = (ph) => {
    let d = String(ph || '').split(/[\/،,؛]/)[0].replace(/\D/g, '');   // رقمان في الخانة: الأوّل
    if (d.startsWith('00')) d = d.slice(2); else if (/^0\d{9}$/.test(d)) d = '213' + d.slice(1); else if (/^[567]\d{8}$/.test(d)) d = '213' + d;
    d = d.replace(/^2130(?=\d{9}$)/, '213');
    return d.length >= 9 ? d : null;
  };
  M.waNum = waNum;

  /* ---------- رسالة إلى وليّ كلّ واحد بعد الحصّة أو جلسة التسميع ----------
     التطبيق يُعدّ النصّ ويفتح واتساب على رقم الوليّ، والمرسِل صاحبُ الهاتف؛ فلا يمرّ شيء بخادم. */
  function guardianText(d, r, note) {
    const day = `يوم ${M.dayOf(d.date)} ${M.dt(d.date)}`, came = r.state === 'حاضر' || r.state === 'متأخر', z = d.kind === 'students', at = z ? `جلسة التسميع في «${d.group}»` : `حصّة «${d.group}»`;
    const l = ['السلام عليكم ورحمة الله وبركاته', `${r.guardian ? 'الفاضل ' + r.guardian : 'وليّ الأمر الكريم'}،`];
    if (!came) l.push(r.state === 'غائب بعذر' ? `سجّلنا غياب ${r.name} بعذر عن ${at}، ${day}. نسأل الله لكم العافية، وننتظر الحضور في المرّة القادمة بإذن الله.`
      : `نفيدكم بغياب ${r.name} عن ${at}، ${day}. نرجو أن يكون المانع خيرًا، وأن تخبرونا بالسبب إن كان ثمّة عذر.`);
    else if (!z) { l.push(`نفيدكم بحضور ${r.name} ${at}، ${day}${r.state === 'متأخر' ? '، مع تأخّر في الوصول' : ''}.`); if (d.topics.length) l.push(`• موضوع الحصّة: ${d.topics.join('، ')}.`); }
    else {
      l.push(`هذه حصيلة ${r.name} من ${at}، ${day}:`, `• الحضور: ${r.state === 'متأخر' ? 'حضور مع تأخّر' : 'حاضر'}`);
      const g = (x) => x === 'يُعاد' ? ' (يحتاج إلى إعادته)' : x ? ` (التقدير: ${x})` : '';
      l.push(r.hifz ? `• الحفظ الجديد: ${r.hifz}${g(r.grade)}` : r.owe ? `• لم يحفظ المقدار المطلوب: ${r.owe}` : '• لم يُسجَّل حفظ جديد في هذه الجلسة');
      if (r.pay?.length) l.push(`• سمّع ممّا بقي عليه: ${r.pay.join('، ')}`);
      if (r.rev) l.push(`• المراجعة: ${r.rev}${g(r.rgrade)}`);
      if (r.debts?.length) l.push(`• بقي عليه من الحفظ: ${r.debts.slice(0, 3).join('، ')}${r.debts.length > 3 ? `، و${M.countAr(r.debts.length - 3, 'مقدار آخر', 'مقداران آخران', 'مقادير أخرى', 'مقدارًا آخر')}` : ''}`);
      if (d.talk?.sid === r.id) l.push(`• قدّم الكلمة التربوية${d.talk.topic ? ': ' + d.talk.topic : ''}، بارك الله فيه.`); else if (d.talk?.topic) l.push(`• الكلمة التربوية: ${d.talk.topic}`);
      if (r.method) l.push(`• طريقة الحفظ: ${r.method}`);
      if (r.total && r.total !== 'لا شيء بعد') l.push(`• مجموع المحفوظ: ${r.total}`);
      l.push('نرجو أن تعينوا على المراجعة في البيت، بارك الله فيكم.');
    }
    if (note && r.note) l.push(`ملاحظة: ${r.note}`);
    l.push('', 'مع التقدير،', d.by || (z ? 'معلّم الحلقة' : 'مربّي الفوج'));
    return l.join('\n');
  }
  M.guardians = async (path) => {
    const d = await api.get('/notify/' + path), ORD = { 'غائب': 0, 'غائب بعذر': 1, 'متأخر': 2, 'حاضر': 3 };
    if (!d.rows.length) return toast('أشّر الحضور واحفظه أوّلًا، ثمّ أبلغ الأولياء', 'err');
    d.rows.sort((a, b) => ORD[a.state] - ORD[b.state] || a.name.localeCompare(b.name, 'ar'));
    // ما فُتح من الرسائل: على هذا الجهاز وحده، ويُنسى بعد ثلاثة أيّام كالمسوّدات. وإن تغيّر ما سُجّل عادت الرسالة غير مرسلة
    const key = `mq_draft|sent|${M.state.myId || ''}|${path}`, hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
    let sent = {}; try { sent = JSON.parse(localStorage.getItem(key))?.m || {}; } catch { /* لا شيء */ }
    const facts = (r) => hash(JSON.stringify([r.state, r.hifz, r.grade, r.rev, r.rgrade, ...(r.owe ? [r.owe] : []), ...(r.pay?.length ? [r.pay] : [])])), own = {}, withNote = {};
    const text = (r) => own[r.id] ?? guardianText(d, r, withNote[r.id]), url = (r) => `https://wa.me/${waNum(r.phone)}?text=${encodeURIComponent(text(r))}`, away = d.rows.filter(r => r.state.startsWith('غائب')).length;
    let only = false;
    const item = (r) => { const n = waNum(r.phone), done = sent[r.id] === facts(r);
      return `<li data-g="${esc(r.id)}"><div class="gm-h"><b>${esc(r.name)}</b>${stateTag(r.state)}
          ${n ? `<a class="btn ${done ? 'btn-2' : ''} btn-s" data-wa href="${esc(url(r))}" target="_blank" rel="noopener">${done ? 'أعد فتحها' : 'واتساب'}</a>` : ''}</div>
        ${n ? `${done ? '<small class="muted gm-d">فُتحت رسالته في واتساب</small>' : ''}${r.note ? `<label class="gm-n"><input type="checkbox" data-nt ${withNote[r.id] ? 'checked' : ''}> <span>أضف الملاحظة: «${esc(r.note)}»</span></label>` : ''}
          <details><summary>اقرأ الرسالة أو عدّلها</summary><textarea data-tx rows="9" aria-label="رسالة وليّ ${esc(r.name)}">${esc(text(r))}</textarea></details>`
        : d.may ? `<div class="gm-p"><input type="tel" inputmode="tel" dir="ltr" data-ph aria-label="رقم وليّ ${esc(r.name)}" placeholder="0550 00 00 00" value="${esc(r.phone)}"><button type="button" class="btn-2 btn-s" data-sv>احفظ رقم الوليّ</button></div>`
        : `<small class="muted">${d.see ? 'لا رقم لوليّه. يضيفه المربّي.' : 'رقم الوليّ يراه المربّي أو المعلّم ورئيس النادي.'}</small>`}</li>`; };
    const paint = (b) => { const l = d.rows.filter(r => !only || r.state.startsWith('غائب'));
      b.innerHTML = `<p class="muted" style="margin-top:0">اضغط «واتساب»: تُفتح محادثة الوليّ والرسالة مكتوبة، فاضغط زرّ الإرسال فيها ثمّ ارجع إلى الذي يليه.</p>
        ${away && away < d.rows.length ? `<div class="chips"><button type="button" class="chip${only ? '' : ' on'}" data-f="0">الجميع (${d.rows.length})</button><button type="button" class="chip${only ? ' on' : ''}" data-f="1">الغائبون (${away})</button></div>` : ''}
        <ul class="gm">${l.map(item).join('')}</ul>`;
      $$('[data-f]', b).forEach(x => x.onclick = () => { only = x.dataset.f === '1'; paint(b); });
      $$('[data-g]', b).forEach(li => wire(b, li, d.rows.find(r => r.id === li.dataset.g))); };
    const again = (b, li, r) => { li.outerHTML = item(r); wire(b, $$('[data-g]', b).find(x => x.dataset.g === r.id), r); };
    const wire = (b, li, r) => {
      const a = $('[data-wa]', li), t = $('[data-tx]', li), nt = $('[data-nt]', li), sv = $('[data-sv]', li);
      if (a) a.onclick = () => { a.href = url(r); sent[r.id] = facts(r); try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), m: sent })); } catch { /* لا تخزين */ } setTimeout(() => again(b, li, r), 400); };
      if (t) t.oninput = () => { own[r.id] = t.value; };
      if (nt) nt.onchange = () => { withNote[r.id] = nt.checked; delete own[r.id]; t.value = text(r); };
      if (sv) { const inp = $('[data-ph]', li), go = async () => { sv.disabled = true;
          try { if (!waNum(M.fixPhone(inp.value))) throw new Error('رقم الهاتف غير صحيح. اكتبه أرقامًا، مثل 0550123456.');
            r.phone = (await api.put(`/notify/phone/${d.kind}/${r.id}`, { phone: inp.value })).phone; toast('حُفظ رقم الوليّ في بطاقته'); again(b, li, r); } catch (e) { toast(e.message, 'err'); sv.disabled = false; } };
        sv.onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; }
    };
    modal({ title: 'رسائل الأولياء', body: '<div id="gm"></div>', onOpen: (b) => paint($('#gm', b)) });
  };
  const askGuardians = async (keep, save, path) => { try { if (keep.count() && !(await save())) return; await M.guardians(path); } catch (e) { toast(e.message, 'err'); } };
  const gWords = (d) => d.group.gender === 'إناث'
    ? { child: 'ابنتكم', att: 'حضرت', abs: 'غابت', her: 'حضرتها', bless: 'بارك الله فيها', will: 'تحضرها' }
    : { child: 'ابنكم', att: 'حضر', abs: 'غاب', her: 'حضرها', bless: 'بارك الله فيه', will: 'يحضرها' };

  // صيغة قصيرة لحصيلة بند: «18/21» لليوميّ، و«80٪» للنسبة، والتقدير للبنود المقدَّرة
  // التسجيل السابق (علامة واحدة للأسبوع) يُحسب أسبوعًا كاملًا أو صفرًا، كما يحسبه الشريط
  const wardShort = (it) => it.mode === 'percent' ? (it.pct == null ? '—' : it.pct + '٪')
    : it.mode === 'daily' && it.daysOf ? `<bdi dir="ltr">${it.days + 7 * (it.chk || 0)}/${it.daysOf + 7 * (it.chkOf || 0)}</bdi>`
    : it.scaleLabel ? esc(it.scaleLabel) : it.chkOf ? `${it.chk} <small>من ${it.chkOf}</small>` : '—';
  M.wardShort = wardShort;

  function parentText(d, m) {
    const w = gWords(d), att = m.present + m.late;
    const lines = ['السلام عليكم ورحمة الله وبركاته',
      `${m.guardian_name ? 'الفاضل ' + m.guardian_name : 'وليّ الأمر الكريم'}،`,
      `هذه حصيلة ${w.child} ${m.full_name} في «${d.period.name}» مع ${d.group.name} (${d.group.club_name}):`, ''];
    if (!m.marked) lines.push(`• الحضور: لم يُسجَّل بعدُ في حصص هذا الشهر (عددها ${m.held}).`);
    else lines.push(`• الحضور: عدد الحصص ${m.held}، ${w.att} منها ${att}${m.late ? ` (منها ${m.late} بتأخّر)` : ''}${m.excused ? `، و${w.abs} ${m.excused} بعذر` : ''}${m.absent ? `، و${w.abs} ${m.absent} بلا عذر` : ''}.`);
    if (m.ward.length) {
      lines.push(`• وِرد المحاسبة في الأسابيع التي ${w.her} (${m.ward[0].n}):`);
      for (const it of m.ward) lines.push(`   - ${it.label}: ${it.text}`);
    }
    if (d.topics.length) lines.push(`• ممّا تعلّمناه هذا الشهر: ${d.topics.map(t => t.title).join('، ')}.`);
    if (m.word) lines.push('', 'كلمة المربّي: ' + m.word);
    if (d.parents) lines.push('', d.parents);
    lines.push('', 'مع التقدير،', d.mentors.length ? d.mentors.join(' و') : 'مربّي الفوج');
    return lines.join('\n');
  }

  function parentCard(d, m) {
    const w = gWords(d), att = m.present + m.late;
    return `<article class="pc">
      <header><div class="pc-b">مُرتقى · ${esc(d.group.club_name)}</div><div class="pc-p">${esc(d.period.name)}</div></header>
      <div class="pc-to">${m.guardian_name ? 'إلى الفاضل ' + esc(m.guardian_name) : 'إلى وليّ الأمر الكريم'}</div>
      <h2>${esc(m.full_name)}</h2>
      <div class="pc-g">${esc(d.group.name)}</div>
      <div class="pc-grid">
        <div class="pc-att"><span>الحضور</span>
          ${m.marked ? `<b>${att} <small>من ${m.held}</small></b>
            <small>${[m.late ? `منها ${m.late} بتأخّر` : '', m.excused ? `${w.abs} ${m.excused} بعذر` : '', m.absent ? `${w.abs} ${m.absent} بلا عذر` : '']
              .filter(Boolean).join(' · ') || (att === m.held ? 'حضورٌ تامّ، ' + w.bless : '')}</small>`
            : '<b>—</b><small>لم يُسجَّل بعد</small>'}</div>
        <div class="pc-ward"><span>وِرد المحاسبة</span>
          ${m.ward.length ? m.ward.map(it => `<div class="pc-wr"><span>${esc(it.label)}</span><i><u style="width:${it.pct || 0}%"></u></i><b>${wardShort(it)}</b></div>`).join('')
            : `<small>يظهر بعد أوّل حصة ${w.will}.</small>`}</div>
      </div>
      ${d.topics.length ? `<div class="pc-sec"><span>ممّا تعلّمناه هذا الشهر</span><p>${d.topics.map(t => esc(t.title)).join(' · ')}</p></div>` : ''}
      ${m.word ? `<blockquote>${esc(m.word)}</blockquote>` : ''}
      ${d.parents ? `<div class="pc-sec"><p>${esc(d.parents)}</p></div>` : ''}
      <footer>مع التقدير، ${esc(d.mentors.length ? d.mentors.join(' و') : 'مربّي الفوج')}</footer>
    </article>`;
  }

  const PC_CSS = `
.pc{border:1.4px solid #352B5E;border-radius:10px;padding:12px 16px;margin-bottom:10px;break-inside:avoid;background:#fff;color:#16201C}
.pc header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E6E1D6;padding-bottom:6px}
.pc-b{font-weight:700;color:#352B5E}.pc-p{background:#352B5E;color:#fff;border-radius:99px;padding:1px 10px;font-size:11px}
.pc-to{color:#55605A;font-size:11px;margin-top:8px}.pc h2{font-family:"Markazi Text",Amiri,serif;font-size:26px;margin:0;color:#352B5E}
.pc-g{color:#55605A;font-size:12px;margin-bottom:8px}
.pc-grid{display:grid;grid-template-columns:150px 1fr;gap:12px}
.pc-att,.pc-ward{background:#F7F5F0;border-radius:8px;padding:8px 10px}.pc span{color:#55605A;font-size:10.5px;display:block}
.pc-att b{font-size:30px;color:#A67C2E;display:block;line-height:1.2}.pc-att b small{font-size:13px;color:#55605A}.pc-att small{font-size:10.5px;color:#55605A}
.pc-wr{display:grid;grid-template-columns:minmax(0,1.4fr) 1fr auto;gap:6px;align-items:center;font-size:11.5px;margin:2px 0}
.pc-wr span{font-size:11.5px;color:#16201C;display:inline}.pc-wr i{height:6px;background:#E6E1D6;border-radius:9px;overflow:hidden;display:block}
.pc-wr u{display:block;height:100%;background:#6456A0;text-decoration:none}
.pc-sec{margin-top:8px}.pc-sec p{margin:2px 0;font-size:12px}
.pc blockquote{margin:8px 0 0;padding:6px 10px;border-inline-start:3px solid #A67C2E;background:#F7EFDD;font-size:12.5px;white-space:pre-wrap}
.pc footer{margin-top:8px;text-align:end;font-size:11.5px;color:#352B5E;font-weight:600}`;

  function saveParentCards(d, list) {
    if (!list.length) return toast('لا متربّين', 'err');
    const title = `بطاقات الأولياء · ${d.group.name} · ${d.period.name}`;
    M.saveFile(`${title}.html`.replace(/[\\/:*?"<>|]/g, '-'), `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>${esc(title)}</title><style>:root{--t0:.72rem;--t1:.8rem;--t2:.88rem;--t3:1rem;--t4:1.25rem;--t5:1.6rem;--t6:2.1rem}@page{size:A4;margin:10mm}body{font-family:"Noto Naskh Arabic","Readex Pro",Tahoma,sans-serif;margin:0;line-height:1.55}${PC_CSS}</style></head>
<body>${list.map(m => parentCard(d, m)).join('')}</body></html>`);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast('نُسخت الرسالة؛ ألصقها في واتساب أو الرسائل'); }
    catch {
      modal({ title: 'انسخ الرسالة', body: `<textarea id="cp" aria-label="نصّ الرسالة" style="min-height:16rem">${esc(text)}</textarea>`,
        onOpen: (b) => { const t = b.querySelector('#cp'); t.focus(); t.select(); } });
    }
  }

  try { const st = document.createElement('style'); st.textContent = '.pc-wrap ' + PC_CSS.replace(/\}\s*\./g, '} .pc-wrap .'); document.head.appendChild(st); } catch { /* لا شيء */ }

  M.route('parents', async (view, gid) => {
    if (!gid) return M.go('groups');
    const per = await api.get('/reports/periods?group_id=' + encodeURIComponent(gid));
    let key = sessionStorage.getItem('mr_' + gid);
    if (![...per.labels, ...per.months].some(x => x.key === key)) key = latestPeriod(per);
    const back = `<button class="btn-2" data-go="monthly" data-arg="${esc(gid)}">${icon('back')} التقرير الشهري</button>`;
    if (!key) { view.innerHTML = head('بطاقات الأولياء', '', back) + empty('لا حصص مسجَّلة بعد', 'تُبنى البطاقة من حصص الشهر.'); return; }
    const d = await api.get(`/reports/parent?group_id=${encodeURIComponent(gid)}&period=${encodeURIComponent(key)}`);
    const ro = M.readOnly();
    view.innerHTML = head('بطاقات الأولياء', `${d.group.name} · ${d.period.name}`,
      `${back}<button id="dl">${icon('download')} تنزيل البطاقات للطباعة</button>`) + `
      <div class="card"><div class="toolbar" style="margin:0">
        <div class="field"><label>الشهر</label>${periodSelect(per, key)}</div></div>
        <p class="muted" style="margin:.6rem 0 0;font-size:var(--t2)">البطاقة موجّهة للوليّ: فيها حضور ${gWords(d).child} ووِرده وما تعلّمه، وكلمة المربّي.
        ولا يظهر فيها شيء من التنبيهات ولا المتابعات الفردية ولا مقارنة بغيره.</p></div>

      <div class="card"><header><h3>رسالة عامّة إلى أولياء الفوج</h3></header>
        ${ro ? `<p style="margin:0;white-space:pre-wrap">${esc(nz(d.parents))}</p>`
          : `<textarea id="pmsg" aria-label="رسالة عامّة إلى أولياء الفوج" placeholder="مثال: نذكّركم بأنّ المخيّم الشتوي يوم … ونرجو تشجيع أبنائكم على صلاة الصبح في المسجد.">${esc(d.parents)}</textarea>
             <p class="muted" style="margin:.3rem 0 0;font-size:var(--t1)">تظهر في أسفل كلّ بطاقة. تُحفظ حين تخرج من الخانة.</p>`}
      </div>

      ${d.members.length ? `<div class="grid g2">${d.members.map(m => {
        const n = waNum(m.guardian_phone), att = m.present + m.late;
        return `<div class="card pcard" style="margin:0" data-m="${esc(m.id)}">
          <header><h3>${esc(m.full_name)}</h3><div class="sp">
            ${m.marked ? `<span class="tag ${att === m.held ? 'ok' : att * 2 < m.held ? 'warn' : ''}">${att} من ${m.held}</span>` : '<span class="tag mut">لم يُسجَّل</span>'}</div></header>
          <div class="muted" style="font-size:var(--t2);margin-top:-.3rem">${m.guardian_name ? 'الوليّ: ' + esc(m.guardian_name) : 'لم يُسجَّل اسم الوليّ'}
            ${m.guardian_phone ? ` · <span dir="ltr">${esc(m.guardian_phone)}</span>` : ' · <span class="tag mut">' + (M.canSeePrivate(d.group.id) ? 'لا هاتف' : 'الهاتف عند مربّي الفوج') + '</span>'}</div>
          ${ro ? (m.word ? `<blockquote class="pq">${esc(m.word)}</blockquote>` : '')
            : `<div class="field" style="margin-top:.6rem"><label for="w_${esc(m.id)}">كلمة المربّي إلى الوليّ</label>
              <textarea id="w_${esc(m.id)}" data-word="${esc(m.id)}" placeholder="كلمة قصيرة صادقة: ما لمسته فيه هذا الشهر، وكيف يعينه البيت.">${esc(m.word)}</textarea></div>`}
          <div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.5rem">
            <button class="btn-s" data-copy="${esc(m.id)}">نسخ الرسالة</button>
            ${n ? `<a class="btn btn-2 btn-s" data-wa="${esc(m.id)}" href="https://wa.me/${n}" target="_blank" rel="noopener">واتساب</a>` : ''}
            <button class="btn-2 btn-s" data-prev="${esc(m.id)}">معاينة البطاقة</button>
          </div></div>`;
      }).join('')}</div>` : empty('لا متربّين في هذا الفوج', '')}`;

    const byId = (id) => d.members.find(x => x.id === id);
    $('#period').onchange = (e) => { sessionStorage.setItem('mr_' + gid, e.target.value); M.render(); };
    $('#dl').onclick = () => saveParentCards(d, d.members);
    if ($('#pmsg')) $('#pmsg').onchange = async (e) => {
      try { await api.put('/monthly_notes/' + gid, { period: key, parents: e.target.value }); d.parents = e.target.value.trim(); toast('حُفظت الرسالة العامّة'); }
      catch (err) { toast(err.message, 'err'); }
    };
    $$('[data-word]').forEach(t => t.onchange = async () => {
      try { await api.put('/member_notes/' + t.dataset.word, { period: key, word: t.value }); byId(t.dataset.word).word = t.value.trim(); toast('حُفظت الكلمة'); }
      catch (err) { toast(err.message, 'err'); }
    });
    $$('[data-copy]').forEach(b => b.onclick = () => copyText(parentText(d, byId(b.dataset.copy))));
    // يُبنى نصّ واتساب لحظة الضغط، ليشمل آخر ما كُتب
    $$('[data-wa]').forEach(a => a.onclick = () => {
      a.href = `https://wa.me/${waNum(byId(a.dataset.wa).guardian_phone)}?text=${encodeURIComponent(parentText(d, byId(a.dataset.wa)))}`;
    });
    $$('[data-prev]').forEach(b => b.onclick = () => modal({ wide: true, title: 'بطاقة ' + byId(b.dataset.prev).full_name,
      body: `<div class="pc-wrap">${parentCard(d, byId(b.dataset.prev))}</div>`,
      actions: [{ label: 'تنزيلها وحدها', run: async () => { saveParentCards(d, [byId(b.dataset.prev)]); return true; } }] }));
  });

  /* ===================== تقرير النادي الشهري ===================== */
  const groupsWord = (n) => n === 1 ? 'فوج واحد' : n === 2 ? 'فوجان' : n >= 3 && n <= 10 ? `${n} أفواج` : `${n} فوجًا`;
  const diffTxt = (now, before, name) => {
    if (now == null || before == null) return '';
    const d = now - before;
    return d === 0 ? `مثل «${esc(name)}»` : `${d > 0 ? '+' : '−'}${Math.abs(d)} عن «${esc(name)}»`;
  };

  function clubBody(c) {
    const sm = c.summary, pd = c.period;
    const range = pd.from ? (pd.from === pd.to ? M.dt(pd.from, 1) : `${M.dt(pd.from)} إلى ${M.dt(pd.to, 1)}`) : 'لا حصص في هذه المدّة';
    const fig = (k, v, s2 = '', cls = '') => `<div class="mr-fig ${cls}"><span>${esc(k)}</span><b>${v}</b>${s2 ? `<small>${s2}</small>` : ''}</div>`;
    const pdelta = c.prev ? diffTxt(sm.rate, c.prev.rate, c.prev.name) : '';
    const lead = !sm.groups ? 'لا أفواج نشطة في هذا النادي بعد.'
      : !sm.met ? `في النادي ${groupsWord(sm.groups)}، ولم يسجّل أيّ منها حصصًا في «${esc(pd.name)}».`
      : `في النادي ${groupsWord(sm.groups)}، ${sm.met === sm.groups ? (sm.groups === 1 ? 'سجّل حصصه' : 'سجّلت جميعها حصصها') : `سجّل ${groupsWord(sm.met)} منها حصصه`} في «${esc(pd.name)}»`
        + ` (${sessWord(sm.sessions)}${pd.expected ? ` من ${pd.expected} منتظرة` : ''}).`
        + (sm.rate != null ? ` بلغ حضور النادي ${sm.rate}٪${pdelta ? ` (${pdelta})` : ''}` : '')
        + (sm.ward != null ? `، ومعدّل الوِرد ${sm.ward}٪.` : '.')
        + (c.silent.length && sm.met ? ` ولم يسجّل ${groupsWord(c.silent.length)} أيّ حصة.` : '')
        + (sm.alerts ? ` وفي دائرة التنبيه ${sm.alerts === 1 ? 'متربٍّ واحد' : sm.alerts === 2 ? 'متربّيان' : sm.alerts + ' من المتربّين'}${sm.tasks_overdue ? `، و${M.countAr(sm.tasks_overdue, 'مهمّة متابعة واحدة', 'مهمّتا متابعة', 'مهامّ متابعة', 'مهمّة متابعة')} تجاوزت موعدها` : ''}.` : '');
    const nt = c.note || {};
    return `<section class="mr">
      <header class="mr-head">
        <div><div class="mr-kicker">تقرير النادي الشهري · ${esc(pd.name)}</div>
          <h2>${esc(c.club.name)}</h2>
          <div class="mr-sub">${c.club.commune ? esc(c.club.commune) + ' · ' : ''}${groupsWord(sm.groups)} · ${sm.members} ${M.memUnit(sm.members)}</div>
          ${c.managers.length ? `<div class="mr-sub">رئيس النادي: ${c.managers.map(esc).join('، ')}</div>` : ''}</div>
        <div class="mr-range">${esc(range)}</div>
      </header>
      <p class="mr-lead">${lead}</p>
      <div class="mr-figs">
        ${fig('أفواج سجّلت حصصها', `${sm.met}`, `من ${sm.groups}`)}
        ${fig('الحصص', sm.sessions, pd.expected ? `من ${pd.expected} منتظرة` : '')}
        ${fig('حضور النادي', pctTxt(sm.rate), pdelta, 'gold')}
        ${fig('وِرد المحاسبة', pctTxt(sm.ward))}
        ${fig('المتابعة', sm.alerts, `في التنبيه · المهامّ المفتوحة: ${sm.tasks_open}${sm.tasks_overdue ? ` · ${sm.tasks_overdue} متأخّرة` : ''}`)}
      </div>

      <h3>الأفواج</h3>
      <table class="mr-t stack st1 tight"><thead><tr><th>الفوج</th><th>المربّي</th><th>الحصص</th><th>الحضور</th><th>عن الشهر السابق</th><th>الوِرد</th><th>تنبيهات</th><th>التقييم</th></tr></thead><tbody>
        ${c.groups.map(g => `<tr${!g.sessions ? ' class="mr-low"' : ''}><td><b>${esc(g.name)}</b><div class="mr-m">${esc(dots(g.level, g.gender))}</div></td>
          <td>${esc(nz(g.staff.join('، ')))}</td>
          <td>${g.sessions}${g.expected ? ` من ${g.expected}` : ''}</td>
          <td>${g.rate != null ? `<span class="mr-bar"><i style="width:${g.rate}%"></i></span> ${g.rate}٪` : '—'}</td>
          <td class="mr-m">${g.prev_name ? diffTxt(g.rate, g.prev_rate, g.prev_name) || '—' : '—'}</td>
          <td>${pctTxt(g.ward)}</td><td>${g.alerts || '—'}</td>
          <td>${g.note && (g.note.wins || g.note.hard || g.note.plan) ? 'مكتوب' : '<span class="mr-m">لم يُكتب</span>'}</td></tr>`).join('')}
      </tbody></table>
      <p class="mr-m">كلّ فوج يُقرأ على تقدّمه هو؛ الجدول مرتّب بالاسم لا بالنتيجة.</p>

      <div class="mr-two">
        <div><h3>بحسب المستوى</h3>${c.levels.map(l => `<div class="mr-row"><span>${esc(l.level)} <span class="mr-m">(${l.met}/${l.groups} فوج)</span></span>
          <span class="mr-bar"><i style="width:${l.rate || 0}%"></i></span><b>${pctTxt(l.rate)}</b></div>`).join('') || '<p class="mr-m">—</p>'}</div>
        <div><h3>يحتاج انتباهك</h3>
          ${c.silent.length ? `<div class="mr-row"><b>أفواج بلا حصص</b><span class="mr-m">${c.silent.map(x => esc(x.name)).join('، ')}</span></div>` : ''}
          ${c.overdue.length ? c.overdue.map(t => `<div class="mr-row"><b>${esc(t.member)}</b><span class="mr-m">${esc(t.group)} · عند ${esc(t.assignee)} · موعدها ${esc(M.dt(t.due))}</span></div>`).join('') : ''}
          ${!c.silent.length && !c.overdue.length ? '<p class="mr-m">لا أفواج متوقّفة ولا مهامّ متأخّرة.</p>' : ''}</div>
      </div>

      <div class="mr-two">
        <div><h3>المحاور المطروقة في النادي هذا الشهر</h3>${c.axes.now.length ? `<div class="mr-chips">${c.axes.now.map(a => `<span class="on">${esc(a.name)}${a.n > 1 ? ` · ${a.n} أفواج` : ''}</span>`).join('')}</div>` : '<p class="mr-m">لم تُحدَّد محاور المادّتين.</p>'}</div>
        <div><h3>محاور لم يطرقها أيّ فوج بعدُ</h3>${c.axes.never.length ? `<div class="mr-chips">${c.axes.never.map(a => `<span>${esc(a)}</span>`).join('')}</div>` : `<p class="mr-m">${M.state.axes.length ? 'طُرقت المحاور كلّها.' : 'لم تُضبط قائمة المحاور بعد، وتُضاف من «الإعدادات».'}</p>`}</div>
      </div>

      ${c.alerts.length ? `<h3>في دائرة التنبيه (${c.alerts.length})</h3>
        ${c.alerts.map(a => `<div class="mr-row"><b>${esc(a.full_name)}</b><span class="mr-m">${esc(a.group)}</span><span class="mr-m">${esc(a.reasons.join('، '))}</span></div>`).join('')}` : ''}

      ${c.groups.some(g => g.note && (g.note.hard || g.note.plan)) ? `<h3>من تقييمات المربّين</h3>
        <table class="mr-t"><thead><tr><th>الفوج</th><th>الصعوبات</th><th>خطة الشهر القادم</th></tr></thead><tbody>
        ${c.groups.filter(g => g.note && (g.note.hard || g.note.plan)).map(g => `<tr><td><b>${esc(g.name)}</b></td>
          <td class="mr-pre">${esc(nz(g.note.hard))}</td><td class="mr-pre">${esc(nz(g.note.plan))}</td></tr>`).join('')}</tbody></table>` : ''}

      <h3>تقييم رئيس النادي</h3>
      <div class="mr-notes">
        <div><b>خلاصة الشهر</b><p>${esc(nz(nt.summary, '—'))}</p></div>
        <div><b>قرارات ومتابعات</b><p>${esc(nz(nt.decisions, '—'))}</p></div>
        <div><b>ما يحتاجه النادي من الإدارة العامة</b><p>${esc(nz(nt.needs, '—'))}</p></div>
      </div>
      ${nt.author ? `<p class="mr-m">كتبه ${esc(nt.author)} · ${esc(M.dt(nt.updated) || '')}</p>` : ''}
    </section>`;
  }

  function saveClub(c, withGroups) {
    const parts = [clubBody(c), ...(withGroups ? c.reports.filter(r => r.summary.sessions).map(r => reportBody(r)) : [])];
    const title = `تقرير ${c.club.name} · ${c.period.name}${withGroups ? ' مع الأفواج' : ''}`;
    M.saveFile(`${title}.html`.replace(/[\\/:*?"<>|]/g, '-'), `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>${esc(title)}</title><style>:root{--t0:.72rem;--t1:.8rem;--t2:.88rem;--t3:1rem;--t4:1.25rem;--t5:1.6rem;--t6:2.1rem}${MR_CSS}.mr-pre{white-space:pre-wrap}</style></head><body>${parts.join('')}</body></html>`);
  }

  M.route('club_monthly', async (view, cid) => {
    const mine = M.state.clubs.filter(c => M.state.scope.all || M.state.admin || M.state.scope.clubs.includes(c.id));
    if (!cid) cid = mine[0]?.id;
    if (!cid) { view.innerHTML = head('تقرير النادي الشهري', '') + empty('لا نادي في نطاقك', 'يُبنى التقرير من حصص أفواج النادي.', 'club'); return; }
    const per = await api.get('/reports/club_periods?club_id=' + encodeURIComponent(cid));
    let key = sessionStorage.getItem('cr_' + cid);
    if (![...per.labels, ...per.months].some(x => x.key === key)) key = latestPeriod(per);
    const clubSel = mine.length > 1 ? `<div class="field"><label for="club">النادي</label><select id="club">${mine.map(c =>
      `<option value="${esc(c.id)}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>` : '';
    const back = `<button class="btn-2" data-go="reports">${icon('back')} التقارير</button>`;
    if (!key) {
      view.innerHTML = head('تقرير النادي الشهري', M.state.clubs.find(c => c.id === cid)?.name || '', back)
        + (clubSel ? `<div class="card"><div class="toolbar" style="margin:0">${clubSel}</div></div>` : '')
        + empty('لا حصص مسجَّلة في أفواج هذا النادي بعد', 'يُبنى تقرير النادي من حصص أفواجه.');
      if ($('#club')) $('#club').onchange = (e) => M.go('club_monthly', e.target.value);
      return;
    }
    const c = await api.get(`/reports/club_monthly?club_id=${encodeURIComponent(cid)}&period=${encodeURIComponent(key)}`);
    const canNote = !M.readOnly() && (M.state.admin || M.has('club_manager'));
    const nt = c.note || {};
    view.innerHTML = head('تقرير النادي الشهري', `${c.club.name} · ${c.period.name}`,
      `${back}<button class="btn-2" id="dl-all">${icon('download')} مع تقارير الأفواج</button>
       <button id="dl">${icon('download')} تنزيل للطباعة</button>`) + `
      <div class="card"><div class="toolbar" style="margin:0">${clubSel}
        <div class="field"><label>الشهر</label>${periodSelect(per, key)}</div></div></div>
      <div class="card mr-screen">${clubBody(c)}</div>
      ${canNote ? `<div class="card"><header><h3>تقييم رئيس النادي لهذا الشهر</h3></header>
        <p class="muted" style="margin-top:0">هذا ما يُرفع إلى الإدارة العامة مع التقرير.</p>
        <form id="cnote">
          ${area('خلاصة الشهر', 'summary', nt.summary || '', 'كيف كان الشهر في النادي إجمالًا؟')}
          <div class="row">${area('قرارات ومتابعات', 'decisions', nt.decisions || '', 'ما الذي قرّرته؟ زيارة فوج، دعم مربٍّ، تعديل موعد…')}
          ${area('ما يحتاجه النادي من الإدارة العامة', 'needs', nt.needs || '', 'مربّون، مادّة، مكان، تكوين…')}</div>
          <button type="submit">${icon('check')} حفظ التقييم</button>
          ${nt.author ? `<span class="muted" style="margin-inline-start:.6rem;font-size:var(--t1)">آخر حفظ: ${esc(nt.author)} · ${esc(M.dt(nt.updated) || '')}</span>` : ''}
        </form></div>` : ''}`;
    if ($('#club')) $('#club').onchange = (e) => M.go('club_monthly', e.target.value);
    $('#period').onchange = (e) => { const to = e.target.value; e.target.value = key; M.leave(() => { sessionStorage.setItem('cr_' + cid, to); M.render(); }); };
    $('#dl').onclick = () => saveClub(c, false);
    $('#dl-all').onclick = () => saveClub(c, true);
    $$('#view [data-go]').forEach(b => b.onclick = () => M.go(b.dataset.go, b.dataset.arg || null));
    noteForm($('#cnote'), 'reports', (o) => api.put('/club_notes/' + cid, { ...o, period: key }));
  });

  /* ===================== الخليّة ===================== */
  // متابع النادي يكتب ويرفع ← رئيس النادي يعتمد أو يعيد ← المتابع المركزي يعتمد نهائيًّا أو يعيد
  const CR_TAG = { 'مسوّدة': 'mut', 'لم يُكتب': 'mut', 'عند رئيس النادي': 'warn', 'عند المتابع المركزي': 'gold', 'مُعاد للتعديل': 'bad', 'معتمد': 'ok' };
  const crTag = (st) => `<span class="tag ${CR_TAG[st] || 'mut'}">${esc(st || '—')}</span>`;
  const RATE_TAG = { 'متميّز': 'ok', 'جيّد': '', 'يحتاج دعمًا': 'warn', 'متعثّر': 'bad' };
  const pName = (k) => String(k || '').startsWith('m:') ? M.monthName(k.slice(2)) : String(k || '').replace(/^l:/, '');
  const since = (d) => { if (!d) return ''; const n = Math.round((new Date(today()) - new Date(d)) / 864e5);
    return n <= 0 ? 'اليوم' : n === 1 ? 'منذ يوم' : n === 2 ? 'منذ يومين' : n <= 10 ? `منذ ${n} أيام` : `منذ ${n} يومًا`; };

  /* ===================== النزول الميداني ===================== */
  const vBand = (p) => { const b = M.visitBand(p); return b ? `<span class="tag ${b[2]}">${p}٪ · ${b[1]}</span>` : '<span class="muted">—</span>'; };
  const vMentors = {};
  const mentorsFor = async (gid) => {
    if (!gid || vMentors[gid]) return vMentors[gid] || [];
    try { vMentors[gid] = (await api.get('/tasks/assignees?group_id=' + encodeURIComponent(gid))).map(x => x.name); }
    catch { vMentors[gid] = []; }
    return vMentors[gid];
  };
  const circlesToVisit = async () => (await M.rowsOf('circles').catch(() => [])).filter(c => c.status !== 'متوقّفة' && M.canVisitCircle(c)).sort((a, b) => a.name.localeCompare(b.name, 'ar', { numeric: true }));
  // إلى ماذا نزلت؟ فوج أو حلقة، ولكلٍّ استمارته
  const visitKind = (on) => `<div style="margin-bottom:.9rem">${M.seg('إلى ماذا نزلت؟', [['group', 'فوج تربويّ'], ['circle', 'حلقة قرآن']], on)}</div>`;
  const kindWire = (bd, close, on, to) => $$('[data-sv]', bd).forEach(b => b.onclick = () => { if (b.dataset.sv === on) return; close(); to(); });
  async function openCircleVisit(v = null, cid = '') {
    let cs = await circlesToVisit(); if (v && !cs.some(c => c.id === v.circle_id)) cs = [...cs, ...(await M.rowsOf('circles')).filter(c => c.id === v.circle_id)];
    const both = !v && !cid && M.state.groups.length > 0;
    modal({ wide: true, title: v ? 'تعديل زيارة الحلقة' : 'زيارة حلقة', draft: v ? '' : 'cvisit',
      body: (both ? visitKind('circle') : '') + M.circleVisitHtml(v || { circle_id: cid }, cs),
      onOpen: (bd, close) => { M.circleVisitWire(bd); if (both) kindWire(bd, close, 'circle', () => openVisitForm()); },
      actions: [{ label: 'حفظ الزيارة', run: async (bd) => { const body = M.visitRead(bd);
        if (v) { await api.put('/visits/' + v.id, body); toast('حُفظ التعديل'); M.go('visit', v.id); if (M.state.view === 'visit') M.render(); }
        else { const r = await api.post('/visits', body); toast('حُفظت الزيارة'); M.go('visit', r.id); } } }] });
  }
  async function openVisitForm(v = null) {
    if (v?.circle_id) return openCircleVisit(v);
    const groups = M.state.groups, circ = !v && (await circlesToVisit()).length > 0;
    if (!groups.length) return circ ? openCircleVisit() : M.needFirst('group', 'النزول الميداني إلى فوج.', '#vnew');
    modal({ wide: true, title: v ? 'تعديل استمارة النزول' : 'استمارة النزول الميداني', draft: v ? '' : 'visit',
      body: (circ ? visitKind('group') : '') + M.visitFormHtml(v || {}, groups),
      onOpen: (bd, close) => {
        if (circ) kindWire(bd, close, 'group', () => openCircleVisit());
        const wire = () => M.visitWire(bd, (gid) => { mentorsFor(gid).then(ns => { const dl = $('#vf-mentors', bd); if (dl) dl.innerHTML = ns.map(n => `<option value="${esc(n)}">`).join(''); }); return vMentors[gid] || []; });
        wire();
        // ما يعرفه التطبيق عن الفوج لا يُسأل عنه المتابع؛ ولا يُمسّ ما كتبه بيده
        const gs = $('[name=group_id]', bd), auto = new Map();
        const put = (n, x) => { const el = $(`[name=${n}]`, bd); if (!el || (el.value && el.value !== auto.get(n))) return; el.value = x ?? ''; auto.set(n, el.value); };
        const known = async () => {
          const gid = gs.value, g = M.state.groups.find(x => x.id === gid); if (!g) return;
          put('day', g.meeting_day);
          const [ns, all] = await Promise.all([mentorsFor(gid), api.get('/groups').catch(() => [])]);
          if (gs.value !== gid) return;
          const x = all.find(x => x.id === gid), lead = (x?.staff || []).filter(s => s.role !== 'مساعد المربّي').map(s => s.name);
          put('mentor_name', lead.length === 1 ? lead[0] : ns.length === 1 ? ns[0] : ''); put('enrolled', x?.members_count);
        };
        if (!v && gs) { gs.addEventListener('change', known); if (groups.length === 1) gs.value = groups[0].id; known(); }
      },
      actions: [{ label: 'حفظ الاستمارة', run: async (bd) => {
        const body = M.visitRead(bd);
        if (v) { await api.put('/visits/' + v.id, body); toast('حُفظ التعديل'); M.go('visit', v.id); }
        else { const r = await api.post('/visits', body); toast('حُفظت الاستمارة'); M.go('visit', r.id); }
      } }] });
  }

  M.route('visits', async (view) => {
    const all = await api.get('/visits'), rows = all.filter(r => !r.circle_id), circ = all.length > rows.length || (await circlesToVisit()).length > 0;
    const avg = (a) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
    const tot = avg(rows.map(r => r.total).filter(x => x != null));
    const secAvg = M.VISIT_SECTIONS.map(s => ({ s, a: avg(rows.map(r => r.sections?.[s.k]).filter(x => x != null)) })).filter(x => x.a != null);
    const weak = secAvg.slice().sort((a, b) => a.a - b.a)[0];
    // أضعف البنود عبر كلّ الاستمارات: هي ما يُبنى عليه التكوين
    const items = [];
    for (const s of M.VISIT_SECTIONS) for (const it of s.items) {
      const vs = rows.map(r => r.scores?.[s.k + '.' + it.k]).filter(x => x >= 1);
      if (vs.length) items.push({ t: it.t, sec: s.t, p: Math.round(vs.reduce((a, b) => a + b, 0) / (vs.length * 4) * 100), n: vs.length });
    }
    const low = items.sort((a, b) => a.p - b.p).slice(0, 5);
    view.innerHTML = head('النزول الميداني', circ ? 'زيارة الأفواج التربويّة وحلقات القرآن، ولكلٍّ استمارته' : 'استمارة متابعة الأفواج التربوية: المكان والزمان، المربّي، دفتر المربّي، المتربّون',
      M.state.suspended ? '' : `<button id="vnew">${icon('plus')} استمارة نزول جديدة</button>`) + `
      ${rows.length ? `<div class="grid g4">
        <div class="card stat"><div class="k">الاستمارات</div><div class="v">${rows.length}</div><div class="s">آخرها ${esc(M.dt(rows[0].date) || '—')}</div></div>
        <div class="card stat"><div class="k">متوسّط النتيجة</div><div class="v">${tot ?? '—'}${tot != null ? '٪' : ''}</div><div class="s">${tot != null ? esc(M.visitBand(tot)[1]) : ''}</div></div>
        <div class="card stat"><div class="k">الأفواج المزورة</div><div class="v">${new Set(rows.map(r => r.group_id)).size}</div><div class="s">من ${((n) => `${n} ${M.grpUnit(n)}`)(M.state.groups.filter(g => !M.groupOff(g)).length)}</div></div>
        <div class="card stat"><div class="k">أضعف الأقسام</div><div class="v" style="font-size:var(--t4)">${weak ? esc(weak.s.t) : '—'}</div><div class="s">${weak ? weak.a + '٪' : ''}</div></div>
      </div>
      <div class="grid g2">
        <div class="card"><header><h3>الأقسام</h3></header>
          ${secAvg.map(x => `<div class="vrow"><span>${esc(x.s.t)}</span>${bar(x.a, 100)}<b>${x.a}٪</b></div>`).join('')}</div>
        <div class="card"><header><h3>أولى البنود بالتكوين</h3></header>
          ${low.map(x => `<div class="vrow"><span>${esc(x.t)} <small class="muted">${esc(x.sec)}</small></span>${bar(x.p, 100, x.p < 50 ? 'bad' : x.p < 70 ? 'warn' : '')}<b>${x.p}٪</b></div>`).join('')}
          <p class="muted" style="margin:.6rem 0 0;font-size:var(--t1)">متوسّط كلّ بند في الاستمارات كلّها؛ أدناها أولاها بلقاء تكوينيّ للمربّين.</p></div>
      </div>` : ''}${all.length ? `
      <div class="card"><header><h3>الاستمارات</h3></header><div class="tw"><table class="stack st1 tight"><thead><tr>
        <th>${circ ? 'الفوج أو الحلقة' : 'الفوج'}</th><th>التاريخ</th><th>${circ ? 'المربّي أو المعلّم' : 'المربّي'}</th><th>المتابِع</th><th>النتيجة</th><th></th></tr></thead><tbody>
        ${all.map(r => `<tr><td><b>${esc(r.group_name)}</b>${r.circle_id ? ' <span class="tag">حلقة</span>' : ''}<div class="muted" style="font-size:var(--t1)">${esc(r.club_name)}</div></td><td class="nl">${esc(M.dt(r.date) || '—')}</td>
          <td>${esc(r.mentor_name || '—')}</td><td>${esc(r.by_name || '—')}</td><td class="nl">${vBand(r.total)}</td>
          <td><button class="btn-link" data-v="${esc(r.id)}">عرض</button></td></tr>`).join('')}
      </tbody></table></div></div>`
      : `<div class="card">${empty('لا استمارات بعد', 'حين تنزل إلى فوج تربويّ املأ الاستمارة هنا؛ تُحسب النتيجة تلقائيًّا وتصل إلى من يعنيهم الأمر.')}</div>`}`;
    $('#vnew')?.addEventListener('click', () => openVisitForm());
    $$('[data-v]').forEach(b => b.onclick = () => M.go('visit', b.dataset.v));
  });

  function circleVisitDoc(v) {
    const lab = (x) => M.VISIT_SCALE.find(o => o.v === x)?.t || '—', b = M.visitBand(v.total);
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>زيارة حلقة · ${esc(v.group_name)}</title><style>body{font-family:"Noto Naskh Arabic","Readex Pro",Tahoma,sans-serif;max-width:800px;margin:1.5rem auto;color:#123;padding:0 1rem;line-height:1.6}h1{font-size:1.4rem;text-align:center}table{width:100%;border-collapse:collapse;margin:1rem 0}td,th{border:1px solid #bbb;padding:.4rem .55rem;text-align:start;vertical-align:top}th{background:#F3EEE2}small{color:#555;font-weight:400}@media print{body{margin:0}}</style></head><body>
      <h1>زيارة حلقة قرآنيّة</h1><table><tr><td><b>الحلقة:</b> ${esc(v.group_name)}</td><td><b>النادي:</b> ${esc(v.club_name)}</td><td><b>المعلّم:</b> ${esc(v.mentor_name || '—')}</td></tr>
      <tr><td><b>التاريخ:</b> ${esc(M.dt(v.date) || '—')}</td><td><b>الزائر:</b> ${esc(v.by_name || '—')}</td><td><b>الحضور:</b> ${v.enrolled ? `${v.present} من ${v.enrolled}` : '—'}</td></tr></table>
      <table>${M.CIRCLE_VISIT.map(it => `<tr><th>${esc(it.t)}<br><small>${esc(it.i)}</small></th><td>${lab(v.scores?.[it.k])}</td></tr>`).join('')}<tr><th>التوصية</th><td>${esc(v.recs || '—')}</td></tr><tr><th>النتيجة</th><td><b>${v.total ?? '—'}٪</b> ${b ? '· ' + b[1] : ''}</td></tr></table></body></html>`;
  }
  function visitDoc(v) {
    if (v.circle_id) return circleVisitDoc(v);
    const lab = (x) => M.VISIT_SCALE.find(o => o.v === x)?.t || '—';
    const b = M.visitBand(v.total);
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>استمارة النزول · ${esc(v.group_name)}</title>
      <style>:root{--t0:.72rem;--t1:.8rem;--t2:.88rem;--t3:1rem;--t4:1.25rem;--t5:1.6rem;--t6:2.1rem}body{font-family:"Noto Naskh Arabic","Readex Pro",Tahoma,sans-serif;max-width:800px;margin:1.5rem auto;color:#123;padding:0 1rem;line-height:1.6}
      h1{font-size:1.4rem;text-align:center;margin:.2rem 0}h2{font-size:1.05rem;margin:1.2rem 0 .4rem;border-bottom:2px solid #352B5E;padding-bottom:.2rem}
      table{width:100%;border-collapse:collapse;font-size:.9rem}td,th{border:1px solid #bbb;padding:.35rem .5rem;text-align:start;vertical-align:top}
      th{background:#F3EEE2;width:34%}.meta td{width:25%}.tot{font-size:1.1rem;text-align:center;margin:1rem 0;padding:.6rem;border:2px solid #352B5E;border-radius:8px}
      small{color:#555}@media print{body{margin:0}}</style></head><body>
      <h1>استمارة متابعة الأفواج التربوية</h1>
      <table class="meta"><tr><td><b>الفوج:</b> ${esc(v.group_name)}</td><td><b>النادي:</b> ${esc(v.club_name)}</td><td><b>المربّي:</b> ${esc(v.mentor_name || '—')}</td><td><b>المتابع:</b> ${esc(v.by_name || '—')}</td></tr>
      <tr><td><b>التاريخ:</b> ${esc(M.dt(v.date) || '—')}</td><td><b>يوم اللقاء:</b> ${esc(v.day || '—')}</td><td><b>التوقيت:</b> ${esc(v.start || '—')} – ${esc(M.dt(v.end) || '—')}</td><td><b>الحضور:</b> ${v.present ?? '—'} / ${v.enrolled ?? '—'}</td></tr></table>
      ${M.VISIT_SECTIONS.map((s, n) => `<h2>${n + 1}. ${esc(s.t)} · ${v.sections?.[s.k] ?? '—'}${v.sections?.[s.k] != null ? '٪' : ''}</h2><table>
        ${s.items.map(it => `<tr><th>${esc(it.t)}<br><small>${esc(it.i)}</small></th><td>${lab(v.scores?.[s.k + '.' + it.k])}</td></tr>`).join('')}
        ${v.notes?.[s.k] ? `<tr><th>ملاحظات أخرى</th><td>${esc(v.notes[s.k])}</td></tr>` : ''}</table>`).join('')}
      <h2>الخلاصة</h2><table><tr><th>نقاط القوّة</th><td>${esc(v.strengths || '—')}</td></tr><tr><th>ما يحتاج تحسينًا</th><td>${esc(v.improve || '—')}</td></tr>
      <tr><th>التوصيات والتوجيهات</th><td>${esc(v.recs || '—')}</td></tr></table>
      <div class="tot">النتيجة العامّة: <b>${v.total ?? '—'}٪</b> ${b ? '· ' + b[1] : ''}</div>
      <p><small>سلّم القياس: ${M.VISIT_SCALE.map(o => `${o.v} ${o.t} (${o.d})`).join('، ')}. الأوزان: ${M.VISIT_SECTIONS.map(s => `${s.t} ${s.w}٪`).join('، ')}.</small></p>
      <table style="margin-top:2rem"><tr><td style="height:4rem">توقيع المتابع:</td><td>توقيع المربّي:</td></tr></table></body></html>`;
  }

  M.route('visit', async (view) => {
    const v = await api.get('/visits/' + encodeURIComponent(M.state.arg || ''));
    const lab = (x) => { const o = M.VISIT_SCALE.find(o => o.v === x); return o ? `<span class="tag ${x >= 3 ? 'ok' : x === 2 ? 'warn' : 'bad'}">${o.t}</span>` : '<span class="muted">—</span>'; };
    view.innerHTML = head(`${v.circle_id ? 'زيارة' : 'نزول إلى'} ${v.group_name}`, `${v.club_name} · ${M.dt(v.date, 1) || ''} · المتابِع: ${v.by_name || '—'}`,
      `<button class="btn-2" data-go="visits">${icon('back')} النزول الميداني</button>
       <button class="btn-2" id="vdl">${icon('download')} تنزيل للطباعة</button>
       ${v.editable ? `<button class="btn-2" id="ved">تعديل</button><button class="btn-danger" id="vdel">حذف</button>` : ''}`) + (v.circle_id ? `
      <div class="card"><header><h3>${esc(v.mentor_name || 'حلقة قرآن')}</h3>${vBand(v.total)}</header>
        <p class="muted" style="margin-top:0">${v.enrolled ? `حضر ${v.present} من ${v.enrolled}، كما سجّل المعلّم` : 'لا جلسة مسجّلة في يوم الزيارة'}</p>
        <div class="tw"><table><tbody>${M.CIRCLE_VISIT.map(it => `<tr><td><b>${esc(it.t)}</b><div class="muted" style="font-size:var(--t1)">${esc(it.i)}</div></td><td style="width:7rem">${lab(v.scores?.[it.k])}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><header><h3>التوصية</h3></header><p style="white-space:pre-wrap;margin:0">${esc(v.recs || 'لم تُكتب توصية')}</p></div>` : `
      <div class="grid g4">
        <div class="card stat"><div class="k">النتيجة العامّة</div><div class="v">${v.total ?? '—'}${v.total != null ? '٪' : ''}</div><div class="s">${v.total != null ? esc(M.visitBand(v.total)[1]) : ''}</div></div>
        <div class="card stat"><div class="k">المربّي</div><div class="v" style="font-size:var(--t4)">${esc(v.mentor_name || '—')}</div><div class="s">${esc(v.day || '')}</div></div>
        <div class="card stat"><div class="k">التوقيت</div><div class="v" style="font-size:var(--t4)">${esc(v.start || '—')} – ${esc(v.end || '—')}</div></div>
        <div class="card stat"><div class="k">الحضور</div><div class="v">${v.present ?? '—'}</div><div class="s">${v.enrolled ? 'من ' + v.enrolled + ' مسجّلًا' : ''}</div></div>
      </div>
      ${M.VISIT_SECTIONS.map((s, n) => `<div class="card"><header><h3>${n + 1}. ${esc(s.t)}</h3>${v.sections?.[s.k] != null ? vBand(v.sections[s.k]) : ''}</header>
        <div class="tw"><table><tbody>${s.items.map(it => `<tr><td><b>${esc(it.t)}</b><div class="muted" style="font-size:var(--t1)">${esc(it.i)}</div></td>
          <td style="width:7rem">${lab(v.scores?.[s.k + '.' + it.k])}</td></tr>`).join('')}</tbody></table></div>
        ${v.notes?.[s.k] ? `<p style="margin:.7rem 0 0;white-space:pre-wrap"><b>ملاحظات:</b> ${esc(v.notes[s.k])}</p>` : ''}</div>`).join('')}
      <div class="card"><header><h3>الخلاصة</h3></header>
        <p style="white-space:pre-wrap"><b>نقاط القوّة:</b> ${esc(v.strengths || '—')}</p>
        <p style="white-space:pre-wrap"><b>ما يحتاج تحسينًا:</b> ${esc(v.improve || '—')}</p>
        <p style="white-space:pre-wrap;margin-bottom:0"><b>التوصيات والتوجيهات:</b> ${esc(v.recs || '—')}</p></div>`);
    $('#vdl').onclick = () => M.saveFile(`${v.circle_id ? 'زيارة حلقة' : 'استمارة النزول'} - ${v.group_name} - ${v.date || ''}.html`.replace(/[\\/:*?"<>|]/g, '-'), visitDoc(v));
    $('#ved')?.addEventListener('click', () => openVisitForm(v));
    $('#vdel')?.addEventListener('click', async () => {
      if (!(await M.confirmBox('حذف هذه الاستمارة؟'))) return;
      await M.removeDoc('visits', v.id, () => api.del('/visits/' + v.id), 'حُذفت الاستمارة', ['visit', v.id]); M.go('visits');
    });
  });

  M.route('cell', async (view) => {
    const b = await api.get('/cell/board');
    const role = M.state.user.role;
    const cnt = b.counts;
    const step = (n, t, who, k) => `<div class="cs-step"><span class="cs-n">${n}</span><div><b>${t}</b><small>${who}</small></div>
      <em>${k}</em></div>`;
    view.innerHTML = head('الخليّة', 'متابع النادي يكتب ويرفع، ورئيس النادي يعتمد، والمتابع المركزي يعتمد نهائيًّا') + `
      <div class="cell-chain">
        ${step(1, 'متابع النادي', 'يتابع الأفواج ويكتب تقرير الشهر', `${(cnt['مسوّدة'] || 0) + (cnt['مُعاد للتعديل'] || 0)} قيد الكتابة`)}
        <span class="cs-arrow" aria-hidden="true"></span>
        ${step(2, 'رئيس النادي', 'يعتمد ويرفع، أو يعيد بملاحظة', `${cnt['عند رئيس النادي'] || 0} بانتظاره`)}
        <span class="cs-arrow" aria-hidden="true"></span>
        ${step(3, 'المتابع المركزي', 'يعتمد نهائيًّا، أو يعيد بملاحظة', `${cnt['عند المتابع المركزي'] || 0} بانتظاره`)}
        <span class="cs-arrow" aria-hidden="true"></span>
        <div class="cs-step done"><span class="cs-n">${icon('check')}</span><div><b>معتمد</b><small>يُبنى عليه الشهر القادم</small></div>
          <em>${M.countAr(cnt['معتمد'] || 0, 'تقرير واحد', 'تقريران', 'تقارير', cnt['معتمد'] ? 'تقريرًا' : 'تقارير')}</em></div>
      </div>

      ${b.inbox.review.length ? `<div class="card cs-inbox"><header><h3>${icon('check')} بانتظار اعتمادك</h3><span class="tag warn">${b.inbox.review.length}</span></header>
        ${b.inbox.review.map(x => `<div class="cs-item">
          <div><b>${esc(x.club_name)}</b> · ${esc(x.period_name || pName(x.period))}
            <div class="muted" style="font-size:var(--t1)">رفعه ${esc(nz(x.author_name, 'متابع النادي'))} ${esc(since(x.since))}</div></div>
          ${crTag(x.status)}
          <button data-cellrep="${esc(x.club_id)}|${esc(x.period)}">مراجعة</button></div>`).join('')}</div>` : ''}

      ${b.inbox.returned.length ? `<div class="card cs-inbox ret"><header><h3>أُعيدت إليك للتعديل</h3><span class="tag bad">${b.inbox.returned.length}</span></header>
        ${b.inbox.returned.map(x => `<div class="cs-item">
          <div><b>${esc(x.club_name)}</b> · ${esc(x.period_name || pName(x.period))}
            ${x.last?.note ? `<div class="cs-note">«${esc(x.last.note)}» · ${esc(x.last.by)}</div>` : ''}</div>
          <button data-cellrep="${esc(x.club_id)}|${esc(x.period)}">فتح وتعديل</button></div>`).join('')}</div>` : ''}

      <div class="card"><header><h3>${icon('building')} النوادي</h3></header>
        ${b.clubs.length ? `<div class="tw"><table class="stack"><thead><tr><th>النادي</th><th>متابع النادي</th><th>رئيس النادي</th>
          <th>آخر شهر</th><th>حال تقريره</th><th>التوجيهات المفتوحة</th><th></th></tr></thead><tbody>
          ${b.clubs.map(c => `<tr>
            <td><b>${esc(c.name)}</b>${c.off ? ' <span class="tag bad">متوقّف</span>' : ''}<div class="muted" style="font-size:var(--t1)">${N.group(c.groups)}</div></td>
            <td>${c.officers.length ? esc(c.officers.join('، ')) : '<span class="tag mut">لا متابع</span>'}</td>
            <td>${c.heads.length ? esc(c.heads.join('، ')) : '<span class="tag mut">لا رئيس</span>'}</td>
            <td>${c.latest ? esc(c.latest.name) : '<span class="muted">لا حصص</span>'}</td>
            <td>${c.latest ? crTag(c.latest_status) : '—'}${c.latest_at ? `<div class="muted" style="font-size:var(--t1)">${esc(since(c.latest_at))}</div>` : ''}</td>
            <td>${c.directives_open ? `${c.directives_open}${c.directives_overdue ? ` <span class="tag bad">${c.directives_overdue} متأخّر</span>` : ''}` : '<span class="muted">—</span>'}</td>
            <td style="white-space:nowrap">${c.latest ? `<button class="btn-2 btn-s" data-cellrep="${esc(c.id)}|${esc(c.latest.key)}">فتح التقرير</button>` : ''}</td>
          </tr>`).join('')}</tbody></table></div>` : empty('لا نوادي في نطاقك', '', 'club')}
        ${!b.clubs.some(c => c.officers.length) && M.state.admin ? `<p class="muted" style="margin:.7rem 0 0;font-size:var(--t2)">
          لا متابعَ نادٍ مسجَّلًا بعد. أسنِد صفة «متابع النادي» من صفحة الصلاحيات، وإلى أن تفعل يكتب رئيس النادي التقرير ويرفعه مباشرة إلى المتابع المركزي.</p>` : ''}
      </div>

      ${(M.state.admin || M.has('followup')) && b.officers.length ? `<div class="card"><header><h3>${icon('users')} عمل المتابعين</h3></header>
        <div class="tw"><table class="stack"><thead><tr><th>المتابع</th><th>النادي</th><th class="num">كتب</th><th class="num">اعتُمد</th>
          <th class="num">قيد المراجعة</th><th class="num">أُعيد</th><th>آخر رفع</th><th>التوجيهات</th></tr></thead><tbody>
          ${b.officers.map(o => `<tr><td><b>${esc(o.name)}</b></td><td class="muted">${esc(o.club_name)}</td>
            <td class="num">${o.written}</td><td class="num">${o.approved}</td><td class="num">${o.pending}</td>
            <td class="num">${o.returns ? `<span class="tag warn">${o.returns}</span>` : '0'}</td>
            <td class="muted">${o.last ? esc(M.dt(o.last)) : '—'}</td>
            <td>${o.directives_open ? `${o.directives_open} مفتوح${o.directives_overdue ? ` <span class="tag bad">${o.directives_overdue} متأخّر</span>` : ''}` : '<span class="muted">لا مفتوح</span>'}
              ${o.directives_done ? `<span class="muted" style="font-size:var(--t1)"> · أنجز ${o.directives_done}</span>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>` : ''}`;
    $$('[data-cellrep]', view).forEach(x => x.onclick = () => M.go('cell_report', x.dataset.cellrep));
  });

  function cellStepper(d) {
    const r = d.report, h = r.history || [], st = r.status || 'مسوّدة';
    const last = (kind, role) => [...h].reverse().find(x => x.kind === kind && (!role || x.role === role));
    const sub = last('submit');
    const headOk = h.filter(x => x.kind === 'approve').find(x => x.role === M.ROLES.club_manager || x.action.includes('رفعه'));
    const centralOk = st === 'معتمد' ? last('approve') : null;
    const ret = st === 'مُعاد للتعديل' ? last('return') : null;
    const cls = (done, cur) => done ? 'done' : cur ? 'cur' : '';
    const skipHead = !d.powers.heads.length;
    const s1 = cls(!!sub && st !== 'مُعاد للتعديل' && st !== 'مسوّدة', st === 'مسوّدة' || st === 'مُعاد للتعديل');
    const s2 = skipHead ? 'skip' : cls(['عند المتابع المركزي', 'معتمد'].includes(st), st === 'عند رئيس النادي');
    const s3 = cls(st === 'معتمد', st === 'عند المتابع المركزي');
    return `<div class="cr-steps">
      <div class="cr-st ${s1} ${ret ? 'ret' : ''}"><i>1</i><b>متابع النادي</b>
        <small>${esc(r.author_name || d.powers.officers.join('، ') || 'لم يُسنَد بعد')}</small>
        <small>${st === 'مُعاد للتعديل' ? 'أُعيد إليه' : st === 'مسوّدة' || !sub ? 'يكتب الآن' : 'رُفع ' + esc(M.dt(sub.at))}</small></div>
      <div class="cr-st ${s2}"><i>2</i><b>رئيس النادي</b>
        <small>${esc(d.powers.heads.join('، ') || 'لا رئيس مسجَّل')}</small>
        <small>${skipHead ? 'يُتجاوَز: يرفع مباشرة' : headOk ? 'اعتمده ' + esc(M.dt(headOk.at)) : st === 'عند رئيس النادي' ? 'بانتظاره' : ''}</small></div>
      <div class="cr-st ${s3}"><i>3</i><b>المتابع المركزي</b><small>${centralOk ? esc(centralOk.by) : ''}</small>
        <small>${centralOk ? 'اعتمده ' + esc(M.dt(centralOk.at)) : st === 'عند المتابع المركزي' ? 'بانتظاره' : ''}</small></div>
    </div>`;
  }

  M.route('cell_report', async (view, arg) => {
    let [cid, key] = String(arg || '').split('|');
    if (!cid) return M.go('cell');
    if (!key) {
      key = (await api.get('/cell/now?club_id=' + encodeURIComponent(cid)))?.key;
      if (!key) { view.innerHTML = head('تقرير المتابعة', '') + empty('لا حصص في هذا النادي بعد', 'يُبنى التقرير من حصص الأفواج.'); return; }
    }
    const d = await api.get(`/cell/report?club_id=${encodeURIComponent(cid)}&period=${encodeURIComponent(key)}`);
    const r = d.report, F = d.figures, sm = F.summary, pw = d.powers, st = r.status || 'مسوّدة';
    const ed = pw.editable, gs = r.groups || {};
    const fig = (k, v, s = '', cls = '') => stat(k, v, s, cls);
    const ret = st === 'مُعاد للتعديل' ? [...(r.history || [])].reverse().find(x => x.kind === 'return') : null;
    const canDirect = (ed || pw.act) && !M.state.suspended;
    const dirRow = (t) => `<div class="cr-dir ${t.status === M.TASK_DONE ? 'done' : t.overdue ? 'late' : ''}">
      <span class="tag ${t.status === M.TASK_DONE ? 'ok' : t.status === M.TASK_CANCEL ? 'mut' : t.overdue ? 'bad' : 'gold'}">${t.status === M.TASK_OPEN ? (t.overdue ? 'متأخّر' : 'مفتوح') : esc(t.status)}</span>
      <div><b>${esc(t.title)}</b>
        <div class="muted" style="font-size:var(--t1)">إلى ${esc(t.assignee_name)}${t.group_id ? ' · ' + esc(t.group_name) : ''} · ${esc(t.reason || '')} · ${t.status === M.TASK_OPEN ? 'حتى ' + esc(M.dt(t.due) || '—') : esc(M.dt(t.closed) || '')}</div>
        ${t.outcome ? `<div class="cr-out">${esc(t.outcome)}</div>` : ''}</div>
      ${t.status === M.TASK_OPEN && t.mine ? `<button class="btn-s" data-tclose="${esc(t.id)}">إنجاز</button>` : ''}</div>`;

    view.innerHTML = head('تقرير المتابعة', `${d.club.name} · ${d.period.name}`,
      `<button class="btn-2" data-go="cell">${icon('back')} الخليّة</button>
       <button class="btn-2" id="cr-dl">${icon('download')} تنزيل</button>`) + `
      <div class="card cr-top">
        <div class="toolbar" style="margin:0"><div class="field"><label>الشهر</label>${periodSelect(d.periods, key, 'cr-period')}</div>
          <div class="cr-state">${crTag(st)}${d.frozen ? `<span class="muted" style="font-size:var(--t1)">الأرقام كما كانت يوم الرفع ${esc(M.dt(F.at) || '')}</span>` : '<span class="muted" style="font-size:var(--t1)">الأرقام حيّة، وتُجمَّد عند الرفع</span>'}</div></div>
        ${cellStepper(d)}
        ${ret ? `<div class="msg err" style="margin:.8rem 0 0"><b>أعاده ${esc(ret.by)} (${esc(ret.role)}) في ${esc(M.dt(ret.at))}:</b> ${esc(ret.note || '')}</div>` : ''}
        ${!pw.author && !pw.act && (st === 'مسوّدة' || st === 'مُعاد للتعديل') ? `<div class="msg info" style="margin:.8rem 0 0">لم يُرفع هذا التقرير بعد. يكتبه ${esc(pw.officers.join('، ') || 'متابع النادي')}.</div>` : ''}
      </div>

      ${ed && !d.period.ended ? `<div class="msg info"><b>لم ينتهِ «${esc(d.period.name)}» بعد.</b> اكتب مسوّدته متى شئت، وارفعه بعد ${esc(M.dt(d.period.last))}، فما يُسجَّل بعد الرفع لا يدخل فيه.${d.due ? ` والذي حان وقته تقرير «${esc(d.due.name)}». <button class="btn-link" id="cr-due">افتحه</button>` : ''}</div>` : ''}
      ${ed && d.period.silent ? '<div class="msg info"><b>لم تُسجَّل في هذا الشهر أيّ حصّة.</b> اكتب السبب في الحصيلة العامّة: عطلة، أم توقّف، أم حصص انعقدت ولم تُسجَّل.</div>' : ''}
      <div class="grid g4" style="margin-bottom:1rem">
        ${fig('الأفواج التي اجتمعت', `${sm.met} من ${sm.groups}`, F.silent?.length ? `لم يجتمع: ${F.silent.map(x => x.name).join('، ')}` : 'كلّها اجتمعت', F.silent?.length ? 'gold' : '')}
        ${fig('الحصص', sm.sessions, F.period.expected ? `المنتظر ${F.period.expected}` : '')}
        ${fig('نسبة الحضور', pctTxt(sm.rate), F.prev?.rate != null ? `كانت ${F.prev.rate}٪ في «${F.prev.name}»` : '')}
        ${fig('وِرد المحاسبة', pctTxt(sm.ward), `${sm.alerts} في دائرة التنبيه · المهامّ المتأخّرة: ${sm.tasks_overdue}`, sm.tasks_overdue ? 'gold' : '')}
      </div>

      <div class="card"><header><h3>${icon('layers')} الأفواج · تقييم المتابع</h3>${F.groups.length && F.groups[0].visits ? `<span class="muted" style="font-size:var(--t1)">نُزل إلى ${F.groups.filter(g => g.visits.length).length} من ${F.groups.length}</span>` : ''}</header>
        ${F.groups.length ? `<div class="tw"><table class="stack cr-g"><thead><tr><th>الفوج</th><th class="num">الحصص</th><th class="num">الحضور</th>
          <th class="num">الوِرد</th><th>تقرير المربّي</th><th>النزول</th><th>التقييم</th><th>ملاحظة المتابع</th>${canDirect ? '<th></th>' : ''}</tr></thead><tbody>
          ${F.groups.map(g => { const v = gs[g.id] || {}; return `<tr data-g="${esc(g.id)}">
            <td><b>${esc(g.name)}</b> ${g.level ? `<span class="tag">${esc(g.level)}</span>` : ""}
              <div class="muted" style="font-size:var(--t1)">${esc((g.staff || []).join('، ') || '—')}</div></td>
            <td class="num">${g.sessions}${g.expected ? `<span class="muted"> من ${g.expected}</span>` : ''}</td>
            <td class="num">${pctTxt(g.rate)}${g.prev_rate != null && g.rate != null ? `<div class="muted" style="font-size:var(--t0)">${g.rate - g.prev_rate >= 0 ? '+' : '−'}${Math.abs(g.rate - g.prev_rate)}</div>` : ''}</td>
            <td class="num">${pctTxt(g.ward)}</td>
            <td>${g.noted ? '<span class="tag ok">كُتب</span>' : g.sessions ? '<span class="tag warn">لم يُكتب</span>' : '<span class="muted">—</span>'}
              ${g.alerts ? `<div class="muted" style="font-size:var(--t1)">${g.alerts} في التنبيه</div>` : ''}</td>
            <td>${!g.visits ? '<span class="muted">—</span>' : g.visits.length ? g.visits.map(x => `<button class="btn-link" data-gvisit="${esc(x.id)}">${esc(M.dt(x.date))}${x.total != null ? ` · ${x.total}٪` : ''}</button>`).join('<br>') : '<span class="muted">لم يُزر</span>'}</td>
            <td>${ed ? `<select data-rate>${['', ...d.rates].map(x => `<option value="${esc(x)}" ${v.rating === x || (!v.rating && !x) ? 'selected' : ''}>${x || '—'}</option>`).join('')}</select>`
              : v.rating ? `<span class="tag ${RATE_TAG[v.rating] || ''}">${esc(v.rating)}</span>` : '<span class="muted">—</span>'}</td>
            <td>${ed ? `<input data-gnote value="${esc(v.note || '')}" placeholder="ما لاحظتَه في هذا الفوج">` : esc(nz(v.note, '—'))}</td>
            ${canDirect ? `<td><button class="btn-link" data-gdir="${esc(g.id)}" data-gname="${esc(g.name)}">توجيه للمربّي</button></td>` : ''}
          </tr>`; }).join('')}</tbody></table></div>` : empty('لا أفواج', '')}
      </div>

      ${F.circles?.length ? `<div class="card"><header><h3>${icon('mushaf')} حلقات القرآن</h3><span class="muted" style="font-size:var(--t1)">زِير ${F.circles.filter(c => c.visits.length).length} من ${F.circles.length}</span></header>
        <div class="tw"><table class="stack cr-g cr-c"><thead><tr><th>الحلقة</th><th class="num">الجلسات</th><th class="num">الحضور</th><th>زِيد في الحفظ</th><th>الزيارة</th><th>التقييم</th><th>ملاحظة المتابع</th></tr></thead><tbody>
          ${F.circles.map(c => { const v = r.circles?.[c.id] || {}; return `<tr data-c="${esc(c.id)}"><td><b>${esc(c.name)}</b><div class="muted" style="font-size:var(--t1)">${esc([c.teacher || 'بلا معلّم مسجَّل', M.countAr(c.students, 'طالب واحد', 'طالبان', 'طلبة', 'طالبًا')].join(' · '))}</div></td>
            <td class="num">${c.sessions || '<span class="tag warn">لم تنعقد</span>'}</td><td class="num">${pctTxt(c.rate)}</td><td>${c.gain ? esc(c.gain) : '<span class="muted">—</span>'}</td>
            <td>${c.visits.length ? c.visits.map(x => `<button class="btn-link" data-gvisit="${esc(x.id)}">${esc(M.dt(x.date))}${x.total != null ? ` · ${x.total}٪` : ''}</button>`).join('<br>') : '<span class="muted">لم تُزر</span>'}</td>
            <td>${ed ? `<select data-rate aria-label="تقييم ${esc(c.name)}">${['', ...d.rates].map(x => `<option value="${esc(x)}" ${v.rating === x || (!v.rating && !x) ? 'selected' : ''}>${x || '—'}</option>`).join('')}</select>` : v.rating ? `<span class="tag ${RATE_TAG[v.rating] || ''}">${esc(v.rating)}</span>` : '<span class="muted">—</span>'}</td>
            <td>${ed ? `<input data-gnote aria-label="ملاحظة على ${esc(c.name)}" value="${esc(v.note || '')}" placeholder="ما لاحظتَه في هذه الحلقة">` : esc(nz(v.note, '—'))}</td></tr>`; }).join('')}</tbody></table></div></div>` : ''}

      <div class="card"><header><h3>${icon('book')} تقرير متابع النادي</h3>
        ${r.author_name ? `<span class="muted" style="font-size:var(--t1)">${esc(r.author_name)}${r.updated ? ' · ' + esc(M.dt(r.updated)) : ''}</span>` : ''}</header>
        ${ed ? `<form id="crform">
            ${area('الحصيلة العامّة للشهر', 'summary', r.summary || '', 'كيف كان الشهر في أفواج النادي؟ ما الصورة العامّة؟')}
            <div class="row">${area('ما تحقّق', 'strengths', r.strengths || '', 'انتظام، مبادرات، أثر ظاهر…')}
            ${area('مواطن الخلل', 'concerns', r.concerns || '', 'فوج لم يجتمع، مربٍّ يحتاج دعمًا، غياب متكرّر…')}</div>
            ${area('المقترحات وما نحتاجه', 'proposals', r.proposals || '', 'ما الذي تقترحه على رئيس النادي؟')}
          </form>`
        : `<div class="cr-read">
            <div class="cr-wide"><b>الحصيلة العامّة</b><p>${esc(nz(r.summary, '—'))}</p></div>
            <div><b>ما تحقّق</b><p>${esc(nz(r.strengths, '—'))}</p></div>
            <div><b>مواطن الخلل</b><p>${esc(nz(r.concerns, '—'))}</p></div>
            <div class="cr-wide"><b>المقترحات وما نحتاجه</b><p>${esc(nz(r.proposals, '—'))}</p></div></div>`}
      </div>

      ${d.prev_directives.length ? `<div class="card"><header><h3>ما وُجِّه في التقرير السابق · ${esc(d.prev.name)}</h3>
          <span class="muted" style="font-size:var(--t1)">${d.prev_directives.filter(t => t.status === M.TASK_DONE).length} من ${d.prev_directives.length} أُنجز</span></header>
        ${d.prev_directives.map(dirRow).join('')}</div>` : ''}

      <div class="card"><header><h3>${icon('check')} توجيهات هذا التقرير</h3></header>
        ${d.directives.length ? d.directives.map(dirRow).join('') : '<p class="muted" style="margin:0">لا توجيهات بعد. تُضاف عند الاعتماد أو الإعادة، أو توجيهًا لمربّي فوج من جدول الأفواج.</p>'}</div>

      ${d.head_note ? `<div class="card"><header><h3>تقييم رئيس النادي لهذا الشهر</h3></header><div class="cr-read">
        <div><b>خلاصة الشهر</b><p>${esc(nz(d.head_note.summary, '—'))}</p></div>
        <div><b>قرارات ومتابعات</b><p>${esc(nz(d.head_note.decisions, '—'))}</p></div>
        <div class="cr-wide"><b>ما يحتاجه النادي</b><p>${esc(nz(d.head_note.needs, '—'))}</p></div></div></div>` : ''}

      ${(r.history || []).length ? `<div class="card"><header><h3>مسار التقرير</h3></header><ol class="cr-log">
        ${r.history.map(x => `<li class="${esc(x.kind)}"><b>${esc(x.by)}</b> <span class="muted">(${esc(x.role)})</span> ${esc(x.action)}
          <span class="muted">${esc(M.dt(x.at))}</span>${x.note ? `<div class="cs-note">${esc(x.note)}</div>` : ''}</li>`).join('')}</ol></div>` : ''}

      ${ed || pw.act || pw.withdraw ? `<div class="cr-bar">
        ${pw.withdraw ? '<button class="btn-2" id="cr-withdraw">سحب التقرير</button>' : ''}
        ${ed ? `<span id="cr-state" role="status"></span><button class="btn-2" id="cr-save">حفظ المسوّدة</button>
          <button id="cr-submit">${icon('check')} ${pw.next === 'عند رئيس النادي' ? 'رفع إلى رئيس النادي' : 'رفع إلى المتابع المركزي'}</button>` : ''}
        ${pw.act ? `<button class="btn-danger" id="cr-return">إعادة بملاحظة</button>
          <button id="cr-approve">${icon('check')} ${pw.act === 'head' ? 'اعتماد ورفع إلى المتابع المركزي' : 'اعتماد نهائيّ'}</button>` : ''}
      </div>` : ''}`;

    const collect = () => {
      const pick = (k) => { const o = {}; $$(`.cr-g tbody tr[data-${k}]`).forEach(tr => {
        const rt = $('[data-rate]', tr), nt = $('[data-gnote]', tr);
        if (rt || nt) o[tr.dataset[k]] = { rating: rt ? rt.value : null, note: nt ? nt.value : '' };
      }); return o; };
      return { period: key, groups: pick('g'), ...(F.circles?.length ? { circles: pick('c') } : {}), ...($('#crform') ? vals($('#crform')) : {}) };
    };
    // من غيّر الشهر ثمّ آثر البقاء رأى الشهر الذي هو فيه، لا الذي اختاره
    $('#cr-period').onchange = (e) => { const to = e.target.value; e.target.value = key; M.go('cell_report', cid + '|' + to); };
    const saveDraft = async () => {
      const seen = keep.count(), bt = $('#cr-save'); bt.disabled = true;
      let ok = false;
      try { await api.put('/cell/report/' + cid, collect()); toast('حُفظت المسوّدة'); keep.clean(seen); ok = true; } catch (err) { toast(err.message, 'err'); }
      bt.disabled = false;
      return ok;
    };
    const keep = ed ? M.hold({ save: saveDraft, back: 'cell', paint: (d) => { const x = $('#cr-state'); if (x) { x.textContent = d ? 'لم تُحفظ بعد' : 'حُفظت'; x.className = 'tag ' + (d ? 'warn' : 'ok'); } } }) : null;
    if (keep) ['input', 'change'].forEach(ev => $$('.cr-g, #crform', view).forEach(x => x.addEventListener(ev, keep.touch)));
    bindTasks(view, [...d.directives, ...d.prev_directives]);
    if ($('#cr-save')) $('#cr-save').onclick = saveDraft;
    if ($('#cr-submit')) $('#cr-submit').onclick = async () => {
      const body = collect();
      if (!String(body.summary || '').trim()) return toast('اكتب الحصيلة العامّة قبل الرفع', 'err');
      const unrated = F.groups.filter(g => g.sessions && !body.groups[g.id]?.rating).length;
      if (!d.period.ended && !(await M.confirmBox(`لم ينتهِ «${d.period.name}» بعد. إن رفعته الآن جُمّدت أرقامه، ولم يدخل فيه ما يُسجَّل بعد اليوم.${d.due ? ` والذي حان وقته تقرير «${d.due.name}».` : ''}`, { title: 'الشهر لم ينتهِ', yes: 'ارفعه مع ذلك', no: 'أؤجّل الرفع' }))) return;
      if (!(await M.confirmBox(`رفع تقرير «${d.period.name}» إلى ${pw.next === 'عند رئيس النادي' ? 'رئيس النادي' : 'المتابع المركزي'}؟
        تُجمَّد الأرقام كما هي اليوم. ولك أن تسحبه ما لم يُعتمد.${unrated ? ` (لم تقيّم ${unrated} من الأفواج التي اجتمعت.)` : ''}`))) return;
      try { await api.post(`/cell/report/${cid}/submit`, body); keep.clean(); toast('رُفع التقرير'); M.render(); } catch (err) { toast(err.message, 'err'); }
    };
    if ($('#cr-due')) $('#cr-due').onclick = () => M.go('cell_report', cid + '|' + d.due.key);
    $$('[data-gvisit]', view).forEach(x => x.onclick = () => M.go('visit', x.dataset.gvisit));
    if ($('#cr-withdraw')) $('#cr-withdraw').onclick = async () => {
      if (!(await M.confirmBox(`يعود تقرير «${d.period.name}» إليك لتعدّله، ثمّ ترفعه من جديد بأرقام يوم رفعه.`, { title: 'سحب التقرير', yes: 'اسحبه', no: 'أبقه مرفوعًا' }))) return;
      try { await api.post(`/cell/report/${cid}/withdraw`, { period: key }); toast('سُحب التقرير، وهو عندك الآن'); } catch (err) { toast(err.message, 'err'); }
      M.render();
    };
    const review = (decision) => modal({
      title: decision === 'return' ? 'إعادة التقرير بملاحظة' : (pw.act === 'head' ? 'اعتماد ورفع إلى المتابع المركزي' : 'اعتماد نهائيّ'),
      body: (decision === 'return'
          ? area('ما الذي ينبغي تعديله؟', 'note', '', 'كن محدّدًا: أيّ قسم، وما الناقص…')
          : area('ملاحظة مع الاعتماد', 'note', '', 'اختياري: كلمة تشجيع أو تنبيه')) +
        area('توجيهات للمتابع (اختياريّ)', 'directives', '', 'كلّ سطر توجيه مستقلّ يصير مهمّة عند المتابع بموعد. مثال:\nزيارة فوج الفتح قبل نهاية الشهر') +
        field('موعد التوجيهات', 'due', { type: 'date', value: M.daysAgo(-7) }) +
        `<p class="muted" style="margin:0;font-size:var(--t1)">تظهر التوجيهات في «متابعة المتربّين» عند ${esc(r.author_name || 'المتابع')}، وفي تقرير الشهر القادم تحت «ما وُجِّه في التقرير السابق».</p>`,
      onOpen: (b) => M.when(b, v => v.directives.trim(), 'due'),
      actions: [{ label: decision === 'return' ? 'إعادة' : 'اعتماد', run: async (bx) => {
        const v = vals(bx);
        if (decision === 'return' && !v.note.trim()) throw new Error('اكتب ملاحظة الإعادة');
        const res = await api.post(`/cell/report/${cid}/review`, { period: key, decision, seen: (r.history || []).length, note: v.note, directives: v.directives, due: v.due });
        toast((decision === 'return' ? 'أُعيد التقرير' : 'اعتُمد التقرير') + (res.directives ? ` مع ${res.directives === 1 ? 'توجيه واحد' : res.directives === 2 ? 'توجيهين' : res.directives + ' توجيهات'}` : ''));
        M.render();
      } }] });
    if ($('#cr-approve')) $('#cr-approve').onclick = () => review('approve');
    if ($('#cr-return')) $('#cr-return').onclick = () => review('return');
    $$('[data-gdir]', view).forEach(bt => bt.onclick = async () => {
      const draft = ed ? collect() : null;
      const people = await api.get('/tasks/assignees?group_id=' + encodeURIComponent(bt.dataset.gdir));
      if (!people.length) return toast('لا مربّي لهذا الفوج بعد', 'err');
      modal({ title: 'توجيه لمربّي ' + bt.dataset.gname,
        body: select('إلى', 'who', people.map((x, i) => ({ v: i, t: `${x.name} (${x.note})` })), 0) +
          field('التوجيه', 'title', { placeholder: 'مثال: كتابة تقرير الشهر، تنويع المحاور، زيارة متربٍّ منقطع…' }) +
          field('الموعد', 'due', { type: 'date', min: today(), value: M.daysAgo(-7) }) + area('تفصيل', 'note', ''),
        actions: [{ label: 'إرسال التوجيه', run: async (bx) => {
          const v = vals(bx), who = people[Number(v.who)];
          if (!v.title.trim()) throw new Error('اكتب التوجيه');
          if (ed) { await api.put('/cell/report/' + cid, draft); keep.clean(); }   // لا يضيع ما كُتب ولم يُحفظ
          await api.post('/tasks', { kind: 'cell', group_id: bt.dataset.gdir, report_id: d.id, period: key, title: v.title,
            note: v.note, due: v.due, assignee_id: who.id, assignee_name: who.name });
          toast('أُرسل التوجيه إلى ' + who.name); M.render();
        } }] });
    });
    $('#cr-dl').onclick = () => saveCell(d);
  });

  function saveCell(d) {
    const r = d.report, F = d.figures, sm = F.summary, gs = r.groups || {};
    const title = `تقرير المتابعة · ${d.club.name} · ${d.period.name}`;
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>:root{--t0:.72rem;--t1:.8rem;--t2:.88rem;--t3:1rem;--t4:1.25rem;--t5:1.6rem;--t6:2.1rem}${MR_CSS}.mr-pre{white-space:pre-wrap}.st{display:inline-block;padding:1px 8px;border-radius:99px;background:#ECE9F4;color:#352B5E;font-weight:700}</style></head><body>
<section class="mr">
  <div class="mr-head"><div><div class="mr-kicker">مُرتقى · تقرير متابعة النادي</div><h2>${esc(d.club.name)}</h2>
    <div class="mr-sub">${esc(d.period.name)} · كتبه ${esc(nz(r.author_name, '—'))}</div></div><span class="mr-range">${esc(r.status || 'مسوّدة')}</span></div>
  <div class="mr-figs">
    <div class="mr-fig"><span>الأفواج التي اجتمعت</span><b>${sm.met} / ${sm.groups}</b></div>
    <div class="mr-fig"><span>الحصص</span><b>${sm.sessions}</b>${F.period.expected ? `<small>من ${F.period.expected}</small>` : ''}</div>
    <div class="mr-fig"><span>الحضور</span><b>${pctTxt(sm.rate)}</b></div>
    <div class="mr-fig"><span>الوِرد</span><b>${pctTxt(sm.ward)}</b></div>
    <div class="mr-fig gold"><span>في التنبيه</span><b>${sm.alerts}</b><small>المهامّ المتأخّرة: ${sm.tasks_overdue}</small></div></div>
  <h3>الأفواج</h3>
  <table class="mr-t"><thead><tr><th>الفوج</th><th>الحصص</th><th>الحضور</th><th>الوِرد</th><th>تقرير المربّي</th><th>النزول</th><th>التقييم</th><th>الملاحظة</th></tr></thead><tbody>
  ${F.groups.map(g => `<tr><td>${esc(g.name)} <span class="mr-m">${esc(g.level || '')}</span></td><td>${g.sessions}${g.expected ? ' من ' + g.expected : ''}</td>
    <td>${pctTxt(g.rate)}</td><td>${pctTxt(g.ward)}</td><td>${g.noted ? 'كُتب' : '—'}</td><td>${(g.visits || []).map(x => esc(M.dt(x.date)) + (x.total != null ? ` · ${x.total}٪` : '')).join('، ') || '—'}</td><td>${esc(nz(gs[g.id]?.rating, '—'))}</td>
    <td class="mr-wrap fw">${esc(nz(gs[g.id]?.note, ''))}</td></tr>`).join('')}</tbody></table>
  ${F.circles?.length ? `<h3>حلقات القرآن</h3><table class="mr-t"><thead><tr><th>الحلقة</th><th>المعلّم</th><th>الجلسات</th><th>الحضور</th><th>زِيد في الحفظ</th><th>الزيارة</th><th>التقييم</th><th>الملاحظة</th></tr></thead><tbody>
  ${F.circles.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.teacher || '—')}</td><td>${c.sessions}</td><td>${pctTxt(c.rate)}</td><td>${esc(c.gain || '—')}</td><td>${c.visits.map(x => esc(M.dt(x.date)) + (x.total != null ? ` · ${x.total}٪` : '')).join('، ') || '—'}</td><td>${esc(nz(r.circles?.[c.id]?.rating, '—'))}</td><td class="mr-wrap fw">${esc(nz(r.circles?.[c.id]?.note, ''))}</td></tr>`).join('')}</tbody></table>` : ''}
  <h3>الحصيلة العامّة</h3><p class="mr-pre">${esc(nz(r.summary, '—'))}</p>
  <div class="mr-notes"><div><b>ما تحقّق</b><p>${esc(nz(r.strengths, '—'))}</p></div>
    <div><b>مواطن الخلل</b><p>${esc(nz(r.concerns, '—'))}</p></div>
    <div><b>المقترحات</b><p>${esc(nz(r.proposals, '—'))}</p></div></div>
  ${d.directives.length ? `<h3>التوجيهات</h3><table class="mr-t"><tbody>${d.directives.map(t => `<tr><td>${esc(t.title)}</td><td>${esc(t.assignee_name)}</td>
    <td>${esc(t.status)}${t.status === M.TASK_OPEN ? ' · حتى ' + esc(M.dt(t.due) || '') : ''}</td></tr>`).join('')}</tbody></table>` : ''}
  ${(r.history || []).length ? `<h3>مسار التقرير</h3>${r.history.map(x => `<p class="mr-m">${esc(M.dt(x.at))} · ${esc(x.by)} (${esc(x.role)}): ${esc(x.action)}${x.note ? ' · «' + esc(x.note) + '»' : ''}</p>`).join('')}` : ''}
</section></body></html>`;
    M.saveFile(`${title}.html`.replace(/[\\/:*?"<>|]/g, '-'), html);
  }

  /* ===================== الواجهة الرئيسية ===================== */
  // شعار كلّ مشروع: ضع ملفّه في مجلّد logos/ واكتب اسمه هنا، فيحلّ محلّ الأيقونة (مثال: manhal: 'logos/manhal.png')
  const LOGOS = Object.fromEntries(['manhal', 'zad', 'rawahil', 'sabili', 'nour', 'awtad'].map(k => [k, `logos/${k}-mark.webp`]));
  const MODULES = [
    { k: 'manhal', nm: 'مَنهل', ds: 'الأفواج التربوية', ic: 'drop', g: '#183F66,#3570A8', glow: 'rgba(53,112,168,.5)', on: true },
    { k: 'zad', nm: 'الزاد', ds: 'تحفيظ القرآن', ic: 'mushaf', g: '#14605F,#33A3A1', glow: 'rgba(51,163,161,.5)', on: true },
    { k: 'rawahil', nm: 'مدرسة الرواحل', ds: 'تكوين المربّين', ic: 'compass', g: '#5E2A2C,#93504F', glow: 'rgba(147,80,79,.5)', on: true },
    { k: 'sabili', nm: 'هذه سبيلي', ds: 'زيارات وموادّ للناشئة', ic: 'path', g: '#7E5E12,#B98A22', glow: 'rgba(185,138,34,.5)', on: true },
    { k: 'nour', nm: 'مركز النور التربوي', ds: 'المحاضن والمواسم التربوية', ic: 'lamp', g: '#1F564D,#3E8F81', glow: 'rgba(62,143,129,.5)', on: true },
    { k: 'awtad', nm: 'أوتاد', ds: 'للنشاطات والرحلات', ic: 'tent', g: '#5A3E34,#92695A', glow: 'rgba(146,105,90,.5)', on: true }
  ].map(m => ({ ...m, logo: LOGOS[m.k] || null }));

  /* ===================== جداول التشغيل (لمنظومة لها برنامج) ===================== */
  const OPS_MO = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const opsDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${OPS_MO[m - 1]} ${y}`; };
  const opsToday = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const opsNorm = (x) => String(x || '').replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
  let opsMemo = null;
  const opsLoad = async () => {
    if (opsMemo && Date.now() - opsMemo.t < 60000) return opsMemo.v;
    let v = null; try { v = await M.oneOf('ops', 'program'); } catch { v = null; }
    if (!v || !Array.isArray(v.sessions)) v = null;
    opsMemo = v ? { t: Date.now(), v } : null; return v;
  };
  M.opsLoad = opsLoad;

  const opsAxis = (P, k) => P.axes.find(a => a.k === k) || { k, nm: k, c: '#555' };
  const opsByDate = (P) => { const m = new Map(); for (const s of [...P.sessions].sort((a, b) => a.d.localeCompare(b.d) || P.axes.findIndex(x => x.k === a.ax) - P.axes.findIndex(x => x.k === b.ax))) { if (!m.has(s.d)) m.set(s.d, []); m.get(s.d).push(s); } return m; };
  const opsMine = (P) => { const me = opsNorm(M.state.user?.name || ''); return me.length > 3 ? P.sessions.filter(s => s.by.some(b => opsNorm(b) === me)) : []; };

  const opsCard = (P, s, open = false) => { const a = opsAxis(P, s.ax); return `
    <details class="ops-s" style="--ax:${esc(a.c)}" ${open ? 'open' : ''}>
      <summary><span class="ops-ax">${esc(a.nm)} · ${s.n}</span><b class="ops-t">${esc(s.t)}</b>
        ${s.sub ? `<span class="muted ops-sub">${esc(s.sub)}</span>` : ''}
        <span class="ops-by">${s.by.map(b => `<span class="tag${(P.guests || []).includes(b) ? ' mut' : ''}">${esc(b)}</span>`).join(' ')}</span></summary>
      <div class="ops-body">
        ${s.src.length ? `<h4>المصادر</h4><ul>${s.src.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${s.ideas.length ? `<h4>الأفكار الأساسية</h4><ul>${s.ideas.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${s.goal ? `<h4>الكفاءة المستهدفة</h4><p>${esc(s.goal)}</p>` : ''}
        ${!s.src.length && !s.ideas.length && !s.goal ? '<p class="muted">لا تفاصيل أخرى في البرنامج.</p>' : ''}
      </div></details>`; };

  const opsMeet = (P, d, list, open) => `<section class="ops-meet"><header><b>الخميس ${esc(opsDay(d))}</b>
      <span class="muted">${list.map(s => esc(opsAxis(P, s.ax).nm)).join(' + ')}</span></header>
      ${list.map(s => opsCard(P, s, open)).join('')}</section>`;

  M.route('ops', async (view, tab) => {
    const P = await opsLoad();
    if (!P) { view.innerHTML = `<div class="card">${empty('لا جداول تشغيل لهذه المنظومة', 'تظهر هنا حين تُضاف إليها جداول برنامجها.')}</div>`; return; }
    tab = ['next', 'cal', 'axes', 'people', 'rules'].includes(tab) ? tab : 'next';
    const by = opsByDate(P), dates = [...by.keys()], today = opsToday();
    const TABS = [['next', 'القادم'], ['cal', 'التقويم'], ['axes', 'المحاور'], ['people', 'المؤطّرون'], ['rules', 'القواعد']];
    let body = '';
    if (tab === 'next') {
      const up = dates.filter(d => d >= today);
      const mine = opsMine(P).filter(s => s.d >= today);
      const days = up.length ? Math.round((new Date(up[0]) - new Date(today)) / 864e5) : 0;
      body = up.length ? `
        ${mine.length ? `<div class="msg info"><b>حصّتك القادمة:</b> ${esc(mine[0].t)} · ${esc(opsAxis(P, mine[0].ax).nm)}، الخميس ${esc(opsDay(mine[0].d))}</div>` : ''}
        <p class="ops-count">${days === 0 ? 'اللقاء <b>اليوم</b>' : days === 1 ? 'اللقاء <b>غدًا</b>' : `اللقاء القادم بعد <b>${days}</b> يومًا`}</p>
        ${opsMeet(P, up[0], by.get(up[0]), true)}
        ${up.length > 1 ? `<h3 class="ops-h">بعده</h3>${up.slice(1, 4).map(d => opsMeet(P, d, by.get(d), false)).join('')}` : ''}`
        : `<div class="card">${empty('انتهت مواعيد البرنامج', 'آخر لقاء فيه كان الخميس ' + opsDay(dates[dates.length - 1]) + '.')}</div>`;
    } else if (tab === 'cal') {
      const months = new Map(); for (const d of dates) { const k = d.slice(0, 7); if (!months.has(k)) months.set(k, []); months.get(k).push(d); }
      body = `<div class="row" style="justify-content:flex-end;margin-bottom:.6rem"><button class="btn-2 btn-s" data-ops-print>طباعة الجدول</button></div>
        ${[...months].map(([k, ds]) => `<div class="card ops-month${k < today.slice(0, 7) ? ' past' : ''}"><h3>${OPS_MO[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}</h3>
          ${ds.map(d => `<div class="ops-row${d === dates.find(x => x >= today) ? ' now' : ''}"><span class="ops-d">${Number(d.slice(8))}</span><div>
            ${by.get(d).map(s => `<div class="ops-li" style="--ax:${esc(opsAxis(P, s.ax).c)}"><span class="ops-ax">${esc(opsAxis(P, s.ax).nm)}</span> <b>${esc(s.t)}</b> <span class="muted">${s.by.map(esc).join('، ')}</span></div>`).join('')}
          </div></div>`).join('')}</div>`).join('')}`;
    } else if (tab === 'axes') {
      const cur = sessionStorage.getItem('mq-ops-ax') || P.axes[0].k;
      const list = P.sessions.filter(s => s.ax === cur).sort((a, b) => a.n - b.n);
      body = `<div class="ops-chips">${P.axes.map(a => `<button class="${a.k === cur ? '' : 'btn-2 '}btn-s" data-ops-ax="${esc(a.k)}" style="--ax:${esc(a.c)}">${esc(a.nm)} <span class="muted">${P.sessions.filter(s => s.ax === a.k).length}</span></button>`).join('')}</div>
        ${list.map(s => `<div class="ops-dated"><span class="muted">الخميس ${esc(opsDay(s.d))}${s.d < today ? ' · مضى' : ''}</span>${opsCard(P, s)}</div>`).join('')}`;
    } else if (tab === 'people') {
      const cnt = new Map(); for (const s of P.sessions) for (const b of s.by) cnt.set(b, (cnt.get(b) || 0) + 1);
      const people = [...cnt].sort((a, b) => a[0].localeCompare(b[0], 'ar', { numeric: true }));
      const pick = sessionStorage.getItem('mq-ops-p') || '';
      const own = people.filter(([n]) => !(P.guests || []).includes(n)), guests = people.filter(([n]) => (P.guests || []).includes(n));
      const chip = ([n, c]) => `<button class="${n === pick ? '' : 'btn-2 '}btn-s" data-ops-p="${esc(n)}">${esc(n)} <span class="muted">${c}</span></button>`;
      const ps = pick ? P.sessions.filter(s => s.by.includes(pick)).sort((a, b) => a.d.localeCompare(b.d)) : [];
      body = `<div class="card"><h3 style="margin-top:0">المؤطّرون (${own.length})</h3><div class="ops-chips">${own.map(chip).join('')}</div>
          ${guests.length ? `<h3>الضيوف (${guests.length})</h3><div class="ops-chips">${guests.map(chip).join('')}</div>` : ''}</div>
        ${pick ? `<h3 class="ops-h">حصص ${esc(pick)} (${ps.length})</h3>${ps.map(s => `<div class="ops-dated"><span class="muted">الخميس ${esc(opsDay(s.d))}${s.d < today ? ' · مضى' : ''}</span>${opsCard(P, s)}</div>`).join('')}`
          : '<p class="muted">اختر اسمًا لترى حصصه وتواريخها.</p>'}`;
    } else {
      body = `<div class="card"><h3 style="margin-top:0">قواعد البرنامج</h3><dl class="ops-rules">${(P.rules || []).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
        ${P.plan ? `<div class="card"><h3 style="margin-top:0">توزيع المحاور على اللقاءات</h3><div class="tw"><table class="stack st1"><thead><tr><th>اللقاء</th><th>الشهر الأوّل</th><th>الشهر الثاني</th></tr></thead>
          <tbody>${P.plan.map(r => `<tr>${r.map((c, i) => i ? `<td>${esc(c)}</td>` : `<td><b>${esc(c)}</b></td>`).join('')}</tr>`).join('')}</tbody></table></div>
          <p class="muted" style="font-size:var(--t1);margin:.6rem 0 0">الشهر الأوّل: الأشهر 1 و3 و5 و7…؛ الشهر الثاني: الأشهر 2 و4 و6 و8…</p></div>` : ''}
        ${(P.final || []).length ? `<div class="card"><h3 style="margin-top:0">الكفاءات الختامية</h3>${P.final.map(f => `<p>${esc(f)}</p>`).join('')}</div>` : ''}`;
    }
    view.innerHTML = `<div class="page-head"><div><h2>${esc(P.title || 'جداول التشغيل')}</h2>
        <p class="muted" style="margin:0">${P.sessions.length} حصّة في ${P.axes.length} محاور · لقاء كلّ خميس</p></div></div>
      <div class="ops-tabs" role="tablist">${TABS.map(([k, t]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? '' : 'btn-2 '}btn-s" data-ops-tab="${k}">${t}</button>`).join('')}</div>
      ${body}`;
    $$('[data-ops-tab]', view).forEach(b => b.onclick = () => M.go('ops', b.dataset.opsTab));
    $$('[data-ops-ax]', view).forEach(b => b.onclick = () => { sessionStorage.setItem('mq-ops-ax', b.dataset.opsAx); M.go('ops', 'axes'); });
    $$('[data-ops-p]', view).forEach(b => b.onclick = () => { sessionStorage.setItem('mq-ops-p', b.dataset.opsP === sessionStorage.getItem('mq-ops-p') ? '' : b.dataset.opsP); M.go('ops', 'people'); });
    $('[data-ops-print]', view)?.addEventListener('click', () => {
      const rows = dates.map(d => `<tr><td style="white-space:nowrap">${esc(opsDay(d))}</td><td>${by.get(d).map(s => `${esc(opsAxis(P, s.ax).nm)}: <b>${esc(s.t)}</b>`).join('<br>')}</td><td>${by.get(d).map(s => s.by.map(esc).join('، ')).join('<br>')}</td></tr>`).join('');
      const w = window.open('', '_blank'); if (!w) return toast('اسمح بالنوافذ المنبثقة للطباعة', 'err');
      w.document.write(printable(P.title || 'جداول التشغيل', `<table><thead><tr><th>الخميس</th><th>المحور والموضوع</th><th>المؤطّر</th></tr></thead><tbody>${rows}</tbody></table>`));
      w.document.close(); setTimeout(() => w.print(), 300);
    });
  });

  /* ===================== حول مُرتقى ===================== */
  const ABOUT_URL = 'https://murtaqa39.github.io/';
  const LADDER = [
    { r: 'مساعد المربّي', d: 'يسجّل الحصّة والحضور في فوجه، ولا يحذف ولا يضيف متربّين.' },
    { r: 'المربّي', d: 'فوجه كاملًا: يضيف متربّيه ويصحّح بياناتهم، ويسجّل الحصص والحضور، ويضبط موعد اللقاء ومكانه.' },
    { r: 'متابع النادي', d: 'أفواج ناديه كلّها: يضيف المتربّين والمربّين وينقلهم، ويقرأ تقارير النادي.' },
    { r: 'رئيس النادي', d: 'ما للمتابع، مع إدارة الأفواج واعتماد تقرير النادي ورفعه.' },
    { r: 'المتابع المركزي', d: 'كلّ النوادي والأفواج، والنقل بينها، والتقارير الجامعة.' },
    { r: 'الإدارة', d: 'المنظومة كلّها: الصفات والمقاعد والإعدادات والانضمام.' }
  ];
  const ABOUT_STEPS = [
    ['افتح حسابك', 'تدخل أوّلًا مساحةً تجريبيّة خاصّة بك، تجرّب فيها ما شئت دون أن تمسّ عمل أحد.'],
    ['انضمّ إلى منظومتك', 'برابط الدعوة أو رمز الانضمام، أو برابط مقعدك الذي يرسله إليك المسؤول.'],
    ['ابدأ بدورك', 'تُفتح لك أبواب دورك وحده، ويبقى اسمك الرسميّ كما سجّلته الإدارة.']
  ];
  const ABOUT_VALS = [
    ['lock', 'كلٌّ يرى ما يعنيه', 'لا يطّلع أحدٌ على ما ليس من شأنه، والصفة تحدّد الأبواب.'],
    ['users', 'منظوماتٌ مستقلّة', 'لكلّ جهةٍ منظومتها ومالكها وبياناتها، لا يطّلع بعضها على بعض.'],
    ['moon', 'عربيٌّ أصيل', 'من اليمين إلى اليسار، بهويّةٍ لكلّ مشروع ووضعٍ ليليّ مريح.'],
    ['menu', 'على كلّ جهاز', 'يُفتح من المتصفّح، ويُثبَّت على الهاتف والحاسوب ببياناتٍ واحدة.']
  ];
  M.route('about', async (view) => {
    view.innerHTML = head('حول مُرتقى', 'منظومةٌ واحدة لكلّ مشاريع العمل مع الجيل',
      `<button class="btn-2" data-go="hub">${icon('back')} المشاريع</button>`) + `
      <section class="ab">
        <div class="card ab-hero">
          <img class="ab-mark" src="logos/murtaqa-mark.webp" alt="شعار مُرتقى">
          <p>من الفوج إلى النادي، ومن الحلقة إلى المخيّم: حضورٌ يُسجَّل، وأثرٌ يُتابَع، وتقريرٌ يُقرأ، وكلٌّ يرى ما يعنيه وحده.</p>
          <video id="ab-vid" src="about/murtaqa-intro.mp4" poster="about/hub.webp" controls playsinline preload="metadata"></video>
          <small class="muted">الفيديو التعريفي · دقيقةٌ وربع</small>
        </div>

        <div class="card"><header><h3>ما مُرتقى</h3></header>
          <p>كثيرًا ما تتفرّق متابعة الناشئة بين دفاتر ورقيّة ومجموعات محادثة وجداول متناثرة، فيضيع الأثر وتتكرّر الجهود. مُرتقى يجمع ذلك في منظومةٍ واحدة: يسجّل المربّي حصّته في دقائق، ويرى المسؤول صورة ناديه في لمحة، وتقرأ الإدارة الأرقام شهرًا بشهر.</p>
          <div class="ab-mods">${MODULES.map(m => `<div class="ab-mod">
            ${m.logo ? `<span class="sq has-logo"><img src="${esc(m.logo)}" alt=""></span>` : `<span class="sq" style="background:linear-gradient(145deg,${m.g})">${icon(m.ic)}</span>`}
            <b>${esc(m.nm)}</b><small>${esc(m.ds)}</small></div>`).join('')}</div>
        </div>

        <div class="card"><header><h3>سلّم الصفات</h3></header>
          <p class="muted" style="margin-top:0">كلّ درجةٍ ترى ما تحتها في نطاقها، ولا ترى ما فوقها.</p>
          <ol class="ab-ladder">${(window.MurtaqaCloud ? [{ r: 'المتربّي', d: 'لرواسي ورسوخ: صفحته وحدها. يملأ وِرده ويرسله إلى مربّيه، ويرى حضوره وموعد لقائه.' }] : []).concat(LADDER).map((x, i) => `<li style="--w:${40 + i * 10}%"><span class="rung"><b>${esc(x.r)}</b></span><small>${esc(x.d)}</small></li>`).join('')}</ol>
        </div>

        <div class="card"><header><h3>كيف تبدأ</h3></header>
          <ol class="ab-steps">${ABOUT_STEPS.map(([h, p]) => `<li><b>${esc(h)}</b><span>${esc(p)}</span></li>`).join('')}</ol>
        </div>

        <div class="card"><header><h3>ما يميّزه</h3></header>
          <div class="ab-vals">${ABOUT_VALS.map(([ic, h, p]) => `<div><i>${icon(ic)}</i><b>${esc(h)}</b><small>${esc(p)}</small></div>`).join('')}</div>
        </div>

        <div class="card ab-links">
          <a class="btn" href="${ABOUT_URL}about.html#show" target="_blank" rel="noopener">العرض التعريفيّ الكامل</a>
          <a class="btn-2" href="${ABOUT_URL}privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a>
        </div>
      </section>`;
    $$('[data-go]').forEach(b => b.onclick = () => M.go(b.dataset.go));
    // إن رفضت البيئة تشغيل الملفّ مباشرة يُحمَّل ثمّ يُشغَّل من الذاكرة
    const v = $('#ab-vid');
    const viaBlob = () => { if (v.dataset.blob) return; v.dataset.blob = 1;
      fetch(v.getAttribute('src')).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { v.src = URL.createObjectURL(b); }).catch(() => {}); };
    v.addEventListener('error', viaBlob, { once: true }); if (v.error) viaBlob();
  });

  // أبواب العمل اليوميّ لكلّ صفة: أربعة على الأكثر [الصفحة، الاسم، الأيقونة، اللسان]
  const quickOf = () => {
    const A = M.allowedViews(), g = M.state.scope?.groups || [], has = M.has;
    const l = M.teacherOnly() && has('quran_head') ? [['zad', 'الحلقات', 'mushaf', 'circles'], ['zad', 'الطلبة', 'users', 'students'], ['zad', 'تقدّم الطلبة', 'chart', 'prog'], ['visits', 'زيارات الحلقات', 'clip']]
      : M.teacherOnly() ? [['zad', 'طلبة حلقتي', 'users', 'students'], ['zad', 'تقدّم الطلبة', 'chart', 'prog'], ['zad', 'جلسات التسميع', 'calendar', 'rec'], ['zad', 'الترشيح للفوج', 'flag', 'out']]
      : M.fieldOnly() ? [g.length === 1 ? ['group', 'فوجي', 'layers', g[0]] : ['groups', 'أفواجي', 'layers'], ['tasks', 'متابعة الغائبين', 'check'], ['library', 'تحضير الحصّة', 'book'], has('quran_head') ? ['zad', 'الحلقات', 'mushaf', 'home'] : has('circle_teacher') ? ['zad', 'حلقتي', 'mushaf', 'home'] : g.length === 1 ? ['monthly', 'التقرير الشهريّ', 'chart', g[0]] : ['sessions', 'الحصص', 'calendar']]
      : M.state.admin ? [['clubs', 'النوادي', 'building'], ['groups', 'الأفواج', 'layers'], ['reports', 'التقارير', 'chart'], ['access', 'الصلاحيات', 'users']]
      : has('followup') ? [['clubs', 'النوادي', 'building'], ['groups', 'الأفواج', 'layers'], ['cell', 'الخليّة', 'path'], ['reports', 'التقارير', 'chart']]
      : has('club_manager') ? [['groups', 'الأفواج', 'layers'], ['meetings', 'الاجتماعات', 'users'], ['activities', 'الأنشطة', 'flag'], ['club_monthly', 'تقرير النادي', 'chart']]
      : has('club_followup') ? [['groups', 'الأفواج', 'layers'], ['tasks', 'متابعة المتربّين', 'check'], ['visits', 'النزول الميداني', 'clip'], ['cell', 'الخليّة', 'path']]
      : M.officeOnly() ? [['office', 'مكتبي', 'brief'], ['meetings', 'الاجتماعات', 'users'], ['activities', 'الأنشطة', 'flag'], M.OFFICE_ROLES.some(r => M.has(r) && (r !== 'media' || M.MEDIA_TRACK)) ? ['creports', 'تقريري', 'clip'] : ['tg', 'الإعلام', 'send']] : [];
    return l.filter(([v]) => A.includes(v));
  };

  M.route('hub', async (view) => {
    let t = { groups: 0, members: 0, sessions: 0, marks: 0, presents: 0 }, ov = null;
    let counts = {};
    try { ov = await api.get('/reports/overview'); t = ov.totals; } catch { /* قاعدة فارغة */ }
    try { counts = await api.get('/hub/counts'); } catch { /* لا شيء */ }
    counts.manhal = [[t.groups, M.grpUnit(t.groups)], [t.members, M.memUnit(t.members)]];
    // المشروع مفتوح لمن تُفتح له صفحته حقًّا، ولا يُعرض عدد لمن لا يرى أصحابه: فالصفر عنده يوهم بأنّه لا شيء
    const open = (k) => M.okModule(k) && M.allowedViews().includes(k === 'manhal' ? 'dashboard' : k);

    // أهل الميدان: عمل اليوم وأبوابه، والمشاريع مطويّة تحتها. ولغيرهم اللوحة الجامعة
    const field = M.fieldOnly(), quick = quickOf(), quickHtml = quick.length ? `<nav class="doors" aria-label="أبواب عملك">${quick.map(([, t, ic], i) => `<button type="button" data-q="${i}">${icon(ic)}<span>${esc(t)}</span></button>`).join('')}${M.adds().length ? `<button type="button" class="door-add" data-addmenu>${icon('plus')}<span>إضافة جديد</span></button>` : ''}</nav>` : '';
    view.innerHTML = `
      <section class="today" id="hub-office"></section>${quickHtml}
      <section class="hub${field ? ' lite' : ''}">
        <img class="hub-logo" src="logos/murtaqa-mark.webp" alt="مُرتقى" onerror="this.remove()">
        <h2>منظومةٌ واحدة لكلّ مشاريع العمل مع الجيل</h2>
        ${M.teacherOnly() ? `<button class="pill-cta" data-go="zad"><span>${M.has('quran_head') ? 'افتح الحلقات' : 'افتح حلقتي'}</span><i aria-hidden="true"></i></button>`
          : M.officeOnly() ? `<button class="pill-cta" data-go="office"><span>افتح مكتبي</span><i aria-hidden="true"></i></button>`
          : M.allowedViews().includes('dashboard') ? `<button class="pill-cta" data-go="dashboard"><span>افتح لوحتك</span><i aria-hidden="true"></i></button>`
          : `<button class="pill-cta" data-go="visits"><span>استمارة النزول</span><i aria-hidden="true"></i></button>`}
        <div id="hub-ops"></div>
        ${(field ? [null] : [true, false]).map(mine => { const l = MODULES.map(m => ({ ...m, mine: open(m.k) })).filter(m => mine === null || m.mine === mine); return !l.length ? '' : `${mine ? '' : `<details class="mods-x"><summary>${field ? 'مشاريع المنظومة' : 'مشاريع أخرى في المنظومة'} (${l.length})</summary>`}<div class="mods">
          ${l.map(m => `
            <button class="mod${m.mine ? '' : ' locked'}" ${m.mine ? `data-mod="${m.k}"` : `data-locked="${esc(m.nm)}" aria-label="${esc(m.nm)} ، خارج صلاحيتك"`}>
              ${m.mine ? '' : `<span class="lock" title="خارج صلاحيتك">${icon('lock')}</span>`}
              <span class="sq${m.logo ? ' has-logo' : ''}" style="background:linear-gradient(145deg,${m.g});--glow:${m.glow}">${m.logo
                ? `<img src="${esc(m.logo)}" alt="" onerror="this.parentNode.classList.remove('has-logo');this.replaceWith(document.createRange().createContextualFragment(this.dataset.ic))" data-ic="${esc(icon(m.ic))}">`
                : icon(m.ic)}</span>
              <span class="nm">${esc(m.nm)}</span>
              <span class="ds">${esc(m.ds)}</span>
              ${m.mine && counts[m.k] ? `<span class="cnt">${counts[m.k].map(([n, l]) => n === '' ? `<b>${esc(l)}</b>` : `<b>${n}</b> ${esc(l)}`).join(' · ')}</span>` : ''}
            </button>`).join('')}
        </div>${mine ? '' : '</details>'}`; }).join('')}
      </section>`;

    $$('[data-q]', view).forEach(b => b.onclick = () => { const [v, , , arg] = quick[+b.dataset.q]; if (v === 'zad' && arg) sessionStorage.setItem('tab_zad', arg); M.go(v, v === 'zad' ? null : arg); });
    if ($('[data-addmenu]', view)) $('[data-addmenu]', view).onclick = M.addMenu;
    $$('[data-mod]').forEach(b => b.onclick = () => M.go(b.dataset.mod === 'manhal' ? 'dashboard' : b.dataset.mod));
    opsLoad().then(P => {
      const el = $('#hub-ops', view); if (!P || !el) return;
      const t = opsToday(), by = opsByDate(P), d = [...by.keys()].find(x => x >= t);
      el.innerHTML = `<button class="ops-hub" data-go-ops><span class="ops-hub-k">${icon('calendar')} ${esc(P.title || 'جداول التشغيل')}</span>
        ${d ? `<b>اللقاء القادم: الخميس ${esc(opsDay(d))}</b><span class="muted">${by.get(d).map(s => esc(s.t) + ' · ' + s.by.map(esc).join('، ')).join(' · ')}</span>` : '<b>انتهت مواعيد البرنامج</b>'}</button>`;
      $('[data-go-ops]', el).onclick = () => M.go('ops');
    });
    if (M.hooks.hubOffice) M.hooks.hubOffice($('#hub-office', view), ov).catch(() => {});
    $$('[data-locked]').forEach(b => b.onclick = () => toast(`مشروع «${b.dataset.locked}» قائم في المنظومة، لكنّه ليس ضمن صلاحيتك. إن احتجت العمل فيه فاطلبه من الإدارة.`));
  });

  /* ===================== اللوحة ===================== */
  const printable = M.printable = (title, body) => `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
    <title>${esc(title)}</title><style>:root{--t0:.72rem;--t1:.8rem;--t2:.88rem;--t3:1rem;--t4:1.25rem;--t5:1.6rem;--t6:2.1rem}
      body{font-family:"Segoe UI",Tahoma,Arial,sans-serif;color:#16201c;margin:24px;line-height:1.6}
      h1{font-size:19px;margin:0 0 4px;color:#352B5E} p{margin:2px 0;font-size:13px;color:#55605a}
      table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}
      th,td{border:1px solid #cfcabd;padding:6px 8px;text-align:right}
      th{background:#eef3f0;font-size:12px} td.b{width:30px;text-align:center}
      @media print{body{margin:10mm}}
    </style></head><body><h1>${esc(title)}</h1>${body}
    <p style="margin-top:18px;font-size:11px;color:#8b948e">مُرتقى · منظومة العمل التربوي</p></body></html>`;

  /* ===================== البحث الشامل ===================== */
  M.hooks.search = () => {
    let timer = null;
    modal({
      title: 'بحث شامل',
      body: `${field('اكتب اسمًا أو رمزًا', 'q', { placeholder: 'متربٍّ، فوج، حلقة، أو اسم صفحة…' })}
        <div id="sres"><p class="muted">حرفان فأكثر.</p></div>`,
      onOpen: (b) => {
        const inp = $('#f_q', b); inp.focus();
        const run = async () => {
          const q = inp.value.trim();
          if (q.length < 2) { $('#sres', b).innerHTML = '<p class="muted">حرفان فأكثر.</p>'; return; }
          let rows = [];
          try { rows = [...M.findPages(q), ...await api.get('/search?q=' + encodeURIComponent(q))]; }
          catch (e) { $('#sres', b).innerHTML = `<div class="msg err">${esc(e.message)}</div>`; return; }
          $('#sres', b).innerHTML = rows.length ? `<div class="tw"><table><tbody>
            ${rows.map((r, i) => `<tr><td><b>${esc(r.label)}</b>
                <div class="muted" style="font-size:var(--t1)">${esc(r.sub || '')}</div></td>
              <td><span class="tag mut">${esc(r.kind)}</span></td>
              <td><button class="btn-link" data-hit="${i}">فتح</button></td></tr>`).join('')}
            </tbody></table></div>` : '<p class="muted">لا نتائج.</p>';
          $$('[data-hit]', b).forEach(btn => btn.onclick = () => {
            const r = rows[Number(btn.dataset.hit)];
            document.querySelector('#modal-root').innerHTML = '';
            M.go(r.view, r.arg || null);
          });
        };
        inp.oninput = () => { clearTimeout(timer); timer = setTimeout(run, 220); };
      }
    });
  };

  M.route('dashboard', async (view) => {
    const sea = M.seasonTag(today()), from0 = sea ? sea.slice(0, 4) + '-09-01' : '';   // من الموسم الثاني تعرض اللوحة موسمها وحده، والماضي في «التقارير»
    const [r, alerts, agenda] = await Promise.all([
      api.get('/reports/overview' + (from0 ? '?from=' + from0 : '')), api.get('/alerts').catch(() => []), api.get('/agenda').catch(() => [])
    ]);
    const t = r.totals, field = M.fieldOnly();
    const canClubs = M.allowedViews().includes('clubs');
    const late = r.groups.filter(g => g.status === 'نشط' && g.members_count && !M.clubOff(g.club_id) && (!g.last_session || g.last_seen < M.daysAgo(10)))
      .sort((a, b) => String(a.last_session || '').localeCompare(String(b.last_session || ''))).slice(0, 6);

    const scopeNote = M.state.scope.all ? '' :
      `<div class="msg info" style="display:flex;gap:.5rem;align-items:center">
        <b>نطاقك:</b> ${esc(M.state.user.role_label)}${M.state.scope.clubs.length || M.state.scope.groups.length
          ? ' · ' + esc([M.state.scope.clubLevel && M.state.scope.clubs.length ? 'نادٍ واحد' : '',
              M.state.scope.groups.length ? N.group(M.state.scope.groups.length) : ''].filter(Boolean).join(' · ')) : ''}</div>`;
    view.innerHTML = head('اللوحة', 'صورة العمل التربوي في لمحة',
      `${M.allowedViews().includes('cell') ? `<button class="btn-2" data-go="cell">${icon('path')} الخليّة${M.state.cellInbox && (M.state.cellInbox.review.length + M.state.cellInbox.returned.length)
          ? ` <i class="badge">${M.state.cellInbox.review.length + M.state.cellInbox.returned.length}</i>` : ''}</button>` : ''}
       ${M.has('club_manager') ? `<button class="btn-2" data-go="club_monthly">${icon('chart')} تقرير النادي الشهري</button>` : ''}
       ${M.readOnly() ? '' : `<button id="new">${icon('plus')} تسجيل حصة</button>`}`) + scopeNote + `

      <div class="grid g4" style="margin-bottom:1rem">
        ${stat('الأفواج', t.groups, [r.clubs.length && 'في ' + (r.clubs.length === 2 ? 'ناديين' : N.club(r.clubs.length)), offNote(t.off)].filter(Boolean).join('، '))}
        ${stat('المتربّون النشطون', t.members)}
        ${stat('الحصص المسجَّلة', t.sessions, sea ? 'منذ سبتمبر' : '')}
        ${stat('نسبة الحضور', t.marks ? pct(t.presents, t.marks) + '٪' : '—', t.marks ? `${t.presents} من ${M.countAr(t.marks, 'تسجيلة واحدة', 'تسجيلتين', 'تسجيلات', 'تسجيلة')}` : '', 'gold')}
      </div>

      ${M.state.myOpen ? `<div class="msg info" style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap">
        <b>لديك ${M.state.myOpen === 1 ? 'مهمّة متابعة مفتوحة' : M.state.myOpen === 2 ? 'مهمّتا متابعة مفتوحتان' : M.state.myOpen + ' مهامّ متابعة مفتوحة'}</b>
        <button class="btn-s" style="margin-inline-start:auto" data-go="tasks">افتحها</button></div>` : ''}
      <div class="card${alerts.length ? ' alert-card' : ''}"><header><h3>يحتاجون متابعة</h3>
        <div class="sp"><span class="tag ${alerts.length ? 'bad' : 'ok'}">${alerts.length || 'لا أحد'}</span></div></header>
        ${alerts.length ? alertsTable(alerts, { limit: 8 })
          : `<p class="muted" style="margin:0">لا أحد من المتربّين غاب حصّتين متتاليتين أو نزل حضوره عن النصف في آخر حصصه. ستظهر الأسماء هنا تلقائيًّا حين يقع ذلك.</p>`}
      </div>

      <div class="card"><header><h3>المواعيد القادمة</h3></header>
        ${agenda.length ? `<div class="tw"><table><tbody>${agenda.map((a, i) => `
          <tr><td style="width:6.5rem"><b>${esc(M.dt(a.date))}</b>
            <div class="muted" style="font-size:var(--t1)">${esc(M.dayOf(a.date))}</div></td>
            <td>${esc(a.t)}<div class="muted" style="font-size:var(--t1)">${esc(a.s || '')}</div></td>
            <td><button class="btn-link" data-ag="${i}">فتح</button></td></tr>`).join('')}
          </tbody></table></div>` : empty('لا مواعيد مسجَّلة', 'حدّد يوم اللقاء لكلّ فوج لتظهر مواعيده هنا.')}
      </div>

      ${field ? '<details class="more-x"><summary>الرسوم والأرقام التفصيليّة</summary>' : ''}
      <div class="grid g2">
        <div class="card"><header><h3>اتّجاه الحضور</h3>
          <div class="sp muted">${r.trend.length ? 'آخر ' + N.sess(r.trend.length) : ''}</div></header>
          ${M.lineChart(r.trend, { label: 'نسبة الحضور عبر الحصص' })}</div>

        <div class="card"><header><h3>وِرد المحاسبة</h3>
          <div class="sp muted">${r.wardN ? r.wardN + ' تسجيلة' : ''}</div></header>
          ${r.wardN ? M.barChart(r.ward) : empty('لم يُسجَّل الوِرد بعد', 'يظهر هنا معدّل كلّ بند حين يسجّل المربّون وِرد المتربّين في الحصص.')}</div>
      </div>

      <div class="grid g2">
        <div class="card"><header><h3>خطة العوالم الثلاثة</h3></header>
          ${t.members && !r.stages.some(s => s.count) ? empty('لم تُحدَّد مراحل المتربّين بعد', 'تُختار مرحلة كلّ متربٍّ من بطاقته: ملفّه ثمّ «تعديل».') : t.members ? `<div class="grid g3">${r.stages.map(s => `
            <div style="text-align:center;padding:.5rem;border:1px solid var(--line);border-radius:var(--r-s);background:var(--surface-2)">
              <div style="font-size:var(--t5);font-weight:700;color:var(--brand)">${s.count}</div>
              <div class="muted" style="font-size:var(--t1)">${esc(s.label)}</div>
              ${bar(s.count, t.members)}</div>`).join('')}</div>`
            : empty('لا متربّين بعد', 'يظهر توزيعهم على المراحل هنا.', M.state.groups.length ? 'member' : '')}</div>

        ${field ? '' : `<div class="card"><header><h3>أفواج تأخّر تسجيل حصصها</h3></header>
          ${late.length ? `<div class="tw"><table><tbody>
            ${late.map(g => `<tr>
              <td><button class="btn-link" data-go="group" data-arg="${g.id}">${esc(g.name)}</button>
                <div class="muted" style="font-size:var(--t1)">${esc(g.club_name)}</div></td>
              <td>${g.last_session ? `<span class="muted">${esc(M.dt(g.last_session))}</span>`
                : '<span class="tag bad">لا حصص</span>'}</td>
              <td class="num">${g.marks ? pct(g.presents, g.marks) + '٪' : '—'}</td></tr>`).join('')}
            </tbody></table></div>` : r.groups.length ? '<p class="muted" style="margin:0">كلّ الأفواج سجّلت حصّة في الأيّام العشرة الأخيرة.</p>' : empty('لا أفواج بعد', 'النادي أوّلًا، ثمّ أفواجه، ثمّ متربّوها.', M.state.clubs.length ? 'group' : 'club')}</div>`}
      </div>
      ${field ? '</details>' : ''}

      ${field || (!r.clubs.length && !canClubs) ? '' : `<div class="card"><header><h3>النوادي</h3>
        ${canClubs ? '<div class="sp"><button class="btn-2 btn-s" data-go="clubs">إدارة النوادي</button></div>' : ''}</header>
        ${r.clubs.length ? `<div class="grid g3">${r.clubs.map(c => `
          <${canClubs ? 'button data-go="clubs"' : 'div'} class="tile">
            <h3>${esc(c.name)}</h3>
            <div class="meta">${esc(nz(c.commune, ''))}</div>
            <div class="nums">
              <span><b>${c.groups_count}</b> ${M.grpUnit(c.groups_count)}</span>
              <span><b>${c.members}</b> ${M.memUnit(c.members)}</span>
              <span><b>${c.marks ? pct(c.presents, c.marks) + '٪' : '—'}</b> حضور</span>
            </div></${canClubs ? 'button' : 'div'}>`).join('')}</div>`
          : empty('لا نوادي بعد', 'النادي هو الحاضن للأفواج؛ ابدأ به.', 'club')}</div>`}`;
    if ($('#new', view)) $('#new', view).onclick = () => newSession();
    $$('[data-ag]', view).forEach(b => b.onclick = () => {
      const a = agenda[Number(b.dataset.ag)];
      if (a && a.view) M.go(a.view, a.arg || null);
    });
    bindProfiles(view);
  });

  /* ===================== جاهزيّة النادي =====================
     ما يلزم قبل أن يبدأ النادي عمله على التطبيق، وما أُنجز منه؛ يُحسب ممّا سُجّل ولا يُحفظ. */
  const readiness = async (cids) => {
    const [acc, staff, members, sessions] = await Promise.all(['access', 'staff', 'members', 'sessions'].map(c => M.rowsOf(c)));
    const live = acc.filter(a => a.status !== 'suspended');
    return cids.map(cid => {
      const who = (r) => live.filter(a => a.club_id === cid && M.rolesOf(a).includes(r) && !(r === 'club_manager' && M.isDeputy(a))).map(a => a.name || 'مستخدم');
      const heads = who('club_manager'), offs = who('club_followup');
      const club = [{ t: 'رئيس النادي', ok: heads.length > 0, s: heads.join('، ') || 'لم يُسنَد بعد', go: 'access' },
        { t: 'متابع النادي', ok: offs.length > 0, s: offs.join('، ') || 'لم يُسنَد بعد', go: 'access' }];
      const gs = M.state.groups.filter(g => g.club_id === cid && g.status !== 'متوقف').map(g => {
        const mentors = live.filter(a => M.rolesOf(a).includes('mentor') && (a.group_ids || []).includes(g.id)).map(a => a.name || 'مستخدم');
        const card = staff.find(x => x.group_id === g.id), n = members.filter(m => m.group_id === g.id && m.status === 'نشط').length;
        const ses = sessions.filter(x => x.group_id === g.id).length;
        return { id: g.id, name: g.name, items: [
          { t: 'المربّي', ok: mentors.length > 0, s: mentors.join('، ') || (card ? `${card.name}: بلا حساب بعد` : 'لم يُسجَّل بعد'), tab: 'staff' },
          { t: 'يوم اللقاء', ok: M.dayIdx(g.meeting_day) !== undefined, s: g.meeting_day ? M.fixDay(g.meeting_day) + (M.dayIdx(g.meeting_day) === undefined ? ': اختر يومًا واحدًا' : g.meeting_time ? ' · ' + g.meeting_time : '') : 'لم يُحدَّد' },
          { t: 'المتربّون', ok: n > 0, s: n ? N.member(n) : 'لم يُضَف أحد', tab: 'members' },
          { t: 'أوّل حصّة', ok: ses > 0, s: ses ? N.sess(ses) : 'لم تُسجَّل', tab: 'sessions' }] };
      });
      const all = [...club, { ok: gs.length > 0 }, ...gs.flatMap(g => g.items)], done = all.filter(x => x.ok).length;
      return { cid, club, groups: gs, done, of: all.length, left: all.length - done, pct: pct(done, all.length) };
    });
  };
  M.readiness = readiness;
  M.route('ready', async (view, cid) => {
    const mine = M.state.clubs.filter(c => M.okClubLead(c.id));
    const c = mine.find(x => x.id === cid) || (mine.length === 1 ? mine[0] : null);
    if (!c) { view.innerHTML = head('جاهزيّة النادي', 'اختر النادي') + `<div class="card"><div class="chips">${mine.map(x => `<button class="chip" data-go="ready" data-arg="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>${mine.length ? '' : empty('لا نادي في نطاقك', '', 'club')}</div>`; return; }
    const [r] = await readiness([c.id]);
    const line = (x, btn) => `<li class="${x.ok ? 'ok' : 'no'}">${icon(x.ok ? 'check' : 'flag')}<span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.ok ? '' : btn}</li>`;
    const canG = (id) => M.canManageGroup(id) || M.canEditMeeting(id);
    view.innerHTML = head('جاهزيّة ' + c.name, r.left ? `اكتمل ${r.done} من ${r.of}` : 'النادي جاهز للعمل', `${M.allowedViews().includes('clubs') ? `<button class="btn-2" data-go="clubs">${icon('back')} النوادي</button>` : ''}`) + `
      <div class="card">${bar(r.done, r.of)}<p class="muted" style="margin:.6rem 0 0">${r.left ? 'ما بقي مؤشَّر بعلامة، وبجانبه الزرّ الذي يوصلك إلى موضعه.' : 'كلّ ما يلزم للبدء مكتمل: الأشخاص والمواعيد والمتربّون وأوّل حصّة.'}</p></div>
      <div class="card"><header><h3>إدارة النادي</h3></header><ul class="rdy">${r.club.map(x => line(x, M.state.admin ? '<button class="btn-link" data-go="access">أسنِد</button>' : '<small class="muted">تضبطه الإدارة</small>')).join('')}</ul></div>
      ${r.groups.length ? [...r.groups].sort((a, b) => a.items.every(x => x.ok) - b.items.every(x => x.ok)).map(g => { const left = g.items.filter(x => !x.ok).length;
        // المكتمل مطويّ، فلا يزاحم ما بقي
        return `<details class="card rdy-g" ${left ? 'open' : ''}><summary><b>${esc(g.name)}</b> <span class="tag ${left ? 'warn' : 'ok'}">${left ? 'بقي ' + left : 'جاهز'}</span></summary>
        <ul class="rdy">${g.items.map(x => line(x, canG(g.id) ? `<button class="btn-link" data-rdy="${esc(g.id)}" data-tab2="${x.tab || ''}">${x.tab ? 'أكمل' : 'حدّد اليوم'}</button>` : '')).join('')}</ul></details>`; }).join('')
        : `<div class="card">${empty('لا أفواج في النادي بعد', 'أضف أوّل فوج، ثمّ حدّد موعده ومربّيه ومتربّيه.', 'group')}</div>`}`;
    $$('[data-rdy]', view).forEach(b => b.onclick = async () => {
      if (b.dataset.tab2) { sessionStorage.setItem('gtab', b.dataset.tab2); return M.go('group', b.dataset.rdy); }
      const g = M.state.groups.find(x => x.id === b.dataset.rdy);
      modal({ title: 'موعد لقاء ' + g.name, body: `<div class="row">${select('يوم اللقاء', 'meeting_day', M.dayOptions(g.meeting_day), M.fixDay(g.meeting_day))}${M.timeField('التوقيت', 'meeting_time', g.meeting_time)}</div>` + field('المكان', 'place', { value: g.place }),
        actions: [{ label: 'حفظ', run: async (x) => { await api.put('/groups/' + g.id, { ...g, ...vals(x) }); await M.loadRefs(); M.render(); toast('حُفظ'); } }] });
    });
  });

  /* ===================== النوادي ===================== */
  M.route('clubs', async (view) => {
    const clubs = await api.get('/clubs');
    view.innerHTML = head('النوادي', clubs.length ? N.club(clubs.length) : '',
      M.canEditClubs() ? `<button id="add">${icon('plus')} إضافة نادٍ</button>` : '') +
      (clubs.length ? `<div class="grid g3">${clubs.map(c => `
        <div class="card" style="margin:0">
          <header><h3>${esc(c.name)}${M.clubOff(c.id) ? ' <span class="tag bad">متوقّف</span>' : ''}</h3>${M.canEditClubs() ? `<div class="sp">
            <button class="btn-link" data-ed="${c.id}">تعديل</button>
            ${M.state.admin ? `<button class="btn-link" data-stop="${c.id}">${M.clubOff(c.id) ? 'إعادة' : 'إيقاف'}</button>
            <button class="btn-link bad" data-del="${c.id}">حذف</button>` : ''}</div>` : ''}</header>
          ${c.commune ? `<div class="muted" style="margin-top:-.4rem">${esc(c.commune)}</div>` : ''}
          <div class="nums" style="display:flex;gap:1.2rem;margin:.5rem 0">
            <span class="muted"><b style="display:block;font-size:var(--t4);color:var(--ink)">${c.groups_count}</b>فوج${c.groups_off ? ` (${offNote(c.groups_off)})` : ''}</span>
            <span class="muted"><b style="display:block;font-size:var(--t4);color:var(--ink)">${c.members_count}</b>${M.memUnit(c.members_count)}</span>
            <span class="muted"><b style="display:block;font-size:var(--t4);color:var(--ink)">${c.sessions_count}</b>حصة</span>
          </div>
          <div class="muted" style="font-size:var(--t1);margin-bottom:.2rem">الحضور: ${c.marks ? pct(c.presents, c.marks) + '٪' : '—'}</div>
          ${bar(c.presents, c.marks)}
          ${c.notes ? `<p class="muted" style="margin:.6rem 0 0">${esc(c.notes)}</p>` : ''}
          <button class="btn-link" style="margin-top:.5rem" data-go="club_monthly" data-arg="${esc(c.id)}">${icon('chart')} التقرير الشهري</button>
          ${M.clubOff(c.id) ? '' : `<button class="btn-link" style="margin-top:.5rem" data-go="ready" data-arg="${esc(c.id)}">${icon('check')} الجاهزيّة <span data-rc="${esc(c.id)}"></span></button>`}
        </div>`).join('')}</div>`
        : empty('لا نوادي بعد', 'أضف أوّل نادٍ لتبدأ بناء الهيكل.'));

    if (M.allowedViews().includes('ready')) readiness(clubs.filter(c => !M.clubOff(c.id)).map(c => c.id)).then(l => l.forEach(r => { const x = $(`[data-rc="${r.cid}"]`, view); if (x) x.innerHTML = `<span class="tag ${r.left ? 'warn' : 'ok'}">${r.left ? r.pct + '٪' : 'مكتملة'}</span>`; })).catch(() => {});
    const form = (c = {}) => field('اسم النادي', 'name', { value: c.name, required: true }) +
      field('البلدية', 'commune', { value: c.commune }) + area('ملاحظات', 'notes', c.notes || '');
    if ($('#add')) $('#add').onclick = () => modal({ title: 'إضافة نادٍ', body: form(),
      actions: [{ label: 'حفظ', run: async (b) => { await api.post('/clubs', vals(b)); await M.loadRefs(); M.render(); toast('أُضيف النادي'); } }] });
    $$('[data-ed]').forEach(btn => btn.onclick = () => {
      const c = clubs.find(x => x.id === btn.dataset.ed);
      modal({ title: 'تعديل نادٍ', body: form(c),
        actions: [{ label: 'حفظ', run: async (b) => { await api.put('/clubs/' + c.id, vals(b)); await M.loadRefs(); M.render(); toast('حُفظ'); } }] });
    });
    $$('[data-del]').forEach(btn => btn.onclick = async () => {
      const c = clubs.find(x => x.id === btn.dataset.del), u = await api.get(`/clubs/${c.id}/usage`).catch(e => { toast(e.message, 'err'); });
      if (!u) return;
      const line = (t, n) => `<tr><td>${esc(t)}</td><td><b>${n}</b></td></tr>`;
      const list = (u.groups ? line('الأفواج', u.groups) : '') + (u.people.length ? line('أصحاب الصلاحيات', u.people.length) : '') + u.records.map(r => line(r.t, r.n)).join('');
      if (u.blocked) return modal({ title: 'لا يُحذف: ' + c.name,
        body: `<p style="margin-top:0">في هذا النادي ما يضيع بالحذف ولا يُسترجع من التطبيق:</p><div class="tw"><table><tbody>${list}</tbody></table></div>
          ${u.people.length ? `<p class="muted" style="font-size:var(--t2)">أصحاب الصلاحيات: ${esc(u.people.slice(0, 6).join('، '))}${u.people.length > 6 ? '…' : ''}</p>` : ''}
          <p style="margin-bottom:0">${M.clubOff(c.id) ? 'النادي متوقّف، وسجلّاته محفوظة؛ فلا حاجة إلى حذفه.' : 'إن توقّف عمله فأوقفه: تبقى سجلّاته، ولا يُطلب منه شيء، وتعيده متى شئت.'}</p>`,
        actions: M.clubOff(c.id) ? [] : [{ label: 'إيقاف النادي', run: () => stopClub(c, true) }] });
      modal({ title: 'حذف نادٍ: ' + c.name,
        body: `<p style="margin-top:0">لا أشخاص في هذا النادي ولا سجلّات.${u.groups ? ` ويُحذف معه ${N.group(u.groups)}.` : ''} الحذف نهائيّ.</p>` + field(`للتأكيد اكتب اسم النادي: ${c.name}`, 'sure'),
        actions: [{ label: 'حذف نهائيًّا', cls: 'btn-danger', run: async (b) => {
          if (vals(b).sure.trim() !== c.name.trim()) throw new Error('الاسم المكتوب لا يطابق اسم النادي');
          await api.del('/clubs/' + c.id); await M.loadRefs(); M.render(); toast('حُذف النادي');
        } }] });
    });
    const stopClub = async (c, off) => { await api.post(`/clubs/${c.id}/status`, { off }); await M.loadRefs(); M.render(); toast(off ? 'أُوقف النادي' : 'عاد النادي إلى العمل'); };
    $$('[data-stop]').forEach(btn => btn.onclick = async () => {
      const c = clubs.find(x => x.id === btn.dataset.stop), off = !M.clubOff(c.id);
      if (off && !(await M.confirmBox(`إيقاف «${c.name}»؟ تبقى سجلّاته كلّها، ولا يُطلب منه تسجيل ولا تقرير، ولا يُعرض عند الإسناد. ولا يمنع ذلك أهله من الدخول: من ترك العمل فأوقفه من «الصلاحيات».`, { yes: 'إيقاف' }))) return;
      try { await stopClub(c, off); } catch (e) { toast(e.message, 'err'); }
    });
  });

  /* ===================== الأفواج ===================== */
  // «وفوج متوقّف» بجانب عدد العاملة، فلا يُظنّ أنّه ضاع
  function offNote(n) { return !n ? '' : n === 1 ? 'وفوج متوقّف' : n === 2 ? 'وفوجان متوقّفان' : `و${N.group(n)} متوقّفة`; }

  M.route('groups', async (view) => {
    const groups = await api.get('/groups');
    const lvs = ['بنيان', 'رواسي', 'رسوخ'].filter(x => groups.some(g => g.level === x));
    let lv = sessionStorage.getItem('g_lv') || ''; if (lvs.length < 2 || !lvs.includes(lv)) lv = '';   // مستوى واحد: لا شيء يُصفّى
    // كلّ نادٍ وأفواجه: لا تختلط أفواج النوادي في قائمة واحدة
    const clubsHere = M.state.clubs.filter(c => groups.some(g => g.club_id === c.id));
    if (groups.some(g => !clubsHere.some(c => c.id === g.club_id))) clubsHere.push({ id: '', name: 'بلا نادٍ' });
    let cl = sessionStorage.getItem('g_club') || '';
    if (cl && !clubsHere.some(c => c.id === cl)) cl = '';
    const shown = groups.filter(g => (!lv || g.level === lv) && (!cl || (g.club_id || '') === cl));
    const sections = clubsHere.filter(c => !cl || c.id === cl)
      .map(c => ({ c, gs: shown.filter(g => (clubsHere.some(x => x.id === g.club_id) ? g.club_id : '') === c.id) })).filter(x => x.gs.length);
    // أفواج كثيرة في نوادٍ كثيرة: أسماء النوادي وحدها، ويُفتح منها ما يُراد
    const many = sections.length > 3 && shown.length > 20, tag = many ? 'details' : 'section';
    let opened = []; try { opened = JSON.parse(sessionStorage.getItem('g_open') || '[]'); } catch { /* لا شيء */ }
    view.innerHTML = head('الأفواج التربوية', groups.length ? `${N.group(groups.filter(g => g.status !== 'متوقف').length)}${groups.some(g => g.status === 'متوقف') ? ` (${offNote(groups.filter(g => g.status === 'متوقف').length)})` : ''} في ${clubsHere.length === 2 ? 'ناديين' : N.club(clubsHere.length)}` : '',
      (M.canAddGroup() ? `<button id="add">${icon('plus')} إضافة فوج</button>` : '') + (M.bulk?.on() && M.canAddGroup() ? `<button class="btn-2" id="bulk">${icon('clip')} إدخال جماعيّ</button>` : '')) + `
      ${clubsHere.length > 1 ? `<div class="chips" style="margin-bottom:.5rem" aria-label="النادي">
        <button class="chip ${cl ? '' : 'on'}" data-cl="">كلّ النوادي</button>
        ${clubsHere.map(c => `<button class="chip ${cl === c.id ? 'on' : ''}" data-cl="${esc(c.id)}">${esc(c.name)}</button>`).join('')}
      </div>` : ''}
      ${lvs.length > 1 ? `<div class="chips" style="margin-bottom:.9rem">
        <button class="chip ${lv ? '' : 'on'}" data-lv="">كلّ المستويات</button>
        ${lvs.map(x => `<button class="chip ${lv === x ? 'on' : ''}" data-lv="${x}">${x}</button>`).join('')}
      </div>` : ''}
      ${sections.length ? sections.map(({ c, gs }) => `<${tag} class="club-sec" ${many ? `data-cs="${esc(c.id)}" ${opened.includes(c.id) ? 'open' : ''}` : ''}>
        <${many ? 'summary' : 'h3'} class="club-h">${esc(c.name)} <span class="muted">· ${N.group(gs.length)}</span></${many ? 'summary' : 'h3'}>
        <div class="grid g3">${gs.map(g => `
        <button class="tile" data-go="group" data-arg="${g.id}">
          <h3>${esc(g.name)} ${g.status === 'متوقف' ? '<span class="tag bad">متوقف</span>' : ''}</h3>
          <div class="meta">
            ${g.level ? `<span class="tag">${esc(g.level)}</span>` : ""}
            <span>${esc(g.club_name)}</span>
            ${g.meeting_day ? `<span>${esc(g.meeting_day)} ${esc(nz(g.meeting_time, ''))}</span>` : ''}
          </div>
          <div class="nums">
            <span><b>${g.members_count}</b> ${M.memUnit(g.members_count)}</span>
            <span><b>${g.sessions_count}</b> حصة</span>
            <span><b>${g.marks ? pct(g.presents, g.marks) + '٪' : '—'}</b> حضور</span>
          </div>
          ${g.staff.length ? `<div class="muted" style="font-size:var(--t1);margin-top:.45rem">${esc(g.staff.map(s => s.name).join(' • '))}</div>` : ''}
        </button>`).join('')}</div></${tag}>`).join('')
        : M.state.groups.length ? empty('لا أفواج في هذا التصنيف', 'اختر ناديًا أو مستوى آخر.') : empty('لا أفواج بعد', M.state.clubs.length ? 'الفوج التربوي حجر الزاوية؛ ابدأ به.' : 'النادي أوّلًا، ثمّ أفواجه.', M.state.clubs.length ? 'group' : 'club')}`;

    $$('[data-cs]', view).forEach(d => d.addEventListener('toggle', () => sessionStorage.setItem('g_open', JSON.stringify($$('[data-cs]', view).filter(x => x.open).map(x => x.dataset.cs)))));
    $$('[data-lv]').forEach(b => b.onclick = () => { sessionStorage.setItem('g_lv', b.dataset.lv); M.render(); });
    $$('[data-cl]').forEach(b => b.onclick = () => { sessionStorage.setItem('g_club', b.dataset.cl); M.render(); });
    if ($('#bulk')) $('#bulk').onclick = () => M.bulk.open('groups');
    if ($('#add')) $('#add').onclick = () => {
      if (!M.liveClubs().some(c => M.canAddGroup(c.id))) return M.needFirst('club', 'الفوج في نادٍ.');
      modal({ title: 'إضافة فوج تربوي', body: groupForm(),
        actions: [{ label: 'حفظ', run: async (b) => { await api.post('/groups', vals(b)); await M.loadRefs(); M.render(); toast('أُضيف الفوج'); } }] });
    };
  });

  // لا يُعرض في القائمة إلا ما يحقّ للمستخدم فتح فوج فيه؛ والمربّي يرى ناديه وحده فلا ينقل فوجه
  const clubChoices = (g) => {
    const mine = (!g.club_id || M.canAddGroup(g.club_id)) ? M.liveClubs(g.club_id).filter(c => M.canAddGroup(c.id)) : [];
    const cur = M.state.clubs.find(c => c.id === g.club_id);
    if (cur && !mine.includes(cur)) mine.unshift(cur);
    return mine.map(c => ({ v: c.id, t: c.name }));
  };
  const groupForm = (g = {}) =>
    field('اسم الفوج', 'name', { value: g.name, required: true }) +
    select('النادي', 'club_id', clubChoices(g), g.club_id) +
    `<div class="row">${select('المستوى', 'level', ['بنيان', 'رواسي', 'رسوخ'], g.level || 'رواسي')}
     ${select('الجنس', 'gender', ['ذكور', 'إناث'], g.gender || 'ذكور')}</div>
     <div class="row">${select('يوم اللقاء', 'meeting_day', M.dayOptions(g.meeting_day), M.fixDay(g.meeting_day))}
     ${M.timeField('التوقيت', 'meeting_time', g.meeting_time)}</div>` + M.more(
    field('المكان', 'place', { value: g.place }) +
    (g.id ? select('الحالة', 'status', ['نشط', 'متوقف'], g.status) : '') +
    area('ملاحظات', 'notes', g.notes || ''), !!g.id);

  /* حذف ما أُدخل خطأً: الفارغ يُحذف، وما عليه سجلّات يُوقف أو تُغيَّر حالته، فلا يضيع عمل قائم */
  const usageTable = (rows) => `<div class="tw"><table><tbody>${rows.map(r => `<tr><td>${esc(r.t)}</td><td><b>${r.n}</b></td></tr>`).join('')}</tbody></table></div>`;
  const dropGroupAsk = async (g) => {
    const u = await api.get(`/groups/${g.id}/usage`);
    if (u.blocked) return modal({ title: 'لا يُحذف: ' + g.name,
      body: `<p style="margin-top:0">في هذا الفوج ما يضيع بالحذف ولا يُسترجع من التطبيق:</p>${usageTable([...(u.people.length ? [{ t: 'أصحاب الصلاحيات: ' + u.people.slice(0, 6).join('، '), n: u.people.length }] : []), ...u.records])}
        <p style="margin-bottom:0">${g.status === 'متوقف' ? 'الفوج متوقّف، وسجلّاته محفوظة؛ فلا حاجة إلى حذفه.' : 'إن توقّف عمله فاجعله «متوقفًا»: تبقى سجلّاته، ولا تُطلب حصصه، وتعيده متى شئت. وإن أُضيف المتربّون إليه خطأً فانقلهم أو احذفهم أوّلًا.'}</p>`,
      actions: g.status === 'متوقف' ? [] : [{ label: 'إيقاف الفوج', run: async () => {
        await api.put('/groups/' + g.id, { ...g, status: 'متوقف' }); await M.loadRefs(); M.render(); toast('أُوقف الفوج'); } }] });
    modal({ title: 'حذف الفوج: ' + g.name,
      body: `<p style="margin-top:0">لا متربّين في هذا الفوج ولا حصص.${u.staff ? ' وتُحذف معه بطاقات طاقمه.' : ''} الحذف نهائيّ.</p>` + field(`للتأكيد اكتب اسم الفوج: ${g.name}`, 'sure'),
      actions: [{ label: 'حذف نهائيًّا', cls: 'btn-danger', run: async (b) => {
        if (M.normAr(vals(b).sure) !== M.normAr(g.name)) throw new Error('الاسم المكتوب لا يطابق اسم الفوج');
        await api.del('/groups/' + g.id); await M.loadRefs(); toast('حُذف الفوج'); M.go('groups', null, true);
      } }] });
  };
  const dropMemberAsk = async (m) => {
    const u = await api.get(`/members/${m.id}/usage`);
    const setSt = (st) => ({ label: st === 'منقطع' ? 'اجعله منقطعًا' : 'اجعله منتقلًا', cls: st === 'منقطع' ? '' : 'btn-2', run: async () => {
      await api.put('/members/' + m.id, { ...m, status: st }); M.render(); toast('حُفظ'); } });
    if (u.blocked) return modal({ title: 'لا يُحذف: ' + m.full_name,
      body: `<p style="margin-top:0">له سجلّات قائمة تضيع بحذفه:</p>${usageTable(u.records)}
        <p style="margin-bottom:0">${m.status === 'نشط' ? 'إن ترك الفوج فغيّر حالته: يخرج من كشف الحضور والأعداد، وتبقى سجلّاته.' : `حالته «${esc(m.status)}»، فهو خارج كشف الحضور والأعداد، وسجلّاته محفوظة.`}</p>`,
      actions: m.status === 'نشط' ? [setSt('منقطع'), setSt('منتقل')] : [] });
    modal({ title: 'حذف المتربّي: ' + m.full_name,
      body: '<p style="margin:0">لم يُسجَّل له حضور ولا متابعة، فلا يضيع بحذفه إلّا بطاقته.</p>',
      actions: [{ label: 'حذف', cls: 'btn-danger', run: async () => { await M.removeDoc('members', m.id, () => api.del('/members/' + m.id), 'حُذف المتربّي'); M.render(); } }] });
  };

  /* من اقترحهم مساعد المربّي: يوافق عليهم المربّي أو رئيس النادي أو نائبه */
  const joinList = (l) => !l.length ? '' : `<section class="jn"><h3>${l.some(x => x.may && !x.no) ? 'ينتظرون موافقتك' : 'اقترحتَهم للفوج'} <span class="muted">(${l.length})</span></h3>${l.map(x => `<div class="jn-i"><div><b>${esc(x.full_name)}</b><small>${esc([x.guardian_phone && 'هاتف الوليّ ' + x.guardian_phone, x.school_level, x.mine ? 'أرسلتَه ' + M.dt(x.at) : `اقترحه ${nz(x.by, 'المساعد')} · ${M.dt(x.at)}`].filter(Boolean).join(' · '))}</small>${x.no ? `<small class="jn-no">لم يُقبل${x.no.note ? ': ' + esc(x.no.note) : ''} · ${esc(x.no.by || '')}</small>` : ''}</div>
      <div class="jn-a">${x.may && !x.no ? `<button type="button" class="btn-s" data-jok="${esc(x.id)}">موافقة</button><button type="button" class="btn-2 btn-s" data-jno="${esc(x.id)}">رفض</button>` : x.no ? `<button type="button" class="btn-2 btn-s" data-jdel="${esc(x.id)}">حسنًا</button>` : `<span class="tag warn">ينتظر الموافقة</span><button type="button" class="btn-link" data-jdel="${esc(x.id)}">سحب</button>`}</div></div>`).join('')}</section>`;
  const wireJoins = (view, l) => {
    const act = (b, f) => async () => { b.disabled = true; try { await f(); } catch (e) { toast(e.message, 'err'); } b.disabled = false; };
    $$('[data-jok]', view).forEach(b => b.onclick = act(b, async () => { const x = l.find(y => y.id === b.dataset.jok), u = `/joins/${x.id}/ok`;
      if (await sameAsk(() => api.post(u, {}), () => api.post(u, { same_ok: 1 }))) return; M.render(); toast(`صار ${x.full_name} في الفوج`); }));
    $$('[data-jno]', view).forEach(b => b.onclick = () => { const x = l.find(y => y.id === b.dataset.jno);
      modal({ title: 'رفض: ' + x.full_name, body: field('السبب (اختياريّ، يراه المساعد)', 'note', { placeholder: 'مثال: هو في فوج آخر' }), actions: [{ label: 'رفض', cls: 'btn-danger', run: async (m) => { await api.post(`/joins/${x.id}/no`, vals(m)); M.render(); toast('سُجّل، ويراه المساعد'); } }] }); });
    $$('[data-jdel]', view).forEach(b => b.onclick = act(b, async () => { await api.del('/joins/' + b.dataset.jdel); M.render(); }));
  };

  /* ===================== صفحة الفوج ===================== */
  M.route('group', async (view, id) => {
    if (!id) return M.go('groups');
    const [d, galerts] = await Promise.all([api.get('/groups/' + id), api.get('/alerts?group_id=' + encodeURIComponent(id)).catch(() => [])]);
    const g = d.group;
    const gsk = (await api.get('/skips').catch(() => [])).filter(x => x.group_id === id), gd = M.groupDue({ ...d.group, id }, d.sessions, gsk), live = await api.get('/living').catch(() => []);
    const tab = sessionStorage.getItem('gtab') || 'members', offer = M.canOfferMember(g.id), aide = M.canAddAide(g.id);
    const joins = (await api.get('/joins').catch(() => [])).filter(x => x.group_id === id && (x.no ? x.mine : x.may || x.mine));
    const active = d.members.filter(m => m.status === 'نشط');
    const months = [...new Set(d.sessions.map(s => s.month_label).filter(Boolean))];

    const panes = {
      members: () => active.length || d.members.length ? `<div class="tw"><table class="lite"><thead><tr>
          <th>المتربّي</th><th>الرمز</th><th>المرحلة</th><th>التكليف</th><th>الهاتف</th><th>الحالة</th><th></th>
        </tr></thead><tbody>${d.members.map(m => `<tr>
          <td class="l1"><b>${esc(m.full_name)}</b></td>
          <td class="muted lx" style="font-family:monospace;font-size:var(--t1)">${esc(m.code)}</td>
          <td class="muted l2">${esc(m.world_stage)}</td>
          <td class="muted l2">${esc(nz(m.assignment, ''))}</td>
          <td class="muted lx">${esc(nz(m.phone, ''))}</td>
          <td class="${m.status === 'نشط' ? 'lx' : 'l1'}">${m.status === 'نشط' ? '<span class="tag ok">نشط</span>' : `<span class="tag mut">${esc(m.status)}</span>`}</td>
          <td class="le"><button class="btn-link" data-view="${m.id}">الملفّ</button></td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty"><b>لا متربّين في هذا الفوج</b>${offer || M.canAddMember(g.id) ? `<p><button id="add-first">${icon('plus')} ${offer ? 'اقتراح متربٍّ' : 'إضافة متربٍّ'}</button>${!offer && M.bulk?.on() ? ` <button class="btn-2" id="bulk-first">${icon('clip')} إدخال جماعيّ</button>` : ''}</p>` : 'يضيفهم مربّي الفوج أو رئيس النادي.'}</div>`,

      sessions: () => (M.readOnly() || M.groupOff(g) ? '' : `<p style="margin:0 0 .7rem"><button class="btn-2 btn-s" id="no-sess">حصّة لم تنعقد</button></p>`) + (d.sessions.length ? `<div class="tw"><table class="lite"><thead><tr>
          <th>التاريخ</th><th>اليوم</th><th class="num">الحصة</th><th>المادّتان</th><th class="num">الحضور</th><th></th>
        </tr></thead><tbody>${d.sessions.map(s => {
          const v = Object.values(s.rows || {});
          const pr = v.filter(r => r.state === 'حاضر' || r.state === 'متأخر').length;
          return `<tr><td class="l1"><b>${esc(M.dt(s.date))}</b><small class="hj">${esc(M.hijri(s.date))}</small></td><td class="muted l1">${esc(M.dayOf(s.date))}</td>
            <td class="num lx">${nz(s.session_no, '—')}</td>
            <td class="muted l2 cut">${esc(nz(s.material_1, ''))}${s.material_2 ? ' • ' + esc(s.material_2) : ''}</td>
            <td class="num le">${v.length ? `${pr}/${v.length}` : '—'}</td>
            <td class="la"><button class="btn-link" data-go="session" data-arg="${s.id}">فتح</button></td></tr>`;
        }).join('')}</tbody></table></div>${gsk.length ? `<h4 style="margin:1rem 0 .4rem">لم تنعقد (${gsk.length})</h4>${skipList(gsk, null, () => !M.readOnly())}` : ''}` : empty('لا حصص مسجَّلة', 'سجّل أوّل حصة لهذا الفوج.') + (gsk.length ? `<h4 style="margin:1rem 0 .4rem">لم تنعقد (${gsk.length})</h4>${skipList(gsk, null, () => !M.readOnly())}` : '')),

      month: () => months.length ? months.map(mo => {
        const ss = d.sessions.filter(s => s.month_label === mo);
        return `<div style="margin-bottom:1rem"><h4 style="margin:0 0 .4rem">${esc(mo)}</h4>
          <div class="month">${Array.from({ length: Math.max(M.monthSize(g, mo), M.isRamL(mo) ? Math.max(0, ...ss.map(x => +x.session_no || 0)) : 0) }, (_, i) => i + 1).map(no => {
            const s = ss.find(x => Number(x.session_no) === no), k = M.sessionKind(no);
            const lbl = k === 'tarbawi' ? `الحصة ${no}` : `${no} · ${M.SESSION_KIND_T[k]}`;
            const sub = s ? (k === 'takmili' ? nz(s.activity || s.act_type, '—') : k === 'athar' ? 'المراجعة وقياس الأثر' : nz(s.material_1, '—')) : '';
            return s ? `<div class="slot done${k === 'tarbawi' ? '' : ' x'}" data-go="session" data-arg="${s.id}">
                <b>${esc(lbl)}</b>${esc(M.dt(s.date))}<div style="font-size:var(--t1)">${esc(sub)}</div></div>`
              : `<div class="slot${k === 'tarbawi' ? '' : ' x'}"><b style="color:var(--ink-3)">${esc(lbl)}</b>لم تُسجَّل</div>`;
          }).join('')}</div></div>`;
      }).join('') : empty('لم تُسمَّ الشهور بعد', 'اكتب «الشهر التربوي» في الحصة ليُبنى هذا الجدول (ستّ حصص للشهر: أربعٌ تربويّة، وقياس الأثر، والنشاط التكميلي؛ ولرمضان حصّتان أو ثلاث).'),

      coverage: () => `<p class="muted" style="margin-top:0">كم مرّة طُرق كلّ محور في حصص هذا الفوج، ليتبيّن المطروق والمهمَل.</p>
        <div class="grid g2">${d.coverage.map(c => `
          <div style="display:grid;grid-template-columns:1fr auto;gap:.5rem;align-items:center;
            padding:.3rem .5rem;border-radius:var(--r-xs);${c.count ? '' : 'opacity:.55'}">
            <span style="font-size:var(--t2)">${esc(c.name)}</span>
            <span class="tag ${c.count ? 'ok' : 'mut'}">${c.count ? c.count + ' مرّة' : 'لم يُطرق'}</span>
          </div>`).join('')}</div>`,

      staff: () => `${d.staff.length ? `<div class="tw" style="margin-bottom:.9rem"><table class="stf"><tbody>
          ${d.staff.map(s => `<tr><td><b>${esc(s.name)}</b></td>
            <td><span class="tag">${esc(s.role)}</span> ${s.account_id ? '<span class="tag ok">له حساب</span>'
              : M.state.admin && window.MurtaqaCloud?.seatLink ? `<button class="btn-link" data-seat="${s.id}">رابط دعوته</button>` : '<span class="tag mut">بلا حساب</span>'}</td>
            <td class="muted">${esc(nz(s.phone, ''))}${s.email ? `<div dir="ltr" style="font-size:var(--t1);text-align:right">${esc(s.email)}</div>${s.account_id ? '' : s.invited === s.email ? '<div style="font-size:var(--t1)"><span class="tag gold">يُربط عند دخوله بهذا البريد</span></div>' : `<div style="font-size:var(--t1)"><span class="tag mut">البريد مسجَّل${M.state.admin && window.MurtaqaCloud?.seatInvite ? ': افتح «تعديل» واحفظ لتفعيله' : ''}</span></div>`}` : ''}</td>
            <td style="white-space:nowrap">${M.canStaff(s) ? `<button class="btn-link" data-edstaff="${s.id}">تعديل</button> <button class="btn-link bad" data-rmstaff="${s.id}">إزالة</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div>` : empty('لم يُسجَّل مربٍّ لهذا الفوج', 'مساعد المربّي يُسجَّل عند وجوده، ولا يلزم.')}
        ${M.canManageGroup(g.id) || aide ? `<button class="btn-2 btn-s" id="add-staff">${icon('plus')} ${aide ? 'إضافة مساعد' : 'إضافة مربٍّ'}</button>` : ''}`
    };

    view.innerHTML = head(g.name, dots(g.club_name, g.level, g.gender, g.meeting_day && `${g.meeting_day} ${g.meeting_time || ''}`),
      `<button class="btn-2" data-go="groups">${icon('back')} الأفواج</button>
       <button class="btn-2" data-go="monthly" data-arg="${esc(g.id)}">${icon('chart')} التقرير الشهري</button>
       <button class="btn-2" id="cards">بطاقات المتربّين</button>
       ${M.canManageGroup(g.id) ? `<button class="btn-2" id="edit-group">تعديل الفوج</button>`
         : M.canEditMeeting(g.id) ? `<button class="btn-2" id="edit-meet">موعد اللقاء ومكانه</button>` : ''}
       ${M.readOnly() || M.groupOff(g) ? '' : `<button id="new-session">${icon('plus')} تسجيل حصة</button>`}
       ${M.state.admin && M.state.writable ? '<button class="btn-link bad" id="drop-group">حذف الفوج</button>' : ''}`) + `
      ${gd.miss && gd.back && d.sessions.length && !M.readOnly() && !M.groupOff(g) ? `<div class="msg info due-m"><span>لم تُسجَّل حصّة <b>${esc(M.dayOf(gd.date))} ${esc(M.dt(gd.date))}</b>.</span><button class="btn-link" data-dreg>سجّلها</button><button class="btn-link" data-dskip>لم تنعقد</button></div>` : ''}

      ${joinList(joins)}
      <div class="grid g4" style="margin-bottom:1rem">
        ${stat('المتربّون النشطون', d.stats.members)}
        ${stat('الحصص', d.sessions.length)}
        ${stat('نسبة الحضور', d.stats.marks ? pct(d.stats.presents, d.stats.marks) + '٪' : '—', '', 'gold')}
        ${stat('آخر حصة', M.dt(d.sessions[0]?.date) || '—')}
      </div>
      ${M.groupOff(g) ? '' : M.ramadan.line(g, live)}

      ${galerts.length ? `<div class="card alert-card"><header><h3>يحتاجون متابعة في هذا الفوج</h3>
        <div class="sp"><span class="tag bad">${galerts.length}</span></div></header>
        ${alertsTable(galerts, { showGroup: false })}</div>` : ''}
      <div id="mb-box"></div>
      <div class="card">
        <div class="tabs2">
          ${[['members', 'المتربّون'], ['sessions', 'الحصص'], ['month', 'الشهر التربوي'],
             ['coverage', 'المحاور المطروقة'], ['staff', 'الطاقم']]
            .map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}
        </div>
        ${!(offer || M.canAddMember(g.id)) || tab !== 'members' || !d.members.length ? '' : `<p style="margin:0 0 .7rem"><button class="btn-2 btn-s" id="add-member">${icon('plus')} ${offer ? 'اقتراح متربٍّ' : 'إضافة متربٍّ'}</button></p>`}
        <div id="pane">${(panes[tab] || panes.members)()}</div>
      </div>`;

    bindUnskip(view);
    if ($('#no-sess')) $('#no-sess').onclick = () => M.skipAsk({ id: g.id, date: !gd.rec && !gd.off && gd.date || undefined });
    if ($('[data-dskip]', view)) { $('[data-dskip]', view).onclick = () => M.skipAsk({ id: g.id, date: gd.date }); $('[data-dreg]', view).onclick = () => M.quickSession(g.id, gd.date).catch(e => toast(e.message, 'err')); }
    $$('[data-tab]').forEach(b => b.onclick = () => { sessionStorage.setItem('gtab', b.dataset.tab); M.render(); });
    $$('[data-view]').forEach(b => b.onclick = () => memberProfile(b.dataset.view));
    bindProfiles(view);
    window.MurtaqaMember?.groupCard($('#mb-box'), g, active);
    $('#cards').onclick = () => memberCards(g.name, active.map(m => ({ ...m, group_name: g.name, club_name: g.club_name })));
    if ($('#edit-group')) $('#edit-group').onclick = () => modal({ title: 'تعديل الفوج', body: groupForm(g),
      actions: [{ label: 'حفظ', run: async (b) => { await api.put('/groups/' + g.id, vals(b)); await M.loadRefs(); M.render(); toast('حُفظ'); } },
        ...(M.state.admin && M.state.writable ? [{ label: 'حذف الفوج', cls: 'btn-danger', run: async () => { await dropGroupAsk(g); return true; } }] : [])] });
    if ($('#drop-group')) $('#drop-group').onclick = () => dropGroupAsk(g).catch(e => toast(e.message, 'err'));
    if ($('#edit-meet')) $('#edit-meet').onclick = () => modal({ title: 'موعد اللقاء ومكانه',
      body: `<div class="row">${select('يوم اللقاء', 'meeting_day', M.dayOptions(g.meeting_day), M.fixDay(g.meeting_day))}
        ${M.timeField('التوقيت', 'meeting_time', g.meeting_time)}</div>` + field('المكان', 'place', { value: g.place }) +
        '<p class="muted" style="font-size:var(--t2);margin:.3rem 0 0">اسم الفوج ومستواه وحالته من صلاحية رئيس النادي ومتابعه.</p>',
      actions: [{ label: 'حفظ', run: async (b) => { await api.put('/groups/' + g.id, vals(b)); await M.loadRefs(); M.render(); toast('حُفظ'); } }] });
    M.ramadan.wire(view, d.members);
    if ($('#new-session')) $('#new-session').onclick = () => newSession(g.id);
    wireJoins(view, joins);
    ['#add-member', '#add-first'].forEach(x => { if ($(x)) $(x).onclick = () => memberForm(null, g.id); });
    if ($('#bulk-first')) $('#bulk-first').onclick = () => M.bulk.open('members', g.id);
    // بطاقة المربّي: اسمه وهاتفه وبريد حسابه. إذا حفظتها الإدارة صار البريد دعوةً تربطه بمقعده عند دخوله
    const canInvite = M.state.admin && !!window.MurtaqaCloud?.seatInvite;
    const seeStaff = aide || M.canSeeStaffPrivate(g.id);
    const staffForm = (s = {}) => M.nameField('الاسم واللقب', 'name', { required: true, value: s.name }) + (!seeStaff
      ? '<p class="muted" style="font-size:var(--t1);margin:.1rem 0 .6rem">هاتف المربّي وبريده يراهما ويكتبهما رئيس النادي وإدارة المنظومة وحدهم.</p>' : field('الهاتف', 'phone', { type: 'tel', value: s.phone }) +
      field('البريد الإلكترونيّ الذي يدخل به إلى حسابه', 'email', { type: 'email', value: s.email, placeholder: 'name@gmail.com' }) +
      `<p class="muted" style="font-size:var(--t1);margin:-.2rem 0 .6rem">${s.account_id ? 'له حساب مربوط بهذا المقعد. تغيير البريد هنا يغيّر المعلومة في بطاقته وحدها، ولا يغيّر بريد دخوله.'
        : canInvite ? 'اختياريّ. إذا سجّل الدخول بهذا البريد رُبط بفوجه وصفته تلقائيًّا، دون طلب ولا موافقة؛ فتأكّد من كتابته.'
        : 'اختياريّ. تفعّله الإدارة العامة بضغطة، فإذا دخل به صاحبه وجد فوجه أمامه.'}</p>`) +
      (s.account_id || aide ? '' : select('الصفة', 'role', ['مربٍّ', 'مساعد المربّي'], s.role || 'مربٍّ'));
    const saveStaff = async (b, s) => {
      const v = vals(b);
      const r = s ? await api.put('/staff/' + s.id, v) : await api.post('/staff', { ...v, group_id: g.id });
      let msg = s ? 'حُفظ' : 'أُضيف'; if (!M.state.admin && r.email && !s?.account_id && r.email !== s?.email) msg += '، وبريده ينتظر تفعيل الإدارة العامة';
      if (canInvite && !s?.account_id && (r.email || '') !== (s?.invited || '')) {
        try { await window.MurtaqaCloud.seatInvite(r.id, r.email || ''); await api.put('/staff/' + r.id, { ...v, invited: r.email || '' }); if (r.email) msg += '، وسيُربط بمقعده عند دخوله بهذا البريد'; }
        catch (e) { M.render(); toast('حُفظت البطاقة، ولم يُفعَّل الدخول بالبريد: ' + e.message, 'err'); return; }
      }
      M.render(); toast(msg);
    };
    if ($('#add-staff')) $('#add-staff').onclick = () => modal({ title: aide ? 'إضافة مساعد للمربّي' : 'إضافة مربٍّ للفوج', body: staffForm(),
      actions: [{ label: 'حفظ', run: (b) => saveStaff(b, null) }] });
    $$('[data-edstaff]').forEach(x => x.onclick = () => { const s = d.staff.find(y => y.id === x.dataset.edstaff);
      modal({ title: aide ? 'بطاقة المساعد' : 'بطاقة المربّي', body: staffForm(s), actions: [{ label: 'حفظ', run: (b) => saveStaff(b, s) }] }); });
    $$('[data-seat]').forEach(b => b.onclick = async () => {
      try { await window.MurtaqaCloud.seatLink(b.dataset.seat, d.staff.find(x => x.id === b.dataset.seat)?.name); } catch (e) { toast(e.message, 'err'); }
    });
    $$('[data-rmstaff]').forEach(b => b.onclick = async () => {
      if (!(await M.confirmBox(aide ? 'إزالة هذا المساعد من الفوج؟' : 'إزالة هذا المربّي من الفوج؟'))) return;
      await M.removeDoc('staff', b.dataset.rmstaff, () => api.del('/staff/' + b.dataset.rmstaff), 'أُزيل من الفوج'); M.render();
    });
  });

  /* ===================== المتربّين ===================== */
  const privHint = '<p class="muted" style="font-size:var(--t1);margin:.1rem 0 .6rem">الهاتف والعنوان وتاريخ الميلاد يراها ويكتبها مربّي الفوج ومساعده ورئيس النادي وإدارة المنظومة وحدهم.</p>';
  const memberForm = (m, presetGroup) => { const only = !m && !M.canAddMembers(), see = m ? M.canSeePrivate(m.group_id) : (presetGroup ? M.canSeePrivate(presetGroup) : M.state.groups.some(g => M.canSeePrivate(g.id))); return modal({
    title: m ? 'تعديل بيانات متربٍّ' : only ? 'اقتراح متربٍّ' : 'إضافة متربٍّ',
    body: (only ? '<p class="msg info" style="margin-top:0">يصل الاسم إلى مربّي الفوج ورئيس النادي، ويظهر في الفوج وكشف الحضور بعد موافقة أحدهما.</p>' : '') + M.nameField('الاسم واللقب', 'full_name', { value: m?.full_name, required: true }) +
      `<div class="row">${select('الفوج', 'group_id', M.groupOptions(m?.group_id).filter(o => m ? o.v === m.group_id || M.canManageGroup(m.group_id) : M.canAddMember(o.v) || M.canOfferMember(o.v)), m?.group_id || presetGroup || '')}
       ${see ? field('هاتف الوليّ', 'guardian_phone', { type: 'tel', value: m?.guardian_phone }) : ''}</div>` + M.more(`
       <div class="row">${field('اسم الوليّ', 'guardian_name', { value: m?.guardian_name })}
       ${see ? field('هاتف المتربّي نفسه', 'phone', { type: 'tel', value: m?.phone }) : ''}</div>
       <div class="row">${see ? field('تاريخ الميلاد', 'birth_date', { type: 'date', min: M.yearsAgo(99), max: M.yearsAgo(3), value: m?.birth_date }) : ''}
       ${field('المستوى الدراسي', 'school_level', { value: m?.school_level, placeholder: 'اختر أو اكتب' })}</div>
       ${see ? field('العنوان', 'address', { value: m?.address }) : privHint}
       <div class="row">${select('المرحلة في خطة العوالم الثلاثة', 'world_stage',
          ['الخروج من التفاهة', 'الاستقامة الراشدة', 'العطاء والثغرية'], m?.world_stage || 'الاستقامة الراشدة')}
       ${field('التكليف', 'assignment', { value: m?.assignment, placeholder: 'اختر أو اكتب', list: ['مساعد مربٍّ', 'مسؤول نشاطات', 'مسؤول الحضور', 'مسؤول الإعلام'] })}</div>
       <div class="row">${field('تاريخ الانتساب', 'join_date', { type: 'date', value: m?.join_date || today() })}
       ${m ? select('الحالة', 'status', ['نشط', 'منقطع', 'منتقل'], m.status) : ''}</div>
       ${m ? '<p class="muted" data-mv hidden style="font-size:var(--t1);margin:-.2rem 0 .6rem">«منتقل» لمن غادر المنظومة. ومن انتقل إلى فوج آخر عندنا فغيّر فوجه أعلاه وأبقه نشطًا.</p>' : ''}` +
      area('ملاحظات', 'notes', m?.notes || ''), !!m),
    onOpen: (b) => {
      // المستوى الدراسيّ بحسب مستوى الفوج، فلا يُبحث في قائمة طويلة
      const g = $('[name=group_id]', b), lv = () => { const x = M.state.groups.find(y => y.id === g?.value)?.level; M.suggest(b, 'school_level', SCHOOL.filter(s => x === 'بنيان' ? /ابتدائي|متوسّط/.test(s) : x === 'رواسي' ? /ثانوي|مهنيّ/.test(s) : x === 'رسوخ' ? /جامعيّ|مهنيّ/.test(s) : 1)); };
      lv(); g?.addEventListener('change', lv);
      const st = $('[name=status]', b); if (st) { const f = () => { $('[data-mv]', b).hidden = st.value !== 'منتقل'; }; st.addEventListener('change', f); f(); }
    },
    actions: [[only ? 'إرسال للموافقة' : 'حفظ'], ...(m || only ? [] : [['حفظ وإضافة المزيد', 1]])].map(([label, next]) => ({ label, cls: next ? 'btn-2' : '', run: async (b) => { const name = vals(b).full_name; let sent;
      if (m) { if (await sameAsk(() => api.put('/members/' + m.id, vals(b)), () => api.put('/members/' + m.id, { ...vals(b), same_ok: 1 }))) return true; }
      else try { sent = await api.post('/members', vals(b)); } catch (e) {
        if (e.code !== 'same_name') throw e;
        // قد يتشابه اسمان: يُنبَّه ولا يُمنع
        if (!(await M.confirmBox(e.off ? `في هذا الفوج متربٍّ بهذا الاسم، وحالته «${e.off}». إن كان هو نفسه فغيّر حالته إلى «نشط» بدل إضافته.` : 'في هذا الفوج متربٍّ بهذا الاسم. أهو شخص آخر؟', { title: 'الاسم موجود', yes: 'شخص آخر، أضفه', no: 'تراجع' }))) return true;
        sent = await api.post('/members', { ...vals(b), same_ok: 1 });
      }
      M.render(); toast(m ? 'حُفظ' : sent?.wait ? 'أُرسل إلى المربّي للموافقة' : next ? 'أُضيف: ' + name : 'أُضيف'); if (next) { M.again(b); return true; }
    } })).concat(...(m && M.canManageGroup(m.group_id) ? [{ label: 'حذف', cls: 'btn-danger', run: async () => { await dropMemberAsk(m); return true; } }] : []))
  }); };

  M.route('members', async (view, gid) => {
    const few = M.fieldOnly() && (M.state.scope?.groups || []).length < 2;   // فوج واحد: يكفيه البحث بالاسم
    const members = await api.get('/members' + (gid ? `?group_id=${gid}` : ''));
    const f = { q: '', club: '', level: '', stage: '' };
    view.innerHTML = head('المتربّون', ((a) => !members.length ? '' : a === members.length ? N.member(a) : `${N.member(members.length)}، النشطون منهم ${a}`)(members.filter(m => m.status === 'نشط').length),
      `${M.canAddMembers() || M.state.groups.some(x => M.canOfferMember(x.id)) ? `<button id="add">${icon('plus')} ${M.canAddMembers() ? 'إضافة' : 'اقتراح'} متربٍّ</button>` : ''}${M.bulk?.on() && M.canAddMembers() ? `<button class="btn-2" id="bulk">${icon('clip')} إدخال جماعيّ</button>` : ''}
       <button class="btn-2" id="csv">${icon('download')} تصدير</button>
       <button class="btn-2" id="cards">بطاقات</button>`) + `
      <div class="toolbar">
        <div class="field" style="min-width:190px"><label for="q">بحث</label>
          <input id="q" placeholder="اسم أو رمز"></div>
      </div>
      <details class="flt"${M.isPhone() ? '' : ' open'}${few ? ' hidden' : ''}><summary>تصفية بالنادي والمستوى والمرحلة <span id="flt-n"></span></summary><div class="toolbar">
        <div class="field"${few ? ' hidden' : ''}><label for="club">النادي</label><select id="club">
          <option value="">الكلّ</option>${M.state.clubs.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"${few ? ' hidden' : ''}><label for="level">المستوى</label><select id="level">
          <option value="">الكلّ</option>${['بنيان', 'رواسي', 'رسوخ'].map(x => `<option>${x}</option>`).join('')}</select></div>
        <div class="field"${few ? ' hidden' : ''}><label for="stage">المرحلة</label><select id="stage"><option value="">الكلّ</option>
          ${['الخروج من التفاهة', 'الاستقامة الراشدة', 'العطاء والثغرية'].map(x => `<option>${x}</option>`).join('')}</select></div>
      </div></details>
      <div id="list"></div>`;

    const filtered = () => { const find = M.finder(f.q); return members.filter(m =>
      (!f.q || find(m.full_name) || String(m.code).toUpperCase() === f.q.toUpperCase()) &&
      (!f.club || m.club_id === f.club) && (!f.level || m.level === f.level) && (!f.stage || m.world_stage === f.stage)); };

    // يُعرض المتربّون دفعاتٍ؛ فالقائمة الطويلة تُثقل الهاتف
    const clubs1 = members.every(x => x.club_id === members[0].club_id);   // اسم النادي يُكتب لمن يرى أكثر من نادٍ
    const PAGE = M.isPhone() ? 30 : 120; let shown = PAGE;
    const draw = (keep) => {
      if (!keep) shown = PAGE;
      // من غادر لا يزاحم الحاضرين: يظهر بزرّه، أو بالبحث عن اسمه
      const every = filtered(), on = every.filter(m => (m.status || 'نشط') === 'نشط'), gone = every.length - on.length, hide = gone && on.length && !f.q && !f.gone;
      const all = hide ? on : [...on, ...every.filter(m => !on.includes(m))], rows = all.slice(0, shown), fn = [f.club, f.level, f.stage].filter(Boolean).length;
      $('#flt-n').innerHTML = fn ? `<span class="tag">${fn}</span>` : '';
      $('#list').innerHTML = rows.length ? `<div class="tw"><table class="lite"><thead><tr>
        <th>الاسم</th><th>الرمز</th><th>الفوج</th>${clubs1 ? '' : '<th>النادي</th>'}<th>المستوى</th><th>المرحلة</th><th>الهاتف</th><th>الحالة</th><th></th>
      </tr></thead><tbody>${rows.map(m => `<tr>
        <td class="l1"><b>${esc(m.full_name)}</b></td>
        <td class="muted lx" style="font-family:monospace;font-size:var(--t1)">${esc(m.code)}</td>
        <td class="muted ${members.every(x => x.group_id === m.group_id) ? 'lx' : 'l2'}">${esc(nz(m.group_name))}</td>
        ${clubs1 ? '' : `<td class="muted l2">${esc(nz(m.club_name))}</td>`}
        <td class="lx">${m.level ? `<span class="tag">${esc(m.level)}</span>` : '—'}</td>
        <td class="muted l2">${esc(m.world_stage)}</td>
        <td class="muted lx">${esc(nz(m.phone, ''))}</td>
        <td class="${m.status === 'نشط' ? 'lx' : 'l1'}">${m.status === 'نشط' ? '<span class="tag ok">نشط</span>' : `<span class="tag mut">${esc(m.status)}</span>`}</td>
        <td class="le" style="white-space:nowrap"><button class="btn-link" data-view="${m.id}">الملفّ</button>
          ${M.readOnly() || M.assistantOnly() ? '' : `<button class="btn-link" data-ed="${m.id}">تعديل</button>`}</td>
      </tr>`).join('')}</tbody></table></div>${all.length > shown ? `<div class="more-row"><button class="btn-2" id="more">عرض المزيد (${all.length - shown} أخرى)</button></div>` : ''}${hide ? `<div class="more-row"><button class="btn-link" id="gone">${M.countAr(gone, 'منقطع أو منتقل واحد', 'منقطعان أو منتقلان', 'من المنقطعين والمنتقلين', 'من المنقطعين والمنتقلين')}: إظهار</button></div>` : ''}`
        : members.length ? empty('لا نتائج', 'جرّب تغيير التصفية أو البحث.') : M.state.groups.length ? empty('لا متربّين بعد', M.canAddMembers() ? 'أضفهم واحدًا واحدًا، أو دفعة واحدة من «إدخال جماعيّ».' : 'يُضيفهم مربّي الفوج أو رئيسُ النادي أو متابعُه.') : empty('لا أفواج بعد', 'المتربّي في فوج؛ فالفوج أوّلًا.', M.state.clubs.length ? 'group' : 'club');
      if ($('#more')) $('#more').onclick = () => { shown += PAGE * 2; draw(true); };
      if ($('#gone')) $('#gone').onclick = () => { f.gone = true; shown = Math.max(shown, 1e4); draw(true); };
    };
    $('#list').onclick = (e) => {
      const v = e.target.closest('[data-view]'), ed = e.target.closest('[data-ed]');
      if (v) memberProfile(v.dataset.view); else if (ed) memberForm(members.find(x => x.id === ed.dataset.ed));
    };
    $('#q').oninput = (e) => { f.q = e.target.value.trim(); draw(); };
    $('#club').onchange = (e) => { f.club = e.target.value; draw(); };
    $('#level').onchange = (e) => { f.level = e.target.value; draw(); };
    $('#stage').onchange = (e) => { f.stage = e.target.value; draw(); };
    if ($('#add')) $('#add').onclick = () => {
      if (!M.state.groups.length) return M.needFirst('group', 'المتربّي في فوج.');
      memberForm(null, gid);
    };
    if ($('#bulk')) $('#bulk').onclick = () => M.bulk.open('members', gid);
    $('#csv').onclick = () => M.saveCsv('المتربّون.csv', filtered().map(m => ({
      'الاسم': m.full_name, 'الرمز': m.code, 'الفوج': m.group_name || '', 'النادي': m.club_name || '',
      'المستوى': m.level || '', 'المرحلة': m.world_stage, 'التكليف': m.assignment || '',
      'الهاتف': m.phone || '', 'هاتف الوليّ': m.guardian_phone || '', 'الانتساب': m.join_date || '', 'الحالة': m.status
    })));
    $('#cards').onclick = () => memberCards('المحدَّدون', filtered().filter(m => m.status === 'نشط'));
    draw();
  });

  const PRESENT_ST = (st) => st === 'حاضر' || st === 'متأخر';
  // أثر المتربّي خارج حصص فوجه: مركز النور، والأنشطة، وزيارات «هذه سبيلي»، والمعايشة. وما لا يُرى للمستخدم لا يُذكر
  async function acrossOf(m) {
    const get = (c) => M.rowsOf(c).catch(() => []), HERE = (s) => ['حاضر', 'متأخر'].includes(s), day = (d) => M.dt(d) || '', out = [];
    const [cps, ces, meets, acts, vs, mem, lv] = await Promise.all(['campers', 'centers', 'nour_meets', 'activities', 'sab_visits', 'members', 'living'].map(get));
    if (M.okModule('nour')) for (const c of cps.filter(x => x.member_id === m.id)) { const ce = ces.find(x => x.id === c.center_id); if (!ce) continue;
      const r = meets.filter(x => x.center_id === ce.id).map(x => x.rows?.[c.id]?.state).filter(Boolean);
      out.push({ d: ce.start || '', t: 'مركز النور', s: `${ce.season}${r.length ? `، حضر ${r.filter(HERE).length} من ${r.length}` : ''}${c.work?.done && c.work.t ? `، وصنع: ${c.work.t}` : ''}` }); }
    for (const a of acts) if (['منفّذ', 'مقيَّم'].includes(a.status) && (a.participants || []).some(p => p.pid === m.id && p.state === 'مؤكَّد')) out.push({ d: a.start || '', t: a.project === 'awtad' ? 'أوتاد' : 'نشاط', s: `${a.title} (${day(a.start)})` });
    // الزيارات تُكتب بالأسماء، فلا تُنسب إلى متربٍّ له سَميٌّ في ناديه
    const k = M.nmKey(m.full_name), club = m.club_id || M.state.groups.find(g => g.id === m.group_id)?.club_id, ours = new Set(M.state.groups.filter(g => g.club_id === club).map(g => g.id));
    if (M.okModule('sabili') && club && mem.filter(x => ours.has(x.group_id) && M.nmKey(x.full_name) === k).length === 1) {
      const v = vs.filter(x => x.club_id === club && x.state === 'تمّت'), a = v.filter(x => x.who && M.nmKey(x.who) === k), b = v.filter(x => (x.with || []).some(n => M.nmKey(n) === k));
      if (a.length + b.length) out.push({ d: [...a, ...b].map(x => x.date).sort().pop(), t: 'هذه سبيلي', s: [a.length && `قدّم في ${M.countAr(a.length, 'زيارة واحدة', 'زيارتين', 'زيارات', 'زيارة')}`, b.length && `رافق في ${M.countAr(b.length, 'زيارة واحدة', 'زيارتين', 'زيارات', 'زيارة')}`].filter(Boolean).join('، و') }); }
    const l = lv.filter(x => (x.who || []).includes(m.id)).map(x => x.date).sort();
    if (l.length) out.push({ d: l[l.length - 1], t: 'معايشة', s: `${M.countAr(l.length, 'مرّة واحدة', 'مرّتين', 'مرّات', 'مرّة')}، آخرها ${day(l[l.length - 1])}` });
    return out.sort((a, b) => String(b.d).localeCompare(String(a.d)));
  }
  async function memberProfile(id) {
    const [d, mtasks, zad] = await Promise.all([api.get('/members/' + id), api.get('/tasks?member_id=' + encodeURIComponent(id)).catch(() => []),
      M.okModule('zad') ? api.get('/zad/member/' + encodeURIComponent(id)).catch(() => null) : null]);
    const m = d.member;
    const openT = mtasks.find(t => t.status === M.TASK_OPEN);
    const wardRows = (d.wardDetail || []).map(it => ({ label: it.label, value: it.pct || 0 }));
    const scaleL = M.state.scale || M.SCALE_DEFAULT;
    // خليّة سجلّ الحضور: شريط الأيام السبعة، أو التقدير، أو العلامة القديمة
    const histCell = (h, it) => {
      const v = h.ward?.[it.key];
      if (M.isP(v)) return `<span class="tag mut">${v.p}٪</span>`;
      if (Array.isArray(v)) return `<span class="wdots" title="${v.filter(Boolean).length} من 7">${v.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>`;
      if (typeof v === 'number') return `<span class="tag mut">${esc(scaleL[v] || '')}</span>`;
      if (h.ward) return '<span class="muted">—</span>';
      return h[it.key] ? '●' : '○';
    };
    modal({
      wide: true, title: m.full_name,
      body: `<div class="grid g2" style="margin-bottom:1rem">
        <div><table style="font-size:var(--t2)"><tbody>
          <tr><th>الرمز</th><td style="font-family:monospace">${esc(m.code)}</td></tr>
          <tr><th>الفوج</th><td>${esc(nz(m.group_name))} · ${esc(nz(m.club_name))}</td></tr>
          <tr><th>المستوى</th><td>${esc(nz(m.level))}</td></tr>
          <tr><th>المرحلة</th><td><span class="tag">${esc(m.world_stage)}</span></td></tr>
          <tr><th>التكليف</th><td>${esc(nz(m.assignment))}</td></tr>
          ${M.canSeePrivate(m.group_id) ? `<tr><th>الهاتف</th><td>${esc(nz(m.phone))}</td></tr>` : ''}
          <tr><th>الوليّ</th><td>${esc(nz(m.guardian_name))} ${esc(nz(m.guardian_phone, ''))}</td></tr>
          <tr><th>الانتساب</th><td>${esc(M.dt(m.join_date) || '—')}</td></tr>
          <tr><th>الحضور</th><td>${d.stats.total ? `<b style="color:var(--brand)">${pct(d.stats.present, d.stats.total)}٪</b>
            <span class="muted">(${d.stats.present} من ${d.stats.total})</span>` : '<span class="muted">لم تُسجَّل له حصّة بعد</span>'}</td></tr>
        </tbody></table>${M.readOnly() || M.assistantOnly() ? '' : '<button type="button" class="btn-2 btn-s" id="mp-edit" style="margin-top:.5rem">تعديل البيانات</button>'}${m.status === 'نشط' && window.MurtaqaMember?.may(m.group_id) ? ' <button type="button" class="btn-2 btn-s" id="mp-acc" style="margin-top:.5rem">حساب المتربّي</button>' : ''}${M.canManageGroup(m.group_id) && !M.readOnly() ? ' <button type="button" class="btn-link bad" id="mp-del">حذف المتربّي</button>' : ''}</div>
        <details class="qr-d" ${M.isPhone() ? '' : 'open'}><summary>رمز الحضور</summary><div class="qr" id="qr-box"></div></details>
      </div>
      <fieldset><legend>مهمّة المتابعة</legend>
        ${openT ? `<div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap">
            <span>عند <b>${esc(openT.assignee_name)}</b></span> ${dueTag(openT)}
            ${openT.reason ? `<span class="muted">${esc(openT.reason)}</span>` : ''}
            ${M.readOnly() ? '' : `<span style="margin-inline-start:auto"><button class="btn-s" data-tclose="${esc(openT.id)}">${icon('check')} إغلاق بمتابعة</button>
              <button class="btn-link" data-tedit="${esc(openT.id)}">تعديل</button></span>`}</div>`
          : `<div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap"><span class="muted">لا مهمّة مفتوحة.</span>
            ${M.readOnly() ? '' : `<button class="btn-2 btn-s" style="margin-inline-start:auto" id="new-task">إسناد متابعة</button>`}</div>`}
        ${mtasks.filter(t => t.status !== M.TASK_OPEN).length ? `<div class="muted" style="font-size:var(--t1);margin-top:.5rem">
          سابقًا: ${mtasks.filter(t => t.status !== M.TASK_OPEN).map(t => `${esc(t.status)} ${esc(M.dt(t.closed) || '')} (${esc(t.assignee_name)})`).join(' • ')}</div>` : ''}
      </fieldset>
      ${zad ? `<fieldset class="zad-in"><legend>${icon('mushaf')} في الزاد · ${esc(zad.circle)}</legend>
        <div class="zrow" style="cursor:default"><span><b>${esc(zad.text)}</b><small>${zad.pct}٪ من القرآن · رواية ${esc(zad.riwaya)}${zad.month_ayahs ? ' · +' + esc(zad.month_text) + ' هذا الشهر' : ''}</small></span>
          ${zadStrip(zad.strip)}<button class="btn-link" data-zgo="${esc(zad.id)}">الملفّ</button></div>
        ${zad.last_hifz ? `<div class="muted" style="font-size:var(--t1);margin-top:.3rem">آخر حفظ: ${esc(zad.last_hifz)}${zad.last_date ? ' · ' + esc(M.dt(zad.last_date)) : ''}</div>` : ''}</fieldset>` : ''}
      <div id="mp-across"></div>
      ${d.ward.n ? `<fieldset><legend>وِرد المحاسبة · حصيلته في ${d.ward.n === 1 ? 'أسبوع واحد' : d.ward.n === 2 ? 'أسبوعين' : d.ward.n + (d.ward.n <= 10 ? ' أسابيع' : ' أسبوعًا')}</legend>${M.barChart(wardRows)}
        <div class="wd-txt">${(d.wardDetail || []).map(it => `<span><b>${esc(it.label)}</b> ${wardShort(it)}</span>`).join('')}</div></fieldset>` : ''}
      ${m.notes ? `<fieldset><legend>ملاحظات</legend><div style="white-space:pre-wrap">${esc(m.notes)}</div></fieldset>` : ''}
      <fieldset><legend>المتابعة الفردية</legend>
        <div id="fu-list">${d.followups.length ? d.followups.map(f => `
          <div style="border-inline-start:3px solid var(--brand-soft);padding:.2rem .6rem;margin-bottom:.6rem">
            <div><b>${esc(M.dt(f.date))}</b> <span class="tag">${esc(f.kind)}</span>
              <span class="muted">${esc(nz(f.author, ''))}</span></div>
            <div style="white-space:pre-wrap">${esc(nz(f.content, ''))}</div>
            ${f.next_step ? `<div class="muted">الخطوة التالية: ${esc(f.next_step)}</div>` : ''}
          </div>`).join('') : '<p class="muted">لا متابعات مسجَّلة.</p>'}</div>
        ${M.readOnly() ? '' : `<div class="row">${field('التاريخ', 'date', { type: 'date', value: today(), max: today() })}
        ${select('النوع', 'kind', M.FOLLOW, 'لقاء فردي')}</div>
        ${area('مضمون المتابعة', 'content')}${field('الخطوة التالية', 'next_step')}`}
      </fieldset>
      <fieldset><legend>سجلّ الحضور</legend>
      ${d.history.length ? `<div class="tw"><table><thead><tr><th>التاريخ</th><th>الحضور</th>
        ${M.wardFor(m.level).map(it => `<th class="num">${esc(it.label.split(' ')[0])}</th>`).join('')}</tr></thead>
        <tbody>${d.history.slice(0, 30).map(h => `<tr><td>${esc(M.dt(h.date))}</td><td>${stateTag(h.state)}</td>
          ${M.wardFor(m.level).map(it => `<td class="num">${PRESENT_ST(h.state) ? histCell(h, it) : '<span class="muted">—</span>'}</td>`).join('')}</tr>`).join('')}
        </tbody></table></div>` : '<p class="muted">لا حصص بعد.</p>'}</fieldset>`,
      onOpen: (b, close) => {
        bindTasks(b, mtasks);
        const me = b.querySelector('#mp-edit'); if (me) me.onclick = () => memberForm(m);
        const ma = b.querySelector('#mp-acc'); if (ma) ma.onclick = () => window.MurtaqaMember.forMember(m);
        const mx = b.querySelector('#mp-del'); if (mx) mx.onclick = () => dropMemberAsk(m).catch(e => toast(e.message, 'err'));
        // تُقرأ بعد فتح البطاقة، فلا تنتظرها
        acrossOf(m).then(l => { const x = b.querySelector('#mp-across'); if (x && l.length) x.innerHTML = `<fieldset><legend>في سائر المشاريع</legend><ul style="margin:0;padding-inline-start:1.1rem;line-height:2">${l.map(y => `<li><b>${esc(y.t)}:</b> ${esc(y.s)}</li>`).join('')}</ul></fieldset>`; }).catch(() => {});
        const zg = b.querySelector('[data-zgo]');
        if (zg) zg.onclick = () => { close(); M.go('zad_student', zg.dataset.zgo); };
        const nt = b.querySelector('#new-task');
        if (nt) nt.onclick = () => assignTask({ id: m.id, full_name: m.full_name, group_id: m.group_id });
        const box = b.querySelector('#qr-box');
        if (box && window.QRCode) {
          try { new QRCode(box, { text: m.code, width: 138, height: 138, correctLevel: QRCode.CorrectLevel.M }); }
          catch { box.textContent = m.code; }
        } else if (box) box.textContent = m.code;
      },
      actions: M.readOnly() ? [] : [{ label: 'حفظ المتابعة', run: async (b) => {
        const v = vals(b);
        if (!v.content) throw new Error('اكتب مضمون المتابعة');
        await api.post(`/members/${id}/followups`, v);
        toast('سُجِّلت المتابعة'); M.render();
      } }]
    });
    M.hooks.nudgeFoot?.({ group: m.group_id, t: m.full_name });
  }

  /* ===================== الحصص ===================== */
  // حصّة مضى عليها أكثر من شهرين: قد يكون التاريخ خطأً، فيُسأل عنه مرّة
  const oldOk = (date) => !M.isDate(date) || date >= M.daysAgo(62) ? true
    : M.confirmBox(`هذا التاريخ مضى عليه أكثر من شهرين: ${M.dt(date, 1)}. أهو صحيح؟`, { title: 'تاريخ قديم', yes: 'نعم، صحيح', no: 'أصحّحه' });
  const myGroupOptions = () => M.state.groups.filter(g => M.okGroup(g.id) && !M.groupOff(g)).map(g => ({ v: g.id, t: `${g.name} · ${g.club_name}` }));
  const noGroupMsg = () => modal({ title: 'لم يُسنَد إليك فوجٌ بعد',
    body: `<p style="margin-top:0">يسجّل المربّي حصص فوجه وموادّها بنفسه، ولكنّ حسابك لم يُربط بفوجٍ بعد.</p>
      <p style="margin-bottom:0">اطلب من إدارة المنظومة: <b>الصلاحيات ← تعديل ← أفواجه</b>، وتأشير فوجك. فإذا حُفظ ظهر لك زرّ «تسجيل حصة» على فوجك مباشرة.</p>` });
  // خانة الشهر التربويّ: تقترح الأسماء، وتقبل اسمًا خاصًّا
  const monthList = (root, labels, date) => { const i = $('[name=month_label]', root); if (!i) return;
    const tag = M.seasonTag(date || M.today()); labels = labels.filter(x => M.isRamL(x) || M.monParts(x).tag === tag);   // أشهر الموسم وحدها
    const l = document.createElement('datalist'); l.id = 'edu-months'; l.innerHTML = [...new Set([...labels.filter(Boolean), ...M.EDU_MONTHS.map(x => M.fixMonth(tag ? x + ' ' + tag : x, labels))])].map(x => `<option value="${esc(x)}">`).join('');
    i.after(l); i.setAttribute('list', 'edu-months'); i.autocomplete = 'off'; };
  const SCHOOL = [...['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة'].map(x => x + ' ابتدائي'), ...['الأولى', 'الثانية', 'الثالثة', 'الرابعة'].map(x => x + ' متوسّط'), ...['الأولى', 'الثانية', 'الثالثة'].map(x => x + ' ثانوي'), 'جامعيّ', 'تكوين مهنيّ'];
  const newSession = M.newSession = (presetGroup, presetDate) => {
    const opts = myGroupOptions();
    if (presetGroup && !opts.some(o => o.v === presetGroup)) presetGroup = null;
    if (!opts.length && M.state.groups.some(g => M.okGroup(g.id))) return toast('أفواجك كلّها متوقّفة. أعد تنشيط الفوج أوّلًا.', 'err');
    if (!opts.length) return M.state.groups.length ? noGroupMsg() : M.needFirst('group', 'الحصّة لفوج.', '#view #new');
    modal({ title: 'تسجيل حصة جديدة',
      body: select('الفوج', 'group_id', opts, presetGroup || opts[0].v) +
        field('تاريخ الحصة', 'date', { type: 'date', value: presetDate && presetDate <= today() ? presetDate : today(), max: today(), required: true }) +
        `<div class="row">${field('الشهر التربوي', 'month_label', { placeholder: 'الشهر الأول' })}
         ${select('رقم الحصة في الشهر', 'session_no', M.SESSION_NO_OPTS, 1)}</div>
         <p class="muted" id="ns-hint" style="margin:.2rem 0 0;font-size:var(--t2)">الشهر التربوي ستّ حصص: أربعٌ تربويّة، ثمّ قياس الأثر والمراجعة، ثمّ النشاط التكميلي. والترتيب أَولى ولا يلزم.</p>`,
      onOpen: async (b) => {
        // اقتراح الشهر ورقم الحصة التالية من آخر حصص الفوج
        let all = []; try { all = await api.get('/sessions'); } catch { return; }
        const labels = [...new Set(all.map(x => x.month_label).filter(Boolean))];
        monthList(b, labels);
        // ولرمضان شهره ومقياسه: يتبدّلان بتبدّل التاريخ
        const suggest = () => {
          const date = $('[name=date]', b).value, x = M.nextSession($('[name=group_id]', b).value, date, all), ram = M.inRam(date), sn = $('[name=session_no]', b);
          sn.innerHTML = M.sessionNoOpts(ram ? M.ramOf(date).label : '').map(o => `<option value="${o.v}">${esc(o.t)}</option>`).join('');
          $('#ns-hint', b).textContent = ram ? 'في رمضان حصّتان أو ثلاث بمحاور رمضانيّة، وشهره يُحسب وحده. ثمّ يُستأنف الشهر الذي قبله من حيث وقف.' : x?.season ? `موسم جديد (${x.season}): يُبدأ بالشهر الأوّل، وتبقى حصص الموسم الماضي وتقاريره محفوظة وحدها.` : HINT;
          if (x) { $('[name=month_label]', b).value = x.month; sn.value = String(x.no); } else if (M.isRamL($('[name=month_label]', b).value)) $('[name=month_label]', b).value = '';
        };
        const HINT = $('#ns-hint', b).textContent; let was = M.inRam($('[name=date]', b).value);
        $('[name=group_id]', b).onchange = suggest; $('[name=date]', b).addEventListener('change', (e) => { const n = M.inRam(e.target.value); if (n !== was) { was = n; suggest(); } }); suggest();
      },
      actions: [{ label: 'إنشاء وفتح الحصة', run: async (b) => {
        const v = vals(b); if (!(await oldOk(v.date))) return true;
        const r = await api.post('/sessions', v); M.go('session', r.id);
      } }] });
  };

  /* من الرئيسيّة: الفوج والتاريخ معروفان، والشهر ورقم الحصّة يتبعان آخر حصصه؛ فتُفتح الحصّة بلمسة واحدة. وما لا يُعرف يُسأل عنه */
  M.quickSession = async (gid, date) => {
    const all = await api.get('/sessions'), nx = M.isDate(date) ? M.nextSession(gid, date, all) : null;
    const had = all.find(x => x.group_id === gid && x.date === date); if (had) return M.go('session', had.id);
    if (!nx || nx.first || !myGroupOptions().some(o => o.v === gid) || !M.isDate(date) || date > today()) return newSession(gid, date);
    const { month, no } = nx;
    const r = await api.post('/sessions', { group_id: gid, date, month_label: month, session_no: String(no) });
    await M.go('session', r.id); toast(`فُتحت حصّة ${M.dayOf(date)} ${M.dt(date)}: ${month}، الحصّة ${no}`);
  };

  M.route('sessions', async (view) => {
    const [all, sks0] = await Promise.all([api.get('/sessions'), api.get('/skips').catch(() => [])]);   // الأحدث أوّلًا، والبقيّة بزرّ
    // من يرى أفواجًا كثيرة يختار فوجًا واحدًا
    const gs = [...new Map(all.map(s => [s.group_id, { v: s.group_id, t: `${s.group_name} · ${s.club_name}` }])).values()].sort((a, b) => a.t.localeCompare(b.t, 'ar', { numeric: true }));
    let gf = sessionStorage.getItem('s_group') || ''; if (gs.length < 2 || !gs.some(g => g.v === gf)) gf = '';
    const rows = gf ? all.filter(s => s.group_id === gf) : all, one = new Set(rows.map(s => s.group_id)).size < 2; let shown = 25;
    const line = (s) => `<tr>
          <td class="l1"><b><span class="dy">${esc(M.dayOf(s.date))} </span>${esc(M.dt(s.date))}</b><small class="hj">${esc(M.hijri(s.date))}</small></td>
          <td class="muted lx">${esc(M.dayOf(s.date))}</td>
          <td class="${one ? 'lx' : 'l2'}">${esc(s.group_name)}</td>
          <td class="muted lx">${esc(s.club_name)}</td>
          <td class="num lx">${nz(s.session_no, '—')}</td>
          <td class="muted l2 cut">${esc(nz(s.material_1, ''))}${s.material_2 ? ' • ' + esc(s.material_2) : ''}</td>
          <td class="num le">${s.marked ? `${s.present}/${s.marked} <span class="muted">(${pct(s.present, s.marked)}٪)</span>` : '<span class="tag warn">بلا حضور</span>'}</td>
          <td class="la"><button class="btn-link" data-go="session" data-arg="${s.id}">فتح</button></td></tr>`;
    view.innerHTML = head('الحصص التربوية', rows.length ? N.sess(rows.length) : '',
      M.readOnly() ? '' : `<button id="new">${icon('plus')} تسجيل حصة</button>${myGroupOptions().length ? '<button class="btn-2" id="no-sess">حصّة لم تنعقد</button>' : ''}`) +
      (gs.length > 1 ? `<div class="toolbar">${select('الفوج', 's_group', [{ v: '', t: 'كلّ الأفواج' }, ...gs], gf)}</div>` : '') +
      (rows.length ? `<div class="card"><div class="tw"><table class="lite"><thead><tr>
        <th>التاريخ</th><th>اليوم</th><th>الفوج</th><th>النادي</th><th class="num">رقم الحصة</th>
        <th>المادّتان</th><th class="num">الحضور</th><th></th></tr></thead><tbody>
        ${rows.slice(0, shown).map(line).join('')}
        </tbody></table></div>${rows.length > shown ? `<div class="more-row"><button class="btn-2" id="more-ses">عرض المزيد (${rows.length - shown} أخرى)</button></div>` : ''}</div>`
        : empty('لا حصص بعد', 'الحصة هي نبض الفوج؛ سجّل أوّل واحدة.'));
    const sks = sks0.filter(x => x.group_id && (!gf || x.group_id === gf) && x.date >= M.daysAgo(92));
    if (sks.length) view.insertAdjacentHTML('beforeend', `<details class="card"><summary><b>حصص لم تنعقد</b> <span class="muted">${M.countAr(sks.length, 'واحدة', 'اثنتان', 'حصص', 'حصّة')} في ثلاثة أشهر</span></summary>${skipList(sks, x => M.state.groups.find(g => g.id === x.group_id)?.name || 'فوج', () => !M.readOnly())}</details>`);
    bindUnskip(view);
    if (!M.readOnly() && !M.state.admin && !myGroupOptions().length) view.insertAdjacentHTML('afterbegin',
      `<div class="msg info" style="margin-bottom:1rem">لم يُربط حسابك بفوجٍ بعد، فلا تستطيع تسجيل الحصص وموادّها. اطلب من رئيس النادي أو الإدارة إسناد فوجك إليك من «الصلاحيات».</div>`);
    if ($('#more-ses')) $('#more-ses').onclick = (e) => {
      const tb = $('tbody', view), at = tb.children.length; tb.insertAdjacentHTML('beforeend', rows.slice(shown, shown += 50).map(line).join(''));
      $$('[data-go]', tb).slice(at).forEach(b => b.onclick = () => M.go(b.dataset.go, b.dataset.arg));
      const n = rows.length - shown;
      if (n > 0) e.target.textContent = `عرض المزيد (${n} أخرى)`; else e.target.parentNode.hidden = true;
    };
    if ($('#f_s_group')) $('#f_s_group').onchange = (e) => { sessionStorage.setItem('s_group', e.target.value); M.render(); };
    if ($('#no-sess')) $('#no-sess').onclick = () => { const l = myGroupOptions(), one = gf || (l.length === 1 ? l[0].v : ''); M.skipAsk(one ? { id: one } : { pick: [{ v: '', t: 'اختر الفوج' }, ...l] }); };
    if ($('#new')) $('#new').onclick = () => newSession(gf || undefined);
  });

  // جدول طويل: أوّله ظاهر، وبقيّته بزرّ واحد
  const capRows = (view, n = 15) => $$('table', view).forEach(t => { const rs = [...(t.tBodies[0]?.rows || [])]; if (rs.length < n + 6) return;
    rs.slice(n).forEach(r => { r.hidden = true; }); const d = document.createElement('div'); d.className = 'more-row';
    d.innerHTML = `<button type="button" class="btn-2">عرض الكلّ (${rs.length})</button>`; d.firstChild.onclick = () => { rs.forEach(r => { r.hidden = false; }); d.remove(); };
    (t.closest('.tw') || t).after(d); });

  /* ===================== تحرير حصة ===================== */
  M.route('session', async (view, id) => {
    if (!id) return M.go('sessions');
    const d = await api.get('/sessions/' + id);
    const s = d.session;
    const ro = M.readOnly();
    const items = M.wardFor(s.level);
    const week = M.weekDays(s.date);
    const scale = M.state.scale || M.SCALE_DEFAULT;
    // حالة الوِرد لكلّ متربٍّ: أيام لكلّ بند يوميّ، ودرجة لكلّ بند بالتقدير
    const wardState = {}, touched = {}, filled = {};   // filled: مُلئ ممّا راجعه المربّي، ولم يلمسه هنا
    for (const r of d.rows) {
      const w = {};
      for (const it of items) {
        const v = r.ward?.[it.key];
        const mode = M.modeOf(it), any = v != null || (!r.ward && r[it.key]);
        if (mode === 'percent') w[it.key] = any ? { p: Math.round(100 * M.rowFrac(r, it)) } : null;   // وما سُجّل أيّامًا من قبل يُقرأ نسبةً
        else if (mode === 'daily') w[it.key] = Array.isArray(v) ? v.map(Boolean) : M.isP(v) ? Array.from({ length: 7 }, (_, i) => i < Math.round(v.p * 7 / 100))
          : Array(7).fill(!r.ward && !!r[it.key]);   // سجلّ قديم بعلامة واحدة: يُعرض أسبوعًا كاملًا
        else w[it.key] = typeof v === 'number' ? v : (!r.ward && r[it.key] ? scale.length - 1 : null);
      }
      wardState[r.member_id] = w;
    }
    const wardSum = (mid) => {
      const w = wardState[mid]; let got = 0, of = 0;
      for (const it of items) { const m = M.modeOf(it);
        if (m === 'daily') { got += w[it.key].filter(Boolean).length / 7; of++; } else if (m === 'percent') { got += (w[it.key]?.p || 0) / 100; of++; } }
      return { of, pct: of ? Math.round(100 * got / of) : 0 };
    };
    const chip = (mid) => {
      const x = wardSum(mid), r = d.rows.find(y => y.member_id === mid);
      // ما لم يُسجَّل ليس صفرًا
      if (!touched[mid] && !(r?.ward && Object.keys(r.ward).length) && !x.pct) return '<span class="wchip"><i></i></span>';
      return `<span class="wchip" style="--p:${x.pct}%"><i></i><b>${x.pct}٪</b></span>`;
    };
    const wardGrid = (mid) => {
      const w = wardState[mid];
      const dis = ro ? 'disabled' : '';
      return `<div class="wgrid"><div class="wg-head"><span>أسبوع المحاسبة: من ${esc(week[0].name)} ${esc(week[0].dm)} إلى ${esc(week[6].name)} ${esc(week[6].dm)}</span>
          ${ro ? '' : `<span class="sp"><button type="button" class="btn-link" data-wfull>أسبوع كامل</button>
          <button type="button" class="btn-link" data-wclear>مسح</button></span>`}</div>
        <div class="tw"><table class="wg"><thead><tr><th></th>${week.map(dd => `<th class="wd"><span>${esc(dd.name)}</span><small>${esc(dd.dm)}</small></th>`).join('')}</tr></thead><tbody>
        ${items.map(it => M.modeOf(it) === 'daily'
          ? `<tr><th><button type="button" class="wlbl" data-wrow="${it.key}" ${dis}>${esc(it.label)}</button> <bdi dir="ltr" class="wcnt" data-wcnt="${it.key}">${w[it.key].filter(Boolean).length}/7</bdi></th>
              ${week.map((dd, i) => `<td><button type="button" class="wday${w[it.key][i] ? ' on' : ''}" data-wk="${it.key}" data-wi="${i}"
                aria-pressed="${w[it.key][i]}" aria-label="${esc(it.label)} · ${esc(dd.name)}" ${dis}></button></td>`).join('')}</tr>`
          : M.modeOf(it) === 'percent' ? `<tr><th><span class="wlbl">${esc(it.label)}</span></th><td colspan="7"><div class="wscale">
              <label class="wpct"><input type="number" min="0" max="100" step="1" inputmode="numeric" data-wp="${it.key}" value="${w[it.key]?.p ?? ''}" placeholder="—" aria-label="${esc(it.label)} · النسبة المئويّة" ${dis}>٪</label>
              ${[100, 75, 50, 25, 0].map(n => `<button type="button" class="wsc${w[it.key]?.p === n ? ' on' : ''}" data-wpk="${it.key}" data-pi="${n}" aria-pressed="${w[it.key]?.p === n}" ${dis}>${n}٪</button>`).join('')}</div></td></tr>`
          : `<tr><th><span class="wlbl">${esc(it.label)}</span></th><td colspan="7"><div class="wscale">
              ${scale.map((lb, i) => ({ lb, i })).reverse().map(({ lb, i }) => `<button type="button" class="wsc${w[it.key] === i ? ' on' : ''}"
                data-ws="${it.key}" data-si="${i}" aria-pressed="${w[it.key] === i}" ${dis}>${esc(lb)}</button>`).join('')}</div></td></tr>`).join('')}
        </tbody></table></div></div>`;
    };

    const kind = M.sessionKind(s.session_no);
    const mats = d.materials || [];
    const imp = JSON.parse(JSON.stringify(s.impact || {}));
    const impactCard = () => `<div class="card imp" id="imp">
        <header><h3>${icon('check')} قياس الأثر: كلّ مادّة على حدة</h3><span class="muted" style="font-size:var(--t1)">${M.IMPACT.slice().reverse().join(' · ')}</span></header>
        ${!mats.length ? `<div class="empty"><b>لا موادّ للحصص التربوية في هذا الشهر بعد</b>تظهر هنا موادّ الحصص ١–٤ التي تحمل «الشهر التربوي» نفسه${s.month_label ? ` («${esc(s.month_label)}»)` : ''}. اكتب الشهر نفسه في تلك الحصص وعناوين موادّها.</div>`
          : !d.rows.length ? empty('لا متربّين في هذا الفوج', 'أضف متربّي الفوج ليُقاس أثر الموادّ فيهم.')
          : `<div class="tw"><table class="imp-t"><thead><tr><th>المتربّي</th>${mats.map(m => `<th><span class="imp-h">${esc(m.title)}</span>${m.session_no ? `<small>الحصة ${esc(m.session_no)}</small>` : ''}</th>`).join('')}</tr></thead>
            <tbody>${d.rows.map(r => `<tr><td><b>${esc(r.full_name)}</b></td>${mats.map(m => {
              const v = imp[r.member_id]?.[m.key];
              return `<td><select data-imp="${esc(r.member_id)}" data-mk="${esc(m.key)}" aria-label="${esc(r.full_name)} · ${esc(m.title)}" ${ro ? 'disabled' : ''} class="imp-s${v == null ? '' : ' v' + v}">
                <option value="">—</option>${M.IMPACT.map((t, i) => ({ t, i })).reverse().map(({ t, i }) => `<option value="${i}" ${v === i ? 'selected' : ''}>${t}</option>`).join('')}</select></td>`; }).join('')}</tr>`).join('')}</tbody>
            <tfoot><tr><th>نسبة التمكّن</th>${mats.map(m => `<td data-sum="${esc(m.key)}">—</td>`).join('')}</tr></tfoot></table></div>`}
        ${!ro && mats.length ? `<div class="prep-ai imp-ai"><div><b>${icon('spark')} أسئلة هذه الحصّة</b>
            <small class="muted">يكتبها المساعد الذكيّ من موادّ الشهر وكلماته التوجيهيّة ومواعظه: ثلاثة أسئلة لكلّ مادّة (معرفيّ ووجدانيّ وسلوكيّ)، وأسئلةٌ جامعة، وسبر آراءٍ في مجموعاتٍ من أربعة، ومعايير التقدير.</small></div>
            <button type="button" id="imp-ai">${icon('spark')} ولّد الأسئلة</button></div><div id="imp-q"></div>` : ''}
        <form id="impf">${area('ملاحظات المراجعة وما يحتاج إعادة', 'review_notes', s.review_notes || '')}</form>
      </div>`;
    view.innerHTML = head(`${s.group_name} · ${M.dt(s.date)}`,
      `${s.club_name} · ${M.withHijri(M.dayOf(s.date), s.date)}${s.session_no ? ' · ' + M.sessionTitle(s.session_no) : ''}${s.month_label ? ' من ' + s.month_label : ''}`,
      `<button class="btn-2" data-go="group" data-arg="${s.group_id}">${icon('back')} الفوج</button>
       <button class="btn-2" id="sheet">${icon('download')} كشف للطباعة</button>
       ${ro ? '' : `<button id="save">${icon('check')} حفظ الحصة</button>`}
       ${ro ? '' : '<button class="btn-link" id="fix-date">تصحيح التاريخ</button>'}
       ${ro || M.assistantOnly() ? '' : `<button class="btn-danger" id="del">حذف</button>`}`) + `

      <div class="card">
        <header><h3>الحضور ووِرد المحاسبة</h3>
          <div class="sp"><span class="tag mut" id="count">—</span>
            ${ro || !d.rows.length ? '' : `<button class="btn-2 btn-s" id="all-present">${icon('check')} الجميع حاضرون</button>
            <button class="btn-2 btn-s" id="scan">إدخال بالرمز</button>`}</div></header>
        <div id="mb-ses"></div>${d.rows.length ? `<div class="tw"><table id="att"><thead><tr>
          <th>المتربّي</th><th>الحضور</th><th>وِرد المحاسبة</th><th>ملاحظة</th></tr></thead><tbody>
          ${d.rows.map(r => `<tr class="att-row" data-m="${r.member_id}">
            <td><b>${esc(r.full_name)}</b>${r.gone ? ` <span class="tag mut">${esc(r.gone)}</span>` : ''}<div class="muted att-code">${esc(r.code)}</div></td>
            <td><div class="states">${['حاضر', 'متأخر', 'غائب بعذر', 'غائب'].map((st, i) => `
              <input type="radio" id="st_${r.member_id}_${i}" name="st_${r.member_id}" value="${st}"
                ${r.state === st ? 'checked' : ''} ${ro ? 'disabled' : ''}>
              <label for="st_${r.member_id}_${i}">${st}</label>`).join('')}</div></td>
            <td><button type="button" class="wtoggle" data-wopen="${r.member_id}" aria-expanded="false">${chip(r.member_id)}
              <span class="wcaret">${ro ? 'عرض' : 'تسجيل'}</span></button></td>
            <td><input data-note aria-label="ملاحظة عن ${esc(r.full_name || 'المتربّي')}" value="${esc(r.note || '')}" placeholder="ملاحظة" ${ro ? 'disabled' : ''}></td>
          </tr>`).join('')}</tbody></table></div>`
          : `<div class="empty"><b>لا متربّين في هذا الفوج</b>${M.canAddMember(s.group_id) ? 'أضف متربّي الفوج أوّلًا ليظهروا في كشف الحضور.' : 'يظهرون في كشف الحضور حين يضيفهم المربّي أو رئيس النادي.'}${ro || !M.canAddMember(s.group_id) ? '' : `<p><button class="btn-2" data-go="group" data-arg="${s.group_id}">إضافة المتربّين</button></p>`}</div>`}
        ${ro ? '' : `<div class="save-foot"><button id="save2">${icon('check')} حفظ الحصة</button>${s.level === 'بنيان' && d.rows.length && M.canSeePrivate(s.group_id) ? `<button type="button" class="btn-2" id="to-par">${icon('send')} أبلغ الأولياء</button>` : ''}<span id="save-state" data-save-state role="status"></span>
          <button type="button" class="btn-link" id="to-content">${icon('book')} مضمون الحصة ↓</button></div>`}
      </div>
      ${kind === 'athar' ? impactCard() : ''}
      <div class="card" id="content"><header><h3>${icon('book')} مضمون الحصة</h3><span class="tag ${kind === 'tarbawi' ? 'mut' : 'ok'}" id="kind-tag">${esc(M.SESSION_KIND_T[kind])}</span></header>
        <form id="sform">
          <div class="row">
            ${field('الشهر التربوي', 'month_label', { value: s.month_label })}
            ${select('رقم الحصة', 'session_no', M.sessionNoOpts(s.month_label), s.session_no || 1)}
            ${field('المدّة (دقيقة)', 'duration_min', { type: 'number', min: 1, max: 600, value: s.duration_min, list: [45, 60, 90, 120] })}
          </div>
          <div data-k="takmili">
            <p class="muted" style="margin:.2rem 0 .6rem">نشاطٌ يكمّل موادّ الشهر ويُنزلها في واقع المتربّين؛ يُسجَّل فيه الحضور ووِرد المحاسبة كسائر الحصص.</p>
            <div class="row">${select('نوع النشاط', 'act_type', [{ v: '', t: '—' }, ...M.ACT_TYPES], s.act_type || '')}
            ${field('المكان', 'act_place', { value: s.act_place })}</div>
            <div id="tw-l"></div>
            ${field('عنوان النشاط', 'activity', { value: s.activity })}
            ${area('هدفه وصلته بموادّ الشهر', 'act_goal', s.act_goal || '')}
          </div>
          <div data-k="athar">
            <p class="muted" style="margin:.2rem 0 0">حصّة مراجعةٍ لموادّ الشهر وقياسٍ لأثرها في كلّ متربٍّ: قدّر كلّ مادّة على حدة في جدول «قياس الأثر» أسفل الصفحة.</p>
          </div>
          <fieldset data-k="tarbawi"><legend>المادّتان</legend>
            <div class="row">${select('محور المادّة الأولى', 'axis_1', M.axisOptions(s.axis_1, !!M.ramOf(s.date, 7, 7)), s.axis_1)}
            ${field('عنوان المادّة الأولى', 'material_1', { value: s.material_1 })}</div>
            <div class="row">${select('محور المادّة الثانية', 'axis_2', M.axisOptions(s.axis_2, !!M.ramOf(s.date, 7, 7)), s.axis_2)}
            ${field('عنوان المادّة الثانية', 'material_2', { value: s.material_2 })}</div>
          </fieldset>
          ${area('الكلمة التوجيهية', 'guiding_word', s.guiding_word || '')}
          <div data-k="tarbawi">${area('الموعظة', 'sermon', s.sermon || '')}
          ${field('النشاط الترفيهي', 'activity_t', { value: kind === 'tarbawi' ? s.activity : '' })}</div>
          ${area('ملاحظات الحصة', 'notes', s.notes || '')}
        </form>
      </div>
      ${ro ? '' : `<div class="save-foot save-end"><button id="save3">${icon('check')} حفظ الحصة</button><span data-save-state role="status"></span></div>`}`;

    const collect = () => $$('#att tbody tr.att-row').map(tr => {
      const mid = tr.dataset.m;
      const o = { member_id: mid, state: ($(`input[name="st_${mid}"]:checked`, tr) || {}).value || 'غائب',
        note: $('[data-note]', tr).value };
      const prev = d.rows.find(r => r.member_id === mid);
      if (touched[mid]) o.ward = wardState[mid]; else if (prev?.ward) o.ward = prev.ward;   // ما لم يُلمس يبقى كما سُجّل
      return o;
    });
    // على الهاتف: ينتقل من متربٍّ إلى الذي بعده بلمسة، متجاوزًا من غاب
    const wardWin = (mid) => {
      const rows = $$('#att tbody tr.att-row'), here = (tr) => !/^غائب/.test($('input[type=radio]:checked', tr)?.value || ''), at = rows.findIndex(tr => tr.dataset.m === mid);
      const nameOf = (id) => d.rows.find(r => r.member_id === id)?.full_name || '', nx = rows.slice(at + 1).find(here)?.dataset.m, btn = $('[data-wopen]', rows[at]);
      modal({ title: 'وِرد ' + nameOf(mid), body: wardGrid(mid), onOpen: (bx) => bindGrid(bx, mid, btn),
        actions: ro ? [] : nx ? [{ label: 'التالي: ' + nameOf(nx), cls: 'w-next', run: async (b, close) => { close(); wardWin(nx); return true; } }, { label: 'تمّ', cls: 'btn-2', run: async () => {} }] : [{ label: 'تمّ', run: async () => {} }] });
    };
    // فتح شبكة الأسبوع تحت صفّ المتربّي
    $$('[data-wopen]').forEach(btn => btn.onclick = () => {
      const mid = btn.dataset.wopen, tr = btn.closest('tr');
      // على الهاتف: نافذة بعرض الشاشة بدل صفّ داخل جدول يتمرّر أفقيًّا
      if (window.innerWidth < 720) return wardWin(mid);
      const nx = tr.nextElementSibling;
      if (nx && nx.classList.contains('wrow')) { nx.parentNode.removeChild(nx); btn.setAttribute('aria-expanded', 'false'); return; }
      const row = document.createElement('tr'); row.className = 'wrow';
      row.innerHTML = `<td colspan="4">${wardGrid(mid)}</td>`;
      tr.after(row); btn.setAttribute('aria-expanded', 'true');
      bindGrid(row, mid, btn);
    });
    function bindGrid(row, mid, btn) {
      const w = wardState[mid];
      const redraw = () => {
        $$('[data-wk]', row).forEach(c => { const on = w[c.dataset.wk][+c.dataset.wi]; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
        $$('[data-ws]', row).forEach(c => { const on = w[c.dataset.ws] === +c.dataset.si; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
        $$('[data-wpk]', row).forEach(c => { const on = w[c.dataset.wpk]?.p === +c.dataset.pi; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
        $$('[data-wp]', row).forEach(c => { if (c !== document.activeElement) c.value = w[c.dataset.wp]?.p ?? ''; });
        $$('[data-wcnt]', row).forEach(c => { c.textContent = w[c.dataset.wcnt].filter(Boolean).length + '/7'; });
        btn.innerHTML = `${chip(mid)}<span class="wcaret">${ro ? 'عرض' : 'تسجيل'}</span>`;
        touched[mid] = true; delete filled[mid]; keep?.touch();
      };
      if (ro) return;
      $$('[data-wk]', row).forEach(c => c.onclick = () => { w[c.dataset.wk][+c.dataset.wi] = !w[c.dataset.wk][+c.dataset.wi]; redraw(); });
      $$('[data-wrow]', row).forEach(c => c.onclick = () => {
        const a = w[c.dataset.wrow]; const all = a.every(Boolean); a.fill(!all); redraw(); });
      $$('[data-ws]', row).forEach(c => c.onclick = () => {
        const k = c.dataset.ws, i = +c.dataset.si; w[k] = w[k] === i ? null : i; redraw(); });
      $$('[data-wpk]', row).forEach(c => c.onclick = () => { const k = c.dataset.wpk, n = +c.dataset.pi; w[k] = w[k]?.p === n ? null : { p: n }; redraw(); });
      $$('[data-wp]', row).forEach(c => { c.oninput = () => { const k = c.dataset.wp; w[k] = c.value === '' ? null : { p: Math.max(0, Math.min(100, Math.round(+c.value) || 0)) }; redraw(); };
        c.onblur = () => { c.value = w[c.dataset.wp]?.p ?? ''; }; });
      const full = $('[data-wfull]', row), clr = $('[data-wclear]', row);
      if (full) full.onclick = () => { for (const it of items) { if (M.modeOf(it) === 'daily') w[it.key].fill(true); else w[it.key] = M.modeOf(it) === 'percent' ? { p: 100 } : scale.length - 1; } redraw(); };
      if (clr) clr.onclick = () => { for (const it of items) { if (M.modeOf(it) === 'daily') w[it.key].fill(false); else w[it.key] = null; } redraw(); };
    }
    const recount = () => {
      const rows = collect();
      const p = rows.filter(r => r.state === 'حاضر' || r.state === 'متأخر').length;
      const el = $('#count');
      const done = $$('#att input[type=radio]:checked').length;
      if (el) el.textContent = !rows.length ? '—' : done ? `${p} حاضر من ${rows.length}` : 'لم يُؤشَّر الحضور';
    };
    recount();
    $$('#att input[type=radio]').forEach(r => r.onchange = recount);

    // ما يظهر من الاستمارة بحسب نوع الحصة
    monthList($('#sform'), [], s.date);
    api.get('/sessions').then(l => { const o = $('#edu-months'); if (o) o.remove(); if ($('#sform')) monthList($('#sform'), [...new Set(l.map(x => x.month_label).filter(Boolean))], s.date); }).catch(() => {});
    // ما فُتحت به الصفحة: يُرسل عند الحفظ ما غيّره هذا الجهاز وحده، فيبقى ما سجّله غيره
    const base = { f: { ...s }, imp: JSON.parse(JSON.stringify(s.impact || {})), r: Object.fromEntries(d.rows.map(r => [r.member_id, { state: r.state || '', note: r.note || '' }])) };
    const same = (a, b) => String(a ?? '') === String(b ?? '');
    const showKind = (k) => {
      $$('#sform [data-k]').forEach(x => { x.hidden = x.dataset.k !== k; $$('input,select,textarea', x).forEach(i => i.disabled = ro || x.dataset.k !== k); });
      const tag = $('#kind-tag'); if (tag) { tag.textContent = M.SESSION_KIND_T[k]; tag.className = 'tag ' + (k === 'tarbawi' ? 'mut' : 'ok'); }
    };
    showKind(kind);
    M.ramadan.titles($('#sform'), s.date);
    if (!ro) M.season.hint($('#sform'), s.date);
    const at = $('#sform [name=act_type]'); if (at) { at.addEventListener('change', () => M.ramadan.twin($('#tw-l'), at.value, s)); M.ramadan.twin($('#tw-l'), at.value, s); }
    const sno = $('#sform [name=session_no]');
    if (sno) sno.onchange = () => {
      const k = M.sessionKind(sno.value); showKind(k);
      if ((k === 'athar') !== (kind === 'athar')) toast('احفظ الحصة ليظهر جدول قياس الأثر أو يختفي');
    };
    const impSum = () => mats.forEach(m => {
      const vs = $$(`[data-mk="${m.key}"]`).map(x => x.value).filter(v => v !== '').map(Number);
      const c = $(`[data-sum="${m.key}"]`); if (c) c.textContent = vs.length ? `${Math.round(vs.filter(v => v === 2).length / vs.length * 100)}٪ (${vs.length})` : '—';
    });
    $$('[data-imp]').forEach(x => x.onchange = () => { x.className = 'imp-s' + (x.value === '' ? '' : ' v' + x.value); impSum(); });
    impSum();
    if ($('#imp-ai')) { if (M.lib.AI_SOON) M.lib.soonBlock($('.imp-ai')); else M.lib.aiOn().then(on => { if (!on) $('.imp-ai')?.remove(); }); }
    if ($('#imp-ai')) $('#imp-ai').onclick = async (e) => {
      const btn = e.currentTarget, box = $('#imp-q'); btn.disabled = true;
      box.innerHTML = M.lib.waitHtml('أقرأ موادّ الشهر وأكتب الأسئلة…');
      const talks = d.month_talks || [];
      const month = mats.map((m, i) => `${i + 1}. ${m.title}${m.axis ? ` (المحور: ${m.axis})` : ''}${m.session_no ? ` · الحصة ${m.session_no}` : ''}`).join('\n')
        + (talks.length ? '\n\nالكلمات التوجيهية والمواعظ:\n' + talks.map(t => `- الحصة ${t.session_no || '—'}: ${[t.guiding_word && 'الكلمة: ' + t.guiding_word, t.sermon && 'الموعظة: ' + t.sermon].filter(Boolean).join(' | ')}`).join('\n') : '');
      try {
        const r = await M.lib.askAI('athar', { month, level: s.level || '', note: s.month_label ? 'الشهر التربوي: ' + s.month_label : '' }, []);
        if (!box.isConnected) return;
        box.innerHTML = M.lib.answerCard(r, { mode: 'athar', title: s.month_label || '' }); M.lib.wireAnswer(box, r);
      } catch (err) { if (box.isConnected) box.innerHTML = `<div class="msg ${err.code === 'off' || err.code === 'no_key' ? 'info' : 'err'}">${esc(err.message)}</div>`; }
      btn.disabled = false;
    };
    const collectImpact = () => { const o = {}; $$('[data-imp]').forEach(x => { if (x.value !== '') (o[x.dataset.imp] ||= {})[x.dataset.mk] = +x.value; }); return o; };

    if ($('#fix-date')) $('#fix-date').onclick = () => {
      if (keep.count()) return toast('احفظ الحصّة أوّلًا، ثمّ صحّح تاريخها', 'err');
      modal({ title: 'تصحيح تاريخ الحصّة', body: field('التاريخ الصحيح', 'date', { type: 'date', value: s.date, max: today(), required: true }) + '<p class="muted" style="margin:0">يبقى الحضور والوِرد والمضمون كما سُجّل.</p>',
        actions: [{ label: 'حفظ التاريخ', run: async (b) => { const { date } = vals(b); if (!date) throw new Error('اختر التاريخ'); if (!(await oldOk(date))) return true;
          await api.put('/sessions/' + id, { date }); toast('صُحّح التاريخ'); M.render(); } }] });
    };
    if ($('#sheet')) $('#sheet').onclick = () => {
      const states = ['حاضر', 'متأخر', 'غائب بعذر', 'غائب'];
      const body = `<p>${esc(s.club_name || '')} · ${esc(M.withHijri(M.dt(s.date, 1), s.date))} (${esc(M.dayOf(s.date))})${s.session_no ? ' · الحصة ' + s.session_no : ''}</p>
        <p>المادّتان: ${esc(nz(s.material_1, '—'))} · ${esc(nz(s.material_2, '—'))}</p>
        <table><thead><tr><th>المتربّي</th>${states.map(x => `<th>${x}</th>`).join('')}
          ${items.map(it => `<th>${esc(it.label)}</th>`).join('')}<th>ملاحظة</th></tr></thead>
        <tbody>${d.rows.filter(r => !r.gone).map(r => `<tr><td>${esc(r.full_name)}</td>
          ${states.map(() => '<td class="b"></td>').join('')}
          ${items.map(() => '<td class="b"></td>').join('')}<td></td></tr>`).join('')}</tbody></table>`;
      M.saveFile(`كشف-${s.group_name}-${s.date}.html`, printable(`كشف حضور · ${s.group_name}`, body));
    };
    const saveBtns = $$('#save, #save2, #save3');
    const saveSession = async () => {
      saveBtns.forEach(b => b.disabled = true);
      let ok = false;
      const seen = keep.count();   // ما يُعدَّل أثناء الحفظ يبقى «غير محفوظ»
      try {
        const v = vals($('#sform')), k = M.sessionKind(v.session_no);
        // حقل النشاط واحدٌ في البيانات: الترفيهيّ في الحصة التربوية، وعنوان النشاط في التكميلية
        if (k === 'tarbawi') v.activity = v.activity_t ?? ''; delete v.activity_t;
        for (const n of ['activity', 'act_type', 'act_place', 'act_goal', 'sermon', 'material_1', 'material_2', 'axis_1', 'axis_2']) if (!(n in v)) delete v[n];
        // حُفظ المضمون قبل تأشير الحضور: لا نسجّل الفوج كلّه غائبًا
        const blank = $$('#att tbody tr.att-row').filter(tr => !$('input[type=radio]:checked', tr)), rowsN = $$('#att tbody tr.att-row').length;
        const none = rowsN > 0 && blank.length === rowsN;
        if (none && blank.some(tr => (touched[tr.dataset.m] && !filled[tr.dataset.m]) || $('[data-note]', tr).value.trim())) throw new Error('أشّر حضور المتربّين أوّلًا، ثمّ احفظ ما سجّلته لهم من وِرد أو ملاحظة');
        if ($('#impf')) Object.assign(v, vals($('#impf')));
        const body = Object.fromEntries(Object.entries(v).filter(([n, x]) => !same(x, base.f[n])));
        const blanks = new Set(blank.map(tr => tr.dataset.m)), wards = {};
        const rows = none ? [] : collect().filter(o => { const w = base.r[o.member_id]; return touched[o.member_id] || !w || o.state !== w.state || !same(o.note, w.note); })
          .map(o => { const n = { ...o }; if (blanks.has(o.member_id)) n.blank = true; if (touched[o.member_id]) wards[o.member_id] = JSON.stringify(o.ward); else delete n.ward; return n; });
        if (rows.length) body.rows = JSON.parse(JSON.stringify(rows));
        const imp1 = $('#impf') ? collectImpact() : null, iset = {};
        if (imp1) $$('[data-imp]').forEach(x => { const m = x.dataset.imp, k = x.dataset.mk; if (!same(imp1[m]?.[k], base.imp[m]?.[k])) (iset[m] ||= {})[k] = imp1[m]?.[k] ?? null; });
        if (Object.keys(iset).length) body.impact_set = iset;
        if (Object.keys(body).length) await api.put('/sessions/' + id, body);
        Object.assign(base.f, v); if (imp1) base.imp = imp1;
        for (const o of rows) { base.r[o.member_id] = { state: o.state, note: o.note || '' };
          const r = d.rows.find(y => y.member_id === o.member_id); if (r && wards[o.member_id]) { r.ward = JSON.parse(wards[o.member_id]); if (JSON.stringify(wardState[o.member_id]) === wards[o.member_id]) delete touched[o.member_id]; } }
        if (!none) blank.forEach(tr => { const x = $('input[value="غائب"]', tr); if (x) x.checked = true; });
        toast(none ? 'حُفظ المضمون، ولم يُؤشَّر الحضور بعد' : blank.length ? `حُفظت الحصة، وسُجّل غائبًا من لم تؤشّر حضوره (${blank.length})` : 'حُفظت الحصة'); keep.clean(seen); ok = true;
        if ((k === 'athar') !== (kind === 'athar') && !document.getElementById('leave-ask')) M.go('session', id);
      }
      catch (err) { toast(err.message, 'err'); }
      saveBtns.forEach(b => b.disabled = false);
      return ok;
    };
    const chips = () => $$('[data-wopen]').forEach(b => { b.innerHTML = `${chip(b.dataset.wopen)}<span class="wcaret">تسجيل</span>`; });
    const wards = { get: () => Object.fromEntries(Object.keys(wardState).map(k => [k, wardState[k]])),
      set: (o) => { for (const k in o) if (wardState[k] && JSON.stringify(wardState[k]) !== JSON.stringify(o[k])) { wardState[k] = o[k]; touched[k] = true; } chips(); } };
    const keep = ro ? null : M.hold({ save: saveSession, extra: wards, paint: (d) => { for (const x of $$('[data-save-state]')) { x.textContent = d ? 'لم تُحفظ بعد' : 'حُفظت'; x.className = 'tag ' + (d ? 'warn' : 'ok'); } } });
    if (!ro) window.MurtaqaMember?.session(s, d.rows.filter(r => !r.gone && !Object.keys(r.ward || {}).length), $('#mb-ses'), (mid, w, user) => {
      if (touched[mid]) return false; wardState[mid] = w; touched[mid] = filled[mid] = true; chips(); if (user) keep.touch(); return true; });
    saveBtns.forEach(b => b.onclick = saveSession);
    if ($('#to-par')) $('#to-par').onclick = () => askGuardians(keep, saveSession, 'sessions/' + id);
    if ($('#to-content')) $('#to-content').onclick = () => $('#content').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (keep) ['input', 'change'].forEach(ev => $$('#sform, #att, #imp', view).forEach(x => x.addEventListener(ev, keep.touch)));
    if ($('#del')) $('#del').onclick = async () => {
      if (!(await M.confirmBox('حذف هذه الحصة وحضورها؟'))) return;
      await M.removeDoc('sessions', id, () => api.del('/sessions/' + id), 'حُذفت الحصّة', ['session', id]); keep.clean(); M.go('group', s.group_id, true);
    };
    if ($('#all-present')) $('#all-present').onclick = () => {
      const gone = new Set(d.rows.filter(r => r.gone).map(r => r.member_id));   // من انقطع أو انتقل يبقى على ما سُجّل له
      $$('#att tbody tr.att-row').forEach(tr => {
        if (gone.has(tr.dataset.m)) return;
        const r = $(`input[name="st_${tr.dataset.m}"][value="حاضر"]`, tr); if (r) r.checked = true;
      });
      recount(); keep.touch();
    };
    if ($('#scan')) $('#scan').onclick = () => modal({
      title: 'تسجيل الحضور بالرمز',
      body: `<p class="muted">اكتب رمز المتربّي أو امسحه بقارئ، ثمّ Enter.</p>
        ${field('رمز المتربّي', 'code', { placeholder: 'MR-XXXXXX' })}<div id="scan-log"></div>`,
      onOpen: (b) => {
        const inp = $('#f_code', b); inp.focus();
        inp.onkeydown = async (ev) => {
          if (ev.key !== 'Enter') return;
          ev.preventDefault();
          const code = inp.value.trim(); inp.value = '';
          if (!code) return;
          try {
            const r = await api.post(`/sessions/${id}/scan`, { code });
            $('#scan-log', b).insertAdjacentHTML('afterbegin', `<div class="msg ok">حضر: ${esc(r.member.full_name)}</div>`);
            const row = $(`#att tbody tr[data-m="${r.member.id}"]`);
            if (row) { const rr = $(`input[name="st_${r.member.id}"][value="حاضر"]`, row); if (rr) rr.checked = true; recount(); }
          } catch (e) { $('#scan-log', b).insertAdjacentHTML('afterbegin', `<div class="msg err">${esc(e.message)}</div>`); }
        };
      }
    });
  });

  /* ===================== التقارير ===================== */
  M.route('reports', async (view) => {
    const sea = M.seasonTag(today()), Y = sea ? +sea.slice(0, 4) : 0, S0 = [`${Y}-09-01`, today()], auto = sea && !sessionStorage.getItem('r_set');   // من الموسم الثاني يُفتح التقرير على موسمه
    const from = auto ? S0[0] : sessionStorage.getItem('r_from') || '';
    const to = auto ? S0[1] : sessionStorage.getItem('r_to') || '';
    const qs = [from && `from=${from}`, to && `to=${to}`].filter(Boolean).join('&');
    const [r, per] = await Promise.all([api.get('/reports/overview' + (qs ? '?' + qs : '')), api.get('/reports/periods')]);
    const t = r.totals;
    const allP = [...per.labels, ...per.months];
    // المدّة تُختار باسمها، ولا يظهر التاريخان إلّا لمن أراد مدّة أخرى
    const mStart = (n) => { const d = new Date(today() + 'T12:00:00'); d.setDate(1); d.setMonth(d.getMonth() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };
    const dayBefore = (x) => { const d = new Date(x + 'T12:00:00'); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const RNG = { m0: ['هذا الشهر', mStart(0), today()], m1: ['الشهر الماضي', mStart(1), dayBefore(mStart(0))], m3: ['آخر ثلاثة أشهر', mStart(2), today()], ...(sea ? { s0: ['هذا الموسم', ...S0], s1: ['الموسم الماضي', `${Y - 1}-09-01`, `${Y}-08-31`] } : {}) };
    const rng = auto ? 's0' : !from && !to ? 'all' : Object.keys(RNG).find(k => RNG[k][1] === from && RNG[k][2] === to) || 'own';
    let mkey = sessionStorage.getItem('mr_all');
    if (!allP.some(x => x.key === mkey)) mkey = latestPeriod(per);
    const monthly = mkey ? await api.get('/reports/monthly?period=' + encodeURIComponent(mkey)) : [];

    view.innerHTML = head('التقارير', r.range.from || r.range.to ? [r.range.from && `من ${M.dt(r.range.from, 1)}`, r.range.to && `إلى ${M.dt(r.range.to, 1)}`].filter(Boolean).join(' ') : 'المدّة كلّها',
      `<button class="btn-2" id="csv">${icon('download')} تصدير</button>`) + `
      <div class="card"><div class="toolbar" style="margin:0">
        ${select('المدّة', 'rng', [{ v: 'all', t: 'كلّ المدّة' }, ...Object.entries(RNG).map(([v, x]) => ({ v, t: x[0] })), { v: 'own', t: 'مدّة أخرى' }], rng)}
        <div class="field" data-own ${rng === 'own' ? '' : 'hidden'}><label for="from">من</label><input type="date" id="from" min="2000-01-01" max="2099-12-31" value="${esc(from)}"></div>
        <div class="field" data-own ${rng === 'own' ? '' : 'hidden'}><label for="to">إلى</label><input type="date" id="to" min="2000-01-01" max="2099-12-31" value="${esc(to)}"></div>
        <button id="apply" data-own ${rng === 'own' ? '' : 'hidden'}>تطبيق</button>
      </div></div>

      <div class="grid g4" style="margin-bottom:1rem">
        ${stat('الأفواج', t.groups, offNote(t.off))}${stat('المتربّون النشطون', t.members)}
        ${stat('الحصص', t.sessions)}${stat('الحضور', t.marks ? pct(t.presents, t.marks) + '٪' : '—', '', 'gold')}
      </div>

      ${M.allowedViews().includes('club_monthly') && r.clubs.length ? `<div class="card"><header><h3>تقارير النوادي الشهرية</h3></header>
        <p class="muted" style="margin-top:0">صورة النادي كلّه في صفحة: أفواجه، ومن لم يسجّل، والمحاور، وتقييمات المربّين، وتقييم رئيس النادي.</p>
        <div class="chips">${r.clubs.map(c => `<button class="chip" data-go="club_monthly" data-arg="${esc(c.id)}">${icon('building')} ${esc(c.name)}</button>`).join('')}</div>
      </div>` : ''}

      <div class="card"><header><h3>التقارير الشهرية</h3>
        ${mkey ? `<div class="sp"><button class="btn-s" id="mr-all">${icon('download')} تنزيل تقارير كلّ الأفواج</button></div>` : ''}</header>
        ${mkey ? `<div class="toolbar"><div class="field"><label>الشهر</label>${periodSelect(per, mkey, 'mper')}</div></div>
          ${monthly.length ? `<div class="tw"><table class="stack st1 tight"><thead><tr><th>الفوج</th><th>النادي</th><th class="num">الحصص</th>
            <th class="num">الحضور</th><th>التغيّر</th><th class="num">الوِرد</th><th>التقييم</th><th></th></tr></thead><tbody>
            ${monthly.map(x => `<tr><td><b>${esc(x.group.name)}</b></td><td class="muted nl">${esc(x.group.club_name)}</td>
              <td class="num">${x.summary.sessions}${x.period.expected ? `/${x.period.expected}` : ''}</td>
              <td class="num">${pctTxt(x.summary.rate)}</td><td class="muted" style="font-size:var(--t1)">${delta(x) || '—'}</td>
              <td class="num">${pctTxt(x.summary.ward)}</td>
              <td>${x.note?.wins || x.note?.hard || x.note?.plan ? '<span class="tag ok">مكتوب</span>' : '<span class="tag mut">لم يُكتب</span>'}</td>
              <td><button class="btn-link" data-mr="${esc(x.group.id)}">فتح</button></td></tr>`).join('')}
          </tbody></table></div>` : empty('لا حصص في هذا الشهر', '')}`
        : empty('لا حصص مسجَّلة بعد', 'يُبنى التقرير الشهري من حصص الأفواج.')}
      </div>

      ${r.clubs.length || !t.groups ? `<div class="card"><header><h3>كلّ نادٍ على حدة</h3></header>
        ${r.clubs.length ? `<div class="grid g2">${r.clubs.map(c => `
          <div style="border:1px solid var(--line);border-radius:var(--r-s);padding:.7rem .85rem;background:var(--surface-2)">
            <div style="display:flex;align-items:baseline;gap:.5rem">
              <b>${esc(c.name)}</b>
              <span class="muted" style="font-size:var(--t1)">${N.group(c.groups_count)} · ${N.member(c.members)} · ${N.sess(c.sessions)}</span>
              <b style="margin-inline-start:auto;color:var(--brand)">${c.marks ? pct(c.presents, c.marks) + '٪' : '—'}</b>
            </div>
            ${bar(c.presents, c.marks)}
          </div>`).join('')}</div>` : empty('لا بيانات بعد')}
        <p class="muted" style="margin:.8rem 0 0;font-size:var(--t1)">كلّ نادٍ يُقاس على تقدّمه هو، بلا مقارنة بغيره.</p>
      </div>` : ''}

      <div class="card"><header><h3>الأفواج</h3></header>
        ${r.groups.length ? `<div class="tw"><table class="lite"><thead><tr>
          <th>النادي</th><th>الفوج</th><th>المستوى</th><th class="num">المتربّون</th><th class="num">الحصص</th>
          <th class="num">الحضور</th><th style="width:130px">المؤشّر</th><th>آخر حصة</th></tr></thead><tbody>
          ${r.groups.map(g => `<tr>
            <td class="muted lx">${esc(g.club_name)}</td>
            <td class="l1"><button class="btn-link" data-go="group" data-arg="${g.id}">${esc(g.name)}</button><small class="on-ph">${esc([M.state.clubs.length > 1 ? g.club_name : '', M.memCount ? M.memCount(g.members_count) : g.members_count, M.countAr(g.sessions_count, 'حصّة واحدة', 'حصّتان', 'حصص', 'حصّة')].filter(Boolean).join(' · '))}</small></td>
            <td class="lx">${g.level ? `<span class="tag">${esc(g.level)}</span>` : '—'}</td>
            <td class="num lx">${g.members_count}</td><td class="num lx">${g.sessions_count}</td>
            <td class="num le"><b>${g.marks ? pct(g.presents, g.marks) + '٪' : '—'}</b></td>
            <td class="lx">${bar(g.presents, g.marks)}</td>
            <td class="muted lx">${esc(M.dt(g.last_session) || '—')}</td></tr>`).join('')}
        </tbody></table></div>` : empty('لا أفواج بعد', '', 'group')}
      </div>

      <div class="grid g2">
        <div class="card"><header><h3>اتّجاه الحضور</h3></header>${M.lineChart(r.trend, { label: 'الحضور' })}</div>
        <div class="card"><header><h3>وِرد المحاسبة</h3></header>
          ${r.wardN ? M.barChart(r.ward) : empty('لم يُسجَّل الوِرد بعد', 'يظهر المعدّل حين يسجّل المربّي وِرد المتربّين في الحصة.')}</div>
      </div>`;

    if ($('#mper')) $('#mper').onchange = (e) => { sessionStorage.setItem('mr_all', e.target.value); M.render(); };
    if ($('#mr-all')) $('#mr-all').onclick = () => saveMonthly(monthly, `التقارير الشهرية · ${allP.find(x => x.key === mkey)?.name || ''}`);
    $$('[data-mr]').forEach(b => b.onclick = () => { sessionStorage.setItem('mr_' + b.dataset.mr, mkey); M.go('monthly', b.dataset.mr); });
    $('#apply').onclick = () => {
      if (!$('#from').validity.valid || !$('#to').validity.valid) return toast('أكمل التاريخ: اليوم والشهر والسنة', 'err');
      if ($('#from').value && $('#to').value && $('#from').value > $('#to').value) return toast('تاريخ «من» بعد تاريخ «إلى»', 'err');
      sessionStorage.setItem('r_set', '1'); sessionStorage.setItem('r_from', $('#from').value);
      sessionStorage.setItem('r_to', $('#to').value); M.render();
    };
    $('[name=rng]', view).onchange = (e) => { const k = e.target.value, x = RNG[k];
      if (k === 'own') return $$('[data-own]', view).forEach(y => { y.hidden = false; });
      sessionStorage.setItem('r_set', '1'); sessionStorage.setItem('r_from', x ? x[1] : ''); sessionStorage.setItem('r_to', x ? x[2] : ''); M.render(); };
    capRows(view);
    $('#csv').onclick = () => M.saveCsv('تقرير-الأفواج.csv', r.groups.map(g => ({
      'النادي': g.club_name, 'الفوج': g.name, 'المستوى': g.level, 'الجنس': g.gender,
      'المتربّون': g.members_count, 'الحصص': g.sessions_count,
      'نسبة الحضور': g.marks ? pct(g.presents, g.marks) + '%' : '', 'آخر حصة': g.last_session || ''
    })));
  });

  const BACKUP_SIZE = (b) => Object.values(b?.data || {}).reduce((a, x) => a + (Array.isArray(x) ? x.length : 0), 0);


  /* مزامنة نسخة Claude مع نسخة التثبيت (السحابة) — للمالك عبر موصّل Supabase */
  async function syncCard(slot) {
    if (!slot) return;
    let info;
    try { info = await M.syncInfo(); } catch { return; }
    const when = (m) => m?.at ? new Date(m.at).toLocaleString('ar-DZ', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    const sum = (m) => m ? `آخر مزامنة: ${esc(when(m))} · جُلب ${m.pulled || 0}، ورُفع ${m.pushed || 0}${m.conflicts ? `، وتعارض ${m.conflicts} (قُدّمت فيه نسخة التثبيت)` : ''}.` : 'لم تُجرَ مزامنة بعد.';
    slot.innerHTML = `<div class="card sync-card"><header><h3>${icon('spark')} مزامنة النسختين</h3>
      ${info.can ? `<div class="sp"><button class="btn-s" id="sync-go">زامن الآن</button></div>` : ''}</header>
      <p class="muted" style="margin-top:0">تجعل بيانات هذه النسخة ونسخة التثبيت (الهاتف والحاسوب) واحدة:
      ما أُضيف أو عُدّل أو حُذف في إحداهما ينتقل إلى الأخرى، وإذا عُدّل السجلّ نفسه في الجهتين قُدّمت نسخة التثبيت.
      لا تُنقل الصلاحيات ولا طلبات الدخول، فلكلّ نسخة حساباتها.</p>
      ${info.can ? `<div class="msg ${M.state.syncAuto === 'err' ? 'err' : 'info'}" id="sync-msg">${M.state.syncAuto === 'run' ? 'المزامنة التلقائية جارية…'
          : M.state.syncAuto === 'err' ? 'تعذّرت المزامنة التلقائية عند الفتح: ' + esc(M.state.syncErr || '') : sum(info.meta)}</div>
        <p class="muted" style="margin:.6rem 0 0;font-size:var(--t2)">تجري المزامنة تلقائيًا كلّما فتحتَ هذه النسخة، واضغط «زامن الآن» بعد أيّ تعديل تريد أن يصل إلى الجميع في الحال.</p>`
        : `<div class="msg info">تحتاج المزامنة إلى موصّل <b>Supabase</b> في حسابك على Claude:
          افتح الإعدادات ← الموصّلات (Connectors)، واربط Supabase بالحساب الذي أنشأت به نسخة التثبيت، ثمّ أعد فتح هذه الصفحة.</div>`}
    </div>`;
    const go = $('#sync-go', slot); if (!go) return;
    go.onclick = async () => {
      const msg = $('#sync-msg', slot);
      go.disabled = true; msg.className = 'msg info';
      try {
        const st = await M.syncSupabase((t) => { msg.textContent = t; });
        const parts = [];
        if (st.pulled) parts.push(`جُلب من نسخة التثبيت ${st.pulled}`);
        if (st.pushed) parts.push(`رُفع إليها ${st.pushed}`);
        if (st.deletedHere) parts.push(`حُذف هنا ${st.deletedHere}`);
        if (st.deletedThere) parts.push(`حُذف هناك ${st.deletedThere}`);
        if (st.conflicts) parts.push(`تعارض ${st.conflicts} قُدّمت فيه نسخة التثبيت`);
        if (st.skipped) parts.push(`تُرك ${st.skipped} لكبر حجمه أو لاسم غير صالح`);
        msg.className = 'msg ok';
        msg.textContent = parts.length ? 'تمّت المزامنة: ' + parts.join('، ') + '.' : 'النسختان متطابقتان، لا جديد.';
        toast('تمّت المزامنة');
      } catch (e) {
        msg.className = 'msg err'; msg.textContent = e.message || 'تعذّرت المزامنة';
      } finally { go.disabled = false; }
    };
  }

  /* ===================== الإعدادات ===================== */
  M.route('settings', async (view) => {
    const ward = M.state.ward;
    view.innerHTML = head('الإعدادات', 'المحاور وبنود وِرد المحاسبة') + `
      <div id="sync-slot"></div>
      ${M.state.admin && window.MurtaqaCloud?.adminLog ? `<details class="card" id="log-c"><summary><b>سجلّ الإدارة</b> <span class="muted">من غيّر الصلاحيات والهيكل، ومن حذف</span></summary><div id="log-b"><p class="muted">نقرأ السجلّ…</p></div></details>` : ''}
      <div class="card"><header><h3>المحاور</h3>
        ${M.readOnly() ? '' : `<div class="sp"><button class="btn-2 btn-s" id="add-axis">${icon('plus')} محور</button></div>`}</header>
        <p class="muted" style="margin-top:0">تظهر في قوائم المادّتين عند تسجيل الحصة.</p>
        <div class="chips">${M.state.axes.map(a => `<span class="tag" style="padding:.25rem .6rem">${esc(a.name)}
          ${M.readOnly() ? '' : `<button class="btn-link bad btn-s" data-ax="${a.id}" aria-label="إخفاء محور ${esc(a.name)}" style="padding:0 .2rem">×</button>`}</span>`).join('')}</div>
      </div>

      <div class="card"><header><h3>بنود وِرد المحاسبة</h3>
        ${M.readOnly() ? '' : `<div class="sp"><button class="btn-2 btn-s" id="add-ward">${icon('plus')} بند</button>
          <button class="btn-2 btn-s" id="reset-ward">استرجاع الافتراضي</button></div>`}</header>
        <p class="muted" style="margin-top:0">سمِّ البند كما تريد، وحدّد الفئات التي يظهر فيها وطريقة محاسبته:
        <b>يوميّ</b> يُعلَّم في أيام الأسبوع السبعة التي تسبق الحصة (حصة الثلاثاء تحاسب من الأربعاء إلى الثلاثاء)،
        و<b>بالنسبة</b> تُكتب نسبته المئويّة عن الأسبوع كلّه، و<b>بالتقدير</b> يُقدَّر مرّة في الأسبوع.</p>
        <div class="tw"><table class="stack st1 tight"><thead><tr><th>البند</th><th>الطريقة</th><th>الفئات</th>${M.readOnly() ? '' : '<th></th>'}</tr></thead><tbody>
          ${ward.map((w, i) => `<tr>
            <td><b>${esc(w.label)}</b></td>
            <td class="nl">${M.modeOf(w) === 'daily' ? '<span class="tag">يوميّ، من 7 أيام</span>' : M.modeOf(w) === 'percent' ? '<span class="tag gold">بالنسبة المئويّة</span>' : '<span class="tag mut">بالتقدير</span>'}</td>
            <td>${(w.levels || ['بنيان', 'رواسي', 'رسوخ']).map(l => `<span class="tag">${esc(l)}</span>`).join(' ')}</td>
            ${M.readOnly() ? '' : `<td style="white-space:nowrap">
              <button class="btn-link" data-wed="${i}">تعديل</button>
              <button class="btn-link bad" data-wdel="${i}">حذف</button></td>`}
          </tr>`).join('')}
        </tbody></table></div>
        <div class="scale-set"><span class="muted">درجات التقدير، من الأعلى:</span>
          <span class="chips">${(M.state.scale || M.SCALE_DEFAULT).slice().reverse().map(l => `<span class="tag">${esc(l)}</span>`).join('')}</span>
          ${M.readOnly() ? '' : '<button class="btn-link" id="edit-scale">تعديل الدرجات</button>'}</div>
      </div>

      <div class="card" id="off-c"><header><h3>العطل</h3>
        ${M.readOnly() ? '' : `<div class="sp"><button class="btn-2 btn-s" id="add-off">${icon('plus')} عطلة</button></div>`}</header>
        <p class="muted" style="margin-top:0">في أيّامها لا يُذكَّر أحد بحصّة ولا تُحسب عليه، ولا تنقص من انتظام الأفواج.</p>
        ${(M.state.off || []).length ? `<ul class="skip-l">${M.state.off.map(h => `<li><span><b>${esc(h.name)}</b> · من ${esc(M.dt(h.from, 1))} إلى ${esc(M.dt(h.to, 1))}${h.zad ? '' : ' <span class="tag">الحلقات مستمرّة</span>'}</span>${M.readOnly() ? '' : `<button type="button" class="btn-link bad" data-offdel="${esc(h.id)}">حذف</button>`}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0">لا عطل محدَّدة بعد.</p>'}
      </div>

      <div class="card" id="live-c"><header><h3>المعايشة</h3></header>
        <p class="muted" style="margin-top:0">كم مرّة يُستحبّ أن يعايش المربّي فوجه في الشهر؟ ولرمضان عدده، ولا يكون أقلّ من غيره. وهو عدد للتذكير، لا يُحاسب عليه أحد.</p>
        <div class="row">${field('في الشهر المعتاد', 'live_m', { type: 'number', min: 0, max: 12, value: M.state.live.m })}${field('في رمضان', 'live_r', { type: 'number', min: 0, max: 12, value: M.state.live.r })}</div>
        ${M.readOnly() ? '' : '<button class="btn-2 btn-s" id="live-s">حفظ</button>'}
      </div>

      <div class="card"><header><h3>التاريخ الهجريّ</h3></header>
        <p class="muted" style="margin-top:0">يُكتب تلقائيًّا تحت كلّ خانة تاريخ فور ضبط الميلاديّ، بحساب تقويم أمّ القرى. فإن خالف الرؤية المعلنة في بلدك فاضبطه من هنا، ويسري على المنظومة كلّها.</p>
        <div class="row" style="align-items:end">${select('الضبط', 'hijri', [{ v: -2, t: 'أنقص يومين' }, { v: -1, t: 'أنقص يومًا' }, { v: 0, t: 'كما في الحساب' }, { v: 1, t: 'زد يومًا' }, { v: 2, t: 'زد يومين' }], M.state.hijri || 0)}
          <p style="margin:0 0 .9rem">اليوم: <b id="hj-now">${esc(M.hijri(today()))}</b></p></div></div>

      <div class="card"><header><h3>النسخة الاحتياطية</h3></header>
        <p class="muted" style="margin-top:0">نزّل نسخة كاملة من البيانات في ملفّ واحد، واحفظها عندك. وهي نفسها الجسر إلى النسخة المستقلّة (الرابط الخاصّ).
        الاسترجاع يضيف ما في الملفّ ويُحدّث المتطابق، ولا يحذف شيئًا قائمًا. الصلاحيات لا تدخل في النسخة.</p>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button id="bk-out">${icon('download')} تنزيل نسخة كاملة</button>
          <label class="btn btn-2" style="cursor:pointer">استرجاع من ملفّ<input type="file" id="bk-in" accept=".json,application/json" hidden></label>
        </div>
      </div>

      <div class="card"><header><h3>عن هذه النسخة</h3></header>
        <table style="font-size:var(--t2)"><tbody>
          <tr><th>المستخدم</th><td>${esc(M.state.user.full_name)}</td></tr>
          <tr><th>الصلاحية</th><td>${esc(M.state.user.role_label)}</td></tr>
          <tr><th>النوادي / الأفواج</th><td>${M.state.clubs.length} / ${M.state.groups.length}</td></tr>
        </tbody></table>
        <p class="muted" style="margin-bottom:0">تُفتح بالرابط من أيّ جهاز بلا تنزيل، والبيانات محفوظة
        في قاعدة بيانات التطبيق وتبقى بعد إغلاق الصفحة.</p>
      </div>`;
    const lc = $('#log-c', view);
    if (lc) lc.ontoggle = async () => {
      if (!lc.open || lc.dataset.done) return; lc.dataset.done = 1;
      const C = { access: 'صلاحية', access_requests: 'طلب دخول', clubs: 'نادي', groups: 'فوج', members: 'متربٍّ', staff: 'بطاقة مربٍّ', sessions: 'حصّة', axes: 'محور', visits: 'استمارة نزول', activities: 'نشاط', meetings: 'اجتماع', lessons: 'درس', config: 'إعدادات الورد', guide: 'دليل النادي' };
      const O = { insert: 'أضاف', update: 'عدّل', delete: 'حذف' };
      const F = { name: 'الاسم', role: 'الصفة', roles: 'الصفات', club_id: 'النادي', group_ids: 'الأفواج', group_id: 'الفوج', modules: 'المشاريع', status: 'الحالة', meeting_day: 'يوم اللقاء', meeting_time: 'التوقيت', place: 'المكان', level: 'المستوى', commune: 'البلدية', notes: 'الملاحظات', items: 'البنود', scale: 'سلّم التقدير', account_id: 'الحساب المرتبط' };
      const el = $('#log-b', view);
      try {
        const rows = await window.MurtaqaCloud.adminLog();
        el.innerHTML = rows.length ? `<ul class="rdy">${rows.map(r => { const f = [...new Set((r.fields || []).map(k => F[k]).filter(Boolean))]; const d = new Date(r.at);
          return `<li class="${r.op === 'delete' ? 'no' : 'ok'}"><span><b>${esc(r.who)}</b> ${O[r.op]} ${esc(C[r.col] || r.col)}${r.label && r.label !== r.who ? ` «${esc(r.label)}»` : ''}${f.length ? ` <span class="muted">(${esc(f.join('، '))})</span>` : ''}
            <small>${esc(M.dt(M.isoOf ? M.isoOf(d) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`))} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</small></span></li>`; }).join('')}</ul>
          <p class="muted" style="font-size:var(--t1)">يُحفظ السجلّ ستّة أشهر. وتُسجَّل فيه أسماء الخانات التي تغيّرت لا قيمها.</p>` : '<p class="muted">لا شيء بعد. يبدأ السجلّ من يوم تفعيله، ولا يعرف ما قبله.</p>';
      } catch (e) { delete lc.dataset.done; el.innerHTML = `<p class="muted">تعذّرت قراءة السجلّ: ${esc(e.message)}</p>`; }
    };
    if (M.state.admin && !window.MurtaqaCloud && M.syncInfo) syncCard($('#sync-slot', view));

    const saveWard = async (items) => { await api.put('/config/ward', { items }); await M.loadRefs(); M.render(); toast('حُفظ'); };
    const wardForm = (w = {}) => field('اسم البند', 'label', { value: w.label, required: true }) +
      select('طريقة المحاسبة', 'mode', [{ v: 'daily', t: 'يوميّ، من 7 أيام' }, { v: 'percent', t: 'بالنسبة المئويّة عن الأسبوع' }, { v: 'scale', t: 'بالتقدير (كثير جدًّا، جيّد، قليل)' }], M.modeOf(w)) +
      `<div class="field"><label>الفئات</label><div class="chips">
        ${['بنيان', 'رواسي', 'رسوخ'].map(l => `<label class="chip" style="cursor:pointer">
          <input type="checkbox" name="lv_${l}" ${(w.levels || ['بنيان', 'رواسي', 'رسوخ']).includes(l) ? 'checked' : ''}
            style="width:auto;margin-inline-end:.25rem"> ${l}</label>`).join('')}</div></div>`;
    const levelsFrom = (v) => { const xs = ['بنيان', 'رواسي', 'رسوخ'].filter(l => v['lv_' + l]); if (!xs.length) throw new Error('اختر فئة واحدة على الأقلّ، وإلّا لم يظهر البند لأحد.'); return xs; };

    if ($('#add-axis')) $('#add-axis').onclick = () => modal({ title: 'إضافة محور', body: field('اسم المحور', 'name'),
      actions: [{ label: 'حفظ', run: async (b) => { await api.post('/axes', vals(b)); await M.loadRefs(); M.render(); } }] });
    $$('[data-ax]').forEach(b => b.onclick = async () => {
      if (!(await M.confirmBox('إخفاء هذا المحور من القوائم؟'))) return;
      await api.del('/axes/' + b.dataset.ax); await M.loadRefs(); M.render();
    });
    if ($('#add-ward')) $('#add-ward').onclick = () => modal({ title: 'إضافة بند', body: wardForm(),
      actions: [{ label: 'حفظ', run: async (b) => {
        const v = vals(b);
        if (!v.label?.trim()) throw new Error('اسم البند مطلوب');
        await saveWard([...ward, { key: 'w' + Date.now().toString(36), label: v.label.trim(), levels: levelsFrom(v), mode: v.mode }]);
      } }] });
    $$('[data-wed]').forEach(b => b.onclick = () => {
      const i = Number(b.dataset.wed), w = ward[i];
      modal({ title: 'تعديل بند', body: wardForm(w), actions: [{ label: 'حفظ', run: async (bd) => {
        const v = vals(bd);
        const next = ward.map((x, j) => j === i ? { ...x, label: v.label.trim() || x.label, levels: levelsFrom(v), mode: v.mode } : x);
        await saveWard(next);
      } }] });
    });
    const saveOff = async (off, t) => { await api.put('/config/ward', { off }); await M.loadRefs(); M.render(); toast(t); };
    if ($('#add-off', view)) $('#add-off', view).onclick = () => modal({ title: 'عطلة جديدة', body: M.season.offChips() + field('اسمها', 'name', { placeholder: 'مثال: عطلة الشتاء', required: true }) +
        M.span({ start: 'from', end: 'to', from: today(), many: true, ask: 'مدّة العطلة' }) + select('الحلقات القرآنيّة', 'zad', [{ v: '1', t: 'تتوقّف هي أيضًا' }, { v: '', t: 'مستمرّة في العطلة' }], '1'),
      onOpen: (b) => M.season.offWire(b),
      actions: [{ label: 'حفظ', run: async (b) => { const v = vals(b), n = String(v.name || '').trim(); if ($('[data-span] [data-sv=one]', b).classList.contains('on')) v.to = v.from; if (!n) throw new Error('اكتب اسم العطلة'); if (!M.isDate(v.from) || !M.isDate(v.to)) throw new Error('حدّد التاريخين');
        if (v.to < v.from) throw new Error('نهاية العطلة قبل بدايتها'); if ((new Date(v.to) - new Date(v.from)) / 864e5 > 120) throw new Error('العطلة أطول من أربعة أشهر، راجع التاريخين');
        await saveOff([...(M.state.off || []), { name: n, from: v.from, to: v.to, zad: v.zad ? 1 : 0 }], 'حُفظت العطلة'); } }] });
    $$('[data-offdel]', view).forEach(b => b.onclick = async () => { const h = M.state.off.find(x => x.id === b.dataset.offdel);
      if (await M.confirmBox(`حذف «${h.name}»؟ تعود مواعيدها إلى التذكير والحساب.`, { yes: 'احذفها' })) await saveOff(M.state.off.filter(x => x !== h), 'حُذفت'); });
    const lv = $('#live-s', view); if (lv) lv.onclick = async () => { const v = vals($('#live-c', view)); if (+v.live_r < +v.live_m) return toast('عدد رمضان لا يكون أقلّ من عدد الشهر المعتاد', 'err');
      try { await api.put('/config/ward', { live: { m: v.live_m, r: v.live_r } }); await M.loadRefs(); toast('حُفظ'); M.render(); } catch (e) { toast(e.message, 'err'); } };
    const hs = $('[name=hijri]', view);
    if (hs) { hs.disabled = M.readOnly(); hs.onchange = async () => {
      try { await api.put('/config/ward', { hijri: +hs.value }); await M.loadRefs(); $('#hj-now', view).textContent = M.hijri(today()); toast('حُفظ'); }
      catch (e) { toast(e.message, 'err'); hs.value = M.state.hijri || 0; } }; }
    if ($('#edit-scale')) $('#edit-scale').onclick = () => modal({ title: 'درجات التقدير',
      body: `<p class="muted" style="margin-top:0">اكتب الدرجات من الأعلى إلى الأدنى، تفصل بينها فاصلة. آخرها يعني «لم يُنجَز».
        تغيير عدد الدرجات يُعيد قراءة التقديرات السابقة على السلّم الجديد.</p>` +
        field('الدرجات', 'scale', { value: (M.state.scale || M.SCALE_DEFAULT).slice().reverse().join('، ') }),
      actions: [{ label: 'حفظ', run: async (b) => {
        const list = String(vals(b).scale || '').split(/[,،]/).map(x => x.trim()).filter(Boolean);
        if (list.length < 2) throw new Error('درجتان على الأقلّ');
        await api.put('/config/ward', { scale: list.reverse() }); await M.loadRefs(); M.render(); toast('حُفظ');
      } }] });
    $$('[data-wdel]').forEach(b => b.onclick = async () => {
      if (!(await M.confirmBox('حذف هذا البند؟ لن تُحذف التسجيلات السابقة.'))) return;
      await saveWard(ward.filter((_, j) => j !== Number(b.dataset.wdel)));
    });
    $('#bk-out').onclick = async (e) => {
      e.target.disabled = true;
      try {
        const data = await api.get('/backup');
        await M.saveFile(`مرتقى-نسخة-${M.today()}.json`, JSON.stringify(data, null, 1));
      } catch (err) { toast(err.message, 'err'); }
      e.target.disabled = false;
    };
    $('#bk-in').onchange = async (e) => {
      const f = e.target.files?.[0]; e.target.value = '';
      if (!f) return;
      let body;
      try { body = JSON.parse(await f.text()); } catch { return toast('الملفّ غير مقروء', 'err'); }
      if (body?.app !== 'murtaqa' || !body.data || typeof body.data !== 'object') return toast('هذا الملفّ ليس نسخة من مُرتقى', 'err');
      const n = BACKUP_SIZE(body);
      if (!n) return toast('لا سجلّات في هذه النسخة', 'err');
      if (!(await M.confirmBox(`استرجاع ${n} سجلّ من نسخة ${body?.exported || ''}؟ يُحدَّث المتطابق ولا يُحذف شيء.`))) return;
      try { const r = await api.post('/backup', body); await M.loadRefs(); M.render(); toast(`استُرجع ${M.countAr(r.count, 'سجلّ واحد', 'سجلّان', 'سجلّات', 'سجلًّا')}`); }
      catch (err) { toast(err.message, 'err'); }
    };
    if ($('#reset-ward')) $('#reset-ward').onclick = async () => {
      const lost = ward.filter(w => !M.WARD_DEFAULT.some(d => d.key === w.key)).map(w => `«${w.label}»`);
      if (!(await M.confirmBox(`استرجاع البنود الافتراضيّة؟ يزول ما غيّرته في أسمائها وطرقها${lost.length ? `، وتُحذف البنود التي أضفتها: ${lost.join('، ')}` : ''}. وتبقى التسجيلات السابقة.`))) return;
      await saveWard(M.WARD_DEFAULT);
    };
  });
})();
