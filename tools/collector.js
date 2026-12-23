/* ตัวดึงข้อมูล HEALTH CHECKUP 2570
 * รันบนหน้า https://doctor-assist.moph.go.th/dashboard/health-check ที่ล็อกอินแล้ว
 * อ่านอย่างเดียว (GET) ใช้สิทธิ์ของผู้ที่ล็อกอินอยู่ ได้เฉพาะยอดรวม ไม่มีข้อมูลรายบุคคล
 * ผลลัพธ์: ไฟล์ health-checkup-raw-YYYYMMDD-HHmm.json สำหรับนำเข้าในหน้าผู้ดูแล
 */
(async function () {
  'use strict';
  var PROVINCE = 'แม่ฮ่องสอน', AREA = '01', BASE = '/doctor_assist_api/v1/admin/checkup-dashboard';
  if (location.hostname !== 'doctor-assist.moph.go.th') { alert('ให้รันบนเว็บ doctor-assist.moph.go.th ที่ล็อกอินแล้ว'); return; }
  var today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  var start = window.HC_START || '2026-12-01', end = window.HC_END || today;
  var box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:999999;right:16px;bottom:16px;background:#1E293B;color:#fff;padding:12px 18px;border-radius:12px;font:14px sans-serif';
  document.body.appendChild(box);
  async function get(path, params) {
    var url = BASE + path + (params ? '?' + new URLSearchParams(params) : '');
    for (var i = 0; ; i++) {
      var r = await fetch(url, { credentials: 'include' });
      if (r.ok) { var j = await r.json(); if (j.result) return j.result; }
      if (r.status === 401) throw new Error('ยังไม่ได้ล็อกอินหรือหมดเวลา กรุณาล็อกอินใหม่');
      if (i >= 2) throw new Error('ดึงข้อมูลไม่สำเร็จ (HTTP ' + r.status + ')');
      await new Promise(function (ok) { setTimeout(ok, 1500 * (i + 1)); });
    }
  }
  function slim(res) { return { as_of: res.as_of, registered: res.registered, gender: res.gender, age_groups: res.age_groups, days: res.trend.days }; }
  try {
    box.textContent = 'กำลังอ่านรายชื่อหน่วยบริการ…';
    var areas = await get('/areas'), hospitals = await get('/hospitals');
    var mine = hospitals.filter(function (h) { return h.province === PROVINCE; });
    var range = { start_date: start, end_date: end };
    var jobs = [{ level: 'region', name: 'เขตสุขภาพที่ 1', p: { area: AREA } }];
    areas.provinces.filter(function (p) { return p.area === AREA; }).forEach(function (p) { jobs.push({ level: 'province', name: p.name, p: { province: p.name } }); });
    mine.forEach(function (h) { jobs.push({ level: 'unit', name: h.name, code: h.code, category: h.category, p: { hospital_code: h.code } }); });
    var out = [], next = 0, done = 0;
    async function worker() {
      while (next < jobs.length) {
        var i = next++, job = jobs[i];
        var res = await get('', Object.assign({}, range, job.p));
        out[i] = Object.assign({ level: job.level, name: job.name, code: job.code || '', category: job.category || '' }, slim(res));
        box.textContent = 'ดึงข้อมูล ' + (++done) + ' / ' + jobs.length;
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    var raw = { format: 'hc2570-raw', version: 1, fetched_at: new Date().toISOString(), start: start, end: end, province: PROVINCE, area: AREA, entities: out };
    window.HC_RAW = raw;
    if (!window.HC_NO_DOWNLOAD) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(raw)], { type: 'application/json' }));
      a.download = 'health-checkup-raw-' + new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-') + '.json';
      a.click();
    }
    box.textContent = 'เสร็จแล้ว ' + out.length + ' หน่วยข้อมูล';
  } catch (e) {
    box.textContent = 'ไม่สำเร็จ: ' + e.message;
    window.HC_ERROR = e.message;
  }
  setTimeout(function () { box.remove(); }, 8000);
})();
