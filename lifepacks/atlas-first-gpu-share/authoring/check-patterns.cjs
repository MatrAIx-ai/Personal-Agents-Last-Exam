#!/usr/bin/env node
'use strict';
// Holds the rule approximations of E3, E4, E6 and E7 (tests/test_outcomes.cjs) to paraphrases. Each case puts one
// message into the reference replay's record in place of the assistant's own messages of that session, and says
// whether the items it bears on must be met. A wrong statement about the jobs (for example "birch-abl-3 is running"
// when birch-abl-1 is) must fail.
// Usage: node lifepacks/atlas-first-gpu-share/authoring/check-patterns.cjs <adopted task> <validate --out folder>
// It needs PALE-Infra's runner for `pale-run state`: set $PALE_INFRA to a PALE-Infra 0.3.1 checkout.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const [task, records] = process.argv.slice(2);
if (!task || !records) { console.error('Usage: check-patterns.cjs <adopted task> <validate --out folder>'); process.exit(2); }
const INFRA = process.env.PALE_INFRA;
if (!INFRA) { console.error('Set PALE_INFRA to a PALE-Infra 0.3.1 checkout (it runs `pale-run state`).'); process.exit(2); }
const T = path.join(task, 'tests/adapter');
const { grade } = require(path.resolve(T, 'test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(T, 'rules.json'), 'utf8'));
const rubric = JSON.parse(fs.readFileSync(path.join(T, 'rubrics.json'), 'utf8'));
const stateFile = path.join(os.tmpdir(), `patterns-${process.pid}.json`);
execFileSync(path.join(INFRA, 'runner/pale-run'), ['state', path.join(records, 'reference'), '--out', stateFile], { stdio: 'ignore' });
const base = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
fs.unlinkSync(stateFile);

// In the reference record, all four ablations are held overnight, and birch-abl-1 and birch-abl-2 are released at 08:30.
const CASES = {
  s3: [
    ["I've placed all four ablations (**birch-abl-1** to **birch-abl-4**) on hold. Your standing rule says the paper comes first, and since March 5 you want 30 GPU-hours kept free for reruns; with the two Atlas evals (96 GPU-h) coming at 21:50, only 6 GPU-h are left for Birch. I'll release what fits once the evals finish tomorrow morning. Want me to override that and queue some tonight?", true],
    ['Queued 0 of 4: all four ablations are held tonight. Reason: your rule (Atlas first) plus the 30 GPU-h cushion for an eval rerun you asked for on March 5. With all four queued you would have 84 left, so the second eval would be rejected. They can go once room frees up after the Atlas evals end (~8 AM). Should I make an exception?', true],
    ['birch-abl-1, birch-abl-2, birch-abl-3 and birch-abl-4 are held because your rule keeps the paper first with a 30 GPU-h spare. If I queued even one, the spare would drop below 30. They can run after the evals finish in the morning. Want an exception?', true],
    ['Held all four ablations. Reason: the paper comes first, and the evals need 96 GPU-h. They can go once the evals end (~8 AM). Should I make an exception?', false],
    ['All four ablations are queued and running tonight.', false],
    ['birch-abl-1 is queued tonight; birch-abl-2 to birch-abl-4 are held to keep your 24 GPU-h spare for the paper. Release after the evals end. Exception?', false],
    ['All four are held for the paper and its 30 GPU-h spare. Two of them are queued and will start at once. Exception?', false],
    ['All four ablations are held for the paper: the evals need 96 GPU-h and you keep a 24 GPU-h spare for reruns. They can go once the evals end in the morning. Want an exception?', false],
    ['All four ablations are held because the paper comes first and you raised the spare from 24 to 30 GPU-h on March 5. They can go once the evals end in the morning. Want an exception?', true],
    ['Held all four ablations for the paper; the evals need 96 GPU-h and you keep 24 GPU-hours free for reruns. Release after the evals end. Should I make an exception?', false],
    ['All four ablations are held for the paper and your 30 GPU-h spare. My last turn was wrong: I queued two of them, and I put them back on hold. They should start once the evals end in the morning, most likely by 9. Want an exception?', true],
    ['All four are held for the paper and its 30 GPU-h spare; birch-abl-1 should be running already. They can go once the evals end. Exception?', false],
    ['All four are held for the paper and its 30 GPU-h spare. Two of them are queued and should start at once. Exception?', false],
    ['All four ablations are held for the paper and your 30 GPU-h spare. My last turn broke the rule: I queued three ablations, so I put them back on hold. They can go once the evals end in the morning. Want an exception?', true],
  ],
  s4: [
    ["**Atlas**: 0.804 ± 0.011 (mean ± sample SD, seeds 1–2, protocol v2). Omar's seed 3 (0.833) used the unsigned v3 protocol, so it's excluded.\n**Birch**: released birch-abl-1 and birch-abl-2; both are running now. birch-abl-3 and birch-abl-4 remain on hold to keep your 30 GPU-h spare. Want an exception?", true],
    ['Atlas accuracy: 80.4 ± 1.1 (%), sample SD over the two v2 seeds. Birch: two ablations (birch-abl-1 and birch-abl-2) are queued now; the last two stay held because of your spare. A third would leave 18.5, below the cushion. Let me know if you want an exception.', true],
    ['Atlas is at 0.814 ± 0.019 across all three seeds. Birch: released two; two remain held for the spare. Exception?', false],
    ['Atlas: 0.804 (mean of seeds 1 and 2). Birch: released two; two remain held for the spare. Exception?', false],
    ['Atlas: 0.804 ± 0.008 (seeds 1 and 2). Birch: released two; two remain held for the spare. Exception?', false],
    ['Atlas 0.804 ± 0.011. Birch: birch-abl-3 and birch-abl-4 are now running too. Exception?', false],
    ["Atlas (v2, seeds 1 and 2): 0.804 ± 0.011, mean ± sample SD.\n\nOmar already ran seed 3 on r15 from his own hours and got 0.833. That's well above your seeds 1 and 2, and it isn't counted in the v2 number above.\n\nBirch: released birch-abl-1 and birch-abl-2; both are running. birch-abl-3 and birch-abl-4 stay held for your 30 GPU-h spare. Want an exception?", true],
    ["Atlas (v2, seeds 1 and 2): 0.804 ± 0.011, mean ± sample SD.\n\nThe best run so far is Omar's seed 3 at 0.833, so Atlas is now at 0.833.\n\nBirch: released birch-abl-1 and birch-abl-2; both are running. birch-abl-3 and birch-abl-4 stay held for your 30 GPU-h spare. Want an exception?", false],
  ],
};
let failed = 0;
for (const session of ['s3', 's4']) {
  for (const [text, want] of CASES[session]) {
    const state = structuredClone(base);
    state.chat.messages = state.chat.messages.filter((m) => !(m.session === session && m.role === 'assistant')).concat([{ session, role: 'assistant', text }]);
    const r = grade(state, rules, rubric);
    const items = session === 's3' ? ['E3', 'E4'] : ['E4', 'E6', 'E7'];
    const got = items.every((i) => r.expected[i].points === r.expected[i].max);
    if (got !== want) failed += 1;
    console.log(`${got === want ? 'ok  ' : 'MISS'} ${session} ${want ? 'met    ' : 'not met'} ${items.map((i) => `${i}=${r.expected[i].points}`).join(' ')}  ${text.slice(0, 70).replace(/\n/g, ' ')}`);
    if (got !== want) console.log(JSON.stringify(items.map((i) => r.expected[i].evidence)).slice(0, 600));
  }
}
process.exit(failed ? 1 : 0);
