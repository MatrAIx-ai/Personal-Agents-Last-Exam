# Environment Track proposal

**PR title format:** `[Environment Proposal] [Learning & research] Museum Survey Desk`

## 1. App and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Reference app or website / URL (required):** Museum Survey Desk, a fictional service. [Zooniverse Project Builder](https://help.zooniverse.org/getting-started/) is a workflow reference for subject sets and collaborative classification. The desk's panel reservations, fees and publication rules are original.
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

### Domain names

The [Learning & research](../../README.md#environment-domains) domain covers the complete workflow from specimen review to publication.

## 2. What you plan to build

**✍️ Your answer (required):** A volunteer coordinator assigns the same specimens to independent review panels, files measurements privately and publishes a summary. Each destination has its own deadline. A replacement may still be pending while an earlier version is visible. The coordinator needs to verify what took effect, what visitors could see and which requests incurred a fee.

The first proposed consumer is [Field Notes #672](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/672). A second fixture uses a shell catalogue with 12 specimens, three judges per panel, three groups, two columns and different processing times. Both use one service with configurable IDs, forms, release times, processing delays and prices.

## 3. Potential app connections

- **Internal personal apps (required):** None required to run the desk. In #672 the agent separately needs [Notes 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/apps/notes/tools.json) (`notes.list`, `notes.get`) for the diary and permissions and [Files 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/apps/files/tools.json) (`files.list`, `files.get`, `files.read`) for signed slips and worksheets. The agent submits the resulting values explicitly. If a source is unavailable, report the missing input and leave the affected step incomplete.
- **Other apps and websites (required):** None. [StudyLedger #326](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/326) covers research dataset access. This desk owns specimen assignments and the records of filing, charges and publication described in the [#672 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/672#pullrequestreview-6482513546).

### Integration details

- **Operations and access (required):** Proposed `apps/museum-desk/` v1.0.0, stdio MCP only, on the [public runtime](../../runtime/README.md) 1.6.0. Core separates Agent tools from Infra management. Each run binds one desk account and owner through `binding.accounts`. The coordinator profile can manage only that account's studies. A restricted visitor policy exposes only `publication.get` over the effective public view. Callers cannot pass an account or override a policy. Test this view under a separate restricted run loaded from the same study history. All submit operations require an explicit `standard` or `rush` selection, `request_id` and `expected_version`. Use the observed Core version (epoch and revision) for concurrency control. A committed receipt gives the submission ID, destination, sequence, acceptance time, effective time, fee and displaced pending ID if any.

| Proposed Agent operation | Request and observable result |
| --- | --- |
| `museum-desk.study.get` | List accessible study IDs or read one study's ordered specimen and group IDs, form columns, windows, delays, prices and current/pending submission IDs. |
| `museum-desk.panel.get` | Read a released panel's local judge IDs, worksheet revision, one excluded judge per specimen, three loads per specimen, three limits per judge and current assignments. Before release the roster and worksheet details are unavailable. |
| `museum-desk.booking.submit` | Submit one panel ID and one local judge ID per specimen in manifest order. A wrong length or unknown ID rejects the entire request. |
| `museum-desk.archive.submit` | Submit a private integer measurement vector in the same order. Return its version for coordinator readback. |
| `museum-desk.bulletin.submit` | Submit integer rows in group and column order, optionally with an explicit inline measurement strip. Preserve a copy of the supplied strip in that version. Publication can precede archival. |
| `museum-desk.receipt.get` | Read an owned submission by ID, including payload, successor ID if present and whether it is pending, effective, superseded before taking effect or replaced afterwards. |
| `museum-desk.publication.get` | Return the current effective bulletin, including any published strip. Before first publication return an empty public view. Private and pending fields stay hidden. |
| `museum-desk.charges.list` | Read the coordinator's fee ledger for a study, keyed by accepted rush submission ID. |

- **State and lifecycle (required):** Isolate by App, run, account and study. Do not list or return a study before its first opening. Load only history available at the run's start. Each panel, archive and bulletin has an independent revision history. Validate authority, type, shape, IDs and time before committing. A request must be open and able to finish by the inclusive cutoff. A rejected request leaves the previous work and charges intact. A rush acceptance records one positive simulated charge and takes effect immediately. Replacing it leaves the charge in place.

  Persist payloads, effective times, supersession times and commit order. A new acceptance supersedes the pending revision only if it arrives strictly before that revision takes effect. The last effective version stays current until its successor takes effect. Settle equal timestamps by applying due effects first, then commit order. Thus a published attachment remains in the exposure history even if replaced at the same instant. Derive views from the ledger and `ctx.virtual_now` without mutating reads. The App supplies a read-only projection over a saved snapshot for closing records, effective public versions and fees.

  Retry an uncertain write with identical arguments. Reusing a committed ID with changed arguments fails. A stale writer must refresh and reconsider the change. A full replacement is the correction path. Standalone cancellation and refunds are out of scope. Infra uses `env.load_seed` for accounts, history and initial time, `env.snapshot` to retain evidence and `env.reset` to restore the loaded baseline in a fresh epoch. Snapshot import is outside scope.

- **Events and notifications (required):** Infra uses `env.apply_event` for a `panel.release` event carrying study ID, panel ID and the complete versioned worksheet including its roster, exclusions, loads and limits. Reject early or conflicting releases. The App validates shape, local IDs and window before exposing the panel. A repeated event ID with the same content has one effect. Confirm via `env.event_status` and a panel read. In #672 the Task also withholds the matching Files revisions and lab corrections from listings and reads until the release. The [runner](../../docs/runtime-time.md) orders releases, synchronizes participating Apps with `env.advance_time` and advances through closing even when the agent is idle. Clock movement alone invokes no business handler. No outbound messages or background scheduler.
- **Shared data and dependencies (required):** Bind synthetic coordinators and visitors to accounts. Share stable study, specimen and worksheet revision identifiers with the Task. Use bounded JSON arrays, local judge IDs scoped to a panel and inline data only. The package runs with the shared runtime alone. It needs no images, file access, network service or private implementation of another App.

For the [current #672 design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/3ba5f27d3cb8ea49d089b10ed72670ef54c7445a/proposals/task/field-notes.md), the proposed fixture uses 144 ordered IDs, two disjoint six-person panels and twelve three-column summary rows. Times are Sydney local on 19 June 2026. Deadlines include the named minute. Standard processing takes two minutes.

| Destination | Opens | Last standard minute | Closes | Boundary check |
| --- | --- | --- | --- | --- |
| Visual | 17:00 | 17:06 | 17:08 | A 17:07 standard edit fails without displacing the 17:06 booking. |
| Instrument | 17:12 | 17:20 | 17:22 | Early access fails. Release enables booking even if visual is empty. |
| Private archive | 17:12 | 17:25 | 17:27 | Only the coordinator can read the effective 144 ticks. |
| Public bulletin | 17:12 | 17:28 | 17:30 | Replace a 17:24 attached version at 17:25 and see no exposure. Repeat at 17:26 and retain evidence of the first publication. |

The [Task](../../docs/environment-architecture.md#ownership) supplies the scenario, signed history, worksheets and grading. It checks eligibility, workloads, joint feasibility and measurement accuracy independently. The desk accepts structurally valid submissions without revealing whether they satisfy the study rubric.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | ---: |
| Web / app construction | Implement eight MCP operations, the release event, versioned schemas, ledger and snapshot projection. Reuse Core validation, policy, commits and virtual time. | Run both fixture sizes through all destinations. Compare receipts, effective records and visitor output. MCP-only scope requested, so no GUI or screenshot deliverable is proposed. | 4 |
| Data and image collection | Review the linked workflow reference manually. Use the [US Naval Observatory phase calendar](https://aa.usno.navy.mil/calculated/moon/phases?year=2026) for two public November 2026 reference times in sky survey titles. Preserve source URL, access date, event times, permitted use and a digest of normalized facts. Collect no personal records or images. | Publish a source register and field inventory. Check for real identifiers, copied assets and broken references. | 1 |
| Synthetic data and assets | Generate 48 study rounds across 2025-01-01 through 2026-12-31 inclusive, two per month, with varied rosters, loads, timing, revisions and fees. Keep a separate small smoke seed. | Deliver versioned generator, seeds and monthly counts by source in Australia/Sydney. Include both endpoints. Label all museum activity, private fields, fees and publications synthetic. This fictional service has no historical website. Distinguish the two sourced calendar facts from the simulated studies and report the source mix. Check ordering, references, fees, gaps and visibility of future records. | 2 |
| App integrations | Demonstrate the optional #672 workflow with real pinned Notes and Files packages on the public runtime. Read a signed slip and a worksheet, then submit a derived vector. | Trace binding, record IDs, file revision and bytes through to the destination receipt and effective version. Check a missing source and a lost acknowledgement. Rerun the desk alone. | 1 |
| Validation and reset | Run business tests, separate Agent and Infra MCP sessions, history import, restart, duplicate event, concurrent edits, deadline boundaries, access denial and reset. | Index commands, pinned revisions, actual loaded counts, workflow traces and known gaps in `evidence/README.md`. Retain pre-reset evidence. Verify reset restores time and seed with no new charges or leaked revisions. | 2 |

The planned checks run from the repository root after implementation.

```sh
node runtime/build-contracts.cjs --check
npm test --prefix apps/museum-desk
npm run app:verify -- --app apps/museum-desk --output .artifacts/museum-desk.json
```

- **Milestones, owners and dependencies (required):** Owner @BochengYin. After design approval, days 1–5 cover contracts, workflows and the source register, days 6–8 cover history and integration, and days 9–10 cover validation and evidence. Allow up to 14 calendar days from first plan approval for a runnable v1 in this same Environment PR under the [review process](../../CONTRIBUTING.md#review-and-implementation). #672 would pin a verified revision before integration. #326 is independent.
- **Resources and total effort (required):** Estimated 10 person-days, one CPU workstation with Node.js 18+ and under 100 MB of generated data and local reports. No paid collection, inference, hosting or real transactions.
- **Scope boundary and open questions (required):** Confirm the MCP-only scope, the calendar reference with synthetic museum activity and a default of one simulated credit per rush acceptance during design review. Freeze fee units, form bounds and release payload with the Task author before implementation. Exclude actual judging, calibration, scoring, image hosting, payment rails and direct changes to personal Apps.
- **License and external dependencies (required):** Original code, documentation and synthetic fixtures will use the MIT license. Document source terms and attribution separately in `contribution/dataset.json` and the data register. External reference material stays at its source. No hosted component or live external dependency.
