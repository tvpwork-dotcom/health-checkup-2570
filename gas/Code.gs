function doGet(e) {
  if (e && e.parameter && e.parameter.api === 'public') return publicJson_();
  var email = currentEmail_();
  if (!email || adminEmails_().indexOf(email) < 0) {
    return HtmlService.createHtmlOutput('<meta charset="utf-8"><p>ไม่มีสิทธิ์เข้าถึงหน้าผู้ดูแล กรุณาล็อกอินด้วยบัญชีที่ได้รับสิทธิ์</p>').setTitle('ไม่มีสิทธิ์');
  }
  return HtmlService.createHtmlOutputFromFile('Admin').setTitle('ผู้ดูแล - ' + APP_NAME).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function publicJson_() {
  var out = JSON.stringify({ error: 'public api disabled or no data' });
  if (config_().PUBLIC_API_ENABLED === 'TRUE' && prop_('PUBLISHED_BATCH_ID')) out = loadChunks_('SNAPSHOT', prop_('PUBLISHED_BATCH_ID'));
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}
function apiStatus() {
  var user = requireAdmin_();
  return {
    user: user, published: prop_('PUBLISHED_BATCH_ID') || '', github: !!(prop_('GITHUB_TOKEN') && prop_('GITHUB_REPO')), sheet: ss_().getUrl(),
    batches: batches_().reverse().slice(0, 20), master: loadMaster_(),
    log: rows_('UPDATE_LOG').slice(-30).reverse().map(function (r) { return r.map(String); }),
    collector: HtmlService.createHtmlOutputFromFile('Collector').getContent()
  };
}
/** สถานะเปิด/ปิดการเผยแพร่ของแต่ละเว็บ ไฟล์สถานะอยู่ใน repo จังหวัดทั้งหมด */
var SITES = { province: 'docs/data/site-status-province.json', maesariang: 'docs/data/site-status-maesariang.json', 'maesariang-v2': 'docs/data/site-status-maesariang-v2.json', statement: 'docs/data/site-status-statement.json' };
/* รายการแท็บของแต่ละเว็บ [รหัส, ชื่อ] ใช้ทำสวิตช์ปิดทีละแท็บ (ดู SPEC-tabs.md); 'a/b' = เมนูย่อย */
var SITE_TABS = (function () {
  var periods = [['range', 'ตามช่วงเวลาที่เลือก'], ['week', 'รายสัปดาห์'], ['month', 'รายเดือน'], ['quarter', 'รายไตรมาส'], ['half', 'ราย 6 เดือน']];
  function group(id, name, subs) { return [[id, name]].concat(subs.map(function (s) { return [id + '/' + s[0], name + ' › ' + s[1]]; })); }
  return {
    province: [['monitor', 'Monitor ผลการดำเนินงาน'], ['exec', 'ภาพรวมจังหวัด'], ['rmonitor', 'Monitor ผลการดำเนินงานเขต1'], ['rexec', 'ภาพรวมเขต1'], ['age', 'ช่วงอายุ'], ['agex', 'ภาพรวมกลุ่มอายุจังหวัด'], ['agetype', 'ภาพรวมกลุ่มอายุแยกประเภทหน่วยบริการ'], ['trend', 'แนวโน้ม'],
      ['district', '7 อำเภอ'], ['facility', 'หน่วยบริการในอำเภอ'], ['ranking', 'จัดอันดับทั้งจังหวัด'], ['type', 'ประเภทหน่วยบริการ'], ['gender', 'เพศ'], ['status', 'สถานะลงทะเบียน'], ['cross', 'หลายมิติ'],
      ['onepage', 'รายงานผู้บริหาร'], ['data', 'ฐานข้อมูลและส่งออก'], ['quality', 'คุณภาพข้อมูลและประวัติ'], ['exec2', 'ภาพรวมแม่ฮ่องสอน_v2'], ['region', 'เปรียบเทียบระดับเขต'], ['population', 'ลิงก์ Dashboard ข้อมูลประชากร']],
    maesariang: [['perf', 'Monitor ผลการดำเนินงาน'], ['monitor', 'ภาพรวมกำกับติดตาม'], ['onepage', 'สรุปผู้บริหาร One Page'], ['compare', 'เทียบจังหวัดและเขต'], ['trend', 'แนวโน้ม'], ['demography', 'อายุและเพศ'], ['status', 'การยกเลิก'], ['facility', 'หน่วยบริการ'], ['data', 'ข้อมูลและคุณภาพ']],
    'maesariang-v2': [].concat(group('overview', 'ภาพรวม', [['summary', 'สรุปภาพรวม']]), group('perf', 'Monitor ผลการดำเนินงาน', [['calendar', 'ปฏิทิน']]),
      group('result', 'ผลการดำเนินงาน', [['district', 'เปรียบเทียบอำเภอ'], ['age', 'กลุ่มอายุ เปรียบเทียบอำเภอ']]), group('monitor', 'Monitor ตามช่วงเวลา', periods),
      group('coverage', 'Monitor ความครอบคลุม', [['unit', 'รายหน่วยบริการ'], ['age', 'รายกลุ่มอายุ']]), group('trend', 'แนวโน้มผลการดำเนินงาน', periods), group('covtrend', 'แนวโน้มความครอบคลุม', periods),
      [['population', 'ลิงก์ Dashboard ข้อมูลประชากร']]),
    statement: (function () {
      var subs = [['overview', 'ภาพรวม'], ['trend', 'แนวโน้ม'], ['compare', 'เปรียบเทียบ รพ.'], ['fund', 'กองทุนย่อย'], ['multi', 'วิเคราะห์หลายมิติ'], ['quality', 'ตรวจสอบและส่งออก']];
      return group('claim', 'สรุปชดเชยจากยอดคำนวณ (Claim)', subs).concat(group('statement', 'สรุปการชดเชยค่าบริการ Statement', subs));
    })()
  };
})();
/* เว็บที่หน้าเว็บรองรับ "ต้อง log in" รายแท็บ (ฟิลด์ login_tabs ในไฟล์สถานะ) */
var LOGIN_TAB_SITES = ['province', 'maesariang-v2', 'statement'];
function apiSiteTabs() { requireAdmin_(); return SITE_TABS; }
/** บันทึกแท็บที่ปิด และแท็บที่ต้อง log in ของเว็บหนึ่ง (ว่างทั้งคู่ = สาธารณะทุกแท็บ); แท็บหนึ่งอยู่ได้ลิสต์เดียว ถ้าซ้ำถือว่าปิด
 *  ไม่ส่ง login (หน้าเดิม) = คงรายการ log in เดิมไว้ */
function apiSetTabs(site, hidden, login) {
  var user = requireAdmin_();
  if (!SITE_TABS.hasOwnProperty(site) || !Array.isArray(hidden)) throw new Error('ข้อมูลแท็บไม่ถูกต้อง');
  var ids = SITE_TABS[site].map(function (t) { return t[0]; });
  var keep = login === undefined || login === null;
  if (!keep && !Array.isArray(login)) throw new Error('ข้อมูลแท็บไม่ถูกต้อง');
  if (hidden.concat(keep ? [] : login).some(function (h) { return ids.indexOf(h) < 0; })) throw new Error('ไม่รู้จักแท็บที่เลือก');
  if (!keep && login.length && LOGIN_TAB_SITES.indexOf(site) < 0) throw new Error('เว็บนี้ยังไม่รองรับการตั้งให้ log in รายแท็บ');
  var list = ids.filter(function (id) { return hidden.indexOf(id) >= 0; });
  var note = 'ตั้งแท็บ ' + site + ' ปิด: ' + (list.join(', ') || 'ไม่มี');
  return saveSite_(user, site, function (state) {
    var wanted = keep ? state.login_tabs || [] : login;
    state.hidden_tabs = list;
    if (LOGIN_TAB_SITES.indexOf(site) >= 0) state.login_tabs = ids.filter(function (id) { return wanted.indexOf(id) >= 0 && list.indexOf(id) < 0; });
  }, note + (keep || !login.length ? '' : ' · ต้อง log in: ' + login.join(', ')), 'TABS');
}
function siteStatus_() {
  var saved = JSON.parse(prop_('SITE_STATUS') || '{}'), out = {};
  Object.keys(SITES).forEach(function (k) {
    var s = saved[k] || { open: true, message: '', updated_at: '' };
    /* เว็บชดเชยต้อง log in เสมอ (หลังบ้านข้อมูลตรวจซ้ำ) */
    if (k === 'statement' && !saved[k]) { s.login_required = true; s.login_tabs = SITE_TABS.statement.map(function (t) { return t[0]; }); }
    s.login_required = s.login_required === true; // ค่าเริ่มต้น: เข้าได้สาธารณะ
    s.hidden_tabs = s.hidden_tabs || [];
    if (LOGIN_TAB_SITES.indexOf(k) >= 0) s.login_tabs = s.login_tabs || [];
    out[k] = s;
  });
  return out;
}
function apiSiteStatus() { requireAdmin_(); return siteStatus_(); }
function apiSetSite(site, open, message) {
  var user = requireAdmin_();
  if (typeof open !== 'boolean') throw new Error('สถานะต้องเป็น true หรือ false');
  return saveSite_(user, site, function (state) {
    state.open = open;
    state.message = String(message || '').trim().slice(0, 300);
  }, (open ? 'เปิดเว็บไซต์ ' : 'ปิดปรับปรุง ') + site, open ? 'OPEN' : 'CLOSED');
}
/** บังคับล็อกอินก่อนดูเว็บ (หน้าเว็บอ่านฟิลด์ login_required จากไฟล์สถานะ) */
function apiSetLogin(site, required) {
  var user = requireAdmin_();
  if (typeof required !== 'boolean') throw new Error('สถานะต้องเป็น true หรือ false');
  return saveSite_(user, site, function (state) { state.login_required = required; },
    (required ? 'บังคับล็อกอิน ' : 'เลิกบังคับล็อกอิน ') + site, required ? 'LOGIN_ON' : 'LOGIN_OFF');
}
/** เขียนไฟล์ขึ้น GitHub ให้สำเร็จก่อนจึงบันทึกสถานะ; อ่านสถานะเดิมภายใต้ lock เพื่อไม่ให้สองคำสั่งทับกัน */
function saveSite_(user, site, change, note, action) {
  if (!Object.prototype.hasOwnProperty.call(SITES, site)) throw new Error('ชื่อเว็บไซต์ไม่ถูกต้อง');
  if (!prop_('GITHUB_TOKEN') || !prop_('GITHUB_REPO')) throw new Error('ยังไม่ตั้งค่า GitHub จึงเปลี่ยนสถานะเว็บไม่ได้');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('ระบบกำลังทำงานอื่นอยู่ กรุณาลองใหม่');
  try {
    var all = siteStatus_(), state = all[site];
    change(state);
    state.updated_at = Utilities.formatDate(new Date(), 'Asia/Bangkok', "yyyy-MM-dd'T'HH:mm:ss") + '+07:00';
    var res = githubPut_(JSON.stringify(state), '[site] ' + note, SITES[site]);
    if (!res.ok) throw new Error('เขียนสถานะขึ้น GitHub ไม่สำเร็จ (' + res.message + ') สถานะเว็บไม่เปลี่ยน');
    PropertiesService.getScriptProperties().setProperty('SITE_STATUS', JSON.stringify(all));
    log_('', user, 'SITE', action, site);
    return all;
  } finally { lock.releaseLock(); }
}
function apiImport(text) { return importRaw_(requireAdmin_(), String(text || '')); }
/** ตาราง Period/Daily จาก Excel หรือ CSV ที่หน้าเว็บแปลงเป็นอาร์เรย์แล้ว */
function apiImportRows(periodRows, dailyRows) {
  var user = requireAdmin_();
  var raw;
  try { raw = HCCore.fromRows(periodRows, dailyRows || null); } catch (e) { return { ok: false, errors: [e.message] }; }
  return importRaw_(user, JSON.stringify(raw));
}
function apiPublish(batchId, force) { return publish_(requireAdmin_(), String(batchId), force === true); }
function apiSaveFacility(f) {
  var user = requireAdmin_();
  var code = String((f && f.code) || '').trim();
  if (!/^\d{5}$/.test(code)) throw new Error('HCODE ต้องเป็นตัวเลข 5 หลัก');
  if (HCCore.DISTRICTS.indexOf(f.district) < 0) throw new Error('อำเภอไม่ถูกต้อง');
  var list = loadMaster_().filter(function (m) { return m.code !== code; });
  list.push({ code: code, name: String(f.name || '').slice(0, 200), type: f.type === 'โรงพยาบาล' ? 'โรงพยาบาล' : 'รพ.สต.', district: f.district, note: String(f.note || '').slice(0, 200) });
  list.sort(function (a, b) { return a.code < b.code ? -1 : 1; });
  saveMaster_(list);
  log_('', user, 'MASTER', 'SAVED', code);
  return 'บันทึก ' + code + ' แล้ว';
}
function apiSchedule(hour) { requireAdmin_(); return setSchedule_(hour === '' || hour === null ? null : Number(hour)); }
function apiBackup() {
  var user = requireAdmin_();
  var name = 'สำรอง HC2570 ' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HHmm');
  var copy = ss_().copy(name);
  log_('', user, 'BACKUP', 'OK', copy.getUrl());
  return copy.getUrl();
}
