/**
 * ต้นทางต้องล็อกอินด้วย ProviderID จึงดึงอัตโนมัติจาก GAS ไม่ได้
 * งานประจำวันจึงตรวจอายุข้อมูลและส่งอีเมลเตือนผู้ดูแลให้อัปเดต
 */
function dailyCheck() {
  var id = prop_('PUBLISHED_BATCH_ID');
  var b = batches_().filter(function (x) { return x.batch_id === id; })[0];
  var limit = Number(config_().STALE_HOURS) || 30;
  var hours = b ? (Date.now() - new Date(b.fetched_at).getTime()) / 3600000 : Infinity;
  if (hours <= limit) { log_(id, 'trigger', 'CHECK', 'OK', 'ข้อมูลอายุ ' + Math.round(hours) + ' ชั่วโมง'); return; }
  var text = b ? 'ข้อมูล Dashboard ดึงล่าสุด ' + HCCore.thaiDateTime(b.fetched_at) : 'ยังไม่มีข้อมูลที่เผยแพร่';
  adminEmails_().forEach(function (to) {
    MailApp.sendEmail(to, '[HEALTH CHECKUP 2570] ถึงเวลาอัปเดตข้อมูล', text + '\nเปิดหน้าผู้ดูแล: ' + ScriptApp.getService().getUrl());
  });
  log_(id, 'trigger', 'CHECK', 'STALE', text);
}
function setSchedule_(hour) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyCheck') ScriptApp.deleteTrigger(t); });
  if (hour === null) return 'ปิดการแจ้งเตือนแล้ว';
  if (!(hour >= 0 && hour <= 23)) throw new Error('ชั่วโมงต้องเป็น 0-23');
  ScriptApp.newTrigger('dailyCheck').timeBased().atHour(hour).everyDays(1).inTimezone('Asia/Bangkok').create();
  return 'ตั้งตรวจทุกวันช่วง ' + hour + ':00 น.';
}
