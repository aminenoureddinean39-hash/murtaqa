/* مُرتقى — الإدخال الجماعيّ للأفواج والمتربّين، وللحلقات القرآنيّة وطلبتها
   يلصق المستخدم قائمة من Excel أو من رسالة، فيقرؤها التطبيق ويعرضها عليه: ما الذي سيُضاف، وما المكرّر، وما ينقصه بيان.
   ولا يُحفظ شيء قبل موافقته، ويمكنه التراجع عن الدفعة بعد حفظها مباشرة. */
(() => {
  const M = Murtaqa;
  const { esc, $, $$, icon, toast, modal, today } = M;
  const MAX = 500, LEVELS = ['بنيان', 'رواسي', 'رسوخ'];
  const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

  // الأداة مفتوحة في المنظومة الأولى (main) وفي منظومات العرض (معرّفها يبدأ بـ demo)، ومغلقة في غيرهما
  const on = () => window.MURTAQA_LABS === true || /^(main$|demo)/.test(window.MurtaqaCloud?.orgId?.() || '');

  /* ---------- القراءة ---------- */
  const tidy = (v) => String(v ?? '').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').replace(/[\s\u00A0]+/g, ' ').trim();
  const latin = (v) => String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  // للمقارنة وحدها: تُهمل الحركات والهمزات والتاء المربوطة، فلا يضيع اسمٌ بسبب رسمه
  const norm = (v) => tidy(v).replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
  // أسماء شائعة لا تكون ألقابًا في الغالب: تكشف السطر الذي كُتب لقبه أوّلًا، فيُنبَّه إليه ولا يُغيَّر وحده
  const GIVEN = new Set('محمد احمد محمود مصطفى علي عمر عثمان حمزة بلال انس ياسين يوسف ابراهيم اسماعيل اسحاق يعقوب ادم نوح ايوب يونس هارون موسى عيسى زكريا يحيى داود سليمان صالح هود حسن حسين حسام وائل هيثم مؤيد معاذ سعد سعيد خالد طارق زياد زيد اسامة اسلام ايمن امين اكرم اشرف انيس بشير جمال كمال كريم رياض رمزي رضا رشيد سفيان سامي سمير شعيب صابر صهيب طه عادل عاصم عبدالله عبدالرحمن عبدالرحمان عبدالقادر عبدالرؤوف عبدالحق عبدالجبار عبدالحميد عبدالعزيز عبدالكريم عبدالمالك عبدالنور عبدالهادي عبدالباسط عبدالحكيم عبدالوهاب عبدالغني عبدالسلام فارس فراس فؤاد قصي لقمان لزهاري مازن مالك مراد مروان معتز معتصم منير مهدي نبيل نضال نذير وسيم وليد ياسر البراء الطيب الطاهر العيد الامين البشير'.split(' ').map(x => norm(x)));
  const lastFirst = (v) => { const w = normName(v).replace(/(^| )\S+ الدين(?= |$)/g, '$1' + norm('محمد')).split(' ').filter(Boolean); return w.length > 1 && !GIVEN.has(w[0]) && GIVEN.has(w[w.length - 1]); };
  const normName = (v) => norm(v).replace(/(^| )ابن(?= )/g, '$1بن').replace(/(^| )عبد (?=ال)/g, '$1عبد');
  const normGroup = (v) => normName(v).replace(/^(ال)?(فوج|حلقه) /, '');
  const normClub = (v) => norm(v).replace(/^(ال)?نادي /, '');

  function cells(text, sep) {
    const out = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"' && sep && !cur.trim()) { q = true; cur = ''; }
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); out.push(row); row = []; cur = ''; }
      else cur += c;
    }
    row.push(cur); out.push(row);
    return out.map(r => r.map(tidy)).filter(r => r.some(Boolean));
  }
  function read(text) {
    const t = String(text || '').replace(/\r\n?/g, '\n');
    const lines = t.split('\n').filter(l => l.trim());
    const most = (c) => lines.length && lines.filter(l => l.includes(c)).length * 2 >= lines.length;
    const sep = ['\t', ';', '؛', ',', '،'].find(most) || null;
    let rows = cells(t, sep);
    // أسماء في سطر واحد تفصلها الفواصل: كلّ اسم صفّ
    if (rows.length === 1 && rows[0].length > 2 && !/[\d٠-٩]/.test(rows[0].join(''))) rows = rows[0].filter(Boolean).map(x => [x]);
    const w = Math.max(0, ...rows.map(r => r.length));
    rows = rows.map(r => [...r, ...Array(w - r.length).fill('')]);
    const keep = Array.from({ length: w }, (_, i) => i).filter(i => rows.some(r => r[i]));
    return rows.map(r => keep.map(i => r[i]));
  }

  const isDay = (v) => { const n = norm(v).replace(/^يوم /, ''); return DAYS.find(d => { const x = norm(d); return x === n || x.replace(/^ال/, '') === n; }) || null; };
  const isLevel = (v) => LEVELS.find(l => norm(l) === norm(v)) || null;
  const isGender = (v) => { const n = norm(v); return ['ذكور', 'ذكر', 'بنين', 'اولاد'].includes(n) ? 'ذكور' : ['اناث', 'انثي', 'بنات'].includes(n) ? 'إناث' : null; };
  const phone = (v) => { let d = latin(v).replace(/[^\d+]/g, ''); if (/^[567]\d{8}$/.test(d)) d = '0' + d; return d || null; };   // Excel يحذف الصفر الأوّل
  const isPhone = (v) => /^\+?\d{8,15}$/.test(phone(v) || '') && !/[A-Za-z\u0621-\u064A]/.test(v) && !date(v);
  function date(v) {
    const s = latin(v).trim(); let y, m, d;
    let x = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s); if (x) [, y, m, d] = x.map(Number);
    else { x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(s); if (!x) return null; [, d, m, y] = x.map(Number); if (y < 100) y += 2000; }
    const t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
    const iso = t.toISOString().slice(0, 10);
    return y >= 1940 && iso <= today() ? iso : null;
  }
  // ترقيم القوائم: «1- أحمد»، «٢) سالم»، «• عمر»
  const unlist = (v) => tidy(v).replace(/^(?:[\d٠-٩]{1,3}\s*[-–.):/ـ]\s*|[-–•*▪◦✓✔✅]\s*)+/, '').trim();

  /* ---------- الأعمدة ---------- */
  const F = {
    members: [
      { k: 'full_name', t: 'الاسم واللقب', h: ['الاسم', 'الاسم الكامل', 'الاسم واللقب', 'الاسم و اللقب', 'اللقب والاسم', 'اللقب و الاسم', 'الأسماء', 'اسم المتربي', 'المتربي', 'اسم الراحلة', 'الراحلة', 'اسم الفرد', 'اسم الطالب'] },
      { k: 'last_name', t: 'اللقب (في عمود وحده)', h: ['اللقب'] },
      { k: 'group', t: 'الفوج', h: ['الفوج', 'اسم الفوج', 'المجموعة'] },
      { k: 'club', t: 'النادي', h: ['النادي', 'اسم النادي'] },
      { k: 'birth_date', t: 'تاريخ الميلاد', h: ['تاريخ الميلاد', 'الميلاد', 'تاريخ الازدياد'] },
      { k: 'school_level', t: 'المستوى الدراسي', h: ['المستوى الدراسي', 'المستوى', 'السنة الدراسية', 'القسم'] },
      { k: 'guardian_name', t: 'اسم الوليّ', h: ['اسم الولي', 'الولي', 'ولي الأمر'] },
      { k: 'guardian_phone', t: 'هاتف الوليّ', h: ['هاتف الولي', 'رقم الولي', 'رقم هاتف الولي'] },
      { k: 'phone', t: 'هاتف المتربّي', h: ['الهاتف', 'هاتف المتربي', 'هاتف الراحلة', 'رقم الهاتف'] },
      { k: 'address', t: 'العنوان', h: ['العنوان', 'السكن', 'الحي'] },
      { k: 'notes', t: 'ملاحظات', h: ['ملاحظات', 'ملاحظة'] }
    ],
    groups: [
      { k: 'name', t: 'اسم الفوج', h: ['الفوج', 'اسم الفوج', 'الاسم'] },
      { k: 'club', t: 'النادي', h: ['النادي', 'اسم النادي'] },
      { k: 'level', t: 'المستوى', h: ['المستوى'] },
      { k: 'gender', t: 'الجنس', h: ['الجنس'] },
      { k: 'meeting_day', t: 'يوم اللقاء', h: ['يوم اللقاء', 'اليوم', 'يوم الحصة'] },
      { k: 'meeting_time', t: 'الساعة', h: ['الساعة', 'التوقيت', 'الوقت', 'ساعة اللقاء'] },
      { k: 'place', t: 'المكان', h: ['المكان', 'المقر', 'مكان اللقاء'] },
      { k: 'mentor', t: 'المربّي', h: ['المربي', 'اسم المربي'] },
      { k: 'notes', t: 'ملاحظات', h: ['ملاحظات', 'ملاحظة'] }
    ]
  };
  F.students = [
    { k: 'full_name', t: 'الاسم واللقب', h: [...F.members[0].h, 'الملتحق', 'اسم الملتحق', 'التلميذ', 'اسم التلميذ'] },
    F.members[1],
    { k: 'group', t: 'الحلقة', h: ['الحلقة', 'اسم الحلقة'] },
    { k: 'club', t: 'النادي', h: ['النادي', 'اسم النادي'] },
    F.members.find(f => f.k === 'birth_date'), F.members.find(f => f.k === 'guardian_phone'),
    { k: 'memorized', t: 'المحفوظ عند الالتحاق', h: ['المحفوظ', 'الحفظ', 'مقدار الحفظ', 'المحفوظ عند الالتحاق'] },
    { k: 'notes', t: 'ملاحظات', h: ['ملاحظات', 'ملاحظة'] }
  ];
  F.circles = [
    { k: 'name', t: 'اسم الحلقة', h: ['الحلقة', 'اسم الحلقة', 'الاسم'] },
    { k: 'club', t: 'النادي', h: ['النادي', 'اسم النادي'] },
    { k: 'mentor', t: 'المعلّم', h: ['المعلم', 'اسم المعلم', 'الشيخ', 'المحفظ', 'المدرس'] },
    { k: 'riwaya', t: 'الرواية', h: ['الرواية'] },
    { k: 'meeting_day', t: 'الأيّام', h: ['الأيام', 'اليوم', 'أيام الحلقة', 'يوم الحلقة'] },
    { k: 'meeting_time', t: 'التوقيت', h: ['الساعة', 'التوقيت', 'الوقت'] },
    { k: 'place', t: 'المكان', h: ['المكان', 'المقر', 'المسجد'] },
    { k: 'notes', t: 'ملاحظات', h: ['ملاحظات', 'ملاحظة'] }
  ];
  // قائمة أشخاص في فوج أو حلقة، أو قائمة أفواج أو حلقات في نادٍ
  const ppl = (k) => k === 'members' || k === 'students', qur = (k) => k === 'circles' || k === 'students';
  let circ = [];   // الحلقات التي يكتب فيها المستخدم، تُحمَّل عند الفتح
  const isRiwaya = (v) => /ورش/.test(norm(v)) ? 'ورش' : /حفص/.test(norm(v)) ? 'حفص' : null;
  for (const k in F) for (const f of F[k]) f.hn = f.h.map(norm);
  const SERIAL = ['الرقم', 'رقم', 'ر', 'ت', 'ن', '#', 'العدد', 'الترتيب'].map(norm);

  const HLAST = ['اللقب والاسم', 'اللقب و الاسم'].map(norm);
  function columns(kind, rows) {
    const head = rows[0].map(norm), found = head.map(h => F[kind].find(f => f.hn.includes(h))?.k || (SERIAL.includes(h) ? '-' : ''));
    const named = found.filter(x => x && x !== '-').length;
    // سطر العناوين: عنوانان معروفان، أو عنوان واحد في قائمة من عمود أو عمودين
    if (named >= 2 || (named && rows[0].length <= 2)) {
      const used = new Set();
      return { head: true, flip: head.some(h => HLAST.includes(h)), map: found.map(k => { if (!k || k === '-' || used.has(k)) return '-'; used.add(k); return k; }) };
    }
    const map = rows[0].map(() => ''), used = new Set();
    const give = (i, k) => { if (!map[i] && !used.has(k)) { map[i] = k; used.add(k); } };
    const vals = (i) => rows.map(r => r[i]).filter(Boolean), many = (i, fn) => { const v = vals(i); return v.length && v.filter(fn).length * 2 > v.length; };
    const gset = new Set((qur(kind) ? circ : M.state.groups).map(g => normGroup(g.name))), cset = new Set(M.state.clubs.map(c => normClub(c.name)));
    rows[0].forEach((_, i) => {
      if (many(i, v => /^[\d٠-٩]{1,3}$/.test(v)) && !(!ppl(kind) && i > 0)) map[i] = '-';
      else if (many(i, v => cset.has(normClub(v)))) give(i, 'club');
      else if (ppl(kind)) {
        if (many(i, date)) give(i, 'birth_date');
        else if (many(i, isPhone)) give(i, used.has('guardian_phone') && kind === 'members' ? 'phone' : 'guardian_phone');
        else if (many(i, v => gset.has(normGroup(v)))) give(i, 'group');
        else if (kind === 'members' && many(i, v => /سنه|ابتدايي|متوسط|ثانوي|جامع/.test(norm(v)))) give(i, 'school_level');
      } else if (kind === 'circles' && many(i, isRiwaya)) give(i, 'riwaya');
      else if (kind === 'circles' && many(i, v => M.daysIn(v).length)) give(i, 'meeting_day');
      else if (kind === 'groups' && many(i, isLevel)) give(i, 'level');
      else if (kind === 'groups' && many(i, isGender)) give(i, 'gender');
      else if (many(i, isDay)) give(i, 'meeting_day');
      else if (many(i, v => /^\d{1,2}([:.hس]\d{0,2})?$|^بعد |^قبل /.test(latin(v)))) give(i, 'meeting_time');
    });
    const rest = map.map((k, i) => k ? -1 : i).filter(i => i >= 0);
    if (rest.length) give(rest[0], ppl(kind) ? 'full_name' : 'name');
    if (kind === 'circles' && rest.length > 1) give(rest[1], 'mentor');
    return { head: false, map: map.map(k => k || '-') };
  }

  /* ---------- الفحص ---------- */
  const cap = (v, n) => (tidy(v).slice(0, n) || null);
  const usableGroups = () => M.state.groups.filter(g => M.canAddMember(g.id) && !M.clubOff(g.club_id));
  const usableClubs = (kind) => M.liveClubs().filter(c => kind === 'circles' ? M.canCircle(c.id) : M.canAddGroup(c.id));
  const parents = (kind) => kind === 'students' ? circ : usableGroups();
  const seePriv = (kind, id) => kind === 'students' ? M.canSeeStudent(circ.find(c => c.id === id)) : M.canSeePrivate(id);

  function check(D, exist) {
    const Q = qur(D.kind), W = Q ? 'حلقته' : 'فوجه', from = parents(D.kind);
    const col = Object.fromEntries(D.map.map((k, i) => [k, i]).filter(([k]) => k !== '-'));
    const body = D.head ? D.rows.slice(1) : D.rows, at = (r, k) => col[k] === undefined ? '' : r[col[k]];
    const need = new Map(), seen = new Set(), out = [];
    const clubBy = (v) => { const hit = usableClubs(D.kind).filter(c => normClub(c.name) === normClub(v)); return hit.length === 1 ? hit[0].id : null; };
    body.forEach((r, i) => {
      const x = { i, warn: [], bad: '', data: {} };
      if (ppl(D.kind)) {
        let name = [unlist(at(r, 'full_name')), tidy(at(r, 'last_name'))].filter(Boolean).join(' ').slice(0, 120);
        for (let k = (D.flip ? 1 : 0) + (D.turn?.[i] || 0); k > 0; k--) name = M.turnName(name);
        x.last = lastFirst(name);
        x.title = name; const gt = tidy(at(r, 'group')), ct = tidy(at(r, 'club'));
        let gid = null;
        if (gt) {
          const key = 'g|' + normGroup(gt) + '|' + normClub(ct);
          const cs = from.filter(g => normGroup(g.name) === normGroup(gt) && (!ct || normClub(M.clubName(g.club_id)) === normClub(ct)));
          if (cs.length === 1) gid = cs[0].id;
          else { need.set(key, { key, label: gt + (ct ? ' · ' + ct : ''), many: cs.length > 1, opts: cs.length > 1 ? cs : from }); gid = D.pick[key] || null; if (gid === 'skip') { x.skip = 1; gid = null; } }
        } else gid = D.group || null;
        if (gid && !from.some(g => g.id === gid)) gid = null;
        x.gid = gid;
        if (!name) x.bad = 'بلا اسم';
        else if ((name.match(/\p{L}/gu) || []).length < 2) x.bad = 'ليس اسمًا';
        else if (/\p{N}/u.test(name)) x.bad = 'في الاسم أرقام';
        else if (gid && !Q && M.groupOff(M.state.groups.find(g => g.id === gid))) x.bad = 'فوجه متوقّف';
        else if (x.skip) x.bad = 'تركتَ ' + W;
        else if (!gid) x.bad = gt ? `اختر ${W} أعلاه` : Q ? 'لم تُحدَّد حلقته' : 'لم يُحدَّد فوجه';
        else {
          const id = gid + '|' + normName(name);
          if (exist.has(id)) x.bad = Q ? 'مسجَّل في الحلقة من قبل' : 'مسجَّل في الفوج من قبل';
          else if (seen.has(id)) x.bad = 'مكرّر في القائمة';
          else { seen.add(id); if (exist.names.has(normName(name))) x.warn.push(Q ? 'الاسم نفسه في حلقة أخرى' : 'الاسم نفسه في فوج آخر'); }
          if (!x.bad && exist.keys?.has(gid + '|' + M.personKey(name))) { x.rev = 1; x.warn.push(Q ? 'في الحلقة بترتيب معكوس، فلم يُختر' : 'في الفوج بترتيب معكوس، فلم يُختر'); }
          if (!name.includes(' ')) x.warn.push('اسم بلا لقب');
          else if (x.last) x.warn.push('لعلّ اللقب مكتوب أوّلًا');
        }
        const bd = tidy(at(r, 'birth_date')); let iso = bd ? date(bd) : null;
        if (iso && (iso > M.yearsAgo(3) || iso < M.yearsAgo(99))) { iso = null; x.warn.push('تاريخ الميلاد غير معقول، يُترك فارغًا'); }
        else if (bd && !iso) x.warn.push('تاريخ الميلاد غير مقروء، يُترك فارغًا');
        const ph = (k) => { const v = tidy(at(r, k)); if (!v) return null; const p = phone(v); if (!p || p.length < 8) x.warn.push('هاتف ناقص'); return p; };
        const priv = { birth_date: iso, guardian_phone: ph('guardian_phone'), phone: ph('phone'), address: cap(at(r, 'address'), 200) };
        if (gid && !seePriv(D.kind, gid)) { if (Object.values(priv).some(Boolean)) x.hidden = 1; for (const k in priv) priv[k] = null; }
        x.data = Q ? { full_name: name, circle_id: gid, birth_date: priv.birth_date, guardian_phone: priv.guardian_phone, memorized: cap(at(r, 'memorized'), 200), status: 'نشط', notes: cap(at(r, 'notes'), 2000) }
          : { full_name: name, group_id: gid, ...priv, school_level: cap(at(r, 'school_level'), 80), guardian_name: cap(at(r, 'guardian_name'), 120), notes: cap(at(r, 'notes'), 2000) };
      } else {
        const name = unlist(at(r, 'name')).slice(0, 120), ct = tidy(at(r, 'club')); x.title = name;
        let cid = null;
        if (ct) {
          cid = clubBy(ct); const key = 'c|' + normClub(ct);
          if (!cid) { need.set(key, { key, club: 1, label: ct, opts: usableClubs(D.kind) }); cid = D.pick[key] || null; if (cid === 'skip') { x.skip = 1; cid = null; } else if (cid === 'new') { x.newClub = ct; cid = 'new:' + normClub(ct); } }
        } else cid = D.club || null;
        const lv = tidy(at(r, 'level')), level = lv ? isLevel(lv) : D.level || null;
        x.cid = cid;
        if (!name) x.bad = 'بلا اسم';
        else if (x.skip) x.bad = Q ? 'تركتَ ناديها' : 'تركتَ ناديه';
        else if (!cid) x.bad = Q ? (ct ? 'اختر ناديها أعلاه' : 'لم يُحدَّد ناديها') : ct ? 'اختر ناديه أعلاه' : 'لم يُحدَّد ناديه';
        else if (!Q && !level) x.bad = lv ? `مستوى غير معروف: ${lv}` : 'لم يُحدَّد مستواه';
        else { const id = cid + '|' + normGroup(name); if (exist.has(id)) x.bad = Q ? 'موجودة في النادي من قبل' : 'موجود في النادي من قبل'; else if (seen.has(id)) x.bad = Q ? 'مكرّرة في القائمة' : 'مكرّر في القائمة'; else seen.add(id); }
        const dt = tidy(at(r, 'meeting_day')), day = Q ? cap(dt, 120) : dt ? isDay(dt) : null;
        if (dt && !day) x.warn.push('اليوم غير مقروء، يُترك فارغًا');
        if (Q && dt && !M.daysIn(dt).length) x.warn.push('لم تُعرف الأيّام، فلا تذكير بها');
        const gt = tidy(at(r, 'gender')), gender = gt ? isGender(gt) : 'ذكور';
        if (gt && !gender) x.warn.push('الجنس غير مقروء، سُجّل «ذكور»');
        const rt = tidy(at(r, 'riwaya')), rw = isRiwaya(rt); if (rt && !rw) x.warn.push('الرواية غير مقروءة، سُجّلت «ورش»');
        const tt = tidy(at(r, 'meeting_time')), time = tt ? M.softTime(tt) : null;
        if (tt && !time) x.warn.push('التوقيت غير مقروء، يُترك فارغًا');
        x.mentor = cap(unlist(at(r, 'mentor')), 120);
        x.data = Q ? { name, club_id: cid, teacher: x.mentor, riwaya: rw || 'ورش', day, time: cap(time, 40), place: cap(at(r, 'place'), 160), status: 'نشطة', notes: cap(at(r, 'notes'), 2000) }
          : { name, club_id: cid, level, gender: gender || 'ذكور', meeting_day: day, meeting_time: cap(time, 40), place: cap(at(r, 'place'), 160), status: 'نشط', notes: cap(at(r, 'notes'), 2000) };
      }
      x.off = D.off.has(i) || (!!x.rev && !D.yes?.has(i)); out.push(x);
    });
    return { rows: out, need: [...need.values()], go: out.filter(x => !x.bad && !x.off) };
  }
  // ما في القاعدة الآن، لا ما في الذاكرة: قد يكون غيري أضاف قبل لحظات
  async function existing(kind) {
    const list = await M.rowsOf(kind), s = new Set(list.map(m => ppl(kind) ? (m.group_id || m.circle_id) + '|' + normName(m.full_name) : m.club_id + '|' + normGroup(m.name)));
    s.names = new Set(ppl(kind) ? list.map(m => normName(m.full_name)) : []); s.list = list; if (ppl(kind)) s.keys = new Set(list.map(m => (m.group_id || m.circle_id) + '|' + M.personKey(m.full_name))); return s;
  }

  /* ---------- الواجهة ---------- */
  const T = { members: { t: 'إدخال المتربّين جماعيًّا', one: 'متربٍّ' }, groups: { t: 'إدخال الأفواج جماعيًّا', one: 'فوج' },
    students: { t: 'إدخال طلبة الحلقات جماعيًّا' }, circles: { t: 'إدخال الحلقات جماعيًّا' } };
  const cnt = (kind, n) => kind === 'members' ? M.memCount(n) : kind === 'students' ? M.countAr(n, 'طالب واحد', 'طالبان', 'طلبة', 'طالبًا') : kind === 'circles' ? M.countAr(n, 'حلقة واحدة', 'حلقتان', 'حلقات', 'حلقة') : M.countAr(n, 'فوج واحد', 'فوجان', 'أفواج', 'فوجًا');
  const drafts = {};   // ما لُصق ولم يُحفظ يبقى إن أُغلقت النافذة خطأً
  const opts = (list, cur, first) => `<option value="">${esc(first)}</option>` + list.map(o => `<option value="${esc(o.v)}" ${o.v === cur ? 'selected' : ''}>${esc(o.t)}</option>`).join('');
  const gOpts = (list) => list.map(g => ({ v: g.id, t: g.club_id ? `${g.name} · ${M.clubName(g.club_id)}` : g.name }));
  const SAMPLE = { members: ['الاسم واللقب', 'الفوج', 'النادي', 'تاريخ الميلاد', 'المستوى الدراسي', 'اسم الوليّ', 'هاتف الوليّ'],
    groups: ['الفوج', 'النادي', 'المستوى', 'يوم اللقاء', 'الساعة', 'المكان', 'المربّي'],
    students: ['الاسم واللقب', 'الحلقة', 'تاريخ الميلاد', 'هاتف الوليّ', 'المحفوظ عند الالتحاق'], circles: ['الحلقة', 'النادي', 'المعلّم', 'الرواية', 'الأيّام', 'التوقيت', 'المكان'] };

  async function open(kind, preset) {
    if (!on()) return;
    if (qur(kind)) circ = (await M.api.get('/circles')).filter(c => M.zadWrite(c) && c.status !== 'متوقّفة');
    const P = ppl(kind), one = kind === 'students' ? 'الحلقة' : 'الفوج', W = qur(kind) ? 'مكتوبة' : 'مكتوب';
    if (!(kind === 'members' ? M.canAddMembers() : kind === 'students' ? circ.length || M.canAddCircle() : kind === 'circles' ? M.canAddCircle() : M.canAddGroup())) return;
    if (kind === 'students' && !circ.length) return M.needFirst('circle', 'الطلبة في حلقات.', '#pane [data-bulk]');
    if (kind === 'members' && !usableGroups().length) return M.needFirst('group', 'المتربّون في أفواج.', '#bulk');
    const d = drafts[kind] ||= { text: '', group: '', club: '', level: '' };
    if (preset && parents(kind).some(g => g.id === preset)) d.group = preset;
    if (kind === 'members' && usableGroups().length === 1) d.group = usableGroups()[0].id;
    if (kind === 'students' && circ.length === 1) d.group = circ[0].id;   // معلّم حلقة واحدة
    modal({ title: T[kind].t, wide: true,
      body: `<div class="field"><label for="f_text">الصق القائمة هنا</label>
          <textarea id="f_text" name="text" style="min-height:11rem" placeholder="${P ? 'انسخ الأعمدة من Excel، أو اكتب اسمًا في كلّ سطر' : kind === 'circles' ? 'انسخ الأعمدة من Excel، أو اكتب حلقة في كلّ سطر' : 'انسخ الأعمدة من Excel، أو اكتب فوجًا في كلّ سطر'}">${esc(d.text)}</textarea></div>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin:-.2rem 0 .8rem"><label class="btn-2 btn-s" style="cursor:pointer">${icon('clip')} ملفّ CSV<input type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" data-file hidden></label>
          <button type="button" class="btn-link" data-tpl>تنزيل نموذج فارغ</button></div>
        ${P ? `<div class="field"><label for="f_group">إن لم ${qur(kind) ? 'تكن' : 'يكن'} ${one} ${W}${qur(kind) ? '' : 'ًا'} في القائمة، فالأسماء كلّها في</label><select id="f_group" name="group">${opts(gOpts(parents(kind)), d.group, `${one} ${W} في القائمة`)}</select></div>`
          : `<div class="row"><div class="field"><label for="f_club">النادي إن لم يُكتب</label><select id="f_club" name="club">${opts(usableClubs(kind).map(c => ({ v: c.id, t: c.name })), d.club, 'مكتوب في القائمة')}</select></div>
            ${kind === 'circles' ? '' : `<div class="field"><label for="f_level">المستوى إن لم يُكتب</label><select id="f_level" name="level">${opts(LEVELS.map(x => ({ v: x, t: x })), d.level, 'مكتوب في القائمة')}</select></div>`}</div>`}
        <p class="muted" style="font-size:var(--t2);margin:0">الأعمدة بأيّ ترتيب، وسطر العناوين يُعرف وحده. وسترى كلّ شيء قبل أن يُحفظ.</p>`,
      onOpen: (b) => {
        const keep = () => Object.assign(d, M.vals(b));
        b.addEventListener('input', keep); b.addEventListener('change', keep);
        $('[data-file]', b).onchange = async (e) => {
          const f = e.target.files[0]; if (!f) return;
          if (f.size > 2e6 || /\.xlsx?$/i.test(f.name)) return toast('افتح الملفّ في Excel وانسخ أعمدته، ثمّ الصقها هنا', 'err');
          const buf = await f.arrayBuffer(); let t = new TextDecoder('utf-8').decode(buf);
          if (t.includes('\uFFFD')) t = new TextDecoder('windows-1256').decode(buf);
          $('[name=text]', b).value = t; keep();
        };
        $('[data-tpl]', b).onclick = () => M.saveFile({ members: 'نموذج-المتربّين.csv', groups: 'نموذج-الأفواج.csv', students: 'نموذج-الطلبة.csv', circles: 'نموذج-الحلقات.csv' }[kind], '\uFEFF' + SAMPLE[kind].join(';') + '\r\n');
      },
      actions: [{ label: 'عرض القائمة', run: async (b) => {
        Object.assign(d, M.vals(b));
        const rows = read(d.text); if (!rows.length) throw new Error('الصق القائمة أوّلًا');
        if (rows.length > MAX + 1) throw new Error(`القائمة طويلة: ${rows.length} سطرًا. أدخلها على دفعات، في كلّ دفعة ${MAX} على الأكثر`);
        const D = { kind, rows, ...columns(kind, rows), group: d.group, club: d.club, level: d.level, pick: {}, off: new Set() };
        const ex = await existing(kind); setTimeout(() => review(D, ex));
      } }] });
  }

  function review(D, ex) {
    const kind = D.kind, P = ppl(kind), Q = qur(kind), par = Q ? 'الحلقة' : 'الفوج', nm = P ? 'full_name' : 'name';
    const draw = (b) => {
      const R = check(D, ex), skip = R.rows.length - R.go.length, hid = R.go.filter(x => x.hidden).length, warn = R.go.filter(x => x.warn.length).length;
      const shown = D.all ? R.rows : [...R.rows].sort((a, z) => (z.bad ? 1 : 0) - (a.bad ? 1 : 0) || a.i - z.i).slice(0, 60);
      const facts = (x) => (P ? [x.data.birth_date && M.dt(x.data.birth_date), x.data.school_level, x.data.guardian_name && 'وليّه ' + x.data.guardian_name, x.data.guardian_phone, x.data.phone, x.data.memorized && 'محفوظه ' + x.data.memorized]
        : Q ? [x.mentor && 'المعلّم ' + x.mentor, x.data.riwaya, x.data.day, x.data.time, x.data.place] : [x.data.level, x.data.gender === 'إناث' && 'إناث', x.data.meeting_day, x.data.meeting_time, x.data.place, x.mentor && 'المربّي ' + x.mentor]).filter(Boolean).join(' · ');
      const where = (x) => P ? (x.gid ? parents(kind).find(g => g.id === x.gid)?.name : '—') : x.newClub ? x.newClub + ' (جديد)' : x.cid ? M.clubName(x.cid) : '—';
      b.innerHTML = `
        <p style="margin-top:0" data-sum><b>${R.go.length ? 'سيُضاف ' + cnt(kind, R.go.length) : 'لا شيء يُضاف بعد'}</b>${skip ? ` <span class="muted">· يُترك ${skip}</span>` : ''}${warn ? ` <span class="muted">· فيه ملاحظة ${warn}</span>` : ''}</p>
        ${hid ? '<div class="msg">الهواتف والعناوين وتواريخ الميلاد لن تُحفظ: يكتبها ' + (Q ? 'معلّم الحلقة أو مدير المدرسة القرآنيّة' : 'مربّي الفوج') + ' أو رئيس النادي أو الإدارة.</div>' : ''}
        ${R.need.length ? `<div class="card flat" style="margin-bottom:.8rem"><h3 style="margin-top:0">${P ? (Q ? 'حلقات' : 'أفواج') + ' لم يعرفها التطبيق' : 'نوادٍ لم يعرفها التطبيق'}</h3>
          ${R.need.map(n => `<div class="field"><label>«${esc(n.label)}»${n.many ? ' <span class="muted">في أكثر من نادٍ</span>' : ''}</label><select data-need="${esc(n.key)}">
            ${opts([...(n.club ? n.opts.map(c => ({ v: c.id, t: c.name })) : gOpts(n.opts)), ...(n.club && M.canEditClubs() ? [{ v: 'new', t: '+ أنشئ ناديًا بهذا الاسم' }] : []), { v: 'skip', t: 'اتركه ولا تُدخله' }], D.pick[n.key], 'اختر')}</select></div>`).join('')}</div>` : ''}
        <details ${D.map.includes(nm) && D.map.filter(k => k === '-').length < 2 ? '' : 'open'} style="margin-bottom:.8rem"><summary>الأعمدة كما فهمها التطبيق</summary>
          <div class="grid g3" style="margin-top:.6rem">${D.map.map((k, i) => `<div class="field"><label>${esc(D.rows[D.head ? 1 : 0]?.[i] || D.rows[0][i] || 'عمود ' + (i + 1))}</label>
            <select data-col="${i}">${opts(F[kind].map(f => ({ v: f.k, t: f.t })), k, 'لا تُدخله')}</select></div>`).join('')}</div>
          <label style="display:flex;gap:.5rem;align-items:center;font-size:var(--t2)"><input type="checkbox" data-head style="width:auto" ${D.head ? 'checked' : ''}> السطر الأوّل عناوين</label></details>
        ${P ? `<label style="display:flex;gap:.5rem;align-items:center;margin-bottom:.6rem"><input type="checkbox" data-flip style="width:auto" ${D.flip ? 'checked' : ''}> اللقب مكتوب أوّلًا في القائمة كلّها، فاقلبها</label>` : ''}
        <div class="tw"><table class="lite"><thead><tr><th></th><th>${P ? 'الاسم' : par}</th><th>${P ? par : 'النادي'}</th><th>البيانات</th><th>الحال</th></tr></thead><tbody>
          ${shown.map(x => `<tr${x.bad || x.off ? ' style="opacity:.65"' : ''}><td><input type="checkbox" style="width:auto" data-row="${x.i}" aria-label="إدخال ${esc(x.title)}" ${x.bad ? 'disabled' : x.off ? '' : 'checked'}></td>
            <td><b>${esc(x.title || '—')}</b>${P && x.title.includes(' ') ? ` <button type="button" class="btn-link" data-turn1="${x.i}" aria-label="قلب ${esc(x.title)}">اقلب</button>` : ''}</td><td>${esc(where(x))}</td><td class="muted" style="font-size:var(--t1)">${esc(facts(x)) || '—'}</td>
            <td>${x.bad ? `<span class="tag bad">${esc(x.bad)}</span>` : x.warn.length ? `<span class="tag warn">${esc(x.warn.join('، '))}</span>` : '<span class="tag ok">جاهز</span>'}</td></tr>`).join('')}</tbody></table></div>
        ${shown.length < R.rows.length ? `<button type="button" class="btn-link" data-all>عرض الكلّ (${R.rows.length})</button>` : ''}`;
      $$('[data-need]', b).forEach(s => s.onchange = () => { D.pick[s.dataset.need] = s.value; draw(b); });
      $$('[data-col]', b).forEach(s => s.onchange = () => { const i = +s.dataset.col; D.map = D.map.map((k, j) => j === i ? s.value || '-' : k === s.value ? '-' : k); draw(b); });
      $$('[data-row]', b).forEach(c => c.onchange = () => { D.off[c.checked ? 'delete' : 'add'](+c.dataset.row); (D.yes ||= new Set())[c.checked ? 'add' : 'delete'](+c.dataset.row); draw(b); });
      $$('[data-turn1]', b).forEach(c => c.onclick = () => { (D.turn ||= {})[c.dataset.turn1] = (D.turn[c.dataset.turn1] || 0) + 1; draw(b); $(`[data-turn1="${c.dataset.turn1}"]`, b)?.focus(); });
      if ($('[data-flip]', b)) $('[data-flip]', b).onchange = (e) => { D.flip = e.target.checked; D.turn = {}; draw(b); };
      $('[data-head]', b).onchange = (e) => { D.head = e.target.checked; D.off.clear(); D.turn = {}; D.yes = null; draw(b); };
      if ($('[data-all]', b)) $('[data-all]', b).onclick = () => { D.all = 1; draw(b); };
      const save = $('[data-i="0"]', b.parentElement); if (save) { save.textContent = R.go.length ? `حفظ (${R.go.length})` : "حفظ"; save.disabled = !R.go.length; }
    };
    modal({ title: 'راجع قبل الحفظ', wide: true, body: '', onOpen: draw, actions: [
      { label: 'حفظ', run: async (b) => {
        const R = check(D, await existing(kind)); if (!R.go.length) throw new Error('لا شيء جديد يُضاف');
        const btn = $('[data-i="0"]', b.parentElement);
        const done = await save(kind, R.go, n => { btn.textContent = `حُفظ ${n} من ${R.go.length}…`; });
        delete drafts[kind]; await M.loadRefs(); M.render(); setTimeout(() => finish(kind, done));
      } },
      { label: 'رجوع', cls: 'btn-2', run: async () => { setTimeout(() => open(kind)); } }] });
  }

  async function save(kind, go, progress) {
    M.needWrite();
    const made = { [kind]: [] };
    if (kind === 'students') {
      if (go.some(x => !M.zadWrite(circ.find(c => c.id === x.gid)))) throw new Error('هذا خارج نطاق صلاحيتك');
      const items = go.map(x => ({ id: M.uid(), data: M.clean(x.data) }));
      await M.setMany('students', items, progress); made.students = items.map(i => i.id);
    } else if (kind === 'members') {
      if (!M.canAddMembers() || go.some(x => !M.canAddMember(x.gid))) throw new Error('هذا خارج نطاق صلاحيتك');
      const used = [...await M.rowsOf('members')], items = [];
      for (const x of go) { const code = await M.newCode(used); used.push({ code });
        items.push({ id: M.uid(), data: M.clean({ code, ...x.data, world_stage: 'الاستقامة الراشدة', join_date: today(), status: 'نشط' }) }); }
      await M.setMany('members', items, progress); made.members = items.map(i => i.id);
    } else {
      const fresh = new Map(go.filter(x => x.newClub).map(x => [x.cid, { id: M.uid(), data: { name: x.newClub.slice(0, 120) } }]));
      if (fresh.size && !M.canEditClubs()) throw new Error('إضافة النوادي للإدارة والمتابع المركزي');
      if (go.some(x => !x.newClub && !(kind === 'circles' ? M.canCircle : M.canAddGroup)(x.cid))) throw new Error('هذا خارج نطاق صلاحيتك');
      if (fresh.size) { await M.setMany('clubs', [...fresh.values()]); made.clubs = [...fresh.values()].map(c => c.id); }
      const items = go.map(x => ({ id: M.uid(), data: M.clean({ ...x.data, club_id: fresh.get(x.cid)?.id || x.cid }) }));
      await M.setMany(kind, items, progress); made[kind] = items.map(i => i.id);
      const staff = kind === 'circles' ? [] : go.map((x, i) => x.mentor && { id: M.uid(), data: { name: x.mentor, role: 'مربٍّ', group_id: items[i].id } }).filter(Boolean);
      if (staff.length) { await M.setMany('staff', staff); made.staff = staff.map(i => i.id); }
    }
    return made;
  }

  function finish(kind, made) {
    const n = made[kind].length, own = kind === 'members' && !M.seesAll() && !['club_manager', 'club_followup'].some(M.has),   // المربّي يضيف ولا يحذف
      can = !own && (ppl(kind) || kind === 'circles' || M.state.admin);   // حذف الأفواج للإدارة وحدها
    modal({ title: 'تمّ الحفظ', body: `<p style="margin-top:0">أُضيف <b>${cnt(kind, n)}</b>${made.staff ? `، ومعها أسماء ${made.staff.length} من المربّين` : ''}${made.clubs ? `، و${made.clubs.length === 1 ? 'نادٍ جديد' : made.clubs.length + ' نوادٍ جديدة'}` : ''}.</p>
        ${kind === 'groups' ? '<p>والخطوة التالية: أدخل المتربّين، ثمّ اكتب بريد كلّ مربٍّ في «الطاقم» ليُربط بفوجه.</p>' : ''}
        ${kind === 'circles' ? '<p>والخطوة التالية: أدخل الطلبة، ثمّ أسند كلّ حلقة إلى حساب معلّمها من «الصلاحيات».</p>' : ''}
        ${own ? '<p class="muted" style="margin-bottom:0;font-size:var(--t2)">إن دخل اسم خطأً فصحّحه من «تعديل»، أو اطلب حذفه من رئيس النادي.</p>' : ''}
        ${can ? '<p class="muted" style="margin-bottom:0;font-size:var(--t2)">إن أخطأت القائمة فتراجع الآن: يُحذف ما أُضيف في هذه الدفعة وحدها.</p>' : ''}`,
      actions: [...(kind === 'circles' ? [{ label: 'إدخال الطلبة', run: async () => { setTimeout(() => open('students')); } }] : []),
        ...(kind === 'groups' ? [{ label: 'إدخال المتربّين', run: async () => { setTimeout(() => open('members')); } }] : []),
        ...(can ? [{ label: 'تراجع عن الدفعة', cls: 'btn-danger', run: async () => {
          // لا يُتراجع عن شيء بدأ العمل عليه بعد حفظه
          const ids = new Set(made[kind]), ses = await M.rowsOf(qur(kind) ? 'circle_sessions' : 'sessions');
          const busy = kind === 'circles' ? ses.some(s => ids.has(s.circle_id)) || (await M.rowsOf('students')).some(m => ids.has(m.circle_id)) : ppl(kind) ? ses.some(s => Object.keys(s.rows || {}).some(k => ids.has(k)))
            : ses.some(s => ids.has(s.group_id)) || (await M.rowsOf('members')).some(m => ids.has(m.group_id));
          if (busy) throw new Error('بدأ العمل على هذه الدفعة، فلا يُتراجع عنها كلّها. احذف ما أخطأت فيه من «تعديل»');
          for (const c of ['staff', 'members', 'students', 'circles', 'groups', 'clubs']) for (let i = 0; i < (made[c] || []).length; i += 6)
            await Promise.all(made[c].slice(i, i + 6).map(id => M.docOf(c, id).delete()));
          await M.loadRefs(); M.render(); toast('حُذفت الدفعة'); } }] : [])] });
  }

  M.bulk = { on, open, read, columns, date, phone, isDay };
})();
