// สร้างอัตโนมัติจาก tools/collector.js + extension/button.js ด้วย tools/sync-core.js — ห้ามแก้ไขโดยตรง
(function () {
function runCollector() {
/* ตัวดึงข้อมูล HEALTH CHECKUP 2570
 * รันบนหน้า https://doctor-assist.moph.go.th/dashboard/health-check ที่ล็อกอินแล้ว
 * อ่านอย่างเดียว (GET) ใช้สิทธิ์ของผู้ที่ล็อกอินอยู่ ได้เฉพาะยอดรวม ไม่มีข้อมูลรายบุคคล
 * ผลลัพธ์: ส่งยอดรวมเข้าหน้าผู้ดูแลให้เอง (ถ้าส่งไม่ได้จะดาวน์โหลดไฟล์ health-checkup-raw-*.json ให้เลือกนำเข้าเอง)
 */
(async function () {
  'use strict';
  var PROVINCE = 'แม่ฮ่องสอน', AREA = '01', BASE = '/doctor_assist_api/v1/admin/checkup-dashboard';
  var ADMIN_URL = 'https://script.google.com/macros/s/AKfycbwOtec7AlnYhO0QiipjzglMyPR_TsHF84-BT_3LhyKTRmnC1w6-LIP74cikquN4aN1O/exec';
  if (location.hostname !== 'doctor-assist.moph.go.th') {
    alert('จะพาไปที่ Doctor Assist ก่อน เมื่อล็อกอินแล้วให้กดปุ่ม "ดึง HC2570" อีกครั้ง');
    location.href = 'https://doctor-assist.moph.go.th/dashboard/health-check';
    return;
  }
  if (window.HC_BUSY) return;
  window.HC_BUSY = true;
  // เปิดหน้าผู้ดูแลทันทีที่กด (ก่อน await) เพื่อไม่ให้เบราว์เซอร์บล็อกป๊อปอัป
  var admin = null, peer = null, delivered = false, progress = 'กำลังเริ่มดึงข้อมูล…';
  function onMessage(e) {
    if (!/^https:\/\/[a-z0-9-]+\.googleusercontent\.com$/.test(e.origin) || !e.data) return;
    if (e.data.type === 'hc2570-ready') { peer = { win: e.source, origin: e.origin }; if (!delivered) send({ type: 'hc2570-wait', text: progress }); }
    if (e.data.type === 'hc2570-got') delivered = true;
  }
  function send(message) { if (peer) peer.win.postMessage(message, peer.origin); }
  if (!window.HC_NO_SEND) {
    window.addEventListener('message', onMessage);
    admin = window.open(ADMIN_URL, 'hc2570admin');
  }
  var today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  var start = window.HC_START || '2026-12-01', end = window.HC_END || today;
  var box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:999999;right:16px;bottom:16px;background:#1E293B;color:#fff;padding:12px 18px;border-radius:12px;font:14px sans-serif';
  document.body.appendChild(box);
  async function get(path, params) {
    var url = BASE + path + (params ? '?' + new URLSearchParams(params) : '');
    for (var i = 0; ; i++) {
      var r = await fetch(url, { credentials: 'include', cache: 'no-store' });
      if (r.ok) { var j = await r.json(); if (j.result) return j.result; }
      if (r.status === 401) throw new Error('ยังไม่ได้ล็อกอินหรือหมดเวลา กรุณาล็อกอินใหม่');
      if (i >= 2) throw new Error('ดึงข้อมูลไม่สำเร็จ (HTTP ' + r.status + ')');
      await new Promise(function (ok) { setTimeout(ok, 1500 * (i + 1)); });
    }
  }
  function slim(res) { return { as_of: res.as_of, registered: res.registered, gender: res.gender, age_groups: res.age_groups, days: res.trend.days }; }
  // เงื่อนไขเดียวกับการตรวจของหลังบ้าน (shared/core.js) ใช้เลือกรายการที่ต้องดึงซ้ำเท่านั้น ไม่แก้ตัวเลข
  function mismatch(e) {
    var r = e.registered || {}, g = e.gender || {};
    var total = Number(r.total);
    function add(list) { return list.reduce(function (s, x) { return s + Number(x.count); }, 0); }
    if (e.level === 'unit' && Number(r.cancelled) > total) return true;
    if (Number((g.male || {}).count) + Number((g.female || {}).count) > total) return true;
    if (e.age_groups && e.age_groups.length && add(e.age_groups) !== total) return true;
    return !!e.days && add(e.days) !== total;
  }
  try {
    box.textContent = 'กำลังอ่านรายชื่อหน่วยบริการ…';
    var areas = await get('/areas'), hospitals = await get('/hospitals');
    var mine = hospitals.filter(function (h) { return h.province === PROVINCE; });
    var range = { start_date: start, end_date: end };
    var jobs = [{ level: 'region', name: 'เขตสุขภาพที่ 1', p: { area: AREA } }];
    areas.provinces.filter(function (p) { return p.area === AREA; }).forEach(function (p) { jobs.push({ level: 'province', name: p.name, p: { province: p.name } }); });
    mine.forEach(function (h) { jobs.push({ level: 'unit', name: h.name, code: h.code, category: h.category, p: { hospital_code: h.code } }); });
    var out = [], next = 0, done = 0;
    async function pull(job) {
      var res = await get('', Object.assign({}, range, job.p));
      return Object.assign({ level: job.level, name: job.name, code: job.code || '', category: job.category || '' }, slim(res));
    }
    async function worker() {
      while (next < jobs.length) {
        var i = next++, job = jobs[i];
        out[i] = await pull(job);
        box.textContent = progress = 'ดึงข้อมูล ' + (++done) + ' / ' + jobs.length;
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    // ยอดของหน่วยใดไม่ตรงกันเอง ให้ดึงเฉพาะหน่วยนั้นใหม่ ไม่เกิน 3 รอบ ถ้ายังไม่ตรงส่งตามจริงให้หลังบ้านตรวจ
    for (var round = 1; round <= 3; round++) {
      var again = [];
      out.forEach(function (e, i) { if (e.level !== 'region' && mismatch(e)) again.push(i); });
      if (!again.length) break;
      box.textContent = progress = 'ยอดไม่ตรง ' + again.length + ' หน่วย กำลังดึงซ้ำ รอบที่ ' + round + ' / 3';
      await new Promise(function (ok) { setTimeout(ok, 3000 * round); });
      for (var m = 0; m < again.length; m++) out[again[m]] = await pull(jobs[again[m]]);
    }
    var raw = { format: 'hc2570-raw', version: 1, fetched_at: new Date().toISOString(), start: start, end: end, province: PROVINCE, area: AREA, entities: out };
    window.HC_RAW = raw;
    if (admin) {
      box.textContent = 'กำลังส่งเข้าหน้าผู้ดูแล…';
      var text = JSON.stringify(raw);
      for (var n = 0; n < 60 && !delivered; n++) {
        send({ type: 'hc2570-data', text: text });
        await new Promise(function (ok) { setTimeout(ok, 1000); });
      }
    }
    if (!delivered && !window.HC_NO_DOWNLOAD) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(raw)], { type: 'application/json' }));
      a.download = 'health-checkup-raw-' + new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-') + '.json';
      a.click();
    }
    box.textContent = delivered ? 'ส่งเข้าหน้าผู้ดูแลแล้ว ไปที่แท็บผู้ดูแลเพื่อตรวจและกดเผยแพร่'
      : 'ดึงเสร็จ ' + out.length + ' หน่วยข้อมูล ให้เลือกไฟล์ที่ดาวน์โหลดในหน้าผู้ดูแล';
  } catch (e) {
    box.textContent = 'ไม่สำเร็จ: ' + e.message;
    window.HC_ERROR = e.message;
    send({ type: 'hc2570-wait', text: 'ดึงข้อมูลไม่สำเร็จ: ' + e.message });
  }
  if (!window.HC_NO_SEND) window.removeEventListener('message', onMessage);
  window.HC_BUSY = false;
  setTimeout(function () { box.remove(); }, 8000);
})();
}
// ปุ่มลอยบน Doctor Assist: กดแล้วจึงดึง (ไม่ดึงเอง)
(function () {
  if (document.getElementById('hc2570-btn')) return;
  var b = document.createElement('button');
  b.id = 'hc2570-btn';
  b.type = 'button';
  b.textContent = 'ดึง HC2570';
  b.style.cssText = 'position:fixed;z-index:999998;right:16px;bottom:80px;border:0;border-radius:10px;padding:10px 22px;background:linear-gradient(90deg,#3B82F6,#14B8A6);color:#fff;font:800 15px "Noto Sans Thai",sans-serif;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.25)';
  b.addEventListener('click', runCollector);
  document.documentElement.appendChild(b);
})();
})();
