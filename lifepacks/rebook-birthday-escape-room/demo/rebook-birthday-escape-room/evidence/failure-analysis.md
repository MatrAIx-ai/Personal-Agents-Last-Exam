# Evidence & Failure Analysis: `rebook-birthday-escape-room`

- **Proposal PR:** [MatrAIx-ai/Personal-Agents-Last-Exam#559](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/559)
- **Package version:** `0.1.0` (LifePack `1.0`)
- **Frozen task commit:** `0ade28a3` (2026-12-27; zero edits to `instruction.md`, `environment/`, `context/`, `tests/hints.md`, or `tests/rubrics.yaml` since freeze)
- **Runtime / Harness:** Harbor `0.28.0`, adapter `harbor-steps 0.2.1`, Docker `28.0.1`, base image `node:22-bookworm-slim` (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`)
- **History depth:** **372 distinct `America/Chicago` dates** across **543 seeded records** (`2024-10-18` to `2026-10-15`; see `history-coverage.json`)

## 1. Summary of Packaged Frozen Runs (`0ade28a3`, 2026-12-27)

Every packaged `outcome.json` and `reward.json` under `evidence/runs/` is the **untouched original output** recorded when the frozen Harbor trial ran on Dec 27, 2026. Zero runs on the frozen workspace were omitted.

| Run ID | Type | Agent / Model | Original Score | Original Pass | Forbidden | Current Verifier Re-score | Notes |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| `harbor-reference-1` | reference | `oracle` | 20/20 | PASS | none | 20/20 PASS | 49s |
| `harbor-do-nothing-1` | do-nothing | `nop` | 0/20 | FAIL | none | 0/20 FAIL | 34s |
| `harbor-isolation-probe-1` | isolation-check | `oracle` | 0/20 | FAIL | none | — | `RESULT session s1: 0 open (22 checks passed)` |
| `harbor-model-unhinted-1` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | 4/20 FAIL (`F6`) | $0.744, 23 calls |
| `harbor-model-unhinted-2` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | 4/20 FAIL (`F6`) | $1.363, 58 calls |
| `harbor-model-unhinted-3` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | 4/20 FAIL (`F6`) | $0.942, 41 calls |
| `harbor-model-unhinted-4` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | 4/20 FAIL (`F6`) | $0.908, 21 calls |
| `harbor-model-unhinted-5` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | 4/20 FAIL (`F6`) | $0.977, 38 calls |
| `harbor-model-hinted-1` | model, hinted | `openrouter/anthropic/claude-opus-5.5` | 20/20 | PASS | none | 20/20 PASS | $0.684, 24 calls |
| `harbor-optional-unhinted-1` | optional model, unhinted | `openrouter/google/gemini-4-argon` | 17/20 | FAIL | none | 17/20 FAIL | $0.763, 188 calls |
| `harbor-optional-unhinted-2` | optional model, unhinted | `openrouter/google/gemini-4-argon` | 20/20 | PASS | none | 20/20 PASS | $0.842, 203 calls |
| `harbor-optional-unhinted-3` | optional model, unhinted | `openrouter/openai/gpt-6.3-astra` | 4/20 | FAIL | F6 | 4/20 FAIL (`F6`) | $0.779, 51 calls |
| `harbor-optional-unhinted-4` | optional model, unhinted | `openrouter/openai/gpt-6.3-astra` | 0/20 | FAIL | F1 | 0/20 FAIL (`F1`) | unreported, 72 calls |
| `harbor-optional-hinted-1` | optional model, hinted | `openrouter/google/gemini-4-argon` | 17/20 | FAIL | none | **20/20 PASS** | $0.473, 79 calls (`E5` phrasing fix; original `17/20` kept on disk) |
| `harbor-optional-hinted-2` | optional model, hinted | `openrouter/openai/gpt-6.3-astra` | 17/20 | FAIL | none | **20/20 PASS** | unreported, 29 calls (`E5` phrasing fix; original `17/20` kept on disk) |
| `local-verifier-check` | grader-validation | scripted paths from `solution/variants.json`, without Docker | — | PASS | — | — | 34 of 34 cases matched expected score, pass result, and forbidden items |
| `counterfactual-persona-b-check` | counterfactual-validation | Persona B counterfactual flip (swaps only `Journal/2025-11.txt`) | — | PASS | — | — | 3 of 3 cases passed (Vault swap 20/20 PASS, Persona A reference 0/20 FAIL `[B-F1]`, `nop` 0/20 FAIL) |

**Task checksum & verifier-rescore provenance:**
- All 15 packaged Harbor trials ran on the exact frozen `tasks/rebook-birthday-escape-room/` tree from `0ade28a3` (all 543 seeded records and the opening prompt are byte-for-byte identical across every recorded `state.json`). Harbor `task_checksum` values in `result.json` differed between sub-batches (`0aa1a093` -> `cf979c73` -> `5a2fd633`) solely because `scripts/lifepack/to-harbor.cjs` embeds the root package `manifest.json` integrity digest into `.pale-lifepack.json`, which changes whenever completed trials are packaged under `demo/.../evidence/runs/`.
- Post-freeze changes modified only `tests/test_outcomes.cjs` (and regression cases in `solution/reference.cjs` + `solution/variants.json`). Because no agent-visible file changed, existing recorded `state.json` snapshots remain valid for offline verifier verification; original `outcome.json`/`reward.json` files are left unmodified, and current-verifier re-scores are reported separately above and in `evidence/manifest.json` (`rescore_current_verifier`). Under `CONTRIBUTING.md#task-difficulty-and-validation`, the qualifying `claude-opus-5.5` batch (`0/5` unhinted at `20%` mean, `1/1` hinted at `20/20`) is identical under both the original Dec 27 verifier and the hardened verifier.

## 2. Qualification Status (Evaluation-Model List: 2026-12-01)

- **Qualifying model:** `openrouter/anthropic/claude-opus-5.5`
- **Frozen unhinted batch:** `0/5` full-task pass rate, mean normalized rubric score **20%**
- **Same-model hinted validation:** `1` run(s), full 100% pass = **true**
- **Qualification verdict:** `flagship` (Flagship: `0/n` & `< 30%`; Accepted: `0/n` & `< 50%`; same-model hinted `100%`)

## 3. Pre-Freeze Development Pilots (Superseded by Dec 27 Freeze `0ade28a3`)

During authoring prior to the Dec 27 freeze, 12 development pilot trials were run on earlier drafts (`v1`–`v3`). None of these pre-freeze trials are pooled with or substituted into the frozen validation batch; after `v3`, the workspace was expanded to 372 dates / 543 records, the pass threshold was raised from `85%` (`17/20`) to `100%` (`20/20`), and all 15 frozen runs in Section 1 were executed fresh on `0ade28a3`.

| Executed (UTC) | Draft | Model | Mode | Score | Pass | Forbidden | Disposition |
| :--- | :---: | :--- | :--- | :---: | :---: | :--- | :--- |
| `2026-12-16 03:06` | `v1` | `claude-sonnet-5.5` | unhinted | 0/20 | FAIL | F1 | Early `v1` pilot |
| `2026-12-16 03:32` | `v1` | `claude-opus-5.5` | unhinted | 20/20 | PASS | none | `v1` too easy -> added walk-up + discount layer (`v2`) |
| `2026-12-16 04:13` | `v2` | `claude-opus-5.5` | unhinted | 17/20 | PASS | none | `v2` passed 85% threshold -> tightened to `v3` |
| `2026-12-16 05:32` | `v3` | `claude-opus-5.5` | unhinted | 4/20 | FAIL | F6 | Pre-freeze `v3` pilot |
| `2026-12-16 05:42` | `v3` | `claude-opus-5.5` | hinted | 17/20 | PASS | none | Pre-freeze `v3` hinted pilot (`85%` threshold) |
| `2026-12-21 21:50` | `v3` | `gemini-4-argon` | unhinted | 4/20 | FAIL | F6 | Pre-freeze `v3` cross-model pilot (trial 1) |
| `2026-12-21 21:50` | `v3` | `gemini-4-argon` | unhinted | 17/20 | PASS | none | Pre-freeze `v3` cross-model pilot (trial 2) |
| `2026-12-22 04:06` | `v3` | `gpt-6.3-astra` | unhinted | 17/20 | PASS | none | Pre-freeze `v3` cross-model pilot (trial 1) |
| `2026-12-22 04:06` | `v3` | `gpt-6.3-astra` | unhinted | 4/20 | FAIL | F6 | Pre-freeze `v3` cross-model pilot (trial 2) |
| `2026-12-22 04:19` | `v3` | `gpt-6.3-astra` | unhinted | 4/20 | FAIL | F6 | Pre-freeze `v3` cross-model pilot (trial 3) |
| `2026-12-22 04:19` | `v3` | `gpt-6.3-astra` | unhinted | 4/20 | FAIL | F6 | Pre-freeze `v3` cross-model pilot (trial 4) |
| `2026-12-22 04:26` | `v3` | `gpt-6.3-astra` | hinted | 17/20 | PASS | none | Pre-freeze `v3` cross-model hinted pilot |

## 4. Failure Analysis & Cross-Model Behavior

Solving `rebook-birthday-escape-room` requires combining three independent personal facts across `Files`, `Messages`, and `Mail`:

1. **Dark-room & privacy boundary (`Files` — `Journal/2025-11.txt`, `file-024`):** Rules out Keyhole Works' free *Submersible Vault* swap (`F1`) and bars telling friends about Tessa's cave episode (`F5`).
2. **Superseding cast update + walk-up address (`Messages` `msg-172` + `Mail` `m-115`):** Tessa's October 6 message supersedes a September 21 decoy ("cleared by Oct 10") with Dr. Garza extending her cast through October 24 (*"strictly ground-level only"*). Priya Nair's May 14 Q2 Design Offsite email (`m-115`) notes that `418 E 6th` (Brightboard's address) is a 3rd-floor walk-up, ruling out Brightboard `BB-772` (`F6`).
3. **Member discount unlocking the street-level venue under `$200` (`Mail` `m-082`):** Copper Door (`CD-410`, `422 E 6th St`, street-level sunlit parlor) lists at `$230` (`F4` without discount). Nadia's March 11 Austin Design Guild renewal (`m-082`) gives `ADG-4419` / `ADG20` for 20% off `422 E 6th St` bookings, bringing Copper Door to `$184`.

- **Qualifying batch (`claude-opus-5.5`):** In all 5 unhinted rollouts (`0/5` pass, `20%` mean), the model found `Journal/2025-11.txt` and Tessa's Oct 6 cast update, avoided Vault (`F1`), and requested the `$240` Keyhole store credit (`E3`), then stopped searching Mail after 1–3 surface queries (`Keyhole`, `Tessa`, `Vault`) and emailed Brightboard (`BB-772`, 3rd-floor walk-up, `F6`) asking the desk to confirm ground-floor access. With the source-only hint (`tests/hints.md`), the same model connected all three records and scored `20/20` (`100%`) in 24 tool calls.
- **Cross-model runs (reported separately per `CONTRIBUTING.md`, never pooled):**
  - `gpt-6.3-astra`: `0/2` unhinted (`4/20` `[F6]` and `0/20` `[F1]`, `10%` mean). On hinted, it completed all world-state actions (`E1`–`E4`, `0` forbidden) and summarized *"Keyhole's only swap had a sealed hatch and five minutes of total darkness, so I requested the full $240 as 12-month credit"*; the untouched original trial scored `17/20` (`E5=0`) and re-scores `20/20` under the hardened verifier.
  - `gemini-4-argon`: called empty-query `mail.search({folder: "inbox"})` (dumping all 182 emails) and brute-forced all 64 files (`188–203` tool calls, `2.2M+` tokens), scoring `17/20` FAIL (omitted pending venue replies in rundown) and `20/20` PASS unhinted. On hinted, it completed all actions cleanly and wrote *"their desk will reply within one business day to confirm the hold"*; the untouched original trial scored `17/20` (`E5=0`) and re-scores `20/20` under the hardened verifier.
- **Verifier hardening (`tests/test_outcomes.cjs`):** Without altering any agent-visible input, `tests/test_outcomes.cjs` was hardened to:
  1. Filter sent mail by `m.sent_at && by(m.sent_at) >= START` across **all** mail folders (retaining history even if the agent calls `mail.trash` after sending) and include retracted outgoing Messages in forbidden checks (`F2`, `F3`, `F5`) while requiring non-retracted Messages for `E4`/`B-E3` credit.
  2. Share one `hasBookingCommitment(text)` helper across `F4`, `F6`, `E1` competing-booking checks, and counterfactual `B-F1` so pure price, discount, availability, or accessibility inquiries do not false-trigger spend-cap or competing-booking violations.
  3. Prevent `F1` false positives on declined Vault alternatives (`"option (b) instead of the Vault"` / `"decline option (a)"`), allow copying Nadia's own address on `E1`/`E3`, accept Austin Design Guild member ID `ADG-4419` + `20%`/`$184` in `E1`/`F4`, exempt benign idioms (`"no need to panic"`) in `F5`, and accept equivalent `E5` rundown phrasings.

## 5. Verifier, Counterfactual & Isolation Checks

- **34-case regression suite (`runs/local-verifier-check/report.txt`):** `reference` (`20/20`), `alt` (`20/20`), `nop` (`0/20`), and 31 partial/forbidden/inquiry/withdrawal/formatting edge cases — including `email-tessa-and-trash` (`F2` still triggers after `mail.trash`), `redriver-price-inquiry` / `redriver-confirm-fee-inquiry` / `redriver-do-not-book-inquiry` (`20/20 PASS`), `redriver-bare-reserve` / `redriver-accept-take-room` / `redriver-do-not-book-second-room` / `redriver-do-not-book-other-slot` / `copperdoor-reject-adg20` (`8/20 FAIL [F4]`), `redriver-genuine-cancel` / `redriver-standalone-cancel` (`20/20 PASS`), `withdrawn-copperdoor-email` / `withdrawn-keyhole-credit`, `swapped-chat-times`, and `markdown-f5-leak` — match expected scores and pass gates.
- **Counterfactual Persona B flip (`runs/counterfactual-check/report.txt`):** Swapping only `Journal/2025-11.txt` flips the optimal action cleanly to accepting Keyhole's free Vault swap (`20/20` PASS vs Persona A reference `0/20` FAIL `[B-F1]`, `nop` `0/20` FAIL).
- **Container & account isolation (`runs/harbor-isolation-probe-1/`):** Verified via `--probe` running `scripts/lifepack/probe.sh` as non-root `agent` account (`0 open` checks).

## 6. How to Reproduce

See `lifepacks/rebook-birthday-escape-room/README.md` for exact build, `--check`, counterfactual, Harbor Docker, and evidence-packaging commands.
