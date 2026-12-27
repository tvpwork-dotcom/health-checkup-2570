/**
 * ค่าลับเก็บใน Script Properties เท่านั้น:
 *   SPREADSHEET_ID, ADMIN_EMAILS, GITHUB_TOKEN, GITHUB_REPO (owner/repo), GITHUB_BRANCH, GITHUB_PATH
 */
var APP_NAME = 'Dashboard Monitor HEALTH CHECKUP 2570 จังหวัดแม่ฮ่องสอน';
var MAX_IMPORT_CHARS = 5000000;
var HEADERS = {
  CONFIG: ['key', 'value', 'คำอธิบาย'],
  MASTER_REGION: ['region_code', 'region_name'],
  MASTER_PROVINCE: ['province_code', 'province_name', 'region_code'],
  MASTER_DISTRICT: ['district_name', 'province_name'],
  MASTER_FACILITY: ['hcode', 'facility_name', 'facility_type', 'district_name', 'note', 'updated_at'],
  RAW_STAGING: ['batch_id', 'chunk_no', 'chunk_total', 'text'],
  SNAPSHOT: ['batch_id', 'chunk_no', 'chunk_total', 'json'],
  BATCH: ['batch_id', 'created_at', 'created_by', 'status', 'hash', 'data_start', 'data_end', 'fetched_at', 'published_at', 'published_by', 'record_count'],
  FACT_REGISTRATION_DAILY: ['record_id', 'registration_date', 'organization_level', 'hcode', 'organization_name', 'gross_registration', 'cancellation', 'net_registration', 'data_status', 'snapshot_id'],
  FACT_REGISTRATION_SNAPSHOT: ['record_id', 'organization_level', 'hcode', 'organization_name', 'district_name', 'gross_registration', 'cancellation', 'net_registration', 'data_status', 'snapshot_id'],
  FACT_AGE_GROUP: ['record_id', 'hcode', 'organization_name', 'age_group', 'registration', 'cancellation', 'snapshot_id'],
  FACT_GENDER: ['record_id', 'hcode', 'organization_name', 'gender', 'registration', 'cancellation', 'snapshot_id'],
  SUMMARY_PROVINCE: ['province_name', 'gross_registration', 'cancellation', 'net_registration', 'snapshot_id'],
  PRIVATE_DATA: ['name', 'seq', 'text'],
  SUMMARY_DISTRICT: ['district_name', 'facilities', 'facilities_in_source', 'gross_registration', 'cancellation', 'net_registration', 'snapshot_id'],
  DATA_VALIDATION: ['batch_id', 'check_name', 'expected', 'got', 'difference', 'result'],
  DATA_DICTIONARY: ['field', 'meaning'],
  UPDATE_LOG: ['timestamp', 'batch_id', 'user', 'action', 'status', 'message']
};
function props_() { return PropertiesService.getScriptProperties(); }
function prop_(k) { return props_().getProperty(k); }
function nowIso_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', "yyyy-MM-dd'T'HH:mm:ss") + '+07:00'; }
function ss_() {
  var id = prop_('SPREADSHEET_ID');
  if (!id) throw new Error('ยังไม่ได้ติดตั้ง ให้รัน setupSystem() ในตัวแก้ไขสคริปต์ก่อน');
  return SpreadsheetApp.openById(id);
}
function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('ไม่พบชีต ' + name + ' ให้รัน setupSystem() อีกครั้ง');
  return sh;
}
function config_() {
  var out = {}, v = sheet_('CONFIG').getDataRange().getValues();
  for (var i = 1; i < v.length; i++) out[String(v[i][0])] = String(v[i][1]);
  return out;
}
