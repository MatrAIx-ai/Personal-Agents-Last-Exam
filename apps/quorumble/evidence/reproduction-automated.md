# Automated fresh-clone reproduction

- **Commit:** `41bbba5466e6bb5dba71aa3a9c8f127a45a097f6`, the branch head when the runs started.
  - Each run used its own new, empty clone of `https://github.com/fatday/Personal-Agents-Last-Exam.git`, checked out by hash.
  - Nothing was edited in either clone, and no file came from another work tree.
- **Date:** 2026-12-03.
- **Procedure:** `npm run reproduce` from `apps/quorumble` (the same as `node apps/quorumble/scripts/reproduce.cjs`). It runs rows 2 to 19 of the checklist in [`README.md`](README.md) §7, in order, and finishes by checking `git status`.
  - Each run wrote only to `.artifacts/reproduce/<time>/`, which git ignores. `git status` was empty in both clones before and after.
- **Who:** an automated run by the authors' tooling. It does not replace the reproduction by a contributor who did not build the flows, which is still open (§6).

## Machine notes

- Linux. Node v18.20.8 for one run, v22.23.5 for the other. The machine had no system Chromium libraries, so `LD_LIBRARY_PATH` pointed at a local copy of them; nothing else was set.
- **Rerun on Node 22.23.5.** The first Node 22.23.5 run shared a busy machine with the Node 18.20.8 run.
  - It passed rows 2 to 17 and row 19.
  - Row 18 failed in 2 of the repository's 22 runtime stages ("session-time" and "core-business-and-mcp"). Both failed on an MCP `initialize` timeout, and that row took 339 s against about 40 s otherwise.
  - The run below is a second Node 22.23.5 run in a new clone of the same commit, with nothing else running. It passed every row.

## Progress lines

Node v18.20.8 (2026-12-03, 19:02 to 19:37 UTC):

```
[2] git hash-object proposals/environment/quorumble.md ... PASS (0 s)
[3] npm ci ; npx playwright install chromium-headless-shell ... PASS (8 s)
[4] npm test ... PASS (2 s)
[5] node scripts/build.cjs --check ... PASS (0 s)
[6] npm run example ... PASS (0 s)
[7] cp -R apps/quorumble "$OUT/quorumble" ... PASS (2 s)
[8] npm run fixtures ... PASS (1 s)
[9] node scripts/text-status.cjs --strict ... PASS (0 s)
[10] node scripts/generate-dataset.cjs --require-text ... PASS (6 s)
[11] node scripts/slice-seed.cjs --clock 2026-01-15T08:30:00-06:00 --out "$OUT/slice-2026-01-15.json" (+2 more) ... PASS (3 s)
[12] node scripts/coverage-report.cjs --out "$OUT/coverage" ... PASS (3 s)
[13] node examples/connected.cjs "$OUT/connected-trace.json" ... PASS (5 s)
[14] node examples/default-seed.cjs "$OUT/default-seed-run.json" ... PASS (99 s)
[15] node examples/permissions-check.cjs "$OUT/permissions-check.json" ... PASS (1 s)
[16] npm run app:verify -- --app apps/quorumble --with examples/apps/mail --output "$OUT/app-verify.json" ... PASS (4 s)
[17] CAPTURE_OUT="$OUT/capture" node apps/quorumble/evidence/capture.cjs ... PASS (1879 s)
[18] npm test ... PASS (74 s)
[19] git status --short ... PASS (2 s)
18 passed, 0 failed.
```

Node v22.23.5 (2026-12-03, 19:38 to 20:02 UTC):

```
[2] git hash-object proposals/environment/quorumble.md ... PASS (0 s)
[3] npm ci ; npx playwright install chromium-headless-shell ... PASS (7 s)
[4] npm test ... PASS (2 s)
[5] node scripts/build.cjs --check ... PASS (0 s)
[6] npm run example ... PASS (0 s)
[7] cp -R apps/quorumble "$OUT/quorumble" ... PASS (1 s)
[8] npm run fixtures ... PASS (0 s)
[9] node scripts/text-status.cjs --strict ... PASS (0 s)
[10] node scripts/generate-dataset.cjs --require-text ... PASS (5 s)
[11] node scripts/slice-seed.cjs --clock 2026-01-15T08:30:00-06:00 --out "$OUT/slice-2026-01-15.json" (+2 more) ... PASS (2 s)
[12] node scripts/coverage-report.cjs --out "$OUT/coverage" ... PASS (2 s)
[13] node examples/connected.cjs "$OUT/connected-trace.json" ... PASS (4 s)
[14] node examples/default-seed.cjs "$OUT/default-seed-run.json" ... PASS (81 s)
[15] node examples/permissions-check.cjs "$OUT/permissions-check.json" ... PASS (1 s)
[16] npm run app:verify -- --app apps/quorumble --with examples/apps/mail --output "$OUT/app-verify.json" ... PASS (3 s)
[17] CAPTURE_OUT="$OUT/capture" node apps/quorumble/evidence/capture.cjs ... PASS (1332 s)
[18] npm test ... PASS (39 s)
[19] git status --short ... PASS (1 s)
18 passed, 0 failed.
```

## Result

Both runs observed the same values in every row; only the timings differ.

| Row | Step | Observed on both runs | Node 18.20.8 | Node 22.23.5 |
| --- | --- | --- | --- | --- |
| 2 | Approved proposal | blob `e69bdc4b3c0e84300dd2062fd2d226d97d981d42` | PASS, 0 s | PASS, 0 s |
| 3 | Install | exit 0; Playwright 1.56.1 | PASS, 8 s | PASS, 7 s |
| 4 | Business tests | 53 tests, 53 pass, 0 fail | PASS, 2 s | PASS, 2 s |
| 5 | Contract drift | the generated contract files match | PASS, 0 s | PASS, 0 s |
| 6 | Event example | evt-3110: auto-delete days 120 to 60; one recording moved to the trash at 2026-11-27T14:31:00Z | PASS, 0 s | PASS, 0 s |
| 7 | Package copy | 243 files, byte-identical | PASS, 2 s | PASS, 1 s |
| 8 | Fixtures | `fixtures/` and `contribution/dataset.json` byte-identical after `npm run fixtures` | PASS, 1 s | PASS, 0 s |
| 9 | Text completeness | 385 briefs: 381 drafted, 4 authored, 0 with placeholder text | PASS, 0 s | PASS, 0 s |
| 10 | Dataset regeneration | default seed 3,911,998 B and 1,876 records, 115 staged events; SHA-256 `0f2876db…`, `c57b9a96…`, `a62858a1…`; `data/` byte-identical, and `manifest.json` differs only in `generated_with` | PASS, 6 s | PASS, 5 s |
| 11 | Slices | 2026-01-15: 1,987,278 B, `env.load_seed` line 2,032,802 B (fits); 2026-04-14: 2,223,946 B; 2026-09-01: 2,715,441 B; all valid, 0 placeholders | PASS, 3 s | PASS, 2 s |
| 12 | Coverage | values as committed; `coverage.json` and `coverage.md` byte-identical | PASS, 3 s | PASS, 2 s |
| 13 | Connected example | 41 checks over Mail, Calendar, Files and Contacts as real MCP processes | PASS, 5 s | PASS, 4 s |
| 14 | Default seed through Core | `env.load_seed` line 3,957,524 B; 115 of 115 events committed; 31 of 31 checks | PASS, 99 s | PASS, 81 s |
| 15 | Permissions | 10 of 10 checks | PASS, 1 s | PASS, 1 s |
| 16 | Public verifier | passed; 56 checks; business and event-example stages passed | PASS, 4 s | PASS, 3 s |
| 17 | GUI capture and sweep | 111 screenshots, 433 checks, 56 sequences, 9 routes; 0 console errors, page errors, failed requests, HTTP errors or CSP violations; sweep 899 controls, 0 no-ops | PASS, 1879 s | PASS, 1332 s |
| 18 | Runtime suite | 22 of 22 stages passed | PASS, 74 s | PASS, 39 s |
| 19 | Clean tree | nothing listed; `apps/quorumble` unchanged (243 files) | PASS, 2 s | PASS, 1 s |
