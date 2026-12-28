// รวมส่วนขยาย Chrome เป็น docs/hc2570-extension.zip สำหรับดาวน์โหลดจากหน้าติดตั้ง
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'hc2570-extension.zip');
const files = ['manifest.json', 'background.js', 'content.js', 'icons/16.png', 'icons/48.png', 'icons/128.png'];
fs.rmSync(out, { force: true });
execFileSync('zip', ['-X', '-q', out, ...files], { cwd: path.join(root, 'extension') });
console.log('built docs/hc2570-extension.zip');
