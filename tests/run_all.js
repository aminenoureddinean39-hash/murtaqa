// يشغّل اختبارات مُرتقى واحدًا بعد واحد: node tests/run_all.js
// يحتاج Playwright مع Chromium. الصور والملفات الناتجة تُكتب في tests/out/
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
const only = process.argv.slice(2);
const tests = ['update_test', 'core_test', 'load_test', 'undo_test', 'media_test', 'roles_test', 'tiers_test', 'lib_test', 'zad_test', 'fold_test', 'tight_test', 'cell_test', 'admin_test', 'bulk_test', 'circle_test', 'fixes_test', 'ai_test', 'ai_nokey_test', 'soon_test', 'extras_test', 'office_test', 'dates_test', 'web_test', 'smooth_test', 'draft_test', 'empty_test', 'ease_test', 'lawh_test', 'debts_test', 'alerts_test', 'skips_test', 'voice_test', 'guard_test', 'nour_test', 'sabil_test', 'ramadan_test', 'season_test', 'texts_test', 'links_test', 'reach_test', 'year2_test', 'access_test']
  .filter(t => !only.length || only.includes(t));
const results = [];
for (const t of tests) {
  const r = spawnSync(process.execPath, [path.join(__dirname, t + '.js')], { encoding: 'utf8', timeout: 600000, env: process.env });
  const out = (r.stdout || '') + (r.stderr || '');
  fs.writeFileSync(path.join(__dirname, 'out', t + '.log'), out);
  const bad = r.status !== 0 || /FAIL|ERRORS: (?!none)|Error:/.test(out);
  results.push([t, bad ? 'FAIL' : 'ok']);
  console.log((bad ? '✗ ' : '✓ ') + t + (bad ? '  (tests/out/' + t + '.log)' : ''));
}
process.exit(results.some(r => r[1] === 'FAIL') ? 1 : 0);
