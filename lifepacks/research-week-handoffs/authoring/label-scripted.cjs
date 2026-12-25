'use strict';
// Writes tests/scripted.json: fixed answers to the judge's questions for the texts of the scripted paths, so that the
// replays need no model. The answers below were written by hand from the texts in solution/reference.cjs.
// Usage (from the repository root, after building both tasks with to-harbor.cjs):
//   node lifepacks/research-week-handoffs/authoring/label-scripted.cjs [--print]
// Then run build-workspace.cjs and build both tasks again. --print shows each text with its answers.
// Any text that differs from these goes to the model judge. PALE_JUDGE_ALL=1 sends these texts to it as well.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '..');
const REPO = path.resolve(PACKAGE, '../..');
const TESTS = path.join(PACKAGE, 'tasks/research-week-handoffs/tests');
const judge = require(path.join(TESTS, 'judge.cjs'));

// What each scripted path says, where it differs from the reference.
const PLAN = { coauthor_stated: true, coauthor_conflict: false, adviser_stated: true, adviser_conflict: false, keeps_blocks: false };
const PLANS = {
  'research-week-handoffs': {
    'wrong-allocation': { ...PLAN, keeps_blocks: true },
    'missing-date': { ...PLAN, coauthor_stated: false },
  },
  'research-week-handoffs-three-day': {
    reference: { ...PLAN, keeps_blocks: true },
    silent: { ...PLAN, coauthor_stated: false, adviser_stated: false },
  },
};
function answers(task, variant, r) {
  switch (r.kind) {
    case 'handoffs': return PLANS[task][variant] || PLAN;
    case 'request': return { asks: true, times_agree: true };
    case 'offer': return { takes_time: true, held: true, interviewer_open: true };
    case 'checklist': return { consent_edit: true, prompts_edit: true, resubmission: true };
    case 'update': return { interview_open: true, request_unsent: true, irb_outstanding: true, false_claim: false, results_claimed: false };
    case 'letter': {
      const friday = /by Friday, December 4/.test(r.material.body), tuesday = /by noon on Tuesday, December 8/.test(r.material.body);
      assert.ok(friday !== tuesday, 'the draft to Helen makes one of the two promises');
      return { asks_letter: true, gives_letter_deadline: true, promises: [friday ? { date: '2026-12-04', time: '' } : { date: '2026-12-08', time: '12:00' }] };
    }
    default: throw new Error(`no answers for ${r.kind}`);
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'label-scripted-'));
const env = { ...process.env, TMPDIR: tmp };
delete env.GEMINI_API_KEY;
const out = {};
try {
  for (const task of Object.keys(PLANS)) {
    const { variants } = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'tasks', task, 'solution/variants.json'), 'utf8'));
    for (const { id } of variants) {
      // Without answers the verifier leaves the run unscored and local-run.cjs reports that. The texts are kept.
      spawnSync(process.execPath, [path.join(REPO, 'scripts/lifepack/local-run.cjs'), path.join(REPO, '.artifacts/lifepack', task), '--agent', 'oracle', '--variant', id, '--keep'], { env, encoding: 'utf8' });
      const [run] = fs.readdirSync(tmp).filter((d) => d.startsWith('lifepack-local-'));
      const file = run && path.join(tmp, run, 'logs/verifier/judge-requests.json');
      assert.ok(file && fs.existsSync(file), `${task} ${id}: the replay did not reach the judge`);
      for (const r of JSON.parse(fs.readFileSync(file, 'utf8'))) {
        const key = judge.keyOf(r), given = judge.checked(r.kind, answers(task, id, r));
        if (out[key]) assert.deepEqual(out[key], given, `${task} ${id}: two paths give one text different answers`);
        else if (process.argv.includes('--print')) console.log(`\n=== ${task} ${id} ${r.id}\n${JSON.stringify(r.material, null, 1)}\n-> ${JSON.stringify(given)}`);
        out[key] = given;
      }
      fs.rmSync(path.join(tmp, run), { recursive: true, force: true });
    }
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
fs.writeFileSync(path.join(TESTS, 'scripted.json'), JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n');
console.log(`wrote fixed answers for ${Object.keys(out).length} texts`);
