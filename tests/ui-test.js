// เปิดหน้า Dashboard จริงด้วย Chromium แล้วไล่ทุกแท็บ ตัวกรอง และการส่งออก (ไลบรารี CDN แทนด้วยไฟล์ใน node_modules)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const LIB = { 'chart.umd': 'chart.js/dist/chart.umd.js', 'datalabels': 'chartjs-plugin-datalabels/dist/chartjs-plugin-datalabels.min.js', 'xlsx.full': 'xlsx/dist/xlsx.full.min.js', 'html2canvas': 'html2canvas/dist/html2canvas.min.js', 'jspdf': 'jspdf/dist/jspdf.umd.min.js' };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
let pass = 0, fail = 0;
const check = (ok, name) => { ok ? pass++ : fail++; console.log((ok ? 'ผ่าน  ' : 'ไม่ผ่าน ') + name); };
(async () => {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(root, p.startsWith('/dist/') ? '' : 'docs', p);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': (TYPES[path.extname(f)] || 'text/plain') + ';charset=utf-8' }); r.end(b); });
  }).listen(0);
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await ctx.route(/^https:\/\//, route => {
    const u = route.request().url(); const k = Object.keys(LIB).find(k => u.includes(k));
    if (k) return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(root, 'node_modules', LIB[k])) });
    route.fulfill({ contentType: 'text/css', body: '' });
  });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const shots = path.join(root, 'tests/shots'); fs.mkdirSync(shots, { recursive: true });
  await page.goto(base); await page.waitForSelector('.kpi-value');
  const tabs = ['exec', 'region', 'district', 'facility', 'ranking', 'type', 'trend', 'age', 'gender', 'status', 'cross', 'onepage', 'data', 'quality'];
  for (const t of tabs) {
    await page.evaluate(t => { location.hash = t; }, t); await page.waitForSelector('#sec-' + t);
    await page.waitForTimeout(250);
    const txt = await page.textContent('#content');
    check(!/undefined|NaN|\[object/.test(txt), 'แท็บ ' + t + ' แสดงผลไม่มี undefined/NaN');
    await page.screenshot({ path: path.join(shots, t + '.png'), fullPage: true });
  }
  // ตัวเลขหลักตรงกับข้อมูล
  const ds = JSON.parse(fs.readFileSync(path.join(root, 'docs/data/public-summary.json')));
  const kpi = async label => (await page.locator('.kpi', { hasText: label }).first().locator('.kpi-value').textContent()).trim();
  await page.evaluate(() => { location.hash = 'exec'; }); await page.waitForSelector('#sec-exec');
  check(await kpi('ในช่วงวันที่เลือก') === ds.province.total.toLocaleString('en-US'), 'ยอดจังหวัดตรงกับไฟล์ข้อมูล ' + ds.province.total);
  await page.fill('#fStart', ds.dates[15]); await page.fill('#fEnd', ds.dates[21]); await page.dispatchEvent('#fEnd', 'change');
  const want = ds.province.d.slice(15, 22).reduce((a, b) => a + b, 0);
  check(await kpi('ในช่วงวันที่เลือก') === want.toLocaleString('en-US'), 'กรองช่วงวันที่ 16–22 ได้ ' + want);
  check(await page.isDisabled('#fAge') && await page.isDisabled('#fGender'), 'ช่วงวันที่บางส่วนปิดตัวกรองอายุ/เพศ');
  await page.click('#resetBtn');
  await page.click('#fDistricts-picker .picker-btn'); await page.check('#fDistricts-picker label:has-text("แม่สะเรียง") input'); await page.keyboard.press('Escape');
  await page.click('#moreFilters summary'); await page.selectOption('#fBase', 'region');
  const ms = ds.units.filter(u => u.district === 'แม่สะเรียง' && u.in_source).reduce((a, u) => a + u.total, 0);
  check(await kpi('ในช่วงวันที่เลือก') === ms.toLocaleString('en-US'), 'กรองอำเภอแม่สะเรียง ได้ ' + ms);
  check((await page.textContent('#metaBox')).includes('เขตสุขภาพที่ 1'), 'เปลี่ยนฐานเป็นเขตได้');
  check((await page.textContent('#activeChips')).includes('แม่สะเรียง'), 'ป้ายสรุปตัวกรองแสดงอำเภอที่เลือก');
  await page.click('[data-clear="districts"]');
  check(await kpi('ในช่วงวันที่เลือก') === ds.province.total.toLocaleString('en-US'), 'กด × ที่ป้ายแล้วกลับเป็นทั้งจังหวัด');
  await page.click('#fUnits-picker .picker-btn'); await page.fill('#fUnits-picker .picker-search', '06825');
  check(await page.locator('#fUnits-picker .picker-list label:visible').count() === 1, 'ค้นหาหน่วยบริการด้วยรหัสได้');
  await page.check('#fUnits-picker label:visible input'); await page.keyboard.press('Escape');
  check(await kpi('ในช่วงวันที่เลือก') === ds.units.find(u => u.code === '06825').total.toLocaleString('en-US'), 'เลือกหน่วยบริการเดียวได้ยอดตรง');
  await page.click('[data-range="7"]');
  check(await kpi('ในช่วงวันที่เลือก') === ds.units.find(u => u.code === '06825').d.slice(-7).reduce((a, b) => a + b, 0).toLocaleString('en-US') && await page.isDisabled('#fAge'), 'ปุ่ม 7 วันล่าสุดทำงาน');
  await page.click('#resetBtn');
  await page.click('.cat-btn:has-text("วิเคราะห์เชิงลึก")'); await page.waitForSelector('#sec-cross');
  await page.click('.nav-btn:has-text("เพศ")'); await page.waitForSelector('#sec-gender');
  await page.click('.cat-btn:has-text("ภาพรวม")'); await page.click('.cat-btn:has-text("วิเคราะห์เชิงลึก")'); await page.waitForSelector('#sec-gender');
  check(true, 'เมนูหมวดจำหน้าล่าสุด');
  await page.evaluate(() => { location.hash = 'district'; }); await page.waitForSelector('#sec-district');
  await page.click('[data-drill="ปาย"]'); await page.waitForSelector('#sec-facility');
  check((await page.textContent('#sec-facility h2')).includes('ปาย'), 'Drill-down อำเภอไปหน่วยบริการ');
  const dl = async (sel, name) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click(sel)]); const p = path.join(shots, d.suggestedFilename()); await d.saveAs(p); check(fs.statSync(p).size > 100, name + ' (' + d.suggestedFilename() + ', ' + fs.statSync(p).size + ' bytes)'); return p; };
  await dl('[data-x="xlsx:tFac"]', 'ส่งออก Excel ตาราง');
  const c = fs.readFileSync(await dl('[data-x="csv:tFac"]', 'ส่งออก CSV'));
  check(c[0] === 0xEF && c[1] === 0xBB && c[2] === 0xBF, 'CSV มี BOM');
  await dl('[data-x="json:tFac"]', 'ส่งออก JSON');
  await dl('[data-png="cF1"]', 'ส่งออกกราฟ PNG');
  await dl('#exportAllBtn', 'ส่งออก Excel ทุกหมวด');
  const XLSX = require('xlsx'); const wb = XLSX.readFile(path.join(shots, 'health-checkup-2570-all.xlsx'));
  const rows = XLSX.utils.sheet_to_json(wb.Sheets['หน่วยบริการ'], { header: 1 });
  check(rows.some(r => r[0] === '06825'), 'HCODE เก็บเลข 0 นำหน้าใน Excel');
  await page.evaluate(() => { location.hash = 'onepage'; }); await page.waitForSelector('#onepage');
  const png = fs.readFileSync(await dl('[data-op="hd"]', 'One Page PNG Full HD'));
  check(png.readUInt32BE(16) === 1920 && png.readUInt32BE(20) === 1080, 'PNG ขนาด 1920×1080');
  const k4 = fs.readFileSync(await dl('[data-op="4k"]', 'One Page PNG 4K'));
  check(k4.readUInt32BE(16) === 3840 && k4.readUInt32BE(20) === 2160, 'PNG ขนาด 3840×2160');
  await dl('[data-op="pdf"]', 'One Page PDF');
  await page.setViewportSize({ width: 390, height: 800 }); await page.evaluate(() => { location.hash = 'exec'; }); await page.waitForTimeout(500);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'หน้าจอมือถือไม่ล้นแนวนอน');
  await page.screenshot({ path: path.join(shots, 'mobile.png') });
  if (fs.existsSync(path.join(root, 'dist/Health_Checkup_2570_Dashboard.html'))) {
    await page.goto(base + 'dist/Health_Checkup_2570_Dashboard.html'); await page.waitForSelector('.kpi-value');
    check(true, 'ไฟล์ HTML เดียวเปิดได้');
  }
  check(errors.length === 0, 'ไม่มี error ใน console ' + errors.slice(0, 5).join(' | '));
  await browser.close(); srv.close();
  console.log(`\nผ่าน ${pass} ไม่ผ่าน ${fail}`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
