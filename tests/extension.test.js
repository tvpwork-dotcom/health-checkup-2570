// ส่วนขยาย: สิทธิ์จำกัดเฉพาะ Doctor Assist และไฟล์ zip ตรงกับซอร์ส
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const manifest = JSON.parse(read('extension/manifest.json'));
test('ส่วนขยายไม่ขอสิทธิ์เพิ่ม ทำงานเฉพาะ Doctor Assist', () => {
  assert.strictEqual(manifest.permissions, undefined);
  assert.strictEqual(manifest.host_permissions, undefined);
  assert.deepStrictEqual(manifest.content_scripts.map(c => c.matches).flat(), ['https://doctor-assist.moph.go.th/*']);
});
test('content.js ใช้ตัวดึงข้อมูลเดียวกับปุ่มบุ๊กมาร์ก', () => {
  assert.ok(read('extension/content.js').includes(read('tools/collector.js')));
});
test('ไฟล์ zip สำหรับติดตั้งตรงกับซอร์ส (ถ้าไม่ตรงให้รัน npm run build:ext)', () => {
  for (const f of ['manifest.json', 'background.js', 'content.js']) {
    assert.strictEqual(execFileSync('unzip', ['-p', path.join(root, 'docs/hc2570-extension.zip'), f], { encoding: 'utf8' }), read('extension/' + f), f);
  }
});
