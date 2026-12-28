# Dashboard Monitor HEALTH CHECKUP 2570 จังหวัดแม่ฮ่องสอน

พัฒนาโดย กลุ่มงานประกันสุขภาพยุทธศาสตร์ โรงพยาบาลแม่สะเรียง

## ส่วนประกอบ

| โฟลเดอร์ | คืออะไร |
| --- | --- |
| `docs/` | หน้า Dashboard (GitHub Pages) และข้อมูลสรุปล่าสุด `docs/data/public-summary.json` |
| `gas/` | ระบบผู้ดูแล Google Apps Script + Google Sheets |
| `extension/` | ส่วนขยาย Chrome "ดึง HC2570" (`npm run build:ext`) |
| `shared/` | แกนคำนวณกลาง (แก้ที่นี่ที่เดียว แล้ว `npm run sync`) |
| `tools/` | ตัวดึงข้อมูล `collector.js` และสคริปต์สร้างไฟล์ |
| `data/` | ทะเบียนหน่วยบริการ และข้อมูลดึงชุดเริ่มต้น (23 ธ.ค. 2569) |
| `tests/` | ชุดทดสอบ |
| `docs-th/` | คู่มือ |
| `dist/` | ไฟล์ HTML เดียว เปิดดูได้ทันที (`npm run build:single`) |

## การไหลของข้อมูล

Doctor Assist (ต้องล็อกอิน) → ส่วนขยายหรือปุ่มบุ๊กมาร์ก "ดึง HC2570" → หน้าผู้ดูแลรับข้อมูล ตรวจ และเก็บลง Google Sheets → กดเผยแพร่ → `public-summary.json` → Dashboard

## คู่มือ

1. [ติดตั้ง Google Apps Script และ Google Sheets](docs-th/01-ติดตั้ง-GAS-และ-Sheets.md)
2. [เผยแพร่ด้วย GitHub Pages](docs-th/02-GitHub-Pages.md)
3. [ใช้งานหน้าผู้ดูแลและอัปเดตข้อมูล](docs-th/03-คู่มือผู้ดูแล.md)
4. [พจนานุกรมข้อมูลและแหล่งข้อมูล](docs-th/04-ข้อมูล.md)
5. [รายงานผลทดสอบและข้อจำกัด](docs-th/05-รายงานผลทดสอบ.md)
