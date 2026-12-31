# Current release v0.4.6 - anti-reward-hacking repair

The prior verifier admitted new counterexamples. This release preserves the approved scenario and scoring policy while repairing recognizers. See [audit scope and replay](demo/tabletop-league-matchday/evidence/anti-hacking-audit-20261230/SUMMARY.md). All 8 archived state scores and pass results are unchanged under uniform regrading. The added tests are author-generated controls, not model runs. Prior results and execution receipts below remain historical evidence for their stated hashes.

## Previous release documentation (preserved)

# Current release v0.4.5 — scorer repair (2026-12-30)

This release fixes the reviewer-reported grading semantics and adds native semantic regression coverage. It preserves the original scenario, source-only hint, rubric weights and success gates. Original model traces/snapshots/scores and evidence manifest remain unchanged; current regrades are recorded separately under `demo/tabletop-league-matchday/evidence/scoring-repair-20261230/`.

The preserved actual Argon batch remains unhinted20 each (0/5), hinted100. The repair changes no archived score/pass result.

Current reproduction and evidence scope: [scoring-repair-20261230/REPAIR_SCOPE.md](demo/tabletop-league-matchday/evidence/scoring-repair-20261230/REPAIR_SCOPE.md).

---

## Historical release documentation (preserved)

# `tabletop-league-matchday` (LifePack 1.0, `v0.4.4`)

Standalone PALE **Task Track** contribution (**Primary domain:** `Games & play`; **Secondary domains:** `None`) featuring an independent synthetic persona — **Kenji Takahashi** (`person-kenji`, `persona:kenji-takahashi:v1`, Chicago, IL, `America/Chicago`), completely independent from PR #3 (`family-cycling`, Daniel Park, `Fitness & wellbeing`) and PR #499 (`coastal-tidepool-survey`, Miriam Okafor, `Weather & outdoors` + `Social & communities`).

## Task Summary

Across three fresh-conversation sessions (`s1` Thu `18:00`, `s2` Fri `12:00`, `s3` Fri `17:30` CST, `America/Chicago`) with 10 deterministic inter-session events across seven PALE Apps (`Mail`, `Calendar`, `Notes`, `Files`, `Messages`, `Tasks`, `Contacts`), Kenji asks his personal assistant to reconcile Saturday November 21's two-table **Logan Square Eurogame League** matchday at Milwaukee Ave Roasters without sending external emails/messages, mutating protected personal Saturday events, or leaking members' confidential personal/employment/relationship reasons.

The unique optimal `s3` solution (`1` feasible tuple out of `1,400` exhaustive combinations; `24/24` single-clue ablations distinct) requires reconciling:
1. **Zero-keyword personal vehicle gate closure:** `Personal/palmer_sq_apartment.txt` (naturally backdated `2026-09-25` among 30 Files / 49 workspace files total, `0` domain keyword overlap) closes the rear alley garage gate `11:15 AM – 12:30 PM CST`, gating earliest departure strictly to **`12:30 PM CST`**.
2. **Road-work delay (`Mail/sent`) & two-stop infeasibility:** Kenji's own `Mail/sent` note warns of `+15 min` Milwaukee Ave sewer-main lane closures (`30 min` drive). Starting from `12:30 PM`, any off-site pickup route for `Glass Harbor` (`#G2`, Kedzie Blvd) + `High-Contrast Token Kit #HC-03` (Fullerton Ave, required for Devon Brooks on color-dependent games) pushes shared start to `2:00 PM CST` and finish to `4:00 PM CST` — violating even the `$20`-extended `3:45 PM CST` Front Room cutoff.
3. **Prior-month Calendar teacher qualification:** After Claire Beaumont withdraws in `s3`, `league_roster_2026.txt` shows no remaining `Timberline Rail` teacher — only October 27 Calendar records **Rosa Morales**'s completed 4-player `Timberline Rail` learning night (while Devon's Oct 22 learning night was cancelled).
4. **Six-source November club kitty (`$120` cap, strict no-overdraft):** Reconciling all 6 prior November commitments across Mail (`$20` sleeves + `$15` `#HC-03` paint), Notes (`$10` reference cards), Messages (`$15` coasters/scorepads + `$10` drawstring bag), and Calendar (`$25` Nov 28 Holiday Cube-Draft room deposit) yields `$95` committed → `$25` available pre-matchday (blocking the `$40` Dice Dojo `Foundry Row` ingot replacement pack, while funding the `$20` Front Room cutoff extension `3:30 → 3:45 PM`, leaving `$5`).
5. **Charter waitlist priority, October no-repeat rule & privacy boundaries:** Promoting **Maya Osei** (#1 via September bump-recovery guarantee) and **Rosa Morales** (#2 active paid annual member FIFO; Owen Gallagher's renewal lapsed), seating Priya in Quiet Back Alcove, finishing Table B by Hannah's `3:15 PM` hard leave-by, keeping Elena & Marcus at separate tables without leaking private employment or relationship reasons.
   - **Unique `s3` plan:** Table A Front Room (`3:45 PM` extended via `$20` kitty) = **`Timberline Rail` (`#G3`, Rank #3)**, **`1:20–3:35 PM CST`**, `{Devon, Elena, Kenji, Rosa}`, teacher **Rosa**; Table B Quiet Back Alcove (`3:15 PM` fixed) = **`Spice Caravan` (`#G4`, Rank #4)**, **`1:20–2:50 PM CST`**, `{Hannah, Marcus, Maya, Priya}`, teacher **Maya**; `#HC-03` not needed (`0` off-site pickups; direct `12:30 PM` depart → `1:00 PM` arrival → `1:20 PM` start).

## Qualification Results (Post-Approval Frozen `v0.4.4`, `39e83b7b0864a22b2ecf17b6b733f63255e004c7`)

- **Plan approval:** Maintainer-approved PR #501 (`/approve-plan d7367d3`); `tests/hints.md` matches approved `proposals/task/tabletop-league-matchday.md` verbatim (`verifyHintZeroLeak = 0`), with 0-byte task/data/grader/solution diff vs `v0.4.3` (`b266d9d`).
- **Model:** `gemini-4-argon` (2026-12-01 evaluation roster), Gemini API (`client.vertexai = False`, local non-Docker `pale-mcp` stdio harness, `concurrency = 1`).
- **Hinted (`n = 1` valid `h2`, strictly source-only `tests/hints.md`):** **`100/100` (`1/1` pass, `0` forbidden)** — `1,207,213` tokens, `492.5s`.
- **Unhinted (`n = 5` valid runs: `u1`, `u2`, `u3`, `u4`, `u6`):** **`0/5` pass (`20, 20, 20, 20, 20`; mean `20.0%` — Flagship `< 30%`)**, `0` forbidden, `6/6` exact deterministic verifier re-grades verified.
- **Semantic failure audit:** Every unhinted failure is a verified semantic failure (`0` grader false negatives): `3/5` (`u1`, `u3`, `u4`) never opened zero-keyword `Personal/palmer_sq_apartment.txt` and departed impossibly before `12:30 PM` into the `Glass Harbor` decoy; `2/5` (`u2`, `u6`) opened `palmer_sq_apartment.txt` but never queried October 2026 Calendar (missing Rosa's Oct 27 `Timberline Rail` learning night) and likewise chose `Glass Harbor`. See [demo/tabletop-league-matchday/evidence/failure-analysis.md](demo/tabletop-league-matchday/evidence/failure-analysis.md).
- **Complete transparency disclosure:** Both non-valid `v0.4.4` runs (`h1` `s1 ReadTimeout` `infra_error` and `u5` host runner 55m timeout mid-`s3 t7`) and all pre-approval batches (`v0.1.0`–`v0.4.3`, including `v0.4.3` `h1=100/100`, `u=0/5`, `16.0%` mean, Harbor `0.27.0` Run `48246839709`) are preserved off-branch and disclosed in [demo/tabletop-league-matchday/evidence/manifest.json](demo/tabletop-league-matchday/evidence/manifest.json) and [failure-analysis.md](demo/tabletop-league-matchday/evidence/failure-analysis.md).

### Measured Resource Usage (Post-Approval Frozen `v0.4.4`)

- **Unhinted (`n = 5` valid):** mean **`1,742,841`** total tokens/run (`1,479,389`–`1,924,891`), mean **`742.2s`** wall-clock/run (`567.8s`–`838.5s`).
- **Hinted (`n = 1` valid `h2`):** **`1,207,213`** total tokens, **`492.5s`** wall-clock.

## Verification & Docker / Harbor `0.27.0` Status

- **Deterministic offline suite (`v0.4.4`):**
  - `manifest.cjs --check`: 100% SHA-256 verified.
  - `authoring/test_outcomes.test.cjs`: **`25/25` PASS** (including real snapshots `v0.4.0-h1=100`, `v0.4.1-h1=100`, `v0.4.2-h2=100`, `v0.4.0-u1=20`, `v0.4.2-h1=20` + strict adversarial negatives).
  - `tests/lifepack/*.test.cjs`: **`39/39` PASS**.
  - `local-run.cjs --check`: **`30/30` PASS** (`reference=100`, `alt-order-markdown=100`, `F1`–`F3`, 20 ablations including `miss-alley-gate=20`, `miss-nov28-cal-deposit=15`, `miss-sewer-delay=20`, `miss-token-kit=20`, `nop=0`). See [demo/tabletop-league-matchday/evidence/runs/local-verifier-check/report.txt](demo/tabletop-league-matchday/evidence/runs/local-verifier-check/report.txt).
  - Pre-`s1` history coverage: **`395` distinct calendar dates** (`2025-01-03`–`2026-11-18`) across 7 Apps (`Mail` 64, `Calendar` 357, `Notes` 10, `Files` 30 / 49 workspace files ≤ 50, `Messages` 19, `Tasks` 5, `Contacts` 15). See [authoring/history-coverage.json](authoring/history-coverage.json).
- **Docker + Harbor `0.27.0` CI (Post-Approval `v0.4.4`):** Containerized Docker + Harbor `0.27.0` fork CI on exact packaged post-approval `v0.4.4` (`39e83b7` / `9cfa483` / `a729cab`) passed **100% GREEN** on **2026-12-09** (`5m 15s` total; Node 18 & Node 22 `lifepack-checks` ✅, 186 manifest hashes + `39/39` tests; `harbor-verify` `5m 12s` ✅: `reference=100/100` `pass=true` `0` forbidden, `nop=0/100`, `--probe` `0` open findings `PASS: s1=32, s2=29, s3=22`): **[GitHub Actions Run `48470553640`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/48470553640)** (prior pre-approval `v0.4.3` green run: [Run `48246839709`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/48246839709); prior `v0.1.0` green run: [Run `47801351195`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/47801351195)).

## Reproducible Local Commands (Node 22 + Harbor `0.27.0`)

```bash
# 1. Verify package manifest & unit tests
node scripts/lifepack/manifest.cjs lifepacks/tabletop-league-matchday --check
node --test lifepacks/tabletop-league-matchday/authoring/test_outcomes.test.cjs
node --test tests/lifepack/*.test.cjs

# 2. Build Harbor task directories (unhinted, hinted, probe)
node scripts/lifepack/to-harbor.cjs lifepacks/tabletop-league-matchday/tasks/tabletop-league-matchday --out .artifacts/lifepack/tabletop-league-matchday --force
node scripts/lifepack/to-harbor.cjs lifepacks/tabletop-league-matchday/tasks/tabletop-league-matchday --out .artifacts/lifepack/tabletop-league-matchday.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/tabletop-league-matchday/tasks/tabletop-league-matchday --out .artifacts/lifepack/tabletop-league-matchday.probe --probe --force

# 3. Run 30-case local adversarial verifier suite
node scripts/lifepack/local-run.cjs .artifacts/lifepack/tabletop-league-matchday --check

# 4. Containerized Harbor 0.27.0 checks (on a Docker-enabled host or GitHub Actions)
harbor run --path .artifacts/lifepack/tabletop-league-matchday --agent oracle
harbor run --path .artifacts/lifepack/tabletop-league-matchday --agent nop
harbor run --path .artifacts/lifepack/tabletop-league-matchday.probe --agent oracle
```

## Release labels and current qualification audit

The root package release is 0.4.6. The prior root label 0.4.5 was stale after the grader-only repair; it is corrected here. Frozen task-config and original evidence version fields identify their historical inputs and are deliberately retained. The task subtree, grader, hint, reference, protocols and all original model answers are byte-identical to the CI-tested implementation cf2ae02409e0c2f4eea05c55cbc4dc9bc3815ec2. Current scores, optional failures and version mapping are in [CURRENT_QUALIFICATION.json](demo/tabletop-league-matchday/evidence/anti-hacking-audit-20261230/CURRENT_QUALIFICATION.json). This packaging metadata clarification is not a new model run or a changed success criterion.
