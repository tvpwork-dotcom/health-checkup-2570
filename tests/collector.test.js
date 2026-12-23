// รันตัวดึงข้อมูลกับ API จำลองที่สร้างจากข้อมูลจริง แล้วตรวจว่าผลผ่านการตรวจของระบบ
const test = require('node:test'), assert = require('node:assert'), vm = require('vm'), fs = require('fs'), path = require('path');
const C = require('../shared/core.js');
const snap = require('../data/health-checkup-raw-20261223.json'), master = require('../data/master-facility.json');
test('ตัวดึงข้อมูลสร้างไฟล์ที่นำเข้าได้', async () => {
  const units = snap.entities.filter(e => e.level === 'unit'), provs = snap.entities.filter(e => e.level === 'province');
  const reply = e => ({ result: { as_of: 'x', registered: e.registered, gender: e.gender, age_groups: e.age_groups, trend: { days: e.days } } });
  const fetch = async url => {
    const u = new URL(url, 'https://doctor-assist.moph.go.th'), q = u.searchParams;
    let body;
    if (u.pathname.endsWith('/areas')) body = { result: { provinces: provs.map(p => ({ name: p.name, area: '01' })) } };
    else if (u.pathname.endsWith('/hospitals')) body = { result: units.map(x => ({ code: x.code, name: x.name, category: x.category, province: 'แม่ฮ่องสอน' })) };
    else body = reply(q.get('area') ? snap.entities[0] : q.get('province') ? provs.find(p => p.name === q.get('province')) : units.find(x => x.code === q.get('hospital_code')));
    return { ok: true, status: 200, json: async () => body };
  };
  const el = { style: {}, remove() {}, click() {} };
  const window = { HC_NO_DOWNLOAD: true, HC_NO_SEND: true, HC_END: '2026-12-23' };
  const ctx = { window, fetch, location: { hostname: 'doctor-assist.moph.go.th' }, document: { createElement: () => el, body: { appendChild() {} } }, URLSearchParams, Date, setTimeout: f => f(), Promise, Object, JSON, Error };
  await vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../tools/collector.js'), 'utf8'), ctx);
  for (let i = 0; i < 200 && !window.HC_RAW && !window.HC_ERROR; i++) await new Promise(r => setImmediate(r));
  assert.strictEqual(window.HC_ERROR, undefined);
  const res = C.normalize(JSON.parse(JSON.stringify(window.HC_RAW)), master, 'c');
  assert.deepStrictEqual(res.errors, []);
  assert.strictEqual(res.dataset.province.total, 6695);
});
