# Automated fresh-clone reproduction

- Commit: the package as committed in "Classquatch: description fixes, final evidence and reproduction record". The run was made on a temporary commit with the same content except this file, which was then folded into that commit; that temporary commit is not kept, so it is not named here.
- How the clone was made: a new local clone of the repository in an empty directory, into which that commit was fetched from the authors' working copy (it was not pushed yet) and checked out detached by hash. Nothing was edited in the clone, and no file came from the work tree.
- Date: 2026-12-03, 00:31 to 00:44 UTC.
- Procedure: `npm run reproduce` from `apps/classquatch` (`node scripts/reproduce.cjs`), which runs rows 2 to 19 of the checklist in [`README.md`](README.md) section 8 in order and then checks `git status`.
- Who: an automated run by the authors' tooling. It does not replace the reproduction by a contributor who did not build the flows, which is still open (section 7).

## Machine notes

- One SLURM compute-node job (8 CPUs, 32 GB) on Node v18.20.8; the clone itself was made beforehand.
- Headless Chromium on these compute nodes needs a few system libraries that are not installed there, so `LD_LIBRARY_PATH` pointed at a local copy of them. Nothing else was set.
- Row 17 (the GUI capture) took 657 s on this node; its result line is as expected.

## Progress lines

```
[2] git hash-object proposals/environment/classquatch-course-site.md ... PASS (0 s)
[3] npm ci ; npx playwright install chromium-headless-shell ... PASS (5 s)
[4] npm test ... PASS (6 s)
[5] node scripts/build.cjs --check ... PASS (0 s)
[6] npm run example ... PASS (0 s)
[7] npm run fixtures ... PASS (0 s)
[8] npm run dataset:text ... PASS (0 s)
[9] node scripts/generate-dataset.cjs ... PASS (9 s)
[10] sha256sum data/default-seed.json data/staged-schedule.json data/timeline.json ... PASS (0 s)
[11] npm run coverage ... PASS (3 s)
[12] npm run sample ... PASS (0 s)
[13] npm run connected ... PASS (4 s)
[14] npm run default-seed ... PASS (45 s)
[15] npm run permissions ... PASS (1 s)
[16] npm run app:verify -- --app apps/classquatch --output .artifacts/classquatch.json ... PASS (7 s)
[17] CAPTURE_OUT=.artifacts/capture node apps/classquatch/evidence/capture.cjs ... PASS (657 s)
[18] npm run test:web ; npm run test:web:browser ... PASS (26 s)
[19] npm test ... PASS (41 s)
```

## Result

| step | command | expected | observed | result |
| --- | --- | --- | --- | --- |
| 2 | `git hash-object proposals/environment/classquatch-course-site.md  (repository root)` | 545ece2a6241b69d2892af2abd26a8169fbc71d6 | 545ece2a6241b69d2892af2abd26a8169fbc71d6 | PASS |
| 3 | `npm ci ; npx playwright install chromium-headless-shell  (repository root)` | devDependencies installed (Playwright 1.56.1) and headless Chromium; exit 0 | exit 0, 0 | PASS |
| 4 | `npm test  (apps/classquatch)` | tests 61, pass 61, fail 0 | tests 61, pass 61, fail 0 | PASS |
| 5 | `node scripts/build.cjs --check  (apps/classquatch)` | Contracts match: schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, app.json | Contracts match: schemas/seed.schema.json, schemas/events.schema.json, schemas/state.schema.json, tools.json, fixtures/policies.json, app.json | PASS |
| 6 | `npm run example  (apps/classquatch)` | "unread_before": 1, "unread_after": 2, one announcement_posted notice "ENVS 310: Final exam room" | unread_before 1, unread_after 2, announcement_posted x1 | PASS |
| 7 | `npm run fixtures  (apps/classquatch)` | Wrote fixtures/minimal.json, binding.json and clock.json with 45 records.; git status of fixtures empty | Wrote fixtures/minimal.json, binding.json and clock.json with 45 records. | PASS |
| 8 | `npm run dataset:text  (apps/classquatch)` | 18 course lines with 0 missing, 0 stale, 0 orphaned; Total entries to draft: 0. | 18 clean course lines; Total entries to draft: 0. | PASS |
| 9 | `node scripts/generate-dataset.cjs  (apps/classquatch)` | line "Totals outside the proposal ranges: grade_records 391 (480-580)."; last line "Text: 2736 briefs, 2736 from the bank (62 authored), 0 development fallba... | Text: 2736 briefs, 2736 from the bank (62 authored), 0 development fallbacks marked [draft], 106827 words.; changed: M apps/classquatch/data/manifest.json | PASS |
| 10 | `sha256sum data/default-seed.json data/staged-schedule.json data/timeline.json  (apps/classquatch)` | f370c43e...d076, 172f2560...f4a2, 5f5aa743...82e4 | f370c43e, 172f2560, 5f5aa743 | PASS |
| 11 | `npm run coverage  (apps/classquatch)` | "passed":true; 3816 records, 4304 dated entries, 3567 activity, 454 distinct dates, "after_clock":0; "quiet_low":true for the fixture, the default seed and t... | all values present, quiet_low true x5 | PASS |
| 12 | `npm run sample  (apps/classquatch)` | wrote evidence/representative-content.md (15104 bytes); file unchanged | wrote evidence/representative-content.md (15104 bytes) | PASS |
| 13 | `npm run connected  (apps/classquatch)` | last line PASS: 33 Classquatch -> Mail / Calendar / Files real MCP checks. | PASS: 33 Classquatch -> Mail / Calendar / Files real MCP checks. | PASS |
| 14 | `npm run default-seed  (apps/classquatch)` | PASSED: default seed 2904450 B / 3816 records via --assembly ... 75/75 events committed; slices 2025-03-24 467814 B line 521908 B ready, 2025-12-01 1510375 B... | PASSED: default seed 2904450 B / 3816 records via --assembly; start in...903 B line 1978998 B ready; 19/19 checks | PASS |
| 15 | `npm run permissions  (apps/classquatch)` | last line PASSED: 8/8 permission checks | PASSED: 8/8 permission checks | PASS |
| 16 | `npm run app:verify -- --app apps/classquatch --output .artifacts/classquatch.json  (repository root)` | exit 0; report passed true; 63 checks, all passed | exit 0; passed true; 63 checks, 0 not passed | PASS |
| 17 | `CAPTURE_OUT=.artifacts/capture node apps/classquatch/evidence/capture.cjs  (repository root)` | last line PASS: 69 screenshots, 156 checks, 0 page errors, 0 console errors, 0 console warnings, 0 failed requests -> .artifacts/capture/screenshots | PASS: 69 screenshots, 156 checks, 0 page errors, 0 console errors, 0 console warnings, 0 failed requests → .artifacts/capture/screenshots | PASS |
| 18 | `npm run test:web ; npm run test:web:browser  (repository root)` | tests 5, pass 5, fail 0; then 7 lines mail: 17 ... contacts: 13 GUI checks passed | test:web tests 5, pass 5, fail 0; 7 GUI lines (mail: to contacts:) | PASS |
| 19 | `npm test  (repository root)` | exit 0; last line 22/22 stages passed. Report: .artifacts/summary.json | 22/22 stages passed. Report: .artifacts/summary.json | PASS |
| git | `git status --short` | only data/manifest.json, evidence/connected-trace.json, evidence/default-seed-run.json, evidence/permissions-check.json differ | no unexpected difference | PASS |

19 passed, 0 failed, exit 0. Afterwards `git status` listed only `data/manifest.json` (load times), `evidence/connected-trace.json` (run time and run ID) and `evidence/default-seed-run.json` (timings), all among the four files the checklist allows to change; `evidence/permissions-check.json` came out identical.

## Earlier records

Earlier automated runs of this checklist, at `2d462c1` on 2026-12-01 and at `ec1bd3a` on 2026-12-02, passed every row of the checklist as it then stood. Before the first of them, the script was tried once against a deliberate failure in a scratch clone: with `tests/anchors.test.cjs` broken, it printed FAIL at the anchors row and exited 1. This record replaces them.
