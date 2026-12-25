// รวมหน้าเว็บ + ข้อมูลล่าสุดเป็นไฟล์ HTML เดียว เปิดดับเบิลคลิกได้ (ต้องมีอินเทอร์เน็ตเพื่อโหลดไลบรารีกราฟ)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), d = p => fs.readFileSync(path.join(root, 'docs', p), 'utf8');
const js = p => '<script>' + d(p).replace(/<\/script/gi, '<\\/script') + '</script>';
let html = d('index.html')
  .replace(/<link rel="stylesheet" href="assets\/css\/style\.css[^"]*">/, () => '<style>' + d('assets/css/style.css') + '</style>')
  .replace(/<link rel="stylesheet" href="assets\/css\/infographic\.css[^"]*">/, () => '<style>' + d('assets/css/infographic.css') + '</style>')
  .replace(/<script src="(config\.js|assets\/js\/([a-z]+|table-png)\.js)(\?v=[\d.]+)?" defer><\/script>\n/g, '')
  .replace(/<script src="assets\/js\/auth\.js[\s\S]*?<\/script>\n/, '') // ไฟล์ออฟไลน์ไม่มีล็อกอิน
  .replace(/<!-- ปิดปรับปรุงเว็บ[^\n]*\n<script src="assets\/js\/site-gate\.js[\s\S]*?<\/script>\n/, '') // ไฟล์ออฟไลน์ไม่มีประตูปิดปรับปรุง
  .replace('</body>', () => '<script type="application/json" id="embedded-data">' + d('data/public-summary.json').replace(/</g, '\\u003c') + '</script>\n' +
    '<script>addEventListener("DOMContentLoaded",function(){});</script>\n</body>');
// โค้ดของระบบต้องรันหลังไลบรารี (defer) จึงรันตอน DOMContentLoaded
const app = ['config.js', 'assets/js/core.js', 'assets/js/datepicker.js', 'assets/js/infographic.js', 'assets/js/app.js', 'assets/js/table-png.js'].map(d).join('\n;\n').replace(/<\/script/gi, '<\\/script');
html = html.replace('</body>', () => '<script>addEventListener("DOMContentLoaded",function(){\n' + app + '\n});</script>\n</body>')
  .replace('<script>addEventListener("DOMContentLoaded",function(){});</script>\n', '');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/Health_Checkup_2570_Dashboard.html'), html);
console.log('dist/Health_Checkup_2570_Dashboard.html', html.length);
