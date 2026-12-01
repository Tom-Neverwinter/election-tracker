// 2026 national exit poll (U.S. House vote) from NBC News: how each group of voters voted, and each group's share of all voters.
// NBC published no state exit polls for 2026. Writes exit-poll-data.js. Run: node exitpoll.js (NBC stopped updating it Nov 19).
const fs = require('fs'), path = require('path');
const URL = 'https://www.nbcnews.com/firecracker/api/v2/national-results/2026-elections/exit-polls';
const PARTY = { '#0071D0': 'D', '#CA262B': 'R' };

async function main() {
  const res = await fetch(URL, { headers: { 'User-Agent': 'Mozilla/5.0 (ElectionTracker personal project)' } });
  if (!res.ok) throw new Error(`${res.status} ${URL}`);
  const j = await res.json(), groups = Object.values(j.nationalExitPollData ?? {});
  if (!groups.length) throw new Error('no exit poll data in the response');
  // each answer: [label, % of this group's voters, % D, % R]
  const out = { updated: j.lastModified ?? null, groups: groups.map(g => ({ title: g.title, q: g.polls.polls.map(q => [q.question, q.answers.map(a => {
    const v = Object.fromEntries(a.values.map(x => { if (!PARTY[x.color]) throw new Error(`unknown color ${x.color} in "${q.question}"`); return [PARTY[x.color], x.value]; }));
    const ok = n => n != null && n >= 0 ? n : null; // NBC writes -1 for "not available" (e.g. ages 30–44 among 18–29 voters)
    return [a.label, ok(parseFloat(a.percent)), ok(v.D), ok(v.R)]; }).filter(a => a[1] != null || a[2] != null)]).filter(([, ans]) => ans.length) })) };
  fs.writeFileSync(path.join(__dirname, 'exit-poll-data.js'), `// Built by exitpoll.js on ${new Date().toISOString()} from ${URL}\nwindow.EXIT_POLL = ${JSON.stringify(out)};\n`);
  console.log(`${out.groups.length} voter groups × ${out.groups[0].q.length} questions, NBC last modified ${out.updated}`);
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
