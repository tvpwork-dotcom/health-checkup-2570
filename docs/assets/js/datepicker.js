/* ปฏิทินเลือกวันที่แบบ วัน เดือน ปี พ.ศ.
 * ใช้ครอบ <select> ที่ value (หรือ data-date ของ option) เป็น YYYY-MM-DD: thaiDatePicker(select) เลือกได้เฉพาะวันที่มีใน option
 * เลือกแล้วตั้ง select.value และยิง change ตามปกติ; ถ้าโค้ดอื่นเปลี่ยน value ให้เรียก select.dpRefresh()
 */
(function () {
  'use strict';
  var FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var DAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
  var open = null;
  function text(iso) { return iso ? Number(iso.slice(8, 10)) + ' ' + FULL[Number(iso.slice(5, 7)) - 1] + ' ' + (Number(iso.slice(0, 4)) + 543) : 'เลือกวันที่'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function close() { if (!open) return; open.panel.hidden = true; open.btn.setAttribute('aria-expanded', 'false'); open = null; }
  document.addEventListener('click', close);

  window.thaiDatePicker = function (sel) {
    if (sel.dpRefresh) { sel.dpRefresh(); return; }
    var box = document.createElement('span'); box.className = 'dp';
    box.innerHTML = '<button type="button" class="dp-btn" aria-haspopup="dialog" aria-expanded="false"><span></span><i class="fa-solid fa-calendar-days"></i></button><div class="dp-panel" role="dialog" hidden></div>';
    sel.parentNode.insertBefore(box, sel.nextSibling);
    sel.classList.add('sr-only'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    var btn = box.firstChild, panel = box.lastChild, me = { btn: btn, panel: panel }, month = '';
    var label = sel.getAttribute('aria-label') || (sel.parentNode.firstChild.textContent || '').trim() || 'วันที่';
    function dateOf(o) { return o ? o.getAttribute('data-date') || o.value : ''; }
    function values() { return Array.prototype.map.call(sel.options, dateOf); }
    function current() { return dateOf(sel.options[sel.selectedIndex]); }
    function draw() {
      var list = values(), y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7));
      var first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), count = new Date(Date.UTC(y, m, 0)).getUTCDate();
      var html = '<div class="dp-head"><button type="button" data-move="-1" aria-label="เดือนก่อนหน้า"' + (month <= list[0].slice(0, 7) ? ' disabled' : '') + '>‹</button><b>' + FULL[m - 1] + ' ' + (y + 543) + '</b>' +
        '<button type="button" data-move="1" aria-label="เดือนถัดไป"' + (month >= list[list.length - 1].slice(0, 7) ? ' disabled' : '') + '>›</button></div><div class="dp-grid">' +
        DAYS.map(function (d) { return '<em>' + d + '</em>'; }).join('');
      for (var i = 0; i < first; i++) html += '<span></span>';
      for (var d = 1; d <= count; d++) {
        var iso = month + '-' + pad(d);
        html += '<button type="button" data-day="' + iso + '" aria-label="' + text(iso) + '"' + (list.indexOf(iso) < 0 ? ' disabled' : '') + (iso === current() ? ' class="on" aria-pressed="true"' : '') + '>' + d + '</button>';
      }
      panel.innerHTML = html + '</div>';
    }
    btn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (open === me) { close(); return; }
      close(); month = (current() || values()[0]).slice(0, 7); draw(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); open = me;
      var on = panel.querySelector('.on'); if (on) on.focus();
    });
    panel.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var t = ev.target;
      if (t.dataset.move) { var d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + Number(t.dataset.move), 1)); month = d.toISOString().slice(0, 7); draw(); }
      else if (t.dataset.day) { sel.selectedIndex = values().indexOf(t.dataset.day); close(); sel.dpRefresh(); btn.focus(); sel.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    box.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { close(); btn.focus(); } });
    sel.dpRefresh = function () { btn.firstChild.textContent = text(current()); btn.setAttribute('aria-label', label + ' ' + text(current())); };
    sel.dpRefresh();
  };
})();
