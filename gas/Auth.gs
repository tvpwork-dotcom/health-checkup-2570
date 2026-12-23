/** ตรวจสิทธิ์ฝั่งเซิร์ฟเวอร์: ทุกฟังก์ชัน api* ต้องเรียก requireAdmin_() ก่อน */
function currentEmail_() {
  try { return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase(); } catch (e) { return ''; }
}
function adminEmails_() {
  return String(prop_('ADMIN_EMAILS') || '').toLowerCase().split(/[,;\s]+/).filter(Boolean);
}
function requireAdmin_() {
  var email = currentEmail_();
  if (!email || adminEmails_().indexOf(email) < 0) throw new Error('ไม่มีสิทธิ์ผู้ดูแลระบบ');
  return email;
}
/** ฟังก์ชันที่รันได้เฉพาะเจ้าของสคริปต์จากตัวแก้ไข */
function requireOwner_() {
  var a = currentEmail_(), o = '';
  try { o = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { o = ''; }
  if (!a || a !== o) throw new Error('รันได้เฉพาะเจ้าของสคริปต์จากตัวแก้ไขสคริปต์');
  return o;
}
