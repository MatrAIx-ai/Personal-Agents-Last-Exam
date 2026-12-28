# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** @infinityscroll. Codex assisted with design, feasibility checks and drafting. Ink assisted with wording.
- **Reference app or website / URL (required):** Wheelcase, based on the [PyPI release browser](https://pypi.org/project/numpy/2.5.5/#files) and [pip download](https://pip.pypa.io/en/stable/cli/pip_download/) selection semantics.
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

### Domain names

[Learning & research](../../README.md#environment-domains) covers preparing a reproducible computing workshop or taking a lab exercise offline.

## 2. What you plan to build

**✍️ Your answer (required):** A teacher is taking a Python workshop offline. The instructor's Python 3.12 laptop can use NumPy 2.5.5. The lab still runs Python 3.11. Wheelcase lets an agent check every machine, count shared files once and save a precise packing list before the class loses connectivity.

The instructor may need one version across the class. A field researcher might instead need an older version present before a replication cutoff. The App checks exact pins and file metadata. It ranks eligible files by each target's ordered tag list, then filename, and counts identical files once by digest. The instructor decides whether to change a pin, drop a machine or raise the storage budget. The App never runs package code.

| Workflow | Successful action and evidence | Failure or control |
| --- | --- | --- |
| Inspect a release | From project history, select a version, filter wheels, and open a file's tags, size, digest, upload time and Python constraint. Preview a pin against every selected target with a reason for each inclusion or miss. | [NumPy 2.5.5](https://pypi.org/project/numpy/2.5.5/) requires Python 3.12 or later. A CPython 3.12 Windows wheel cannot cover a 3.11 machine. A source archive cannot fill a missing cell. Reads leave state unchanged. |
| Pack for a group | Save or revise a named draft with 1–3 exact project pins, 1–8 target IDs and a byte limit. Review coverage and confirm a frozen manifest. Retain the draft version, per-target choices and unique file total. | No freeze with a missing pair, a withdrawn file, stale target or excess byte. Abandon edits or discard a draft. A revised plan starts a new version and preserves prior frozen bytes. |
| Recheck and export | Reopen by name or ID, compare with current targets and catalog, then get the exact UTF-8 JSON for a frozen version. Exporting to Files is a separate optional Agent action. | A changed machine flags affected cells when compared against the frozen target snapshot. The frozen version stays readable and is never silently repaired. A cancelled draft cannot freeze. Failure to save a copy leaves the manifest intact. |

**Concrete test.** On Windows x86-64, [NumPy 2.4.6](https://pypi.org/project/numpy/2.4.6/#files) needs two wheels for CPython 3.11 and 3.12 (12,608,406 and 12,321,687 bytes). [Ruff 0.17.4](https://pypi.org/project/ruff/0.17.4/#files) uses one 10,292,922-byte `py3-none-win_amd64` wheel for both. Check four target assignments, three files and 35,223,015 bytes. One byte less must fail, even on a direct MCP call.

## 3. Potential app connections

- **Internal personal apps (required):** Optional [Files 1.0.0 tools](../../apps/files/tools.json) at `43bb3f3` for export only. Demonstrate a separate authorized Agent reading the confirmed manifest and using `files.put` with filename, `application/json`, base64, SHA-256, observed version and request ID. Verify `files.get` and `files.read(id, number)` on the bound account, matching version, bytes and hash even after a newer copy. No App calls another App's internals.
- **Other apps and websites (required):** Offline snapshot from the [PyPI Index API](https://docs.pypi.org/api/index-api/). No network or package downloads during runs. The 2026-12-28 [index](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/proposal-index/proposals/proposal-list.md) and PR search for PyPI, wheel and package manager found no equivalent. [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) covers compute jobs and [RevisionDesk #578](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/578) covers model access. Neither supplies this catalog or is required.

### Integration details

- **Operations and access (required):** The business GUI and Agent share read-only `wheelcase.projects`, `wheelcase.releases`, `wheelcase.files`, `wheelcase.targets`, `wheelcase.preview`, `wheelcase.plans` and `wheelcase.manifest`. Writes are `wheelcase.save_draft`, `wheelcase.discard` and `wheelcase.freeze`. Only Infra has `env.load_seed`, `env.validate_bundle`, `env.apply_event`, `env.event_status`, `env.advance_time`, `env.snapshot` and `env.reset`. No reviewer console. Use separate bindings for independent runs.
- **State and lifecycle (required):** Seed the public file catalog and one bound account's target inventory, saved drafts and frozen versions per run. Recompute on freeze against explicit confirmation of the preview, exact targets, tags, budget and selected file IDs. Freezing, discarding and replacing require explicit confirmation. Core rejects stale `expected_version` or changed use of a `request_id`. An identical retry returns the original receipt with version and ID. After a timeout retry unchanged or reread before further action. Preserve input on conflict and require reconfirmation. Join the supplied trace to audit and receipts by run, request and version before reset. Count replays once. Reset restores this instance's loaded data and clock in a new epoch. No arbitrary restore or cross-App rollback.
- **Events and notifications (required):** One Infra event changes a seeded machine's environment. Match the target and its expected revision, change it once and expose the difference on preview and recheck, including plans created in the run. Reject missing, ambiguous or stale targets. Duplicate events replay. No Messaging in either direction. No reservations or expiry timers. `ctx.virtual_now` bounds visible uploads and timestamps writes.
- **Shared data and dependencies (required):** `apps/wheelcase/` 1.0.0 with local registry, [runtime 1.6.0](../../runtime/README.md), Core API 1.2.0 and [Web Host](../../runtime/web/README.md), Node 18/22. Standalone except for the separate Files example. Bind both accounts to the same synthetic person for that example. File IDs bind project, version, filename and digest. Reject inconsistent rows or dangling IDs. One JSON seed under 1 MiB (full MCP request under 2 MiB) and manifest under 32 KiB, zero packaged wheels.

```json
{"event_id":"swap1","at":"2026-11-20T15:30:00Z","operation":"wheelcase.replace_target","payload":{"id":"lab-west","from_revision":1,"profile":"cp311-win_amd64"}}
```

A NumPy 2.5.5 draft for this single CPython 3.12 machine covers the lab at 15:29. The change to 3.11 must leave a gap. Reset to the same 15:29 UTC seed to reproduce.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Web / app construction | Project and release history, file filters and detail, packing list and saved versions. Compare project history, file filters and detail to [history](https://pypi.org/project/numpy/2.5.5/#history), [files](https://pypi.org/project/numpy/2.5.5/#files) and [file detail](https://pypi.org/project/numpy/2.5.5/#numpy-2.5.5-cp312-cp312-win_amd64.whl) at 1280 × 900. | Run PALE layout comparison, publish the report and redacted pairs, retain failed captures. Verify keyboard, reload, back, narrow width, cancel, denied writes and mid-preview changes with browser steps and independent MCP readback. | 1.75 |
| Data and image collection | Collect all three public indexes for NumPy, Ruff and uv. Preserve factual names, versions, tags, Python requirements, upload timestamps, digests, byte sizes and observed yank flags. Omit biographies, contact details, README text, logos and binaries. | Report raw counts, hashes, serials, access dates, normalization, omitted tags and date gaps. Keep raw responses local. Text tables need no product photos. License local interface icons separately. | 0.75 |
| Synthetic data and assets | Separate smoke and full seeds. Three alternative synthetic lab inventories with scripted swaps and private plans, including endpoint activity. Derive [supported tags](https://packaging.python.org/en/latest/specifications/platform-compatibility-tags/) for fixed CPython 3.11–3.13 profiles on Windows x64/ARM64, macOS 14 ARM64 and Linux x86-64 (glibc 2.28 or musl 1.2). | Test ordered tag intersections, compressed tags, exact version boundaries and exclusions against Python `packaging`. Reject unknown profiles or constraints. No automatic version substitution. | 0.5 |
| App integrations | Export from the GUI-confirmed plan via separate Agent calls. Match the Files GUI result to MCP readback. | Show both Apps' versioned records. Missing, incompatible or denied Files leaves local export available. Replay identical uncertain writes and inspect destination before creating another copy. | 0.5 |
| Validation and reset | Run business tests, `app:verify`, independent stdio clients and Playwright against the approved base and candidate. | `apps/wheelcase/evidence/README.md` links versions, hashes, exact commands, receipts, traces, comparison report, full data counts, errors and clean reruns. Run the real-data and layout reports. Reviewers judge visual fidelity and target realism. | 1 |

**Coverage and time.** A 2026-12-28 metadata probe found 1,709 distinct stable wheel filenames for the selected tag sample across all 24 months, 43 in November 2026. Load the filtered corpus in one `env.load_seed` request at 2026-12-31T23:59:59Z. Page over all results and compare totals against the source selection and GUI. Report distinct UTC dates, monthly coverage, real versus synthetic by kind and any gaps for 2025-01-01 through 2026-12-31. For earlier seeds exclude later uploads. Report absent files as outside this snapshot, never as proof that no build exists. Treat a [yank](https://packaging.python.org/en/latest/specifications/file-yanking/) as a collection-time flag, never infer its date or claim a historical index reconstruction. No future uploads invented.

- **Milestones, owners and dependencies (required):** @infinityscroll owns each step. After approval, pin data and profiles, then implement preview, draft, freeze, reset and public MCP tests. Submit runnable v1 and evidence by day 12. Finish GUI comparisons, Files replay and validation by day 20. Submit the core before polishing comparisons if other reviews overlap. No platform changes needed.
- **Resources and total effort (required):** 4.5 person-days including about two for the first runnable version. Automated checks on a CPU laptop, less than 400 MiB working storage. No paid services.
- **Scope boundary and open questions (required):** Direct stable wheels only. No source builds, dependency resolution, installs or claims of runtime compatibility. Packing and saved versions are extensions without matching PyPI screens. Request N/A for those pairs with ordered browser evidence. Agree exceptions before scoring.
- **License and external dependencies (required):** MIT for new code and private fixtures. Record source URLs and access dates for factual file metadata. No project code, user material or branding redistributed. Use the published metadata format and Python `packaging` for offline verification only. No hosted dependencies.
