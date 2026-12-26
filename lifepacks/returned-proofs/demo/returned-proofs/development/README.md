# Returned Proofs 0.9.1

A Friday proof and a Saturday pickup. Room assignments change after two wallet seals are applied. Signed photographs show what candidates should see. Desktop type and the second ink pass jointly produce those pages.

[Task proposal](../../proposals/task/returned-proofs.md) · [All trials](demo/returned-proofs/evidence/failure-analysis.md) · [Scores](demo/returned-proofs/evidence/results.json) · [History index](tasks/returned-proofs/context/user/history.json)

The 108 pre-session records cover 96 London dates from 7 April to 13 November 2026. They include a 32-job register, 32 open workshops, 32 equipment or hire notes, four active notes and eight text assets. The period covers the relevant print season and its two parallel weekday work streams. Dates are counted by record timestamp before 17:20 London. Saturday's event is excluded. No private conversations or accounts are included.

## Host checks

Place the proposal and this LifePack at their repository paths in a clean [PALE checkout at 02a6c570](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5). Run from the repository root with fresh output directories. Author host tests used Node 24.3.0 and Python 3.9.6. These checks do not invoke a language model.

```sh
pkg=lifepacks/returned-proofs
tools=scripts/lifepack
host="$pkg/demo/returned-proofs/reproduce"
python3 -B "$host/audit.py"
python3 -B "$pkg/tasks/returned-proofs/tests/check_history.py"
python3 -B "$host/controls.py" check
python3 -B "$host/practice/selfcheck.py"
node "$tools/manifest.cjs" "$pkg" --check
node "$tools/to-harbor.cjs" "$pkg/tasks/returned-proofs" --out build/plain
node "$tools/to-harbor.cjs" "$pkg/tasks/returned-proofs" --out build/hinted --hinted
node "$tools/local-run.cjs" build/plain --check
node "$tools/local-run.cjs" build/hinted --agent oracle
```

For an additional model pilot, an authenticated local Codex CLI is required. The following commands use model service quota. Each starts fresh app state. The two simulated sessions share files, Notes and chat, with independent agent clients.

```sh
python3 -B "$host/runner/run.py" build/plain trial/plain --model gpt-6.3-astra --effort low --timeout 240
python3 -B "$host/runner/run.py" build/hinted trial/hinted --model gpt-6.3-astra --effort low --timeout 240
```

Two sessions use fixed clocks at 2026-11-13T17:20:00+00:00 and 2026-11-14T07:35:00+00:00. A 07:10 Notes event changes W-31. The verifier reconstructs the last saved version at each cutoff, using version number for ties. In targets.json the s1 and s2 fields describe total candidate-visible advice. The feed field describes a separate press pass. STAFF in that field means no automatic copy. A repeated line is physically counted twice. The on-disk tray never receives a simulated overwrite from the grader. Friday is provisional out of 45. Saturday is cumulative out of 100. Every point and both permission gates are required.

The PALE host adapter and app interfaces were exercised locally. The press is a deterministic rule applied to file snapshots. The Docker probe was built but no Harbor container was run. This development snapshot predates plan approval. Its local pilots are reported separately from any future validation batch.
