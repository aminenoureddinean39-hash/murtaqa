// مقاطع من محاضرات الشيخ أحمد السيد وكتبه ومقالاته، تُجلب من صفحة البحث العامّة في موقعه
// (ملفّ robots.txt عنده يمنع /api/ وحده). تُرفق بالسؤال ليأخذ منها المساعد وينسب ما أخذه إلى الشيخ،
// ولا يُعرض في التطبيق رابطٌ ولا اسم موقع.
export type SP = { kind: string; title: string; series: string; at: string; text: string };

const STOP = new Set(['كيف', 'ما', 'ماذا', 'هل', 'من', 'في', 'على', 'عن', 'إلى', 'الى', 'مع', 'أن', 'إن', 'ان', 'لا', 'لم', 'لن',
  'هو', 'هي', 'هم', 'أنا', 'انا', 'نحن', 'التي', 'الذي', 'الذين', 'هذا', 'هذه', 'ذلك', 'تلك', 'عند', 'بين', 'أو', 'او', 'ثم', 'قد',
  'كل', 'أي', 'اي', 'لماذا', 'متى', 'أين', 'اين', 'يا', 'إذا', 'اذا', 'بعض', 'غير', 'ذا', 'أعالج', 'اعالج', 'أتعامل', 'اتعامل', 'نعالج',
  'يمكن', 'أريد', 'اريد', 'أفعل', 'افعل', 'نفعل', 'الفوج', 'الرواحل', 'الراحلة', 'المتربين', 'المتربي', 'المربي', 'حصة', 'الحصة']);

// كلمات البحث: بلا أدوات ولا حروف غير عربيّة، ستّ كلمات على الأكثر
export function sheikhQuery(s: string) {
  return String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[^\u0621-\u064A\s]/g, ' ').split(/\s+/)
    .filter(w => w.length > 2 && !STOP.has(w)).slice(0, 6).join(' ');
}

// النتائج مضمَّنة في الصفحة نفسها: {"ok":true,"data":{"results":[...]}}
export function parseSheikh(html: string): SP[] {
  let flat = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) { try { flat += JSON.parse(m[1]); } catch { /* قطعة أخرى */ } }
  const at = flat.indexOf('{"ok":true,"data":{"results":');
  if (at < 0) return [];
  let depth = 0, inS = false, bs = false, end = -1;
  for (let i = at; i < flat.length; i++) {
    const c = flat[i];
    if (inS) { if (bs) bs = false; else if (c === '\\') bs = true; else if (c === '"') inS = false; continue; }
    if (c === '"') inS = true; else if (c === '{') depth++; else if (c === '}' && !--depth) { end = i; break; }
  }
  if (end < 0) return [];
  let res: Record<string, unknown>[] = [];
  try { res = JSON.parse(flat.slice(at, end + 1))?.data?.results || []; } catch { return []; }
  const per: Record<string, number> = {};
  const out: SP[] = [];
  for (const x of res) {
    const text = String(x.text || '').replace(/\s+/g, ' ').trim();
    const title = String(x.title || x.episode_title || '').trim();
    if (text.length < 40 || !title) continue;
    if ((per[title] = (per[title] || 0) + 1) > 2) continue;   // موضعان على الأكثر من المحاضرة الواحدة
    const kind = x.source_type === 'book' ? 'كتاب' : x.source_type === 'article' ? 'مقال' : 'محاضرة';
    const at = kind === 'محاضرة' ? (x.timestamp_display ? `الدقيقة ${x.timestamp_display}` : '') : (x.page_number ? `ص ${x.page_number}` : '');
    out.push({ kind, title: title.slice(0, 160), series: String(x.series_title || '').slice(0, 160), at, text: text.slice(0, 900) });
    if (out.length >= 5) break;
  }
  return out;
}

const memo = new Map<string, { t: number; v: SP[] }>();
export async function sheikhPassages(q: string, ms = 3500): Promise<SP[]> {
  const qq = sheikhQuery(q);
  if (qq.length < 3) return [];
  const m = memo.get(qq); if (m && Date.now() - m.t < 6 * 3600e3) return m.v;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`https://ahmadalsayed.net/search?q=${encodeURIComponent(qq)}`,
      { signal: ctl.signal, headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 (compatible; MurtaqaAssistant/1.0)' } });
    if (!r.ok) return [];
    const v = parseSheikh(await r.text());
    if (memo.size > 300) memo.clear();
    memo.set(qq, { t: Date.now(), v });
    return v;
  } catch { return []; } finally { clearTimeout(t); }
}

// المقاطع كما تُرفق بالسؤال
export const sheikhPack = (sp: SP[]) => sp.length ? `دروس الشيخ أحمد السيد (خذ منها ما وافق السؤال وانسبه إليه في موضعه، ولا تذكر رابطًا ولا موقعًا):\n\n${
  sp.map((p, i) => `[ش${i + 1}] (${p.kind} «${p.title}»${p.series && p.series !== p.title ? ` — من سلسلة «${p.series}»` : ''}${p.at ? ` — ${p.at}` : ''})\n${p.text}`).join('\n\n')}\n\n---\n` : '';
