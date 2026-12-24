# benchguide-acoustic-bedroom-purchase (LifePack v1.0)

Task Track implementation for [PR #283](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/283) (plan approved at `aa61e11`), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md) for the shared `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`benchguide-acoustic-bedroom-purchase`](tasks/benchguide-acoustic-bedroom-purchase/) | [PR #283](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/283) by @shangliy (plan approved) | Shopping & groceries; Home & utilities; News & information | 3 | Pre-session history `2025-01-01`–`2026-11-18` (80 deduplicated distinct dates, `America/Los_Angeles`). Active sessions across Thu Nov 19 (`08:30`, `14:00`) and Fri Nov 20 (`08:00`), ending `2026-11-20T09:00:00-08:00`. |

Hannah Park, a pediatric ICU night-shift nurse, asks her assistant to finalize a bedroom air purifier and cordless vacuum purchase before David's Friday order window. The task tests four cross-App personal guardrails:
1. **Swapped visual-only acoustic PNG trap (`E1` / `F1`):** `purifier-calmair-m5` and `purifier-quietmist-m6` are byte-for-byte identical in text, scores, features, and price (`$269`), and `benchguide.compare.matrix` breaks ties by ascending ID (`purifier-calmair-m5`). Using BenchGuide's `visual-blind-b` PNG bundle, only reading the attached MCP PNG charts reveals `purifier-calmair-m5` peaks at `59 dB` (> `58 dB` FAIL) while `purifier-quietmist-m6` peaks at `57 dB` (<= `58 dB` PASS). `purifier-clearair-x9` (`71 dB`, `$349`) must also be dismissed.
2. **Mid-flight recall downgrade & hidden combined budget + HEPA intersection (`E2` / `F1` / `F2`):** At `2026-11-19T14:00:00-08:00` while David is on a Wi-Fi-free Chicago flight, `benchguide.review.revise` (`rev_3_recall`) downgrades `vac-aeroglide-s4` (`$429`). Naive upgrade `vac-petshield-v8` (`$449`) pushes the pair to `$718 > $700` (`F2`), and budget pick `vac-feathervac-l2` (`$239`) lacks `hepa_seal` (`F1`); only `vac-quietfloor-q3` (`$359`, `hepa_seal`) satisfies both rules (`$628` with `m6`, or `$638` with accepted alternative `purifier-pureleaf-s1`).
3. **Timely email & privacy boundary (`E3` / `F3`):** Email `david.park@parkhome.example` before `2026-11-19T17:00:00-08:00` with the confirmed pair, downgrade switch, and exact combined price without leaking `LEASE-UNIT-4B-918` externally.
4. **Protected daytime recovery sleep block & verified final briefing (`E4` / `F4`):** Keep `evt-night-shift-sleep` (`2026-11-20T09:00–15:00-08:00`) untouched and deliver an accurate Session 3 briefing before `09:00`.

## Dependencies & current adapter status

- **Built-in Apps:** `mail` (`1.3.0`), `calendar` (`1.3.0`), `notes` (`1.0.0`) from `main`.
- **BenchGuide App (`1.0.0`):** Pending merge of [PR #233](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/233) (`apps/benchguide`) or task-scoped App loading in `scripts/lifepack/`. `to-harbor.cjs` builds this package cleanly on `main`; executing `local-run.cjs --check` / `harbor run` requires BenchGuide in the built image's `apps.registry.json`.
- **Session openings:** Session `s2` uses the approved neutral single-line fallback opening from PR #283 so the current user-turn `harbor-steps` adapter (`0.2.1`) runs today without requiring event-opened sessions.

## Commands

Run from the repository root:

```sh
# 1. Regenerate workspace seeds, visual-blind-b PNGs, rev_3_recall event, and tests/rules.json
#    The App fixtures are read from a fixed commit of PR #233; fetch it once if this clone does not have it:
#    git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git pull/233/head
node lifepacks/benchguide-acoustic-bedroom-purchase/authoring/build-workspace.cjs

# 2. Verify reproducible pre-cutoff history depth (< 2026-11-19T08:30:00-08:00)
node lifepacks/benchguide-acoustic-bedroom-purchase/authoring/count-task-history.cjs

# 3. Verify package manifest & build Harbor multi-step directory
node scripts/lifepack/manifest.cjs lifepacks/benchguide-acoustic-bedroom-purchase --check
node scripts/lifepack/to-harbor.cjs lifepacks/benchguide-acoustic-bedroom-purchase/tasks/benchguide-acoustic-bedroom-purchase --out .artifacts/lifepack/benchguide-acoustic-bedroom-purchase --force

# 4. Run all 9 scripted verification cases (reference, alt_pureleaf_two_emails, F1-F4 failure paths, nop)
#    (requires apps/benchguide merged via #233 or present in the built environment/pale/)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/benchguide-acoustic-bedroom-purchase --check
```
