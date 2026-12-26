# Reproduction: clean public checkout, independent base validators, Node 18/22

`evidence/reproduce.sh` runs everything below from the repository root with explicit Node binaries.

- The exports use `git -c core.autocrlf=false archive`, so files keep their committed LF bytes.
- The App is copied with its text normalized to LF, which are the bytes git would store.
- The locked Playwright 1.56.1 install is linked rather than downloaded.
- The script stages, commits and pushes nothing, and leaves the author's index and working tree untouched.

```sh
NODE22=/path/to/node22 NODE18=/path/to/node18 LAYOUT_PYTHON=/path/to/python-with-playwright REAL_DATA_PYTHON=/path/to/python3 \
  bash apps/brightfold/evidence/reproduce.sh <work-dir> <report-dir>
```

| Reference | Commit | Runtime tree |
| --- | --- | --- |
| Public `main` at reproduction time | `a53babc328865678d04ca6d971ae7e4e0a3273ca` (2026-12-02) | `a8eea6d0732025121161598420a9353d686e9dc6` |
| Public `main` after #633, the default `SKILL_REF` since review round 5 (the real-data check and its tests) | `a5d737b532bbe3713d831ac755a0a163953011ff` (2026-12-20) | `a8eea6d0732025121161598420a9353d686e9dc6` |
| Public `main` merged in review round 4 (`e26ff1a`), the default `PUBLIC_REF` since then | `ee1be4bf7f991443a531f49180a6b27f900ba746` (2026-12-12, adds `pale-env:env-real-data`) | `a8eea6d0732025121161598420a9353d686e9dc6` |
| Public `main` merged in review round 2 (`79c65d9`) | `4d815e7c733d100a6783b1d59048c7eb0e450af6` (2026-12-04 re-run) | `a8eea6d0732025121161598420a9353d686e9dc6` |
| Approved proposal (PR #230 head) | `bb07cc902bdf396402a796458599bcf7d63c6d9a` | `08f71d867dafce5d7e45e4fd1aa4f2fcad0b173a` |
| `main` when PR #230 opened (independent base 2) | `a4bce023953061483c41de5a287ba5e43f4a5648` | `08f71d867dafce5d7e45e4fd1aa4f2fcad0b173a` |
| App commit (branch `brightfold-v1` from the PR head) | `a24c726c4d06b9194c842526663195224b19fa2d` (parent `bb07cc9`) | `08f71d867dafce5d7e45e4fd1aa4f2fcad0b173a` |

Between the 11-30 run and `a53babc`, the runtime changed only in `runtime/web/server.cjs`, which gained optional App static roots, a stylesheet and an icon, and in its tests. BrightFold uses none of these. Its page and controller run unchanged on both Host versions.

Environment: Windows 11 with Git Bash. Node v22.16.0 and v18.20.8; in-tree runs used v20.17.0. Playwright 1.56.1 with Chromium 141.0.7390.37. Python 3.12.4 with `playwright==1.56.0` for the layout skill. Final run on 2026-12-02 on App commit `a24c726c4d06b9194c842526663195224b19fa2d`; the reports are in `.artifacts/brightfold-repro-a-reports/`, outside the package.

**Re-run for review round 5 (2026-12-22).** Two full runs of `reproduce.sh` with the same results: from App commit `28b4b0db0725fbac83a297da4db4bba4378eb4a9`, and, after the author's scheduler captures, from the final App commit `0657c1d09ffbfb480de4bb93b35ffc5846ead213` (which changed only the layout N/A reasons, the side-by-side tool, a code comment and two READMEs), each with the evidence regenerated on it, `PUBLIC_REF=ee1be4bf7f991443a531f49180a6b27f900ba746` (the public `main` merged into this branch) and the new `SKILL_REF=a5d737b532bbe3713d831ac755a0a163953011ff`: the real-data check and the skill's tests now run from an export of public `main` after #633 (`public_fields`), with the App copied in, because round 5's report follows that version of the skill. Its runtime tree is the same as at `ee1be4b`. Node v22.16.0 and v18.20.8; Python 3.12.4 for the real-data check; reports outside the package.

- App tests 32/32 on Node 22 and 18, the example on both, the generated-data and schema checks, `node data/labels.cjs --check`, and the coverage count, which reproduces the committed `coverage.md` byte for byte (`app-coverage-same`).
- The `pale-env:env-real-data` check from `a5d737b5` passes (evidence checks PASS), and its output equals the committed `evidence/data/real-data-report.md` (`app-real-data-same`).
- `app:verify` passes 48/48 on Node 22 and 18. The verifiers from public `main` and from the PR's original base also pass 48/48, and so does the approved commit with the App, whose tests pass 32/32. `contracts:check` passes. The real MCP suite passes 154/154 on Node 22 and 18.
- The browser walkthrough passes in the clean export (39 steps in four runs, 25 GUI writes, 8 direct Host checks), and the layout skill's unit (12) and browser checks pass.
- The shared suite is 20/22 on Node 22 and on Node 18, failing the two platform stages (`app-diagnostics`, `business-web-host`), exactly like the control export without BrightFold (`lf-control-root` 20/22, the same two). `test:web` fails only the symlink test, in both the candidate and the control. The CRLF control without BrightFold fails as in every round (4/22 stages; the loader tests 0/13).
- **New platform finding:** `real-data-skill-unit` (the skill's own 30 tests at `a5d737b5`) fails two tests on this Windows machine, with four failures: the three subtests of `test_numeric_identifiers_match_across_json_string_and_integer_types` and `test_short_name_is_detected_as_a_token_without_printing_it`. Both build their own temporary App, not BrightFold. They remove the line `written to <manifest>` from the output before checking that no private value is printed, but on Windows the script prints the path as `…\evidence/data/real-data.json` while the test expects `…\evidence\data\real-data.json`. The line therefore stays, and the temporary folder's own name (`env-real-data-collection-12-ann-…`) contains the values they look for. On POSIX the two paths are the same string.
- In the author's tree: `node data/collect.cjs --raw <dir> --check` re-extracts all 72 observations from the kept excerpts and matches `data/public-sources.json`; `collect_stats.py` from `a5d737b5` (with the raw folder) writes the committed local collection, distributions and leak scan again, line for line (0 terms, 0 hits); Python writes CRLF on Windows, and the committed file keeps LF.

**Node 24.24.0, the version the reviewer ran (2026-12-22).** The official `node-v24.24.0-win-x64.zip` from nodejs.org (SHA-256 `97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc`, as in its `SHASUMS256.txt`; unpacked locally, not installed) was run on a `git -c core.autocrlf=false archive` export of the delivery at App commit `0657c1d0` with its regenerated evidence, with the repository's Playwright install linked. Results:

- App tests 32/32 and the example; `data/generate.cjs --check` and `schemas/build.cjs --check`; `node data/labels.cjs --check`; `node data/count.cjs` reproduces `coverage.json` and `coverage.md` byte for byte.
- `runtime/cli.cjs verify --app apps/brightfold` 48/48; `runtime/build-contracts.cjs --check` passes.
- The real MCP suite 154/154; the browser walkthrough 39 steps in four runs, 25 GUI writes, 8 direct Host checks.
- The real-data check from `a5d737b5` (Python 3.12.4): evidence checks PASS, and its Markdown equals the committed `evidence/data/real-data-report.md`.

The only later changes are evidence, in the same evidence commit: R16's personal fields filled solid instead of pixelated, and these notes; no App file changed.

**Re-run for review round 4 (2026-12-12).** Two full runs of `reproduce.sh`, both with its new default `PUBLIC_REF=ee1be4bf7f991443a531f49180a6b27f900ba746` (public `main` with `pale-env:env-real-data`, merged as `e26ff1a`; same runtime tree) and `REAL_DATA_PYTHON` set; reports are outside the package.

- First run, from App commit `60906b5b550da06973d17891e2344d1aaab0a1b6`: every BrightFold check passed except `app-real-data-same`, which then compared the check's output with the committed report byte for byte (`cmp`). The contents were equal; the line endings were not. Python writes CRLF to stdout on Windows, the report committed at that point had CRLF too, and the export's copy of the App is normalized to LF. The committed `real-data-report.md` and `.html` were converted to LF, as a Linux run writes them, and the step now compares with line endings normalized.
- Final run, from App commit `d1b987e968ebd8b038b22824ce3774b45bb34025` (the collector fix), with the changed step:
  - App tests 28/28 on Node 22 and 18, the example on both, the generated-data and schema checks, and the coverage count, which reproduces the committed `coverage.md` byte for byte (`app-coverage-same`). `node data/labels.cjs --check` passes.
  - The `pale-env:env-real-data` check passes (evidence checks PASS), and its output equals the committed `evidence/data/real-data-report.md` (`app-real-data-same` passed). The skill's own 22 tests pass in the export.
  - `app:verify` passes 44/44 on Node 22 and 18. The verifiers from public `main` and from the PR's original base also pass 44/44, and so does the approved commit with the App. `contracts:check` passes. The real MCP suite passes 99/99 on Node 22 and 18.
  - The browser walkthrough passes in the clean export (30 steps, 6 UI checks), and the layout skill's unit (12) and browser (3) checks pass.
  - The shared suite is 20/22 on Node 22, failing the two platform stages (`app-diagnostics`, `business-web-host`), like the control export without BrightFold. On Node 18 it is 19/22: `personal-apps` also failed, because its cross-App workflow example (`examples/workflows/personal-apps/run.cjs`, Notes, Tasks, Contacts and the other reference Apps; not BrightFold) timed out on the MCP `initialize` request and the stage hit its 90-second limit. Run on its own with Node 18, it fails the same way in the clean export (118 s) and in the export of `ee1be4b` without BrightFold (117 s), so this is a Node 18 timing problem on this machine, not caused by the package; the stage passed on Node 18 in the earlier rounds and passes on Node 22 in both exports. `test:web` fails only on the symlink test (EPERM), as before.
  - `node runtime/ci/verify-submissions.cjs . <out> ee1be4b…` in the author's tree (full history), at `d1b987e`: `brightfold: PASS`.
- In the author's tree, `node data/collect.cjs --raw <dir> --check` re-extracts all 70 observations from the kept excerpts and matches `data/public-sources.json` (the raw folder stays on the author's machine, so this one is not in the script).

**Re-run for review round 3 (2026-12-09).** `reproduce.sh` was run with `PUBLIC_REF=4d815e7c733d100a6783b1d59048c7eb0e450af6` from App commit `a99f5536507b0003b5e1a9f79d2c65aa4ec519c1` (the round-3 App, including the 2025 San Francisco garment prices); reports are in `.artifacts/bf-r3/repro-reports/`, outside the package. Results:

- App tests 26/26, the example, the generated-data and schema checks and the coverage count pass on Node 22; tests and example also pass on Node 18.
- `app:verify` passes 44/44 on Node 22 and 18. The verifiers from public `main` and from the PR's original base also pass 44/44, and so does the approved commit with the App.
- `contracts:check` passes. The real MCP suite passes 99/99 on Node 22 and 18.
- The browser walkthrough passes in the clean export (30 steps, 6 UI checks), and the layout skill's unit and browser checks pass.
- The shared suite is 20/22 on Node 22 and 18, failing the same two platform stages (`app-diagnostics`, `business-web-host`); the control export without BrightFold fails the same two, and `test:web` fails only on the symlink test, as before.
- `node runtime/ci/verify-submissions.cjs . <out> 4d815e7…` in the author's tree (full history), at `a99f553`: `brightfold: PASS`.

**Re-run for review round 2 (2026-12-04).** After the merge of public `main` `4d815e7` (`79c65d9`), the script was run again with `PUBLIC_REF=4d815e7c733d100a6783b1d59048c7eb0e450af6`, from App commit `7b6c15d` and again from `29c4193`, with the same results. `main` `4d815e7` has the same runtime tree as `a53babc`. The results are the same as in the 2026-12-02 run in every row below:

- App tests 23/23, the example, generated-data and schema checks, and the coverage count all pass on Node 22; tests and example also pass on Node 18.
- `app:verify` passes 44/44 on Node 22 and 18. The verifiers from public `main` and from the PR's original base also pass 44/44, and so does the approved commit with the App.
- `contracts:check` passes. The real MCP suite passes 98/98 on Node 22 and 18.
- The browser walkthrough passes: 30 steps and 5 route checks. The 12 photographs load, the icon is served (200), and no step shows an internal ID or raw timestamp. There are no browser errors. The layout skill's unit and browser checks pass.
- The shared suite is 20/22 on Node 22 and 18, failing the same two platform stages (`app-diagnostics`, `business-web-host`). The control export of `4d815e7` without BrightFold fails the same two.

The reports stay outside the App, in the author's tree.

## Results (clean export of public `main` plus the exact App copy)

| Check | Command (equivalent npm script) | Node 22 | Node 18 |
| --- | --- | --- | --- |
| App business tests | `npm test` in `apps/brightfold` | passed (28/28 in round 4; 26/26 in round 3; 23/23 before) | passed (28/28; 26/26; 23/23 before) |
| App example | `npm run example` | passed | passed |
| Generated data and schemas up to date | `npm run check:generated` | passed | — |
| Coverage report regenerates | `npm run coverage:data` | passed (identical counts and hash; byte-identical `coverage.md` in round 4) | — |
| Real-data labels, kinds and manifest up to date | `node data/labels.cjs --check` | passed (round 4) | — |
| `pale-env:env-real-data` check | `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/brightfold` | passed: evidence checks PASS, output equal to the committed report (round 4) | — |
| Public verifier | `npm run app:verify -- --app apps/brightfold` | passed (44/44; business and event-example stages passed) | passed (44/44) |
| Shared contracts | `npm run contracts:check` | passed | — |
| Shared reference suite | `npm test` | 20/22 stages: `app-diagnostics` and `business-web-host` failed (platform, below) | 20/22, same two stages; 19/22 in round 4's final run, where `personal-apps` also timed out (MCP `initialize` in its cross-App workflow example; the same without BrightFold, above) |
| Web Host tests | `npm run test:web` | 4/5: the symlink test failed (platform, below) | — |
| Web Host browser acceptance | `npm run test:web:browser` | passed | — |
| BrightFold real MCP | `npm run test:mcp` | passed (99/99 in round 3; 98/98 before) | passed (99/99; 98/98 before) |
| BrightFold browser walkthrough | `npm run test:browser` | passed (27 steps, no browser errors; 30 steps with 12 photographs in the 2026-12-04 re-run) | — |
| Layout skill unit checks | `python -m unittest discover -s tests -p test_gui_layout_compare.py` | passed (12 tests) | — |
| Layout skill browser checks | `python tests/gui_layout_compare/browser_checks.py` (Chromium) | passed (3 checks) | — |

The measured layout comparison itself (`npm run test:layout`) needs the live Rinse pages, so it runs in the author's tree rather than in this offline script. Its run is recorded in [layout/run.json](layout/run.json): 3/3 pairs scored, average 0.97, `pass`, on 2026-12-02. After review round 2, the BrightFold pages were re-measured against the recorded Rinse facts (`LAYOUT_REFERENCE=recorded`), for an average of 0.98.

## Independent base validators

The verifier from a separate base export, using its own runtime, was run against the candidate package. This is what `base-runtime-compatibility` does for an App-only PR.

| Validator | Command | Result |
| --- | --- | --- |
| Public `main` `a53babc…` | `node runtime/cli.cjs verify --app <candidate>/apps/brightfold` | passed (44/44) |
| PR #230's original base `a4bce02…` | same | passed (44/44) |
| Approved commit `bb07cc9…` plus the App (what PR #230 would contain) | App tests, verifier and `contracts:check` in that tree | passed |

`verify-submissions.cjs` selects Apps by diffing against a base commit, so it needs the App in a commit. It is not run here; it runs in CI after the author pushes.

## Platform findings (not caused by BrightFold)

Each finding has a control run in an export of public `main` without BrightFold.

| Finding | Control without BrightFold | Effect |
| --- | --- | --- |
| A Windows checkout with `core.autocrlf=true` rewrites the reference Apps' text assets and generated contract copies to CRLF | `crlf-control-loader`: 13 failing loader tests ("Asset bundle validation failed: bytes:room-sensor"). `crlf-control-root`: 4/22 stages. | The author's Windows tree fails `contracts:check` and `test:web` the same way. BrightFold's own generated schema copies match the canonical bytes in the LF export. |
| NTFS has no POSIX file modes | `lf-control-diagnostics`: `runtime/tests/app-logging.cjs` fails with "Diagnostic file is owner-only" | The `app-diagnostics` stage fails on Windows with or without BrightFold |
| **New on `a53babc`:** `runtime/web/host.test.cjs` test 5 creates a symlink, which a Windows account without the symlink privilege (Developer Mode off, not elevated) cannot create | `lf-control-test-web`: 4/5, `EPERM: operation not permitted, symlink …\notes\secret.html`. `lf-control-root`: 20/22 stages, the same two (`app-diagnostics`, `business-web-host`). | `test:web` and the `business-web-host` stage fail on this machine with or without BrightFold. The test uses a temporary Notes App, not BrightFold. Linux CI is expected to pass both. |

## Not run locally

- GitHub Actions "App runtime validation" (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`, `business-web`) needs a pushed commit. The `gui-layout-compare` workflow runs only when the skill itself changes, which is why its checks were run above.
- Maintainer reproduction and acceptance.

## Hashes

`evidence/manifest.json` lists the SHA-256 of every App file (raw bytes and LF text) and an LF tree digest. The verifier's `package_sha256` covers every byte of the directory, including the evidence. It is therefore recorded with the reproduction results in the local handoff (`.artifacts/brightfold-delivery-20261202/summary.json`, which git ignores), outside the App. Re-running `reproduce.sh` on the committed tree regenerates both.
