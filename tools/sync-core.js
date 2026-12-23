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
