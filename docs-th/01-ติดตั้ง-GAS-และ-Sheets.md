# ติดตั้ง Google Apps Script และ Google Sheets

1. เข้า https://script.google.com ด้วยบัญชีของหน่วยงาน กด New project ตั้งชื่อ `HEALTH CHECKUP 2570`
2. Project Settings เปิด "Show appsscript.json manifest file"
3. สร้างไฟล์ในโปรเจกต์ให้ครบตามโฟลเดอร์ `gas/` (ไฟล์ `.gs` เป็น Script, ไฟล์ `.html` เป็น HTML ใช้ชื่อเดียวกันไม่ต้องพิมพ์นามสกุล) แล้ววางเนื้อหา รวมถึง `appsscript.json`
   - ถ้าใช้ clasp: `npm i -g @google/clasp`, `clasp login`, `clasp create --type standalone --rootDir gas`, `clasp push`
4. เลือกฟังก์ชัน `setupSystem` แล้วกด Run และอนุญาตสิทธิ์ ระบบสร้าง Google Sheets ฐานข้อมูล ทะเบียน 78 หน่วย และตั้งผู้รันเป็นผู้ดูแลคนแรก
5. Deploy > New deployment > Web app: Execute as **Me**, Who has access **Anyone with Google account** แล้วคัดลอก URL `/exec`
6. เพิ่มผู้ดูแลคนอื่น: แก้อีเมลใน `editorAddAdmin` แล้วกด Run หรือแก้ Script Properties `ADMIN_EMAILS`

หมายเหตุ: เมื่อ deploy แบบ Execute as Me ระบบอ่านอีเมลผู้ใช้ได้เฉพาะบัญชีในโดเมน Google Workspace เดียวกับเจ้าของ
ถ้าผู้ดูแลใช้ Gmail ทั่วไปคนอื่น ให้เปลี่ยนเป็น Execute as **User accessing the web app** และแชร์ Google Sheets ให้ผู้ดูแลคนนั้น
ถ้าอ่านอีเมลไม่ได้ ระบบปฏิเสธการเข้าถึงเสมอ

## ค่าลับ (Project Settings > Script Properties)

| Property | ค่า |
| --- | --- |
| `GITHUB_TOKEN` | fine-grained token สิทธิ์ Contents: Read and write เฉพาะ repo นี้ |
| `GITHUB_REPO` | `ชื่อบัญชี/health-checkup-2570` |
| `GITHUB_BRANCH` | `main` |
| `GITHUB_PATH` | `docs/data/public-summary.json` |

ถ้าไม่ใช้ GitHub ให้ตั้ง `PUBLIC_API_ENABLED` = `TRUE` ในชีต CONFIG, deploy แบบ Anyone และตั้ง `dataUrl` ใน `docs/config.js` เป็น `.../exec?api=public`
