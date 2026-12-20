// يختبر murtaqa-ask بمحاكاة Supabase وGemini وGroq
// التشغيل: deno run -A tests/functions/ask_test.ts ./web-src/functions/murtaqa-ask/index.ts  (من جذر المستودع، والمسار يُعطى نسبةً إلى هذا الملفّ أو مطلقًا)
const scen = { gem429: false, gemWebFail: true, groqOk: true, sheikhDown: false, owner: false, budget: '', credit: false };
const rpc: Record<string, unknown>[] = []; const claudeReq: Record<string, unknown>[] = [];
const calls: string[] = []; const prompts: string[] = [];
// صفحة بحثٍ مصغَّرة على هيئة الصفحة الحقيقيّة: النتائج مضمَّنة في قطع __next_f
const SHEIKH_RES = { ok: true, data: { results: [
  { source_type: 'episode', title: 'طالب العلم وصعوبات الطريق 02 | سؤال الفتور', series_title: 'طالب العلم وصعوبات الطريق', timestamp_display: '2:53', text: 'سأذكر نوعين من أنواع الفتور: الفتور الكلي الشمولي، والفتور الجزئي، وهذا فتور شمولي كلي يقع لكثير من السالكين.' },
  { source_type: 'book', title: 'معالم في طريق الطلب', series_title: '', page_number: 40, text: 'ومن أعظم أسباب تجاوز الفتور أن يعرف السالك غايته، وأن يصحب من يعينه على الطريق ويذكّره إذا نسي.' },
  { source_type: 'episode', title: 'قصير', text: 'نصٌّ قصير' }] } };
const sheikhHtml = `<html><script>self.__next_f.push([1,${JSON.stringify('7a:' + JSON.stringify(SHEIKH_RES) + '\n')}])</script></html>`;
const sseRes = (lines: unknown[]) => new Response(lines.map(l => `data: ${typeof l === 'string' ? l : JSON.stringify(l)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
globalThis.fetch = (async (u: string | URL, init?: RequestInit) => {
  const url = String(u); calls.push(url.replace(/key=[^&]+/, 'key=K') + (init?.body ? ' ' + String(init.body).slice(0, 0) : ''));
  if (url.startsWith('https://ahmadalsayed.net/search?q=')) return scen.sheikhDown ? new Response('x', { status: 500 }) : new Response(sheikhHtml);
  if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'u1' }));
  if (url.includes('/rest/v1/docs')) return new Response(JSON.stringify([{ data: { role: 'mentor' } }]));
  if (url.includes('/rest/v1/app_owner')) return new Response(scen.owner ? '[{"uid":"u1"}]' : '[]');
  if (url.includes('/rest/v1/rpc/murtaqa_ask_add')) { rpc.push(JSON.parse(String(init!.body))); return new Response(''); }
  if (url.includes('murtaqa_ask_log?day=gte.')) { const t = new Date().toISOString().slice(0, 10);
    return new Response(JSON.stringify([{ day: t, uid: 'u1', n: 3, in_tok: 36000, out_tok: 12000, searches: 2, usd: '0.21' }, { day: t, uid: 'u2', n: 1, in_tok: 12000, out_tok: 4000, searches: 0, usd: '0.064' },
      { day: '2000-01-01', uid: 'u3', n: 9, usd: '9' }])); }
  if (url.startsWith('https://api.anthropic.com/v1/messages')) { const b = JSON.parse(String(init!.body)); claudeReq.push(b);
    if (scen.credit) return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }), { status: 400, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ id: 'm1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-5', stop_reason: 'end_turn', stop_sequence: null,
      content: [{ type: 'text', text: 'جوابٌ من Claude' }],
      usage: { input_tokens: 12000, output_tokens: 4000, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, server_tool_use: { web_search_requests: b.tools ? 2 : 0 } } }),
      { headers: { 'content-type': 'application/json' } }); }
  if (url.includes('murtaqa_private?k=eq.ask_budget_usd')) return new Response(scen.budget ? JSON.stringify([{ v: scen.budget }]) : '[]');
  if (url.includes('murtaqa_private')) return new Response('[]');
  if (url.includes('murtaqa_ask_log')) return new Response(init?.method === 'POST' ? '' : '[]');
  if (url.includes('/v1beta/models?')) return new Response(JSON.stringify({ models: [
    { name: 'models/gemini-2.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash-image', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] }] }));
  if (url.includes(':streamGenerateContent')) {
    const b = JSON.parse(String(init!.body)); prompts.push(JSON.stringify(b.contents));
    if (scen.gem429) return new Response('{"error":"quota"}', { status: 429 });
    if (b.tools && scen.gemWebFail) return new Response('{"error":"no grounding on free"}', { status: 400 });
    return sseRes([{ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: '## الجواب\n' }] } }] },
      { candidates: [{ content: { parts: [{ text: 'نصٌّ ' }] } }] },
      { candidates: [{ content: { parts: [{ text: 'تامّ.' }] }, groundingMetadata: b.tools ? { groundingChunks: [{ web: { uri: 'https://x.org/a', title: 'تفسير' } }, { web: { uri: 'http://bad' } }] } : undefined }] }]);
  }
  if (url.includes('api.groq.com')) return scen.groqOk ? sseRes([{ choices: [{ delta: { content: 'من ' } }] }, { choices: [{ delta: { content: 'الاحتياط' } }] }, '[DONE]']) : new Response('x', { status: 429 });
  return new Response('?', { status: 404 });
}) as typeof fetch;
let handler: (r: Request) => Promise<Response>;
(Deno as unknown as { serve: unknown }).serve = (h: typeof handler) => { handler = h; };
Deno.env.set('SUPABASE_URL', 'https://p.supabase.co'); Deno.env.set('SUPABASE_SECRET_KEYS', '{"default":"sb_secret_x"}');
await import(Deno.args[0]);
const post = (b: unknown) => handler(new Request('https://f/', { method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json' }, body: JSON.stringify(b) }));
const ok = (c: boolean, m: string) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) Deno.exitCode = 1; };
ok((await (await handler(new Request('https://f/'))).json()).ready === false, 'not ready without keys');
ok((await post({ mode: 'ask', input: { q: 'سؤال طويل' } })).status === 503, 'no key → 503');
Deno.env.set('GEMINI_API_KEY', 'g'); Deno.env.set('GROQ_API_KEY', 'q');
ok((await (await handler(new Request('https://f/'))).json()).ready === true, 'ready with free keys');
let j = await (await post({ mode: 'ask', input: { q: 'كيف أعالج الفتور؟' } })).json();
ok(j.text === '## الجواب\nنصٌّ تامّ.' && j.web === false, 'gemini json answer, thoughts dropped: ' + JSON.stringify(j));
ok(calls.some(c => c.includes('gemini-3.8-flash:stream')) && !calls.some(c => c.includes('flash-image')), 'picks newest flash');
{ const last = prompts.at(-1) || '';
  ok(calls.some(c => c.startsWith('https://ahmadalsayed.net/search?q=' + encodeURIComponent('الفتور'))), 'sheikh search with key words only');
  ok(last.includes('دروس الشيخ أحمد السيد') && last.includes('محاضرة «طالب العلم وصعوبات الطريق 02 | سؤال الفتور»') && last.includes('الدقيقة 2:53') && last.includes('كتاب «معالم في طريق الطلب»') && last.includes('ص 40') && !last.includes('نصٌّ قصير'), 'sheikh passages in the prompt with title, minute and page');
  ok(!/ahmadalsayed|https?:\/\//.test(last.replace(/https:\/\/tafsir\.app[^\s"]*/g, '')), 'no site name or link in the prompt'); }
scen.sheikhDown = true; prompts.length = 0;
j = await (await post({ mode: 'wa', input: { title: 'الصبر على الطاعة' } })).json();
ok(j.text && !(prompts.at(-1) || '').includes('دروس الشيخ'), 'sheikh site down → answers without it');
scen.sheikhDown = false; prompts.length = 0;
await post({ mode: 'verify', input: { q: 'حديث ما للتحقق' } });
ok(!(prompts.at(-1) || '').includes('دروس الشيخ'), 'no sheikh passages for verify');
calls.length = 0;
let r = await post({ mode: 'ask', web: true, stream: true, input: { q: 'كيف أعالج الفتور؟' } });
let t = await r.text();
ok(r.headers.get('content-type')!.startsWith('text/event-stream') && t.includes('"d":"نصٌّ "') && t.includes('"done":true') && t.includes('"web":false'), 'stream; web refused on free → answers without web');
scen.gemWebFail = false; calls.length = 0;
t = await (await post({ mode: 'verify', web: true, stream: true, input: { q: 'حديث ما للتحقق' } })).text();
ok(t.includes('"web":true') && t.includes('https://x.org/a') && !t.includes('http://bad'), 'grounded sources, https only');
scen.gem429 = true; calls.length = 0;
j = await (await post({ mode: 'ask', input: { q: 'سؤال آخر هنا' } })).json();
ok(j.text === 'من الاحتياط' && calls.some(c => c.includes('flash-lite')) && calls.some(c => c.includes('groq')), 'gemini quota → lite → groq');
scen.groqOk = false;
r = await post({ mode: 'ask', input: { q: 'سؤال ثالث هنا' } });
ok(r.status === 503 && (await r.json()).error === 'busy', 'all exhausted → busy');
// Claude: النموذج الأخفّ، وتسجيل الاستهلاك
Deno.env.set('ANTHROPIC_API_KEY', 'a'); scen.groqOk = true; scen.gem429 = false;
j = await (await post({ mode: 'ask', input: { q: 'كيف أعالج الفتور؟' } })).json();
ok(j.text === 'جوابٌ من Claude' && claudeReq.at(-1)?.model === 'claude-sonnet-5-5', 'claude answers on sonnet 5.5');
ok(rpc.length === 1 && rpc[0].p_in === 12000 && rpc[0].p_out === 4000 && Math.abs(Number(rpc[0].p_usd) - 0.064) < 1e-6, 'usage recorded: ' + JSON.stringify(rpc[0]));
t = await (await post({ mode: 'ask', web: true, stream: true, input: { q: 'سؤال مع البحث' } })).text();
ok(t.includes('"done":true') && rpc.length === 2 && rpc[1].p_s === 2 && Math.abs(Number(rpc[1].p_usd) - 0.084) < 1e-6, 'stream usage with searches: ' + JSON.stringify(rpc[1]));
const get = () => handler(new Request('https://f/?usage=1', { headers: { authorization: 'Bearer t' } }));
ok((await get()).status === 403, 'usage hidden from non-owner');
scen.owner = true;
const u = await (await get()).json();
ok(u.month.req === 4 && u.month.users === 2 && u.month.usd === 0.27 && u.today.req === 4 && u.cap === 10 && u.provider === 'claude', 'owner sees month usage: ' + JSON.stringify(u.month));
ok((await handler(new Request('https://f/?usage=1'))).status === 401, 'usage needs sign-in');
ok(u.budget === 20, 'usage report carries the monthly budget');
// الميزانية: إذا بلغها صرفُ الشهر لم يُستعمل Claude، وأجاب المجّاني
scen.budget = '5'; let n0 = claudeReq.length;
j = await (await post({ mode: 'ask', input: { q: 'سؤال بعد الميزانية' } })).json();
ok(j.text === '## الجواب\nنصٌّ تامّ.' && claudeReq.length === n0, 'over budget → free provider, claude not called');
Deno.env.delete('GEMINI_API_KEY'); Deno.env.delete('GROQ_API_KEY');
r = await post({ mode: 'ask', input: { q: 'سؤال بعد الميزانية' } });
ok(r.status === 503 && (await r.json()).error === 'budget', 'over budget, no free key → budget error');
Deno.env.set('GEMINI_API_KEY', 'g'); scen.budget = '';
// نفاد الرصيد عند المزوّد → المجّاني
scen.credit = true; n0 = claudeReq.length;
j = await (await post({ mode: 'ask', input: { q: 'سؤال والرصيد نافد' } })).json();
ok(j.text === '## الجواب\nنصٌّ تامّ.' && claudeReq.length > n0, 'credit exhausted → falls back to free');
