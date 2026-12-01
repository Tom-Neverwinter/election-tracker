// Election-night results from NBC News (AP data). Run: node results.js && git commit -am results && git push
// NBC's results API has no CORS headers, so the page can't fetch it directly; this writes results-data.js for the page instead.
// ponytail: one full pass per run (~2.7 MB per state); rerun by hand as often as you like.
const fs = require('fs'), path = require('path');
const DAY = process.env.DAY || '2026-11-03'; // DAY=2026-03-17 replays the primaries, for testing
const STATES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'];
const slug = s => s.toLowerCase().replace(/ /g, '-');

function collect(o, out, seen = new Set()) { // every race object anywhere in the payload, deduped by id
  if (!o || typeof o !== 'object') return out;
  if (o.race_id && Array.isArray(o.candidates) && !seen.has(o.race_id)) { seen.add(o.race_id); out.push(o); }
  for (const v of Object.values(o)) collect(v, out, seen);
  return out;
}

function race(r, state) {
  const cands = r.candidates.map(c => ({ name: c.candidate_name || [c.given_name, c.family_name].filter(Boolean).join(' '), party: c.major_party || '', abbr: c.abbreviation, votes: +c.vote || 0, pct: +c.percent || 0 }))
    .sort((a, b) => b.votes - a.votes);
  const called = !!(r.call_at && r.call_lead);
  const win = called ? cands.find(c => c.abbr === r.call_lead || c.name.endsWith(' ' + r.call_lead)) : null;
  cands.forEach(c => delete c.abbr);
  return { id: r.race_id, state, office: r.office_code, district: r.jtype === 'SW' ? null : r.jcode ?? null, name: r.office_name || r.race_name,
    pctIn: r.estimate_vote_percent ?? r.percent_in ?? null, votes: +r.total_vote || 0, called, winner: win?.name ?? null, winnerParty: win?.party ?? null, cands: cands.slice(0, 4) };
}

// General-election pages use a different shape: stateRaceResults.{discreteOffices (S, G), house, ballotProps}.
const PARTY = { dem: 'Democratic', gop: 'Republican' };
function general(r, state, office) {
  const cands = r.candidates.map(c => ({ name: c.name, party: PARTY[c.party] ?? c.party ?? '', votes: +c.votes || 0, pct: +c.percentVote || 0, won: !!c.isWinner }))
    .sort((a, b) => b.votes - a.votes);
  const win = cands.find(c => c.won);
  cands.forEach(c => delete c.won);
  const row = { id: r.raceId ?? `${state}~${office}~${r.district ?? r.name}`, state, office, district: office === 'H' ? r.district ?? 0 : null, name: (office === 'O' && r.raceName) || r.officeName || r.headlineText || r.name, // raceName says which city for mayors
    pctIn: r.percentIn ?? null, votes: +r.votes || 0, called: !!win, winner: win?.name ?? null, winnerParty: win?.party ?? null, cands: cands.slice(0, 4) };
  Object.defineProperties(row, { // county rows go to county-results-data.js, not results-data.js
    units: { value: units(r.mapData, cands) }, allCands: { value: cands.map(c => [c.name, c.party]) } });
  return row;
}
// NBC's mapData: one entry per county (FIPS key), New England town (lowercase name) or Alaska House district (number).
// Each unit becomes [name, % in, total votes, votes for each statewide candidate in `cands` order].
function units(map, cands) {
  const all = Object.keys(map ?? {}), keys = all.filter(k => !(/^\d{6,}$/.test(k) && all.includes(k.slice(0, 5)))); // Illinois: Chicago + Cook Suburbs repeat Cook County (17031)
  if (!keys.length) return null;
  return Object.fromEntries(keys.map(k => { const u = map[k], v = new Map((u.candidates ?? []).map(c => [c.name, +c.votes || 0]));
    return [k, [u.raceName ?? k, u.percentIn ?? null, +u.totalVote || 0, ...cands.map(c => v.get(c.name) ?? 0)]]; }));
}
// Alaska: NBC adds a "... RCV" copy of a race (same raceId) for the ranked-choice count. Keep one row per id:
// the RCV row once it has votes, else the first-round row.
const rcv = r => /\bRCV\b/.test(r.name);
const dedupe = rows => Object.values(rows.reduce((m, r) => { const o = m[r.id]; if (!o || (rcv(r) ? r.votes > 0 : !(rcv(o) && o.votes > 0))) m[r.id] = r; return m; }, {}));
const fromGeneral = (s, name) => !s ? [] : [
  ...dedupe((s.discreteOffices ?? []).map(r => general(r, name, r.officeCode))),
  ...((h => h.map(r => ({ ...r, ...(h.length === 1 && { district: 0 }) })))(dedupe((s.house ?? []).map(r => general(r, name, 'H'))))), // lone seat = at-large
  ...(s.ballotProps ?? []).map(r => general(r, name, r.officeCode || 'I')),
  ...(s.otherRaces ?? []).map(r => general(r, name, 'O')), // attorney general, secretary of state, lt. governor, mayors...
];

async function state(name) {
  const url = `https://www.nbcnews.com/firecracker/api/v2/state-results/2026-elections/${slug(name)}-results`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (ElectionTracker personal project)' } });
  if (!res.ok) throw new Error(`${res.status} ${name}`);
  const j = await res.json();
  const old = collect(j, []).filter(r => String(r.election_date) === DAY).map(r => race(r, name));
  const out = old.length ? old : fromGeneral(j.stateRaceResults, name);
  if (!out.length && name !== 'District of Columbia') throw new Error(`no races: ${name}`); // NBC sometimes serves a partial page under load; every state has a House race
  return out;
}

async function main() {
  const races = [];
  let failed = STATES;
  for (let attempt = 0; attempt < 3 && failed.length; attempt++) { // retry failed states up to twice
    const todo = failed; failed = [];
    for (let i = 0; i < todo.length; i += 6) // 6 states at a time
      for (const [k, p] of (await Promise.allSettled(todo.slice(i, i + 6).map(state))).entries())
        p.status === 'fulfilled' ? races.push(...p.value) : failed.push(todo[i + k]);
  }
  if (failed.length) { // keep the last good numbers for states that still failed
    try { const prev = JSON.parse(fs.readFileSync(path.join(__dirname, 'results-data.js'), 'utf8').trim().replace(/;$/, '').slice('window.RESULTS = '.length));
      races.push(...(prev?.races ?? []).filter(r => failed.includes(r.state))); } catch {}
  }
  const out = { updated: new Date().toISOString(), day: DAY, races, failed };
  fs.writeFileSync(path.join(__dirname, 'results-data.js'), 'window.RESULTS = ' + JSON.stringify(out) + ';\n');
  // County results: c = every candidate's [name, party] in statewide order, u = units (see units()). Failed states keep last run's rows.
  const cfile = path.join(__dirname, 'county-results-data.js'), cr = {};
  if (failed.length) try { const prev = JSON.parse(fs.readFileSync(cfile, 'utf8').trim().replace(/;$/, '').slice('window.COUNTY_RESULTS = '.length));
    for (const [id, x] of Object.entries(prev.races)) if (failed.includes(x.state)) cr[id] = x; } catch {}
  for (const r of races) if (r.units) cr[r.id] = { state: r.state, c: r.allCands, u: r.units };
  fs.writeFileSync(cfile, 'window.COUNTY_RESULTS = ' + JSON.stringify({ updated: out.updated, races: cr }) + ';\n');
  const n = o => races.filter(r => r.office === o), c = o => n(o).filter(r => r.called).length;
  console.log(`${races.length} races (${c('S')}/${n('S').length} Senate, ${c('G')}/${n('G').length} Governor, ${c('H')}/${n('H').length} House called)${failed.length ? '; failed: ' + failed.join(', ') : ''}`);
}

if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
module.exports = { collect, race };
