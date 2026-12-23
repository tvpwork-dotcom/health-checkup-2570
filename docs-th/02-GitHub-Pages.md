# เผยแพร่ Dashboard ด้วย GitHub Pages

GitHub Pages บนบัญชีฟรีใช้ได้กับ repo แบบ **public** เท่านั้น ถ้าเปลี่ยนเป็น public ข้อมูลรวมรายหน่วยบริการใน `docs/data` และ `data/` จะเห็นได้ทุกคน (ไม่มีข้อมูลรายบุคคล)

1. ตัดสินใจเรื่อง public แล้ว Settings > General > Change visibility
2. Settings > Pages > Source: Deploy from a branch, Branch `main`, Folder `/docs`
3. ใส่ URL หน้าผู้ดูแล (`/exec`) ใน `docs/config.js` ช่อง `adminUrl`

ไม่ต้องการ public: ใช้ไฟล์ `dist/Health_Checkup_2570_Dashboard.html` ส่งให้ผู้ใช้เปิดในเครื่องได้

## โดเมน

`health-checkup-mhs70.datamindsets.net` ตั้ง CNAME ใน Cloudflare ไปที่ `tvpwork-dotcom.github.io` (DNS only) แล้ว และมีไฟล์ `docs/CNAME` ให้ GitHub Pages
หลังเปิด Pages ให้ติ๊ก Enforce HTTPS เมื่อใบรับรองออกแล้ว
