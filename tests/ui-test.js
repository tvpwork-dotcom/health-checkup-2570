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
  // ไม่ให้ผลทดสอบขึ้นกับสถานะเปิด/ปิดจริงที่ผู้ดูแลตั้งไว้ใน docs/data
  await ctx.route('**/data/site-status-province.json*', r => r.fulfill({ contentType: 'application/json', body: '{"open":true}' }));
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('response', r => r.status() >= 400 && console.log('HTTP', r.status(), r.url())); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const shots = path.join(root, 'tests/shots'); fs.mkdirSync(shots, { recursive: true });
  await page.goto(base); await page.waitForSelector('#igShot');
  check(await page.evaluate(() => document.querySelector('.cat-btn').textContent.includes('ภาพรวมจังหวัด') && document.querySelector('.cat-btn').classList.contains('active')), 'แท็บแรกคือ ภาพรวมจังหวัด');
  await page.evaluate(() => { location.hash = 'monitor'; }); await page.waitForSelector('#sec-monitor table.heat');
  check(await page.evaluate(() => document.querySelector('.cat-btn.active').textContent.includes('Monitor') && !document.querySelector('#content .totals') && document.querySelectorAll('#content article').length === 2), 'แท็บ Monitor ผลการดำเนินงานจังหวัด มีปฏิทินเต็มแท็บ');
  check(await page.isVisible('#mYear') && await page.isVisible('#vMonth') && await page.isHidden('.fb-main') && await page.isHidden('#resetBtn'), 'หน้า Monitor มีเฉพาะตัวกรองปี พ.ศ. และเดือน');
  check(await page.evaluate(() => document.getElementById('fStatus').value) === 'active', 'ตัวกรองเริ่มต้นเป็นลงทะเบียนจริง');
  await page.evaluate(() => { location.hash = 'exec'; }); await page.waitForSelector('#igShot');
  check(await page.evaluate(() => { const ds = document.querySelector('#sec-exec'), ig = document.getElementById('igShot'), n = s => Number(s.replace(/,/g, '')); const rows = ig.querySelectorAll('.ig-table tbody tr'); const sum = [...rows].reduce((t, r) => t + n(r.cells[2].textContent), 0); return ds.firstElementChild.contains(ig) && ig.querySelectorAll('.ig-age').length === 7 && rows.length === 7 && sum === n(ig.querySelector('.ig-table tfoot td').textContent); }), 'อินโฟกราฟิกอยู่บนสุดของภาพรวม มี 7 กลุ่มอายุ 7 อำเภอ ยอดรวมตรง');
  check(await page.evaluate(() => { const links = [...document.querySelectorAll('#subRow a')].map(a => a.hash).join(); const cats = [...document.querySelectorAll('#catRow a')].map(a => a.hash).join(); return cats.startsWith('#exec,#rexec,#monitor,#rmonitor,#trend,#age,') && !document.getElementById('subRow').hidden && links === '#exec,#agex,#agetype' && !document.querySelector('#sec-exec .totals'); }), 'ภาพรวมจังหวัดและแนวโน้มเป็นแท็บหลัก');
  check(await page.getAttribute('#popLink', 'href') === 'https://person-hdc-mhs1.datamindsets.net/' && await page.getAttribute('#popLink', 'target') === '_blank', 'มีแท็บหลัก Dashboard ข้อมูลประชากร');
  check((await page.textContent('.condbox')).includes('เวลาประมาณ 11.30 น.') && await page.locator('.condbox li').count() === 3 && !(await page.textContent('body')).includes('Person: HDC'), 'หัวเว็บมีกล่องเงื่อนไข 3 ข้อ ไม่อ้าง Person HDC');
  await page.evaluate(() => { location.hash = 'exec2'; }); await page.waitForSelector('#sec-exec2 .kpi-value');
  check(await page.evaluate(() => [...document.querySelectorAll('#subRow a')].map(a => a.hash).join() === '#onepage,#data,#quality,#exec2,#region' && !document.getElementById('igShot') && !!document.querySelector('#sec-exec2 .totals')), 'หมวดรายงานมีภาพรวมแม่ฮ่องสอน_v2 และเปรียบเทียบระดับเขต');
  await page.evaluate(() => { location.hash = 'exec'; }); await page.waitForSelector('#igShot');
  { const h = await page.textContent('#igShot .ig-head'), r = await page.textContent('#igShot .ig-foot');
    check(h.includes('ยอดลงทะเบียนจริง (หักยกเลิกแล้ว)') && h.includes('แหล่งข้อมูลผลงาน: Doctor Assist กระทรวงสาธารณสุข') && !r.includes('Doctor Assist') && !r.includes('ยอดลงทะเบียนจริง') && !r.includes('Person: HDC') && r.includes('พัฒนาโดย'), 'หัวภาพมียอดจริงและแหล่งข้อมูลผลงาน ท้ายภาพไม่ซ้ำ'); }
  { const t = await page.evaluate(() => document.body.innerText); check(!/ยังไม่จบวัน|ระหว่างวัน|Partial/.test(t) && /ณ เวลา \d\d:\d\d น\./.test(t), 'วันล่าสุดแสดง "ณ เวลา" ของข้อมูล'); }
  await (await page.$('#igShot')).screenshot({ path: path.join(shots, 'infographic.png') });
  { const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#igSave')]); check(dl.suggestedFilename().endsWith('.png'), 'บันทึกอินโฟกราฟิกเป็นรูปได้');
    await dl.saveAs(path.join(shots, 'infographic-export.png'));
    const b = fs.readFileSync(path.join(shots, 'infographic-export.png')); check(b.readUInt32BE(16) === 3840 && b.readUInt32BE(20) === 2160, 'รูปอินโฟกราฟิก 3840×2160 (16:9)'); }
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.ig-scroll').scrollWidth <= document.querySelector('.ig-scroll').clientWidth + 1), 'อินโฟกราฟิกบนมือถือไม่ล้นจอ');
  await (await page.$('#igShot')).screenshot({ path: path.join(shots, 'infographic-mobile.png') });
  await page.setViewportSize({ width: 1440, height: 1000 }); await page.waitForTimeout(300);
  const tabs = ['monitor', 'rmonitor', 'rexec', 'exec', 'exec2', 'region', 'district', 'facility', 'ranking', 'type', 'trend', 'age', 'gender', 'status', 'cross', 'onepage', 'data', 'quality'];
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
  await page.evaluate(() => { location.hash = 'exec2'; }); await page.waitForSelector('#sec-exec2');
  const net = ds.province.total - ds.province.cancelled; // ค่าเริ่มต้นของตัวกรองคือลงทะเบียนจริง
  check(await kpi('ในช่วงวันที่เลือก') === net.toLocaleString('en-US'), 'ยอดจังหวัดตรงกับไฟล์ข้อมูล ' + net);
  await page.click('.range .dp >> nth=0'); await page.click('.dp-panel:visible [data-day="' + ds.dates[15] + '"]');
  await page.click('.range .dp >> nth=1'); await page.click('.dp-panel:visible [data-day="' + ds.dates[21] + '"]');
  check(/^\d{1,2} [ก-๙]+ 25\d\d$/.test((await page.locator('.range .dp-btn').first().textContent()).trim()), 'ปฏิทินแสดง วัน เดือน ปี พ.ศ.');
  const want = ds.province.d.slice(15, 22).reduce((a, b) => a + b, 0) - ds.province.dc.slice(15, 22).reduce((a, b) => a + b, 0);
  check(await kpi('ในช่วงวันที่เลือก') === want.toLocaleString('en-US'), 'กรองช่วงวันที่ 16–22 ได้ ' + want);
  check(await page.isDisabled('#fAge') && await page.isDisabled('#fGender'), 'ช่วงวันที่บางส่วนปิดตัวกรองอายุ/เพศ');
  await page.click('#resetBtn');
  await page.click('#fDistricts-picker .picker-btn'); await page.check('#fDistricts-picker label:has-text("แม่สะเรียง") input'); await page.keyboard.press('Escape');
  await page.click('#moreFilters summary'); await page.selectOption('#fBase', 'region');
  const ms = ds.units.filter(u => u.district === 'แม่สะเรียง' && u.in_source).reduce((a, u) => a + u.total - u.cancelled, 0);
  check(await kpi('ในช่วงวันที่เลือก') === ms.toLocaleString('en-US'), 'กรองอำเภอแม่สะเรียง ได้ ' + ms);
  check((await page.textContent('#metaBox')).includes('เขตสุขภาพที่ 1'), 'เปลี่ยนฐานเป็นเขตได้');
  check((await page.textContent('#activeChips')).includes('แม่สะเรียง'), 'ป้ายสรุปตัวกรองแสดงอำเภอที่เลือก');
  await page.click('[data-clear="districts"]');
  check(await kpi('ในช่วงวันที่เลือก') === net.toLocaleString('en-US'), 'กด × ที่ป้ายแล้วกลับเป็นทั้งจังหวัด');
  await page.click('#fUnits-picker .picker-btn'); await page.fill('#fUnits-picker .picker-search', '06825');
  check(await page.locator('#fUnits-picker .picker-list label:visible').count() === 1, 'ค้นหาหน่วยบริการด้วยรหัสได้');
  await page.check('#fUnits-picker label:visible input'); await page.keyboard.press('Escape');
  check(await kpi('ในช่วงวันที่เลือก') === (u => u.total - u.cancelled)(ds.units.find(u => u.code === '06825')).toLocaleString('en-US'), 'เลือกหน่วยบริการเดียวได้ยอดตรง');
  await page.click('[data-range="7"]');
  check(await kpi('ในช่วงวันที่เลือก') === ds.units.find(u => u.code === '06825').d.slice(-7).reduce((a, b) => a + b, 0).toLocaleString('en-US') && await page.isDisabled('#fAge'), 'ปุ่ม 7 วันล่าสุดทำงาน');
  // เขตสุขภาพที่ 1: แยกรายจังหวัด
  { const d = JSON.parse(fs.readFileSync(path.join(root, 'docs/data/public-summary.json')));
    const all = d.provinces.concat([d.province]), net = all.reduce((t, p) => t + p.total - p.cancelled, 0).toLocaleString('en-US');
    await page.evaluate(() => { location.hash = 'rmonitor'; }); await page.waitForSelector('#sec-rmonitor table.heat, table.heat');
    const cal = await page.evaluate(() => ({ rows: document.querySelectorAll('table.heat tbody tr').length, foot: [...document.querySelectorAll('table.heat tfoot tr > *')].slice(0, 2).map(c => c.textContent), title: window.SITE.title }));
    check(cal.rows === 8 && cal.foot[0] === 'รวมทั้งเขต' && cal.foot[1] === net && cal.title.endsWith('เขตสุขภาพที่ 1'), 'Monitor เขต1: ปฏิทิน 8 จังหวัด ยอดรวมตรง');
    await page.evaluate(() => { location.hash = 'rexec'; }); await page.waitForSelector('#igShot');
    await page.click('[data-range="all"]');
    const ig = await page.evaluate(() => ({ rows: document.querySelectorAll('#igShot .ig-table tbody tr').length, foot: document.querySelector('#igShot .ig-table tfoot td').textContent, net: document.querySelector('#igShot .ig-net').textContent }));
    check(ig.rows === 8 && ig.foot === net && ig.net === 'เขตสุขภาพที่ 1', 'ภาพรวมเขต1: อินโฟกราฟิก 8 จังหวัด ยอดรวมตรง');
    const tb = await page.evaluate(() => ({ rows: document.querySelectorAll('#content table.t tbody tr').length, sum: document.querySelector('#content table.t tfoot tr td:nth-child(4)').textContent, png: document.querySelectorAll('#content button.tp-png').length }));
    check(tb.rows === 8 && tb.sum === net && tb.png === 1, 'ภาพรวมเขต1: มีตารางข้อมูลใต้ภาพ พร้อมยอดรวมและปุ่ม PNG'); }
  // ตัวกรองของหน้าภาพรวมเหลือแถบช่วงวันที่ และตารางใต้ภาพเปลี่ยนตามช่วง
  await page.evaluate(() => { location.hash = 'exec'; }); await page.waitForSelector('#sec-exec');
  check(await page.isVisible('.f-range') && await page.isHidden('#fStatus') && await page.isHidden('#resetBtn') && await page.isHidden('.month-bar') && await page.locator('.quick button').count() === 5, 'ภาพรวม: ตัวกรองมีเฉพาะช่วงวันที่และปุ่มลัด');
  await page.click('[data-range="7"]');
  { const want = (ds.province.d.slice(-7).reduce((a, b) => a + b, 0) - ds.province.dc.slice(-7).reduce((a, b) => a + b, 0)).toLocaleString('en-US');
    const foot = await page.evaluate(() => [...document.querySelectorAll('#content table.t tfoot tr:last-child td')].map(c => c.textContent));
    check(foot[3] === want && foot[foot.length - 1] === 'N/A' && Number(foot[4].replace(/,/g, '')) + Number(foot[5].replace(/,/g, '')) === Number(want.replace(/,/g, '')), 'ภาพรวม: ตารางรวมตามช่วง 7 วัน อายุเป็น N/A'); }
  await page.click('[data-range="all"]');
  // แยก รพ./รพ.สต. ในตารางภาพสรุป
  { const r = await page.evaluate(() => [...document.querySelectorAll('#igShot .ig-table tfoot td')].map(c => Number(c.textContent.replace(/,/g, ''))));
    const by = t => ds.units.filter(u => u.in_source && u.type === t).reduce((a, u) => a + u.total - u.cancelled, 0);
    check(r.length === 6 && r[1] === by('โรงพยาบาล') && r[2] === by('รพ.สต.') && r[1] + r[2] === r[0] && r[4] + r[5] === r[3] && !(await page.textContent('#igShot .ig-table thead')).includes('ชาย'), 'ภาพรวมจังหวัด: แยก รพ./รพ.สต. รวมตรงกับยอดสะสม'); }
  { const r = await page.evaluate(() => ({ cards: [...document.querySelectorAll('#igShot .ig-type b')].map(b => Number(b.textContent.replace(/,/g, ''))), foot: [...document.querySelectorAll('#igShot .ig-table tfoot td')].map(c => Number(c.textContent.replace(/,/g, ''))) }));
    check(r.cards.join() === [r.foot[1], r.foot[2], r.foot[4], r.foot[5]].join(), 'ภาพรวมจังหวัด: การ์ดแยกประเภทตรงกับตาราง'); }
  // ภาพรวมกลุ่มอายุจังหวัด
  await page.evaluate(() => { location.hash = 'agex'; }); await page.waitForSelector('#agShot');
  { const net = (ds.province.total - ds.province.cancelled).toLocaleString('en-US');
    const r = await page.evaluate(() => ({ rows: document.querySelectorAll('.ag-table tbody tr').length, sum: document.querySelector('.ag-table tfoot td.sum').textContent, kpi: document.querySelector('.ag-kpi b').textContent, points: document.querySelectorAll('.ag-points>div').length }));
    check(r.rows === 7 && r.sum === net && r.kpi === net && r.points === 3 && await page.isHidden('#filters'), 'กลุ่มอายุจังหวัด: 7 อำเภอ ยอดรวมตรง มีประเด็นสำคัญ 3 ข้อ');
    const w = page.waitForEvent('download', { timeout: 60000 }); await page.click('#agSave'); const file = fs.readFileSync(await (await w).path());
    check(file.readUInt32BE(16) === 3840 && file.readUInt32BE(20) === 2160, 'กลุ่มอายุจังหวัด: บันทึกรูป 3840x2160');
    fs.copyFileSync(await (await w).path(), path.join(shots, 'age-groups.png')); }
  // กลุ่มอายุแยกประเภทหน่วยบริการ
  await page.evaluate(() => { location.hash = 'agetype'; }); await page.waitForSelector('.ty-table');
  { const by = t => ds.units.filter(u => u.in_source && u.type === t).reduce((a, u) => a + u.total - u.cancelled, 0);
    const r = await page.evaluate(() => ({ rows: document.querySelectorAll('.ty-table tbody tr').length, foot: [...document.querySelectorAll('.ty-table tfoot td')].map(c => Number(c.textContent.replace(/,/g, ''))) }));
    check(r.rows === 7 && r.foot.length === 17 && r.foot[14] === by('รพ.สต.') && r.foot[15] === by('โรงพยาบาล') && r.foot[16] === ds.province.total - ds.province.cancelled && r.foot.slice(0, 14).reduce((a, b) => a + b, 0) === r.foot[16], 'กลุ่มอายุแยกประเภท: ยอดรวมตรงกับข้อมูล');
    const w = page.waitForEvent('download', { timeout: 60000 }); await page.click('#agSave'); const d = await w; const file = fs.readFileSync(await d.path());
    check(file.readUInt32BE(16) === 3840 && d.suggestedFilename().includes('unit-type'), 'กลุ่มอายุแยกประเภท: บันทึกรูปได้');
    fs.copyFileSync(await d.path(), path.join(shots, 'age-types.png'));
    // ทุกส่วนของแท่งมี % (ในแท่งหรือนอกแท่ง) ทั้งจอกว้างและมือถือ
    check(await page.evaluate(() => [...document.querySelectorAll('#agShot .ty-bar')].every(r => (r.querySelector('div').textContent.match(/%/g) || []).length === 2)), 'กลุ่มอายุแยกประเภท: มี % ครบทุกแท่ง'); }
  await page.evaluate(() => { location.hash = 'monitor'; }); await page.waitForSelector('#sec-monitor');
  await page.click('#homeBtn'); await page.waitForSelector('#sec-exec');
  check(await page.evaluate(() => !location.hash && document.querySelector('.toolbar button').id === 'homeBtn' && document.querySelector('.cat-btn.active').textContent.includes('ภาพรวมจังหวัด')), 'ปุ่มหน้าหลักอยู่หน้าสุดและกลับหน้าแรก');
  await page.evaluate(() => { location.hash = 'exec2'; }); await page.waitForSelector('#sec-exec2');
  await page.click('#resetBtn');
  await page.click('.cat-btn:has-text("วิเคราะห์เชิงลึก")'); await page.waitForSelector('#sec-cross');
  await page.click('.nav-btn:has-text("เพศ")'); await page.waitForSelector('#sec-gender');
  await page.click('#catRow a[href="#age"]'); await page.click('.cat-btn:has-text("วิเคราะห์เชิงลึก")'); await page.waitForSelector('#sec-gender');
  check(true, 'เมนูหมวดจำหน้าล่าสุด');
  const missing = [];
  // กราฟแท่งเปรียบเทียบเรียงมากไปน้อย (ยกเว้นแกนเวลา/กลุ่มอายุ/จริง-ยกเลิก)
  const unsorted = [];
  for (const tab of ['exec2', 'region', 'district', 'facility', 'ranking', 'type', 'age', 'gender', 'status', 'cross', 'onepage']) {
    await page.evaluate(x => { location.hash = x; }, tab); await page.waitForSelector('#sec-' + tab); await page.waitForTimeout(200);
    const bad = await page.evaluate(() => Object.values(Chart.instances).filter(c => c.config.type === 'bar' && c.data.labels.length > 1).filter(c => {
      const ages = ['0-5', '6-12', '13-24', '25-34', '35-44', '45-59', '60+'];
      const l = c.data.labels.map(String); if (l.join() === ages.join() || l[0] === 'จริง' || c.options.scales?.x?.max === 100 && c.options.indexAxis === 'y') return false;
      const sets = c.data.datasets.filter(d => d.type !== 'line'), use = sets[0].label === 'ลงทะเบียนจริง' && sets.length === 2 && sets[1].label === 'ยกเลิก' ? [sets[0]] : sets;
      const key = l.map((_, i) => use.reduce((t, d) => t + (d.data[i] ?? 0), 0));
      return key.some((v, i) => i && v > key[i - 1] + 1e-9);
    }).map(c => c.canvas.id));
    unsorted.push(...bad);
  }
  check(!unsorted.length, 'กราฟแท่งเรียงจากมากไปน้อย ' + unsorted.join(' '));
  // ชื่อแถวในตารางต้องไม่เป็นตัวอักษรขาวบนพื้นขาว
  const whiteRows = [];
  for (const tab of ['exec', 'agex', 'agetype']) {
    await page.evaluate(x => { location.hash = x; }, tab); await page.waitForTimeout(400);
    if (await page.evaluate(() => [...document.querySelectorAll('tbody th, tfoot th:not(.heat th)')].some(e => !e.closest('.heat') && getComputedStyle(e).color === 'rgb(255, 255, 255)'))) whiteRows.push(tab);
  }
  check(!whiteRows.length, 'ชื่อแถวในตารางอ่านได้ ' + whiteRows.join(' '));
  for (const tab of ['exec2', 'region', 'district', 'facility', 'ranking', 'type', 'trend', 'age', 'gender', 'status', 'cross', 'onepage', 'quality']) {
    await page.evaluate(x => { location.hash = x; }, tab); await page.waitForSelector('#sec-' + tab);
    const r = await page.evaluate(() => ({ charts: [...document.querySelectorAll('#content canvas')].filter(c => !document.querySelector('[data-box="c_' + c.id + '"]')).length, an: [...document.querySelectorAll('#content .chart-analysis')].filter(a => !a.querySelector('[data-box]')).length }));
    if (r.charts || r.an) missing.push(tab);
  }
  await page.evaluate(() => { location.hash = 'trend'; }); await page.waitForSelector('#sec-trend');
  check(await page.locator('#content .tt-row').count() === 0, 'หน้าแนวโน้มไม่มีแผงสรุปยอด');
  await page.evaluate(() => { location.hash = 'age'; }); await page.waitForSelector('#sec-age');
  const nf = n => n.toLocaleString('en-US');
  const tt = await page.evaluate(() => [...document.querySelectorAll('.tt-row')].map(r => [r.querySelector('h4').textContent, ...[...r.querySelectorAll('.tt-num b')].map(b => b.textContent)]));
  check(tt.length === 1 && tt[0][1] === nf(ds.province.total) && tt[0][2] === nf(ds.province.total - ds.province.cancelled) && tt[0][3] === nf(ds.province.cancelled), 'แผงสรุป 3 ยอดมีเฉพาะจังหวัดและถูกต้อง');
  await page.evaluate(() => { location.hash = 'exec2'; }); await page.waitForSelector('#sec-exec2');
  const points = await page.locator('#sec-exec2 .insight-list li').allTextContents();
  check(points.length === 5 && ['ผลงานรวม', 'เทียบค่าเฉลี่ย', 'หน่วยบริการ', 'กลุ่มอายุ', 'แนวโน้ม'].every((k, i) => points[i].startsWith(k + ':')), 'ภาพรวมมี 5 ประเด็นสำคัญ');
  const avg = await page.locator('#sec-exec2 [data-pager="tAvg"]').evaluate(el => [...el.previousElementSibling.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent)));
  const one = n => Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  check(avg.length === 9 && avg[0][1] === one(ds.region.total / 103) && avg[1][1] === one(ds.province.total / 7), 'ค่าเฉลี่ยต่ออำเภอของเขตและจังหวัดถูกต้อง');
  check(await page.locator('#districtLink').count() === 0, 'ไม่มีปุ่มลิงก์ Dashboard แม่สะเรียง');
  await page.evaluate(() => { location.hash = 'monitor'; }); await page.waitForSelector('#sec-monitor table.heat');
  check(await page.evaluate(() => { const th = document.querySelector('#sec-monitor table.heat thead th.we'); return /หัวตารางสีแดง = เสาร์–อาทิตย์/.test(document.querySelector('#sec-monitor .method').textContent) && (!th || getComputedStyle(th).backgroundColor === 'rgb(225, 29, 72)'); }), 'หมายเหตุสีวันหยุดตรงกับสีหัวตารางจริง');
  const cal = await page.evaluate(() => ({ rows: [...document.querySelectorAll('table.heat tbody tr')].length, foot: [...document.querySelector('table.heat tfoot tr').children].map(c => c.textContent) }));
  check(cal.rows === 7 && cal.foot[0] === 'รวมทั้งจังหวัด' && cal.foot[1] === ds.units.filter(u => u.in_source).reduce((s, u) => s + u.total - u.cancelled, 0).toLocaleString('en-US'), 'ปฏิทินรายวันมี 7 อำเภอและยอดรวมตรงกับผลรวมยอดจริงของหน่วยบริการ');
  const calDl = page.waitForEvent('download'); await page.click('#sec-monitor [data-x="csv:tCal"]');
  check(fs.readFileSync(await (await calDl).path(), 'utf8').includes('รวมทั้งจังหวัด'), 'ส่งออกปฏิทินรายวันได้');
  await page.evaluate(() => { location.hash = 'monitor'; }); await page.waitForSelector('#vMonth');
  const lastMonth = ds.dates[ds.dates.length - 1].slice(0, 7);
  check(await page.inputValue('#vMonth') === lastMonth && /^[ก-๙]+$/.test(await page.locator('#vMonth option:checked').textContent()) && await page.locator('#mYear option:checked').textContent() === String(Number(lastMonth.slice(0, 4)) + 543) && await page.isHidden('.fb-main') && await page.locator('table.heat thead th').count() === ds.dates.filter(d => d.startsWith(lastMonth)).length + 2, 'เลือกเดือนได้ (พ.ศ.) และแสดงวันของเดือนนั้น');
  await page.evaluate(() => { location.hash = 'monitor'; }); await page.waitForSelector('[data-pager="tDaily"]');
  const dRows = () => page.locator('[data-pager="tDaily"] >> xpath=preceding-sibling::div[1]//tbody/tr[not(contains(@class,"off-page"))]').count();
  check(await page.locator('[data-pager="tDaily"] .pager-info').textContent() === '1–25 จาก ' + ds.dates.length * 7 + ' รายการ' && await dRows() === 25, 'ตารางรายวันมีครบทุกวันทุกอำเภอ แบ่งหน้า 25');
  await page.click('.daily-range .dp >> nth=0'); await page.click('.dp-panel:visible [data-day="' + ds.dates[ds.dates.length - 2] + '"]');
  check(await dRows() === 14, 'เลือกช่วงวันที่ของตารางรายวันได้');
  const dl2 = page.waitForEvent('download'); await page.click('[data-x="csv:tDaily"]');
  const dcsv = fs.readFileSync(await (await dl2).path(), 'utf8');
  check(!/\d{4}-\d\d-\d\d/.test(dcsv) && dcsv.includes('แม่สะเรียง'), 'ส่งออกตารางรายวันเป็น พ.ศ.');
  const exported = async scope => { await page.selectOption('#vScope', scope); const w = page.waitForEvent('download'); await page.click('[data-x="csv:tDaily"]');
    return fs.readFileSync(await (await w).path(), 'utf8').split('\n').filter(l => /ธันวาคม|พฤศจิกายน|มกราคม/.test(l) && l.split(',').length === 5 && !l.startsWith('\ufeff') && !/ช่วงวันที่|ดึงข้อมูล/.test(l)).length; };
  await page.selectOption('[data-pager="tDaily"] [data-size]', '10');
  check(await exported('page') === 10 && await exported('range') === 14 && await exported('all') === ds.dates.length * 7, 'ส่งออกได้ทั้งเฉพาะหน้า ทุกหน้าในช่วง และทั้งหมด');
  await page.selectOption('#vScope', 'range'); await page.selectOption('[data-pager="tDaily"] [data-size]', '25');
  check(!missing.length, 'ทุกกราฟและบทวิเคราะห์มีตาราง ' + missing.join(','));
  await page.evaluate(() => { location.hash = 'exec2'; }); await page.waitForSelector('#sec-exec2');
  await page.click('[data-box="c_cDist"] > summary');
  const boxDl = page.waitForEvent('download'); await page.click('[data-box="c_cDist"] [data-x="csv:c_cDist"]');
  check(fs.readFileSync(await (await boxDl).path(), 'utf8').includes('แม่สะเรียง'), 'ส่งออกตารางใต้กราฟได้');
  await page.click('[data-box="c_cDist"] th >> nth=1');
  check(await page.locator('[data-box="c_cDist"][open]').count() === 1, 'เรียงตารางแล้วยังเปิดอยู่');
  const bookDl = page.waitForEvent('download'); await page.click('#exportAllBtn');
  const book = require('xlsx').readFile(await (await bookDl).path());
  check(book.SheetNames.length > 40 && new Set(book.SheetNames).size === book.SheetNames.length, 'ส่งออกทั้งหมดรวมทุกตาราง (' + book.SheetNames.length + ' ชีต)');
  await page.evaluate(() => { location.hash = 'data'; }); await page.waitForSelector('#sec-data');
  const shownRows = () => page.locator('#sec-data > .table-wrap table.t tbody tr:visible').count();
  const allRows = await page.locator('#sec-data > .table-wrap table.t tbody tr').count();
  check(await shownRows() === 25, 'ค่าเริ่มต้น 25 รายการต่อหน้า');
  await page.selectOption('#sec-data [data-pager="tData"] [data-size]', '10'); check(await shownRows() === 10, 'เลือก 10 รายการต่อหน้า');
  await page.click('#sec-data [data-page="tData:last"]'); check(await shownRows() === (allRows % 10 || 10), 'ปุ่มหน้าสุดท้าย');
  const pagedDl = page.waitForEvent('download'); await page.click('#sec-data [data-x="csv:tData"]');
  const csv = fs.readFileSync(await (await pagedDl).path(), 'utf8');
  check(csv.trim().split('\n').length > allRows, 'ส่งออกครบทุกแถว ไม่ใช่เฉพาะหน้าที่แสดง');
  await page.selectOption('#sec-data [data-pager="tData"] [data-size]', '0'); check(await shownRows() === allRows, 'เลือกแสดงทั้งหมด');
  await page.selectOption('#sec-data [data-pager="tData"] [data-size]', '25');
  await page.evaluate(() => { location.hash = 'district'; }); await page.waitForSelector('#sec-district');
  await page.click('[data-drill="ปาย"]'); await page.waitForSelector('#sec-facility');
  check((await page.textContent('#sec-facility h2')).includes('ปาย'), 'Drill-down อำเภอไปหน่วยบริการ');
  const dl = async (sel, name) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click(sel)]); const p = path.join(shots, d.suggestedFilename()); await d.saveAs(p); check(fs.statSync(p).size > 100, name + ' (' + d.suggestedFilename() + ', ' + fs.statSync(p).size + ' bytes)'); return p; };
  await dl('[data-x="xlsx:tFac"]', 'ส่งออก Excel ตาราง');
  const c = fs.readFileSync(await dl('[data-x="csv:tFac"]', 'ส่งออก CSV'));
  check(c[0] === 0xEF && c[1] === 0xBB && c[2] === 0xBF, 'CSV มี BOM');
  check(/อัปเดตล่าสุด ณ วัน\S+ \d+ \S+ 25\d\d เวลา \d\d:\d\d น\./.test(c.toString()) && !c.toString().includes('Person: HDC'), 'CSV มีเวลาอัปเดตล่าสุดและแหล่งข้อมูล');
  { const box = 'div.tools:has([data-x="csv:tFac"])';
    const f = await dl(box + ' .tp-png', 'ปุ่ม PNG ของตาราง'); const t = fs.readFileSync(f);
    check(t.readUInt32BE(16) === 3840 && t.readUInt32BE(20) === 2160, 'PNG ตาราง 3840×2160'); fs.copyFileSync(f, path.join(shots, 'table-export.png')); }
  await dl('[data-x="json:tFac"]', 'ส่งออก JSON');
  const g = fs.readFileSync(await dl('[data-png="cF1"]', 'ส่งออกกราฟ PNG'));
  check(g.readUInt32BE(16) === 3840 && g.readUInt32BE(20) === 2160, 'กราฟ PNG 3840×2160');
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
  check(await page.locator('.op-card [data-png]').count() === await page.locator('.op-card canvas').count(), 'กราฟใน One Page มีปุ่ม PNG ครบ');
  await dl('[data-png="oU"]', 'กราฟใน One Page เป็น PNG');
  await page.evaluate(() => { location.hash = 'facility'; }); await page.waitForSelector('#cF1'); await page.waitForTimeout(300);
  fs.copyFileSync(await dl('[data-png="cF1"]', 'กราฟหน่วยบริการทั้งหมดเป็น PNG'), path.join(shots, 'chart-long.png'));
  const uncovered = [];
  for (const tab of tabs) { await page.evaluate(t => { location.hash = t; }, tab); await page.waitForTimeout(250);
    uncovered.push(...await page.evaluate(t => [...document.querySelectorAll('#content canvas')].filter(c => !document.querySelector('#content [data-png="' + c.id + '"]')).map(c => t + ':' + c.id), tab)); }
  check(uncovered.length === 0, 'กราฟทุกตัวทุกแท็บมีปุ่ม PNG ' + uncovered.join(' '));
  await page.evaluate(() => { location.hash = 'onepage'; }); await page.waitForSelector('#vLayout');
  await page.selectOption('#vLayout', 'a4p'); await page.waitForSelector('#onepage.a4p');
  const a4 = fs.readFileSync(await dl('[data-op="hd"]', 'One Page แนวตั้งเป็น PNG'));
  check(a4.readUInt32BE(16) === 1920 && a4.readUInt32BE(20) === 1080, 'รูปจากรูปแบบ A4 ก็เป็น 16:9');
  await page.selectOption('#vLayout', 'p169');
  { const ds = JSON.parse(fs.readFileSync(path.join(root, 'docs/data/public-summary.json'), 'utf8')); ds.published_at = '2026-12-30T09:20:00+07:00'; ds.fetched_at = '2026-12-30T09:15:00+07:00';
    await page.evaluate(() => { location.hash = 'facility'; }); await page.waitForTimeout(300);
    await page.route('**/data/public-summary.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ds) }));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(800);
    check(await page.evaluate(() => !document.getElementById('metaBox').textContent.includes('อัปเดตล่าสุด') && document.getElementById('dataDate').textContent.includes('09:15') && !document.getElementById('metaBox').textContent.includes('ข้อมูล ณ วันที่') && window.TablePNG.stamp() === 'อัปเดตล่าสุด ณ วันพุธที่ 30 ธันวาคม 2569 เวลา 09:15 น.' && location.hash === '#facility'), 'ข้อมูลชุดใหม่เปลี่ยนเวลาอัปเดต (เวลาดึงข้อมูล) เองทั้งหัวเว็บและไฟล์ส่งออก');
    await page.unroute('**/data/public-summary.json*'); }
  await page.setViewportSize({ width: 390, height: 800 }); await page.evaluate(() => { location.hash = 'exec'; }); await page.waitForTimeout(500);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'หน้าจอมือถือไม่ล้นแนวนอน');
  await page.screenshot({ path: path.join(shots, 'mobile.png') });
  if (fs.existsSync(path.join(root, 'dist/Health_Checkup_2570_Dashboard.html'))) {
    await page.goto(base + 'dist/Health_Checkup_2570_Dashboard.html'); await page.waitForSelector('#igShot');
    check(true, 'ไฟล์ HTML เดียวเปิดได้');
  }
  const gate = await ctx.newPage(); gate.on('pageerror', e => errors.push(e.message));
  await gate.route('**/data/site-status-province.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ open: false, message: 'ทดสอบข้อความ' }) }));
  for (const [w, h, name] of [[1440, 900, 'maintenance.png'], [390, 844, 'maintenance-mobile.png']]) {
    await gate.setViewportSize({ width: w, height: h }); await gate.goto(base); await gate.waitForSelector('#sg h1');
    check(await gate.evaluate(() => document.querySelector('.sg-admin').href.startsWith('https://script.google.com/') && document.querySelector('.sg-msg').textContent === 'ทดสอบข้อความ' && !document.querySelector('.cat-btn')?.offsetParent && document.documentElement.scrollWidth <= innerWidth), 'หน้าปิดปรับปรุง มีข้อความและลิงก์ผู้ดูแล ' + w + 'px');
    await gate.screenshot({ path: path.join(shots, name) });
  }
  // ผู้ดูแลที่ระบบสมาชิกยืนยันแล้วดูได้ขณะปิด; โทเคนที่เซิร์ฟเวอร์ไม่รับยังเห็นหน้าปิด
  for (const admin of [true, false]) {
    await gate.route('https://script.google.com/**', r => { const b = JSON.parse(r.request().postData() || '{}'); r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(b.action === 'enter' ? { ok: true, session: 't' } : { ok: true, admin }) }); });
    await gate.evaluate(() => localStorage.removeItem('ms-v2-session'));
    await gate.goto('about:blank'); await gate.goto(base + '#admin=abc123');
    await gate.waitForSelector(admin ? '#sg-badge' : '#sg h1');
    check(await gate.evaluate(a => !location.hash.includes('admin=') && !!document.getElementById('sg') === !a, admin), admin ? 'ผู้ดูแลดูได้ขณะปิดปรับปรุง' : 'ผู้ที่ไม่ใช่ผู้ดูแลยังเห็นหน้าปิดปรับปรุง');
    await gate.unroute('https://script.google.com/**');
  }
  await gate.evaluate(() => localStorage.removeItem('ms-v2-session'));
  // บังคับล็อกอิน: login_required = true แสดงหน้าล็อกอิน; false หรือไม่มีฟิลด์เข้าได้สาธารณะ
  for (const need of [true, false]) {
    await gate.unroute('**/data/site-status-province.json*');
    await gate.route('**/data/site-status-province.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ open: true, login_required: need }) }));
    await gate.goto(base); await gate.waitForSelector('#igShot', { state: 'attached' }); await gate.waitForTimeout(800);
    check(await gate.evaluate(n => !!document.querySelector('#au input[name=password]') === n, need), need ? 'บังคับล็อกอินแล้วแสดงหน้าล็อกอิน' : 'ไม่บังคับล็อกอิน เข้าดูได้สาธารณะ');
    if (need) {
      await gate.screenshot({ path: path.join(shots, 'login-required.png') });
      // ยืนยันตัวตน 2 ชั้น: ครั้งแรกต้องแสดง QR ที่วาดในเครื่อง (เซิร์ฟเวอร์จำลอง ค่าลับสมมติ)
      await gate.route('https://script.google.com/**', r => r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, need: 'setup', secret: 'A'.repeat(32), uri: 'otpauth://totp/test?secret=' + 'A'.repeat(32), message: 'ตั้งค่า' }) }));
      await gate.fill('#au input[name=email]', 'a@test.local'); await gate.fill('#au input[name=password]', 'x'); await gate.click('#au .au-go');
      await gate.waitForSelector('#au .au-qr img');
      check(await gate.evaluate(() => document.querySelector('#au .au-qr img').src.startsWith('data:image/') && !!document.querySelector('#au input[name=code]')), 'ล็อกอิน 2 ชั้นแสดง QR และช่องกรอกรหัส');
      check(await gate.locator('#au .au-apps a[href*="play.google.com"], #au .au-apps a[href*="apps.apple.com"]').count() === 2, 'การ์ดล็อกอินมีลิงก์ดาวน์โหลด Google Authenticator');
      check(await gate.locator('#au-2fa').count() === 0, 'ไม่มีปุ่มยืนยันตัวตน 2 ชั้นในแถบเครื่องมือ');
      await gate.unroute('https://script.google.com/**');
    }
  }
  // ปิดทีละแท็บ: hidden_tabs ซ่อนเมนู ลิงก์ตรงย้ายไปแท็บแรกที่เปิด; ปิดครบแสดงข้อความ
  const pages = ['rmonitor', 'rexec', 'monitor', 'exec', 'agex', 'agetype', 'exec2', 'region', 'district', 'facility', 'ranking', 'type', 'trend', 'age', 'gender', 'status', 'cross', 'onepage', 'data', 'quality'];
  const withHidden = async (list, hash) => {
    await gate.unroute('**/data/site-status-province.json*');
    await gate.route('**/data/site-status-province.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ open: true, hidden_tabs: list }) }));
    await gate.goto('about:blank'); await gate.goto(base + hash); await gate.waitForSelector('#content section, #content .state-box:not(:has-text("กำลังโหลด"))'); await gate.waitForTimeout(300);
    return gate.evaluate(() => ({ hash: location.hash, tab: document.body.getAttribute('data-tab'), cats: document.querySelectorAll('#catRow a').length, links: [...document.querySelectorAll('#nav a')].map(a => a.hash), text: document.getElementById('content').textContent, nav: !document.getElementById('nav').hidden }));
  };
  let t = await withHidden(['monitor', 'trend'], '#trend');
  check(t.tab === 'exec' && t.hash === '#exec' && t.cats === 8 && !t.links.includes('#monitor') && !t.links.includes('#trend'), 'แท็บที่ปิดถูกซ่อน ลิงก์ตรงย้ายไปแท็บแรกที่เปิด');
  t = await withHidden(pages, '#data');
  check(!t.nav && t.text.includes('ยังไม่มีแท็บที่เปิดให้ดู'), 'ปิดครบทุกแท็บแสดงข้อความแจ้ง');
  // ผู้ดูแลยังเห็นแท็บที่ปิด (ติดป้าย) และกดดูแบบคนทั่วไปได้
  await gate.route('https://script.google.com/**', r => r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, admin: true }) }));
  await gate.evaluate(() => localStorage.setItem('ms-v2-session', 't'));
  await withHidden(['exec2', 'region'], '#exec2');
  check(await gate.locator('#subRow .off-mark').count() === 2 && await gate.isVisible('#viewAs'), 'ผู้ดูแลเห็นแท็บที่ปิดพร้อมป้าย "ปิด"');
  await gate.click('#viewAs');
  check(await gate.locator('#subRow a[href="#exec2"], #subRow a[href="#region"]').count() === 0, 'ดูแบบคนทั่วไปแล้วแท็บที่ปิดหายไป');
  await gate.unroute('https://script.google.com/**');
  await gate.evaluate(() => { localStorage.removeItem('ms-v2-session'); sessionStorage.clear(); });
  // แท็บที่ต้อง log in: คนทั่วไปเห็นการ์ดเข้าสู่ระบบ; สมาชิกได้ชุดข้อมูลเต็มจากหลังบ้านและดูได้
  await gate.unroute('**/data/site-status-province.json*');
  await gate.route('**/data/site-status-province.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ open: true, login_tabs: ['trend'] }) }));
  const openTab = async hash => { await gate.goto('about:blank'); await gate.goto(base + hash); await gate.waitForSelector('#content section'); await gate.waitForTimeout(800); };
  await openTab('#trend');
  check(await gate.isVisible('#lockLogin') && await gate.locator('#content canvas').count() === 0 && await gate.locator('#au').count() === 0, 'แท็บที่ต้อง log in แสดงการ์ดเข้าสู่ระบบแก่คนทั่วไป');
  await gate.click('#lockLogin');
  check(await gate.locator('#au input[name=password]').count() === 1, 'กดเข้าสู่ระบบแล้วเปิดหน้าต่างล็อกอิน');
  const full = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'docs', 'data', 'public-summary.json'), 'utf8'));
  let asked = 0;
  await gate.route('https://script.google.com/**', r => {
    const action = (r.request().postData() || '').includes('"data"') ? 'data' : 'whoami';
    if (action === 'data') asked++;
    r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(action === 'data' ? { ok: true, summary: full, admin: false, name: 'ทดสอบ ระบบ' } : { ok: true, admin: false, name: 'ทดสอบ ระบบ' }) });
  });
  await gate.evaluate(() => localStorage.setItem('ms-v2-session', 't'));
  await openTab('#trend');
  check(asked >= 1 && await gate.locator('#lockLogin').count() === 0 && await gate.locator('#content canvas').count() > 0 && await gate.locator('#au-out').count() === 1, 'สมาชิกโหลดชุดข้อมูลจากหลังบ้านและดูแท็บได้');
  check((await gate.textContent('#au-user')).includes('ทดสอบ ระบบ'), 'แสดงชื่อผู้ที่เข้าสู่ระบบบนหน้าเว็บ');
  await gate.screenshot({ path: path.join(shots, 'member-name.png') });
  await gate.unroute('https://script.google.com/**');
  await gate.evaluate(() => localStorage.removeItem('ms-v2-session'));
  await gate.unroute('**/data/site-status-province.json*');
  await gate.goto('about:blank'); await gate.goto(base); await gate.waitForSelector('#igShot');
  check(await gate.evaluate(() => !document.getElementById('sg')), 'เปิดเว็บแล้วแสดง Dashboard ตามปกติ');
  await gate.close();
  check(errors.length === 0, 'ไม่มี error ใน console ' + errors.slice(0, 5).join(' | '));
  await browser.close(); srv.close();
  console.log(`\nผ่าน ${pass} ไม่ผ่าน ${fail}`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
