const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const C = require('../shared/core.js');
const read = p => JSON.parse(fs.readFileSync(path.join(__dirname, '..', p), 'utf8'));
const raw = () => read('data/health-checkup-raw-20261223.json'), master = read('data/master-facility.json');
const ds = C.normalize(raw(), master, 'T1').dataset;
const E = C.entities(ds);
const F = o => Object.assign({ i0: 0, i1: ds.dates.length - 1, status: 'total', age: -1, gender: '' }, o);

test('สัดส่วนและส่วนต่างเทียบฐาน', () => {
  assert.deepStrictEqual(C.compare(150, 100), { diff: 50, pctOfBase: 150, pctDiff: 50 });
});
test('ฐานเป็นศูนย์หรือไม่มีข้อมูลได้ N/A (null)', () => {
  assert.strictEqual(C.compare(5, 0).pctOfBase, null);
  assert.strictEqual(C.compare(5, 0).pctDiff, null);
  assert.strictEqual(C.compare(null, 10).diff, null);
  assert.strictEqual(C.pct(1, 0), null);
});
test('หน่วยที่ไม่ปรากฏในต้นทางไม่ถูกนับเป็นศูนย์', () => {
  const missing = E.units.filter(u => !u.in_source);
  assert.strictEqual(missing.length, 6);
  assert.strictEqual(C.value(missing[0], ds, F()), null);
  assert.strictEqual(E.units.filter(u => u.in_source && u.total === 0).length, 17);
});
test('HCODE เป็นข้อความ และ 14028 อยู่ปางมะผ้า', () => {
  assert.strictEqual(E.map['06825'].code, '06825');
  assert.strictEqual(E.map['14028'].district, 'ปางมะผ้า');
});
test('ผลรวมอำเภอเท่ากับผลรวมหน่วยบริการ', () => {
  assert.strictEqual(C.sum(E.districts.map(d => d.total)), C.sum(E.units.filter(u => u.in_source).map(u => u.total)));
  assert.strictEqual(E.districts.length, 7);
});
test('กรองช่วงวันที่จากยอดรายวัน และเฉลี่ยต่อวัน', () => {
  const m = C.metrics(E.province, ds, F({ i0: 15, i1: 21 }));
  assert.strictEqual(m.value, C.sum(ds.province.d.slice(15, 22)));
  assert.strictEqual(m.avg, m.value / 7);
  assert.strictEqual(m.prev, C.sum(ds.province.d.slice(8, 15)));
  assert.strictEqual(m.change, (m.value - m.prev) / m.prev * 100);
});
test('ช่วงก่อนหน้าไม่ครบได้ N/A', () => assert.strictEqual(C.metrics(E.province, ds, F()).change, null));
test('อายุ/เพศใช้ได้เฉพาะช่วงเต็ม และไม่มีไขว้กัน', () => {
  assert.strictEqual(C.value(E.province, ds, F({ age: 0 })), 369);
  assert.strictEqual(C.value(E.province, ds, F({ age: 0, i0: 1 })), null);
  assert.strictEqual(C.value(E.province, ds, F({ age: 0, gender: 'male' })), null);
  assert.strictEqual(C.filterLimits(ds, F({ i0: 1 })).allowAge, false);
});
test('สถานะ: จริง = ก่อนหักยกเลิก - ยกเลิก', () => {
  assert.strictEqual(C.value(E.province, ds, F({ status: 'active' })), 6560);
  assert.strictEqual(C.value(E.province, ds, F({ status: 'cancelled' })), 135);
});
test('คะแนนเท่ากันได้อันดับเดียวกัน เรียงรองด้วย HCODE และหน่วยไม่มีข้อมูลอยู่ท้าย', () => {
  const list = [{ code: '2', v: 5 }, { code: '1', v: 5 }, { code: '3', v: 9 }, { code: '4', v: null }, { code: '5', v: 1 }];
  const r = C.rank(list, e => e.v);
  assert.deepStrictEqual(r.map(x => [x.e.code, x.rank]), [['3', 1], ['1', 2], ['2', 2], ['5', 4], ['4', null]]);
});
test('แนวโน้มรายสัปดาห์ รายเดือน สะสม และ MA7', () => {
  const total = ds.province.total;
  assert.strictEqual(C.sum(C.series(E.province, ds, F(), 'weekly').map(x => x.v)), total);
  assert.strictEqual(C.series(E.province, ds, F(), 'monthly')[0].v, total);
  assert.strictEqual(C.series(E.province, ds, F(), 'cumulative').pop().v, total);
  const ma = C.series(E.province, ds, F(), 'ma7');
  assert.strictEqual(ma[5].v, null);
  assert.strictEqual(ma[6].v, C.sum(ds.province.d.slice(0, 7)) / 7);
});
test('ชุดข้อมูลจริงผ่านการตรวจ โดยยอดวันระหว่างวันเป็นคำเตือน', () => {
  const v = C.validate(ds);
  assert.ok(v.ok, v.errors.join());
  assert.ok(v.warnings.some(w => w.includes('ต่างกัน 2')));
});
test('ตรวจพบยอดรายวันไม่ตรง ข้อมูลซ้ำ ค่าติดลบ และกลุ่มอายุใหม่', () => {
  const bad = JSON.parse(JSON.stringify(ds)); bad.units.find(u => u.in_source && u.total > 0).d[10] += 1;
  assert.strictEqual(C.validate(bad).ok, false);
  const dup = raw(); dup.entities.push(dup.entities[10]);
  assert.match(C.normalize(dup, master).errors.join(), /ซ้ำ/);
  const neg = raw(); neg.entities[10].registered.total = -1;
  assert.match(C.normalize(neg, master).errors.join(), /ไม่ติดลบ/);
  const schema = raw(); schema.entities[0].age_groups[0].label = '0-10';
  assert.match(C.normalize(schema, master).errors.join(), /กลุ่มอายุที่ไม่รู้จัก/);
  assert.strictEqual(C.normalize({ a: 1 }, master).dataset, null);
});
test('ฟิลด์อื่นในไฟล์นำเข้าถูกทิ้ง (ไม่มีข้อมูลรายบุคคลหลุดเข้า)', () => {
  const r = raw(); r.entities[10].patient_name = 'ทดสอบ';
  assert.ok(!JSON.stringify(C.normalize(r, master).dataset).includes('ทดสอบ'));
});
test('นำเข้าจาก Excel เดิม: ยอดยกเลิกรายวันเป็นไม่มีข้อมูล ไม่ใช่ศูนย์', () => {
  const w = read('tests/fixtures/workbook-rows.json');
  const res = C.normalize(C.fromRows(w.period, w.daily), master, 'X');
  assert.deepStrictEqual(res.errors, []);
  const v = C.validate(res.dataset);
  assert.ok(v.ok, v.errors.join());
  assert.strictEqual(res.dataset.province.total, 6694);
  assert.strictEqual(res.dataset.province.dc, null);
  const x = C.entities(res.dataset);
  const f = { i0: 1, i1: 22, status: 'cancelled', age: -1, gender: '' };
  assert.strictEqual(C.value(x.province, res.dataset, f), null);
});
test('กันสูตรแทรกในไฟล์ส่งออก', () => {
  assert.strictEqual(C.safeCell('=HYPERLINK(1)'), "'=HYPERLINK(1)");
  assert.strictEqual(C.safeCell('-5'), '-5');
});
