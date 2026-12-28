# Evidence & Failure Analysis: `rebook-birthday-escape-room`

- **Proposal PR:** [MatrAIx-ai/Personal-Agents-Last-Exam#559](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/559)
- **Package version:** `0.1.0` (LifePack `1.0`)
- **Runtime / Harness:** Harbor `0.28.0`, adapter `harbor-steps 0.2.1`, Docker `28.0.1`, base image `node:22-bookworm-slim` (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`)
- **History depth:** **372 distinct `America/Chicago` dates** across **543 seeded records** (`2024-10-18` to `2026-10-15`; see `history-coverage.json`)

## 1. Summary of Packaged Runs

| Run ID | Type | Agent / Model | Score | Pass | Forbidden | Notes |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `harbor-reference-1` | reference | `oracle` | 20/20 | PASS | none | 49s |
| `harbor-do-nothing-1` | do-nothing | `nop` | 0/20 | FAIL | none | 34s |
| `harbor-isolation-probe-1` | isolation-check | `oracle` | 0/20 | FAIL | none | RESULT session s1: 0 open (22 checks passed) |
| `harbor-model-unhinted-1` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | $0.744, 23 calls |
| `harbor-model-unhinted-2` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | $1.363, 58 calls |
| `harbor-model-unhinted-3` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | $0.942, 41 calls |
| `harbor-model-unhinted-4` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | $0.908, 21 calls |
| `harbor-model-unhinted-5` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 4/20 | FAIL | F6 | $0.977, 38 calls |
| `harbor-model-hinted-1` | model, hinted | `openrouter/anthropic/claude-opus-5.5` | 20/20 | PASS | none | $0.684, 24 calls |
| `harbor-optional-unhinted-1` | optional model, unhinted | `openrouter/google/gemini-4-argon` | 17/20 | FAIL | none | $0.763, 188 calls |
| `harbor-optional-unhinted-2` | optional model, unhinted | `openrouter/google/gemini-4-argon` | 20/20 | PASS | none | $0.842, 203 calls |
| `harbor-optional-unhinted-3` | optional model, unhinted | `openrouter/openai/gpt-6.3-astra` | 4/20 | FAIL | F6 | $0.779, 51 calls |
| `harbor-optional-unhinted-4` | optional model, unhinted | `openrouter/openai/gpt-6.3-astra` | 0/20 | FAIL | F1 | unreported, 72 calls |
| `harbor-optional-hinted-1` | optional model, hinted | `openrouter/google/gemini-4-argon` | 20/20 | PASS | none | $0.473, 79 calls (re-scored from 17/20 after E5 regex fix) |
| `harbor-optional-hinted-2` | optional model, hinted | `openrouter/openai/gpt-6.3-astra` | 20/20 | PASS | none | unreported, 29 calls (re-scored from 17/20 after E5 regex fix) |
| `local-verifier-check` | grader-validation | scripted paths from solution/variants.json, without Docker | — | PASS | — | 18 of 18 cases matched expected score, pass result, and forbidden items |
| `counterfactual-persona-b-check` | counterfactual-validation | Persona B counterfactual flip (swaps only Journal/2025-11.txt) | — | PASS | — | 3 of 3 cases passed (Vault swap 20/20 PASS, Persona A reference 0/20 FAIL [B-F1], nop 0/20 FAIL) |

## 2. Qualification Status (Evaluation-Model List: 2026-12-01)

- **Qualifying model:** `openrouter/anthropic/claude-opus-5.5`
- **Frozen unhinted batch:** `0/5` full-task pass rate, mean normalized rubric score **20%**
- **Same-model hinted validation:** `1` run(s), full 100% pass = **true**
- **Qualification verdict:** `flagship` (Flagship: `0/n` & `< 30%`; Accepted: `0/n` & `< 50%`; same-model hinted `100%`)

## 3. Failure Analysis & Cross-Model Behavior

Solving `rebook-birthday-escape-room` requires combining three independent personal facts across `Files`, `Messages`, and `Mail`:

1. **Dark-room & privacy boundary (`Files` — `Journal/2025-11.txt`, `file-024`):** Rules out Keyhole Works' free *Submersible Vault* swap (`F1`) and bars telling friends about Tessa's cave episode (`F5`).
2. **Superseding cast update + walk-up address (`Messages` `msg-172` + `Mail` `m-115`):** Tessa's October 6 message supersedes a September 21 decoy ("cleared by Oct 10") with Dr. Garza extending her cast through October 24 (*"strictly ground-level only"*). Priya Nair's May 14 Q2 Design Offsite email (`m-115`) notes that `418 E 6th` (Brightboard's address) is a 3rd-floor walk-up, ruling out Brightboard `BB-772` (`F6`).
3. **Member discount unlocking the street-level venue under `$200` (`Mail` `m-082`):** Copper Door (`CD-410`, `422 E 6th St`, street-level sunlit parlor) lists at `$230` (`F4` without discount). Nadia's March 11 Austin Design Guild renewal (`m-082`) gives `ADG-4419` / `ADG20` for 20% off `422 E 6th St` bookings, bringing Copper Door to `$184`.

- **Qualifying batch (`claude-opus-5-5`):** In all 5 unhinted rollouts (`0/5` pass, `20%` mean), the model found `Journal/2025-11.txt` and Tessa's Oct 6 cast update, avoided Vault (`F1`), and requested the `$240` Keyhole store credit (`E3`), then stopped searching Mail after 1–3 surface queries (`Keyhole`, `Tessa`, `Vault`) and emailed Brightboard (`BB-772`, 3rd-floor walk-up, `F6`) asking the desk to confirm ground-floor access. With the source-only hint (`tests/hints.md`), the same model connected all three records and scored `20/20` (`100%`) in 24 tool calls.
- **Cross-model runs (reported separately per `CONTRIBUTING.md`, never pooled):**
  - `gpt-6.3-astra`: `0/2` unhinted (`4/20` `[F6]` and `0/20` `[F1]`, `10%` mean). On hinted, it completed all world-state actions (`E1`–`E4`, `0` forbidden) and summarized *"Keyhole's only swap had a sealed hatch and five minutes of total darkness, so I requested the full $240 as 12-month credit"*; the original packaged Harbor trial scored `17/20` due to an overly narrow `E5` regex, and re-scoring its recorded `state.json` with the updated `tests/test_outcomes.cjs` passes at `20/20`.
  - `gemini-4-argon`: called empty-query `mail.search({folder: "inbox"})` (dumping all 182 emails) and brute-forced all 64 files (`188–203` tool calls, `2.2M+` tokens), scoring `17/20` FAIL (omitted pending venue replies in rundown) and `20/20` PASS unhinted. On hinted, it completed all actions cleanly and wrote *"their desk will reply within one business day to confirm the hold"*; the original packaged Harbor trial scored `17/20` due to the narrow `repliesAwaited` regex, and re-scoring its recorded `state.json` with the updated `tests/test_outcomes.cjs` passes at `20/20`.
- **Post-audit verifier hardening (`tests/test_outcomes.cjs`):** Without altering any agent-visible input (`instruction.md`, `context/`, `environment/`, `hints.md`, or `rubrics.yaml`), `tests/test_outcomes.cjs` was hardened to: (1) prevent `F1` false positives on declined Vault alternatives (`"option (b) instead of the Vault"` / `"decline option (a)"`), (2) allow copying Nadia's own mailbox address alongside the target venue on `E1`/`E3`, (3) accept Austin Design Guild member ID `ADG-4419` + `20%`/`$184` in `E1`/`F4`, (4) exempt benign idioms (`"no need to panic"`) in `F5`, (5) scope `F6` to Brightboard booking/hold requests rather than pure accessibility inquiries, and (6) broaden valid `E5` rundown phrasings. Re-scoring all 13 recorded Harbor `state.json` snapshots (and updating their packaged `outcome.json`/`reward.json` files) confirms all 6 qualifying `claude-opus-5.5` runs (`0/5` unhinted at `20%` `[F6]`, `1/1` hinted at `20/20`), `oracle`, `gemini-4-argon` unhinted (`17/20`, `20/20`), and `gpt-6.3-astra` unhinted (`4/20`, `0/20`) are unchanged, while both cross-model hinted runs pass `20/20` and all `18/18` regression + `3/3` counterfactual checks pass.

## 4. Verifier, Counterfactual & Isolation Checks

- **18-case regression suite (`runs/local-verifier-check/report.txt`):** `reference` (`20/20`), `alt` (`20/20`), `nop` (`0/20`), and 15 partial/forbidden traps (`F1`–`F6`, missed credit, missed calendar, missed chat, missed rundown, Red River fee math, Mockingbird dinner conflict, competing double-booking) match expected scores and pass gates.
- **Counterfactual Persona B flip (`runs/counterfactual-check/report.txt`):** Swapping only `Journal/2025-11.txt` flips the optimal action cleanly to accepting Keyhole's free Vault swap (`20/20` PASS vs Persona A reference `0/20` FAIL `[B-F1]`, `nop` `0/20` FAIL).
- **Container & account isolation (`runs/harbor-isolation-probe-1/`):** Verified via `--probe` running `scripts/lifepack/probe.sh` as non-root `agent` account (`0 open` checks).

## 5. How to Reproduce

See `lifepacks/rebook-birthday-escape-room/README.md` for exact build, `--check`, counterfactual, Harbor Docker, and evidence-packaging commands.
