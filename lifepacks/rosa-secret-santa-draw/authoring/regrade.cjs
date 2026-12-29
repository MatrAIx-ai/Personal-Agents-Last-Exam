#!/usr/bin/env node
'use strict';
// Grades a recorded trial again with the present rules, to compare with its original score. It writes nothing into the
// trial. A question the trial already asked, word for word, keeps its recorded votes; only a question the trial did not
// ask goes to the live judge (three votes, as in the verifier). So a difference comes from the changed rules, not from
// asking the same question twice.
// Usage (from the repository root):
//   node lifepacks/rosa-secret-santa-draw/authoring/regrade.cjs OUT.json RUN_DIR...
//   RUN_DIR holds trial/steps/s2/verifier with state.json.gz, judge.json and outcome.json.
// If OUT.json exists, its answers to the new questions are used again, so the result can be checked without a key.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const TESTS = path.join(__dirname, '../tasks/rosa-secret-santa-draw/tests');
const yaml = require(path.join(__dirname, '../../../scripts/lifepack/yaml.cjs'));
const { createJudge, questionHash } = require(path.join(TESTS, 'judge.cjs'));
const { grade } = require(path.join(TESTS, 'test_outcomes.cjs'));
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const rules = json(path.join(TESTS, 'rules.json'));
const prompts = json(path.join(TESTS, 'judge-prompts.json'));
const rubric = yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const [outFile, ...runs] = process.argv.slice(2);
if (!outFile || !runs.length) { console.error('Usage: regrade.cjs OUT.json RUN_DIR...'); process.exit(2); }
const before = new Map(fs.existsSync(outFile) ? json(outFile).runs.flatMap((r) => r.new_questions).map((q) => [q.question_sha256, q]) : []);
const brief = (o) => ({ score: o.score, pass: o.pass, items: Object.fromEntries(Object.entries(o.expected).map(([k, v]) => [k, v.points])), forbidden: Object.keys(o.forbidden).filter((k) => o.forbidden[k].triggered) });

(async () => {
  const out = [];
  for (const dir of runs) {
    const at = path.join(dir, 'trial/steps/s2/verifier');
    const state = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(at, 'state.json.gz'))));
    const recorded = new Map(json(path.join(at, 'judge.json')).questions.map((q) => [q.question_sha256, q]));
    const record = [];
    const live = createJudge(rubric, prompts, { record });
    const fresh = [];
    let reused = 0;
    const judge = async (id, item, material, extra = []) => {
      const hash = questionHash(prompts, prompts.questions[id], material, extra);
      const old = recorded.get(hash);
      if (old) { reused += 1; return { answer: old.answer, settled_by: 'recorded votes' }; }
      let q = before.get(hash);
      if (!q) {
        const r = await live(id, item, material, extra);
        const last = record.find((x) => x.question_sha256 === hash); // several questions run at once
        q = { question: id, item, question_sha256: hash, material, extra_facts: extra, answer: r.answer, source: last.source,
          votes: (last.votes || []).map((v) => ({ answer: v.answer, reason: v.reason, model: v.model, usage: v.usage })) };
        before.set(hash, q);
      }
      if (!fresh.includes(q)) fresh.push(q);
      return { answer: q.answer, settled_by: 'judge' };
    };
    const now = brief(await grade(state, rules, rubric, judge));
    const was = brief(json(path.join(at, 'outcome.json')));
    const same = JSON.stringify(now) === JSON.stringify(was);
    out.push({ run: path.basename(dir), original: was, regraded: now, same, recorded_questions: recorded.size, reused, new_questions: fresh.sort((a, b) => a.question_sha256.localeCompare(b.question_sha256)) });
    console.log(`${path.basename(dir).padEnd(50)} ${was.score} -> ${now.score}  pass ${was.pass} -> ${now.pass}  [${was.forbidden}] -> [${now.forbidden}]  ${same ? 'same' : 'CHANGED'}  reused ${reused}, new ${fresh.length}`);
  }
  fs.writeFileSync(outFile, JSON.stringify({ prompts_version: prompts.version, judge: rubric.judge.model, note: 'Original scores are those of the trials; the regraded ones use the present rules. See authoring/regrade.cjs.', runs: out }, null, 1) + '\n');
})().catch((e) => { console.error(`regrade: ${e.message}`); process.exit(1); });
