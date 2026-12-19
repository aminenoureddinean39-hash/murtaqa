"""يولّد web-src/functions/murtaqa-ask/prompts.ts من js/library.js، فيبقى منهج الإجابة واحدًا في النسختين.
التشغيل: python3 tools/sync_prompts.py"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = (ROOT / 'js/library.js').read_text(encoding='utf-8')

def literal(name):
    m = re.search(r'const ' + name + r' = `(.*?)`;', src, re.S)
    assert m, name
    return m.group(1)

ask = literal('ASK_SYSTEM')
prep = literal('PREP_SYSTEM').replace('${ASK_SYSTEM}', ask)
assert '${' not in ask and '${' not in prep and '`' not in ask + prep
out = ROOT / 'web-src/functions/murtaqa-ask/prompts.ts'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text('// مولَّد من js/library.js بـ tools/sync_prompts.py — لا تعدّله يدويًّا\n'
               f'export const ASK_SYSTEM = {json.dumps(ask, ensure_ascii=False)};\n'
               f'export const PREP_SYSTEM = {json.dumps(prep, ensure_ascii=False)};\n', encoding='utf-8')
print('wrote', out.relative_to(ROOT))
