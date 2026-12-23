/** นำเข้า: ตรวจ -> เก็บข้อมูลดิบ -> เก็บชุดรอเผยแพร่ (ยังไม่เผยแพร่) */
function importRaw_(user, text) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, errors: ['มีการนำเข้าหรือเผยแพร่อยู่ กรุณารอสักครู่'] };
  try {
    if (!text || text.length > MAX_IMPORT_CHARS) return { ok: false, errors: ['ไฟล์ว่างหรือใหญ่เกินกำหนด'] };
    var raw;
    try { raw = JSON.parse(text); } catch (e) { return { ok: false, errors: ['อ่าน JSON ไม่ได้'] }; }
    var batchId = 'B' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd-HHmmss');
    var res = HCCore.normalize(raw, loadMaster_(), batchId);
    var v = res.dataset ? HCCore.validate(res.dataset) : { ok: false, errors: res.errors, warnings: [], checks: [] };
    if (!v.ok) {
      log_(batchId, user, 'IMPORT', 'FAILED', v.errors.join('; '));
      return { ok: false, errors: v.errors };
    }
    var ds = res.dataset;
    var body = JSON.stringify(ds);
    var hash = digest_(JSON.stringify([ds.start, ds.end, ds.units, ds.province, ds.region, ds.provinces]));
    var dup = batches_().filter(function (b) { return b.hash === hash; })[0];
    if (dup) return { ok: false, errors: ['ข้อมูลเหมือนชุด ' + dup.batch_id + ' ที่นำเข้าแล้ว'] };
    saveChunks_('RAW_STAGING', batchId, text);
    saveChunks_('SNAPSHOT', batchId, body);
    var count = ds.units.filter(function (u) { return u.in_source; }).length;
    appendRows_('BATCH', [[batchId, nowIso_(), user, 'STAGED', hash, ds.start, ds.end, ds.fetched_at, '', '', count]]);
    appendRows_('DATA_VALIDATION', v.checks.map(function (c) { return [batchId, c.name, c.expected, c.got, c.diff, c.status]; }));
    log_(batchId, user, 'IMPORT', 'STAGED', 'หน่วยบริการ ' + count + ' แห่ง คำเตือน ' + v.warnings.length);
    prune_();
    return { ok: true, batch_id: batchId, preview: preview_(ds, v) };
  } finally { lock.releaseLock(); }
}
function preview_(ds, v) {
  var e = HCCore.entities(ds);
  return {
    batch_id: ds.batch_id, start: ds.start, end: ds.end, fetched_at: HCCore.thaiDateTime(ds.fetched_at),
    province: { total: ds.province.total, cancelled: ds.province.cancelled }, region: ds.region ? ds.region.total : null,
    units: ds.units.filter(function (u) { return u.in_source; }).length, missing: ds.units.filter(function (u) { return !u.in_source; }).length,
    districts: e.districts.map(function (d) { return [d.district, d.total === undefined ? null : d.total]; }),
    warnings: v.warnings, checks: v.checks
  };
}
function digest_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
