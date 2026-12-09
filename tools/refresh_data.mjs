// Refreshes the website's data/ files from Statistics Canada, the Bank of Canada and the
// Office of the Superintendent of Bankruptcy. Runs in GitHub Actions (see
// .github/workflows/data-refresh.yml) and reuses the browser updater in tools/statcan_updater.js,
// so both paths build the files the same way.
//
// A file is only replaced when its header is unchanged, it has at least as many rows as the
// current copy, and its content differs. A source that fails is skipped and its files are kept.
// Usage: node tools/refresh_data.mjs [dataDir]   (needs @xmldom/xmldom installed)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {DOMParser} from '@xmldom/xmldom';

// Browser node lists can be spread ([...list]); xmldom's can't until they get an iterator.
for (let p = Object.getPrototypeOf(new DOMParser().parseFromString('<a/>', 'application/xml').getElementsByTagName('a')); p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
  if (!p[Symbol.iterator]) p[Symbol.iterator] = function* () { for (let i = 0; i < this.length; i++) yield this[i]; };
}

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(process.argv[2] || path.join(here, '..', 'data'));
const src = fs.readFileSync(path.join(here, 'statcan_updater.js'), 'utf8');

// The updater was written for a browser tab, where relative URLs resolve against the page's site.
function runIn(origin, expr) {
  const fetchAt = (url, opts) => {
    const u = new URL(url, origin);
    return globalThis.fetch(u, {...opts, headers: {'User-Agent': 'northbound-economics data refresh (GitHub Actions)', ...(opts && opts.headers)}})
      .then((r) => { if (!r.ok && r.status >= 500) throw new Error(`${u.host} HTTP ${r.status}`); return r; });
  };
  const ctx = vm.createContext({
    fetch: fetchAt, DOMParser, TextEncoder, TextDecoder, Response, Blob, DecompressionStream, Uint8Array, DataView,
    crypto: globalThis.crypto, btoa, console, setTimeout,
  });
  vm.runInContext(src, ctx, {filename: 'statcan_updater.js'});
  return vm.runInContext(expr, ctx);
}

const SOURCES = [
  {name: 'Statistics Canada', origin: 'https://www150.statcan.gc.ca/', expr: 'buildTracker()',
    files: (t) => ({'canada_national_monthly.csv': t.nat, 'canada_provinces_monthly.csv': t.prov, 'canada_provinces_snapshot.csv': t.snap,
      'markets_trade.csv': t.fin, 'alberta.csv': t.ab, 'household_debt.csv': t.hh, 'rents.csv': t.rents, 'provincial_detail.csv': t.pdet})},
  {name: 'Bank of Canada', origin: 'https://www.bankofcanada.ca/', expr: 'buildRates()', files: (t) => ({'rates.csv': t.rates})},
  {name: 'Superintendent of Bankruptcy', origin: 'https://ised-isde.canada.ca/', expr: 'buildInsolvency()', files: (t) => ({'insolvency.csv': t.ins})},
];
const MIN_ROWS = {'canada_national_monthly.csv': 90};

const rowsOf = (text) => text.split('\n').filter((l) => l.trim() !== '');
const lastKey = (text) => { const r = rowsOf(text); return r.length > 1 ? r[r.length - 1].split(',')[0] : ''; };

function check(name, text) {
  if (typeof text !== 'string' || !text.trim()) return 'empty result';
  const file = path.join(dataDir, name);
  if (!fs.existsSync(file)) return 'no existing file to compare with';
  const old = fs.readFileSync(file, 'utf8');
  const [oh, ...orows] = rowsOf(old); const [nh, ...nrows] = rowsOf(text);
  if (nh !== oh) return 'header differs from the current file';
  if (nrows.length < orows.length) return `fewer rows than the current file (${nrows.length} < ${orows.length})`;
  if (nrows.length < (MIN_ROWS[name] || 1)) return `only ${nrows.length} rows`;
  if (/NaN|undefined|null|Infinity/.test(text)) return 'contains NaN/undefined/null';
  return text === old ? 'unchanged' : null;
}

const summary = [];
const changed = [];
let failedSources = 0;
for (const s of SOURCES) {
  let out;
  try {
    out = await runIn(s.origin, s.expr);
  } catch (e) {
    failedSources++;
    summary.push(`- ${s.name}: FAILED (${(e && e.message) || e}); files kept`);
    console.log(`::warning::${s.name} failed: ${(e && e.message) || e}`);
    continue;
  }
  if (out.errors && out.errors.length) {
    summary.push(`- ${s.name}: ${out.errors.length} series not returned (e.g. ${out.errors[0].slice(0, 120)})`);
    console.log(`::warning::${s.name}: ${out.errors.length} series errors`);
  }
  for (const [name, text] of Object.entries(s.files(out))) {
    const why = check(name, text);
    if (why === 'unchanged') continue;
    if (why) {
      summary.push(`- ${name}: not updated — ${why}`);
      console.log(`::warning::${name} not updated: ${why}`);
      continue;
    }
    const before = lastKey(fs.readFileSync(path.join(dataDir, name), 'utf8'));
    fs.writeFileSync(path.join(dataDir, name), text);
    changed.push(name);
    summary.push(`- ${name}: updated (latest ${before} → ${lastKey(text)})`);
  }
}

if (changed.length) {
  fs.writeFileSync(path.join(dataDir, 'manifest.json'), JSON.stringify({updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z')}));
}
const report = `### Data refresh\n${changed.length ? `${changed.length} file(s) updated.` : 'No new data.'}\n${summary.join('\n')}\n`;
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed.length ? 'true' : 'false'}\n`);
// Fail the run (so GitHub emails the owner) only when every source failed.
if (failedSources === SOURCES.length) process.exit(1);
