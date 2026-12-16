# Clean-environment reproduction

This page describes isolation and reproduction. Actual results, stage exit codes, and installation logs are in [clean-room-report.json](runs/2026-12-14-review/clean-room-report.json). Browser captures and business-state records were regenerated during the same run for the 0.7.0 review package.

## Isolation

`scripts/verify-clean-room.py` uses Git archive to export public base `40393ae0b3678ed39435542f184b6b4c48c08ea4` into a new `/tmp/uber-clean-room-*` directory, then overlays the current submittable App files. A second, entirely unmodified export of the same base runs its public verifier separately.

- Initially no `node_modules`, `.artifacts`, `.state`, or App-local dependency directory.
- Fresh npm cache, separate user/global npm configurations, Playwright browser directory, and TMPDIR.
- `npm ci` from the root lockfile, followed by that Playwright version's Chromium headless-shell download.
- No copied browser installation, raw OSM download, OSRM graph, old runtime state, or previous local test output.
- `NODE_PATH`, `NODE_OPTIONS`, and `PALE_RUNTIME_ROOT` cleared to avoid an external runtime reference.
- Browser tests block non-loopback requests and assert that none occur. Installation requires network access.
- **The host Linux, Node, npm, Python, and system libraries are shared.** This is not a new container or cross-platform certification; actual versions are recorded. A new host missing browser libraries must satisfy Playwright's prerequisites.

The base verifier is an independently exported, fixed public version with an unmodified runtime. This is not evidence that a maintainer independently selected another compatible version for acceptance.

## Reproduction command

Run from the repository root. The output directory must not already exist:

```sh
python3 apps/uber/scripts/verify-clean-room.py \
  --base 40393ae0b3678ed39435542f184b6b4c48c08ea4 \
  --output .artifacts/uber/clean-room-review
```

The script records 31 stages: npm installation, browser installation, Python routing/revision checks, geometry validation for 4,556 routes, business checks, four examples, MCP scenarios, candidate public verification, unmodified-base verification, two-place browser scenarios, 68-place browser scenarios, launcher validation, deterministic history-artifact verification, history business checks, and history MCP/browser import/query/reset integration, four additional city route validations, four additional history generation checks, city business/timezone/isolation checks, four-city browser/MCP integration, a rider-web page/interaction acceptance stage, and a five-city × four-scenario acceptance matrix. Reservation/guest business checks and five-city browser/MCP/reset checks add two stages. The matrix runs the actual launcher and automatic driver, performs all rider writes through the browser, independently checks Agent MCP records, and repeats every case after reset: 20 combinations and 40 executions.

`source-manifest.json` records each App input's SHA-256, the root lockfile hash, and the public Git baseline. For an uncommitted App, `app_commit` is explicitly null and content hashes identify the candidate; the proposal commit is not an implementation commit.

The entire `evidence/` directory is excluded from the runnable payload to avoid recursive report hashes. Git-ignored caches/generated files are also excluded. New logs and captures go into the output directory; the script checks that the payload is unchanged before and after verification. The route validator rewrites its validation JSON, so the script preserves the new result in the report directory and restores the input copy. Route and business data remain unchanged.

The matrix stage has a 600-second timeout and runs two isolated cases concurrently. It fails unless all 20 combinations complete both browser executions and reproduce identical full business data and virtual time after reset.

## Reading results

- [Source manifest](runs/2026-12-14-review/source-manifest.json)
- [Stage results and environment](runs/2026-12-14-review/clean-room-report.json)
- [Fresh route validation](runs/2026-12-14-review/route-validation.json)
- [Candidate verifier](runs/2026-12-14-review/artifacts/candidate-verification.json)
- [Unmodified-base verifier](runs/2026-12-14-review/artifacts/base-verification.json)
- [MCP scenarios](runs/2026-12-14-review/artifacts/scenarios.json)
- [Two-place browser](runs/2026-12-14-review/artifacts/browser/report.json)
- [68-place browser](runs/2026-12-14-review/artifacts/browser/pilot-report.json)
- [Launcher](runs/2026-12-14-review/artifacts/browser/launcher-report.json)
- [History import/query/reset integration](runs/2026-12-14-review/artifacts/history/report.json)
- [Four-city browser and MCP report](runs/2026-12-14-review/artifacts/cities/report.json)
- [Five-city × four-scenario matrix](MATRIX.md)
- [Matrix machine-readable report](runs/2026-12-14-review/artifacts/city-scenarios/report.json)
- [Rider web page controls and product selection](runs/2026-12-14-review/artifacts/web-pages/report.json)
- [Five-city reservations and guest rides](runs/2026-12-14-review/artifacts/booking/report.json)
- [Original public-page comparison](references/README.md)
- [Ordered capture index](WORKFLOWS.md)

The [earlier successful run](runs/2026-12-14/clean-room-report.json) and its [initial failed attempt](runs/2026-12-14/attempts/1/clean-room-report.json) remain immutable historical evidence. That first attempt failed because npm user/global configuration shared a path; the configuration was fixed before a complete run in another fresh directory. The [English-package run](runs/2026-12-14-en/clean-room-report.json) is also retained. The [0.3.0 history run](runs/2026-12-14-history/clean-room-report.json) is retained unchanged. The [initial five-city run](runs/2026-12-14-cities/clean-room-report.json) remains unchanged. The [0.4.0 five-city matrix run](runs/2026-12-14-matrix/clean-room-report.json) remains immutable. The current rider-web run has its own source manifest and results; earlier reports have not been relabeled as new tests.

Outside this run: raw OSM/OSRM downloads and graph rebuilding, authenticated original-product GUI comparison (public captures are indexed separately), historical Uber reference anchors and human dataset realism review, human acceptance, and maintainer-selected independent-base acceptance. No real driver, payment, or curbside permission was tested.

The [0.5.0 rider-web run](runs/2026-12-14-web/clean-room-report.json) remains immutable and is superseded by the 0.7.0 review run.

The review candidate adds rider-requirements/driver-cancellation business and five-city browser/MCP suites. The [0.6.0 booking run](runs/2026-12-14-booking/clean-room-report.json) remains immutable.
