# Automated fresh-clone reproduction

`npm run reproduce` (`apps/nomnibus/scripts/reproduce.cjs`) clones the repository into a new empty directory, checks out one commit, runs every reviewer command and compares each result with that commit's committed evidence. It was run on commit `9256e15`, the implementation commit this record follows; this record and the refreshed verifier report are the only files the next commit adds or changes. It was run by the author, so it is not the reproduction by a contributor who did not build the flows (README, "What remains").

## Node 18.20.8

- **Commit:** `9256e157c7eb0ccc46292568e544231ae72fa3f3` (requested `9256e15`), checked out detached in a new, empty clone; the script edits nothing in it (row 13 checks the package).
- **Source:** a local repository, cloned over file://. Only committed objects reach the clone; untracked or changed files of the source do not.
- **Machine:** Linux 6.8.0-60-generic x64; Node v18.20.8, npm 10.8.2, git 2.43.0.
- **GUI capture:** Playwright 1.56.1 resolved through NODE_PATH; LD_LIBRARY_PATH was set (Chromium libraries).
- **Run:** 2026-12-15T01:03:12Z to 2026-12-15T01:04:17Z (UTC), `node apps/nomnibus/scripts/reproduce.cjs`.
- **Paths** are relative to the clone root. `$OUT` is a new directory outside the clone that holds every output; no command writes into `apps/nomnibus` (row 13).
- **Expected** values come from the commit's own committed evidence (`apps/nomnibus/evidence/`); timings, run IDs and the Node version are not compared.

| # | Step | Command (directory) | Expected | Observed | Result | s |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Fresh clone | `git clone --no-checkout <source>; git checkout --detach 9256e15` (new temporary directory) | HEAD is the requested commit; git status empty | HEAD 9256e157c7eb0ccc46292568e544231ae72fa3f3; git status empty; 160 tracked files in apps/nomnibus | PASS | 5 |
| 2 | Contract drift | `node scripts/build.cjs --check` (apps/nomnibus) | exit 0; "Contracts match:" for every generated file, none unchecked | exit 0; Contracts match: 15 files | PASS | 0 |
| 3 | Business tests | `npm test` (apps/nomnibus) | tests 49, pass 49, fail 0, skipped 0 (business stage of evidence/app-verify.json) | exit 0; tests 49, pass 49, fail 0, skipped 0 | PASS | 1 |
| 4 | Catalog check | `node scripts/check-catalog.cjs` (apps/nomnibus) | 0 failures; 231 ingredients, 28 restaurants, 74 components, 346 dishes (evidence/coverage.json counts) | check-catalog: 0 failures; 231 ingredients, 28 restaurants, 74 components, 346 dishes | PASS | 0 |
| 5 | Generator --check | `node scripts/generate-dataset.cjs --check` (apps/nomnibus) | exit 0; no drift; dataset counts, seed bytes, records and objects as in evidence/coverage.json; the 6 seed files match its SHA-256 | exit 0; drift none; default seed 1390521 B, 1184 records; 5 seeds; 26 counts; refused events 3; all equal to evidence, SHA-256 equal | PASS | 14 |
| 6 | Fixture --check | `node scripts/minimal-fixture.cjs --check` (apps/nomnibus) | exit 0; Fixture matches; 57788 bytes, 46 records (evidence/coverage.json) | exit 0; Fixture matches; 57788 bytes, 46 records | PASS | 0 |
| 7 | Coverage | `node scripts/coverage-report.cjs --out "$OUT/coverage"` (apps/nomnibus) | passed; 543 distinct dates; loaded 66/1560/151/680/970/1384; coverage.json equal to evidence/coverage.json apart from load ms; coverage.md equal apart from the Load ms column | exit 0; passed true; 543 distinct dates; loaded 66/1560/151/680/970/1384; coverage.json equal apart from load ms; coverage.md equal apart from Load ms | PASS | 2 |
| 8 | Default seed through Core | `node examples/default-seed.cjs "$OUT/default-seed-run.json"` (apps/nomnibus) | passed; loaded 1560/680/1384; events 26 of 26, 25 of 593, 25 of 82; 11/11 checks; equal to evidence/default-seed-run.json apart from ms and node | exit 0; passed true; loaded 1560/680/1384 in 191.5/201.4/199.5 ms; events 26 of 26, 25 of 593, 25 of 82; 11/11 checks; equal apart from ms and node | PASS | 16 |
| 9 | Connected example | `node examples/connected.cjs "$OUT/connected-trace.json"` (apps/nomnibus) | passed; 27/27 checks with the committed labels; items 1:14, 2:4, 3:4; versions apart from node as committed | exit 0; passed true; 27/27 checks; items 1:14, 2:4, 3:4; labels and results equal (details differ at checks[13].detail.mail_id, checks[15].detail.event_id, checks[16].detail.event_id, checks[23].detail.mail_id, checks[25].detail.inbox[0].id, checks[25].detail.inbox[1].id) | PASS | 1 |
| 10 | Permissions | `node examples/permissions-check.cjs "$OUT/permissions-check.json"` (apps/nomnibus) | PASSED: 11/11; checks and details equal to evidence/permissions-check.json apart from node | PASSED: 11/11 permission checks; equal apart from node | PASS | 1 |
| 11 | Public verifier | `npm run app:verify -- --app apps/nomnibus --with examples/apps/mail --output "$OUT/app-verify.json"` (repository root) | passed; 56 checks as committed; stages business passed, event-example passed (tests 49, pass 49); committed package_sha256 a3f96a9e3145... = this package without evidence/app-verify.json; the reported hash = this package | exit 0; passed true; 56/56 checks; stages business passed, event-example passed; checks, stages, test counts and event output as committed; reported cc1a65e1cfa3... = this package; without the report a3f96a9e3145... = committed | PASS | 2 |
| 12 | GUI capture | `CAPTURE_OUT="$OUT/capture" node apps/nomnibus/evidence/capture.cjs` (repository root) | passed; 36/36 steps, 99 checks, 0 page problems; steps, pages, times, versions and check labels as in evidence/gui-sequences.json; the committed screenshot names | exit 0; 36/36 steps, 99 checks, 0 page problems; Playwright 1.56.1 via NODE_PATH, Chromium 141.0.7390.37; sequence as committed; 36 screenshots, names as committed | PASS | 24 |
| 13 | Clean clone | `git status --porcelain --untracked-files=all` (repository root) | nothing listed; apps/nomnibus byte-identical to the checkout (tree SHA-256) | nothing listed; apps/nomnibus unchanged; ignored paths present: none | PASS | 0 |

**13 passed, 0 failed.** Step logs were kept outside the repository.

## Node 22.23.5

- **Commit:** `9256e157c7eb0ccc46292568e544231ae72fa3f3` (requested `9256e15`), checked out detached in a new, empty clone; the script edits nothing in it (row 13 checks the package).
- **Source:** a local repository, cloned over file://. Only committed objects reach the clone; untracked or changed files of the source do not.
- **Machine:** Linux 6.8.0-60-generic x64; Node v22.23.5, npm 10.9.9, git 2.43.0.
- **GUI capture:** Playwright 1.56.1 resolved through NODE_PATH; LD_LIBRARY_PATH was set (Chromium libraries).
- **Run:** 2026-12-15T01:04:30Z to 2026-12-15T01:05:31Z (UTC), `node apps/nomnibus/scripts/reproduce.cjs`.
- **Paths** are relative to the clone root. `$OUT` is a new directory outside the clone that holds every output; no command writes into `apps/nomnibus` (row 13).
- **Expected** values come from the commit's own committed evidence (`apps/nomnibus/evidence/`); timings, run IDs and the Node version are not compared.

| # | Step | Command (directory) | Expected | Observed | Result | s |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Fresh clone | `git clone --no-checkout <source>; git checkout --detach 9256e15` (new temporary directory) | HEAD is the requested commit; git status empty | HEAD 9256e157c7eb0ccc46292568e544231ae72fa3f3; git status empty; 160 tracked files in apps/nomnibus | PASS | 5 |
| 2 | Contract drift | `node scripts/build.cjs --check` (apps/nomnibus) | exit 0; "Contracts match:" for every generated file, none unchecked | exit 0; Contracts match: 15 files | PASS | 0 |
| 3 | Business tests | `npm test` (apps/nomnibus) | tests 49, pass 49, fail 0, skipped 0 (business stage of evidence/app-verify.json) | exit 0; tests 49, pass 49, fail 0, skipped 0 | PASS | 1 |
| 4 | Catalog check | `node scripts/check-catalog.cjs` (apps/nomnibus) | 0 failures; 231 ingredients, 28 restaurants, 74 components, 346 dishes (evidence/coverage.json counts) | check-catalog: 0 failures; 231 ingredients, 28 restaurants, 74 components, 346 dishes | PASS | 0 |
| 5 | Generator --check | `node scripts/generate-dataset.cjs --check` (apps/nomnibus) | exit 0; no drift; dataset counts, seed bytes, records and objects as in evidence/coverage.json; the 6 seed files match its SHA-256 | exit 0; drift none; default seed 1390521 B, 1184 records; 5 seeds; 26 counts; refused events 3; all equal to evidence, SHA-256 equal | PASS | 12 |
| 6 | Fixture --check | `node scripts/minimal-fixture.cjs --check` (apps/nomnibus) | exit 0; Fixture matches; 57788 bytes, 46 records (evidence/coverage.json) | exit 0; Fixture matches; 57788 bytes, 46 records | PASS | 0 |
| 7 | Coverage | `node scripts/coverage-report.cjs --out "$OUT/coverage"` (apps/nomnibus) | passed; 543 distinct dates; loaded 66/1560/151/680/970/1384; coverage.json equal to evidence/coverage.json apart from load ms; coverage.md equal apart from the Load ms column | exit 0; passed true; 543 distinct dates; loaded 66/1560/151/680/970/1384; coverage.json equal apart from load ms; coverage.md equal apart from Load ms | PASS | 2 |
| 8 | Default seed through Core | `node examples/default-seed.cjs "$OUT/default-seed-run.json"` (apps/nomnibus) | passed; loaded 1560/680/1384; events 26 of 26, 25 of 593, 25 of 82; 11/11 checks; equal to evidence/default-seed-run.json apart from ms and node | exit 0; passed true; loaded 1560/680/1384 in 153.4/164.7/159.4 ms; events 26 of 26, 25 of 593, 25 of 82; 11/11 checks; equal apart from ms and node | PASS | 13 |
| 9 | Connected example | `node examples/connected.cjs "$OUT/connected-trace.json"` (apps/nomnibus) | passed; 27/27 checks with the committed labels; items 1:14, 2:4, 3:4; versions apart from node as committed | exit 0; passed true; 27/27 checks; items 1:14, 2:4, 3:4; labels and results equal (details differ at checks[13].detail.mail_id, checks[15].detail.event_id, checks[16].detail.event_id, checks[23].detail.mail_id, checks[25].detail.inbox[0].id, checks[25].detail.inbox[1].id) | PASS | 1 |
| 10 | Permissions | `node examples/permissions-check.cjs "$OUT/permissions-check.json"` (apps/nomnibus) | PASSED: 11/11; checks and details equal to evidence/permissions-check.json apart from node | PASSED: 11/11 permission checks; equal apart from node | PASS | 1 |
| 11 | Public verifier | `npm run app:verify -- --app apps/nomnibus --with examples/apps/mail --output "$OUT/app-verify.json"` (repository root) | passed; 56 checks as committed; stages business passed, event-example passed (tests 49, pass 49); committed package_sha256 a3f96a9e3145... = this package without evidence/app-verify.json; the reported hash = this package | exit 0; passed true; 56/56 checks; stages business passed, event-example passed; checks, stages, test counts and event output as committed; reported cc1a65e1cfa3... = this package; without the report a3f96a9e3145... = committed | PASS | 2 |
| 12 | GUI capture | `CAPTURE_OUT="$OUT/capture" node apps/nomnibus/evidence/capture.cjs` (repository root) | passed; 36/36 steps, 99 checks, 0 page problems; steps, pages, times, versions and check labels as in evidence/gui-sequences.json; the committed screenshot names | exit 0; 36/36 steps, 99 checks, 0 page problems; Playwright 1.56.1 via NODE_PATH, Chromium 141.0.7390.37; sequence as committed; 36 screenshots, names as committed | PASS | 24 |
| 13 | Clean clone | `git status --porcelain --untracked-files=all` (repository root) | nothing listed; apps/nomnibus byte-identical to the checkout (tree SHA-256) | nothing listed; apps/nomnibus unchanged; ignored paths present: none | PASS | 0 |

**13 passed, 0 failed.** Step logs were kept outside the repository.
