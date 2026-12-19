// مُرتقى — «اسأل سؤالًا» و«ساعدني في التحضير» (Supabase Edge Function)
// - POST {mode:'ask'|'prep', input, passages} برمز دخول المستخدم
// - يجيب من «مقاطع المكتبة» التي يرسلها التطبيق (وهي ما يحقّ للمستخدم قراءته)، على منهج ASK_SYSTEM.
// - المفتاح: سرّ ANTHROPIC_API_KEY في إعدادات الدالّة (لا يظهر في التطبيق).
// - الحدّ اليوميّ لكلّ مستخدم: murtaqa_private k='ask_daily' (الافتراضي 30).
import Anthropic from 'npm:@anthropic-ai/sdk';
import { ASK_SYSTEM, PREP_SYSTEM } from './prompts.ts';

const BASE = Deno.env.get('SUPABASE_URL')!;
const KEY: string = (() => {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); return k.default || Object.values(k)[0] || ''; }
  catch { return ''; }
})() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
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

const str = (v: unknown, max: number) => String(v ?? '').slice(0, max);
type P = { kind?: string; title?: string; where?: string; field?: string; text?: string };
function userMsg(mode: string, input: Record<string, unknown>, ps: P[]) {
  const pack = ps.map((p, i) => `[${i + 1}] (${p.kind === 'lesson' ? 'مقرّر' : 'تحضير'}: ${str(p.title, 200) || '—'} — ${str(p.where, 200)} — ${str(p.field, 80)})\n${str(p.text, 2200)}`).join('\n\n');
  const lib = ps.length ? `مقاطع المكتبة:\n\n${pack}` : 'مقاطع المكتبة: لا شيء في مكتبة الجمعية يطابق هذا الموضوع بعد.';
  if (mode === 'prep') return `${lib}\n\n---\nالموضوع: ${str(input.title, 300)}\nالمشروع: ${str(input.module_name, 60)}\nالفئة: ${str(input.audience, 120) || 'غير محدّدة'}\nمدّة اللقاء: ${str(input.duration, 60) || 'غير محدّدة'}\n${input.lesson ? 'من مقرّر: ' + str(input.lesson, 200) + '\n' : ''}`;
  return `${lib}\n\n---\nالسؤال: ${str(input.q, 1500)}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // فحص الجاهزية: هل وُضع المفتاح؟ (لا يكشف شيئًا غير ذلك)
  if (req.method === 'GET') return json({ ready: !!Deno.env.get('ANTHROPIC_API_KEY') });
  if (req.method !== 'POST') return json({ error: 'bad' }, 405);
  try {
    // من السائل؟ عضوٌ غير موقوف، أو المالك
    const auth = req.headers.get('authorization') || '';
    if (!/^Bearer\s+\S+/.test(auth)) return json({ error: 'auth' }, 401);
    const u = await fetch(`${BASE}/auth/v1/user`, { headers: { apikey: KEY, Authorization: auth } });
    if (!u.ok) return json({ error: 'auth' }, 401);
    const me = await u.json();
    const [acc, own] = await Promise.all([
      rest(`docs?path=eq.${encodeURIComponent('access/' + me.id)}&select=data`),
      rest(`app_owner?uid=eq.${me.id}&select=uid`)
    ]);
    const member = own?.length || (acc?.length && acc[0].data?.status !== 'suspended');
    if (!member) return json({ error: 'member' }, 403);

    const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!apiKey) return json({ error: 'no_key' }, 503);

    // الحدّ اليوميّ
    const day = new Date().toISOString().slice(0, 10);
    const cap = Number((await rest(`murtaqa_private?k=eq.ask_daily&select=v`))?.[0]?.v || 30);
    const used = (await rest(`murtaqa_ask_log?uid=eq.${me.id}&day=eq.${day}&select=n`))?.[0]?.n || 0;
    if (used >= cap) return json({ error: 'limit', left: 0 }, 429);

    const body = await req.json().catch(() => ({}));
    const mode = body.mode === 'prep' ? 'prep' : 'ask';
    const input = (body.input && typeof body.input === 'object') ? body.input : {};
    if (mode === 'ask' && str(input.q, 1500).trim().length < 4) return json({ error: 'bad' }, 400);
    if (mode === 'prep' && !str(input.title, 300).trim()) return json({ error: 'bad' }, 400);
    const ps: P[] = Array.isArray(body.passages) ? body.passages.slice(0, 12) : [];

    await rest('murtaqa_ask_log?on_conflict=uid,day', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ uid: me.id, day, n: used + 1 }) });

    const client = new Anthropic({ apiKey });
    const r = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 8000,
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: mode === 'prep' ? PREP_SYSTEM : ASK_SYSTEM,
      messages: [{ role: 'user', content: userMsg(mode, input, ps) }]
    } as never) as unknown as { stop_reason: string; content: { type: string; text?: string }[] };
    if (r.stop_reason === 'refusal') return json({ error: 'refusal' }, 422);
    const text = r.content.filter(b => b.type === 'text').map(b => b.text || '').join('\n').trim();
    if (!text) return json({ error: 'server' }, 502);
    return json({ text, left: cap - used - 1 });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) { console.error('anthropic auth'); return json({ error: 'no_key' }, 503); }
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 503);
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
