/* مُرتقى — مكتب النادي
   مأخوذ من «دليل إدارة النادي التربوي»: لكلّ عضو في مكتب النادي صفته ومهامّه، وتجتمع أعمالهم في:
   مكتبي، دليل النادي (يُحرَّر ويُطوَّر)، ميثاق العضو، الاجتماعات بمحاضرها وقراراتها، بطاقة النشاط (طريقة واحدة لكلّ المشاريع)،
   تقارير المكتب الشهرية والتقرير العام، الإعلام (قناة تلغرام)، والمداومة. */
(() => {
  const M = Murtaqa;
  const { esc, $, $$, today, icon, toast, modal, field, area, select, vals, nz } = M;
  const st = () => M.state;
  const S = (v, max = 600) => (v == null || String(v).trim() === '' ? null : String(v).trim().slice(0, max));
  const D = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
  const T = (v) => (/^\d{1,2}:\d{2}$/.test(v || '') ? v : null);
  const has = (r) => M.has(r);
  const me = () => st().user?.full_name || '';
  const myId = () => st().myId || null;
  const live = () => !st().suspended && st().writable;
  const lines = (v, max = 40) => String(v || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, max);
  const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const ym = (d = today()) => String(d).slice(0, 7);
  const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayName = (d) => { try { return AR_DAYS[new Date(d + 'T00:00:00').getDay()]; } catch { return ''; } };
  // التاريخ معزول الاتّجاه حتى لا ينقلب في سطر عربي
  const dt = (d) => /^\d{4}-\d{2}-\d{2}/.test(d || '') ? M.dt(d) : d ? '\u2066' + d + '\u2069' : '';
  const paintState = (d) => { const x = $('#m-state'); if (x) { x.textContent = d ? 'لم يُحفظ بعد' : 'حُفظ'; x.className = 'tag ' + (d ? 'warn' : 'ok'); } };
  const dLong = (d) => d ? `${dayName(d)} ${dt(d)}` : '—';
  const dFull = (d) => d ? M.withHijri(dLong(d), d) : '—';

  const head = (title, sub, actions = '') => `<div class="phead">
    <div><h1>${esc(title)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
    ${actions ? `<div class="sp">${actions}</div>` : ''}</div>`;
  const empty = (t, s, add) => `<div class="empty"><b>${esc(t)}</b>${esc(s || '')}${add ? M.addBtn(add, s) : ''}</div>`;
  const stat = (k, v, s = '', cls = '') => `<div class="stat ${cls}"><div class="k">${esc(k)}</div><div class="v">${esc(String(v))}</div>${s ? `<div class="s">${esc(s)}</div>` : ''}</div>`;
  const card = (title, body, { ic = '', actions = '', id = '' } = {}) => `<div class="card"${id ? ` id="${id}"` : ''}><header><h2>${ic ? icon(ic) : ''}${esc(title)}</h2>${actions ? `<div class="sp">${actions}</div>` : ''}</header>${body}</div>`;
  const chip = (attr, v, cur, t) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-${attr}="${esc(v)}">${t}</button>`;
  const copyText = async (txt) => {
    try { await navigator.clipboard.writeText(txt); toast('نُسخ النصّ'); }
    catch { modal({ title: 'انسخ النصّ', body: `<textarea style="min-height:12rem" readonly aria-label="النصّ">${esc(txt)}</textarea>` }); }
  };
  const openPrint = (title, body) => {
    const w = window.open('', '_blank');
    if (!w) return M.saveFile(title + '.html', M.printable(title, body));
    w.document.write(M.printable(title, body)); w.document.close(); setTimeout(() => w.print(), 300);
  };

  /* ---------- الصفات ---------- */
  const POSTS = {
    club_manager: { t: 'رئيس النادي', ic: 'building', links: [['meetings', 'الاجتماعات'], ['activities', 'رزنامة الأنشطة واعتمادها'], ['awtad', 'أوتاد'], ['creports', 'التقرير العام'], ['ceval', 'تقييم النادي'], ['cell', 'الخليّة']] },
    club_followup: { t: 'مسؤول المتابعة', ic: 'path', links: [['cell', 'تقرير المتابعة'], ['dashboard', 'لوحة الأفواج'], ['visits', 'النزول الميداني'], ['tasks', 'متابعة المتربّين']] },
    secretary: { t: 'مسؤول الإدارة', ic: 'clip', links: [['meetings', 'الاجتماعات والمحاضر'], ['creports', 'التقرير الإداري'], ['duty', 'جدول المداومة']] },
    activities: { t: 'مسؤول الأنشطة', sub: 'ممثّل أوتاد في النادي', ic: 'flag', links: [['awtad', 'أوتاد: النشاطات والرحلات'], ['activities', 'رزنامة الأنشطة'], ['creports', 'تقرير الأنشطة']] },
    media: { t: 'مسؤول الإعلام', ic: 'send', links: [['tg', 'الإعلام وقناة تلغرام'], ['creports', 'الحصيلة الإعلامية']] },
    sabili_lead: { t: 'مسؤول هذه سبيلي', ic: 'compass', links: [['sabili', 'هذه سبيلي'], ['activities', 'المبادرات'], ['creports', 'تقرير هذه سبيلي']] },
    training: { t: 'مسؤول التكوين', ic: 'lamp', links: [['rawahil', 'مدرسة الرواحل'], ['creports', 'تقرير التكوين']] },
    duty: { t: 'المداوم', ic: 'key', links: [['duty', 'المداومة']] }
  };
  if (!M.MEDIA) delete POSTS.media;
  else if (!M.MEDIA_TRACK) POSTS.media.links = [['tg', 'الإعلام وقناة تلغرام']];
  const POST_KEYS = Object.keys(POSTS);
  const myPosts = () => POST_KEYS.filter(has);
  const isTop = () => st().admin || has('followup');
  const clubsMine = () => isTop() ? st().clubs : st().clubs.filter(c => c.id === st().user?.club_id);
  const curClub = () => {
    const list = clubsMine(), k = sessionStorage.getItem('mq-oclub');
    return (list.find(c => c.id === k) || list[0])?.id || null;
  };
  const clubPicker = () => {
    const list = clubsMine(); if (list.length < 2) return '';
    const cur = curClub();
    return `<div class="chips" style="margin-bottom:.8rem">${list.map(c => chip('oclub', c.id, cur, esc(c.name))).join('')}</div>`;
  };
  const bindClubPicker = (root) => $$('[data-oclub]', root).forEach(b => b.onclick = () => M.leave(() => { sessionStorage.setItem('mq-oclub', b.dataset.oclub); M.render(); }));
  const mine = (cid) => M.myClub(cid);
  const isHead = (cid) => live() && mine(cid) && (isTop() || has('club_manager'));
  /* من عليه عمل رئيس النادي فعلًا: رئيسه، والإدارة. أمّا المتابع المركزي فله القدرة عليه في كلّ نادٍ،
     ولا يصير عملَه إلّا في نادٍ بلا رئيس؛ وإلّا امتلأت «مهامّي» عنده بشؤون الرؤساء. */
  const centralOnly = (cid) => !st().admin && has('followup') && !(has('club_manager') && !!cid && st().user?.club_id === cid);
  const leads = (cid, off) => isHead(cid) && (!centralOnly(cid) || !off.club_manager.length);
  async function leadsOf() {
    if (st().admin || !has('followup')) return isHead;
    const headed = new Set((await M.rowsOf('access')).filter(a => a.status !== 'suspended' && M.rolesOf(a).includes('club_manager')).map(a => a.club_id));
    return (cid) => isHead(cid) && (!centralOnly(cid) || !headed.has(cid));
  }
  const canMeet = (cid) => live() && mine(cid) && (isTop() || ['club_manager', 'club_followup', 'secretary'].some(has));
  const canTg = (cid) => M.MEDIA && live() && mine(cid) && (isTop() || ['club_manager', 'media'].some(has));
  const canDutyWrite = (cid) => live() && mine(cid) && (isTop() || ['club_manager', 'secretary', 'duty'].some(has));
  const canDutyRead = (cid) => mine(cid) && (isTop() || ['club_manager', 'secretary', 'duty'].some(has));
  const canEditGuide = () => live() && isTop();

  // أعضاء مكتب النادي من حساباتهم
  async function officeOf(cid) {
    const acc = (await M.rowsOf('access')).filter(a => a.status !== 'suspended');
    const out = {};
    for (const k of POST_KEYS) out[k] = acc.filter(a => a.club_id === cid && M.rolesOf(a).includes(k)).map(a => ({ id: a.id, name: a.name || a.account_name || '—', ...(k === 'club_manager' && M.isDeputy(a) ? { dep: true } : {}) })).sort((a, b) => !!a.dep - !!b.dep);   // الرئيس أوّلًا ثمّ نائبه
    return out;
  }
  const peopleOf = (off) => {
    const list = [];
    for (const k of POST_KEYS) for (const p of off[k]) {
      const x = list.find(y => y.id === p.id);
      const q = p.dep ? 'club_deputy' : k;
      if (x) x.posts.push(q); else list.push({ ...p, posts: [q] });
    }
    return list;
  };
  const postsTxt = (ks) => ks.map(k => POSTS[k]?.t || M.ROLES[k] || k).join('، ');

  async function addTask(o) {
    const id = M.uid();
    await M.docOf('tasks', id).set(M.clean({ kind: 'office', status: M.TASK_OPEN, created: today(), created_by: me(), by_id: myId(),
      due: D(o.due) || M.daysAgo(-7), club_id: o.club_id, title: S(o.title, 300), note: S(o.note, 1000), reason: S(o.reason, 200),
      assignee_id: S(o.assignee_id, 80), assignee_name: S(o.assignee_name, 120) || 'رئيس النادي',
      source: o.source || 'meeting', meeting_id: o.meeting_id || null, meeting_title: S(o.meeting_title, 160) }));
    return id;
  }

  /* ===================== دليل النادي ===================== */
  const guideMemo = { v: null, t: 0 };
  async function guideLoad(force) {
    if (!force && guideMemo.v && Date.now() - guideMemo.t < 30000) return guideMemo.v;
    const g = await M.oneOf('guide', 'club').catch(() => null);
    guideMemo.v = g; guideMemo.t = Date.now();
    return g;
  }
  const charterOf = (g) => {
    for (const s of g?.sections || []) for (const p of s.parts || []) if (p.kind === 'charter') return { section: s, part: p };
    return null;
  };
  const hashOf = (txt) => { let h = 5381; for (let i = 0; i < txt.length; i++) h = ((h << 5) + h + txt.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const charterVer = (g) => { const c = charterOf(g); return c ? hashOf(c.part.items.join('\n')) : null; };
  const postItems = (g, post) => {
    const out = [];
    for (const s of g?.sections || []) for (const p of s.parts || []) if (p.post === post) out.push(p);
    return out;
  };
  const SKELETON = () => ({ title: 'دليل إدارة النادي التربوي', sub: '', sections: [
    { id: M.uid(), title: 'هويّة النادي وأهدافه', intro: '', parts: [{ id: M.uid(), title: 'أهداف النادي', items: [] }] },
    { id: M.uid(), title: 'مهامّ أعضاء إدارة النادي', intro: '', parts: POST_KEYS.map(k => ({ id: M.uid(), title: POSTS[k].t, post: k, items: [] })) },
    { id: M.uid(), title: 'الاجتماعات والتقارير', intro: '', parts: [] },
    { id: M.uid(), title: 'ميثاق عضو إدارة النادي', intro: 'يلتزم كلّ عضو بما يأتي:', parts: [{ id: M.uid(), title: 'بنود الميثاق', kind: 'charter', items: [] }] }
  ] });
  // ما في الدليل عن الإعلام يُخفى ما دام موقوفًا، ويبقى في الوثيقة
  const partsOf = (s) => (s.parts || []).filter(p => M.MEDIA || p.post !== 'media').map(p => M.MEDIA ? p : { ...p, items: (p.items || []).filter(x => !/^\s*التقرير الإعلامي/.test(x)) });
  const numList = (items) => `<ol class="og-list">${items.map((x, i) => `<li><b>${String(i + 1).padStart(2, '0')}</b><span>${esc(x)}</span></li>`).join('')}</ol>`;
  const paras = (t) => lines(t, 30).map(x => `<p>${esc(x)}</p>`).join('');

  async function saveGuide(g, note) {
    const next = { ...g }; delete next.id;
    next.updated = today(); next.updated_by = me();
    next.history = [{ at: today(), by: me(), note }, ...(g.history || [])].slice(0, 40);
    await M.docOf('guide', 'club').set(M.clean(next));
    guideMemo.v = null;
  }

  M.route('guide', async (view) => {
    const g = await guideLoad(true);
    const edit = canEditGuide();
    const notes = edit ? (await M.rowsOf('guide_notes')).filter(n => n.status !== 'done').sort((a, b) => String(b.at).localeCompare(String(a.at))) : [];
    if (!g) {
      view.innerHTML = head('دليل النادي', 'الوثيقة التنظيمية التي تضبط مسؤوليات إدارة النادي') +
        (edit ? `<div class="card">${empty('لم يُكتب الدليل بعد', 'ابدأ بهيكل جاهز (الأبواب ومهامّ كلّ صفة والميثاق) ثمّ املأه وطوّره.')}
          <p style="text-align:center"><button data-gstart>${icon('plus')} ابدأ الدليل</button></p></div>`
          : `<div class="card">${empty('لم يُكتب الدليل بعد', 'تكتبه الإدارة، ويظهر هنا لكلّ أعضاء المكتب.')}</div>`);
      const b = $('[data-gstart]', view);
      if (b) b.onclick = async () => { await saveGuide(SKELETON(), 'أنشأ هيكل الدليل'); M.render(); };
      return;
    }
    const sections = g.sections || [];
    view.innerHTML = head(g.title || 'دليل النادي', g.sub || 'وثيقة تنظيمية وعملية لتوحيد العمل الإداري والتربوي داخل النادي',
      `<button class="btn-2" data-gprint>${icon('print')} طباعة</button>
       ${edit ? `<button data-gadd>${icon('plus')} باب جديد</button><button class="btn-2" data-ghead>العنوان والمقدّمة</button>` : ''}`) + `
      ${g.intro ? `<div class="card og-intro">${paras(g.intro)}</div>` : ''}
      <nav class="chips og-toc">${sections.map((s, i) => `<a class="chip" href="#og-${esc(s.id)}">${esc(s.title)}</a>`).join('')}</nav>
      ${edit && notes.length ? card('اقتراحات التطوير', `<div class="tw"><table class="stack st1"><thead><tr><th>الباب</th><th>الاقتراح</th><th>من</th><th></th></tr></thead><tbody>
        ${notes.map(n => `<tr><td>${esc(sections.find(s => s.id === n.section)?.title || 'عامّ')}</td><td>${esc(n.text)}</td>
          <td class="muted">${esc(n.by)} · ${esc(M.dt(n.at))}</td><td><button class="btn-link" data-gnote="${esc(n.id)}">${icon('check')} عولج</button></td></tr>`).join('')}
        </tbody></table></div>`, { ic: 'spark' }) : ''}
      ${sections.map((s, i) => `<section class="card og-sec" id="og-${esc(s.id)}"><header><h2>${esc(s.title)}</h2><div class="sp">
          ${edit ? `<button class="btn-link" data-gup="${i}" ${i ? '' : 'disabled'} aria-label="أعلى">▲</button><button class="btn-link" data-gdown="${i}" ${i < sections.length - 1 ? '' : 'disabled'} aria-label="أسفل">▼</button>
            <button class="btn-2 btn-s" data-gedit="${i}">تعديل</button>` : live() && M.inOffice() ? `<button class="btn-link" data-gsug="${esc(s.id)}">اقترح تعديلًا</button>` : ''}</div></header>
        ${s.intro ? `<div class="og-p">${paras(s.intro)}</div>` : ''}
        ${partsOf(s).map(p => `<div class="og-part">${p.title ? `<h3>${esc(p.title)}${p.post ? ` <span class="tag">${esc(POSTS[p.post]?.t || '')}</span>` : ''}${p.kind === 'charter' ? ' <span class="tag gold">الميثاق</span>' : ''}</h3>` : ''}
          ${p.items?.length ? numList(p.items) : '<p class="muted">لا بنود بعد.</p>'}${p.note ? `<p class="og-note">${esc(p.note)}</p>` : ''}</div>`).join('')}
      </section>`).join('')}
      ${g.history?.length ? `<details class="card og-hist"><summary>سجلّ التعديلات (${g.history.length})</summary>
        <ul>${g.history.map(h => `<li><b>${esc(M.dt(h.at))}</b> · ${esc(h.by)}: ${esc(h.note)}</li>`).join('')}</ul></details>` : ''}`;

    $('[data-gprint]', view).onclick = () => openPrint(g.title || 'دليل النادي', sections.map(s => `<h2 style="font-size:16px;color:#352B5E;margin:18px 0 6px">${esc(s.title)}</h2>
      ${s.intro ? paras(s.intro) : ''}${partsOf(s).map(p => `${p.title ? `<h3 style="font-size:14px;margin:10px 0 4px">${esc(p.title)}</h3>` : ''}<ol style="margin:0;font-size:13px">${(p.items || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>${p.note ? `<p>${esc(p.note)}</p>` : ''}`).join('')}`).join(''));
    const move = async (i, d) => { const ss = [...sections]; [ss[i], ss[i + d]] = [ss[i + d], ss[i]]; await saveGuide({ ...g, sections: ss }, `نقل «${sections[i].title}»`); M.render(); };
    $$('[data-gup]', view).forEach(b => b.onclick = () => move(+b.dataset.gup, -1));
    $$('[data-gdown]', view).forEach(b => b.onclick = () => move(+b.dataset.gdown, 1));
    $$('[data-gedit]', view).forEach(b => b.onclick = () => editSection(g, +b.dataset.gedit));
    const add = $('[data-gadd]', view);
    if (add) add.onclick = () => editSection(g, -1);
    const hd = $('[data-ghead]', view);
    if (hd) hd.onclick = () => modal({ title: 'عنوان الدليل ومقدّمته', body: field('العنوان', 'title', { value: g.title || '' }) + field('العنوان الفرعي', 'sub', { value: g.sub || '' }) + area('المقدّمة (كلّ سطر فقرة)', 'intro', g.intro || ''),
      actions: [{ label: 'حفظ', run: async (b) => { const v = vals(b); await saveGuide({ ...g, title: S(v.title, 160) || 'دليل النادي', sub: S(v.sub, 300), intro: S(v.intro, 4000) }, 'عدّل العنوان والمقدّمة'); M.render(); } }] });
    $$('[data-gnote]', view).forEach(b => b.onclick = async () => {
      const n = notes.find(x => x.id === b.dataset.gnote); const { id, ...d } = n;
      await M.docOf('guide_notes', id).set({ ...d, status: 'done', done_by: me(), done_at: today() }); M.render();
    });
    $$('[data-gsug]', view).forEach(b => b.onclick = () => modal({ title: 'اقتراح لتطوير الدليل',
      body: `<p class="muted" style="margin-top:0">في باب «${esc(sections.find(s => s.id === b.dataset.gsug)?.title || '')}». يصل الاقتراح إلى الإدارة فتعدّل الدليل إن رأت ذلك.</p>${area('الاقتراح', 'text', '', 'بند يُضاف، أو صياغة أوضح، أو مهمّة تنقص…')}`,
      actions: [{ label: 'إرسال', run: async (bd) => { const v = vals(bd); if (!S(v.text)) throw new Error('اكتب الاقتراح');
        await M.docOf('guide_notes', M.uid()).set(M.clean({ section: b.dataset.gsug, text: S(v.text, 2000), by: me(), by_id: myId(), at: today(), status: 'open' }));
        toast('وصل اقتراحك إلى الإدارة'); } }] }));
  });

  function editSection(g, idx) {
    const s = idx >= 0 ? g.sections[idx] : { id: M.uid(), title: '', intro: '', parts: [] };
    const postOpts = [{ v: '', t: 'لا صفة' }, ...POST_KEYS.map(k => ({ v: k, t: POSTS[k].t }))];
    const partHtml = (p, i) => `<fieldset class="og-ed" data-part="${i}"><legend>قسم ${i + 1}</legend>
      <div class="row">${field('عنوان القسم', 'pt_' + i, { value: p.title || '' })}${select('مهامّ صفة (تظهر في «مكتبي»)', 'pp_' + i, p.post === 'media' && !M.MEDIA ? [...postOpts, { v: 'media', t: 'الإعلام (موقوف الآن)' }] : postOpts, p.post || '')}</div>
      <div class="field"><label for="f_pi_${i}">البنود (كلّ سطر بند)</label><textarea id="f_pi_${i}" name="pi_${i}" style="min-height:8rem">${esc((p.items || []).join('\n'))}</textarea></div>
      ${field('ملاحظة بعد البنود', 'pn_' + i, { value: p.note || '' })}
      <label class="chip ${p.kind === 'charter' ? 'on' : ''}"><input type="checkbox" name="pk_${i}" ${p.kind === 'charter' ? 'checked' : ''} style="width:auto;margin-inline-end:.3rem">هذه بنود ميثاق العضو</label>
      <button type="button" class="btn-link bad" data-pdel="${i}">حذف القسم</button></fieldset>`;
    let parts = (s.parts || []).map(p => ({ ...p }));
    const readParts = (b) => parts.map((p, i) => ({ id: p.id || M.uid(), title: S($(`[name=pt_${i}]`, b)?.value, 200), post: $(`[name=pp_${i}]`, b)?.value || null,
      items: lines($(`[name=pi_${i}]`, b)?.value, 60).map(x => x.slice(0, 600)), note: S($(`[name=pn_${i}]`, b)?.value, 800),
      kind: $(`[name=pk_${i}]`, b)?.checked ? 'charter' : null, _del: p._del }));
    const paint = (b) => {
      $('#og-parts', b).innerHTML = parts.map((p, i) => p._del ? '' : partHtml(p, i)).join('') || '<p class="muted">لا أقسام بعد.</p>';
      $$('[data-pdel]', b).forEach(x => x.onclick = () => { parts = readParts(b); parts[+x.dataset.pdel]._del = true; paint(b); });
    };
    modal({ title: idx >= 0 ? 'تعديل الباب' : 'باب جديد', wide: true,
      body: field('عنوان الباب', 'title', { value: s.title }) + area('تمهيد الباب (كلّ سطر فقرة)', 'intro', s.intro || '') +
        `<div id="og-parts"></div><button type="button" class="btn-2 btn-s" data-padd>${icon('plus')} قسم جديد</button>
        ${field('ما الذي عدّلته؟ (يُحفظ في سجلّ التعديلات)', 'note', { placeholder: 'مثلًا: أضفت بندًا في مهامّ مسؤول الأنشطة' })}`,
      onOpen: (b) => { paint(b); $('[data-padd]', b).onclick = () => { parts = readParts(b); parts.push({ id: M.uid(), items: [] }); paint(b); }; },
      actions: [
        ...(idx >= 0 ? [{ label: 'حذف الباب', cls: 'btn-danger', run: async () => {
          if (!(await M.confirmBox(`حذف باب «${s.title}» من الدليل؟`))) return true;
          await saveGuide({ ...g, sections: g.sections.filter((_, i) => i !== idx) }, `حذف باب «${s.title}»`); M.render(); } }] : []),
        { label: 'حفظ', run: async (b) => {
          const v = vals(b);
          if (!S(v.title)) throw new Error('اكتب عنوان الباب');
          const ps = readParts(b).filter(p => !p._del).map(({ _del, ...p }) => M.clean(p));
          if (ps.filter(p => p.kind === 'charter').length + g.sections.filter((x, i) => i !== idx).flatMap(x => x.parts || []).filter(p => p.kind === 'charter').length > 1)
            throw new Error('للدليل ميثاق واحد؛ أزل علامة الميثاق من أحد القسمين');
          const sec = M.clean({ id: s.id, title: S(v.title, 200), intro: S(v.intro, 4000), parts: ps });
          const sections = idx >= 0 ? g.sections.map((x, i) => i === idx ? sec : x) : [...(g.sections || []), sec];
          await saveGuide({ ...g, sections }, S(v.note, 300) || (idx >= 0 ? `عدّل باب «${sec.title}»` : `أضاف باب «${sec.title}»`));
          M.render();
        } }] });
  }

  /* ---------- ميثاق العضو ---------- */
  async function pledgeState() {
    const [g, p] = await Promise.all([guideLoad(), myId() ? M.oneOf('pledges', myId()).catch(() => null) : null]);
    const c = charterOf(g);
    if (!c || !c.part.items.length) return { none: true };
    return { g, c, ver: charterVer(g), mine: p, ok: !!p && p.ver === charterVer(g) };
  }
  function signCharter(ps) {
    modal({ title: 'ميثاق عضو إدارة النادي', body: `${ps.c.section.intro ? `<p style="margin-top:0">${esc(ps.c.section.intro)}</p>` : ''}${numList(ps.c.part.items)}
      ${ps.mine && !ps.ok ? '<div class="msg info">عُدّل الميثاق بعد توقيعك السابق؛ اقرأه ووقّعه من جديد.</div>' : ''}
      <label class="chip"><input type="checkbox" name="ok" style="width:auto;margin-inline-end:.3rem">قرأتُ الميثاق، وألتزم ببنوده</label>`,
      actions: [{ label: 'توقيع', run: async (b) => {
        if (!vals(b).ok) throw new Error('أشّر على الالتزام أوّلًا');
        if (!myId()) throw new Error('سجّل الدخول بحسابك ليُحفظ توقيعك');
        await M.docOf('pledges', myId()).set(M.clean({ name: me(), roles: st().user.roles, club_id: st().user.club_id || null, at: today(), ver: ps.ver, items: ps.c.part.items.length }));
        toast('وُقّع الميثاق. بارك الله فيك'); M.render();
      } }] });
  }
  M.hooks.signCharter = async () => { const ps = await pledgeState(); if (!ps.none) signCharter(ps); };

  /* ---------- الأسبوع ---------- */
  const isoWeek = (d0 = today()) => {
    const d = new Date(d0 + 'T00:00:00'); const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day + 3); const y = d.getFullYear();
    const w1 = new Date(y, 0, 4); const w = 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7);
    return `${y}-W${String(w).padStart(2, '0')}`;
  };
  const WEEKLY = ['مراجعة جدول الحصص والأنشطة', 'التأكّد من جاهزية المربّين والوسائل', 'متابعة المهامّ المستعجلة', 'معالجة حالات الغياب والتعثّر', 'التنسيق بين المسؤولين قبل تنفيذ البرامج'];

  /* شريط المراحل وسطر «الخطوة التالية»: لغة واحدة في كلّ مسارات الاعتماد.
     steps: أسماء المراحل بالترتيب، idx: المرحلة الحاليّة، next: ما بعدها ومن صاحبه، mine: أهو صاحب الحساب نفسه */
  const flow = (steps, idx, { next = '', mine = false, done = false, extra = '' } = {}) => `<div class="flow">
    <div class="a-status">${steps.map((s, i) => `<span class="${i <= idx ? 'on' : ''}${i === idx ? ' cur' : ''}">${esc(s)}</span>`).join('<i aria-hidden="true">‹</i>')}${extra}</div>
    ${next ? `<p class="flow-next ${mine ? 'me' : done ? 'done' : ''}">${mine ? '<b>مطلوب منك:</b> ' : done ? '' : '<b>الخطوة التالية:</b> '}${next}</p>` : ''}</div>`;

  M.office = { canMeet, flow, POSTS, POST_KEYS, myPosts, curClub, clubsMine, clubPicker, bindClubPicker, officeOf, peopleOf, postsTxt, addTask, guideLoad, postItems, pledgeState, signCharter,
    isHead, leads, leadsOf, centralOnly, canMeet, canTg, canDutyRead, canDutyWrite, live, S, D, T, lines, nowHM, ym, dLong, dFull, paintState, dayName, head, empty, stat, card, chip, copyText, openPrint, numList, isoWeek, WEEKLY, me, myId, isTop, mine, dt };
})();

/* ===================== مكتبي ===================== */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, today, icon, toast, modal, vals } = M;
  const st = () => M.state;

  /* «اليوم»: أوّل ما يراه كلّ مستخدم. حصّته القادمة، ثمّ ما ينتظره، ثمّ ما يحتاج انتباه المسؤول */
  const myTeach = () => (st().admin || M.readOnly() || !['mentor', 'assistant'].some(M.has) || !M.allowedViews().includes('sessions')) ? []
    : st().groups.filter(g => (st().scope?.groups || []).includes(g.id) && g.status !== 'متوقف' && !M.clubOff(g.club_id)).slice(0, 3);
  // حال حصّة الفوج الآن: ما لم يُسجَّل، ثمّ ما ينقصه الحضور، ثمّ الموعد القادم
  const sessionCard = (g, all, mem, sks) => {
    const ss = all.filter(x => x.group_id === g.id).sort((a, b) => String(b.date).localeCompare(String(a.date))), last = ss[0];
    const tm = (d) => { const t = d && M.meetTime(g, d); return t ? ' · ' + t : ''; }, { back, date: due, done: rec, off, miss } = M.groupDue(g, ss, sks);
    const bare = last && last.date >= M.daysAgo(7) && last.date <= today() && !Object.keys(last.rows || {}).length;
    const box = (cls, k, t, sub, btn) => `<div class="card next ${cls}"><div class="next-k">${icon('calendar')} ${k} <span class="muted">${esc(g.name)}</span></div>
      <b class="next-t">${t}</b>${sub ? `<p class="muted">${sub}</p>` : ''}<div class="next-b">${btn}</div></div>`;
    const reg = (d, t = 'تسجيل الحصة') => `<button data-reg="${esc(g.id)}" data-date="${d}">${icon('plus')} ${t}</button>`;
    const grp = `<button class="btn-2" data-tg="group" data-ta="${esc(g.id)}">الفوج</button>`;
    if (mem && !last && !mem.some(m => m.group_id === g.id)) return box('warn', 'ابدأ من هنا', 'فوجك بلا متربّين بعد', M.canAddMember(g.id) ? 'أضف متربّي الفوج أوّلًا، فيظهروا في كشف الحضور يوم الحصّة.' : 'يضيفهم مربّي الفوج أو رئيس النادي، فيظهروا في كشف الحضور يوم الحصّة.', M.canAddMember(g.id) ? `<button data-tg="group" data-ta="${esc(g.id)}">${icon('plus')} إضافة المتربّين</button>` : grp);
    if (bare) return box('warn', 'حصّة ينقصها الحضور', `حصّة ${esc(M.dayOf(last.date))} ${esc(M.dt(last.date))}`, 'فُتحت الحصّة ولم يُؤشَّر حضور المتربّين بعد.', `<button data-tg="session" data-ta="${esc(last.id)}">${icon('check')} أكمل الحضور</button>${grp}`);
    const no = `<button class="btn-2" data-skip="${esc(g.id)}" data-date="${due}">لم تنعقد</button>`;
    if (miss) return back === 0 ? box('warn', 'حصّتك اليوم', `${esc(M.dayOf(due))} ${esc(M.dt(due))}${esc(tm(due))}`, '', reg(due) + no)
      : box('bad', 'حصّة لم تُسجَّل', `حصّة ${esc(M.dayOf(due))} ${esc(M.dt(due))}`, 'مضى موعدها ولم تُسجَّل. سجّلها، أو اختر سبب عدم انعقادها.', reg(due) + no);
    const seen = last ? `<button class="btn-2" data-tg="session" data-ta="${esc(last.id)}">آخر حصّة</button>` : '';
    const nx = M.groupNext(g), R = M.ramOf();
    if (R && !(g.ram?.y === R.y) && M.ramMay(g.id)) return box('warn', R.label, 'حدّد مواعيد الفوج في رمضان', 'حصّتان أو ثلاث غير اليوم المعتاد. وحتّى تحدّدها لا يصلك تذكير بحصّة.', `<button data-tg="ramadan">${icon('moon')} مواعيد رمضان</button>` + (seen || grp));
    if (!due && !nx) return box('', 'حصص الفوج', last ? `آخر حصّة: ${esc(M.dt(last.date))}` : 'لا حصص مسجَّلة بعد', 'حدّد موعد اللقاء من صفحة الفوج لتظهر الحصّة القادمة هنا.', reg(today()) + (seen || grp));
    return box('ok', 'حصّتك القادمة', nx ? `${esc(M.dayOf(nx))} ${esc(M.dt(nx))}${esc(tm(nx))}` : 'لا موعد قريب', !due ? '' : rec ? (back === 0 ? 'سُجّلت حصّة اليوم.' : '') : `لم تنعقد حصّة ${esc(M.dayOf(due))} ${esc(M.dt(due))}: ${esc(off.why)}.`, `<button class="btn-2" data-reg="${esc(g.id)}" data-date="${today()}">${icon('plus')} تسجيل حصة</button>` + (seen || grp));
  };

  // حلقات المعلّم: جلسة اليوم، أو آخر جلسة لم تُسجَّل
  const myCircles = async () => (st().admin || M.readOnly() || !M.has('circle_teacher')) ? [] : (await M.api.get('/circles')).filter(c => (st().scope?.circles || []).includes(c.id) && c.status !== 'متوقّفة');
  const circleState = (c, all, sks) => { const { back, date: due, done, off } = M.dueNow(c.day, c.id, all, sks, true), ss = all.filter(x => x.circle_id === c.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return { back, due, off, last: ss[0], done: done || !!off }; };
  O.circleDue = async () => { const cs = await myCircles(); if (!cs.length) return [];
    const [all, sks] = await Promise.all([M.api.get('/circle_sessions'), M.rowsOf('skips').catch(() => [])]); return cs.map(c => ({ c, ...circleState(c, all, sks) })); };
  const circleCard = ({ c, back, due, last, done, off }) => {
    const tm = due ? M.circleTime(c, due) : '', time = tm ? ' · ' + tm : '', open = due && !done;
    const t = !open ? (last ? `آخر جلسة: ${esc(M.dayOf(last.date))} ${esc(M.dt(last.date))}` : 'لا جلسات بعد') : `${esc(M.dayOf(due))} ${esc(M.dt(due))}${esc(time)}`;
    return `<div class="card next ${open ? (back ? 'bad' : 'warn') : due ? 'ok' : ''}"><div class="next-k">${icon('mushaf')} ${open ? (back ? 'جلسة لم تُسجَّل' : 'تسميع اليوم') : 'حلقتك'} <span class="muted">${esc(c.name)}</span></div>
      <b class="next-t">${t}</b>${open && back ? '<p class="muted">مضى موعدها ولم تُسجَّل. سجّلها، أو اختر سبب عدم انعقادها.</p>' : off ? `<p class="muted">لم تنعقد جلسة ${esc(M.dayOf(due))} ${esc(M.dt(due))}: ${esc(off.why)}.</p>` : due === null ? '<p class="muted">اطلب من إدارة النادي كتابة أيّام الحلقة، لتظهر جلستها هنا في يومها.</p>' : c.day ? `<p class="muted">موعدها: ${esc(c.day)}${esc(time)}</p>` : ''}
      <div class="next-b"><button ${open ? '' : 'class="btn-2" '}data-zreg="${esc(c.id)}" data-date="${open ? due : today()}">${icon('plus')} ${open ? 'سجّل التسميع' : 'جلسة اليوم'}</button>${open ? `<button class="btn-2" data-skip="${esc(c.id)}" data-kind="circle" data-date="${due}">لم تنعقد</button>` : last ? `<button class="btn-2" data-tg="zad_session" data-ta="${esc(last.id)}">آخر جلسة</button>` : ''}</div></div>`;
  };

  async function hubOffice(el, ov) {
    if (!el || M.onlyRaheel()) return;
    const hi = `<header class="today-h"><h1>${st().user?.full_name ? `مرحبًا، ${esc(st().user.full_name)}` : 'مرحبًا بك'}</h1><span class="muted">${esc(M.dayOf(today()))} ${esc(M.withHijri(M.dt(today(), 1), today()))}</span></header>`;
    el.innerHTML = hi + '<div class="card"><p class="muted" style="margin:0">نجمع ما يخصّك اليوم…</p></div>';
    const teach = myTeach(), safe = (p) => Promise.resolve().then(p).catch(() => []);
    const oversees = ov && M.okModule('manhal') && M.allowedViews().includes('dashboard') && (st().admin || ['followup', 'club_manager', 'club_followup'].some(M.has));
    const inOff = M.inOffice() && !st().admin;
    const [zc, all, alerts, sess, ps, meets, mem, sks] = await Promise.all([safe(O.circleDue), safe(() => O.pending()), oversees ? safe(() => M.api.get('/alerts')) : [],
      teach.length ? safe(() => M.rowsOf('sessions')) : [], inOff ? O.pledgeState().catch(() => ({ none: true })) : { none: true }, inOff ? safe(() => M.rowsOf('meetings')) : [], teach.length ? M.rowsOf('members').catch(() => null) : null, teach.length ? safe(() => M.rowsOf('skips')) : []]);
    // رئيس النادي ومتابعه: ما بقي لتجهيز النادي، ويختفي السطر باكتماله
    const rc = oversees && !st().admin && ['club_manager', 'club_followup'].some(M.has) && st().user?.club_id && M.allowedViews().includes('ready') ? st().user.club_id : null;
    const rdy = rc ? await M.readiness([rc]).then(l => l[0]).catch(() => null) : null;
    if (!el.isConnected) return;
    // حصص أفواجي وحلقاتي لها بطاقتها، والميثاق له سطره: فلا تتكرّر في القائمة. وما فات من حلقات النادي يبقى سطره لمن يتابعها
    const pend = all.filter(x => !(x.g === 'ses' && teach.some(g => g.id === x.arg)) && !(x.own && zc.length <= 3));
    const pi = pend.findIndex(x => x.g === 'me'); if (pi > 2) pend.splice(2, 0, pend.splice(pi, 1)[0]);
    const cid = inOff ? O.curClub() : null;
    const meet = meets.filter(m => m.club_id === cid && m.status === 'مبرمج' && (m.date || '') >= today()).sort((a, b) => a.date.localeCompare(b.date))[0];
    const bareG = oversees ? ov.groups.filter(g => g.status === 'نشط' && !M.clubOff(g.club_id) && !g.members_count).length : 0;
    const late = oversees ? ov.groups.filter(g => g.status === 'نشط' && g.members_count && !M.clubOff(g.club_id) && (!g.last_session || g.last_seen < M.daysAgo(10))).length : 0;
    const eye = !oversees ? '' : !ov.groups.length
      ? `<div class="card"><h2>${icon('grid')} ابدأ من هنا</h2><p class="muted">لا أفواج في نطاقك بعد. النادي أوّلًا، ثمّ أفواجه، ثمّ متربّيها.</p>${M.allowedViews().includes('clubs') ? '<button data-tg="clubs">النوادي</button>' : ''}</div>`
      : `<div class="card"><h2>${icon('chart')} يحتاج انتباهك</h2><div class="eye">
        <button data-tg="dashboard" class="${alerts.length ? 'bad' : 'ok'}"><b>${alerts.length}</b><span>${alerts.length ? 'من المتربّين يحتاجون متابعة' : 'لا أحد من المتربّين يحتاج متابعة'}</span></button>
        <button data-tg="dashboard" class="${late ? 'warn' : 'ok'}"><b>${late}</b><span>${late ? 'من الأفواج تأخّر تسجيل حصصه' : 'لا فوج تأخّر تسجيله'}</span></button></div>${bareG ? `<p class="muted" style="margin:.6rem 0 0">بلا متربّين بعد: ${bareG === 1 ? 'فوج واحد' : bareG === 2 ? 'فوجان' : M.grpUnit ? `${bareG} ${M.grpUnit(bareG)}` : bareG}. <button class="btn-link" data-tg="groups">الأفواج</button></p>` : ''}</div>`;
    el.innerHTML = hi + `<div class="today-g">
      ${teach.map(g => sessionCard(g, sess, mem, sks)).join('')}${zc.length <= 3 ? zc.map(circleCard).join('') : ''}
      <div class="card"><h2 class="hub-inbox">${icon('bell')} مهامّي ${pend.length ? `<span class="n">${pend.length}</span>` : ''}</h2>
        ${pend.slice(0, 3).map((x, i) => `<button class="inbox-i ${x.urg || ''}" data-tp="${i}"><span class="dot" aria-hidden="true"></span><span><b>${esc(x.t)}</b><small>${esc(x.s || '')}</small></span><span class="go">${icon('back')}</span></button>`).join('')
          || `<p class="muted" style="margin:0">${teach.length || zc.length ? 'لا شيء آخر ينتظرك الآن.' : 'لا شيء ينتظرك الآن.'}</p>`}
        ${pend.length ? `<button class="btn-link" data-tg="inbox">${pend.length > 3 ? `كلّ المهامّ (${pend.length})` : 'افتح مهامّي'}</button>` : ''}</div>
      ${M.allowedViews().includes('ramadan') ? M.ramadan.hub() : ''}
      ${eye}
      ${rdy && rdy.left ? `<button class="ops-hub" data-tg="ready" data-ta="${esc(rc)}"><span class="ops-hub-k">${icon('check')} جاهزيّة النادي</span><b>اكتمل ${rdy.done} من ${rdy.of}</b><span class="muted">افتحها لترى ما بقي وتكمله.</span></button>` : ''}
      ${meet ? `<button class="ops-hub" data-tg="meeting" data-ta="${esc(meet.id)}"><span class="ops-hub-k">${icon('users')} الاجتماع القادم</span><b>${esc(meet.title || meet.kind)} · ${esc(O.dLong(meet.date))}${meet.time ? ' · ' + esc(meet.time) : ''}</b><span class="muted">${esc(meet.place || '')}</span></button>` : ''}
    </div>`;
    $$('[data-tg]', el).forEach(b => b.onclick = () => M.go(b.dataset.tg, b.dataset.ta || null));
    $$('[data-skip]', el).forEach(b => b.onclick = () => M.skipAsk({ kind: b.dataset.kind, id: b.dataset.skip, date: b.dataset.date }));
    $$('[data-zreg]', el).forEach(b => b.onclick = () => M.newCircleSession(b.dataset.zreg, b.dataset.date).catch(e => toast(e.message, 'err')));
    $$('[data-reg]', el).forEach(b => b.onclick = async () => { b.disabled = true; b.setAttribute('aria-busy', 'true');
      try { await M.quickSession(b.dataset.reg, b.dataset.date); } catch (e) { toast(e.message, 'err'); } finally { b.disabled = false; b.removeAttribute('aria-busy'); } });
    $$('[data-tp]', el).forEach(b => b.onclick = () => { const x = pend[+b.dataset.tp];
      if (x.run) return x.run();
      if (x.club) sessionStorage.setItem('mq-oclub', x.club);
      M.go(x.view, x.arg); });
  }
  M.hooks.hubOffice = hubOffice;

  M.route('office', async (view) => {
    const cid = O.curClub();
    if (!cid) { view.innerHTML = O.head('مكتبي', '') + `<div class="card">${O.empty('لا نادي لك بعد', M.state.admin ? 'صفات المكتب تعمل في نادٍ بعينه؛ أضفه أوّلًا.' : 'صفات مكتب النادي تعمل في نادٍ بعينه؛ تضبطه الإدارة في «الصلاحيات».', 'club')}</div>`; return; }
    const club = st().clubs.find(c => c.id === cid);
    const [g, off, ps, tasks, meets, acts, pledges, wk] = await Promise.all([O.guideLoad(), O.officeOf(cid), O.pledgeState(),
      M.api.get('/tasks'), M.rowsOf('meetings'), M.rowsOf('activities'), M.rowsOf('pledges'), M.oneOf('weekly', cid + '_' + O.isoWeek()).catch(() => null)]);
    const posts = O.isTop() ? O.POST_KEYS : O.myPosts();
    const t0 = today();
    const myOpen = tasks.filter(t => t.mine && t.status === M.TASK_OPEN);
    const clubTasks = tasks.filter(t => t.kind === 'office' && t.club_id === cid);
    const openDec = clubTasks.filter(t => t.status === M.TASK_OPEN);
    const cm = meets.filter(m => m.club_id === cid);
    const upMeet = cm.filter(m => m.status === 'مبرمج' && (m.date || '') >= t0).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
    const upAct = acts.filter(a => O.actOf(a, cid) && a.status !== 'ملغى' && (a.end || a.start || '') >= t0).sort((a, b) => String(a.start).localeCompare(String(b.start))).slice(0, 4);
    const people = O.peopleOf(off);
    const held = cm.filter(m => m.status !== 'مبرمج');
    const attRate = (pid) => {
      const inv = held.filter(m => (m.invitees || []).some(x => x.key === pid));
      if (!inv.length) return null;
      const pres = inv.filter(m => ['حاضر', 'متأخر'].includes(m.att?.[pid])).length;
      return Math.round(pres / inv.length * 100);
    };
    const showWeekly = O.isTop() || ['club_manager', 'club_followup', 'secretary'].some(M.has);
    const showFollow = O.isTop() || ['club_manager', 'club_followup'].some(M.has);
    let alerts = [];
    if (showFollow && M.okModule('manhal')) { try { alerts = (await M.api.get('/alerts')).filter(a => M.groupOf(a.group_id)?.club_id === cid); } catch { /* لا شيء */ } }

    const postCard = (k) => {
      const P = O.POSTS[k], parts = O.postItems(g, k);
      const holders = off[k];
      const links = P.links.filter(([v]) => M.allowedViews().includes(v));
      return `<div class="card of-post"><header><h2>${icon(P.ic)}${esc(P.t)}${P.sub ? ` <small class="muted" style="font-weight:500;font-size:var(--t1)">${esc(P.sub)}</small>` : ''}</h2>
          <div class="sp">${holders.length ? holders.map(h => `<span class="tag">${esc(h.name)}${h.dep ? ' · النائب' : ''}</span>`).join(' ') : '<span class="tag warn">شاغر</span>'}</div></header>
        ${links.length ? `<div class="chips">${links.map(([v, t]) => `<button class="chip" data-go="${v}">${esc(t)}</button>`).join('')}</div>` : ''}
        ${parts.length ? parts.map(p => `<details class="of-duties"><summary>${esc(p.title || 'المهامّ')} (${p.items.length})</summary>${O.numList(p.items)}</details>`).join('')
          : '<p class="muted" style="font-size:var(--t2);margin:.5rem 0 0">مهامّ هذه الصفة تُكتب في «دليل النادي».</p>'}</div>`;
    };

    view.innerHTML = O.head('مكتبي', `${club?.name || ''}${posts.length && !O.isTop() ? ' · ' + O.postsTxt(posts.map(k => k === 'club_manager' && M.has('club_deputy') ? 'club_deputy' : k)) : ''}`) + O.clubPicker() + `
      ${ps.none ? '' : ps.ok ? `<div class="msg ok of-pledge">${icon('check')} وقّعتَ ميثاق عضو الإدارة في ${esc(O.dt(ps.mine.at))}.</div>`
        : `<div class="msg info of-pledge">${ps.mine ? 'عُدّل ميثاق العضو بعد توقيعك؛' : 'لم توقّع ميثاق عضو الإدارة بعد؛'} <button class="btn-s" data-sign>اقرأه ووقّعه</button></div>`}
      <div class="grid g4" style="margin-bottom:1rem">
        ${O.stat('مسندة إليّ', myOpen.length, myOpen.some(t => t.overdue) ? 'منها متأخّرة' : '', myOpen.some(t => t.overdue) ? 'gold' : '')}
        ${O.stat('قرارات قيد التنفيذ', openDec.length, openDec.filter(t => t.overdue).length ? openDec.filter(t => t.overdue).length + ' تجاوزت أجلها' : 'في النادي')}
        ${O.stat('اجتماعات هذا الشهر', cm.filter(m => String(m.date).startsWith(O.ym())).length)}
        ${O.stat('أنشطة قادمة', upAct.length)}
      </div>
      ${showWeekly ? O.card('التخطيط الأسبوعي', `<p class="muted" style="margin-top:0;font-size:var(--t2)">هذا الأسبوع${wk?.by ? ` · آخر تحديث: ${esc(wk.by)} ${esc(M.dt(wk.at))}` : ''}</p>
        <div class="of-week">${O.WEEKLY.map((t, i) => `<label class="chip ${wk?.checks?.[i] ? 'on' : ''}"><input type="checkbox" data-wk="${i}" ${wk?.checks?.[i] ? 'checked' : ''} ${O.live() ? '' : 'disabled'} style="width:auto;margin-inline-end:.3rem">${esc(t)}</label>`).join('')}</div>
        <div class="field" style="margin-top:.6rem"><label for="f_wknote">ملاحظة الأسبوع</label><textarea id="f_wknote" ${O.live() ? '' : 'disabled'}>${esc(wk?.note || '')}</textarea></div>
        ${O.live() ? '<button class="btn-s" data-wksave>حفظ</button>' : ''}`, { ic: 'calendar' }) : ''}
      ${showFollow ? O.card('متابعة تنفيذ القرارات', openDec.length ? `<div class="tw"><table class="stack st1"><thead><tr><th>القرار</th><th>المسؤول</th><th>الأجل</th></tr></thead><tbody>
          ${openDec.sort((a, b) => String(a.due).localeCompare(String(b.due))).map(t => `<tr${t.overdue ? ' class="late"' : ''}><td><b>${esc(t.title)}</b>${t.meeting_title ? `<div class="muted" style="font-size:var(--t1)">${esc(M.dtIn(t.meeting_title))}</div>` : ''}</td>
            <td>${esc(t.assignee_name)}</td><td>${t.overdue ? `<span class="tag bad">متأخّر · ${esc(O.dt(t.due))}</span>` : esc(O.dt(t.due) || '—')}</td></tr>`).join('')}</tbody></table></div>`
          : '<p class="muted">لا قرارات مفتوحة. كلّ قرار يُتّخذ في اجتماع يصير مهمّة لها مسؤول وأجل، ويظهر هنا حتى يُنجز.</p>', { ic: 'check', actions: '<button class="btn-2 btn-s" data-go="tasks">كلّ المهامّ</button>' })
        + (M.okModule('manhal') ? O.card('رصد الفتور والانقطاع', alerts.length ? `<p style="margin-top:0">${alerts.length} من المتربّين في دائرة التنبيه في أفواج النادي، ${alerts.filter(a => a.task).length} منهم أُسندت متابعتهم.</p>
          <div class="chips">${alerts.slice(0, 8).map(a => `<span class="tag ${a.task ? 'ok' : 'warn'}">${esc(a.full_name)} · ${esc(a.group_name)}</span>`).join('')}</div>`
          : '<p class="muted">لا أحد في دائرة التنبيه.</p>', { ic: 'bell', actions: M.allowedViews().includes('dashboard') ? '<button class="btn-2 btn-s" data-go="dashboard">اللوحة</button>' : '' }) : '') : ''}
      <h2 class="of-h">${O.isTop() || M.has('club_manager') ? 'صفات المكتب' : 'صفتي وواجباتي'}</h2>
      <div class="grid of-posts">${posts.map(postCard).join('')}</div>
      ${O.isTop() || M.has('club_manager') ? O.card('تشكيلة المكتب', people.length ? `<div class="tw"><table class="stack st1"><thead><tr><th>العضو</th><th>الصفة</th><th>الميثاق</th><th>حضور الاجتماعات</th></tr></thead><tbody>
          ${people.map(p => { const pl = pledges.find(x => x.id === p.id), r = attRate(p.id);
            return `<tr><td><b>${esc(p.name)}</b></td><td>${esc(O.postsTxt(p.posts))}</td>
              <td>${ps.none ? '—' : pl ? `<span class="tag ${pl.ver === ps.ver ? 'ok' : 'warn'}">${pl.ver === ps.ver ? 'وقّع' : 'وقّع نسخة سابقة'} ${esc(O.dt(pl.at))}</span>` : '<span class="tag mut">لم يوقّع</span>'}</td>
              <td>${r == null ? '<span class="muted">—</span>' : `<span class="tag ${r >= 75 ? 'ok' : r >= 50 ? 'warn' : 'bad'}">${r}٪</span>`}</td></tr>`; }).join('')}</tbody></table></div>
          <p class="muted" style="font-size:var(--t1);margin-bottom:0">الشاغر من الصفات: ${esc(O.postsTxt(O.POST_KEYS.filter(k => !off[k].length)) || 'لا شيء')}. تُسنَد الصفات من «الصلاحيات».</p>`
        : O.empty('لا أعضاء في مكتب هذا النادي بعد', 'تُسنَد صفات المكتب من «الصلاحيات»، مع اختيار النادي.'), { ic: 'users' }) : ''}
      <div class="grid g2">
        ${O.card('الاجتماعات القادمة', upMeet.length ? upMeet.map(m => `<button class="of-row" data-gomeet="${esc(m.id)}"><b>${esc(m.title || m.kind)}</b><span class="muted">${esc(O.dLong(m.date))}${m.time ? ' · ' + esc(m.time) : ''}</span></button>`).join('') : '<p class="muted">لا اجتماع مبرمج.</p>', { ic: 'users', actions: '<button class="btn-2 btn-s" data-go="meetings">الكلّ</button>' })}
        ${O.card('الأنشطة القادمة', upAct.length ? upAct.map(a => `<button class="of-row" data-goact="${esc(a.id)}"><b>${esc(a.title)}</b><span class="muted">${esc(O.dLong(a.start))} · ${esc(a.status)}</span></button>`).join('') : '<p class="muted">لا نشاط قادم.</p>', { ic: 'flag', actions: '<button class="btn-2 btn-s" data-go="activities">الرزنامة</button>' })}
      </div>`;
    O.bindClubPicker(view);
    const sg = $('[data-sign]', view); if (sg) sg.onclick = () => O.signCharter(ps);
    $$('[data-gomeet]', view).forEach(b => b.onclick = () => M.go('meeting', b.dataset.gomeet));
    $$('[data-goact]', view).forEach(b => b.onclick = () => M.go('activity', b.dataset.goact));
    const ws = $('[data-wksave]', view);
    if (ws) ws.onclick = async () => {
      await M.docOf('weekly', cid + '_' + O.isoWeek()).set(M.clean({ club_id: cid, week: O.isoWeek(), checks: $$('[data-wk]', view).map(i => i.checked),
        note: O.S($('#f_wknote', view).value, 2000), by: O.me(), at: today() }));
      toast('حُفظ تخطيط الأسبوع'); M.render();
    };
  });
})();

/* ===================== الاجتماعات ===================== */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, today, icon, toast, modal, field, area, select, vals, nz } = M;
  const st = () => M.state;
  const KINDS = {
    'اجتماع دوري': { d: 'لإدارة النادي: مراجعة العمل واتّخاذ القرارات', agenda: ['الافتتاح واعتماد جدول الأعمال', 'متابعة قرارات الاجتماع السابق', 'مراجعة سير العمل في المجالات', 'القضايا المطروحة واتّخاذ القرارات', 'ما يستجدّ'] },
    'اجتماع شهري': { d: 'لتقييم النتائج وضبط خطّة الشهر المقبل', agenda: ['الافتتاح', 'متابعة قرارات الاجتماع السابق', 'عرض تقارير المسؤولين عن الشهر', 'تقييم النتائج', 'خطّة الشهر المقبل وتوزيع المهامّ والآجال'] },
    'اجتماع استثنائي': { d: 'لمعالجة مشكلة طارئة', agenda: ['عرض المسألة الطارئة', 'الحلول المقترحة', 'القرار وتحديد المسؤول والأجل'] },
    'لقاء المربّين': { d: 'لسماع انشغالات المربّين وتطوير أدائهم', agenda: ['الافتتاح', 'انشغالات المربّين', 'سير الأفواج والحصص', 'تطوير الأداء والتكوين', 'التوجيهات والمواعيد'] }
  };
  const STATES = ['حاضر', 'متأخر', 'غائب بعذر', 'غائب'];
  const STATUS = { PLAN: 'مبرمج', HELD: 'منعقد', OK: 'معتمد' };
  const stTag = (s) => `<span class="tag ${s === STATUS.OK ? 'ok' : s === STATUS.HELD ? 'gold' : 'mut'}">${esc(s === STATUS.OK ? 'محضر معتمد' : s)}</span>`;

  async function defaultInvitees(cid, kind) {
    const off = await O.officeOf(cid);
    const list = O.peopleOf(off).map(p => ({ key: p.id, name: p.name, post: O.postsTxt(p.posts) }));
    if (kind === 'لقاء المربّين') {
      const [acc, staff] = await Promise.all([M.rowsOf('access'), M.rowsOf('staff')]);
      const gids = st().groups.filter(g => g.club_id === cid).map(g => g.id);
      for (const a of acc.filter(a => a.status !== 'suspended' && (a.group_ids || []).some(x => gids.includes(x)) && ['mentor', 'assistant'].some(r => M.rolesOf(a).includes(r))))
        if (!list.some(x => x.key === a.id)) list.push({ key: a.id, name: a.name, post: M.rolesOf(a).includes('mentor') ? 'مربّي فوج' : 'مساعد مربّي' });
      for (const s of staff.filter(s => gids.includes(s.group_id) && !s.account_id))
        if (!list.some(x => x.name === s.name)) list.push({ key: 'n:' + s.name, name: s.name, post: s.role });
    }
    return list;
  }
  const visible = (m) => O.mine(m.club_id) && (M.inOffice() || (m.invitees || []).some(x => x.key === O.myId()));

  M.route('meetings', async (view) => {
    const cid = O.curClub();
    const all = (await M.rowsOf('meetings')).filter(visible);
    const list = all.filter(m => m.club_id === cid).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const t0 = today(), held = list.filter(m => m.status !== STATUS.PLAN);
    const rate = (m) => { const inv = m.invitees || []; if (!inv.length) return null; return Math.round(inv.filter(x => ['حاضر', 'متأخر'].includes(m.att?.[x.key])).length / inv.length * 100); };
    const rates = held.map(rate).filter(x => x != null);
    const tasks = (await M.rowsOf('tasks')).filter(t => t.kind === 'office' && t.club_id === cid && t.source === 'meeting');
    const can = O.canMeet(cid);
    view.innerHTML = O.head('الاجتماعات', 'جدول الأعمال والحضور والقرارات، وكلّ قرار مهمّة لها مسؤول وأجل',
      can ? `<button data-mnew>${icon('plus')} اجتماع جديد</button>` : '') + O.clubPicker() + `
      <div class="grid g4" style="margin-bottom:1rem">
        ${O.stat('اجتماعات منعقدة', held.length)}
        ${O.stat('متوسّط الحضور', rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) + '٪' : '—')}
        ${O.stat('قرارات أُنجزت', tasks.filter(t => t.status === M.TASK_DONE).length, `من ${tasks.length}`)}
        ${((n) => O.stat('قرارات متأخّرة', n, '', n ? 'gold' : ''))(tasks.filter(t => t.status === M.TASK_OPEN && t.due && t.due < t0).length)}
      </div>
      <div class="card">${list.length ? `<div class="tw"><table class="stack st1 tight"><thead><tr><th>الاجتماع</th><th>الموعد</th><th>الحضور</th><th>القرارات</th><th>الحال</th></tr></thead><tbody>
        ${list.map(m => { const r = rate(m); return `<tr><td><button class="btn-link" data-mopen="${esc(m.id)}"><b>${esc(m.title || m.kind)}</b></button><div class="muted" style="font-size:var(--t1)">${esc([(m.title || m.kind) !== m.kind && m.kind, m.place].filter(Boolean).join(' · '))}</div></td>
          <td class="nl">${esc(O.dLong(m.date))}${m.time ? ' · ' + esc(m.time) : ''}</td>
          <td>${m.status === STATUS.PLAN ? `<span class="muted">${(m.invitees || []).length} مدعوّ</span>` : r == null ? '—' : `<span class="tag ${r >= 75 ? 'ok' : r >= 50 ? 'warn' : 'bad'}">${r}٪</span>`}</td>
          <td>${(m.decisions || []).length || '—'}</td><td class="nl">${stTag(m.status)}</td></tr>`; }).join('')}</tbody></table></div>`
        : O.empty('لا اجتماعات بعد', 'الاجتماعات أربعة أنواع: دوري لإدارة النادي، وشهري للتقييم والخطّة، واستثنائي للطوارئ، ولقاء المربّين.')}</div>`;
    O.bindClubPicker(view);
    $$('[data-mopen]', view).forEach(b => b.onclick = () => M.go('meeting', b.dataset.mopen));
    const nb = $('[data-mnew]', view);
    if (nb) nb.onclick = () => modal({ title: 'اجتماع جديد',
      body: `${select('النوع', 'kind', Object.keys(KINDS), 'اجتماع دوري')}<p class="muted" id="mk-d" style="font-size:var(--t1);margin:-.4rem 0 .7rem">${esc(KINDS['اجتماع دوري'].d)}</p>
        ${field('العنوان (اختياري)', 'title', { placeholder: 'مثلًا: الاجتماع الشهري لشهر جانفي' })}
        <div class="row">${field('التاريخ', 'date', { type: 'date', value: today(), required: true })}${M.timeField('التوقيت', 'time', '')}</div>
        ${field('المكان', 'place', { placeholder: 'مقرّ النادي', list: ['مقرّ النادي', 'المسجد', 'عن بُعد'] })}
        <p class="muted" style="font-size:var(--t1);margin:0">يُعدّ جدول الأعمال من نموذج النوع، ويُدعى أعضاء المكتب (ومربّو النادي في «لقاء المربّين»)، ويمكنك تعديل ذلك كلّه.</p>`,
      onOpen: (b) => { const k = $('[name=kind]', b); k.onchange = () => { $('#mk-d', b).textContent = KINDS[k.value].d; }; },
      actions: [{ label: 'إنشاء', run: async (b) => {
        const v = vals(b); if (!O.D(v.date)) throw new Error('التاريخ مطلوب'); M.fixPlan(v.date, null, 'تاريخ الاجتماع');
        const id = M.uid(), K = KINDS[v.kind] ? v.kind : 'اجتماع دوري';
        if ((await M.rowsOf('meetings')).some(x => x.club_id === cid && x.kind === K && x.date === v.date && (x.time || '') === (M.fixTime(v.time) || ''))) throw new Error('هذا الاجتماع مسجَّل من قبل في اليوم نفسه. إن كان اجتماعًا آخر فاكتب توقيته.');
        await M.docOf('meetings', id).set(M.clean({ club_id: cid, kind: K, title: O.S(v.title, 160), date: v.date, time: M.fixTime(v.time), place: O.S(v.place, 160),
          status: STATUS.PLAN, agenda: KINDS[K].agenda.map(t => ({ id: M.uid(), t })), invitees: await defaultInvitees(cid, K), att: {}, decisions: [],
          created: today(), created_by: O.me(), by_id: O.myId() }));
        M.go('meeting', id);
      } }] });
  });

  let invOpen = null;   // خانة «إضافة مدعوّ» تبقى مفتوحة لمن يضيف أكثر من واحد
  M.route('meeting', async (view, id) => {
    const m = await M.oneOf('meetings', String(id || ''));
    if (!m || !visible(m)) { view.innerHTML = `<div class="msg err">الاجتماع غير موجود أو خارج نطاقك</div>`; return; }
    const base = JSON.parse(JSON.stringify(m)), made = new Map();   // ما فُتحت عليه الصفحة، والمهامّ التي أُنشئت من قراراتها
    const cid = m.club_id, can = O.canMeet(cid), locked = m.status === STATUS.OK;
    const edit = can && !locked;
    const [all, tasks, off] = await Promise.all([M.rowsOf('meetings'), M.rowsOf('tasks'), O.officeOf(cid)]);
    const prev = all.filter(x => x.club_id === cid && x.id !== m.id && x.status !== STATUS.PLAN && String(x.date) <= String(m.date))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    const taskOf = (d) => tasks.find(t => t.id === d.task_id);
    const people = O.peopleOf(off);
    const ownerOpts = [{ v: '', t: 'اختر' }, ...people.map(p => ({ v: p.id + '|' + p.name, t: `${p.name} (${O.postsTxt(p.posts)})` })),
      ...(m.invitees || []).filter(x => !people.some(p => p.id === x.key)).map(x => ({ v: (x.key.startsWith('n:') ? '' : x.key) + '|' + x.name, t: `${x.name} (${x.post || 'مدعوّ'})` }))];
    const inv = m.invitees || [];
    const present = inv.filter(x => ['حاضر', 'متأخر'].includes(m.att?.[x.key])).length;
    const quorum = inv.length ? present * 2 > inv.length : false;
    const tStatus = (t) => !t ? '<span class="muted">—</span>' : t.status === M.TASK_DONE ? `<span class="tag ok">أُنجز ${esc(O.dt(t.closed))}</span>${t.outcome ? `<div class="muted" style="font-size:var(--t1)">${esc(t.outcome)}</div>` : ''}`
      : t.status === M.TASK_CANCEL ? '<span class="tag mut">أُلغي</span>' : t.due && t.due < today() ? `<span class="tag bad">متأخّر · ${esc(O.dt(t.due))}</span>` : `<span class="tag warn">قيد التنفيذ · ${esc(O.dt(t.due))}</span>`;
    const inp = (name, value, ph = '', type = 'text') => edit ? `<input name="${name}" type="${type}" value="${esc(value ?? '')}" placeholder="${esc(ph)}">` : esc(nz(value, '—'));
    const mins = (m.agenda || []).reduce((a, x) => a + (+x.mins || 0), 0);

    view.innerHTML = O.head(m.title || m.kind, `${(m.title || m.kind) !== m.kind ? m.kind + ' · ' : ''}${O.dFull(m.date)}${m.time ? ' · ' + m.time : ''}${m.place ? ' · ' + m.place : ''} · ${M.clubName(cid)}`,
      `${stTag(m.status)}<button class="btn-2" data-mprint>${icon('print')} المحضر</button><button class="btn-2" data-mcopy>${icon('copy')} نسخ الخلاصة</button>
       ${edit ? `<button class="btn-2" data-minfo>بيانات الاجتماع</button>` : ''}${can && m.status === STATUS.PLAN ? `<button class="btn-link bad" data-mdel>حذف</button>` : ''}`) + `
      ${O.flow([STATUS.PLAN, STATUS.HELD, STATUS.OK], [STATUS.PLAN, STATUS.HELD, STATUS.OK].indexOf(m.status),
        m.status === STATUS.PLAN ? { mine: can, next: 'يُعقد الاجتماع، ثمّ يُسجَّل الحضور وما دار في كلّ بند والقرارات، ويُضغط «حفظ وتسجيل انعقاد الاجتماع» (رئيس النادي أو متابعه أو مسؤول الإدارة).' }
        : m.status === STATUS.HELD ? { mine: O.isHead(cid), next: 'يعتمد رئيس النادي المحضر، فيُقفل ولا يُعدَّل بعده.' }
        : { done: true, next: 'اكتمل مسار الاجتماع. قراراته مهامّ تُتابَع في «متابعة المتربّين»، وتُعرض حصيلتها في الاجتماع القادم.' })}
      ${prev ? O.card('متابعة قرارات الاجتماع السابق', (prev.decisions || []).length ? `<p class="muted" style="margin-top:0;font-size:var(--t2)">${esc(prev.title || prev.kind)} · ${esc(M.dt(prev.date))}</p>
        <div class="tw"><table class="stack st1"><thead><tr><th>القرار</th><th>المسؤول</th><th>الحال</th></tr></thead><tbody>
        ${prev.decisions.map(d => `<tr><td>${esc(d.t)}</td><td>${esc(nz(d.owner_name))}</td><td>${tStatus(taskOf(d))}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">لم تُتّخذ قرارات في الاجتماع السابق.</p>', { ic: 'check' }) : ''}
      <form id="mform">
      ${O.card('جدول الأعمال', `<div class="tw"><table class="stack st1 m-agenda"><thead><tr><th>#</th><th>البند</th><th>يعرضه</th><th>المدّة (د)</th><th>ما دار فيه</th>${edit ? '<th></th>' : ''}</tr></thead><tbody>
        ${(m.agenda || []).map((a, i) => `<tr data-ag="${esc(a.id)}" ${edit ? `data-fold="${esc(a.id)}"` : ''}><td class="fh">${edit ? `<span class="fh-n">${i + 1}</span><button type="button" class="fh-b" aria-label="البند ${i + 1}"><span class="fh-s"></span></button>` : i + 1}</td><td>${inp('ag_t', a.t)}</td><td>${inp('ag_o', a.owner, 'اختياري')}</td><td>${inp('ag_m', a.mins, '', 'number')}</td>
          <td>${edit ? `<textarea name="ag_n" rows="2">${esc(a.notes || '')}</textarea>` : esc(nz(a.notes, '—'))}</td>${edit ? `<td><button type="button" class="btn-link bad" data-agdel="${i}">×</button></td>` : ''}</tr>`).join('')}
        </tbody></table></div>${edit ? `<button type="button" class="btn-2 btn-s" data-agadd>${icon('plus')} بند</button>` : ''}
        ${mins ? `<p class="muted" style="font-size:var(--t1);margin-bottom:0">المدّة المقدّرة: ${M.countAr(mins, 'دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة')}.</p>` : ''}`, { ic: 'clip' })}
      ${O.card('الحضور', `<p style="margin-top:0">${inv.length ? `حضر ${present} من ${inv.length}${m.status === STATUS.PLAN ? '' : quorum ? ' · <span class="tag ok">النصاب مكتمل</span>' : ' · <span class="tag warn">النصاب غير مكتمل</span>'}` : 'لا مدعوّين.'}</p>
        ${edit && inv.some(x => !m.att?.[x.key]) ? '<button type="button" class="btn-2 btn-s" data-allp style="margin-bottom:.5rem">الكلّ حاضر، ثمّ عدّل من غاب</button>' : ''}
        <div class="tw"><table class="stack st1 m-att"><thead><tr><th>الاسم</th><th>الصفة</th><th>الحال</th>${edit ? '<th></th>' : ''}</tr></thead><tbody>
        ${inv.map((x, i) => `<tr><td><b>${esc(x.name)}</b></td><td class="muted">${esc(nz(x.post, ''))}</td>
          <td>${edit ? `<select name="att" data-k="${esc(x.key)}"><option value="">—</option>${STATES.map(s => `<option ${m.att?.[x.key] === s ? 'selected' : ''}>${s}</option>`).join('')}</select>` : esc(m.att?.[x.key] || '—')}</td>
          ${edit ? `<td><button type="button" class="btn-link bad" data-invdel="${i}" aria-label="حذف ${esc(x.name)}">×</button></td>` : ''}</tr>`).join('')}</tbody></table></div>
        ${edit && (m.invitees || []).length > 2 ? `<button type="button" class="btn-2 btn-s" data-attall>${icon('check')} البقيّة حاضرون</button>` : ''}
        ${edit ? `<details class="m-inv" ${invOpen === m.id ? 'open' : ''}><summary>إضافة مدعوّ</summary><div class="row" style="align-items:end"><div class="field"><label for="f_invname">الاسم</label><input id="f_invname" placeholder="الاسم"></div>
          <div class="field"><label for="f_invpost">صفته</label><input id="f_invpost" list="l_invpost" placeholder="اختر أو اكتب"><datalist id="l_invpost">${['ضيف', 'مربٍّ', 'وليّ', 'ممثّل الإدارة'].map(x => `<option value="${x}">`).join('')}</datalist></div><div class="field"><button type="button" class="btn-2" data-invadd>إضافة</button></div></div>
          </details>` : ''}`, { ic: 'users' })}
      ${O.card('القرارات', `<p class="muted" style="margin-top:0;font-size:var(--t2)">كلّ قرار له مسؤول وأجل يصير مهمّة عند حفظ الاجتماع بعد انعقاده، فيتابعها مسؤول المتابعة حتى تُنجز.</p>
        <div class="tw"><table class="stack st1"><thead><tr><th>القرار</th><th>المسؤول</th><th>الأجل</th><th>التنفيذ</th>${edit ? '<th></th>' : ''}</tr></thead><tbody>
        ${(m.decisions || []).map((d, i) => `<tr data-dc="${esc(d.id)}"><td>${d.task_id || !edit ? esc(d.t) : `<input name="dc_t" value="${esc(d.t)}">`}</td>
          <td>${d.task_id || !edit ? esc(nz(d.owner_name)) : `<select name="dc_o">${ownerOpts.map(o => `<option value="${esc(o.v)}" ${o.v.endsWith('|' + d.owner_name) && d.owner_name ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`}</td>
          <td>${d.task_id || !edit ? esc(M.dt(d.due) || '—') : `<input type="date" name="dc_d" value="${esc(d.due || '')}">`}</td><td>${tStatus(taskOf(d))}</td>
          ${edit ? `<td>${d.task_id ? '' : `<button type="button" class="btn-link bad" data-dcdel="${i}">×</button>`}</td>` : ''}</tr>`).join('')}</tbody></table></div>
        ${edit ? `<button type="button" class="btn-2 btn-s" data-dcadd>${icon('plus')} قرار</button>` : ''}`, { ic: 'check' })}
      ${O.card('الخلاصة', `${edit ? `<textarea name="summary" style="min-height:6rem" placeholder="أهمّ ما دار، وما اتُّفق عليه…">${esc(m.summary || '')}</textarea>
          <div class="row" style="margin-top:.6rem">${field('موعد الاجتماع القادم', 'next_date', { type: 'date', value: m.next_date || '' })}${field('كاتب المحضر', 'scribe', { value: m.scribe || (M.has('secretary') ? O.me() : ''), list: (m.invitees || []).map(x => x.name).filter(Boolean) })}${field('رئيس الجلسة', 'chair', { value: m.chair || '', list: (m.invitees || []).map(x => x.name).filter(Boolean) })}</div>`
        : `<p>${esc(nz(m.summary, 'لا خلاصة.'))}</p><p class="muted" style="font-size:var(--t2)">كاتب المحضر: ${esc(nz(m.scribe))} · رئيس الجلسة: ${esc(nz(m.chair))}${m.next_date ? ' · الاجتماع القادم: ' + esc(M.dt(m.next_date)) : ''}</p>`}
        ${m.approved_by ? `<p class="muted" style="font-size:var(--t1)">اعتمد المحضرَ ${esc(m.approved_by)} في ${esc(O.dt(m.approved_at))}.</p>` : ''}`, { ic: 'book' })}
      </form>
      ${edit ? `<div class="m-actions"><span id="m-state" role="status"></span><button data-msave>${icon('check')} حفظ</button>
        ${m.status === STATUS.PLAN ? '<button class="btn-2" data-mheld>حفظ وتسجيل انعقاد الاجتماع</button>' : ''}
        ${m.status === STATUS.HELD && O.isHead(cid) ? '<button class="btn-2" data-mok>اعتماد المحضر</button>' : ''}</div>` : ''}
      ${locked && O.isHead(cid) ? '<div class="m-actions"><button class="btn-link" data-munlock>فكّ اعتماد المحضر للتعديل</button></div>' : ''}`;

    // قراءة النموذج
    const read = () => {
      const f = $('#mform', view);
      const agenda = $$('[data-ag]', f).map(tr => M.clean({ id: tr.dataset.ag, t: O.S($('[name=ag_t]', tr).value, 300), owner: O.S($('[name=ag_o]', tr).value, 120),
        mins: $('[name=ag_m]', tr).value.trim() || null, notes: O.S($('[name=ag_n]', tr).value, 3000) })).filter(a => a.t);
      const att = {}; $$('[name=att]', f).forEach(s => { if (s.value) att[s.dataset.k] = s.value; });
      const decisions = $$('[data-dc]', f).map(tr => {
        const old = (m.decisions || []).find(d => d.id === tr.dataset.dc) || { id: tr.dataset.dc };
        if (old.task_id) return old;
        const [oid, oname] = String($('[name=dc_o]', tr)?.value || '|').split('|');
        return M.clean({ id: old.id, t: O.S($('[name=dc_t]', tr)?.value, 300), owner_id: oid || null, owner_name: oname || null, due: O.D($('[name=dc_d]', tr)?.value) });
      }).filter(d => d.t);
      const v = vals($$('.card', view).at(-1));
      return { agenda, att, decisions, summary: O.S($('[name=summary]', f)?.value, 6000), next_date: O.D(v.next_date), scribe: O.S(v.scribe, 120), chair: O.S(v.chair, 120) };
    };
    const fold = M.folds($('.m-agenda', view), 'meet|' + m.id, { sum: (tr) => { const v = (n) => $(`[name=${n}]`, tr).value.trim(), sub = [v('ag_o'), v('ag_m') && v('ag_m') + ' د'].filter(Boolean).join(' · ');
      return `<b>${esc(v('ag_t') || 'بند بلا عنوان')}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${v('ag_n') ? '<span class="tag ok">كُتب ما دار</span>' : ''}`; } });
    const save = (patch) => save0(patch).catch(e => { fold.forMsg(e.message); throw e; });
    const save0 = async (patch = {}) => {
      const r = read(), next = { ...m, ...r, ...patch }; delete next.id;
      for (const x of next.agenda) x.mins = M.fixNum(x.mins, null, 1, 600, `مدّة «${x.t}» بالدقائق`);
      if (next.status !== STATUS.PLAN && next.date > today()) throw new Error(`موعد الاجتماع ${O.dLong(next.date)} لم يحن. إن قُدّم فغيّر تاريخه من «بيانات الاجتماع»`);
      if (next.next_date && next.next_date !== base.next_date && next.next_date <= next.date) throw new Error('موعد الاجتماع القادم قبل هذا الاجتماع أو في يومه. راجع التاريخ.');
      M.fixPlan(next.next_date, base.next_date, 'موعد الاجتماع القادم');
      for (const d of next.decisions) M.fixPlan(d.due, base.decisions?.find(x => x.id === d.id)?.due, `أجل «${d.t}»`);
      const now = await M.oneOf('meetings', m.id);   // قبل إنشاء أيّ مهمّة
      if (!now) throw new Error('حُذف هذا الاجتماع من جهاز آخر'); if (now.status !== base.status) throw new Error(M.MOVED);
      // اسمٌ وضعه التطبيق ولم يلمسه أحد لا يغلب ما كتبه غيره
      for (const k of ['scribe', 'chair']) { const i = $(`[name=${k}]`, view); if (i && i.value === i.defaultValue && now[k]) next[k] = now[k]; }
      if (next.status !== STATUS.PLAN) {
        for (const d of next.decisions) if (!d.task_id && d.owner_name) {
          d.task_id = made.get(d.id) || now.decisions?.find(x => x.id === d.id)?.task_id || await O.addTask({ club_id: cid, title: d.t, assignee_id: d.owner_id, assignee_name: d.owner_name, due: d.due,
            reason: 'قرار ' + (m.title || m.kind), meeting_id: m.id, meeting_title: `${m.title || m.kind} (${M.dt(m.date, 1)})`, source: 'meeting' });
          made.set(d.id, d.task_id);
        }
      }
      next.updated = today(); next.updated_by = O.me();
      return M.saveOver('meetings', m.id, base, next);
    };
    // من خرج قبل الحفظ سُئل: يحفظ، أو يبقى، أو يخرج
    const keep = edit ? M.hold({ back: 'meetings', paint: O.paintState, save: async () => {
      const seen = keep.count(); try { await save(); toast('حُفظ الاجتماع'); keep.clean(seen); return true; } catch (e) { toast(e.message, 'err'); return false; } } }) : null;
    if (keep) ['input', 'change'].forEach(ev => $('#mform', view).addEventListener(ev, (e) => { if (!/^f_inv/.test(e.target.id)) keep.touch(); }));
    const keepDraft = (mut) => { const r = read(); mut(r); Object.assign(m, r); }; // تعديل محلّي ثمّ إعادة الرسم
    const repaint = async (mut) => { keepDraft(mut); const x = { ...m }; delete x.id; await M.saveOver('meetings', m.id, base, x); M.render(); };
    if (edit) {
      $$('[name=ag_o]', view).forEach(x => x.setAttribute('list', 'l_scribe'));
      const aa = $('[data-attall]', view); if (aa) aa.onclick = () => { const l = $$('[name=att]', view).filter(x => !x.value); l.forEach(x => { x.value = 'حاضر'; x.dispatchEvent(new Event('change', { bubbles: true })); }); toast(l.length ? 'عُلّم من بقي حاضرًا، فاحفظ' : 'لم يبق أحد بلا علامة'); };
      $('[data-agadd]', view).onclick = () => repaint(r => { const x = M.uid(); M.foldSet('meet|' + m.id, x, true); r.agenda.push({ id: x, t: 'بند جديد' }); });
      $$('[data-agdel]', view).forEach(b => b.onclick = () => repaint(r => r.agenda.splice(+b.dataset.agdel, 1)));
      $('[data-dcadd]', view).onclick = () => repaint(r => r.decisions.push({ id: M.uid(), t: 'قرار جديد' }));
      $$('[data-dcdel]', view).forEach(b => b.onclick = () => repaint(r => r.decisions.splice(+b.dataset.dcdel, 1)));
      $$('[data-invdel]', view).forEach(b => b.onclick = () => repaint(() => { m.invitees = inv.filter((_, i) => i !== +b.dataset.invdel); }));
      $('[data-invadd]', view).onclick = () => { const n = O.S($('#f_invname', view).value, 120); if (!n) return toast('اكتب الاسم', 'err'); invOpen = m.id;
        repaint(() => { m.invitees = [...inv, { key: 'n:' + n, name: n, post: O.S($('#f_invpost', view).value, 80) }]; }); };
      if ($('[data-allp]', view)) $('[data-allp]', view).onclick = () => { $$('[name=att]', view).forEach(s => { if (!s.value) s.value = 'حاضر'; }); keep.touch(); };
      $('[data-msave]', view).onclick = async () => { await save(); toast('حُفظ الاجتماع'); M.render(); };
      const hb = $('[data-mheld]', view);
      if (hb) hb.onclick = async () => { const r = read(); if (m.date > today()) return toast(`موعد الاجتماع ${O.dLong(m.date)} لم يحن. إن قُدّم فغيّر تاريخه من «بيانات الاجتماع»`, 'err'); if (!Object.keys(r.att).length) return toast('سجّل الحضور أوّلًا', 'err');
        const orphan = r.decisions.filter(d => !d.task_id && !d.owner_name).map(d => `«${d.t}»`);
        if (orphan.length && !(await M.confirmBox(`${orphan.length === 1 ? 'قرار بلا مسؤول' : 'قرارات بلا مسؤول'}: ${orphan.join('، ')}. لن ${orphan.length === 1 ? 'يصير مهمّة، ولن يتابعه' : 'تصير مهامّ، ولن يتابعها'} أحد. أتسجّل الانعقاد على هذه الحال؟`))) return;
        const n = await save({ status: STATUS.HELD }); const k = n.decisions.filter(d => d.task_id).length;
        toast(k ? `سُجّل الانعقاد، وصار ${k === 1 ? 'قرار واحد مهمّة' : k + ' قرارات مهامّ'} لدى المسؤولين` : 'سُجّل انعقاد الاجتماع'); M.render(); };
      const ok = $('[data-mok]', view);
      if (ok) ok.onclick = async () => { await save({ status: STATUS.OK, approved_by: O.me(), approved_at: today() }); toast('اعتُمد المحضر'); M.render(); };
      $('[data-minfo]', view).onclick = () => modal({ title: 'بيانات الاجتماع', body: `${select('النوع', 'kind', Object.keys(KINDS), m.kind)}${field('العنوان', 'title', { value: m.title || '' })}
        <div class="row">${field('التاريخ', 'date', { type: 'date', value: m.date })}${M.timeField('التوقيت', 'time', m.time || '')}</div>${field('المكان', 'place', { value: m.place || '', list: ['مقرّ النادي', 'المسجد', 'عن بُعد'] })}`,
        actions: [{ label: 'حفظ', run: async (b) => { const v = vals(b); if (!O.D(v.date)) throw new Error('التاريخ مطلوب'); M.fixPlan(v.date, m.date, 'تاريخ الاجتماع');
          await save({ kind: KINDS[v.kind] ? v.kind : m.kind, title: O.S(v.title, 160), date: v.date, time: M.fixTime(v.time, m.time), place: O.S(v.place, 160) }); M.render(); } }] });
    }
    const del = $('[data-mdel]', view);
    if (del) del.onclick = async () => { if (!(await M.confirmBox('حذف هذا الاجتماع المبرمج؟'))) return; await M.removeDoc('meetings', m.id, () => M.docOf('meetings', m.id).delete(), 'حُذف الاجتماع', ['meeting', m.id]); keep?.clean(); M.go('meetings'); };
    const ul = $('[data-munlock]', view);
    if (ul) ul.onclick = async () => { const x = { ...m, status: STATUS.HELD }; delete x.id; await M.docOf('meetings', m.id).set(M.clean(x)); M.render(); };
    const summaryText = () => [`${m.title || m.kind} · ${O.dFull(m.date)}${m.place ? ' · ' + m.place : ''}`,
      inv.length ? `الحضور: ${present} من ${inv.length}` : '', '', 'جدول الأعمال:', ...(m.agenda || []).map((a, i) => `${i + 1}. ${a.t}${a.notes ? ' · ' + a.notes : ''}`),
      (m.decisions || []).length ? '\nالقرارات:' : '', ...(m.decisions || []).map((d, i) => `${i + 1}. ${d.t}${d.owner_name ? ' (' + d.owner_name + (d.due ? '، قبل ' + M.dt(d.due) : '') + ')' : ''}`),
      m.summary ? '\nالخلاصة: ' + m.summary : '', m.next_date ? 'الاجتماع القادم: ' + O.dLong(m.next_date) : ''].filter(x => x !== '').join('\n');
    $('[data-mcopy]', view).onclick = () => O.copyText(summaryText());
    $('[data-mprint]', view).onclick = () => O.openPrint(`محضر ${m.title || m.kind}`, `<p>${esc(m.kind)} · ${esc(O.dFull(m.date))}${m.time ? ' · ' + esc(m.time) : ''}${m.place ? ' · ' + esc(m.place) : ''} · ${esc(M.clubName(cid))}</p>
      <table><thead><tr><th>الحاضرون</th><th>الصفة</th><th>الحال</th></tr></thead><tbody>${inv.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.post || '')}</td><td>${esc(m.att?.[x.key] || '—')}</td></tr>`).join('')}</tbody></table>
      <table><thead><tr><th class="b">#</th><th>جدول الأعمال</th><th>ما دار</th></tr></thead><tbody>${(m.agenda || []).map((a, i) => `<tr><td class="b">${i + 1}</td><td>${esc(a.t)}</td><td>${esc(a.notes || '')}</td></tr>`).join('')}</tbody></table>
      <table><thead><tr><th class="b">#</th><th>القرار</th><th>المسؤول</th><th>الأجل</th></tr></thead><tbody>${(m.decisions || []).map((d, i) => `<tr><td class="b">${i + 1}</td><td>${esc(d.t)}</td><td>${esc(d.owner_name || '')}</td><td>${esc(M.dt(d.due) || '')}</td></tr>`).join('')}</tbody></table>
      ${m.summary ? `<p style="margin-top:12px;color:#16201c"><b>الخلاصة:</b> ${esc(m.summary)}</p>` : ''}
      <p style="margin-top:14px">كاتب المحضر: ${esc(nz(m.scribe))} &nbsp;·&nbsp; رئيس الجلسة: ${esc(nz(m.chair))}${m.next_date ? ' &nbsp;·&nbsp; الاجتماع القادم: ' + esc(M.dt(m.next_date)) : ''}</p>`);
  });
})();

/* ===================== بطاقة النشاط: طريقة واحدة لكلّ المشاريع، وأوتاد طبقتها الميدانية ===================== */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, today, icon, toast, modal, field, area, select, vals, nz } = M;
  const st = () => M.state;
  const PROJ = { club: 'النادي', manhal: 'الأفواج التربوية', zad: 'الزاد', rawahil: 'مدرسة الرواحل', sabili: 'هذه سبيلي', nour: 'مركز النور التربوي', awtad: 'أوتاد' };
  /* الفصل بين المهامّ: النشاط الميداني (خرجة، رحلة، مبيت…) مكانه أوتاد، وما سواه لمشروعه.
     السجلّ واحد: بطاقة النشاط نفسها، تظهر في أوتاد لمن يديرها، وفي رزنامة النادي لرئيسه. */
  const AW_KINDS = ['خرجة', 'رحلة', 'مبيت', 'مخيّم', 'نشاط رياضي', 'نشاط ترفيهي', 'ملتقى'];
  const OVERNIGHT = ['مبيت', 'مخيّم'];
  /* من ينظّم النشاط (org_by): فوج، أو نادٍ، أو ناديان، أو مشروع. وللتوأمة بطاقة واحدة: club_id النادي الذي يحمل رئيسه مسؤوليتها، وclub2 النادي الآخر */
  const TWIN = 'توأمة', ORG = [['club', 'نادٍ'], ['group', 'فوج'], ['twin', 'ناديان'], ['project', 'مشروع']];
  const orgBy = (a) => a.org_by || (a.project && a.project !== 'club' && a.project !== 'awtad' ? 'project' : 'club');
  const orgT = (a) => a.org_by === 'twin' ? `توأمة ${a.club_name || M.clubName(a.club_id)} و${a.club2_name || M.clubName(a.club2)}` : a.org_by === 'group' && a.group_name ? a.group_name : PROJ[a.org_proj || a.project] || '';
  const inC = (a, cid) => a.club_id === cid || (!!a.club2 && a.club2 === cid);
  const GEN_KINDS = ['تربوي', 'ثقافي', 'اجتماعي', 'دعوي', 'مسابقة', 'دورة', 'إفطار جماعي', 'أخرى'];
  const KINDS = [...GEN_KINDS, ...AW_KINDS, TWIN];
  const kindOpts = (only, org) => (org === 'twin' ? [...(only === 'awtad' ? [] : [TWIN, 'إفطار جماعي']), ...AW_KINDS] : only === 'awtad' ? AW_KINDS : KINDS.filter(k => k !== TWIN)).map(k => ({ v: k, t: AW_KINDS.includes(k) && only !== 'awtad' ? `${k} ← أوتاد` : k === TWIN ? 'لقاء مشترك' : k }));
  const STATUS = ['مقترح', 'معتمد', 'منفّذ', 'مقيَّم', 'ملغى'];
  // سلّم التقدير الموحّد في المنظومة؛ و«ضعيف» القديمة تُقرأ «يحتاج معالجة»
  const RATING = ['ممتاز', 'جيّد', 'مقبول', 'يحتاج معالجة'];
  const rateOf = (r) => r === 'ضعيف' ? 'يحتاج معالجة' : (r || '');
  const stCls = { 'مقترح': 'mut', 'معتمد': 'gold', 'منفّذ': 'warn', 'مقيَّم': 'ok', 'ملغى': 'bad' };
  const SAFETY = [['consent', 'موافقة الأولياء مكتوبة'], ['ratio', 'عدد كافٍ من المرافقين المؤطّرين'], ['aid', 'حقيبة إسعافات أوّلية ومن يُحسن استعمالها'],
    ['transport', 'وسيلة نقل آمنة ومرخّصة'], ['site', 'معاينة المكان مسبقًا'], ['phones', 'أرقام الطوارئ والأولياء في يد المسؤول'], ['plan', 'خطّة للطوارئ والعودة']];
  const GOALS = ['تحقّق', 'تحقّق جزئيًّا', 'لم يتحقّق'];
  const PSTATE = ['مسجَّل', 'مؤكَّد', 'معتذر'];
  const STAFF_ROLES = ['مسؤول النشاط', 'مسؤول مجموعة', 'مسعف', 'مسؤول التغذية', 'مسؤول البرنامج', 'سائق', 'مرافق'];
  // نسبة تأطير مقترحة: مؤطّر لكلّ ٨ في كلّ نشاط فيه مبيت، ولكلّ ١٢ في غيره
  const ratioMax = (a) => overnight(a) ? 8 : 12;

  const isAw = (a) => a.project === 'awtad';
  // ما فيه مبيت: نوعه مبيت أو مخيّم، أو يمتدّ أكثر من يوم. ولا يُستثنى الممتدّ إلا إن قيل صراحةً إنّ المشاركين يعودون إلى بيوتهم
  const multiDay = (a) => !!a.end && !!a.start && a.end > a.start;
  const overnight = (a) => isAw(a) && (OVERNIGHT.includes(a.kind) || (multiDay(a) && a.sleep !== 'لا'));
  // سؤال المبيت: يظهر للنشاط الميدانيّ الممتدّ أكثر من يوم، ولا يُحفظ بلا جواب
  const asksSleep = (v) => AW_KINDS.includes(v.kind) && !OVERNIGHT.includes(v.kind) && multiDay(v);
  const sleepField = (val) => `<div data-sleep hidden>${select('هل يبيت المشاركون خارج بيوتهم؟', 'sleep', [{ v: '', t: 'اختر' }, { v: 'نعم', t: 'نعم، يبيتون' }, { v: 'لا', t: 'لا، يعودون كلّ يوم' }], val || '')}
      <p class="muted" style="font-size:var(--t1);margin:-.2rem 0 .6rem">إن باتوا خارج بيوتهم اعتمده رئيس النادي، ثمّ مسؤول أوتاد المركزي.</p></div>`;
  const sleepWire = (b) => { const f = () => { $('[data-sleep]', b).hidden = !asksSleep(vals(b)); }; b.addEventListener('input', f); b.addEventListener('change', f); f(); };
  const sleepOf = (v) => { if (!asksSleep(v)) return null; if (!['نعم', 'لا'].includes(v.sleep)) throw new Error('النشاط أكثر من يوم: أجب، هل يبيت المشاركون خارج بيوتهم؟'); return v.sleep; };
  // مسؤول أوتاد المركزي: الإدارة والمتابع المركزي، ومسؤول مشروع أوتاد غير المقيَّد بنادٍ
  // مسؤول أوتاد المركزي: صفة صريحة؛ وتبقى الطريقة القديمة (مسؤول مشروع مع أوتاد بلا نادٍ) سارية لمن ضُبط بها
  const awCentral = () => O.isTop() || M.has('awtad_lead') || (M.has('module_lead') && M.okModule('awtad') && !st().user?.club_id);
  const projOk = (k) => k === 'club' || M.okModule(k);
  const visible = (a) => O.isTop() || (a.club_id && a.club_id === st().user?.club_id) || (a.club2 && a.club2 === st().user?.club_id) || a.by_id === O.myId() || (!a.club_id && projOk(a.project)) || (isAw(a) && awCentral());
  const canPropose = () => O.live() && (M.inOffice() || ['awtad_lead', 'module_lead', 'mentor'].some(M.has));
  const canEdit = (a) => O.live() && (O.isHead(a.club_id) || (M.has('activities') && O.mine(a.club_id)) || a.by_id === O.myId()
    || (M.has('module_lead') && M.okModule(a.project)) || (isAw(a) && awCentral()));
  const going = (a) => (a.participants || []).filter(p => p.state !== 'معتذر');
  const sure = (a) => (a.participants || []).filter(p => p.state === 'مؤكَّد');
  const ready = (a) => {
    const lg = a.logistics || [], sf = SAFETY.filter(([k]) => a.safety?.[k]).length;
    let tot = lg.length + SAFETY.length, ok = lg.filter(x => x.done).length + sf;
    if (isAw(a)) { const g = going(a); tot += g.length + 1; ok += g.filter(p => p.consent).length + ((a.staff || []).length ? 1 : 0); }
    return tot ? Math.round(ok / tot * 100) : 0;
  };
  // من انطلق يبقى في التعداد حتى يعود، ولو غُيّرت حاله إلى «معتذر»
  const rollOf = (a) => { const r = a.roll || {}, g = (a.participants || []).filter(p => p.state !== 'معتذر' || r.out?.[p.k]);
    return { out: g.filter(p => r.out?.[p.k]), back: g.filter(p => r.back?.[p.k]), g }; };
  const rollOpen = (a) => ['معتمد', 'منفّذ'].includes(a.status) || (a.status === 'مقترح' && Object.keys(a.roll?.out || {}).length > 0);
  const inDays = (d, n) => d && d >= today() && d <= M.daysAgo(-n);
  // ما يحتاج انتباه رئيس النادي ومسؤول أوتاد في كلّ نشاط
  // ما ينقص البطاقة عند الاعتماد: يُعرض على المعتمِد ولا يمنعه
  const gaps = (a) => {
    if (!isAw(a)) return [];
    const g = going(a), miss = g.filter(p => !p.consent).length, staff = (a.staff || []).length, sf = SAFETY.filter(([k]) => !a.safety?.[k]).length;
    return [!g.length && 'لا مشاركين بعد', miss && `أذونات أولياء ناقصة: ${miss} من ${g.length}`, !staff && 'لا مؤطّرين', staff && g.length / staff > ratioMax(a) && `مؤطّر لكلّ ${Math.ceil(g.length / staff)}، والمقترح لكلّ ${ratioMax(a)}`,
      !O.S(a.place) && 'المكان غير مكتوب', !(a.program || []).length && 'البرنامج غير مكتوب', !O.S(a.transport) && 'وسيلة النقل غير مكتوبة', sf && `بنود السلامة غير المؤشَّرة: ${sf} من ${SAFETY.length}`].filter(Boolean);
  };
  // موعد ما فيه مبيت ومكانه: عليهما اعتمد المركزي، فإن تغيّرا أعاد النظر
  const span = (a) => a.end && a.end !== a.start ? `من ${M.dt(a.start)} إلى ${M.dt(a.end)}` : M.dt(a.start);
  const moved = (x, y) => [x.start !== y.start || (x.end || x.start) !== (y.end || y.start) ? `الموعد: كان ${span(x)}، وصار ${span(y)}` : '', (x.place || '') !== (y.place || '') ? `المكان: كان «${x.place || '—'}»، وصار «${y.place || '—'}»` : ''].filter(Boolean);
  const attention = (a) => {
    const out = [];
    if (a.status === 'ملغى' || a.status === 'مقيَّم') return out;
    if (a.status === 'مقترح') out.push(a.returned ? 'أُعيد إلى النادي للاستكمال' : overnight(a) && a.club_ok ? 'ينتظر اعتماد أوتاد المركزي' : 'ينتظر اعتماد رئيس النادي');
    const past = (a.end || a.start || '9') < today();
    if (a.status === 'منفّذ') out.push('نُفّذ ولم يُقيَّم'); else if (a.status === 'معتمد' && past) out.push('انقضى موعده: سجّل تنفيذه');
    if (isAw(a) && rollOpen(a)) {
      const r = rollOf(a);
      if (r.out.length && r.back.length < r.out.length) out.push(`لم يُسجَّل رجوع ${r.out.length - r.back.length} من المنطلقين`);
    }
    if (a.status === 'معتمد' && inDays(a.start, 14)) {
      if (isAw(a)) {
        const g = going(a), miss = g.filter(p => !p.consent).length, staff = (a.staff || []).length;
        if (!g.length) out.push('لا مشاركين بعد');
        if (miss) out.push(`أذونات أولياء ناقصة: ${miss}`);
        if (!staff) out.push('لا مؤطّرين');
        else if (g.length / staff > ratioMax(a)) out.push('التأطير أقلّ من النسبة المقترحة');
      }
      const r = ready(a); if (r < 70) out.push(`الجاهزية ${r}٪`);
    }
    return out;
  };
  const attnList = (xs, label) => {
    const rows = xs.map(a => [a, attention(a)]).filter(([, w]) => w.length);
    return rows.length ? `<div class="card"><header><h2>${icon('bell')}${esc(label)}</h2><span class="tag warn">${rows.length}</span></header>
      <div class="a-attn">${rows.map(([a, w]) => `<button class="a-row" data-aopen="${esc(a.id)}"><span class="a-d"><b>${esc(String(a.start || '').slice(8) || '—')}</b>${esc(O.dayName(a.start) || '')}</span>
        <span class="a-b"><b>${esc(a.title)}</b><span class="muted">${esc(orgT(a))}${a.club_id && a.org_by !== 'twin' ? ' · ' + esc(M.clubName(a.club_id)) : ''}</span></span>
        <span class="a-w">${w.map(x => `<span class="tag warn">${esc(x)}</span>`).join('')}</span></button>`).join('')}</div></div>` : '';
  };
  // معتمد مضى يومه: ليس «معتمدًا» ينتظر، بل عملٌ ينتظر أن يُسجَّل تنفيذه
  const stTagA = (a) => a.status === 'معتمد' && (a.end || a.start || '9') < today() ? '<span class="tag warn">انقضى موعده</span>' : `<span class="tag ${stCls[a.status] || 'mut'}">${esc(a.status)}</span>`;
  const row = (a, extra = '') => `<button class="a-row${(a.end || a.start || '') < today() ? ' past' : ''}" data-aopen="${esc(a.id)}"><span class="a-d"><b>${esc(String(a.start || '').slice(8) || '—')}</b>${esc(O.dayName(a.start) || '')}</span>
    <span class="a-b"><b>${esc(a.title)}</b><span class="muted">${esc(orgT(a))} · ${esc(a.kind || '')}${a.place ? ' · ' + esc(a.place) : ''}${extra}</span></span>
    ${stTagA(a)}</button>`;

  const spanOk = (v, cur) => { M.fixPlan(v.start, cur.start, 'تاريخ النشاط'); M.fixPlan(v.end, cur.end, 'تاريخ النهاية');
    if (O.D(v.end) && (v.end !== cur.end || v.start !== cur.start) && new Date(v.end) - new Date(v.start) > 60 * 864e5) throw new Error('المدّة أطول من شهرين. راجع تاريخ النهاية، والمحضن الموسميّ يُسجَّل في مركز النور.'); };
  const actSug = async (b) => {
    // نشاط الأيّام المتتابعة: التوقيت فيه بداية اليوم الأوّل، وبرنامج كلّ يوم في بطاقته
    const tl = $('[name=time]', b)?.closest('.field').querySelector('label'), nm = () => { tl.textContent = $('[data-span] [data-sv=many]', b).classList.contains('on') ? 'ساعة البداية في اليوم الأوّل' : 'التوقيت'; }; if (tl) { b.addEventListener('change', nm); nm(); }
    const l = (await M.rowsOf('activities').catch(() => [])).filter(visible); if (!b.isConnected) return; M.suggest(b, 'place', l.map(x => x.place)); M.suggest(b, 'owner', l.map(x => x.owner)); };
  const spanAsk = (b, v) => { if ($('[data-span] [data-sv=many]', b).classList.contains('on') && !O.D(v.end)) throw new Error('حدّد اليوم الأخير، أو اختر «يوم واحد»'); };
  // إنشاء نشاط: النوع الميداني يذهب إلى أوتاد تلقائيًّا
  async function newActivity({ only = null, cid = null, org = 'club', kind: k0, title: t0, date: d0, time: h0, gid, goals = [], ram } = {}) {
    const projs = Object.keys(PROJ).filter(k => projOk(k) && k !== 'club' && k !== 'awtad'), orgs = ORG.filter(([k]) => k !== 'project' || (only !== 'awtad' && projs.length));
    // التوأمة تختار فوجًا من نادٍ آخر، فتُقرأ أسماء الأفواج كلّها (الاسم والمستوى وحدهما)
    const [allG, allC] = await Promise.all([M.rowsOf('groups').catch(() => []), M.rowsOf('clubs').catch(() => [])]);
    const cn = (id) => allC.find(c => c.id === id)?.name || M.clubName(id), live = allG.filter(g => g.status !== 'متوقف' && allC.find(c => c.id === g.club_id)?.status !== 'متوقف');
    const mineG = live.filter(g => M.okGroup(g.id)), g1 = (id) => live.find(g => g.id === id);
    const mates = (g) => g ? live.filter(x => x.club_id !== g.club_id && x.level === g.level && (!g.gender || !x.gender || x.gender === g.gender)) : [];
    if (org !== 'club' && !mineG.length) { if (org === 'twin') return toast('التوأمة بين فوجين، ولا فوج في نطاقك', 'err'); org = 'club'; }
    modal({ title: only === 'awtad' ? 'نشاط ميداني جديد · أوتاد' : 'نشاط جديد', body: `${M.seg('من ينظّمه؟', orgs.filter(([k]) => mineG.length || !['group', 'twin'].includes(k)), org, 'data-org')}
      <div data-o="group twin">${select('الفوج', 'group_id', mineG.map(g => ({ v: g.id, t: st().clubs.length > 1 ? `${g.name} · ${cn(g.club_id)}` : g.name })), gid || mineG[0]?.id)}</div>
      <div data-o="twin"><div data-g2></div><div data-rs></div></div>
      <div data-o="project">${projs.length ? select('المشروع', 'project', projs.map(k => ({ v: k, t: PROJ[k] })), projs[0]) : ''}</div>
      ${field('اسم النشاط', 'title', { required: true, value: t0 })}
      <div data-kd>${select('النوع', 'kind', kindOpts(only, org), k0 || (only === 'awtad' ? 'خرجة' : org === 'twin' ? TWIN : 'تربوي'))}</div>
      ${only === 'awtad' ? '<p class="muted" style="font-size:var(--t1);margin:-.2rem 0 .6rem">أوتاد للنشاط الذي يدوم ساعات أو أيّامًا. أمّا المحضن الموسميّ الممتدّ أسابيع بطلبة ثابتين فيُسجَّل في مركز النور.</p>' : '<p class="muted" style="font-size:var(--t1);margin:-.2rem 0 .6rem">الخرجة والرحلة والمبيت والمخيّم والنشاط الرياضي والترفيهي والملتقى تُدار في أوتاد للنشاطات والرحلات. والدورة التكوينية تُنظَّم هنا، ولقاءاتها وحضورها في مدرسة الرواحل.</p>'}
      ${M.span({ from: d0 || today() })}${sleepField()}
      ${M.timeField('التوقيت', 'time', h0 || '', '09:00 – 12:00')}${field('المكان', 'place')}<div data-o="club project">${O.clubsMine().length ? select('النادي', 'club_id', [...(awCentral() ? [{ v: '', t: 'نشاط مركزي' }] : []), ...O.clubsMine().map(c => ({ v: c.id, t: c.name }))], cid || O.curClub() || '') : ''}</div>`,
      onOpen: (b) => { sleepWire(b); actSug(b);
        // ما يخصّ الجهة المنظِّمة وحده يظهر. وفي التوأمة: الفوج الثاني من المسار نفسه، ثمّ من يحمل مسؤوليتها
        const pair = () => { const g = g1($('[name=group_id]', b)?.value), l = mates(g);
          $('[data-g2]', b).innerHTML = l.length ? select(`الفوج الآخر (${g.level || 'المسار نفسه'})`, 'group2', l.map(x => ({ v: x.id, t: `${x.name} · ${cn(x.club_id)}` })), l[0].id) : `<div class="msg info">لا فوج من مسار ${esc(g?.level || 'هذا الفوج')} في نادٍ آخر، فلا توأمة ممكنة الآن.</div>`; who(); const s = $('[name=group2]', b); if (s) s.addEventListener('change', who); };
        const who = () => { const a = g1($('[name=group_id]', b)?.value), z = g1($('[name=group2]', b)?.value), was = $('[data-rs] .on', b)?.dataset.sv;
          $('[data-rs]', b).innerHTML = z ? M.seg('من يحمل مسؤوليتها؟', [a, z].map(g => [g.club_id, `رئيس ${cn(g.club_id)}`]), [a, z].some(g => g.club_id === was) ? was : a.club_id) : ''; $$('[data-rs] [data-sv]', b).forEach(x => x.onclick = () => M.segPick(x)); };
        const show = () => { $$('[data-o]', b).forEach(x => { x.hidden = !x.dataset.o.split(' ').includes(org); }); if (org === 'twin') pair(); };
        $$('[data-org] [data-sv]', b).forEach(x => x.onclick = () => { const was = org; org = x.dataset.sv; M.segPick(x); show();
          if ((was === 'twin') !== (org === 'twin')) { const k = $('[name=kind]', b), o = kindOpts(only, org); k.innerHTML = o.map(y => `<option value="${esc(y.v)}">${esc(y.t)}</option>`).join(''); k.dispatchEvent(new Event('change', { bubbles: true })); } });
        $('[name=group_id]', b)?.addEventListener('change', () => org === 'twin' && pair()); show();
        // المبيت والمخيّم أيّام متتابعة، فتُفتح خانة النهاية وحدها
        $('[name=kind]', b).addEventListener('change', (e) => { const m = $('[data-span] [data-sv=many]', b); if (['مبيت', 'مخيّم'].includes(e.target.value) && !m.classList.contains('on')) m.click(); }); },
      actions: [{ label: 'إنشاء البطاقة', run: async (b) => {
        const v = vals(b); if (!O.S(v.title)) throw new Error('اكتب اسم النشاط'); if (!O.D(v.start)) throw new Error('حدّد تاريخ النشاط'); spanAsk(b, v);
        if (O.D(v.end) && v.end < v.start) throw new Error('تاريخ النهاية قبل البداية');
        spanOk(v, {});
        const kind = KINDS.includes(v.kind) ? v.kind : 'أخرى';
        const A = ['group', 'twin'].includes(org) ? g1(v.group_id) : null, Z = org === 'twin' ? g1(v.group2) : null, had = await M.rowsOf('activities');
        if (org === 'group' && !A) throw new Error('اختر الفوج'); if (org === 'twin' && !Z) throw new Error('اختر الفوج الآخر: من المسار نفسه، في نادٍ آخر');
        const resp = Z && $('[data-rs] .on', b)?.dataset.sv === Z.club_id ? Z : A, club = A ? resp.club_id : v.club_id || null;
        // التوأمة بطاقة واحدة: إن سجّلها أحد الناديين فلا يسجّلها الآخر
        if (Z) { const x = had.find(x => x.org_by === 'twin' && x.start === v.start && x.status !== 'ملغى' && [x.group_id, x.group2].sort().join() === [A.id, Z.id].sort().join()); if (x) throw new Error(`هذه التوأمة مسجَّلة من قبل باسم «${x.title}»، وهي ظاهرة للناديين.`); }
        if (had.some(x => x.start === v.start && x.status !== 'ملغى' && (x.club_id || '') === (club || '') && M.nmKey(x.title) === M.nmKey(v.title))) throw new Error('هذا النشاط مسجَّل من قبل في اليوم نفسه.');
        const orgF = { org_by: org, ...(A ? { group_id: resp.id, group_name: resp.name } : {}), ...(Z ? { club2: (resp === A ? Z : A).club_id, group2: (resp === A ? Z : A).id, group2_name: (resp === A ? Z : A).name, club_name: cn(resp.club_id), club2_name: cn((resp === A ? Z : A).club_id), level: A.level } : {}) };
        let project = only === 'awtad' ? 'awtad' : (org === 'project' && PROJ[v.project] ? v.project : 'club');
        if (org === 'project' && AW_KINDS.includes(kind)) orgF.org_proj = project;
        if (AW_KINDS.includes(kind)) project = 'awtad';
        else if (project === 'awtad') throw new Error('أوتاد للنشاطات الميدانية: اختر خرجة أو رحلة أو مبيتًا أو مخيّمًا أو نشاطًا رياضيًّا أو ترفيهيًّا أو ملتقى');
        const sleep = sleepOf(v);
        const id = M.uid();
        await M.docOf('activities', id).set(M.clean({ title: O.S(v.title, 200), project, kind, start: v.start, end: O.D(v.end), ...(sleep ? { sleep } : {}),
          time: M.fixTime(v.time), place: O.S(v.place, 200), club_id: club, ...orgF, status: 'مقترح', owner: O.me(), goals, ...(ram ? { ram } : {}), logistics: [], roles: [], safety: {},
          ...(project === 'awtad' ? { participants: [], staff: [], program: [], roll: {} } : {}),
          created: today(), created_by: O.me(), by_id: O.myId() }));
        if (project === 'awtad' && only !== 'awtad') toast('نشاط ميداني: صار في أوتاد، ويبقى ظاهرًا في رزنامة النادي');
        M.go('activity', id);
      } }] });
  }

  /* ---------- رزنامة النادي: كلّ الأنشطة من كلّ المشاريع، ولرئيس النادي متابعتها ---------- */
  M.route('activities', async (view) => {
    const all = (await M.rowsOf('activities')).filter(visible);
    let pj = sessionStorage.getItem('mq-apj') || 'all', ss = sessionStorage.getItem('mq-ast') || 'all', mode = sessionStorage.getItem('mq-amode') || 'cal';
    const cid = O.curClub();
    const inClub = all.filter(a => O.clubsMine().length < 2 || !a.club_id || inC(a, cid));
    const list = inClub.filter(a => (pj === 'all' || a.project === pj) && (ss === 'all' || a.status === ss))
      .sort((a, b) => String(a.start).localeCompare(String(b.start)));
    const t0 = today();
    const byMonth = new Map();
    for (const a of list) { const k = String(a.start || '').slice(0, 7) || '—'; if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k).push(a); }
    const head = O.isTop() || O.isHead(cid);
    const awN = inClub.filter(a => isAw(a) && a.status !== 'ملغى' && (a.end || a.start || '') >= t0).length;
    const canAw = M.allowedViews().includes('awtad');
    view.innerHTML = O.head('رزنامة الأنشطة', 'كلّ أنشطة النادي من كلّ المشاريع في مكان واحد؛ والنشاطات الميدانية تُدار تفصيلًا في أوتاد',
      `${canAw ? `<button class="btn-2" data-go="awtad">${icon('tent')} أوتاد</button>` : ''}${canPropose() ? `<button data-anew>${icon('plus')} نشاط جديد</button>` : ''}`) + O.clubPicker() + `
      <div class="grid g4" style="margin-bottom:1rem">
        ${O.stat('قادمة', inClub.filter(a => a.status !== 'ملغى' && (a.end || a.start || '') >= t0).length, awN ? `منها ${awN} في أوتاد` : '')}
        ${O.stat('تنتظر الاعتماد', inClub.filter(a => a.status === 'مقترح').length, '', inClub.some(a => a.status === 'مقترح') ? 'gold' : '')}
        ${O.stat('انقضت ولم تُقيَّم', inClub.filter(a => a.status === 'منفّذ' || (a.status === 'معتمد' && (a.end || a.start || '9') < t0)).length)}
        ${O.stat('قُيّمت', inClub.filter(a => a.status === 'مقيَّم').length)}
      </div>
      ${head ? attnList(inClub, 'يحتاج متابعتك') : ''}
      <div class="card">
        <div class="chips" style="margin-bottom:.4rem">${O.chip('amode', 'cal', mode, 'الرزنامة')}${O.chip('amode', 'list', mode, 'القائمة')}
          <span style="width:1px;background:var(--line);margin-inline:.3rem"></span>${O.chip('apj', 'all', pj, 'كلّ المشاريع')}${Object.keys(PROJ).filter(projOk).map(k => O.chip('apj', k, pj, esc(PROJ[k]))).join('')}</div>
        <div class="chips" style="margin-bottom:.8rem">${O.chip('ast', 'all', ss, 'كلّ الحالات')}${STATUS.map(s => O.chip('ast', s, ss, s)).join('')}</div>
        ${!list.length ? O.empty('لا أنشطة هنا', 'اقترح نشاطًا فتُملأ بطاقته خطوة خطوة، ويعتمده رئيس النادي.')
          : mode === 'cal' ? [...byMonth].map(([k, xs]) => `<div class="a-month"><h3>${esc(k === '—' ? 'بلا تاريخ' : M.monthName(k))}</h3>${xs.map(a => row(a)).join('')}</div>`).join('')
          : `<div class="tw"><table class="stack st1 tight"><thead><tr><th>النشاط</th><th>المشروع</th><th>الموعد</th><th>الجاهزية</th><th>الحال</th></tr></thead><tbody>
              ${list.map(a => `<tr><td><button class="btn-link" data-aopen="${esc(a.id)}"><b>${esc(a.title)}</b></button><div class="muted" style="font-size:var(--t1)">${esc(a.kind || '')}${a.club_id ? ' · ' + esc(M.clubName(a.club_id)) : ''}</div></td>
                <td>${isAw(a) ? `<span class="tag">${esc(PROJ.awtad)}</span>` : esc(orgT(a))}</td><td>${esc(O.dLong(a.start))}${a.end && a.end !== a.start ? ' ← ' + esc(M.dt(a.end)) : ''}</td>
                <td>${M.bar(ready(a), 100)}</td><td class="nl">${stTagA(a)}</td></tr>`).join('')}</tbody></table></div>`}
      </div>${M.season.list()}`;
    O.bindClubPicker(view);
    for (const [k, key] of [['amode', 'mq-amode'], ['apj', 'mq-apj'], ['ast', 'mq-ast']]) $$(`[data-${k}]`, view).forEach(b => b.onclick = () => { sessionStorage.setItem(key, b.dataset[k]); M.render(); });
    $$('[data-aopen]', view).forEach(b => b.onclick = () => M.go('activity', b.dataset.aopen));
    const nb = $('[data-anew]', view); if (nb) nb.onclick = () => newActivity({ cid });
  });

  /* ---------- أوتاد للنشاطات والرحلات ---------- */
  M.route('awtad', async (view) => {
    const central = awCentral();
    const all = (await M.rowsOf('activities')).filter(a => isAw(a) && visible(a));
    const clubs = central ? st().clubs : O.clubsMine();
    let wc = sessionStorage.getItem('mq-awc') || (central ? 'all' : (O.curClub() || 'all'));
    if (wc !== 'all' && !clubs.some(c => c.id === wc)) wc = 'all';
    const xs = all.filter(a => wc === 'all' || inC(a, wc));
    const t0 = today(), yr = t0.slice(0, 4);
    const up = xs.filter(a => a.status !== 'ملغى' && (a.end || a.start || '') >= t0).sort((a, b) => String(a.start).localeCompare(String(b.start)));
    const past = xs.filter(a => !up.includes(a)).sort((a, b) => String(b.start).localeCompare(String(a.start)));
    const myApprove = xs.filter(a => a.status === 'مقترح' && ((a.club_id && O.isHead(a.club_id) && !a.club_ok) || (central && (overnight(a) ? (a.club_ok || !a.club_id) : !a.club_id))));
    const extra = (a) => { const g = going(a); return g.length ? ` · المشاركون ${g.length} · الأذونات ${g.filter(p => p.consent).length}/${g.length}` : ''; };
    const role = central ? 'مسؤول أوتاد المركزي: ترى نشاطات كلّ الأندية، وتعتمد المبيت والمخيّم بعد رئيس النادي.'
      : M.has('activities') ? 'أنت ممثّل أوتاد في ناديك: تُعِدّ النشاط الميداني وتسجّل المشاركين وأذونات أوليائهم، وتُجري التعداد، ثمّ تقيّمه.'
      : O.isHead(O.curClub()) ? 'رئيس النادي: تعتمد نشاطات ناديك الميدانية وتتابع جاهزيتها؛ وتظهر لك أيضًا في رزنامة الأنشطة.' : '';
    view.innerHTML = O.head('أوتاد', 'للنشاطات والرحلات: الخرجات والرحلات والمبيتات والمخيّمات والأنشطة الرياضية والترفيهية',
      `${M.allowedViews().includes('activities') ? `<button class="btn-2" data-go="activities">${icon('flag')} رزنامة النادي</button>` : ''}${canPropose() ? `<button data-awnew>${icon('plus')} نشاط ميداني</button>` : ''}`) + `
      ${clubs.length > 1 ? `<div class="chips" style="margin-bottom:.8rem">${O.chip('awc', 'all', wc, 'كلّ الأندية')}${clubs.map(c => O.chip('awc', c.id, wc, esc(c.name))).join('')}</div>` : ''}
      ${role ? `<div class="msg info">${esc(role)}</div>` : ''}
      <div class="grid g4" style="margin-bottom:1rem">
        ${O.stat('قادمة', up.length)}
        ${O.stat('تنتظر اعتمادك', myApprove.length, '', myApprove.length ? 'gold' : '')}
        ${O.stat('انقضت ولم تُقيَّم', xs.filter(a => a.status === 'منفّذ' || (a.status === 'معتمد' && (a.end || a.start || '9') < t0)).length)}
        ${O.stat('مشاركون مؤكَّدون', xs.filter(a => String(a.start).startsWith(yr) && a.status !== 'ملغى').reduce((n, a) => n + sure(a).length, 0), 'هذه السنة')}
      </div>
      ${attnList(xs, 'يحتاج انتباهًا')}
      <div class="card"><header><h2>${icon('tent')}النشاطات القادمة</h2></header>
        ${up.length ? up.map(a => row(a, (a.club_id && wc === 'all' ? ' · ' + esc(M.clubName(a.club_id)) : '') + extra(a))).join('')
          : O.empty('لا نشاط ميدانيّ قادم', 'خرجة أو رحلة أو مبيت أو مخيّم: أنشئ بطاقته، ثمّ سجّل المشاركين وأذونات أوليائهم.')}</div>
      ${past.length ? `<div class="card"><header><h2>السابقة</h2><span class="tag mut">${past.length}</span></header>
        <div class="tw"><table class="stack st1 tight"><thead><tr><th>النشاط</th><th>الموعد</th><th>المشاركون</th><th>التقدير</th><th>الحال</th></tr></thead><tbody>
        ${past.slice(0, 60).map(a => `<tr><td><button class="btn-link" data-aopen="${esc(a.id)}"><b>${esc(a.title)}</b></button><div class="muted" style="font-size:var(--t1)">${esc(a.kind || '')}${a.club_id ? ' · ' + esc(M.clubName(a.club_id)) : ''}</div></td>
          <td>${esc(O.dLong(a.start))}</td><td>${a.eval?.actual ?? going(a).length}</td><td>${esc(nz(a.eval?.rating, '—'))}</td><td><span class="tag ${stCls[a.status] || 'mut'}">${esc(a.status)}</span></td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
    $$('[data-awc]', view).forEach(b => b.onclick = () => { sessionStorage.setItem('mq-awc', b.dataset.awc); M.render(); });
    $$('[data-aopen]', view).forEach(b => b.onclick = () => M.go('activity', b.dataset.aopen));
    const nb = $('[data-awnew]', view); if (nb) nb.onclick = () => newActivity({ only: 'awtad', cid: wc !== 'all' ? wc : null });
  });

  /* ---------- بطاقة النشاط ---------- */
  M.route('activity', async (view, id) => {
    const a = M.actIn(await M.oneOf('activities', String(id || '')));
    if (!a || !visible(a)) { view.innerHTML = '<div class="msg err">النشاط غير موجود أو خارج نطاقك</div>'; return; }
    const aw = isAw(a), night = overnight(a);
    const ed = canEdit(a) && a.status !== 'ملغى', seePh = M.canSeeContact('activities', a.club_id, a.project) || a.by_id === O.myId();   // هواتف المؤطّرين ومن هو من خارج الأفواج
    const headCan = O.live() && !!a.club_id && O.isHead(a.club_id) && !a.club_ok;
    const centralCan = O.live() && aw && awCentral() && (night ? (!!a.club_ok || !a.club_id) : !a.club_id);
    const topCan = O.live() && O.isTop();
    const canAppr = a.status === 'مقترح' && (headCan || centralCan || topCan);
    const evalOn = ['منفّذ', 'مقيَّم'].includes(a.status) || (a.status === 'معتمد' && (a.end || a.start || '9') <= today());
    const rollOn = aw && rollOpen(a);   // ومن انطلق يبقى تعداده مفتوحًا ولو عاد النشاط إلى انتظار الاعتماد وهم في الطريق
    const ev = a.eval || {};
    const txt = (name, v, ph = '') => ed ? `<textarea name="${name}" placeholder="${esc(ph)}">${esc(v || '')}</textarea>` : `<p>${esc(nz(v, '—'))}</p>`;
    let n = 0;
    // على الهاتف تُطوى الأقسام: يُفتح ما تحتاجه المرحلة وحده، ويبقى من غيره عنوانه وخلاصته
    const over = (a.end || a.start || '9') < today(), phase = a.status === 'ملغى' ? '' : evalOn && over || ['منفّذ', 'مقيَّم'].includes(a.status) ? 'eval' : rollOn && (a.start || '9') <= today() ? 'roll' : 'prep';
    const rl = rollOf(a), missing = rl.out.length > rl.back.length;   // من انطلق ولم يُسجَّل رجوعه: لا يُطوى التعداد
    let opened = false;
    const sec = (t, body, cls = '', brief = '', key = '') => {
      const open = key === 'roll' && missing ? true : phase === 'prep' ? !brief && !opened && key !== 'eval' : key && key === phase; if (open) opened = true;
      return `<section class="card a-sec ${cls}" data-fold="${esc(t)}" ${open ? 'data-open' : ''}><header class="fh"><h2><span class="a-n">${++n}</span><span>${esc(t)}<small class="fh-s">${brief ? esc(brief) : '<span class="tag mut">لم يُكتب بعد</span>'}</small></span></h2>
        <button type="button" class="fh-b" aria-label="${esc(t)}"></button></header>${body}</section>`; };
    const join = (...x) => x.filter(Boolean).join(' · ');
    // هاتف وليّ المتربّي لا يُنسخ في بطاقة النشاط (يقرؤها أعضاء المنظومة): يُجلب من ملفّه لمن يحقّ له وحده
    const memPh = aw && (a.participants || []).some(p => p.pid) ? new Map((await M.rowsOf('members')).map(m => [m.id, M.canSeePrivate(m.group_id) ? m.guardian_phone || '' : null])) : new Map();
    const phOf = (p) => p.pid ? memPh.get(p.pid) ?? null : p.gphone || '';
    const goals = a.goals || [], parts = a.participants || [], staff = a.staff || [], prog = a.program || [];
    const g = going(a), consents = g.filter(p => p.consent).length;
    const ratio = staff.length ? Math.ceil(g.length / staff.length) : null;
    const nDays = Math.max(1, Math.min(15, a.end && a.end > a.start ? Math.round((new Date(a.end) - new Date(a.start)) / 864e5) + 1 : 1));
    // «اليوم 2» يُقرأ باسم يومه، والأسماء المعروفة تُقترح في كلّ خانة مسؤول
    const dayT = (d) => { const x = new Date(a.start + 'T12:00:00'); x.setDate(x.getDate() + (+d || 1) - 1); return `اليوم ${d}${M.WEEK[x.getDay()] ? ' · ' + M.WEEK[x.getDay()] : ''}`; };
    const nameSug = ed && a.club_id ? await O.officeOf(a.club_id).then(o => O.peopleOf(o).map(p => p.name)).catch(() => []) : [];
    // سطر «الخطوة التالية» في بطاقة النشاط
    const actNext = () => {
      const past = (a.end || a.start || '9') < today();
      if (a.status === 'ملغى') return { done: true, next: 'أُلغي النشاط.' };
      if (a.status === 'مقترح') return { mine: canAppr, next: a.returned ? 'أعاده أوتاد المركزي: يُستكمل ما نقص، ثمّ يعتمده رئيس النادي من جديد فيرجع إلى المركزي.' : night ? (a.club_ok ? 'يعتمده مسؤول أوتاد المركزي (المرحلة الثانية لما فيه مبيت).' : 'يعتمده رئيس النادي أوّلًا، ثمّ مسؤول أوتاد المركزي.')
        : a.club_id ? 'يعتمده رئيس النادي.' : aw ? 'يعتمده مسؤول أوتاد المركزي.' : 'تعتمده الإدارة.' };
      if (a.status === 'معتمد' && !past) {
        const miss = attention(a).filter(x => !x.startsWith('ينتظر') && !x.startsWith('أُعيد'));
        return { mine: ed, next: `يُستكمل التحضير${miss.length ? ` (${esc(miss.join('، '))})` : ''}، ثمّ يُنفَّذ النشاط ويُضغط «حفظ: نُفّذ النشاط».` };
      }
      if (a.status === 'معتمد' || a.status === 'منفّذ') return { mine: ed, next: 'يُكتب التقييم: الحضور الفعلي، وتحقّق الأهداف، وما نجح وما يُحسَّن، ثمّ «حفظ واعتماد التقييم».' };
      return { done: true, next: 'اكتمل مسار النشاط. ' + (M.MEDIA ? 'يمكن صياغة تغطيته «إلى الإعلام»، وتدخل' : 'تدخل') + ' حصيلته في تقرير الأنشطة الشهري.' };
    };
    const approvalMsg = () => {
      if (a.status !== 'مقترح') return '';
      // سطر «الخطوة التالية» يقول من يعتمد؛ وهنا تفصيل المرحلتين للمبيت، وزرّ الاعتماد لصاحبه
      if (!night && !canAppr) return '';
      const steps = night ? `<span class="${a.club_ok ? 'ok' : ''}">${a.club_ok ? '✓' : '١'} اعتماد رئيس النادي${a.club_ok ? ` (${esc(a.club_ok.by)})` : ''}</span> ← <span>٢ اعتماد أوتاد المركزي</span>` : '';
      const g = canAppr ? gaps(a) : [], back = canAppr && centralCan && night && a.club_id && a.club_ok;
      return `${a.returned ? `<div class="msg err"><b>أعاده ${esc(a.returned.by)} (${esc(O.dt(a.returned.at))}):</b> ${esc(a.returned.why)}</div>` : ''}${a.recheck ? `<div class="msg err"><b>تغيّر بعد اعتماد أوتاد المركزي (${esc(a.recheck.by)}):</b> ${a.recheck.what.map(esc).join('، ')}</div>` : ''}
        <div class="msg info">${night ? '<b>فيه مبيت:</b> يُعتمد على مرحلتين: ' : ''}${steps}${g.length ? `<div style="margin-top:.5rem"><b>ينقص البطاقة:</b><ul style="margin:.2rem 0">${g.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${canAppr ? `<div class="m-actions" style="justify-content:flex-start;margin-top:.5rem"><button class="btn-s" data-aappr>اعتماد</button>${back ? '<button class="btn-2 btn-s" data-aback>إعادة إلى النادي</button>' : ''}</div>` : ''}</div>`;
    };

    const awSections = () => !aw ? '' : `
      ${sec('المشاركون وأذونات الأولياء', `
        <div class="cr-auto"><span>المسجَّلون: ${parts.length}</span><span>المؤكَّدون: ${sure(a).length}</span><span class="${g.length && consents < g.length ? 'warn' : ''}">الأذونات: ${consents} من ${g.length}</span>${ratio ? `<span>مؤطّر لكلّ ${ratio}${ratio > ratioMax(a) ? ' (أقلّ من المقترح)' : ''}</span>` : ''}</div>
        ${parts.length ? `<div class="tw"><table class="stack st1 a-pt"><thead><tr><th>المشارك</th><th>الحالة</th><th>إذن الوليّ</th>${ed ? '<th>هاتف الوليّ</th>' : ''}<th>المجموعة</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>
          ${parts.map((p, i) => `<tr data-pt data-k="${esc(p.k)}" data-pid="${esc(p.pid || '')}">
            <td>${ed && !p.pid ? `<input name="pt_n" value="${esc(p.name)}" placeholder="الاسم">` : `<b>${esc(p.name)}</b>`}<div class="muted" style="font-size:var(--t0)">${esc(p.group || (p.pid ? '' : 'من خارج الأفواج'))}</div></td>
            <td>${ed ? `<select name="pt_s">${PSTATE.map(s => `<option ${p.state === s ? 'selected' : ''}>${s}</option>`).join('')}</select>` : `<span class="tag ${p.state === 'مؤكَّد' ? 'ok' : p.state === 'معتذر' ? 'mut' : ''}">${esc(p.state)}</span>`}</td>
            <td><input type="checkbox" name="pt_c" ${p.consent ? 'checked' : ''} ${ed ? '' : 'disabled'} style="width:auto"></td>
            ${ed ? `<td>${p.pid ? (phOf(p) === null ? '<span class="muted" style="font-size:var(--t1)">عند مربّيه</span>' : phOf(p) ? `<span dir="ltr">${esc(phOf(p))}</span>` : '<span class="muted" style="font-size:var(--t1)">غير مسجَّل</span>')
              : !seePh ? '<span class="muted" style="font-size:var(--t1)">عند رئيس النادي</span>' : `<input name="pt_ph" value="${esc(p.gphone || '')}" inputmode="tel" dir="ltr" style="max-width:9rem">`}</td>` : ''}
            <td>${ed ? `<input name="pt_t" list="a-teams" value="${esc(p.team || '')}" style="max-width:7rem">` : esc(nz(p.team, '—'))}</td>
            ${ed ? `<td><button type="button" class="btn-link bad" data-ptdel="${i}">×</button></td>` : ''}</tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">لم يُسجَّل مشاركون بعد.</p>'}
        ${ed ? `<div class="m-actions" style="justify-content:flex-start"><button type="button" class="btn-2 btn-s" data-ptpick>${icon('users')} من الأفواج</button>
          <button type="button" class="btn-link" data-ptadd>${icon('plus')} مشارك من خارج الأفواج</button></div>
          <p class="muted" style="font-size:var(--t1);margin:.3rem 0 0">هاتف وليّ المتربّي يظهر لمربّي فوجه ورئيس ناديه والإدارة وحدهم، ويُعدَّل من ملفّ المتربّي. فإن احتاجه المؤطّر طبع «قائمة المؤطّر» أحدُهم. ولا تكتب هاتف مشارك من خارج الأفواج إلا لحاجة. والحالة الصحّية لا تُحفظ في التطبيق: تُكتب باليد في «قائمة المؤطّر» المطبوعة، حفظًا لبيانات المتربّين.</p>` : ''}`, '', parts.length ? `المسجَّلون ${parts.length} · الأذونات ${consents} من ${g.length}` : '')}
      ${sec('المؤطّرون والمجموعات', `
        ${staff.length ? `<div class="tw"><table class="stack st1"><thead><tr><th>المؤطّر</th><th>دوره</th>${ed ? (seePh ? '<th>الهاتف</th>' : '') + '<th></th>' : ''}</tr></thead><tbody>
          ${staff.map((s, i) => `<tr data-sf><td>${ed ? `<input name="sf_n" value="${esc(s.name)}">` : `<b>${esc(s.name)}</b>`}</td>
            <td>${ed ? `<select name="sf_r">${STAFF_ROLES.map(r => `<option ${s.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select>` : esc(nz(s.role))}</td>
            ${ed ? `${seePh ? `<td><input name="sf_p" value="${esc(s.phone || '')}" inputmode="tel" dir="ltr" style="max-width:9rem"></td>` : ''}<td><button type="button" class="btn-link bad" data-sfdel="${i}">×</button></td>` : ''}</tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">لا مؤطّرين بعد.</p>'}
        ${ed ? `<div class="m-actions" style="justify-content:flex-start"><button type="button" class="btn-2 btn-s" data-sfpick>${icon('users')} من حسابات النادي</button><button type="button" class="btn-link" data-sfadd>${icon('plus')} مؤطّر</button></div>` : ''}
        <p class="muted" style="font-size:var(--t1);margin:.4rem 0 0">النسبة المقترحة: مؤطّر لكلّ ${ratioMax(a)} مشاركين${night ? ' في كلّ نشاط فيه مبيت' : ''}. ووزّع المشاركين على مجموعات من عمود «المجموعة».</p>`, '', staff.map(s => s.name).join('، '))}
      ${sec('البرنامج' + (nDays > 1 ? ' اليومي' : ''), `
        ${prog.length ? `<div class="tw"><table class="stack st1"><thead><tr>${nDays > 1 ? '<th>اليوم</th>' : ''}<th>الوقت</th><th>الفقرة</th><th>المسؤول</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>
          ${prog.map((x, i) => `<tr data-pg>${nDays > 1 ? `<td>${ed ? `<select name="pg_d">${Array.from({ length: nDays }, (_, d) => `<option value="${d + 1}" ${+x.day === d + 1 ? 'selected' : ''}>${dayT(d + 1)}</option>`).join('')}</select>` : esc(dayT(x.day || 1))}</td>` : ''}
            <td>${ed ? `<input name="pg_h" data-clk value="${esc(x.time || '')}" placeholder="08:00" aria-label="الوقت" style="max-width:7rem">` : esc(nz(x.time))}</td>
            <td>${ed ? `<input name="pg_t" value="${esc(x.t)}">` : esc(x.t)}</td><td>${ed ? `<input name="pg_w" list="a-names" value="${esc(x.who || '')}">` : esc(nz(x.who))}</td>
            ${ed ? `<td><button type="button" class="btn-link bad" data-pgdel="${i}">×</button></td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<p class="muted">لم يُكتب البرنامج بعد.</p>'}
        ${ed ? `<button type="button" class="btn-2 btn-s" data-pgadd>${icon('plus')} فقرة</button>` : ''}`, '', prog.length ? `الفقرات: ${prog.length}` : '')}
      ${sec('التجمّع والنقل والأمتعة', `<div class="row">${ed ? field('مكان التجمّع', 'gather_place', { value: a.gather_place || '', list: ['مقرّ النادي', 'المسجد'] }) + M.timeField('وقت الانطلاق', 'gather_time', a.gather_time || '', '07:30 أو بعد الفجر') + M.timeField('وقت العودة المتوقّع', 'return_time', a.return_time || '', '18:00 أو بعد العصر')
          : `<p><b>التجمّع:</b> ${esc(nz(a.gather_place))} ${a.gather_time ? '· ' + esc(a.gather_time) : ''}</p><p><b>العودة:</b> ${esc(nz(a.return_time))}</p>`}</div>
        ${ed ? field('وسيلة النقل', 'transport', { value: a.transport || '', placeholder: 'اختر أو اكتب', list: ['حافلة مرخّصة', 'سيّارات المؤطّرين', 'سيّارات الأولياء', 'مشيًا'] }) : `<p><b>النقل:</b> ${esc(nz(a.transport))}</p>`}
        <h3 class="a-h3">قائمة الأمتعة</h3>${ed ? `<textarea name="packing" placeholder="كلّ سطر غرض: غطاء، مصحف، قارورة ماء…">${esc((a.packing || []).join('\n'))}</textarea>` : (a.packing || []).length ? `<ul>${a.packing.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">—</p>'}`, '', join(a.gather_place, a.gather_time, a.transport))}`;

    const roll = rollOf(a);
    const rollSec = () => !rollOn ? '' : sec('التعداد: عند الانطلاق وعند العودة', `
      <div class="cr-auto"><span>انطلق: ${roll.out.length} من ${roll.g.length}</span><span class="${roll.out.length && roll.back.length < roll.out.length ? 'warn' : ''}">عاد: ${roll.back.length} من ${roll.out.length}</span></div>
      ${roll.out.length && roll.back.length < roll.out.length && roll.back.length ? `<div class="msg err">لم يُسجَّل رجوع: ${roll.out.filter(p => !roll.back.includes(p)).map(p => esc(p.name)).join('، ')}</div>` : ''}
      ${roll.g.length ? `<div class="tw"><table class="a-rolltb"><thead><tr><th>المشارك</th><th>المجموعة</th><th>انطلق</th><th>عاد</th></tr></thead><tbody>
        ${roll.g.map(p => `<tr data-rk="${esc(p.k)}"><td><b>${esc(p.name)}</b> <span class="tag bad" data-nc ${p.consent ? 'hidden' : ''}>بلا إذن</span></td><td>${esc(nz(p.team, '—'))}</td>
          <td><input type="checkbox" name="ro" ${a.roll?.out?.[p.k] ? 'checked' : ''} ${ed ? '' : 'disabled'} style="width:auto"></td>
          <td><input type="checkbox" name="rb" ${a.roll?.back?.[p.k] ? 'checked' : ''} ${ed ? '' : 'disabled'} style="width:auto"></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">سجّل المشاركين أوّلًا.</p>'}
      ${ed ? '<p class="muted" style="font-size:var(--t1);margin:.3rem 0 0">يُحفظ كلّ تأشير فور وضعه؛ يُستعمل من الهاتف في مكان التجمّع.</p>' : ''}`, 'a-roll', `انطلق ${roll.out.length} من ${roll.g.length} · عاد ${roll.back.length}`, 'roll');

    view.innerHTML = O.head(a.title, `${orgT(a)} · ${a.kind || ''} · ${O.dFull(a.start)}${a.end && a.end !== a.start ? ' ← ' + O.dt(a.end) : ''}${aw && multiDay(a) && !OVERNIGHT.includes(a.kind) ? (a.sleep === 'لا' ? ' · يعود المشاركون كلّ يوم' : a.sleep ? ' · يبيت المشاركون خارج بيوتهم' : ' · لم يُجب عن سؤال المبيت') : ''}${a.place ? ' · ' + a.place : ''}${a.club_id ? ' · ' + M.clubName(a.club_id) : ''}`,
      `<span class="tag ${stCls[a.status]}">${esc(a.status)}</span><button class="btn-2" data-aprint>${icon('print')} البطاقة</button>
       ${aw && ed ? `<button class="btn-2" data-aplist>${icon('print')} قائمة المؤطّر</button>` : ''}
       ${ed ? '<button class="btn-2" data-ainfo>التعريف</button>' : ''}${M.MEDIA && O.live() && (O.canTg(a.club_id) || canEdit(a)) ? '<button class="btn-2" data-atg>' + icon('send') + ' إلى الإعلام</button>' : ''}`) + `
      ${aw ? `<p class="muted" style="font-size:var(--t1);margin:-.4rem 0 .6rem"><span class="tag">أوتاد</span> نشاط ميدانيّ، يظهر أيضًا في رزنامة النادي لرئيسه.</p>` : ''}
      ${O.flow(STATUS.filter(s => s !== 'ملغى'), a.status === 'ملغى' ? -1 : STATUS.indexOf(a.status), { ...actNext(), extra: a.status === 'ملغى' ? '<span class="a-ready" style="background:var(--bad-soft);color:var(--bad)">ملغى</span>' : `<span class="a-ready">الجاهزية ${ready(a)}٪</span>` })}
      ${approvalMsg()}
      ${a.project === 'rawahil' ? `<div class="msg info">هذه البطاقة لتنظيم الدورة وتقييمها. أمّا لقاءات التكوين وحضور المتكوّنين وواجباتهم فتُسجَّل في مدرسة الرواحل${M.allowedViews().includes('rawahil') ? ' <button class="btn-s" data-go="rawahil">فتح الرواحل</button>' : ''}.</div>` : ''}
      ${a.approved_by ? `<p class="muted" style="font-size:var(--t1)">اعتمده ${a.club_ok && a.central_ok ? `رئيس النادي (${esc(a.club_ok.by)}) ثمّ أوتاد المركزي (${esc(a.central_ok.by)})` : esc(a.approved_by)} في ${esc(O.dt(a.approved_at))}.</p>` : ''}
      ${rollSec()}
      <form id="aform">${ed ? `<datalist id="a-names">${[...new Set([...staff.map(s => s.name), ...nameSug])].filter(x => x && x !== 'مؤطّر').map(x => `<option value="${esc(x)}">`).join('')}</datalist><datalist id="a-teams">${[...new Set([...parts.map(p => p.team), 'أ', 'ب', 'ج', 'د'])].filter(Boolean).map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}
      ${sec('الأهداف', `${ed ? `<textarea name="goals" placeholder="كلّ سطر هدف: ما الذي نريد أن يتحقّق في المشاركين؟">${esc(goals.join('\n'))}</textarea>` : goals.length ? O.numList(goals) : '<p class="muted">لم تُكتب الأهداف.</p>'}`, '', goals.join('، '))}
      ${sec('الفئة المستهدفة واحتياجاتها', `<div class="row">${ed ? field('الفئة', 'target', { value: a.target || '', placeholder: 'اختر أو اكتب', list: ['بنيان', 'رواسي', 'رسوخ', 'الأولياء', 'عموم الشباب'] }) + field('العدد المتوقّع', 'expected', { type: 'number', value: a.expected || '' })
        : `<p><b>الفئة:</b> ${esc(nz(a.target))}</p><p><b>العدد المتوقّع:</b> ${esc(nz(a.expected))}</p>`}</div>${ed ? area('الاحتياجات (الوسائل، الأماكن…)', 'needs', a.needs || '') : `<p><b>الاحتياجات:</b> ${esc(nz(a.needs))}</p>`}`, '', join(a.target, a.expected && `المتوقّع ${a.expected}`, a.needs))}
      ${awSections()}
      ${sec('الترتيبات اللوجستية', `<div class="tw"><table class="stack st1"><thead><tr><th>الترتيب</th><th>المسؤول</th><th>تمّ</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>
        ${(a.logistics || []).map((x, i) => `<tr data-lg><td>${ed ? `<input name="lg_t" value="${esc(x.t)}">` : esc(x.t)}</td><td>${ed ? `<input name="lg_o" list="a-names" value="${esc(x.owner || '')}">` : esc(nz(x.owner))}</td>
          <td><input type="checkbox" name="lg_d" ${x.done ? 'checked' : ''} ${ed ? '' : 'disabled'} style="width:auto"></td>${ed ? `<td><button type="button" class="btn-link bad" data-lgdel="${i}">×</button></td>` : ''}</tr>`).join('')}
        </tbody></table></div>${ed ? `<button type="button" class="btn-2 btn-s" data-lgadd>${icon('plus')} ترتيب</button> <button type="button" class="btn-link" data-lgdef>اقتراح ترتيبات شائعة</button>` : ''}`, '', (a.logistics || []).length ? `تمّ ${a.logistics.filter(x => x.done).length} من ${a.logistics.length}` : '')}
      ${sec('توزيع مهامّ التنظيم وإشراك المتربّين', `<div class="tw"><table class="stack st1"><thead><tr><th>المهمّة</th><th>من يتولّاها</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>
        ${(a.roles || []).map((x, i) => `<tr data-rl><td>${ed ? `<input name="rl_t" value="${esc(x.t)}">` : esc(x.t)}</td><td>${ed ? `<input name="rl_w" list="a-names" value="${esc(x.who || '')}">` : esc(nz(x.who))}</td>${ed ? `<td><button type="button" class="btn-link bad" data-rldel="${i}">×</button></td>` : ''}</tr>`).join('')}
        </tbody></table></div>${ed ? `<button type="button" class="btn-2 btn-s" data-rladd>${icon('plus')} مهمّة</button>` : ''}
        <h3 class="a-h3">إشراك المتربّين في التنظيم وتحمّل المسؤولية</h3>${txt('youth', a.youth, 'من المتربّين يتولّى الاستقبال، التوقيت، الترتيب، التوثيق…')}`, '', (a.roles || []).map(x => x.t).join('، ') || a.youth || '')}
      ${sec('السلامة والانضباط', `${aw ? `<p class="muted" style="font-size:var(--t1);margin:0 0 .4rem">أذونات الأولياء المسجّلة: ${consents} من ${g.length}${ratio ? ` · مؤطّر لكلّ ${ratio}` : ''}</p>` : ''}
        <div class="a-safe">${SAFETY.map(([k, t]) => `<label class="chip ${a.safety?.[k] ? 'on' : ''}"><input type="checkbox" name="sf_${k}" ${a.safety?.[k] ? 'checked' : ''} ${ed ? '' : 'disabled'} style="width:auto;margin-inline-end:.3rem">${esc(t)}</label>`).join('')}</div>
        ${txt('safety_note', a.safety_note, 'ملاحظات السلامة والانضباط')}`, '', SAFETY.some(([k]) => a.safety?.[k]) ? `أُشّر ${SAFETY.filter(([k]) => a.safety?.[k]).length} من ${SAFETY.length}` : a.safety_note || '')}
      ${!M.MEDIA ? '' : sec('التوثيق الإعلامي', `${txt('media_brief', a.media_brief, 'ما الذي يُوثَّق، ومن يصوّر، وما الذي لا يُنشر (الوجوه، الأسماء…)')}
        <p class="muted" style="font-size:var(--t1);margin:.3rem 0 0">زرّ «إلى الإعلام» يصوغ إعلانًا أو تغطية في سجلّ الإعلام، مرتبطًا بهذا النشاط.</p>`, '', a.media_brief || '')}
      ${evalOn ? sec('التقييم والتقرير', `<div class="row">${ed ? field('عدد الحاضرين فعلًا', 'ev_actual', { type: 'number', value: ev.actual || (aw && roll.out.length ? roll.out.length : '') }) + select('التقدير العامّ', 'ev_rating', ['', ...RATING], rateOf(ev.rating))
          : `<p><b>الحضور الفعلي:</b> ${esc(nz(ev.actual))}${a.expected ? ' من ' + esc(a.expected) + ' متوقّعين' : ''}</p><p><b>التقدير:</b> ${esc(nz(rateOf(ev.rating)))}</p>`}</div>
        ${goals.length ? `<div class="tw"><table class="stack st1"><thead><tr><th>الهدف</th><th>تحقّقه</th></tr></thead><tbody>${goals.map((gl, i) => `<tr><td>${esc(gl)}</td><td>${ed ? `<select name="ev_g${i}"><option value="">—</option>${GOALS.map(x => `<option ${ev.goals?.[i] === x ? 'selected' : ''}>${x}</option>`).join('')}</select>` : esc(nz(ev.goals?.[i]))}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <h3 class="a-h3">ما الذي نجح؟</h3>${txt('ev_good', ev.good)}<h3 class="a-h3">ما الذي يُحسَّن؟</h3>${txt('ev_bad', ev.bad)}<h3 class="a-h3">التوصيات</h3>${txt('ev_rec', ev.rec)}`, '', join(rateOf(ev.rating), ev.actual && `الحضور ${ev.actual}`), 'eval') : ''}
      </form>
      ${ed ? `<div class="m-actions"><span id="m-state" role="status"></span><button data-asave>${icon('check')} حفظ البطاقة</button>
        ${a.status === 'معتمد' ? '<button class="btn-2" data-adone>حفظ: نُفّذ النشاط</button>' : ''}
        ${evalOn && a.status !== 'مقيَّم' ? '<button class="btn-2" data-aeval>حفظ واعتماد التقييم</button>' : ''}
        ${a.status !== 'مقيَّم' ? '<button class="btn-link bad" data-acancel>إلغاء النشاط</button>' : ''}</div>` : ''}`;

    const read = () => {
      if (!ed) return {};
      const f = $('#aform', view), v = vals(f);
      const out = { logistics: $$('[data-lg]', f).map(tr => M.clean({ t: O.S($('[name=lg_t]', tr)?.value, 200), owner: O.S($('[name=lg_o]', tr)?.value, 120), done: $('[name=lg_d]', tr).checked ? 1 : 0 })).filter(x => x.t),
        roles: $$('[data-rl]', f).map(tr => M.clean({ t: O.S($('[name=rl_t]', tr)?.value, 200), who: O.S($('[name=rl_w]', tr)?.value, 160) })).filter(x => x.t),
        safety: Object.fromEntries(SAFETY.map(([k]) => [k, v['sf_' + k] ? 1 : 0])) };
      Object.assign(out, { goals: O.lines(v.goals, 12), target: O.S(v.target, 300), expected: +v.expected || null, needs: O.S(v.needs, 2000),
        youth: O.S(v.youth, 2000), safety_note: O.S(v.safety_note, 1500), media_brief: O.S(v.media_brief, 1500) });
      if (aw) {
        out.participants = $$('[data-pt]', f).map(tr => {
          const old = parts.find(p => p.k === tr.dataset.k) || {};
          return M.clean({ k: tr.dataset.k, pid: tr.dataset.pid || null, name: tr.dataset.pid ? old.name : (O.S($('[name=pt_n]', tr)?.value, 120) || old.name), group: old.group || null,
            state: PSTATE.includes($('[name=pt_s]', tr)?.value) ? $('[name=pt_s]', tr).value : 'مسجَّل', consent: $('[name=pt_c]', tr).checked ? 1 : 0,
            gphone: tr.dataset.pid ? null : O.S($('[name=pt_ph]', tr)?.value, 40), team: O.S($('[name=pt_t]', tr)?.value, 60) });
        }).filter(p => p.name);
        out.staff = $$('[data-sf]', f).map(tr => M.clean({ name: O.S($('[name=sf_n]', tr)?.value, 120), role: O.S($('[name=sf_r]', tr)?.value, 60), phone: O.S($('[name=sf_p]', tr)?.value, 40) })).filter(x => x.name);
        out.program = $$('[data-pg]', f).map(tr => M.clean({ day: +($('[name=pg_d]', tr)?.value || 1), time: O.S($('[name=pg_h]', tr)?.value, 40), t: O.S($('[name=pg_t]', tr)?.value, 200), who: O.S($('[name=pg_w]', tr)?.value, 120) })).filter(x => x.t);
        Object.assign(out, { gather_place: O.S(v.gather_place, 200), gather_time: O.S(v.gather_time, 40), return_time: O.S(v.return_time, 40), transport: O.S(v.transport, 300), packing: O.lines(v.packing, 40) });
      }
      if (evalOn) out.eval = M.clean({ actual: +v.ev_actual || null, rating: O.S(v.ev_rating, 20), good: O.S(v.ev_good, 3000), bad: O.S(v.ev_bad, 3000), rec: O.S(v.ev_rec, 3000),
        goals: (a.goals || []).map((_, i) => v['ev_g' + i] || null) });
      return out;
    };
    const readRoll = () => {
      const r = { out: {}, back: {} };
      $$('[data-rk]', view).forEach(tr => { if ($('[name=ro]', tr).checked) r.out[tr.dataset.rk] = 1; if ($('[name=rb]', tr).checked) r.back[tr.dataset.rk] = 1; });
      return r;
    };
    /* البطاقة يفتحها أكثر من واحد: لا يُكتب إلا ما غيّره صاحبه منذ فتحها، فوق أحدث نسخة. والتعداد لا يُكتب إلا تأشيرةً تأشيرة */
    const J = JSON.stringify, same = (x, y) => J(x ?? null) === J(y ?? null);
    // قوائم بلا معرّف (الترتيبات والمهامّ والمؤطّرون والبرنامج والأهداف والأمتعة)
    const mergeList = (cur, was, now) => {
      if (same(was, now)) return cur || []; if (same(cur || [], was)) return now;
      const out = [...(cur || [])], at = (x) => out.findIndex(y => J(y) === J(x)), name = (x) => typeof x === 'string' ? x : x.t || x.name;
      if (was.length === now.length) { now.forEach((x, i) => { const w = was[i]; if (same(w, x)) return;
        let p = at(w); if (p < 0) p = out.findIndex(y => name(y) === name(w)); if (p < 0) return void out.push(x);
        out[p] = typeof x === 'string' ? x : { ...out[p], ...Object.fromEntries(Object.keys({ ...w, ...x }).filter(k => !same(w[k], x[k])).map(k => [k, x[k] ?? null])) }; }); return out; }
      const left = was.map(J), add = now.filter(x => { const p = left.indexOf(J(x)); if (p < 0) return true; left.splice(p, 1); return false; });
      for (const w of left) { const p = out.findIndex(y => J(y) === w); if (p >= 0) out.splice(p, 1); }
      return [...out, ...add];
    };
    const mergePeople = (cur, was, now, roll) => {
      const W = new Map(was.map(p => [p.k, p])), N = new Map(now.map(p => [p.k, p])), have = new Set((cur || []).map(p => p.k));
      return [...(cur || []).filter(p => !(W.has(p.k) && !N.has(p.k)) || (roll?.out?.[p.k] && !roll?.back?.[p.k])).map(p => { const w = W.get(p.k), n = N.get(p.k), x = { ...p };
        if (w && n) for (const k of Object.keys({ ...w, ...n })) if (!same(w[k], n[k])) x[k] = n[k] ?? null;
        if (x.pid) delete x.gphone; return x; }), ...now.filter(p => !have.has(p.k) && !W.has(p.k))];
    };
    const mergeCard = (cur, was, now) => {
      const n = { ...cur };
      for (const k of Object.keys(now)) {
        if (k === 'participants') n[k] = mergePeople(cur[k], was[k], now[k], cur.roll);
        else if (Array.isArray(now[k])) n[k] = mergeList(cur[k], was[k], now[k]);
        else if (k === 'safety' || k === 'eval') { const ch = Object.keys(now[k]).filter(x => !same(was[k]?.[x], now[k][x])); if (ch.length) n[k] = { ...(cur[k] || {}), ...Object.fromEntries(ch.map(x => [x, now[k][x]])) }; }
        else if (!same(was[k], now[k])) n[k] = now[k];
      }
      return n;
    };
    let base = read(); if (base.eval && !a.eval?.actual) base.eval.actual = null;   // عدد الحاضرين المقترح من التعداد يُحفظ مع أوّل حفظ
    const latest = (fn) => M.mutate('activities', a.id, (cur) => { if (!cur) throw new Error('حُذف هذا النشاط من جهاز آخر'); const n = fn(M.actIn(cur)); delete n.id; return M.clean({ ...M.actOut(n), updated: today(), updated_by: O.me() }); }).then(M.actIn);
    // patch: ما يُزاد على البطاقة، أو دالّة تُرجعه من أحدث نسخة. ومع تغيير الحال يُشترط ألّا يكون غيرك قد غيّرها قبلك
    // ما كُتب جديدًا يُراجع: الأعداد والهواتف والأوقات. وما كان في البطاقة من قبل لا يمنع الحفظ
    const review = (n) => {
      const was = (k, f) => new Set((base[k] || []).map(x => x[f]).filter(Boolean));
      n.expected = M.fixNum(n.expected, base.expected, 1, 100000, 'العدد المتوقّع');
      if (n.eval) { n.eval.actual = M.fixNum(n.eval.actual, base.eval?.actual, 0, 100000, 'عدد الحاضرين فعلًا') ?? undefined; n.eval = M.clean(n.eval); }
      for (const [k, f, t] of [['participants', 'gphone', 'هاتف وليّ'], ['staff', 'phone', 'هاتف']]) { const old = was(k, f);
        for (const x of n[k] || []) if (x[f] && !old.has(x[f])) try { x[f] = M.fixPhone(x[f]); } catch (e) { throw new Error(`${t} «${x.name}»: ${e.message}`); } }
      const old = was('program', 'time');
      for (const x of n.program || []) if (x.time && !old.has(x.time)) try { x.time = M.fixTime(x.time); } catch (e) { throw new Error(`برنامج «${x.t}»: ${e.message}`); }
      for (const [k, t] of [['gather_time', 'وقت الانطلاق'], ['return_time', 'وقت العودة']]) if (n[k] && n[k] !== base[k]) try { n[k] = M.fixTime(n[k]); } catch (e) { throw new Error(`${t}: ${e.message}`); }
      return n;
    };
    const fold = M.folds(view, 'act|' + a.id + '|' + a.status);
    const save = async (patch = {}, mut = null) => {
      let now; try { now = review(read()); } catch (e) { fold.forMsg(e.message); throw e; }
      const n = await latest((cur) => {
        let x = mergeCard(cur, base, now);
        if (mut) { const m = JSON.parse(J(now)); mut(m); x = mergeCard(x, now, m); }
        const p = typeof patch === 'function' ? patch(x) : patch;
        if (p.status && cur.status !== a.status) throw Object.assign(new Error(`صار النشاط «${cur.status}» من جهاز آخر، فراجع البطاقة من جديد`), { again: true });
        return { ...x, ...p };
      });
      base = now; return n;
    };
    const guarded = async (fn) => { try { await fn(); } catch (e) { toast(e.message, 'err'); if (e.again) M.render(); } };
    const allBack = (then) => (x) => { const r = rollOf(x), nb = r.out.filter(p => !r.back.includes(p)); if (nb.length) throw Object.assign(new Error(`لم يُسجَّل رجوع: ${nb.map(p => p.name).join('، ')}. أشّر «عاد» لمن وصل، ثمّ ${then}`), { again: true }); };
    // من خرج قبل الحفظ سُئل: يحفظ، أو يبقى، أو يخرج
    const keep = ed ? M.hold({ back: aw ? 'awtad' : 'activities', paint: O.paintState, save: async () => {
      const seen = keep.count(); try { await save(); toast('حُفظت البطاقة'); keep.clean(seen); return true; } catch (e) { toast(e.message, 'err'); return false; } } }) : null;
    if (keep) ['input', 'change'].forEach(e => $('#aform', view).addEventListener(e, keep.touch));
    // لا يُغلق النشاط، ولا يُحذف منه مشارك، ما دام من المنطلقين من لم يُسجَّل رجوعه
    const notBack = () => { if (!rollOn) return []; const r = readRoll(); return roll.g.filter(p => r.out[p.k] && !r.back[p.k]); };
    const holdBack = (then) => { const nb = notBack(); if (!nb.length) return false;
      toast(`لم يُسجَّل رجوع: ${nb.map(p => p.name).join('، ')}. أشّر «عاد» لمن وصل، ثمّ ${then}`, 'err'); return true; };
    const repaint = (mut) => guarded(async () => { await save({}, mut); M.render(); });
    // السطر الجديد: اسمه المؤقّت محدَّد، فيُكتب فوقه مباشرة
    const addRow = async (mut, name) => { const all = () => $$(`#aform [name=${name}]`), was = new Set(all()); await repaint(mut);
      for (let i = 0; i < 25; i++) { const x = all().at(-1); if (x && !was.has(x)) { x.focus(); x.select(); return; } await new Promise(r => setTimeout(r, 40)); } };
    if (ed) {
      $('[data-asave]', view).onclick = () => guarded(async () => { await save(); toast('حُفظت البطاقة'); M.render(); });
      $('[data-lgadd]', view).onclick = () => addRow(r => r.logistics.push({ t: 'ترتيب جديد' }), 'lg_t');
      $('[data-lgdef]', view).onclick = () => repaint(r => { for (const t of (aw ? ['حجز المكان أو المخيّم', 'النقل', 'الإطعام والماء', 'الأغطية والمبيت', 'إعلام الأولياء والإذن', 'حقيبة الإسعاف', 'التصوير والتوثيق'] : ['حجز المكان', 'النقل', 'الوسائل والأدوات', 'الإطعام', 'إعلام الأولياء والإذن', 'التصوير والتوثيق']))
        if ((aw && t === 'الأغطية والمبيت' && !night) || r.logistics.some(x => x.t === t)) continue; else r.logistics.push({ t }); });
      $$('[data-lgdel]', view).forEach(b => b.onclick = () => repaint(r => r.logistics.splice(+b.dataset.lgdel, 1)));
      $('[data-rladd]', view).onclick = () => addRow(r => r.roles.push({ t: 'مهمّة جديدة' }), 'rl_t');
      $$('[data-rldel]', view).forEach(b => b.onclick = () => repaint(r => r.roles.splice(+b.dataset.rldel, 1)));
      if (aw) {
        $('[data-ptadd]', view).onclick = () => addRow(r => r.participants.push({ k: 'x' + M.uid(), name: 'مشارك', state: 'مسجَّل' }), 'pt_n');
        $$('[data-pt] [name=pt_c]', view).forEach(c => c.addEventListener('change', () => { const t = $(`[data-rk="${c.closest('[data-pt]').dataset.k}"] [data-nc]`, view); if (t) t.hidden = c.checked; }));
        $$('[data-ptdel]', view).forEach(b => b.onclick = () => notBack().some(p => p.k === b.closest('[data-pt]').dataset.k) ? toast('انطلق هذا المشارك ولم يُسجَّل رجوعه؛ لا يُحذف قبل ذلك', 'err') : repaint(r => r.participants.splice(+b.dataset.ptdel, 1)));
        $('[data-sfadd]', view).onclick = () => addRow(r => r.staff.push({ name: 'مؤطّر', role: 'مرافق' }), 'sf_n');
        $$('[data-sfdel]', view).forEach(b => b.onclick = () => repaint(r => r.staff.splice(+b.dataset.sfdel, 1)));
        $('[data-pgadd]', view).onclick = () => addRow(r => r.program.push({ day: r.program.at(-1)?.day || 1, t: 'فقرة' }), 'pg_t');
        $$('[data-pgdel]', view).forEach(b => b.onclick = () => repaint(r => r.program.splice(+b.dataset.pgdel, 1)));
        // المشاركون من متربّي أفواج النادي
        $('[data-ptpick]', view).onclick = async () => {
          const groups = st().groups.filter(x => !a.club_id || x.club_id === a.club_id);
          const gids = new Set(groups.map(x => x.id)), have = new Set(parts.map(p => p.pid).filter(Boolean));
          const mem = (await M.rowsOf('members')).filter(m => gids.has(m.group_id) && m.status !== 'منقطع' && !have.has(m.id));
          if (!mem.length) return toast('لا متربّين آخرين في أفواج النادي', 'err');
          modal({ title: 'المشاركون من الأفواج', body: groups.filter(gr => mem.some(m => m.group_id === gr.id)).map(gr => `<details open class="a-pick"><summary><b>${esc(gr.name)}</b> <button type="button" class="btn-link" data-pall="${esc(gr.id)}">الكلّ</button></summary>
            ${mem.filter(m => m.group_id === gr.id).map(m => `<label><input type="checkbox" name="m_${esc(m.id)}" data-g="${esc(gr.id)}" style="width:auto"> ${esc(m.full_name)}</label>`).join('')}</details>`).join(''),
            onOpen: (b) => $$('[data-pall]', b).forEach(x => x.onclick = (e) => { e.preventDefault(); $$(`[data-g="${x.dataset.pall}"]`, b).forEach(c => c.checked = true); }),
            actions: [{ label: 'إضافة', run: async (b) => {
              const picked = mem.filter(m => $(`[name="m_${m.id}"]`, b)?.checked);
              if (!picked.length) throw new Error('اختر مشاركًا واحدًا على الأقلّ');
              await repaint(r => { for (const m of picked) r.participants.push(M.clean({ k: m.id, pid: m.id, name: m.full_name, group: groups.find(x => x.id === m.group_id)?.name || null, state: 'مسجَّل', consent: 0 })); });
            } }] });
        };
        // المؤطّرون من حسابات النادي (مربّون وأعضاء المكتب)
        $('[data-sfpick]', view).onclick = async () => {
          const have = new Set(staff.map(s => s.name));
          const acc = (await M.rowsOf('access')).filter(x => x.status !== 'suspended' && (!a.club_id || x.club_id === a.club_id) && (x.name || x.account_name) && !have.has(x.name || x.account_name));
          if (!acc.length) return toast('لا حسابات أخرى في النادي', 'err');
          modal({ title: 'المؤطّرون من حسابات النادي', body: acc.map(x => `<label class="a-pick1"><input type="checkbox" name="s_${esc(x.id)}" style="width:auto"> ${esc(x.name || x.account_name)} <span class="muted">${esc(O.postsTxt(M.rolesOf(x)))}</span></label>`).join(''),
            actions: [{ label: 'إضافة', run: async (b) => {
              const picked = acc.filter(x => $(`[name="s_${x.id}"]`, b)?.checked);
              if (!picked.length) throw new Error('اختر مؤطّرًا واحدًا على الأقلّ');
              await repaint(r => { for (const x of picked) r.staff.push({ name: x.name || x.account_name, role: M.rolesOf(x).includes('activities') ? 'مسؤول النشاط' : 'مسؤول مجموعة' }); });
            } }] });
        };
      }
      let taps = 0;
      if (rollOn) $$('[data-rk] input', view).forEach(c => c.onchange = async () => {
        const tr = c.closest('[data-rk]'), cons = $$('[data-pt]', view).find(x => x.dataset.k === tr.dataset.rk)?.querySelector('[name=pt_c]');
        if (c.name === 'ro' && c.checked && cons && !cons.checked) {
          c.checked = false;   // لا يُحسب منطلقًا حتى يُجاب عن إذنه
          if (!(await M.confirmBox(`لا إذن مسجَّلًا لوليّ «${$('b', tr).textContent}». هل الإذن المكتوب في يدك؟ إن تابعت سُجّل الإذن والانطلاق معًا.`))) return;
          c.checked = cons.checked = true; $('[data-nc]', tr).hidden = true;
        }
        // تأشيرة واحدة فوق أحدث تعداد: مؤطّران من هاتفين لا يمحو أحدهما تأشير الآخر
        const key = tr.dataset.rk, side = c.name === 'ro' ? 'out' : 'back', on = c.checked; taps++;
        let n; try {
          n = await latest((cur) => {
            const roll = { out: { ...(cur.roll?.out || {}) }, back: { ...(cur.roll?.back || {}) } }; if (on) roll[side][key] = 1; else delete roll[side][key];
            if (!(cur.participants || []).some(p => p.k === key)) throw new Error('حُذف هذا المشارك من القائمة من جهاز آخر');
            return { ...cur, roll, participants: cur.participants.map(p => p.k === key && cons?.checked ? { ...p, consent: 1 } : p) };
          });
        } catch (e) { c.checked = !on; toast(e.message, 'err'); } finally { taps--; }
        if (n && !taps) $$('[data-rk]', view).forEach(t => { $('[name=ro]', t).checked = !!n.roll.out[t.dataset.rk]; $('[name=rb]', t).checked = !!n.roll.back[t.dataset.rk]; });
        const r = readRoll(), outN = Object.keys(r.out).length, backN = Object.keys(r.back).length;
        const sp = $$('.a-roll .cr-auto span', view); if (sp[0]) sp[0].textContent = `انطلق: ${outN} من ${roll.g.length}`; if (sp[1]) { sp[1].textContent = `عاد: ${backN} من ${outN}`; sp[1].className = outN && backN < outN ? 'warn' : ''; }
      });
      const dn = $('[data-adone]', view); if (dn) dn.onclick = async () => { if ((a.start || '') > today()) return toast(`موعد النشاط ${O.dLong(a.start)} لم يحن. إن قُدّم فغيّر تاريخه من «التعريف»`, 'err');
        await guarded(async () => { await save({ status: 'منفّذ' }); toast('سُجّل التنفيذ؛ املأ التقييم'); M.render(); }); };
      const evb = $('[data-aeval]', view); if (evb) evb.onclick = async () => { const r = read(); if (!r.eval?.rating) return toast('اختر التقدير العامّ أوّلًا', 'err');
        if (holdBack('اعتمد التقييم')) return;
        await guarded(async () => { await save((x) => { allBack('اعتمد التقييم')(x); return { status: 'مقيَّم', evaluated_by: O.me(), evaluated_at: today() }; }); toast('اعتُمد التقييم'); M.render(); }); };
      const cb = $('[data-acancel]', view); if (cb) cb.onclick = async () => { if (holdBack('ألغِ النشاط')) return; if (!(await M.confirmBox('إلغاء هذا النشاط؟ تبقى بطاقته في السجلّ.'))) return; await guarded(async () => { await save((x) => { allBack('ألغِ النشاط')(x); return { status: 'ملغى' }; }); M.render(); }); };
      $('[data-ainfo]', view).onclick = () => modal({ title: 'تعريف النشاط', body: `${field('اسم النشاط', 'title', { value: a.title })}
        <div class="row">${aw || ['group', 'twin'].includes(a.org_by) ? '' : select('المشروع', 'project', Object.keys(PROJ).filter(k => projOk(k) && k !== 'awtad').map(k => ({ v: k, t: PROJ[k] })), a.project)}${select('النوع', 'kind', kindOpts(aw ? 'awtad' : null, orgBy(a)), a.kind)}</div>
        ${M.span({ from: a.start || '', to: a.end || '' })}${M.timeField('التوقيت', 'time', a.time || '', '09:00 – 12:00')}${sleepField(a.sleep)}
        ${field('المكان', 'place', { value: a.place || '' })}${field('المسؤول عن النشاط', 'owner', { value: a.owner || '' })}`,
        onOpen: (b) => { sleepWire(b); actSug(b); }, actions: [{ label: 'حفظ', run: async (b) => { const v = vals(b); if (!O.S(v.title) || !O.D(v.start)) throw new Error('الاسم والتاريخ مطلوبان'); spanAsk(b, v); if (O.D(v.end) && v.end < v.start) throw new Error('تاريخ النهاية قبل البداية');
          spanOk(v, a);
          const kind = KINDS.includes(v.kind) ? v.kind : a.kind;
          let project = aw ? 'awtad' : (PROJ[v.project] ? v.project : a.project);
          if (AW_KINDS.includes(kind)) project = 'awtad'; else if (project === 'awtad') throw new Error('أوتاد للنشاطات الميدانية: اختر نوعًا ميدانيًّا');
          const form = { title: O.S(v.title, 200), project, kind, start: v.start, end: O.D(v.end), time: M.fixTime(v.time, a.time), place: O.S(v.place, 200), owner: O.S(v.owner, 120), sleep: sleepOf({ ...v, kind }) };
          const info = Object.fromEntries(Object.entries(form).filter(([k, x]) => !same(x || null, a[k] || null)));
          let re = false, again = false, what = [], done;
          done = await save((cur) => {
            const patch = { ...info }, nx = { ...cur, ...info }; re = again = false; what = [];
            // صار فيه مبيت: يلزمه اعتماد أوتاد المركزي ولو كان معتمدًا بصفته الأولى
            const was = overnight(cur), toNight = overnight(nx) && (!was || !cur.central_ok), toDay = was && !overnight(nx); re = toNight && cur.status === 'معتمد';
            if (toNight && ['مقترح', 'معتمد'].includes(cur.status)) Object.assign(patch, { status: 'مقترح', central_ok: null, approved_by: null, approved_at: null });
            else if (was && overnight(nx) && cur.status === 'معتمد' && !awCentral() && (what = moved(cur, nx)).length)
              Object.assign(patch, { status: 'مقترح', central_ok: null, approved_by: null, approved_at: null, recheck: { by: O.me(), at: today(), what } });
            else if (cur.recheck && cur.status === 'مقترح' && overnight(nx) && !awCentral()) { const m = moved(cur, nx); if (m.length) patch.recheck = { by: O.me(), at: today(), what: [...cur.recheck.what, ...m].slice(-6) }; }
            // وإن عاد نشاطًا من يوم واحد كفاه اعتماد رئيس النادي السابق. أمّا الممتدّ الذي قيل إنّه بلا مبيت فيعيد رئيس النادي النظر فيه
            if (toDay && (cur.returned || cur.recheck)) Object.assign(patch, { returned: null, recheck: null });
            if (toDay && cur.status === 'مقترح' && cur.club_ok) {
              if (multiDay(nx) && !O.isHead(cur.club_id)) { patch.club_ok = null; again = true; }
              else Object.assign(patch, { status: 'معتمد', approved_by: cur.club_ok.by, approved_at: cur.club_ok.at });
            }
            return patch;
          });
          if (project === 'awtad' && !aw) toast('صار نشاطًا ميدانيًّا في أوتاد');
          if (what.length) toast('تغيّر موعد النشاط أو مكانه: عاد إلى انتظار اعتماد أوتاد المركزي');
          if (re) toast(done.club_ok || !done.club_id ? 'في النشاط مبيت: عاد إلى انتظار اعتماد مسؤول أوتاد المركزي' : 'في النشاط مبيت: يعتمده رئيس النادي، ثمّ مسؤول أوتاد المركزي');
          if (again) toast('صار بلا مبيت: يعيد رئيس النادي اعتماده على هذه الصفة'); keep?.clean(); M.render(); } }] });
    }
    const ap = $('[data-aappr]', view);
    // يعتمد المرء ما رآه: إن تغيّرت البطاقة بعد أن فتحها عُرضت عليه من جديد
    const seenSt = (x) => J([x.status, x.kind, x.start, x.end || null, x.place || null, x.sleep || null, x.club_ok || null, x.returned || null, (x.participants || []).map(p => [p.k, p.state]).sort(), x.transport || null, (x.staff || []).length, gaps(x)]);
    const unseen = () => Object.assign(new Error('عدّل غيرك هذه البطاقة بعد أن فتحتها: راجعها ثمّ قرّر'), { again: true });
    const fresh = async () => { if (keep?.count()) await save(); const cur = await latest(x => { if (seenSt(x) !== seen0 && seenSt(mergeCard(a, base0, base)) !== seenSt(x)) throw unseen(); return x; }); return cur; };
    const seen0 = seenSt(a), base0 = base;
    if (ap) ap.onclick = () => guarded(async () => {
      ap.disabled = true;
      try {
        const cur = await fresh(), g = gaps(cur), was = seenSt(cur);
        if (g.length && !(await M.confirmBox(`ينقص البطاقة: ${g.join('، ')}. هل تعتمد النشاط مع ذلك؟`, { title: 'اعتماد مع نقص', yes: 'اعتمد مع النقص', no: 'لا، راجعه أوّلًا' }))) return;
        let done;
        await latest((x) => {
          if (seenSt(x) !== was) throw unseen();
          const stamp = { by: O.me(), at: today() }, patch = { returned: null };
          if (headCan || topCan) patch.club_ok = x.club_ok || stamp;
          if (centralCan || topCan) Object.assign(patch, { central_ok: stamp, recheck: null });
          const clubDone = !!(patch.club_ok || x.club_ok) || !x.club_id;
          done = night ? clubDone && !!(patch.central_ok || x.central_ok) : (clubDone || !!patch.central_ok);
          if (done) Object.assign(patch, { status: 'معتمد', approved_by: O.me(), approved_at: today() });
          return { ...x, ...patch };
        });
        keep?.clean(); toast(done ? 'اعتُمد النشاط' : 'اعتمده النادي؛ ينتظر اعتماد أوتاد المركزي'); M.render();
      } finally { ap.disabled = false; }
    });
    const bk = $('[data-aback]', view);
    if (bk) bk.onclick = () => modal({ title: 'إعادة إلى النادي', body: `<p style="margin-top:0">يصل السبب إلى مسؤول الأنشطة ورئيس النادي في «مهامّي». فإذا استُكمل النقص اعتمده رئيس النادي من جديد، ثمّ رجع إليك.</p>${area('ما الذي ينقص؟', 'why', gaps(a).join('، '))}`,
      actions: [{ label: 'إعادة', run: async (b) => { const why = O.S(vals(b).why, 600); if (!why) throw new Error('اكتب السبب ليعرف النادي ما يستكمله');
        await save((x) => { if (x.club_ok == null) throw Object.assign(new Error('ليس النشاط بانتظارك الآن'), { again: true }); return { status: 'مقترح', club_ok: null, central_ok: null, recheck: null, returned: { by: O.me(), at: today(), why } }; });
        keep?.clean(); toast('أُعيد إلى النادي'); M.render(); } }] });
    const tg = $('[data-atg]', view);
    if (tg) tg.onclick = async () => { if (!M.hooks.tgFromActivity) return; tg.disabled = true; try { await M.hooks.tgFromActivity(a); } catch (e) { toast(e.message, 'err'); } finally { tg.disabled = false; } };
    const progTxt = () => prog.length ? `<h3>البرنامج</h3><table><thead><tr>${nDays > 1 ? '<th>اليوم</th>' : ''}<th>الوقت</th><th>الفقرة</th><th>المسؤول</th></tr></thead><tbody>${[...prog].sort((x, y) => (x.day || 1) - (y.day || 1) || String(x.time || '').localeCompare(String(y.time || ''))).map(x => `<tr>${nDays > 1 ? `<td>${esc(x.day || 1)}</td>` : ''}<td>${esc(x.time || '')}</td><td>${esc(x.t)}</td><td>${esc(x.who || '')}</td></tr>`).join('')}</tbody></table>` : '';
    $('[data-aprint]', view).onclick = () => O.openPrint('بطاقة نشاط · ' + a.title, `<p>${esc(orgT(a))} · ${esc(a.kind || '')} · ${esc(O.dFull(a.start))}${a.end ? ' ← ' + esc(M.dt(a.end)) : ''} · ${esc(a.place || '')} · المسؤول: ${esc(a.owner || '')} · الحال: ${esc(a.status)}</p>
      <h3>الأهداف</h3><ol>${goals.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <p><b>الفئة:</b> ${esc(nz(a.target))} · <b>العدد المتوقّع:</b> ${esc(nz(a.expected))}</p><p><b>الاحتياجات:</b> ${esc(nz(a.needs))}</p>
      ${aw ? `<p><b>المشاركون:</b> ${g.length} (الأذونات ${consents}) · <b>المؤطّرون:</b> ${staff.map(s => esc(s.name) + (s.role ? ' · ' + esc(s.role) : '')).join('، ') || '—'}</p>
        <p><b>التجمّع:</b> ${esc(nz(a.gather_place))} ${esc(a.gather_time || '')} · <b>العودة:</b> ${esc(nz(a.return_time))} · <b>النقل:</b> ${esc(nz(a.transport))}</p>${progTxt()}
        ${(a.packing || []).length ? `<p><b>الأمتعة:</b> ${a.packing.map(esc).join('، ')}</p>` : ''}` : ''}
      <table><thead><tr><th>الترتيب</th><th>المسؤول</th><th class="b">تمّ</th></tr></thead><tbody>${(a.logistics || []).map(x => `<tr><td>${esc(x.t)}</td><td>${esc(x.owner || '')}</td><td class="b">${x.done ? '✓' : ''}</td></tr>`).join('')}</tbody></table>
      <table><thead><tr><th>المهمّة</th><th>من يتولّاها</th></tr></thead><tbody>${(a.roles || []).map(x => `<tr><td>${esc(x.t)}</td><td>${esc(x.who || '')}</td></tr>`).join('')}</tbody></table>
      <p><b>إشراك المتربّين:</b> ${esc(nz(a.youth))}</p>
      <table><thead><tr><th>السلامة</th><th class="b"></th></tr></thead><tbody>${SAFETY.map(([k, t]) => `<tr><td>${esc(t)}</td><td class="b">${a.safety?.[k] ? '✓' : ''}</td></tr>`).join('')}</tbody></table>
      ${a.eval ? `<h3>التقييم</h3><p>الحضور الفعلي: ${esc(nz(ev.actual))} · التقدير: ${esc(nz(ev.rating))}</p>${goals.map((gl, i) => `<p>${esc(gl)}: ${esc(nz(ev.goals?.[i]))}</p>`).join('')}
        <p><b>ما نجح:</b> ${esc(nz(ev.good))}</p><p><b>ما يُحسَّن:</b> ${esc(nz(ev.bad))}</p><p><b>التوصيات:</b> ${esc(nz(ev.rec))}</p>` : ''}`);
    // قائمة المؤطّر: الأسماء والمجموعات وهواتف الأولياء والملاحظات الصحّية، مع خانتي التعداد للتأشير باليد
    const pl = $('[data-aplist]', view);
    if (pl) pl.onclick = () => O.openPrint('قائمة المؤطّر · ' + a.title, `<p>${esc(a.kind || '')} · ${esc(O.dFull(a.start))}${a.end ? ' ← ' + esc(M.dt(a.end)) : ''} · ${esc(a.place || '')} · التجمّع: ${esc(a.gather_place || '—')} ${esc(a.gather_time || '')}</p>
      <p><b>المؤطّرون:</b> ${staff.map(s => `${esc(s.name)}${s.role ? ' (' + esc(s.role) + ')' : ''}${s.phone ? ' ' + esc(s.phone) : ''}`).join(' · ') || '—'}</p>
      <table><thead><tr><th class="b">#</th><th>المشارك</th><th>المجموعة</th><th>هاتف الوليّ</th><th>الحالة الصحّية (باليد)</th><th class="b">إذن</th><th class="b">انطلق</th><th class="b">عاد</th></tr></thead><tbody>
      ${[...g].sort((x, y) => String(x.team || '').localeCompare(String(y.team || ''), 'ar', { numeric: true }) || String(x.name).localeCompare(String(y.name), 'ar', { numeric: true })).map((p, i) => `<tr><td class="b">${i + 1}</td><td>${esc(p.name)}</td><td>${esc(p.team || '')}</td><td>${esc(phOf(p) || '')}</td><td style="min-width:9rem"></td><td class="b">${p.consent ? '✓' : '✗'}</td><td class="b"></td><td class="b"></td></tr>`).join('')}</tbody></table>
      <p style="font-size:var(--t1)">وثيقة خاصّة بالمؤطّرين: فيها هواتف الأولياء، وتُكتب فيها الحالة الصحّية باليد؛ لا تُنشر ولا تُترك، وتُتلف بعد النشاط.</p>`);
  });
  // ما ينتظر صاحب الحساب في الأنشطة: الاعتماد لمن يعتمد، والتحضير والتقييم لمن يدير البطاقة
  const actPending = (acts, lead = O.isHead) => {
    const out = [];
    for (const a of acts.filter(visible)) {
      if (a.status === 'ملغى' || a.status === 'مقيَّم') continue;
      const night = overnight(a), nm = `${a.kind || 'نشاط'}: ${a.title}${a.club_id ? ' · ' + M.clubName(a.club_id) : ''}`;
      if (a.status === 'مقترح') {
        const headCan = O.live() && !!a.club_id && lead(a.club_id) && !a.club_ok;
        const centralCan = O.live() && isAw(a) && awCentral() && (night ? (!!a.club_ok || !a.club_id) : !a.club_id);
        if (headCan || centralCan) out.push({ g: 'appr', t: a.returned && headCan ? 'أعاده إليك أوتاد المركزي: أكمله ثمّ اعتمده' : a.recheck && centralCan ? 'أعد النظر: تغيّر النشاط بعد اعتمادك' : night && a.club_ok ? 'اعتمد النشاط الذي فيه مبيت (المرحلة الثانية)' : 'اعتمد النشاط',
          s: nm + (a.returned && headCan ? ' · ' + a.returned.why : a.recheck && centralCan ? ' · ' + a.recheck.what.join('، ') : ''), on: a.end || a.start,
          urg: (a.returned && headCan) || a.start && a.start <= M.daysAgo(-7) ? 'bad' : 'warn', view: 'activity', arg: a.id });
        else if (a.returned && canEdit(a) && !awCentral()) out.push({ g: 'act', t: 'أُعيد للاستكمال من أوتاد المركزي', s: nm + ' · ' + a.returned.why, urg: 'bad', view: 'activity', arg: a.id });
        if (!rollOpen(a)) continue;
      }
      if (!canEdit(a)) continue;
      if (a.club_id && O.centralOnly(a.club_id) && !lead(a.club_id) && a.by_id !== O.myId() && !(isAw(a) && M.has('awtad_lead'))) continue;   // تحضيره عند ناديه
      const items = attention(a).filter(x => !x.startsWith('ينتظر') && !x.startsWith('أُعيد'));
      if (items.length) out.push({ on: a.end || a.start, g: 'act', t: items.join('، '), s: nm + (a.start ? ' · ' + O.dt(a.start) : ''),
        urg: items.some(x => x.includes('رجوع') || x.includes('لم يُقيَّم')) ? 'bad' : 'warn', view: 'activity', arg: a.id });
    }
    return out;
  };
  Object.assign(M.office, { PROJ, AW_KINDS, awCentral, attention, actPending, canPropose, newActivity, orgT, actOf: inC, actVisible: visible });
})();

/* ===================== تقارير المكتب: تقرير كلّ صفة، ثمّ التقرير العامّ ===================== */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, today, icon, toast, modal, vals, nz } = M;
  const st = () => M.state;
  const inMonth = (d, mo) => String(d || '').startsWith(mo);
  // حقول كلّ تقرير من الدليل، وأرقامه تُحسب ممّا سُجّل في مُرتقى
  const FORMS = {
    media: { t: 'التقرير الإعلامي', f: [['posts', 'المنشورات', 'ما نُشر في القناة وغيرها'], ['coverage', 'التغطيات', 'الأنشطة التي غُطّيت'], ['docs', 'المواد الموثّقة', 'الصور والمقاطع المحفوظة في الأرشيف'], ['notes', 'ملاحظات واحتياجات', '']],
      auto: async (cid, mo) => { const xs = (await M.rowsOf('tg_posts')).filter(x => x.club_id === cid && inMonth(x.date, mo));
        return { lines: [`المنشور في القناة: ${xs.filter(x => x.status === 'منشور').length}`, `قيد الإعداد أو جاهز: ${xs.filter(x => x.status !== 'منشور').length}`], list: xs.filter(x => x.status === 'منشور').map(x => x.title) }; } },
    activities: { t: 'تقرير الأنشطة', f: [['programs', 'البرامج المنفّذة', ''], ['participation', 'المشاركة', 'عدد المشاركين وتفاعلهم'], ['results', 'النتائج', ''], ['recs', 'التوصيات', '']],
      auto: async (cid, mo) => { const xs = (await M.rowsOf('activities')).filter(x => O.actOf(x, cid) && inMonth(x.start, mo) && x.status !== 'ملغى');
        const done = xs.filter(x => ['منفّذ', 'مقيَّم'].includes(x.status));
        return { lines: [`أنشطة الشهر: ${xs.length}`, `نُفّذ منها: ${done.length}`, `قُيّم: ${xs.filter(x => x.status === 'مقيَّم').length}`, `الحضور الفعلي: ${done.reduce((n, x) => n + (+x.eval?.actual || 0), 0)}`, `منها في أوتاد: ${xs.filter(x => x.project === 'awtad').length}`, `مشاركو أوتاد المؤكَّدون: ${xs.filter(x => x.project === 'awtad').reduce((n, x) => n + (x.participants || []).filter(p => p.state === 'مؤكَّد').length, 0)}`], list: xs.map(x => `${x.title}${x.project === 'awtad' ? ' · أوتاد' : ''} (${x.status})`) }; } },
    training: { t: 'تقرير التكوين', f: [['courses', 'الدورات المنجزة', 'في مدرسة الرواحل وخارجها'], ['attendance', 'الحضور', ''], ['skills', 'المهارات المكتسبة', ''], ['needs', 'الاحتياجات التكوينية', 'وفق نتائج المتابعة']],
      auto: async (cid, mo) => { if (!M.okModule('rawahil')) return { lines: [], list: [] };
        const [ls, tr] = await Promise.all([M.rowsOf('lessons'), M.rowsOf('trainees')]);
        // المدرسة مشتركة: لا يُحسب للنادي إلا لقاء سُجّل فيه أحد متكوّنيه
        const all = tr.filter(t => t.club_id === cid), on = all.filter(t => t.status !== 'منقطع').length, rec = (l) => all.map(t => l.rows?.[t.id]).filter(x => x?.state);
        const xs = ls.filter(l => !l.module && inMonth(l.date, mo) && rec(l).length), rs = xs.flatMap(rec), pres = rs.filter(x => ['حاضر', 'متأخر'].includes(x.state)), pc = (n, d) => d ? ` (${Math.round(n / d * 100)}٪)` : '';
        return { lines: [`لقاءات سُجّل فيها متكوّنو النادي: ${xs.length}`, `متكوّنو النادي: ${on}`, `الحضور: ${pres.length} من ${rs.length}${pc(pres.length, rs.length)}`, `أتمّوا الكتاب: ${pres.filter(x => x.book).length} من ${pres.length}`, `أتمّوا المادّة المسموعة: ${pres.filter(x => x.audio).length} من ${pres.length}`],
          list: xs.map(l => `${l.title || 'لقاء'} (${M.dt(l.date)})`) }; } },
    secretary: { t: 'التقرير الإداري', f: [['docs', 'الوثائق والملفّات', ''], ['minutes', 'المحاضر والقرارات', ''], ['mail', 'المراسلات', ''], ['archive', 'الأرشيف والقوائم', 'تحيين قوائم الأعضاء والمربّين والمتربّين']],
      auto: async (cid, mo) => { const ms = (await M.rowsOf('meetings')).filter(x => x.club_id === cid && inMonth(x.date, mo) && x.status !== 'مبرمج');
        return { lines: [`الاجتماعات المنعقدة: ${ms.length}`, `المحاضر المعتمدة: ${ms.filter(x => x.status === 'معتمد').length}`, `القرارات: ${ms.reduce((n, x) => n + (x.decisions || []).length, 0)}`], list: ms.map(x => `${x.title || x.kind} (${M.dt(x.date)})`) }; } },
    sabili_lead: { t: 'تقرير هذه سبيلي', f: [['initiatives', 'المبادرات المنفّذة', ''], ['partners', 'الشركاء', 'المساجد والفاعلون المحلّيون'], ['impact', 'أثر المبادرات', ''], ['next', 'الخطوة القادمة', '']],
      auto: async (cid, mo) => { if (!M.okModule('sabili')) return { lines: [], list: [] };
        const xs = (await M.rowsOf('missions')).filter(x => x.club_id === cid), done = xs.filter(x => inMonth(M.missionDone(x), mo)), late = xs.filter(M.missionLate).length;
        const inits = (await M.rowsOf('activities')).filter(x => x.club_id === cid && x.project === 'sabili' && inMonth(x.start, mo) && ['منفّذ', 'مقيَّم'].includes(x.status));
        const vs = await M.sabil.month(cid, mo);
        return { lines: [`زيارات «هذه سبيلي» في الشهر: ${vs.n}، حضرها ${vs.youth}${vs.not ? `، ولم تتمّ ${vs.not}` : ''}`, `المبادرات المنفّذة في الشهر: ${inits.length}`, `الثغور المنجزة في الشهر: ${done.length}`, `الثغور المفتوحة الآن: ${xs.filter(x => x.status !== 'أُنجز').length}`, ...(late ? [`منها فات موعده: ${late}`] : [])],
          list: [...vs.list, ...inits.map(x => `مبادرة: ${x.title} (${x.status})`), ...done.map(x => `ثغر أُنجز: ${x.title}`), ...xs.filter(x => x.status !== 'أُنجز' && inMonth(x.due, mo)).map(x => `ثغر: ${x.title} (${x.status || 'بلا حالة'})`)] }; } },
    duty: { t: 'تقرير المداومة', f: [['summary', 'حصيلة المداومة', ''], ['needs', 'الاحتياجات والأعطال', '']],
      auto: async (cid, mo) => { const xs = (await M.rowsOf('duty_log')).filter(x => x.club_id === cid && inMonth(x.date, mo));
        return { lines: [`المداومات: ${xs.length}`, `الزوّار: ${xs.reduce((n, x) => n + (x.visitors || []).length, 0)}`, ...((g) => g.length ? [`كشوف الحضور المستلمة: ${g.filter(x => x.att).length}، والتقارير: ${g.filter(x => x.rep).length}`] : [])(xs.flatMap(x => Object.values(x.got || {}))), `مداومات سُجّل فيها عطل: ${xs.filter(x => x.faults).length}، أُبلغ بها المسؤول: ${xs.filter(x => x.faults && x.reported).length}`, ...(xs.some(x => x.unclosed) ? [`مداومات لم يُغلقها أصحابها: ${xs.filter(x => x.unclosed).length}`] : [])], list: [] }; } }
  };
  if (!M.MEDIA_TRACK) delete FORMS.media;
  const ORDER = ['club_followup', 'secretary', 'activities', 'media', 'sabili_lead', 'training', 'duty'].filter(k => M.MEDIA_TRACK || k !== 'media');
  const RS = { DRAFT: 'مسوّدة', UP: 'مرفوع', RET: 'مُعاد', CENTRAL: 'عند المتابع المركزي', OK: 'معتمد' };
  const tag = (s) => `<span class="tag ${s === RS.OK ? 'ok' : s === RS.UP || s === RS.CENTRAL ? 'gold' : s === RS.RET ? 'bad' : 'mut'}">${esc(s || 'لم يُكتب')}</span>`;
  const rid = (cid, mo, post) => `${cid}_${mo}_${post}`.replace(/[^A-Za-z0-9_-]/g, c => c.charCodeAt(0).toString(36));
  const months = () => { const out = [], d = new Date(); for (let i = 0; i < 6; i++) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); } return out; };
  const canWrite = (cid, post, off) => O.live() && O.mine(cid) && (st().admin || (M.has(post) && st().user.club_id === cid) || (O.leads(cid, off) && !off[post]?.length));

  M.route('creports', async (view) => {
    const cid = O.curClub();
    if (!cid) { view.innerHTML = O.head('تقارير المكتب', '') + `<div class="card">${O.empty('لا نادي بعد', M.state.admin ? 'هذه الصفحة لمكتب كلّ نادٍ؛ أضف النادي أوّلًا.' : 'تضبط الإدارة ناديك في «الصلاحيات».', 'club')}</div>`; return; }
    const mo = sessionStorage.getItem('mq-cmo') || O.ym();
    const [off, reps, cells] = await Promise.all([O.officeOf(cid), M.rowsOf('office_reports'), M.rowsOf('cell_reports')]);
    const rep = (post) => reps.find(r => r.id === rid(cid, mo, post));
    const cell = cells.filter(r => r.club_id === cid).sort((a, b) => String(b.status_at || b.updated).localeCompare(String(a.status_at || a.updated)))[0];
    const gen = rep('general');
    view.innerHTML = O.head('تقارير المكتب', 'كلّ مسؤول يرفع تقريره الشهري إلى رئيس النادي، فيجمعها في التقرير العامّ إلى الإدارة المركزية') + O.clubPicker() + `
      <div class="chips" style="margin-bottom:.8rem">${months().map(m => O.chip('cmo', m, mo, esc(M.monthName(m)))).join('')}</div>
      <div class="card"><div class="tw"><table class="stack st1 tight"><thead><tr><th>التقرير</th><th>المسؤول</th><th>الحال</th><th>آخر تحديث</th><th></th></tr></thead><tbody>
        ${ORDER.map(k => {
          if (k === 'club_followup') return `<tr><td><b>تقرير المتابعة</b><div class="muted" style="font-size:var(--t1)">في الخليّة، بدورته مع الرئيس والمتابع المركزي</div></td>
            <td>${off[k].map(h => esc(h.name)).join('، ') || '<span class="tag warn">شاغر</span>'}</td><td class="nl">${cell ? tag(cell.status) + `<div class="muted" style="font-size:var(--t1)">${esc(cell.period_name || '')}</div>` : tag(null)}</td>
            <td class="muted">${esc(M.dt(cell?.status_at || cell?.updated) || '—')}</td><td>${M.allowedViews().includes('cell') ? '<button class="btn-link" data-go="cell">الخليّة</button>' : ''}</td></tr>`;
          const r = rep(k);
          return `<tr><td><b>${esc(FORMS[k].t)}</b></td><td>${off[k].map(h => esc(h.name)).join('، ') || '<span class="tag warn">شاغر</span>'}</td>
            <td class="nl">${tag(r?.status)}</td><td class="muted">${esc(M.dt(r?.updated) || '—')}</td><td><button class="btn-link" data-cr="${k}">${canWrite(cid, k, off) && (!r || [RS.DRAFT, RS.RET].includes(r.status)) ? 'كتابة' : 'فتح'}</button></td></tr>`;
        }).join('')}
        <tr class="cr-gen"><td><b>التقرير العامّ</b><div class="muted" style="font-size:var(--t1)">يحرّره رئيس النادي من تقارير المسؤولين</div></td><td>${off.club_manager.map(h => esc(h.name) + (h.dep ? ' (النائب)' : '')).join('، ') || '<span class="tag warn">شاغر</span>'}</td>
          <td class="nl">${tag(gen?.status)}</td><td class="muted">${esc(M.dt(gen?.updated) || '—')}</td><td><button class="btn-link" data-cr="general">فتح</button></td></tr>
      </tbody></table></div></div>`;
    O.bindClubPicker(view);
    $$('[data-cmo]', view).forEach(b => b.onclick = () => { sessionStorage.setItem('mq-cmo', b.dataset.cmo); M.render(); });
    $$('[data-cr]', view).forEach(b => b.onclick = () => M.go('creport', `${cid}|${mo}|${b.dataset.cr}`));
  });

  M.route('creport', async (view, arg) => {
    const [cid, mo, post] = String(arg || '').split('|');
    if (!cid || !/^\d{4}-\d{2}$/.test(mo || '') || !(FORMS[post] || post === 'general') || !O.mine(cid)) { view.innerHTML = '<div class="msg err">التقرير غير موجود أو خارج نطاقك</div>'; return; }
    const id = rid(cid, mo, post);
    const [r0, off] = await Promise.all([M.oneOf('office_reports', id), O.officeOf(cid)]);
    const r = r0 || { status: RS.DRAFT, fields: {}, history: [] };
    const gen = post === 'general';
    const write = gen ? O.leads(cid, off) : canWrite(cid, post, off);
    const editable = write && [RS.DRAFT, RS.RET].includes(r.status);
    const stamp = (action, note) => ({ at: today(), by: O.me(), action, note: note || null });
    const persist = async (patch) => { const n = { ...r, club_id: cid, month: mo, post, ...patch, updated: today() }; delete n.id; await M.saveOver('office_reports', id, r, n); };
    let body = '', auto = null;
    if (!gen) {
      auto = await FORMS[post].auto(cid, mo);
      body = `${auto.lines.length ? `<div class="cr-auto">${auto.lines.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
        ${auto.list.length ? `<details class="og-hist"><summary>ممّا سُجّل في مُرتقى (${auto.list.length})</summary><ul>${auto.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
        ${FORMS[post].f.map(([k, t, ph]) => `<div class="field"><label>${esc(t)}</label>${editable ? `<textarea name="${k}" placeholder="${esc(ph)}">${esc(r.fields?.[k] || '')}</textarea>` : `<p>${esc(nz(r.fields?.[k], '—'))}</p>`}</div>`).join('')}`;
    } else {
      const reps = await Promise.all(ORDER.filter(k => FORMS[k]).map(async k => ({ k, r: await M.oneOf('office_reports', rid(cid, mo, k)), a: await FORMS[k].auto(cid, mo) })));
      body = `<div class="cr-parts">${reps.map(({ k, r: x, a }) => `<details class="cr-part" ${x ? 'open' : ''}><summary><b>${esc(FORMS[k].t)}</b> ${tag(x?.status)} <span class="muted">${esc(off[k].map(h => h.name).join('، '))}</span></summary>
          ${a.lines.length ? `<div class="cr-auto">${a.lines.map(l => `<span>${esc(l)}</span>`).join('')}</div>` : ''}
          ${x ? FORMS[k].f.filter(([f]) => x.fields?.[f]).map(([f, t]) => `<p><b>${esc(t)}:</b> ${esc(x.fields[f])}</p>`).join('') || '<p class="muted">لا نصّ.</p>' : '<p class="muted">لم يُكتب بعد.</p>'}
          ${x?.status === RS.UP && editable ? `<button class="btn-link bad" data-ret="${k}">إعادته للتعديل</button>` : ''}</details>`).join('')}</div>
        ${[['summary', 'الحصيلة العامّة'], ['results', 'أهمّ النتائج'], ['challenges', 'التحدّيات'], ['needs', 'الاحتياجات']].map(([k, t]) =>
          `<div class="field"><label>${esc(t)}</label>${editable ? `<textarea name="${k}">${esc(r.fields?.[k] || '')}</textarea>` : `<p>${esc(nz(r.fields?.[k], '—'))}</p>`}</div>`).join('')}`;
    }
    const central = gen && r.status === RS.CENTRAL && O.live() && O.isTop();
    const headRev = !gen && r.status === RS.UP && O.isHead(cid);
    view.innerHTML = O.head(gen ? 'التقرير العامّ' : FORMS[post].t, `${M.clubName(cid)} · ${M.monthName(mo)}${r.author ? ' · ' + r.author : ''}`,
      `${tag(r.status)}<button class="btn-2" data-crprint>${icon('print')} طباعة</button>`) + `
      ${O.flow(gen ? [RS.DRAFT, RS.CENTRAL, RS.OK] : [RS.DRAFT, RS.UP, RS.OK], r.status === RS.OK ? 2 : [RS.UP, RS.CENTRAL].includes(r.status) ? 1 : 0,
        r.status === RS.OK ? { done: true, next: gen ? 'اعتُمد التقرير العامّ نهائيًّا.' : 'استلمه رئيس النادي واعتمده، ويدخل في التقرير العامّ.' }
        : r.status === RS.UP ? { mine: headRev, next: 'يستلمه رئيس النادي فيعتمده، أو يعيده بملاحظة.' }
        : r.status === RS.CENTRAL ? { mine: central, next: 'يعتمده المتابع المركزي اعتمادًا نهائيًّا، أو يعيده بملاحظة.' }
        : { mine: editable, next: (r.status === RS.RET ? 'يعدّله صاحبه وفق ملاحظة الإعادة، ثمّ ' : 'يكتبه ' + (gen ? 'رئيس النادي من تقارير المسؤولين' : 'صاحب الصفة') + '، ثمّ ') + (gen ? 'يرفعه إلى المتابع المركزي.' : 'يرفعه إلى رئيس النادي.') })}
      ${r.status === RS.RET && r.returned ? `<div class="msg err">أعاده ${esc(r.returned.by)}: ${esc(r.returned.note || '')}</div>` : ''}
      <div class="card" id="crform">${body}</div>
      <div class="m-actions">
        ${editable ? `<span id="m-state" role="status"></span><button data-crsave>${icon('check')} حفظ</button><button class="btn-2" data-crup>${gen ? 'رفع إلى المتابع المركزي' : 'رفع إلى رئيس النادي'}</button>` : ''}
        ${headRev ? '<button data-crok>استلام واعتماد</button><button class="btn-link bad" data-crret>إعادة للتعديل</button>' : ''}
        ${central ? '<button data-crok>اعتماد نهائي</button><button class="btn-link bad" data-crret>إعادة للتعديل</button>' : ''}
      </div>
      ${(r.history || []).length ? `<details class="card og-hist"><summary>سجلّ التقرير</summary><ul>${r.history.map(h => `<li><b>${esc(M.dt(h.at))}</b> · ${esc(h.by)}: ${esc(h.action)}${h.note ? ' · ' + esc(h.note) : ''}</li>`).join('')}</ul></details>` : ''}`;
    const fields = () => { const v = vals($('#crform', view)), o = {}; for (const k in v) o[k] = O.S(v[k], 4000); return o; };
    const draft = () => persist({ fields: fields(), author: O.me(), author_id: O.myId(), status: r.status || RS.DRAFT });
    const keep = editable ? M.hold({ back: 'creports', paint: O.paintState, save: async () => {
      const seen = keep.count(); try { await draft(); toast('حُفظ التقرير'); keep.clean(seen); return true; } catch (e) { toast(e.message, 'err'); return false; } } }) : null;
    if (editable) {
      $('#crform', view).addEventListener('input', keep.touch);
      $('[data-crsave]', view).onclick = async () => { await draft(); toast('حُفظ'); M.render(); };
      $('[data-crup]', view).onclick = async () => { const f = fields(); if (!Object.values(f).some(Boolean)) return toast('اكتب شيئًا قبل الرفع', 'err');
        await persist({ fields: f, author: O.me(), author_id: O.myId(), status: gen ? RS.CENTRAL : RS.UP, auto: auto?.lines || null,
          history: [...(r.history || []), stamp(gen ? 'رفعه إلى المتابع المركزي' : 'رفعه إلى رئيس النادي')] }); toast('رُفع التقرير'); M.render(); };
      $$('[data-ret]', view).forEach(b => b.onclick = () => retModal(rid(cid, mo, b.dataset.ret)));
    }
    const ok = $('[data-crok]', view);
    if (ok) ok.onclick = async () => { await persist({ status: RS.OK, history: [...(r.history || []), stamp(central ? 'اعتمده اعتمادًا نهائيًّا' : 'استلمه واعتمده')] }); toast('اعتُمد'); M.render(); };
    const rt = $('[data-crret]', view);
    if (rt) rt.onclick = () => retModal(id);
    function retModal(rid2) {
      modal({ title: 'إعادة التقرير للتعديل', body: '<div class="field"><label for="f_note">ما الذي ينبغي تعديله؟</label><textarea id="f_note" name="note"></textarea></div>',
        actions: [{ label: 'إعادة', run: async (b) => { const note = O.S(vals(b).note, 1000); if (!note) throw new Error('اكتب ملاحظة الإعادة');
          if (keep?.count()) await draft();   // لا يضيع ما كُتب في التقرير العامّ ولم يُحفظ
          const x = await M.oneOf('office_reports', rid2); const { id: _i, ...d } = x;
          await M.docOf('office_reports', rid2).set(M.clean({ ...d, status: RS.RET, returned: { by: O.me(), at: today(), note }, history: [...(d.history || []), stamp('أعاده للتعديل', note)] }));
          toast('أُعيد التقرير'); M.render(); } }] });
    }
    $('[data-crprint]', view).onclick = () => {
      const f = editable ? fields() : (r.fields || {});
      const defs = gen ? [['summary', 'الحصيلة العامّة'], ['results', 'أهمّ النتائج'], ['challenges', 'التحدّيات'], ['needs', 'الاحتياجات']] : FORMS[post].f;
      O.openPrint(`${gen ? 'التقرير العامّ' : FORMS[post].t} · ${M.clubName(cid)} · ${M.monthName(mo)}`,
        `${auto?.lines.length ? `<p>${auto.lines.map(esc).join(' · ')}</p>` : ''}${defs.map(([k, t]) => `<h3 style="font-size:14px;margin:12px 0 2px">${esc(t)}</h3><p style="color:#16201c">${esc(nz(f[k], '—'))}</p>`).join('')}
        <p style="margin-top:14px">${esc(r.author || O.me())} · ${esc(r.status || RS.DRAFT)}</p>`);
    };
  });

  // ما ينتظر صاحب الحساب في تقارير المكتب: تقرير الشهر الماضي لصاحب الصفة، والاستلام للرئيس، والاعتماد النهائيّ للمتابع المركزي
  // هل عمل النادي في مُرتقى قبل هذا التاريخ؟ فلا يُطالَب بتقرير شهرٍ ولا بتقييم ثلاثيٍّ سبق بدايته أو لم يدرك منه إلا آخره
  O.begunBy = async (cid, day) => {
    const gs = new Set(st().groups.filter(g => g.club_id === cid).map(g => g.id)), on = (x) => x.date && x.date <= day;
    if ((await M.rowsOf('sessions').catch(() => [])).some(x => gs.has(x.group_id) && on(x))) return true;
    for (const c of ['meetings', 'duty_log']) if ((await M.rowsOf(c).catch(() => [])).some(x => x.club_id === cid && on(x))) return true;
    return (await M.rowsOf('activities').catch(() => [])).some(x => O.actOf(x, cid) && x.start && x.start <= day);
  };
  async function repPending(lead = O.isHead) {
    const out = [], reps = (await M.rowsOf('office_reports')).filter(r => M.MEDIA_TRACK || r.post !== 'media');
    const d = new Date(); const pm = `${new Date(d.getFullYear(), d.getMonth() - 1, 1).getFullYear()}-${String(new Date(d.getFullYear(), d.getMonth() - 1, 1).getMonth() + 1).padStart(2, '0')}`;
    const late = d.getDate() > 7 ? 'bad' : 'warn';
    const cid = st().user?.club_id;
    const nameOf = (post) => post === 'general' ? 'التقرير العامّ' : FORMS[post]?.t || post;
    if (cid && O.live() && !st().admin && await O.begunBy(cid, `${pm}-20`)) {
      for (const post of O.myPosts().filter(k => FORMS[k])) {
        const r = reps.find(x => x.id === rid(cid, pm, post));
        if (!r || r.status === RS.DRAFT) out.push({ g: 'rep', t: `اكتب ${nameOf(post)} وارفعه`, s: M.monthName(pm), urg: late, view: 'creport', arg: `${cid}|${pm}|${post}` });
        else if (r.status === RS.RET) out.push({ g: 'rep', t: `أُعيد إليك ${nameOf(post)} للتعديل`, s: `${M.monthName(pm)}${r.returned?.note ? ' · ' + r.returned.note : ''}`, urg: 'bad', view: 'creport', arg: `${cid}|${pm}|${post}` });
      }
      if (lead(cid)) {
        const g = reps.find(x => x.id === rid(cid, pm, 'general'));
        if (!g || [RS.DRAFT, RS.RET].includes(g.status)) out.push({ g: 'rep', t: g?.status === RS.RET ? 'أُعيد إليك التقرير العامّ للتعديل' : 'حرّر التقرير العامّ وارفعه إلى المتابع المركزي', s: M.monthName(pm), urg: g?.status === RS.RET ? 'bad' : late, view: 'creport', arg: `${cid}|${pm}|general` });
      }
    }
    for (const r of reps) {
      if (r.status === RS.UP && r.post !== 'general' && r.club_id && lead(r.club_id))
        out.push({ g: 'appr', t: `استلم ${nameOf(r.post)} واعتمده`, s: `${M.clubName(r.club_id)} · ${M.monthName(r.month)}${r.author ? ' · ' + r.author : ''}`, urg: 'warn', view: 'creport', arg: `${r.club_id}|${r.month}|${r.post}` });
      if (r.status === RS.CENTRAL && O.live() && O.isTop())
        out.push({ g: 'appr', t: 'اعتمد التقرير العامّ اعتمادًا نهائيًّا', s: `${M.clubName(r.club_id)} · ${M.monthName(r.month)}`, urg: 'warn', view: 'creport', arg: `${r.club_id}|${r.month}|general` });
    }
    // المتابع المركزي: النوادي التي مضى الأسبوع الأوّل ولم ترفع التقرير العامّ. النادي الذي لم يبدأ حصصه بعد لا يُحسب متأخّرًا
    if (M.has('followup') && !st().admin && O.live() && d.getDate() > 7) {
      const clubOf = new Map(st().groups.map(g => [g.id, g.club_id])), begun = new Set();
      for (const s of await M.rowsOf('sessions')) if (s.date && s.date.slice(0, 7) <= pm) begun.add(clubOf.get(s.group_id));
      const late = st().clubs.filter(c => begun.has(c.id) && !M.clubOff(c.id) && O.centralOnly(c.id) && [undefined, RS.DRAFT].includes(reps.find(x => x.id === rid(c.id, pm, 'general'))?.status));
      const n = late.length, names = late.slice(0, 3).map(c => c.name).join('، ') + (n > 3 ? '…' : '');
      if (n) out.push({ g: 'late', t: n === 1 ? `${late[0].name}: لم يُرفع التقرير العامّ` : n === 2 ? 'ناديان لم يرفعا التقرير العامّ' : n < 11 ? `${n} نوادٍ لم ترفع التقرير العامّ` : `${n} ناديًا لم ترفع التقرير العامّ`,
        s: M.monthName(pm) + (n > 1 ? ' · ' + names : ''), urg: 'bad',
        run: () => { sessionStorage.setItem('mq-oclub', late[0].id); sessionStorage.setItem('mq-cmo', pm); M.go('creports'); } });
    }
    return out;
  }
  Object.assign(M.office, { repPending });
})();

/* ===================== الإعلام: قناة تلغرام ===================== */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, today, icon, toast, modal, field, area, select, vals, nz } = M;
  const KINDS = ['إعلان', 'تغطية', 'تصميم', 'مقطع', 'اقتباس', 'تهنئة', 'حصيلة', 'أخرى'];
  const STATUS = ['فكرة', 'قيد الإعداد', 'جاهز', 'منشور'];
  const stCls = { 'فكرة': 'mut', 'قيد الإعداد': 'warn', 'جاهز': 'gold', 'منشور': 'ok' };
  const chanUrl = (c) => { const x = String(c || '').trim(); if (!x) return ''; if (/^https?:\/\//i.test(x)) return x; return 'https://t.me/' + x.replace(/^@/, '').replace(/^t\.me\//, ''); };
  const withTags = (p, cfg) => [p.text || p.title, cfg?.tags ? '\n' + cfg.tags : ''].join('').trim();
  const shareUrl = (p, cfg) => `https://t.me/share/url?url=${encodeURIComponent(chanUrl(cfg?.tg) || ' ')}&text=${encodeURIComponent(withTags(p, cfg))}`;

  // ما يمنع إرسال المنشور إلى القناة: صور بلا موافقة، أو نشاط لم يُعتمد أو أُلغي. نصٌّ فارغ: لا مانع
  const blockOf = (p, a) => p.photos && !p.consent ? 'في المنشور صور لأشخاص: أكّد موافقة الأولياء من «تعديل» قبل النشر'
    : a?.status === 'مقترح' ? 'النشاط لم يُعتمد بعد، فلا يُنشر عنه حتى يُعتمد'
      : a?.status === 'ملغى' ? 'النشاط ملغى. فإن كان المنشور إعلانًا بإلغائه فافصله عن النشاط من «تعديل»' : '';
  O.tgBlock = blockOf;

  function draftFrom(a, kind) {
    const P = M.office.PROJ || {};
    // تقييم النشاط للمكتب وحده، فلا يُنقل منه إلى النشر إلا عدد الحاضرين
    if (kind === 'تغطية') return [`✨ ${a.title}`, '', `بحمد الله أُقيم نشاط «${a.title}»${a.place ? ' في ' + a.place : ''}${a.eval?.actual ? ' (عدد الحاضرين: ' + a.eval.actual + ')' : ''}.`,
      ...(a.goals || []).slice(0, 3).map(g => '▫️ ' + g)].join('\n');
    return [`📣 ${a.title}`, '', `🗓 ${O.dFull(a.start)}${a.time ? ' · ' + a.time : ''}`, a.place ? `📍 ${a.place}` : '', a.target ? `👥 ${a.target}` : '', P[a.project] ? `🏷 ${P[a.project]}` : ''].filter(Boolean).join('\n');
  }
  function postModal(p, cid, acts, cfg, media = [], all = acts) {
    const isNew = !p.id, linked = p.activity_id && !acts.some(a => a.id === p.activity_id) && all.find(a => a.id === p.activity_id);
    if (linked) acts = [linked, ...acts];   // يبقى الرابط بالنشاط الملغى أو القديم ظاهرًا، فلا يسقط عند الحفظ
    modal({ title: isNew ? 'منشور جديد' : 'المنشور', wide: true, body: `${field('العنوان', 'title', { value: p.title || '', required: true })}
      <div class="row">${select('النوع', 'kind', KINDS, p.kind || 'إعلان')}${field('تاريخ النشر', 'date', { type: 'date', value: p.date || today() })}${select('الحال', 'status', STATUS, p.status || 'فكرة')}</div>
      <div class="row">${select('النشاط المرتبط', 'activity_id', [{ v: '', t: '—' }, ...acts.map(a => ({ v: a.id, t: a.start ? `${a.title} (${M.dt(a.start)})` : a.title }))], p.activity_id || '')}
      ${media.length ? select('مادّة من «هذه سبيلي»', 'media_id', [{ v: '', t: '—' }, ...media.filter(x => x.id === p.media_id || (x.club_id && x.club_id !== cid ? ['جاهزة', 'نُشرت'].includes(x.status) : x.status !== 'نُشرت')).map(x => ({ v: x.id, t: `${x.title}${x.series ? ' · ' + x.series : ''}${x.club_id && x.club_id !== cid ? ' (' + M.clubName(x.club_id) + ')' : ''}` }))], p.media_id || '') : ''}</div>
      <div class="field"><label for="f_text">نصّ المنشور</label><textarea id="f_text" name="text" style="min-height:10rem">${esc(p.text || '')}</textarea></div>
      <label class="chip"><input type="checkbox" name="photos" ${p.photos ? 'checked' : ''} style="width:auto;margin-inline-end:.3rem">فيه صور أو مقاطع لأشخاص</label>
      <label class="chip"><input type="checkbox" name="consent" ${p.consent ? 'checked' : ''} style="width:auto;margin-inline-end:.3rem">تأكّدتُ من موافقة أولياء من يظهرون، ومن أنّ النشر وفق الضوابط</label>
      ${field('رابط المنشور في القناة', 'link', { value: p.link || '', placeholder: 'https://t.me/…' })}
      <p class="muted" style="font-size:var(--t1);margin:0">مراعاة الخصوصية: لا يُرسَل المنشور إلى القناة ولا يُعلَّم «منشورًا» إن كان فيه صور لأشخاص دون تأكيد الموافقة.</p>`,
      // ما نُشر قبل موعده المخطّط يأخذ تاريخ اليوم، فيُحسب في شهره
      onOpen: (b) => { const st = $('[name=status]', b), dt = $('[name=date]', b); st.addEventListener('change', () => { if (st.value === 'منشور' && dt.value > today()) dt.value = today(); });
        // لا يُسأل عن الموافقة إلّا إن كان فيه صور، ولا عن الرابط إلّا بعد النشر
        M.when(b, v => v.photos, 'consent'); M.when(b, v => v.status === 'منشور' || v.link, 'link'); },
      actions: [
        ...(isNew ? [] : [{ label: 'حذف', cls: 'btn-danger', run: async () => { if (!(await M.confirmBox('حذف هذا المنشور من السجلّ؟'))) return true; await M.removeDoc('tg_posts', p.id, () => M.docOf('tg_posts', p.id).delete(), 'حُذف المنشور'); M.render(); } }]),
        { label: 'حفظ', run: async (b) => {
          const v = vals(b); if (!O.S(v.title)) throw new Error('اكتب عنوان المنشور');
          if (v.status === 'منشور') {
            if (v.photos && !v.consent) throw new Error('في المنشور صور لأشخاص: أكّد موافقة الأولياء قبل النشر');
            const why = p.status !== 'منشور' && blockOf({}, acts.find(a => a.id === v.activity_id)); if (why) throw new Error(why);
            if (O.D(v.date) > today()) throw new Error('تاريخ النشر لم يأتِ بعد. اكتب اليوم الذي نُشر فيه، أو اجعل الحال «جاهز»');
          }
          M.fixPlan(v.date, p.date, 'تاريخ النشر'); v.link = M.fixUrl(v.link, p.link, 'رابط المنشور');
          const id = p.id || M.uid(), cur = { ...p }; delete cur.id;
          if (isNew && (await M.rowsOf('tg_posts')).some(x => x.club_id === cid && x.kind === v.kind && x.date === (O.D(v.date) || today()) && M.nmKey(x.title) === M.nmKey(v.title))) throw new Error('هذا المنشور مسجَّل من قبل في اليوم نفسه.');
          await M.docOf('tg_posts', id).set(M.clean({ ...cur, club_id: cid, title: O.S(v.title, 200), kind: v.kind, date: O.D(v.date) || today(), status: STATUS.includes(v.status) ? v.status : 'فكرة',
            activity_id: v.activity_id || null, media_id: ('media_id' in v ? v.media_id : cur.media_id) || null, text: O.S(v.text, 4000), photos: v.photos ? 1 : 0, consent: v.consent ? 1 : 0, link: O.S(v.link, 300),
            by: cur.by || O.me(), by_id: cur.by_id || O.myId(), updated: today(), published_at: v.status === 'منشور' ? (cur.published_at || today()) : null }));
          // المادّة المنتَجة في «هذه سبيلي» تصير «نُشرت» حين يُنشر منشورها في القناة
          let note = 'حُفظ';
          const md = v.media_id && media.find(x => x.id === v.media_id);
          if (md && v.status === 'منشور' && md.status !== 'نُشرت' && (!md.club_id || md.club_id === cid)) {
            const cur2 = { ...md }; delete cur2.id;
            try { await M.docOf('media', md.id).set(M.clean({ ...cur2, status: 'نُشرت', date: md.date || O.D(v.date) || today() })); note = 'حُفظ، وصارت المادّة في «هذه سبيلي»: نُشرت'; } catch { /* يبقى المنشور محفوظًا */ }
          }
          toast(note); M.render();
        } }] });
  }
  M.hooks.tgFromActivity = async (a) => {
    const cid = a.club_id || O.curClub();
    const done = ['منفّذ', 'مقيَّم'].includes(a.status);
    const kind = done ? 'تغطية' : 'إعلان';
    // للنشاط الواحد إعلان واحد وتغطية واحدة من هذا الزرّ. ومن أراد أخرى فمن «منشور جديد»
    if ((await M.rowsOf('tg_posts')).some(p => p.activity_id === a.id && p.kind === kind && p.club_id === cid)) {
      toast(`${kind === 'تغطية' ? 'تغطية هذا النشاط محفوظة' : 'إعلان هذا النشاط محفوظ'} من قبل في سجلّ الإعلام`);
      if (M.allowedViews().includes('tg')) M.go('tg');
      return;
    }
    const id = M.uid();
    await M.docOf('tg_posts', id).set(M.clean({ club_id: cid, title: (done ? 'تغطية: ' : 'إعلان: ') + a.title, kind, date: done ? today() : (M.daysAgo(-1) < a.start ? M.daysAgo(-1) : today()),
      status: 'فكرة', activity_id: a.id, text: draftFrom(a, kind), photos: done ? 1 : 0, consent: 0, by: O.me(), by_id: O.myId(), updated: today() }));
    toast(`صيغ ${kind} في سجلّ الإعلام`);
    if (M.allowedViews().includes('tg')) M.go('tg');
  };

  // من «هذه سبيلي»: مادّة تُرسَل إلى صفحة الإعلام فكرةً، ولا يُتابَع هناك حالها
  const sabClubs = () => O.clubsMine().filter(c => O.canTg(c.id) || (M.MEDIA && O.live() && O.mine(c.id) && M.has('sabili_lead')));
  M.hooks.sabiliCan = () => sabClubs().length > 0;
  M.hooks.tgFromSabili = () => {
    const cs = sabClubs(), cur = O.curClub();
    modal({ title: 'إلى الإعلام', body: `<p class="muted" style="margin-top:0">تصل المادّة إلى صفحة «الإعلام»، وهناك تُصاغ وتُنشر.</p>
      ${field('العنوان', 'title', { required: true })}
      ${cs.length > 1 ? select('النادي', 'club_id', cs.map(c => ({ v: c.id, t: c.name })), cs.some(c => c.id === cur) ? cur : cs[0].id) : ''}
      <div class="field"><label for="f_text">النصّ، أو ما تريد نشره</label><textarea id="f_text" name="text" style="min-height:8rem"></textarea></div>
      <label class="chip"><input type="checkbox" name="photos" style="width:auto;margin-inline-end:.3rem">فيه صور أو مقاطع لأشخاص</label>`,
      actions: [{ label: 'إرسال', run: async (b) => {
        const v = vals(b), cid = cs.length > 1 ? v.club_id : cs[0].id, title = O.S(v.title, 200); if (!title) throw new Error('اكتب عنوان المادّة');
        if ((await M.rowsOf('tg_posts')).some(p => p.club_id === cid && p.src === 'sabili' && p.status !== 'منشور' && M.nmKey(p.title) === M.nmKey(title))) throw new Error('أُرسلت مادّة بهذا العنوان من قبل، وهي في صفحة الإعلام');
        await M.docOf('tg_posts', M.uid()).set(M.clean({ club_id: cid, title, kind: 'أخرى', date: today(), status: 'فكرة', src: 'sabili', text: O.S(v.text, 4000), photos: v.photos ? 1 : 0, consent: 0,
          by: O.me(), by_id: O.myId(), updated: today() }));
        toast('وصلت المادّة إلى صفحة الإعلام');
      } }] });
  };

  M.route('tg', async (view) => {
    const cid = O.curClub();
    if (!cid) { view.innerHTML = O.head('الإعلام', '') + `<div class="card">${O.empty('لا نادي بعد', M.state.admin ? 'هذه الصفحة لمكتب كلّ نادٍ؛ أضف النادي أوّلًا.' : 'تضبط الإدارة ناديك في «الصلاحيات».', 'club')}</div>`; return; }
    const [posts, cfg0, acts, mediaAll] = await Promise.all([M.rowsOf('tg_posts'), M.oneOf('office_cfg', cid), M.rowsOf('activities'), M.MEDIA_TRACK ? M.rowsOf('media') : []]);
    const media = mediaAll.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const cfg = cfg0 || {}, can = O.canTg(cid), mo = O.ym();
    const mine = posts.filter(p => p.club_id === cid);
    const plan = mine.filter(p => p.status !== 'منشور').sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const done = mine.filter(p => p.status === 'منشور').sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const clubActs = acts.filter(a => a.club_id === cid && a.status !== 'ملغى').sort((a, b) => String(b.start).localeCompare(String(a.start))).slice(0, 40);
    const actOf = (p) => p.activity_id ? acts.find(a => a.id === p.activity_id) : null;
    const row = (p) => `<tr><td><b>${esc(p.title)}</b><div class="muted" style="font-size:var(--t1)">${p.src === 'sabili' && p.kind === 'أخرى' ? '' : esc(p.kind || '')}${p.activity_id ? ' · ' + esc(actOf(p)?.title || 'نشاط') : ''}${p.src === 'sabili' ? `${p.kind === 'أخرى' ? '' : ' · '}من «هذه سبيلي»${p.by ? ': ' + esc(p.by) : ''}` : ''}${p.photos ? ` · <span class="tag ${p.consent ? 'ok' : 'warn'}">${p.consent ? 'صور بموافقة' : 'صور: تنتظر الموافقة'}</span>` : ''}${p.status !== 'منشور' && ['مقترح', 'ملغى'].includes(actOf(p)?.status) ? ` · <span class="tag warn">${actOf(p).status === 'ملغى' ? 'النشاط ملغى' : 'النشاط لم يُعتمد بعد'}</span>` : ''}</div></td>
      <td class="nl">${esc(O.dLong(p.date))}</td><td class="nl"><span class="tag ${stCls[p.status] || 'mut'}">${esc(p.status)}</span></td>
      <td style="white-space:nowrap"><button class="btn-link" data-tcopy="${esc(p.id)}">${icon('copy')} نسخ</button>
        ${p.status !== 'منشور' && cfg.tg ? blockOf(p, actOf(p)) ? `<button class="btn-link off" data-tno="${esc(p.id)}">${icon('send')} تلغرام</button>` : `<a class="btn-link" href="${esc(shareUrl(p, cfg))}" target="_blank" rel="noopener">${icon('send')} تلغرام</a>` : ''}
        ${/^https?:\/\//i.test(p.link || '') ? `<a class="btn-link" href="${esc(p.link)}" target="_blank" rel="noopener">الرابط</a>` : ''}
        ${can ? `<button class="btn-link" data-tedit="${esc(p.id)}">تعديل</button>` : ''}</td></tr>`;
    const table = (xs) => `<div class="tw"><table class="stack st1 tight"><thead><tr><th>المنشور</th><th>التاريخ</th><th>الحال</th><th></th></tr></thead><tbody>${xs.map(row).join('')}</tbody></table></div>`;
    view.innerHTML = O.head('الإعلام', 'الخطّة الإعلامية، وسجلّ المنشورات في قناة تلغرام الخاصّة، والحصيلة',
      `${cfg.tg ? `<a class="btn btn-2" href="${esc(chanUrl(cfg.tg))}" target="_blank" rel="noopener">${icon('send')} فتح القناة</a>` : ''}${can ? `<button class="btn-2" data-tcfg>إعداد القناة</button><button data-tnew>${icon('plus')} منشور جديد</button>` : ''}`) + O.clubPicker() + `
      ${!cfg.tg && can ? '<div class="msg info">أضف رابط قناة تلغرام الخاصّة بالنادي من «إعداد القناة»، فيصير كلّ منشور جاهز يُرسَل إليها بنقرة.</div>' : ''}
      <div class="grid g4" style="margin-bottom:1rem">
        ${O.stat('نُشر هذا الشهر', done.filter(p => String(p.date).startsWith(mo)).length)}
        ${((n) => O.stat('جاهز للنشر', n, '', n ? 'gold' : ''))(plan.filter(p => p.status === 'جاهز').length)}
        ${O.stat('قيد الإعداد', plan.filter(p => p.status === 'قيد الإعداد').length)}
        ${O.stat('أفكار', plan.filter(p => p.status === 'فكرة').length)}
      </div>
      ${O.card('الخطّة الإعلامية', plan.length ? table(plan) : '<p class="muted">لا منشورات مبرمجة. صُغ إعلانًا من بطاقة أيّ نشاط أو من «هذه سبيلي» بزرّ «إلى الإعلام»، أو أضف منشورًا.</p>', { ic: 'calendar' })}
      ${O.card('الأرشيف الإعلامي', done.length ? table(done) : '<p class="muted">لم يُسجَّل منشور بعد.</p>', { ic: 'book', actions: done.length ? '<button class="btn-2 btn-s" data-tsum>نسخ الحصيلة</button>' : '' })}`;
    O.bindClubPicker(view);
    const find = (id) => mine.find(p => p.id === id);
    $$('[data-tcopy]', view).forEach(b => b.onclick = () => O.copyText(withTags(find(b.dataset.tcopy), cfg)));
    $$('[data-tno]', view).forEach(b => b.onclick = () => { const p = find(b.dataset.tno); toast(blockOf(p, actOf(p)), 'err'); });
    $$('[data-tedit]', view).forEach(b => b.onclick = () => postModal(find(b.dataset.tedit), cid, clubActs, cfg, media, acts));
    const nb = $('[data-tnew]', view); if (nb) nb.onclick = () => postModal({}, cid, clubActs, cfg, media);
    const sm = $('[data-tsum]', view);
    if (sm) sm.onclick = () => O.copyText([`الحصيلة الإعلامية · ${M.clubName(cid)} · ${M.monthName(mo)}`, ...done.filter(p => String(p.date).startsWith(mo)).map((p, i) => `${i + 1}. ${p.title} (${p.kind}، ${M.dt(p.date)})`)].join('\n'));
    const cf = $('[data-tcfg]', view);
    if (cf) cf.onclick = () => modal({ title: 'قناة تلغرام', body: `${field('رابط القناة أو اسمها', 'tg', { value: cfg.tg || '', placeholder: 'https://t.me/… أو @اسم_القناة' })}
      ${field('وسوم تُضاف إلى كلّ منشور', 'tags', { value: cfg.tags || '', placeholder: '#نادي_… #مرتقى' })}
      <p class="muted" style="font-size:var(--t1);margin:0">القناة خاصّة؛ يكفي رابط الدعوة أو الاسم. لا يحفظ مُرتقى أيّ مفتاح لحساب تلغرام، والنشر يتمّ من تطبيق تلغرام نفسه.</p>`,
      actions: [{ label: 'حفظ', run: async (b) => { const v = vals(b), tg = O.S(v.tg, 200);
        if (tg && tg !== cfg.tg) { if (/[\/.]/.test(tg)) v.tg = M.fixUrl(tg, null, 'رابط القناة'); else if (!/^@?[A-Za-z]\w{3,}$/.test(tg)) throw new Error('اسم القناة غير صحيح. اكتبه بالحروف اللاتينيّة مثل @murtaqa_club، أو انسخ رابط الدعوة.'); }
        const now = { ...(await M.oneOf('office_cfg', cid) || {}) };   // أحدث نسخة، فلا يضيع جدول مداومة ضُبط من جهاز آخر
        await M.docOf('office_cfg', cid).set(M.clean({ ...now, id: undefined, tg: O.S(v.tg, 200), tags: O.S(v.tags, 200) })); toast('حُفظ'); M.render(); } }] });
  });
})();

/* ===================== المداومة ===================== */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, today, icon, toast, modal, field, area, select, vals, nz } = M;
  const CHECKS = [['clean', 'النظام والنظافة والترتيب'], ['rooms', 'جاهزية القاعات والوسائل'], ['props', 'المحافظة على الممتلكات والوثائق']];
  const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

  /* مداومة لم يغلقها صاحبها ومضى يومها. وما امتدّ بعد منتصف الليل فليس منها حتى الخامسة صباحًا */
  O.dutyStale = (l) => l.status === 'مفتوح' && l.date < today() && !(l.date === M.daysAgo(1) && O.nowHM() < '05:00');

  /* المداومة الإداريّة: من كلّفه رئيس النادي أو مسؤول الإدارة يستلم في المقرّ كشوف الحضور والتقارير.
     يُكتب العدد وحده بلا أسماء، ولا يفتح التكليف صفحات الأفواج والمتربّين. ومن لم يُكلَّف لا يرى شيئًا من هذا */
  const deskUnits = async (cid, date) => {
    const [gs, cs, ns] = await Promise.all(['groups', 'circles', 'centers'].map(c => M.rowsOf(c).catch(() => []))), wd = new Date(date + 'T12:00:00').getDay(), on = (d) => M.daysIn(d).includes(wd), my = (x) => x.club_id === cid;
    return [...gs.filter(g => my(g) && !M.groupOff(g)).map(g => ({ k: 'g_' + g.id, t: g.name, s: 'فوج تربويّ', h: M.meetTime(g, date), now: M.meetsOn(g, date) })),
      ...cs.filter(c => my(c) && c.status !== 'متوقّفة').map(c => ({ k: 'c_' + c.id, t: c.name, s: 'حلقة قرآنيّة', h: M.circleTime(c, date), now: on(c.day) })),
      ...ns.filter(c => my(c) && c.start <= date && (!c.end || c.end >= date)).map(c => ({ k: 'n_' + c.id, t: 'مركز النور: ' + (c.season || ''), s: 'مركز', h: '', now: !['rest', null, undefined].includes(M.nour.kindOf(c, date)) }))]
      .sort((a, b) => String(a.h || '99').localeCompare(String(b.h || '99')) || a.t.localeCompare(b.t, 'ar'));
  };
  const gotTxt = (g) => [g.att ? 'الحضور' + (g.n != null ? ` ${g.n}${g.of ? ' من ' + g.of : ''}` : '') : '', g.rep ? 'التقرير' : ''].filter(Boolean).join('، ');
  const deskRow = (u, g = {}, dis = '') => `<li data-u="${esc(u.k)}" data-t="${esc(u.t)}"><div><b>${esc(u.t)}</b><small>${esc([u.s, u.h].filter(Boolean).join(' · '))}</small></div>
    <div class="chips"><label class="chip"><input type="checkbox" data-att ${g.att ? 'checked' : ''} ${dis}>كشف الحضور</label><label class="chip"><input type="checkbox" data-rep ${g.rep ? 'checked' : ''} ${dis}>التقرير</label></div>
    <div class="dk-n" ${g.att ? '' : 'hidden'}><label>حضر <input type="number" inputmode="numeric" min="0" max="999" data-n value="${g.n ?? ''}" ${dis}></label><label>من <input type="number" inputmode="numeric" min="0" max="999" data-of value="${g.of ?? ''}" ${dis}></label></div></li>`;
  const deskHtml = (l, units, can) => {
    const g = l.got || {}, has = (u) => u.now || g[u.k], rest = units.filter(u => !has(u)), gone = Object.entries(g).filter(([k]) => !units.some(u => u.k === k)).map(([k, x]) => ({ k, t: x.t, s: '', h: '' })), dis = can ? '' : 'disabled';
    return `<h3 class="a-h3">الحضور والتقارير المستلمة</h3><p class="muted" style="margin:0">أشّر على ما وصلك، واكتب العدد دون أسماء.</p>
      <ul class="nr-list dk" id="desk">${[...units.filter(has), ...gone].map(u => deskRow(u, g[u.k], dis)).join('')}</ul>
      ${units.some(has) ? '' : '<p class="muted" style="margin:.4rem 0">لا لقاء مبرمج اليوم.</p>'}
      ${can && rest.length ? `<div class="field"><label for="dk-add">وصلني من غيرهم</label><select id="dk-add"><option value="">اختر</option>${rest.map(u => `<option value="${esc(u.k)}">${esc(u.t)} (${esc(u.s)})</option>`).join('')}</select></div>` : ''}`; };

  M.route('duty', async (view) => {
    const cid = O.curClub();
    if (!cid || !O.canDutyRead(cid)) { view.innerHTML = O.head('المداومة', '') + `<div class="card">${cid ? O.empty('المداومة خارج نطاقك', '') : O.empty('لا نادي بعد', 'المداومة لمقرّ كلّ نادٍ.', 'club')}</div>`; return; }
    const [logs0, cfg0, off] = await Promise.all([M.rowsOf('duty_log'), M.oneOf('office_cfg', cid), O.officeOf(cid)]);
    const cfg = cfg0 || {}, can = O.canDutyWrite(cid), sched = O.isHead(cid) || (M.has('secretary') && O.live());
    const logs = logs0.filter(l => l.club_id === cid)
      .sort((a, b) => (String(b.date) + (b.open || '')).localeCompare(String(a.date) + (a.open || '')));
    const mayEdit = (l) => can && (l.by_id === O.myId() || O.isHead(cid) || M.has('secretary')), maySee = (l) => l.by_id === O.myId() || O.isTop() || O.isHead(cid) || M.has('secretary');
    const now = logs.find(l => l.status === 'مفتوح' && !O.dutyStale(l)), stale = logs.filter(O.dutyStale);
    const open = now || stale.find(mayEdit), closed = logs.filter(l => l.status === 'مُغلق');
    const span = (l) => `${nz(l.open)} ← ${l.unclosed ? '؟' : nz(l.close)}${!l.unclosed && l.close_date && l.close_date !== l.date ? ` (${O.dt(l.close_date)})` : ''}`;
    let keep = null;
    const desk = cfg.desk || [], units = open && (desk.includes(open.by_id) || open.got) ? await deskUnits(cid, open.date) : null, helpers = [...off.duty, ...off.secretary].filter((p, i, l) => p.id && l.findIndex(x => x.id === p.id) === i);
    const last = logs.find(l => l.status === 'مُغلق');
    const slots = cfg.duty || [];
    view.innerHTML = O.head('المداومة', 'فتح المقرّ واستقباله، والسجلّ، وتسليم المستجدّات إلى المداوم الموالي',
      `${can && !now ? `<button data-dopen>${icon('key')} فتح المقرّ</button>` : ''}${sched ? '<button class="btn-2" data-dsched>جدول المداومة</button>' : ''}${sched && helpers.length ? '<button class="btn-2" data-desk>من يستلم الحضور؟</button>' : ''}`) + O.clubPicker() + `
      ${stale.filter(l => l !== open).map(l => `<div class="msg info">بقيت مداومة ${esc(l.by)} (${esc(O.dLong(l.date))}) مفتوحة ولم يغلقها.${can && !now ? ' وتُغلق حين تضغط «فتح المقرّ».' : ''}</div>`).join('')}
      ${last?.handover && !open ? `<div class="msg info"><b>من المداوم السابق (${esc(last.by)}، ${esc(O.dt(last.date))}):</b> ${esc(last.handover)}</div>` : ''}
      ${open ? dutyCard(open, mayEdit(open), last, units) : ''}
      ${O.card('جدول المداومة', slots.length ? `<ul class="d-days">${[...slots].sort((x, y) => DAYS.indexOf(M.fixDay(x.day)) - DAYS.indexOf(M.fixDay(y.day)) || String(x.from || '').localeCompare(String(y.from || ''))).map(s => `<li><b>${esc(s.day)}</b><span>${esc(nz(s.from))} – ${esc(nz(s.to))}</span><span>${esc(nz(s.who, 'لم يُعيَّن مداوم'))}</span></li>`).join('')}</ul>`
        : `<p class="muted">لم يُضبط جدول المداومة. ${off.duty.length ? 'المداومون: ' + esc(off.duty.map(x => x.name).join('، ')) : 'لا مداوم مسنَد بعد؛ تُسنَد صفة «المداوم» من «الصلاحيات».'}</p>`, { ic: 'calendar' })}
      ${O.card('سجلّ المداومة', closed.length ? `<div class="tw"><table class="stack st1 d-log"><thead><tr><th>اليوم</th><th>المداوم</th><th>الوقت</th><th>الزوّار</th><th>أعطال واحتياجات</th><th>التسليم</th><th></th></tr></thead><tbody>
          ${closed.slice(0, 60).map(l => `<tr><td>${esc(O.dLong(l.date))}</td><td>${esc(l.by)}</td><td>${esc(span(l))}${l.unclosed ? ' <span class="tag warn">لم يُغلقها صاحبها</span>' : ''}</td>
            <td>${(l.visitors || []).length || '—'}</td><td>${esc(nz([l.faults, l.needs].filter(Boolean).join(' · '), '—'))}</td><td class="muted">${esc(nz(l.handover, '—'))}</td><td>${maySee(l) ? `<button class="btn-link" data-dsee="${esc(l.id)}">تفاصيل</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">لا مداومات مسجّلة بعد.</p>', { ic: 'clip' })}`;
    O.bindClubPicker(view);
    const kb = $('[data-desk]', view);
    if (kb) kb.onclick = () => modal({ title: 'من يستلم الحضور والتقارير؟', body: `<p style="margin-top:0">من كلّفته يظهر له في مداومته ما ينتظر استلامه يومها من الأفواج والحلقات ومركز النور. يكتب العدد وحده، ولا يفتح له ذلك بيانات المتربّين.</p><div class="chips">${helpers.map((p, i) => `<label class="chip"><input type="checkbox" name="dk_${i}" ${desk.includes(p.id) ? 'checked' : ''}>${esc(p.name)}</label>`).join('')}</div>`,
      actions: [{ label: 'حفظ', run: async (b) => { const v = vals(b), ids = helpers.filter((p, i) => v['dk_' + i]).map(p => p.id), cur = { ...(await M.oneOf('office_cfg', cid) || {}) }; delete cur.id; await M.docOf('office_cfg', cid).set(M.clean({ ...cur, desk: ids })); toast(ids.length ? 'حُفظ التكليف' : 'لا أحد مكلّف بالاستلام الآن'); M.render(); } }] });
    const ob = $('[data-dopen]', view);
    $$('[data-dsee]', view).forEach(b => b.onclick = () => {
      const l = logs.find(x => x.id === b.dataset.dsee), p = (t, v) => `<h3 class="a-h3">${t}</h3><p style="margin-top:0;white-space:pre-wrap">${esc(nz(v, '—'))}</p>`;
      modal({ title: `مداومة ${l.by} · ${O.dLong(l.date)}`, body: `<p style="margin-top:0">${esc(span(l))} · ${l.unclosed ? `لم يُغلقها صاحبها، فلا وقت إغلاق ولا تأكيد للسلامة${l.closed_by ? '. أُغلقت حين فتح المقرّ ' + esc(l.closed_by) : ''}` : l.closed_safe ? 'أُكّدت سلامة المقرّ عند الإغلاق' : 'لم يُسجَّل تأكيد السلامة'}</p>
        <h3 class="a-h3">تفقّد المقرّ</h3><ul style="margin-top:0">${CHECKS.map(([k, t]) => `<li>${esc(t)}: ${l.checks?.[k] ? 'حسن' : '<b>لم يُؤشَّر</b>'}</li>`).join('')}</ul>
        <h3 class="a-h3">الأعضاء والزوّار</h3>${(l.visitors || []).length ? `<ul style="margin-top:0">${l.visitors.map(v => `<li>${esc([v.n, v.p, v.t].filter(Boolean).join(' · '))}</li>`).join('')}</ul>` : '<p style="margin-top:0">—</p>'}
        ${l.got ? `<h3 class="a-h3">الحضور والتقارير المستلمة</h3><ul style="margin-top:0">${Object.values(l.got).map(g => `<li>${esc(g.t)}: ${esc(gotTxt(g))}</li>`).join('') || '<li>لا شيء</li>'}</ul>${l.miss?.length ? `<p class="muted" style="margin-top:0">لم يصل شيء من: ${esc(l.miss.join('، '))}</p>` : ''}` : ''}
        ${p('الاتّصالات والمراسلات', l.calls)}${p('الملاحظات والاحتياجات', l.needs)}${p('الأعطال والحالات الطارئة' + (l.reported ? ` <span class="tag gold">أُبلغ ${esc(l.reported)}</span>` : l.faults ? ' <span class="tag warn">لم يُبلَّغ بها أحد</span>' : ''), l.faults)}${p('التسليم إلى المداوم الموالي', l.handover)}` });
    });
    if (ob) ob.onclick = async () => {
      if (keep?.count() && !(await keep.save())) return;
      // قراءة جديدة: قد يكون زميلٌ فتح المقرّ أو أغلقه بعد فتح هذه الصفحة
      const cur = (await M.rowsOf('duty_log')).filter(l => l.club_id === cid && l.status === 'مفتوح'), busy = cur.find(l => !O.dutyStale(l));
      if (busy) { toast(`المقرّ مفتوح في مداومة ${busy.by}`, 'err'); return M.render(); }
      if (cur.length && !(await M.confirmBox(`بقيت مداومة ${cur[0].by} (${O.dLong(cur[0].date)}) مفتوحة. تُغلق الآن ويُكتب في السجلّ أنّ صاحبها لم يغلقها، ثمّ تبدأ مداومتك.`, { title: 'مداومة لم تُغلق', yes: 'أغلقها وابدأ مداومتي' }))) return;
      for (const l of cur) { const n = { ...l, status: 'مُغلق', unclosed: 1, closed_by: O.me(), close_date: today() }; delete n.id; await M.docOf('duty_log', l.id).set(M.clean(n)); }
      await M.docOf('duty_log', M.uid()).set(M.clean({ club_id: cid, date: today(), open: O.nowHM(), status: 'مفتوح', by: O.me(), by_id: O.myId(), checks: {}, visitors: [] }));
      toast('فُتح المقرّ وبدأت المداومة'); M.render();
    };
    const sb = $('[data-dsched]', view);
    if (sb) sb.onclick = () => {
      // الفترة الواحدة لها توقيت واحد وأيّام عدّة؛ والمداوم واحد فيها، أو لكلّ يوم مداومه باسم يومه
      const ppl = O.peopleOf(off).map(p => p.name), whoSel = (label, name, v) => select(label, name, [{ v: '', t: '—' }, ...ppl.map(p => ({ v: p, t: p })), ...(v && !ppl.includes(v) ? [{ v, t: v }] : [])], v || '');
      const whoHtml = (s, i) => s.days.length < 2 ? whoSel('المداوم', 'sw_' + i, s.who[s.days[0]] || s.who.x)
        : M.seg('من يداوم في هذه الأيّام؟', [['one', 'مداوم واحد'], ['each', 'لكلّ يوم مداومه']], s.each ? 'each' : 'one') + (s.each ? `<div class="dtm">${s.days.map(d => whoSel(M.WEEK[d], `sw_${i}_${d}`, s.who[d])).join('')}</div>` : whoSel('المداوم', 'sw_' + i, s.who[s.days[0]] || s.who.x));
      const rowsHtml = (xs) => xs.map((s, i) => `<div class="d-slot" data-ds="${i}">${M.daysField('الأيّام', 'sd_' + i, s.days.map(d => M.WEEK[d]).join(' و'))}
        <div class="d-hm">${field('من', 'sf_' + i, { type: 'time', value: s.from || '' })}${field('إلى', 'st_' + i, { type: 'time', value: s.to || '' })}</div><div data-dw>${whoHtml(s, i)}</div>
        <button type="button" class="btn-link bad d-del" data-dsdel="${i}" aria-label="حذف الفترة ${i + 1}">حذف الفترة</button></div>`).join('') || '<p class="muted">لا فترات. أضف فترة، أو احفظ ليبقى الجدول فارغًا.</p>';
      const blank = (p) => ({ days: [], from: p?.from, to: p?.to, who: {} });
      let xs = [];
      for (const s of slots) { const d = M.dayIdx(s.day); let g = xs.find(x => x.from === s.from && x.to === s.to && !x.days.includes(d)); if (!g) xs.push(g = { ...blank(), from: s.from, to: s.to }); if (d >= 0) g.days.push(d); g.who[d] = s.who; }
      for (const g of xs) { g.days = M.daysIn(g.days.map(d => M.WEEK[d]).join(' و')); g.each = new Set(g.days.map(d => g.who[d] || '')).size > 1; }
      if (!xs.length) xs = [blank()];
      modal({ title: 'جدول المداومة', wide: true, body: `<div id="dslots">${rowsHtml(xs)}</div><button type="button" class="btn-2 btn-s" data-dsadd>${icon('plus')} فترة</button>`,
        onOpen: (b) => { const box = $('#dslots', b), draw = () => { box.innerHTML = rowsHtml(xs); }, part = (i) => { $(`[data-ds="${i}"] [data-dw]`, b).innerHTML = whoHtml(xs[i], i); };
          box.addEventListener('input', (e) => { const m = /^sd_(\d+)$/.exec(e.target.name || ''); if (m) { xs = state(b); part(+m[1]); } });
          box.addEventListener('click', (e) => { const x = e.target.closest('[data-dsdel],[data-dw] [data-sv]'); if (!x) return; xs = state(b);
            if (x.dataset.dsdel) { xs.splice(+x.dataset.dsdel, 1); return draw(); }
            const i = +x.closest('[data-ds]').dataset.ds; xs[i].each = x.dataset.sv === 'each'; part(i); });
          $('[data-dsadd]', b).onclick = () => { xs = state(b); xs.push(blank()); draw(); }; },
        actions: [{ label: 'حفظ', run: async (b) => { const duty = read(b).filter(s => s.who || s.from || s.to), end = (s) => s.to === '00:00' ? '24:00' : s.to;
          for (const s of duty) { const t = `${s.day || 'الفترة'}${s.who ? '، ' + s.who : ''}`;
            if (!s.from || !s.to) throw new Error(`${t}: اكتب بداية الفترة ونهايتها.`);
            if (end(s) <= s.from) throw new Error(`${t}: نهاية الفترة (${s.to}) قبل بدايتها (${s.from}).`);
            if (!s.day) throw new Error('اختر أيّام الفترة.');
            if (s.who && duty.some(x => x !== s && x.who === s.who && x.day === s.day && x.from < end(s) && s.from < end(x))) throw new Error(`${t}: له فترتان متداخلتان في اليوم نفسه.`); }
          const cur = { ...(await M.oneOf('office_cfg', cid) || {}) }; delete cur.id; await M.docOf('office_cfg', cid).set(M.clean({ ...cur, duty })); toast('حُفظ الجدول'); M.render(); } }] });
      function state(b) { return xs.map((s, i) => { const days = M.daysIn($(`[name=sd_${i}]`, b).value), who = { ...s.who }, one = $(`[name=sw_${i}]`, b);
        if (one) { who.x = one.value; for (const d of days) who[d] = one.value; } else for (const d of s.days) { const x = $(`[name=sw_${i}_${d}]`, b); if (x) who[d] = x.value; }
        return { days, who, each: s.each && days.length > 1, from: $(`[name=sf_${i}]`, b).value, to: $(`[name=st_${i}]`, b).value }; }); }
      function read(b) { xs = state(b); return xs.flatMap(s => (s.days.length ? s.days : [null]).map(d => M.clean({ day: d == null ? null : M.WEEK[d], from: O.T(s.from), to: O.T(s.to), who: O.S(d == null ? s.who.x : s.who[d], 120) })))
        .sort((p, q) => DAYS.indexOf(p.day) - DAYS.indexOf(q.day) || String(p.from).localeCompare(String(q.from))); }
    };
    if (open) keep = bindDuty(view, open, cid, off, units);
  });

  function dutyCard(l, can, last, units) {
    const dis = can ? '' : 'disabled';
    return `<div class="card d-open" id="dcard"><header><h2>${icon('key')}${O.dutyStale(l) ? 'مداومة لم تُغلق' : 'المداومة الجارية'} · ${esc(l.by)}</h2><div class="sp"><span class="tag ${O.dutyStale(l) ? 'bad' : 'ok'}">مفتوح منذ ${l.date !== today() ? esc(O.dLong(l.date)) + ' ' : ''}${esc(O.dt(l.open))}</span>${can ? '<span class="tag ok" id="m-state">حُفظ</span>' : ''}</div></header>
      ${last?.handover ? `<div class="msg info" style="margin-top:0"><b>مستجدّات من المداوم السابق (${esc(last.by)}):</b> ${esc(last.handover)}</div>` : ''}
      <div class="chips" style="margin-bottom:.6rem">${CHECKS.map(([k, t]) => `<label class="chip ${l.checks?.[k] ? 'on' : ''}"><input type="checkbox" name="ck_${k}" ${l.checks?.[k] ? 'checked' : ''} ${dis} style="width:auto;margin-inline-end:.3rem">${esc(t)}</label>`).join('')}</div>
      ${units ? deskHtml(l, units, can) : ''}
      <h3 class="a-h3">الأعضاء والزوّار</h3>
      <div class="tw"><table class="stack st1"><thead><tr><th>الاسم</th><th>الغرض</th><th>الوقت</th></tr></thead><tbody>
        ${(l.visitors || []).map(v => `<tr><td>${esc(v.n)}</td><td>${esc(nz(v.p))}</td><td>${esc(nz(v.t))}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">لا أحد بعد.</td></tr>'}</tbody></table></div>
      ${can ? `<div class="row" style="align-items:end"><div class="field"><label for="f_vn">زائر</label><input id="f_vn" placeholder="الاسم"></div><div class="field"><label for="f_vp">الغرض</label><input id="f_vp" placeholder="اختياري"></div><div class="field"><button type="button" class="btn-2" data-vadd>تسجيل</button></div></div>` : ''}
      <div class="row">
        <div class="field"><label for="f_calls">الاتّصالات والمراسلات</label><textarea id="f_calls" name="calls" ${dis}>${esc(l.calls || '')}</textarea></div>
        <div class="field"><label for="f_needs">الملاحظات والاحتياجات</label><textarea id="f_needs" name="needs" ${dis}>${esc(l.needs || '')}</textarea></div>
      </div>
      <div class="field"><label for="f_faults">الأعطال والحالات الطارئة</label><textarea id="f_faults" name="faults" ${dis} placeholder="عطل، نقص، حالة تستدعي المسؤول…">${esc(l.faults || '')}</textarea></div>
      ${can ? `<button type="button" class="btn-link" data-dreport>${icon('bell')} إبلاغ المسؤول بالعطل</button>` : ''}${l.reported ? ` <span class="tag gold">أُبلغ ${esc(l.reported)}</span>` : ''}
      <div class="field"><label for="f_handover">تسليم المستجدّات إلى المداوم الموالي</label><textarea id="f_handover" name="handover" ${dis}>${esc(l.handover || '')}</textarea></div>
      ${can ? `<label class="chip"><input type="checkbox" name="safe" style="width:auto;margin-inline-end:.3rem">تأكّدتُ من سلامة المقرّ (الأبواب، الكهرباء، الماء)</label>
        <div class="m-actions"><button class="btn-2" data-dsave>حفظ</button><button data-dclose>${icon('lock')} إغلاق المقرّ</button></div>` : ''}</div>`;
  }
  function bindDuty(view, l, cid, off, units) {
    const c = $('#dcard', view); if (!c || !$('[data-dsave]', c)) return;
    const box = $('#desk', c), num = (x) => x.value === '' ? undefined : Math.min(999, Math.max(0, Math.round(+x.value) || 0));
    const readDesk = () => {
      if (!box) return {};
      const got = {}, miss = [];
      $$('[data-u]', box).forEach(li => {
        const att = $('[data-att]', li).checked, rep = $('[data-rep]', li).checked, t = li.dataset.t;
        if (!att && !rep) { miss.push(t); return; }
        const n = att ? num($('[data-n]', li)) : undefined, of = att ? num($('[data-of]', li)) : undefined;
        if (n != null && of != null && n > of) throw new Error(`${t}: الحاضرون (${n}) أكثر من العدد كلّه (${of}).`);
        got[li.dataset.u] = M.clean({ t, att: att ? 1 : undefined, rep: rep ? 1 : undefined, n, of });
      });
      return { got, miss };
    };
    if (box) c.addEventListener('change', (e) => {
      const li = e.target.closest('[data-u]');
      if (li && e.target.matches('[data-att]')) { $('.dk-n', li).hidden = !e.target.checked; if (e.target.checked) $('[data-n]', li).focus(); }
      if (e.target.id === 'dk-add' && e.target.value) { box.insertAdjacentHTML('beforeend', deskRow(units.find(x => x.k === e.target.value))); e.target.selectedOptions[0].hidden = true; e.target.selectedOptions[0].disabled = true; e.target.value = ''; }
    });
    const read = () => { const v = vals(c); return { ...readDesk(), checks: Object.fromEntries(CHECKS.map(([k]) => [k, v['ck_' + k] ? 1 : 0])), calls: O.S(v.calls, 2000), needs: O.S(v.needs, 2000), faults: O.S(v.faults, 2000), handover: O.S(v.handover, 2000), safe: !!v.safe }; };
    const err = (t) => { toast(t, 'err'); return false; };
    // يُكتب فوق أحدث نسخة، ولا تُفتح مداومة أغلقها غيرك
    const put = async (patch = {}) => {
      const cur = await M.oneOf('duty_log', l.id);
      if (!cur || cur.status !== 'مفتوح') throw new Error('أُغلقت هذه المداومة من جهاز آخر');
      const { safe, ...r } = read(), n = { ...cur, ...r, ...patch }, name = O.S($('#f_vn', c).value, 120);
      if (name) n.visitors = [...(cur.visitors || []), M.clean({ n: name, p: O.S($('#f_vp', c).value, 200), t: O.nowHM() })];
      delete n.id; await M.docOf('duty_log', l.id).set(M.clean(n)); l = { ...n, id: l.id };
      if (name) { $('#f_vn', c).value = $('#f_vp', c).value = ''; paintVisitors(); }
    };
    const paintVisitors = () => { $('table tbody', c).innerHTML = l.visitors.map(v => `<tr><td>${esc(v.n)}</td><td>${esc(nz(v.p))}</td><td>${esc(nz(v.t))}</td></tr>`).join(''); };
    const save = async () => {
      if (!$('#f_vn', c).value.trim() && $('#f_vp', c).value.trim()) return err('اكتب اسم الزائر');
      const seen = keep.count();
      try { await put(); keep.clean(seen); return true; } catch (e) { return err(e.message); }
    };
    const keep = M.hold({ save, back: 'office', paint: O.paintState });
    ['input', 'change'].forEach(ev => c.addEventListener(ev, (e) => { if (e.target.name !== 'safe') keep.touch(); }));
    $('[data-dsave]', c).onclick = async () => { if (await save()) toast('حُفظ'); };
    $('[data-vadd]', c).onclick = async () => { if (!$('#f_vn', c).value.trim()) return err('اكتب الاسم'); if (await save()) toast('سُجّل الزائر'); };

    /* العطل مهمّة واحدة عند المسؤول: إن عُدّل نصّه حُدّثت المهمّة نفسها، ولا تُنشأ ثانية إلا إن كانت الأولى قد أُنجزت */
    const told = () => l.reported && (l.reported_text || l.faults) === read().faults;
    const refresh = async () => {
      const t = l.report_task && await M.oneOf('tasks', l.report_task); if (!t || t.status !== M.TASK_OPEN) return false;
      const f = read().faults, n = { ...t, title: 'عطل في المقرّ: ' + f.slice(0, 200), note: f }; delete n.id;
      await M.docOf('tasks', t.id).set(M.clean(n)); await put({ reported_text: f }); return true;
    };
    const ppl = [...off.club_manager.map(p => ({ ...p, post: p.dep ? M.ROLES.club_deputy : 'رئيس النادي' })), ...off.secretary.map(p => ({ ...p, post: 'مسؤول الإدارة' }))];
    const whom = () => `<p style="margin-top:0">${esc(read().faults)}</p>${select('إلى', 'to', ppl.length ? ppl.map(p => ({ v: p.id + '|' + p.name, t: `${p.name} (${p.post})` })) : [{ v: '|رئيس النادي', t: 'رئيس النادي' }], '')}`;
    const tell = async (b) => {
      const f = read().faults, [aid, an] = String(vals(b).to || '|').split('|'), who = an || 'رئيس النادي';
      await put();
      const report_task = await O.addTask({ club_id: cid, title: 'عطل في المقرّ: ' + f.slice(0, 200), note: f, assignee_id: aid || null, assignee_name: who, due: M.daysAgo(-3), reason: 'من مداومة ' + M.dt(l.date, 1) + ' · ' + l.by, source: 'duty' });
      await put({ reported: who, reported_text: f, report_task });
    };
    $('[data-dreport]', c).onclick = async (e) => {
      if (!read().faults) return err('اكتب العطل أوّلًا');
      if (told()) return toast(`أُبلغ به ${l.reported} من قبل`);
      const btn = e.currentTarget; btn.disabled = true;
      try {
        if (await refresh()) { keep.clean(); toast(`حُدّث البلاغ عند ${l.reported}`); return M.render(); }
        modal({ title: 'إبلاغ المسؤول', body: whom(), actions: [{ label: 'إبلاغ', run: async (b) => { await tell(b); keep.clean(); toast('أُبلغ المسؤول، وصار العطل مهمّة عنده'); M.render(); } }] });
      } catch (x) { err(x.message); } finally { btn.disabled = false; }
    };
    const shut = async () => { await put({ status: 'مُغلق', close: O.nowHM(), close_date: today(), closed_safe: 1 }); keep.clean(); toast('أُغلق المقرّ وسُجّلت المداومة'); M.render(); };
    $('[data-dclose]', c).onclick = async (e) => {
      let r; try { r = read(); } catch (x) { return err(x.message); } if (!r.safe) return err('أكّد سلامة المقرّ قبل الإغلاق');
      if (!$('#f_vn', c).value.trim() && $('#f_vp', c).value.trim()) return err('اكتب اسم الزائر');
      const btn = e.currentTarget; btn.disabled = true;
      try {
        if (!r.faults || told() || await refresh()) return await shut();
        modal({ title: 'عطل لم يُبلَّغ به أحد', body: whom(), actions: [{ label: 'إبلاغ وإغلاق المقرّ', run: async (b) => { await tell(b); await shut(); } }, { label: 'إغلاق دون إبلاغ', cls: 'btn-2', run: shut }] });
      } catch (x) { err(x.message); } finally { btn.disabled = false; }
    };
    return { count: keep.count, save };
  }
})();

/* ===================== تقييم النادي: مؤشّرات المجالات الخمسة من الدليل، كلّ ثلاثة أشهر ===================== */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, today, icon, toast, modal, vals, nz } = M;
  const st = () => M.state;
  // سلّم التقدير: أربع درجات، تُحوَّل إلى نسبة للمقارنة
  const SCALE = [['ممتاز', 4], ['جيّد', 3], ['مقبول', 2], ['يحتاج معالجة', 1]];
  const sv = (r) => (SCALE.find(x => x[0] === r) || [])[1] || 0;
  const DOMAINS = [
    ['edu', 'المجال التربوي', 'انتظام الأفواج، جودة الحصص، تطوّر المتربّين واستمرارهم'],
    ['mentors', 'مجال المربّين', 'الالتزام، والكفاءة، والتكوين، والقدرة على معالجة المشكلات'],
    ['org', 'المجال التنظيمي', 'تنفيذ الخطط، وانتظام الاجتماعات، وإنجاز المهامّ في آجالها'],
    ['act', 'مجال الأنشطة وهذه سبيلي', 'جودة البرامج، والمشاركة، واتّساع دائرة التأثير'],
    ['admin', 'المجال الإداري', 'دقّة الوثائق، ووضوح التقارير، وحسن إدارة الموارد']];
  const IMPACT = [['iman', 'الإيمان'], ['samt', 'السمت'], ['know', 'المعرفة'], ['skills', 'المهارات'], ['give', 'الاستعداد للعطاء']];
  const ES = { DRAFT: 'مسوّدة', UP: 'عند المتابع المركزي', RET: 'مُعاد', OK: 'معتمد' };
  const esCls = { 'مسوّدة': 'mut', 'عند المتابع المركزي': 'gold', 'مُعاد': 'bad', 'معتمد': 'ok' };
  const QN = ['الأول', 'الثاني', 'الثالث', 'الرابع'];
  const qOf = (d = today()) => `${d.slice(0, 4)}-Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1}`;
  const qRange = (q) => { const y = +q.slice(0, 4), n = +q.slice(-1), m0 = (n - 1) * 3 + 1, m1 = m0 + 2;
    const last = new Date(y, m1, 0).getDate();
    return [`${y}-${String(m0).padStart(2, '0')}-01`, `${y}-${String(m1).padStart(2, '0')}-${String(last).padStart(2, '0')}`]; };
  const qName = (q) => { const [a, b] = qRange(q); return `الثلاثي ${QN[+q.slice(-1) - 1]} ${q.slice(0, 4)} (${M.monthName(a.slice(0, 7)).split(' ')[0]} – ${M.monthName(b.slice(0, 7)).split(' ')[0]})`; };
  const qPrev = (q) => { let y = +q.slice(0, 4), n = +q.slice(-1) - 1; if (!n) { n = 4; y--; } return `${y}-Q${n}`; };
  const rid = (cid, q) => `${cid}_${q}`;
  const pc = (a, b) => b ? Math.round(a / b * 100) : null;
  const pcTxt = (v) => v == null ? '—' : `${v}٪`;
  const scoreOf = (ratings) => { const xs = DOMAINS.map(([k]) => sv(ratings?.[k])).filter(Boolean); return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length / 4 * 100) : null; };

  // المؤشّرات تُحسب ممّا سُجّل في مُرتقى خلال الفترة
  async function figures(cid, q) {
    const [from, to0] = qRange(q), to = to0 < today() ? to0 : today();
    const inR = (d) => d && d >= from && d <= to0;
    const groups = st().groups.filter(g => g.club_id === cid && g.status !== 'متوقف'), gids = new Set(groups.map(g => g.id));
    const [sessions, members, visits, acc, meetings, tasks, weekly, acts, missions, reps, duty, pledges, trainees, skips] = await Promise.all(
      ['sessions', 'members', 'visits', 'access', 'meetings', 'tasks', 'weekly', 'activities', 'missions', 'office_reports', 'duty_log', 'pledges', 'trainees', 'skips'].map(c => M.rowsOf(c).catch(() => [])));
    const ss = sessions.filter(s => gids.has(s.group_id) && inR(s.date));
    let marks = 0, pres = 0, exc = 0;
    for (const s of ss) { const v = Object.values(s.rows || {}); marks += v.length; pres += v.filter(r => ['حاضر', 'متأخر'].includes(r.state)).length; exc += v.filter(r => r.state === 'غائب بعذر').length; }
    // الانتظام من أوّل حصّة لكلّ فوج، بلا العطل ولا ما عُرف سببه؛ وما لم يبدأ يُذكر وحده فلا يختفي
    const reg = groups.map(g => M.regular(g, sessions, skips, from, to)), due = reg.reduce((n, r) => n + (r?.due || 0), 0), kept = reg.reduce((n, r) => n + (r?.held || 0), 0), skipped = reg.reduce((n, r) => n + (r?.skipped || 0), 0), idle = reg.filter(r => !r).length;
    const mem = members.filter(m => gids.has(m.group_id));
    const mentorsAcc = acc.filter(a => a.status !== 'suspended' && M.rolesOf(a).some(r => ['mentor', 'assistant'].includes(r)) && (a.club_id === cid || (a.group_ids || []).some(g => gids.has(g))));
    const vs = visits.filter(v => gids.has(v.group_id) && inR(v.date));
    const vAvg = vs.filter(v => v.total != null).length ? Math.round(vs.reduce((n, v) => n + (+v.total || 0), 0) / vs.filter(v => v.total != null).length) : null;
    const ms = meetings.filter(m => m.club_id === cid && inR(m.date));
    const held = ms.filter(m => m.status !== 'مبرمج');
    const ts = tasks.filter(t => t.kind === 'office' && t.club_id === cid && inR(t.due));
    const tDone = ts.filter(t => t.status === M.TASK_DONE), tLate = ts.filter(t => t.status === M.TASK_OPEN && t.due < today());
    const wk = weekly.filter(w => w.club_id === cid && inR(w.at));
    const as = acts.filter(a => O.actOf(a, cid) && inR(a.start) && a.status !== 'ملغى');
    const done = as.filter(a => ['منفّذ', 'مقيَّم'].includes(a.status)), evald = as.filter(a => a.status === 'مقيَّم');
    const rat = evald.map(a => ({ 'ممتاز': 4, 'جيّد': 3, 'مقبول': 2, 'يحتاج معالجة': 1, 'ضعيف': 1 })[a.eval?.rating]).filter(Boolean);
    const part = done.reduce((n, a) => n + (+a.eval?.actual || (a.participants || []).filter(p => p.state === 'مؤكَّد').length || 0), 0);
    const mis = missions.filter(x => x.club_id === cid);
    const months = [0, 1, 2].map(i => { const d = new Date(from); d.setMonth(d.getMonth() + i); return d.toISOString().slice(0, 7); }).filter(m => m <= today().slice(0, 7));
    const rp = reps.filter(r => r.club_id === cid && months.includes(r.month));
    const off = await O.officeOf(cid), people = O.peopleOf(off);
    const signed = people.filter(p => pledges.some(x => x.id === p.id)).length;
    const dl = duty.filter(x => x.club_id === cid && inR(x.date));
    const tr = trainees.filter(t => t.club_id === cid && t.status !== 'منقطع');
    // وسائر المشاريع: ما للنادي فيه عملٌ وحده، فلا يُعرض صفرٌ لمشروعٍ لم يبدأ أو لا يراه صاحب الصفحة
    const [circles, zs, camps, campers, vis, live] = await Promise.all(['circles', 'circle_sessions', 'centers', 'campers', 'sab_visits', 'living'].map(c => M.rowsOf(c).catch(() => [])));
    const zc = new Set(circles.filter(c => c.club_id === cid).map(c => c.id)), zh = zs.filter(s => zc.has(s.circle_id) && inR(s.date)).length;
    const cz = new Map(camps.filter(c => c.club_id === cid && inR(c.start)).map(c => [c.id, c])), kids = campers.filter(x => cz.has(x.center_id) && x.status !== 'منقطع').length;
    const vd = vis.filter(v => v.club_id === cid && v.state === 'تمّت' && inR(v.date)), lv = live.filter(x => gids.has(x.group_id) && inR(x.date)).length;
    const full = M.seesAll() || M.okClubLead(cid);   // أرقام الحصص والنزول لمن يراها؛ وغيرهم لا تُعرض لهم أصفارًا كاذبة
    return {
      edu: !full ? [['الأفواج العاملة', groups.length], ['الحصص والحضور والمتربّون', 'أرقامها عند رئيس النادي']] : [['الأفواج العاملة', groups.length], ['الحصص المنعقدة', ss.length],
        ['انتظام الحصص', due ? `${pcTxt(pc(kept, due))} (${kept} من ${due})` : '—'], ...(skipped ? [['لم تنعقد لسبب معلوم', skipped]] : []), ...(idle ? [['أفواج لم تبدأ حصصها', idle]] : []),
        ['نسبة الحضور دون المعذورين', pcTxt(pc(pres, marks - exc))], ...(exc ? [['الغياب بعذر', exc]] : []),
        ['المتربّون النشطون', mem.filter(m => (m.status || 'نشط') === 'نشط').length], ['المنقطعون', mem.filter(m => m.status === 'منقطع').length], ...(lv ? [['المعايشات', lv]] : []), ...(zh ? [['جلسات الحلقات القرآنيّة', zh]] : [])],
      mentors: [['المربّون ومساعدوهم', mentorsAcc.length], ...(full ? [['النزول الميداني', vs.length], ['متوسّط تقييم النزول', pcTxt(vAvg)]] : []), ['متكوّنو النادي في الرواحل', tr.length]],
      org: [['الاجتماعات المنعقدة', held.length], ['المحاضر المعتمدة', held.filter(m => m.status === 'معتمد').length],
        ['القرارات المستحقّة', ts.length], ['أُنجز منها', `${tDone.length} (${pcTxt(pc(tDone.length, ts.length))})`], ['متأخّرة', tLate.length], ['أسابيع التخطيط المسجّلة', wk.length]],
      act: [['الأنشطة المبرمجة', as.length], ['نُفّذ', done.length], ['قُيّم', evald.length], ['منها في أوتاد', as.filter(a => a.project === 'awtad').length],
        ['المشاركون', part], ['متوسّط التقدير', rat.length ? pcTxt(Math.round(rat.reduce((a, b) => a + b, 0) / rat.length / 4 * 100)) : '—'], ['ثغور هذه سبيلي المنجزة', mis.filter(x => inR(M.missionDone(x))).length], ...(vd.length ? [['زيارات هذه سبيلي', vd.length], ['من حضروها', vd.reduce((n, v) => n + (+v.n || 0), 0)]] : []),
        ...(cz.size ? [['مراكز النور', cz.size], ['متربّوها', kids]] : [])],
      admin: [['تقارير المسؤولين المرفوعة', rp.filter(r => r.post !== 'general' && r.status !== 'مسوّدة').length], ['التقارير العامّة المعتمدة', `${rp.filter(r => r.post === 'general' && r.status === 'معتمد').length} من ${months.length}`],
        ['أعضاء المكتب', people.length], ['وقّعوا الميثاق', `${signed} من ${people.length}`], ['المداومات', dl.length]]
    };
  }

  const canHead = (cid) => O.isHead(cid);
  const canCentral = () => O.live() && O.isTop();

  M.route('ceval', async (view, arg) => {
    const cid = O.curClub();
    if (!cid) { view.innerHTML = O.head('تقييم النادي', '') + `<div class="card">${O.empty('لا نادي بعد', M.state.admin ? 'هذه الصفحة لمكتب كلّ نادٍ؛ أضف النادي أوّلًا.' : 'تضبط الإدارة ناديك في «الصلاحيات».', 'club')}</div>`; return; }
    const quarters = [qOf()]; for (let i = 0; i < 5; i++) quarters.push(qPrev(quarters[quarters.length - 1]));
    let q = arg && /^\d{4}-Q[1-4]$/.test(arg) ? arg : (sessionStorage.getItem('mq-cq') || qOf());
    if (!quarters.includes(q)) q = qOf();
    const id = rid(cid, q);
    const [e0, fig, prev, off] = await Promise.all([M.oneOf('club_evals', id), figures(cid, q), M.oneOf('club_evals', rid(cid, qPrev(q))), O.officeOf(cid)]);
    const e = e0 || { status: ES.DRAFT, self: {}, notes: {}, impact: {}, history: [] };
    const ed = O.leads(cid, off) && [ES.DRAFT, ES.RET].includes(e.status);
    const central = canCentral() && e.status === ES.UP;
    const fin = e.status === ES.OK ? e.central || {} : null;
    const selfScore = scoreOf(e.self), finScore = fin ? scoreOf(fin.ratings) : null, prevScore = prev?.status === ES.OK ? scoreOf(prev.central?.ratings) : null;
    const ratingSel = (name, v, dis) => `<select name="${name}" ${dis ? 'disabled' : ''}><option value="">—</option>${SCALE.map(([t]) => `<option ${v === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const ta = (name, v, ph = '', on = ed) => on ? `<textarea name="${name}" placeholder="${esc(ph)}">${esc(v || '')}</textarea>` : `<p>${esc(nz(v, '—'))}</p>`;

    const firstDom = ed ? DOMAINS.find(([k]) => !e.self?.[k])?.[0] : DOMAINS[0][0];   // على الهاتف يُفتح أوّل ما بقي
    // الأندية للمتابع المركزي: كلٌّ مع فترته السابقة
    const selfDiff = (x, p) => { const a = x?.status === ES.OK ? scoreOf(x.central?.ratings) : null, b = p?.status === ES.OK ? scoreOf(p.central?.ratings) : null; return a == null || b == null ? '—' : a > b ? `تقدّم ${a - b}` : a < b ? `تراجع ${b - a}` : 'ثبت'; };
    let compare = '';
    if (O.isTop() && st().clubs.length > 1) {
      const all = await Promise.all(st().clubs.map(async c => ({ c, x: await M.oneOf('club_evals', rid(c.id, q)), p: await M.oneOf('club_evals', rid(c.id, qPrev(q))) })));
      compare = O.card('الأندية في هذه الفترة', `<div class="tw"><table class="stack st1 tight"><thead><tr><th>النادي</th><th>الحال</th><th>تقدير الرئيس</th><th>التقدير المعتمد</th><th>عن فترته السابقة</th></tr></thead><tbody>
        ${all.map(({ c, x, p }) => `<tr><td><button class="btn-link" data-ceclub="${esc(c.id)}"><b>${esc(c.name)}</b></button></td><td class="nl"><span class="tag ${esCls[x?.status] || 'mut'}">${esc(x?.status || 'لم يبدأ')}</span></td>
          <td>${pcTxt(x ? scoreOf(x.self) : null)}</td><td>${x?.status === ES.OK ? `<b>${pcTxt(scoreOf(x.central?.ratings))}</b>` : '—'}</td><td>${selfDiff(x, p)}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="margin:.7rem 0 0;font-size:var(--t1)">كلّ نادٍ يُقاس على تقدّمه هو، لا على غيره: ظروف الأندية وأعمارها تختلف.</p>`, { ic: 'chart' });
    }

    view.innerHTML = O.head('تقييم النادي', `${M.clubName(cid)} · ${qName(q)}`,
      `<span class="tag ${esCls[e.status] || 'mut'}">${esc(e.status)}</span><button class="btn-2" data-ceprint>${icon('print')} طباعة</button>`) + O.clubPicker() + `
      <div class="chips" style="margin-bottom:.8rem">${quarters.map(x => O.chip('cq', x, q, esc(qName(x).split(' (')[0]))).join('')}</div>
      <div class="msg info">يُقيَّم النادي كلّ ثلاثة أشهر في المجالات الخمسة من الدليل. الأرقام تُحسب ممّا سُجّل في مُرتقى؛ ويقدّر رئيس النادي كلّ مجال ويعلّل، ثمّ يعتمد المتابع المركزي التقدير. «ولا يكفي قياس عدد الأنشطة أو المشاركين؛ بل ينبغي النظر في أثر العمل».</div>
      ${O.flow([ES.DRAFT, ES.UP, ES.OK], e.status === ES.OK ? 2 : e.status === ES.UP ? 1 : 0,
        e.status === ES.OK ? { done: true, next: (e.plan_tasks ? 'اعتُمد التقييم، وصارت خطّة التحسين مهامّ في «متابعة المتربّين».' : 'اعتُمد التقييم. حوِّل خطّة التحسين إلى مهامّ من أسفل الصفحة.'), mine: !e.plan_tasks && (e.plan || []).length > 0 && canHead(cid) }
        : e.status === ES.UP ? { mine: central, next: 'يراجعه المتابع المركزي فيعتمد التقديرات (وله تعديلها) أو يعيده بملاحظة.' }
        : { mine: ed, next: (e.status === ES.RET ? 'يعدّله رئيس النادي وفق الملاحظة، ثمّ يرفعه.' : 'يقدّر رئيس النادي المجالات الخمسة ويعلّل كلّ تقدير، ويكتب الأثر والخطّة، ثمّ يرفعه إلى المتابع المركزي.') })}
      ${e.status === ES.RET && e.returned ? `<div class="msg err">أعاده ${esc(e.returned.by)}: ${esc(e.returned.note || '')}</div>` : ''}
      <div class="grid g4" style="margin-bottom:1rem">
        ${O.stat('تقدير الرئيس', pcTxt(selfScore))}${O.stat('التقدير المعتمد', pcTxt(finScore), fin ? '' : 'بعد الاعتماد', finScore != null ? 'gold' : '')}
        ${O.stat('الفترة السابقة', pcTxt(prevScore), prevScore != null && finScore != null ? (finScore >= prevScore ? `تقدّم ${finScore - prevScore}` : `تراجع ${prevScore - finScore}`) : '')}
        ${O.stat('المجالات المقدَّرة', `${DOMAINS.filter(([k]) => e.self?.[k]).length} من ${DOMAINS.length}`)}
      </div>
      ${compare}
      <form id="ceform">
      ${DOMAINS.map(([k, t, d], i) => `<section class="card ce-dom a-sec" data-fold="${k}" ${k === firstDom ? 'data-open' : ''}><header class="fh"><h2><span class="a-n">${i + 1}</span><span>${esc(t)}<span class="fh-s"></span></span></h2>
          ${fin?.ratings?.[k] ? `<div class="sp"><span class="tag ok">المعتمد: ${esc(fin.ratings[k])}</span></div>` : ''}<button type="button" class="fh-b" aria-label="${esc(t)}"></button></header>
        <p class="muted" style="font-size:var(--t1);margin:0 0 .5rem">${esc(d)}</p>
        <div class="cr-auto">${fig[k].map(([n, v]) => `<span>${esc(n)}: <b>${esc(String(v))}</b></span>`).join('')}</div>
        <div class="row ce-row"><div class="field"><label>تقدير رئيس النادي</label>${ratingSel('r_' + k, e.self?.[k], !ed)}</div>
          ${central ? `<div class="field"><label>تقدير المتابع المركزي</label>${ratingSel('c_' + k, e.central?.ratings?.[k] || e.self?.[k], false)}</div>` : ''}</div>
        <div class="field"><label>التعليل والشواهد</label>${ta('n_' + k, e.notes?.[k], 'لماذا هذا التقدير؟ ما الذي يشهد له من الواقع؟')}</div></section>`).join('')}
      <section class="card a-sec" data-fold="impact"><header class="fh"><h2>${icon('spark')}<span>الأثر في المتربّين<span class="fh-s"></span></span></h2><button type="button" class="fh-b" aria-label="الأثر في المتربّين"></button></header>
        <p class="muted" style="font-size:var(--t1);margin:0 0 .5rem">ما الذي ظهر من أثر العمل في إيمان المتربّي وسمته ومعرفته ومهاراته واستعداده للعطاء؟ شواهد قليلة صادقة خيرٌ من أرقام كثيرة.</p>
        ${IMPACT.map(([k, t]) => `<div class="field"><label>${esc(t)}</label>${ta('i_' + k, e.impact?.[k], '')}</div>`).join('')}</section>
      <section class="card a-sec" data-fold="plan" ${firstDom ? '' : 'data-open'}><header class="fh"><h2><span>الخلاصة وخطّة التحسين<span class="fh-s"></span></span></h2><button type="button" class="fh-b" aria-label="الخلاصة وخطّة التحسين"></button></header>
        <div class="field"><label>أبرز نقاط القوّة</label>${ta('strengths', e.strengths)}</div>
        <div class="field"><label>مواطن الخلل</label>${ta('gaps', e.gaps)}</div>
        <div class="field"><label>خطّة التحسين للفترة القادمة (كلّ سطر إجراء)</label>${ta('plan', (e.plan || []).join('\n'), 'إجراءٌ محدّد في كلّ سطر')}</div>
        ${central || fin ? `<div class="field"><label>ملاحظة المتابع المركزي</label>${ta('c_note', e.central?.note, '', central)}</div>` : ''}
        ${(e.plan || []).length && e.status === ES.OK && canHead(cid) && !e.plan_tasks ? `<button type="button" class="btn-2" data-ceplan>${icon('check')} تحويل خطّة التحسين إلى مهامّ</button>` : ''}
        ${e.plan_tasks ? `<p class="muted" style="font-size:var(--t1)">حُوّلت الخطّة إلى ${M.countAr(e.plan_tasks, 'مهمّة واحدة', 'مهمّتين', 'مهامّ', 'مهمّة')} في «متابعة المتربّين».</p>` : ''}</section>
      </form>
      <div class="m-actions">
        ${ed ? `<span id="m-state" role="status"></span><button data-cesave>${icon('check')} حفظ</button><button class="btn-2" data-ceup>رفع إلى المتابع المركزي</button>` : ''}
        ${central ? '<button data-ceok>اعتماد التقييم</button><button class="btn-link bad" data-ceret>إعادة للتعديل</button>' : ''}
      </div>
      ${(e.history || []).length ? `<details class="card og-hist"><summary>سجلّ التقييم</summary><ul>${e.history.map(h => `<li><b>${esc(M.dt(h.at))}</b> · ${esc(h.by)}: ${esc(h.action)}${h.note ? ' · ' + esc(h.note) : ''}</li>`).join('')}</ul></details>` : ''}`;

    O.bindClubPicker(view);
    const fold = M.folds(view, 'ceval|' + id, { sum: (el) => { const k = el.dataset.fold;
      if (DOMAINS.some(x => x[0] === k)) { const v = $(`[name=c_${k}]`, el)?.value || $(`[name=r_${k}]`, el).value, n = $(`[name=n_${k}]`, el); return (v ? esc(v) : 'لم يُقدَّر بعد') + (n && !n.value.trim() ? ' · بلا تعليل' : ''); }
      const ts = $$('textarea', el); return ts.length ? `كُتب ${ts.filter(x => x.value.trim()).length} من ${ts.length}` : ''; } });
    $$('[data-cq]', view).forEach(b => b.onclick = () => M.leave(() => { sessionStorage.setItem('mq-cq', b.dataset.cq); M.go('ceval', b.dataset.cq); }));
    $$('[data-ceclub]', view).forEach(b => b.onclick = () => M.leave(() => { sessionStorage.setItem('mq-oclub', b.dataset.ceclub); M.render(); }));
    const stamp = (action, note) => ({ at: today(), by: O.me(), action, note: note || null });
    const read = () => {
      const v = vals($('#ceform', view));
      return { self: Object.fromEntries(DOMAINS.map(([k]) => [k, SCALE.some(x => x[0] === v['r_' + k]) ? v['r_' + k] : null])),
        notes: Object.fromEntries(DOMAINS.map(([k]) => [k, O.S(v['n_' + k], 2000)])), impact: Object.fromEntries(IMPACT.map(([k]) => [k, O.S(v['i_' + k], 2000)])),
        strengths: O.S(v.strengths, 3000), gaps: O.S(v.gaps, 3000), plan: O.lines(v.plan, 15) };
    };
    const persist = async (patch) => { const n = { ...e, club_id: cid, period: q, ...patch, updated: today() }; delete n.id; await M.saveOver('club_evals', id, e, n); };
    const sb = $('[data-cesave]', view);
    const draft = () => persist({ ...read(), author: e.author || O.me() });
    const keep = ed ? M.hold({ back: 'office', paint: O.paintState, save: async () => { const seen = keep.count(); try { await draft(); toast('حُفظ التقييم'); keep.clean(seen); return true; } catch (x) { toast(x.message, 'err'); return false; } } }) : null;
    if (keep) ['input', 'change'].forEach(ev => $('#ceform', view).addEventListener(ev, keep.touch));
    if (sb) sb.onclick = async () => { await draft(); toast('حُفظ التقييم'); M.render(); };
    const ub = $('[data-ceup]', view);
    if (ub) ub.onclick = async () => {
      const r = read(); const no = DOMAINS.find(([k]) => !r.self[k]);
      if (no) { if (M.isPhone()) fold.set(fold.els.find(x => x.dataset.fold === no[0]), true, true); return toast(`قدّر المجالات الخمسة قبل الرفع. بقي: ${no[1]}`, 'err'); }
      await persist({ ...r, author: e.author || O.me(), status: ES.UP, returned: null, history: [...(e.history || []), stamp('رفعه إلى المتابع المركزي')] }); toast('رُفع التقييم'); M.render();
    };
    const ok = $('[data-ceok]', view);
    if (ok) ok.onclick = async () => {
      const v = vals($('#ceform', view));
      const ratings = Object.fromEntries(DOMAINS.map(([k]) => [k, SCALE.some(x => x[0] === v['c_' + k]) ? v['c_' + k] : e.self?.[k]]));
      await persist({ status: ES.OK, central: { ratings, note: O.S(v.c_note, 2000), by: O.me(), at: today() }, history: [...(e.history || []), stamp('اعتمده', `التقدير ${scoreOf(ratings)}٪`)] });
      toast('اعتُمد التقييم'); M.render();
    };
    const rb = $('[data-ceret]', view);
    if (rb) rb.onclick = () => modal({ title: 'إعادة التقييم للتعديل', body: M.area('ما الذي يحتاج مراجعة؟', 'note', ''), actions: [{ label: 'إعادة', run: async (b) => {
      const note = O.S(vals(b).note, 1000); if (!note) throw new Error('اكتب سبب الإعادة');
      await persist({ status: ES.RET, returned: { by: O.me(), at: today(), note }, history: [...(e.history || []), stamp('أعاده للتعديل', note)] }); M.render(); } }] });
    const pb = $('[data-ceplan]', view);
    if (pb) pb.onclick = async () => {
      const off = await O.officeOf(cid), h = off.club_manager[0];
      for (const t of e.plan) await O.addTask({ club_id: cid, title: t, assignee_id: h?.id || null, assignee_name: h?.name || 'رئيس النادي', due: M.daysAgo(-30), source: 'eval', reason: 'خطّة تحسين ' + qName(q) });
      await persist({ plan_tasks: e.plan.length }); toast(`أُنشئت ${M.countAr(e.plan.length, 'مهمّة واحدة', 'مهمّتان', 'مهامّ', 'مهمّة')}`); M.render();
    };
    $('[data-ceprint]', view).onclick = () => O.openPrint(`تقييم ${M.clubName(cid)} · ${qName(q)}`, `<p>الحال: ${esc(e.status)} · تقدير الرئيس: ${pcTxt(selfScore)}${fin ? ' · التقدير المعتمد: ' + pcTxt(finScore) : ''}</p>
      ${DOMAINS.map(([k, t]) => `<h3>${esc(t)}</h3><p>${fig[k].map(([n, v]) => `${esc(n)}: ${esc(String(v))}`).join(' · ')}</p>
        <p><b>تقدير الرئيس:</b> ${esc(nz(e.self?.[k], '—'))}${fin?.ratings?.[k] ? ` · <b>المعتمد:</b> ${esc(fin.ratings[k])}` : ''}</p><p>${esc(nz(e.notes?.[k], ''))}</p>`).join('')}
      <h3>الأثر في المتربّين</h3>${IMPACT.map(([k, t]) => `<p><b>${esc(t)}:</b> ${esc(nz(e.impact?.[k], '—'))}</p>`).join('')}
      <h3>الخلاصة</h3><p><b>القوّة:</b> ${esc(nz(e.strengths, '—'))}</p><p><b>الخلل:</b> ${esc(nz(e.gaps, '—'))}</p>
      <p><b>خطّة التحسين:</b></p><ol>${(e.plan || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>${fin?.note ? `<p><b>ملاحظة المتابع المركزي:</b> ${esc(fin.note)}</p>` : ''}`);
  });

  // ما ينتظر في تقييم النادي: تقييم الثلاثي المنقضي لرئيس النادي، واعتماده للمتابع المركزي
  async function evalPending(lead = O.isHead) {
    const out = [], cid = st().user?.club_id, q = qPrev(qOf());
    if (cid && lead(cid) && !st().admin && await O.begunBy(cid, `${qRange(q)[0].slice(0, 5)}${String(+qRange(q)[0].slice(5, 7) + 1).padStart(2, '0')}-15`)) {
      const e = await M.oneOf('club_evals', rid(cid, q));
      if (!e || e.status === ES.DRAFT) out.push({ g: 'rep', t: 'قيّم ناديك وارفع التقييم', s: qName(q), urg: 'warn', view: 'ceval', arg: q });
      else if (e.status === ES.RET) out.push({ g: 'rep', t: 'أُعيد إليك تقييم النادي للتعديل', s: qName(q), urg: 'bad', view: 'ceval', arg: q });
    }
    if (canCentral()) for (const e of (await M.rowsOf('club_evals')).filter(x => x.status === ES.UP))
      out.push({ g: 'appr', t: 'اعتمد تقييم النادي', s: `${M.clubName(e.club_id)} · ${qName(e.period || e.id.slice(-7))}`, urg: 'warn', view: 'ceval', arg: e.period || e.id.slice(-7), club: e.club_id });
    return out;
  }
  Object.assign(M.office, { evalPending });
})();

/* ===================== مهامّي (inbox) =====================
   قائمة واحدة لكلّ مستخدم تجمع ما يخصّه من الصفحات كلّها: ما ينتظر اعتماده، وتقاريره، ومهامّه، وأنشطته، وحصصه.
   لا تحفظ شيئًا: تُحسب ممّا سُجّل، فإذا أُنجز الأمر في صفحته سقط من القائمة. */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, today, icon } = M;
  const st = () => M.state;
  const G = { req: ['طلبات دخول تنتظرك', 'users'], note: ['ملاحظات وتنبيهات', 'send'], appr: ['ينتظر اعتمادك أو مراجعتك', 'check'], rep: ['تقارير وتقييمات عليك', 'clip'], task: ['مهامّ وقرارات أُسندت إليك', 'flag'],
    ram: ['رمضان', 'moon'], late: ['نوادٍ تأخّرت تقاريرها', 'flag'], mis: ['هذه سبيلي', 'flag'], duty: ['المداومة', 'key'], act: ['أنشطة تحتاج تحضيرًا أو تقييمًا', 'calendar'], ses: ['حصص الأفواج', 'users'], zad: ['حلقات القرآن', 'mushaf'], me: ['شأنك في المكتب', 'brief'] };
  const safe = (p) => Promise.resolve().then(p).catch(() => []);

  async function collect() {
    if (M.onlyRaheel()) return [];
    const out = [], t0 = today(), allow = M.allowedViews(), mailOn = st().admin && !!window.MurtaqaCloud;
    const cfClub = M.has('club_followup') && !st().admin && O.live() && allow.includes('cell') ? st().user?.club_id : null;
    const lead = await O.leadsOf().catch(() => O.isHead), own = (cid) => !O.centralOnly(cid) || lead(cid);
    const [tasks, meets, acts, ps, reps, evs, cells, posts, sessions, missions, accs, joins, circs, crew] = await Promise.all([
      safe(() => M.api.get('/tasks')), safe(() => M.rowsOf('meetings')), safe(() => M.rowsOf('activities')),
      M.inOffice() ? O.pledgeState().catch(() => ({ none: true })) : { none: true },
      M.inOffice() ? safe(() => O.repPending(lead)) : [], allow.includes('ceval') ? safe(() => O.evalPending(lead)) : [],
      allow.includes('cell') ? safe(() => M.rowsOf('cell_reports')) : [], M.MEDIA_TRACK && allow.includes('tg') ? safe(() => M.rowsOf('tg_posts')) : [],
      allow.includes('sessions') && ((st().scope?.groups || []).length || cfClub) ? safe(() => M.rowsOf('sessions')) : [],
      allow.includes('sabili') || M.has('club_manager') ? safe(() => M.rowsOf('missions')) : [], M.has('club_manager') && !st().admin ? safe(() => M.rowsOf('access')) : [],
      st().admin || (st().scope?.groups || []).length || M.has('club_manager') ? safe(() => M.api.get('/joins')) : [], mailOn ? safe(() => M.rowsOf('circles')) : [], mailOn ? safe(() => M.rowsOf('staff')) : []]);
    // ثغور حلّ موعدها أو فات: لمسؤول هذه سبيلي في ناديه، ولرئيس النادي إن لم يكن فيه مسؤول
    const myC = st().user?.club_id, hasLead = accs.some(a => a.status !== 'suspended' && a.club_id === myC && M.rolesOf(a).includes('sabili_lead'));
    if (!st().admin && O.live() && myC && (M.has('sabili_lead') || (M.has('club_manager') && !hasLead && allow.includes('sabili')))) {
      const due = missions.filter(m => m.club_id === myC && m.due && m.due <= t0 && m.status !== 'أُنجز').sort((a, b) => a.due.localeCompare(b.due)), n = due.length;
      const run = () => { sessionStorage.setItem('tab_sabili', 'missions'); M.go('sabili'); };
      if (n > 3) out.push({ g: 'mis', t: `${n} ${n < 11 ? 'ثغور' : 'ثغرًا'} حلّ موعدها أو فات`, s: due.slice(0, 3).map(m => m.title).join('، ') + '…', urg: due[0].due < t0 ? 'bad' : 'warn', run });
      else for (const m of due) out.push({ on: m.due, g: 'mis', t: `${m.due < t0 ? 'ثغر فات موعده' : 'ثغر موعده اليوم'}: ${m.title}`, s: `${m.owner ? m.owner + ' · ' : ''}${O.dt(m.due)}`, urg: m.due < t0 ? 'bad' : 'warn', run });
    }
    // زيارات هذه سبيلي: موعد يُثبَّت قبل أسبوع، وزيارة مضت ولم تُسجَّل
    if (!st().admin && O.live() && myC && allow.includes('sabili') && (M.has('sabili_lead') || (M.has('club_manager') && !hasLead)))
      for (const { v, s, name } of await M.sabil.pending(myC).catch(() => [])) out.push({ on: v.date, g: 'mis', t: s.k === 'call' ? `ثبّت موعد الزيارة مع ${name}` : `سجّل ما كان في زيارة ${name}`, s: O.dt(v.date), urg: s.bad ? 'bad' : 'warn', view: 'sab_visit', arg: v.id });
    // المداومة: موعدي اليوم، ومقرّ مفتوح لم أغلقه، وما نُسي مفتوحًا في النادي
    if (!st().admin && O.live() && myC && allow.includes('duty')) {
      const [cfg, dl] = await Promise.all([M.oneOf('office_cfg', myC).catch(() => null), safe(() => M.rowsOf('duty_log'))]);
      const logs = dl.filter(l => l.club_id === myC), my = (l) => l.by_id === O.myId(), now = O.nowHM(), dt0 = { g: 'duty', view: 'duty' };
      const slots = (cfg?.duty || []).filter(s => s.who === O.me() && M.dayIdx(s.day) === new Date(t0 + 'T12:00:00').getDay()).sort((a, b) => String(a.from || '').localeCompare(String(b.from || '')));
      for (const s of slots.slice(logs.filter(l => my(l) && l.date === t0).length)) { const past = s.to && s.to < now;
        out.push({ ...dt0, t: past ? 'لم تُسجَّل مداومتك اليوم' : 'مداومتك اليوم', s: [s.from && 'من ' + s.from, s.to && 'إلى ' + s.to].filter(Boolean).join(' '), urg: past ? 'bad' : 'warn' }); }
      const keeper = M.has('secretary') || (M.has('club_manager') && !accs.some(a => a.status !== 'suspended' && a.club_id === myC && M.rolesOf(a).includes('secretary')));
      for (const l of logs.filter(x => x.status === 'مفتوح')) {
        if (O.dutyStale(l) ? my(l) || keeper : my(l)) out.push({ ...dt0, t: O.dutyStale(l) ? (my(l) ? 'لم تُغلق مداومتك' : `لم تُغلق مداومة ${l.by}`) : 'المقرّ مفتوح: أغلقه قبل انصرافك', s: `${O.dt(l.date)} · منذ ${l.open || '—'}`, urg: O.dutyStale(l) ? 'bad' : 'warn' });
      }
    }
    // الميثاق
    if (!ps.none && !ps.ok && !st().admin) out.push({ g: 'me', t: ps.mine ? 'عُدّل ميثاق العضو: وقّعه من جديد' : 'وقّع ميثاق عضو إدارة النادي', s: 'من دليل النادي', urg: 'warn', run: () => O.signCharter(ps) });
    // طلبات الدخول: للإدارة وحدها، أوّل ما تراه (صاحبها لا يعمل حتى تُسنَد صفته)
    if (st().admin) for (const r of await safe(() => M.api.get('/access_requests')))
      out.push({ g: 'req', t: `طلب دخول: ${r.name || 'مستخدم'}`, s: `أسنِد إليه صفته أو تجاهله${r.at ? ' · ' + O.dt(r.at) : ''}`, urg: r.at && r.at <= M.daysAgo(3) ? 'bad' : 'warn', view: 'access' });
    // متربّون اقترحهم المساعدون: لمربّي الفوج ورئيس ناديه ونائبه، وللإدارة إن طال انتظارهم. ومن رُدّ يعلم به من اقترحه
    const toGrp = (id) => () => { sessionStorage.setItem('gtab', 'members'); M.go('group', id); };
    for (const x of joins) { const gn = st().groups.find(g => g.id === x.group_id)?.name || '';
      if (x.no) { if (x.mine) out.push({ g: 'ses', t: `لم يُقبل في الفوج: ${x.full_name}`, s: x.no.note || gn, urg: 'warn', run: toGrp(x.group_id) }); }
      else if (x.may && (!st().admin || x.at <= M.daysAgo(3))) out.push({ g: 'appr', t: `متربٍّ جديد ينتظر موافقتك: ${x.full_name}`, s: [gn, x.by && 'اقترحه ' + x.by].filter(Boolean).join(' · '), urg: x.at <= M.daysAgo(3) ? 'bad' : 'warn', run: toGrp(x.group_id) }); }
    // بريد معلّم كتبه رئيس النادي: تفعّله الإدارة بضغطة
    if (st().admin && window.MurtaqaCloud?.rpcOrg) for (const c of circs.filter(c => c.mail === 'wait' && c.email))
      out.push({ g: 'req', t: `فعّل بريد معلّم: ${c.teacher || c.name}`, s: `${c.name}${c.club_id ? ' · ' + M.clubName(c.club_id) : ''}`, urg: 'warn', run: async () => {
        if (!(await M.confirmBox(`يدخل صاحب البريد ${c.email} إلى حلقة «${c.name}» معلّمًا لها، ويرى طلبتها وهواتف أوليائهم.`, { title: 'تفعيل بريد المعلّم', yes: 'فعّله', no: 'ليس الآن', soft: true }))) return;
        try { const r = await M.api.post(`/circles/${c.id}/mail`, {}); M.render(); M.toast(r.how === 'account' ? `أُسندت الحلقة إلى حساب ${r.name}` : 'فُعّل: سيجد حلقته عند دخوله'); } catch (e) { M.toast(e.message, 'err'); } } });
    // مربٍّ أو مساعد كُتب بريده في بطاقته ولم يُفعَّل دخوله بعد
    if (st().admin && window.MurtaqaCloud?.seatInvite) for (const s of crew.filter(s => s.email && !s.account_id && s.invited !== s.email)) {
      const g = st().groups.find(x => x.id === s.group_id); if (!g || M.groupOff(g)) continue;
      out.push({ g: 'req', t: `فعّل دخول ${s.role === 'مساعد المربّي' ? 'مساعد مربٍّ' : 'مربٍّ'}: ${s.name}`, s: [g.name, g.club_id && M.clubName(g.club_id)].filter(Boolean).join(' · '), urg: 'warn', run: async () => {
        if (!(await M.confirmBox(`يدخل صاحب البريد ${s.email} إلى فوج «${g.name}» بصفة ${s.role === 'مساعد المربّي' ? 'مساعد المربّي' : 'المربّي'}، ويرى متربّيه وهواتف أوليائهم.`, { title: 'تفعيل الدخول', yes: 'فعّله', no: 'ليس الآن', soft: true }))) return;
        try { await window.MurtaqaCloud.seatInvite(s.id, s.email); await M.api.put('/staff/' + s.id, { name: s.name, phone: s.phone, email: s.email, role: s.role, invited: s.email }); M.render(); M.toast('فُعّل: سيجد فوجه عند دخوله'); } catch (e) { M.toast(e.message, 'err'); } } }); }
    // المهامّ المسندة إليّ
    for (const t of tasks.filter(x => x.mine && x.status === M.TASK_OPEN)) {
      const soon = t.due && t.due <= M.daysAgo(-7);
      out.push({ on: t.due, g: 'task', t: t.title || (t.member_name ? 'متابعة ' + t.member_name : 'مهمّة'), s: `${t.due ? (t.overdue ? 'متأخّرة · كان أجلها ' : 'أجلها ') + O.dt(t.due) : 'بلا أجل'}${t.club_name && t.club_name !== '—' ? ' · ' + t.club_name : ''}`,
        urg: t.overdue ? 'bad' : soon ? 'warn' : '', view: 'tasks' });
    }
    out.push(...await safe(() => O.alertDue()));   // «نبّه»: ما وصلني ولم أعالجه، وما أرسلتُه ولم يُقرأ
    // الاجتماعات
    for (const m of meets.filter(x => O.mine(x.club_id))) {
      if (m.status === 'منعقد' && lead(m.club_id)) out.push({ on: m.date, g: 'appr', t: 'اعتمد محضر الاجتماع', s: `${m.title || m.kind} · ${O.dt(m.date)}${O.isTop() ? ' · ' + M.clubName(m.club_id) : ''}`, urg: 'warn', view: 'meeting', arg: m.id });
      if (m.status === 'مبرمج' && m.date && m.date < t0 && O.canMeet(m.club_id) && own(m.club_id)) out.push({ on: m.date, g: 'appr', t: 'مضى موعد الاجتماع: سجّل انعقاده أو احذفه', s: `${m.title || m.kind} · ${O.dt(m.date)}`, urg: 'bad', view: 'meeting', arg: m.id });
    }
    // الأنشطة
    out.push(...O.actPending(acts, lead));
    // التقارير والتقييم
    out.push(...reps, ...evs);
    // تقرير المتابعة (الخليّة)
    for (const r of cells) {
      const mineClub = st().admin || st().user?.club_id === r.club_id;
      const per = r.period_name || String(r.period || '').replace(/^[lm]:/, '');
      if (r.status === 'عند رئيس النادي' && mineClub && (st().admin || M.has('club_manager'))) out.push({ g: 'appr', t: 'راجع تقرير المتابعة واعتمده', s: `${M.clubName(r.club_id)} · ${per}`, urg: 'warn', view: 'cell_report', arg: `${r.club_id}|${r.period || ''}` });
      if (r.status === 'عند المتابع المركزي' && (st().admin || M.has('followup'))) out.push({ g: 'appr', t: 'اعتمد تقرير المتابعة اعتمادًا نهائيًّا', s: `${M.clubName(r.club_id)} · ${per}`, urg: 'warn', view: 'cell_report', arg: `${r.club_id}|${r.period || ''}` });
      if (r.status === 'مُعاد للتعديل' && mineClub && M.has('club_followup')) out.push({ g: 'rep', t: 'أُعيد إليك تقرير المتابعة للتعديل', s: per, urg: 'bad', view: 'cell_report', arg: `${r.club_id}|${r.period || ''}` });
    }
    const cd = cfClub && M.cellDue(cfClub, sessions, cells);
    if (cd) out.push({ g: 'rep', t: cd.begun ? 'أكمل تقرير المتابعة وارفعه' : 'اكتب تقرير المتابعة وارفعه', s: cd.name, urg: cd.late ? 'bad' : 'warn', view: 'cell_report', arg: `${cfClub}|${cd.key}` });
    // الإعلام: منشور جاهز حان موعده
    for (const p of posts.filter(x => x.status === 'جاهز' && (x.date || t0) <= t0 && O.canTg(x.club_id) && own(x.club_id)))
      out.push({ g: 'act', t: O.tgBlock(p, acts.find(a => a.id === p.activity_id)) ? 'أكمل ما ينقصه قبل النشر' : 'انشره في القناة', s: `${p.title} · ${O.dt(p.date)}`, urg: 'warn', view: 'tg' });
    for (const x of await safe(O.circleDue)) if (x.due && !x.done) out.push({ g: 'zad', own: 1, t: x.back ? `لم تُسجَّل جلسة ${M.dayOf(x.due)}` : 'سجّل تسميع اليوم',
      s: `${x.c.name}${[M.circleTime(x.c, x.due)].filter(Boolean).map(t => ' · ' + t).join('')} · ${O.dt(x.due)}`, urg: x.back ? 'bad' : 'warn', run: () => M.newCircleSession(x.c.id, x.due) });
    // متابع النادي (أو رئيسه إن لم يكن له متابع): ما فات من لقاءات النادي بلا تسجيل، ومنه الفوج أو الحلقة التي لا حساب لصاحبها فلا يذكّره أحد
    const watch = !st().admin && myC && !M.clubOff(myC) && (M.has('club_followup') || (M.has('club_manager') && !accs.some(a => a.status !== 'suspended' && a.club_id === myC && M.rolesOf(a).includes('club_followup'))));
    const quran = !st().admin && !!myC && !M.clubOff(myC) && M.has('quran_head');   // ومدير المدرسة القرآنيّة: الحلقات وحدها
    if (watch || quran) {
      const own = new Set(st().scope?.groups || []), [ses, sks] = await Promise.all([safe(() => M.rowsOf('sessions')), safe(() => M.rowsOf('skips'))]), miss = [], runs = [];
      if (watch && ses.length) for (const g of st().groups.filter(x => x.club_id === myC && x.status !== 'متوقف' && !(own.has(x.id) && M.has('mentor')))) {
        const d = M.groupDue(g, ses, sks); if (d.back && d.miss) miss.push(`${g.name} (${M.dayOf(d.date)})`); }
      if (watch) for (const g of st().groups.filter(x => x.club_id === myC && x.status !== 'متوقف')) if (M.skipRun(g.id, ses, sks) > 1) runs.push(g);
      const say = (l, one, two, many) => l.length === 1 ? one : l.length === 2 ? two : `${l.length} ${many}`, list = (l) => l.slice(0, 4).join('، ') + (l.length > 4 ? '…' : '');
      if (miss.length) out.push({ g: 'ses', t: say(miss, 'فوج لم تُسجَّل حصّته', 'فوجان لم تُسجَّل حصّتاهما', 'أفواج لم تُسجَّل حصصها'), s: list(miss), urg: 'bad', view: 'sessions' });
      if (allow.includes('zad')) {
        const cs = (await safe(() => M.api.get('/circles'))).filter(c => c.club_id === myC && c.status !== 'متوقّفة'), zs = cs.length ? await safe(() => M.api.get('/circle_sessions')) : [];
        const zm = !zs.length ? [] : cs.filter(c => { const d = M.dueNow(c.day, c.id, zs, sks, true); return d.back && d.miss; }).map(c => c.name);
        for (const c of cs) if (M.skipRun(c.id, zs, sks, true) > 1) runs.push({ ...c, z: 1 });
        if (zm.length) out.push({ g: 'zad', t: say(zm, 'حلقة لم تُسجَّل جلستها', 'حلقتان لم تُسجَّل جلستاهما', 'حلقات لم تُسجَّل جلساتها'), s: list(zm), urg: 'bad', view: 'zad' });
      }
      // عُذر مرّتين متتاليتين أو أكثر: ليس تقصيرًا يُسجَّل، بل انقطاع يحتاج إلى سؤال
      for (const x of runs) { const l = sks.filter(k => k.group_id === x.id || k.circle_id === x.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2), n = M.skipRun(x.id, x.z ? await safe(() => M.api.get('/circle_sessions')) : ses, sks, x.z);
        out.push({ g: x.z ? 'zad' : 'ses', t: `لم ${x.z ? 'تنعقد حلقة' : 'ينعقد فوج'} «${x.name}» ${n === 2 ? 'مرّتين متتاليتين' : n + ' مرّات متتالية'}`, s: `${l.map(k => `${O.dt(k.date)}: ${k.reason}`).join('، ')} · تواصل مع ${x.z ? 'معلّمها' : 'مربّيه'}`, urg: 'warn', view: x.z ? 'zad' : 'group', arg: x.z ? null : x.id }); }
    }
    // طلبة رُشّحوا من الحلقات إلى الأفواج: لرئيس ناديهم، وللإدارة إن لم يكن للنادي رئيس
    if (allow.includes('zad') && st().groups.some(g => M.canManageGroup(g.id))) {
      const nm = ((await safe(() => M.api.get('/zad/outside'))).students || []).filter(x => x.nom && x.may && (M.has('club_manager') && !st().admin ? x.club_id === myC : (st().admin || M.has('followup')) && (!x.club_id || own(x.club_id))));
      if (nm.length) out.push({ g: 'appr', t: nm.length === 1 ? 'طالب رُشّح للفوج' : nm.length === 2 ? 'طالبان رُشّحا للفوج' : `${nm.length} ${nm.length < 11 ? 'طلبة رُشّحوا' : 'طالبًا رُشّحوا'} للفوج`, s: nm.slice(0, 4).map(x => `${x.full_name} (${x.circle})`).join('، ') + (nm.length > 4 ? '…' : ''), urg: 'warn',
        run: () => { sessionStorage.setItem('tab_zad', 'out'); sessionStorage.setItem('zad_stage', 'nom'); sessionStorage.removeItem('zad_circle'); M.go('zad'); } });
    }
    if (allow.includes('ramadan')) out.push(...await safe(() => M.ramadan.pending()));
    // أوراد أرسلها المتربّون وتنتظر المراجعة
    if (window.MurtaqaMember) for (const x of await safe(() => window.MurtaqaMember.waiting())) out.push({ g: 'ses', t: window.MurtaqaMember.waitT(+x.wait), s: x.name, urg: 'warn', view: 'group', arg: x.id });
    // حصص أفواجي: آخر موعد للفوج في الأيّام السبعة الماضية ولم تُسجَّل حصّته
    const mineG = new Set(st().scope?.groups || []);
    if (sessions.length || mineG.size) {
      const sks = await safe(() => M.rowsOf('skips'));
      for (const g of st().groups.filter(x => mineG.has(x.id) && x.status !== 'متوقف' && !M.clubOff(x.club_id))) {
        const { back: diff, date: iso, miss } = M.groupDue(g, sessions, sks); if (!miss) continue; const tm = M.meetTime(g, iso);
        out.push({ g: 'ses', t: diff ? `لم تُسجَّل حصّة ${M.dayOf(iso)}` : 'سجّل حصّة اليوم', s: `${g.name}${tm ? ' · ' + tm : ''} · ${O.dt(iso)}`, urg: diff ? 'bad' : 'warn', view: 'group', arg: g.id });
      }
    }
    const rank = { bad: 0, warn: 1, '': 2 };
    return out.sort((a, b) => (b.g === 'req') - (a.g === 'req') || rank[a.urg || ''] - rank[b.urg || '']);
  }
  // ما مضى على موعده أكثر من شهر يُجمع في سطر واحد، فلا يزاحم ما حان اليوم. ولا يُحذف منه شيء
  const fold = (xs) => { const lim = M.daysAgo(31), old = xs.filter(x => x.on && x.on < lim); if (old.length < 2) return xs;
    old.sort((a, b) => b.on.localeCompare(a.on)); return [...xs.filter(x => !old.includes(x)), { g: 'old', t: M.countAr(old.length, 'متأخّر قديم', 'متأخّران قديمان', 'متأخّرات قديمة', 'متأخّرًا قديمًا'), s: 'مضى على موعدها أكثر من شهر: أغلقها أو احذف ما لا يلزم', urg: '', view: 'inbox', olds: old }]; };
  M.office.pending = async () => fold(await collect());

  M.route('inbox', async (view) => {
    const all = fold(await collect()), olds = all.find(x => x.olds)?.olds || [], now = all.filter(x => !x.olds), xs = [...now, ...olds];
    const row = (x) => `<button class="inbox-i ${x.urg || ''}" data-ib="${xs.indexOf(x)}"><span class="dot" aria-hidden="true"></span><span><b>${esc(x.t)}</b><small>${esc(x.s || '')}</small></span><span class="go">${icon('back')}</span></button>`;
    const groups = Object.keys(G).map(k => [k, now.filter(x => x.g === k)]).filter(([, l]) => l.length);
    view.innerHTML = O.head('مهامّي', 'ما يخصّك من كلّ الصفحات في مكان واحد؛ فإذا أنجزته في صفحته سقط من هنا') + (xs.length ? `
      <div class="grid g4" style="margin-bottom:1rem">${O.stat('المطلوب منك', now.length)}${O.stat('متأخّر', now.filter(x => x.urg === 'bad').length, '', now.some(x => x.urg === 'bad') ? 'gold' : '')}
        ${O.stat('ينتظر اعتمادك', now.filter(x => x.g === 'appr').length)}${O.stat('مسندة إليك', now.filter(x => x.g === 'task').length)}</div>
      ${groups.map(([k, l]) => `<section class="card inbox-g"><h2>${icon(G[k][1])}${esc(G[k][0])} <span class="muted">(${l.length})</span></h2>
        ${l.map(row).join('')}</section>`).join('')}
      ${olds.length ? `<details class="card inbox-g" id="ib-old" ${now.length ? '' : 'open'}><summary><b>متأخّرات قديمة (${olds.length})</b> <span class="muted">مضى على موعدها أكثر من شهر</span></summary>${olds.map(row).join('')}</details>` : ''}
      <p class="muted" style="font-size:var(--t1)">الأحمر: متأخّر أو مُعاد إليك. الذهبيّ: حان وقته. وما سواهما: مفتوح بلا استعجال.</p>`
      : `<div class="card">${O.empty('لا شيء ينتظرك الآن', 'كلّ ما يخصّك من اعتماد أو تقرير أو مهمّة أو حصّة يظهر هنا حين يحين.')}</div>`);
    $$('[data-ib]', view).forEach(b => b.onclick = () => { const x = xs[+b.dataset.ib];
      if (x.run) return x.run();
      if (x.club) sessionStorage.setItem('mq-oclub', x.club);
      M.go(x.view, x.arg); });
  });
})();

/* ===================== الأدوار والمسارات، و«ما هذه الصفحة؟» =====================
   ورقة لكلّ صفة (ماذا يرى، وماذا يفعل كلّ أسبوع وكلّ شهر، وممّن يستلم وإلى من يرفع)، وخريطة مسارات الاعتماد.
   تُولَّد من التطبيق نفسه، فتصلح للتكوين وللّقاء التعريفيّ بالمكاتب الجديدة. */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, icon } = M;
  const R = [
    { k: 'mentor', sees: 'فوجه ومتربّيه وحصصه، والمكتبة والتحضير.',
      week: ['يضيف متربّي فوجه أوّل مرّة، ثمّ كلّ من التحق بعدهم، ويوافق على من يقترحه مساعده', 'يضيف مساعده من «الطاقم» في صفحة الفوج، وتفعّل الإدارة دخوله', 'يسجّل الحصّة: الحضور والموادّ والمحاور. وإن لم تنعقد كتب سببها بضغطة', 'في بنيان: يضغط «أبلغ الأولياء» بعد الحفظ، فتُفتح رسالة كلّ وليّ في واتساب', 'يتابع الغائبين والمتعثّرين من «متابعة المتربّين»', ...(window.MurtaqaCloud ? ['في رواسي ورسوخ: يعطي المتربّي رابط حسابه، ويراجع وِرده الذي أرسله قبل اللقاء'] : [])],
      month: ['يكتب ملاحظات الشهر في تقرير الفوج'], from: 'توجيهات متابع النادي', to: 'متابع النادي (بما يسجّله من حصص)' },
    { k: 'assistant', sees: 'أفواجه التي أُسندت إليه.', week: ['يعين المربّي في تسجيل الحصّة والمتابعة', 'يقترح متربّيًا جديدًا، فيُضاف بموافقة المربّي أو رئيس النادي أو نائبه'], month: [], from: 'مربّي الفوج', to: 'مربّي الفوج' },
    { k: 'circle_teacher', sees: 'حلقاته في «الزاد» وطلبتها، وحدها.', week: ['يفتح جلسة التسميع في يومها، ويؤشّر الحضور', 'يسجّل لكلّ طالب حفظه الجديد ومراجعته وتقديره', 'يضغط «أبلغ الأولياء» بعد الحفظ، فتُفتح حصيلة كلّ طالب في واتساب وليّه'],
      month: ['ينظر في «لم يسمّعوا منذ أسبوعين» ويتّصل بأوليائهم'], from: 'مدير المدرسة القرآنيّة أو رئيس النادي: حلقته وقائمة طلبتها، وتوصية من زاره', to: 'مدير المدرسة القرآنيّة، أو رئيس النادي ومتابعه (بما يسجّله من تسميع)' },
    { k: 'quran_head', sees: 'حلقات ناديه كلّها في «الزاد»: معلّميها وطلبتها وجلساتها، ولا يرى الأفواج التربويّة.',
      week: ['يتابع انتظام جلسات التسميع؛ وما لم يُسجَّل منها يظهر في «مهامّي»', 'يزور الحلقات: خمسة بنود وتوصية للمعلّم', 'يضيف الحلقات والطلبة، وينقل الطالب من حلقة إلى حلقة'],
      month: ['ينظر في تقدّم الطلبة ومن لم يسمّع منذ أسبوعين', 'يرشّح للأفواج التربويّة من رآه أهلًا، ورئيس النادي يضمّه'], from: 'معلّمي الحلقات: تسميعهم وملاحظاتهم', to: 'رئيس النادي' },
    { k: 'club_followup', sees: 'أفواج ناديه وحلقاته كلّها.',
      week: ['يتابع انتظام تسجيل الحصص', 'ينزل إلى الأفواج ويملأ استمارة النزول', 'يزور حلقات القرآن في ناديه: خمسة بنود وتوصية للمعلّم'],
      month: ['يكتب تقرير المتابعة في «الخليّة» ويرفعه'], from: 'المربّين: حصصهم وملاحظاتهم', to: 'رئيس النادي' },
    { k: 'club_manager', sees: 'ناديه كلّه: الأفواج والمكتب والأنشطة.',
      week: ['يعقد الاجتماع الدوري ويعتمد محضره', 'يعتمد الأنشطة المقترحة', 'يراجع الجدول الأسبوعيّ في «مكتبي»'],
      month: ['يستلم تقارير المسؤولين ويعتمدها أو يعيدها', 'يحرّر التقرير العامّ ويرفعه'], quarter: ['يقيّم النادي في المجالات الخمسة ويرفع التقييم'],
      from: 'متابع النادي وأعضاء المكتب', to: 'المتابع المركزي' },
    { k: 'club_deputy', sees: 'ما يراه رئيس النادي، وله صلاحيّاته كلّها. وما يعتمده يُسجَّل باسمه.',
      week: ['يعين الرئيس فيما يكلّفه به', 'يقوم مقامه إن غاب أو انشغل: يعتمد المحاضر والأنشطة'], month: ['يتّفق مع الرئيس على من يحرّر التقرير العامّ، فلا يكتبه اثنان'], from: 'رئيس النادي وأعضاء المكتب', to: 'رئيس النادي' },
    { k: 'secretary', sees: 'اجتماعات ناديه ومحاضرها، وجدول المداومة.', week: ['يحضّر جدول أعمال الاجتماع ويحرّر محضره', 'يضبط جدول المداومة'],
      month: ['يكتب التقرير الإداريّ ويرفعه'], from: 'المداومين وأعضاء المكتب', to: 'رئيس النادي' },
    { k: 'activities', sees: 'رزنامة أنشطة ناديه، ونشاطاته الميدانية في أوتاد.',
      week: ['يُعدّ بطاقة كلّ نشاط: الأهداف والمشاركين والأذونات والمؤطّرين', 'يسجّل التعداد في الذهاب والرجوع', 'يقيّم النشاط بعد تنفيذه'],
      month: ['يكتب تقرير الأنشطة ويرفعه'], from: 'مقترحات المكتب والمربّين', to: 'رئيس النادي، ثمّ مسؤول أوتاد المركزي فيما فيه مبيت' },
    { k: 'media', sees: 'سجلّ الإعلام وقناة النادي.', week: ['يصوغ المنشورات وينشرها في موعدها', 'لا ينشر صور الأشخاص قبل موافقة الأولياء'],
      month: M.MEDIA_TRACK ? ['يكتب الحصيلة الإعلامية ويرفعها'] : [], from: M.MEDIA_TRACK ? 'بطاقات الأنشطة وموادّ هذه سبيلي' : 'بطاقات الأنشطة', to: 'رئيس النادي' },
    { k: 'sabili_lead', sees: M.MEDIA_TRACK ? 'مشروع هذه سبيلي: الثغور والموادّ.' : 'مشروع هذه سبيلي: الزيارات والثغور.', week: ['يثبّت مواعيد الزيارات مع الأماكن قبلها بأسبوع، ويسجّل ما كان فيها', 'يتابع الثغور المسندة ومواعيدها، وما فات موعده يظهر في «مهامّي»'], month: ['يكتب تقرير هذه سبيلي ويرفعه'], from: 'أصحاب الثغور', to: 'رئيس النادي' },
    { k: 'training', sees: 'مدرسة الرواحل.', week: ['يسجّل لقاءات التكوين وحضور المتكوّنين وواجباتهم'], month: ['يكتب تقرير التكوين ويرفعه'], from: 'المكوّنين', to: 'رئيس النادي' },
    { k: 'duty', sees: 'المداومة في ناديه.', week: ['يفتح المداومة ويغلقها، ويسجّل الزوّار؛ وموعده يظهر في «مهامّي» يومه', 'إن كُلّف: يستلم في المقرّ كشوف الحضور والتقارير من الأفواج والحلقات والمراكز', 'يبلّغ عن الأعطال فتصير مهامّ'], month: ['يكتب تقرير المداومة ويرفعه'], from: 'جدول المداومة من مسؤول الإدارة', to: 'مسؤول الإدارة ورئيس النادي' },
    { k: 'awtad_lead', sees: 'نشاطات الأندية الميدانية كلّها في أوتاد.', week: ['يعتمد ما فيه مبيت في مرحلته الثانية', 'ينظّم الأنشطة المركزية ويتابع جاهزية الأنشطة القريبة'],
      month: [], from: 'رؤساء الأندية ومسؤولي الأنشطة', to: 'الإدارة العامة' },
    { k: 'followup', sees: 'النوادي كلّها.', week: ['يتابع ما ينتظر اعتماده في «مهامّي»'],
      month: ['يعتمد التقارير العامّة وتقارير المتابعة اعتمادًا نهائيًّا أو يعيدها'], quarter: ['يعتمد تقييم الأندية ويقارن بينها'], from: 'رؤساء الأندية', to: 'الإدارة العامة' },
    { k: 'raheel', sees: 'المشاريع، واستمارة النزول وحدها.', week: ['يملأ استمارة النزول حين يُكلَّف'], month: [], from: '—', to: 'من كلّفه بالنزول' }].filter(r => M.MEDIA || r.k !== 'media');
  const FLOWS = [
    ['الحصص وتقرير المتابعة', ['المربّي يسجّل الحصص', 'متابع النادي يكتب التقرير', 'رئيس النادي يعتمده', 'المتابع المركزي يعتمده نهائيًّا']],
    ['تقارير المكتب', ['صاحب الصفة يكتب تقريره', 'رئيس النادي يستلمه', 'رئيس النادي يحرّر التقرير العامّ', 'المتابع المركزي يعتمده نهائيًّا']],
    ['النشاط', ['يُقترح', 'يعتمده رئيس النادي', 'ما فيه مبيت: مسؤول أوتاد المركزي', 'يُنفَّذ', 'يُقيَّم']],
    ['الاجتماع', ['يُبرمج', 'يُعقد وتُسجَّل قراراته', 'يعتمد رئيس النادي المحضر', 'القرارات مهامّ في «متابعة المتربّين»']],
    ['تقييم النادي (كلّ ثلاثة أشهر)', ['رئيس النادي يقدّر ويعلّل', 'المتابع المركزي يعتمد', 'خطّة التحسين مهامّ']]];

  const my = (k) => M.has(k) && !(k === 'club_manager' && M.has('club_deputy'));
  const sheet = (r) => `<section class="card role-sheet a-sec" data-fold="${r.k}" ${my(r.k) ? 'data-open' : ''}><header class="fh"><h2>${esc(M.ROLES[r.k])}</h2><button type="button" class="fh-b" aria-label="${esc(M.ROLES[r.k])}"></button></header>
    <p><b>يرى:</b> ${esc(r.sees)}</p>
    ${r.week.length ? `<p><b>كلّ أسبوع:</b></p><ul>${r.week.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${r.month.length ? `<p><b>كلّ شهر:</b></p><ul>${r.month.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${(r.quarter || []).length ? `<p><b>كلّ ثلاثة أشهر:</b></p><ul>${r.quarter.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <p class="role-io"><span><b>يستلم من:</b> ${esc(r.from)}</span><span><b>يرفع إلى:</b> ${esc(r.to)}</span></p>
    <p class="muted" style="font-size:var(--t1);margin:.3rem 0 0">وكلّ ما ينتظره يجده في «مهامّي».</p></section>`;
  const flowMap = () => `<div class="card a-sec" data-fold="flows"><header class="fh"><h2>${icon('path')}<span>مسارات الاعتماد</span></h2><button type="button" class="fh-b" aria-label="مسارات الاعتماد"></button></header>
    ${FLOWS.map(([t, steps]) => `<div class="fmap"><b>${esc(t)}</b><div class="a-status">${steps.map(s => `<span>${esc(s)}</span>`).join('<i aria-hidden="true">‹</i>')}</div></div>`).join('')}</div>`;

  M.route('roles', async (view) => {
    const mine = R.filter(r => my(r.k));
    const rest = R.filter(r => !my(r.k));
    view.innerHTML = O.head('الأدوار والمسارات', 'ورقة لكلّ صفة، وخريطة طريق التقارير والاعتمادات',
      `<button class="btn-2" data-rprint>${icon('print')} طباعة الكلّ</button>`) + `
      ${flowMap()}
      ${mine.length ? `<h2 class="a-h3" style="margin:1rem 0 .5rem">صفتك</h2>${mine.map(sheet).join('')}` : ''}
      <h2 class="a-h3" style="margin:1rem 0 .5rem">${mine.length ? 'سائر الصفات' : 'الصفات'}</h2>
      <div class="grid g2">${rest.map(sheet).join('')}</div>`;
    M.folds(view, 'roles');
    $('[data-rprint]', view).onclick = () => O.openPrint('الأدوار والمسارات', `${FLOWS.map(([t, s]) => `<p><b>${esc(t)}:</b> ${s.map(esc).join(' ← ')}</p>`).join('')}
      ${R.map(r => `<h3 style="font-size:15px;margin:14px 0 2px;page-break-inside:avoid">${esc(M.ROLES[r.k])}</h3><p><b>يرى:</b> ${esc(r.sees)}</p>
        ${[['كلّ أسبوع', r.week], ['كلّ شهر', r.month], ['كلّ ثلاثة أشهر', r.quarter || []]].filter(([, l]) => l.length).map(([t, l]) => `<p><b>${t}:</b> ${l.map(esc).join('؛ ')}</p>`).join('')}
        <p><b>يستلم من:</b> ${esc(r.from)} · <b>يرفع إلى:</b> ${esc(r.to)}</p>`).join('')}`);
  });

  // سطران مطويّان في أعلى كلّ صفحة عمل
  const HELP = {
    inbox: 'كلّ ما يخصّك من الصفحات كلّها: ما ينتظر اعتمادك، وتقاريرك، ومهامّك، وأنشطتك، وحصصك. لا يُكتب فيها شيء؛ تفتح الأمر في صفحته فإذا أنجزته سقط من هنا.',
    office: 'صفحة عضو المكتب: صفته ومهامّه من الدليل، وقراراته المفتوحة، واجتماعات ناديه وأنشطته القريبة، والجدول الأسبوعيّ للرئيس.',
    meetings: 'اجتماعات النادي بأنواعها. يُبرمج الاجتماع بجدول أعماله ومدعوّيه، ثمّ يُسجَّل انعقاده وحضوره وقراراته، ثمّ يعتمد الرئيس المحضر.',
    meeting: 'محضر الاجتماع: جدول الأعمال وما دار فيه، والحضور والنصاب، والقرارات. كلّ قرار يصير مهمّة لمسؤوله بأجلها في «متابعة المتربّين».',
    activities: 'رزنامة أنشطة النادي كلّها، بما فيها الميدانية (أوتاد). منها يعتمد الرئيس ما اقتُرح، ويرى ما يحتاج انتباهه.',
    activity: 'بطاقة النشاط: طريقة واحدة لكلّ المشاريع. تمرّ بمراحلها (مقترح، معتمد، منفّذ، مقيَّم)، وسطر «الخطوة التالية» يقول ما بقي ومن صاحبه.',
    awtad: 'النشاطات الميدانية والرحلات: المشاركون وأذونات الأولياء، والمؤطّرون، والبرنامج، والتعداد. والمبيت والمخيّم يُعتمدان على مرحلتين.',
    sabili: 'أضف الأماكن التي تستضيفكم، ثمّ حدّد لكلّ مكان موعدًا. قبل الموعد بأسبوع يذكّرك التطبيق بالتواصل مع الإدارة، وبعده تسجّل كم حضر وكيف كانت الزيارة. والزيارات بلا وقت مشروط: إن توقّفت لظرف فأوقفها من أسفل الصفحة، ثمّ استأنفها متى تيسّر.',
    sab_visit: 'قبل الزيارة: الموعد والمادّة والفريق. وبعدها: كم حضر، وكيف كان الاستقبال والمكان والجلسة، وما انطباعكم. ولا تُكتب أسماء الحاضرين.',
    nour: 'أضف المركز بتاريخيه، واضبط أيّامه في الأسبوع، ثمّ متربّيه من الأفواج والحلقات أو من خارجها، ثمّ موادّه. وسجّل كلّ يوم: الحضور والتسميع ومن برز. و«المتابعة» تريك حال كلّ متربٍّ، وتضمّ منها إلى فوج من رغب بإذن وليّه.',
    creports: 'تقارير المكتب الشهرية: كلّ مسؤول يرفع تقريره إلى رئيس النادي، فيجمعها الرئيس في التقرير العامّ إلى المتابع المركزي.',
    creport: 'التقرير الشهريّ: أرقامه تُحسب ممّا سُجّل في مُرتقى، ويكتب صاحبه الباقي، ثمّ يرفعه.',
    ceval: 'تقييم النادي كلّ ثلاثة أشهر في خمسة مجالات بسلّم واحد: ممتاز، جيّد، مقبول، يحتاج معالجة. يقدّر الرئيس ويعلّل، ويعتمد المتابع المركزي. و«انتظام الحصص» يُحسب من أوّل حصّة لكلّ فوج، بلا العطل ولا الحصص التي عُرف سبب عدم انعقادها.',
    tg: 'سجلّ الإعلام: المنشورات من الفكرة إلى النشر في القناة، مرتبطة بالأنشطة. ولا تُنشر صور الأشخاص قبل موافقة الأولياء.',
    duty: 'المداومة: جدولها، وفتحها وإغلاقها، والزوّار، والأعطال التي تصير مهامّ. ومن كلّفه رئيس النادي أو مسؤول الإدارة يستلم فيها الحضور والتقارير، بالعدد دون أسماء.',
    guide: 'دليل النادي: مرجع الصفات والمهامّ والمعايير. تحرّره الإدارة ويُحفظ سجلّ تعديلاته.',
    alerts: 'ملاحظة يرسلها المسؤول إلى من دونه بزرّ «نبّه» في أعلى صفحة الفوج والحصّة والحلقة والنشاط. لا يراها غيرهما، وتبقى في «مهامّي» عند صاحبها حتّى يعالجها.',
    tasks: 'المهامّ المسندة: متابعة المتربّين، وقرارات الاجتماعات، وتوجيهات الخليّة، وخطط التحسين. تُغلق بنتيجتها.',
    cell: 'الخليّة: متابعة الأفواج وتقرير المتابعة الشهريّ بدورته من متابع النادي إلى الرئيس إلى المتابع المركزي.',
    visits: 'النزول الميدانيّ: استمارة تقيس اللقاء والمربّي والمتربّين بسلّم واحد من أربع درجات.',
    access: 'الصلاحيات: لكلّ شخص صفته ونطاقه. ابدأ بقالب جاهز ثمّ عدّل ما يلزم.' };
  M.hooks.pageHelp = (k) => HELP[k] || null;
})();

/* ===================== «نبّه» =====================
   ملاحظة من المسؤول إلى من دونه، من الصفحة التي رآها فيها. تصل صاحبها وحده في «مهامّي» وبإشعار، ويرى المرسِل: هل قُرئت؟ وهل عولجت؟
   والرقم يضيفه صاحبه باختياره، فيراه من يحقّ له أن ينبّهه. والقاعدة تفرض ذلك كلّه في الخادم (web-src/alerts.sql). */
(() => {
  const M = Murtaqa, O = M.office;
  const { esc, $, $$, icon, toast, modal, select, area, vals } = M;
  const st = () => M.state, me = () => st().myId;
  const safe = (p) => Promise.resolve().then(p).catch(() => []);
  const RANK = [['admin', 7], ['followup', 6], ['awtad_lead', 5], ['club_manager', 4], ['club_followup', 3], ['module_lead', 3], ['quran_head', 3],
    ...['mentor', 'circle_teacher', 'secretary', 'activities', 'media', 'sabili_lead', 'training', 'duty'].map(r => [r, 2]), ['assistant', 1]];
  const rolesRaw = (a) => Array.isArray(a?.roles) && a.roles.length ? a.roles : [a?.role || 'mentor'];
  const rank = (rs) => (RANK.find(([r]) => rs.includes(r)) || [, 0])[1];
  const clubsOf = (a, cs) => new Set([a.club_id, ...(a.group_ids || []).map(g => st().groups.find(x => x.id === g)?.club_id),
    ...(rolesRaw(a).includes('circle_teacher') ? a.circle_ids || [] : []).map(c => cs.find(x => x.id === c)?.club_id)].filter(Boolean));
  /* من لي أن أنبّهه: بالتسلسل. المركز إلى رئيس النادي ومتابعه (ومن دونهما إن لم يكن للنادي رئيس ولا متابع)، ورئيس النادي ومتابعه إلى ناديهما، والمربّي إلى مساعده */
  async function people() {
    if (!M.alertsOn() || st().suspended) return [];
    const acc = (await safe(() => M.rowsOf('access'))).filter(a => a.status !== 'suspended'), f = acc.find(a => a.id === me()) || null;
    const fr = f ? rolesRaw(f) : [], rf = st().admin ? 7 : f ? rank(fr) : 0;
    if (!rf || (rf < 3 && !fr.includes('mentor'))) return [];
    const cs = acc.some(a => (a.circle_ids || []).length) ? await safe(() => M.rowsOf('circles')) : [];
    const led = new Set(acc.filter(a => rolesRaw(a).some(r => r === 'club_manager' || r === 'club_followup')).map(a => a.club_id).filter(Boolean));
    return acc.filter(a => a.id !== me() && a.name).map(a => ({ id: a.id, name: a.name, r: rolesRaw(a), g: a.group_ids || [], z: a.circle_ids || [], c: clubsOf(a, cs) })).filter(t => {
      const rt = rank(t.r), is = (r) => t.r.includes(r); if (!rt || rt >= rf) return false;
      if (rf >= 6) return rt >= 3 || ![...t.c].some(c => led.has(c));
      return (fr.includes('awtad_lead') && (is('club_manager') || is('activities')))
        || (fr.some(r => ['club_manager', 'club_followup', 'module_lead'].includes(r)) && !!f.club_id && t.c.has(f.club_id))
        || (fr.includes('quran_head') && is('circle_teacher') && !!f.club_id && t.c.has(f.club_id))
        || (fr.includes('module_lead') && !f.club_id && is('club_manager'))
        || (fr.includes('mentor') && is('assistant') && (f.group_ids || []).some(g => t.g.includes(g))); });
  }
  // الأقرب إلى الصفحة أوّلًا: مربّي الفوج، ومعلّم الحلقة، ثمّ متابع النادي ورئيسه
  const near = (l, x) => { const s = (t) => (x.group && t.g.includes(x.group) ? (t.r.includes('mentor') ? 9 : 7) : 0) + (x.circle && t.z.includes(x.circle) ? 9 : 0)
      + (x.act && t.r.includes('activities') && t.c.has(x.club) ? 8 : 0) + (x.club && t.c.has(x.club) ? (x.group && t.r.includes('club_followup') ? 5 : t.r.includes('club_manager') ? 4 : t.r.includes('club_followup') ? 3 : 1) : 0);
    return l.map(t => ({ ...t, s: s(t) })).sort((a, b) => b.s - a.s || a.name.localeCompare(b.name, 'ar')); };
  const roleT = (t) => M.ROLE_ORDER.filter(r => t.r.includes(r) && r !== 'raheel' && (r !== 'club_manager' || !t.r.includes('club_deputy'))).map(r => M.ROLES[r]).join('، ') + ([...t.c].length === 1 && (st().admin || M.has('followup') || M.has('awtad_lead')) ? ' · ' + M.clubName([...t.c][0]) : '');
  const call = (ph) => { const n = M.waNum(ph); return !n ? '' : `<a class="btn btn-2 btn-s" href="https://wa.me/${n}" target="_blank" rel="noopener">واتساب</a> <a class="btn btn-2 btn-s" href="tel:${esc(String(ph).replace(/[^\d+]/g, ''))}">اتّصال</a>`; };
  const phones = async () => new Map((await safe(() => M.rowsOf('contacts'))).map(c => [c.id, c.phone]));

  async function nudge(x = {}) {
    const [l0, ph] = await Promise.all([people(), phones()]), l = near(l0, x);
    if (!l.length) return toast('لا أحد دونك في التسلسل له حساب بعد', 'err');
    modal({ title: 'نبّه', draft: 'nudge|' + (x.a || x.v || ''),
      body: (x.t ? `<p class="muted" style="margin:0 0 .6rem">بخصوص: <b>${esc(x.t)}</b></p>` : '') + select('إلى', 'who', l.map(t => ({ v: t.id, t: `${t.name} (${roleT(t)})` })), l[0].id)
        + area('الملاحظة', 'text', '', 'ما الذي رأيته؟ وما المطلوب؟') + '<p class="muted" style="margin:.2rem 0 0;font-size:var(--t1)">تصل إليه وحده، ولا يراها زملاؤه. وترى أنت: هل قرأها؟ وهل عالجها؟</p><div class="al-call"></div>',
      actions: [{ label: 'أرسل', run: async (b) => {
        const v = vals(b), to = l.find(t => t.id === v.who), text = String(v.text || '').trim();
        if (!to) throw new Error('اختر من تنبّهه'); if (!text) throw new Error('اكتب الملاحظة'); if (text.length > 1000) throw new Error('الملاحظة طويلة، اختصرها إلى ألف حرف');
        await M.docOf('alerts', M.uid()).set(M.clean({ to_id: to.id, to_name: to.name, by_id: me(), by_name: st().user.full_name, by_role: st().user.role_label, text,
          about: x.t ? { v: x.v, a: x.a || null, t: String(x.t).slice(0, 120) } : null, at: new Date().toISOString() }));
        toast('أُرسل إلى ' + to.name); if (st().view === 'alerts') { sessionStorage.setItem('tab_alerts', 'out'); M.render(); } } }],
      onOpen: (b) => { const w = $('[name=who]', b), paint = () => { const c = call(ph.get(w.value)); $('.al-call', b).innerHTML = c ? `<span>للأمر العاجل:</span> ${c}` : ''; }; w.addEventListener('change', paint); setTimeout(paint); } });
  }
  const state = (a) => a.done ? ['عولجت', 'ok'] : a.seen ? ['اطّلع عليها', ''] : ['لم تُقرأ بعد', 'warn'];
  const answer = (id, o) => M.mutate('alerts', id, (d) => { if (!d) throw new Error('سحب المرسِل هذا التنبيه'); return { ...d, seen: d.seen || M.today(), ...o }; });
  const canOpen = (a) => a.about?.v && M.allowedViews().includes(a.about.v);
  function open(a) {
    const end = (o, t) => async (b) => { const r = String(vals(b).reply || '').trim(); await answer(a.id, { ...o, ...(r ? { reply: r.slice(0, 500) } : {}) }); toast(t); M.render(); };
    modal({ title: 'ملاحظة من ' + a.by_name, body: `<p class="muted" style="margin:0 0 .5rem">${esc([a.by_role, O.dt(String(a.at).slice(0, 10))].filter(Boolean).join(' · '))}</p>
        <p class="al-t">${esc(a.text)}</p>${a.about?.t ? `<p style="margin:.5rem 0">بخصوص: ${canOpen(a) ? `<button type="button" class="btn-link" data-ab>${esc(a.about.t)}</button>` : `<b>${esc(a.about.t)}</b>`}</p>` : ''}`
        + (a.done ? '' : area('ردّك (اختياري)', 'reply', a.reply || '', 'ما الذي فعلته؟')),
      actions: a.done ? [] : [{ label: 'عالجتُها', run: end({ done: M.today() }, 'سُجّلت معالجتها') }, ...(a.seen ? [] : [{ label: 'اطّلعتُ', cls: 'btn-2', run: end({}, 'سُجّل اطّلاعك، وتبقى في «مهامّي» حتّى تعالجها') }])],
      onOpen: (b, close) => { const x = $('[data-ab]', b); if (x) x.onclick = () => { close(); M.go(a.about.v, a.about.a || null); }; } });
  }
  const byNew = (l) => l.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  async function due() {   // ما يظهر منها في «مهامّي»
    if (!M.alertsOn()) return [];
    const l = await safe(() => M.rowsOf('alerts')), old = (a, n) => String(a.at).slice(0, 10) <= M.daysAgo(n);
    return [...byNew(l.filter(a => a.to_id === me() && !a.done)).map(a => ({ g: 'note', t: a.text.length > 90 ? a.text.slice(0, 90) + '…' : a.text, s: `${a.by_name}${a.about?.t ? ' · ' + a.about.t : ''} · ${O.dt(String(a.at).slice(0, 10))}${a.seen ? ' · اطّلعتَ عليها' : ''}`, urg: a.seen ? '' : old(a, 3) ? 'bad' : 'warn', run: () => open(a) })),
      ...l.filter(a => a.by_id === me() && !a.seen && !a.done && old(a, 3)).map(a => ({ g: 'note', t: `لم يقرأ ${a.to_name} ملاحظتك بعد`, s: a.text.slice(0, 90), urg: 'warn', run: () => { sessionStorage.setItem('tab_alerts', 'out'); M.go('alerts'); } }))];
  }
  O.alertDue = due;

  const phoneAsk = async (done) => {
    const cur = (await M.oneOf('contacts', me()).catch(() => null))?.phone || '';
    modal({ title: 'رقمي للاتّصال', body: M.field('رقم الهاتف', 'phone', { type: 'tel', value: cur, placeholder: '0550 00 00 00' }) + '<p class="muted" style="margin:0;font-size:var(--t1)">اختياريّ. يراه من ينبّهك في التسلسل وحده، ليتّصل بك أو يراسلك في واتساب. واتركه فارغًا لحذفه.</p>',
      actions: [{ label: 'حفظ', run: async (b) => { const v = String(vals(b).phone || '').trim(), p = v && String(M.fixPhone(v) || '').replace(/[^\d+]/g, '');
        if (v && !/^\+?\d{9,15}$/.test(p)) throw new Error('الرقم غير صحيح');
        if (p) await M.docOf('contacts', me()).set({ phone: p }); else if (cur) await M.docOf('contacts', me()).delete();
        toast(p ? 'حُفظ رقمك' : 'حُذف رقمك'); done?.(); } }] });
  };
  // في «حسابي»: سطر واحد
  M.hooks.phoneCard = async (el) => {
    if (!M.alertsOn() || !st().user || !me()) return;
    const p = (await M.oneOf('contacts', me()).catch(() => null))?.phone; if (!el.isConnected) return;
    el.innerHTML = `<div class="card"><h3 style="margin:0 0 .3rem">رقمي للاتّصال</h3><p class="muted" style="margin:0 0 .5rem">${p ? `<span dir="ltr">${esc(p)}</span>` : 'لم تضفه.'} يراه من ينبّهك في التسلسل وحده.</p><button type="button" class="btn-2" style="width:100%">${p ? 'تغييره أو حذفه' : 'أضف رقمي'}</button></div>`;
    $('button', el).onclick = () => { el.closest('.more-sheet')?.remove(); phoneAsk(() => { if (st().view === 'alerts') M.render(); }); };
  };

  M.route('alerts', async (view) => {
    const [l, ph, ppl, mine] = await Promise.all([safe(() => M.rowsOf('alerts')), phones(), people(), M.oneOf('contacts', me()).catch(() => null)]);
    const inn = byNew(l.filter(a => a.to_id === me())), out = byNew(l.filter(a => a.by_id === me())), may = ppl.length > 0;
    const saved = sessionStorage.getItem('tab_alerts'), tab = saved === 'out' && (may || out.length) ? 'out' : saved === 'in' || inn.some(a => !a.done) || !may && !out.length ? 'in' : out.length ? 'out' : 'in';
    const rows = tab === 'in' ? inn : out;
    view.innerHTML = O.head('الملاحظات والتنبيهات', 'ملاحظة بينك وبين صاحبها وحده', may ? `<button id="al-new">${icon('send')} نبّه</button>` : '') + `
      <div class="tabs2">${[['in', 'وصلتني', inn], ...(may || out.length ? [['out', 'أرسلتُها', out]] : [])].map(([k, t, x]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}${x.some(a => !a.done) ? ` (${x.filter(a => !a.done).length})` : ''}</button>`).join('')}</div>
      ${rows.length ? `<div class="al-l">${rows.map(a => { const [s, c] = state(a); return `<article class="card"><header><div><b>${esc(tab === 'in' ? a.by_name : a.to_name)}</b> <small class="muted">${O.dt(String(a.at).slice(0, 10))}${a.about?.t ? ' · ' + esc(a.about.t) : ''}</small></div><span class="tag ${c}">${s}</span></header>
        <p class="al-t">${esc(a.text)}</p>${a.reply ? `<p class="al-r"><b>الردّ:</b> ${esc(a.reply)}</p>` : ''}
        ${tab === 'in' ? (a.done ? '' : `<div class="al-b"><button class="btn-s" data-op="${esc(a.id)}">الردّ</button></div>`)
          : a.done ? '' : `<div class="al-b">${call(ph.get(a.to_id))} <button class="btn-link bad" data-rm="${esc(a.id)}">سحبها</button></div>`}</article>`; }).join('')}</div>`
        : `<div class="card">${O.empty(tab === 'in' ? 'لا ملاحظات وصلتك' : 'لم ترسل ملاحظة بعد', tab === 'in' ? 'ما ينبّهك إليه مسؤولك يظهر هنا وفي «مهامّي».' : 'حين ترى ما يحتاج إلى تنبيه في فوج أو حصّة أو حلقة، اضغط «نبّه» في أعلى صفحتها.')}</div>`}
      <div class="card flat al-me"><span>رقمي للاتّصال: ${mine?.phone ? `<b dir="ltr">${esc(mine.phone)}</b>` : 'لم تضفه (اختياريّ)'}</span><button class="btn-link" id="al-ph">${mine?.phone ? 'تغييره' : 'أضفه'}</button></div>`;
    $$('[data-t]', view).forEach(b => b.onclick = () => { sessionStorage.setItem('tab_alerts', b.dataset.t); M.render(); });
    if ($('#al-new', view)) $('#al-new', view).onclick = () => nudge();
    $('#al-ph', view).onclick = () => phoneAsk(() => M.render());
    $$('[data-op]', view).forEach(b => b.onclick = () => open(inn.find(a => a.id === b.dataset.op)));
    $$('[data-rm]', view).forEach(b => b.onclick = async () => { if (!(await M.confirmBox('سحب هذه الملاحظة؟ تختفي عندك وعند من أُرسلت إليه.', { yes: 'اسحبها' }))) return;
      await M.docOf('alerts', b.dataset.rm).delete(); toast('سُحبت'); M.render(); });
  });

  // زرّ «نبّه» في أعلى الصفحات التي تُرى فيها الملاحظات، لمن دونه أحد
  const one = (c, id) => M.oneOf(c, id).catch(() => null), clubOfG = (g) => st().groups.find(x => x.id === g)?.club_id || null;
  const g = (id) => ({ group: id, club: clubOfG(id) }), z = async (id) => ({ circle: id, club: (await one('circles', id))?.club_id });
  const CTX = { group: g, monthly: g, parents: (a) => a ? g(a) : {}, session: async (a) => g((await one('sessions', a))?.group_id), zad_session: async (a) => z((await one('circle_sessions', a))?.circle_id),
    zad_student: async (a) => z((await one('students', a))?.circle_id), activity: async (a) => ({ act: 1, club: (await one('activities', a))?.club_id }), meeting: async (a) => ({ club: (await one('meetings', a))?.club_id }) };
  for (const k of ['cell_report', 'creport', 'club_monthly', 'ready', 'ceval']) CTX[k] = (a) => ({ club: st().clubs.find(c => String(a || '').split('|').includes(c.id))?.id || sessionStorage.getItem('mq-oclub') || st().user?.club_id });
  M.hooks.nudge = async (view, k, a) => {
    if (!CTX[k] || !M.alertsOn()) return;
    const h = $('.phead', view), t = $('h1', h)?.textContent.trim(); if (!h || !(await people()).length || !h.isConnected || $('[data-nudge]', h)) return;
    let sp = $('.sp', h); if (!sp) { sp = document.createElement('div'); sp.className = 'sp'; h.appendChild(sp); }
    sp.insertAdjacentHTML('beforeend', `<button type="button" class="btn-2" data-nudge>${icon('send')} نبّه</button>`);
    $('[data-nudge]', h).onclick = async () => nudge({ ...(await CTX[k](a)), v: k, a: a || null, t });
  };
  // ومن ملفّ المتربّي أو الشخص المفتوح في نافذة
  M.hooks.nudgeFoot = async (x) => {
    const f = $('#modal-root .foot'); if (!f || !M.alertsOn() || !(await people()).length || !f.isConnected) return;
    f.insertAdjacentHTML('afterbegin', '<button type="button" class="btn-2" data-nudge>نبّه</button>');
    $('[data-nudge]', f).onclick = () => nudge({ ...g(x.group), v: 'group', a: x.group, t: x.t });
  };
  M.nudge = nudge;
})();
