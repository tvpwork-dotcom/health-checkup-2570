var CHUNK = 45000;
function rows_(name) {
  var v = sheet_(name).getDataRange().getValues();
  return v.length > 1 ? v.slice(1) : [];
}
function fit_(name, rows) {
  var n = HEADERS[name].length;
  return rows.map(function (r) {
    var o = [];
    for (var i = 0; i < n; i++) {
      var v = r[i] === undefined || r[i] === null ? '' : r[i];
      o.push(typeof v === 'string' && /^[=+\-@]/.test(v) && !/^\+07/.test(v) ? "'" + v : v);
    }
    return o;
  });
}
function replaceRows_(name, rows) {
  var sh = sheet_(name), h = HEADERS[name];
  sh.clearContents();
  sh.getRange(1, 1, 1, h.length).setValues([h]);
  if (rows.length) sh.getRange(2, 1, rows.length, h.length).setValues(fit_(name, rows));
}
function appendRows_(name, rows) {
  if (!rows.length) return;
  var sh = sheet_(name);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, HEADERS[name].length).setValues(fit_(name, rows));
}
function saveChunks_(name, batchId, text) {
  var parts = [];
  for (var i = 0; i < text.length; i += CHUNK) parts.push(text.substring(i, i + CHUNK));
  appendRows_(name, parts.map(function (t, i) { return [batchId, i + 1, parts.length, t]; }));
}
function loadChunks_(name, batchId) {
  var r = rows_(name).filter(function (x) { return String(x[0]) === batchId; }).sort(function (a, b) { return a[1] - b[1]; });
  if (!r.length || r.length !== Number(r[0][2])) throw new Error('ชุดข้อมูล ' + batchId + ' ไม่ครบหรือไม่พบ');
  return r.map(function (x) { return x[3]; }).join('');
}
/** ชุดข้อมูลเต็มในชีตส่วนตัว (ห้ามแชร์สาธารณะ) ให้ระบบสมาชิกอ่านส่งเฉพาะผู้ที่ log in */
function savePrivate_(name, text) {
  var ss = ss_();
  if (!ss.getSheetByName('PRIVATE_DATA')) ss.insertSheet('PRIVATE_DATA');
  var keep = rows_('PRIVATE_DATA').filter(function (r) { return r[0] && String(r[0]) !== name; });
  var parts = [];
  for (var i = 0; i < text.length; i += CHUNK) parts.push([name, parts.length + 1, text.substring(i, i + CHUNK)]);
  replaceRows_('PRIVATE_DATA', keep.concat(parts));
}
function saveMaster_(list) {
  var at = nowIso_();
  replaceRows_('MASTER_FACILITY', list.map(function (m) { return [m.code, m.name, m.type, m.district, m.note || '', at]; }));
}
function loadMaster_() {
  return rows_('MASTER_FACILITY').map(function (r) {
    var code = String(r[0]);
    while (code.length < 5) code = '0' + code;
    return { code: code, name: String(r[1]), type: String(r[2]), district: String(r[3]), note: String(r[4]) };
  });
}
/** Sheets แปลงข้อความวันที่เป็น Date เอง จึงแปลงกลับเป็น yyyy-MM-dd หรือ ISO เวลาไทย */
function cellText_(v) {
  if (Object.prototype.toString.call(v) !== '[object Date]') return String(v);
  var t = Utilities.formatDate(v, 'Asia/Bangkok', "yyyy-MM-dd'T'HH:mm:ss");
  return t.slice(11) === '00:00:00' ? t.slice(0, 10) : t + '+07:00';
}
function batches_() {
  return rows_('BATCH').map(function (r) {
    var o = {};
    HEADERS.BATCH.forEach(function (k, i) { o[k] = cellText_(r[i]); });
    return o;
  });
}
function writeBatches_(list) {
  replaceRows_('BATCH', list.map(function (b) { return HEADERS.BATCH.map(function (k) { return b[k]; }); }));
}
function log_(batchId, user, action, status, message) {
  appendRows_('UPDATE_LOG', [[nowIso_(), batchId || '', user || '', action, status, String(message || '').slice(0, 2000)]]);
}
/** เก็บ KEEP_BATCHES ชุดล่าสุด ไม่ลบชุดที่เผยแพร่อยู่ */
function prune_() {
  var keep = Number(config_().KEEP_BATCHES) || 15, list = batches_();
  if (list.length <= keep) return;
  var ids = {};
  list.slice(-keep).forEach(function (b) { ids[b.batch_id] = 1; });
  ids[prop_('PUBLISHED_BATCH_ID')] = 1;
  writeBatches_(list.filter(function (b) { return ids[b.batch_id]; }));
  ['SNAPSHOT', 'RAW_STAGING'].forEach(function (n) { replaceRows_(n, rows_(n).filter(function (r) { return ids[r[0]]; })); });
}
