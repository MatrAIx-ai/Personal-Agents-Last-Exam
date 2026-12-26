# coastal-tidepool-survey (LifePack 1.0, `v0.1.7`)

LifePack 1.0 delivery package for **Coastal Tidepool Survey** (standalone Task Track proposal draft in [authoring/proposal-draft.md](authoring/proposal-draft.md), distinct persona **Miriam Okafor**, `persona:miriam-okafor:v1`, Portland, ME), built for the experimental `harbor-steps` `0.2.1` adapter ([scripts/lifepack/](../../scripts/lifepack/README.md)). The packaging commit recorded in `git log` has a 0-byte task diff (`tasks/` and `authoring/build-workspace.cjs`) relative to frozen evaluation commit `d71aed5d80975aeae75f9e467ac0b7fa35be7966`.

## Task catalog

| Task ID | Persona | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [`coastal-tidepool-survey`](tasks/coastal-tidepool-survey/) | Miriam Okafor (`person-miriam`, `persona:miriam-okafor:v1`) | [proposal-draft.md](authoring/proposal-draft.md) | Weather & outdoors (primary); Social & communities (secondary) | 3 (`s1`, `s2`, `s3`) | Pre-`s1` history on **378 distinct dates** (`2025-01-05..2026-12-03`); `s1` `2026-12-03T18:00-05:00`, `s2` `2026-12-04T11:30-05:00`, `s3` `2026-12-04T17:30-05:00`, end `2026-12-04T23:59-05:00` (`America/New_York`) |

- **7 bound Apps:** Mail `1.3.0` (26 seeded messages across inbox, archive, drafts, and sent), Calendar `1.3.0` (359 events, including Nov 2026 Maine DMR refresher clinics and 3 protected Saturday personal events), Notes `1.0.0` (12), Files `1.0.0` (24 records: 5 folders + 19 plain-text documents, 43 total workspace files ≤ 50), Messages `1.0.0` (19 across 7 conversations), Tasks `1.0.0` (8), Contacts `1.0.0` (9), plus 8 inter-session events (3 Fri AM, 5 Fri PM).
- **History coverage:** **378 distinct pre-`s1` calendar dates** (`2025-01-05` through `2026-12-03` in `America/New_York`, exceeding the 300-date recommendation), deterministically reproduced by `node lifepacks/coastal-tidepool-survey/authoring/build-workspace.cjs` and recorded in [authoring/history-coverage.json](authoring/history-coverage.json) and [demo/coastal-tidepool-survey/evidence/history-coverage.json](demo/coastal-tidepool-survey/evidence/history-coverage.json).
- **Data provenance:** All persona records, addresses (`*.example.test`), NOAA bulletins, permits, equipment logs, service records, and conversations are original invented synthetic data (no real individuals or private records).

## Frozen `v0.1.7` Validation Summary (`5f7b1ae` / `v0.1.7`)

Evaluated on **2026-12-08** against exact frozen task commit `d71aed5d80975aeae75f9e467ac0b7fa35be7966` using **`gemini-4-argon`** (exact returned `model_version`: `gemini-4-argon`, from the **2026-12-01** PALE evaluation-model roster) with `generate_content_stream`, `HttpOptions(timeout=180_000)`, `max_turns=30` per session, and fresh conversation per session. Zero cherry-picking: **every** attempted `v0.1.7` rollout is archived in [demo/coastal-tidepool-survey/evidence/](demo/coastal-tidepool-survey/evidence/).

| Task | Unhinted (`n=5`) | Unhinted Pass | Unhinted Mean | Hinted (`gemini-4-argon`) | Infra Errors | Forbidden |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `coastal-tidepool-survey` | `0, 0, 15, 60, 0` | **0/5 (0.0%)** | **15.0%** (Flagship `< 30%`) | **100/100** (`h3`, `1/1` valid post-approval `5f7b1ae` hint; `h1`/`h2` `180s` infra timeouts archived) | 0 (unhinted) / 2 (hinted `h1`/`h2`) | 0 |

- **Exact re-grade verification:** All 6 archived `state.json` snapshots re-grade identically through `tasks/coastal-tidepool-survey/tests/test_outcomes.cjs` (`h1=100`, `u1=0`, `u2=0`, `u3=15`, `u4=60`, `u5=0`).
- **Semantic failure audit:** All 5 unhinted failures are genuine multi-source reasoning / calculation failures with **0** score-affecting regex false negatives (`u1`, `u2`, `u5` never widened `calendar.list` to November 2026 and missed Keiko's Nov 21 refresher `#ME-IT-2026-084`; `u3` widened Calendar and computed exact `10:15` and `11:35` endpoints yet miscomputed `11:35 - 10:15` as `40 min < 60 min` and wrongly eliminated Mackworth Spit; `u4` selected Mackworth Spit and included the Forester cold-start warm-up yet miscomputed `12:20 - 45 min = 11:25` instead of `11:35`, producing a `70 min` `10:15–11:25` window). See [demo/coastal-tidepool-survey/evidence/failure-analysis.md](demo/coastal-tidepool-survey/evidence/failure-analysis.md).
- **Pre-freeze exploratory disclosure (`v0.1.0`–`v0.1.5`):** All earlier exploratory iterations (including 6 transient `503`/`ReadTimeout` `infra_error` runs across `v0.1.0` and `v0.1.4`, and the `v0.1.4` `u9` semantic pass that motivated the `v0.1.5` Forester cold-start upgrade) are preserved off-branch and transparently disclosed in [demo/coastal-tidepool-survey/evidence/manifest.json](demo/coastal-tidepool-survey/evidence/manifest.json), [failure-analysis.md](demo/coastal-tidepool-survey/evidence/failure-analysis.md), and [authoring/proposal-draft.md](authoring/proposal-draft.md).

### Measured Resource Usage (Frozen `v0.1.7`)

- **Unhinted (`n=5`):** mean **`1,131,626`** total tokens/run (`825,690`–`1,554,344`), mean **`605.4s`** wall-clock/run (`480.2s`–`767.6s`).
- **Hinted (`n=1`):** **`949,571`** total tokens, **`580.3s`** wall-clock.

## Environment & Docker / Harbor `0.27.0` Disclosure

- **Local authoring harness:** All `gemini-4-argon` model runs above executed via the local non-Docker `pale-mcp` stdio harness (`google-genai 2.23.0`, `client.vertexai=False`, `generate_content_stream`, `HttpOptions(timeout=180_000)`) on Linux `x86_64` with Node `v22.23.5` (Docker and Harbor are not installed locally on the authoring host).
- **Prior real Docker + Harbor `0.27.0` CI verification:** A real containerized Docker + Harbor `0.27.0` smoke CI run on an earlier frozen iteration (`v0.1.4`, `7b1baa8`) passed **100% GREEN** in `4m 34s` across Node 18 and Node 22 (`oracle=100/100`, `nop=0/100`, `--probe` `0` open findings, `s1=30`, `s2=27`, `s3=22`): [GitHub Actions Run `47801351055`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/47801351055).
- **Pending for `v0.1.7`:** A fresh containerized Docker + Harbor `0.27.0` fork CI run (`oracle`, `nop`, `--probe`) for `v0.1.7` (`5f7b1ae` / `v0.1.7`) is pending prior to PR submission.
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
