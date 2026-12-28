// คัดลอก shared/core.js ไป gas/Core.gs และ docs/assets/js/core.js (ห้ามแก้ไฟล์ปลายทางโดยตรง)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'shared', 'core.js'), 'utf8');
const banner = '// สร้างอัตโนมัติจาก shared/core.js ด้วย tools/sync-core.js — ห้ามแก้ไขโดยตรง\n';
for (const rel of ['gas/Core.gs', 'docs/assets/js/core.js']) {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), banner + src);
  console.log('synced', rel);
}
// ตัวดึงข้อมูล: คัดลอกให้หน้าติดตั้งปุ่ม (docs) และ GAS
for (const rel of ['docs/collector.js', 'gas/Collector.html']) {
  fs.copyFileSync(path.join(root, 'tools', 'collector.js'), path.join(root, rel));
  console.log('synced', rel);
}
// ส่วนขยาย Chrome: ตัวดึงข้อมูลเดียวกัน ห่อเป็นฟังก์ชันแล้วต่อด้วยปุ่ม
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
fs.writeFileSync(path.join(root, 'extension', 'content.js'),
  '// สร้างอัตโนมัติจาก tools/collector.js + extension/button.js ด้วย tools/sync-core.js — ห้ามแก้ไขโดยตรง\n' +
  '(function () {\nfunction runCollector() {\n' + read('tools/collector.js') + '}\n' + read('extension/button.js') + '})();\n');
console.log('synced extension/content.js');
