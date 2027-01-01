// اختبار النسخة المستقلّة: خادم يحاكي Supabase (Auth + REST + سياسات RLS نفسها) ويخدم web/
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', 'dist'), OUT = path.join(__dirname, 'out');
const KEY = 'sb_publishable_TESTKEY_abcdefghijklmnop';
const users = {}, tokens = {}, docs = new Map(), askLog = [], confirmMail = {}, badWrites = []; let owner = null; const hits = { refresh: 0, rest: 0 };
const sess = (u) => { const at = 'at_' + crypto.randomBytes(8).toString('hex'), rt = 'rt_' + crypto.randomBytes(8).toString('hex');
  tokens[at] = u.id; tokens[rt] = u.id;
  return { access_token: at, refresh_token: rt, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: pub(u) }; };
const pub = (u) => ({ id: u.id, email: u.email, user_metadata: u.meta });
// المنظومات: الوثائق مفتاحها «المنظومة::المسار»، والسياسات نفسها التي في orgs.sql
const seatCodes = {};
const orgs = { main: { name: 'المنظومة', owner: null, kind: 'org', join_code: 'MAINCODE1', at: 0 } }, invites = {};
const K = (o, p) => o + '::' + p, D = (p, o = 'main') => docs.get(K(o, p));
const isOwner = (uid, o) => !!uid && (orgs[o]?.owner === uid || (o === 'main' && uid === owner));
const isMember = (uid, o) => { const d = D('access/' + uid, o); return !!d && (d.status || 'active') !== 'suspended'; };
const isAdmin = (uid, o) => isOwner(uid, o) || (isMember(uid, o) && D('access/' + uid, o).role === 'admin');
const inOrg = (uid, o) => isOwner(uid, o) || docs.has(K(o, 'access/' + uid)) || docs.has(K(o, 'access_requests/' + uid));
const canRead = (uid, o, p) => isOwner(uid, o) || isMember(uid, o) || p === 'access/' + uid || p === 'access_requests/' + uid
  || (['clubs', 'groups'].includes(p.split('/')[0]) && inOrg(uid, o));
const canWrite = (uid, o, p) => { const col = p.split('/')[0];
  if (col === 'access') return isAdmin(uid, o);
  if (col === 'access_requests') return (p === 'access_requests/' + uid && o === 'main') || isAdmin(uid, o);
  return isOwner(uid, o) || isMember(uid, o); };
// البيانات الشخصيّة: القواعد نفسها التي في private.sql (وتُختبر هناك على Postgres فعليّ في tests/private_test.sh)
const PK = { members: ['phone', 'guardian_phone', 'address', 'birth_date'], joins: ['phone', 'guardian_phone', 'address', 'birth_date'], circles: ['email', 'email_old'], students: ['guardian_phone', 'birth_date'], staff: ['phone', 'email', 'invited'], access: ['email'], access_requests: ['email'], trainees: ['phone'], campers: ['phone'], center_staff: ['phone'], activities: ['contacts'] };
const canPriv = (uid, o, p, d) => { const c = p.split('/')[0], a = isMember(uid, o) ? D('access/' + uid, o) : null;
  if (isAdmin(uid, o) || ((c === 'access' || c === 'access_requests') && p === c + '/' + uid)) return true;
  if (!a || !d) return false; const rs = a.roles || [a.role];
  if (['trainees', 'activities'].includes(c)) return (c === 'activities' && d.by_id === uid) || (a.club_id === d.club_id && rs.some(r => r === 'club_manager' || r === { trainees: 'training', activities: 'activities' }[c]));
  if (c === 'staff' && d.account_id === uid) return true;
  if (c === 'members' && rs.some(r => r === 'mentor' || r === 'assistant') && (a.group_ids || []).includes(d.group_id)) return true;
  return rs.includes('club_manager') && !!a.club_id && a.club_id === (c === 'access' ? d.club_id : D('groups/' + d.group_id, o)?.club_id); };
const stripPriv = (p, d) => { const r = { ...d }; for (const k of PK[p.split('/')[0]] || []) delete r[k]; return r; };
const myOrgs = (uid) => {
  const rel = {};
  for (const [id, o] of Object.entries(orgs)) if (isOwner(uid, id)) rel[id] = 'owner';
  for (const k of docs.keys()) { const [o, p] = k.split('::');
    if (p === 'access/' + uid && !rel[o]) rel[o] = (docs.get(k).status || 'active') === 'suspended' ? 'suspended' : 'member';
    if (p === 'access_requests/' + uid && !rel[o]) rel[o] = 'pending'; }
  return Object.entries(rel).map(([id, r]) => ({ id, rel: r, name: orgs[id]?.name || 'المنظومة', kind: orgs[id]?.kind || 'org', req: orgs[id]?.req || null,
    req_name: r === 'owner' ? orgs[id]?.req_name || null : null, admin: isAdmin(uid, id) }))
    .sort((a, b) => (a.kind === 'trial') - (b.kind === 'trial') || (orgs[a.id]?.at || 0) - (orgs[b.id]?.at || 0));
};
let seq = 0;
const newTrial = (uid) => { const t = Object.keys(orgs).find(id => orgs[id].owner === uid && orgs[id].kind === 'trial');
  if (t) return t; const id = 'ttest' + (++seq); orgs[id] = { name: 'مساحتي التجريبيّة', owner: uid, kind: 'trial', at: Date.now() + seq }; return id; };
function rpcCall(uid, fn, B) {
  const u = users[uid], deny = [403, { code: '42501', message: 'forbidden' }];
  switch (fn) {
    case 'murtaqa_private': { const out = {};
      for (const [k, d] of docs) { const [o, p] = k.split('::'), c = p.split('/')[0]; if (o !== B.o || c !== B.c || (B.p && p !== B.p) || !canPriv(uid, o, p, d)) continue;
        const v = Object.fromEntries(PK[c].filter(x => d[x] != null).map(x => [x, d[x]])); if (Object.keys(v).length) out[p] = v; }
      return [200, out]; }
    case 'murtaqa_is_owner': return [200, isOwner(uid, B.o || 'main')];
    case 'murtaqa_my_orgs': return [200, myOrgs(uid)];
    case 'murtaqa_start':
      for (const [k, v] of Object.entries(invites)) { const [o, mail] = k.split('::');
        if (mail === u.email.toLowerCase() && v.seat) { seatCodes.MAILSEAT = { o, staff: v.seat }; rpcCall(uid, 'murtaqa_claim_seat', { o, code: 'MAILSEAT' }); delete seatCodes.MAILSEAT; delete invites[k]; continue; }
        if (mail === u.email.toLowerCase()) { if (!docs.has(K(o, 'access/' + uid))) docs.set(K(o, 'access/' + uid), { ...v, name: u.meta?.name, email: mail, status: 'active' });
          docs.delete(K(o, 'access_requests/' + uid)); delete invites[k]; } }
      if (!myOrgs(uid).length) newTrial(uid);
      return [200, myOrgs(uid)];
    case 'murtaqa_new_trial': return [200, newTrial(uid)];
    case 'murtaqa_join': {
      const id = Object.keys(orgs).find(i => orgs[i].kind === 'org' && orgs[i].join_code === String(B.code).trim().toUpperCase());
      if (!id) return [200, { error: 'code' }];
      if (!docs.has(K(id, 'access/' + uid)) && !isOwner(uid, id) && !docs.has(K(id, 'access_requests/' + uid)))
        docs.set(K(id, 'access_requests/' + uid), { name: u.meta?.name, email: u.email, at: '2026-12-20', via: 'code' });
      return [200, { id, name: orgs[id].name }]; }
    case 'murtaqa_org_info': { if (!isAdmin(uid, B.o)) return deny; const o = orgs[B.o];
      return [200, { id: B.o, name: o.name, kind: o.kind, code: o.join_code || null, owner: o.owner === uid || (B.o === 'main' && uid === owner), req: o.req || null, req_name: o.req_name || null,
        invites: Object.entries(invites).filter(([k]) => k.startsWith(B.o + '::')).map(([k, v]) => ({ email: k.split('::')[1], data: v })) }]; }
    case 'murtaqa_org_code': if (!isAdmin(uid, B.o)) return deny; orgs[B.o].join_code = 'NEW' + (++seq) + 'CODE'; return [200, orgs[B.o].join_code];
    case 'murtaqa_org_rename': if (!isOwner(uid, B.o)) return deny; orgs[B.o].name = B.nm; return [200, null];
    case 'murtaqa_invite': if (!isAdmin(uid, B.o) || orgs[B.o].kind !== 'org') return deny;
      invites[B.o + '::' + B.mail.trim().toLowerCase()] = { role: B.roles[0], roles: B.roles, ...(B.club ? { club_id: B.club } : {}), ...(B.mods ? { modules: B.mods } : {}), ...(B.circle ? { circle_ids: [B.circle] } : {}) }; return [200, null];
    case 'murtaqa_seat_invite': if (!isAdmin(uid, B.o)) return deny;
      for (const [k, v] of Object.entries(invites)) if (k.startsWith(B.o + '::') && v.seat === B.staff) delete invites[k];
      if (B.mail) invites[B.o + '::' + B.mail] = { seat: B.staff }; return [200, null];
    case 'murtaqa_uninvite': if (!isAdmin(uid, B.o)) return deny; delete invites[B.o + '::' + B.mail.toLowerCase()]; return [200, null];
    case 'murtaqa_request_org': if (orgs[B.o]?.owner !== uid || orgs[B.o].kind !== 'trial') return deny;
      Object.assign(orgs[B.o], { req: 'pending', req_name: B.nm, req_note: B.note }); return [200, null];
    case 'murtaqa_org_requests': if (uid !== owner) return deny;
      return [200, Object.entries(orgs).filter(([, o]) => o.req === 'pending').map(([id, o]) => ({ id, name: o.req_name, note: o.req_note, by: users[o.owner]?.meta?.name, email: users[o.owner]?.email,
        docs: [...docs.keys()].filter(k => k.startsWith(id + '::')).length }))];
    case 'murtaqa_decide_org': if (uid !== owner) return deny; { const o = orgs[B.o];
      if (B.ok) Object.assign(o, { kind: 'org', name: o.req_name, req: null, join_code: 'ORG' + (++seq) + 'CODE' }); else o.req = 'rejected'; return [200, null]; }
    case 'murtaqa_delete_me': return [200, 'deleted'];
    case 'murtaqa_seat_code': { if (!isAdmin(uid, B.o)) return deny; const st = D('staff/' + B.staff, B.o);
      if (!st || st.account_id) return [400, { code: '23514', message: 'seat' }];
      for (const [k, v] of Object.entries(seatCodes)) if (v.o === B.o && v.staff === B.staff) delete seatCodes[k];
      const c = 'SEAT' + (++seq) + 'CODEXX'; seatCodes[c] = { o: B.o, staff: B.staff }; return [200, c]; }
    case 'murtaqa_claim_seat': { const x = seatCodes[String(B.code).toUpperCase()]; if (!x || x.o !== B.o) return [200, { error: 'code' }];
      const st = D('staff/' + x.staff, x.o); if (st.account_id && st.account_id !== uid) return [200, { error: 'taken' }];
      const g = D('groups/' + st.group_id, x.o) || {}, role = st.role === 'مساعد المربّي' ? 'assistant' : 'mentor';
      const a = D('access/' + uid, x.o) || { role, roles: [role], group_ids: [st.group_id], modules: ['manhal'], status: 'active' };
      docs.set(K(x.o, 'access/' + uid), { ...a, name: st.name, account_name: u.meta?.name, email: u.email, club_id: a.club_id || g.club_id });
      docs.set(K(x.o, 'staff/' + x.staff), { ...st, account_id: uid }); docs.delete(K(x.o, 'access_requests/' + uid));
      for (const k of Object.keys(seatCodes)) if (seatCodes[k] === x) delete seatCodes[k];
      return [200, { id: x.o, name: orgs[x.o]?.name || 'المنظومة', seat: st.name, group: g.name }]; }
  }
  return [404, { message: 'no rpc' }];
}
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const send = (r, code, obj, h = {}) => { r.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...h }); r.end(obj === undefined ? '' : JSON.stringify(obj)); };

const fileHits = {};
const bad = { mode: '' }, goo = {};
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); let body = ''; fileHits[u.pathname] = (fileHits[u.pathname] || 0) + 1;
  q.on('data', c => body += c); q.on('end', () => {
    const B = body ? JSON.parse(body) : {};
    if (u.pathname === '/test/owner') { owner = Object.values(users).find(x => x.email === B.email).id; orgs.main.owner = owner; return send(r, 200, { ok: true }); }
    if (u.pathname === '/test/bulk') { for (let i = 0; i < B.n; i++) docs.set(K('main', `members/bulk${String(i).padStart(5, '0')}`), { full_name: 'عضو ' + i, group_id: B.g }); return send(r, 200, { ok: true }); }
    if (u.pathname === '/sb/functions/v1/murtaqa-ask') {
      if (q.method === 'GET' && u.searchParams.has('usage')) {
        const uid = tokens[(q.headers.authorization || '').replace('Bearer ', '')];
        if (!uid || uid !== owner) return send(r, 403, { error: 'member' });
        const z = { req: 0, users: 0, in: 0, out: 0, s: 0, usd: 0 };
        return send(r, 200, { today: { ...z, req: 4, users: 2, usd: 0.27 }, month: { ...z, req: 40, users: 6, usd: 3.9 }, prev: z, cap: 10, budget: 20, day: 10, days: 31, provider: 'claude' });
      }
      if (q.method === 'GET') return send(r, 200, { ready: true });
      askLog.push(B);
      if (!B.stream) return send(r, 200, { text: 'جوابٌ كامل', sources: [], web: false, left: 9 });
      r.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8' });
      const parts = ['## الجواب', '\nأوّلُ ', 'الكلام ', 'وآخرُه ﴿'.slice(0, 7), '{{ق:2:153}}'];
      let i = 0; const tick = () => { if (i < parts.length) { r.write(`data: ${JSON.stringify({ d: parts[i++] })}\n\n`); setTimeout(tick, 250); }
        else { r.write(`data: ${JSON.stringify({ done: true, sources: B.web ? [{ url: 'https://x.org/k', title: 'كتاب' }] : [], web: !!B.web, left: 8 })}\n\n`); r.end(); } };
      return tick();
    }
    if (u.pathname.startsWith('/sb/')) {
      // شبكة رديئة: تعليق، وصفحة دخول شبكة، وعطل في الخادم، وازدحام عند التجديد
      if (bad.mode === 'hang' && u.pathname.includes('/rest/')) return;
      if (bad.mode === 'html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<html>login</html>'); }
      if (bad.mode === '503' && u.pathname.includes('/rest/')) return send(r, 503, { message: 'down' });
      if (bad.mode === '429' && u.pathname.endsWith('/token')) return send(r, 429, { error_code: 'over_request_rate_limit' });
      if (u.pathname.endsWith('/auth/v1/authorize')) { goo.q = Object.fromEntries(u.searchParams); const t = new URL(goo.q.redirect_to); t.searchParams.set(goo.deny ? 'error' : 'code', goo.deny ? 'access_denied' : 'gcode'); r.writeHead(302, { location: t.href }); return r.end(); }
      if (q.headers.apikey !== KEY) return send(r, 401, { message: 'no apikey' });
      const uid = tokens[(q.headers.authorization || '').replace('Bearer ', '')];
      const a = u.pathname.slice(4);
      if (a === 'auth/v1/settings') return send(r, 200, { external: { email: true, google: !!goo.on } });
      if (a === 'auth/v1/token' && u.searchParams.get('grant_type') === 'pkce') {
        if (B.auth_code !== 'gcode' || crypto.createHash('sha256').update(B.code_verifier).digest('base64url') !== goo.q.code_challenge) return send(r, 400, { error_code: 'bad_code_verifier' });
        const x = Object.values(users).find(x => x.email === 'google@x.org') || (users.goog = { id: crypto.randomUUID(), email: 'google@x.org', meta: { name: 'يوسف من Google' } }); if (users.goog) { users[x.id] = x; delete users.goog; }
        return send(r, 200, sess(x)); }
      if (a === 'auth/v1/signup') {
        if (Object.values(users).some(x => x.email === B.email)) return send(r, 422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
        if ((B.password || '').length < 6) return send(r, 422, { code: 422, error_code: 'weak_password', msg: 'weak' });
        const nu = { id: crypto.randomUUID(), email: B.email, pw: B.password, meta: B.data || {} }; users[nu.id] = nu;
        if (confirmMail.on) { nu.unconfirmed = true; confirmMail.last = { id: nu.id, to: u.searchParams.get('redirect_to') }; return send(r, 200, { id: nu.id, email: nu.email, identities: [{}] }); }
        return send(r, 200, sess(nu));
      }
      if (a === 'auth/v1/token') {
        if (u.searchParams.get('grant_type') === 'password') {
          const x = Object.values(users).find(x => x.email === B.email && x.pw === B.password);
          if (x?.unconfirmed) return send(r, 400, { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' });
          return x ? send(r, 200, sess(x)) : send(r, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
        }
        hits.refresh++; const id = tokens[B.refresh_token]; if (!id) return send(r, 400, { error_code: 'refresh_token_not_found' });
        delete tokens[B.refresh_token]; return send(r, 200, sess(users[id]));
      }
      if (a === 'auth/v1/user') return uid ? send(r, 200, pub(users[uid])) : send(r, 401, { msg: 'invalid JWT' });
      if (a === 'auth/v1/recover') { confirmMail.recover = B.email; return send(r, 200, {}); }
      if (a === 'auth/v1/verify') { const x = Object.values(users).find(x => x.email === B.email);
        if (!x || B.token !== '123456' || !(B.type === 'email' ? x.unconfirmed : B.type === 'recovery' && confirmMail.recover === B.email)) return send(r, 403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
        delete x.unconfirmed; return send(r, 200, sess(x)); }
      if (a === 'auth/v1/resend') { confirmMail.resent = B.email; return send(r, 200, {}); }
      if (a === 'auth/v1/logout') return send(r, 204);
      if (!uid) return send(r, 401, { message: 'JWT expired' });
      hits.rest++;
      if (a.startsWith('rest/v1/rpc/')) { const [c, v] = rpcCall(uid, a.slice(12), B); return send(r, c, v); }
      const ver = (o, p) => require('crypto').createHash('md5').update(JSON.stringify(docs.get(o + '::' + p) ?? null)).digest('hex');
      if (a === 'rest/v1/docs') {
        const eq = (k) => { const v = u.searchParams.get(k); return v && v.startsWith('eq.') ? v.slice(3) : null; };
        if (q.method === 'GET') {
          const o = eq('org');
          let rows = [...docs.entries()].map(([k, d]) => [k.split('::'), d]).filter(([[oo, p]]) => (!o || oo === o) && canRead(uid, oo, p)).map(([[, p], d]) => [p, d]);
          if (eq('path')) rows = rows.filter(([p]) => p === eq('path'));
          const inn = (u.searchParams.get('path') || '').match(/^in\.\((.*)\)$/); if (inn) { const l = JSON.parse('[' + inn[1] + ']'); rows = rows.filter(([p]) => l.includes(p)); }
          if (eq('col')) rows = rows.filter(([p]) => p.split('/')[0] === eq('col'));
          rows.sort((x, y) => x[0] < y[0] ? -1 : 1);
          const off = +(u.searchParams.get('offset') || 0), lim = Math.min(+(u.searchParams.get('limit') || 1000), 1000);
          rows = rows.slice(off, off + lim);
          const sel = u.searchParams.get('select');
          return send(r, 200, rows.map(([p, d]) => Object.fromEntries(sel.split(',').map(c => [c, c === 'path' ? p : c === 'data' ? stripPriv(p, d) : ver(eq('org'), p)]))));
        }
        if (q.method === 'PATCH') {
          const o = eq('org'), p = eq('path'); if (!docs.has(K(o, p)) || !canWrite(uid, o, p) || eq('updated_at') !== ver(o, p)) return send(r, 200, []);
          const old = D(p, o), { _pii, ...nd } = B.data, ks = PK[p.split('/')[0]] || []; if (ks.length && !_pii) badWrites.push(p);
          docs.set(K(o, p), { ...nd, ...(_pii && canPriv(uid, o, p, nd) && canPriv(uid, o, p, old) ? _pii : Object.fromEntries(ks.filter(x => old[x] != null).map(x => [x, old[x]]))) }); return send(r, 200, [{ path: p }]);
        }
        if (q.method === 'POST') {
          const many = Array.isArray(B) ? B : [B];
          if (!many.length || many.some(x => !/^[A-Za-z0-9_]+\/[A-Za-z0-9_|:.\-]+$/.test(x.path))) return send(r, 400, { code: '23514', message: 'check' });
          if (many.some(x => !x.org) || u.searchParams.get('on_conflict') !== 'org,path') return send(r, 400, { code: '42P10', message: 'no unique constraint matching' });
          if (many.some(x => !canWrite(uid, x.org, x.path))) return send(r, 403, { code: '42501', message: 'new row violates row-level security policy' });
          for (const B of many) {
          const old = D(B.path, B.org), { _pii, ...nd } = B.data, ks = PK[B.path.split('/')[0]] || [];
          if (ks.length && !_pii) { badWrites.push(B.path); }
          const keep = old ? Object.fromEntries(ks.filter(x => old[x] != null).map(x => [x, old[x]])) : {};
          docs.set(K(B.org, B.path), { ...nd, ...(_pii && canPriv(uid, B.org, B.path, nd) && (!old || canPriv(uid, B.org, B.path, old)) ? _pii : keep) });
          }
          return send(r, 201);
        }
        if (q.method === 'DELETE') { const p = eq('path'), o = eq('org'), many = (u.searchParams.get('path') || '').match(/^in\.\((.*)\)$/);
          if (o && many) { for (const x of many[1].match(/"[^"]*"/g) || []) if (canWrite(uid, o, x.slice(1, -1))) docs.delete(K(o, x.slice(1, -1))); return send(r, 204); } if (o && canWrite(uid, o, p)) docs.delete(K(o, p)); return send(r, 204); }
      }
      return send(r, 404, { message: 'nope' });
    }
    if (u.pathname === '/js/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' });
      return r.end(`window.MURTAQA_CONFIG = { url: 'http://localhost:8780/sb', key: '${KEY}' };`); }
    const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    try { const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }
    catch { r.writeHead(404); r.end(); }
  });
}).listen(8780);

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1200, height: 860 }, acceptDownloads: true });
  await ctx.addInitScript(() => { globalThis.MURTAQA_AI_ON = true; });
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  const errors = [];
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push('PAGEERR ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 4).join(' / ')));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push('CONSOLE ' + m.text()); });
  const M = (fn, a) => pg.evaluate(fn, a);
  const check = (c, msg) => { if (!c) errors.push('FAIL ' + msg); else console.log('ok', msg); };
  const shot = async (n) => { await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };
  const signup = async (name, email, pw) => {
    await pg.click('[data-m="up"]'); await pg.fill('input[name=fullname]', name); await pg.fill('input[name=email]', email);
    await pg.fill('input[name=password]', pw); await pg.click('.mq-go'); };
  const signin = async (email, pw) => { await pg.fill('input[name=email]', email); await pg.fill('input[name=password]', pw); await pg.click('.mq-go'); await pg.waitForTimeout(150); await pg.waitForSelector('#app:not(.hidden), #boot .card h3, [data-err]:not(.hidden)', { timeout: 8000 }).catch(() => {}); await pg.waitForTimeout(900); };
  const out = async () => { await pg.click('[data-mq-out]'); await pg.waitForSelector('.mq-form'); };
  const post = (p, b) => new Promise(ok => { const q = http.request({ port: 8780, path: p, method: 'POST', headers: { 'content-type': 'application/json' } }, s => { s.resume(); s.on('end', ok); }); q.end(JSON.stringify(b)); });

  await pg.goto('http://localhost:8780/'); await pg.waitForSelector('.mq-form');
  await shot('w_login');
  // الدخول بحساب Google: لا يظهر زرّه حتّى يُفعَّل، ثمّ يدخل برمز لا ينفع غير هذا الجهاز، ولا يبقى الرمز في الرابط
  check(!(await pg.$('.mq-google')), 'google button hidden until enabled');
  goo.on = true; await pg.goto('http://localhost:8780/?join=NOPE'); await pg.waitForSelector('.mq-google'); await pg.screenshot({ path: `${__dirname}/out/w_google.png` });
  check(/البريد نفسه/.test(await pg.textContent('.mq-ghint')) && !(await pg.$('.mq-wv')), 'google button: «same email» hint, no in-app-browser warning in a real browser');
  { const c2 = await br.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A145F; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36' }); const p2 = await c2.newPage();
    await p2.goto('http://localhost:8780/'); await p2.waitForSelector('.mq-google'); check(/Chrome/.test(await p2.textContent('.mq-wv')) && !!(await p2.$('[data-cplink]')), 'inside another app: told to open in Chrome'); await p2.screenshot({ path: `${__dirname}/out/w_wv.png` }); await c2.close(); }
  goo.deny = true; await pg.click('.mq-google'); await pg.waitForSelector('.mq-form .msg.info'); check(/أُلغي الدخول بحساب Google/.test(await pg.textContent('.mq-form')) && !/error/.test(pg.url()), 'google cancelled: said plainly');
  goo.deny = false; await pg.waitForSelector('.mq-google'); await pg.click('.mq-google'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(400);
  check(/يوسف من Google/.test(await pg.textContent('#who')) && !/code=/.test(pg.url()) && goo.q.code_challenge_method === 's256' && /join=NOPE/.test(goo.q.redirect_to), 'google sign-in: enters with the name, invite kept, code gone from the link');
  check(goo.q.prompt === 'select_account' && /google@x\.org/.test(await pg.textContent('#mq-orgbar.lone')) && !!(await pg.$('#mq-orgbar [data-other]')), 'no organisation: says which email, offers another; google always asks which account');
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.screenshot({ path: `${__dirname}/out/w_lone.png` });
  await pg.evaluate(() => { Murtaqa.go('clubs'); }); await pg.waitForTimeout(700); check(await pg.isVisible('#mq-orgbar.lone') && !(await pg.isVisible('.mq-lone-m')), 'short reminder stays on the other pages'); await pg.screenshot({ path: `${__dirname}/out/w_lone2.png` });
  await pg.setViewportSize({ width: 1200, height: 860 });
  goo.on = false; await out(); await pg.goto('http://localhost:8780/'); await pg.waitForSelector('.mq-form');
  { const g = Object.values(users).find(x => x.email === 'google@x.org'); for (const k of Object.keys(orgs)) if (orgs[k].owner === g.id) delete orgs[k]; delete users[g.id]; }
  // كلمة مرور قصيرة ثمّ خاطئة
  await signin('nobody@x.org', '123'); check(/ثمانية/.test(await pg.textContent('[data-err]')), 'short password rejected client-side');
  await signin('nobody@x.org', '12345678'); await pg.waitForTimeout(300);
  check(/غير صحيحة/.test(await pg.textContent('[data-err]')), 'wrong credentials → Arabic message');
  const rpcIn = (fn, b = {}) => M(async ([fn, b]) => { const r = await fetch('/sb/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(b),
    headers: { apikey: 'sb_publishable_TESTKEY_abcdefghijklmnop', authorization: 'Bearer ' + JSON.parse(localStorage.mq_auth).access_token, 'content-type': 'application/json' } });
    return { status: r.status, body: await r.json().catch(() => null) }; }, [fn, b]);
  const rawWrite = (o, p) => M(async ([o, p]) => (await fetch('/sb/rest/v1/docs?on_conflict=org,path', { method: 'POST', body: JSON.stringify({ org: o, path: p, data: { name: 'x' } }),
    headers: { apikey: 'sb_publishable_TESTKEY_abcdefghijklmnop', authorization: 'Bearer ' + JSON.parse(localStorage.mq_auth).access_token, 'content-type': 'application/json' } })).status, [o, p]);
  // أوّل دخول: مساحة تجريبيّة خاصّة، فارغة وكلّ شيء فيها مفتوح
  await signup('أمين المدير', 'owner@x.org', 'pass-1234'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(600);
  check(!!(await pg.$('#mq-orgbar.trial')) && /مساحتك التجريبيّة/.test(await pg.textContent('#mq-orgbar')), 'new user lands in a private trial space');
  check(await M(() => Murtaqa.state.admin && Murtaqa.allowedViews().includes('settings')), 'trial space: everything open');
  await M(async () => { await Murtaqa.api.post('/clubs', { name: 'نادي التجربة' }); });
  const trialId = Object.keys(orgs).find(k => orgs[k].kind === 'trial');
  check([...docs.keys()].some(k => k.startsWith(trialId + '::clubs/')) && ![...docs.keys()].some(k => k.startsWith('main::')), 'trial writes stay in the trial space');
  await shot('w_trial');
  // ثبّت مالك المنصّة (الخطوة الأخيرة في SQL) ثمّ حدّث: يدخل المنظومة الأصليّة
  await post('/test/owner', { email: 'owner@x.org' });
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(400);
  check(/أمين المدير/.test(await pg.textContent('#who')) && !!(await pg.$('#who [data-mq-out]')), 'owner enters, header has sign-out');
  check(await M(() => JSON.parse(localStorage.mq_org_pick || '0') === 0 && localStorage.mq_org === 'main') && !!(await pg.$('#orgline')) && !(await pg.$('#mq-orgbar')), 'owner opens the main system by default; org name sits in the header, no bar');
  check(await M(async () => (await Murtaqa.api.get('/clubs')).length) === 0, 'main system does not show trial data');
  // تعديلان في اللحظة نفسها على وثيقة واحدة: لا يمحو أحدهما الآخر
  check(await M(async () => { const d = Murtaqa.docOf('activities', 'race'); await d.set({ n: [] });
    await Promise.all(['a', 'b', 'c'].map(x => Murtaqa.docOf('activities', 'race').mutate(cur => ({ n: [...cur.n, x] })))); const r = (await d.get()).data().n.sort().join(''); await d.delete(); return r; }) === 'abc', 'three writers at once: all kept');
  const ids = await M(async () => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'حي 19 مارس' }); await Murtaqa.loadRefs();
    const club = Murtaqa.state.clubs[0].id;
    await api.post('/groups', { name: 'فوج الأنصار', club_id: club, level: 'بنيان' }); await Murtaqa.loadRefs();
    const g1 = Murtaqa.state.groups[0].id;
    for (const n of ['أحمد', 'بلال']) await api.post('/members', { full_name: n, group_id: g1 });
    const ms = await api.get('/members');
    const s = await api.post('/sessions', { group_id: g1, date: '2026-12-15', month_label: 'الشهر الأول', session_no: 1 });
    await api.put('/sessions/' + s.id, { rows: ms.map(m => ({ member_id: m.id, state: 'حاضر' })) });
    return { club, g1, members: ms.length };
  });
  check(ids.members === 2, 'writes and reads through REST');
  // الضمّ من الحلقة إلى الفوج: بطاقة المتربّي وربط الطالب في طلب حفظ واحد، والهاتف معزول في كليهما
  { const posts = [], on = (q) => { if (q.method() === 'POST' && /rest\/v1\/docs/.test(q.url())) posts.push(JSON.parse(q.postData())); }; 
    await M(async (c) => { await Murtaqa.docOf('circles', 'jc').set({ name: 'حلقة الضمّ', club_id: c, status: 'نشطة' }); await Murtaqa.docOf('students', 'js').set({ full_name: 'طالب الضمّ', circle_id: 'jc', status: 'نشط', guardian_phone: '0550000009' }); }, ids.club);
    pg.on('request', on); const r = await M((g) => Murtaqa.api.post('/zad/promote', { student_id: 'js', group_id: g }), ids.g1); pg.off('request', on);
    const p = [].concat(posts[0] || []).map(x => x.path).sort().join();
    check(posts.length === 1 && p === 'members/' + r.id + ',students/js' && [].concat(posts[0]).every(x => x.data._pii?.guardian_phone === '0550000009' && !x.data.guardian_phone) && r.group === 'فوج الأنصار', 'join: one all-or-nothing save, phones kept apart ' + p);
    check(await M(async (id) => { try { await Murtaqa.api.post('/zad/promote', { student_id: 'js', group_id: id }); return false; } catch (e) { return /في فوج من قبل/.test(e.message); } }, ids.g1), 'join: not twice');
    const ol = await M(() => { const e = document.querySelector('#orgline'); return e && { t: e.innerText, trial: e.classList.contains('trial') }; }); check(ol && !ol.trial && ol.t.trim().length > 2, 'org name on every page ' + JSON.stringify(ol));
    await M(async (id) => { for (const x of ['members/' + id, 'students/js', 'circles/jc']) await Murtaqa.docOf(...x.split('/')).delete(); }, r.id); }
  await M(() => Murtaqa.go('dashboard')); await pg.waitForTimeout(800); await shot('w_dash');
  for (const [w, h] of [[390, 844], [820, 1180], [1000, 700], [1200, 700]]) { await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(150);
    const b = await M(() => { const r = document.querySelector('#orgline').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.height > 15 && r.left >= -1 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }); check(b, 'org name in sight at ' + w + '×' + h); }
  await pg.setViewportSize({ width: 1200, height: 860 });
  // ترقيم الصفحات: 1200 وثيقة إضافية
  await post('/test/bulk', { n: 1200, g: ids.g1 }); await pg.waitForTimeout(4200);
  const n = await M(async () => (await Murtaqa.api.get('/members')).length);
  check(n === 1202, `pagination beyond 1000 rows (${n})`);
  for (const k of [...docs.keys()]) if (k.startsWith('main::members/bulk')) docs.delete(k);
  // الأفواج تحت أنديتها، ومقاعد المربّين
  const seatsIds = await M(async (g1) => {
    const api = Murtaqa.api;
    await api.post('/clubs', { name: 'نادي الفتح' }); await Murtaqa.loadRefs();
    const c2 = Murtaqa.state.clubs.find(c => c.name === 'نادي الفتح').id;
    await api.post('/groups', { name: 'فوج البراء', club_id: c2, level: 'رواسي' }); await Murtaqa.loadRefs();
    await api.post('/staff', { name: 'سالم', role: 'مربٍّ', group_id: g1 });
    const gb = Murtaqa.state.groups.find(g => g.name === 'فوج البراء').id;
    await api.post('/staff', { name: 'ياسين', role: 'مساعد المربّي', group_id: gb });
    const gs = await api.get('/groups');
    return { salem: gs.flatMap(g => g.staff).find(s => s.name === 'سالم').id, yasin: gs.flatMap(g => g.staff).find(s => s.name === 'ياسين').id, gb };
  }, ids.g1);
  await M(() => Murtaqa.go('groups')); await pg.waitForTimeout(600);
  { const secs = await M(() => [...document.querySelectorAll('.club-sec')].map(x => x.querySelector('.club-h').textContent.trim() + ' | ' + [...x.querySelectorAll('.tile h3')].map(h => h.textContent.trim()).join(',')));
    check(secs.length === 2 && secs.some(t => /حي 19 مارس.*فوج الأنصار/.test(t) && !/البراء/.test(t)) && secs.some(t => /نادي الفتح.*فوج البراء/.test(t)), 'groups listed under their clubs: ' + secs.join(' ; ')); }
  await pg.click('[data-cl]:not([data-cl=""])'); await pg.waitForTimeout(400);
  check(await M(() => document.querySelectorAll('.club-sec').length) === 1, 'club filter shows one club');
  await M(() => sessionStorage.removeItem('g_club'));
  await shot('w_groups_clubs');
  // بريد المربّي في بطاقته: يُضاف من الواجهة، ويصير دعوةً إلى مقعده
  await M((g) => { sessionStorage.setItem('gtab', 'staff'); Murtaqa.go('group', g); }, seatsIds.gb); await pg.waitForSelector('#add-staff');
  await pg.click('#add-staff'); await pg.fill('.modal [name=name]', 'عمر'); await pg.fill('.modal [name=email]', 'ليس بريدًا');
  await pg.evaluate(() => { document.querySelector('.modal [name=email]').type = 'text'; });
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(400);
  check(!!(await pg.$('.modal [name=email]')) && ![...docs.values()].some(x => x.name === 'عمر'), 'bad email rejected');
  await pg.fill('.modal [name=email]', ' Omar@X.org '); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(700);
  const omarId = ([...docs.entries()].find(([k, v]) => k.startsWith('main::staff/') && v.name === 'عمر') || ['/'])[0].split('/')[1];
  check(D('staff/' + omarId)?.email === 'omar@x.org' && invites['main::omar@x.org']?.seat === omarId && D('staff/' + omarId).invited === 'omar@x.org', 'mentor card: email saved and turned into a seat invite');
  await shot('w_staff_email');
  await pg.click(`[data-edstaff="${omarId}"]`); await pg.fill('.modal [name=email]', 'omar2@x.org'); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(700);
  check(!invites['main::omar@x.org'] && invites['main::omar2@x.org']?.seat === omarId, 'editing the email moves the invite');
  const seatCode = (await rpcIn('murtaqa_seat_code', { o: 'main', staff: seatsIds.yasin })).body;
  check(/^SEAT/.test(seatCode), 'admin makes a personal seat link');
  // إدارة المنظومة: رمز الدعوة ودعوة بريدٍ مسبقًا من «حسابي»
  const zc = await pg.evaluate(async () => { const a = Murtaqa.api; await a.post('/circles', { name: 'حلقة نافع', club_id: Murtaqa.state.clubs[0].id, status: 'نشطة' }); const id = (await a.get('/circles'))[0].id;
    await a.post('/students', { full_name: 'ملتحق', circle_id: id, guardian_phone: '0551234567' }); return { id, back: (await a.get('/students'))[0].guardian_phone }; });
  check(!badWrites.some(p => /^students/.test(p)) && zc.back === '0551234567', 'student: guardian phone sent apart, readable by the admin');
  await pg.click('#who [data-mq-me]'); await pg.waitForSelector('[data-adm] [data-inv]', { timeout: 5000 }).catch(() => {});
  await pg.fill('[data-inv] input[name=mail]', 'sheikh@x.org'); await pg.selectOption('[data-inv] select[name=role]', 'circle_teacher'); await pg.click('[data-inv] button'); await pg.waitForTimeout(200);
  check(!invites['main::sheikh@x.org'] && await pg.isHidden('[data-inv] select[name=club]'), 'teacher invite needs his circle, not a club');
  await pg.selectOption('[data-inv] select[name=circle]', zc.id); await pg.click('[data-inv] button'); await pg.waitForTimeout(400);
  check(invites['main::sheikh@x.org']?.circle_ids?.[0] === zc.id && invites['main::sheikh@x.org'].modules.join() === 'zad', 'teacher invited straight to his circle');
  check(/MAINCODE1/.test(await pg.textContent('.mq-me')), 'admin sees the join code');
  await pg.fill('[data-inv] input[name=mail]', 'Helper@x.org'); await pg.selectOption('[data-inv] select[name=role]', 'assistant'); await pg.click('[data-inv] button');
  await pg.waitForTimeout(500);
  check(!!invites['main::helper@x.org'] && /helper@x\.org/.test(await pg.textContent('.mq-me')), 'admin invites an email in advance');
  await pg.fill('[data-inv] input[name=mail]', 'act@x.org'); await pg.selectOption('[data-inv] select[name=role]', 'activities'); await pg.click('[data-inv] button'); await pg.waitForTimeout(300);
  check(!invites['main::act@x.org'], 'office role needs a club');
  const cl0 = await pg.$eval('[data-inv] select[name=club]', e => e.options[1].value);
  await pg.selectOption('[data-inv] select[name=club]', cl0); await shot('w_invite_club'); await pg.click('[data-inv] button'); await pg.waitForTimeout(500);
  check(invites['main::act@x.org']?.club_id === cl0 && /مسؤول الأنشطة في /.test(await pg.textContent('.mq-me')), 'office role invited with its club');
  await pg.selectOption('[data-inv] select[name=role]', 'followup'); check(await pg.isHidden('[data-inv] select[name=club]'), 'central role asks for no club');
  await shot('w_account_admin');
  await pg.click('.mq-me [data-x]');
  // المربّي يسجّل: مساحته التجريبيّة، ولا يكتب في المنظومة
  await out(); await signup('سالم المربّي', 'mentor@x.org', 'pass-5678'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(400);
  const forged = await rawWrite('main', 'clubs/evil');
  check(forged === 403 && !docs.has('main::clubs/evil'), 'trial user cannot write in another system: ' + forged);
  check(await rawWrite('main', 'access_requests/evil') === 403, 'no forged join requests');
  // يطلب تحويل مساحته إلى منظومة
  const mentorTrial = await M(() => localStorage.mq_org);
  await pg.click('#orgline'); await pg.waitForSelector('[data-adm] [data-req]', { timeout: 5000 }).catch(() => {});
  await pg.fill('[data-req] input[name=nm]', 'جمعية النور'); await pg.click('[data-req] button'); await pg.waitForTimeout(500);
  check(orgs[mentorTrial]?.req === 'pending', 'trial owner requests a real system');
  await pg.click('.mq-me [data-x]');
  // ينضمّ برابط الدعوة إلى المنظومة الأصليّة: طلبٌ تقبله إدارتها
  await pg.goto('http://localhost:8780/?join=MAINCODE1'); await pg.waitForSelector('#boot .card h3');
  check(/وصل طلبك/.test(await pg.textContent('#boot')), 'join link → pending in that system');
  check(!!(await pg.$('#boot [data-mq-out]')) && !!(await pg.$('#boot [data-mq-me]')), 'pending screen has account + sign-out');
  await shot('w_pending');
  const mentorId = [...docs.keys()].find(k => k.startsWith('main::access_requests/') && docs.get(k).email === 'mentor@x.org').split('/')[1];
  // الدعوة بالبريد: يدخل مباشرة بصفته
  await out(); await signup('هشام المساعد', 'helper@x.org', 'pass-9999'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(400);
  check(/مساعد مربّي/.test(await pg.textContent('#who')) && !invites['main::helper@x.org'], 'email invite → enters the system with the chosen role');
  await out(); await signup('منير', 'act@x.org', 'pass-7777'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(400);
  { const a = D('access/' + Object.values(users).find(x => x.email === 'act@x.org').id); check(a?.role === 'activities' && !!a.club_id && await M(() => Murtaqa.state.user.club_id) === a.club_id, 'enters as activities lead of his club'); }
  // بريد المقعد: يدخل به فيُربط بفوجه وصفته مباشرة
  await out(); await signup('عمر الفاروق', 'omar2@x.org', 'pass-8888'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(500);
  { const oid = Object.values(users).find(x => x.email === 'omar2@x.org').id, a = D('access/' + oid);
    check(a?.name === 'عمر' && a.role === 'mentor' && a.group_ids?.includes(seatsIds.gb) && D('staff/' + omarId).account_id === oid && !invites['main::omar2@x.org'], 'mentor email → linked to his group on first login'); }
  // البيانات الشخصيّة: المربّي يرى رواحل فوجه وحدهم ويعدّلها، وحفظه لا يمسّ غيرها
  { docs.set(K('main', 'members/pv1'), { full_name: 'خاصّ أ', group_id: seatsIds.gb, phone: '0551000000', guardian_phone: '0661000000', status: 'نشط' });
    docs.set(K('main', 'members/pv2'), { full_name: 'خاصّ ب', group_id: 'gx', phone: '0772000000', status: 'نشط' });
    await pg.waitForTimeout(4200);
    const r = await M(async () => { const m = await Murtaqa.rowsOf('members'); return [m.find(x => x.id === 'pv1'), m.find(x => x.id === 'pv2')]; });
    check(r[0]?.phone === '0551000000' && r[0].guardian_phone === '0661000000' && r[1] && r[1].phone === undefined, 'private data: own group visible, others absent');
    const cur = r[0]; await M(m => Murtaqa.api.put('/members/pv1', { ...m, phone: '0559000000', guardian_phone: '' }), cur);
    check(D('members/pv1').phone === '0559000000' && !D('members/pv1').guardian_phone && !('_pii' in D('members/pv1')), 'mentor edits and erases private data');
    await M(async () => { const x = await Murtaqa.oneOf('members', 'pv2'); const { id, ...d } = x; await Murtaqa.docOf('members', id).set({ ...d, notes: 'ن' }); });
    check(D('members/pv2').phone === '0772000000' && D('members/pv2').notes === 'ن', 'saving without the right keeps the hidden phone');
    docs.delete(K('main', 'members/pv1')); docs.delete(K('main', 'members/pv2'));
    // هواتف بطاقة النشاط والمدرسة: من لا يراها يعدّل السجلّ ولا يمحوها
    const club = D('groups/' + seatsIds.gb).club_id;
    docs.set(K('main', 'activities/pa'), { title: 'خرجة', project: 'awtad', club_id: club, by_id: 'other', status: 'معتمد', start: '2099-01-01', staff: [{ name: 'سعد' }], participants: [], contacts: '{"p":{},"s":{"سعد":"0660000001"}}' });
    docs.set(K('main', 'trainees/pt'), { full_name: 'متكوّن أ', club_id: club, phone: '0660000002', status: 'نشط' }); await pg.waitForTimeout(4200);
    const a = await M(async () => [Murtaqa.actIn(await Murtaqa.oneOf('activities', 'pa')), await Murtaqa.oneOf('trainees', 'pt')]);
    check(!a[0].staff[0].phone && !a[0].contacts && !a[1].phone, 'activity and school phones: hidden from the mentor');
    await M(() => Murtaqa.mutate('activities', 'pa', (c) => Murtaqa.actOut({ ...Murtaqa.actIn(c), needs: 'ماء' })));
    check(D('activities/pa').needs === 'ماء' && /0660000001/.test(D('activities/pa').contacts), '... and his edit keeps them');
    docs.get(K('main', 'activities/pa')).by_id = await M(() => Murtaqa.state.myId);
    await M(() => Murtaqa.mutate('activities', 'pa', (c) => { const x = Murtaqa.actIn(c); return Murtaqa.actOut({ ...x, staff: [...x.staff, { name: 'علي', phone: '0660000003' }] }); }));
    check(D('activities/pa').contacts === '{"p":{},"s":{"سعد":"0660000001","علي":"0660000003"}}' && !/phone/.test(JSON.stringify(D('activities/pa').staff)), 'who made the card: adds a phone, the others stay');
    docs.delete(K('main', 'activities/pa')); docs.delete(K('main', 'trainees/pt')); }
  // تأكيد البريد مفعّل: رسالة، ثمّ إعادة إرسال، ثمّ دخول من الرابط مع بقاء الدعوة
  await out(); confirmMail.on = true; await pg.goto('http://localhost:8780/?join=KEEPME'); await pg.waitForSelector('.mq-form');
  await signup('مسجّل جديد', 'conf@x.org', 'pass-6666'); await pg.waitForSelector('[data-code=signup]');
  check(/conf@x\.org/.test(await pg.textContent('.msg.info')), 'confirm on: asked for the emailed code');
  await shot('w_code');
  await pg.goto('about:blank'); await pg.goto('http://localhost:8780/'); await pg.waitForSelector('[data-code=signup]');
  check(/join=KEEPME/.test(pg.url()), 'reopening the app returns to the code screen with the invite kept');
  await pg.fill('[name=code]', '999999'); await pg.click('.mq-go'); await pg.waitForSelector('[data-err]:not(.hidden)');
  check(/الرمز غير صحيح/.test(await pg.textContent('[data-err]')), 'wrong code explained');
  await pg.click('[data-back]'); await pg.waitForSelector('[data-forgot]');
  check(/join=KEEPME/.test(confirmMail.last.to || ''), 'confirm link keeps the invite');
  await signin('conf@x.org', 'pass-6666'); await pg.waitForSelector('[data-code]'); await pg.click('[data-resend]'); await pg.waitForTimeout(300);
  check(confirmMail.resent === 'conf@x.org', 'unconfirmed sign-in offers resend');
  await pg.goto('about:blank'); await pg.goto('http://localhost:8780/#error=access_denied&error_code=otp_expired'); await pg.waitForSelector('.msg.info');
  check(/انتهت مدّته/.test(await pg.textContent('.msg.info')), 'expired link explained');
  await pg.goto('about:blank'); await pg.goto('http://localhost:8780/'); await pg.waitForSelector('[data-code=signup]');
  await pg.fill('[name=code]', ' ١٢٣ ٤٥٦ '); await pg.click('.mq-go'); await pg.waitForSelector('#app:not(.hidden)');
  check(await M(() => !localStorage.getItem('mq_code_wait')), 'code (Arabic digits too) confirms and signs in');
  await out(); await pg.waitForSelector('[data-forgot]'); await pg.fill('input[name=email]', 'conf@x.org'); await pg.click('[data-forgot]'); await pg.waitForSelector('[data-code=recovery]');
  await pg.fill('[name=code]', '123456'); await pg.click('.mq-go'); await pg.waitForSelector('[autocomplete=new-password]');
  check(/كلمة مرور جديدة/.test(await pg.textContent('#boot')), 'recovery code opens the new password screen');
  await M(() => localStorage.clear());
  { const cu = users[confirmMail.last.id]; confirmMail.on = false; const s = sess(cu);
    await pg.goto('about:blank'); await pg.goto(`http://localhost:8780/#access_token=${s.access_token}&refresh_token=${s.refresh_token}&expires_in=3600&type=signup`);
    await pg.waitForSelector('#app:not(.hidden)'); check(!/access_token/.test(pg.url()), 'confirm link signs in and clears the address'); await pg.waitForTimeout(400); }
  // رابط المقعد: يسجّل باسم «أحمد ياسين» ويظهر في المنظومة «ياسين» مساعدًا في فوجه
  await out(); await pg.goto('http://localhost:8780/?seat=main.' + seatCode); await pg.waitForSelector('.mq-form');
  await signup('أحمد ياسين', 'yasin@x.org', 'pass-7777'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(500);
  { const yid = Object.values(users).find(x => x.email === 'yasin@x.org').id, a = D('access/' + yid);
    check(a?.name === 'ياسين' && a.account_name === 'أحمد ياسين' && a.group_ids?.includes(seatsIds.gb) && D('staff/' + seatsIds.yasin).account_id === yid,
      'seat link → account linked to its seat, official name kept: ' + JSON.stringify(a));
    check(/ياسين/.test(await pg.textContent('#who')) && /مساعد مربّي/.test(await pg.textContent('#who')) && await M(() => localStorage.mq_org) === 'main', 'seat holder enters with that role only'); }
  check(!seatCodes[seatCode], 'seat link works once');
  // المالك يرى الطلب ببريده ويسند النطاق، ويوافق على المنظومة الجديدة
  await out(); await signin('owner@x.org', 'pass-1234'); await pg.waitForSelector('#app:not(.hidden)');
  await pg.click('#who [data-mq-me]'); await pg.waitForSelector('[data-plat] [data-ok]', { timeout: 5000 }).catch(() => {});
  check(/جمعية النور/.test(await pg.textContent('.mq-me')), 'platform owner sees the new-system request');
  await shot('w_account_owner');
  await pg.click('[data-plat] [data-ok]'); await pg.waitForTimeout(400);
  check(orgs[mentorTrial].kind === 'org' && orgs[mentorTrial].name === 'جمعية النور' && !!orgs[mentorTrial].join_code, 'approval turns the trial into a real system');
  check((await rpcIn('murtaqa_org_info', { o: mentorTrial })).status === 403, 'platform owner cannot manage another system');
  await pg.click('.mq-me [data-x]');
  console.log('DBG', await M(async () => { const db = await claude.use('db'); const out = {};
    for (const c of ['access', 'access_requests', 'groups']) { try { out[c] = (await db.collection(c).get()).docs.length; } catch (e) { out[c] = 'ERR ' + e.message; } }
    const r = await fetch('/sb/rest/v1/docs?select=path,data&col=eq.access_requests&order=path.asc&limit=1000&offset=0', { headers: { apikey: 'sb_publishable_TESTKEY_abcdefghijklmnop', authorization: 'Bearer ' + JSON.parse(localStorage.mq_auth).access_token } });
    out.raw = (await r.text()).slice(0, 300); return out; }));
  await M(() => Murtaqa.go('access')); await pg.waitForTimeout(700);
  console.log('VIEW', JSON.stringify(errors.slice(-1)), (await pg.textContent('#view')).replace(/\s+/g, ' ').slice(0, 300));
  check((await pg.textContent('#view')).includes('mentor@x.org'), 'access page shows requester email');
  { const t = (await pg.textContent('#mq-ai-use')).replace(/\s+/g, ' ');
    check(t.includes('استهلاك المساعد الذكيّ') && t.includes('$3.90') && t.includes('$0.27') && t.includes('$12.09') && t.includes('10 طلبات') && t.includes('الميزانية الشهرية: $20.00'), 'owner sees assistant usage card: ' + t.slice(0, 200)); }
  await shot('w_access');
  check((await pg.textContent('#view')).includes('لعلّه: سالم'), 'access page suggests the matching seat');
  await pg.click(`[data-assign="${mentorId}"]`); await pg.waitForSelector('#f_staff_id');
  check(await M(() => document.querySelector('#f_staff_id').selectedOptions[0]?.textContent.startsWith('سالم') && document.querySelector('.modal [name=name]').value === 'سالم'), 'approval form preselects the seat and its official name');
  await shot('w_assign_seat');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForTimeout(700);
  check(D('access/' + mentorId)?.name === 'سالم' && D('access/' + mentorId)?.account_name === 'سالم المربّي' && D('staff/' + seatsIds.salem).account_id === mentorId
    && D('access/' + mentorId).group_ids.includes(ids.g1), 'approval links the account to its seat');
  check(D('access/' + mentorId)?.email === 'mentor@x.org' && !docs.has('main::access_requests/' + mentorId), 'grant keeps email, clears request');
  // نسخة احتياطية: تصدير واسترجاع
  const bk = await M(async () => { const b = await Murtaqa.api.get('/backup'); const r = await Murtaqa.api.post('/backup', b); return r.count; });
  check(bk >= 4, 'backup export + restore through REST (' + bk + ')');
  // تنزيل ملفّ
  // Chromium المرفق بالاختبار يُسقط الأسماء غير اللاتينية من التنزيل، فنتحقّق من الحفظ باسم لاتيني،
  // ومن أنّ الاسم العربي يصل كما هو إلى خاصّية download في الرابط.
  const [dlEv] = await Promise.all([pg.waitForEvent('download', { timeout: 5000 }).catch(() => null), M(() => Murtaqa.saveFile('test.csv', 'a,b\n1,2'))]);
  console.log('DLNAME', dlEv && JSON.stringify(dlEv.suggestedFilename()));
  check(dlEv && dlEv.suggestedFilename() === 'test.csv', 'download saves a file');
  const arName = await M(async () => { let n = null; const c = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { n = this.download; };
    try { await Murtaqa.saveFile('اختبار.csv', 'a'); } finally { HTMLAnchorElement.prototype.click = c; } return n; });
  check(arName === 'اختبار.csv', 'download keeps the Arabic file name: ' + arName);
  if (!dlEv) console.log('DL', await M(async () => { const d = await claude.use('downloads'); try { await d.save({ filename: 't.csv', data: 'x' }); return 'saved-no-throw ' + document.querySelectorAll('.msg').length; } catch (e) { return 'ERR ' + e.message; } }), await pg.textContent('body').then(t => t.includes('حُفظ الملفّ')));
  // تجديد الجلسة المنتهية
  const r0 = hits.refresh;
  await M(() => { const a = JSON.parse(localStorage.mq_auth); a.expires_at = 1; localStorage.mq_auth = JSON.stringify(a); });
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  check(hits.refresh > r0, 'expired token refreshed silently');
  // المربّي يدخل
  await out(); await signin('mentor@x.org', 'pass-5678'); await pg.waitForSelector('#app:not(.hidden)');
  check(/مربّي فوج/.test(await pg.textContent('#who')), 'mentor enters with his scope');
  check(await M(() => localStorage.mq_org) === 'main', 'after approval the mentor opens the system they asked to join');
  const esc = await M(async (id) => { try { await (await claude.use('db')).doc('access/' + id).set({ role: 'admin', status: 'active' }); return 'ALLOWED'; } catch (e) { return e.message; } }, mentorId);
  check(esc !== 'ALLOWED' && D('access/' + mentorId).role === 'mentor', 'mentor cannot raise own role: ' + esc);
  // دون اتّصال: عامل الخدمة + ذاكرة الجهاز
  await pg.evaluate(() => navigator.serviceWorker.ready);
  for (const [u, t] of [['about.html', 'حول مُرتقى'], ['about.html#show', 'حول مُرتقى'], ['privacy.html', 'سياسة الخصوصية'], ['delete-account.html', 'حذف']]) { const p2 = await ctx.newPage(); await p2.goto('http://localhost:8780/' + u); await p2.waitForTimeout(150);
    check((await p2.title()).includes(t) && await p2.evaluate(() => !!navigator.serviceWorker.controller), 'installed app: ' + u + ' opens its own page'); await p2.close(); }
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  for (const k in fileHits) delete fileHits[k];
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  const shellHits = ['/', '/index.html', '/js/core.js', '/js/views.js', '/js/library.js', '/css/app.css'].filter(k => fileHits[k]);
  check(!shellHits.length, 'app files open from the device, not the network: ' + shellHits.join(','));
  await M(() => Murtaqa.go('members')); await pg.waitForTimeout(800);
  await ctx.setOffline(true);
  await pg.reload(); await pg.waitForSelector('#app:not(.hidden)', { timeout: 15000 }).catch(() => errors.push('FAIL app did not open offline'));
  await M(() => Murtaqa.go('members')); await pg.waitForTimeout(1000);
  const offTxt = await pg.textContent('body');
  console.log('OFF', offTxt.includes('أحمد'), !!(await pg.$('#mq-offline')), offTxt.replace(/\s+/g, ' ').slice(0, 160));
  check(offTxt.includes('أحمد') && !!(await pg.$('#mq-offline')), 'offline: app shell + cached data + banner');
  await shot('w_offline');
  const offSave = await M(async () => { try { await Murtaqa.api.post('/sessions', { group_id: Murtaqa.state.groups[0]?.id, date: '2026-12-19', session_no: 1 }); return 'ALLOWED'; } catch (e) { return e.message; } });
  check(/لا اتّصال/.test(offSave), 'offline save refused with Arabic message');
  await ctx.setOffline(false);
  // هاتف
  await out();
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(300); await shot('w_m_login');
  await signin('owner@x.org', 'pass-1234'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(500);
  const ov = await M(() => document.documentElement.scrollWidth - innerWidth);
  check(ov <= 1, 'phone header no overflow (' + ov + ')'); await shot('w_m_home');
  // المساعد الذكيّ في نسخة التثبيت: كتابةٌ حيّة من الخادم، ثمّ التوثيق
  await M(() => Murtaqa.go('library', 'ask')); await pg.waitForSelector('#la-q');
  await pg.click('[data-dp="quick"]').catch(() => {});
  await pg.fill('#la-q', 'كيف أعالج الفتور عند الرواحل؟'); await pg.click('#la-go');
  await pg.waitForFunction(() => /أوّل/.test(document.querySelector('.lib-ans.live .ans')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
  const midTxt = await M(() => document.querySelector('.lib-ans.live .ans')?.textContent || '');
  check(/أوّل/.test(midTxt) && !/﴿البقرة/.test(midTxt), 'web ask: text appears while streaming (' + midTxt.slice(0, 40) + ')');
  await pg.waitForSelector('#lar > .lib-ans:not(.live)', { timeout: 8000 });
  check(await M(() => /﴿البقرة: 153﴾/.test(document.querySelector('#lar .ans').textContent) && !!document.querySelector('[data-deepen]')), 'web ask: final answer + document button');
  check(askLog.at(-1)?.stream === true && askLog.at(-1)?.web === false, 'web ask: first request streams without web search');
  await pg.click('[data-deepen]'); await pg.waitForFunction(() => /موثَّق/.test(document.querySelector('.ai-foot')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  check(askLog.at(-1)?.web === true && await M(() => !document.querySelector('.lib-wsrc, .lib-ans a[href^="http"]')), 'web ask: documenting searches, no outside links under the answer');
  await shot('w_m_ask');
  // منظومة العرض: فارغة فيُعرض ملؤها، وتُملأ بدفعات، ولا يمسّ ذلك غيرها. وأداة الإدخال فيها وحدها
  const rest0 = (o) => JSON.stringify([...docs].filter(([k]) => !k.startsWith('demo1::')).sort()), nSeed = require('../tools/demo/seed.json').length;
  // أداة الإدخال: في main وفي منظومات العرض وحدها
  const onIn = (o) => M(o => { const C = window.MurtaqaCloud, f = C.orgId; C.orgId = () => o; const r = Murtaqa.bulk.on(); C.orgId = f; return r; }, o);
  check(await onIn('main') && await onIn('demo1') && !await onIn('inbiath') && !await onIn('main2') && !await onIn(null), 'bulk entry open in main and demo orgs only');
  const was = await M(() => [localStorage.mq_org, localStorage.mq_org_pick]);
  await M(() => { localStorage.mq_org = 'main'; localStorage.mq_org_pick = '1'; }); await pg.goto('http://localhost:8780/'); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(500);
  const mainMs = () => [...docs].filter(([k]) => k.startsWith('main::members/')), n0 = mainMs().length;
  await M(() => Murtaqa.go('members')); await pg.waitForSelector('#bulk', { timeout: 5000 }); await pg.click('#bulk');
  const g0 = await M(() => Murtaqa.state.groups.find(g => Murtaqa.canManageGroup(g.id)).id);
  await pg.fill('.modal [name=text]', 'الاسم الكامل\tهاتف الولي\tتاريخ الميلاد\nتجربة أولى\t550000071\t12/03/2012\nتجربة ثانية\t550000072\t');
  await pg.selectOption('.modal [name=group]', g0); await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('[data-sum]'); await shot('w_bulk_main');
  await pg.click('.modal .foot [data-i="0"]'); await pg.waitForSelector('.modal .btn-danger', { timeout: 8000 });
  const newM = mainMs().filter(([, v]) => /^تجربة /.test((v.data || v).full_name || ''));
  // الخادم الوهميّ يجمع الخاصّ مع السجلّ، وbadWrites ترصد كلّ كتابة لم تفصله
  check(mainMs().length === n0 + 2 && newM.length === 2 && !badWrites.length, 'bulk in main: saved, private fields sent apart ' + badWrites.join(' '));
  check(await M(async () => (await Murtaqa.api.get('/members')).some(m => m.guardian_phone === '0550000071' && m.birth_date === '2012-03-12')), 'bulk in main: private fields readable by the admin');
  await pg.click('.modal .btn-danger'); await pg.waitForTimeout(700);
  check(mainMs().length === n0, 'bulk in main: undo removes the batch only');
  await M(w => { w[0] == null ? delete localStorage.mq_org : localStorage.mq_org = w[0]; w[1] == null ? delete localStorage.mq_org_pick : localStorage.mq_org_pick = w[1]; }, was);
  const before = rest0();
  orgs.demo1 = { name: 'منظومة العرض', owner: orgs[trialId].owner, kind: 'org', join_code: 'DEMOCODE', at: 9 };
  await M(() => { localStorage.mq_org = 'demo1'; localStorage.mq_org_pick = '1'; }); await pg.goto('http://localhost:8780/');
  await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForSelector('#mq-orgbar [data-fill]', { timeout: 5000 }); await shot('w_demo_empty');
  hits.rest = 0; await pg.click('[data-fill]'); await pg.waitForFunction(() => typeof Murtaqa !== 'undefined' && Murtaqa.state?.clubs?.length === 3, null, { timeout: 15000 });
  await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(600);
  const inDemo = [...docs.keys()].filter(k => k.startsWith('demo1::')).length;
  check(inDemo === nSeed && rest0() === before, `demo org filled in batches (${inDemo} of ${nSeed}), others untouched`);
  check(!(await pg.$('#mq-orgbar')) && await M(() => Murtaqa.bulk.on()), 'demo bar gone once filled; bulk entry open there');
  check(await M(async () => (await Murtaqa.api.get('/members')).some(m => /^0000/.test(m.guardian_phone || ''))), 'demo private data readable by the admin');
  await shot('w_demo_full');
  // بيانات عرض أحدث: يُستأذَن صاحبها، ويُحذف القديم، وتبقى الحسابات الحقيقيّة، ولا يُمسّ غيرها
  docs.delete(K('demo1', 'config/demo')); docs.set(K('demo1', 'clubs/old1'), { name: 'نادٍ قديم' }); docs.set(K('demo1', 'access/' + orgs.demo1.owner), { name: 'حساب حقيقيّ', role: 'admin', roles: ['admin'], status: 'active' });
  await M(() => indexedDB.deleteDatabase('murtaqa-cache')); await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await pg.waitForSelector('#mq-orgbar [data-fill]', { timeout: 5000 });
  check(/بيانات أحدث/.test(await pg.innerText('#mq-orgbar')), 'demo org with older data: refresh offered'); await shot('w_demo_refresh');
  await pg.click('[data-fill]'); await pg.waitForSelector('.modal [data-n]'); await pg.click('.modal [data-n]'); await pg.waitForTimeout(300);
  check(docs.has(K('demo1', 'clubs/old1')), 'refresh: nothing happens when declined');
  await pg.click('[data-fill]'); await pg.waitForSelector('.modal [data-y]'); await pg.click('.modal [data-y]'); await pg.waitForFunction(() => !document.querySelector('#mq-orgbar') && Murtaqa.state?.clubs?.length === 3, null, { timeout: 15000 });
  const d2 = [...docs.keys()].filter(k => k.startsWith('demo1::'));
  check(!docs.has(K('demo1', 'clubs/old1')) && docs.has(K('demo1', 'access/' + orgs.demo1.owner)) && d2.length === nSeed + 1 && rest0() === before, `refresh: old data replaced, real account kept, other orgs untouched (${d2.length})`);
  // شبكة رديئة: لا يتعلّق حفظ، ولا يُخرَج صاحب الجلسة، وتُعرض النسخة المحفوظة
  const tryIt = (f) => M(async (f) => { const t = Date.now(); let m; try { const v = await (0, eval)(f)(); m = 'ok:' + (Array.isArray(v) ? v.length : typeof v); } catch (e) { m = e.message; } return { m, ms: Date.now() - t }; }, f);
  const readG = `async () => { await new Promise(z => setTimeout(z, 4200)); return Murtaqa.api.get('/members'); }`, addG = `() => Murtaqa.api.post('/clubs', { name: 'نادٍ لا يُحفظ' })`;
  await tryIt(readG); await M(() => { window.__mqWait = 700; });
  bad.mode = 'hang'; let nr = await tryIt(addG); check(/لم يصل جواب|بطيئة/.test(nr.m) && nr.ms < 4000, 'hanging network: saving ends with a message ' + JSON.stringify(nr));
  nr = await tryIt(readG); check(/^ok:\d/.test(nr.m) && /بطيئة/.test(await pg.textContent('#mq-offline')), 'hanging network: saved copy shown ' + JSON.stringify(nr));
  await M(() => { window.__mqWait = 0; document.querySelector('#mq-offline')?.remove(); });
  bad.mode = '503'; nr = await tryIt(readG); check(/^ok:\d/.test(nr.m) && /الخادم لا يستجيب/.test(await pg.textContent('#mq-offline')), 'server down: saved copy shown ' + JSON.stringify(nr));
  const expire = () => M(() => { const a = JSON.parse(localStorage.mq_auth); a.expires_at = 1; localStorage.mq_auth = JSON.stringify(a); });
  const alive = async () => !!(await M(() => JSON.parse(localStorage.mq_auth || 'null')?.access_token));
  for (const m of ['html', '429']) { bad.mode = ''; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)'); await expire(); bad.mode = m; await pg.reload(); await pg.waitForTimeout(1200); check(await alive(), 'refresh meets ' + m + ': session kept'); }
  bad.mode = ''; await pg.reload(); await pg.waitForSelector('#app:not(.hidden)');
  // نافذتان تجدّدان معًا: لا تُخرج إحداهما الأخرى
  const pg2 = await ctx.newPage(); await pg2.goto('http://localhost:8780/'); await pg2.waitForSelector('#app:not(.hidden)'); await pg.waitForTimeout(400);
  await expire(); const rf = hits.refresh; const both = `async () => { const a = JSON.parse(localStorage.mq_auth); window.dispatchEvent(new StorageEvent('storage', { key: 'mq_auth', newValue: JSON.stringify(a) })); return Murtaqa.api.get('/clubs'); }`;
  const two = await Promise.all([pg, pg2].map(p => p.evaluate(async (f) => { await new Promise(z => setTimeout(z, 4200)); try { return (await (0, eval)(f)()).length; } catch (e) { return e.message; } }, both)));
  check(two.every(x => typeof x === 'number') && hits.refresh === rf + 1 && await alive(), 'two windows share one refresh ' + JSON.stringify([two, hits.refresh - rf]));
  await pg2.click('#who [data-mq-out]').catch(() => M(() => 0)); await pg.waitForSelector('#mq-lost', { timeout: 6000 }).catch(() => {});
  check(!!(await pg.$('#mq-lost')) || !(await alive()), 'signing out in one window is told in the other'); await pg2.close();
  check(!badWrites.length, 'every write separates private data ' + badWrites.join(' '));
  console.log('REST calls:', hits.rest);
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await br.close(); srv.close();
})();
