// ปุ่มลอยบน Doctor Assist: กดแล้วจึงดึง (ไม่ดึงเอง)
(function () {
  if (document.getElementById('hc2570-btn')) return;
  var b = document.createElement('button');
  b.id = 'hc2570-btn';
  b.type = 'button';
  b.textContent = 'ดึง HC2570';
  b.style.cssText = 'position:fixed;z-index:999998;right:16px;bottom:80px;border:0;border-radius:10px;padding:10px 22px;background:linear-gradient(90deg,#3B82F6,#14B8A6);color:#fff;font:800 15px "Noto Sans Thai",sans-serif;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.25)';
  b.addEventListener('click', runCollector);
  document.documentElement.appendChild(b);
})();
