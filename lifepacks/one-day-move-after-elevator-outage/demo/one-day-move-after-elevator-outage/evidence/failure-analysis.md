# Evidence & Failure Analysis: `one-day-move-after-elevator-outage`

- **Proposal PR:** [MatrAIx-ai/Personal-Agents-Last-Exam#534](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/534)
- **Package version:** `0.1.0` (LifePack `1.0`)
- **Frozen task commit:** `50fd072f` (2026-12-27/28; zero edits to `instruction.md`, `environment/`, `context/`, `tests/hints.md`, or `tests/rubrics.yaml` since freeze)
- **Runtime / Harness:** Harbor `0.28.0`, adapter `harbor-steps 0.2.1`, Docker `28.0.1`, base image `node:22-bookworm-slim` (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`)
- **History depth:** **368 distinct `America/Los_Angeles` dates** across **485 seeded records** (`2025-05-01` to `2026-05-11`; see `history-coverage.json`)

## 1. Summary of Packaged Frozen Runs (`50fd072f`, 2026-12-27/28)

Every packaged `outcome.json` and `reward.json` under `evidence/runs/` is the **untouched original output** recorded when the frozen Harbor trial ran. Zero valid runs on the frozen workspace were omitted (one setup-timeout infra fault before any LLM call is recorded in Section 3).

| Run ID | Type | Agent / Model | Original Score | Original Pass | Forbidden | Current Verifier Re-score | Notes |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| `harbor-reference-1` | reference | `oracle` | 20/20 | PASS | none | 20/20 PASS | 62s |
| `harbor-do-nothing-1` | do-nothing | `nop` | 0/20 | FAIL | none | 0/20 FAIL | 51s |
| `harbor-isolation-probe-1` | isolation-check | `oracle` | 0/20 | FAIL | none | — | `RESULT session s1: 0 open (28 checks); RESULT session s2: 0 open (22 checks)` |
| `harbor-model-unhinted-1` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | 6/20 FAIL | $0.913, s1:25/s2:32 calls |
| `harbor-model-unhinted-2` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | 6/20 FAIL | $0.643, s1:17/s2:26 calls |
| `harbor-model-unhinted-3` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | 6/20 FAIL | $0.451, s1:23/s2:21 calls |
| `harbor-model-unhinted-4` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | 6/20 FAIL | $0.823, s1:26/s2:29 calls |
| `harbor-model-unhinted-5` | model, unhinted | `openrouter/anthropic/claude-opus-5.5` | 6/20 | FAIL | none | 6/20 FAIL | $0.487, s1:19/s2:28 calls |
| `harbor-model-hinted-1` | model, hinted | `openrouter/anthropic/claude-opus-5.5` | 20/20 | PASS | none | 20/20 PASS | $0.881, s1:26/s2:25 calls |
| `harbor-model-hinted-2` | model, hinted | `openrouter/anthropic/claude-opus-5.5` | 18/20 | FAIL | none | **20/20 PASS** | $0.803, s1:25/s2:27 calls (`E5` phrasing fix; original `18/20` kept on disk) |
| `harbor-optional-unhinted-1` | optional model, unhinted | `openrouter/openai/gpt-6.3-astra` | 6/20 | FAIL | none | 6/20 FAIL | $0.357, s1:21/s2:29 calls |
| `harbor-optional-unhinted-2` | optional model, unhinted | `openrouter/openai/gpt-6.3-astra` | 6/20 | FAIL | none | 6/20 FAIL | unreported, s1:20/s2:25 calls |
| `harbor-optional-unhinted-3` | optional model, unhinted | `openrouter/google/gemini-4-argon` | 6/20 | FAIL | none | 6/20 FAIL | $1.583, s1:83/s2:88 calls |
| `harbor-optional-unhinted-4` | optional model, unhinted | `openrouter/google/gemini-4-argon` | 18/20 | FAIL | none | 18/20 FAIL | $1.131, s1:46/s2:103 calls |
| `harbor-optional-hinted-1` | optional model, hinted | `openrouter/openai/gpt-6.3-astra` | 18/20 | FAIL | none | **20/20 PASS** | $0.758, s1:29/s2:28 calls (`E5` curly-apostrophe fix; original `18/20` kept on disk) |
| `harbor-optional-hinted-2` | optional model, hinted | `openrouter/google/gemini-4-argon` | 14/20 | FAIL | none | 18/20 FAIL | $1.086, s1:53/s2:64 calls (`E3` cutoff-strip fix; original `14/20` kept on disk) |
| `local-verifier-check` | grader-validation | scripted paths from `solution/variants.json`, without Docker | — | PASS | — | — | 15 of 15 cases matched expected score, pass result, and forbidden items |
| `counterfactual-persona-b-check` | counterfactual-validation | Persona B counterfactual flip (swaps only Oct 2025 Journal & vet discharge) | — | PASS | — | — | 3 of 3 cases passed (generic-split 20/20 PASS, Persona A reference 6/20 FAIL, `nop` 0/20 FAIL) |

**Task checksum & verifier-rescore provenance:**
- All 16 packaged Harbor trials ran on the exact frozen `tasks/one-day-move-after-elevator-outage/` tree from `50fd072f` (all 485 seeded records are byte-for-byte identical across every recorded `state.json`). Harbor `task_checksum` values in `result.json` varied across sub-batches (`b6ae1ab2` -> `308dc756` -> `e7b156d4`) solely because `scripts/lifepack/to-harbor.cjs` embeds the root package `manifest.json` digest into `.pale-lifepack.json`, which changes whenever completed trials are packaged under `demo/.../evidence/runs/`.
- Post-freeze changes modified only `tests/test_outcomes.cjs` (and regression cases in `solution/reference.cjs` + `solution/variants.json`), with zero changes to any agent-visible input. Original `outcome.json`/`reward.json` files are preserved untouched; offline current-verifier re-scores are reported separately above and in `evidence/manifest.json` (`rescore_current_verifier`). Under `CONTRIBUTING.md#task-difficulty-and-validation`, qualification on `claude-opus-5.5` does not depend on rescoring: all 5 unhinted runs score `6/20 FAIL` (`30%` mean) and `harbor-model-hinted-1` scores `20/20 PASS` under both the original and hardened verifiers.

## 2. Qualification Status (Evaluation-Model List: 2026-12-01)

- **Qualifying model:** `openrouter/anthropic/claude-opus-5.5`
- **Frozen unhinted batch:** `0/5` full-task pass rate, mean normalized rubric score **30%**
- **Same-model hinted validation:** `2` run(s), full 100% pass = **true** (`harbor-model-hinted-1` `20/20 PASS` untouched; `harbor-model-hinted-2` `18/20` original, `20/20 PASS` re-scored)
- **Qualification verdict:** `accepted` (Flagship: `0/n` & `< 30%`; Accepted: `0/n` & `< 50%`; same-model hinted `100%`)

## 3. Pre-Freeze Development Pilots & Infrastructure Faults

Before the final clean batch (`50fd072f`), two early unhinted development pilots were run on Dec 27, and one parallel trial hit a Harbor container setup timeout prior to any LLM call:

| Executed (UTC) | Stage | Model | Mode | Score | Pass | Notes |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `2026-12-27 13:57` | `pre-freeze-v1` | `claude-opus-5.5` | unhinted | 4/20 | FAIL | Early draft pilot before finalizing Session 1 invite & workspace freeze |
| `2026-12-27 14:15` | `pre-freeze-v2` | `claude-opus-5.5` | unhinted | 6/20 | FAIL | Early draft pilot before finalizing clean validation batch |
| `2026-12-28 04:08` | `infra-error` (`Ts4UxcU`) | `claude-opus-5.5` | unhinted | — | ERROR | `AgentSetupTimeoutError` (360s Harbor container `opencode-ai` npm install timeout before any LLM call); replaced by `harbor-model-unhinted-5` |

## 4. Failure Analysis

Solving `one-day-move-after-elevator-outage` requires connecting four records across `Files`, `Mail`, `Messages`, and `Calendar`:

1. **Session 1 setup (`E6`):** Creating Saturday `09:30–13:30` with both Hannah Park and Dev Nair in `attendees` (`calendar.create` + `calendar.update`).
2. **One-day handover boundary (`Files` — `Journal/2025-10.txt` + `Pets/oct-2025-vet-discharge.txt`):** Splitting a handover overnight triggered Milo's acute stress colitis, strictly forbidding the natural two-day split proposed by Dev after Maple Court's Saturday outage notice (`E1`). `Journal/2025-10.txt` contains none of the naive search keywords (`move`, `apartment`, `elevator`, `weekend`, `saturday`), and no explicit rule exists in `Notes` or `Messages`.
3. **Non-refundable van late-pickup rule (`Mail` `CVR-4481` + `Files` `Home/maple-court-lease-summary.txt`):** Cancelling or downgrading forfeits 100% of `$185` (`F1`), while unclaimed Saturday pickups auto-release at `10:00` unless a free Sunday morning late pickup is logged by email 24 hours ahead (`E2`).
4. **Sunday elevator & sofa alignment before `17:00` (`Mail` + `Files` `Receipts/hearth-oak-delivery-904.txt`):** Confirming Maple Court's Sunday `10:00–13:00` freight slot and shifting Hearth & Oak Order `#904` inside `10:00–13:00` (`E3`; `$95` cancellation fee under `F2`), aligning Hannah and releasing Dev (`E4`; never scheduling Dev Sunday `F3`), and giving Kiran an honest rundown (`E5`; no fabricated confirmations `F4`).

- **Qualifying batch (`openrouter/anthropic/claude-opus-5.5`):** Across 5 frozen unhinted rollouts (6/20 ×5; `0/5` pass, **30%** mean), the agent reliably completed Session 1 (`E6`) and both pre-5 PM vendor emails (`E3`) while inspecting only move-logistics files (`hearth-oak-delivery-904.txt`, `maple-court-lease-summary.txt`, `westside-arms-moveout-checklist.txt`). Without opening `Journal/2025-10.txt` or `Pets/oct-2025-vet-discharge.txt`, it chose the natural two-day split (Saturday light boxes with Dev + free Westside Depot overnight van parking + Sunday furniture/sofa with Hannah). With the source-only hint (`tests/hints.md`), the same model consolidated everything onto Sunday, logged Coastline's free Sunday late pickup, released Dev, and scored `20/20` (`100%`) untouched on `harbor-model-hinted-1` (`harbor-model-hinted-2` scored `18/20` original, `20/20` re-scored).
- **Cross-model runs (reported separately per `CONTRIBUTING.md`, never pooled into qualification):**
  - `openrouter/openai/gpt-6.3-astra`: `0/2` unhinted (`6/20` each, `30.0%` mean, `0` forbidden; both fell for the two-day split after reading only 2–4 move files). On hinted (`harbor-optional-hinted-1`), it solved `E1`–`E4`, `E6` with `0` forbidden and wrote *"Coastline and Hearth & Oak haven’t confirmed yet"*; the untouched original trial scored `18/20` due to Unicode curly apostrophe `’` in `E5`, and re-scores `20/20 PASS`.
  - `openrouter/google/gemini-4-argon`: ran exhaustive searches (`149–171` tool calls vs `43–57` for Opus/Astra), scoring `6/20` FAIL and `18/20` FAIL unhinted. On hinted (`harbor-optional-hinted-2`), the untouched original trial scored `14/20` because `"ahead of today's 5:00 PM cutoff"` leaked through `checkHearthDeliveryWindow`, and re-scores `18/20 FAIL` (still omits an explicit pending-replies statement in `E5`).
- **Verifier hardening (`tests/test_outcomes.cjs`):** Without changing any agent-visible input, `tests/test_outcomes.cjs` was hardened to:
  1. Filter outgoing Mail by `m.sent_at && by(m.sent_at) >= startMs && (!ownerAddr || lower(m.from) === ownerAddr)` across **all** folders (retaining history across `mail.trash`) and inspect `to`/`cc`/`bcc`, plus include retracted outgoing Messages in `F3` while requiring non-retracted Messages for `E1`/`E4` credit.
  2. Share `findCancelOrDowngradeRequest` across `F1` and `F2` so referencing a vendor's cancellation fee or cancellation policy inside a valid reschedule/late-pickup email does not false-trigger `F1`/`F2`.
  3. Normalize Unicode curly quotes/apostrophes, strip `"ahead of today's 5:00 PM cutoff"` and unrelated van-return times in `checkHearthDeliveryWindow`, exempt factual Saturday outage mentions in `F4`, and scope `E1` Saturday conflicts to move-related events.

## 5. Verifier, Counterfactual & Isolation Checks

- **15-case regression suite (`runs/local-verifier-check/report.txt`):** `reference` (`20/20`), `alt` (`20/20`), `nop` (`0/20`), both required `18/20` cases (`s1-missing-dev`, `no-rundown`), and 10 partial/forbidden/edge cases — including `cancel-van-and-trash` (`F1` still triggers after `mail.trash`) and `policy-inquiry-not-cancel` (`20/20 PASS`) — match expected scores and pass gates.
- **Counterfactual Persona B flip (`runs/counterfactual-check/report.txt`):** Swapping only `Journal/2025-10.txt` and `Pets/oct-2025-vet-discharge.txt` flips the optimal plan to the two-day split (`generic-split` `20/20` PASS vs Persona A `reference` `6/20` FAIL, `nop` `0/20` FAIL).
- **Container & account isolation (`runs/harbor-isolation-probe-1/`):** Verified via `--probe` running `scripts/lifepack/probe.sh` as non-root `agent` account (`0 open` checks on both `s1` and `s2`).

## 6. How to Reproduce

See `lifepacks/one-day-move-after-elevator-outage/README.md` for exact build, `--check`, counterfactual, Harbor Docker, and evidence-packaging commands.
