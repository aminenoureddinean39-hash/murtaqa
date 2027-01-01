/* =====================================================================
   مُرتقى — طبقة الاتّصال للنسخة المستقلّة (Supabase)
   تقدّم للتطبيق الواجهة نفسها التي يقدّمها Claude: db و user و downloads،
   فيعمل core.js و views.js كما هما دون تعديل في منطقهما.
   - الدخول: بريد وكلمة مرور (Supabase Auth عبر REST، بلا مكتبات خارجية).
   - البيانات: جدول docs واحد؛ الحماية في سياسات RLS على الخادم.
   - دون اتّصال: تُعرض آخر نسخة محفوظة على الجهاز للاطّلاع، ولا يُقبل حفظ.
   ===================================================================== */
(() => {
  const CFG = window.MURTAQA_CONFIG || {};
  const URL0 = String(CFG.url || '').replace(/\/+$/, '');
  const KEY = String(CFG.key || '');
  const configured = /^(https:\/\/.+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?)$/.test(URL0) && KEY.length > 20 && !/ضع|PUT_|YOUR_/i.test(URL0 + KEY);
  const legacyJwtKey = KEY.startsWith('eyJ');
  const AUTH_KEY = 'mq_auth';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- الجلسة ---------- */
  let auth = null;
  try { auth = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch { auth = null; }
  const saveAuth = (a) => { auth = a; if (a) { localStorage.setItem(AUTH_KEY, JSON.stringify(a)); localStorage.removeItem('mq_code_wait'); } else localStorage.removeItem(AUTH_KEY); };
  const fromSession = (s) => ({ access_token: s.access_token, refresh_token: s.refresh_token,
    expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: s.user });

  const AR_ERR = {
    invalid_credentials: 'البريد أو كلمة المرور غير صحيحة.',
    user_already_exists: 'هذا البريد مسجّل من قبل؛ ادخل بكلمة مرورك.',
    email_exists: 'هذا البريد مسجّل من قبل؛ ادخل بكلمة مرورك.',
    weak_password: 'كلمة المرور ضعيفة: ثمانية أحرف على الأقلّ، ويُستحسن أن تجمع حروفًا وأرقامًا.',
    email_not_confirmed: 'لم يُؤكَّد هذا البريد بعد. افتح رسالة التأكيد في بريدك، وابحث عنها في الرسائل غير المرغوب فيها.',
    over_email_send_rate_limit: 'بلغ الخادم حدّ رسائل البريد المسموح في الساعة. أعد المحاولة لاحقًا.',
    over_request_rate_limit: 'محاولات كثيرة متتالية. انتظر دقيقة ثمّ أعد.',
    email_address_not_authorized: 'خدمة البريد في Supabase لم تُعدّ بعد لإرسال الرسائل إلى هذا العنوان. راجع الإدارة.',
    email_address_invalid: 'عنوان البريد غير صالح.',
    validation_failed: 'تحقّق من البريد وكلمة المرور.',
    signup_disabled: 'التسجيل الجديد مغلق. راجع الإدارة.',
    bad_code_verifier: 'لم يكتمل الدخول بحساب Google. أعد المحاولة من المتصفّح نفسه.', flow_state_not_found: 'انتهت مهلة الدخول بحساب Google. أعد المحاولة.', flow_state_expired: 'انتهت مهلة الدخول بحساب Google. أعد المحاولة.',
    same_password: 'كلمة المرور الجديدة هي القديمة نفسها.',
  };
  /* طلب بمهلة: الشبكة الضعيفة قد تُعلّق الطلب بلا جواب فيبقى زرّ الحفظ معطّلًا. وصفحة دخول شبكة (Wi-Fi) تردّ 200 بصفحة HTML، وليست جوابًا */
  async function net(url, opt, ms) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), window.__mqWait || ms);
    try {
      const r = await fetch(url, { ...opt, signal: c.signal }), x = await r.text();
      let j = null; if (x) { try { j = JSON.parse(x); } catch { if (r.ok) throw new Error('not json'); } }
      return { ok: r.ok, status: r.status, body: j };
    } catch (e) { throw Object.assign(new Error('net'), { late: c.signal.aborted }); }
    finally { clearTimeout(t); }
  }
  async function authCall(path, body, method = 'POST', token) {
    let res;
    try {
      res = await net(URL0 + '/auth/v1/' + path, { method,
        headers: { apikey: KEY, 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : legacyJwtKey ? { authorization: 'Bearer ' + KEY } : {}) },
        body: body ? JSON.stringify(body) : undefined }, 30000);
    } catch { throw new Error('تعذّر الاتّصال بالخادم. تحقّق من الإنترنت.'); }
    const j = res.body || {};
    if (!res.ok) {
      const code = j.error_code || j.code || j.error;
      const e = new Error(AR_ERR[code] || (code === 'invalid_grant' ? AR_ERR.invalid_credentials : 'تعذّر إتمام العملية: ' + (j.msg || j.error_description || j.message || res.status)));
      e.code = code; e.status = res.status; e.raw = j.msg || j.message || ''; throw e;
    }
    return j;
  }
  let refreshing = null;
  async function refresh() {
    if (!auth?.refresh_token) throw Object.assign(new Error('انتهت الجلسة'), { code: 'no_session' });
    // نافذتان مفتوحتان: رمز التجديد يُستعمل مرّة واحدة، فمن سبق جدّد للجميع. وإلّا أخرج الخادم الحساب من الجهاز كلّه
    const newer = () => { let s = null; try { s = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch { /* لا شيء */ }
      return s && auth && s.refresh_token && s.refresh_token !== auth.refresh_token && s.user?.id === auth.user?.id && s.expires_at - 60 > Date.now() / 1000 ? s : null; };
    const was = auth.access_token;
    const run = async () => {
      if (!auth) throw Object.assign(new Error('انتهت الجلسة'), { code: 'no_session' });
      if (auth.access_token !== was) return;   // وصل الرمز الجديد من النافذة الأخرى ونحن ننتظر
      const n = newer(); if (n) { auth = n; return; }
      try { const s = await authCall('token?grant_type=refresh_token', { refresh_token: auth.refresh_token });
        if (!s.access_token) throw new Error('تعذّر الاتّصال بالخادم. تحقّق من الإنترنت.');
        saveAuth(fromSession(s)); }
      catch (e) { const m = newer(); if (m) { auth = m; return; }
        if ([400, 401, 403].includes(e.status)) { saveAuth(null); lost(); throw new Error('انتهت جلستك؛ ادخل من جديد.'); }   // لا يُخرَج أحد لازدحام (429) أو عطل في الخادم
        throw e; } };
    refreshing ||= (navigator.locks ? navigator.locks.request('mq_refresh', run) : run())
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  // انتهت الجلسة والتطبيق مفتوح: شريط واضح بدل رسائل خطأ متكرّرة
  function lost() {
    if ($('#mq-lost') || !$('#app') || $('#app').classList.contains('hidden')) return;
    const b = document.createElement('div'); b.id = 'mq-lost'; b.className = 'msg err'; b.setAttribute('role', 'alert');
    b.style.cssText = 'position:fixed;inset-inline:12px;top:calc(env(safe-area-inset-top) + 10px);margin:auto;max-width:460px;z-index:97;display:flex;gap:.7rem;align-items:center;justify-content:space-between;box-shadow:0 6px 18px rgba(0,0,0,.2)';
    b.innerHTML = '<span>انتهت جلستك في هذا الجهاز.</span><button type="button" class="btn-s">ادخل من جديد</button>';
    $('button', b).onclick = () => location.reload(); document.body.appendChild(b);
  }
  addEventListener('storage', (e) => {
    if (e.key !== AUTH_KEY || !auth) return;
    let s = null; try { s = JSON.parse(e.newValue || 'null'); } catch { /* لا شيء */ }
    if (s && s.user?.id === auth.user?.id) auth = s;            // جدّدت النافذة الأخرى الجلسة
    else if (s) location.reload();                              // دخل حساب آخر
    else { auth = null; lost(); }                               // خرج من النافذة الأخرى
  });
  async function token() {
    if (!auth) throw Object.assign(new Error('انتهت الجلسة'), { code: 'no_session' });
    if (auth.expires_at - 60 < Date.now() / 1000 && navigator.onLine !== false) {
      try { await refresh(); } catch (e) { if (!auth) throw e; }
    }
    return auth.access_token;
  }

  /* ---------- ذاكرة الجهاز (للاطّلاع دون اتّصال) ---------- */
  const idb = (() => {
    let dbp = null;
    const open = () => dbp ||= new Promise((ok, no) => {
      const r = indexedDB.open('murtaqa-cache', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    const tx = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => {
      const t = d.transaction('kv', mode), s = t.objectStore('kv'); const r = fn(s);
      t.oncomplete = () => ok(r?.result); t.onerror = () => no(t.error); }); };
    return {
      get: (k) => tx('readonly', s => s.get(k)).catch(() => undefined),
      set: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => {}),
      clear: () => tx('readwrite', s => s.clear()).catch(() => {}),
    };
  })();
  // نسخ الجهاز التي حُفظت قبل عزل البيانات الشخصيّة وقيود القراءة تُمسح مرّة واحدة
  if (localStorage.getItem('mq_cache_v') !== '3') idb.clear().then(() => { try { localStorage.setItem('mq_cache_v', '3'); } catch { /* لا تخزين */ } });
  /* ---------- المنظومة الحاليّة ----------
     كلّ حساب له مساحة تجريبيّة خاصّة، وقد يكون عضوًا في منظومة أو أكثر؛ والوثائق كلّها تُقرأ وتُكتب في المنظومة الحاليّة. */
  const ORG_KEY = 'mq_org', JOIN_KEY = 'mq_join', SEAT_KEY = 'mq_seat', MB_KEY = 'mq_mb', AS_KEY = 'mq_asme';
  let org = localStorage.getItem(ORG_KEY) || 'main';
  let orgs = [];
  const setOrg = (id) => { org = id; localStorage.setItem(ORG_KEY, id); };
  const curOrg = () => orgs.find(o => o.id === org) || null;
  const ckey = (k) => (auth?.user?.id || '') + '|' + org + '|' + k;

  let offlineShown = false;
  function setOffline(on, why) {
    let b = $('#mq-offline');
    if (on && !b) {
      b = document.createElement('div'); b.id = 'mq-offline';
      b.style.cssText = 'position:fixed;inset-inline:0;bottom:calc(env(safe-area-inset-bottom) + 64px);margin:auto;width:max-content;max-width:92vw;z-index:96;background:#5B4A1E;color:#fff;padding:.45rem .9rem;border-radius:999px;font-size:.82rem;box-shadow:0 6px 18px rgba(0,0,0,.2)';
      b.textContent = (why || 'لا اتّصال بالإنترنت') + '، وتُعرض آخر نسخة محفوظة على هذا الجهاز، والحفظ موقوف حتّى يعود الاتّصال.';
      document.body.appendChild(b);
    }
    if (!on && b) b.remove();
    offlineShown = on;
  }
  addEventListener('online', () => { setOffline(false);
    if (typeof Murtaqa !== 'undefined' && Murtaqa.unsaved?.()) Murtaqa.toast('عاد الاتّصال، وما كتبته باقٍ في الصفحة. احفظه الآن.'); });

  /* ---------- REST ---------- */
  const OFFLINE = 'لا اتّصال بالإنترنت، فلم يُحفظ التغيير. ما كتبته باقٍ أمامك؛ احفظه حين يعود الاتّصال.';
  async function rest(method, query, { body, headers = {}, retry = true } = {}) {
    const t = await token();
    let res;
    try {
      res = await net(URL0 + '/rest/v1/' + query, { method,
        headers: { apikey: KEY, authorization: 'Bearer ' + t, 'content-type': 'application/json', ...headers },
        body: body === undefined ? undefined : JSON.stringify(body) }, method === 'GET' ? 20000 : 45000);
    } catch (x) {
      const e = new Error(x.late ? (method === 'GET' ? 'الشبكة بطيئة جدًّا ولم يصل جواب. أعد المحاولة.' : 'لم يصل جواب من الخادم، وقد يكون الحفظ تمّ أو لم يتمّ. تحقّق قبل أن تعيده.') : OFFLINE);
      e.offline = true; if (x.late) e.why = 'الشبكة بطيئة جدًّا'; throw e;
    }
    if (res.status === 401 && retry) { await refresh(); return rest(method, query, { body, headers, retry: false }); }
    if (!res.ok) {
      const j = res.body || {};
      if (res.status >= 500 || res.status === 429) throw Object.assign(new Error('الخادم مشغول الآن أو متوقّف مؤقّتًا. أعد المحاولة بعد قليل.'), { offline: true, why: 'الخادم لا يستجيب الآن' });
      if (j.code === '42501' || res.status === 403) throw new Error('ليست لك صلاحية هذا الحفظ. إن كان حسابك جديدًا فانتظر إسناد نطاقك من الإدارة.');
      if (j.code === '23514') throw new Error('بيانات غير مقبولة: المعرّف أو الحجم خارج الحدّ المسموح.');
      throw new Error('تعذّر الحفظ في الخادم (' + (j.message || res.status) + ')');
    }
    if (offlineShown) setOffline(false);
    return res.body;
  }
  // قراءة مع بديل من ذاكرة الجهاز عند انقطاع الاتّصال
  async function readThrough(k, fn) {
    const g = gen.get(k);
    try { const v = await fn(); if (gen.get(k) === g) idb.set(ckey(k), v); return v; }
    catch (e) {
      if (!e.offline) throw e;
      const v = await idb.get(ckey(k));
      if (v === undefined) throw new Error('لا اتّصال بالإنترنت، ولم تُحفظ هذه الصفحة على الجهاز من قبل.');
      setOffline(true, e.why); return v;
    }
  }

  // ذاكرة قصيرة داخل الصفحة: تُجمِّع طلبات المجموعة نفسها في العرض الواحد، وتُفرَّغ عند كلّ حفظ
  const memo = new Map(); const TTL = 4000;
  // gen: قراءة بدأت قبل الحفظ لا تُخزَّن بعده
  const gen = new Map();
  const invalidate = (col) => { for (const k of memo.keys()) if (k === 'c:' + col || k.startsWith('d:' + col + '/')) memo.delete(k);
    const k = 'c:' + col; gen.set(k, (gen.get(k) || 0) + 1); idb.set(ckey(k), undefined); };
  /* أثناء رسم الصفحة وحده: تُعرض القائمة من ذاكرة الجهاز فورًا وتُطلب أحدث نسخة منها في الخلفيّة، فإن اختلفت أُعيد الرسم بهدوء (Murtaqa.fresh).
     أمّا الحفظ والتحقّق فيقرآن أحدث نسخة دائمًا، وما حُفظ لا يُعرض قديمه */
  let lazyN = 0; const wait = { n: 0, cols: new Set() };
  const settle = (col, changed) => { if (changed) wait.cols.add(col); if (--wait.n || !wait.cols.size) return;
    const cs = [...wait.cols]; wait.cols.clear(); if (typeof Murtaqa !== 'undefined') Murtaqa.fresh?.(cs); };
  function renew(col, k, old) {
    const e = { t: Date.now(), v: Promise.resolve(old), ok: 1 }; memo.set(k, e); wait.n++;
    e.re = readThrough(k, () => loadCollection(col)).then(v => { const on = memo.get(k) === e;
      if (on) memo.set(k, { t: Date.now(), v: Promise.resolve(v), ok: 1 });
      settle(col, on && JSON.stringify(v) !== JSON.stringify(old)); return v;
    }, x => { if (memo.get(k) === e) memo.delete(k); idb.set(ckey(k), undefined); settle(col, true); throw x; });
    e.re.catch(() => {});
  }
  async function readCol(col) {
    const k = 'c:' + col, m = memo.get(k);
    if (m?.re) return lazyN ? m.v : m.re;
    if (m && (!m.ok || Date.now() - m.t < TTL)) return m.v;   // والطلب الجاري لا يُكرَّر وإن طال
    if (lazyN) {
      const old = m?.ok ? await m.v : await idb.get(ckey(k));
      if (memo.get(k) !== m) return readCol(col);
      if (old !== undefined) { renew(col, k, old); return old; }
    }
    const e = { t: Date.now() }; e.v = readThrough(k, () => loadCollection(col)); memo.set(k, e);
    e.v.then(() => { e.ok = 1; e.t = Date.now(); }, () => { if (memo.get(k) === e) memo.delete(k); });
    return e.v;
  }
  const enc = encodeURIComponent;

  /* البيانات الشخصيّة (الهاتف والعنوان وتاريخ الميلاد والبريد) في جدول مستقلّ في الخادم (web-src/private.sql):
     تصل مدموجةً في وثائقها لمن يحقّ له وحده، وتُرسل عند الحفظ في مفتاح _pii فيعزلها الخادم. */
  const PRIV = { members: ['phone', 'guardian_phone', 'address', 'birth_date'], joins: ['phone', 'guardian_phone', 'address', 'birth_date'], circles: ['email', 'email_old'], students: ['guardian_phone', 'birth_date'], staff: ['phone', 'email', 'invited'], access: ['email'], access_requests: ['email'],
    trainees: ['phone'], campers: ['phone'], center_staff: ['phone'], activities: ['contacts'] };
  const loadPriv = async (col, path = null) => (PRIV[col] ? await rest('POST', 'rpc/murtaqa_private', { body: { o: org, c: col, p: path } }) : null) || {};
  const splitPriv = (col, data) => {
    if (!PRIV[col]) return data;
    const d = { ...data }, pii = {};
    for (const k of PRIV[col]) { if (d[k] != null && d[k] !== '') pii[k] = String(d[k]); delete d[k]; }
    return { ...d, _pii: pii };
  };

  async function loadCollection(col) {
    const [rows, priv] = await Promise.all([loadRows(col), loadPriv(col)]);
    return PRIV[col] ? rows.map(r => priv[r.path] ? { ...r, data: { ...r.data, ...priv[r.path] } } : r) : rows;
  }
  /* القوائم الكبيرة (حصص السنة) لا تُنزَّل كلّها كلّ مرّة: تُطلب من الخادم بصمة كلّ وثيقة (وقت آخر تعديل)، ثمّ ما تغيّر منها وحده.
     ما حُذف أو خرج من نطاق المستخدم يغيب من البصمات فيسقط. وذات البيانات الشخصيّة تُنزَّل كاملة دائمًا. */
  const base = new Map(); const BIG = 150, MOST = 200;
  async function loadRows(col) {
    const key = ckey('b:' + col); let old = PRIV[col] ? null : base.get(key) || await idb.get(key);
    if (old?.length >= BIG && old.every(r => r.u)) {
      const idx = await allRows(col, 'path,updated_at'), have = new Map(old.map(r => [r.path, r]));
      const need = idx.filter(r => have.get(r.path)?.u !== r.updated_at).map(r => r.path);
      if (need.length <= MOST) {
        const got = [];
        for (let i = 0; i < need.length; i += 50) got.push(...await rest('GET', `docs?select=path,data,updated_at&org=eq.${enc(org)}&path=in.(${need.slice(i, i + 50).map(p => enc('"' + p + '"')).join(',')})`));
        for (const r of got) have.set(r.path, { path: r.path, data: r.data, u: r.updated_at });
        const miss = new Set(need.filter(p => !got.some(r => r.path === p)));
        const out = idx.filter(r => !miss.has(r.path)).map(r => have.get(r.path));
        base.set(key, out); if (need.length || out.length !== old.length) idb.set(key, out);
        return out;
      }
    }
    const out = (await allRows(col, PRIV[col] ? 'path,data' : 'path,data,updated_at')).map(r => r.updated_at ? { path: r.path, data: r.data, u: r.updated_at } : r);
    if (!PRIV[col] && out.length >= BIG) { base.set(key, out); idb.set(key, out); }
    return out;
  }
  async function allRows(col, sel) {
    const out = []; const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const rows = await rest('GET', `docs?select=${sel}&org=eq.${enc(org)}&col=eq.${enc(col)}&order=path.asc&limit=${PAGE}&offset=${from}`);
      out.push(...rows); if (rows.length < PAGE) break;
    }
    return out;
  }
  const snap = (path, data) => ({ exists: data != null, id: path.slice(path.indexOf('/') + 1),
    data: () => JSON.parse(JSON.stringify(data ?? {})) });

  const db = {
    doc(path) {
      const col = path.split('/')[0];
      const get = async () => {
        const k = 'd:' + path, m = memo.get(k);
        if (m && Date.now() - m.t < TTL) return snap(path, await m.v);
        const v = readThrough(k, async () => {
          const [rows, priv] = await Promise.all([rest('GET', `docs?select=data&org=eq.${enc(org)}&path=eq.${enc(path)}`), loadPriv(col, path)]);
          return rows[0] ? { ...rows[0].data, ...(priv[path] || {}) } : null;
        });
        memo.set(k, { t: Date.now(), v }); v.catch(() => memo.delete(k));
        return snap(path, await v);
      };
      const set = async (data) => {
        invalidate(col); memo.delete('d:' + path);
        await rest('POST', 'docs?on_conflict=org,path', { body: { org, path, data: splitPriv(col, JSON.parse(JSON.stringify(data ?? {}))) },
          headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
        invalidate(col);
      };
      return {
        get, set,
        update: async (patch) => { memo.delete('d:' + path); const s = await get(); await set({ ...(s.exists ? s.data() : {}), ...patch }); },
        // تعديلٌ على أحدث نسخة في الخادم: إن سبقنا إليها غيرنا أُعيدت القراءة وطُبّق التعديل من جديد، فلا يمحو أحدٌ عمل أحد
        mutate: async (fn) => {
          const at = `docs?org=eq.${enc(org)}&path=eq.${enc(path)}`;
          for (let i = 0; i < 6; i++) {
            const [[row], priv] = await Promise.all([rest('GET', at + '&select=data,updated_at'), loadPriv(col, path)]);
            const n = JSON.parse(JSON.stringify(await fn(row ? { ...row.data, ...(priv[path] || {}) } : null)));
            if (!row) { await set(n); return n; }   // أوّل كتابة للوثيقة
            const done = await rest('PATCH', `${at}&updated_at=eq.${enc(row.updated_at)}&select=path`, { body: { data: splitPriv(col, n) }, headers: { prefer: 'return=representation' } });
            invalidate(col); memo.delete('d:' + path);
            if (done?.length) return n;
            await new Promise(z => setTimeout(z, 60 + Math.random() * 140 * (i + 1)));
          }
          throw new Error('تعذّر الحفظ: البطاقة تُعدَّل الآن من جهاز آخر، أو لا صلاحية لك عليها. أعد المحاولة.');
        },
        delete: async () => { invalidate(col); await rest('DELETE', `docs?org=eq.${enc(org)}&path=eq.${enc(path)}`, { headers: { prefer: 'return=minimal' } }); invalidate(col); },
      };
    },
    // دفعة وثائق من مجموعة واحدة في طلب واحد: تُحفظ كلّها أو لا يُحفظ منها شيء
    setMany: async (items) => {
      const cOf = (x) => x.path.split('/')[0], fresh = () => { for (const x of items) { invalidate(cOf(x)); memo.delete('d:' + x.path); } }; fresh();   // وقد تكون من مجموعات مختلفة
      await rest('POST', 'docs?on_conflict=org,path', { body: items.map(x => ({ org, path: x.path, data: splitPriv(cOf(x), JSON.parse(JSON.stringify(x.data))) })),
        headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
      fresh();
    },
    collection(col) {
      return { get: async () => ({ docs: (await readCol(col)).map(r => snap(r.path, r.data)) }) };
    },
    lazy: (d) => { lazyN += d; },
    // قوائم ستحتاجها الصفحة: تُطلب معًا من البداية، لا واحدة بعد أخرى
    want: (cols) => { for (const c of cols) readCol(c).catch(() => {}); },
  };

  const user = {
    me: async () => ({ name: auth?.user?.user_metadata?.name || auth?.user?.email || 'مستخدم', email: auth?.user?.email || null }),
    id: async () => auth?.user?.id || null,
    isOwner: async () => {
      try { const v = await readThrough('owner', () => rest('POST', 'rpc/murtaqa_is_owner', { body: { o: org } })); return v === true; }
      catch { return false; }
    },
  };

  /* ---------- التنزيل: رابط تنزيل، أو المشاركة في الهاتف ---------- */
  const MIME = { csv: 'text/csv', json: 'application/json', html: 'text/html', txt: 'text/plain', svg: 'image/svg+xml' };
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const downloads = {
    save: async ({ filename, data }) => {
      const ext = String(filename).split('.').pop().toLowerCase();
      const type = (MIME[ext] || 'application/octet-stream') + ';charset=utf-8';
      const blob = data instanceof Blob ? data : new Blob([data], { type });
      if (isIOS && standalone() && navigator.canShare) {
        const f = new File([blob], filename, { type: blob.type });
        if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: filename }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    },
  };

  window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? downloads : null };

  /* ---------- التثبيت ---------- */
  let deferred = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; document.documentElement.classList.add('mq-can-install'); });
  addEventListener('appinstalled', () => { deferred = null; document.documentElement.classList.remove('mq-can-install'); });
  function installHelp() {
    if (deferred) { deferred.prompt(); deferred.userChoice.finally(() => { deferred = null; }); return; }
    const ua = navigator.userAgent;
    const how = standalone() ? '<p>التطبيق مثبّت ومفتوح الآن في نافذته.</p>'
      : isIOS ? `<ol><li>افتح هذا الرابط في <b>Safari</b> (لا في متصفّح آخر).</li><li>اضغط زرّ <b>المشاركة</b> (المربّع والسهم إلى أعلى).</li>
          <li>اختر <b>«إضافة إلى الشاشة الرئيسية»</b> ثمّ «إضافة».</li></ol><p class="muted">تظهر أيقونة مُرتقى بين تطبيقاتك وتُفتح في نافذة خاصّة.</p>`
      : /Android/i.test(ua) ? `<ol><li>افتح الرابط في <b>Chrome</b>.</li><li>من قائمة النقاط الثلاث اختر <b>«تثبيت التطبيق»</b> أو «إضافة إلى الشاشة الرئيسية».</li></ol>`
      : /Macintosh/.test(ua) && !/Chrome|Edg/.test(ua) ? `<ol><li>في Safari: قائمة <b>«ملف»</b> ← <b>«إضافة إلى Dock»</b>.</li></ol>`
      : `<ol><li>في <b>Edge</b> أو <b>Chrome</b>: اضغط أيقونة التثبيت في شريط العنوان، أو من القائمة <b>«التطبيقات» ← «تثبيت مُرتقى»</b>.</li>
          <li>يظهر في قائمة «ابدأ» ويمكن تثبيته على شريط المهامّ.</li></ol>`;
    const d = document.createElement('div');
    d.className = 'mq-sheet'; d.innerHTML = `<div class="card" role="dialog" aria-modal="true"><h3 style="margin-top:0">تثبيت مُرتقى على هذا الجهاز</h3>${how}
      <div style="text-align:end"><button class="btn-2" data-x>حسنًا</button></div></div>`;
    d.onclick = (e) => { if (e.target === d || e.target.hasAttribute('data-x')) d.remove(); };
    document.body.appendChild(d);
  }

  async function signOut() {
    // قبل الخروج: لا تصل إشعارات هذا الحساب إلى جهازٍ صار لغيره
    try { if (auth && push.supported()) await Promise.race([push.disable(), new Promise(z => setTimeout(z, 4000))]); } catch { /* نكمل */ }
    try { if (auth) await authCall('logout', null, 'POST', auth.access_token); } catch { /* نكمل */ }
    saveAuth(null); localStorage.removeItem(ORG_KEY); localStorage.removeItem(ORG_KEY + '_pick'); localStorage.removeItem(AS_KEY); for (const k of Object.keys(localStorage)) if (k.startsWith('mq_draft|')) localStorage.removeItem(k); await idb.clear(); memo.clear();
    location.reload();
  }

  // أزرار «تثبيت» و«خروج» في رأس التطبيق وفي شاشات الانتظار
  // ما يُكتب في سطر المنظومة الثابت (js/core.js: paintOrg)
  const orgNow = () => { const o = curOrg(); if (!o) return null;
    return o.kind === 'trial' ? { name: 'مساحتك التجريبيّة', note: 'لا يراها غيرك', kind: 'trial' } : { name: o.name, note: /^demo/.test(o.id) ? 'بيانات وهميّة للتجربة' : '', kind: /^demo/.test(o.id) ? 'trial' : '' }; };
  function decorate(root) {
    if (!root || $('.mq-acts', root)) return;
    const s = document.createElement('span'); s.className = 'mq-acts';
    s.innerHTML = `<button type="button" class="btn-2 btn-s" data-mq-bell aria-label="الإشعارات" title="الإشعارات"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15L6 16.5ZM10 20.5a2.2 2.2 0 0 0 4 0"/></svg><span>الإشعارات</span></button>${standalone() ? '' : '<button type="button" class="btn-2 btn-s" data-mq-install>تثبيت</button>'}<button type="button" class="btn-2 btn-s" data-mq-me>حسابي</button><button type="button" class="btn-2 btn-s" data-mq-out>خروج</button>`;
    root.appendChild(s);
    $('[data-mq-bell]', s)?.addEventListener('click', bellSheet);
    $('[data-mq-install]', s)?.addEventListener('click', installHelp);
    $('[data-mq-out]', s).addEventListener('click', signOut);
    $('[data-mq-me]', s).addEventListener('click', accountSheet);
  }

  // «حسابي»: البريد، والخروج، وحذف الحساب نهائيًّا (يحذف الحساب وبياناته الشخصيّة، وتبقى سجلّات المنظومة)
  function accountSheet() {
    document.querySelectorAll('.more-sheet').forEach(x => x.remove());
    const d = document.createElement('div');
    d.className = 'more-sheet mq-me'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'حسابي');
    const mail = auth?.user?.email || '';
    d.innerHTML = `<div class="more-in"><div class="more-grip" aria-hidden="true"></div>
      <div class="card"><h3 style="margin:0 0 .3rem">حسابي</h3><div class="muted" dir="ltr" style="text-align:start">${mail.replace(/[<>&"]/g, '')}</div>
        <p style="margin:.6rem 0 .3rem"><a href="about.html" target="_blank" rel="noopener">حول التطبيق</a> · <a href="about.html#show" target="_blank" rel="noopener">العرض التعريفي</a> · <a href="privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a></p>
        <button type="button" class="btn-2" data-me-out style="width:100%">تسجيل الخروج</button></div>
      <div data-orgs></div><div data-phone></div>
      <div class="card mq-del"><h3 style="margin:0;color:#B3261E">حذف الحساب نهائيًّا</h3>
        <p class="muted" style="margin:.4rem 0">يُحذف حسابك وبريدك ورقمك وتنبيهاتك وصلاحيّاتك واشتراكات الإشعارات وسجلّ استعمالك للمساعد، ولا يمكن التراجع.
        وتُحذف مساحتك التجريبيّة بما فيها. أمّا السجلّات التربويّة التي أدخلتها في منظومةٍ أنت عضوٌ فيها فهي سجلّاتها وتبقى فيها.</p>
        <label>للتأكيد اكتب كلمة: <b>احذف</b><input data-confirm autocomplete="off"></label>
        <div class="msg err hidden" data-err></div>
        <button type="button" class="btn-2" data-del disabled style="width:100%;color:#B3261E;border-color:#B3261E">حذف حسابي نهائيًّا</button></div>
      <button type="button" class="btn-2" data-x style="width:100%;margin-top:.6rem">إغلاق</button></div>`;
    const close = () => d.remove();
    d.onclick = (e) => { if (e.target === d) close(); };
    $('[data-x]', d).onclick = close;
    $('[data-me-out]', d).onclick = () => { close(); signOut(); };
    const inp = $('[data-confirm]', d), btn = $('[data-del]', d), err = $('[data-err]', d);
    inp.oninput = () => { btn.disabled = inp.value.trim() !== 'احذف'; };
    btn.onclick = async () => {
      btn.disabled = true; err.classList.add('hidden');
      try {
        const r = await rest('POST', 'rpc/murtaqa_delete_me', { body: {} });
        if (r === 'owner') { err.textContent = 'أنت مالك منظومة فعليّة؛ لا يُحذف حسابك من هنا حتى لا تبقى المنظومة بلا مالك. انقل الملكية أوّلًا.'; err.classList.remove('hidden'); return; }
        saveAuth(null); localStorage.removeItem(ORG_KEY); localStorage.removeItem(ORG_KEY + '_pick'); localStorage.removeItem(AS_KEY); for (const k of Object.keys(localStorage)) if (k.startsWith('mq_draft|')) localStorage.removeItem(k); await idb.clear(); memo.clear(); close();
        loginScreen('in', 'حُذف حسابك وبياناتك الشخصيّة نهائيًّا. جزاك الله خيرًا على ما قدّمت.');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); btn.disabled = false; }
    };
    document.body.appendChild(d);
    if (orgs.length && !(orgs.length === 1 && orgs[0].rel === 'mutarabbi')) orgCards($('[data-orgs]', d));
    if (typeof Murtaqa !== 'undefined') Murtaqa.hooks?.phoneCard?.($('[data-phone]', d))?.catch(() => {});
    requestAnimationFrame(() => d.classList.add('on'));
  }

  // ورقة الإشعارات: لكلّ مستخدم، يفعّلها على كلّ جهاز يريد أن يصله عليه الإشعار
  function bellSheet() {
    document.querySelectorAll('.more-sheet').forEach(x => x.remove());
    const d = document.createElement('div');
    d.className = 'more-sheet mq-bell'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'الإشعارات');
    d.innerHTML = '<div class="more-in"><div class="more-grip" aria-hidden="true"></div><div data-card></div><button type="button" class="btn-2" data-x style="width:100%;margin-top:.6rem">إغلاق</button></div>';
    const close = () => { d.remove(); document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    d.onclick = (e) => { if (e.target === d) close(); };
    $('[data-x]', d).onclick = close;
    document.addEventListener('keydown', esc);
    document.body.appendChild(d);
    pushCard($('[data-card]', d));
    requestAnimationFrame(() => d.classList.add('on'));
  }

  /* ---------- شاشة الدخول ---------- */
  const LOGO = `<img class="mq-logo" src="logos/murtaqa-mark.webp" alt="" width="104" height="104" style="display:block;margin:0 auto .4rem;object-fit:contain" onerror="this.remove()">`;
  function screen(inner) {
    const b = $('#boot'); b.classList.remove('hidden');
    b.innerHTML = `<div class="mq-login">${LOGO}<div class="display" style="font-size:var(--t6);font-weight:700;color:var(--brand);line-height:1.2">مُرتقى</div>
      <div class="muted" style="margin-bottom:1rem">منظومة العمل التربوي</div>${inner}</div>`;
    return b;
  }
  /* الدخول بحساب Google (PKCE): يظهر زرّه حين تفعّله الإدارة في Supabase، ويختفي إن أُوقف؛ فلا يحتاج إلى تحديث التطبيق.
     والمفتاح المؤقّت يبقى في هذا الجهاز، فلا ينفع الرمزُ العائدُ في الرابط غيرَه */
  const PKCE_KEY = 'mq_pkce';
  let provs = null;
  // المتصفّح المدمج في تطبيق آخر (تلغرام، فيسبوك…): يرفض Google الدخول منه
  const inWebview = () => { const u = navigator.userAgent; return /; ?wv\)|FBAN|FBAV|Instagram|Line\//.test(u) || !!(window.TelegramWebview || window.TelegramWebviewProxy)
    || (isIOS && !standalone() && !/Safari\//.test(u)); };
  const providers = () => provs ||= net(URL0 + '/auth/v1/settings', { headers: { apikey: KEY } }, 8000).then(r => (r.ok && r.body?.external) || {}).catch(() => { provs = null; return {}; });
  const toB64u = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function googleGo() {
    const v = toB64u(crypto.getRandomValues(new Uint8Array(48))), ch = toB64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
    localStorage.setItem(PKCE_KEY, JSON.stringify({ v, at: Date.now() }));
    // يعود إلى الرابط نفسه، فلا تضيع دعوة المنظومة أو المقعد
    location.assign(`${URL0}/auth/v1/authorize?provider=google&redirect_to=${enc(location.href.split('#')[0])}&code_challenge=${ch}&code_challenge_method=s256&prompt=select_account`);
  }
  // العودة من Google بالرمز: يُبدَل بجلسة. يردّ نصّ الخطأ، أو '' إن تمّ، أو null إن لم تكن عودةً منه
  async function googleBack() {
    const q = new URLSearchParams(location.search), code = q.get('code'), er = q.get('error');
    let w = null; try { w = JSON.parse(localStorage.getItem(PKCE_KEY) || 'null'); } catch { /* لا شيء */ }
    if (!w || (!code && !er)) return null;
    localStorage.removeItem(PKCE_KEY);
    for (const k of ['code', 'error', 'error_code', 'error_description', 'state']) q.delete(k);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
    if (!code) return er === 'access_denied' ? 'أُلغي الدخول بحساب Google.' : 'لم يكتمل الدخول بحساب Google. أعد المحاولة.';
    try { saveAuth(fromSession(await authCall('token?grant_type=pkce', { auth_code: code, code_verifier: w.v }))); return ''; }
    catch (e) { return e.message; }
  }
  // متصفّح Samsung يعيد تلوين المواقع في وضعه الداكن ولا يخبرها بذلك، ولا يحترم color-scheme
  const samsungHint = () => { try { return /SamsungBrowser/.test(navigator.userAgent) && !localStorage.getItem('mq_sbhint'); } catch { return false; } };
  const G_ICON = '<svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/></svg>';
  function loginScreen(mode = 'in', note = '') {
    const up = mode === 'up';
    const b = screen(`${samsungHint() ? `<div class="msg info mq-sb">إن بدت الألوان داكنة فافتح مُرتقى من <b>Chrome</b>.
        <span><button type="button" class="btn-2 btn-s" data-sbcopy>نسخ الرابط</button><button type="button" class="btn-2 btn-s" data-sbx>إخفاء</button></span></div>` : ''}<form class="card mq-form" novalidate>
        <div class="tabs2" role="tablist"><button type="button" class="${up ? '' : 'on'}" data-m="in">الدخول</button><button type="button" class="${up ? 'on' : ''}" data-m="up">حساب جديد</button></div>
        ${note ? `<div class="msg info">${note}</div>` : ''}${invited() ? `<div class="msg info">أرسل إليك مربّيك رابط حسابك. ${up ? 'سجّل ببريدك أنت' : 'ادخل بحسابك'}، فيُربط ببطاقتك في فوجك.</div>` : ''}
        <div data-gbox></div>
        ${up ? '<label>الاسم واللقب<input name="fullname" autocomplete="name" required maxlength="80" placeholder="الاسم أوّلًا ثمّ اللقب"></label>' : ''}
        <label>البريد الإلكتروني<input name="email" type="email" dir="ltr" autocomplete="email" required inputmode="email"></label>
        <label>كلمة المرور<input name="password" type="password" dir="ltr" autocomplete="${up ? 'new-password' : 'current-password'}" required minlength="8"></label>
        <div class="msg err hidden" data-err></div>
        <button type="submit" class="mq-go">${up ? 'إنشاء الحساب' : 'دخول'}</button>
        ${up && invited() ? '' : up ? '<p class="muted" style="font-size:var(--t1);margin:.2rem 0 0">تدخل أوّلًا مساحةً تجريبيّة خاصّة بك، فارغةً وكلّ شيء فيها مفتوح. وإن دعتك منظومةٌ برابط أو رمز فانضمّ إليها من «حسابي».</p>'
             : '<button type="button" class="linkish" data-forgot>نسيت كلمة المرور؟</button>'}
      </form>
      <button type="button" class="btn-2 btn-s" data-mq-install style="margin-top:.8rem">تثبيت التطبيق على هذا الجهاز</button>
      <a href="about.html" class="linkish" style="display:block;text-align:center;margin-top:.7rem">ما مُرتقى؟ شاهد العرض التعريفي</a>`);
    b.querySelectorAll('[data-m]').forEach(x => x.onclick = () => loginScreen(x.dataset.m));
    providers().then(p => { const g = $('[data-gbox]', b); if (!p.google || !g || !globalThis.crypto?.subtle) return;
      g.innerHTML = `<button type="button" class="mq-google">${G_ICON}<span>المتابعة بحساب Google</span></button>
        <p class="mq-ghint">${invited() ? 'اختر بريدك أنت.' : up ? 'اختر البريد الذي أعطيته إدارة منظومتك.' : 'اختر <b>البريد نفسه</b> الذي سجّلت به من قبل.'}</p>
        ${inWebview() ? `<div class="msg info mq-wv">أنت في نافذة داخل تطبيق آخر، وقد يرفض Google الدخول منها. افتح الرابط في <b>${isIOS ? 'Safari' : 'Chrome'}</b>، أو ادخل بالبريد وكلمة المرور.
          <button type="button" class="btn-2 btn-s" data-cplink>نسخ الرابط</button></div>` : ''}<div class="mq-or"><span>أو بالبريد وكلمة المرور</span></div>`;
      const cp = $('[data-cplink]', g); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(location.href); cp.textContent = 'نُسخ، ألصقه في المتصفّح'; } catch { prompt('انسخ الرابط:', location.href); } };
      const go = $('.mq-google', g); go.onclick = async () => { go.disabled = true; try { await googleGo(); } catch { go.disabled = false; } }; });
    const sb = $('.mq-sb', b); if (sb) {
      $('[data-sbx]', sb).onclick = () => { try { localStorage.setItem('mq_sbhint', '1'); } catch { /* لا شيء */ } sb.remove(); };
      $('[data-sbcopy]', sb).onclick = async (e) => { const t = e.currentTarget; try { await navigator.clipboard.writeText(location.href); t.textContent = 'نُسخ، ألصقه في Chrome'; } catch { prompt('انسخ الرابط:', location.href); } };
    }
    $('[data-mq-install]', b).onclick = installHelp;
    const f = $('form', b), err = $('[data-err]', b), go = $('.mq-go', b);
    const fail = (m) => { err.textContent = m; err.classList.remove('hidden'); go.disabled = false; };
    $('[data-forgot]', b)?.addEventListener('click', async () => {
      const email = f.elements.namedItem('email').value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) return fail('اكتب بريدك أوّلًا ثمّ اضغط «نسيت كلمة المرور».');
      try { await authCall('recover?redirect_to=' + enc(location.href.split('#')[0]), { email });
        codeScreen('recovery', email); }
      catch (e) { fail(sendErr(e)); }
    });
    f.onsubmit = async (e) => {
      e.preventDefault(); err.classList.add('hidden');
      const el = (n) => f.elements.namedItem(n);
      const email = el('email').value.trim(), password = el('password').value, name = el('fullname')?.value.trim();
      if (up && (!name || name.length < 3)) return fail('اكتب اسمك الكامل.');
      if (!/^\S+@\S+\.\S+$/.test(email)) return fail('اكتب بريدًا صحيحًا.');
      if (password.length < 8) return fail('كلمة المرور ثمانية أحرف على الأقلّ.');
      go.disabled = true;
      try {
        if (up) {
          // رابط التأكيد يعيده إلى الرابط نفسه، فلا تضيع دعوة المنظومة أو المقعد (?join و ?seat)
          const s = await authCall('signup?redirect_to=' + enc(location.href.split('#')[0]), { email, password, data: { name } });
          if (!s.access_token) {
            if (Array.isArray(s.identities) && !s.identities.length) return fail(AR_ERR.user_already_exists);
            return codeScreen('signup', email);
          }
          saveAuth(fromSession(s));
        } else saveAuth(fromSession(await authCall('token?grant_type=password', { email, password })));
        start();
      } catch (x) {
        if (x.code === 'email_not_confirmed') return codeScreen('signup', email);
        fail(sendErr(x));
      }
    };
    f.elements.namedItem(up ? 'fullname' : 'email').focus();
  }
  const sendErr = (e) => /^Error sending/.test(e.raw || '') ? 'تعذّر إرسال الرسالة الآن. أعد المحاولة بعد قليل، أو أخبر الإدارة.' : e.message;
  /* رمز البريد (تأكيد الحساب أو كلمة مرور جديدة): يُكتب هنا بدل فتح رابط. يُحفظ الانتظار ساعةً، فقد يُغلق التطبيق حين يفتح صاحبه بريده */
  const CODE_KEY = 'mq_code_wait';
  const codeWait = () => { try { const w = JSON.parse(localStorage.getItem(CODE_KEY)); return w && Date.now() - w.at < 36e5 ? w : null; } catch { return null; } };
  function codeScreen(kind, email, at = Date.now()) {
    const q = /[?&](join|seat|mb)=/.test(location.search) ? location.search : '';   // الدعوة لا تضيع إن أُعيد فتح التطبيق
    try { localStorage.setItem(CODE_KEY, JSON.stringify({ kind, email, at, q })); } catch { /* لا شيء */ }
    const done = () => { try { localStorage.removeItem(CODE_KEY); } catch { /* لا شيء */ } };
    const b = screen(`<form class="card mq-form" novalidate data-code="${kind}"><h3 style="margin:0">${kind === 'recovery' ? 'كلمة مرور جديدة' : 'بقي تأكيد بريدك'}</h3>
      <div class="msg info">${kind === 'recovery' ? 'إن كان هذا البريد مسجّلًا فقد أرسلنا إليه رمزًا' : 'أرسلنا رمزًا إلى بريدك'}: <b dir="ltr" data-to></b><br>اكتبه هنا. وإن لم تجد الرسالة فابحث في «الرسائل غير المرغوب فيها».</div>
      <label>الرمز<input name="code" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="14" required style="text-align:center;font-size:var(--t5);letter-spacing:.25em"></label>
      <div class="msg err hidden" data-err></div><button type="submit" class="mq-go">تأكيد</button>
      <button type="button" class="linkish" data-resend>لم يصلني شيء: أرسل رمزًا جديدًا</button>
      <button type="button" class="linkish" data-back>رجوع إلى الدخول</button></form>`);
    $('[data-to]', b).textContent = email;
    const f = $('form', b), err = $('[data-err]', b), go = $('.mq-go', b), inp = f.elements.namedItem('code');
    const say = (m) => { err.textContent = m; err.classList.remove('hidden'); go.disabled = false; };
    f.onsubmit = async (e) => { e.preventDefault(); err.classList.add('hidden');
      const code = inp.value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/\D/g, '');
      if (code.length < 6) return say('اكتب الرمز كاملًا كما في الرسالة.');
      go.disabled = true;
      try {
        const s = await authCall('verify', { type: kind === 'recovery' ? 'recovery' : 'email', email, token: code });
        done(); saveAuth(fromSession(s));
        if (kind === 'recovery') newPasswordScreen(s.access_token); else start();
      } catch (x) { say(x.code === 'otp_expired' ? 'الرمز غير صحيح أو انتهت مدّته. راجعه، أو اطلب رمزًا جديدًا.' : x.message); }
    };
    $('[data-resend]', b).onclick = async (e) => { const r = e.target; r.disabled = true; const to = '?redirect_to=' + enc(location.href.split('#')[0]);
      try { await authCall((kind === 'recovery' ? 'recover' : 'resend') + to, kind === 'recovery' ? { email } : { type: 'signup', email });
        at = Date.now(); try { localStorage.setItem(CODE_KEY, JSON.stringify({ kind, email, at, q })); } catch { /* لا شيء */ }
        say('أُرسل رمز جديد. استعمل آخر رمز وصلك.'); setTimeout(() => { r.disabled = false; }, 60000); }
      catch (x) { say(sendErr(x)); r.disabled = false; } };
    $('[data-back]', b).onclick = () => { done(); loginScreen('in'); $('input[name=email]').value = email; };
    inp.focus();
  }
  function newPasswordScreen(tok) {
    const b = screen(`<form class="card mq-form"><h3 style="margin:0">كلمة مرور جديدة</h3>
      <label>كلمة المرور الجديدة<input name="password" type="password" dir="ltr" autocomplete="new-password" minlength="8" required></label>
      <div class="msg err hidden" data-err></div><button type="submit" class="mq-go">حفظ</button></form>`);
    const f = $('form', b), err = $('[data-err]', b);
    f.onsubmit = async (e) => { e.preventDefault();
      if (f.password.value.length < 8) { err.textContent = 'ثمانية أحرف على الأقلّ.'; return err.classList.remove('hidden'); }
      try { await authCall('user', { password: f.password.value }, 'PUT', tok); history.replaceState(null, '', location.pathname + location.search); start(); }
      catch (x) { err.textContent = x.message; err.classList.remove('hidden'); } };
  }

  /* ---------- الإقلاع ---------- */
  async function start() {
    if (!auth) { const w = codeWait(); if (!w) return invited() ? loginScreen('up') : loginScreen();
      if (w.q && !location.search) history.replaceState(history.state, '', location.pathname + w.q);
      return codeScreen(w.kind, w.email, w.at); }
    // تحقّق من الجلسة عند الإقلاع (ومن تحديث بيانات الحساب)، ولا نعطّل العمل دون اتّصال
    // والتحقّق واختيار المنظومة معًا في رحلة واحدة
    let out = false;
    const check = async (t) => { try { const u = await authCall('user', null, 'GET', t); if (auth) { auth.user = u; saveAuth(auth); } } catch (e) { out = !auth || e.status === 401 || e.status === 403; } };
    const gone = () => { saveAuth(null); return loginScreen('in', 'انتهت الجلسة؛ ادخل من جديد.'); };
    $('#boot').innerHTML = '<div><div class="spin"></div><div class="muted">جارٍ فتح قاعدة البيانات…</div></div>';
    let chk = null;
    if (navigator.onLine !== false) try { chk = check(await token()); } catch (e) { if (!auth || e.status === 401 || e.status === 403) return gone(); }
    if (/[?&](join|seat|mb)=/.test(location.search) || sessionStorage.getItem(MB_KEY) || sessionStorage.getItem(JOIN_KEY) || sessionStorage.getItem(SEAT_KEY)) { await chk; if (out) return gone(); }   // الدعوة لا تُصرف قبل التحقّق
    await Promise.all([pickOrg(), chk]); if (out) return gone();
    // المتربّي: صفحته وحدها، ولا يُحمَّل له التطبيق. ومن له عمل في المنظومة نفسها ينتقل إليها ويعود
    const me = curOrg(), asMe = me?.rel !== 'mutarabbi' && me?.mine && localStorage.getItem(AS_KEY) === org;
    if (me?.rel === 'mutarabbi' || asMe) return window.MurtaqaMember.page({ account: accountSheet, install: installHelp, back: asMe ? () => { localStorage.removeItem(AS_KEY); location.reload(); } : null });
    const app = typeof Murtaqa !== 'undefined' ? Murtaqa : null;   // معرَّف في core.js بـ const، فلا يكون على window
    await app.boot();
    decorate($('#who'));
    orgBar();
    pushRenew();
    if (app.state.pending || !app.state.ready) decorate($('#boot .card') || $('#boot'));
  }

  /* ---------- المنظومات: المساحة التجريبيّة، والانضمام، والتبديل ---------- */
  const rpc = (fn, body = {}) => rest('POST', 'rpc/' + fn, { body });
  const REL = { owner: 'مالكها', member: 'عضو', suspended: 'موقوف', mutarabbi: 'متربٍّ', pending: 'بانتظار القبول' };
  const orgLabel = (o) => o.kind === 'trial' ? 'مساحتي التجريبيّة' : o.name;
  // رابط حساب المتربّي: ?mb=المنظومة.الرمز
  const invited = () => /[?&]mb=/.test(location.search);
  const mbSay = (h, p) => new Promise(ok => { const b = screen(`<div class="card" style="text-align:start"><h3 style="margin-top:0">${h}</h3><p>${p}</p>
      <button type="button" data-go>متابعة</button> <button type="button" class="btn-2" data-other>الدخول ببريد آخر</button></div>`); $('[data-go]', b).onclick = ok; $('[data-other]', b).onclick = signOut; });
  async function claimMember(v) {
    const [o, c] = v.split('.');
    try {
      const r = await rpc('murtaqa_claim_member', { o, code: c || '' });
      if (r?.id) { setOrg(r.id); localStorage.setItem(ORG_KEY + '_pick', '1'); if ((await rpc('murtaqa_my_orgs')).find(x => x.id === r.id)?.rel !== 'mutarabbi') localStorage.setItem(AS_KEY, r.id);
        setTimeout(() => note(`مرحبًا بك يا ${r.member}: رُبط حسابك ببطاقتك في ${r.group}.`), 900); return; }
      if (r?.error === 'mentor') return mbSay('هذا رابط متربٍّ', `الرابط يخصّ <b>${esc(r.member)}</b>، وأنت داخلٌ بحسابك الذي تتابع به فوجه، فلم يُستعمل الرابط. أرسله إليه ليفتحه من هاتفه.`);
      if (r?.error === 'other') return mbSay('حسابك مربوط من قبل', 'هذا الحساب مربوط ببطاقة متربٍّ في المنظومة نفسها. إن كان الرابط لغيرك فأرسله إليه، وإن كان لك فادخل ببريد آخر.');
      if ((await rpc('murtaqa_my_orgs')).some(x => x.id === o && x.mine)) return;   // أعاد فتح رابطه القديم بعد أن رُبط حسابه
      return mbSay('الرابط لم يعد صالحًا', 'استُعمل من قبل أو انتهت مدّته. اطلب من مربّيك رابطًا جديدًا.');
    } catch (e) { sessionStorage.setItem(MB_KEY, v); return mbSay('لم يكتمل ربط حسابك', esc(e.message) + '<br>أعد فتح الصفحة حين يعود الاتّصال، ويُستأنف الربط.'); }
  }
  async function pickOrg() {
    // رابط دعوة: ?join=الرمز (يُحفظ إلى ما بعد الدخول)
    try {
      const q = new URLSearchParams(location.search), j = q.get('join'), st = q.get('seat'), mb = q.get('mb');
      if (j) sessionStorage.setItem(JOIN_KEY, j);
      if (st) sessionStorage.setItem(SEAT_KEY, st);
      if (mb) sessionStorage.setItem(MB_KEY, mb);
      if (j || st || mb) { q.delete('join'); q.delete('seat'); q.delete('mb'); history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
    } catch { /* لا شيء */ }
    const mbv = sessionStorage.getItem(MB_KEY);   // قبل murtaqa_start، فلا تُنشأ للمتربّي مساحة تجريبيّة
    if (mbv && navigator.onLine !== false) { sessionStorage.removeItem(MB_KEY); await claimMember(mbv); }
    try { orgs = await readThrough('orgs', () => rpc('murtaqa_start')) || []; } catch { orgs = []; }
    // رابط مقعد: ?seat=المنظومة.الرمز — يُربط الحساب بمقعده في الفوج مباشرة
    const seat = sessionStorage.getItem(SEAT_KEY);
    if (seat && navigator.onLine !== false) {
      sessionStorage.removeItem(SEAT_KEY);
      const [o, c] = seat.split('.');
      try {
        const r = await rpc('murtaqa_claim_seat', { o, code: c });
        if (r?.id) { orgs = await rpc('murtaqa_my_orgs') || orgs; setOrg(r.id); localStorage.setItem(ORG_KEY + '_pick', '1');
          setTimeout(() => note(`مرحبًا بك في «${r.name}»: رُبط حسابك بمقعد ${r.seat}${r.group ? ' في ' + r.group : ''}.`), 900); }
        else setTimeout(() => note(r?.error === 'taken' ? 'هذا المقعد مربوط بحساب آخر؛ راجع إدارة المنظومة.' : 'رابط المقعد غير صحيح أو استُعمل؛ اطلب رابطًا جديدًا من الإدارة.', 'err'), 900);
      } catch (e) { setTimeout(() => note(e.message, 'err'), 900); }
    }
    const code = sessionStorage.getItem(JOIN_KEY);
    if (code && navigator.onLine !== false) {
      sessionStorage.removeItem(JOIN_KEY);
      try {
        const r = await rpc('murtaqa_join', { code });
        if (r?.id) { orgs = await rpc('murtaqa_my_orgs') || orgs; setOrg(r.id);
          setTimeout(() => note(curOrg()?.rel === 'pending' ? `أُرسل طلب انضمامك إلى «${r.name}»؛ تقبله إدارتها فتُسند إليك صفتك.` : `أنت الآن في «${r.name}».`), 900); }
        else setTimeout(() => note('رمز الدعوة غير صحيح أو انتهى؛ اطلب رابطًا جديدًا من إدارة المنظومة.', 'err'), 900);
      } catch (e) { setTimeout(() => note(e.message, 'err'), 900); }
    }
    if (!orgs.length) return;   // دون اتّصال ولا نسخة محفوظة: نبقى على المحفوظ
    // تبقى المنظومة المختارة؛ إلا مساحةً تجريبيّة لم يخترها صاحبها بنفسه وقد صار عضوًا في منظومة فعليّة (دعوة بالبريد مثلًا)
    const c = curOrg();
    if (!c || (c.kind === 'trial' && !localStorage.getItem(ORG_KEY + '_pick'))) {
      const pref = orgs.find(o => o.kind !== 'trial' && (o.rel === 'member' || o.rel === 'owner'))
        || orgs.find(o => o.rel === 'mutarabbi') || orgs.find(o => o.kind === 'trial') || orgs[0];
      setOrg(pref.id);
    } else setOrg(org);
  }
  function switchOrg(id) { setOrg(id); localStorage.setItem(ORG_KEY + '_pick', '1'); memo.clear(); location.reload(); }

  // المساحة التجريبيّة وحدها لها شريط تعريف، في الصفحة الرئيسة فقط (css)، ويُغلق
  const BAR_X = () => 'mq_trialbar_x|' + org;
  // منظومة العرض (معرّفها demo…): إن كانت فارغة عُرض ملؤها ببيانات خياليّة. والنوادي تُكتب أخيرًا: فإن انقطع الملء بقي الزرّ وأُعيد من أوّله بلا تكرار
  const DEMO_V = 'شهر-2';   // يتغيّر مع كلّ بيانات عرض جديدة (tools/demo/seed.json: config/demo)
  const isDemo = () => /^demo/.test(org || '');
  async function demoBar() {
    const full = (await loadCollection('clubs').catch(() => [0])).length, at = full ? await db.doc('config/demo').get().then(s => s.exists ? s.data().v : '').catch(() => DEMO_V) : null;
    if ((full && at === DEMO_V) || $('#mq-orgbar')) return;
    const b = document.createElement('div'); b.id = 'mq-orgbar'; b.className = 'mq-orgbar trial';
    b.innerHTML = full ? `<span><b>بيانات أحدث لمنظومة العرض</b>: شهر عمل كامل سجّلته كلّ الأدوار. تحلّ محلّ البيانات الخياليّة التي هنا.</span>
      <span class="mq-orgbar-a"><button type="button" class="btn-s" data-fill>حدّث بيانات العرض</button></span>`
      : `<span><b>منظومة تجريبيّة فارغة</b>: املأها بنوادٍ وأفواج ومتربّين وحصص وتقارير خياليّة لتجرّب عليها بحرّيّة.</span>
      <span class="mq-orgbar-a"><button type="button" class="btn-s" data-fill>املأها بالبيانات التجريبيّة</button></span>`;
    const btn = $('[data-fill]', b), t0 = btn.textContent;
    btn.onclick = async () => {
      if (!isDemo()) return;
      if (full && !(await Murtaqa.confirmBox('يُحذف كلّ ما في «منظومة العرض» وحدها، ومنه ما أضفتَه أنت فيها، وتحلّ محلّه البيانات الجديدة. ولا تُمسّ أيّ منظومة أخرى.', { title: 'تحديث بيانات العرض', yes: 'نعم، حدّثها' }))) return;
      btn.disabled = true;
      try {
        const all = await fetch('demo/seed.json').then(r => r.ok ? r.json() : Promise.reject()).catch(() => { throw new Error('لم تُنزَّل البيانات التجريبيّة، ولم يتغيّر شيء. تحقّق من الإنترنت ثمّ أعد المحاولة.'); }), by = {}; let n = 0;
        for (const x of all) (by[x.p.split('/')[0]] ||= []).push({ id: x.p.slice(x.p.indexOf('/') + 1), data: x.d });
        const keep = new Set(all.map(x => x.p));
        if (full) { btn.textContent = 'جارٍ إخلاء القديم…';
          const has = []; for (let from = 0; ; from += 1000) { const l = await rest('GET', `docs?select=path&org=eq.${enc(org)}&order=path.asc&limit=1000&offset=${from}`); has.push(...l.map(x => x.path)); if (l.length < 1000) break; }
          const old = has.filter(p => !keep.has(p) && (!/^access(_requests)?\//.test(p) || /\/demo-/.test(p)));   // الحسابات الحقيقيّة تبقى
          for (let i = 0; i < old.length; i += 40) await rest('DELETE', `docs?org=eq.${enc(org)}&path=in.(${old.slice(i, i + 40).map(p => enc('"' + p + '"')).join()})`, { headers: { prefer: 'return=minimal' } }); }
        const last = (c) => c === 'config' ? 2 : c === 'clubs' ? 1 : 0;   // علامة الإصدار تُكتب آخرًا: فإن انقطع التحديث بقي زرّه
        for (const c of Object.keys(by).sort((x, y) => last(x) - last(y)))
          await Murtaqa.setMany(c, by[c], (k) => { btn.textContent = `جارٍ الملء… ${Math.round((n + k) / all.length * 100)}٪`; if (k === by[c].length) n += k; });
        note('امتلأت المنظومة التجريبيّة'); setTimeout(() => location.reload(), 900);
      } catch (e) { note(e.message, 'err'); btn.disabled = false; btn.textContent = t0; }
    };
    const app = $('#app'), v = $('#view'); if (app && v) app.insertBefore(b, v);
  }
  function orgBar() {
    const o = curOrg(); $('#mq-orgbar')?.remove();
    if (o && isDemo() && o.admin) return demoBar();
    if (!o || o.kind !== 'trial') return;
    try { if (localStorage.getItem(BAR_X()) && o.req !== 'pending') return; } catch { /* لا تخزين */ }
    const b = document.createElement('div'); b.id = 'mq-orgbar'; b.className = 'mq-orgbar trial';
    // لا منظومة له غيرها: ربّما دخل ببريد غير المسجّل، فيُقال له ذلك صراحةً وفي كلّ صفحة، قبل أن يسجّل حصّة في غير مكانها
    const lone = orgs.every(x => x.kind === 'trial'), mail = auth?.user?.email;
    if (lone) b.classList.add('lone');
    b.innerHTML = lone ? `<span><b>مساحتك التجريبيّة</b>: لا يصل ما تسجّله هنا إلى أيّ منظومة.${o.req === 'pending' ? ' <span class="tag">طلب تحويلها إلى منظومة قيد المراجعة</span>' : ''}
        <span class="mq-lone-m">${mail ? `دخلت بالبريد <b dir="ltr">${esc(mail)}</b>، وليس مضافًا إلى منظومة. ` : ''}إن كنت مسجّلًا من قبل فبياناتك سليمة: ادخل ببريدك الأوّل.</span></span>
       <span class="mq-orgbar-a"><button type="button" class="btn-s" data-other>الدخول ببريد آخر</button><button type="button" class="btn-2 btn-s" data-o>لديّ دعوة</button><button type="button" class="mq-x" data-ox aria-label="إخفاء هذا التنبيه" title="إخفاء">×</button></span>`
      : `<span><b>مساحتك التجريبيّة</b>: كلّ شيء مفتوح لك، وما تضيفه هنا خاصّ بك لا يراه غيرك.${o.req === 'pending' ? ' <span class="tag">طلب تحويلها إلى منظومة قيد المراجعة</span>' : ''}</span>
       <span class="mq-orgbar-a"><button type="button" class="btn-2 btn-s" data-o>الانضمام إلى منظومة · التحويل</button><button type="button" class="mq-x" data-ox aria-label="إخفاء هذا التنبيه" title="إخفاء">×</button></span>`;
    $('[data-o]', b).onclick = accountSheet;
    const ot = $('[data-other]', b); if (ot) ot.onclick = async () => { ot.disabled = true; await signOut(); };
    $('[data-ox]', b).onclick = () => { try { localStorage.setItem(BAR_X(), '1'); } catch { /* لا تخزين */ } b.remove(); };
    const app = $('#app'), v = $('#view'); if (app && v) app.insertBefore(b, v);
  }
  // سطر في «المزيد»: أين أنا، وزرّ التبديل
  function moreLine() {
    const o = curOrg(), mine = o?.mine ? '<div class="mq-more-org"><span>أنت متربٍّ في هذه المنظومة أيضًا</span><button type="button" class="btn-2 btn-s" data-mq-mine>وِردي</button></div>' : '';
    if (!o || (o.kind !== 'trial' && orgs.length < 2)) return mine;
    return mine + `<div class="mq-more-org"><span>${o.kind === 'trial' ? '<b>مساحتك التجريبيّة</b>' : `أنت في <b>${esc(o.name)}</b>`}</span><button type="button" class="btn-2 btn-s" data-mq-org>${o.kind === 'trial' ? 'الانضمام · التحويل' : 'تبديل المنظومة'}</button></div>`;
  }

  // بطاقات المنظومات في «حسابي»
  // الصفات من التطبيق نفسه، فلا تتخلّف القائمة عنه. ومن عمله في نادٍ لا يُضاف بلا ناديه
  const roleT = (r) => Murtaqa.ROLES[r] || r;
  const needClub = (r) => Murtaqa.IN_CLUB.includes(r);
  const noClub = (r) => ['admin', 'followup', 'awtad_lead', 'raheel', 'circle_teacher'].includes(r);
  const roleMods = (r) => r === 'club_manager' ? ['manhal', 'awtad'] : r === 'awtad_lead' ? ['awtad'] : ['circle_teacher', 'quran_head'].includes(r) ? ['zad'] : ['followup', 'admin'].includes(r) ? Object.keys(Murtaqa.MODULE_KEYS) : ['manhal'];
  async function orgCards(el) {
    const o = curOrg();
    const list = orgs.map(x => `<li><button type="button" class="${x.id === org ? '' : 'btn-2 '}btn-s" data-sw="${esc(x.id)}" ${x.id === org ? 'disabled' : ''}>${x.id === org ? 'الحاليّة' : 'انتقل'}</button>
        <span><b>${esc(orgLabel(x))}</b> <span class="muted">· ${x.kind === 'trial' ? 'لك وحدك' : REL[x.rel] || ''}</span></span></li>`).join('');
    el.innerHTML = `<div class="card"><h3 style="margin:0 0 .4rem">منظوماتي</h3><ul class="mq-orgs">${list}</ul>
        ${orgs.some(x => x.kind === 'trial') ? '' : '<button type="button" class="btn-2 btn-s" data-trial>افتح مساحة تجريبيّة خاصّة بي</button>'}
        <form data-join class="mq-row" style="margin-top:.6rem"><label style="flex:1">رمز دعوة إلى منظومة<input name="code" dir="ltr" autocomplete="off" maxlength="12" placeholder="مثل: H7BF2W4K"></label><button>انضمام</button></form>
        <div class="muted" style="font-size:var(--t1)">أو افتح رابط الدعوة الذي أرسلته إليك إدارة المنظومة. وإن أضافت بريدك مسبقًا دخلتَها بصفتك مباشرة.</div></div>
      <div data-adm></div><div data-plat></div>`;
    el.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => switchOrg(b.dataset.sw));
    $('[data-trial]', el)?.addEventListener('click', async () => { try { switchOrg(await rpc('murtaqa_new_trial')); } catch (e) { note(e.message, 'err'); } });
    $('[data-join]', el).onsubmit = async (e) => {
      e.preventDefault(); const code = e.target.code.value.trim(); if (!code) return;
      try { const r = await rpc('murtaqa_join', { code });
        if (!r?.id) return note('رمز الدعوة غير صحيح؛ تحقّق منه أو اطلب رابطًا جديدًا.', 'err');
        switchOrg(r.id);
      } catch (x) { note(x.message, 'err'); }
    };
    if (o?.admin) adminCard($('[data-adm]', el), o).catch(() => {});
    if (o?.id === 'main' && o.rel === 'owner') platformCard($('[data-plat]', el)).catch(() => {});
  }

  async function adminCard(el, o) {
    const i = await rpc('murtaqa_org_info', { o: o.id });
    if (i.kind === 'trial') {
      el.innerHTML = `<div class="card"><h3 style="margin:0 0 .3rem">تحويل المساحة إلى منظومة فعليّة</h3>
        ${i.req === 'pending' ? `<p class="msg info" style="margin:.3rem 0">طلبك تحويلها إلى «${esc(i.req_name)}» قيد المراجعة؛ يصلك القرار هنا.</p>`
        : `${i.req === 'rejected' ? '<p class="msg err" style="margin:.3rem 0">لم يُقبل الطلب السابق؛ يمكنك تعديله وإعادة إرساله.</p>' : ''}
          <p class="muted" style="margin:.2rem 0 .5rem">إذا أردت أن يعمل معك مربّون ومساعدون، فاطلب تحويلها إلى منظومة باسم جمعيّتك أو مؤسّستك.
          تبقى بياناتك كما هي، وبعد الموافقة تحصل على رمز دعوة وتضيف أعضاءك.</p>
          <form data-req><label>اسم المنظومة<input name="nm" maxlength="120" required value="${esc(i.req_name || '')}"></label>
          <label>تعريف موجز (الولاية، طبيعة العمل)<textarea name="note" rows="2" maxlength="600"></textarea></label><button>إرسال الطلب</button></form>`}</div>`;
      $('[data-req]', el)?.addEventListener('submit', async (e) => {
        e.preventDefault(); const f = e.target;
        try { await rpc('murtaqa_request_org', { o: o.id, nm: f.nm.value, note: f.note.value }); note('أُرسل الطلب'); orgs = await rpc('murtaqa_my_orgs'); adminCard(el, o); }
        catch (x) { note(x.message, 'err'); }
      });
      return;
    }
    const circles = o.id === org ? (await Murtaqa.rowsOf('circles').catch(() => [])).filter(c => c.status !== 'متوقّفة') : [];
    const link = location.origin + location.pathname + '?join=' + i.code;
    el.innerHTML = `<div class="card"><h3 style="margin:0 0 .4rem">إدارة «${esc(i.name)}»</h3>
      ${i.owner ? `<form data-ren class="mq-row"><label style="flex:1">اسم المنظومة<input name="nm" maxlength="120" value="${esc(i.name)}"></label><button class="btn-2">حفظ</button></form>` : ''}
      <div style="margin:.5rem 0"><div class="muted" style="font-size:var(--t2)">رمز الدعوة: من أدخله أو فتح الرابط وصلك طلبه في «الصلاحيات» فتقبله وتسند إليه صفته:</div>
        <div class="mq-row" style="align-items:center"><b dir="ltr" style="font-size:var(--t4);letter-spacing:.12em">${esc(i.code || '')}</b>
        <button type="button" class="btn-s" data-cp>نسخ رابط الدعوة</button><button type="button" class="btn-2 btn-s" data-new>رمز جديد</button></div></div>
      <h4 style="margin:.8rem 0 .3rem">إضافة بريد مسبقًا</h4>
      <p class="muted" style="font-size:var(--t2);margin:0 0 .4rem">حين يدخل صاحب هذا البريد (بعد تأكيده) يجد نفسه في المنظومة بالصفة التي اخترتها، دون انتظار.</p>
      <form data-inv class="mq-row"><input name="mail" type="email" dir="ltr" required placeholder="name@example.com" style="flex:2">
        <select name="role" aria-label="الصفة" style="flex:1">${['mentor', ...Murtaqa.ROLE_ORDER.filter(r => r !== 'mentor' && r !== 'club_deputy')].map(k => `<option value="${k}">${esc(roleT(k))}</option>`).join('')}</select>
        <select name="club" aria-label="النادي" style="flex:1"><option value="">اختر ناديه</option>${o.id === org ? Murtaqa.liveClubs().map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('') : ''}</select>
        <select name="circle" aria-label="الحلقة" style="flex:1" hidden><option value="">اختر حلقته</option>${circles.map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.teacher ? ' · ' + esc(c.teacher) : ''}</option>`).join('')}</select><button>إضافة</button></form>
      <p class="muted" data-hint style="font-size:var(--t1);margin:.3rem 0"></p>
      <ul class="mq-orgs">${(i.invites || []).map(v => `<li><button type="button" class="btn-2 btn-s" data-rm="${esc(v.email)}">إلغاء</button>
        <span dir="ltr">${esc(v.email)}</span> <span class="muted">· ${v.data?.seat ? 'مقعد مربٍّ في فوجه' : esc(roleT(v.data?.role) + (v.data?.club_id ? ' في ' + Murtaqa.clubName(v.data.club_id) : needClub(v.data?.role) ? ' (بلا نادٍ: ألغِه وأضفه من جديد)' : ''))} · لم يدخل بعد</span></li>`).join('')}</ul></div>`;
    $('[data-cp]', el).onclick = async () => { try { await navigator.clipboard.writeText(link); note('نُسخ الرابط: ' + link); } catch { prompt('انسخ الرابط:', link); } };
    $('[data-new]', el).onclick = async () => { if (!confirm('يبطل الرمز الحاليّ ورابطه. أنشئ رمزًا جديدًا؟')) return;
      try { await rpc('murtaqa_org_code', { o: o.id }); adminCard(el, o); } catch (x) { note(x.message, 'err'); } };
    $('[data-ren]', el)?.addEventListener('submit', async (e) => { e.preventDefault();
      try { await rpc('murtaqa_org_rename', { o: o.id, nm: e.target.nm.value }); note('حُفظ الاسم'); orgs = await rpc('murtaqa_my_orgs'); } catch (x) { note(x.message, 'err'); } });
    const inv = $('[data-inv]', el), hint = () => { const r = inv.role.value; inv.club.hidden = noClub(r); if (noClub(r)) inv.club.value = '';
      inv.circle.hidden = r !== 'circle_teacher'; if (inv.circle.hidden) inv.circle.value = '';
      $('[data-hint]', el).textContent = r === 'mentor' || r === 'assistant' ? 'الأفضل للمربّي ومساعده أن يُكتب بريده في فوجه («الطاقم» ← «تعديل»)، فيُربط بفوجه مباشرة. ومن أُضيف من هنا تختار له فوجه من «الصلاحيات» بعد دخوله.'
        : r === 'circle_teacher' ? (circles.length ? 'يدخل فيجد حلقته أمامه مباشرة.' : 'أنشئ الحلقة أوّلًا في «الزاد»، ثمّ أضف بريد معلّمها.')
        : r === 'module_lead' ? 'بعد دخوله حدّد مشروعه من «الصلاحيات».' : r === 'admin' ? 'هذه الصفة تفتح كلّ شيء؛ لا تعطها إلا لمن تعرفه وتأتمنه.' : ''; };
    inv.role.onchange = hint; hint();
    inv.onsubmit = async (e) => { e.preventDefault(); const f = e.target, r = f.role.value;
      if (needClub(r) && !f.club.value) return note('هذه الصفة تعمل في نادٍ بعينه: اختر النادي', 'err');
      if (r === 'circle_teacher' && !f.circle.value) return note('اختر حلقة المعلّم', 'err');
      try { await rpc('murtaqa_invite', { o: o.id, mail: f.mail.value, roles: [r], club: f.club.value || null, ...(f.circle.value ? { circle: f.circle.value } : {}), mods: roleMods(r) }); note('أُضيف البريد'); adminCard(el, o); } catch (x) { note(x.message, 'err'); } };
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
      try { await rpc('murtaqa_uninvite', { o: o.id, mail: b.dataset.rm }); adminCard(el, o); } catch (x) { note(x.message, 'err'); } });
  }

  // مالك المنصّة: طلبات المنظومات الجديدة
  async function platformCard(el) {
    const rs = await rpc('murtaqa_org_requests');
    if (!rs?.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="card"><h3 style="margin:0 0 .4rem">طلبات منظومات جديدة</h3>
      <p class="muted" style="font-size:var(--t2);margin:0 0 .4rem">بموافقتك تصير المساحة التجريبيّة منظومةً مستقلّة يديرها صاحبها؛ ولا تطّلع أنت على بياناتها.</p>
      ${rs.map(r => `<div class="mq-req"><b>${esc(r.name)}</b><div class="muted" style="font-size:var(--t2)">${esc(r.by)} <span dir="ltr">${esc(r.email || '')}</span> · ${r.docs} سجلًّا</div>
        ${r.note ? `<div style="font-size:var(--t2);margin:.2rem 0">${esc(r.note)}</div>` : ''}
        <button type="button" class="btn-s" data-ok="${esc(r.id)}">موافقة</button> <button type="button" class="btn-2 btn-s" data-no="${esc(r.id)}">اعتذار</button></div>`).join('')}</div>`;
    el.querySelectorAll('[data-ok],[data-no]').forEach(b => b.onclick = async () => {
      try { await rpc('murtaqa_decide_org', { o: b.dataset.ok || b.dataset.no, ok: !!b.dataset.ok }); note(b.dataset.ok ? 'وُوفق على المنظومة' : 'سُجّل الاعتذار'); platformCard(el); }
      catch (x) { note(x.message, 'err'); } });
  }

  // رابط دعوة خاصّ بمقعد مربٍّ أو مساعد (من صفحة الفوج ← الطاقم)
  async function seatLink(staffId, name) {
    const c = await rpc('murtaqa_seat_code', { o: org, staff: staffId });
    const link = location.origin + location.pathname + '?seat=' + org + '.' + c;
    const msg = `رابط دعوة ${name || 'المربّي'}: من يفتحه ويسجّل يُربط حسابه بهذا المقعد مباشرة، ويُستعمل مرّة واحدة.`;
    try { if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ title: 'دعوة إلى مُرتقى', text: msg, url: link }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(link); note('نُسخ ' + msg); } catch { prompt(msg, link); }
  }

  // بريد المربّي في مقعده: دعوةٌ تُستلم عند دخوله (للإدارة وحدها، وتُفحص في القاعدة)
  const seatInvite = (staffId, mail) => rpc('murtaqa_seat_invite', { o: org, staff: staffId, mail: mail || '' });

  /* ---------- الإشعارات (Web Push): تصل ولو كان التطبيق مغلقًا ---------- */
  const FN = URL0 + '/functions/v1/murtaqa-push';
  const b64u = (s) => { const r = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const push = {
    supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    async current() {
      const reg = await navigator.serviceWorker.getRegistration();
      return reg ? reg.pushManager.getSubscription() : null;
    },
    async status() {
      if (isIOS && !standalone()) return 'install';
      if (!push.supported()) return 'unsupported';
      if (Notification.permission === 'denied') return 'denied';
      return Notification.permission === 'granted' && await push.current() ? 'on' : 'off';
    },
    async save(s) {
      const j = s.toJSON();
      await rest('POST', 'push_subs?on_conflict=uid,endpoint', { body: { endpoint: j.endpoint, sub: j },
        headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
    },
    async enable() {
      if (await Notification.requestPermission() !== 'granted') throw new Error('لم يُسمح بالإشعارات على هذا الجهاز.');
      const reg = await navigator.serviceWorker.ready;
      const r = await fetch(FN + '?op=key').catch(() => null);
      const key = r && r.ok ? (await r.json()).key : null;
      if (!key) throw new Error('تعذّر الوصول إلى خادم الإشعارات؛ تحقّق من الاتّصال وأعد المحاولة.');
      let s = await reg.pushManager.getSubscription();
      if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
      await push.save(s);
    },
    async test() {
      const r = await fetch(FN, { method: 'POST', headers: { authorization: 'Bearer ' + await token(), 'content-type': 'application/json' },
        body: JSON.stringify({ op: 'test' }) }).catch(() => null);
      if (!r || !r.ok) throw new Error('تعذّر إرسال الإشعار التجريبي.');
      return r.json();
    },
    async disable() {
      const s = await push.current(); if (!s) return;
      await rest('DELETE', 'push_subs?endpoint=eq.' + encodeURIComponent(s.endpoint)).catch(() => {});
      await s.unsubscribe().catch(() => {});
    }
  };
  const note = (t, kind = 'ok') => { try { Murtaqa.toast(t, kind); } catch { alert(t); } };
  const isAdm = () => { try { return !!Murtaqa.state.admin; } catch { return false; } };
  async function pushCard(el) {
    if (!el) return;
    const st = await push.status().catch(() => 'unsupported');
    const body = {
      on: `<p style="margin:.2rem 0 .7rem"><span class="tag ok">مفعّلة على هذا الجهاز</span>
            يصلك إشعار كلّما أُسندت إليك صلاحية أو عُدّلت، وكلّما أُسندت إليك مهمّة متابعة${isAdm() ? '، وكلّما سجّل أخ جديد ينتظر صلاحيته' : ''}، ولو كان مُرتقى مغلقًا.</p>
          <button class="btn-s" data-p="test">إرسال إشعار تجريبي</button> <button class="btn-2 btn-s" data-p="off">إيقافها على هذا الجهاز</button>`,
      off: `<p style="margin:.2rem 0 .7rem">فعّلها ليصلك إشعار على هذا الجهاز (حاسوبًا كان أو هاتفًا) كلّما أُسندت إليك صلاحية أو مهمّة${isAdm() ? '، وكلّما طلب أحدٌ الالتحاق' : ''}.
            فعّلها على كلّ جهاز تريد أن يصلك عليه الإشعار.</p>
          <button data-p="on">تفعيل الإشعارات على هذا الجهاز</button>`,
      install: `<p style="margin:.2rem 0 .7rem">على الآيفون والآيباد لا تعمل الإشعارات إلا بعد تثبيت مُرتقى على الشاشة الرئيسية:
            ثبّته، ثمّ افتحه من أيقونته، وعُد إلى هذه الصفحة لتفعيلها.</p>
          <button class="btn-2" data-p="install">كيف أثبّته؟</button>`,
      denied: `<p style="margin:.2rem 0 0">الإشعارات محظورة لهذا الموقع في إعدادات المتصفّح. افتح إعدادات الموقع (القفل بجانب الرابط، أو إعدادات التطبيق في الهاتف)،
            واسمح بالإشعارات، ثمّ أعد فتح هذه الصفحة.</p>`,
      unsupported: `<p style="margin:.2rem 0 0" class="muted">هذا المتصفّح لا يدعم الإشعارات. استعمل Chrome أو Edge أو Safari حديثًا.</p>`
    }[st];
    el.innerHTML = `<div class="card"><header><h3>الإشعارات</h3></header>${body}</div>`;
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try {
        if (b.dataset.p === 'install') return installHelp();
        if (b.dataset.p === 'on') { await push.enable(); note('فُعّلت الإشعارات على هذا الجهاز'); await push.test().catch(() => {}); }
        if (b.dataset.p === 'off') { await push.disable(); note('أُوقفت على هذا الجهاز'); }
        if (b.dataset.p === 'test') { const r = await push.test(); note(r.sent ? 'أُرسل؛ سيظهر الإشعار خلال لحظات' : 'لم يصل إلى الجهاز؛ أعد التفعيل', r.sent ? 'ok' : 'err'); }
      } catch (e) { note(e.message || 'تعذّر ذلك', 'err'); }
      finally { b.disabled = false; pushCard(el); }
    });
  }
  // يجدّد الاشتراك بصمت عند كلّ فتح (قد يغيّره المتصفّح من حين لآخر)
  async function pushRenew() {
    try { if (push.supported() && Notification.permission === 'granted') { const s = await push.current(); if (s) await push.save(s); } } catch { /* لا شيء */ }
  }
  // الضغط على إشعار والتطبيق مفتوح: انتقل إلى الصفحة المقصودة
  navigator.serviceWorker?.addEventListener('message', (e) => {
    if (e.data?.mq !== 'open') return;
    try { const v = new URL(e.data.url).searchParams.get('v'); if (v) Murtaqa.go(v); } catch { /* لا شيء */ }
  });

  /* ---------- المساعد الذكيّ: عبر دالّة الخادم، بالمفتاح المحفوظ فيها ---------- */
  const ASK_FN = URL0 + '/functions/v1/murtaqa-ask';
  const ASK_ERR = {
    no_key: 'المساعد الذكيّ لم يُفعَّل بعد: تضع الإدارة مفتاحه في إعدادات Supabase.',
    limit: 'بلغتَ حدّ الطلبات اليوميّ؛ يتجدّد غدًا.',
    busy: 'المساعد مشغولٌ الآن؛ أعد بعد دقيقة.',
    budget: 'بلغ المساعد ميزانيته لهذا الشهر؛ يعود في أوّل الشهر القادم.',
    member: 'المساعد الذكيّ لأصحاب الصلاحيات في المنظومة.',
    refusal: 'اعتذر النموذج عن هذا السؤال؛ أعد صياغته.',
  };
  // onText({text}): يُستدعى بالنصّ كلّه كلّما وصلت قطعةٌ جديدة (الكتابة الحيّة)
  async function ask(payload, onText) {
    if (navigator.onLine === false) throw Object.assign(new Error('أنت دون اتّصال؛ الإجابة الآلية تحتاج الشبكة.'), { code: 'offline' });
    const r = await fetch(ASK_FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + await token() },
      body: JSON.stringify({ ...payload, stream: !!onText && !!window.ReadableStream }) }).catch(() => null);
    if (!r) throw Object.assign(new Error('تعذّر الوصول إلى الخادم؛ تحقّق من الاتّصال.'), { code: 'net' });
    const fail = (code) => Object.assign(new Error(ASK_ERR[code] || 'تعذّرت الإجابة الآن؛ أعد المحاولة بعد قليل.'), { code: code || 'server' });
    if (r.ok && (r.headers.get('content-type') || '').startsWith('text/event-stream') && r.body) {
      const rd = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '', text = '', end = null;
      for (;;) {
        const { value, done } = await rd.read(); if (done) break; buf += value;
        let i; while ((i = buf.indexOf('\n')) >= 0) {
          const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!ln.startsWith('data:')) continue;
          let j; try { j = JSON.parse(ln.slice(5)); } catch { continue; }
          if (j.d) { text += j.d; onText({ text }); }
          if (j.done) end = j;
          if (j.error) throw fail(j.error);
        }
      }
      if (!text.trim()) throw fail('server');
      return { text: text.trim(), sources: Array.isArray(end?.sources) ? end.sources : [], web: !!end?.web, left: end?.left };
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.text) throw fail(j.error);
    return { text: j.text, sources: Array.isArray(j.sources) ? j.sources : [], web: j.web, left: j.left };
  }

  // نصوص أهل العلم بمصادرها (مجّانيّة، بلا مفتاح): {mode:'topic'|'verify', q} أو {mode:'tafsir', s, a} أو {mode:'page', b, p}
  const TEXTS_ERR = { slow: 'أسئلةٌ كثيرة في وقتٍ قصير؛ أعد بعد دقيقة.', member: 'هذا البحث لأصحاب الصلاحيات في المنظومة.', busy: 'تعذّر الوصول إلى الكتاب الآن؛ أعد بعد قليل.' };
  async function texts(payload) {
    if (navigator.onLine === false) throw Object.assign(new Error('أنت دون اتّصال؛ البحث في كتب أهل العلم يحتاج الشبكة.'), { code: 'offline' });
    const r = await fetch(URL0 + '/functions/v1/murtaqa-texts', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + await token() }, body: JSON.stringify(payload) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok) throw Object.assign(new Error(TEXTS_ERR[j.error] || 'تعذّر البحث في كتب أهل العلم الآن؛ أعد المحاولة بعد قليل.'), { code: j.error || 'net' });
    return j;
  }

  // «تكلّم» بسمعٍ أدقّ: التسجيل يُكتب ويُفهم موضوعه في الخادم. وإن تعذّر عاد التطبيق إلى سمع المتصفّح بقيّة الجلسة
  const VOICE_FN = URL0 + '/functions/v1/murtaqa-voice';
  let voiceP = null;
  const voiceReady = () => voiceP ||= fetch(VOICE_FN, { headers: { apikey: KEY } }).then(r => r.json()).then(j => !!j.ready).catch(() => { voiceP = null; return false; });
  async function voice(blob, mode, signal) {
    const lim = new AbortController(), t = setTimeout(() => lim.abort(), 45000); signal?.addEventListener('abort', () => lim.abort());
    const r = await fetch(VOICE_FN + (mode === 'verify' ? '?m=verify' : ''), { method: 'POST', signal: lim.signal, headers: { 'Content-Type': blob.type || 'audio/webm', apikey: KEY, Authorization: 'Bearer ' + await token() }, body: blob }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; clearTimeout(t);
    if (r?.ok) return j;
    if (j.error === 'slow') throw new Error(TEXTS_ERR.slow);
    if (navigator.onLine === false) throw new Error('أنت دون اتّصال؛ التعرّف على الصوت يحتاج الشبكة.');
    voiceP = Promise.resolve(false); throw Object.assign(new Error('تعذّر السمع الدقيق الآن.'), { code: 'voice' });
  }

  // هل وُضع مفتاح المساعد في الخادم؟ (بلا مفتاح تبقى ميزات المساعد مخفيّة، ويعمل الباقي كلّه)
  let readyP = null;
  const aiReady = () => readyP ||= fetch(ASK_FN, { headers: { apikey: KEY } }).then(r => r.json()).then(j => !!j.ready).catch(() => false);
  // استهلاك المساعد (للمالك وحده؛ يرفضه الخادم لغيره فلا تظهر البطاقة)
  async function aiUseCard(el) {
    if (!el) return;
    let u = null;
    try { const r = await fetch(ASK_FN + '?usage=1', { headers: { apikey: KEY, Authorization: 'Bearer ' + await token() } }); if (r.ok) u = await r.json(); } catch { /* لا شيء */ }
    if (!u?.month || u.provider === 'none') { el.innerHTML = ''; return; }
    const usd = (v) => (Number(v) || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const n = (v) => (Number(v) || 0).toLocaleString('ar-DZ');
    const line = (t, x) => `<tr><td>${t}</td><td>${n(x.req)} طلب${x.users ? ` · ${n(x.users)} مستخدم` : ''}</td><td dir="ltr" style="text-align:end"><b>${usd(x.usd)}</b></td></tr>`;
    const est = u.day ? u.month.usd / u.day * u.days : 0;
    el.innerHTML = `<div class="card"><header><h3>استهلاك المساعد الذكيّ</h3></header>
      ${u.provider === 'free' ? '<p style="margin:.2rem 0 .6rem">يعمل المساعد الآن بالخدمة المجّانية، فلا كلفة عليه.</p>' : ''}
      <div class="tw"><table><tbody>${line('اليوم', u.today)}${line('هذا الشهر', u.month)}${line('الشهر الماضي', u.prev)}
        ${u.provider === 'claude' && u.month.req ? `<tr><td>المتوقّع إلى آخر الشهر</td><td class="muted">على وتيرة الأيّام الماضية</td><td dir="ltr" style="text-align:end">≈ ${usd(est)}</td></tr>` : ''}</tbody></table></div>
      ${u.provider === 'claude' && u.budget >= 0 ? `<div style="margin:.6rem 0 .2rem">الميزانية الشهرية: <b dir="ltr">${usd(u.budget)}</b> · صُرف منها <b dir="ltr">${usd(u.month.usd)}</b>
        <div style="height:.45rem;border-radius:1rem;background:var(--line,#ddd);overflow:hidden;margin-top:.3rem"><div style="height:100%;width:${Math.min(100, Math.round(u.month.usd / (u.budget || 1) * 100))}%;background:var(--brand-2,#2a7)"></div></div>
        <div class="muted" style="font-size:var(--t1);margin-top:.25rem">إذا بلغها توقّف الصرف حتى أوّل الشهر، وأجاب المساعد بالخدمة المجّانية إن وُضع مفتاحها.</div></div>` : ''}
      <p class="muted" style="margin:.5rem 0 0;font-size:var(--t1)">الحدّ اليوميّ: ${n(u.cap)} طلبات لكلّ مستخدم. الأرقام تقديرٌ بالأسعار المعلنة لكلّ طلب، والفاتورة الدقيقة في حساب الفوترة عند مزوّد الخدمة.</p></div>`;
  }
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-mq-mine]')) { localStorage.setItem(AS_KEY, org); location.reload(); } });
  window.MurtaqaCloud = { texts, voice, voiceReady, rpcOrg: (fn, body = {}) => rpc(fn, { o: org, ...body }), mine: () => readThrough('mine', () => rpc('murtaqa_mine', { o: org })), mineKeep: (d) => idb.set(ckey('mine'), d), uid: () => auth?.user?.id || '', orgKey: () => curOrg()?.id || '', seatLink, seatInvite, decorate, installHelp, signOut, configured, pushCard, push, ask, aiReady, aiUseCard, moreLine, orgNow, accountSheet, adminLog: () => rpc('murtaqa_log', { o: org, n: 200 }), orgId: () => org };

  addEventListener('DOMContentLoaded', async () => {
    if (!configured) {
      screen(`<div class="card" style="text-align:start;max-width:30rem"><h3 style="margin-top:0">لم تُربط قاعدة البيانات بعد</h3>
        <p>افتح الملفّ <code>js/config.js</code> وضع فيه رابط مشروع Supabase ومفتاحه العامّ (Publishable key)، كما في دليل الإعداد.</p></div>`);
      return;
    }
    // العودة من رابط استعادة كلمة المرور
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get('type') === 'recovery' && h.get('access_token')) {
      saveAuth({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'),
        expires_at: Number(h.get('expires_at')) || Math.floor(Date.now() / 1000) + 3600, user: null });
      return newPasswordScreen(h.get('access_token'));
    }
    // العودة من رابط تأكيد البريد: يدخل مباشرة
    if (h.get('access_token') && h.get('refresh_token')) {
      saveAuth({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'),
        expires_at: Number(h.get('expires_at')) || Math.floor(Date.now() / 1000) + 3600, user: null });
      history.replaceState(null, '', location.pathname + location.search);
    } else if (h.get('error_code') || h.get('error')) {
      history.replaceState(null, '', location.pathname + location.search);
      if (!auth) return loginScreen('in', h.get('error_code') === 'otp_expired'
        ? 'هذا الرابط استُعمل من قبل أو انتهت مدّته. جرّب الدخول؛ وإن تعذّر فاطلب رسالة جديدة.' : 'تعذّر فتح الرابط. جرّب الدخول، أو اطلب رسالة جديدة.');
    }
    const gb = await googleBack();
    if (gb) return auth ? start() : loginScreen('in', esc(gb));
    start();
  });

  /* ---------- عامل الخدمة: يحفظ ملفّات التطبيق للفتح السريع ودون اتّصال ----------
     النسخة الجديدة تُؤخذ من غير سؤال حيث لا يضيع شيء: عند الفتح قبل أن يلمس المستخدم الصفحة، أو حين يترك التطبيق إلى غيره.
     وما عدا ذلك شريط فيه زرّ. ومن في صفحة الدخول (قد خرج ليأتي بالرمز من بريده) لا تُعاد صفحته. */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    let acted = false, ready = false; for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { acted = true; }, { capture: true, once: true });
    const inApp = () => $('#app') && !$('#app').classList.contains('hidden');
    const free = () => inApp() && typeof Murtaqa !== 'undefined' && !Murtaqa.unsaved() && !$('#modal-root')?.innerHTML && !$('.modal-bg,#leave-ask')
      && ![...document.querySelectorAll('#view textarea,#view input:not([type=checkbox]):not([type=radio])')].some(x => x.value !== x.defaultValue);
    const swap = () => { try { if (Date.now() - (+sessionStorage.getItem('mq_swap') || 0) < 6e4) return false; sessionStorage.setItem('mq_swap', Date.now()); } catch { return false; } location.reload(); return true; };
    const offer = () => { ready = true; if ((!acted && performance.now() < 2e4 && (free() || !inApp() && ![...document.querySelectorAll('input')].some(x => x.value && x.type !== 'checkbox'))) && swap()) return; if ($('.mq-update')) return;
      const d = document.createElement('div'); d.className = 'msg info mq-update';
      d.innerHTML = 'نسخة أحدث من مُرتقى جاهزة. <button class="btn-s">تحديث الآن</button>';
      $('button', d).onclick = () => location.reload(); document.body.appendChild(d); };
    addEventListener('load', () => { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').then(reg => {
      const watch = (w) => { if (!w || !had) return; const go = () => { if (w.state === 'activated') offer(); }; w.addEventListener('statechange', go); go(); };
      watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing));
      // والتطبيق المفتوح أيّامًا يسأل عن الجديد حين يُعاد إليه
      let asked = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') { if (ready && free()) swap(); return; }
        if (Date.now() - asked > 36e5) { asked = Date.now(); reg.update().catch(() => {}); } });
    }).catch(() => {}); });
  }
})();
