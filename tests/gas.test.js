// ทดสอบโค้ด GAS ด้วยบริการจำลอง (ยังไม่ใช่การทดสอบกับ Google จริง)
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const dir = path.join(__dirname, '..', 'gas');
const rawText = fs.readFileSync(path.join(__dirname, '../data/health-checkup-raw-20261223.json'), 'utf8');

function env() {
  const state = { user: 'owner@test.local', props: {}, mails: [], triggers: [], github: null, githubFail: false };
  const sheets = {};
  const sheet = name => ({
    data: [], getLastRow() { return this.data.length; }, setFrozenRows() {}, clearContents() { this.data = []; },
    getDataRange() { const s = this; return { getValues: () => s.data.length ? s.data.map(r => r.slice()) : [['']] }; },
    getRange(r, c, n, m) {
      const s = this;
      return { setValues(v) { assert.strictEqual(v.length, n); v.forEach((row, i) => { assert.strictEqual(row.length, m); s.data[r - 1 + i] = row.slice(); }); }, setNumberFormat() {} };
    }
  });
  const ss = { getId: () => 'SS', getUrl: () => 'https://sheet', getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = sheet(n)), copy: () => ({ getUrl: () => 'https://copy' }) };
  const ctx = {
    console, Date, JSON, Math,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => state.props[k] || null, setProperty: (k, v) => { state.props[k] = String(v); } }) },
    SpreadsheetApp: { create: () => ss, openById: () => ss },
    Session: { getActiveUser: () => ({ getEmail: () => state.user }), getEffectiveUser: () => ({ getEmail: () => 'owner@test.local' }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: {
      DigestAlgorithm: {}, Charset: {},
      formatDate: (d, tz, f) => { const s = new Date(d.getTime() + 7 * 3600e3).toISOString(); return f.startsWith('yyyyMMdd') ? s.slice(0, 19).replace(/[-:]/g, '').replace('T', '-') + String(state.seq = (state.seq || 0) + 1) : s.slice(0, 19); },
      computeDigest: (a, s) => [...crypto.createHash('sha256').update(s).digest()],
      base64Encode: s => Buffer.from(s).toString('base64')
    },
    UrlFetchApp: { fetch: (url, o) => { if (o.method === 'put') { if (state.githubFail) return { getResponseCode: () => 500 }; state.githubUrl = url; state.github = Buffer.from(JSON.parse(o.payload).content, 'base64').toString(); return { getResponseCode: () => 200 }; } return { getResponseCode: () => 404 }; } },
    MailApp: { sendEmail: to => state.mails.push(to) },
    ScriptApp: {
      getService: () => ({ getUrl: () => 'https://exec' }), getProjectTriggers: () => state.triggers, deleteTrigger: t => state.triggers.splice(state.triggers.indexOf(t), 1),
      newTrigger: fn => { const b = { timeBased: () => b, atHour: () => b, everyDays: () => b, inTimezone: () => b, create: () => state.triggers.push({ getHandlerFunction: () => fn }) }; return b; }
    },
    Logger: { log() {} }, HtmlService: {}, ContentService: {}
  };
  vm.createContext(ctx);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.gs'))) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  ctx.setupSystem();
  return { ctx, state, sheets };
}

test('ติดตั้งสร้างชีตและทะเบียน 78 แห่ง รันซ้ำไม่ลบข้อมูล', () => {
  const { ctx, sheets } = env();
  assert.ok(Object.keys(sheets).length >= 16);
  assert.strictEqual(ctx.loadMaster_().length, 78);
  ctx.setupSystem();
  assert.strictEqual(ctx.loadMaster_().length, 78);
});
test('ผู้ไม่มีสิทธิ์และผู้ไม่ระบุตัวตนถูกปฏิเสธทุกคำสั่ง', () => {
  const { ctx, state } = env();
  for (const user of ['x@test.local', '']) {
    state.user = user;
    for (const call of [() => ctx.apiStatus(), () => ctx.apiImport(rawText), () => ctx.apiPublish('B'), () => ctx.apiSaveFacility({}), () => ctx.apiBackup(), () => ctx.apiSchedule(1), () => ctx.apiImportRows([], [])]) assert.throws(call, /ไม่มีสิทธิ์/);
  }
});
test('นำเข้าแล้วยังไม่เผยแพร่ และนำเข้าซ้ำถูกปฏิเสธ', () => {
  const { ctx, state } = env();
  const r = ctx.apiImport(rawText);
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.strictEqual(state.props.PUBLISHED_BATCH_ID, undefined);
  assert.match(ctx.apiImport(rawText).errors.join(), /เหมือนชุด/);
  assert.strictEqual(ctx.apiImport('not json').ok, false);
});
test('เผยแพร่ขึ้น GitHub เขียนตารางข้อเท็จจริง และเผยแพร่ซ้ำไม่เกิดแถวซ้ำ', () => {
  const { ctx, state, sheets } = env();
  Object.assign(state.props, { GITHUB_TOKEN: 't', GITHUB_REPO: 'a/b' });
  const id = ctx.apiImport(rawText).batch_id;
  const r = ctx.apiPublish(id);
  assert.ok(r.ok, r.message);
  const pub = JSON.parse(state.github);
  assert.strictEqual(pub.province.total, 6695);
  assert.strictEqual(pub.history[0].batch_id, id);
  const n = sheets.FACT_REGISTRATION_DAILY.data.length;
  ctx.apiPublish(id);
  assert.strictEqual(sheets.FACT_REGISTRATION_DAILY.data.length, n);
  assert.strictEqual(sheets.SUMMARY_DISTRICT.data.length, 8);
});
test('เผยแพร่ล้มเหลวคงชุดเดิม และข้อมูลเก่าทับใหม่ต้องยืนยัน', () => {
  const { ctx, state } = env();
  Object.assign(state.props, { GITHUB_TOKEN: 't', GITHUB_REPO: 'a/b' });
  const first = ctx.apiImport(rawText).batch_id;
  ctx.apiPublish(first);
  const newer = JSON.parse(rawText); newer.fetched_at = '2026-12-23T05:00:00Z';
  newer.entities.forEach(e => { e.as_of = undefined; });
  const u = newer.entities.find(e => e.code === '11205'), p = newer.entities.find(e => e.name === 'แม่ฮ่องสอน');
  for (const e of [u, p, newer.entities[0]]) { e.registered.total++; e.days[21].count++; e.age_groups[0].count++; }
  const second = ctx.apiImport(JSON.stringify(newer));
  assert.ok(second.ok, JSON.stringify(second.errors));
  state.githubFail = true;
  assert.strictEqual(ctx.apiPublish(second.batch_id).ok, false);
  assert.strictEqual(state.props.PUBLISHED_BATCH_ID, first);
  state.githubFail = false;
  assert.ok(ctx.apiPublish(second.batch_id).ok);
  assert.strictEqual(ctx.apiPublish(first).needForce, true);
  assert.ok(ctx.apiPublish(first, true).ok);
});
test('ตั้งเวลาไม่สร้าง trigger ซ้ำ และเตือนเมื่อข้อมูลเก่า', () => {
  const { ctx, state } = env();
  ctx.apiSchedule(0); ctx.apiSchedule(6);
  assert.strictEqual(state.triggers.length, 1);
  ctx.dailyCheck();
  assert.strictEqual(state.mails.length, 1);
});
test('เพิ่มหน่วยบริการตรวจรูปแบบรหัส', () => {
  const { ctx } = env();
  assert.throws(() => ctx.apiSaveFacility({ code: '12', district: 'ปาย' }), /5 หลัก/);
  ctx.apiSaveFacility({ code: '00001', name: '=x', type: 'รพ.สต.', district: 'ปาย' });
  assert.strictEqual(ctx.loadMaster_()[0].code, '00001');
});

test('ค่าวันที่ที่ Sheets แปลงเป็น Date อ่านกลับเป็นข้อความรูปแบบเดิม', () => {
  const { ctx } = env();
  assert.strictEqual(ctx.cellText_(new Date('2026-12-01T00:00:00+07:00')), '2026-12-01');
  assert.strictEqual(ctx.cellText_(new Date('2026-12-23T08:29:50+07:00')), '2026-12-23T08:29:50+07:00');
  assert.strictEqual(ctx.cellText_('B1'), 'B1');
});

test('เปิด/ปิดเว็บ: ต้องมีสิทธิ์ ตรวจค่า และเขียนไฟล์ของเว็บที่เลือก', () => {
  const { ctx, state } = env();
  Object.assign(state.props, { GITHUB_TOKEN: 't', GITHUB_REPO: 'a/b' });
  state.user = 'x@test.local';
  assert.throws(() => ctx.apiSiteStatus()); assert.throws(() => ctx.apiSetSite('province', false, ''));
  assert.strictEqual(state.github, null);
  state.user = 'owner@test.local';
  assert.throws(() => ctx.apiSetSite('other', false, ''), /ชื่อเว็บไซต์/);
  assert.throws(() => ctx.apiSetSite('province', 'false', ''), /true หรือ false/);
  const all = ctx.apiSetSite('maesariang', false, 'ก'.repeat(400));
  assert.match(state.githubUrl, /site-status-maesariang\.json$/);
  const file = JSON.parse(state.github);
  assert.strictEqual(file.open, false); assert.strictEqual(file.message.length, 300); assert.match(file.updated_at, /\+07:00$/);
  assert.strictEqual(all.province.open, true);
  ctx.apiSetSite('maesariang-v2', false, '');
  assert.match(state.githubUrl, /site-status-maesariang-v2\.json$/);
  assert.strictEqual(ctx.apiSiteStatus()['maesariang-v2'].open, false);
  assert.throws(() => ctx.apiSetSite('toString', false, ''), /ชื่อเว็บไซต์/);
  assert.strictEqual(ctx.apiSiteStatus().maesariang.open, false);
});
test('เปิด/ปิดเว็บ: GitHub ล้มเหลวหรือยังไม่ตั้งค่า สถานะไม่เปลี่ยน', () => {
  const { ctx, state } = env();
  assert.throws(() => ctx.apiSetSite('province', false, ''), /GitHub/);
  Object.assign(state.props, { GITHUB_TOKEN: 't', GITHUB_REPO: 'a/b' });
  state.githubFail = true;
  assert.throws(() => ctx.apiSetSite('province', false, ''), /ไม่สำเร็จ/);
  assert.strictEqual(ctx.apiSiteStatus().province.open, true);
  assert.strictEqual(state.props.SITE_STATUS, undefined);
});

test('บังคับล็อกอิน: ค่าเริ่มต้นปิด ต้องมีสิทธิ์ และไม่ทับสถานะเปิดปิด', () => {
  const { ctx, state } = env();
  Object.assign(state.props, { GITHUB_TOKEN: 't', GITHUB_REPO: 'a/b' });
  assert.strictEqual(Object.entries(ctx.apiSiteStatus()).every(([k, s]) => s.login_required === (k === 'statement')), true);
  state.user = 'x@test.local';
  assert.throws(() => ctx.apiSetLogin('province', true));
  state.user = 'owner@test.local';
  assert.throws(() => ctx.apiSetLogin('province', 'true'), /true หรือ false/);
  assert.throws(() => ctx.apiSetLogin('other', true), /ชื่อเว็บไซต์/);
  ctx.apiSetSite('province', false, 'ปรับปรุง');
  ctx.apiSetLogin('province', true);
  let file = JSON.parse(state.github);
  assert.deepStrictEqual([file.open, file.message, file.login_required], [false, 'ปรับปรุง', true]);
  ctx.apiSetSite('province', true, '');
  assert.strictEqual(JSON.parse(state.github).login_required, true);
  state.githubFail = true;
  assert.throws(() => ctx.apiSetLogin('province', false), /ไม่สำเร็จ/);
  assert.strictEqual(ctx.apiSiteStatus().province.login_required, true);
});

test('ปิดทีละแท็บ: ต้องมีสิทธิ์ รับเฉพาะรหัสแท็บที่รู้จัก และไม่ทับสถานะอื่น', () => {
  const { ctx, state } = env();
  Object.assign(state.props, { GITHUB_TOKEN: 't', GITHUB_REPO: 'a/b' });
  assert.strictEqual(Object.values(ctx.apiSiteStatus()).every(s => s.hidden_tabs.length === 0), true);
  state.user = 'x@test.local';
  assert.throws(() => ctx.apiSetTabs('province', ['trend'])); assert.throws(() => ctx.apiSiteTabs());
  state.user = 'owner@test.local';
  assert.throws(() => ctx.apiSetTabs('other', []), /ไม่ถูกต้อง/);
  assert.throws(() => ctx.apiSetTabs('province', 'trend'), /ไม่ถูกต้อง/);
  assert.throws(() => ctx.apiSetTabs('province', ['nope']), /ไม่รู้จัก/);
  ctx.apiSetLogin('maesariang-v2', true);
  ctx.apiSetTabs('maesariang-v2', ['result/age', 'trend', 'trend']);
  let file = JSON.parse(state.github);
  assert.deepStrictEqual([file.hidden_tabs, file.login_required, file.open], [['result/age', 'trend'], true, true]);
  ctx.apiSetSite('maesariang-v2', false, '');
  assert.deepStrictEqual(JSON.parse(state.github).hidden_tabs, ['result/age', 'trend']);
  ctx.apiSetTabs('maesariang-v2', []);
  assert.deepStrictEqual(JSON.parse(state.github).hidden_tabs, []);
});

test('เผยแพร่แล้วเก็บชุดเต็มใน PRIVATE_DATA และคัดลอกชุดปัจจุบันได้เฉพาะผู้ดูแล', () => {
  const { ctx, state, sheets } = env();
  Object.assign(state.props, { GITHUB_TOKEN: 't', GITHUB_REPO: 'a/b' });
  const read = () => sheets.PRIVATE_DATA.data.slice(1).filter(r => r[0] === 'summary').map(r => r[2]).join('');
  const r = ctx.apiImport(rawText);
  assert.ok(ctx.apiPublish(r.batch_id, false).ok);
  assert.strictEqual(read(), state.github);
  ctx.UrlFetchApp.fetch = () => ({ getResponseCode: () => 200, getContentText: () => '{"batch_id":"B9","x":"' + 'ก'.repeat(100000) + '"}' });
  state.user = 'x@test.local';
  assert.throws(() => ctx.apiSyncPrivate());
  state.user = 'owner@test.local';
  assert.strictEqual(ctx.apiSyncPrivate().batch_id, 'B9');
  assert.ok(sheets.PRIVATE_DATA.data.length === 4 && read().length > 100000);
});

test('สามสถานะรายแท็บ: สาธารณะ / ต้อง log in / ปิด แท็บหนึ่งอยู่ได้ลิสต์เดียว', () => {
  const { ctx, state } = env();
  Object.assign(state.props, { GITHUB_TOKEN: 't', GITHUB_REPO: 'a/b' });
  assert.deepStrictEqual([...ctx.apiSiteStatus()['maesariang-v2'].login_tabs], []);
  assert.deepStrictEqual([...ctx.apiSiteStatus().province.login_tabs], []);
  assert.strictEqual(ctx.apiSiteStatus().maesariang.login_tabs, undefined);
  const read = () => { const f = JSON.parse(state.github); return [f.hidden_tabs, f.login_tabs]; };
  ctx.apiSetTabs('maesariang-v2', ['trend'], ['trend', 'result/age']);
  assert.deepStrictEqual(read(), [['trend'], ['result/age']]);
  ctx.apiSetTabs('maesariang-v2', []); // หน้าเดิมไม่ส่ง login = คงค่าเดิม
  assert.deepStrictEqual(read(), [[], ['result/age']]);
  ctx.apiSetTabs('maesariang-v2', [], []);
  assert.deepStrictEqual(read(), [[], []]);
  assert.throws(() => ctx.apiSetTabs('maesariang-v2', [], 'trend'), /ไม่ถูกต้อง/);
  assert.throws(() => ctx.apiSetTabs('maesariang-v2', [], ['nope']), /ไม่รู้จัก/);
  assert.throws(() => ctx.apiSetTabs('maesariang', [], ['trend']), /ยังไม่รองรับ/);
});
