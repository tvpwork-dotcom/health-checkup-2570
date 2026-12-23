// สร้าง docs/data/public-summary.json จากไฟล์ raw: node tools/build-data.js data/health-checkup-raw-YYYYMMDD.json
const fs = require('fs'), path = require('path');
const C = require('../shared/core.js');
const root = path.join(__dirname, '..');
const raw = JSON.parse(fs.readFileSync(process.argv[2] || path.join(root, 'data/health-checkup-raw-20261223.json'), 'utf8'));
const master = JSON.parse(fs.readFileSync(path.join(root, 'data/master-facility.json'), 'utf8'));
const { dataset, errors } = C.normalize(raw, master, 'B' + raw.end.replace(/-/g, '') + '-initial');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const v = C.validate(dataset);
if (!v.ok) { console.error(v.errors.join('\n')); process.exit(1); }
dataset.published_at = null;
fs.mkdirSync(path.join(root, 'docs/data'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/data/public-summary.json'), JSON.stringify(dataset));
console.log('ok', dataset.units.length, 'units; warnings', v.warnings.length);
v.checks.forEach(c => console.log(c.status, c.name, c.expected, c.got));
