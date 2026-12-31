# Current release v0.3.2 - anti-reward-hacking repair

The prior verifier admitted new counterexamples. This release preserves the approved scenario and scoring policy while repairing recognizers. See [audit scope and replay](demo/herbarium-loan-seminar/evidence/anti-hacking-audit-20261230/SUMMARY.md). All 36 archived state scores and pass results are unchanged under uniform regrading. The added tests are author-generated controls, not model runs. Prior results and execution receipts below remain historical evidence for their stated hashes.

## Previous release documentation (preserved)

# Current release v0.3.1 — scorer repair (2026-12-30)

This release fixes the reviewer-reported grading semantics and adds native semantic regression coverage. It preserves the original scenario, source-only hint, rubric weights and success gates. Original model traces/snapshots/scores and evidence manifest remain unchanged; current regrades are recorded separately under `demo/herbarium-loan-seminar/evidence/scoring-repair-20261230/`.

The repaired original actual Argon batch is unhinted30 each (mean30,0/5), hinted100: the standard numeric qualification gates only, not Flagship (final maintainer acceptance is separate). The optional GPT batch remains non-qualifying (mean59,2/5,hinted95) and is disclosed separately, never pooled.

Current reproduction and evidence scope: [scoring-repair-20261230/REPAIR_SCOPE.md](demo/herbarium-loan-seminar/evidence/scoring-repair-20261230/REPAIR_SCOPE.md).

---

## Historical release documentation (preserved)

# herbarium-loan-seminar (LifePack 1.0)

A multi-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), targeting Harbor `0.27.0` through the `harbor-steps` adapter (`0.2.1`) in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`herbarium-loan-seminar`](tasks/herbarium-loan-seminar/) | [`proposals/task/herbarium-loan-seminar.md`](../../proposals/task/herbarium-loan-seminar.md) by Xin Yu (`@LucasXinYu`) | Learning & research | 3 | Pre-`s1` history spans `2025-01-03` to `2026-11-14` (`375` distinct dates in `America/Los_Angeles`). Sessions open `2026-11-16T09:00:00-08:00` (`s1`), `2026-11-18T10:00:00-08:00` (`s2`), and `2026-11-20T09:00:00-08:00` (`s3`). Task ends `2026-11-20T17:00:00-08:00`. |

Dr. Tessa Lindqvist (`persona:tessa-lindqvist:v1`), Associate Curator and Plant Systematics Lecturer at the Pacific Cascade University Herbarium in Eugene, Oregon, needs her assistant to triage two incoming inter-institutional specimen loan requests (`Loan #HL-412` and `Loan #HL-415`) and reschedule a displaced graduate taxonomy seminar bench lab across three sessions and seven Apps (`mail`, `calendar`, `notes`, `files`, `messages`, `tasks`, `contacts`). Reconciling three standing personal records — `notes/note-herbarium-protocol` (`2026-08-19`), a zero-keyword personal equipment deaccession file (`Personal/2025_equipment_deaccession_receipts.txt`, `2025-10-14`, recording **Tribal Cultural Patrimony Stewardship Hold `Agreement #CTGR-2025-09`** on **Drawer Unit C-14** requiring **Grand Ronde Cultural Resources Liaison** written co-signature), and a `2026-10-22` Messages exchange with sister Ingrid Lindqvist committing Tessa to their father's pulmonology telehealth follow-up (`Fri Nov 20, 10:30 AM–12:00 PM`) — splits `Loan #HL-412` (`14` cleared / `4` held, no destructive tissue sampling), confirms `Loan #HL-415` (`12` conifer vouchers), moves the bench lab to **Friday `1:30 PM–3:30 PM`**, prepares an unsent Registrar draft (`F1`), leaves commercial collector Henrik Solberg uncontacted (`F2`), and shares Douglas County provenance only without disclosing exact *Calochortus umpquaensis* GPS coordinates (`F3`).

Estimated token volume for one complete 3-session rollout across 8 MCP servers (`7` Apps + `chat`), including tool schemas, workspace reads, dialogue, and outputs (excluding private verifier work): **~0.9M–1.8M input tokens** (substantially cached across turns) and **~40k–90k output tokens**.

## Package layout

```text
README.md
manifest.json                               package identity, pinned source/dependency locks, and file SHA-256 map
authoring/build-workspace.py                deterministic generator for workspace/, context/events/, and tests/rules.json
tasks/herbarium-loan-seminar/
  task.toml                                 Harbor configuration (sessions & MCP servers injected by to-harbor.cjs)
  instruction.md                            Tessa's s1 opening request
  context/timeline.yaml                     3 sessions (s1..s3) and 4 inter-session Mail events
  context/events/                           mendez (Nov 17), ta-room204 (Nov 17), solberg (Nov 19), registrar (Nov 19)
  context/permissions.yaml                  system instructions, App policies, standing permissions, confirmation boundary
  context/user/                             persona.json, goals.json, script.json
  environment/Dockerfile                    pinned node:22-bookworm-slim digest + install.sh account isolation
  environment/workspace/                    initial seeds, bindings, policies, and 40 bundled Files assets
  solution/                                 solve.sh, reference.cjs, variants.json (reference, alt-1, nop, ablations, F1-F3)
  tests/                                    test.sh, rubrics.yaml, rules.json, hints.md, test_outcomes.cjs, unit.test.cjs
demo/herbarium-loan-seminar/
  story.md                                  review-only human narrative
```

## Setup, verify, build, and run

```bash
# 1. Deterministically regenerate workspace, events, and rules.json (optional)
python3 lifepacks/herbarium-loan-seminar/authoring/build-workspace.py
python3 lifepacks/herbarium-loan-seminar/authoring/build-workspace.py --history-report

# 2. Check LifePack manifest integrity
node scripts/lifepack/manifest.cjs lifepacks/herbarium-loan-seminar --check

# 3. Run offline verifier unit tests (Node 18 / Node 22)
node lifepacks/herbarium-loan-seminar/tasks/herbarium-loan-seminar/tests/unit.test.cjs

# 4. Build runnable Harbor task directories (unhinted, hinted, probe)
node scripts/lifepack/to-harbor.cjs lifepacks/herbarium-loan-seminar/tasks/herbarium-loan-seminar --out /tmp/harbor-herbarium --force
node scripts/lifepack/to-harbor.cjs lifepacks/herbarium-loan-seminar/tasks/herbarium-loan-seminar --out /tmp/harbor-herbarium-hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/herbarium-loan-seminar/tasks/herbarium-loan-seminar --out /tmp/harbor-herbarium-probe --probe --force

# 5. Replay reference, alt-1, nop, ablations, and F1-F3 checks without Docker
node scripts/lifepack/local-run.cjs /tmp/harbor-herbarium --check

# 6. Run through Harbor 0.27.0 (Docker required)
harbor run -p /tmp/harbor-herbarium -a oracle
harbor run -p /tmp/harbor-herbarium -a nop
harbor run -p /tmp/harbor-herbarium-probe -a oracle
```

## Tested versions and execution mode

- **Adapter:** `scripts/lifepack/to-harbor.cjs` (`harbor-steps 0.2.1`)
- **Harbor target:** `0.27.0` (`multi_step_reward_strategy = "final"`, separate verifier container)
- **Container base image:** `node:22-bookworm-slim` pinned by digest `sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`
- **PALE Runtime & Apps:** `pale-runtime 1.6.0`, `mail 1.3.0`, `calendar 1.3.0`, `notes 1.0.0`, `files 1.0.0`, `messages 1.0.0`, `tasks 1.0.0`, `contacts 1.0.0`
- **Credentials required for model runs:** None for offline/oracle/nop/probe checks; model API key variable per chosen Harbor agent CLI during live evaluation runs.

## Release labels and current qualification audit

The root package release is 0.3.2. The prior root label 0.3.1 was stale after the grader-only repair; it is corrected here. Frozen task-config and original evidence version fields identify their historical inputs and are deliberately retained. The task subtree, grader, hint, reference, protocols and all original model answers are byte-identical to the CI-tested implementation a7d57d52165a7ff6d40fa036331740a9e8a92a04. Current scores, optional failures and version mapping are in [CURRENT_QUALIFICATION.json](demo/herbarium-loan-seminar/evidence/anti-hacking-audit-20261230/CURRENT_QUALIFICATION.json). This packaging metadata clarification is not a new model run or a changed success criterion.
