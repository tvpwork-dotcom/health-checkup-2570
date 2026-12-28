/* Dashboard Monitor HEALTH CHECKUP 2570 — หน้าสาธารณะ (อ่านอย่างเดียว)
 * ทุก KPI กราฟ ตาราง และข้อความวิเคราะห์ ใช้ตัวกรองชุดเดียวกัน (S)
 */
(function () {
  'use strict';
  var C = window.HCCore, CFG = window.DASHBOARD_CONFIG || {};
  var COLORS = { region: '#E11D74', otherProvince: '#F97316', province: '#06B6D4', district: '#8B5CF6', unit: '#2563EB', type: '#EAB308', base: '#0F6A45' };
  var AGE_COLORS = ['#2563EB', '#06B6D4', '#10B981', '#EAB308', '#F97316', '#8B5CF6', '#E11D74'];
  var PALETTE = ['#2563EB', '#06B6D4', '#8B5CF6', '#E11D74', '#F97316', '#10B981', '#6366F1', '#EAB308'];
  var LEVELS = { region: 'เขตสุขภาพ', otherProvince: 'จังหวัดในเขต', province: 'จังหวัด', district: 'อำเภอ', type: 'ประเภท', unit: 'หน่วยบริการ' };
  var TABS = [
    { id: 'province', name: 'ภาพรวมจังหวัด', icon: 'fa-chart-pie', note: 'สรุปเป็นภาพ', tabs: [['exec', 'ภาพรวมจังหวัด', 'fa-chart-pie'], ['agex', 'ภาพรวมกลุ่มอายุจังหวัด', 'fa-people-group'], ['agetype', 'ภาพรวมกลุ่มอายุแยกประเภทหน่วยบริการ', 'fa-hospital']] },
    { id: 'rexec', name: 'ภาพรวมเขต1', icon: 'fa-earth-asia', note: 'สรุปเป็นภาพ', tabs: [['rexec', 'ภาพรวมเขต1', 'fa-earth-asia']] },
    { id: 'monitor', name: 'Monitor ผลการดำเนินงานจังหวัด', icon: 'fa-display', note: 'ปฏิทินรายวัน', tabs: [['monitor', 'Monitor ผลการดำเนินงานจังหวัด', 'fa-calendar-days']] },
    { id: 'rmonitor', name: 'Monitor ผลการดำเนินงานเขต1', icon: 'fa-display', note: 'ปฏิทินรายจังหวัด', tabs: [['rmonitor', 'Monitor ผลการดำเนินงานเขต1', 'fa-display']] },
    { id: 'trend', name: 'แนวโน้ม', icon: 'fa-arrow-trend-up', note: 'ตามช่วงเวลา', tabs: [['trend', 'แนวโน้ม', 'fa-arrow-trend-up']] },
    { id: 'overview', name: 'ภาพรวม', icon: 'fa-gauge-high', note: 'ช่วงอายุ', tabs: [['age', 'ช่วงอายุ', 'fa-children']] },
    { id: 'area', name: 'พื้นที่และหน่วยบริการ', icon: 'fa-map-location-dot', tabs: [['district', '7 อำเภอ', 'fa-map'], ['facility', 'หน่วยบริการในอำเภอ', 'fa-hospital'], ['ranking', 'จัดอันดับทั้งจังหวัด', 'fa-ranking-star'], ['type', 'ประเภทหน่วยบริการ', 'fa-shapes']] },
    { id: 'analysis', name: 'วิเคราะห์เชิงลึก', icon: 'fa-chart-line', tabs: [['gender', 'เพศ', 'fa-venus-mars'], ['status', 'สถานะลงทะเบียน', 'fa-circle-check'], ['cross', 'หลายมิติ', 'fa-table-cells']] },
    { id: 'report', name: 'รายงานและข้อมูล', icon: 'fa-file-lines', tabs: [['onepage', 'รายงานผู้บริหาร', 'fa-file-image'], ['data', 'ฐานข้อมูลและส่งออก', 'fa-database'], ['quality', 'คุณภาพข้อมูลและประวัติ', 'fa-shield-halved'], ['exec2', 'ภาพรวมแม่ฮ่องสอน_v2', 'fa-gauge-high'], ['region', 'เปรียบเทียบระดับเขต', 'fa-earth-asia']] }
  ];
  var lastTab = {};
  var POPULATION_URL = 'https://person-hdc-mhs1.datamindsets.net/';
  /* แท็บที่ผู้ดูแลปิด (hidden_tabs จาก site-gate.js); ผู้ดูแลเห็นครบ */
  var TABS_ALL = TABS, hiddenInfo = null;
  var PUBLIC_VIEW = 'hc2570.publicView';
  function publicView() { try { return sessionStorage.getItem(PUBLIC_VIEW) === '1'; } catch (e) { return false; } }
  /** ปิดสำหรับหน้าจอนี้: คนทั่วไปตามรายการที่ปิด; ผู้ดูแลเห็นครบ เว้นแต่เลือกดูแบบคนทั่วไป */
  function isHidden(id) { var t = hiddenInfo; return !!t && (t.has(id) || (publicView() && t.preview.indexOf(id) >= 0)); }
  /** ผู้ดูแลเห็นแท็บที่ปิดอยู่: ติดป้าย "ปิด" ให้รู้ว่าคนทั่วไปไม่เห็น */
  function offMark(id) {
    if (!hiddenInfo || publicView()) return '';
    if (hiddenInfo.preview.indexOf(id) >= 0) return ' <em class="off-mark">ปิด</em>';
    return (hiddenInfo.loginPreview || []).indexOf(id) >= 0 ? ' <em class="off-mark">สมาชิก</em>' : '';
  }
  /* แท็บที่ต้อง log in (login_tabs): ผู้ที่ยังไม่เข้าสู่ระบบเห็นการ์ดให้เข้าสู่ระบบแทนเนื้อหา */
  function memberOnly(id) { var t = hiddenInfo; return !!t && !!t.loginPreview && publicView() && t.loginPreview.indexOf(id) >= 0; }
  function isLocked(id) { var t = hiddenInfo; return !!t && (!!(t.needsLogin && t.needsLogin(id)) || memberOnly(id)); }
  function lockCard() { return '<div class="state-box"><i class="fa-solid fa-lock"></i> หน้านี้สำหรับสมาชิก กรุณาเข้าสู่ระบบ<br><button type="button" class="source-btn" id="lockLogin">เข้าสู่ระบบ</button></div>'; }
  function applyTabs(t) {
    hiddenInfo = t;
    if (t && t.member && window.MSAuth) window.MSAuth.buttons(t.admin, t.member.name);
    TABS = TABS_ALL.map(function (g) { return Object.assign({}, g, { tabs: g.tabs.filter(function (x) { return !isHidden(x[0]); }) }); })
      .filter(function (g) { return g.tabs.length; });
  }
  function shownTab(id) { return TABS.some(function (g) { return g.tabs.some(function (t) { return t[0] === id; }); }); }
  function catOf(tab) { return TABS.filter(function (g) { return g.tabs.some(function (t) { return t[0] === tab; }); })[0] || TABS[0]; }
  var METRICS = [
    ['value', 'ยอดช่วงวันที่เลือก'], ['cumulative', 'ยอดสะสมถึงวันสิ้นสุด'], ['active', 'ยอดลงทะเบียนจริง'], ['avg', 'เฉลี่ยต่อวัน'],
    ['cancelled', 'จำนวนยกเลิก'], ['cancelRate', 'ร้อยละยกเลิก'], ['change', '% เปลี่ยนจากช่วงก่อนหน้า']
  ];
  C.AGES.forEach(function (a, i) { METRICS.push(['age' + i, 'ลงทะเบียนอายุ ' + a + ' ปี (เต็มช่วง)']); });

  var DS = null, E = null, S = null, charts = {}, tables = {}, sortState = {}, view = { district: '', drill: '', top: '10', rankType: '', rankDistrict: '', search: '', trend: 'daily', chartType: 'line', row: 'district', col: 'age', cmpA: null, layout: 'p169', pages: {}, open: {}, size: savedSize(), hidden: {}, regionExtra: true };
  var $ = function (id) { return document.getElementById(id); };

  // ------------------------------------------------------------ รูปแบบตัวเลข
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n0(v) { return v === null || v === undefined || isNaN(v) ? 'N/A' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function n1(v) { return v === null || v === undefined || isNaN(v) ? 'N/A' : Number(v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function p1(v) { return v === null || v === undefined || isNaN(v) ? 'N/A' : n1(v) + '%'; }
  function sg(v) { return v === null || v === undefined ? 'N/A' : (v > 0 ? '+' : '') + n0(v); }
  function sgp(v) { return v === null || v === undefined ? 'N/A' : (v > 0 ? '+' : '') + p1(v); }

  // ------------------------------------------------------------ ตัวกรอง
  function flt() { return { i0: S.i0, i1: S.i1, status: S.status, age: S.age, gender: S.gender }; }
  function M(e) {
    var f = flt(), m = C.metrics(e, DS, f);
    C.AGES.forEach(function (a, i) { m['age' + i] = S.i0 === 0 && S.i1 === DS.dates.length - 1 && e && e.in_source && e.age ? e.age[i] : null; });
    return m;
  }
  function V(e) { return C.value(e, DS, flt()); }
  function base() { return E.map[S.base] || E.province; }
  function metricLabel(k) { return METRICS.filter(function (m) { return m[0] === k; })[0][1]; }
  function fmtMetric(k, v) { return k === 'cancelRate' || k === 'change' ? p1(v) : k === 'avg' ? n1(v) : n0(v); }
  function measureText() {
    var t = C.STATUS_LABEL[S.status];
    if (S.age >= 0) t += ' · อายุ ' + C.AGES[S.age] + ' ปี';
    if (S.gender) t += ' · เพศ' + { male: 'ชาย', female: 'หญิง', unknown: 'ไม่ระบุ' }[S.gender];
    return t;
  }
  /** ข้อความตัวกรองสำหรับหัวรายงาน: ไม่เขียน "ลงทะเบียนจริง" ซ้ำ เพราะมีบรรทัดยอดลงทะเบียนจริงอยู่แล้ว */
  function measureExtra() { return measureText().replace(/^ลงทะเบียนจริง(?: · )?/, ''); }
  /** เวลาของข้อมูลชุดที่แสดง (เวลาไทย) ใช้กับวันล่าสุดที่ข้อมูลยังเพิ่มได้ */
  function atTime() { var m = C.thaiDateTime(DS.fetched_at).match(/\d\d:\d\d น\.$/); return m ? 'ณ เวลา ' + m[0] : ''; }
  function rangeText() { return C.thaiDate(DS.dates[S.i0]) + ' – ' + C.thaiDate(DS.dates[S.i1]); }
  function isFull() { return S.i0 === 0 && S.i1 === DS.dates.length - 1; }
  /** หน่วยบริการตามตัวกรองอำเภอ ประเภท และรายการที่เลือก */
  function scopeUnits() {
    return E.units.filter(function (u) {
      return (!S.districts.length || S.districts.indexOf(u.district) >= 0) && (!S.units.length || S.units.indexOf(u.id) >= 0) && (!S.type || u.type === S.type);
    });
  }
  function scoped() { return S.districts.length || S.units.length || S.type; }
  function scopeEntity() { return scoped() ? C.aggregate('scope', 'district', 'ขอบเขตที่เลือก', scopeUnits()) : E.province; }

  function defaults() {
    return { i0: 0, i1: DS.dates.length - 1, districts: [], units: [], type: '', age: -1, gender: '', status: 'active', level: 'district', compare: ['region'], base: 'province', metric: 'value' };
  }
  function opt(v, t, sel) { return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(t) + '</option>'; }
  function multiValues(el) { return Array.prototype.filter.call(el.options, function (o) { return o.selected; }).map(function (o) { return o.value; }); }
  function fillUnits(districts, selected) {
    $('fUnits').innerHTML = E.units.filter(function (u) { return !districts.length || districts.indexOf(u.district) >= 0; })
      .map(function (u) { return opt(u.id, u.code + ' ' + u.name, selected.indexOf(u.id) >= 0); }).join('');
  }
  function fillCompare(level, selected) {
    var list = E.all.filter(function (e) { return e.level === level; });
    if (level !== 'region' && E.region && selected.indexOf('region') >= 0) list = [E.region].concat(list);
    $('fCompare').innerHTML = list.map(function (e) { return opt(e.id, e.code ? e.code + ' ' + e.name : e.name, selected.indexOf(e.id) >= 0); }).join('');
  }
  function syncForm() {
    var d = DS.dates;
    var days = d.map(function (x) { return opt(x, C.thaiDate(x), false); }).join('');
    $('fStart').innerHTML = days; $('fEnd').innerHTML = days;
    $('fStart').value = d[S.i0]; $('fEnd').value = d[S.i1];
    $('fYear').innerHTML = opt('2570', '2570', true);
    $('fDistricts').innerHTML = E.districts.map(function (x) { return opt(x.district, x.district, S.districts.indexOf(x.district) >= 0); }).join('');
    fillUnits(S.districts, S.units);
    $('fType').innerHTML = opt('', 'ทุกประเภท', !S.type) + E.types.map(function (t) { return opt(t.name, t.name, S.type === t.name); }).join('');
    $('fAge').innerHTML = opt(-1, 'ทุกกลุ่มอายุ', S.age < 0) + C.AGES.map(function (a, i) { return opt(i, a + ' ปี', S.age === i); }).join('');
    $('fGender').innerHTML = [['', 'ทุกเพศ'], ['male', 'ชาย'], ['female', 'หญิง'], ['unknown', 'ไม่ระบุ']].map(function (g) { return opt(g[0], g[1], S.gender === g[0]); }).join('');
    $('fStatus').innerHTML = Object.keys(C.STATUS_LABEL).map(function (k) { return opt(k, C.STATUS_LABEL[k], S.status === k); }).join('');
    $('fLevel').innerHTML = ['region', 'otherProvince', 'district', 'type', 'unit'].map(function (l) { return opt(l, LEVELS[l], S.level === l); }).join('');
    fillCompare(S.level, S.compare);
    $('fBase').innerHTML = ['province', 'region', 'otherProvince', 'district', 'type', 'unit'].map(function (l) {
      var list = E.all.filter(function (e) { return e.level === l && e.in_source; });
      return list.length ? '<optgroup label="' + LEVELS[l] + '">' + list.map(function (e) { return opt(e.id, e.code ? e.code + ' ' + e.name : e.name, S.base === e.id); }).join('') + '</optgroup>' : '';
    }).join('');
    $('fMetric').innerHTML = METRICS.map(function (m) { return opt(m[0], m[1], S.metric === m[0]); }).join('');
    window.thaiDatePicker($('fStart')); window.thaiDatePicker($('fEnd'));
    limits();
    refreshPickers();
    chips();
  }
  /** ปิดตัวกรองที่ข้อมูลไม่รองรับ */
  function limits() {
    var i0 = DS.dates.indexOf($('fStart').value), i1 = DS.dates.indexOf($('fEnd').value);
    var age = Number($('fAge').value), gender = $('fGender').value;
    var lim = C.filterLimits(DS, { i0: i0, i1: i1, age: age, gender: gender });
    $('fAge').disabled = !lim.allowAge; $('fGender').disabled = !lim.allowGender;
    if (!lim.full) { $('fAge').value = -1; $('fGender').value = ''; }
    $('filterNote').classList.toggle('limit', !lim.full); // หน้าที่ไม่มีตัวกรองอายุ/เพศ ซ่อนข้อความนี้ด้วย CSS
    $('filterNote').textContent = lim.full ? '' : 'ช่วงวันที่บางส่วน: ปิดตัวกรองอายุ/เพศ เพราะต้นทางไม่มีข้อมูลแยกรายวัน';
  }
  function readForm() {
    var i0 = DS.dates.indexOf($('fStart').value), i1 = DS.dates.indexOf($('fEnd').value);
    if (i0 < 0 || i1 < 0 || i0 > i1) { $('filterNote').classList.remove('limit'); $('filterNote').textContent = 'ช่วงวันที่ไม่ถูกต้อง (ต้องอยู่ในช่วงข้อมูล และวันเริ่มไม่เกินวันสิ้นสุด)'; return false; }
    S.i0 = i0; S.i1 = i1;
    S.districts = multiValues($('fDistricts')); S.units = multiValues($('fUnits'));
    S.type = $('fType').value; S.age = isFull() ? Number($('fAge').value) : -1; S.gender = isFull() ? $('fGender').value : '';
    S.status = $('fStatus').value; S.level = $('fLevel').value; S.compare = multiValues($('fCompare'));
    S.base = $('fBase').value; S.metric = $('fMetric').value;
    return true;
  }

  function apply() {
    if (!readForm()) return;
    view.pages = {}; view.district = S.districts.length ? S.districts[0] : view.district;
    refreshPickers(); chips(); render();
  }

  // ------------------------------------------------------------ ตัวเลือกหลายรายการแบบติ๊ก (ค่าจริงอยู่ใน <select multiple> เดิม)
  var PICKERS = ['fDistricts', 'fUnits', 'fCompare'];
  function closePickers(except) {
    PICKERS.forEach(function (id) {
      if (id === except) return;
      var w = $(id + '-picker'); if (!w) return;
      w.querySelector('.picker-panel').hidden = true; w.querySelector('.picker-btn').setAttribute('aria-expanded', 'false');
    });
  }
  function buildPickers() {
    PICKERS.forEach(function (id) {
      var sel = $(id), w = document.createElement('div');
      w.className = 'picker'; w.id = id + '-picker';
      w.innerHTML = '<button type="button" class="picker-btn" aria-expanded="false" aria-haspopup="true" aria-label="' + esc(sel.parentNode.querySelector('label').textContent) + '"><span></span><i class="fa-solid fa-chevron-down"></i></button>' +
        '<div class="picker-panel" hidden>' + (sel.dataset.search ? '<input type="search" class="picker-search" placeholder="' + esc(sel.dataset.search) + '" aria-label="' + esc(sel.dataset.search) + '">' : '') +
        '<div class="picker-tools"><button type="button" data-pick="all">เลือกทั้งหมด</button><button type="button" data-pick="none">ล้าง</button></div><div class="picker-list"></div></div>';
      sel.classList.add('sr-only'); sel.tabIndex = -1;
      sel.parentNode.appendChild(w);
      var btn = w.querySelector('.picker-btn'), panel = w.querySelector('.picker-panel'), search = w.querySelector('.picker-search');
      btn.addEventListener('click', function () {
        var open = panel.hidden; closePickers(id); panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
        if (open && search) search.focus();
      });
      if (search) search.addEventListener('input', function () {
        var q = search.value.trim().toLowerCase();
        Array.prototype.forEach.call(w.querySelectorAll('.picker-list label'), function (l) { l.hidden = l.textContent.toLowerCase().indexOf(q) < 0; });
      });
      w.querySelector('.picker-list').addEventListener('change', function (ev) {
        sel.options[Number(ev.target.value)].selected = ev.target.checked;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      });
      w.querySelector('.picker-tools').addEventListener('click', function (ev) {
        var mode = ev.target.dataset.pick; if (!mode) return;
        var shown = Array.prototype.filter.call(w.querySelectorAll('.picker-list label'), function (l) { return !l.hidden; });
        if (mode === 'none') Array.prototype.forEach.call(sel.options, function (o) { o.selected = false; });
        else shown.forEach(function (l) { sel.options[Number(l.firstChild.value)].selected = true; });
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      });
      w.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { closePickers(); btn.focus(); } });
    });
    document.addEventListener('click', function (ev) { if (!ev.target.closest('.picker')) closePickers(); });
  }
  function refreshPickers() {
    PICKERS.forEach(function (id) {
      var sel = $(id), w = $(id + '-picker'); if (!w) return;
      var opts = Array.prototype.slice.call(sel.options), chosen = opts.filter(function (o) { return o.selected; });
      w.querySelector('.picker-btn span').textContent = !chosen.length ? sel.dataset.empty : chosen.length === 1 ? chosen[0].textContent : 'เลือก ' + chosen.length + ' รายการ';
      w.querySelector('.picker-btn').classList.toggle('has-value', chosen.length > 0);
      var list = w.querySelector('.picker-list'), top = list.scrollTop, search = w.querySelector('.picker-search'), q = search ? search.value.trim().toLowerCase() : '';
      var focused = list.contains(document.activeElement) ? document.activeElement.value : null;
      list.innerHTML = opts.map(function (o, i) { return '<label' + (o.textContent.toLowerCase().indexOf(q) < 0 ? ' hidden' : '') + '><input type="checkbox" value="' + i + '"' + (o.selected ? ' checked' : '') + '><span>' + esc(o.textContent) + '</span></label>'; }).join('');
      list.scrollTop = top;
      if (focused !== null) { var box = list.querySelector('input[value="' + focused + '"]'); if (box) box.focus(); }
    });
  }
  /** ป้ายสรุปตัวกรองที่ใช้อยู่ กด × เพื่อเอาออก */
  function chips() {
    var d = defaults(), list = [];
    function text(id) { var o = $(id).options[$(id).selectedIndex]; return o ? o.textContent : ''; }
    function add(key, label) { list.push('<button type="button" class="fchip" data-clear="' + key + '" aria-label="เอาตัวกรองออก: ' + esc(label) + '">' + esc(label) + ' <i class="fa-solid fa-xmark"></i></button>'); }
    if (!isFull()) add('range', C.thaiDate(DS.dates[S.i0], true) + ' – ' + C.thaiDate(DS.dates[S.i1], true));
    if (S.districts.length) add('districts', S.districts.length === 1 ? 'อ.' + S.districts[0] : 'อำเภอ ' + S.districts.length + ' แห่ง');
    if (S.units.length) add('units', 'หน่วยบริการ ' + S.units.length + ' แห่ง');
    if (S.status !== d.status) add('status', C.STATUS_LABEL[S.status]);
    if (S.type) add('type', S.type);
    if (S.age >= 0) add('age', 'อายุ ' + C.AGES[S.age] + ' ปี');
    if (S.gender) add('gender', 'เพศ' + text('fGender'));
    if (S.compare.join() !== d.compare.join() || S.level !== d.level) add('compare', 'เปรียบเทียบ ' + S.compare.length + ' รายการ');
    if (S.base !== d.base) add('base', 'ฐาน: ' + base().name);
    if (S.metric !== d.metric) add('metric', 'จัดอันดับ: ' + metricLabel(S.metric));
    $('filters').classList.toggle('filtered', list.length > 0);
    $('activeChips').innerHTML = list.length ? list.join('') : '<span class="chips-empty">ทั้งจังหวัด · ทั้งช่วงข้อมูล</span>';
    Array.prototype.forEach.call(document.querySelectorAll('[data-range]'), function (b) {
      var on = S.i1 === DS.dates.length - 1 && S.i0 === quickStart(b.dataset.range);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
  }
  function quickStart(n) {
    var last = DS.dates.length - 1;
    if (n === 'all') return 0;
    if (n === 'month') { var m = DS.dates[last].slice(0, 7); return DS.dates.map(function (d) { return d.slice(0, 7); }).indexOf(m); }
    return Math.max(0, last - Number(n) + 1);
  }
  function clearFilter(key) {
    var d = defaults();
    if (key === 'range') { S.i0 = d.i0; S.i1 = d.i1; }
    else if (key === 'compare') { S.compare = d.compare; S.level = d.level; }
    else { S[key] = d[key]; if (key === 'districts') view.district = ''; }
    syncForm(); render();
  }

  // ------------------------------------------------------------ โครงการ์ด ตาราง กราฟ
  /** ตารางพับได้ใต้กราฟและบทวิเคราะห์ (ส่งออกได้เหมือนตารางหลัก) */
  function dataBox(id, name, cols, rows) {
    return '<details class="data-table-box no-print" data-box="' + id + '"' + (view.open[id] ? ' open' : '') + '><summary><span><i class="fa-solid fa-table"></i> ตารางข้อมูล: ' + esc(name) + '</span><small>' + rows.length + ' แถว · ส่งออกได้</small></summary>' + table(id, name, cols, rows) + '</details>';
  }
  function chartData(id, name, cfg) {
    var f = cfg.unit === '%' ? p1 : cfg.decimals ? n1 : n0;
    var cols = [T('รายการ')].concat(cfg.datasets.map(function (d) { return N(d.label + (cfg.unit === '%' ? ' (%)' : ''), f); }));
    return dataBox('c_' + id, name, cols, cfg.labels.map(function (l, i) { return [l].concat(cfg.datasets.map(function (d) { var v = d.data[i]; return v === undefined ? null : v; })); }));
  }
  function card(color, cls, title, sub, body) {
    body = body.replace(/<!--data:(\w+)-->/g, function (_, id) {
      var q = queue.filter(function (x) { return x.id === id; })[0];
      return chartData(id, title, q.cfg);
    });
    return '<article class="card card-top-' + color + ' ' + (cls || 'col-12') + '"><div class="card-head"><div><h3>' + esc(title) + '</h3><div class="card-sub">' + esc(sub || (rangeText() + ' · ' + measureText())) + '</div></div></div>' + body + '</article>';
  }
  function analysis(items, note) {
    items = items.filter(Boolean);
    var tab = buildTab, n = ++analysisNo, id = 'an_' + tab + '_' + n;
    return items.length ? '<div class="chart-analysis"><h5><i class="fa-solid fa-magnifying-glass-chart"></i> ประเด็นสำคัญ</h5><ul class="insight-list">' + items.map(function (t) { return '<li>' + esc(t).replace(/^([^:]{2,14}:)/, '<b>$1</b>') + '</li>'; }).join('') + '</ul>' + (note ? '<p class="ana-note">' + esc(note) + '</p>' : '') +
      dataBox(id, 'บทวิเคราะห์ ' + tabName(tab) + (n > 1 ? ' ' + n : ''), [N('ลำดับ'), T('ข้อวิเคราะห์จากข้อมูล')], items.map(function (t, i) { return [i + 1, t]; })) + '</div>' : '';
  }
  function tabName(tab) { return catOf(tab).tabs.filter(function (t) { return t[0] === tab; })[0][1]; }
  var buildTab = 'exec', analysisNo = 0, kpiRows = [];
  var queue = [];
  /** cfg: {type, labels, datasets:[{label,data,color|colors}], horizontal, stacked, unit, height, onClick, pctStack} */
  /** กราฟแท่งเปรียบเทียบหน่วยงานเรียงจากมากไปน้อยเสมอ ยกเว้นแกนที่มีลำดับตามธรรมชาติ (เวลา กลุ่มอายุ) */
  function sortDesc(cfg) {
    if (cfg.type === 'line' || cfg.type === 'doughnut' || cfg.ordered || cfg.pctStack || cfg.labels === C.AGES || cfg.labels.length < 2) return cfg;
    var bars = cfg.datasets.filter(function (d) { return !d.line; });
    if (cfg.sortBy !== undefined) bars = [bars[cfg.sortBy]];
    var key = cfg.labels.map(function (_, i) {
      var v = bars.map(function (d) { return d.data[i]; }).filter(function (x) { return x !== null && x !== undefined; });
      return v.length ? C.sum(v) : -Infinity;
    });
    var order = key.map(function (_, i) { return i; }).sort(function (a, b) { return key[b] - key[a] || a - b; });
    var pick = function (list) { return order.map(function (i) { return list[i]; }); };
    var out = Object.assign({}, cfg, { labels: pick(cfg.labels), datasets: cfg.datasets.map(function (d) {
      var x = Object.assign({}, d, { data: pick(d.data) }); if (d.colors) x.colors = pick(d.colors); return x;
    }) });
    if (cfg.onClick) out.onClick = function (i) { cfg.onClick(order[i]); };
    return out;
  }
  function chart(id, cfg) {
    cfg = sortDesc(cfg);
    queue.push({ id: id, cfg: cfg });
    var h = cfg.height || (cfg.horizontal ? Math.max(260, cfg.labels.length * (cfg.stacked ? 30 : 16 * cfg.datasets.length + 14) + 70) : 300);
    return '<div class="tools no-print"><span class="card-sub">หน่วย: ' + esc(cfg.unit || 'คน') + ' · แหล่งข้อมูล Doctor Assist</span><button class="source-btn" data-full="' + id + '"><i class="fa-solid fa-expand"></i> ขยาย</button><button class="source-btn" data-png="' + id + '"><i class="fa-solid fa-image"></i> PNG</button></div>' +
      '<div class="' + (h > 640 ? 'scroll-y' : '') + '"><div class="chart-box" style="height:' + h + 'px"><canvas id="' + id + '" role="img" aria-label="กราฟ"></canvas></div></div><!--data:' + id + '-->';
  }
  var cfgs = {};
  /** สีประจำหน่วยงาน (ผูกกับชื่อ ไม่ตามอันดับ) สำหรับกราฟแท่งชุดเดียว */
  var VIVID = ['#2563EB', '#F97316', '#10B981', '#E11D74', '#8B5CF6', '#06B6D4', '#EAB308', '#EF4444', '#6366F1', '#65A30D', '#C026D3', '#0D9488'];
  function entityColor(label) {
    var name = String(label).replace(/^\d+\.\s*/, '').replace(/\s*\(.*\)$/, '').replace(/^อำเภอ/, '');
    var i = C.DISTRICTS.indexOf(name);
    if (i < 0) { i = 0; for (var k = 0; k < name.length; k++) i = (i * 31 + name.charCodeAt(k)) >>> 0; }
    return VIVID[i % VIVID.length];
  }
  /** ใช้เมื่อทุกแท่งสีเดียวกัน (ไม่ใช่สีที่สื่อความหมาย เช่น ยกเลิก) */
  function entityColors(cfg, d) {
    var bars = cfg.datasets.filter(function (x) { return !x.line; });
    if (cfg.type || cfg.stacked || bars.length !== 1 || /ยกเลิก/.test(d.label)) return null;
    var seen = (d.colors || []).filter(function (c, i, a) { return c !== COLORS.base && a.indexOf(c) === i; });
    return seen.length > 1 ? null : cfg.labels.map(entityColor);
  }
  /** แท่งไล่เฉดจากสีเต็ม (ปลายแท่ง) ไปโปร่งลง (ฐาน) */
  function shade(color, horizontal) {
    return function (c) {
      var area = c.chart.chartArea, col = Array.isArray(color) ? color[c.dataIndex] : color;
      if (!area) return col;
      var g = horizontal ? c.chart.ctx.createLinearGradient(area.right, 0, area.left, 0) : c.chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
      g.addColorStop(0, col); g.addColorStop(1, col + 'D9');
      return g;
    };
  }
  /** ยอดรวมกลางวงกลม */
  var centerTotal = { id: 'centerTotal', afterDatasetsDraw: function (ch) {
    var arc = ch.getDatasetMeta(0).data[0]; if (!arc) return;
    var x = ch.ctx, sum = ch.data.datasets[0].data.reduce(function (a, b, i) { return a + (ch.getDataVisibility(i) ? b || 0 : 0); }, 0);
    x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1E3A8A';
    x.font = '800 24px "Noto Sans Thai",sans-serif'; x.fillText(n0(sum), arc.x, arc.y - 8);
    x.fillStyle = '#475569'; x.font = '600 12px "Noto Sans Thai",sans-serif'; x.fillText('คน', arc.x, arc.y + 14); x.restore();
  } };
  function drawChart(id, cfg) {
    var el = $(id);
    if (!el || !window.Chart) return;
    cfgs[id] = cfg;
    var fmt = cfg.unit === '%' ? p1 : cfg.decimals ? n1 : n0;
    var round = cfg.type === 'doughnut', line = cfg.type === 'line';
    var many = line && (cfg.labels.length > 16 || cfg.datasets.length > 2);
    var sets = cfg.datasets.map(function (d, i) {
      var color = (!d.line && entityColors(cfg, d)) || d.colors || d.color || PALETTE[i % PALETTE.length];
      var o = { label: d.label, data: d.data, backgroundColor: cfg.fill && !d.colors ? color + '33' : color, borderColor: round ? '#fff' : color, borderRadius: line || round ? 0 : cfg.stacked ? 4 : 8, maxBarThickness: 46 };
      if (!line && !round && !d.line) { o.backgroundColor = shade(color, !!cfg.horizontal); o.borderColor = color; o.hoverBackgroundColor = color; }
      if (round) { o.borderWidth = 3; o.hoverOffset = 8; }
      if (d.line) { o.type = 'line'; o.borderWidth = 2; o.borderDash = [6, 4]; o.pointRadius = 0; o.datalabels = { display: false }; o.order = -1; }
      if (line) { o.borderWidth = 3; o.tension = 0.25; o.pointRadius = 3; o.fill = !!cfg.fill; o.spanGaps = true; }
      return o;
    });
    var scales = round ? {} : {
      x: { stacked: !!cfg.stacked, grid: { display: !!cfg.horizontal, color: '#EEF2F7' }, beginAtZero: true, grace: cfg.horizontal && !cfg.stacked ? '12%' : 0, max: cfg.pctStack && cfg.horizontal ? 100 : undefined },
      y: { stacked: !!cfg.stacked, grid: { display: !cfg.horizontal, color: '#EEF2F7' }, beginAtZero: true, grace: !cfg.horizontal && !cfg.stacked ? '12%' : 0, max: cfg.pctStack && !cfg.horizontal ? 100 : undefined }
    };
    if (cfg.xmax) { scales.x.max = cfg.xmax; scales.x.grace = 0; }
    if (cfg.allTicks) scales.y.ticks = { autoSkip: false };
    charts[id] = new window.Chart(el, {
      type: cfg.type || 'bar',
      plugins: round ? [centerTotal] : [],
      // แกนกราฟแคบ ใช้ปี พ.ศ. 2 หลัก (ตารางใต้กราฟยังแสดงปีเต็ม)
      data: { labels: cfg.labels.map(function (l) { return typeof l === 'string' ? l.replace(/([ก-๙]\.) 25(\d\d)$/, '$1 $2') : l; }), datasets: sets },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false, indexAxis: cfg.horizontal ? 'y' : 'x', scales: scales,
        layout: { padding: { top: 16, right: cfg.horizontal ? 24 : 4 } },
        cutout: round ? '62%' : undefined,
        onClick: cfg.onClick ? function (ev, items) { if (items.length) cfg.onClick(items[0].index); } : undefined,
        plugins: {
          legend: { display: round || sets.length > 1 || line, position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 16, generateLabels: function (ch) {
            var items = window.Chart.overrides[ch.config.type] && round ? window.Chart.overrides.doughnut.plugins.legend.labels.generateLabels(ch) : window.Chart.defaults.plugins.legend.labels.generateLabels(ch);
            if (!round) items.forEach(function (it) { var d = sets[it.datasetIndex]; it.fillStyle = it.strokeStyle = typeof d.backgroundColor === 'string' ? d.backgroundColor : d.borderColor; });
            return items;
          } } },
          tooltip: { callbacks: { label: function (c) { return (round ? c.label : c.dataset.label) + ': ' + fmt(c.raw); } } },
          datalabels: cfg.stacked || round ? { color: '#fff', font: { size: 10, weight: '700' }, display: function (c) { var v = c.dataset.data[c.dataIndex]; var tot = c.dataset.data.reduce(function (a, b) { return a + (b || 0); }, 0); if (v === null || v <= 0) return false; if (cfg.pctStack) return v >= 7; if (round) return v / tot > 0.03; var s = c.chart.scales[cfg.horizontal ? 'x' : 'y']; return Math.abs(s.getPixelForValue(v) - s.getPixelForValue(0)) >= (cfg.horizontal ? 30 : 14); }, formatter: function (v) { return fmt(v); } }
            : { anchor: 'end', align: line ? 'top' : 'end', offset: 1, clamp: true, color: '#1E293B', font: { size: line ? 10 : 11, weight: '800' }, display: function (c) { var v = c.dataset.data[c.dataIndex]; if (v === null) return false; return many ? 'auto' : true; }, formatter: function (v) { return fmt(v); } }
        }
      }
    });
  }
  // ------------------------------------------------------------ แบ่งหน้าตาราง (ซ่อนแถวบนจอเท่านั้น พิมพ์และส่งออกได้ครบทุกแถว)
  var PAGE_SIZES = [10, 25, 50, 100, 0];
  function savedSize() {
    var v = null;
    try { v = localStorage.getItem('hc2570.pageSize'); } catch (e) { /* ใช้ค่าเริ่มต้นเมื่อเบราว์เซอร์ไม่ให้เก็บค่า */ }
    return v !== null && [10, 25, 50, 100, 0].indexOf(Number(v)) >= 0 ? Number(v) : 25;
  }
  function pager(id) {
    return '<div class="pager no-print" data-pager="' + id + '"><label>แสดง <select data-size="1">' +
      PAGE_SIZES.map(function (n) { return opt(n, n || 'ทั้งหมด', view.size === n); }).join('') + '</select> รายการต่อหน้า</label><span class="pager-info" aria-live="polite"></span>' +
      '<span class="pager-nav">' + [['first', '«', 'หน้าแรก'], ['-1', '‹', 'หน้าก่อนหน้า'], ['1', '›', 'หน้าถัดไป'], ['last', '»', 'หน้าสุดท้าย']].map(function (b, i) {
        return (i === 2 ? '<b class="pager-page"></b>' : '') + '<button type="button" data-page="' + id + ':' + b[0] + '" aria-label="' + b[2] + '" title="' + b[2] + '">' + b[1] + '</button>';
      }).join('') + '</span></div>';
  }
  function paginate(id) {
    var bar = document.querySelector('[data-pager="' + id + '"]'); if (!bar) return;
    var rows = bar.previousElementSibling.querySelectorAll('tbody tr'), n = tables[id].rows.length;
    var size = view.size || n || 1, pages = Math.max(1, Math.ceil(n / size)), page = Math.min(view.pages[id] || 1, pages);
    view.pages[id] = page;
    Array.prototype.forEach.call(rows, function (tr, i) { tr.classList.toggle('off-page', n > 0 && (i < (page - 1) * size || i >= page * size)); });
    bar.hidden = n <= PAGE_SIZES[0];
    bar.querySelector('.pager-info').textContent = (n ? (page - 1) * size + 1 : 0) + '–' + Math.min(page * size, n) + ' จาก ' + n + ' รายการ';
    bar.querySelector('.pager-page').textContent = 'หน้า ' + page + ' / ' + pages;
    Array.prototype.forEach.call(bar.querySelectorAll('button'), function (b) { var to = b.dataset.page.split(':')[1]; b.disabled = to === 'first' || to === '-1' ? page === 1 : page === pages; });
  }

  /** cols: [{t:หัวตาราง, num, f(v)}], rows: [[ค่าจริง...]], o:{base:fn(rowIndex), html:{col:fn}, noTools} */
  function table(id, title, cols, rows, o) {
    o = o || {};
    var st = sortState[id];
    var order = rows.map(function (_, i) { return i; });
    if (st) order.sort(function (a, b) {
      var x = rows[a][st.c], y = rows[b][st.c];
      if (x === y) return a - b;
      if (x === null) return 1; if (y === null) return -1;
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'th')) * st.d;
    });
    tables[id] = { title: title, cols: cols, rows: order.map(function (i) { return rows[i]; }).concat(o.foot || []) };
    var foot = (o.foot || []).map(function (r) { return '<tr>' + cols.map(function (c, i) { return '<td class="' + (c.num ? 'num' : '') + '">' + (c.f ? c.f(r[i]) : esc(r[i])) + '</td>'; }).join('') + '</tr>'; }).join('');
    var head = '<tr>' + cols.map(function (c, i) { return '<th class="' + (c.num ? 'num' : '') + '" data-sort="' + id + ':' + i + '">' + esc(c.t) + (st && st.c === i ? (st.d > 0 ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr>';
    var body = order.map(function (ri) {
      return '<tr class="' + (o.base && o.base(ri) ? 'base' : '') + '">' + cols.map(function (c, i) {
        var v = rows[ri][i];
        var text = c.f ? c.f(v) : v === null ? 'N/A' : esc(v);
        if (o.html && o.html[i]) text = o.html[i](v, ri);
        return '<td class="' + (c.num ? 'num' : '') + '">' + text + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="tools no-print"><b style="margin-right:auto"><i class="fa-solid fa-table"></i> ' + esc(title) + '</b>' +
      '<button class="source-btn btn-xlsx" data-x="xlsx:' + id + '">Excel</button><button class="source-btn" data-x="csv:' + id + '">CSV</button><button class="source-btn" data-x="json:' + id + '">JSON</button><button class="source-btn" data-x="copy:' + id + '">คัดลอก</button></div>' +
      '<div class="table-wrap"><table class="t"><thead>' + head + '</thead><tbody>' + (body || '<tr><td colspan="' + cols.length + '">ไม่มีข้อมูลตามตัวกรอง</td></tr>') + '</tbody>' + (foot ? '<tfoot class="sum-rows">' + foot + '</tfoot>' : '') + '</table></div>' + pager(id);
  }
  function T(t) { return { t: t }; }
  function N(t, f) { return { t: t, num: true, f: f || n0 }; }
  function kpi(title, val, unit, icon, extra) {
    kpiRows.push([title, val, unit || '']);
    return '<div class="kpi"><i class="fa-solid ' + icon + ' kpi-ico"></i><div class="kpi-title">' + esc(title) + '</div><div class="kpi-value">' + esc(val) + '</div><div class="kpi-unit">' + esc(unit || '') + '</div>' + (extra || '') + '</div>';
  }
  function title(no, t) { var tab = tabId(), x = catOf(tab).tabs.filter(function (i) { return i[0] === tab; })[0]; return '<h2 class="section-title"><span class="title-ico"><i class="fa-solid ' + (x ? x[2] : 'fa-chart-pie') + '"></i></span>' + esc(t) + '<small>' + esc([rangeText(), measureExtra(), 'ฐาน: ' + base().name].filter(Boolean).join(' · ')) + '</small></h2>'; }
  function baseTag(e) { return e.id === S.base ? '<span class="tag-base">Baseline</span>' : ''; }
  function colorOf(e) { return e.id === S.base ? COLORS.base : COLORS[e.level]; }
  function valid(list) { return list.filter(function (e) { return V(e) !== null; }); }
  function sorted(list) { return C.rank(list, V).filter(function (r) { return r.v !== null; }); }

  // ------------------------------------------------------------ ข้อความวิเคราะห์จากกฎ
  function summarize(list, what) {
    var r = sorted(list);
    if (!r.length) return ['ไม่มีข้อมูลตามตัวกรองสำหรับวิเคราะห์'];
    var total = C.sum(r.map(function (x) { return x.v; })), top = r[0], low = r[r.length - 1];
    var out = [what + 'ที่มียอดสูงสุด คือ ' + top.e.name + ' ' + n0(top.v) + ' คน' + (total ? ' (' + p1(C.pct(top.v, total)) + ' ของผลรวม ' + n0(total) + ' คน)' : '')];
    if (r.length > 1) out.push('ต่ำสุด คือ ' + low.e.name + ' ' + n0(low.v) + ' คน ห่างจากสูงสุด ' + n0(top.v - low.v) + ' คน');
    if (r.length > 2) out.push('ค่าเฉลี่ย ' + n1(total / r.length) + ' คน ค่ามัธยฐาน ' + n1(C.median(r.map(function (x) { return x.v; }))) + ' คน จาก ' + r.length + ' ' + what);
    if (r.length > 4 && total) out.push('3 อันดับแรกรวมกันคิดเป็น ' + p1(C.pct(r[0].v + r[1].v + r[2].v, total)) + ' ของผลรวม');
    var zero = r.filter(function (x) { return x.v === 0; }).length;
    if (zero) out.push(what + 'ที่ยอดเป็นศูนย์ ' + zero + ' รายการ');
    return out;
  }
  function vsBase(e) {
    var b = base(), c = C.compare(V(e), V(b));
    if (c.diff === null) return e.name + ': เทียบฐานไม่ได้ (N/A)';
    return e.name + ' ' + n0(V(e)) + ' คน ' + (c.diff === 0 ? 'เท่ากับ' : (c.diff > 0 ? 'มากกว่า' : 'น้อยกว่า')) + 'ฐาน (' + b.name + ') ' + (c.diff ? n0(Math.abs(c.diff)) + ' คน ' : '') + '· คิดเป็น ' + p1(c.pctOfBase) + ' ของฐาน';
  }
  var COUNT_NOTE = 'เป็นการเปรียบเทียบจำนวนคน ไม่ใช่อัตราความครอบคลุมประชากร';

  // ------------------------------------------------------------ ประเด็นสำคัญ: ผลงานรวม หน่วยบริการ กลุ่มอายุ แนวโน้ม
  function pTotal(e) {
    var m = M(e);
    return m.total === null ? '' : 'ผลงานรวม: ' + e.name + ' ก่อนหักยกเลิก ' + n0(m.total) + ' คน · จริง ' + n0(m.active) + ' คน · ยกเลิก ' + n0(m.cancelled) + ' คน (' + p1(m.cancelRate) + ')';
  }
  function pTop(what, list) {
    var r = sorted(list);
    if (!r.length) return '';
    var low = r[r.length - 1];
    return what + ': สูงสุด ' + r[0].e.name + ' ' + n0(r[0].v) + ' คน' + (r.length > 1 ? ' · ต่ำสุด ' + low.e.name + ' ' + n0(low.v) + ' คน' : '');
  }
  function pUnits(units) {
    var r = sorted(units), has = r.filter(function (x) { return x.v > 0; }), zero = r.length - has.length, none = units.filter(function (u) { return !u.in_source; }).length;
    if (!r.length) return '';
    return 'หน่วยบริการ: ' + (has.length ? 'สูงสุด ' + has[0].e.name + ' ' + n0(has[0].v) + ' คน · ต่ำสุดที่มียอด ' + has[has.length - 1].e.name + ' ' + n0(has[has.length - 1].v) + ' คน · ' : '') +
      'ยังไม่มียอด ' + zero + ' แห่ง' + (none ? ' · ไม่มีข้อมูล ' + none + ' แห่ง' : '');
  }
  function pAge(e, named) {
    if (!isFull() || !e.in_source || !e.age) return '';
    var v = ageValues(e), total = C.sum(v);
    if (v[0] === null || !total) return '';
    var order = v.map(function (_, i) { return i; }).sort(function (a, b) { return v[b] - v[a]; });
    var part = function (i) { return C.AGES[i] + ' ปี ' + n0(v[i]) + ' คน (' + p1(C.pct(v[i], total)) + ')'; };
    return 'กลุ่มอายุ: ' + (named ? e.name + ' ' : '') + 'มากที่สุด ' + part(order[0]) + ' · น้อยที่สุด ' + part(order[order.length - 1]);
  }
  /** 7 วันล่าสุดเทียบ 7 วันก่อนหน้า (ไม่นับวันที่ยังไม่จบ) ถ้าช่วงที่เลือกสั้นกว่า 14 วัน แสดงเฉพาะวันสูงสุด */
  function pTrend(e, named) {
    if (S.age >= 0 || S.gender) return '';
    var sr = C.series(e, DS, flt(), 'daily');
    if (DS.partial_date && sr.length && sr[sr.length - 1].key === DS.partial_date) sr = sr.slice(0, -1);
    if (!sr.length) return '';
    var head = 'แนวโน้ม: ' + (named ? e.name + ' ' : '');
    var peak = sr.reduce(function (a, b) { return b.v > a.v ? b : a; });
    var top = 'วันสูงสุด ' + C.thaiDate(peak.key, true) + ' ' + n0(peak.v) + ' คน';
    if (sr.length < 14) return head + top;
    var sum = function (l) { return C.sum(l.map(function (x) { return x.v; })); };
    var now = sum(sr.slice(-7)), before = sum(sr.slice(-14, -7)), diff = C.pct(now - before, before);
    return head + '7 วันล่าสุด (ถึง ' + C.thaiDate(sr[sr.length - 1].key, true) + ') ' + n0(now) + ' คน ' +
      (diff === null ? '' : (diff > 0 ? 'เพิ่มขึ้น ' : diff < 0 ? 'ลดลง ' : 'ไม่เปลี่ยน ') + (diff ? p1(Math.abs(diff)) + ' ' : '')) + 'จาก 7 วันก่อนหน้า (' + n0(before) + ' คน) · ' + top;
  }

  // ------------------------------------------------------------ 01 ภาพรวม
  function unitCounts(units) {
    var src = units.filter(function (u) { return u.in_source; });
    var has = src.filter(function (u) { return V(u) > 0; }).length;
    return { all: units.length, src: src.length, has: has, zero: src.length - has, none: units.length - src.length };
  }
  // ------------------------------------------------------------ เทียบค่าเฉลี่ยต่ออำเภอ: เขต 1, จังหวัด, รายอำเภอ
  var TOTAL_KEYS = ['total', 'active', 'cancelled'];
  function averages() {
    var regionN = C.sum(Object.keys(C.REGION_DISTRICTS).map(function (k) { return C.REGION_DISTRICTS[k]; }));
    var per = function (e, n) { var m = e ? M(e) : null, o = {}; TOTAL_KEYS.forEach(function (k) { o[k] = m && m[k] !== null ? m[k] / n : null; }); o.cancelRate = m ? m.cancelRate : null; return o; };
    return { region: per(E.region, regionN), province: per(E.province, C.DISTRICTS.length), regionN: regionN };
  }
  function diffPct(v, avg) { var d = v === null || avg === null ? null : C.pct(v - avg, avg); return d === null ? 'N/A' : (d > 0 ? 'สูงกว่า ' : d < 0 ? 'ต่ำกว่า ' : 'เท่ากับ ') + (d ? p1(Math.abs(d)) : ''); }
  function pAverage() {
    var a = averages();
    if (a.province.total === null) return '';
    var above = sorted(E.districts).length && E.districts.filter(function (d) { var m = M(d); return m.total !== null && m.total > a.province.total; });
    return 'เทียบค่าเฉลี่ย: จังหวัดเฉลี่ย ' + n1(a.province.total) + ' คนต่ออำเภอ' + (a.region.total === null ? '' : ' ' + diffPct(a.province.total, a.region.total) + ' จากเขต 1 (' + n1(a.region.total) + ')') +
      ' · อำเภอที่สูงกว่าค่าเฉลี่ยจังหวัด ' + (above ? above.length : 0) + ' จาก ' + C.DISTRICTS.length + (above && above.length ? ' (' + above.map(function (d) { return d.district; }).join(', ') + ')' : '');
  }
  function avgNum(v) { return v === null ? 'N/A' : Number.isInteger(v) ? n0(v) : n1(v); }
  function averageCard() {
    var a = averages(), list = E.districts.map(function (d) { return { d: d, m: M(d) }; }).sort(function (x, y) { return (y.m.total || 0) - (x.m.total || 0); });
    var flat = function (v) { return list.map(function () { return v === null ? null : Math.round(v * 10) / 10; }); };
    var rows = [['ค่าเฉลี่ยต่ออำเภอ เขตสุขภาพที่ 1 (' + a.regionN + ' อำเภอ)', a.region.total, a.region.active, a.region.cancelled, a.region.cancelRate, '–', '–'],
      ['ค่าเฉลี่ยต่ออำเภอ จังหวัดแม่ฮ่องสอน (' + C.DISTRICTS.length + ' อำเภอ)', a.province.total, a.province.active, a.province.cancelled, a.province.cancelRate, '–', diffPct(a.province.total, a.region.total)]]
      .concat(list.map(function (x) { return ['อำเภอ' + x.d.district, x.m.total, x.m.active, x.m.cancelled, x.m.cancelRate, diffPct(x.m.total, a.province.total), diffPct(x.m.total, a.region.total)]; }));
    return card('blue', 'col-12', 'เทียบค่าเฉลี่ยต่ออำเภอ: เขต 1 · จังหวัด · รายอำเภอ', 'ค่าเฉลี่ย = ยอดของพื้นที่ ÷ จำนวนอำเภอ · ' + rangeText(),
      chart('cAvg', { labels: list.map(function (x) { return x.d.district; }), datasets: [
        { label: C.STATUS_LABEL.total, data: list.map(function (x) { return x.m.total; }), color: '#3B82F6' },
        { label: 'เฉลี่ยต่ออำเภอ จังหวัด', data: flat(a.province.total), color: '#F97316', line: true },
        { label: 'เฉลี่ยต่ออำเภอ เขต 1', data: flat(a.region.total), color: '#8B5CF6', line: true }], decimals: false }) +
      table('tAvg', 'เทียบค่าเฉลี่ยต่ออำเภอ', [T('พื้นที่'), N(C.STATUS_LABEL.total, avgNum), N(C.STATUS_LABEL.active, avgNum), N(C.STATUS_LABEL.cancelled, avgNum), N('% ยกเลิก', p1), T('เทียบเฉลี่ยจังหวัด'), T('เทียบเฉลี่ยเขต 1')], rows));
  }

  function renderExec() {
    var sc = scopeEntity(), m = M(sc), units = scopeUnits(), u = unitCounts(units);
    var last = DS.dates.length - 1;
    var today = C.value(sc, DS, { i0: S.i1, i1: S.i1, status: S.status, age: -1, gender: '' });
    var rDist = sorted(E.districts.filter(function (d) { return !S.districts.length || S.districts.indexOf(d.district) >= 0; }));
    var rUnit = sorted(units);
    var share = E.region ? C.pct(V(E.province), V(E.region)) : null;
    var h = title('01', 'ภาพรวมจังหวัดแม่ฮ่องสอน' + (scoped() ? ' (ขอบเขตที่เลือก)' : '')) + '<div class="kpi-grid">' +
      kpi('ลงทะเบียนสะสม (ถึง ' + C.thaiDate(DS.dates[S.i1], true) + ')', n0(m.cumulative), 'คน · ก่อนหักยกเลิก', 'fa-layer-group') +
      kpi('ในช่วงวันที่เลือก', n0(m.value), 'คน · ' + measureText(), 'fa-calendar-days') +
      kpi('วันสิ้นสุดที่เลือก', n0(S.age < 0 && !S.gender ? today : null), 'คน · ' + C.thaiDate(DS.dates[S.i1]) + (DS.partial_date && S.i1 === last ? ' ' + atTime() : ''), 'fa-calendar-check') +
      kpi('ลงทะเบียนจริง', n0(m.active), 'คน ในช่วงที่เลือก', 'fa-user-check') +
      kpi('ยกเลิก', n0(m.cancelled), 'คน · ' + p1(m.cancelRate), 'fa-user-xmark') +
      kpi('เฉลี่ยต่อวัน', n1(m.avg), 'คน/วัน (' + m.days + ' วัน)', 'fa-chart-line') +
      kpi('หน่วยบริการในขอบเขตต้นทาง', n0(u.src), 'แห่ง จากทะเบียน ' + u.all + ' แห่ง', 'fa-hospital') +
      kpi('หน่วยที่มีการลงทะเบียน', n0(u.has), 'แห่ง', 'fa-circle-check') +
      kpi('หน่วยที่ยืนยันว่าไม่มียอด', n0(u.zero), 'แห่ง (ต้นทางรายงาน 0)', 'fa-circle-minus') +
      kpi('หน่วยที่ไม่มีข้อมูล', n0(u.none), 'แห่ง (ไม่ปรากฏในต้นทาง)', 'fa-circle-question') +
      kpi('จังหวัดต่อเขตสุขภาพที่ 1', p1(share), n0(V(E.province)) + ' จาก ' + n0(V(E.region)) + ' คน', 'fa-percent') +
      kpi('อำเภอสูงสุด / ต่ำสุด', rDist.length ? rDist[0].e.district : 'N/A', rDist.length ? n0(rDist[0].v) + ' คน · ต่ำสุด ' + rDist[rDist.length - 1].e.district + ' ' + n0(rDist[rDist.length - 1].v) : '', 'fa-map-location-dot') +
      kpi('หน่วยบริการสูงสุด', rUnit.length ? n0(rUnit[0].v) : 'N/A', rUnit.length ? rUnit[0].e.name + ' · ต่ำสุด ' + rUnit[rUnit.length - 1].e.name + ' ' + n0(rUnit[rUnit.length - 1].v) : '', 'fa-trophy') +
      '</div><div class="main-grid">';
    h += averageCard();
    var rz = [E.region, E.province].filter(Boolean);
    h += card('pink', 'col-6', 'เขตสุขภาพที่ 1 กับจังหวัดแม่ฮ่องสอน', '', chart('cRegion', { labels: rz.map(function (e) { return e.name; }), datasets: [{ label: measureText(), data: rz.map(V), colors: rz.map(colorOf) }] }));
    h += card('purple', 'col-6', 'เปรียบเทียบ 7 อำเภอ', '', chart('cDist', { labels: rDist.map(function (r) { return r.e.district; }), datasets: [{ label: measureText(), data: rDist.map(function (r) { return r.v; }), colors: rDist.map(function (r) { return colorOf(r.e); }) }] }));
    var top = rUnit.slice(0, 10);
    h += card('blue', 'col-6', 'หน่วยบริการ 10 อันดับแรก', '', chart('cTop', { horizontal: true, labels: top.map(function (r) { return r.e.name; }), datasets: [{ label: measureText(), data: top.map(function (r) { return r.v; }), colors: top.map(function (r) { return colorOf(r.e); }) }] }));
    var sr = C.series(sc, DS, flt(), 'daily');
    h += card('teal', 'col-6', 'แนวโน้มรายวัน' + (DS.partial_date ? ' (วันสุดท้าย ' + atTime() + ')' : ''), '', chart('cTrend', { type: 'line', labels: sr.map(function (x) { return x.label; }), datasets: [{ label: sc.name, data: sr.map(function (x) { return x.v; }), color: COLORS.province }], fill: true }));
    if (isFull() && sc.age) {
      h += card('orange', 'col-6', 'ช่วงอายุ', '', chart('cAge', { labels: C.AGES, datasets: [{ label: 'คน', data: ageValues(sc), colors: AGE_COLORS }] }));
      h += card('pink', 'col-6', 'เพศ', '', chart('cSex', { type: 'doughnut', labels: ['ชาย', 'หญิง', 'ไม่ระบุ'], datasets: [{ label: 'เพศ', data: genderValues(sc), colors: ['#3B82F6', '#EC4899', '#94A3B8'] }] }));
    }
    h += card('green', 'col-12', 'ลงทะเบียนจริงเทียบยกเลิก รายอำเภอ', '', chart('cStat', statusChart(E.districts)));
    h += '</div>';
    h += analysis([pTotal(sc), pAverage(), pUnits(units), pAge(sc), pTrend(sc)]);

    return h;
  }
  function ageValues(e) { return !e.in_source || !e.age || (S.status !== 'total' && !e.age_c) ? C.AGES.map(function () { return null; }) : e.age.map(function (v, i) { return S.status === 'active' ? v - e.age_c[i] : S.status === 'cancelled' ? e.age_c[i] : v; }); }
  function genderValues(e) {
    if (!e.in_source) return [null, null, null];
    var t = [e.male, e.female, e.total - e.male - e.female], c = [e.male_c, e.female_c, e.male_c === null || e.female_c === null ? null : e.cancelled - e.male_c - e.female_c];
    if (S.status !== 'total' && c[0] === null) return [null, null, null];
    return t.map(function (v, i) { return S.status === 'active' ? v - c[i] : S.status === 'cancelled' ? c[i] : v; });
  }
  function statusChart(list, horizontal) {
    var l = list.filter(function (e) { return e.in_source; });
    var ms = l.map(M);
    return { stacked: true, horizontal: horizontal, sortBy: 0, labels: l.map(function (e) { return e.district || e.name; }), datasets: [
      { label: 'ลงทะเบียนจริง', data: ms.map(function (m) { return m.active; }), color: '#10B981' },
      { label: 'ยกเลิก', data: ms.map(function (m) { return m.cancelled; }), color: '#EF4444' }] };
  }

  // ------------------------------------------------------------ ตารางเปรียบเทียบมาตรฐาน
  function cmpRows(list) {
    var b = V(base()), prov = V(E.province), reg = E.region ? V(E.region) : null;
    return list.map(function (e) {
      var m = M(e), c = C.compare(m.value, b);
      return [e.name, LEVELS[e.level], m.value, C.pct(m.value, reg), C.pct(m.value, prov), m.total, m.active, m.cancelled, m.cancelRate, m.avg, c.diff, c.pctOfBase, c.pctDiff];
    });
  }
  var CMP_COLS = [T('หน่วยงาน'), T('ระดับ'), N('ยอดช่วงเลือก'), N('% ต่อเขต', p1), N('% ต่อจังหวัด', p1), N('จริง'), N('ยกเลิก'), N('% ยกเลิก', p1), N('เฉลี่ย/วัน', n1), N('ส่วนต่างจากฐาน', sg), N('สัดส่วนต่อฐาน', p1), N('% ต่างจากฐาน', sgp)];
  CMP_COLS.splice(5, 0, N(C.STATUS_LABEL.total));
  function cmpTable(id, t, list) {
    return table(id, t, CMP_COLS, cmpRows(list), { base: function (i) { return list[i].id === S.base; }, html: { 0: function (v, i) { return esc(v) + baseTag(list[i]); } } });
  }
  function compareSelection() {
    var ids = [S.base].concat(S.compare);
    return ids.filter(function (x, i) { return ids.indexOf(x) === i && E.map[x]; }).map(function (x) { return E.map[x]; });
  }
  function renderRegion() {
    var list = (E.region ? [E.region] : []).concat([E.province], E.provinces);
    var ord = sorted(list);
    var sel = compareSelection();
    var h = title('02', 'เปรียบเทียบระดับเขต') + '<div class="main-grid">';
    h += card('pink', 'col-6', 'จังหวัดในเขตสุขภาพที่ 1 (จริง/ยกเลิก)', '', chart('cRg1', statusChart(list)));
    h += card('teal', 'col-6', 'จัดอันดับยอดตามตัวกรอง', '', chart('cRg2', { horizontal: true, labels: ord.map(function (r) { return r.e.name; }), datasets: [{ label: measureText(), data: ord.map(function (r) { return r.v; }), colors: ord.map(function (r) { return colorOf(r.e); }) }] }));
    h += card('blue', 'col-12', 'ตารางเปรียบเทียบเขตและจังหวัด', '', cmpTable('tRegion', 'เปรียบเทียบระดับเขต', list));
    h += card('green', 'col-12', 'หน่วยงานที่เลือกเปรียบเทียบกับฐาน', '', chart('cRg3', { horizontal: true, labels: sel.map(function (e) { return e.name + (e.id === S.base ? ' (Baseline)' : ''); }), datasets: [{ label: measureText(), data: sel.map(V), colors: sel.map(colorOf) }] }) + cmpTable('tSel', 'หน่วยงานที่เลือก', sel));
    var others = list.filter(function (e) { return e.level !== 'region'; });
    h += '</div>' + analysis(['ผลงานรวม: แม่ฮ่องสอนอันดับ ' + (sorted(others).filter(function (r) { return r.e.id === 'province'; })[0] || {}).rank + ' จาก ' + others.length + ' จังหวัดในเขต' + (E.region ? ' · คิดเป็น ' + p1(C.pct(V(E.province), V(E.region))) + ' ของเขต' : ''), pTop('จังหวัด', others), pTrend(E.province, true)], COUNT_NOTE);
    return h;
  }

  // ------------------------------------------------------------ 03 อำเภอ
  // ------------------------------------------------------------ ปฏิทินการลงทะเบียนรายวัน รายอำเภอ (สีแบบเดียวกับเว็บอำเภอแม่สะเรียง)
  var HEAT_BINS = [[1, '1–4'], [5, '5–19'], [20, '20–49'], [50, '50–99'], [100, '100 ขึ้นไป']];
  function calendarCard(list, region) {
    var area = region ? 'จังหวัด' : 'อำเภอ', cal = region ? 'tCalR' : 'tCal';
    var title2 = 'ปฏิทินการลงทะเบียนรายวัน ราย' + area;
    if (S.age >= 0 || S.gender) return card('purple', 'col-12', title2, '', '<div class="state-box">ต้นทางไม่มีข้อมูลรายวันแยกตามอายุหรือเพศ กรุณาเลือกทุกกลุ่มอายุและทุกเพศ</div>');
    // เลือกได้ครั้งละ 1 เดือน (ค่าเริ่มต้น = เดือนล่าสุดที่มีข้อมูล) ไม่ใช้ช่วงวันที่ของตัวกรองกลาง
    var months = DS.dates.map(function (d) { return d.slice(0, 7); }).filter(function (m, k, all) { return all.indexOf(m) === k; });
    var month = months.indexOf(view.month) >= 0 ? view.month : months[months.length - 1];
    var monthName = function (m) { return C.thaiDate(m + '-01').replace(/^\d+ /, ''); };
    var days = []; DS.dates.forEach(function (d, j) { if (d.slice(0, 7) === month) days.push(j); });
    var mf = flt(); mf.i0 = days[0]; mf.i1 = days[days.length - 1];
    mf.status = 'active'; // ปฏิทินแสดงยอดลงทะเบียนจริง (ไม่รวมยกเลิก) เสมอ
    var measure = C.STATUS_LABEL.active + ' (หักยกเลิกแล้ว)';
    var sub = 'เดือน' + monthName(month);
    var data = list.map(function (d) {
      var sr = C.series(d, DS, mf, 'daily');
      return { name: d.district, v: days.map(function (_, k) { return sr.length ? sr[k].v : null; }) };
    });
    var has = data.filter(function (r) { return r.v[0] !== null; });
    var totalName = region ? 'รวมทั้งเขต' : list.length === E.districts.length && !S.type && !S.units.length ? 'รวมทั้งจังหวัด' : 'รวมที่แสดง';
    var total = days.map(function (_, k) { return has.length ? C.sum(has.map(function (r) { return r.v[k]; })) : null; });
    var sumRow = function (v) { return v.length && v[0] === null ? null : C.sum(v); };
    var all = data.concat([{ name: totalName, v: total }]);
    tables[cal] = { title: title2, range: 'เดือน' + monthName(month), measure: measure, cols: [T(area), N('รวมทั้งเดือน')].concat(days.map(function (j) { return N(C.thaiDate(DS.dates[j], true)); })),
      rows: all.map(function (r) { return [r.name, sumRow(r.v)].concat(r.v); }) };
    // สีตามช่วงจำนวนคงที่ ใช้ชุดเดียวกับเว็บอำเภอแม่สะเรียง
    var from = 0, shown = days;
    var level = function (v) { var l = 0; HEAT_BINS.forEach(function (x, i) { if (v >= x[0]) l = i + 1; }); return l; };
    var num = function (v) { return v === null ? 'N/A' : n0(v); };
    var weekend = function (j) { var w = new Date(DS.dates[j] + 'T00:00:00Z').getUTCDay(); return w === 0 || w === 6 ? ' class="we"' : ''; };
    var head = '<tr><th class="name">' + area + '</th><th>รวม<small>ทั้งเดือน</small></th>' + shown.map(function (j) {
      var d = DS.dates[j];
      return '<th' + weekend(j) + ' title="' + esc(C.thaiDate(d)) + '">' + Number(d.slice(8)) + '<small>' + esc(C.thaiDate(d, true).replace(/^\d+ /, '').replace(/ 25/, ' ')) + (d === DS.partial_date ? ' *' : '') + '</small></th>';
    }).join('') + '</tr>';
    var body = data.map(function (r) {
      return '<tr><th class="name">' + esc(r.name) + '</th><td class="sumcol">' + num(sumRow(r.v)) + '</td>' + shown.map(function (j, k) {
        var v = r.v[from + k];
        if (v === null) return '<td class="na" title="ไม่มีข้อมูล">–</td>';
        return '<td class="l' + level(v) + '" title="' + esc(r.name + ' · ' + C.thaiDate(DS.dates[j]) + ' · ' + n0(v) + ' คน') + '">' + (v > 0 ? n0(v) : '') + '</td>';
      }).join('') + '</tr>';
    }).join('');
    var foot = '<tr><th class="name">' + esc(totalName) + '</th><td class="sumcol">' + num(sumRow(total)) + '</td>' + shown.map(function (j, k) {
      var v = total[from + k];
      return '<td title="' + esc(totalName + ' · ' + C.thaiDate(DS.dates[j]) + (v === null ? ' · ไม่มีข้อมูล' : ' · ' + n0(v) + ' คน')) + '">' + (v === null ? '–' : n0(v)) + '</td>';
    }).join('') + '</tr>';
    var legend = '<div class="heat-legend"><span class="lg-title">คนต่อวัน</span><span><i class="l0"></i>0</span>' + HEAT_BINS.map(function (x, i) { return '<span><i class="l' + (i + 1) + '"></i>' + x[1] + '</span>'; }).join('') + '<span><i class="na">–</i>ไม่มีข้อมูล</span></div>';
    var partial = shown.some(function (j) { return DS.dates[j] === DS.partial_date; });
    var tools = '<div class="tools no-print">' +
      '<button class="source-btn btn-xlsx" data-x="xlsx:' + cal + '">Excel</button><button class="source-btn" data-x="csv:' + cal + '">CSV</button><button class="source-btn" data-x="json:' + cal + '">JSON</button><button class="source-btn" data-x="copy:' + cal + '">คัดลอก</button></div>';
    return card('purple', 'col-12', title2, sub, tools + legend + '<div class="heat-wrap"><table class="heat"><thead>' + head + '</thead><tbody>' + body + '</tbody><tfoot>' + foot + '</tfoot></table></div>' +
      '<p class="method">หัวตารางสีแดง = เสาร์–อาทิตย์' + (partial ? ' · * ข้อมูล ' + atTime() : '') + ' · คอลัมน์รวมและแถวรวมนับเฉพาะเดือนที่เลือก</p>');
  }

  /** ข้อมูลแยกรายวันรายอำเภอ มีช่วงวันที่ของตัวเอง (ไม่ผูกกับเดือนของปฏิทิน) */
  function dailyCard(list, region) {
    var area = region ? 'จังหวัด' : 'อำเภอ', id = region ? 'tDailyR' : 'tDaily';
    var name = 'ข้อมูลรายวันแยก' + area;
    if (S.age >= 0 || S.gender) return '';
    var last = DS.dates.length - 1, i0 = DS.dates.indexOf(view.dFrom), i1 = DS.dates.indexOf(view.dTo);
    if (i0 < 0) i0 = 0;
    if (i1 < 0) i1 = last;
    var rows = [], sum = { total: 0, cancelled: 0 }, known = false, cancelKnown = true;
    var rowsOf = function (from, to) {
      var out = [];
      for (var i = to; i >= from; i--) list.forEach(function (d) {
        var t = d.d ? d.d[i] : null, c = d.d && d.dc ? d.dc[i] : null;
        out.push([DS.dates[i], d.district, t, c === null ? null : t - c, c]);
      });
      return out;
    };
    rows = rowsOf(i0, i1);
    rows.forEach(function (r) { if (r[2] !== null) { known = true; sum.total += r[2]; if (r[4] === null) cancelKnown = false; else sum.cancelled += r[4]; } });
    var date = { t: 'วันที่', f: function (v) { return C.thaiDate(v, true); }, x: function (v) { return C.thaiDate(v); } };
    var pick = function (key, label, value) {
      return '<label>' + label + ' <select data-daily="' + key + '" aria-label="' + label + '">' + DS.dates.map(function (d) { return opt(d, C.thaiDate(d), d === value); }).join('') + '</select></label>';
    };
    var html = '<div class="tools no-print daily-range">' + pick('dFrom', 'ตั้งแต่วันที่', DS.dates[i0]) + pick('dTo', 'ถึงวันที่', DS.dates[i1]) +
      '<label>ข้อมูลที่ส่งออก <select id="vScope">' + [['range', 'ทุกหน้าในช่วงวันที่ที่เลือก'], ['page', 'เฉพาะหน้าที่แสดง'], ['all', 'ข้อมูลทั้งหมดทุกวัน']].map(function (o) { return opt(o[0], o[1], (view.scope || 'range') === o[0]); }).join('') + '</select></label></div>' +
      '<p class="daily-sum">รวมช่วงที่เลือก: ก่อนหักยกเลิก <b>' + n0(known ? sum.total : null) + '</b> · จริง <b class="tt-a">' + n0(known && cancelKnown ? sum.total - sum.cancelled : null) + '</b> · ยกเลิก <b class="tt-c">' + n0(known && cancelKnown ? sum.cancelled : null) + '</b> คน</p>' +
      table(id, name, [date, T(area), N(C.STATUS_LABEL.total), N(C.STATUS_LABEL.active), N(C.STATUS_LABEL.cancelled)], rows);
    tables[id].range = C.thaiDate(DS.dates[i0]) + ' – ' + C.thaiDate(DS.dates[i1]);
    tables[id].all = { rows: rowsOf(0, last), range: C.thaiDate(DS.dates[0]) + ' – ' + C.thaiDate(DS.dates[last]) };
    return card('teal', 'col-12', name, tables[id].range, html);
  }

  /** แท็บแรก: ปฏิทินรายวันเต็มหน้า แถวละอำเภอ เรียงตามยอดช่วงที่เลือก */
  function renderMonitor() {
    var list = E.districts.filter(function (d) { return !S.districts.length || S.districts.indexOf(d.district) >= 0; });
    if (S.type || S.units.length) list = list.map(function (d) { var a = C.aggregate(d.id, 'district', d.name, scopeUnits().filter(function (u) { return u.district === d.district; })); a.district = d.district; return a; }).filter(function (d) { return d.units; });
    // เรียงตามยอดของเดือนที่เลือก
    var month = view.month || DS.dates[DS.dates.length - 1].slice(0, 7);
    var sum = function (d) { return d.d && d.dc ? C.sum(d.d.map(function (v, j) { return v - d.dc[j]; }).filter(function (_, j) { return DS.dates[j].slice(0, 7) === month; })) : -1; };
    list = list.slice().sort(function (a, b) { return sum(b) - sum(a); });
    return title('', 'Monitor ผลการดำเนินงานจังหวัด') + '<div class="main-grid">' + calendarCard(list) + dailyCard(list) + '</div>';
  }

  /* ---- เขตสุขภาพที่ 1: รูปแบบเดียวกับของจังหวัด แยกรายจังหวัด ---- */
  var REGION_TABS = { rmonitor: true, rexec: true };
  function regionRows() { return E.provinces.concat([E.province]).map(function (p) { return Object.assign({}, p, { district: p.name.replace(/^จังหวัด/, '') }); }); }
  function renderRegionMonitor() {
    var month = view.month || DS.dates[DS.dates.length - 1].slice(0, 7);
    var sum = function (d) { return d.d && d.dc ? C.sum(d.d.map(function (v, j) { return v - d.dc[j]; }).filter(function (_, j) { return DS.dates[j].slice(0, 7) === month; })) : -1; };
    var list = regionRows().sort(function (a, b) { return sum(b) - sum(a); });
    return title('', 'Monitor ผลการดำเนินงานเขต1') + '<div class="main-grid">' + calendarCard(list, true) + dailyCard(list, true) + '</div>';
  }

  function renderDistrict() {
    var list = E.districts.filter(function (d) { return !S.districts.length || S.districts.indexOf(d.district) >= 0; });
    if (S.type || S.units.length) list = list.map(function (d) { var a = C.aggregate(d.id, 'district', d.name, scopeUnits().filter(function (u) { return u.district === d.district; })); a.district = d.district; return a; }).filter(function (d) { return d.units; });
    var rk = C.rank(list, V), b = V(base()), prov = V(E.province);
    var rows = rk.map(function (r) {
      var e = r.e, m = M(e);
      return [r.rank, e.district, e.units, e.members.filter(function (u) { return u.in_source && V(u) > 0; }).length, m.value, m.cumulative, m.total, m.active, m.cancelled, m.cancelRate, C.pct(m.value, prov), m.avg, C.compare(m.value, b).diff];
    });
    var has = rk.filter(function (r) { return r.v !== null; });
    var h = title('03', 'เปรียบเทียบ 7 อำเภอ') + '<div class="kpi-grid">' +
      kpi('อำเภอที่มีข้อมูล', n0(has.length), 'จาก ' + list.length + ' อำเภอ', 'fa-map') +
      kpi('อำเภอสูงสุด', has.length ? has[0].e.district : 'N/A', has.length ? n0(has[0].v) + ' คน' : '', 'fa-arrow-up') +
      kpi('อำเภอต่ำสุด', has.length ? has[has.length - 1].e.district : 'N/A', has.length ? n0(has[has.length - 1].v) + ' คน' : '', 'fa-arrow-down') +
      kpi('ช่วงห่างสูงสุด-ต่ำสุด', has.length ? n0(has[0].v - has[has.length - 1].v) : 'N/A', 'คน', 'fa-arrows-left-right') + '</div><div class="main-grid">';
    h += card('purple', 'col-12', 'ยอดรายอำเภอ (คลิกแท่งเพื่อดูหน่วยบริการ)', '', chart('cD1', { labels: has.map(function (r) { return r.e.district; }), datasets: [{ label: measureText(), data: has.map(function (r) { return r.v; }), colors: has.map(function (r) { return colorOf(r.e); }) }], onClick: function (i) { drill(has[i].e.district); } }));
    h += card('blue', 'col-12', 'ตารางอำเภอ (คลิกหัวคอลัมน์เพื่อเรียง)', '', table('tDist', 'เปรียบเทียบอำเภอ',
      [N('อันดับ'), T('อำเภอ'), N('หน่วยทั้งหมด'), N('หน่วยที่มีลงทะเบียน'), N('ช่วงเลือก'), N('สะสม'), N('ก่อนหักยกเลิก'), N('จริง'), N('ยกเลิก'), N('% ยกเลิก', p1), N('% ต่อจังหวัด', p1), N('เฉลี่ย/วัน', n1), N('ส่วนต่างจากฐาน', sg)], rows,
      { html: { 1: function (v) { return '<button class="linkish" data-drill="' + esc(v) + '">' + esc(v) + '</button>'; } } }));
    return h + '</div>' + analysis([pTotal(scopeEntity()), pTop('อำเภอ', list), pTrend(scopeEntity())], COUNT_NOTE);
  }
  function drill(name) { view.district = name; view.drill = ''; location.hash = 'facility'; }

  // ------------------------------------------------------------ 04 หน่วยบริการในอำเภอ
  function renderFacility() {
    var name = view.district || S.districts[0] || 'แม่สะเรียง';
    view.district = name;
    var members = E.units.filter(function (u) { return u.district === name && (!S.type || u.type === S.type) && (!S.units.length || S.units.indexOf(u.id) >= 0); });
    var dist = C.aggregate('d', 'district', 'อำเภอ' + name, E.units.filter(function (u) { return u.district === name; }));
    var provRank = {};
    C.rank(E.units, V).forEach(function (r) { provRank[r.e.id] = r.rank; });
    var rk = C.rank(members, V), b = V(base()), prov = V(E.province), dv = V(dist);
    var rows = rk.map(function (r) {
      var e = r.e, m = M(e);
      return [r.rank, provRank[e.id], e.code, e.name, e.type, m.cumulative, m.value, m.total, m.active, m.cancelled, m.cancelRate, C.pct(m.value, dv), C.pct(m.value, prov), C.compare(m.value, b).diff, m.avg, m.change, e.in_source ? (m.value > 0 ? 'มีการลงทะเบียน' : m.value === 0 ? 'ยอดเป็นศูนย์' : 'N/A') : 'ไม่มีข้อมูลในต้นทาง'];
    });
    var has = rk.filter(function (r) { return r.v !== null; });
    var h = title('04', 'เปรียบเทียบหน่วยบริการภายในอำเภอ' + name);
    h += '<div class="tools no-print"><label>อำเภอ <select id="vDistrict">' + E.districts.map(function (d) { return opt(d.district, d.district, d.district === name); }).join('') + '</select></label><label>ดูรายละเอียดหน่วย <select id="vDrill">' + opt('', '– เลือก –', !view.drill) + members.map(function (u) { return opt(u.id, u.name, view.drill === u.id); }).join('') + '</select></label></div><div class="main-grid">';
    h += card('blue', 'col-12', 'ยอดรายหน่วยบริการ (คลิกแท่งเพื่อดูรายละเอียด)', '', chart('cF1', { horizontal: true, labels: has.map(function (r) { return r.e.name; }), datasets: [{ label: measureText(), data: has.map(function (r) { return r.v; }), colors: has.map(function (r) { return colorOf(r.e); }) }], onClick: function (i) { view.drill = has[i].e.id; render(); } }));
    h += card('teal', 'col-12', 'ตารางหน่วยบริการ', '', table('tFac', 'หน่วยบริการ อ.' + name,
      [N('อันดับอำเภอ'), N('อันดับจังหวัด'), T('รหัส'), T('ชื่อ'), T('ประเภท'), N('สะสม'), N('ช่วงเลือก'), N('ก่อนหักยกเลิก'), N('จริง'), N('ยกเลิก'), N('% ยกเลิก', p1), N('% ต่ออำเภอ', p1), N('% ต่อจังหวัด', p1), N('ส่วนต่างจากฐาน', sg), N('เฉลี่ย/วัน', n1), N('% เปลี่ยนจากช่วงก่อน', sgp), T('สถานะข้อมูล')], rows,
      { html: { 3: function (v, i) { return '<button class="linkish" data-unit="' + rk[i].e.id + '">' + esc(v) + '</button>' + baseTag(rk[i].e); } } }));
    var u = view.drill && E.map[view.drill];
    if (u && u.district === name && u.in_source) {
      var sr = C.series(u, DS, flt(), 'daily'), m = M(u);
      h += card('green', 'col-12', 'แนวโน้ม: ' + u.name, '', chart('cF2', { type: 'line', labels: sr.map(function (x) { return x.label; }), datasets: [{ label: u.name, data: sr.map(function (x) { return x.v; }), color: COLORS.unit }] }));
      if (isFull() && u.age) {
        h += card('orange', 'col-4', 'ช่วงอายุ', '', chart('cF3', { horizontal: true, labels: C.AGES, datasets: [{ label: 'คน', data: ageValues(u), colors: AGE_COLORS }] }));
        h += card('pink', 'col-4', 'เพศ', '', chart('cF4', { type: 'doughnut', labels: ['ชาย', 'หญิง', 'ไม่ระบุ'], datasets: [{ label: 'เพศ', data: genderValues(u), colors: ['#3B82F6', '#EC4899', '#94A3B8'] }] }));
      }
      h += card('purple', 'col-4', 'สถานะการลงทะเบียน', '', chart('cF5', { labels: ['จริง', 'ยกเลิก'], datasets: [{ label: 'คน', data: [m.active, m.cancelled], colors: ['#10B981', '#EF4444'] }] }));
    }
    var dist = C.aggregate('x', 'district', 'อ.' + name, members);
    return h + '</div>' + analysis([pTotal(dist), pUnits(members), pAge(dist), pTrend(dist)], COUNT_NOTE);
  }

  // ------------------------------------------------------------ 05 จัดอันดับ
  function renderRanking() {
    var k = S.metric;
    var list = scopeUnits().filter(function (u) { return (!view.rankType || u.type === view.rankType) && (!view.rankDistrict || u.district === view.rankDistrict); });
    var val = function (e) { return M(e)[k]; };
    var rk = C.rank(list, val);
    var inDistrict = {};
    E.districts.forEach(function (d) { C.rank(d.members, val).forEach(function (r) { inDistrict[r.e.id] = r.rank; }); });
    var has = rk.filter(function (r) { return r.v !== null; });
    var none = rk.filter(function (r) { return r.v === null; });
    var pickTop = function (arr) {
      var t = view.top;
      if (t === 'all') return arr;
      if (t.charAt(0) === 'b') return arr.slice(-Number(t.slice(1))).reverse();
      return arr.slice(0, Number(t));
    };
    var q = view.search.trim().toLowerCase();
    var shown = q ? has.filter(function (r) { return (r.e.code + ' ' + r.e.name).toLowerCase().indexOf(q) >= 0; }) : pickTop(has);
    var h = title('05', 'จัดอันดับหน่วยบริการทั้งจังหวัด — ' + metricLabel(k));
    h += '<div class="tools no-print"><label>แสดง <select id="vTop">' + [['5', 'Top 5'], ['10', 'Top 10'], ['20', 'Top 20'], ['50', 'Top 50'], ['b5', 'Bottom 5'], ['b10', 'Bottom 10'], ['all', 'ทั้งหมด']].map(function (t) { return opt(t[0], t[1], view.top === t[0]); }).join('') + '</select></label>' +
      '<label>ประเภท <select id="vRankType">' + opt('', 'ทุกหน่วยบริการ', !view.rankType) + E.types.map(function (t) { return opt(t.name, 'เฉพาะ ' + t.name, view.rankType === t.name); }).join('') + '</select></label>' +
      '<label>อำเภอ <select id="vRankDistrict">' + opt('', 'ทุกอำเภอ (เลือกหลายอำเภอได้ที่ตัวกรองกลาง)', !view.rankDistrict) + E.districts.map(function (d) { return opt(d.district, d.district, view.rankDistrict === d.district); }).join('') + '</select></label>' +
      '<input id="vSearch" type="search" placeholder="ค้นหาชื่อหรือ HCODE" value="' + esc(view.search) + '"></div><div class="main-grid">';
    var cs = shown.slice(0, 50);
    h += card('blue', 'col-12', metricLabel(k) + (shown.length > 50 ? ' (กราฟแสดง 50 รายการแรก)' : ''), '', chart('cK', { horizontal: true, unit: k === 'cancelRate' || k === 'change' ? '%' : 'คน', decimals: k === 'avg', labels: cs.map(function (r) { return r.rank + '. ' + r.e.name; }), datasets: [{ label: metricLabel(k), data: cs.map(function (r) { return r.v; }), colors: cs.map(function (r) { return colorOf(r.e); }) }] }));
    var cols = [N('อันดับจังหวัด'), N('อันดับอำเภอ'), T('รหัส'), T('ชื่อหน่วยบริการ'), T('อำเภอ'), T('ประเภท'), N(metricLabel(k), function (v) { return fmtMetric(k, v); }), N('ช่วงเลือก'), N('สะสม'), N('ก่อนหักยกเลิก'), N('จริง'), N('ยกเลิก'), N('% ยกเลิก', p1)];
    var toRow = function (r) { var m = M(r.e); return [r.rank, r.rank === null ? null : inDistrict[r.e.id], r.e.code, r.e.name, r.e.district, r.e.type, r.v, m.value, m.cumulative, m.total, m.active, m.cancelled, m.cancelRate]; };
    h += card('teal', 'col-12', 'ตารางอันดับ', '', table('tRank', 'อันดับหน่วยบริการ', cols, shown.map(toRow)));
    if (none.length) h += card('orange', 'col-12', 'หน่วยบริการไม่มีข้อมูล (แยกจากหน่วยที่ยอดเป็นศูนย์)', 'ไม่นำมาจัดอันดับ', table('tNone', 'หน่วยไม่มีข้อมูล', [T('รหัส'), T('ชื่อ'), T('อำเภอ'), T('เหตุผล')], none.map(function (r) { return [r.e.code, r.e.name, r.e.district, r.e.in_source ? 'ตัวชี้วัดนี้คำนวณไม่ได้ตามตัวกรอง' : 'ไม่ปรากฏในต้นทาง']; })));
    var txt = has.length ? ['หน่วยบริการ: 3 อันดับแรกตาม' + metricLabel(k) + ' ' + has.slice(0, 3).map(function (r) { return r.e.name + ' ' + fmtMetric(k, r.v); }).join(' · '), pUnits(list), pTrend(scopeEntity())] : ['ตัวชี้วัดนี้ไม่มีข้อมูลตามช่วงวันที่ที่เลือก'];
    return h + '</div>' + analysis(txt, COUNT_NOTE);
  }

  // ------------------------------------------------------------ 06 ประเภท
  function renderType() {
    var units = scopeUnits(), prov = V(E.province);
    var types = E.types.map(function (t) { return C.aggregate(t.id, 'type', t.name, units.filter(function (u) { return u.type === t.name; })); }).filter(function (t) { return t.units; });
    var rows = types.map(function (t) { var m = M(t), has = t.members.filter(function (u) { return V(u) > 0; }).length; return [t.name, t.units, has, m.value, t.unitsInSource && m.value !== null ? m.value / t.unitsInSource : null, C.pct(m.value, prov), m.total, m.active, m.cancelled, m.cancelRate]; });
    var byD = [];
    E.districts.forEach(function (d) {
      var dv = V(d);
      types.forEach(function (t) {
        var a = C.aggregate('x', 'type', t.name, units.filter(function (u) { return u.type === t.name && u.district === d.district; }));
        var am = M(a);
        if (a.units) byD.push([d.district, t.name, a.units, V(a), C.pct(V(a), dv), am.total, am.active, am.cancelled]);
      });
    });
    var h = title('06', 'เปรียบเทียบประเภทหน่วยบริการ') + '<div class="main-grid">';
    h += card('orange', 'col-6', 'ยอดรวมตามประเภท', '', chart('cTy1', { labels: types.map(function (t) { return t.name; }), datasets: [{ label: measureText(), data: types.map(V), colors: ['#3B82F6', '#14B8A6', '#F59E0B'] }] }));
    h += card('purple', 'col-6', 'เฉลี่ยต่อหน่วยบริการ', '', chart('cTy2', { decimals: true, labels: types.map(function (t) { return t.name; }), datasets: [{ label: 'คน/หน่วย', data: rows.map(function (r) { return r[4]; }), colors: ['#3B82F6', '#14B8A6', '#F59E0B'] }] }));
    h += card('blue', 'col-12', 'ประเภทแยกตามอำเภอ', '', chart('cTy3', { stacked: true, labels: E.districts.map(function (d) { return d.district; }), datasets: types.map(function (t) { return { label: t.name, data: E.districts.map(function (d) { return V(C.aggregate('x', 'type', t.name, units.filter(function (u) { return u.type === t.name && u.district === d.district; }))); }) }; }) }));
    h += card('teal', 'col-12', 'ตารางสรุปประเภท', '', table('tType', 'ประเภทหน่วยบริการ', [T('ประเภท'), N('จำนวนหน่วย'), N('มีลงทะเบียน'), N('ยอดรวม'), N('เฉลี่ย/หน่วย', n1), N('% ต่อจังหวัด', p1), N('ก่อนหักยกเลิก'), N('จริง'), N('ยกเลิก'), N('% ยกเลิก', p1)], rows) +
      table('tTypeD', 'ประเภทในแต่ละอำเภอ', [T('อำเภอ'), T('ประเภท'), N('จำนวนหน่วย'), N('ยอด'), N('% ต่ออำเภอ', p1), N('ก่อนหักยกเลิก'), N('จริง'), N('ยกเลิก')], byD));
    return h + '</div>' + analysis([pTop('ประเภท', types), 'หน่วยบริการ: เฉลี่ยต่อแห่ง ' + rows.map(function (r) { return r[0] + ' ' + n1(r[4]) + ' คน'; }).join(' · ')], COUNT_NOTE);
  }

  // ------------------------------------------------------------ 07 แนวโน้ม
  function renderTrend() {
    var h = title('07', 'แนวโน้มการลงทะเบียน');
    if (S.age >= 0 || S.gender) return h + '<div class="state-box">ต้นทางไม่มีข้อมูลอายุ/เพศแยกรายวัน กรุณาล้างตัวกรองอายุและเพศ</div>';
    var ents = compareSelection().filter(function (e) { return e.d; });
    if (scoped()) ents.unshift(scopeEntity());
    var mode = view.trend, series = ents.map(function (e) { return C.series(e, DS, flt(), mode); });
    var labels = series.length ? series[0].map(function (x) { return x.label; }) : [];
    var modes = [['daily', 'รายวัน'], ['weekly', 'รายสัปดาห์'], ['monthly', 'รายเดือน'], ['cumulative', 'ยอดสะสม (นับจากวันเริ่มที่เลือก)'], ['ma7', 'ค่าเฉลี่ยเคลื่อนที่ 7 วัน']];
    h += '<div class="tools no-print"><label>มุมมอง <select id="vTrend">' + modes.map(function (m) { return opt(m[0], m[1], mode === m[0]); }).join('') + '</select></label><label>ชนิดกราฟ <select id="vChartType">' + [['line', 'เส้น'], ['area', 'พื้นที่'], ['bar', 'แท่ง']].map(function (m) { return opt(m[0], m[1], view.chartType === m[0]); }).join('') + '</select></label></div><div class="main-grid">';
    h += card('teal', 'col-12', modes.filter(function (m) { return m[0] === mode; })[0][1], 'เลือกหน่วยงานเปรียบเทียบได้ที่ตัวกรองกลาง · ' + rangeText() + (DS.partial_date && S.i1 === DS.dates.length - 1 ? ' · วันสุดท้ายเป็นข้อมูล ' + atTime() : ''),
      chart('cTr', { ordered: true, type: view.chartType === 'bar' ? 'bar' : 'line', fill: view.chartType === 'area', decimals: mode === 'ma7', height: 380, labels: labels, datasets: ents.map(function (e, i) { return { label: e.name + (e.id === S.base ? ' (Baseline)' : ''), data: series[i].map(function (x) { return x.v; }), color: e.id === S.base ? COLORS.base : PALETTE[i % PALETTE.length] }; }) }) +
      table('tTrend', 'ข้อมูลแนวโน้ม', [T('ช่วงเวลา')].concat(ents.map(function (e) { return N(e.name, mode === 'ma7' ? n1 : n0); })), labels.map(function (l, j) { return [l].concat(series.map(function (s) { return s[j].v; })); })));
    return h + '</div>';
  }

  // ------------------------------------------------------------ 08-10 อายุ เพศ สถานะ
  function levelSet() {
    var list = compareSelection();
    var d = E.districts.filter(function (x) { return !S.districts.length || S.districts.indexOf(x.district) >= 0; });
    var all = list.concat(S.units.length ? scopeUnits() : d);
    return all.filter(function (e, i) { return e.in_source && all.indexOf(e) === i; });
  }
  function needFull(no, t) { return isFull() ? '' : title(no, t) + '<div class="state-box">ต้นทางไม่มีข้อมูลนี้แยกรายวัน กรุณาเลือกช่วงข้อมูลเต็ม (' + C.thaiDate(DS.start) + ' – ' + C.thaiDate(DS.end) + ')</div>'; }
  function heat(id, t, rowNames, colNames, matrix, rowTotals) {
    var max = Math.max.apply(null, [1].concat(matrix.map(function (r) { return Math.max.apply(null, r.map(function (v) { return v || 0; })); })));
    var cols = [T(t)].concat(colNames.map(function (c) { return N(c); }), [N('รวม')]);
    var rows = rowNames.map(function (n, i) { return [n].concat(matrix[i], [rowTotals ? rowTotals[i] : C.sum(matrix[i])]); });
    var html = {};
    colNames.forEach(function (_, j) { html[j + 1] = function (v) { return v === null ? 'N/A' : '<span style="display:block;margin:-7px -10px;padding:7px 10px;font-weight:700;color:' + (v / max > 0.55 ? '#fff' : '#0F172A') + ';background:rgba(29,78,216,' + (v ? 0.12 + v / max * 0.88 : 0).toFixed(2) + ')">' + n0(v) + '</span>'; }; });
    return table(id, t, cols, rows, { html: html });
  }
  function renderAge() {
    var nf = needFull('08', 'วิเคราะห์ช่วงอายุ'); if (nf) return nf;
    var list = levelSet().filter(function (e) { return e.age; }).sort(function (a, b) { return C.sum(ageValues(b)) - C.sum(ageValues(a)); });
    var labels = list.map(function (e) { return e.name + (e.id === S.base ? ' (Baseline)' : ''); });
    var vals = list.map(ageValues), tot = vals.map(C.sum), b = base(), bv = b.in_source && b.age ? ageValues(b) : null, bt = bv ? C.sum(bv) : 0;
    var ds = function (pctMode) { return C.AGES.map(function (a, i) { return { label: a, color: AGE_COLORS[i], data: vals.map(function (v, k) { return pctMode ? C.pct(v[i], tot[k]) : v[i]; }) }; }); };
    var h = title('08', 'วิเคราะห์ช่วงอายุ') + '<div class="main-grid">';
    h += card('orange', 'col-12', 'สัดส่วนอายุภายในหน่วยงาน (100% Stacked)', '', chart('cA1', { horizontal: true, stacked: true, pctStack: true, unit: '%', labels: labels, datasets: ds(true) }));
    h += card('blue', 'col-12', 'จำนวนตามกลุ่มอายุ (Stacked)', '', chart('cA2', { horizontal: true, stacked: true, labels: labels, datasets: ds(false) }));
    var few = list.slice(0, 4);
    h += card('purple', 'col-12', 'เปรียบเทียบกลุ่มอายุ (สูงสุด 4 หน่วยงาน)', '', chart('cA3', { labels: C.AGES, datasets: few.map(function (e, i) { return { label: e.name, data: ageValues(e), color: e.id === S.base ? COLORS.base : PALETTE[i] }; }) }));
    h += card('teal', 'col-12', 'Heatmap และตาราง', '', heat('tAge', 'หน่วยงาน', list.map(function (e) { return e.name; }), C.AGES, vals, tot) +
      table('tAgeP', 'ร้อยละภายในหน่วยงานและส่วนต่างจากฐาน (จุดร้อยละ)', [T('หน่วยงาน')].concat(C.AGES.map(function (a) { return N(a + ' %', p1); }), C.AGES.map(function (a) { return N(a + ' ต่างจากฐาน', sgp); })),
        list.map(function (e, k) { var pc = vals[k].map(function (v) { return C.pct(v, tot[k]); }); return [e.name].concat(pc, pc.map(function (v, i) { var bp = bv ? C.pct(bv[i], bt) : null; return v === null || bp === null ? null : v - bp; })); })));
    var txt = list.slice(0, 4).map(function (e) { return pAge(e, list.length > 1); });
    return h + '</div>' + analysis(txt);
  }
  /* ---- ภาพรวมกลุ่มอายุจังหวัด: อินโฟกราฟิกรายอำเภอ ข้อความวิเคราะห์คำนวณจากข้อมูลทุกครั้ง ---- */
  function renderAgeInfo() {
    var labels = C.AGES.map(function (a) { return a.replace('-', '–'); });
    var netAges = function (e) { return e.age && e.age_c ? e.age.map(function (v, i) { return v - e.age_c[i]; }) : null; };
    var pc = function (v, t) { return t ? (v / t * 100).toFixed(1) + '%' : 'N/A'; };
    var rows = E.districts.map(function (e) { var v = netAges(e); return { name: e.district, v: v, t: v ? C.sum(v) : null }; })
      .sort(function (a, b) { return (b.t === null ? -1 : b.t) - (a.t === null ? -1 : a.t); });
    var has = rows.filter(function (r) { return r.v; });
    if (!has.length) return '<div class="state-box">ต้นทางไม่มีข้อมูลกลุ่มอายุ</div>';
    var total = C.AGES.map(function (_, i) { return C.sum(has.map(function (r) { return r.v[i]; })); }), all = C.sum(total);
    var from35 = C.sum(total.slice(4)), from45 = function (v) { return v[5] + v[6]; };
    var maxAge = Math.max.apply(null, total), top = total.indexOf(maxAge);
    var ageName = function (i) { return C.AGES[i] === '60+' ? '60 ปีขึ้นไป' : labels[i] + ' ปี'; };

    // ประเด็นสำคัญ (ข้อเท็จจริงจากข้อมูลชุดปัจจุบัน)
    var first = has[0];
    var leads = C.AGES.map(function (_, i) { return i; }).filter(function (i) { return first.v[i] > 0 && has.every(function (r) { return r.v[i] <= first.v[i]; }); }).slice(0, 3);
    var share = has.filter(function (r) { return r.t > 0; }).map(function (r) { return { name: r.name, p: from45(r.v) / r.t }; }).sort(function (a, b) { return b.p - a.p; })[0];
    var points = [
      'อายุ 45 ปีขึ้นไป <b>' + n0(from45(total)) + '</b> คน คิดเป็น <b>' + pc(from45(total), all) + '</b>',
      '<b>' + esc(first.name) + '</b> ลงทะเบียนสูงสุด <b>' + n0(first.t) + '</b> คน' + (leads.length ? ' และนำในวัย ' + leads.map(ageName).join(', ') : ''),
      share ? '<b>' + esc(share.name) + '</b> มีสัดส่วนอายุ 45 ปีขึ้นไปสูงสุด <b>' + (share.p * 100).toFixed(1) + '%</b> ของผู้ลงทะเบียนในอำเภอ' : 'ยังไม่มีผู้ลงทะเบียน'
    ];

    var step = Math.max(1, Math.pow(10, Math.floor(Math.log(Math.max(maxAge, 1)) / Math.LN10)));
    if (maxAge / step < 3) step /= 2;
    var axis = Math.ceil(maxAge / step) * step || 1, ticks = [];
    for (var t = 0; t <= axis; t += step) ticks.push('<span style="left:' + (t / axis * 100) + '%">' + n0(t) + '</span>');
    var bars = total.map(function (v, i) {
      return '<div class="ag-bar' + (i === top && v > 0 ? ' top' : '') + '"><span>' + (C.AGES[i] === '60+' ? '60+' : labels[i]) + ' ปี</span><div><i style="width:' + (v / axis * 68).toFixed(2) + '%"></i><em>' + n0(v) + ' (' + pc(v, all) + ')</em></div></div>';
    }).join('');
    var cells = function (v, t) { return (v || C.AGES.map(function () { return null; })).map(function (x) { return '<td>' + (x === null ? 'N/A' : n0(x)) + '</td>'; }).join('') + '<td class="sum">' + (t === null ? 'N/A' : n0(t)) + '</td>'; };
    var tableHtml = '<table class="ag-table"><thead><tr><th>อำเภอ</th>' + C.AGES.map(function (a, i) { return '<th>' + (a === '60+' ? '60+' : labels[i]) + '</th>'; }).join('') + '<th>รวม</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th>' + esc(r.name) + '</th>' + cells(r.v, r.t) + '</tr>'; }).join('') +
      '</tbody><tfoot><tr><th>รวมทั้งจังหวัด</th>' + cells(total, all) + '</tr></tfoot></table>';

    tables.tAgeInfo = { title: 'จำนวนผู้ลงทะเบียนตามกลุ่มอายุ รายอำเภอ', range: C.thaiDate(DS.dates[0]) + ' – ' + C.thaiDate(DS.dates[DS.dates.length - 1]), measure: C.STATUS_LABEL.active + ' (หักยกเลิกแล้ว)',
      cols: [T('อำเภอ')].concat(C.AGES.map(function (a) { return N(a + ' ปี'); }), [N('รวม')]),
      rows: rows.map(function (r) { return [r.name].concat(r.v || C.AGES.map(function () { return null; }), [r.t]); }).concat([['รวมทั้งจังหวัด'].concat(total, [all])]) };

    var kpiBox = function (cls, label, v, p) {
      var ico = cls === 'top' ? 'fa-ranking-star' : cls === 'k0' ? 'fa-house-medical' : cls === 'k1' ? 'fa-hospital' : /35/.test(label) ? 'fa-people-group' : 'fa-user-check';
      return '<div class="ag-kpi ' + cls + (ico === 'fa-people-group' ? ' plus' : '') + '"><i class="fa-solid ' + ico + ' ag-ico" aria-hidden="true"></i><h4>' + label + '</h4><p><b>' + n0(v) + '</b> คน' + (p ? ' <small>(' + p + ')</small>' : '') + '</p></div>'; };
    var head = headLines();
    var html = '<div class="ag" id="agShot">' +
      '<header class="ag-head"><p class="net">เครือข่ายบริการสุขภาพจังหวัดแม่ฮ่องสอน</p><p>Dashboard Monitor HEALTH CHECKUP 2570</p><h2>วิเคราะห์ผลการลงทะเบียนตามกลุ่มอายุ <em>รายอำเภอ</em></h2>' +
      head.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '<p class="date">' + esc(window.HCInfographic.asOf(DS.fetched_at || DS.published_at)) + '</p></header>' +
      '<div class="ag-kpis">' + kpiBox('', 'ลงทะเบียนจริง', all) + kpiBox('', 'อายุ 35 ปีขึ้นไป', from35, pc(from35, all)) + kpiBox('top', 'อายุ ' + ageName(top), maxAge, pc(maxAge, all)) + '</div>' +
      '<div class="ag-main"><section class="ag-card ag-chart"><h3>จำนวนผู้ลงทะเบียนตามกลุ่มอายุ (คน)</h3>' + bars + '<div class="ag-axis"><span></span><div>' + ticks.join('') + '</div></div></section>' +
      '<section class="ag-card"><h3>จำนวนผู้ลงทะเบียนตามกลุ่มอายุ รายอำเภอ (คน)</h3><div class="ag-scroll">' + tableHtml + '</div></section></div>' +
      '<div class="ag-points"><strong>ประเด็นสำคัญ</strong>' + points.map(function (p, i) { return '<div><span>' + (i + 1) + '</span><p>' + p + '</p></div>'; }).join('') + '</div>' +
      '<footer class="ag-foot">' + footLines().map(esc).join('<br>') + '</footer></div>';
    return '<div class="main-grid"><article class="card col-12"><div class="tools no-print"><button type="button" class="source-btn" id="agSave"><i class="fa-solid fa-image"></i> บันทึกเป็นรูป</button>' +
      '<button type="button" class="source-btn btn-xlsx" data-x="xlsx:tAgeInfo">Excel</button><button type="button" class="source-btn" data-x="csv:tAgeInfo">CSV</button></div>' + html + '</article></div>';
  }
  /** รูป PNG 16:9 (3840x2160) จัดสำเนาเป็นความกว้างคงที่ หน้าเว็บจริงไม่เปลี่ยน */
  function saveAgeInfo() {
    var el = $('agShot');
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fonts.then(function () {
      return window.html2canvas(el, { scale: 2, backgroundColor: '#ECF9FB', windowWidth: 1700, onclone: function (doc) { doc.getElementById('agShot').classList.add('ag-export'); } });
    }).then(function (shot) {
      var out = document.createElement('canvas'); out.width = 3840; out.height = 2160;
      var x = out.getContext('2d'); x.fillStyle = '#ECF9FB'; x.fillRect(0, 0, out.width, out.height);
      var k = Math.min(out.width / shot.width, out.height / shot.height), w = shot.width * k, h = shot.height * k;
      x.drawImage(shot, (out.width - w) / 2, (out.height - h) / 2, w, h);
      out.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = el.dataset.file || 'health-checkup-2570-age-groups.png'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); });
    }).catch(function (e) { console.error(e); $('dataState').textContent = 'บันทึกรูปไม่สำเร็จ'; $('dataState').hidden = false; });
  }
  /* ---- กลุ่มอายุแยกประเภทหน่วยบริการ: อำเภอ × (รพ.สต. / โรงพยาบาล) จากข้อมูลรายหน่วย ---- */
  function renderAgeType() {
    var TYPES = [['รพ.สต.', 'รพ.สต.', 'fa-house-medical'], ['โรงพยาบาล', 'โรงพยาบาล', 'fa-hospital']];
    var labels = C.AGES.map(function (a) { return a === '60+' ? '60+' : a.replace('-', '–'); });
    var pc = function (v, t) { return t && v !== null ? (v / t * 100).toFixed(1) + '%' : 'N/A'; };
    var add = function (list) { var has = list.filter(function (v) { return v !== null; }); return has.length ? C.sum(has) : null; };
    var ages = function (district, type) {
      var us = E.units.filter(function (u) { return u.in_source && u.age && u.age_c && u.type === type && u.district === district; });
      return C.AGES.map(function (_, i) { return us.length ? C.sum(us.map(function (u) { return u.age[i] - u.age_c[i]; })) : null; });
    };
    // เรียงอำเภอตามยอดรวมของอำเภอ
    var cols = E.districts.map(function (e) { var v = TYPES.map(function (t) { return ages(e.district, t[0]); }); return { name: e.district, v: v, t: v.map(add), all: add(v[0].concat(v[1])) }; })
      .sort(function (a, b) { return (b.all === null ? -1 : b.all) - (a.all === null ? -1 : a.all); });
    var byType = TYPES.map(function (_, k) { return C.AGES.map(function (__, i) { return add(cols.map(function (c) { return c.v[k][i]; })); }); });
    var typeSum = byType.map(add), all = add(typeSum);
    if (!all) return '<div class="state-box">ต้นทางไม่มีข้อมูลกลุ่มอายุรายหน่วยบริการ</div>';
    var rowSum = C.AGES.map(function (_, i) { return add([byType[0][i], byType[1][i]]); });
    var num = function (v) { return v === null ? 'N/A' : n0(v); };
    var ageName = function (i) { return C.AGES[i] === '60+' ? '60 ปีขึ้นไป' : labels[i] + ' ปี'; };

    // ประเด็นสำคัญ (ข้อเท็จจริงจากข้อมูลชุดปัจจุบัน)
    var lead = typeSum[0] >= typeSum[1] ? 0 : 1;
    var topAge = function (k) {
      var list = C.AGES.map(function (_, i) { return { i: i, p: rowSum[i] ? byType[k][i] / rowSum[i] : -1 }; }).sort(function (a, b) { return b.p - a.p; });
      return 'วัย ' + ageName(list[0].i) + ' <b>' + (list[0].p * 100).toFixed(1) + '%</b>';
    };
    var topDistrict = function (k) {
      var list = cols.filter(function (c) { return c.all > 0 && c.t[k] !== null; }).map(function (c) { return { n: c.name, p: c.t[k] / c.all }; }).sort(function (a, b) { return b.p - a.p; });
      return list.length ? '<b>' + esc(list[0].n) + '</b> ' + (list[0].p * 100).toFixed(1) + '%' : 'N/A';
    };
    var points = [
      '<b>' + TYPES[lead][1] + ' ' + num(typeSum[lead]) + '</b> คน (' + pc(typeSum[lead], all) + ') ' + (typeSum[0] === typeSum[1] ? 'เท่ากับ' : 'มากกว่า') + TYPES[1 - lead][1] + ' ' + num(typeSum[1 - lead]) + ' คน (' + pc(typeSum[1 - lead], all) + ')',
      'กลุ่มอายุที่มีสัดส่วนสูงสุดของ รพ.สต. คือ ' + topAge(0) + ' ของโรงพยาบาล คือ ' + topAge(1),
      'อำเภอที่สัดส่วน รพ.สต. สูงสุด ' + topDistrict(0) + ' สัดส่วนโรงพยาบาลสูงสุด ' + topDistrict(1)
    ];

    var max = Math.max.apply(null, rowSum.map(function (v) { return v || 0; }).concat([1]));
    // ทุกแท่งมี %: กว้างพอเขียนในแท่ง แคบเขียนนอกแท่งท้ายแถว (สีตรงกับประเภท)
    var bars = C.AGES.map(function (_, i) {
      var outside = '';
      var segments = TYPES.map(function (t, k) {
        var v = byType[k][i];
        if (v === null) return '';
        var w = v / max * 82, inside = w >= 7;
        if (!inside) outside += '<b class="out t' + k + '">' + pc(v, rowSum[i]) + '</b>';
        return v > 0 ? '<i class="t' + k + '" style="width:' + w.toFixed(2) + '%" title="' + t[1] + ' ' + n0(v) + ' คน">' + (inside ? pc(v, rowSum[i]) : '') + '</i>' : '';
      }).join('');
      return '<div class="ty-bar"><span>' + labels[i] + ' ปี</span><div>' + segments + outside + '</div><em>' + num(rowSum[i]) + '</em></div>';
    }).join('');

    var head = '<tr><th rowspan="2">กลุ่มอายุ</th>' + cols.map(function (c) { return '<th colspan="2" class="dist">' + esc(c.name) + '</th>'; }).join('') + '<th colspan="3" class="dist">รวมทั้งจังหวัด</th></tr><tr>' +
      cols.map(function () { return '<th class="t0">รพ.สต.</th><th class="t1">รพ.</th>'; }).join('') + '<th class="t0">รพ.สต.</th><th class="t1">รพ.</th><th>รวม</th></tr>';
    var line = function (label, i) {
      var v = function (list) { return i < 0 ? add(list) : list[i]; };
      return '<tr><th>' + label + '</th>' + cols.map(function (c) { return '<td class="t0">' + num(v(c.v[0])) + '</td><td class="t1">' + num(v(c.v[1])) + '</td>'; }).join('') +
        '<td class="t0 sum">' + num(v(byType[0])) + '</td><td class="t1 sum">' + num(v(byType[1])) + '</td><td class="sum">' + num(v(rowSum)) + '</td></tr>';
    };
    var tableHtml = '<table class="ag-table ty-table"><thead>' + head + '</thead><tbody>' + C.AGES.map(function (_, i) { return line(labels[i] + ' ปี', i); }).join('') + '</tbody><tfoot>' + line('รวมทั้งหมด', -1) + '</tfoot></table>';

    var flat = function (i) {
      var v = function (list) { return i < 0 ? add(list) : list[i]; };
      return cols.reduce(function (out, c) { return out.concat([v(c.v[0]), v(c.v[1])]); }, []).concat([v(byType[0]), v(byType[1]), v(rowSum)]);
    };
    tables.tAgeType = { title: 'ผู้ลงทะเบียนตามกลุ่มอายุ แยกอำเภอและประเภทหน่วยบริการ', range: C.thaiDate(DS.dates[0]) + ' – ' + C.thaiDate(DS.dates[DS.dates.length - 1]), measure: C.STATUS_LABEL.active + ' (หักยกเลิกแล้ว)',
      cols: [T('กลุ่มอายุ')].concat(cols.reduce(function (out, c) { return out.concat([N(c.name + ' รพ.สต.'), N(c.name + ' รพ.')]); }, []), [N('รวม รพ.สต.'), N('รวม รพ.'), N('รวม')]),
      rows: C.AGES.map(function (_, i) { return [labels[i] + ' ปี'].concat(flat(i)); }).concat([['รวมทั้งหมด'].concat(flat(-1))]) };

    var gone = E.units.filter(function (u) { return !u.in_source; });
    var missing = gone.length ? '<p class="ty-note">หน่วยบริการ ' + gone.length + ' แห่งยังไม่มีข้อมูลในต้นทาง จึงไม่รวมในยอด: ' + gone.map(function (u) { return esc(u.name) + ' (' + esc(u.district) + ')'; }).join(', ') + '</p>' : '';
    var kpiBox = function (cls, label, v, p) {
      var ico = cls === 'top' ? 'fa-ranking-star' : cls === 'k0' ? 'fa-house-medical' : cls === 'k1' ? 'fa-hospital' : /35/.test(label) ? 'fa-people-group' : 'fa-user-check';
      return '<div class="ag-kpi ' + cls + (ico === 'fa-people-group' ? ' plus' : '') + '"><i class="fa-solid ' + ico + ' ag-ico" aria-hidden="true"></i><h4>' + label + '</h4><p><b>' + num(v) + '</b> คน' + (p ? ' <small>(' + p + ')</small>' : '') + '</p></div>'; };
    var html = '<div class="ag ty" id="agShot" data-file="health-checkup-2570-age-by-unit-type.png">' +
      '<header class="ag-head"><p class="net">เครือข่ายบริการสุขภาพจังหวัดแม่ฮ่องสอน · Dashboard Monitor HEALTH CHECKUP 2570</p><h2>ผลการลงทะเบียนตามกลุ่มอายุ <em>แยกประเภทหน่วยบริการ</em></h2><p>' +
      headLines().map(esc).join(' · ') + '</p><p class="date">' + esc(window.HCInfographic.asOf(DS.fetched_at || DS.published_at)) + '</p></header>' +
      '<div class="ag-kpis">' + kpiBox('', 'ลงทะเบียนจริง', all) + kpiBox('k0', '<i class="fa-solid fa-house-medical"></i> รพ.สต.', typeSum[0], pc(typeSum[0], all)) + kpiBox('k1', '<i class="fa-solid fa-hospital"></i> โรงพยาบาล', typeSum[1], pc(typeSum[1], all)) + '</div>' +
      '<section class="ag-card"><h3>จำนวนตามกลุ่มอายุ รายอำเภอ แยก รพ.สต. / รพ. (คน)</h3><div class="ag-scroll">' + tableHtml + '</div></section>' +
      '<div class="ty-main"><section class="ag-card"><h3>สัดส่วนประเภทหน่วยบริการในแต่ละกลุ่มอายุ <span class="ty-key"><i class="t0"></i>รพ.สต. <i class="t1"></i>รพ.</span></h3>' + bars + '</section>' +
      '<section class="ag-card ty-points"><h3>ประเด็นสำคัญ</h3>' + points.map(function (p, i) { return '<div><span>' + (i + 1) + '</span><p>' + p + '</p></div>'; }).join('') + '</section></div>' +
      missing + '<footer class="ag-foot">' + footLines().map(esc).join('<br>') + '</footer></div>';
    return '<div class="main-grid"><article class="card col-12"><div class="tools no-print"><button type="button" class="source-btn" id="agSave"><i class="fa-solid fa-image"></i> บันทึกเป็นรูป</button>' +
      '<button type="button" class="source-btn btn-xlsx" data-x="xlsx:tAgeType">Excel</button><button type="button" class="source-btn" data-x="csv:tAgeType">CSV</button></div>' + html + '</article></div>';
  }
  function renderGender() {
    var nf = needFull('09', 'วิเคราะห์เพศ'); if (nf) return nf;
    var list = levelSet(), sc = scopeEntity(), sv = genderValues(sc), st = C.sum(sv);
    var rows = list.map(function (e) { var v = genderValues(e), t = C.sum(v); return [e.name, v[0], C.pct(v[0], t), v[1], C.pct(v[1], t), v[2], v[1] - v[0], t]; });
    var h = title('09', 'วิเคราะห์เพศ') + '<div class="main-grid">';
    h += card('pink', 'col-4', 'สัดส่วนเพศ: ' + sc.name, '', chart('cG1', { type: 'doughnut', labels: ['ชาย', 'หญิง', 'ไม่ระบุ'], datasets: [{ label: 'เพศ', data: sv, colors: ['#3B82F6', '#EC4899', '#94A3B8'] }] }));
    h += card('blue', 'col-8', 'เปรียบเทียบเพศตามหน่วยงาน', '', chart('cG2', { labels: list.map(function (e) { return e.district || e.name; }), datasets: [0, 1, 2].map(function (i) { return { label: ['ชาย', 'หญิง', 'ไม่ระบุ'][i], color: ['#3B82F6', '#EC4899', '#94A3B8'][i], data: list.map(function (e) { return genderValues(e)[i]; }) }; }) }));
    h += card('teal', 'col-12', 'ตารางเพศและการตรวจยอดรวม', '', table('tSex', 'เพศ', [T('หน่วยงาน'), N('ชาย'), N('ชาย %', p1), N('หญิง'), N('หญิง %', p1), N('ไม่ระบุ'), N('หญิง − ชาย', sg), N('รวม')], rows));
    return h + '</div>' + analysis(['ผลงานรวม: ' + sc.name + ' หญิง ' + n0(sv[1]) + ' คน (' + p1(C.pct(sv[1], st)) + ') ชาย ' + n0(sv[0]) + ' คน (' + p1(C.pct(sv[0], st)) + ')' + (sv[2] ? ' ไม่ระบุ ' + n0(sv[2]) + ' คน' : '')]);
  }
  function renderStatus() {
    var list = levelSet().filter(function (e) { return V(e) !== null; });
    var units = scopeUnits().filter(function (u) { return M(u).total > 0; });
    var byRate = C.rank(units, function (u) { return M(u).cancelRate; }).slice(0, 10), byNum = C.rank(units, function (u) { return M(u).cancelled; }).slice(0, 10);
    var h = title('10', 'สถานะการลงทะเบียน') + '<div class="main-grid">';
    h += card('green', 'col-12', 'ลงทะเบียนจริงและยกเลิก', '', chart('cS1', statusChart(list, true)));
    h += card('orange', 'col-6', 'หน่วยบริการยกเลิกมากที่สุด (จำนวน)', '', chart('cS2', { horizontal: true, labels: byNum.map(function (r) { return r.e.name; }), datasets: [{ label: 'ยกเลิก', data: byNum.map(function (r) { return r.v; }), color: '#EF4444' }] }));
    h += card('pink', 'col-6', 'หน่วยบริการร้อยละยกเลิกสูงสุด', 'ควรดูคู่กับจำนวนลงทะเบียน หน่วยที่ยอดน้อยร้อยละเปลี่ยนแรง', chart('cS3', { horizontal: true, unit: '%', labels: byRate.map(function (r) { return r.e.name + ' (n=' + n0(M(r.e).total) + ')'; }), datasets: [{ label: '% ยกเลิก', data: byRate.map(function (r) { return r.v; }), color: '#F97316' }] }));
    h += card('blue', 'col-12', 'ตารางสถานะทุกระดับ', '', table('tStatus', 'สถานะการลงทะเบียน', [T('หน่วยงาน'), T('ระดับ'), N('ก่อนหักยกเลิก'), N('จริง'), N('ยกเลิก'), N('% ยกเลิก', p1)], list.map(function (e) { var m = M(e); return [e.name, LEVELS[e.level], m.total, m.active, m.cancelled, m.cancelRate]; })));
    var sc = M(scopeEntity());
    return h + '</div>' + analysis([pTotal(scopeEntity()), byNum.length ? 'หน่วยบริการ: ยกเลิกมากที่สุด ' + byNum[0].e.name + ' ' + n0(byNum[0].v) + ' คน' : '']);
  }

  // ------------------------------------------------------------ 11 หลายมิติ
  function renderCross() {
    var dims = { district: 'อำเภอ', unit: 'หน่วยบริการ', type: 'ประเภทหน่วยบริการ' };
    var cols = { age: 'ช่วงอายุ', gender: 'เพศ', status: 'สถานะลงทะเบียน', date: 'วันที่', district: 'อำเภอ' };
    var row = view.row, col = view.col;
    var h = title('11', 'วิเคราะห์หลายมิติ') + '<div class="tools no-print"><label>มิติแถว <select id="vRow">' + Object.keys(dims).map(function (k) { return opt(k, dims[k], row === k); }).join('') + '</select></label><label>มิติคอลัมน์ <select id="vCol">' + Object.keys(cols).map(function (k) { return opt(k, cols[k], col === k); }).join('') + '</select></label><span class="card-sub">ตัวชี้วัดเลือกที่ตัวกรอง "สถานะการลงทะเบียน"</span></div>';
    var units = scopeUnits();
    var rows = row === 'unit' ? units : (row === 'district' ? E.districts : E.types).map(function (g) {
      var a = C.aggregate(g.id, g.level, g.name, units.filter(function (u) { return row === 'district' ? u.district === g.district : u.type === g.name; })); a.district = g.district; return a;
    }).filter(function (a) { return a.units; });
    rows = rows.filter(function (e) { return e.in_source; });
    if ((col === 'age' || col === 'gender') && !isFull()) return h + '<div class="state-box">ต้นทางไม่มีข้อมูลไขว้' + cols[col] + 'กับวันที่ กรุณาเลือกช่วงข้อมูลเต็ม</div>';
    if (col === 'district' && row !== 'type') return h + '<div class="state-box">คู่มิตินี้ใช้ได้เฉพาะ ประเภทหน่วยบริการ × อำเภอ</div>';
    if (S.age >= 0 || S.gender) return h + '<div class="state-box">กรุณาล้างตัวกรองอายุและเพศ เพื่อใช้อายุ/เพศเป็นมิติคอลัมน์</div>';
    var names, matrix;
    if (col === 'age') { names = C.AGES; matrix = rows.map(ageValues); }
    else if (col === 'gender') { names = ['ชาย', 'หญิง', 'ไม่ระบุ']; matrix = rows.map(genderValues); }
    else if (col === 'status') { names = ['จริง', 'ยกเลิก']; matrix = rows.map(function (e) { var m = M(e); return [m.active, m.cancelled]; }); }
    else if (col === 'district') {
      names = E.districts.map(function (d) { return d.district; });
      matrix = rows.map(function (t) { return E.districts.map(function (d) { var a = C.aggregate('x', 'type', 'x', units.filter(function (u) { return u.type === t.name && u.district === d.district; })); return a.units ? V(a) : 0; }); });
    } else {
      names = DS.dates.slice(S.i0, S.i1 + 1).map(function (d) { return C.thaiDate(d, true); });
      matrix = rows.map(function (e) { return C.series(e, DS, flt(), 'daily').map(function (x) { return x.v; }); });
    }
    // เรียงแถว (ตาราง Heatmap และกราฟ) จากยอดรวมมากไปน้อย
    var rowSum = function (i) { return C.sum(matrix[i].map(function (v) { return v || 0; })); };
    var order = rows.map(function (_, i) { return i; }).sort(function (a, b) { return rowSum(b) - rowSum(a) || a - b; });
    var ranked = order.map(function (i) { return matrix[i]; });
    rows = order.map(function (i) { return rows[i]; }); matrix = ranked;
    var rn = rows.map(function (e) { return e.district && e.level !== 'unit' ? e.district : e.name; });
    var chartRows = rows.slice(0, 25);
    h += '<div class="main-grid">';
    h += card('teal', 'col-12', 'Pivot / Heatmap: ' + dims[row] + ' × ' + cols[col], '', heat('tCross', dims[row], rn, names, matrix));
    if (col !== 'date') h += card('purple', 'col-12', 'กราฟเปรียบเทียบ' + (rows.length > 25 ? ' (25 อันดับแรก)' : ''), '', chart('cX', { horizontal: true, stacked: true, labels: rn.slice(0, 25), datasets: names.map(function (n, j) { return { label: n, data: chartRows.map(function (_, i) { return matrix[i][j]; }) }; }) }));
    return h + '</div>' + analysis(summarize(rows, dims[row]).slice(0, 2));
  }

  // ------------------------------------------------------------ 12 รายงานผู้บริหาร
  function renderOnepage() {
    var sc = scopeEntity(), m = M(sc), units = scopeUnits(), b = base();
    var d = sorted(E.districts), u = sorted(units).slice(0, 5), sr = C.series(sc, DS, flt(), 'daily');
    var h = title('12', 'รายงานผู้บริหาร One Page') + '<div class="tools no-print"><label>รูปแบบ <select id="vLayout">' + [['p169', '16:9'], ['a4l', 'A4 แนวนอน'], ['a4p', 'A4 แนวตั้ง']].map(function (l) { return opt(l[0], l[1], view.layout === l[0]); }).join('') + '</select></label>' +
      '<button class="btn btn-soft" data-op="hd">PNG Full HD</button><button class="btn btn-soft" data-op="4k">PNG 4K</button><button class="btn btn-soft" data-op="pdf">PDF</button><button class="btn btn-soft btn-xlsx" data-op="xlsx">Excel</button></div>';
    var mini = function (t, id, cfg) { cfg.height = 100; chart(id, cfg); return '<div class="op-card"><h4>' + esc(t) + ' <button class="source-btn no-print op-png" data-png="' + id + '" data-html2canvas-ignore="true">PNG</button></h4><div class="chart-box"><canvas id="' + id + '"></canvas></div></div>'; };
    var k = function (t, v, s) { return '<div class="kpi"><div class="kpi-title">' + esc(t) + '</div><div class="kpi-value">' + esc(v) + '</div><div class="kpi-unit">' + esc(s) + '</div></div>'; };
    var cmp = C.compare(V(sc), V(b));
    var txt = [pTotal(sc), pUnits(units), pAge(sc), pTrend(sc)].filter(Boolean);
    opText = txt; opKpis = [['ช่วงที่เลือก', n0(m.value), 'คน'], ['ลงทะเบียนจริง', n0(m.active), 'คน'], ['ยกเลิก', n0(m.cancelled), p1(m.cancelRate)], ['เฉลี่ยต่อวัน', n1(m.avg), 'คน/วัน'], ['เทียบฐาน', p1(cmp.pctOfBase), b.name + ' ' + n0(V(b)) + ' คน']];
    h += '<div class="op-stage"><div class="onepage ' + (view.layout === 'p169' ? '' : view.layout) + '" id="onepage">' +
      '<div class="op-h"><div><b>Dashboard Monitor HEALTH CHECKUP 2570 จังหวัดแม่ฮ่องสอน</b><br>' + esc([sc.name, measureExtra()].filter(Boolean).join(' · ')) + headLines().map(function (x) { return '<br>' + esc(x); }).join('') + '</div><div>ข้อมูล ' + esc(rangeText()) + '<br>' + esc(window.TablePNG.stamp()) + '</div></div>' +
      '<div class="op-kpis">' + k('ช่วงที่เลือก', n0(m.value), 'คน') + k('ลงทะเบียนจริง', n0(m.active), 'คน') + k('ยกเลิก', n0(m.cancelled), p1(m.cancelRate)) + k('เฉลี่ยต่อวัน', n1(m.avg), 'คน/วัน') + k('เทียบฐาน', p1(cmp.pctOfBase), b.name + ' ' + n0(V(b)) + ' คน') + '</div>' +
      '<div class="op-tt">' + totalsList().slice(0, 1).map(function (x) { return '<span><b>' + esc(x.name) + '</b> ก่อนหักยกเลิก ' + n0(x.m.total) + ' · จริง <em class="tt-a">' + n0(x.m.active) + '</em> · ยกเลิก <em class="tt-c">' + n0(x.m.cancelled) + '</em> คน</span>'; }).join('') + '</div>' +
      '<div class="op-grid">' +
      mini('รายอำเภอ', 'oD', { labels: d.map(function (r) { return r.e.district; }), datasets: [{ label: 'คน', data: d.map(function (r) { return r.v; }), color: COLORS.district }] }) +
      mini('หน่วยบริการ 5 อันดับแรก', 'oU', { horizontal: true, labels: u.map(function (r) { return r.e.name.replace('โรงพยาบาลส่งเสริมสุขภาพตำบล', 'รพ.สต.'); }), datasets: [{ label: 'คน', data: u.map(function (r) { return r.v; }), color: COLORS.unit }] }) +
      mini('แนวโน้มรายวัน', 'oT', { type: 'line', labels: sr.map(function (x) { return x.label; }), datasets: [{ label: 'คน', data: sr.map(function (x) { return x.v; }), color: COLORS.province }] }) +
      (isFull() && sc.age ? mini('กลุ่มอายุ', 'oA', { labels: C.AGES, datasets: [{ label: 'คน', data: ageValues(sc), colors: AGE_COLORS }] }) : '<div class="op-card"><h4>กลุ่มอายุ</h4>ไม่มีข้อมูลแยกตามช่วงวันที่บางส่วน</div>') +
      mini('จริงเทียบยกเลิก', 'oS', { labels: ['จริง', 'ยกเลิก'], datasets: [{ label: 'คน', data: [m.active, m.cancelled], colors: ['#10B981', '#EF4444'] }] }) +
      '<div class="op-card"><h4>ประเด็นสำคัญ</h4><ul>' + txt.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div></div>' +
      '<div class="op-f">' + footLines().map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div></div></div>';
    return h;
  }
  var opText = [], opKpis = [];
  var OP_NAMES = { oD: 'รายอำเภอ', oU: 'หน่วยบริการ 5 อันดับแรก', oT: 'แนวโน้มรายวัน', oA: 'กลุ่มอายุ', oS: 'จริงเทียบยกเลิก' };
  /** ตารางของรายงาน One Page อยู่นอกกรอบรายงาน จึงไม่ติดไปในภาพ/PDF */
  function onepageData() {
    return dataBox('k_onepage', 'ตัวชี้วัดในรายงาน', [T('ตัวชี้วัด'), T('ค่า'), T('หน่วย / รายละเอียด')], opKpis) +
      queue.filter(function (q) { return OP_NAMES[q.id]; }).map(function (q) { return chartData(q.id, 'รายงาน: ' + OP_NAMES[q.id], q.cfg); }).join('') +
      dataBox('an_onepage', 'ประเด็นสำคัญ', [N('ลำดับ'), T('ข้อวิเคราะห์จากข้อมูล')], opText.map(function (t, i) { return [i + 1, t]; }));
  }
  /** รูปส่งออกเป็น 16:9 เสมอ: ย่อให้พอดีกรอบและจัดกลาง ไม่ตัดและไม่ยืด */
  function wide(src, width, bg) {
    var out = document.createElement('canvas'); out.width = width; out.height = width * 9 / 16;
    var g = out.getContext('2d'), r = Math.min(out.width / src.width, out.height / src.height);
    g.fillStyle = bg; g.fillRect(0, 0, out.width, out.height);
    g.drawImage(src, (out.width - src.width * r) / 2, (out.height - src.height * r) / 2, src.width * r, src.height * r);
    return out;
  }
  /** กราฟเป็นรูป 3840x2160: วาดใหม่ในกรอบ 16:9 กราฟแท่งแนวนอนที่ยาวแบ่งเป็นหลายคอลัมน์ (สเกลเดียวกัน) */
  function chartPng(id) {
    var cfg = cfgs[id], shown = charts[id]; if (!cfg || !shown) return;
    var card = shown.canvas.closest('.op-card') || shown.canvas.closest('.card'), head = card.querySelector('h4, h3');
    var title = (head.firstChild || head).textContent.trim();
    var W = 1280, H = 720, BOX = 480, n = cfg.labels.length;
    var rowH = cfg.stacked ? 22 : 14 * cfg.datasets.length + 8;
    var parts = cfg.horizontal ? Math.min(4, Math.max(1, Math.ceil(n * rowH / (BOX - 60)))) : 1, per = Math.ceil(n / parts) || 1;
    var max = 0;
    if (parts > 1 && !cfg.pctStack) cfg.labels.forEach(function (_, i) {
      var v = cfg.datasets.map(function (d) { return d.data[i] || 0; });
      max = Math.max(max, cfg.stacked ? v.reduce(function (a, b) { return a + b; }, 0) : Math.max.apply(null, v));
    });
    if (max) { var step = Math.pow(10, Math.floor(Math.log10(max))) / 2; max = Math.ceil(max * 1.12 / step) * step; }
    var wrap = function (l) { var k = parts > 1 && typeof l === 'string' && l.length > 24 ? l.lastIndexOf(' ') : -1; return k > 0 ? [l.slice(0, k), l.slice(k + 1)] : l; }; // ชื่อยาวขึ้นบรรทัดใหม่ ไม่ให้ถูกตัด
    var out = document.createElement('canvas'); out.width = W * 3; out.height = H * 3;
    var g = out.getContext('2d'); g.scale(3, 3); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    // หัวรูปแบบเดียวกับรูปตาราง (table-png.js)
    var shade = g.createLinearGradient(16, 16, W - 16, 152);
    shade.addColorStop(0, '#1E3A8A'); shade.addColorStop(0.45, '#2563EB'); shade.addColorStop(1, '#0F766E');
    g.fillStyle = shade; g.fillRect(16, 16, W - 32, 136);
    g.fillStyle = '#fff'; g.font = '700 22px "Noto Sans Thai", sans-serif'; g.fillText(title, 34, 48);
    g.font = '14px "Noto Sans Thai", sans-serif'; g.fillText(window.SITE.title, 34, 74); headLines().forEach(function (t, i) { g.fillText(t, 34, 96 + i * 20); }); g.fillText([window.TablePNG.stamp(), 'หน่วย: ' + (cfg.unit || 'คน'), rangeText(), measureExtra()].filter(Boolean).join(' · '), 34, 140);
    g.textAlign = 'center'; g.fillStyle = '#475569'; g.font = '12px "Noto Sans Thai", sans-serif';
    footLines().forEach(function (t, i) { g.fillText(t, W / 2, H - 34 + i * 16); });
    var cw = (W - 40) / parts, dpr = window.Chart.defaults.devicePixelRatio;
    window.Chart.defaults.devicePixelRatio = 3;
    try {
      for (var p = 0; p < parts; p++) {
        var box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-10000px;top:0;width:' + cw + 'px;height:' + BOX + 'px';
        box.innerHTML = '<canvas id="xpng"></canvas>'; document.body.appendChild(box);
        var cut = function (a) { return a.slice(p * per, (p + 1) * per); };
        drawChart('xpng', Object.assign({}, cfg, { labels: cut(cfg.labels).map(wrap), onClick: null, xmax: max, allTicks: cfg.horizontal,
          datasets: cfg.datasets.map(function (d) { return Object.assign({}, d, { data: cut(d.data), colors: d.colors && cut(d.colors) }); }) }));
        g.drawImage(charts.xpng.canvas, 20 + p * cw, 162, cw, BOX);
        charts.xpng.destroy(); delete charts.xpng; delete cfgs.xpng; box.remove();
      }
    } finally { window.Chart.defaults.devicePixelRatio = dpr; }
    save(out.toDataURL('image/png'), 'health-checkup-2570-' + id + '.png');
  }
  function exportOnepage(kind) {
    var el = $('onepage');
    if (kind === 'xlsx') { writeBook([sheetFromEntities('สรุป', [scopeEntity(), base()]), sheetFromEntities('อำเภอ', E.districts), sheetFromEntities('หน่วยบริการ', scopeUnits())], 'health-checkup-2570-onepage.xlsx'); return; }
    if (!window.html2canvas) { alert('โหลดส่วนส่งออกภาพไม่ได้'); return; }
    var target = { hd: 1920, '4k': 3840, pdf: 2400 }[kind];
    window.html2canvas(el, { scale: target / el.offsetWidth, backgroundColor: '#F0F4F8', windowWidth: 1600 }).then(function (cv) {
      if (kind === 'pdf') {
        var land = view.layout !== 'a4p', w = land ? 297 : 210, ph = land ? 210 : 297;
        var pdf = new window.jspdf.jsPDF({ orientation: land ? 'l' : 'p', unit: 'mm', format: 'a4' });
        var r = Math.min(w / cv.width, ph / cv.height);
        pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', (w - cv.width * r) / 2, (ph - cv.height * r) / 2, cv.width * r, cv.height * r);
        pdf.save('health-checkup-2570.pdf');
        return;
      }
      var out = wide(cv, target, '#F0F4F8');
      save(out.toDataURL('image/png'), 'health-checkup-2570-' + out.width + 'x' + out.height + '.png');
    });
  }

  // ------------------------------------------------------------ 13 ฐานข้อมูล
  var DATA_HEAD = ['รหัส', 'ชื่อหน่วยงาน', 'ระดับ', 'อำเภอ', 'ประเภท', 'ช่วงเลือก', 'ก่อนหักยกเลิก', 'จริง', 'ยกเลิก', '% ยกเลิก', 'ชาย (เต็มช่วง)', 'หญิง (เต็มช่วง)'].concat(C.AGES.map(function (a) { return 'อายุ ' + a + ' (เต็มช่วง)'; }), ['สถานะข้อมูล']);
  function dataRow(e) {
    var m = M(e), full = isFull() && e.in_source;
    return [e.code || '', e.name, LEVELS[e.level], e.district || '', e.type || '', m.value, m.total, m.active, m.cancelled, m.cancelRate === null ? null : Math.round(m.cancelRate * 10) / 10, full ? e.male : null, full ? e.female : null]
      .concat(C.AGES.map(function (a, i) { return full && e.age ? e.age[i] : null; }), [e.in_source ? 'อ่านจากต้นทาง' : 'ไม่มีข้อมูล']);
  }
  function renderData() {
    var list = [E.region, E.province].filter(Boolean).concat(E.provinces, E.districts, scopeUnits());
    var q = view.search.trim().toLowerCase();
    if (q) list = list.filter(function (e) { return ((e.code || '') + ' ' + e.name).toLowerCase().indexOf(q) >= 0; });
    var rows = list.map(dataRow);
    var st = sortState.tData;
    var cols = DATA_HEAD.map(function (t, i) { return i >= 5 && i < DATA_HEAD.length - 1 ? N(t, i === 9 ? p1 : n0) : T(t); });
    if (st) rows.sort(function (a, b) { var x = a[st.c], y = b[st.c]; return x === y ? 0 : x === null ? 1 : y === null ? -1 : (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'th')) * st.d; });
    var visible = cols.map(function (_, i) { return i; }).filter(function (i) { return !view.hidden[i]; });
    var head = '<tr>' + visible.map(function (i) { return '<th class="' + (cols[i].num ? 'num' : '') + '" data-sort="tData:' + i + '">' + esc(cols[i].t) + '</th>'; }).join('') + '</tr>';
    var body = rows.map(function (r) { return '<tr>' + visible.map(function (i) { return '<td class="' + (cols[i].num ? 'num' : '') + '">' + (cols[i].f ? cols[i].f(r[i]) : esc(r[i])) + '</td>'; }).join('') + '</tr>'; }).join('');
    tables.tData = { title: 'ฐานข้อมูล', cols: cols, rows: rows };
    var h = title('13', 'ฐานข้อมูลและส่งออก');
    h += '<div class="tools no-print"><input id="vSearch" type="search" placeholder="ค้นหาชื่อหรือ HCODE" value="' + esc(view.search) + '"><button class="source-btn btn-xlsx" data-x="xlsx:tData">Excel (มุมมองนี้)</button><button class="source-btn" data-x="csv:tData">CSV</button><button class="source-btn" data-x="json:tData">JSON</button><button class="source-btn" data-x="copy:tData">คัดลอก</button><button class="source-btn btn-xlsx" data-allbook="1">Excel ทุกหมวด</button><button class="source-btn" data-alljson="1">ข้อมูลทั้งหมด (JSON)</button></div>';
    h += '<details class="no-print"><summary>เลือกคอลัมน์ที่แสดง</summary><div class="tools">' + cols.map(function (c, i) { return '<label><input type="checkbox" data-col="' + i + '"' + (view.hidden[i] ? '' : ' checked') + '> ' + esc(c.t) + '</label>'; }).join('') + '</div></details>';
    h += '<div class="table-wrap"><table class="t"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
    h += pager('tData');
    return h;
  }

  // ------------------------------------------------------------ 15 คุณภาพข้อมูล
  function renderQuality() {
    var v = C.validate(DS), u = unitCounts(E.units);
    var h = title('15', 'คุณภาพข้อมูลและประวัติการอัปเดต') + '<div class="main-grid">';
    h += card('green', 'col-12', 'ผลตรวจกระทบยอด', v.ok ? 'ผ่านการตรวจ' : 'พบข้อผิดพลาด', table('tCheck', 'กระทบยอด', [T('รายการตรวจ'), N('ยอดอ้างอิง'), N('ผลบวก'), N('ส่วนต่าง', sg), T('ผล')], v.checks.map(function (c) { return [c.name, c.expected, c.got, c.diff, c.status]; })) +
      analysis(v.errors.concat(v.warnings).concat(v.errors.length + v.warnings.length ? [] : ['ทุกรายการตรงกัน'])));
    h += card('blue', 'col-6', 'ข้อมูลชุดที่แสดง', '', '<ul class="def-list"><li>ชุดข้อมูล: ' + esc(DS.batch_id) + '</li><li>ช่วงข้อมูล: ' + esc(C.thaiDate(DS.start) + ' – ' + C.thaiDate(DS.end)) + '</li><li>ดึงจากต้นทาง: ' + esc(C.thaiDateTime(DS.fetched_at)) + '</li><li>เผยแพร่: ' + esc(DS.published_at ? C.thaiDateTime(DS.published_at) : 'ชุดเริ่มต้น ยังไม่ผ่านหน้าผู้ดูแล') + '</li><li>หน่วยบริการในทะเบียน ' + u.all + ' · ในต้นทาง ' + u.src + ' · ไม่มีข้อมูล ' + u.none + '</li></ul>');
    h += card('purple', 'col-6', 'นิยามข้อมูล', '', '<ul class="def-list"><li>ลงทะเบียนก่อนหักยกเลิก = ยอด total ของต้นทาง</li><li>ลงทะเบียนจริง = ก่อนหักยกเลิก − ยกเลิก</li><li>ร้อยละยกเลิก = ยกเลิก ÷ ก่อนหักยกเลิก × 100</li><li>สัดส่วนต่อฐาน = หน่วยงาน ÷ ฐาน × 100 (ฐานเป็น 0 หรือไม่มีข้อมูล = N/A)</li><li>เพศไม่ระบุ = ยอดรวม − ชาย − หญิง</li><li>อายุและเพศมีเฉพาะทั้งช่วงข้อมูล ไม่มีข้อมูลไขว้อายุ×เพศ</li><li>N/A = ไม่มีข้อมูล ไม่ใช่ศูนย์</li></ul>');
    h += card('teal', 'col-12', 'หน่วยบริการที่ไม่ปรากฏในต้นทาง', 'ไม่นับเป็นศูนย์', table('tMissing', 'ไม่มีข้อมูล', [T('รหัส'), T('ชื่อ'), T('อำเภอ')], E.units.filter(function (x) { return !x.in_source; }).map(function (x) { return [x.code, x.name, x.district]; })));
    h += card('orange', 'col-12', 'ประวัติการอัปเดต', 'บันทึกโดยระบบผู้ดูแลเมื่อเผยแพร่', table('tHist', 'ประวัติ', [T('ชุดข้อมูล'), T('ดึงข้อมูล'), T('เผยแพร่'), T('ช่วงข้อมูล')], (DS.history || [{ batch_id: DS.batch_id, fetched_at: DS.fetched_at, published_at: DS.published_at, start: DS.start, end: DS.end }]).map(function (x) { return [x.batch_id, C.thaiDateTime(x.fetched_at), x.published_at ? C.thaiDateTime(x.published_at) : '–', C.thaiDate(x.start, true) + ' – ' + C.thaiDate(x.end)]; })));
    return h + '</div>';
  }

  // ------------------------------------------------------------ ส่งออก
  /* ข้อความคงที่ตามที่ผู้ใช้กำหนด: สองบรรทัดบนอยู่ใต้หัวรายงาน สองบรรทัดล่างอยู่ท้าย ไม่ซ้ำกัน */
  function headLines() { return ['ยอดลงทะเบียนจริง (หักยกเลิกแล้ว)', 'แหล่งข้อมูลผลงาน: Doctor Assist กระทรวงสาธารณสุข']; }
  function footLines() { return ['พัฒนาโดย กลุ่มงานประกันสุขภาพยุทธศาสตร์ โรงพยาบาลแม่สะเรียง']; }
  Object.defineProperty(window, 'EXPORT_HEAD', { get: headLines }); // table-png.js ใช้ข้อความเดียวกัน
  Object.defineProperty(window, 'EXPORT_SOURCES', { get: footLines });
  function save(href, name) { var a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  function saveText(text, type, name) { save(URL.createObjectURL(new Blob([text], { type: type })), name); }
  function siteTitle() { return 'Dashboard Monitor HEALTH CHECKUP 2570 ' + (REGION_TABS[buildTab] ? 'เขตสุขภาพที่ 1' : 'จังหวัดแม่ฮ่องสอน'); }
  function meta(range, measure) {
    return [[siteTitle()], ['ช่วงวันที่', range || rangeText()], ['ตัวชี้วัด', measure || measureText()], ['ฐานเปรียบเทียบ', base().name],
      ['อำเภอ', S.districts.join(', ') || 'ทั้งหมด'], ['หน่วยบริการ', S.units.join(', ') || 'ทั้งหมด'], ['ประเภท', S.type || 'ทั้งหมด'],
      ['พัฒนาโดย กลุ่มงานประกันสุขภาพยุทธศาสตร์ โรงพยาบาลแม่สะเรียง'], []];
  }
  function matrix(t) {
    return [t.cols.map(function (c) { return c.t; })].concat(t.rows.map(function (r) {
      return r.map(function (v, i) { if (t.cols[i].x && v !== null) return t.cols[i].x(v); return v === null || v === undefined ? 'N/A' : typeof v === 'number' ? Math.round(v * 100) / 100 : C.safeCell(v); });
    }));
  }
  function csv(rows) { return '\ufeff' + rows.map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n'); }
  function sheetFromEntities(name, list) { return { name: name, rows: [DATA_HEAD].concat(list.filter(Boolean).map(function (e) { return dataRow(e).map(function (v) { return v === null ? 'N/A' : C.safeCell(v); }); })) }; }
  function writeBook(sheets, file) {
    if (!window.XLSX) { alert('โหลดส่วนส่งออก Excel ไม่ได้'); return; }
    var wb = window.XLSX.utils.book_new();
    sheets.forEach(function (s) {
      var ws = window.XLSX.utils.aoa_to_sheet(window.TablePNG.withStamp(meta(s.range, s.measure).concat(s.rows)));
      ws['!cols'] = (s.rows[0] || []).map(function (h, i) { return { wch: i === 1 || i === 0 ? 34 : 16 }; });
      window.XLSX.utils.book_append_sheet(wb, ws, s.name.replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31));
    });
    window.XLSX.writeFile(wb, file);
  }
  function fullBook() {
    var daily = [['รหัส', 'หน่วยงาน', 'วันที่', 'ก่อนหักยกเลิก', 'ยกเลิก']];
    [E.region, E.province].filter(Boolean).concat(scopeUnits()).forEach(function (e) { if (e.d) for (var i = S.i0; i <= S.i1; i++) daily.push([e.code || '', e.name, C.thaiDate(DS.dates[i]), e.d[i], e.dc ? e.dc[i] : 'N/A']); });
    writeBook([sheetFromEntities('เขตและจังหวัด', [E.region, E.province].concat(E.provinces)), sheetFromEntities('อำเภอ', E.districts), sheetFromEntities('หน่วยบริการ', scopeUnits()), sheetFromEntities('ประเภท', E.types), { name: 'รายวัน', rows: daily },
      { name: 'ตรวจสอบ', rows: [['รายการ', 'อ้างอิง', 'ผลบวก', 'ต่าง', 'ผล']].concat(C.validate(DS).checks.map(function (c) { return [c.name, c.expected, c.got, c.diff, c.status]; })) }].concat(allTables().map(function (t, i) {
        var no = (i + 1) + ' ';
        return { name: no + t.title, rows: [[t.title]].concat(matrix(t)) };
      })), 'health-checkup-2570-all.xlsx');
  }
  function exportTable(kind, id) {
    var t = tables[id]; if (!t) return;
    if (t.all && view.scope === 'all') t = { title: t.title, cols: t.cols, rows: t.all.rows, range: t.all.range };
    else if (t.all && view.scope === 'page') {
      var size = view.size || t.rows.length, from = ((view.pages[id] || 1) - 1) * size;
      t = { title: t.title, cols: t.cols, rows: t.rows.slice(from, from + size), range: t.range + ' (เฉพาะหน้า ' + (view.pages[id] || 1) + ')' };
    }
    var rows = matrix(t), name = 'health-checkup-2570-' + id;
    if (kind === 'xlsx') writeBook([{ name: t.title, rows: rows, range: t.range, measure: t.measure }], name + '.xlsx');
    else if (kind === 'csv') saveText(csv(window.TablePNG.withStamp(meta(t.range, t.measure).concat(rows))), 'text/csv;charset=utf-8', name + '.csv');
    else if (kind === 'json') saveText(JSON.stringify({ updated: window.TablePNG.stamp(), sources: headLines().concat(footLines()), title: t.title, filter: meta(t.range, t.measure).slice(1, -1), columns: rows[0], rows: rows.slice(1) }, null, 1), 'application/json', name + '.json');
    else if (navigator.clipboard) navigator.clipboard.writeText(window.TablePNG.withStamp(rows).map(function (r) { return r.join('\t'); }).join('\n')).then(function () { $('dataState').textContent = 'คัดลอกตารางแล้ว'; $('dataState').hidden = false; });
  }

  // ------------------------------------------------------------ render
  var RENDER = { monitor: renderMonitor, exec: function () { return ''; }, agex: renderAgeInfo, agetype: renderAgeType, rmonitor: renderRegionMonitor, rexec: function () { return ''; }, exec2: renderExec, region: renderRegion, district: renderDistrict, facility: renderFacility, ranking: renderRanking, type: renderType, trend: renderTrend, age: renderAge, gender: renderGender, status: renderStatus, cross: renderCross, onepage: renderOnepage, data: renderData, quality: renderQuality };
  function tabId() { var t = location.hash.replace('#', ''); return RENDER[t] && shownTab(t) ? t : TABS.length ? TABS[0].tabs[0][0] : 'monitor'; }
  // ------------------------------------------------------------ สรุป 3 ยอดของจังหวัด (อำเภอแม่สะเรียงสรุปในเว็บของอำเภอ)
  function totalsList() {
    var list = [{ name: 'จังหวัดแม่ฮ่องสอน', m: M(E.province) }];
    if (scoped()) list.push({ name: 'ขอบเขตที่เลือกในตัวกรอง', m: M(scopeEntity()) });
    return list;
  }
  function totalsPanel(tab) {
    var list = totalsList();
    var num = function (cls, label, v, sub) { var ico = { 'tt-total': 'fa-file-signature', 'tt-active': 'fa-user-check', 'tt-cancel': 'fa-user-xmark' }[cls];
      return '<div class="tt-num ' + cls + '"><i class="fa-solid ' + ico + ' tt-ico" aria-hidden="true"></i><span>' + label + '</span><b>' + n0(v) + '</b><small>' + sub + '</small></div>'; };
    var rows = list.map(function (x) {
      var m = x.m, pa = C.pct(m.active, m.total), pc = C.pct(m.cancelled, m.total);
      return '<div class="tt-row"><h4>' + esc(x.name) + '</h4><div class="tt-nums">' +
        num('tt-total', C.STATUS_LABEL.total, m.total, 'คน') + num('tt-active', C.STATUS_LABEL.active, m.active, p1(pa)) + num('tt-cancel', C.STATUS_LABEL.cancelled, m.cancelled, p1(pc)) + '</div>' +
        (pa === null || pc === null ? '<div class="tt-bar" aria-hidden="true"></div>' : '<div class="tt-bar" role="img" aria-label="จริง ' + p1(pa) + ' ยกเลิก ' + p1(pc) + '"><i class="tt-a" style="width:' + pa + '%"></i><i class="tt-c" style="width:' + pc + '%"></i></div>') + '</div>';
    }).join('');
    return '<section class="totals" aria-label="สรุปยอดลงทะเบียน"><div class="tt-head"><h3><i class="fa-solid fa-chart-simple"></i> สรุปยอดลงทะเบียน</h3><small>' + esc(rangeText()) + ' · ก่อนหักยกเลิก − ยกเลิก = ลงทะเบียนจริง</small></div>' + rows +
      dataBox('tt_' + tab, 'สรุปยอดลงทะเบียน จังหวัดแม่ฮ่องสอน', [T('หน่วยงาน'), N(C.STATUS_LABEL.total), N(C.STATUS_LABEL.active), N(C.STATUS_LABEL.cancelled), N('% ยกเลิก', p1)],
        list.map(function (x) { return [x.name, x.m.total, x.m.active, x.m.cancelled, x.m.cancelRate]; })) + '</section>';
  }

  // ------------------------------------------------------------ อินโฟกราฟิกสรุป: ยอดจริง (หักยกเลิก) สะสมทั้งจังหวัด ไม่ขึ้นกับตัวกรอง
  /* ---- แยกยอดจริง รพ. / รพ.สต. จากข้อมูลหน่วยบริการ (เฉพาะจังหวัด ต้นทางจังหวัดอื่นไม่มีรายหน่วย) ---- */
  var UNIT_TYPES = [['โรงพยาบาล', 'รพ.'], ['รพ.สต.', 'รพ.สต.']];
  function netByType(district, type, i0, i1) {
    var units = E.units.filter(function (u) { return u.in_source && u.type === type && (!district || u.district === district); });
    if (!units.length) return null;
    var full = i0 === undefined;
    return C.sum(units.map(function (u) { return full ? u.total - u.cancelled : C.sum(u.d.slice(i0, i1 + 1)) - C.sum(u.dc.slice(i0, i1 + 1)); }));
  }
  function infoCard(region) {
    var last = DS.dates.length - 1, p = region ? E.region : E.province, area = region ? 'จังหวัด' : 'อำเภอ';
    if (!p) return '<div class="state-box">ต้นทางไม่มีข้อมูลระดับเขต</div>';
    var net = function (a, c) { return a === null || a === undefined || c === null || c === undefined ? null : a - c; };
    var day = function (e) { return e.d && e.dc ? net(e.d[last], e.dc[last]) : null; };
    var isToday = DS.dates[last] === new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    var dayShort = isToday ? 'วันนี้' : 'วันล่าสุด';
    var byType = function (district, i) { return region ? [] : UNIT_TYPES.map(function (t) { return netByType(district, t[0], i, i); }); };
    var rows = (region ? E.provinces.concat([E.province]) : E.districts).map(function (e) {
      return { name: region ? e.name : 'อำเภอ' + e.district, cells: [net(e.total, e.cancelled)].concat(region ? [day(e), net(e.male, e.male_c), net(e.female, e.female_c)] : byType(e.district).concat([day(e)], byType(e.district, last))) };
    }).sort(function (a, b) { return (b.cells[0] === null ? -1 : b.cells[0]) - (a.cells[0] === null ? -1 : a.cells[0]); });
    var total = (region ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5]).map(function (i) { return rows.every(function (r) { return r.cells[i] === null; }) ? null : rows.reduce(function (s, r) { return s + (r.cells[i] || 0); }, 0); });
    var cum = net(p.total, p.cancelled), male = net(p.male, p.male_c), female = net(p.female, p.female_c);
    var cols = ['สะสม (คน)'].concat(region ? [dayShort + ' (คน)', 'ชาย (คน)', 'หญิง (คน)']
      : UNIT_TYPES.map(function (t) { return t[1] + ' (คน)'; }).concat([dayShort + ' (คน)'], UNIT_TYPES.map(function (t) { return dayShort + ' ' + t[1]; })));
    var tableTitle = 'ข้อมูลแยกตาม' + area;
    var html = window.HCInfographic.render({
      network: region ? 'เขตสุขภาพที่ 1' : 'เครือข่ายบริการสุขภาพจังหวัดแม่ฮ่องสอน', title: 'รายงานความก้าวหน้า', subtitle: 'ลงทะเบียนตรวจสุขภาพ', highlight: 'ของขวัญปีใหม่',
      asOf: window.HCInfographic.asOf(DS.fetched_at),
      cum: { label: 'ยอดสะสมทั้งหมด', value: cum },
      day: { label: isToday ? 'ยอดวันนี้' : 'ยอดวันล่าสุดของข้อมูล', value: day(p), note: C.thaiDate(DS.dates[last]) + (DS.partial_date === DS.dates[last] ? ' ' + atTime() : '') },
      sex: { male: male, female: female, other: cum === null || male === null || female === null ? 0 : cum - male - female },
      ages: C.AGES.map(function (a, i) { return { label: i === C.AGES.length - 1 ? '60 ปีขึ้นไป' : a + ' ปี', value: p.age && p.age_c ? p.age[i] - p.age_c[i] : null }; }),
      table: { title: tableTitle, nameColumn: area, columns: cols, rows: rows, total: total },
      lead: headLines(),
      foot: footLines()
    });
    if (!region) { // ตารางในภาพ: สีแยก รพ./รพ.สต. และสรุปสัดส่วนที่หัวตาราง
      var sums = byType(), all = sums[0] + sums[1];
      var chips = sums.map(function (v, i) { return '<span class="chip t' + i + '"><i class="fa-solid ' + (i ? 'fa-house-medical' : 'fa-hospital') + '"></i> ' + UNIT_TYPES[i][1] + ' ' + (v === null ? 'N/A' : n0(v) + ' คน' + (all ? ' (' + (v / all * 100).toFixed(1) + '%)' : '')) + '</span>'; }).join('');
      // การ์ดแยกประเภทหน่วยบริการ (ยอดรวม / ยอดวันนี้) รูปแบบเดียวกับ "จำแนกตามเพศ"
      var typeCard = function (title, v, ico) {
        return '<div class="ig-box ig-type"><div><h4><i class="fa-solid ' + ico + '" aria-hidden="true"></i> ' + title + '</h4><div class="ig-pair">' + v.map(function (x, i) {
          return '<p class="u' + i + '"><i class="fa-solid ' + (i ? 'fa-house-medical' : 'fa-hospital') + '"></i><span>' + UNIT_TYPES[i][1] + '</span><b>' + (x === null ? 'N/A' : n0(x)) + '</b><small>คน</small></p>';
        }).join('') + '</div></div></div>';
      };
      var ages = '<h3 class="ig-title">ช่วงอายุผู้ลงทะเบียนตรวจสุขภาพ</h3>';
      html = html.replace('</div>' + ages, typeCard('ยอดรวม แยกประเภท', sums, 'fa-chart-pie') + typeCard((isToday ? 'ยอดวันนี้' : 'ยอดวันล่าสุด') + ' แยกประเภท', byType(undefined, last), 'fa-bolt') + '</div>' + ages);
      html = html.replace('class="ig"', 'class="ig by-type"').replace('<h3 class="ig-title">' + tableTitle + '</h3>', '<h3 class="ig-title">' + tableTitle + ' ' + chips + '</h3>');
    }
    return '<div class="main-grid ig-grid"><article class="card col-12 ig-card"><div class="tools no-print"><button type="button" class="source-btn" id="igSave"><i class="fa-solid fa-image"></i> บันทึกเป็นรูป</button></div>' + html + '</article></div>' +
      '<div class="main-grid">' + areaTable(region, dayShort, day) + '</div>';
  }

  /** ตารางข้อมูลใต้ภาพรวม: ยอดรายอำเภอ/จังหวัด ตามช่วงวันที่ที่เลือก (ภาพสรุปด้านบนเป็นยอดสะสมเสมอ) */
  function missingNote(region) {
    if (region) return '';
    var gone = E.units.filter(function (u) { return !u.in_source; });
    return gone.length ? ' · หน่วยบริการ ' + gone.length + ' แห่งยังไม่มีข้อมูลในต้นทาง' : '';
  }
  function areaTable(region, dayShort, day) {
    var area = region ? 'จังหวัด' : 'อำเภอ', top = region ? E.region : E.province;
    var net = function (a, c) { return a === null || a === undefined || c === null || c === undefined ? null : a - c; };
    var typed = function (e, i0, i1) { return region ? [] : UNIT_TYPES.map(function (t) { return netByType(e === top ? '' : e.district, t[0], i0, i1); }); };
    var full = isFull(), lastShown = S.i1 === DS.dates.length - 1;
    var span = function (a) { return a ? C.sum(a.slice(S.i0, S.i1 + 1)) : null; };
    var cells = function (e) {
      // ช่วงวันที่บางส่วน: รวมจากข้อมูลรายวัน ต้นทางไม่มีเพศ/อายุแยกรายวันจึงเป็น N/A
      var sex = function (list) { return region ? list : []; }; // ตารางจังหวัดไม่แสดงเพศ
      if (!full) {
        var t = span(e.d), x = span(e.dc);
        return [t, x, net(t, x)].concat(typed(e, S.i0, S.i1), [e.d && e.dc ? net(e.d[S.i1], e.dc[S.i1]) : null], typed(e, S.i1, S.i1), sex([null, null, null])).concat(C.AGES.map(function () { return null; }));
      }
      var c = net(e.total, e.cancelled), m = net(e.male, e.male_c), f = net(e.female, e.female_c);
      var last = DS.dates.length - 1;
      return [e.total, e.cancelled, c].concat(typed(e), [day(e)], typed(e, last, last), sex([m, f, c === null || m === null || f === null ? null : c - m - f]))
        .concat(C.AGES.map(function (_, i) { return e.age && e.age_c ? e.age[i] - e.age_c[i] : null; }));
    };
    var dayName = lastShown ? dayShort : C.thaiDate(DS.dates[S.i1], true);
    var list = region ? E.provinces.concat([E.province]) : E.districts;
    var rows = list.map(function (e) { return [region ? e.name : e.district].concat(cells(e)); })
      .sort(function (x, y) { return (y[3] === null ? -1 : y[3]) - (x[3] === null ? -1 : x[3]); });
    var sum = ['ผลรวม ' + rows.length + ' ' + area].concat(rows[0].slice(1).map(function (_, i) {
      var v = rows.map(function (r) { return r[i + 1]; }).filter(function (x) { return x !== null; });
      return v.length ? C.sum(v) : null;
    }));
    var src = [region ? 'ยอดเขตจากต้นทาง' : 'ยอดจังหวัดจากต้นทาง'].concat(cells(top));
    var foot = src.slice(1).join() === sum.slice(1).join() ? [sum] : [sum, src]; // ต่างกันเมื่อใด แสดงทั้งสองยอด
    var cols = [T(area), N('ก่อนหักยกเลิก'), N('ยกเลิก'), N('ลงทะเบียนจริง')].concat(region ? [] : [N('รพ. (จริง)'), N('รพ.สต. (จริง)')], [N(dayName + ' (จริง)')], region ? [N('ชาย'), N('หญิง'), N('ไม่ระบุเพศ')] : [N(dayName + ' รพ.'), N(dayName + ' รพ.สต.')])
      .concat(C.AGES.map(function (a, i) { return N(i === C.AGES.length - 1 ? '60+ ปี' : a + ' ปี'); }));
    var range = C.thaiDate(DS.dates[S.i0]) + ' – ' + C.thaiDate(DS.dates[S.i1]);
    var id = region ? 'ig_province' : 'ig_district', html = table(id, 'ข้อมูลลงทะเบียนราย' + area, cols, rows, { foot: foot });
    tables[id].range = range; tables[id].measure = full ? 'สะสมทั้งช่วงข้อมูล' : 'สะสมช่วงวันที่ที่เลือก';
    return card('blue', 'col-12', 'ตารางข้อมูลราย' + area, range + (full ? (region ? ' · เพศและอายุเป็นยอดลงทะเบียนจริง' : ' · อายุเป็นยอดลงทะเบียนจริง') : (region ? ' · ต้นทางไม่มีข้อมูลเพศและอายุแยกรายวัน' : ' · ต้นทางไม่มีข้อมูลอายุแยกรายวัน')) + missingNote(region), html);
  }

  /** สร้าง HTML ของหนึ่งแท็บ พร้อมลงทะเบียนตารางทั้งหมดไว้สำหรับส่งออก */
  function build(tab) {
    if (!MONTH_TABS[tab] && !RANGE_TABS[tab] && tab !== 'agex' && tab !== 'agetype') return buildHtml(tab);
    var keep = S;
    S = defaults(); if (RANGE_TABS[tab]) { S.i0 = keep.i0; S.i1 = keep.i1; }
    try { return buildHtml(tab); } finally { S = keep; }
  }
  var MONTH_TABS = { monitor: true, rmonitor: true }, RANGE_TABS = { exec: true, rexec: true };
  function monthBar() {
    var months = DS.dates.map(function (d) { return d.slice(0, 7); }).filter(function (m, k, all) { return all.indexOf(m) === k; });
    var month = months.indexOf(view.month) >= 0 ? view.month : months[months.length - 1], year = month.slice(0, 4);
    var years = months.map(function (m) { return m.slice(0, 4); }).filter(function (y, k, all) { return all.indexOf(y) === k; });
    $('mYear').innerHTML = years.map(function (y) { return opt(y, Number(y) + 543, y === year); }).join('');
    $('vMonth').innerHTML = months.filter(function (m) { return m.slice(0, 4) === year; }).map(function (m) { return opt(m, C.thaiDate(m + '-01').replace(/^\d+ /, '').replace(/ \d+$/, ''), m === month); }).join('');
  }
  function buildHtml(tab) {
    buildTab = tab; analysisNo = 0; kpiRows = [];
    var html = RENDER[tab]();
    if (tab === 'agex' || tab === 'agetype') return html; // อินโฟกราฟิกกลุ่มอายุ: ยอดสะสมทั้งช่วงข้อมูล
    if (kpiRows.length) html = html.replace('<div class="main-grid">', function (m) { return dataBox('k_' + tab, 'ตัวชี้วัดสรุป ' + tabName(tab), [T('ตัวชี้วัด'), T('ค่า'), T('หน่วย / รายละเอียด')], kpiRows) + m; });
    if (tab === 'exec' || tab === 'rexec') return infoCard(tab === 'rexec'); // ภาพรวมจังหวัด/เขต = อินโฟกราฟิกสรุป (รายงานภาพรวมอยู่แท็บ exec2)
    if (tab !== 'monitor' && tab !== 'trend' && tab !== 'rmonitor') html = html.replace('</h2>', function (m) { return m + totalsPanel(tab); });
    return html;
  }
  /** ตารางของทุกแท็บตามตัวกรองปัจจุบัน (สำหรับปุ่มส่งออกทั้งหมด) */
  function allTables() {
    var keep = { tables: tables, queue: queue }, out = [], seen = { tData: true };
    TABS.forEach(function (g) {
      g.tabs.forEach(function (t) {
        tables = {}; queue = [];
        var html = build(t[0]);
        if (t[0] === 'onepage') html += onepageData();
        Object.keys(tables).forEach(function (id) { if (!seen[id]) { seen[id] = true; out.push(tables[id]); } });
      });
    });
    tables = keep.tables; queue = keep.queue;
    return out;
  }
  function render(keepScroll) {
    var y = window.scrollY, tab = tabId();
    Object.keys(charts).forEach(function (k) { charts[k].destroy(); }); charts = {}; queue = []; tables = {};
    $('nav').hidden = !TABS.length;
    if (!TABS.length) { $('content').innerHTML = '<div class="state-box">ยังไม่มีแท็บที่เปิดให้ดู</div>'; header(); return; }
    var asked = location.hash.replace('#', ''); // ลิงก์ตรงไปแท็บที่ปิด: ย้ายไปแท็บแรกที่เปิด
    if (RENDER[asked] && asked !== tab) history.replaceState(null, '', location.pathname + location.search + '#' + tab);
    $('content').innerHTML = '<section class="section active" id="sec-' + tab + '">' + (isLocked(tab) ? lockCard() : build(tab) + (tab === 'onepage' ? onepageData() : '')) + '</section>';
    var lockBtn = $('lockLogin');
    if (lockBtn) lockBtn.onclick = function () { if (window.MSAuth) window.MSAuth.open(); };
    Array.prototype.forEach.call($('content').querySelectorAll('[data-pager]'), function (b) { paginate(b.dataset.pager); });
    Array.prototype.forEach.call($('content').querySelectorAll('select[data-daily]'), window.thaiDatePicker);
    queue.forEach(function (q) { drawChart(q.id, q.cfg); });
    var ageSave = $('agSave');
    if (ageSave) ageSave.onclick = saveAgeInfo;
    var save = $('igSave');
    if (save) save.onclick = function () { window.HCInfographic.savePng('igShot', 'health-checkup-2570-summary.png'); };
    document.body.setAttribute('data-tab', tab);
    if (MONTH_TABS[tab] && !isLocked(tab)) monthBar();
    navRender(tab);
    header();
    if (keepScroll !== false) window.scrollTo(0, y);
  }
  function navRender(tab) {
    var cat = catOf(tab); lastTab[cat.id] = tab;
    $('catRow').innerHTML = TABS.map(function (g) {
      return '<a class="cat-btn' + (g === cat ? ' active' : '') + '" href="#' + (lastTab[g.id] || g.tabs[0][0]) + '"' + (g === cat ? ' aria-current="true"' : '') + '><i class="fa-solid ' + g.icon + '"></i><span><b>' + esc(g.name) + '</b><small>' + (g.note || g.tabs.length + ' หน้า') + '</small></span></a>';
    }).join('') + (isHidden('population') ? '' : '<a class="cat-btn" id="popLink" href="' + POPULATION_URL + '" target="_blank" rel="noopener"><i class="fa-solid fa-users"></i><span><b>Dashboard ข้อมูลประชากร' + offMark('population') + '</b><small>เปิดแท็บใหม่ <i class="fa-solid fa-arrow-up-right-from-square"></i></small></span></a>');
    $('subRow').hidden = false; // แถวหน้าย่อยแสดงเสมอ แบบแม่สะเรียง v2
    $('subRow').innerHTML = cat.tabs.map(function (t) {
      return '<a class="nav-btn' + (t[0] === tab ? ' active' : '') + '" href="#' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '><i class="fa-solid ' + t[2] + '"></i> ' + esc(t[1]) + offMark(t[0]) + '</a>';
    }).join('');
    var on = $('subRow').querySelector('.active'); if (on) $('subRow').scrollLeft = on.offsetLeft - 12;
  }
  function header() {
    var v = C.validate(DS), src = E.units.filter(function (u) { return u.in_source; }).length;
    var note = $('tabNote'); if (note) note.remove();
    if (hiddenInfo && (hiddenInfo.preview.length || (hiddenInfo.loginPreview || []).length)) {
      var as = publicView();
      $('banners').insertAdjacentHTML('beforeend', '<div class="banner warn" id="tabNote"><i class="fa-solid fa-eye-slash"></i><div>' + (as ? 'กำลังดูแบบคนทั่วไป แท็บที่ปิดถูกซ่อน ' : 'คุณเข้าในฐานะผู้ดูแล จึงยังเห็นแท็บที่ปิด (ติดป้าย "ปิด") คนทั่วไปไม่เห็น ') +
        '<button type="button" class="source-btn" id="viewAs">' + (as ? 'กลับเป็นมุมมองผู้ดูแล' : 'ดูแบบคนทั่วไป') + '</button></div></div>');
      $('viewAs').onclick = function () { try { sessionStorage.setItem(PUBLIC_VIEW, as ? '0' : '1'); } catch (e) { return; } applyTabs(hiddenInfo); render(); };
    }
    var rows = [['ช่วงวันที่ที่เลือก', C.thaiDate(DS.dates[S.i0], true) + ' – ' + C.thaiDate(DS.dates[S.i1], true)], ['ฐานเปรียบเทียบ', base().name], ['ความสมบูรณ์ข้อมูล', (v.ok ? 'ผ่านการตรวจ' : 'พบข้อผิดพลาด') + ' · ' + src + '/' + E.units.length + ' หน่วย']];
    $('metaBox').innerHTML = rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('');
  }
  /* "อัปเดตล่าสุด" = เวลาที่เผยแพร่ชุดข้อมูลในฐานกลาง ใช้ค่าเดียวกันทั้งหัวเว็บและไฟล์ส่งออก ("ณ เวลา" = เวลาที่ดึงจากต้นทาง) */
  function updatedAt() { return C.thaiDateTime(DS.fetched_at || DS.published_at); }
  function start(ds, cached, keep) {
    DS = ds; window.DATA = { updatedAt: updatedAt(), updatedIso: DS.fetched_at || DS.published_at };
    window.SITE = { get title() { return siteTitle(); }, credit: 'พัฒนาโดย กลุ่มงานประกันสุขภาพยุทธศาสตร์ โรงพยาบาลแม่สะเรียง' };
    E = C.entities(ds); S = keep || defaults();
    $('dataState').textContent = cached ? 'แสดงข้อมูลชุดที่เก็บไว้ในเครื่อง' : '';
    $('dataDate').textContent = 'ข้อมูลวันที่ ' + C.thaiDate(ds.end) + (ds.partial_date ? ' ' + atTime() : '');
    $('dataState').hidden = !cached; // โหลดปกติไม่ต้องแสดงข้อความ (แบบแม่สะเรียง v2)
    var b = [];
    if (cached) b.push('โหลดข้อมูลล่าสุดไม่ได้ จึงแสดงชุดที่เคยโหลดสำเร็จ');
    $('banners').innerHTML = b.map(function (t) { return '<div class="banner warn"><i class="fa-solid fa-clock"></i><div>' + esc(t) + '</div></div>'; }).join('');
    syncForm();
    (window.MSTabs || Promise.resolve(null)).then(function (t) { applyTabs(t); render(); });
  }
  /* ผู้ที่เข้าสู่ระบบแล้ว (หรือเว็บบังคับล็อกอิน) ใช้ชุดข้อมูลเต็มจากหลังบ้านสมาชิก ไม่เก็บลงเครื่อง */
  var isPrivate = false;
  function publicData() {
    return fetch((CFG.dataUrl || 'data/public-summary.json') + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function memberData() {
    return window.MSAuth.data().then(function (r) {
      var v = C.validate(r.summary); if (!v.ok) throw new Error(v.errors.join('; '));
      return r.summary;
    });
  }
  /** ดูตัวกรองเดิมต่อเมื่อเปลี่ยนชุดข้อมูล */
  function replaceData(ds) {
    var last = ds.dates.length - 1, toEnd = S.i1 === DS.dates.length - 1;
    var i0 = ds.dates.indexOf(DS.dates[S.i0]), i1 = toEnd ? last : ds.dates.indexOf(DS.dates[S.i1]);
    if (i1 < 0) i1 = last;
    start(ds, false, Object.assign({}, S, { i0: i0 < 0 || i0 > i1 ? 0 : i0, i1: i1 }));
  }
  function upgrade() {
    if (!window.MSAuth) return;
    Promise.all([window.MSTabs || null, window.MSAuth.required()]).then(function (a) {
      if (!a[1] && !(a[0] && a[0].member)) return null;
      return memberData().then(function (ds) { isPrivate = true; if (DS) replaceData(ds); else start(ds, false); });
    }).catch(function (e) { console.warn(e.message); });
  }
  function load() {
    var embedded = document.getElementById('embedded-data');
    if (embedded) return start(JSON.parse(embedded.textContent), false);
    publicData()
      .then(function (ds) {
        var v = C.validate(ds); if (!v.ok) throw new Error(v.errors.join('; '));
        try { localStorage.setItem('hc2570-last-good', JSON.stringify(ds)); } catch (e) { /* ปิด storage */ }
        start(ds, false);
      })
      .catch(function (err) {
        var c = null;
        try { c = JSON.parse(localStorage.getItem('hc2570-last-good') || 'null'); } catch (e) { c = null; }
        if (c) return start(c, true);
        $('content').innerHTML = '<div class="state-box err">ดึงข้อมูลไม่ได้ (' + esc(err.message) + ')</div>';
      })
      .then(upgrade);
  }

  /** ฐานข้อมูลกลางเผยแพร่ชุดใหม่ขณะเปิดหน้าอยู่: เปลี่ยนข้อมูลและเวลาเอง โดยคงตัวกรองเดิม */
  function watch() {
    if (document.hidden || !DS || document.getElementById('embedded-data')) return;
    publicData()
      .then(function (ds) {
        if (ds.batch_id === DS.batch_id && ds.published_at === DS.published_at) return;
        if (isPrivate) return memberData().then(replaceData);
        if (!C.validate(ds).ok) return;
        try { localStorage.setItem('hc2570-last-good', JSON.stringify(ds)); } catch (e) { /* ปิด storage */ }
        replaceData(ds);
      })
      .catch(function () { /* อ่านไม่ได้: คงชุดเดิมไว้ รอบหน้าลองใหม่ */ });
  }

  function init() {
    setInterval(watch, 60000);
    document.addEventListener('visibilitychange', watch);
    if (window.Chart) {
      if (window.ChartDataLabels) window.Chart.register(window.ChartDataLabels);
      window.Chart.defaults.font.family = '"Noto Sans Thai","Segoe UI",Tahoma,sans-serif';
      window.Chart.defaults.color = '#475569';
    }
    buildPickers();
    if (CFG.adminUrl && /^https:\/\//.test(CFG.adminUrl)) { $('adminLink').href = CFG.adminUrl; $('adminLink').hidden = false; }
    window.addEventListener('hashchange', function () { if (DS) render(false); });
    $('resetBtn').addEventListener('click', function () { S = defaults(); view.district = ''; view.drill = ''; view.search = ''; syncForm(); render(); });
    $('vMonth').addEventListener('change', function () { view.month = this.value; render(); });
    $('mYear').addEventListener('change', function () {
      var y = this.value, list = DS.dates.filter(function (d) { return d.slice(0, 4) === y; });
      view.month = list[list.length - 1].slice(0, 7); render();
    });
    // หน้าหลัก: กลับแท็บแรกพร้อมคืนตัวกรองและเดือน
    $('homeBtn').addEventListener('click', function () {
      if (!DS) return;
      S = defaults(); view.district = ''; view.drill = ''; view.search = ''; view.month = null;
      history.replaceState(null, '', location.pathname + location.search);
      syncForm(); render(); window.scrollTo(0, 0);
    });
    $('activeChips').addEventListener('click', function (ev) { var b = ev.target.closest('[data-clear]'); if (b) clearFilter(b.dataset.clear); });
    document.querySelector('.quick').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-range]'); if (!b || !DS) return;
      var last = DS.dates.length - 1;
      $('fStart').value = DS.dates[quickStart(b.dataset.range)]; $('fEnd').value = DS.dates[last];
      $('fStart').dpRefresh(); $('fEnd').dpRefresh();
      limits(); apply();
    });
    $('exportViewBtn').addEventListener('click', function () { writeBook([sheetFromEntities('หน่วยบริการ', scopeUnits()), sheetFromEntities('เปรียบเทียบ', compareSelection())], 'health-checkup-2570-filtered.xlsx'); });
    $('exportAllBtn').addEventListener('click', fullBook);
    $('printBtn').addEventListener('click', function () { window.print(); });
    $('refreshBtn').addEventListener('click', load);
    ['fStart', 'fEnd', 'fAge', 'fGender'].forEach(function (id) { $(id).addEventListener('change', function () { limits(); apply(); }); });
    $('fDistricts').addEventListener('change', function () { fillUnits(multiValues($('fDistricts')), multiValues($('fUnits'))); apply(); });
    $('fLevel').addEventListener('change', function () { fillCompare($('fLevel').value, []); apply(); });
    ['fUnits', 'fCompare', 'fType', 'fStatus', 'fBase', 'fMetric'].forEach(function (id) { $(id).addEventListener('change', apply); });
    var content = $('content');
    content.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-x],[data-sort],[data-drill],[data-unit],[data-png],[data-full],[data-op],[data-page],[data-allbook],[data-alljson]');
      if (!t) return;
      var d = t.dataset;
      if (d.x) { var p = d.x.split(':'); exportTable(p[0], p[1]); }
      else if (d.sort) { var s = d.sort.split(':'), cur = sortState[s[0]]; sortState[s[0]] = { c: Number(s[1]), d: cur && cur.c === Number(s[1]) ? -cur.d : 1 }; view.pages[s[0]] = 1; render(); }
      else if (d.drill) drill(d.drill);
      else if (d.unit) { view.drill = d.unit; render(); }
      else if (d.png) chartPng(d.png);
      else if (d.full) { var el = $(d.full).closest('.card'); if (el && el.requestFullscreen) el.requestFullscreen(); }
      else if (d.op) exportOnepage(d.op);
      else if (d.page) { var g2 = d.page.split(':'), id = g2[0]; view.pages[id] = g2[1] === 'first' ? 1 : g2[1] === 'last' ? Infinity : (view.pages[id] || 1) + Number(g2[1]); paginate(id); }
      else if (d.allbook) fullBook();
      else if (d.alljson) saveText(JSON.stringify(Object.assign({ updated: window.TablePNG.stamp(), sources: headLines().concat(footLines()) }, DS)), 'application/json', 'health-checkup-2570-data.json');
    });
    content.addEventListener('toggle', function (ev) { var id = ev.target.dataset && ev.target.dataset.box; if (id) view.open[id] = ev.target.open; }, true);
    var timer = null;
    content.addEventListener('input', function (ev) {
      if (ev.target.id !== 'vSearch') return;
      view.search = ev.target.value; view.pages = {};
      clearTimeout(timer);
      timer = setTimeout(function () { render(); var s = $('vSearch'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 350);
    });
    content.addEventListener('change', function (ev) {
      var t = ev.target, map = { vScope: 'scope', vDistrict: 'district', vDrill: 'drill', vTop: 'top', vRankType: 'rankType', vRankDistrict: 'rankDistrict', vTrend: 'trend', vChartType: 'chartType', vRow: 'row', vCol: 'col', vLayout: 'layout' };
      if (t.dataset.size !== undefined) {
        view.size = Number(t.value); view.pages = {};
        try { localStorage.setItem('hc2570.pageSize', t.value); } catch (e) { /* ไม่จำค่าข้ามรอบ */ }
        Array.prototype.forEach.call(content.querySelectorAll('[data-pager]'), function (b) { b.querySelector('select').value = t.value; paginate(b.dataset.pager); });
      }
      else if (map[t.id]) { view[map[t.id]] = t.value; if (t.id === 'vDistrict') view.drill = ''; render(); }
      else if (t.dataset.daily) {
        view[t.dataset.daily] = t.value; view.pages.tDaily = 1;
        if (view.dFrom && view.dTo && view.dFrom > view.dTo) view[t.dataset.daily === 'dFrom' ? 'dTo' : 'dFrom'] = t.value;
        render();
      }
      else if (t.dataset.col !== undefined) { view.hidden[t.dataset.col] = !t.checked; render(); }
    });
    load();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else if (window.Chart || document.readyState === 'complete') init(); else window.addEventListener('load', init);
})();
