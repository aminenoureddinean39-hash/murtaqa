"""يولّد web-src/functions/murtaqa-ask/prompts.ts من js/library.js (ما بين علامتَي ai-shared)، فيبقى منهج الإجابة واحدًا في النسختين.
التشغيل: python3 tools/sync_prompts.py"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = (ROOT / 'js/library.js').read_text(encoding='utf-8')
m = re.search(r'/\*<ai-shared>\*/(.*?)/\*</ai-shared>\*/', src, re.S)
assert m, 'ai-shared block'
block = m.group(1)

def literal(name):
    m = re.search(r'const ' + name + r' = `(.*?)`;', block, re.S)
    assert m, name
    return m.group(1)

ask = literal('ASK_SYSTEM')
prep_raw = literal('PREP_SYSTEM')
assert prep_raw.startswith('${ASK_SYSTEM}')
prep = prep_raw[len('${ASK_SYSTEM}'):]
web = literal('WEB_RULES')
quick = literal('QUICK_RULES')
tm = re.search(r'const TASKS = \{(.*?)\n  \};', block, re.S)
assert tm, 'TASKS'
tasks = dict(re.findall(r'\n    (\w+): `(.*?)`', tm.group(1), re.S))
assert set(tasks) == {'wa', 'mat', 'surah', 'tafsir', 'verify', 'athar', 'cards'}, tasks.keys()
for t in [ask, prep, web, quick, *tasks.values()]:
    assert '${' not in t and '`' not in t
out = ROOT / 'web-src/functions/murtaqa-ask/prompts.ts'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text('// مولَّد من js/library.js بـ tools/sync_prompts.py — لا تعدّله يدويًّا\n'
               f'export const ASK_SYSTEM = {json.dumps(ask, ensure_ascii=False)};\n'
               f'export const PREP_SYSTEM = ASK_SYSTEM + {json.dumps(prep, ensure_ascii=False)};\n'
               f'export const WEB_RULES = {json.dumps(web, ensure_ascii=False)};\n'
               f'export const QUICK_RULES = {json.dumps(quick, ensure_ascii=False)};\n'
               f'export const TASKS: Record<string, string> = {json.dumps(tasks, ensure_ascii=False, indent=1)};\n', encoding='utf-8')
print('wrote', out.relative_to(ROOT), sorted(tasks))
