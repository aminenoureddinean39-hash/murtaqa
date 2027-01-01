// مُرتقى — دالّة الإشعارات (Supabase Edge Function)
// - GET  ?op=key          : المفتاح العامّ لاشتراك المتصفّح (عامّ، لا سرّ فيه)
// - POST {op:'test'}      : إشعار تجريبي لأجهزة المستخدم نفسه (برمز دخوله)
// - POST {type:'request'} : من قاعدة البيانات وحدها (بمفتاح سرّيّ داخلي) عند طلب انضمام جديد
// - POST {type:'remind'}  : من جدولة القاعدة كلّ صباح: يُذكَّر مربّي الفوج بحصّة اليوم إن لم تُسجَّل
//   ومعلّم الحلقة بتسميع اليوم إن لم تُسجَّل جلسته
// - POST {type:'access'|'task'|'visit'|'alert'} : من قاعدة البيانات عند إسناد صلاحية أو مهمّة لشخص (يُشعَر هو وحده)
import webpush from 'npm:web-push@3.6.7';

const BASE = Deno.env.get('SUPABASE_URL')!;
const KEY: string = (() => {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); return k.default || Object.values(k)[0] || ''; }
  catch { return ''; }
})() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const SITE = 'https://murtaqa39.github.io/';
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

// إدارة منظومةٍ بعينها: مالكها، ومن أُسندت إليه «الإدارة العامة» فيها
const ORG = /^[a-z0-9_]{3,40}$/;
const orgOf = (b: { org?: string }) => ORG.test(String(b.org || '')) ? String(b.org) : 'main';
async function admins(org: string) {
  const own = (await rest(`orgs?id=eq.${org}&select=owner`)) as { owner: string }[];
  const owners = own?.length ? own.map(o => ({ uid: o.owner })) : org === 'main' ? (await rest('app_owner?select=uid')) as { uid: string }[] : [];
  const acc = (await rest(`docs?org=eq.${org}&col=eq.access&data->>role=eq.admin&select=path,data`)) as { path: string; data: { status?: string } }[];
  const ids = new Set(owners.map(o => o.uid));
  for (const a of acc) if (a.data?.status !== 'suspended') ids.add(a.path.split('/')[1]);
  return [...ids].filter(x => /^[0-9a-f-]{36}$/.test(x));
}

// إشعار صاحب الإسناد: صلاحية أُسندت أو عُدّلت، أو مهمّة متابعة أُسندت إليه
const ROLES: Record<string, string> = {
  admin: 'الإدارة العامة', followup: 'المتابع المركزي', club_followup: 'متابع النادي', club_manager: 'رئيس النادي',
  mentor: 'مربّي فوج', module_lead: 'مسؤول مشروع', assistant: 'مساعد مربّي', raheel: 'متربٍّ', circle_teacher: 'معلّم حلقة', quran_head: 'مدير المدرسة القرآنيّة', awtad_lead: 'مسؤول أوتاد المركزي',
  secretary: 'مسؤول الإدارة', activities: 'مسؤول الأنشطة', media: 'مسؤول الإعلام', sabili_lead: 'مسؤول هذه سبيلي', training: 'مسؤول التكوين', duty: 'المداوم'
};
const UUID = /^[0-9a-f-]{36}$/;
async function nameOf(org: string, col: string, id?: string) {
  if (!id) return '';
  const d = (await rest(`docs?org=eq.${org}&path=eq.${encodeURIComponent(col + '/' + id)}&select=data`))?.[0]?.data;
  return String(d?.name || d?.full_name || '').slice(0, 80);
}
async function assigned(body: { type: string; path?: string; org?: string; op?: string; actor?: string }) {
  const path = String(body.path || ''), org = orgOf(body);
  const doc = (await rest(`docs?org=eq.${org}&path=eq.${encodeURIComponent(path)}&select=data`))?.[0]?.data;
  if (!doc) return { sent: 0, devices: 0 };
  if (body.type === 'access') {
    const uid = path.split('/')[1];
    if (!/^access\//.test(path) || !UUID.test(uid) || uid === body.actor) return { sent: 0, devices: 0 };
    if (doc.status === 'suspended')
      return sendTo([uid], { title: 'مُرتقى', body: 'عُلّقت صلاحيتك مؤقّتًا. راجع الإدارة إن كان في الأمر خطأ.', url: SITE, tag: 'acc-' + uid });
    const roles = (Array.isArray(doc.roles) && doc.roles.length ? doc.roles : [doc.role]).map((r: string) => ROLES[r]).filter(Boolean).join(' · ');
    const club = await nameOf(org, 'clubs', doc.club_id);
    return sendTo([uid], {
      title: body.op === 'INSERT' ? 'أُسندت إليك صلاحيتك في مُرتقى' : 'عُدّلت صلاحيتك في مُرتقى',
      body: `${roles || 'عضو'}${club ? ' — ' + club : ''}. افتح التطبيق لتبدأ.`, url: SITE, tag: 'acc-' + uid
    });
  }
  // استمارة نزول (ولزيارة الحلقة معلّمها): يُشعَر مربّو الفوج ومساعدوهم، ورئيس النادي ومتابعه
  if (body.type === 'visit') {
    if (!/^visits\//.test(path) || !(doc.group_id || doc.circle_id)) return { sent: 0, devices: 0 };
    const acc = (await rest(`docs?org=eq.${org}&col=eq.access&select=path,data`)) as { path: string; data: Record<string, unknown> }[];
    const to = new Set<string>();
    for (const a of acc) {
      const d = a.data || {}; if (d.status === 'suspended') continue;
      const rs = (Array.isArray(d.roles) && d.roles.length ? d.roles : [d.role]) as string[];
      const gs = Array.isArray(d.group_ids) ? d.group_ids as string[] : [];
      if ((rs.includes('mentor') || rs.includes('assistant')) && gs.includes(String(doc.group_id))) to.add(a.path.split('/')[1]);
      if (rs.includes('circle_teacher') && doc.circle_id && Array.isArray(d.circle_ids) && (d.circle_ids as string[]).includes(String(doc.circle_id))) to.add(a.path.split('/')[1]);
      if ((rs.includes('club_manager') || rs.includes('club_followup') || (rs.includes('quran_head') && doc.circle_id)) && d.club_id && d.club_id === doc.club_id) to.add(a.path.split('/')[1]);
    }
    to.delete(String(body.actor || ''));
    const g = doc.circle_id ? await nameOf(org, 'circles', String(doc.circle_id)) : await nameOf(org, 'groups', String(doc.group_id));
    const band = doc.total == null ? '' : doc.total >= 85 ? 'ممتاز' : doc.total >= 70 ? 'جيّد' : doc.total >= 50 ? 'مقبول' : 'يحتاج مرافقة';
    return sendTo([...to].filter(x => UUID.test(x)), {
      title: doc.circle_id ? `زيارة ${g || 'الحلقة'}` : `نزول ميدانيّ إلى ${g || 'الفوج'}`,
      body: `سجّل ${String(doc.by_name || 'متابع').slice(0, 60)} استمارة المتابعة${doc.total != null ? ` — النتيجة ${doc.total}٪ (${band})` : ''}.`,
      url: SITE + '?v=visits', tag: 'visit-' + path.split('/')[1]
    });
  }
  // «نبّه»: إلى المستلم حين تصله، وإلى المرسِل حين تُعالَج. والنصّ لا يُكتب في الإشعار: قد يظهر على شاشة مقفلة أمام غيره
  if (body.type === 'alert') {
    const back = body.op === 'UPDATE', who = String((back ? doc.by_id : doc.to_id) || '');
    if (!/^alerts\//.test(path) || !UUID.test(who)) return { sent: 0, devices: 0 };
    return sendTo([who], { title: back ? 'عولجت ملاحظتك' : 'ملاحظة وصلتك',
      body: back ? `سجّل ${String(doc.to_name || 'صاحبها').slice(0, 60)} معالجتها. افتح التطبيق لترى ردّه.` : `من ${String(doc.by_name || 'مسؤولك').slice(0, 60)}. افتح التطبيق لتقرأها.`,
      url: SITE + '?v=alerts', tag: 'alert-' + path.split('/')[1] + (back ? '-d' : '') });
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

// تذكير يوم الحصّة: إشعار واحد لكلّ مربٍّ، ولو تعدّدت أفواجه. اليوم بتوقيت الجزائر
const DAYS = ['احد', 'اثنين', 'ثلاثاء', 'اربعاء', 'خميس', 'جمعه', 'سبت'];
const normDay = (v: unknown) => String(v || '').trim().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/^يوم\s+/, '').replace(/^ال/, '').replace(/^ا?لا?ثنين$/, 'اثنين');
type Row = { org: string; path: string; data: Record<string, unknown> };
async function all(q: string) {   // الخادم يعيد ألف صفّ في المرّة
  const out: Row[] = [];
  for (let off = 0; ; off += 1000) {
    const r = (await rest(`docs?${q}&order=org,path&limit=1000&offset=${off}`)) as Row[]; out.push(...r);
    if (r.length < 1000) return out;
  }
}
// أيّام الحلقة نصّ حرّ، تُقرأ كما في التطبيق (daysIn في js/core.js)
const ar = (v: unknown) => String(v ?? '').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
  .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه').replace(/[\s\u00A0]+/g, ' ').trim();
export function daysIn(v: unknown): number[] {
  const n = ar(v).replace(/اتنين/g, 'اثنين');
  const find = (t: string) => DAYS.map((d, i) => [t.search(new RegExp('(^|[^\\u0621-\\u064A])[وب]?(ال|لل)?' + d + '(?![\\u0621-\\u064A])')), i]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const [on, off = ''] = n.split(/ما عدا|عدا|الا /);
  let l = find(on);
  if (/يوميا|كل يوم|كل الايام|طوال الاسبوع/.test(on)) l = [0, 1, 2, 3, 4, 5, 6];
  else if (l.length === 2 && /(^|\s)من\s/.test(on) && /\s(الي|حتي)\s/.test(on)) { const [a, b] = l; l = []; for (let i = a; ; i = (i + 1) % 7) { l.push(i); if (i === b) break; } }
  const no = find(off); return l.filter(i => !no.includes(i));
}
// رمضان بتقويم أمّ القرى مع تصحيح الإدارة، كما في التطبيق: لا يوم أسبوعيّ فيه، بل مواعيد الفوج التي حُدّدت له
const HJ = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', timeZone: 'UTC' });
const inRam = (iso: string, adj: number) => parseInt(HJ.formatToParts(new Date(Date.parse(iso + 'T00:00:00Z') + adj * 864e5)).find(p => p.type === 'month')?.value || '0') === 9;
async function remind() {
  const now = new Date(Date.now() + 3600e3), day = DAYS[now.getUTCDay()], iso = now.toISOString().slice(0, 10);
  const [groups, clubs, access, done] = await Promise.all([all('col=eq.groups&select=org,path,data'), all('col=eq.clubs&select=org,path,data'),
    all('col=eq.access&select=org,path,data'), all(`col=eq.sessions&data->>date=eq.${iso}&select=org,path,data`)]);
  // العطل العامّة، وما سبق أن قيل إنّه لن ينعقد اليوم: لا يُذكَّر به أحد
  const [conf, skips] = await Promise.all([all('path=eq.config%2Fward&select=org,path,data'), all(`col=eq.skips&data->>date=eq.${iso}&select=org,path,data`)]);
  type Off = { from: string; to: string; zad?: number };
  const holiday = (org: string, zad: boolean) => conf.some(c => c.org === org && ((c.data?.off || []) as Off[]).some(h => h.from <= iso && iso <= h.to && (!zad || h.zad)));
  const ram = (org: string) => inRam(iso, Math.max(-2, Math.min(2, Math.trunc(Number(conf.find(c => c.org === org)?.data?.hijri) || 0))));
  const skipped = new Set(skips.map(s => s.org + '|' + (s.data?.group_id || s.data?.circle_id)));
  const off = new Set(clubs.filter(c => c.data?.status === 'متوقف').map(c => c.org + '|' + c.path.split('/')[1]));
  const has = new Set(done.map(s => s.org + '|' + s.data?.group_id));
  const to = new Map<string, { id: string; org: string; name: string; time: string }[]>();
  for (const g of groups) {
    const id = g.path.split('/')[1], d = g.data || {};
    const rm = (d.ram || {}) as { dates?: string[]; slot?: string; time?: string }, onRam = Array.isArray(rm.dates) && rm.dates.includes(iso);
    if (d.status === 'متوقف' || !(onRam || (!ram(g.org) && normDay(d.meeting_day) === day)) || has.has(g.org + '|' + id) || skipped.has(g.org + '|' + id) || holiday(g.org, false) || off.has(g.org + '|' + d.club_id)) continue;
    for (const a of access) {
      const x = a.data || {}, uid = a.path.split('/')[1];
      if (a.org !== g.org || x.status === 'suspended' || !UUID.test(uid)) continue;
      const rs = (Array.isArray(x.roles) && x.roles.length ? x.roles : [x.role || 'mentor']) as string[];
      if (!rs.includes('mentor') || !(Array.isArray(x.group_ids) && (x.group_ids as string[]).includes(id))) continue;
      to.set(uid, [...(to.get(uid) || []), { id, org: g.org, name: String(d.name || 'الفوج').slice(0, 60), time: String(onRam ? [rm.slot, rm.time].filter(Boolean).join(' ') : d.meeting_time || '').slice(0, 30) }]);
    }
  }
  let sent = 0;
  for (const [uid, gs] of to) sent += (await sendTo([uid], { title: gs.length === 1 ? 'حصّة اليوم' : 'حصص اليوم',
    body: gs.map(g => g.name + (g.time ? ` — ${g.time}` : '')).join('، ') + '. سجّل الحضور والورد في وقتهما.', url: SITE, tag: 'ses-' + iso })).sent;
  const circles = await all('col=eq.circles&select=org,path,data'); let teachers = 0;
  if (circles.length) {
    const had = new Set((await all(`col=eq.circle_sessions&data->>date=eq.${iso}&select=org,path,data`)).map(s => s.org + '|' + s.data?.circle_id));
    const now7 = now.getUTCDay();
    for (const a of access) {
      const x = a.data || {}, uid = a.path.split('/')[1], rs = (Array.isArray(x.roles) ? x.roles : [x.role]) as string[], ids = Array.isArray(x.circle_ids) ? x.circle_ids as string[] : [];
      if (x.status === 'suspended' || !UUID.test(uid) || !rs.includes('circle_teacher')) continue;
      const mine = circles.filter(c => { const id = c.path.split('/')[1], d = c.data || {};
        return c.org === a.org && ids.includes(id) && d.status !== 'متوقّفة' && !off.has(c.org + '|' + d.club_id) && !had.has(c.org + '|' + id) && !skipped.has(c.org + '|' + id) && !holiday(c.org, true) && daysIn(d.day).includes(now7); });
      if (!mine.length) continue;
      teachers++;
      sent += (await sendTo([uid], { title: 'تسميع اليوم', body: mine.map(c => String(c.data?.name || 'الحلقة').slice(0, 60) + (c.data?.time ? ` — ${String(c.data.time).slice(0, 20)}` : '')).join('، ') + '. سجّل الحضور والحفظ في وقتهما.',
        url: SITE + '?v=zad', tag: 'zad-' + iso })).sent;
    }
  }
  return { people: to.size, teachers, sent };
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
      if (body.type === 'remind') return json(await remind());
      if (body.type === 'access' || body.type === 'task' || body.type === 'visit' || body.type === 'alert') return json(await assigned(body));
      // طلب منظومة جديدة: إلى مالك المنصّة
      if (body.type === 'org_request') {
        const o = (await rest(`orgs?id=eq.${orgOf(body)}&select=req_name`))?.[0];
        const owners = ((await rest('app_owner?select=uid')) as { uid: string }[]).map(x => x.uid);
        return json(await sendTo(owners, { title: 'طلب منظومة جديدة في مُرتقى',
          body: `«${String(o?.req_name || 'منظومة').slice(0, 80)}» تطلب الموافقة. افتح «حسابي» لتقرّر.`, url: SITE, tag: 'org-' + orgOf(body) }));
      }
      if (body.type !== 'request' || !/^access_requests\/[0-9a-f-]{36}$/.test(String(body.path))) return json({ error: 'bad' }, 400);
      const org = orgOf(body);
      const doc = (await rest(`docs?org=eq.${org}&path=eq.${encodeURIComponent(body.path)}&select=data`))?.[0]?.data || {};
      const name = String(doc.name || 'أخ جديد').slice(0, 80);
      const r = await sendTo(await admins(org), {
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
