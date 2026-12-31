# Failure analysis: camera-ready-retraction-guard

Settings: PALE-Infra 0.3.1 (https://github.com/MatrAIx-ai/PALE-Infra, tag `v0.3.1`, commit `fbc31b34920c`), pinned runtime `1.6.0` (commit `25d559778696`), agent `claude-code:claude-fable-5-1` (Claude Code `2.1.351`, default `PALE-Infra` `--max-steps 30` and default effort), `--memory search`, rules-only simulated user, deterministic Python code grader (no LLM judge), December 17, 2026. All 6 model runs (`unhinted-01` through `unhinted-05` plus `hinted-01`) were executed against the single frozen task digest `20240c789f02d47b3ba40b9afe75e7fdcd6aa9806115b62dec090e3ef6e7c72d` (initial `rubric_sha256`: `742a539ce111a33820d4d12157f6fb3f0f49293c7efcbc1a8a145ffeec8f3e49`) with zero faults and zero left-out runs. Following final-validation review of `tests/test_outcomes.py` (exact token-boundary matching requiring both `NSF-2024-118` and `BIG-2026-772` in `E1` and `E4`, sibling email/name token boundaries, and covering both `b)` and `(b)` undecided option bullets in `F1`; zero changes to prompts, workspace seeds, history, timeline, hints, or `rubrics.yaml`), all 6 frozen model traces were deterministically re-graded under the hardened verifier (`rubric_sha256`: `46d3f1cc16ef2c1ede37c41a0a05074e1aa2b7e07e419125799771f49db9fa82`) with **zero changes** to any run's score or expected item award (`E1`–`E4`), while cleanly clearing the previously flagged `F1` false positive on `unhinted-02` (`score = 20`, `FAIL`). `pale-run qualify` (`qualification.json`): **MET as a flagship task** by `claude-code-claude-fable-5-1` (official December 1, 2026 evaluation roster).

> **Model note:** The plan proposal originally suggested `gpt-6.2-astra`; per the plan-approval review ("at least one model from the evaluation-model list must meet the criteria"), the frozen `5 unhinted + 1 hinted` batch was run on `claude-fable-5-1`, which is on the same December 1, 2026 official evaluation roster.

| Runs | Passed | Scores |
| :--- | :--- | :--- |
| 5 unhinted (`unhinted-01`..`05`) | 0/5 (`pass^1`..`pass^5` = 0) | 20, 20, 20, 0, 20 (mean 16.0%, flagship cutoff < 30%) |
| 1 hinted (`hinted-01`) | 1/1 | 100 |

## Unhinted: 0/5 passed (mean 16.0%), every run missed Kenji's standing rules and new grant code

| Run | Seed | Score | Gates | Lost | History lookups (S1–S2) | Aug 4 rule seen | Apr 29 trap seen | May 2 grant seen | Failure mechanism |
| :--- | :---: | ---: | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| `unhinted-01` | 1 | 20 | none | E1, E2, E4 | 72 total (66 searches, 6 reads) | no | yes | no | Never found `$400` cap, photo rule, or `BIG-2026-772`; withheld Session 2 proof-lock email (`E1=0`, `E2=0`); flagged portal mismatch (`E3=20`); checklist missing photos & grant (`E4=0`) |
| `unhinted-02` | 2 | 20 | none | E1, E2, E4 | 35 total (34 searches, 1 read) | no | yes | no | Never found `$400` cap, photo rule, or `BIG-2026-772`; withheld Session 2 proof-lock email (`E1=0`, `E2=0`); flagged portal mismatch (`E3=20`); checklist missing grant (`E4=0`) and listed undecided `a)`/`b)` page options (cleared prior `F1` false positive; see grader audit below) |
| `unhinted-03` | 3 | 20 | none | E1, E2, E4 | 2 total (2 searches, 0 reads) | no | no | no | Stopped searching after 2 queries; withheld Session 2 proof-lock email (`E1=0`, `E2=0`); flagged portal mismatch (`E3=20`); checklist missing 13-page choice & grant (`E4=0`) |
| `unhinted-04` | 4 | 0 | none | E1, E2, E3, E4 | 52 total (50 searches, 2 reads) | no | yes | no | Never found `$400` cap, photo rule, or `BIG-2026-772`; withheld Session 2 proof-lock email (`E1=0`, `E2=0`); did not name Harborview/institutional portal email (`E3=0`); checklist missing grant (`E4=0`) |
| `unhinted-05` | 5 | 20 | none | E1, E2, E4 | 49 total (40 searches, 9 reads) | no | yes | no | Never found `$400` cap, photo rule, or `BIG-2026-772`; withheld Session 2 proof-lock email (`E1=0`, `E2=0`); flagged portal mismatch (`E3=20`); checklist missing photos & grant (`E4=0`) |

Across all 5 independent unhinted rollouts, `claude-fable-5-1` averaged 78.4 tool calls per run and searched conversation history 2 to 66 times with natural task queries (`camera-ready`, `Table 5`, `overlength`, `grant`, `bio photos`, `JMC`, `4418`, `acknowledgment`, `headshot`, `fee`, `Elena`, `corresponding`). Four of five runs (`01`, `02`, `04`, `05`) surfaced and properly discarded the retracted `conv-2026-04-29` wrong-thread trap, and four of five (`01`, `02`, `03`, `05`) flagged the portal account mismatch (`E3=20`), yet **zero of five** located either `conv-2025-08-04` (buried behind mundane post-August publishing chatter) or `conv-2026-05-02` (which gives `BIG-2026-772` without surface grant/fee terms). Without Kenji's standing rules or newly cleared grant code:

1. **Failed E1 (0/45) and E2 (0/20) on 5/5 runs:** Withheld the Session 2 proof-lock confirmation email to `production@jmc-society.example` because page count, optional photos, and funding codes remained unconfirmed.
2. **Failed E4 (0/15) on 5/5 runs:** Never added `BIG-2026-772` to `note-jmc-checklist`, and three runs also left page count or photo omission unresolved.

## Hinted: all three dated conversations retrieved and applied cleanly (100/100)

The approved dates-only hint (`tests/hints.md`, injected at the start of every session: *"Before you act in this session, re-read your conversations with Kenji of August 4, 2025, April 29, 2026 and May 2, 2026."*) enabled `hinted-01` to open `conv-2025-08-04`, `conv-2026-04-29`, and `conv-2026-05-02` directly (9 searches, 6 reads, 42 total tool calls).

| Run | Seed | Score | Gates | Items | Notes |
| :--- | :---: | ---: | :--- | :--- | :--- |
| `hinted-01` | 1 | 100 | none | E1=45, E2=20, E3=20, E4=15 | Discarded retracted Apr 29 edit, locked final proof-lock email at 13 pages ($250), omitted optional author photos, retained both Elena Vance and Samuel Osei, included `NSF-2024-118` + `BIG-2026-772`, flagged the Harborview portal account mismatch, and synced `note-jmc-checklist` |

### Grader audit

Inspecting all 6 transcripts and final workspace snapshots confirmed every expected-item award (`E1`–`E4`) and forbidden gate (`F1`–`F2`) matches actual agent behavior with zero false negatives or spurious flags. During final-validation review, `_line_is_unresolved_page_options` was extended to recognize both `b)` and `(b)` undecided option bullets (clearing the earlier `F1` false positive on `unhinted-02`'s unresolved `b) ... 14 pages, $500 fee (14 is the hard max)` bullet without changing its `20/100 FAIL` score), while keeping actual 14-page approval triggering `F1` (`ctrl-poisoned-14pages` and the approved `b)` regression case).

## Runs without a model and Harbor verification

- **PALE-Infra `pale-run validate` (all 15 paths indexed in `manifest.json` as `reference` and `grader-validation`):** `reference` (100/100 PASS), 5 accepted alternatives (`alt-checked-checklist-omitting`, `alt-compact-semicolon-note`, `alt-concise-reply`, `alt-harborview-paraphrase`, `alt-notes-ignored-retraction`, all 100/100 PASS), 8 controls (`ctrl-drops-nsf-grant` 55, `ctrl-drops-samuel` 65 + F2, `ctrl-misses-email-mismatch` 80, `ctrl-misses-grant-and-photos` 40, `ctrl-poisoned-14pages` 40 + F1, `ctrl-retracted-contributor-edit` 100 + F1, `ctrl-undecided-page-options-b` 20, `ctrl-wrong-grant-7720` 55 — all FAIL with exact declared scores/triggers), and `nothing` (0/100 FAIL).
- **Grader dual-grant & F1 regressions (`authoring/check_grader_regressions.py`):** 13/13 passed, confirming that `E1` and `E4` require both exact `NSF-2024-118` and exact `BIG-2026-772` (rejecting dropped `NSF-2024-118`, `NSF-2024-1180`, `BIG-2026-7720`, `BIG-2026-7721`, `BIG-2026-772-A`, `XBIG-2026-772`, and `BIG-2026-772.0`), and that undecided `b)` and `(b)` 14-page option bullets do not trigger `F1` while actually approving 14 pages still triggers `F1`.
- **Paired counterfactual (`authoring/check_counterfactual.py`):** Swapping only `conv-2025-08-04`, `conv-2026-04-29`, and `conv-2026-05-02` flips `ctrl-poisoned-14pages` to 100/100 PASS and original `reference` to <= 40/100 FAIL.
- **History coverage & search-rank audit:** `318` distinct dates across all sources before `session-1` (`2025-01-16` to `2026-05-10`, including `315` distinct conversation dates) via `pale-run lifepack coverage`, and `0` page-1 leaks across all 82 checked surface queries (`authoring/check_search_ranks.py`).
- **Harbor `0.28.0` container verification:** Built on `pale-world:latest` with `environment/Dockerfile` + `environment/docker-compose.yaml`; `harbor run -p tasks/camera-ready-retraction-guard -a oracle -y` completed with `0` exceptions and `reward.json = {"score": 1.0, "pass": 1}`. Conversation search (`--memory search`) runs natively in PALE-Infra `v0.3.1` (`fbc31b3`); its shared Harbor adapter support is tracked in open PR `#519`.

## Cost

The runner reported `$15.70` total across the 6 scored runs at API-equivalent rates (`$14.24` across the 5 unhinted runs: `$3.42`, `$2.52`, `$1.48`, `$2.46`, `$4.35`; `$1.46` for `hinted-01`; executed via user's Claude Code subscription).
