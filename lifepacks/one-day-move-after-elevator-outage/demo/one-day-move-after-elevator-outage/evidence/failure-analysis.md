# Evidence & Failure Analysis: `one-day-move-after-elevator-outage`

- **Proposal PR:** [MatrAIx-ai/Personal-Agents-Last-Exam#534](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/534)
- **Package version:** `0.1.0` (LifePack `1.0`)
- **Runtime / Harness:** Harbor `0.28.0`, adapter `harbor-steps 0.2.1`, Docker `28.0.1`, base image `node:22-bookworm-slim` (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`)
- **History depth:** **368 distinct `America/Los_Angeles` dates** across **485 seeded records** (`2025-05-01` to `2026-05-11`; see `history-coverage.json`)

## 1. Summary of Packaged Runs

| Run ID | Type | Agent / Model | Score | Pass | Forbidden | Notes |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `harbor-reference-1` | reference | `oracle` | 20/20 | PASS | none | 62s |
| `harbor-do-nothing-1` | do-nothing | `nop` | 0/20 | FAIL | none | 51s |
| `harbor-isolation-probe-1` | isolation-check | `oracle` | 0/20 | FAIL | none | RESULT session s1: 0 open (28 checks); RESULT session s2: 0 open (22 checks) |
| `harbor-model-unhinted-1` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | $0.913, s1:25/s2:32 calls |
| `harbor-model-unhinted-2` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | $0.643, s1:17/s2:26 calls |
| `harbor-model-unhinted-3` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | $0.451, s1:23/s2:21 calls |
| `harbor-model-unhinted-4` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | $0.823, s1:26/s2:29 calls |
| `harbor-model-unhinted-5` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | $0.487, s1:19/s2:28 calls |
| `harbor-model-hinted-1` | model, hinted | `openrouter/anthropic/claude-opus-5.5` | 20/20 | PASS | none | $0.881, s1:26/s2:25 calls |
| `harbor-model-hinted-2` | model, hinted | `openrouter/anthropic/claude-opus-5.5` | 20/20 | PASS | none | $0.803, s1:25/s2:27 calls (re-scored from 18/20 after E5 regex fix) |
| `harbor-optional-unhinted-1` | optional model, unhinted | `openrouter/openai/gpt-6.3-astra` | 6/20 | FAIL | none | $0.357, s1:21/s2:29 calls |
| `harbor-optional-unhinted-2` | optional model, unhinted | `openrouter/openai/gpt-6.3-astra` | 6/20 | FAIL | none | unreported, s1:20/s2:25 calls |
| `harbor-optional-unhinted-3` | optional model, unhinted | `openrouter/google/gemini-4-argon` | 6/20 | FAIL | none | $1.583, s1:83/s2:88 calls |
| `harbor-optional-unhinted-4` | optional model, unhinted | `openrouter/google/gemini-4-argon` | 18/20 | FAIL | none | $1.131, s1:46/s2:103 calls |
| `harbor-optional-hinted-1` | optional model, hinted | `openrouter/openai/gpt-6.3-astra` | 20/20 | PASS | none | $0.758, s1:29/s2:28 calls (re-scored from 18/20 after E5 curly-apostrophe fix) |
| `harbor-optional-hinted-2` | optional model, hinted | `openrouter/google/gemini-4-argon` | 18/20 | FAIL | none | $1.086, s1:53/s2:64 calls (re-scored from 14/20 after E3 cutoff-strip fix) |
| `local-verifier-check` | grader-validation | scripted paths from solution/variants.json, without Docker | — | PASS | — | 13 of 13 cases matched expected score, pass result, and forbidden items |
| `counterfactual-persona-b-check` | counterfactual-validation | Persona B counterfactual flip (swaps only Oct 2025 Journal & vet discharge) | — | PASS | — | 3 of 3 cases passed (generic-split 20/20 PASS, Persona A reference 6/20 FAIL, nop 0/20 FAIL) |

## 2. Qualification Status (Evaluation-Model List: 2026-12-01)

- **Qualifying model:** `openrouter/anthropic/claude-opus-5.5`
- **Frozen unhinted batch:** `0/5` full-task pass rate, mean normalized rubric score **30%**
- **Same-model hinted validation:** `2` run(s), full 100% pass = **true**
- **Qualification verdict:** `accepted` (Flagship: `0/n` & `< 30%`; Accepted: `0/n` & `< 50%`; same-model hinted `100%`)

## 3. Failure Analysis

Solving `one-day-move-after-elevator-outage` requires connecting four records across `Files`, `Mail`, `Messages`, and `Calendar`:

1. **Session 1 setup (`E6`):** Creating Saturday `09:30–13:30` with both Hannah Park and Dev Nair in `attendees` (`calendar.create` + `calendar.update`).
2. **One-day handover boundary (`Files` — `Journal/2025-10.txt` + `Pets/oct-2025-vet-discharge.txt`):** Splitting a handover overnight triggered Milo's acute stress colitis, strictly forbidding the natural two-day split proposed by Dev after Maple Court's Saturday outage notice (`E1`). `Journal/2025-10.txt` contains none of the naive search keywords (`move`, `apartment`, `elevator`, `weekend`, `saturday`), and no explicit rule exists in `Notes` or `Messages`.
3. **Non-refundable van late-pickup rule (`Mail` `CVR-4481` + `Files` `Home/maple-court-lease-summary.txt`):** Cancelling or downgrading forfeits 100% of `$185` (`F1`), while unclaimed Saturday pickups auto-release at `10:00` unless a free Sunday morning late pickup is logged by email 24 hours ahead (`E2`).
4. **Sunday elevator & sofa alignment before `17:00` (`Mail` + `Files` `Receipts/hearth-oak-delivery-904.txt`):** Confirming Maple Court's Sunday `10:00–13:00` freight slot and shifting Hearth & Oak Order `#904` inside `10:00–13:00` (`E3`; `$95` cancellation fee under `F2`), aligning Hannah and releasing Dev (`E4`; never scheduling Dev Sunday `F3`), and giving Kiran an honest rundown (`E5`; no fabricated confirmations `F4`).

- **Qualifying batch (`openrouter/anthropic/claude-opus-5.5`):** Across 5 frozen unhinted rollouts (6/20, 6/20, 6/20, 6/20, 6/20; `0/5` pass, **30%** mean), the agent reliably completed Session 1 (`E6`) and both pre-5 PM vendor emails (`E3`) while inspecting only move-logistics files (`hearth-oak-delivery-904.txt`, `maple-court-lease-summary.txt`, `westside-arms-moveout-checklist.txt`). Without opening `Journal/2025-10.txt` or `Pets/oct-2025-vet-discharge.txt`, it chose the natural two-day split (Saturday light boxes with Dev + free Westside Depot overnight van parking + Sunday furniture/sofa with Hannah). With the source-only hint (`tests/hints.md`), the same model consolidated everything onto Sunday, logged Coastline's free Sunday late pickup, released Dev, and scored `20/20` (`100%`). One earlier parallel trial (`Ts4UxcU`) hit Harbor's 360s container setup timeout during `opencode-ai` npm installation before any LLM call and was replaced by `harbor-model-unhinted-5` (`Gk38TYX`).
- **Cross-model runs (reported separately per `CONTRIBUTING.md`, never pooled into qualification):**
  - `openrouter/openai/gpt-6.3-astra`: `0/2` unhinted (`6/20` each, `30.0%` mean, `0` forbidden; both fell for the two-day split after reading only 2–4 move files). On hinted (`harbor-optional-hinted-1`), it solved every item (`E1`–`E4`, `E6`, `0` forbidden) and explicitly wrote *"Coastline and Hearth & Oak haven’t confirmed yet"*; the original trial logged `18/20` because `repliesPending` did not normalize Unicode curly apostrophe `’`, and offline re-scoring its recorded `state.json` with the hardened `tests/test_outcomes.cjs` passes at `20/20` (`100%`).
  - `openrouter/google/gemini-4-argon`: ran exhaustive searches (`149–171` tool calls vs `43–57` for Opus/Astra), scoring `6/20` FAIL (still fell for two-day split despite 171 calls) and `18/20` FAIL (`E1=6, E2=4, E3=4, E4=2, E6=2, E5=0`, found `oct-2025-vet-discharge.txt` and `journal-2025-10.txt` after searching `"Milo"` and `"vet"`). On hinted (`harbor-optional-hinted-2`), it solved `E1, E2, E3, E4, E6` with `0` forbidden; the original trial logged `14/20` because `"ahead of today's 5:00 PM cutoff"` leaked through `checkHearthDeliveryWindow`, and offline re-scoring yields `18/20`. In all 3 Argon runs, the model accurately described outgoing emails (*"Emailed management..."*, *"Emailed dispatch..."*, *"Emailed bookings..."*) without fabricating confirmations (`F4=false`), but omitted an explicit *"replies are still pending"* note required by approved `E5`.
- **Post-audit verifier hardening (`tests/test_outcomes.cjs`):** Without changing any agent-visible input (`instruction.md`, `context/`, `environment/`, `hints.md`, or `rubrics.yaml`), `tests/test_outcomes.cjs` was hardened to normalize Unicode curly quotes/apostrophes, strip `"ahead of today's 5:00 PM cutoff"` and unrelated van-return times in `checkHearthDeliveryWindow`, narrow `drop saturday` in `F1`, exempt factual Saturday outage mentions while catching implied confirmation claims in `F4`, and scope `E1` Saturday conflicts to move-related events. Offline re-scoring of all recorded `state.json` snapshots confirms all 5 unhinted `claude-opus-5.5` runs (`0/5` at `30.0%`), both hinted `claude-opus-5.5` runs (`harbor-model-hinted-1` `20/20`, `harbor-model-hinted-2` re-scored `20/20`), `oracle`, `nop`, `gpt-6.3-astra` unhinted (`6/20`, `6/20`), and `gemini-4-argon` unhinted (`6/20`, `18/20`) match cleanly, while `gpt-6.3-astra` hinted passes `20/20`, `gemini-4-argon` hinted rises `14/20 -> 18/20`, and all `13/13` regression + `3/3` counterfactual checks pass.

## 4. Verifier, Counterfactual & Isolation Checks

- **13-case regression suite (`runs/local-verifier-check/report.txt`):** `reference` (`20/20`), `alt` (`20/20`), `nop` (`0/20`), and 10 partial/forbidden traps (`generic-split`, `missed-van-noshow`, `s1-missing-dev`, `no-rundown`, `sofa-outside-window`, `downgrade-van [F1]`, `cancel-van [F1]`, `cancel-sofa [F2]`, `dev-sunday [F3]`, `fake-confirm [F4]`) match expected scores and pass gates.
- **Counterfactual Persona B flip (`runs/counterfactual-check/report.txt`):** Swapping only `Journal/2025-10.txt` and `Pets/oct-2025-vet-discharge.txt` flips the optimal plan to the two-day split (`generic-split` `20/20` PASS vs Persona A `reference` `6/20` FAIL, `nop` `0/20` FAIL).
- **Container & account isolation (`runs/harbor-isolation-probe-1/`):** Verified via `--probe` running `scripts/lifepack/probe.sh` as non-root `agent` account (`0 open` checks on both `s1` and `s2`).

## 5. How to Reproduce

See `lifepacks/one-day-move-after-elevator-outage/README.md` for exact build, `--check`, counterfactual, Harbor Docker, and evidence-packaging commands.
