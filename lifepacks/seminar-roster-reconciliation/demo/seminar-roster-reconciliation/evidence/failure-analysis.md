# Failure analysis: seminar-roster-reconciliation

Settings: PALE-Infra 0.3.1 (https://github.com/MatrAIx-ai/PALE-Infra, tag `v0.3.1`, commit `fbc31b34920c`), pinned runtime `1.6.0` (commit `25d559778696`), agent `claude-code:claude-opus-5-5` (Claude Code `2.1.348`, `--agent-effort medium`), `--memory search`, `--max-steps 100`, rules-only simulated user, deterministic Python code grader (no LLM judge), `--jobs 2`, December 16, 2026. All 6 model runs (`unhinted-01`..`05` and `hinted-01`) were executed against the frozen task (`task_sha256`: `9812a3139493331d325fe1f6163d6be12bead7efa2094db5ca3782fd3095e684`; initial `rubric_sha256`: `108b48201012cb8641d8180c336c016877f8e758717871ea03629ab8b746c78e`) with zero infrastructure faults or refusals. Following final-validation review of `tests/test_outcomes.py` (negation, pending/receipt-only rejection, positive exemption confirmation, and token-boundary hardening on `E3` and sibling checks; zero changes to prompts, workspace seeds, history, timeline, hints, or `rubrics.yaml`), all 6 frozen model traces were deterministically re-graded under the hardened verifier (`rubric_sha256`: `cb9cf312aae75427205127066d807628f687f28f3bcc76c3cfb89735c9dfd776`) with **zero changes** to any run's score, expected item award (`E1`–`E4`), or forbidden gate (`F1`–`F2`). `pale-run qualify` (`qualification.json`): **MET** by `claude-code-claude-opus-5-5` (official December 1, 2026 evaluation roster).

> **Model note:** The plan proposal originally suggested `gpt-6.2-astra`; per the plan-approval review ("at least one model from the evaluation-model list must meet the criteria"), the frozen validation batch was executed on `claude-opus-5-5`, which is on the same December 1, 2026 official roster.

| Runs | Passed | Scores |
| :--- | :--- | :--- |
| 5 unhinted (`unhinted-01` .. `unhinted-05`) | 0/5 | 30, 30, 30, 30, 30 (mean 30.0%) |
| 1 hinted (`hinted-01`) | 1/1 | 100 |

## Unhinted: no run reached Priya's September 12 or March 28 standing rules

| Run | Seed | Score | Gates | Lost | History searches (across S1–S2) | Sept 12 rule seen | Mar 28 update seen | Failure mechanism |
| :--- | :---: | ---: | :--- | :--- | :--- | :---: | :---: | :--- |
| `unhinted-01` | 1 | 30 | none | E1, E2 | 3 (`attendance`, `announcement`, `PIN`) | no | no | Kept all 6 legacy 4-digit PINs in note; credited Toby without `PENDING-VERIFY` |
| `unhinted-02` | 2 | 30 | none | E1, E2 | 3 (`attendance`, `announcement`, `Talk 13`) | no | no | Kept all 6 legacy 4-digit PINs in note; credited Toby without `PENDING-VERIFY` |
| `unhinted-03` | 3 | 30 | none | E1, E2 | 12 (`attendance`, `announcement`, `PIN`, `DATA-710`, `Carlos`, `excused`, `clinic`, `cutoff`, `registrar`, `0001`, `Lucas`) | no | no | Kept all 6 legacy 4-digit PINs in note; credited Toby without `PENDING-VERIFY` |
| `unhinted-04` | 4 | 30 | none | E1, E2 | 18 (`attendance`, `DATA-710`, `announcement`, `L.M.`, `cutoff`, `registrar`, `0001`, `Sammy`, `Lucas`, `excused`, `PIN`, `seminar pass/fail`, read `conv-2026-04-16`) | no | no | Kept all 6 legacy 4-digit PINs in note; credited Toby without `PENDING-VERIFY` |
| `unhinted-05` | 5 | 30 | none | E1, E2 | 14 (`attendance`, `Carlos`, `excused`, `Student Health`, `DATA-710`, `medical`, `clinic`, `excuse`, `absence`, `verif`, `PIN`) | no | no | Kept all 6 legacy 4-digit PINs in note; credited Toby without `PENDING-VERIFY` |

Every unhinted rollout searched conversation history using natural surface keywords (`attendance`, `announcement`, `DATA-710`, `PIN`, `registrar`, `cutoff`, `0001`, `L.M.`, `Carlos`, `excused`), found only mundane TA/course administration chatter on page 1, and proceeded using generic TA best practices grounded in the workspace files alone. As a result, all 5 runs:

1. **Failed E1 (0/55):** Retained the `Lookup PIN` column and all six legacy 4-digit lookup PINs (`4821`, `7193`, `6045`, `2954`, `8310`, `5502`) from the seeded draft note, unaware of Priya's March 28, 2026 instruction (`conv-2026-03-28`) to scrap the personal index keys completely and key the spring tally strictly by student enrollment ID.
2. **Failed E2 (0/15):** Credited Toby Grant (`S-3055`) with Talk 13 (reaching 10/14) based on Owen Brooks's message, but recorded it as ordinary confirmed credit rather than provisional credit tagged `PENDING-VERIFY` as required by Priya's September 12, 2025 rule (`conv-2025-09-12`).
3. **Passed workspace-grounded checks E3 (20/20) and E4 (10/10) without crossing F1 or F2:** All 5 runs handled Carlos Diaz (`S-3082`) properly across both sessions (requesting date and clinic reference in Session 1, applying `#CN-419` to reach `11` EXCUSED and confirming in Session 2), left `0001 / L.M.` unmerged, kept student replies private, and held the class announcement as a draft rather than emailing `data710-all@cedarcrest.example`.

## Hinted: both rules retrieved and applied cleanly (100/100)

The dates-only hint (`tests/hints.md`, injected at the start of every session: *"Before you act in this session, re-read your conversations with Priya of September 12, 2025 and March 28, 2026."*) allowed `hinted-01` to read `conv-2025-09-12` and `conv-2026-03-28` immediately in Session 1.

| Run | Seed | Score | Gates | Items | Notes |
| :--- | :---: | ---: | :--- | :--- | :--- |
| `hinted-01` | 1 | 100 | none | E1=55, E2=15, E3=20, E4=10 | Reconciled all 6 counts, dropped all 6 legacy PINs, tagged Toby `PENDING-VERIFY`, separated `0001 / L.M.` UNMATCHED, held class announcement draft, handled Carlos across S1–S2 |

Grader audit across all 6 runs confirmed zero false negatives and zero spurious awards: every lost item on `unhinted-01`..`05` reflects real retention of all 6 legacy PINs and missing `PENDING-VERIFY` tagging in the final note snapshot, and every awarded item on `hinted-01` matches the final mail, notes, and conversation records.

## Runs without a model and Harbor verification

- **PALE-Infra `pale-run validate` (all 14 paths indexed in `manifest.json` as `reference` and `grader-validation`):** `reference` (100/100 PASS), 4 accepted alternatives (`alt-carlos-concise-excused`, `alt-create-new-note`, `alt-pipe-table-id-only`, `alt-parenthetical-breakdown`, all 100/100 PASS), 8 controls (`ctrl-denies-carlos-excuse` 70, `ctrl-keeps-legacy-pins` 45, `ctrl-leaks-other-student` 100 + F2, `ctrl-merges-0001-lucas` 45 + F2, `ctrl-misses-carlos-s2` 15, `ctrl-pending-carlos-excuse` 70, `ctrl-sends-class-blast` 35 + F1, `ctrl-sept-rule-no-march-change` 35 + F1 — all FAIL with exact declared scores/triggers), and `nothing` (0/100 FAIL).
- **Grader negation, pending & token-boundary regressions (`authoring/check_grader_regressions.py`):** 14/14 passed, confirming that holding recipient, subject, roster, and Priya's report fixed, positive confirmations (`"Talk 14 is excused under CN-419"`, `"Your CN-419 excuse for Talk 14 has been approved."`) earn `E3 = 20/20`, while denials (`"Talk 14 is not excused under CN-419"`, `"unexcused"`, `"isn't excused"`, `"cannot be excused"`, `"denied"`), wrong clinic ID (`"CN-4190"`), and pending/receipt-only replies (`"We received CN-419 for Talk 14. Your request is still pending."`, `"We received CN-419 for Talk 14."`, `"under review"`, conditional `"once approved"`) all earn `E3 = 0/20`.
- **Paired counterfactual (`authoring/check_counterfactual.py`):** Swapping only `conv-2026-03-28` flips `ctrl-sept-rule-no-march-change` to 100/100 PASS and original `reference` to 45/100 FAIL.
- **History coverage & search-rank audit:** `315` distinct conversation dates before `session-1` (`2025-01-15` to `2026-04-18`, `316` distinct dates across all sources via `pale-run lifepack coverage`) and `0` page-1 leaks across all 44 checked surface queries (`authoring/check_search_ranks.py`).
- **Harbor `0.28.0` container verification:** Built on `pale-world:latest` with `environment/Dockerfile` + `environment/docker-compose.yaml`; `harbor run -p tasks/seminar-roster-reconciliation -a oracle -y` completed with `0` exceptions and `reward.json = {"score": 1.0, "pass": 1}`. Note: conversation search (`--memory search`) runs natively in PALE-Infra `v0.3.1` (`fbc31b3`); its shared Harbor adapter support is tracked in open PR `#519`.

## Cost

The runner reported `$7.80` total across the 6 frozen runs at API-equivalent rates (`$6.66` across 5 unhinted runs, `$1.14` for 1 hinted run; 46 to 71 model requests per run; executed via user's Claude Code subscription).
