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
var SITES = { province: 'docs/data/site-status-province.json', maesariang: 'docs/data/site-status-maesariang.json', 'maesariang-v2': 'docs/data/site-status-maesariang-v2.json' };
function siteStatus_() {
  var saved = JSON.parse(prop_('SITE_STATUS') || '{}'), out = {};
  Object.keys(SITES).forEach(function (k) {
    var s = saved[k] || { open: true, message: '', updated_at: '' };
    s.login_required = s.login_required === true; // ค่าเริ่มต้น: เข้าได้สาธารณะ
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
