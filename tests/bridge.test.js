// ทดสอบการส่งข้อมูลข้ามหน้าต่าง: ตัวดึงข้อมูล (Doctor Assist จำลอง) -> หน้าผู้ดูแลใน iframe (GAS จำลอง)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), assert = require('node:assert');
const root = path.join(__dirname, '..');
const snap = require('../data/health-checkup-raw-20261223.json');
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const context = await browser.newContext();
  const units = snap.entities.filter(e => e.level === 'unit'), provs = snap.entities.filter(e => e.level === 'province');
  const reply = e => ({ result: { as_of: 'x', registered: e.registered, gender: e.gender, age_groups: e.age_groups, trend: { days: e.days } } });
  const mock = `<script>window.calls=[];window.google={script:{run:{withSuccessHandler(ok){return{withFailureHandler(){return new Proxy({},{get:(_,fn)=>(...a)=>{calls.push([fn,a[0]]);const R={apiStatus:{user:'a@b',published:'',github:true,sheet:'#',batches:[],master:[],log:[]},apiImport:{ok:true,batch_id:'B1',preview:{start:'a',end:'b',fetched_at:'c',province:{total:1,cancelled:0},region:2,units:1,missing:0,districts:[['ปาย',1]],checks:[]}}};setTimeout(()=>ok(R[fn]),1)}})}}}}}};</script>`;
  await context.route(/.*/, r => {
    const u = new URL(r.request().url()), q = u.searchParams;
    const html = body => r.fulfill({ contentType: 'text/html; charset=utf-8', body });
    const json = body => r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
    if (u.hostname === 'script.google.com') return html('<iframe src="https://abc-script.googleusercontent.com/admin" style="width:100%;height:600px"></iframe>');
    if (u.hostname === 'abc-script.googleusercontent.com') return html(fs.readFileSync(path.join(root, 'gas/Admin.html'), 'utf8').replace('<main>', '<main>' + mock));
    if (u.hostname !== 'doctor-assist.moph.go.th') return r.fulfill({ contentType: 'text/javascript', body: '' });
    if (u.pathname.endsWith('/areas')) return json({ result: { provinces: provs.map(p => ({ name: p.name, area: '01' })) } });
    if (u.pathname.endsWith('/hospitals')) return json({ result: units.map(x => ({ code: x.code, name: x.name, category: x.category, province: 'แม่ฮ่องสอน' })) });
    if (u.pathname.endsWith('/checkup-dashboard')) return json(reply(q.get('area') ? snap.entities[0] : q.get('province') ? provs.find(p => p.name === q.get('province')) : units.find(x => x.code === q.get('hospital_code'))));
    return html('<button id="go">go</button>');
  });
  const page = await context.newPage();
  await page.goto('https://doctor-assist.moph.go.th/dashboard/health-check');
  await page.evaluate(code => { document.getElementById('go').onclick = () => (0, eval)(code); }, fs.readFileSync(path.join(root, 'tools/collector.js'), 'utf8'));
  const [admin] = await Promise.all([context.waitForEvent('page'), page.click('#go')]);
  await admin.waitForSelector('iframe');
  const frame = await (await admin.$('iframe')).contentFrame();
  await frame.waitForSelector('#preview button', { timeout: 30000 });
  const calls = await frame.evaluate(() => window.calls);
  const imports = calls.filter(c => c[0] === 'apiImport');
  assert.strictEqual(imports.length, 1);
  assert.strictEqual(JSON.parse(imports[0][1]).entities.length, snap.entities.length);
  assert.ok(!calls.some(c => c[0] === 'apiPublish'), 'ต้องไม่เผยแพร่เอง');
  await page.waitForFunction(() => document.body.textContent.includes('ส่งเข้าหน้าผู้ดูแลแล้ว'));
  console.log('ผ่าน ส่งข้อมูลจาก Doctor Assist เข้าหน้าผู้ดูแล (จำลอง)');
  await browser.close();
})().catch(e => { console.error('ไม่ผ่าน', e.message); process.exit(1); });
