// مُرتقى — «المساعد الذكيّ» (Supabase Edge Function)
// - POST {mode, web, input, passages} برمز دخول المستخدم؛ mode: ask|prep|wa|mat|surah|tafsir|verify|athar
// - يجيب من «مقاطع المكتبة» التي يرسلها التطبيق (وهي ما يحقّ للمستخدم قراءته)، على منهج ASK_SYSTEM،
//   ومع web: يبحث في الشبكة ويجلب الصفحات (أدوات الخادم)، ويعيد المصادر مع الجواب.
// - المفاتيح (أسرار الدالّة، لا تظهر في التطبيق)، ويُستعمل أوّل ما وُضع منها بهذا الترتيب:
//   ANTHROPIC_API_KEY (Claude، مدفوع) ← GEMINI_API_KEY (Google، له طبقة مجّانية) ← GROQ_API_KEY (مجّاني، احتياط).
//   فإن نفد حدّ مزوّدٍ أو تعذّر انتقل إلى التالي. ومع stream: يرسل الجواب وهو يُكتب (SSE).
// - الحدّ اليوميّ لكلّ مستخدم: murtaqa_private k='ask_daily' (الافتراضي 10).
// - الاستهلاك: يُسجَّل لكلّ طلبٍ عددُ الوحدات وكلفتها التقريبية بالدولار (murtaqa_ask_add)،
//   ويقرؤه المالك وحده: GET ?usage=1 برمز دخوله.
// - الميزانية الشهرية لـ Claude: murtaqa_private k='ask_budget_usd' (الافتراضي 20). إذا بلغها مجموعُ الشهر
//   (أو نفد الرصيد عند المزوّد) لم يُستعمل Claude حتى أوّل الشهر، وأجاب المزوّد المجّاني إن وُضع مفتاحه.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { ASK_SYSTEM, PREP_SYSTEM, QUICK_RULES, TASKS, WEB_RULES } from './prompts.ts';
import { sheikhPassages, sheikhPack, type SP } from './sheikh.ts';
// الأنماط التي تُرفق بها دروس الشيخ: السؤال والكلمة التوجيهية والمادّة التربوية وبطاقة التحضير
const SHEIKH_MODES = ['ask', 'wa', 'mat', 'prep'];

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
const MODES = ['ask', 'prep', 'wa', 'mat', 'surah', 'tafsir', 'verify', 'athar', 'cards'];
// بالترتيب نفسه الذي في js/library.js (AI_FIELDS)
const FIELDS: [string, string][] = [['q', 'السؤال'], ['title', 'الموضوع'], ['module_name', 'المشروع'], ['audience', 'الفئة'], ['level', 'المستوى'], ['duration', 'المدّة'],
  ['lesson', 'من مقرّر'], ['ayah', 'الآية'], ['surah', 'السورة'], ['month', 'موادّ الشهر'], ['note', 'ملاحظة المربّي']];
// صفحات الآية في كتب التفسير، يجلب منها المساعد ما يحتاج (المالكية أوّلًا)
const TAFSIR_BOOKS: [string, string][] = [['qurtubi', 'الجامع لأحكام القرآن للقرطبي'], ['ibn-atiyah', 'المحرّر الوجيز لابن عطيّة'],
  ['altasheel', 'التسهيل لعلوم التنزيل لابن جُزَيّ'], ['ibn-aashoor', 'التحرير والتنوير لابن عاشور'], ['althaalabi', 'الجواهر الحسان للثعالبي'],
  ['ahkam-ibn-alarabee', 'أحكام القرآن لابن العربي'], ['muyassar', 'التفسير الميسّر'], ['siraaj-ghareeb', 'السراج في بيان غريب القرآن'],
  ['wahidi-asbab', 'أسباب النزول للواحدي'], ['m-sahabah', 'القراءات العشر']];
const systemFor = (mode: string, web: boolean) =>
  (mode === 'prep' ? PREP_SYSTEM : TASKS[mode] ? `${ASK_SYSTEM}\n\n${TASKS[mode]}` : ASK_SYSTEM) + (web ? `\n\n${WEB_RULES}` : mode === 'ask' ? `\n\n${QUICK_RULES}` : '');
function userMsg(mode: string, input: In, ps: P[], web: boolean, sp: SP[] = []) {
  const pack = ps.map((p, i) => `[${i + 1}] (${p.kind === 'lesson' ? 'مقرّر' : 'تحضير'}: ${str(p.title, 200) || '—'} — ${str(p.where, 200)} — ${str(p.field, 80)})\n${str(p.text, 2200)}`).join('\n\n');
  const lib = mode === 'athar' ? '' : (ps.length ? `مقاطع المكتبة:\n\n${pack}` : 'مقاطع المكتبة: لا شيء في المكتبة يطابق هذا الموضوع بعد.') + '\n\n---\n';
  const lines = FIELDS.filter(([k]) => input[k] != null && String(input[k]).trim())
    .map(([k, t]) => `${k === 'q' && mode !== 'ask' ? (mode === 'verify' ? 'النصّ' : 'الطلب') : t}: ${str(input[k], k === 'month' ? 8000 : 1500)}`);
  let msg = lib + sheikhPack(sp) + lines.join('\n');
  const s = Number(input.s), a = Number(input.a);
  if (web && mode === 'tafsir' && Number.isInteger(s) && Number.isInteger(a) && s >= 1 && s <= 114 && a >= 1 && a <= 286)
    msg += `\n\nصفحات هذه الآية في كتب التفسير، فاجلب منها ما تحتاج (ولا تذكر روابطها في الجواب):\n${TAFSIR_BOOKS.map(([k, t]) => `- ${t}: https://tafsir.app/${k}/${s}/${a}`).join('\n')}`;
  return msg;
}
const okInput = (mode: string, i: In) => {
  const has = (k: string, n = 1) => str(i[k], 8000).trim().length >= n;
  if (mode === 'ask' || mode === 'verify') return has('q', 4);
  if (mode === 'prep' || mode === 'wa' || mode === 'mat' || mode === 'cards') return has('title');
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

/* ---------- المزوّدون: كلٌّ يعيد مولّدًا يخرج {d: نصّ} ثمّ {sources} ---------- */
type Use = { in: number; out: number; s: number; usd: number };
type Chunk = { d?: string; sources?: { url: string; title: string }[]; web?: boolean; usage?: Use };
// أسعار Anthropic بالدولار لكلّ مليون وحدة (مُدخَل، مُخرَج)؛ قراءة المخزَّن ٥٪ من المُدخَل وكتابته ١٢٥٪، والبحث ١٠ دولارات لكلّ ألف
const PRICE: [RegExp, number, number][] = [[/haiku-5/, 0.1, 0.5], [/sonnet-5/, 2, 10], [/opus-5-5/, 4, 20], [/opus|fable|mythos/, 5, 25], [/./, 3, 15]];
const CLAUDE_MODEL = 'claude-sonnet-5-5';
type CU = { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null;
  server_tool_use?: { web_search_requests?: number } | null };
export function costOf(model: string, u: CU): Use {
  const [, pi, po] = PRICE.find(([re]) => re.test(model || CLAUDE_MODEL))!;
  const inp = u.input_tokens || 0, cr = u.cache_read_input_tokens || 0, cw = u.cache_creation_input_tokens || 0, out = u.output_tokens || 0;
  const s = u.server_tool_use?.web_search_requests || 0;
  return { in: inp + cr + cw, out, s, usd: (inp * pi + cr * pi * 0.05 + cw * pi * 1.25 + out * po) / 1e6 + s * 0.01 };
}
const addUse = (a: Use, b: Use): Use => ({ in: a.in + b.in, out: a.out + b.out, s: a.s + b.s, usd: a.usd + b.usd });
class Skip extends Error {} // تعذّر هذا المزوّد قبل أن يكتب شيئًا: جرّب التالي
const T = { system: '', user: '', web: false, mode: 'ask', noClaude: false };

async function* sse(r: Response) {
  const rd = r.body!.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
  for (;;) {
    const { value, done } = await rd.read(); if (done) break; buf += value;
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!ln.startsWith('data:')) continue; const d = ln.slice(5).trim();
      if (d === '[DONE]') return; try { yield JSON.parse(d); } catch { /* سطر ناقص */ }
    }
  }
}

// Claude: جوابٌ كامل دفعةً واحدة (مع البحث في الشبكة عند الطلب)
async function* claude(apiKey: string, t: typeof T): AsyncGenerator<Chunk> {
  const client = new Anthropic({ apiKey });
  const tools = t.web ? [
    { type: 'web_search_20260318', name: 'web_search', max_uses: 5 },
    { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 5, max_content_tokens: 12000, citations: { enabled: true } }
  ] : undefined;
  const messages: { role: string; content: unknown }[] = [{ role: 'user', content: t.user }];
  const blocks: Blk[] = [];
  type Res = { stop_reason: string; content: Blk[]; container?: { id: string } | null; model?: string; usage?: CU };
  let container: string | undefined, r: Res | null = null, use: Use = { in: 0, out: 0, s: 0, usd: 0 };
  try {
    // أدوات الخادم قد توقف الدور مؤقّتًا (pause_turn): يُعاد إرساله كما هو ليكمل
    for (let i = 0; i < 4; i++) {
      r = await client.beta.messages.create({
        model: CLAUDE_MODEL, max_tokens: 12000, output_config: { effort: t.web ? 'medium' : 'low' },
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        system: t.system, messages, ...(tools ? { tools } : {}), ...(container ? { container } : {})
      } as never) as unknown as Res;
      if (r!.container?.id) container = r!.container.id;
      if (r!.usage) use = addUse(use, costOf(r!.model || CLAUDE_MODEL, r!.usage));
      blocks.push(...r!.content);
      if (r!.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: r!.content });
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.RateLimitError || e instanceof Anthropic.PermissionDeniedError) throw new Skip(String(e));
    // نفاد الرصيد أو بلوغ حدّ الإنفاق عند المزوّد: انتقل إلى المجّاني
    if (e instanceof Anthropic.APIError && /credit balance|spend(ing)? limit|billing/i.test(String((e as Error).message))) throw new Skip('claude credit');
    throw e;
  }
  if (r?.stop_reason === 'refusal') throw Object.assign(new Error('refusal'), { code: 'refusal' });
  const text = blocks.filter(b => b.type === 'text').map(b => b.text || '').join('').trim();
  if (!text) throw new Skip('empty');
  yield { d: text }; yield { sources: t.web ? sourcesOf(blocks) : [], web: t.web, usage: use };
}

// Gemini: يُختار أحدث نموذج Flash متاح للمفتاح، ثمّ الأخفّ إن نفد حدّه
let gemModels: string[] | null = null;
async function geminiModels(key: string) {
  if (gemModels) return gemModels;
  const pin = Deno.env.get('GEMINI_MODEL');
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${key}`);
  if (!r.ok) throw new Skip('gemini list ' + r.status);
  const all: string[] = ((await r.json()).models || [])
    .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m: { name: string }) => m.name.replace(/^models\//, ''));
  const ver = (n: string) => Number(/gemini-(\d+(?:\.\d+)?)/.exec(n)?.[1] || 0);
  const pick = (re: RegExp) => all.filter(n => re.test(n)).sort((a, b) => ver(b) - ver(a));
  gemModels = [...new Set([...(pin && all.includes(pin) ? [pin] : []),
    ...pick(/^gemini-\d+(\.\d+)?-flash$/), ...pick(/^gemini-\d+(\.\d+)?-flash-lite$/)])].slice(0, 4);
  if (!gemModels.length) throw new Skip('gemini none');
  return gemModels;
}
async function* gemini(key: string, t: typeof T): AsyncGenerator<Chunk> {
  const models = await geminiModels(key);
  // مع البحث أوّلًا، فإن لم يُتح البحث مجّانًا فبدونه
  for (const web of t.web ? [true, false] : [false]) for (const model of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${key}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: t.system + (web ? '' : '\n\nليس لديك الآن بحثٌ في الشبكة.') }] },
        contents: [{ role: 'user', parts: [{ text: t.user }] }],
        ...(web ? { tools: [{ google_search: {} }] } : {}),
        generationConfig: { maxOutputTokens: 8192, temperature: 0.4 } }) });
    if (!r.ok) { console.error('gemini', model, web, r.status, (await r.text()).slice(0, 200)); continue; }
    const src: { url: string; title: string }[] = []; let any = false;
    for await (const j of sse(r)) {
      const c = j.candidates?.[0];
      if (c?.finishReason === 'SAFETY' && !any) throw Object.assign(new Error('refusal'), { code: 'refusal' });
      const d = (c?.content?.parts || []).filter((x: { thought?: boolean }) => !x.thought).map((x: { text?: string }) => x.text || '').join('');
      if (d) { any = true; yield { d }; }
      for (const g of c?.groundingMetadata?.groundingChunks || []) if (g.web?.uri) src.push({ url: g.web.uri, title: g.web.title || '' });
    }
    if (!any) continue;
    const seen = new Set<string>();
    yield { sources: src.filter(x => /^https:\/\//.test(x.url) && !seen.has(x.url) && seen.add(x.url)).slice(0, 10), web };
    return;
  }
  throw new Skip('gemini exhausted');
}

// Groq: احتياطٌ سريع، بلا بحث في الشبكة
async function* groq(key: string, t: typeof T): AsyncGenerator<Chunk> {
  const model = Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-120b';
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, stream: true, max_tokens: 8000, temperature: 0.4,
      ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
      messages: [{ role: 'system', content: t.system + '\n\nليس لديك الآن بحثٌ في الشبكة.' }, { role: 'user', content: t.user }] }) });
  if (!r.ok) { console.error('groq', r.status, (await r.text()).slice(0, 200)); throw new Skip('groq ' + r.status); }
  let any = false;
  for await (const j of sse(r)) { const d = j.choices?.[0]?.delta?.content; if (d) { any = true; yield { d }; } }
  if (!any) throw new Skip('groq empty');
  yield { sources: [], web: false };
}

const PROVIDERS: [string, (k: string, t: typeof T) => AsyncGenerator<Chunk>][] =
  [['ANTHROPIC_API_KEY', claude], ['GEMINI_API_KEY', gemini], ['GROQ_API_KEY', groq]];
const ready = () => PROVIDERS.some(([k]) => !!Deno.env.get(k));

// يجرّب المزوّدين بالترتيب حتى يكتب أحدهم أوّل حرف، ثمّ يبقى معه
async function* answer(t: typeof T): AsyncGenerator<Chunk> {
  for (const [env, fn] of PROVIDERS) {
    const key = Deno.env.get(env); if (!key || (t.noClaude && fn === claude)) continue;
    const it = fn(key, t);
    let first: IteratorResult<Chunk>;
    try { first = await it.next(); } catch (e) { if (e instanceof Skip) { console.error(env, e.message); continue; } throw e; }
    if (first.done) continue;
    yield first.value; yield* it; return;
  }
  throw Object.assign(new Error('busy'), { code: t.noClaude ? 'budget' : 'busy' });
}
// ما صُرف على Claude هذا الشهر، والميزانية
async function budgetState() {
  const now = new Date(), m0 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const [rows, b] = await Promise.all([rest(`murtaqa_ask_log?day=gte.${m0}&usd=gt.0&select=usd`), rest(`murtaqa_private?k=eq.ask_budget_usd&select=v`)]);
  const spent = (rows || []).reduce((a: number, r: { usd: number }) => a + Number(r.usd || 0), 0);
  const budget = Number(b?.[0]?.v ?? 20);
  return { spent, budget, over: budget >= 0 && spent >= budget };
}

// المستخدم صاحب الرمز، أو null
async function whoIs(req: Request) {
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer\s+\S+/.test(auth)) return null;
  const u = await fetch(`${BASE}/auth/v1/user`, { headers: { apikey: KEY, Authorization: auth } });
  return u.ok ? await u.json() : null;
}
// استهلاك هذا الشهر والشهر الماضي، للمالك وحده
async function usageReport(req: Request) {
  const me = await whoIs(req); if (!me?.id) return json({ error: 'auth' }, 401);
  const own = await rest(`app_owner?uid=eq.${me.id}&select=uid`);
  if (!own?.length) return json({ error: 'member' }, 403);
  const now = new Date(), m0 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), p0 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const d = (x: Date) => x.toISOString().slice(0, 10);
  const rows: { day: string; uid: string; n: number; in_tok: number; out_tok: number; searches: number; usd: number }[] =
    await rest(`murtaqa_ask_log?day=gte.${d(p0)}&select=day,uid,n,in_tok,out_tok,searches,usd`) || [];
  const sum = (from: string, to: string) => {
    const rs = rows.filter(r => r.day >= from && r.day < to);
    return { req: rs.reduce((a, r) => a + (r.n || 0), 0), users: new Set(rs.map(r => r.uid)).size, in: rs.reduce((a, r) => a + Number(r.in_tok || 0), 0),
      out: rs.reduce((a, r) => a + Number(r.out_tok || 0), 0), s: rs.reduce((a, r) => a + (r.searches || 0), 0),
      usd: Math.round(rs.reduce((a, r) => a + Number(r.usd || 0), 0) * 100) / 100 };
  };
  const today = d(now);
  const cap = Number((await rest(`murtaqa_private?k=eq.ask_daily&select=v`))?.[0]?.v || 10);
  const bs = await budgetState();
  return json({ budget: bs.budget, month: sum(d(m0), '9999'), prev: sum(d(p0), d(m0)), today: sum(today, today + 'z'), cap,
    day: now.getUTCDate(), days: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate(),
    provider: Deno.env.get('ANTHROPIC_API_KEY') ? 'claude' : ready() ? 'free' : 'none' });
}
const record = (uid: string, day: string, u?: Use) => u && (u.in || u.out) ? rest('rpc/murtaqa_ask_add', { method: 'POST',
  body: JSON.stringify({ p_uid: uid, p_day: day, p_in: u.in, p_out: u.out, p_s: u.s, p_usd: Math.round(u.usd * 1e5) / 1e5 }) }).catch(e => console.error('usage', e)) : null;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // فحص الجاهزية: هل وُضع مفتاحٌ ما؟ (لا يكشف شيئًا غير ذلك)
  if (req.method === 'GET') {
    if (!new URL(req.url).searchParams.has('usage')) return json({ ready: ready() });
    try { return await usageReport(req); } catch (e) { console.error(e); return json({ error: 'server' }, 500); }
  }
  if (req.method !== 'POST') return json({ error: 'bad' }, 405);
  try {
    // من السائل؟ عضوٌ غير موقوف، أو المالك
    const me = await whoIs(req);
    if (!me?.id) return json({ error: 'auth' }, 401);
    const [acc, own] = await Promise.all([
      rest(`docs?path=eq.${encodeURIComponent('access/' + me.id)}&select=data`),
      rest(`app_owner?uid=eq.${me.id}&select=uid`)
    ]);
    const member = own?.length || acc?.some((x: { data?: { status?: string } }) => x.data?.status !== 'suspended');
    if (!member) return json({ error: 'member' }, 403);
    if (!ready()) return json({ error: 'no_key' }, 503);

    // الحدّ اليوميّ
    const day = new Date().toISOString().slice(0, 10);
    const cap = Number((await rest(`murtaqa_private?k=eq.ask_daily&select=v`))?.[0]?.v || 10);
    const used = (await rest(`murtaqa_ask_log?uid=eq.${me.id}&day=eq.${day}&select=n`))?.[0]?.n || 0;
    if (used >= cap) return json({ error: 'limit', left: 0 }, 429);

    const body = await req.json().catch(() => ({}));
    const mode = MODES.includes(body.mode) ? body.mode : 'ask';
    const web = body.web === true;
    const input: In = (body.input && typeof body.input === 'object') ? body.input : {};
    if (!okInput(mode, input)) return json({ error: 'bad' }, 400);
    const ps: P[] = mode === 'athar' ? [] : Array.isArray(body.passages) ? body.passages.slice(0, 12) : [];
    // دروس الشيخ: تُجلب مع تسجيل الطلب، فلا تزيد الانتظار إلّا قليلًا
    const spQ = SHEIKH_MODES.includes(mode) ? sheikhPassages(mode === 'ask' ? str(input.q, 400) : `${str(input.title, 200)} ${str(input.q, 200)}`) : Promise.resolve([] as SP[]);

    await rest('murtaqa_ask_log?on_conflict=uid,day', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ uid: me.id, day, n: used + 1 }) });
    const left = cap - used - 1;
    const [sp, bs] = await Promise.all([spQ, Deno.env.get('ANTHROPIC_API_KEY') ? budgetState().catch(() => null) : Promise.resolve(null)]);
    const it = answer({ system: systemFor(mode, web), user: userMsg(mode, input, ps, web, sp), web, mode, noClaude: !!bs?.over });

    // أوّل قطعة قبل الردّ، ليصل الخطأ (لا مزوّد متاح، اعتذار) ردًّا عاديًّا
    let first: IteratorResult<Chunk>;
    try { first = await it.next(); }
    catch (e) { const c = (e as { code?: string }).code; return json({ error: c === 'refusal' || c === 'budget' ? c : 'busy' }, c === 'refusal' ? 422 : 503); }

    if (body.stream !== true) {
      let text = '', sources: Chunk['sources'] = [], w = false, usage: Use | undefined;
      for (let c = first; !c.done; c = await it.next()) { if (c.value.d) text += c.value.d; if (c.value.sources) { sources = c.value.sources; w = !!c.value.web; usage = c.value.usage; } }
      await record(me.id, day, usage);
      if (!text.trim()) return json({ error: 'server' }, 502);
      return json({ text: text.trim(), sources, web: w, left });
    }
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(ctl) {
        const send = (o: unknown) => ctl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
        try {
          for (let c = first; !c.done; c = await it.next()) {
            if (c.value.d) send({ d: c.value.d });
            if (c.value.sources) { send({ done: true, sources: c.value.sources, web: !!c.value.web, left }); await record(me.id, day, c.value.usage); }
          }
        } catch (e) { console.error(e); send({ error: 'server' }); }
        ctl.close();
      }
    });
    return new Response(stream, { headers: { ...CORS, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' } });
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
