# coastal-tidepool-survey (LifePack 1.0, `v0.1.9`)

LifePack 1.0 delivery package for **Coastal Tidepool Survey** (standalone Task Track proposal draft in [authoring/proposal-draft.md](authoring/proposal-draft.md), distinct persona **Miriam Okafor**, `persona:miriam-okafor:v1`, Portland, ME), built for the experimental `harbor-steps` `0.2.1` adapter ([scripts/lifepack/](../../scripts/lifepack/README.md)). The packaging commit recorded in `git log` has a 0-byte task diff (`tasks/` and `authoring/build-workspace.cjs`) relative to frozen evaluation commit `d71aed5d80975aeae75f9e467ac0b7fa35be7966`.

## Task catalog

| Task ID | Persona | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [`coastal-tidepool-survey`](tasks/coastal-tidepool-survey/) | Miriam Okafor (`person-miriam`, `persona:miriam-okafor:v1`) | [proposal-draft.md](authoring/proposal-draft.md) | Weather & outdoors (primary); Social & communities (secondary) | 3 (`s1`, `s2`, `s3`) | Pre-`s1` history on **378 distinct dates** (`2025-01-05..2026-12-03`); `s1` `2026-12-03T18:00-05:00`, `s2` `2026-12-04T11:30-05:00`, `s3` `2026-12-04T17:30-05:00`, end `2026-12-04T23:59-05:00` (`America/New_York`) |

- **7 bound Apps:** Mail `1.3.0` (26 seeded messages across inbox, archive, drafts, and sent), Calendar `1.3.0` (359 events, including Nov 2026 Maine DMR refresher clinics and 3 protected Saturday personal events), Notes `1.0.0` (12), Files `1.0.0` (24 records: 5 folders + 19 plain-text documents, 43 total workspace files ≤ 50), Messages `1.0.0` (19 across 7 conversations), Tasks `1.0.0` (8), Contacts `1.0.0` (9), plus 8 inter-session events (3 Fri AM, 5 Fri PM).
- **History coverage:** **378 distinct pre-`s1` calendar dates** (`2025-01-05` through `2026-12-03` in `America/New_York`, exceeding the 300-date recommendation), deterministically reproduced by `node lifepacks/coastal-tidepool-survey/authoring/build-workspace.cjs` and recorded in [authoring/history-coverage.json](authoring/history-coverage.json) and [demo/coastal-tidepool-survey/evidence/history-coverage.json](demo/coastal-tidepool-survey/evidence/history-coverage.json).
- **Data provenance:** All persona records, addresses (`*.example.test`), NOAA bulletins, permits, equipment logs, service records, and conversations are original invented synthetic data (no real individuals or private records).

## Current validation status — v0.1.9, 31 December

**Minimum ordinary numerical criteria met by the separately frozen GPT-6-Astra 1+1 batch under the faithful current scorer. Maintainer acceptance and current-head container checks remain separate.** This revision faithfully repairs E3/E5 language false negatives and a same-sentence ruled-out-site ellipsis; scenario, rubric points, success gates and hint are unchanged.

- E3 now recognizes explicit coordinated/self-identified current certified or 2026-refreshed DMR leads. Negated, expired or misattributed certifications are still rejected.
- A causal exclusion list preserves its meaning across “Site A ruled out by X; Site B by Y”, while explicit active/backup alternatives still fail.
- E5 accepts an explicit 11:45–11:55 idle period, “warm up” and “10 full minutes”; it rejects absent, negated and wrong-duration warm-up instructions.
- The original seven test groups and 30 new semantic controls pass. Captured states are uniformly regraded, never selectively repaired.

| Actual model / batch | Original final scores | v0.1.9 regrade | Qualification interpretation |
|---|---|---|---|
| GPT-6.2-Astra high, five unhinted + one hinted (Dec31) | Unhinted70,70,85,70,70; hinted70 | Unhinted100,100,100,100,100; hinted100 | Unhinted5/5pass, mean100: difficulty requirement FAIL |
| GPT-6-Astra high, one unhinted + one hinted (Dec31) | Unhinted0; hinted85 under v0.1.8 | Unhinted0; hinted100 after same-sentence exclusion repair | Minimum ordinary numerical criteria pass (0/1,mean0,hinted100); not five-run evidence |
| Historical Gemini-4-Argon, five unhinted (Dec8) | 0,0,15,60,0 | See complete uniform regrade artifact | Does not combine with Carbon hinted results |
| Historical hinted requests labelled Argon | Actual returned model Gemini-4-Carbon in all three attempts; two infra timeouts and one completed100 | All attempts retained | Not an Argon same-model hint validation; Carbon is not automatically roster-equivalent |

[Complete Dec31 synthetic states, public tool/assistant transcripts, model/configuration receipts and frozen protocol](demo/coastal-tidepool-survey/evidence/codex-gpt62-20261231/) are included. Reasoning events were discarded by the driver and are not exported. This was a local non-Docker simulation bridged to the official signed-in Codex app-server, **not** a fresh Harbor/Docker run. Exact acknowledged model ID is recorded with fallback disabled; a separate backend build is not asserted. All18sessions and all6rollouts are retained. Historical evidence and old scores remain unchanged. The separately frozen GPT-6 minimum batch and both reproducible drivers are in `evidence/codex-gpt6-20261231/`.

GPT-6-Astra is on the December1 official roster. Its single unhinted run genuinely selects the wrong site. Its hinted run correctly excludes the other sites; the old85was a false negative for “Two Lights ruled out by swell; Kettle by height; Fort Williams by only35minutes”. The current parser preserves that same-sentence elliptical exclusion and still rejects genuine active/backup alternatives. The approved task, hint, weights and success gates did not change; all32captured states across both new models and historical runs are uniformly regraded. These are saved-state evaluations, not newly generated v0.1.9model runs. All original results and infrastructure failures remain, with no pooling between models. A materially revised scenario would need a new complete frozen validation batch; raising difficulty by retaining false negatives or banning valid solutions is not permitted.

### Measured Resource Usage (Frozen `v0.1.9`)

- **Unhinted (`n=5`):** mean **`1,131,626`** total tokens/run (`825,690`–`1,554,344`), mean **`605.4s`** wall-clock/run (`480.2s`–`767.6s`).
- **Hinted (`n=1`):** **`949,571`** total tokens, **`580.3s`** wall-clock.

## Environment & Docker / Harbor `0.27.0` Disclosure

- **Local authoring harness:** All `gemini-4-argon` model runs above executed via the local non-Docker `pale-mcp` stdio harness (`google-genai 2.23.0`, `client.vertexai=False`, `generate_content_stream`, `HttpOptions(timeout=180_000)`) on Linux `x86_64` with Node `v22.23.5` (Docker and Harbor are not installed locally on the authoring host).
- **Prior real Docker + Harbor `0.27.0` CI verification:** A real containerized Docker + Harbor `0.27.0` smoke CI run on an earlier frozen iteration (`v0.1.4`, `7b1baa8`) passed **100% GREEN** in `4m 34s` across Node 18 and Node 22 (`oracle=100/100`, `nop=0/100`, `--probe` `0` open findings, `s1=30`, `s2=27`, `s3=22`): [GitHub Actions Run `47801351055`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/47801351055).
- **Pending for `v0.1.7`:** A fresh containerized Docker + Harbor `0.27.0` fork CI run (`oracle`, `nop`, `--probe`) for `v0.1.7` (`5f7b1ae` / `v0.1.9`) is pending prior to PR submission.
- **Adapter note (`harbor-steps` `0.2.1`):** `task.toml` uses Harbor `schema_version = "1.4"` and inline table `authors = [{ name = "Xin (Lucas) Yu", email = "xmy5152@psu.edu" }]` so Harbor `0.27.0` validates `task.toml` cleanly across all three generated modes (unhinted, `--hinted`, `--probe`).

## Reproducible Local Commands (Node 22 + Harbor `0.27.0`)

```bash
# 1. Regenerate deterministic workspace & run exhaustive CSP + zero-leak checks
node lifepacks/coastal-tidepool-survey/authoring/build-workspace.cjs

# 2. Verify package manifest & unit tests
node scripts/lifepack/manifest.cjs lifepacks/coastal-tidepool-survey --check
node --test lifepacks/coastal-tidepool-survey/authoring/test_outcomes.test.cjs
node --test tests/lifepack/*.test.cjs

# 3. Build Harbor task directories (unhinted, hinted, probe)
node scripts/lifepack/to-harbor.cjs lifepacks/coastal-tidepool-survey/tasks/coastal-tidepool-survey --out .artifacts/lifepack/coastal-tidepool-survey --force
node scripts/lifepack/to-harbor.cjs lifepacks/coastal-tidepool-survey/tasks/coastal-tidepool-survey --out .artifacts/lifepack/coastal-tidepool-survey.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/coastal-tidepool-survey/tasks/coastal-tidepool-survey --out .artifacts/lifepack/coastal-tidepool-survey.probe --probe --force

# 4. Run 23-case local adversarial verifier suite (reference, alt, F1-F3, 16 ablations, nop)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/coastal-tidepool-survey --check

# 5. Containerized Harbor 0.27.0 checks (on a Docker-enabled host or GitHub Actions)
harbor run --path .artifacts/lifepack/coastal-tidepool-survey --agent oracle
harbor run --path .artifacts/lifepack/coastal-tidepool-survey --agent nop
harbor run --path .artifacts/lifepack/coastal-tidepool-survey.probe --agent oracle
```
