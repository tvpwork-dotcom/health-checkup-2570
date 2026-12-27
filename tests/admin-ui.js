// เปิดหน้าผู้ดูแลกับ google.script.run จำลอง ตรวจว่าโหลด นำเข้า และเผยแพร่เรียกถูกฟังก์ชัน
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  await page.route(/^https:/, r => r.fulfill({ contentType: 'text/javascript', body: r.request().url().includes('xlsx') ? fs.readFileSync(path.join(__dirname, '../node_modules/xlsx/dist/xlsx.full.min.js')) : '' }));
  const mock = `<script>window.calls=[];window.google={script:{run:{withSuccessHandler(ok){return{withFailureHandler(){return new Proxy({},{get:(_,fn)=>(...a)=>{calls.push(fn);const R={apiSiteTabs:{province:[['trend','แนวโน้ม'],['age','ช่วงอายุ']],maesariang:[['perf','Monitor']],'maesariang-v2':[['result','ผลการดำเนินงาน'],['result/age','ผลการดำเนินงาน › อายุ']]},apiSetTabs:{'maesariang-v2':{open:true,message:'',updated_at:'',login_tabs:[],hidden_tabs:[]},province:{open:false,message:'',updated_at:'',hidden_tabs:['trend']},maesariang:{open:false,message:'',updated_at:'',hidden_tabs:[]}},apiSiteStatus:{'maesariang-v2':{open:true,message:'',updated_at:'',login_tabs:[]},province:{open:true,message:'',updated_at:''},maesariang:{open:false,message:'ปรับปรุง',updated_at:'2026-12-24T06:30:00+07:00'}},apiSetLogin:{'maesariang-v2':{open:true,login_required:false,message:'',updated_at:'',login_tabs:[]},province:{open:false,login_required:true,message:'',updated_at:''},maesariang:{open:false,login_required:false,message:'',updated_at:''}},apiSetSite:{'maesariang-v2':{open:true,message:'',updated_at:'',login_tabs:[]},province:{open:false,message:'',updated_at:''},maesariang:{open:false,message:'',updated_at:''}},apiStatus:{user:'a@b',published:'B1',github:false,sheet:'#',batches:[{batch_id:'B1',fetched_at:'2026-12-24T20:57:08+07:00',published_at:'2026-12-24T20:57:08+07:00',data_start:'2026-12-01',data_end:'2026-12-24'}],master:[],log:[],collector:'1'},apiImport:{ok:true,batch_id:'B1',preview:{start:'a',end:'b',fetched_at:'c',province:{total:1,cancelled:0},region:2,units:1,missing:0,districts:[['ปาย',1]],checks:[]}},apiPublish:{ok:true,message:'ok'}};setTimeout(()=>ok(R[fn]),1)}})}}}}}};</script>`;
  await page.setContent(fs.readFileSync(path.join(__dirname, '../gas/Admin.html'), 'utf8').replace('<main>', '<main>' + mock));
  await page.waitForFunction(() => document.getElementById('who').textContent.includes('a@b'));
  if (!(await page.textContent('#who')).includes('อัปเดตล่าสุด: 24')) errors.push('หัวหลังบ้านไม่แสดงเวลาอัปเดต ' + await page.textContent('#who'));
  await page.click('summary');
  await page.setInputFiles('#file', path.join(__dirname, '../data/health-checkup-raw-20261223.json'));
  await page.click('#import'); await page.waitForSelector('#preview button'); await page.click('#preview button');
  await page.waitForFunction(() => calls.includes('apiPublish'));
  await page.waitForSelector('.site[data-site=maesariang] .badge.off');
  await page.waitForSelector('.site[data-site=maesariang-v2] button');
  await page.click('.site[data-site=province] button');
  await page.waitForSelector('.site[data-site=province] .badge.off');
  await page.click('.site[data-site=province] button.lg');
  await page.waitForFunction(() => calls.includes('apiSetLogin') && document.querySelector('.site[data-site=province] .login .badge.off'));
  await page.click('#pages [data-page=tabs]');
  if (await page.locator('#tabSites .tabcard').count() !== 3 || await page.isVisible('#siteBox')) errors.push('แท็บ ระบบ ปิด-เปิด tab ไม่ครบ');
  await page.uncheck('#tabSites .tabcard[data-site=province] input[value=trend]');
  await page.click('#tabSites .tabcard[data-site=province] button');
  await page.waitForFunction(() => calls.includes('apiSetTabs') && document.querySelector('#tabSites .tabcard[data-site=province] .badge.off'));
  const v2 = '#tabSites .tabcard[data-site=maesariang-v2]';
  if (await page.locator(v2 + ' select').count() !== 2) errors.push('v2 ไม่มีตัวเลือก 3 แบบ');
  else { await page.selectOption(v2 + ' select[data-tab="result/age"]', 'login'); await page.click(v2 + ' button'); await page.waitForTimeout(200); }
  await page.click('#pages [data-page=main]');
  if (await page.locator('#links a[target=_blank]').count() !== 4) errors.push('ปุ่มลิงก์หน้าเว็บไม่ครบ');
  console.log(errors.length ? 'ไม่ผ่าน ' + errors.join() : 'ผ่าน หน้าผู้ดูแล (จำลอง): โหลด นำเข้า เผยแพร่');
  await browser.close(); process.exit(errors.length ? 1 : 0);
})();
