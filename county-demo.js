// Who lives in each county: population, citizens 18+, race/ethnicity, median age, college degrees and median household income,
// from the Census Bureau's American Community Survey 2020–2024 (5-year). Keyed the way NBC keys its county results
// (county-results-data.js): county FIPS, New England town, Alaska state House district. Run after results.js, once a year: node county-demo.js
// Uses the keyless table-based summary files (same source as eligible.js); streams them, since some are 100+ MB.
const fs = require('fs'), path = require('path'), readline = require('readline'), { Readable } = require('stream');
const SF = 'https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/';
const UA = { headers: { 'User-Agent': 'ElectionTracker/1.0 (personal project)' } };
const TOWNS = { '09': 'Connecticut', '23': 'Maine', '25': 'Massachusetts', '33': 'New Hampshire', '44': 'Rhode Island', '50': 'Vermont' };
const want = id => /^0500000US\d{5}$/.test(id) || /^0600000US(09|23|25|33|44|50)\d{8}$/.test(id) || /^620L900US02\d{3}$/.test(id); // counties, NE towns, AK House districts

async function* lines(url) {
  const res = await fetch(url, UA); if (!res.ok) throw new Error(`${res.status} ${url}`);
  yield* readline.createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity });
}
async function table(id) { // {GEO_ID: {column: number}} for the wanted geographies
  const out = {}; let h;
  for await (const l of lines(`${SF}data/5YRData/acsdt5y2024-${id}.dat`)) {
    const c = l.split('|'); if (!h) { h = c; continue; }
    if (want(c[0])) out[c[0]] = Object.fromEntries(h.map((k, i) => [k, +c[i]]));
  }
  if (Object.keys(out).length < 3000) throw new Error(`${id}: only ${Object.keys(out).length} places`);
  return out;
}

const STRIP = /\s+(town|city|plantation|township|gore|grant|location|purchase|unorganized territory|ut)$/i;
const norm = s => s.split(',')[0].replace(STRIP, '').replace(STRIP, '').toLowerCase().replace(/[^a-z0-9]/g, ''); // 'Agawam Town city' and NBC's 'Agawam Town' → 'agawamtown'

async function main() {
  global.window = {}; require('./county-results-data.js');
  const nbc = {}; // state → {NBC key: NBC name}
  for (const x of Object.values(window.COUNTY_RESULTS.races)) for (const [k, u] of Object.entries(x.u)) (nbc[x.state] ??= {})[k] = u[0];
  const names = {}; let h;
  for await (const l of lines(SF + 'documentation/Geos20245YR.txt')) {
    const c = l.split('|'); if (!h) { h = Object.fromEntries(c.map((k, i) => [k, i])); continue; }
    if (want(c[h.GEO_ID])) names[c[h.GEO_ID]] = c[h.NAME];
  }
  const [race, age, edu, inc, cit] = [await table('b03002'), await table('b01002'), await table('b15003'), await table('b19013'), await table('b05003')];
  const share = (n, d) => d > 0 ? Math.round(n / d * 1000) / 10 : null, val = v => v >= 0 ? v : null; // Census uses negative codes for "not available"
  const out = {}, unmatched = {}, full = s => s.split(',')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
  const townKey = {}, used = new Set(); // Census town id → NBC key: exact names first, so 'Lincoln plantation' and 'Lincoln town' (Maine) can't trade places
  const towns = Object.keys(race).filter(id => id.startsWith('0600000US') && race[id].B03002_E001 > 0); // empty pieces (a reservation's other county) can't be matched
  for (const pass of [full, norm]) for (const id of towns) {
    const stName = TOWNS[id.slice(9, 11)], p = pass(names[id] ?? ''); if (townKey[id]) continue;
    if (towns.filter(o => !townKey[o] && o.slice(9, 11) === id.slice(9, 11) && pass(names[o] ?? '') === p).length > 1) continue; // Vermont's 'Barre' could be Barre city or Barre town: no guessing
    const k = Object.keys(nbc[stName] ?? {}).find(k => !used.has(stName + k) && pass(nbc[stName][k]) === p);
    if (k) { townKey[id] = k; used.add(stName + k); }
  }
  for (const id of Object.keys(race)) {
    const r = race[id], e = edu[id], st = id.slice(9, 11), pop = r.B03002_E001;
    const row = [pop, cit[id] ? cit[id].B05003_E009 + cit[id].B05003_E011 + cit[id].B05003_E020 + cit[id].B05003_E022 : null,
      share(r.B03002_E003, pop), share(r.B03002_E004, pop), share(r.B03002_E012, pop), share(r.B03002_E006, pop),
      val(age[id]?.B01002_E001), e ? share(e.B15003_E022 + e.B15003_E023 + e.B15003_E024 + e.B15003_E025, e.B15003_E001) : null, val(inc[id]?.B19013_E001)];
    let stName, key;
    if (id.startsWith('0500000US')) { stName = null; key = id.slice(9); } // counties: matched to a state below by FIPS prefix
    else if (id.startsWith('620L')) { stName = 'Alaska'; key = String(+id.slice(11)); }
    else { if (!pop) continue; stName = TOWNS[st]; key = townKey[id]; // towns: by name
      if (!key) { (unmatched[stName] ??= []).push(names[id]); continue; } }
    if (!stName) { const any = Object.entries(nbc).find(([, ks]) => key in ks); if (!any) { (out._fips ??= {})[key] = row; continue; } stName = any[0]; }
    (out[stName] ??= {})[key] = row;
  }
  // FIPS states with no 2026 statewide race still get their counties, under the state name, for later cycles
  const FIPS_ST = { '11': 'District of Columbia', '18': 'Indiana', '29': 'Missouri', '38': 'North Dakota', '49': 'Utah', '53': 'Washington' };
  for (const [k, row] of Object.entries(out._fips ?? {})) if (FIPS_ST[k.slice(0, 2)]) (out[FIPS_ST[k.slice(0, 2)]] ??= {})[k] = row;
  delete out._fips;
  const missing = Object.entries(nbc).flatMap(([st, ks]) => Object.keys(ks).filter(k => !out[st]?.[k] && k !== '99').map(k => `${st}: ${ks[k]}`)); // 99 = Alaska overseas ballots
  fs.writeFileSync(path.join(__dirname, 'county-demo-data.js'), `// Built by county-demo.js on ${new Date().toISOString()} from ACS 2020–2024 5-year tables B03002, B01002, B15003, B19013, B05003.\n`
    + `// Each row: ${JSON.stringify(['pop', 'cvap', 'white', 'black', 'hispanic', 'asian', 'medianAge', 'bachelors', 'medianIncome'])}; race shares are % of all residents (white, black, asian = not Hispanic), bachelors = % of adults 25+.\n`
    + `window.COUNTY_DEMO = ${JSON.stringify(out)};\n`);
  console.log(`${Object.values(out).reduce((n, o) => n + Object.keys(o).length, 0)} places in ${Object.keys(out).length} states. NBC units with no Census match: ${missing.length}${missing.length ? ' (' + missing.join('; ') + ')' : ''}`);
  for (const [st, ns] of Object.entries(unmatched)) console.log(`Census ${st} places not in NBC's list (${ns.length}): ${ns.slice(0, 15).join('; ')}${ns.length > 15 ? '…' : ''}`);
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
