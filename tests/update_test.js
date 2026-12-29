/* زائر عائد: فتح النسخة السابقة قبل دقائق، ثمّ صدرت نسخة جديدة. يجب أن يصله الجديد لا ملفّات قديمة من ذاكرة المتصفّح. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DIST = path.join(__dirname, '..', 'dist'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let v = 1;
const srv = http.createServer((q, r) => {
  let n = decodeURIComponent(q.url.split('?')[0]); if (n.endsWith('/')) n += 'index.html';
  fs.readFile(path.join(DIST, n), (e, d) => {
    if (e) { r.writeHead(404); return r.end(); }
    if (n === '/css/app.css') d = Buffer.concat([d, Buffer.from(`\n:root{--rel:v${v}}`)]);
    if (n === '/sw.js') d = Buffer.from(d.toString().replace(/'murtaqa-\w+'/, `'murtaqa-v${v}'`));
    r.writeHead(200, { 'content-type': T[path.extname(n)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(d);
  });
}).listen(8836);
(async () => {
  const b = await chromium.launch(), c = await b.newContext(); let bad = 0;
  const ok = (x, m) => { console.log(x ? 'ok  ' : 'FAIL', m); if (!x) bad++; };
  const rel = async () => { const p = await c.newPage(); await p.goto('http://localhost:8836/'); await p.waitForTimeout(2500);
    const x = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--rel').trim()); await p.close(); return x; };
  ok(await rel() === 'v1', 'الزيارة الأولى: النسخة الأولى'); await rel();
  v = 2; await rel();
  ok(await rel() === 'v2', 'بعد الإصدار: الزيارة التالية بالنسخة الجديدة');
  await b.close(); srv.close(); console.log('ERRORS:', bad || 'none'); process.exit(bad ? 1 : 0);
})();
