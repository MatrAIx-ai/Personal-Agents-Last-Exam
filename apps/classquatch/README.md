# Classquatch App

Self-contained PALE App package, version 1.0.0, Core API 1.2.0, built for environment proposal #301 (`proposals/environment/classquatch-course-site.md`). Classquatch is a synthetic course site of the fictional Halvern State University, seen from one undergraduate's account (Noor Haddad, `person-noor`, account `acct-noor`, `America/Denver`). It covers timed quizzes, graded discussions, assignment submissions with receipts, a weighted gradebook with what-if, announcements, a deadline calendar exporting `.ics`, extension requests and notices for Mail. Instructors, classmates, the accessibility office and the student act through Infra events on the virtual clock. Every change records who made it (`acted_by`).

## Setup and start

Requires Node.js 18 or newer. No package install, account or remote service is needed. Run tests, generators and the verifier on a compute node, not a login node.

From inside `apps/classquatch`:

```sh
npm test                           # App-only business tests (tests/business.test.cjs loads tests/*.test.cjs)
npm run example                    # node examples/run.cjs: applies examples/scenario.json on the App-only harness
npm run build                      # regenerate tools.json, schemas, policies and app.json event_types from scripts/contracts.cjs (--check fails on drift)
npm run fixtures                   # node scripts/minimal-fixture.cjs: regenerate fixtures/minimal.json, binding.json and clock.json
npm run coverage                   # node scripts/coverage-report.cjs: writes evidence/coverage.json and coverage.md (America/Denver, 2025-01-01..2026-12-31); exits 1 if seed activity is after its clock
npm run connected                  # node examples/connected.cjs evidence/connected-trace.json (needs the full work tree)
npm run default-seed               # node examples/default-seed.cjs evidence/default-seed-run.json: the default seed through real Core (needs the full work tree)
npm run permissions               # node examples/permissions-check.cjs evidence/permissions-check.json: Agent has no env.* tool, narrowed policies, per-tool ids (needs the full work tree)
npm run reproduce                  # node scripts/reproduce.cjs: the independent reproduction checklist (evidence/README.md section 8) as one PASS/FAIL table
npm run dataset                    # node scripts/generate-dataset.cjs --allow-missing-text
npm run dataset:slice -- --clock <instant> --out DIR
npm run dataset:anchors            # node scripts/fetch-anchors.cjs (network)
npm run dataset:text               # node scripts/text-status.cjs [--course ID] [--json]
```

From the repository root:

```sh
npm run app:verify -- --app apps/classquatch --output .artifacts/classquatch.json
node runtime/cli.cjs serve --app apps/classquatch --role agent --run demo   # MCP service through the shared runtime
node runtime/web/server.cjs --app classquatch --registry apps/classquatch/registry.json --run web-demo --profile sandbox   # the GUI pages
node apps/classquatch/examples/web-demo.cjs [--seed default|minimal] [--port N]   # the GUI pages on the full evaluation dataset (default) or the smoke fixture; writes stay in a temporary copy
```

`service.cjs` uses the public runtime or `PALE_RUNTIME_ROOT`; it embeds no server. Reading a submitted file back needs the platform registration `runtime/registrations/classquatch.json` (`submission` → `classquatch.submissions.get`). `registry.json` lists only this App, at the clock of `fixtures/clock.json`.

## Workflows

| Workflow | Operations and events | Status |
| :--- | :--- | :--- |
| W1 Timed quizzes | `quizzes.get`, `quizzes.attempts.get/start/answer/submit`; `accommodation.set`, `student.acted` (quiz_attempt) | implemented |
| W2 Graded discussions | `discussions.get/post/edit/delete`; `discussion.classmate_posted`, `student.acted` (discussion_post) | implemented |
| W3 Gradebook | `grades.get`, `grades.what_if`; `grade.set`, `grades.posted`, `feedback.posted`, `course.concluded` | implemented |
| W4 Assignments and submissions | `assignments.get`, `submissions.get/file/create`; `student.acted` (submission) | implemented |
| W5 Announcements | `announcements.list/get/mark`; `announcement.posted` | implemented |
| W5 Calendar and to-do | `classquatch.calendar.list/ics`, `todo.list` | implemented |
| W6 Extension requests | `extensions.list/create/withdraw`; `extension.decided` | implemented |
| Courses, items, dates | `account.get`, `courses.list/get`, `items.list`, `notices.list`; `override.set`, `item.published`, `item.dates_changed` | implemented |
| Notices to Mail | committed as App records by events; host-run publisher `src/publisher.cjs` | implemented |
| Evaluator | `src/evaluator.cjs` (`userOnlyAgentWrites`, `evaluateAt`) over an `env.snapshot`; not a tool | implemented |

`tools.json` declares all 29 operations (19 reads returning `as_of`, 10 writes) and `schemas/events.schema.json` all 12 events; every one has a handler. Every write takes Core's `expected_version` and `request_id`. A repeated `request_id` returns the stored receipt before the handler runs. Every record-targeting operation takes its target as `id`, so per-tool `ids` constraints apply. `fixtures/policies.json` allows all 29 operations in both `scenario` and `sandbox`.

## State and time

`fixtures/minimal.json` is a small smoke fixture and the seed the package loads (`app.json` `fixtures.seed`): two Fall 2026 courses (ENVS 310 weighted, HIST 205 by points) with assignments, quizzes, discussion topics, a course event, an override, an accommodation, a quiz attempt, submissions, posts, grades, feedback, announcements, a denied extension request, notices and the derived deadline groups. `fixtures/clock.json` sets the seed clock to 2026-11-30 08:00 MST.

No timers run. Locks, missing work, days late, auto-submission and checkpoint status are pure functions of stored fields and the clock. Reads compute them. Each write and event first stores the transitions due at its time. Nothing fires when `env.advance_time` moves the clock. `validateSeed` rejects:

- duplicate IDs and out-of-order dates;
- history after the clock;
- weights not summing to 100 and dangling references;
- deadline groups that do not match the effective due dates;
- notices whose ID does not match its derivation.

## Evaluation dataset

`scripts/fetch-anchors.cjs` stores real facts (CSU term dates, USGS daily discharge) with provenance in `data/anchors/`. `scripts/generate-dataset.cjs [--allow-missing-text]` runs every step of the storyline and the course plans through the App's own handlers and builds `data/timeline.json`, the briefs in `data/prompts/`, `data/default-seed.json` (clock 2026-11-30T08:00:00-07:00), `data/staged-schedule.json` and `data/manifest.json`. `scripts/slice-seed.cjs --clock <instant> --out DIR` writes a seed valid at any clock plus the later records as ordered events. `scripts/text-status.cjs [--course ID] [--json]` lists text-bank entries still to draft. Run all of them on a compute node.

- **Default seed:** `data/default-seed.json`, 3,816 records, 2,904,450 bytes (cap 3,000,000), SHA-256 `f370c43e…d076`, 18 courses over Spring 2025 to Fall 2026, with a staged schedule of 75 events after the clock (`data/staged-schedule.json`, 75,946 bytes, SHA-256 `172f2560…51f4a2`). `tests/dataset.test.cjs` validates it at its clock and one slice per earlier term, and replays the schedule.
- **Loaded through real Core:** `npm run default-seed` (`examples/default-seed.cjs`, evidence in `evidence/default-seed-run.json`, 19 of 19 checks) starts the Agent and Infra MCP servers with `--assembly`, an assembly that names `data/default-seed.json`, the package binding and policies and a bundle counting the default seed records. Measured on Node 18.20.8 on a compute node: Infra start 437 ms and Agent start 258 ms (spawn to `initialize` reply; 5,926,615-byte state file), reads `courses.list`, `grades.get`, `todo.list` and `calendar.ics` 318 to 329 ms per call (median of three), writes `announcements.mark` 337 ms and `discussions.post` 340 ms, `env.snapshot` 5,936,204 bytes in 350 ms, `env.reset` 310 ms (the data comes back equal to the seed file).
- **Bookings versus activity:** before any event, the December due date of HIST 205 Week 15 (2026-12-09) is in `todo.list`, while the ENVS 310 Lab 5 grade (staged `evt-13059`, 2026-12-01 15:00) is absent from `grades.get`, also with the clock moved to its own instant by `env.advance_time`. It appears (18 of 20, posted) once `env.apply_event` applies its event, and the feedback once `evt-13060` is applied. All 75 staged events then commit in `at` order with no rejection, and all 18 courses end concluded.
- **Totals** (full timeline to 2026-12-31) are listed in `data/manifest.json` and `contribution/dataset.json`. Grades are reported as two numbers: 391 grade records (one per graded item) and 501 grade entries (set and post history). The plan's 480–580 range is met by grade entries.
- **Text:** 106,827 words as measured, bounded by the 3 MB seed cap, not the planned ~150,000. Text comes only from `data/text`, and the bank is complete: 2,736 entries: 62 authored, 2,030 drafted by `deepseek-v4.1-flash` (rewritten from the earlier drafts), 644 drafted by `claude-sonnet-5-5` (421 quiz questions, 54 syllabus texts and 169 entries rewritten on 2026-11-30: 95 fixes from an LLM-assisted review and 75 realism fixes, named classmates and Spanish homework in SPAN 101 and SPAN 102, with one entry in both). The rewritten entries are listed in `data/prompts/drafting/review-log.json`; the prompts, parameters and hashes of the drafting are in `data/prompts/drafting/`. At drafting time (2026-11-30) the validation against the briefs reported 0 failures. On 2026-12-02, 141 item descriptions were edited by hand (weekly topic titles in lower case, "semester" for "quarter", no stale "is open"; listed in `review-log.json` `description_fixes_1202`), and the same validation then reported 0 failures again. No record uses the `[draft]` development fallback. Quality review: automated checks and the LLM-assisted review done (`evidence/text-review.md`), the owner's human read-through pending (`evidence/review-sample.md`).
- **Platform limit on `env.load_seed`:** the MCP transport (`runtime/core/mcp.cjs`) refuses request lines over 2 MiB (2,097,152 bytes). The default seed's `env.load_seed` request line is 2,904,637 bytes and is refused with `Request too large`, so the default seed goes through `--assembly` instead. Slices at earlier clocks (`scripts/slice-seed.cjs`) are the `env.load_seed` route: `npm run default-seed` loads all three over MCP and records each request line (2025-03-24: 521,888 bytes; 2025-12-01: 1,564,450; 2026-03-23: 1,978,978, the largest, 118,174 bytes under the limit). The package itself still loads `fixtures/minimal.json` (`app.json` `fixtures.seed`), so the verifier's reset round-trip runs on the fixture.
- Provenance (sources, hashes, retrieval dates, partitions, invented rules) is in `contribution/dataset.json`; coverage over 2025-01-01..2026-12-31 is in `evidence/coverage.md`.

### Recipe for Task authors: start a run at the default clock state

`env.load_seed` request lines are limited to 2 MiB (2,097,152 bytes) and the default seed's line is 2,904,637 bytes, so a Task cannot load it with `env.load_seed`. Start the MCP server with `--assembly` instead: the seed is read from the package, not sent as a request line. This is what `examples/default-seed.cjs` does. From the repository root, on a compute node:

```sh
R=$(mktemp -d) && cp -r apps/classquatch $R/classquatch
echo '{"schema_version":1,"initial_time":"2026-11-30T08:00:00-07:00","apps":[{"app_id":"classquatch","version":"1.0.0","path":"classquatch"}]}' > $R/registry.json
node -e '
const fs=require("fs"),R=process.argv[1],P=R+"/classquatch/",rd=f=>JSON.parse(fs.readFileSync(P+f,"utf8"));
const ds=rd("contribution/dataset.json"); ds.expected_counts={records:require(P+"src/model.cjs").records(rd("data/default-seed.json")).length,assets:0};
fs.writeFileSync(R+"/bundle.json",JSON.stringify({dataset:ds,catalog:rd("contribution/assets.catalog.json"),blobs:{}}));
const a="classquatch/";fs.writeFileSync(R+"/assembly.json",JSON.stringify({schema_version:1,apps:[{app_id:"classquatch",version:"1.0.0",seed:a+"data/default-seed.json",binding:a+"fixtures/binding.json",policies:a+"fixtures/policies.json",bundle:"bundle.json"}]}));' $R
node runtime/mcp-server.cjs --app classquatch --role infra --run my-run --state-dir $R/state --registry $R/registry.json --assembly $R/assembly.json   # and the same with --role agent
```

The bundle is the package's `contribution/dataset.json` with `expected_counts.records` set to the default seed's 3,816 records, because the runtime checks the seed against the bundle's count. Paths in the assembly are relative to the registry root. The server starts at 2026-11-30T08:00:00-07:00 with all 18 courses, and the 75 staged events in `data/staged-schedule.json` are applied afterwards with `env.apply_event`.

To start at an earlier clock through `env.load_seed`, cut a slice that fits under the limit and send its seed in the call:

```sh
cd apps/classquatch && node scripts/slice-seed.cjs --clock 2026-03-23T08:00:00-06:00 --out DIR
# DIR/seed-20260323T0800.json (1,924,903 bytes) goes in env.load_seed `data`; DIR/schedule-20260323T0800.json holds the later records as events
```

Both routes were run on a compute node (Node 18.20.8): the assembly start answered `env.snapshot` with 18 courses and passing quality checks, and the slice loaded with `env.load_seed` status `ready` in a 1,926,977-byte request line.

## Notices to Mail and the connected example

`src/publisher.cjs` is host-run and send-only. After an event commits, Infra advances Mail's clock and calls `publish({agent, router, eventId, account, person})` with a trusted Agent connection under its own client name and a Messaging connection started from `examples/router.json` (publisher `classquatch`, account `acct-noor`, one grant to `mail-noor` on `channel.email`). It reads `classquatch.notices.list`, sends one CloudEvents envelope per notice of that event (`id` = `classquatch-` + notice ID, Mail 1.3.0's router-message and email-payload schemas) and returns the receipts to the caller. Reruns are deduplicated on (source, id). An `announcement_posted` notice carries the announcement's first paragraph (at most 60 words) followed by "Read the full announcement in Classquatch."; the other notice kinds carry their full text.

`npm run connected` (needs the repository's `runtime/`, `examples/apps/mail`, `examples/apps/calendar` and `apps/files`) runs Classquatch, Mail 1.3.0, Calendar 1.3.0 and Files 1.0.0 as real MCP processes from the package seed and writes `evidence/connected-trace.json`.

## GUI

All eight App-owned `pale.web` pages are built: Dashboard and To-Do, Course home and syllabus, Assignments, Quiz, Discussions, Announcements, Calendar, and Grades with what-if (`gui/`, `contribution/gui.json`; see `gui/README.md`). They are laid out like a Canvas course site, with a global rail, a breadcrumb bar, a course navigation and one route per page. `evidence/capture.cjs` drives them in headless Chromium and writes `evidence/screenshots/` and `evidence/gui-sequences.json` (69 steps in three runs, 156 checks, 0 page errors, 0 console errors and warnings, 0 failed requests; run 3 reads the evaluation dataset), including the browser chain from the Calendar page's `.ics` download into Calendar 1.3.0's Import calendar page. `evidence/layout/` holds the layout comparison against five live pages of a public Canvas course (`gui-layout-compare`, average 0.92, pass); `evidence/README.md` §6 is the GUI evidence index.

## Licence

The code and documentation are under the MIT licence (`LICENSE`). The synthetic data, including the LLM-drafted text, is dedicated under CC0 1.0 (`contribution/dataset.json`); the real facts it quotes keep the terms recorded there. **Exception:** the pictures `evidence/layout/report/shots/ref-*.jpg` are third-party material: screenshots of a public course on a university's Canvas site, showing that product's interface and the course's own content. They are included only so reviewers can check the layout comparison, and they are not covered by the MIT or CC0 grants (`evidence/layout/README.md`).

## Limitations

- One student per instance; instructor, TA and administrator actions are events.
- Notices to Mail are committed as App records; the publisher runs when the scenario script calls it after an event (no platform hook yet, issue #135). The App never hears back and stores no notice status.
- GUI: Calendar 1.3.0's Import calendar form takes pasted iCalendar text, not a file, so the GUI chain pastes the downloaded file's text.
- The package loads the minimal fixture, which bundles no files (earlier submissions are metadata only). The default seed loads through `--assembly`, not through MCP `env.load_seed`, because of the transport's 2 MiB request line limit; slices at earlier clocks fit under it.

## What remains

Only human items are left (`evidence/README.md` §7):

- Human items: attaching the Canvas Student Guide figures to the PR (third-party material kept outside the repository; comparison table in `evidence/README.md` §6), the reviewer's acceptance of the GUI error-path change (`evidence/README.md` §6), and the reproduction from a fresh clone by a contributor who did not build the flows (`evidence/README.md` §8).
- The owner's human read-through of the storyline and a 10% sample of the drafted text (`evidence/review-sample.md`), and reviewer confirmation of the invented rules (`contribution/dataset.json`) and of the deviations from the plan, among them the default seed loading through `--assembly` (see Limitations).
