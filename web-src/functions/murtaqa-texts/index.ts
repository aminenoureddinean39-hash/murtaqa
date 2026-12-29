// مُرتقى — «نصوص أهل العلم في الموضوع» (Supabase Edge Function): مجّانيّة بلا مفتاح ولا نموذج ذكاء
// POST برمز دخول المستخدم: {mode:'topic'|'verify', q} | {mode:'tafsir', s, a} | {mode:'page', b, p}
// GET: هل تستجيب المصادر الأربعة؟ (كلمة ثابتة، ومرّةً كلّ عشر دقائق)
// لا يُحفظ شيء من الأسئلة؛ ويُرسل نصّ البحث وحده إلى المصادر، بلا اسمٍ ولا بريدٍ ولا معرّف.
import { topic, verify, tafsir, page, books, turath, sheikh, hadeeth } from './texts.ts';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const URL0 = Deno.env.get('SUPABASE_URL') || '', SRV = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const rest = async (p: string) => { const r = await fetch(`${URL0}/rest/v1/${p}`, { headers: { apikey: SRV, Authorization: `Bearer ${SRV}` } }); if (!r.ok) throw new Error('rest ' + r.status); return await r.json(); };

// البحث مفتوح بلا حدّ يوميّ؛ وهذا حاجز ضدّ البرامج الآليّة وحدها، لا يبلغه قارئ
const hits = new Map<string, number[]>();
export function allowed(uid: string, now = Date.now()) {
  const l = (hits.get(uid) || []).filter(t => now - t < 60e3);
  if (l.length >= 60) return false;
  l.push(now); if (hits.size > 2000) hits.clear(); hits.set(uid, l); return true;
}
const int = (v: unknown, a: number, b: number) => { const n = Number(v); return Number.isInteger(n) && n >= a && n <= b ? n : 0; };

let hp: { t: number; v: Promise<unknown> } | null = null;
const health = () => { if (!hp || Date.now() - hp.t > 600e3) hp = { t: Date.now(), v: Promise.all([books(['الصدق'], 1), sheikh(['الصدق'], 1), turath(['الصدق'], 23, 1), hadeeth(() => 1, ['الصدق'], 1)]).then(([d, s, t, h]) => ({ dalail: !!d.length, sheikh: !!s.length, turath: !!t.length, hadeethenc: !!h.length })) }; return hp.v; };

export async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method === 'GET') return json(await health());
  if (req.method !== 'POST') return json({ error: 'bad' }, 405);
  try {
    const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const u = tok ? await fetch(`${URL0}/auth/v1/user`, { headers: { apikey: SRV, Authorization: `Bearer ${tok}` } }).then(r => r.ok ? r.json() : null) : null;
    if (!u?.id) return json({ error: 'auth' }, 401);
    // عضوٌ غير موقوف في أيّ منظومة، أو متربٍّ له حساب مربوط، أو المالك
    const [acc, own, mine] = await Promise.all([rest(`docs?path=eq.${encodeURIComponent('access/' + u.id)}&select=data`), rest(`app_owner?uid=eq.${u.id}&select=uid`), rest(`member_links?uid=eq.${u.id}&select=org&limit=1`)]);
    if (!own.length && !mine.length && !acc.some((x: { data?: { status?: string } }) => x.data?.status !== 'suspended')) return json({ error: 'member' }, 403);
    const b = await req.json().catch(() => ({})), q = typeof b.q === 'string' ? b.q.replace(/\s+/g, ' ').trim().slice(0, 400) : '';
    const s = int(b.s, 1, 114), a = int(b.a, 1, 286), bk = int(b.b, 1, 1e7), pg = int(b.p, 1, 1e7);
    if (!(((b.mode === 'topic' || b.mode === 'verify') && q.length > 2) || (b.mode === 'tafsir' && s && a) || (b.mode === 'page' && bk && pg))) return json({ error: 'bad' }, 400);
    if (!allowed(u.id)) return json({ error: 'slow' }, 429);
    if (b.mode === 'page') { const p = await page(bk, pg); return p ? json({ page: p }) : json({ error: 'busy' }, 503); }
    return json({ sections: b.mode === 'verify' ? await verify(q) : b.mode === 'tafsir' ? await tafsir(s, a) : await topic(q) });
  } catch (e) { console.error(e instanceof Error ? e.message : 'error'); return json({ error: 'server' }, 500); }
}
Deno.serve(handle);
