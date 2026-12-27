/** เผยแพร่ / ย้อนกลับ: ตัวชี้ชุดที่เผยแพร่เปลี่ยนเมื่อเขียนสำเร็จเท่านั้น */
function publish_(user, batchId, force) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, message: 'มีการนำเข้าหรือเผยแพร่อยู่ กรุณารอสักครู่' };
  try {
    var list = batches_();
    var b = list.filter(function (x) { return x.batch_id === batchId; })[0];
    if (!b) return { ok: false, message: 'ไม่พบชุดข้อมูล' };
    var cur = list.filter(function (x) { return x.batch_id === prop_('PUBLISHED_BATCH_ID'); })[0];
    var rollback = !!b.published_at;
    // กันข้อมูลเก่าทับข้อมูลใหม่ (ย้อนกลับต้องยืนยัน)
    if (cur && cur.batch_id !== batchId && new Date(b.fetched_at) < new Date(cur.fetched_at) && !force) {
      return { ok: false, needForce: true, message: 'ชุดนี้ดึงข้อมูลก่อนชุดที่เผยแพร่อยู่' };
    }
    var ds = JSON.parse(loadChunks_('SNAPSHOT', batchId));
    var v = HCCore.validate(ds);
    if (!v.ok) return { ok: false, message: v.errors.join('; ') };
    var at = nowIso_();
    ds.published_at = at;
    ds.history = [{ batch_id: batchId, fetched_at: ds.fetched_at, published_at: at, start: ds.start, end: ds.end }].concat(
      list.filter(function (x) { return x.published_at && x.batch_id !== batchId; }).reverse().slice(0, 30)
        .map(function (x) { return { batch_id: x.batch_id, fetched_at: x.fetched_at, published_at: x.published_at, start: x.data_start, end: x.data_end }; }));
    var json = JSON.stringify(ds);
    var targets = [];
    if (prop_('GITHUB_TOKEN') && prop_('GITHUB_REPO')) {
      var gh = githubPut_(json, '[dashboard] เผยแพร่ข้อมูลชุด ' + batchId);
      if (!gh.ok) {
        log_(batchId, user, 'PUBLISH', 'FAILED', gh.message);
        return { ok: false, message: 'ส่งขึ้น GitHub ไม่สำเร็จ: ' + gh.message + ' (หน้าเว็บยังใช้ชุดเดิม)' };
      }
      targets.push('GitHub');
    }
    if (config_().PUBLIC_API_ENABLED === 'TRUE') targets.push('Web App');
    if (!targets.length) return { ok: false, message: 'ยังไม่ได้ตั้งช่องทางเผยแพร่ (GitHub token หรือ PUBLIC_API_ENABLED)' };
    props_().setProperty('PUBLISHED_BATCH_ID', batchId);
    b.status = 'PUBLISHED'; b.published_at = at; b.published_by = user;
    list.forEach(function (x) { if (x.batch_id !== batchId && x.status === 'PUBLISHED') x.status = 'SUPERSEDED'; });
    writeBatches_(list);
    writeFacts_(ds, v);
    try { savePrivate_('summary', json); } catch (e) { log_(batchId, user, 'PRIVATE_DATA', 'FAILED', e.message); }
    log_(batchId, user, rollback ? 'ROLLBACK' : 'PUBLISH', 'PUBLISHED', targets.join(', '));
    return { ok: true, message: 'เผยแพร่สำเร็จ: ' + targets.join(', ') };
  } finally { lock.releaseLock(); }
}
/** ตารางข้อเท็จจริงและสรุปของชุดที่เผยแพร่ (เขียนทับทั้งชีตแบบเป็นชุด จึงไม่ซ้ำ) */
function writeFacts_(ds, v) {
  var daily = [], snap = [], age = [], sex = [], id = ds.batch_id;
  function net(t, c) { return c === null || c === undefined ? '' : t - c; }
  var list = [['region', ds.region], ['province', ds.province]]
    .concat(ds.provinces.map(function (p) { return ['province', p]; }), ds.units.map(function (u) { return ['unit', u]; }));
  list.forEach(function (pair) {
    var level = pair[0], e = pair[1];
    if (!e) return;
    var code = e.code || '', key = code || e.name;
    if (e.in_source === false) { snap.push([id + '|' + key, level, code, e.name, e.district, '', '', '', 'MISSING', id]); return; }
    snap.push([id + '|' + key, level, code, e.name, e.district || '', e.total, e.cancelled, e.total - e.cancelled, 'VERIFIED', id]);
    if (e.d) ds.dates.forEach(function (d, i) {
      var c = e.dc ? e.dc[i] : null;
      daily.push([key + '|' + d, d, level, code, e.name, e.d[i], c === null ? '' : c, net(e.d[i], c), d === ds.partial_date ? 'PARTIAL' : 'VERIFIED', id]);
    });
    if (e.age) e.age.forEach(function (n, i) { age.push([key + '|' + ds.ages[i], code, e.name, ds.ages[i], n, e.age_c ? e.age_c[i] : '', id]); });
    [['male', e.male, e.male_c], ['female', e.female, e.female_c], ['unknown', e.total - e.male - e.female, e.male_c === null ? null : e.cancelled - e.male_c - e.female_c]]
      .forEach(function (g) { sex.push([key + '|' + g[0], code, e.name, g[0], g[1], g[2], id]); });
  });
  replaceRows_('FACT_REGISTRATION_DAILY', daily);
  replaceRows_('FACT_REGISTRATION_SNAPSHOT', snap);
  replaceRows_('FACT_AGE_GROUP', age);
  replaceRows_('FACT_GENDER', sex);
  var p = ds.province;
  replaceRows_('SUMMARY_PROVINCE', [[p.name, p.total, p.cancelled, p.total - p.cancelled, id]]);
  replaceRows_('SUMMARY_DISTRICT', HCCore.entities(ds).districts.map(function (d) {
    return [d.district, d.units, d.unitsInSource, d.total, d.cancelled, net(d.total, d.cancelled), id];
  }));
}
/** คัดลอกชุดที่เผยแพร่อยู่ลง PRIVATE_DATA (ใช้ครั้งแรก ก่อนมีการเผยแพร่รอบใหม่) */
function apiSyncPrivate() {
  requireAdmin_();
  var url = 'https://api.github.com/repos/' + prop_('GITHUB_REPO') + '/contents/' + (prop_('GITHUB_PATH') || 'docs/data/public-summary.json') +
    '?ref=' + encodeURIComponent(prop_('GITHUB_BRANCH') || 'main');
  var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + prop_('GITHUB_TOKEN'), Accept: 'application/vnd.github.raw+json' }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('อ่านชุดข้อมูลจาก GitHub ไม่สำเร็จ (' + res.getResponseCode() + ')');
  var text = res.getContentText(), id = JSON.parse(text).batch_id;
  savePrivate_('summary', text);
  Logger.log('PRIVATE_DATA ' + id + ' ' + text.length + ' ตัวอักษร · spreadsheet ' + ss_().getId());
  return { batch_id: id, chars: text.length, spreadsheet: ss_().getId() };
}
function githubPut_(json, message, path) {
  var url = 'https://api.github.com/repos/' + prop_('GITHUB_REPO') + '/contents/' + (path || prop_('GITHUB_PATH') || 'docs/data/public-summary.json');
  var branch = prop_('GITHUB_BRANCH') || 'main';
  var headers = { Authorization: 'Bearer ' + prop_('GITHUB_TOKEN'), Accept: 'application/vnd.github+json' };
  var cur = UrlFetchApp.fetch(url + '?ref=' + encodeURIComponent(branch), { headers: headers, muteHttpExceptions: true });
  var body = { message: message, branch: branch, content: Utilities.base64Encode(json, Utilities.Charset.UTF_8) };
  if (cur.getResponseCode() === 200) body.sha = JSON.parse(cur.getContentText()).sha;
  else if (cur.getResponseCode() !== 404) return { ok: false, message: 'HTTP ' + cur.getResponseCode() };
  var res = UrlFetchApp.fetch(url, { method: 'put', headers: headers, contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true });
  var code = res.getResponseCode();
  return code === 200 || code === 201 ? { ok: true } : { ok: false, message: 'HTTP ' + code };
}
