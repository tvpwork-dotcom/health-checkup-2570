/** รันครั้งเดียวจากตัวแก้ไขสคริปต์ (รันซ้ำได้ ไม่ลบข้อมูลเดิม) */
function setupSystem() {
  var owner = requireOwner_();
  var id = prop_('SPREADSHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('HEALTH CHECKUP 2570 แม่ฮ่องสอน - ฐานข้อมูล');
  props_().setProperty('SPREADSHEET_ID', ss.getId());
  Object.keys(HEADERS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]);
      sh.setFrozenRows(1);
    }
  });
  ['MASTER_FACILITY', 'FACT_REGISTRATION_DAILY', 'FACT_REGISTRATION_SNAPSHOT', 'FACT_AGE_GROUP', 'FACT_GENDER'].forEach(function (name) {
    ss.getSheetByName(name).getRange('A:E').setNumberFormat('@'); // HCODE เป็นข้อความ
  });
  if (ss.getSheetByName('CONFIG').getLastRow() < 2) {
    replaceRows_('CONFIG', [['KEEP_BATCHES', '15', 'จำนวนชุดข้อมูลที่เก็บไว้ย้อนกลับ'], ['STALE_HOURS', '30', 'แจ้งเตือนเมื่อข้อมูลเผยแพร่เก่ากว่านี้ (ชั่วโมง)'], ['PUBLIC_API_ENABLED', 'FALSE', 'TRUE = เปิด ?api=public ให้อ่าน JSON ที่เผยแพร่แล้ว']]);
  }
  if (ss.getSheetByName('MASTER_FACILITY').getLastRow() < 2) saveMaster_(MASTER_SEED);
  replaceRows_('MASTER_REGION', [['01', 'เขตสุขภาพที่ 1']]);
  replaceRows_('MASTER_PROVINCE', [['58', 'แม่ฮ่องสอน', '01']]);
  replaceRows_('MASTER_DISTRICT', HCCore.DISTRICTS.map(function (d) { return [d, 'แม่ฮ่องสอน']; }));
  replaceRows_('DATA_DICTIONARY', [
    ['gross_registration', 'ยอดลงทะเบียนก่อนหักยกเลิก'], ['cancellation', 'ยอดยกเลิก (ว่าง = ต้นทางไม่ให้ข้อมูล)'],
    ['net_registration', 'gross_registration - cancellation'], ['hcode', 'รหัสหน่วยบริการ 5 หลัก เก็บเป็นข้อความ'],
    ['data_status', 'VERIFIED = อ่านจากต้นทาง, PARTIAL = วันยังไม่จบ, MISSING = ไม่ปรากฏในต้นทาง']]);
  var admins = adminEmails_();
  if (admins.indexOf(owner) < 0) props_().setProperty('ADMIN_EMAILS', admins.concat(owner).join(','));
  Logger.log('ฐานข้อมูล: ' + ss.getUrl());
}
/** แก้อีเมลแล้วกด Run (ห้ามบันทึกอีเมลจริงขึ้น GitHub) */
function editorAddAdmin() {
  requireOwner_();
  var email = 'admin@example.go.th';
  props_().setProperty('ADMIN_EMAILS', adminEmails_().concat(email).join(','));
}
