// نصوص أهل العلم في الموضوع، بمصادرها، بلا نموذج ذكاء ولا مفتاح ولا كلفة:
//  - مكتبة دلائل العامّة (خادم MCP للقراءة، بلا مصادقة): كتب التزكية والأدب، وفقه المالكيّة، والتفسير، وكتب السنّة.
//  - دروس الشيخ أحمد السيد (صفحة البحث العامّة؛ وملفّ robots.txt عنده يمنع /api/ وحده).
//  - مكتبة تراث من مشاريع نقاية (api.turath.io، بلا مفتاح): كتب الأخلاق والتربية، وفقه المالكيّة.
//  - موسوعة الأحاديث (HadeethEnc، واجهة مفتوحة): الحديث ودرجته وشرحه.
export type It = { text: string; src: string; by?: string; at?: string; tag?: string; more?: string; head?: string; page?: [number, number] };
export type Sec = { k: string; t: string; note?: string; items: It[] };
type R = Record<string, any>;

const UA = 'MurtaqaAssistant/1.0';
const memo = new Map<string, { t: number; v: any }>();
async function once<V>(k: string, f: () => Promise<V>): Promise<V> {
  const m = memo.get(k); if (m && Date.now() - m.t < 6 * 3600e3) return m.v;
  const v = await f(); if (v) { if (memo.size > 400) memo.clear(); memo.set(k, { t: Date.now(), v }); } return v;
}
const dalail = (name: string, args: R, ms = 11000): Promise<R | null> => once(name + JSON.stringify(args), async () => {
  try {
    const r = await fetch('https://mcp.dalail.ai/mcp', { method: 'POST', signal: AbortSignal.timeout(ms),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'User-Agent': UA },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
    if (!r.ok) return null;
    const t = await r.text(), ln = t.split('\n').filter(l => l.startsWith('data:')).pop();
    return JSON.parse(ln ? ln.slice(5) : t)?.result?.structuredContent || null;
  } catch { return null; }
});
const get = (u: string, ms = 7000): Promise<any> => once(u, async () => { try { const r = await fetch(u, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': UA } }); return r.ok ? await r.json() : null; } catch { return null; } });

/* ---------- الكلمات ---------- */
const flat = (c: string) => /[\u064B-\u0655\u0670\u0640\u06D6-\u06ED]/.test(c) ? '' : /[أإآٱ]/.test(c) ? 'ا' : c === 'ى' ? 'ي' : c === 'ة' ? 'ه' : c;
export const bare = (s: string) => [...String(s || '').replace(/<\/?mark>/g, '')].map(flat).join('');
const STOP = new Set(('كيف ما ماذا هل من في على عن إلى الى مع أن إن ان لا لم لن هو هي هم أنا انا نحن التي الذي الذين هذا هذه ذلك تلك عند بين أو او ثم قد كل أي اي لماذا متى أين اين يا إذا اذا بعض غير ذا أعالج اعالج أتعامل اتعامل نعالج يمكن أريد اريد أفعل افعل نفعل الفوج فوج الرواحل الراحلة المتربي المتربين المربي حصة الحصة '
  + 'الشباب الشاب الطلاب الطالب الناس الإنسان اليوم الواقع طريقة طرق أسباب علاج أهمية أهم معنى مفهوم تعريف حكم فضل كلمة مادة موضوع درس وسائل خطوات نصائح المراهقين المراهق أثر آثار ينبغي يجوز نجعل نغرس أغرس أربي نربي أساعد أحبب أشجع أقنع حول تجاه لدى خلال وكيف وما وهل المسلم المؤمن عندهم لديهم أمام بعد قبل حتى').split(' ').map(bare));
export function keys(q: string) {
  const l = String(q).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[^\u0621-\u064A\s]/g, ' ').split(/\s+/)
    .map(w => /^و/.test(w) && w.length > 5 && !/^(والد|وسائل|وسواس|وسوس|واجب|واقع)/.test(w) ? w.slice(1) : w)
    .filter(w => (w.length > 2 || ['بر', 'حب', 'حق', 'غض', 'حج', 'سب', 'ظن'].includes(w)) && !STOP.has(bare(w)));
  return [...new Set(l)].slice(0, 4);
}
// هنا تبقى التاء المربوطة، فلا يختلط «الصدق» بـ«الصدقة»
const bareT = (s: string) => [...String(s || '').replace(/<\/?mark>/g, '')].map(c => c === 'ة' ? c : flat(c)).join('');
const core = (w: string) => { const b = bareT(w).replace(/^(ال|لل)(?=.{2})/, ''); return b.length > 3 && /[هة]$/.test(b) ? b.slice(0, -1) + '[هةت]' : b; };
const pat = (w: string) => `(?<![ء-ي])[وفبلك]?(?:ال|لل)?${core(w)}(?:ه|ها|هم|ك|كم|ي|نا|ا)?(?![ء-ي])`;
const count = (t: string, w: string) => (bareT(t).match(new RegExp(pat(w), 'g')) || []).length;
const has = (t: string, ks: string[]) => ks.filter(k => count(t, k)).length;
// كلمتان من السؤال متقاربتان في النصّ، لا متفرّقتان فيه
const close = (t: string, ks: string[]) => { const b = bareT(t); return ks.some((a, i) => ks.some((c, j) => i !== j && new RegExp(`${pat(a)}[^]{0,45}?${pat(c)}`).test(b))); };

/* ---------- تنسيق النصّ ---------- */
const clean = (s: unknown) => String(s || '').replace(/<\/?mark>/g, '').replace(/\(?\u00AC[٠-٩0-9]+\)?/g, '').replace(/\(\(+|\)\)+/g, '').replace(/\[\*\]|[*#]{2,}/g, '').replace(/\u8204/g, '').replace(/\s+/g, ' ').trim();
const cut = (t: string, n: number) => t.length > n ? t.slice(0, t.lastIndexOf(' ', n)) + '…' : t;
const tidy = (s: unknown, n = 900) => cut(clean(s), n);
// ما بعد الفاصل حواشي المحقّق، لا كلام المؤلّف
const notes = (t: string) => t.split(/\n?_{5,}/)[0];
const inNote = (x: R) => { const s = String(x.snippet), i = s.search(/_{5,}/); return x.location === 'footnote' || (i >= 0 && s.indexOf('<mark>') > i); };
// يبدأ المقتطف قبل موضع المطابقة بقليل
const centre = (s0: string, n: number) => { const s = inNote({ snippet: s0 }) ? s0.replace(/^[^]*?_{5,}/, '') : notes(s0), i = s.indexOf('<mark>'); if (i < 160) return tidy(s, n); const a = s.indexOf(' ', i - 110); return '…' + tidy(s.slice(a), n); };
const AR = (n: unknown) => String(n ?? '').replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
const vol = (x: R) => [/^\d+$/.test(x.part || '') ? `ج ${AR(x.part)}` : '', x.page ? `ص ${AR(x.page)}` : ''].filter(Boolean).join('، ');
const name = (b: string) => String(b || '').replace(/\s*-\s*(ط|ت|بأحكام|إحياء)\s.*$/, '').replace(/\s*=.*$/, '').replace(/\s+(ت|ط)\s+\S+$/, '');
const it = (x: R, text: string): It => ({ text, src: name(x.book), by: x.author, at: vol(x), page: [x.bookId, x.pageId] });
const pagesOf = async (b: number, p: number, n: number): Promise<R[]> => (((await dalail('get_pages', { book_id: b, page_id: p, count: n }))?.pages || []) as R[]).map(x => x?.page && typeof x.page === 'object' ? x.page : x).filter(x => x?.text);
// موضع أوّل كلمات النصّ في الصفحة، مع اختلاف الشكل والرسم
export function find(t: string, want: string): [number, number] | null {
  let b = ''; const at: number[] = [];
  for (let i = 0; i < t.length; i++) { const c = flat(t[i]); if (!c || (/[^ء-ي]/.test(c) && (!b || b.endsWith(' ')))) continue; b += /[ء-ي]/.test(c) ? c : ' '; at.push(i); }
  const w = bare(want).replace(/[^ء-ي]+/g, ' ').trim(), i = w ? b.indexOf(w) : -1; if (i < 0) return null;
  let e = at[i + w.length - 1] + 1; while (e < t.length && !flat(t[e])) e++; return [at[i], e];
}

/* ---------- كتب الأدب والتزكية والتربية (المالكيّة أوّلًا) ---------- */
const MLK_B = new Set([22367, 11406, 558]);
const TAZ = [22367, 11406, 558, 2348, 98087, 199, 765, 151180, 12028, 949, 9472, 98093, 18128, 252, 1151, 21582, 212, 229];
export async function books(ks: string[], n = 4): Promise<It[]> {
  if (!ks.length) return [];
  const qs = [...new Set([ks.join(' '), ...(ks.length > 1 ? ks.slice(0, 3).filter(k => k.length > 2) : [])])];
  const got = await Promise.all(qs.map(q => dalail('search_titles', { query: q, book_ids: TAZ, limit: 25 })));
  const pool = new Map<string, { x: R; s: number }>();
  got.forEach((r, i) => { const L = (Object.values(r || {}).find(v => Array.isArray(v) && (v as R[])[0]?.titleId) || []) as R[];
    for (const x of L) { const title = x.snippet || x.title || '', m = has(title, ks); if (!m) continue;
      const s = m * 10 + (MLK_B.has(x.bookId) ? 3 : 0) + (x.bookId === 2348 ? 2 : 0) - bare(title).split(/\s+/).length * 0.4 - (/كذب|تفسير لفظ|طبعت/.test(title) ? 1 : 0) - i * 0.5, k = `${x.bookId}:${x.pageId}`;
      if (!pool.has(k) || pool.get(k)!.s < s) pool.set(k, { x, s }); } });
  const best = [...pool.values()].sort((a, b) => b.s - a.s), top = best[0]?.s || 0, seen = new Set<number>(), pick: R[] = [];
  // ما دون أحسن المطابقات بكلمة لا يُعرض إلا إن قلّت النتائج
  for (const { x, s } of best) if (pick.length < n && !seen.has(x.bookId) && (s > top - 9 || pick.length < 2)) { seen.add(x.bookId); pick.push(x); }
  const out = await Promise.all(pick.map(async x => { const pg = await pagesOf(x.bookId, x.pageId, 2); if (!pg.length) return null;
    const title = clean(x.snippet || x.title).replace(/^[٠-٩0-9]+\s*[-ـ–.]\s*/, ''); let t = pg.map(p => notes(p.text)).join(' '); const f = find(t, title); if (f) t = t.slice(f[1]);
    return { ...it({ ...x, ...pg[0], bookId: x.bookId, pageId: x.pageId }, tidy(t.replace(/^[\s\])*:.،ً-ْ]+/, ''), 900)), head: title }; }));
  const res = out.filter((x): x is It & { head: string } => !!x && x.text.length > 60);
  if (res.length >= 2) return res;
  const h = ((await dalail('search_text', { query: ks.slice(0, 2).join(' '), book_ids: TAZ, mode: 'words', limit: 25 }))?.hits || []) as R[], used = new Set(res.map(r => r.page![0]));
  const more = h.filter(x => x.pageId > 60 && !inNote(x) && has(x.snippet, ks.slice(0, 2)) === Math.min(2, ks.length) && !used.has(x.bookId)).sort((a, b) => count(b.snippet, ks[0]) - count(a.snippet, ks[0]));
  for (const x of more) if (res.length < 3 && !used.has(x.bookId)) { used.add(x.bookId); res.push(it(x, centre(x.snippet, 800)) as any); }
  return res;
}
const FIQH = /(?<![ء-ي])(?:و|ب|ل)?(?:ال)?(?:صلا[ةه]|صوم|صيام|زكا[ةه]|وضوء|غسل|تيمم|طهار[ةه]|مسافر|اذان|فوا[ئي]ت|فا[ئي]ت[ةه]|سهو|مسبوق|حيض|اعتكاف|فطر|حج|عمر[ةه]|يجوز|تجوز|يحرم|حرام|حلال|حكم|واجب|نجاس[ةه]|قنوت|وتر|جناز[ةه]|جنائز|نكاح|طلاق|بيع|ربا|يمين|نذر|كفار[ةه]|اضحي[ةه]|عقيق[ةه])(?![ء-ي])/;
export async function maliki(ks: string[], n = 3): Promise<It[]> {
  const two = ks.slice(0, 2), qs = [...new Set([ks.join(' '), two.join(' ')])];
  const got = (await Promise.all(qs.map(q => dalail('study_fiqh', { query: q, school: 'maliki', limit: 6 })))).flatMap(r => (r?.sources || []) as R[]);
  const seen = new Set<string>(), bk = new Set<number>();
  return got.filter(x => !inNote(x) && has(x.snippet, ks) >= Math.min(2, ks.length) && !seen.has(x.ref) && seen.add(x.ref))
    .sort((a, b) => has(b.snippet, ks) + +b.exact - has(a.snippet, ks) - +a.exact).filter(x => !bk.has(x.bookId) && bk.add(x.bookId)).slice(0, n).map(x => it(x, centre(x.snippet, 900)));
}

/* ---------- الحديث ---------- */
const enc = async (p: string): Promise<R[]> => { const l = await get(`https://hadeethenc.com/api/v1/hadeeths/search/?phrase=${encodeURIComponent(p)}&language=ar`); return Array.isArray(l) ? l : []; };
export async function hadeeth(ok: (t: string, title: string) => number, phrases: string[], n: number): Promise<It[]> {
  const seen = new Set<string>(), l = (await Promise.all(phrases.map(enc))).flat().filter(x => !seen.has(x.id) && seen.add(x.id)).map(x => ({ x, s: ok(x.hadith_text || '', x.title || '') })).filter(o => o.s > 0).sort((a, b) => b.s - a.s);
  const full = await Promise.all(l.slice(0, n + 1).map(o => get(`https://hadeethenc.com/api/v1/hadeeths/one/?id=${o.x.id}&language=ar`)));
  return full.filter(d => d?.hadeeth && /صحيح|حسن/.test(d.grade || '')).slice(0, n).map(d => ({ text: tidy(d.hadeeth, 700), src: /إماما المحدثين/.test(d.attribution) ? 'رواه البخاري ومسلم' : tidy(d.attribution, 110), tag: tidy(d.grade, 60), more: tidy(d.explanation, 1400) }));
}
export async function verify(q: string): Promise<Sec[]> {
  const t = q.replace(/[«»"“”()]/g, ' ').replace(/^.*?(قال رسول الله|قال النبي)[^:：]*[:：]/, '').replace(/\s+/g, ' ').trim().slice(0, 220);
  const w = [...new Set(bare(t).split(/[^ء-ي]+/).filter(k => k.length > 2))];
  const near = (s: string) => { const b = bare(s); return w.filter(k => b.includes(k.replace(/^[وف](?=.{3})/, ''))).length / Math.max(1, w.length); };
  const [st, cr, he, ph] = await Promise.all([dalail('study_hadith', { text: t, limit: 6 }), dalail('hadith_criticism', { text: t, limit: 5 }),
    hadeeth((x, ti) => near(x + ' ' + ti) >= 0.8 ? near(x) + (bare(x).replace(/[^ء-ي ]/g, '').includes(bare(t)) ? 1 : 0) : 0, [t.split(' ').slice(0, 7).join(' ')], 1), dalail('search_text', { query: t.split(' ').slice(0, 8).join(' '), mode: 'phrase', limit: 25 })]);
  const seen = new Set(), lit = (x: R) => !!(x.verifiedWording || x.exact || x.match === 'phrase');
  const sun = [...((st?.witnesses || []) as R[]), ...((st?.otherPlacements || []) as R[])].filter(x => (lit(x) || near(x.snippet) >= 0.8) && !seen.has(x.bookId) && seen.add(x.bookId)).slice(0, 4)
    .map(x => ({ ...it(x, centre(x.snippet, 600)), at: [vol(x), x.number ? `رقم ${AR(x.number)}` : ''].filter(Boolean).join('، '), tag: inNote(x) ? 'من حاشية المحقّق' : lit(x) ? 'بلفظه' : 'بلفظ قريب' }));
  const tk = [...((cr?.takhrijLeads || []) as R[]), ...(he.length ? [] : (cr?.ilalLeads || []) as R[])].filter(x => x.exact || near(x.snippet) >= 0.9), sure = tk.some(x => x.exact) ? tk.filter(x => x.exact) : tk;
  // ما اشتهر على الألسنة: كتب بيان حاله أوّلًا
  const told = /لم يصح|ليس بحديث|لا يصح|الضعيفة|الموضوع|المقاصد الحسنة|كشف الخفاء|اشتهر|تخريج|الدرر المنتثرة|الأسرار المرفوعة/, bk = new Set(sure.map(x => x.bookId)), ex = he.length || sun.some(x => x.tag === 'بلفظه') ? [] :
    ((ph?.hits || []) as R[]).filter(x => told.test(x.book + ' ' + x.category) && !bk.has(x.bookId) && bk.add(x.bookId)).slice(0, 3);
  const out: Sec[] = [], tkr = [...sure, ...ex].slice(0, 4).map(x => ({ ...it(x, centre(x.snippet, 800)), tag: inNote(x) ? 'من حاشية المحقّق' : undefined }));
  if (he.length) out.push({ k: 'enc', t: 'درجته وشرحه', items: he });
  if (sun.length) out.push({ k: 'sunna', t: 'مواضعه في كتب السنّة', note: 'وجود النصّ في كتاب لا يعني صحّته، إلّا ما أسنده البخاري ومسلم في صحيحيهما.', items: sun });
  if (tkr.length) out.push({ k: 'takhrij', t: 'كلام أهل العلم في تخريجه', note: 'الحكم منقول من كلامهم كما هو؛ اقرأه كاملًا قبل أن تعتمده.', items: tkr });
  return out;
}

/* ---------- التفسير ---------- */
const MLK = ['القرطبي', 'ابن عطية', 'ابن جزي', 'ابن عاشور', 'الثعالبي', 'ابن العربي'];
export async function tafsir(s: number, a: number): Promise<Sec[]> {
  const r = await dalail('study_ayah', { surah: s, ayah: a, limit: 12 });
  const rank = (x: R) => { const i = MLK.findIndex(m => bare(x.author).includes(bare(m))); return i < 0 ? (/كثير/.test(x.author) ? 7 : /البغوي/.test(x.author) ? 8 : 9) : i; };
  const open = String(r?.ayah?.textImlaei || '').split(/\s+/).slice(0, 3).join(' ');
  const loci = ((r?.loci || []) as R[]).filter(x => x.textMatched).sort((x, y) => rank(x) - rank(y)).slice(0, 5);
  const items = (await Promise.all(loci.map(async x => { const pg = await pagesOf(x.bookId, x.pageId, 2), t = pg.map(p => notes(p.text)).join(' '), f = find(t, open);
    return { ...it(x, tidy(f ? t.slice(f[0]) : x.snippet, 1800)), tag: rank(x) < 6 ? 'مالكيّ' : undefined }; }))).filter(x => x.text.length > 80);
  return items.length ? [{ k: 'tafsir', t: 'من كتب التفسير', items }] : [];
}
export async function page(b: number, p: number) {
  const x = (await pagesOf(b, p, 2)); if (!x[0]) return await turathPage(b, p);
  return { text: String(x[0].text).replace(/\r/g, '\n').replace(/_{5,}/g, '\n(حاشية التحقيق)\n').replace(/\n{3,}/g, '\n\n').slice(0, 9000), src: name(x[0].book), by: x[0].author || '', at: vol(x[0]), next: x[1]?.pageId || null };
}

/* ---------- مكتبة تراث (نقاية): أرقام الكتب والصفحات فيها هي أرقام دلائل نفسها ---------- */
const plain = (s: unknown) => String(s || '').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/⦗[^⦘]*⦘/g, '');
const meta = (x: R): R => { try { return typeof x.meta === 'string' ? JSON.parse(x.meta) : x.meta || {}; } catch { return {}; } };
const TU = 'https://api.turath.io/';
const GOOD = new Set([22798, 38218, 31348, 96265, 17083, 749, 3528]);   // كتب جامعة في الأخلاق والتربية
export async function turath(ks: string[], cat: number, n = 3, titled = false): Promise<It[]> {
  if (!ks.length) return [];
  const d = await get(`${TU}search?q=${encodeURIComponent(ks.join(' '))}&cat_id=${cat}&ver=3`), need = Math.min(2, ks.length), used = new Set<string>(), out: It[] = [];
  const L = ((d?.data || []) as R[]).map((x, i) => { const m = meta(x), head = clean(plain((m.headings || []).at(-1) || '')).replace(/^[\[٠-٩0-9]+\s*[-ـ–.]?\s*|[\]:]+$/g, ''), t = plain(notes(String(x.text || '')));
    return { x, m, head, t, s: has(head, ks) * 6 + Math.min(4, count(t, ks[0])) + (GOOD.has(x.book_id) ? 4 : 0) - i * 0.2 }; })
    .filter(o => o.m.book_name && o.x.cat_id === cat && has(o.head + ' ' + o.t, ks) >= need && (!titled || has(o.head, ks) >= need) && (need < 2 || close(o.head + ' . ' + o.t, ks)));
  for (const { x, m, head, t } of L.sort((a, b) => b.s - a.s)) {
    const src = name(m.book_name), f = head ? find(t, head) : null; let body = f ? t.slice(f[1]) : t;
    if (!f) { const i = body.search(new RegExp(pat(ks[0]))); if (i > 300) body = '…' + body.slice(body.indexOf(' ', i - 110)); }
    const text = tidy(body.replace(/^[\s\])*:.،]+/, ''), 900); if (text.length < 80 || used.has(bare(src))) continue;
    used.add(bare(src)); out.push({ text, src, by: m.author_name, at: vol({ part: m.vol, page: m.page }), head: has(head, ks) ? head : undefined, page: [x.book_id, m.page_id] });
    if (out.length >= n) break;
  }
  return out;
}
async function turathPage(b: number, p: number) {
  const d = await get(`${TU}page?book_id=${b}&pg=${p}&ver=3`), m = d ? meta(d) : {}; if (!d?.text || !m.book_name) return null;
  return { text: plain(d.text).replace(/\r/g, '\n').replace(/_{5,}/g, '\n(حاشية التحقيق)\n').replace(/\n{3,}/g, '\n\n').slice(0, 9000), src: name(m.book_name), by: m.author_name || '', at: vol({ part: m.vol, page: m.page }), next: p + 1 };
}

/* ---------- دروس الشيخ أحمد السيد: النتائج مضمَّنة في صفحة البحث نفسها ---------- */
export function parseSheikh(html: string): R[] {
  let s = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) { try { s += JSON.parse(m[1]); } catch { /* قطعة أخرى */ } }
  const at = s.indexOf('{"ok":true,"data":{"results":'); if (at < 0) return [];
  let d = 0, q = false, e = false;
  for (let i = at; i < s.length; i++) { const c = s[i];
    if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; continue; }
    if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && !--d) { try { return JSON.parse(s.slice(at, i + 1)).data.results || []; } catch { return []; } } }
  return [];
}
export async function sheikh(ks: string[], n = 4, min = 2): Promise<It[]> {
  if (!ks.length) return [];
  const res: R[] = await once<R[] | null>('sh' + ks.join(' '), async () => { try {
    const r = await fetch(`https://ahmadalsayed.net/search?q=${encodeURIComponent(ks.join(' '))}`, { signal: AbortSignal.timeout(7000), headers: { accept: 'text/html', 'User-Agent': UA } });
    return r.ok ? parseSheikh(await r.text()) : null; } catch { return null; } }) || [];
  const need = Math.min(min, ks.length), per: Record<string, number> = {}, out: It[] = [];
  const L = res.map(x => ({ x, title: clean(x.title || x.episode_title), text: clean(x.text) })).filter(o => o.title)
    .map(o => ({ ...o, m: has(o.text, ks), t: has(o.title, ks), c: ks.reduce((a, k) => a + Math.min(4, count(o.text, k)), 0) }));
  for (const o of L.filter(o => o.m >= need && o.text.length > 60 && (need < 2 || close(o.text, ks))).sort((a, b) => b.t * 4 + b.m * 2 + b.c - a.t * 4 - a.m * 2 - a.c)) {
    if (out.length >= n || (per[o.title] = (per[o.title] || 0) + 1) > 2) continue;
    const k = o.x.source_type === 'book' ? 'كتاب' : o.x.source_type === 'article' ? 'مقال' : 'محاضرة';
    out.push({ text: cut(o.text, 900), src: `${k} «${cut(o.title, 110)}»`, at: k === 'محاضرة' ? (o.x.timestamp_display ? `الدقيقة ${AR(o.x.timestamp_display)}` : '') : o.x.page_number ? `ص ${AR(o.x.page_number)}` : '' });
  }
  return out;
}

export async function topic(q: string): Promise<Sec[]> {
  const ks = keys(q), two = ks.slice(0, 2), fq = FIQH.test(bare(q)), hukm = fq && /حكم|يجوز|تجوز|حرام|حلال|واجب|خلف|قضاء/.test(bare(q)), none = Promise.resolve([] as It[]);
  const [sh, tz, ml, hd, tr, tf] = await Promise.all([sheikh(ks, 4, fq ? 3 : 2), hukm ? none : books(ks), fq ? maliki(ks) : none,
    ks.length ? hadeeth((t, ti) => has(t + ' ' + ti, two) === two.length && (two.length < 2 || close(t + ' ' + ti, two)) ? 1 + has(ti, two) * 2 : 0, [two.map(k => k.length > 3 ? k.replace(/^ال/, '') : k).join(' '), two.join(' ')], 3) : none, hukm ? none : turath(ks, 23, 6, fq), fq ? turath(ks, 15, 5, true) : none]);
  // لا يتكرّر كتابٌ بين المكتبتين
  const more = (a: It[], b: It[], n: number) => { const u = new Set(a.map(x => bare(x.src))); return b.filter(x => !u.has(bare(x.src))).slice(0, n); };
  return ([{ k: 'fiqh', t: 'من كتب المالكيّة', note: 'نصوص في المسألة، لا فتوى. ولنازلة بعينها اسأل أهل العلم في بلدك.', items: [...tf.slice(0, 3), ...more(tf.slice(0, 3), ml, 2)] }, { k: 'books', t: 'من كتب أهل العلم', items: tz },
    { k: 'turath', t: 'من كتب الأخلاق والتربية', note: 'قد يرد فيها حديثٌ ضعيف؛ فتحقّق منه في «تحقّق من حديث» قبل أن تذكره.', items: more(tz, tr, 3) },
    { k: 'sheikh', t: 'من دروس الشيخ أحمد السيد', note: 'نصّ مفرَّغ من المحاضرات، ففيه لغة المشافهة.', items: sh }, { k: 'enc', t: 'أحاديث ثابتة في الموضوع', items: hd }] as Sec[]).filter(s => s.items.length);
}
