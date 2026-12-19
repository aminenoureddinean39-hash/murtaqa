// مُرتقى — «المساعد الذكيّ» (Supabase Edge Function)
// - POST {mode, web, input, passages} برمز دخول المستخدم؛ mode: ask|prep|wa|mat|surah|tafsir|verify|athar
// - يجيب من «مقاطع المكتبة» التي يرسلها التطبيق (وهي ما يحقّ للمستخدم قراءته)، على منهج ASK_SYSTEM،
//   ومع web: يبحث في الشبكة ويجلب الصفحات (أدوات الخادم)، ويعيد المصادر مع الجواب.
// - المفتاح: سرّ ANTHROPIC_API_KEY في إعدادات الدالّة (لا يظهر في التطبيق).
// - الحدّ اليوميّ لكلّ مستخدم: murtaqa_private k='ask_daily' (الافتراضي 30).
import Anthropic from 'npm:@anthropic-ai/sdk';
import { ASK_SYSTEM, PREP_SYSTEM, TASKS, WEB_RULES } from './prompts.ts';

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
type In = Record<string, unknown>;
const MODES = ['ask', 'prep', 'wa', 'mat', 'surah', 'tafsir', 'verify', 'athar'];
// بالترتيب نفسه الذي في js/library.js (AI_FIELDS)
const FIELDS: [string, string][] = [['q', 'السؤال'], ['title', 'الموضوع'], ['module_name', 'المشروع'], ['audience', 'الفئة'], ['level', 'المستوى'], ['duration', 'المدّة'],
  ['lesson', 'من مقرّر'], ['ayah', 'الآية'], ['surah', 'السورة'], ['month', 'موادّ الشهر'], ['note', 'ملاحظة المربّي']];
// صفحات الآية في كتب التفسير، يجلب منها المساعد ما يحتاج (المالكية أوّلًا)
const TAFSIR_BOOKS: [string, string][] = [['qurtubi', 'الجامع لأحكام القرآن للقرطبي'], ['ibn-atiyah', 'المحرّر الوجيز لابن عطيّة'],
  ['altasheel', 'التسهيل لعلوم التنزيل لابن جُزَيّ'], ['ibn-aashoor', 'التحرير والتنوير لابن عاشور'], ['althaalabi', 'الجواهر الحسان للثعالبي'],
  ['ahkam-ibn-alarabee', 'أحكام القرآن لابن العربي'], ['muyassar', 'التفسير الميسّر'], ['siraaj-ghareeb', 'السراج في بيان غريب القرآن'],
  ['wahidi-asbab', 'أسباب النزول للواحدي'], ['m-sahabah', 'القراءات العشر']];
const systemFor = (mode: string, web: boolean) =>
  (mode === 'prep' ? PREP_SYSTEM : TASKS[mode] ? `${ASK_SYSTEM}\n\n${TASKS[mode]}` : ASK_SYSTEM) + (web ? `\n\n${WEB_RULES}` : '');
function userMsg(mode: string, input: In, ps: P[], web: boolean) {
  const pack = ps.map((p, i) => `[${i + 1}] (${p.kind === 'lesson' ? 'مقرّر' : 'تحضير'}: ${str(p.title, 200) || '—'} — ${str(p.where, 200)} — ${str(p.field, 80)})\n${str(p.text, 2200)}`).join('\n\n');
  const lib = mode === 'athar' ? '' : (ps.length ? `مقاطع المكتبة:\n\n${pack}` : 'مقاطع المكتبة: لا شيء في مكتبة الجمعية يطابق هذا الموضوع بعد.') + '\n\n---\n';
  const lines = FIELDS.filter(([k]) => input[k] != null && String(input[k]).trim())
    .map(([k, t]) => `${k === 'q' && mode !== 'ask' ? (mode === 'verify' ? 'النصّ' : 'الطلب') : t}: ${str(input[k], k === 'month' ? 8000 : 1500)}`);
  let msg = lib + lines.join('\n');
  const s = Number(input.s), a = Number(input.a);
  if (web && mode === 'tafsir' && Number.isInteger(s) && Number.isInteger(a) && s >= 1 && s <= 114 && a >= 1 && a <= 286)
    msg += `\n\nصفحات هذه الآية في كتب التفسير، فاجلب منها ما تحتاج (ولا تذكر روابطها في الجواب):\n${TAFSIR_BOOKS.map(([k, t]) => `- ${t}: https://tafsir.app/${k}/${s}/${a}`).join('\n')}`;
  return msg;
}
const okInput = (mode: string, i: In) => {
  const has = (k: string, n = 1) => str(i[k], 8000).trim().length >= n;
  if (mode === 'ask' || mode === 'verify') return has('q', 4);
  if (mode === 'prep' || mode === 'wa' || mode === 'mat') return has('title');
  if (mode === 'surah') return has('surah');
  if (mode === 'tafsir') return has('ayah');
  if (mode === 'athar') return has('month', 3);
  return false;
};
// المصادر: ما استُشهد به في الجواب أوّلًا، ثمّ ما جُلب، ثمّ أوائل نتائج البحث
type Blk = { type: string; text?: string; citations?: { url?: string; title?: string }[]; content?: unknown };
function sourcesOf(blocks: Blk[]) {
  const cited: { url: string; title: string }[] = [], fetched: typeof cited = [], found: typeof cited = [];
  for (const b of blocks) {
    if (b.type === 'text') for (const c of b.citations || []) if (c?.url) cited.push({ url: c.url, title: c.title || '' });
    if (b.type === 'web_fetch_tool_result') {
      const c = b.content as { url?: string; content?: { title?: string } } | undefined;
      if (c?.url) fetched.push({ url: c.url, title: c.content?.title || '' });
    }
    if (b.type === 'web_search_tool_result' && Array.isArray(b.content))
      for (const r of b.content as { url?: string; title?: string }[]) if (r?.url) found.push({ url: r.url, title: r.title || '' });
  }
  const seen = new Set<string>(), out: typeof cited = [];
  for (const x of [...cited, ...fetched, ...(cited.length + fetched.length ? [] : found.slice(0, 5))])
    if (/^https?:\/\//i.test(x.url) && !seen.has(x.url)) { seen.add(x.url); out.push({ url: x.url, title: x.title.slice(0, 160) }); }
  return out.slice(0, 10);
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
    const mode = MODES.includes(body.mode) ? body.mode : 'ask';
    const web = body.web === true;
    const input: In = (body.input && typeof body.input === 'object') ? body.input : {};
    if (!okInput(mode, input)) return json({ error: 'bad' }, 400);
    const ps: P[] = mode === 'athar' ? [] : Array.isArray(body.passages) ? body.passages.slice(0, 12) : [];

    await rest('murtaqa_ask_log?on_conflict=uid,day', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ uid: me.id, day, n: used + 1 }) });

    const client = new Anthropic({ apiKey });
    const tools = web ? [
      { type: 'web_search_20260318', name: 'web_search', max_uses: 5 },
      { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 5, max_content_tokens: 12000, citations: { enabled: true } }
    ] : undefined;
    const messages: { role: string; content: unknown }[] = [{ role: 'user', content: userMsg(mode, input, ps, web) }];
    const blocks: Blk[] = [];
    type Res = { stop_reason: string; content: Blk[]; container?: { id: string } | null };
    let container: string | undefined, r: Res | null = null;
    // أدوات الخادم قد توقف الدور مؤقّتًا (pause_turn): يُعاد إرساله كما هو ليكمل
    for (let i = 0; i < 4; i++) {
      r = await client.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 12000,
        output_config: { effort: 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: systemFor(mode, web),
        messages,
        ...(tools ? { tools } : {}),
        ...(container ? { container } : {})
      } as never) as unknown as Res;
      if (r!.container?.id) container = r!.container.id;
      blocks.push(...r!.content);
      if (r!.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: r!.content });
    }
    if (r?.stop_reason === 'refusal') return json({ error: 'refusal' }, 422);
    // قطع النصّ المستشهَد بها تُوصل بلا فاصل (وما بين استعمالات الأدوات يأتي في كتل التفكير لا في النصّ)
    const text = blocks.filter(b => b.type === 'text').map(b => b.text || '').join('').trim();
    if (!text) return json({ error: 'server' }, 502);
    return json({ text, sources: web ? sourcesOf(blocks) : [], left: cap - used - 1 });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) { console.error('anthropic auth'); return json({ error: 'no_key' }, 503); }
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 503);
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
