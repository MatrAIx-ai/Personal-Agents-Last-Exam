# Benchline GUI evidence

This is the GUI evidence index that [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) section 1 asks for. The GUI is the added scope posted on pull request #180 ("GUI scope"): four core workflows (job queue; submit a job and see its result; hold, release or cancel my job; compare results), read-only pages (project, protocols, results tables, notifications), and the listed error and empty states. Protocol sign-off, table edits and preferences stay MCP-only. The pages are described in [`gui/README.md`](../gui/README.md).

## What was run

| Item | Value |
| --- | --- |
| App | Benchline 1.0.0, Core API 1.2.0, commit `7bea950`, on top of `9918150` |
| Host | Public Web Host `runtime/web/server.cjs` (runtime 1.6.0), started by `examples/web.cjs` from a prepared copy of the package |
| Browser | Google Chrome 158 (headless) through Playwright 1.56.1, the repository's pinned version |
| Viewports | Desktop 1440 x 900 and mobile 390 x 844, both through the whole sequence |
| Run and account | A fresh `sandbox` run per viewport on `fixtures/minimal.json`, read at 9 December 2026, 10:00 (America/New_York); account `benchline-nadia` (Nadia Ferrante, synthetic). A separate `scenario` run for the read-only checks. Browser time zone Asia/Tokyo, to show that the pages use the project's time zone |
| Date | 3 December 2026; pictures and report run again on 14 December 2026 after the review fixes |
| Test | `tests/browser.cjs`: **all checks passed** ([report](reports/browser.json)), no unexpected browser error |

Reproduce from the repository root (after `npm ci`; a Chromium from `npx playwright install chromium`, or `BENCHLINE_BROWSER_CHANNEL=chrome` for an installed Chrome):

```sh
node apps/benchline/tests/browser.cjs --report apps/benchline/evidence/reports/browser.json --evidence apps/benchline/evidence/gui
```

Without the Playwright package or a browser the script prints `SKIP` with the reason and exits with code 77.

The MCP readback in each sequence is a separate Agent MCP connection to the same run, not the page's connection. Each `mcp-readback-*.json` file holds the tool, its arguments and the values it returned.

## Reference screenshots

Captured on 3 December 2026 from local, unmodified installs with synthetic data (versions and setup in [`layout/README.md`](layout/README.md)). Open OnDemand is MIT licensed and MLflow is Apache 2.0 licensed; the pictures are review evidence only, not App assets. Benchline copies no logo, branding or picture from them.

| File | Product page | Source URL | Workflow |
| --- | --- | --- | --- |
| [desktop](reference/desktop-ood-activejobs-all.jpg), [mobile](reference/mobile-ood-activejobs.jpg) | Open OnDemand Active Jobs, All Jobs | `https://localhost:3443/pun/sys/dashboard/activejobs?jobfilter=all` | 1 queue, 3 cancel button |
| [desktop](reference/desktop-ood-activejobs-expanded.jpg), [mobile](reference/mobile-ood-activejobs-expanded.jpg) | Active Jobs with one row expanded | the same page | 1 open a job |
| [desktop](reference/desktop-ood-composer.jpg), [mobile](reference/mobile-ood-composer.jpg) | Open OnDemand Job Composer | `https://localhost:3443/pun/sys/myjobs` | 2 submit |
| [desktop](reference/desktop-ood-job-options.jpg) | Job Composer, Job Options form | `https://localhost:3443/pun/sys/myjobs/workflows/3/edit` | 2 the fields of a job (not scored) |
| [desktop](reference/desktop-mlflow-runs.jpg), [mobile](reference/mobile-mlflow-runs.jpg) | MLflow experiment runs | `http://127.0.0.1:5055/#/experiments/1/runs` | 4 results list |
| [desktop](reference/desktop-mlflow-run.jpg), [mobile](reference/mobile-mlflow-run.jpg) | MLflow run page | `http://127.0.0.1:5055/#/experiments/1/runs/<run id>` | 2 result |
| [desktop](reference/desktop-mlflow-compare.jpg), [mobile](reference/mobile-mlflow-compare.jpg) | MLflow run comparison | `http://127.0.0.1:5055/#/compare-runs?runs=[...]` | 4 compare |

## Layout comparison

[Report](layout/report/index.html) (open from a checkout), [scores](layout/layout-compare.txt), [setup and commands](layout/README.md). Desktop 1440 x 900: **6 of 6 pairs scored, average 0.72, pass.** Mobile 390 x 844: **6 of 6 pairs scored, average 0.50, pass** (0.47 before the December revision, see [Before and after](#before-and-after-december-2026-review)). Split by reference, the Open OnDemand pairs average 0.72, and the MLflow pairs are read as qualitative because MLflow has no phone layout; the [mobile report](layout/mobile/report/index.html) and the reasons are in [`layout/README.md`](layout/README.md#mobile-pairs-390-x-844).

| Pair | Benchline | Reference | Layout (desktop / mobile) | Intentional differences |
| --- | --- | --- | --- | --- |
| Queue | `/jobs?owner=all` | Active Jobs | 0.94 / 0.39 | Benchline adds the lab's GPU hours and my share above the table (the scope asks for it). On a phone Benchline shows one compact card per job; Open OnDemand keeps a table that scrolls sideways |
| Open a job | `/jobs/job-a0023` | Active Jobs, row expanded | 0.70 / 0.81 | The job has its own page (one route per page) instead of an inline row; columns 0% |
| Submit | `/submit` | Job Composer | 0.79 / 0.96 | The left column is the submit form, not a list of saved templates; Check replaces the composer's script editor; cells per row 33% |
| Results list | `/results` | MLflow runs | 0.51 / 0.24 | Benchline keeps its top bar (MLflow has none, 0%); MLflow's table is drawn as two side-by-side blocks, Benchline's as one table (columns 0%) |
| Result | `/results/job-a0012` | MLflow run page | 0.76 / 0.21 | Top bar (0%); a small chart of every seed of the config, where MLflow's overview has none |
| Compare | `/compare?ids=job-a0010,job-a0011,job-a0012` | MLflow compare | 0.65 / 0.40 | Top bar (0%); one dot chart of the chosen metric instead of a tall parallel-coordinates canvas; the comparable verdict and the differing protocol fields come first. Both sides compare three seeds of one config. On a phone MLflow keeps its side rail column (all three MLflow pairs) |
| Hold and release | Benchline only | N/A | N/A | The reference has no hold or release (stated in the scope) |
| Result note | Note dialog on `/results/:job_id` and `/compare` | MLflow run page | (in the `result` pair) | MLflow edits a run description inline on the run page; Benchline opens a small dialog for the note, as it does for tags (MLflow also edits tags in a dialog), so every edit keeps the version it opened with |
| Cancel confirmation | dialog on `/jobs` | N/A | N/A | The reference's cancel uses a browser `confirm()` box, which is not a page; its button is on the measured Active Jobs page |

## Before and after (December 2026 review)

The review asked for a better phone layout and for a fix of an old Check result that could show after the form changed. The same workflow, at both sizes:

| Step | Before | After |
| --- | --- | --- |
| Queue, all queued jobs | [desktop](before-after/before/desktop/1-queue_02-filtered-all-queued.jpg), [mobile](before-after/before/mobile/1-queue_02-filtered-all-queued.jpg) | [desktop](gui/desktop/1-queue/02-filtered-all-queued.jpg), [mobile](gui/mobile/1-queue/02-filtered-all-queued.jpg) |
| My queued job with Hold and Cancel | [desktop](before-after/before/desktop/3-hold-release-cancel_01-start-queued.jpg), [mobile](before-after/before/mobile/3-hold-release-cancel_01-start-queued.jpg) | [desktop](gui/desktop/3-hold-release-cancel/01-start-queued.jpg), [mobile](gui/mobile/3-hold-release-cancel/01-start-queued.jpg) |
| Submit form with the Check result | [desktop](before-after/before/desktop/2-submit-and-result_06-check-passes.jpg), [mobile](before-after/before/mobile/2-submit-and-result_06-check-passes.jpg) | [desktop](gui/desktop/2-submit-and-result/06-check-passes.jpg), [mobile](gui/mobile/2-submit-and-result/06-check-passes.jpg) |
| Compare, comparable | [desktop](before-after/before/desktop/4-compare_03-comparable.jpg), [mobile](before-after/before/mobile/4-compare_03-comparable.jpg) | [desktop](gui/desktop/4-compare/03-comparable.jpg), [mobile](gui/mobile/4-compare/03-comparable.jpg) |
| Compare, not comparable | [desktop](before-after/before/desktop/4-compare_04-not-comparable.jpg), [mobile](before-after/before/mobile/4-compare_04-not-comparable.jpg) | [desktop](gui/desktop/4-compare/04-not-comparable.jpg), [mobile](gui/mobile/4-compare/04-not-comparable.jpg) |

What changed at 390 px (desktop is the same):

- Queue: each job card shows its state, then GPUs, limit and reserved hours (or charged hours) as three labelled boxes, then owner, partition and submit time, then the actions.
- Submit: Back, Check and Submit stay at the bottom of the screen while the form scrolls. After Check, the page scrolls to the Check result.
- Compare: the details table shows one block per field. Each result has a number, and each value shows the number of its result. No column is cut off, and the page does not scroll sideways.
- Check: any change in the form clears the shown estimate or error. A reply for old values is ignored. The browser test holds back a Check reply to prove this.

Layout scores per pair, before and after, are in [`layout/README.md`](layout/README.md#mobile-revision-december-2026). The full retest chain is in sequence 2 below: submit, queue and result, reload, and MCP readback (`gui/*/2-submit-and-result/mcp-readback-job-a0025.json`).

## Ordered sequences

Each step names the control used, the expected result and what was observed. All steps were observed as expected; the browser test fails on any difference. The browser test also compares every picture with the earlier ones of the same viewport and fails on an identical picture, except where a step declares that it may match an earlier one: an "after reload" picture may match the picture before the reload (the test checks the reloaded page itself), and the start of sequence 3 may match the start of sequence 1 (the same queue). The reload pictures scroll to another part of the page, so they differ. The two start pictures (`desktop/1-queue/01` and `desktop/3-hold-release-cancel/01`) are identical on purpose: they show the same queue before any change. Screenshots: `gui/desktop/<workflow>/` and `gui/mobile/<workflow>/`, the same steps in both.

### 1. Job queue

Screenshots: [desktop](gui/desktop/1-queue/), [mobile](gui/mobile/1-queue/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-your-jobs` | Open `/jobs` | My active jobs (queued, held, running) of December, as many rows as `jobs.list` gives for my person ID; State: All states shows the others; the strip shows `usage.summary` (1,500 GPU-h, 839.9 used, my share over by 35) |
| Filter | `02-filtered-all-queued` | Owner: All jobs, then State: Queued | Every active job of the period, then only queued jobs; Back and Forward restore each filter |
| Labmate | `03-labmate-job-read-only` | Click Mei Lindqvist's job 0150 | Its page says only the owner can change it; no Hold, Release or Cancel |
| Result | `04-my-job-history-and-result` | Open my completed job a0022 | History has the `jobs.get` history plus its start and end; the result shows its accuracy |
| Reload | `05-after-reload` | Reload | The same page and values |
| MCP | `mcp-readback-job-a0022.json` | `benchline.jobs.get` | State `completed`, the same metric |
| Empty | `06-empty-filter` | Owner Ines Varga, State Interrupted | "No jobs match these filters." with a link back |

### 2. Submit a job and see its result

Screenshots: [desktop](gui/desktop/2-submit-and-result/), [mobile](gui/mobile/2-submit-and-result/).

This runs after workflow 3, which cancels job a0024, so that I have room for one more active job.

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-form` | Open `/submit` | Job options and the config's details |
| Bad input | `02-error-blank-seed` | Empty Seed, then Check; then 2.5 GPUs and Submit | The page checks the fields first: "Enter a seed" or "Enter a whole number of GPUs from 1 to 64" at the field, "Some values are not valid" in Check or under the form, no App call and no job. Typing clears the old messages, and changing a field after Check clears the old Check result |
| Refused | `03-error-time-limit`, `04-error-protocol-mismatch`, `05-error-over-allocation` | Check, then Submit, with 30 hours on H100 nodes; with the protocol of another split; with 8 GPUs for 24 hours on H100 nodes | Check lists the problem; Submit shows "Time limit too long", "Protocol does not match" or "Not enough lab hours", the field that causes it is marked, and no job is added |
| Late Check | (no picture) | Check for 1 GPU, 12 hours, with the reply held back; change GPUs to 2; then let the old reply arrive. Once with a normal reply and once with an error | The old reply never shows: no 12 GPU-h and no error. The panel asks for a new Check. A new Check shows 24 GPU-h, as `jobs.estimate` says for 2 GPUs |
| Check | `06-check-passes` | ViT-S/16 v3, seed 3, A100 nodes, 1 GPU, 12 hours, Subject evaluation v4; Check | "This job can be submitted", 12 GPU-h reserved as `jobs.estimate` says, "This job adds over your share: 12 GPU-h"; nothing saved. The browser test checks that no page or Check text shows "null" or "undefined" |
| Submit | `07-submitted-queued` | Submit | The new job's page: Queued, 12 GPU-h reserved; reload keeps it |
| Refused | `08-error-too-many-active` | Submit one more | `too_many_active` |
| Stale form | `09-error-stale-form` | Open the form, Infra registers a config (`config.registered`), Submit | `stale_version`: "Someone changed this first. Nothing was changed. Refresh the page..." in plain words, no job added |
| Running | `10-refresh-running` | Infra moves the clock to 10:40 (`env.advance_time`); open the job | Running since 10:30, as `jobs.get` reads it |
| Completed | `11-refresh-completed-with-result` | Infra moves the clock to 18:45; Refresh | Completed, with the result metric that MCP returns |
| Result | `12-result-page`, `13-result-after-reload` | Open result; reload | The metric, the seed and the protocol; the same after reload |
| MCP | `mcp-readback-job-a0025.json` | `benchline.results.list` for the day | The same result and metric |
| Changed meanwhile | `14-error-invalid-state` | Submit a second job; Infra moves the clock so it starts; press Hold on the open page | `invalid_state`: "The job changed meanwhile", and the page now shows it Running without Hold |
| Hard shares | [`2-submit-hard-shares/01-error-over-share`](gui/desktop/2-submit-hard-shares/) | Infra loads the fixture as a task seed with hard shares; Check and Submit a job past my share | `over_share`; no job added (desktop run) |

### 3. Hold, release or cancel my job

Screenshots: [desktop](gui/desktop/3-hold-release-cancel/), [mobile](gui/mobile/3-hold-release-cancel/).

No reference page for hold and release (see above).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-queued` | `/jobs`, my queued job a0024 | Queued, 12 reserved, Hold and Cancel shown |
| Hold | `02-held` | Hold job a0024. The first reply is dropped on purpose after Core commits it | The page retries the same `request_id` once; one `jobs.hold` in the history; Held by you, nothing reserved |
| Release | `03-released` | Release job a0024 | Queued again |
| Confirm | `04-cancel-confirmation` | Cancel job a0024; first Back, then Cancel again | Back writes nothing: the run version and the job are the same before and after (`mcp-readback-cancel-back.json`); the dialog names the job and what happens to its hours |
| Cancelled | `05-cancelled`, `06-after-reload` | Cancel job in the dialog; State: All states; reload | The job leaves the Active view and reads Cancelled under All states, also after reload |
| MCP | `mcp-readback-job-a0024.json` | `benchline.jobs.get` | State `cancelled`, history submit, hold, release, cancel |

### 4. Compare results

Screenshots: [desktop](gui/desktop/4-compare/), [mobile](gui/mobile/4-compare/).

| Step | Screenshot | Control and action | Expected and observed |
| --- | --- | --- | --- |
| Start | `01-start-results` | Open `/results` | Every result of December, as `results.list` returns them |
| Pick | `02-three-picked` | Tick ViT-S/16 v2 seeds 0, 1 and 2 | Compare (3) is on (off with fewer than two) |
| Comparable | `03-comparable` | Compare (3) | "Comparable", as `results.compare` says |
| Not comparable | `04-not-comparable` | Compare a v1 result and a v2 result | "Not comparable", one line per differing field (protocol version, split); the same after reload |
| Too long | (checked, no picture) | Tags dialog with a 61-character tag and with 51 tags; Note with 2,001 characters; Exclude reason with 1,001 characters (the `results.update` limits) | A plain message at the field ("Each tag can have up to 60 characters.", "You can add up to 50 tags.", "A note can have up to 2,000 characters.", "A reason can have up to 1,000 characters."); no App call; Back then leaves the run version unchanged. The note and reason fields also stop typing at their limit |
| Tag and note | `05-tags-dialog`, `06-tag-and-note-saved` | On ViT-S/16 v2 seed 1 (job a0011), which has no tags and no note: Tags "seed check, rerun"; Note "Seed 1 checked twice." | Before: no tags, no note, no `results.update` in the history. After: the page shows the new tags and note, and `jobs.get` has two new `results.update` rows (`mcp-readback-job-a0011.json`) |
| Reason needed | `07-error-reason-required` | Exclude with no reason | `reason_required` inside the dialog; the result stays a candidate |
| Excluded | `08-excluded-after-reload` | Exclude with a reason; reload | Excluded, also after reload and through MCP |
| Stale dialog | `09-error-stale-dialog` | Open Bring back, Infra moves the clock, confirm | `stale_version`; still excluded. After Refresh, Bring back works |
| MCP | `mcp-readback-job-a0010.json` | `benchline.jobs.get` | Candidate again, with the tags and the note |
| Labmate | (checked) | Compare a labmate's result with mine | "Only the owner can edit" for the labmate's result |
| Empty | `10-empty-results` | Search "zzzz" | "No results match these filters." |

### Other pages

Screenshots: [desktop](gui/desktop/5-other-pages/), [mobile](gui/mobile/5-other-pages/).

Project, Protocols, one protocol version, Results tables, one frozen table (Download CSV gives the same CSV as `tables.get`) and Notifications. The App stores notice text with record IDs (for example `cfg-atlas-v2`, `proto-subj-v4`, `tbl-0001.v1`); the page shows the same text with labels (Atlas v2, Subject evaluation v4, "Main results" v1) and checks that no record ID or enum name is left. The stored text is unchanged. Unknown job, unknown result and unknown address show "Job not found", "Result not found" and "Page not found".

### Shared state

Screenshots: [desktop](gui/desktop/6-shared-state/).

A separate Agent MCP connection holds job a0024; after Refresh the queue shows one queued job fewer. Infra then applies `examples/scenario.json` (`allocation.changed` to 1,200 GPU-hours); the queue page shows the new allocation of `usage.summary`.

### Read-only run

Screenshots: [desktop](gui/desktop/7-read-only/).

In a `scenario` run the page shows a read-only note and hides Submit job, Hold, Release, Cancel and the result edits. Check still works. The top bar still links to Submit job, because the page is useful to check a job; the page itself says that only Check works in this run. A write request sent directly to the Host (`benchline.jobs.cancel`) is refused with HTTP 403, and the job is unchanged.

### Mobile

Screenshots: [navigation](gui/mobile/0-navigation/).

At 390 x 844 the navigation folds behind Menu, the job and result tables turn into one compact card per row (a title line with the state, then one or two short meta lines), and the other tables scroll inside their frame. No page scrolls sideways (checked on 14 routes). Every workflow above runs again at this size.

## Interaction check

`tests/browser.cjs` also opens 16 routes, at 1440 x 900 and again at 390 x 844, and follows every link on them (every navigation item, breadcrumb, job, result, protocol, table and notification link). Each link opens its page; Back returns to the page before, Forward returns to the link's page, and a direct visit gives the same page. The report lists each link with its page (`interaction` and `interaction_mobile` in [reports/browser.json](reports/browser.json)). The other controls are used in the sequences above: the Owner, State and Submitted filters, the text filter, Previous and Next (off when there is one page), Refresh, Submit job, Check, Submit, Hold, Release, Cancel and its dialog with Back, the result picker and Compare, the Table and Chart switch, the metric picker, Tags, Note, Exclude, Bring back and their dialogs, Download CSV and Menu. No control is dead. The browser console showed no unhandled error. Two expected console lines are recorded in the report: `net::ERR_FAILED` from the reply that the test drops on purpose, and the 403 of the forced write in the read-only run.

## Not covered

- A GUI for protocol sign-off, table edits and preferences: MCP-only by the scope.
- Mail: the GUI writes no notification itself. The App's existing Mail evidence is unchanged.
- The mobile layout pairs fail the 0.5 mark (average 0.47): see the reasons in `layout/README.md`.
