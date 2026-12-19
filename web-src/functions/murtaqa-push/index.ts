// مُرتقى — دالّة الإشعارات (Supabase Edge Function)
// - GET  ?op=key          : المفتاح العامّ لاشتراك المتصفّح (عامّ، لا سرّ فيه)
// - POST {op:'test'}      : إشعار تجريبي لأجهزة المستخدم نفسه (برمز دخوله)
// - POST {type:'request'} : من قاعدة البيانات وحدها (بمفتاح سرّيّ داخلي) عند طلب انضمام جديد
// - POST {type:'access'|'task'} : من قاعدة البيانات عند إسناد صلاحية أو مهمّة لشخص (يُشعَر هو وحده)
import webpush from 'npm:web-push@3.6.7';

const BASE = Deno.env.get('SUPABASE_URL')!;
const KEY: string = (() => {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); return k.default || Object.values(k)[0] || ''; }
  catch { return ''; }
})() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const SITE = 'https://aminenoureddinean39-hash.github.io/murtaqa/';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const H = (extra: Record<string, string> = {}) => ({
  apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }),
  'Content-Type': 'application/json', ...extra
});
async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${BASE}/rest/v1/${path}`, { ...init, headers: H((init.headers || {}) as Record<string, string>) });
  if (!r.ok) throw new Error(`rest ${r.status}: ${await r.text()}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const priv = async (k: string) => (await rest(`murtaqa_private?k=eq.${k}&select=v`))?.[0]?.v as string | undefined;

let vapid: { pub: string; prv: string } | null = null;
async function keys() {
  if (vapid) return vapid;
  let pub = await priv('vapid_public'), prv = await priv('vapid_private');
  if (!pub || !prv) {
    const g = webpush.generateVAPIDKeys();
    await rest('murtaqa_private?on_conflict=k', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify([{ k: 'vapid_public', v: g.publicKey }, { k: 'vapid_private', v: g.privateKey }]) });
    pub = await priv('vapid_public'); prv = await priv('vapid_private');
  }
  vapid = { pub: pub!, prv: prv! };
  webpush.setVapidDetails(SITE, vapid.pub, vapid.prv);
  return vapid;
}

async function sendTo(uids: string[], payload: Record<string, unknown>) {
  if (!uids.length) return { sent: 0, devices: 0 };
  await keys();
  const subs = await rest(`push_subs?uid=in.(${uids.join(',')})&select=uid,endpoint,sub`) as
    { uid: string; endpoint: string; sub: webpush.PushSubscription }[];
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(s.sub, JSON.stringify(payload), { TTL: 86400, urgency: 'high' });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {  // الجهاز ألغى الاشتراك
        await rest(`push_subs?uid=eq.${s.uid}&endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' }).catch(() => {});
      } else console.error('push failed', code, String((e as Error).message || e));
    }
  }));
  return { sent, devices: subs.length };
}

async function admins() {
  const owners = (await rest('app_owner?select=uid')) as { uid: string }[];
  const acc = (await rest('docs?col=eq.access&data->>role=eq.admin&select=path,data')) as { path: string; data: { status?: string } }[];
  const ids = new Set(owners.map(o => o.uid));
  for (const a of acc) if (a.data?.status !== 'suspended') ids.add(a.path.split('/')[1]);
  return [...ids].filter(x => /^[0-9a-f-]{36}$/.test(x));
}

// إشعار صاحب الإسناد: صلاحية أُسندت أو عُدّلت، أو مهمّة متابعة أُسندت إليه
const ROLES: Record<string, string> = {
  admin: 'الإدارة العامة', followup: 'المتابع المركزي', club_followup: 'متابع النادي', club_manager: 'رئيس النادي',
  mentor: 'مربّي فوج', module_lead: 'مسؤول مشروع'
};
const UUID = /^[0-9a-f-]{36}$/;
async function nameOf(col: string, id?: string) {
  if (!id) return '';
  const d = (await rest(`docs?path=eq.${encodeURIComponent(col + '/' + id)}&select=data`))?.[0]?.data;
  return String(d?.name || d?.full_name || '').slice(0, 80);
}
async function assigned(body: { type: string; path?: string; op?: string; actor?: string }) {
  const path = String(body.path || '');
  const doc = (await rest(`docs?path=eq.${encodeURIComponent(path)}&select=data`))?.[0]?.data;
  if (!doc) return { sent: 0, devices: 0 };
  if (body.type === 'access') {
    const uid = path.split('/')[1];
    if (!/^access\//.test(path) || !UUID.test(uid) || uid === body.actor) return { sent: 0, devices: 0 };
    if (doc.status === 'suspended')
      return sendTo([uid], { title: 'مُرتقى', body: 'عُلّقت صلاحيتك مؤقّتًا. راجع الإدارة إن كان في الأمر خطأ.', url: SITE, tag: 'acc-' + uid });
    const roles = (Array.isArray(doc.roles) && doc.roles.length ? doc.roles : [doc.role]).map((r: string) => ROLES[r]).filter(Boolean).join(' · ');
    const club = await nameOf('clubs', doc.club_id);
    return sendTo([uid], {
      title: body.op === 'INSERT' ? 'أُسندت إليك صلاحيتك في مُرتقى' : 'عُدّلت صلاحيتك في مُرتقى',
      body: `${roles || 'عضو'}${club ? ' — ' + club : ''}. افتح التطبيق لتبدأ.`, url: SITE, tag: 'acc-' + uid
    });
  }
  // مهمّة
  const to = String(doc.assignee_id || '');
  if (!/^tasks\//.test(path) || !UUID.test(to) || to === body.actor) return { sent: 0, devices: 0 };
  const due = doc.due ? ` — الموعد ${String(doc.due).slice(0, 10)}` : '';
  return sendTo([to], {
    title: 'مهمّة أُسندت إليك', body: `${String(doc.title || 'مهمّة متابعة').slice(0, 140)}${due}`,
    url: SITE + '?v=tasks', tag: 'task-' + path.split('/')[1]
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const url = new URL(req.url);
    if (req.method === 'GET' && url.searchParams.get('op') === 'key') return json({ key: (await keys()).pub });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const body = await req.json().catch(() => ({}));

    // من قاعدة البيانات: طلب انضمام جديد
    const hook = req.headers.get('x-murtaqa-hook');
    if (hook) {
      const want = await priv('hook');
      if (!want || hook !== want) return json({ error: 'forbidden' }, 403);
      if (body.type === 'access' || body.type === 'task') return json(await assigned(body));
      if (body.type !== 'request' || !/^access_requests\/[0-9a-f-]{36}$/.test(String(body.path))) return json({ error: 'bad' }, 400);
      const doc = (await rest(`docs?path=eq.${encodeURIComponent(body.path)}&select=data`))?.[0]?.data || {};
      const name = String(doc.name || 'أخ جديد').slice(0, 80);
      const r = await sendTo(await admins(), {
        title: 'طلب انضمام جديد إلى مُرتقى',
        body: `${name} سجّل وينتظر أن تُسند إليه صلاحيته.`,
        url: SITE + '?v=access', tag: 'req-' + String(body.path).split('/')[1]
      });
      return json(r);
    }

    // من التطبيق: تجربة الإشعار على أجهزتي
    if (body.op === 'test') {
      const auth = req.headers.get('authorization') || '';
      if (!/^Bearer\s+\S+/.test(auth)) return json({ error: 'auth' }, 401);
      const u = await fetch(`${BASE}/auth/v1/user`, { headers: { apikey: KEY, Authorization: auth } });
      if (!u.ok) return json({ error: 'auth' }, 401);
      const me = await u.json();
      return json(await sendTo([me.id], { title: 'مُرتقى', body: 'الإشعارات تعمل على هذا الجهاز ✓', url: SITE, tag: 'test' }));
    }
    return json({ error: 'bad' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
