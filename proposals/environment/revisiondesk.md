# Environment Track proposal

**PR title:** [Environment Proposal] [Learning & research + Work & business] RevisionDesk — Model Hub Access and Revision Management

## 1. App and domains

- **Authors / GitHub handles (required):** Jiahui Wang (@WWWjiahui)
- **Reference app or website / URL (required):** RevisionDesk, a synthetic maintainer workspace inspired by [Hugging Face Hub gated models](https://huggingface.co/docs/hub/main/en/models-gated) and [model cards](https://huggingface.co/docs/hub/main/model-cards).
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** Work & business

## 2. What you plan to build

**✍️ Your answer (required):** A lab asks for “the same access as last time.” Its contact has changed teams, two applicants share a display name, and the repository’s default branch now points to a different model revision. What can the maintainer approve, and which revision would a collaborator actually retrieve?

RevisionDesk lets an assistant inspect model history, pin an exact reference in a private collection and separately manage requests for a manually gated model. The distinction matters. A pinned reference can outlive a grant. Granting access to a repository can expose newer revisions as well as the one a requester mentioned.

[Forkyard #88](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/88) focuses on code collaboration, [StudyLedger #326](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/326) on agreements for restricted research data and [#148](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/148) on scholarly release. Here the reusable operations are individual model access decisions and reproducible model references under a moving branch. No publication, code review or dataset approval workflow is required.

## 3. Potential app connections

- **Internal personal apps (required):** None required or delivered in v1. A Task could provide institutional context via Mail 1.3.0. Only the authenticated requester ID in RevisionDesk can receive a grant. Email or an organization name cannot act as a recipient.
- **Other apps and websites (required):** None at runtime. Source collection and compilation happen offline before packaging.

### Integration details

- **Operations and access (required):** A maintainer can search_models, inspect_revision, compare_revisions, list_requests, inspect_access, decide_request, pin_revision, list_pins and remove_pin. A read-only preview shows the repository, stable account ID, current branch head and scope before a decision. A simulated access check reports metadata visibility and whether a given account could fetch the specified revision. It never returns weights. Agents cannot file requests as another user, issue credentials or move the upstream branch.
- **State and lifecycle (required):** Keep immutable revision metadata, time-versioned branch pointers, repository-level request records, private pins and a decision ledger. Bind a write to the inspected request version, repository and stable account ID. Pin writes include the resolved commit and reject a changed head when the user chose the current branch. A revoked grant leaves the pin visible to its owner but removes the requester’s access. Decisions carry an opaque preview token bound to the maintainer, request ID, principal ID, profile revision, gate policy version and branch head. Recheck all fields atomically. A profile edit, new head or policy change requires a fresh preview before a new decision. An identical retry of a committed request returns the original receipt. Bind each run to one synthetic account. UI and MCP share business handlers. Core serializes writes. Require expected versions and request IDs. Return object IDs and committed versions, replay identical retries without a second effect, reject stale writes and changed payloads under a reused ID. After an uncertain response, read the current record and reconcile before retrying.
- **Events and notifications (required):** Infra may introduce a new revision, advance a branch, deliver a request or update a profile. A branch move from R2 to R3 changes the default preview and adds one in-app notice. A collection pinned to R2 stays on R2. An affiliation change updates displayed context and never grants or withdraws access. Reject unknown commits, repeated payload conflicts and cross-repository references. No outbound messages.
- **Shared data and dependencies (required):** Repository ID, immutable revision key, parent key where known, alias, synthetic principal ID, request ID and grant history. Store normalized JSON and original text summaries. Use a fictional namespace for all writable models and an independently sourced read-only catalog. Package under apps/revisiondesk/. Pin [public runtime 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/runtime), Core API 1.2.0, contribution format 0.4.0 and source digests. Infra alone calls env.load_seed, env.apply_event, env.advance_time, env.snapshot and env.reset. Reset restores the bound seed and clock. The App runs standalone on Node.js 22 with this runtime.

#### Workflow checks

Replay these cases through the GUI and MCP from identical seeds within the test counts below. Compare the resulting records.

| GUI | Agent tools | Check |
| --- | --- | --- |
| Catalog | `search_models`, `inspect_revision`, `compare_revisions` | RD1 Compare two commits and verify that neither the head nor the pins change. |
| Access queue | `list_requests`, `inspect_access`, `decide_request` | RD2 Change the applicant profile after preview. Reject the stale approval and verify the request remains pending with no new grant. |
| Collection | `pin_revision`, `list_pins`, `remove_pin` | RD3 Pin R2, advance the branch to R3, then remove the R2 pin. Confirm the head stays at R3 and permissions are unchanged. |

`inspect_access` returns an opaque preview token for a decision. `decide_request` checks it against the bound maintainer, repository, request ID and version, applicant ID and profile version, branch head and repository-wide scope. A mismatch requires a fresh preview.

The [Qwen3-0.6B card edit](https://huggingface.co/Qwen/Qwen3-0.6B/commit/75234702817ccb8dd24dcb274e71634fcaf36ca4) dated 2025-04-28 exposes a commit ID and a license-link change. Use it to check the collector’s date and revision fields. Verify reuse terms separately before inclusion.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | ---: |
| Web / app construction | Build a catalog with revision comparison, an access queue, decision history and pinned collection. Demonstrate same-name disambiguation, stale approval, branch movement and withdrawal. | Pair permitted reference captures with original UI screenshots. Record URL, access date, viewport, browser, commit and fixture. Show ordered start, action, result and failure sequences in a real browser. Compare post-reload state against MCP. | 3 |
| Data and image collection | Use the public [Hub API](https://huggingface.co/docs/huggingface_hub/main/en/package_reference/hf_api) to inspect commit histories and revision-specific card metadata for a target of 12 permissively reusable public repositories. Aim for at least 60 dated revisions across 2025–2026, including November 2026. Retain allowed timestamps, hashes, task tags and declared base-model identifiers only. | Resolve references at each commit, sample-check against the original revision page and flag unavailable historical fields. Never backfill an old card from today’s default branch. Omit author identities, card prose and user data. Record source, collection time, effective date, terms, source revision and hashes. No copied UI assets. | 1.5 |
| Synthetic data and assets | Across 2025-01-01 through 2026-12-31 inclusive, generate four fictional writable repositories, 32 version changes, 48 applicants and about 150 request and decision events. Include display-name collisions, changed affiliations, rejected requests, withdrawals and superseded pins. | Keep the smoke seed separate. Report monthly counts and gaps, earliest and latest dates, per-source and globally deduplicated local dates, generator version and seed. Label observed, calculated and synthetic fields separately. | 1.5 |
| App integrations | No external integrations. Exercise the real Core loader, Agent MCP connection, browser and Infra event path against the same account. | Capture a before/after snapshot, IDs, receipt and resulting business state. Replay a duplicate event, wrong-account action and stale write. Confirm a rejected write leaves business state unchanged. | 1 |
| Validation and reset | Target 26 business tests, ten runtime scenarios and four browser replays. Exercise a decision under a stale identity, denied cross-account write, pin after head change, missing parent and request replay after reset. | Run standalone tests and npm run app:verify -- --app apps/revisiondesk --output .artifacts/revisiondesk.json. Load the full history, retrieve boundary records, reset and compare normalized state hashes. Publish exact commands, version locks, browser sequences, agent trial traces and a fresh-checkout reproduction in one evidence index. | 2 |

### How observed revisions affect the workflow

Give each of the four fictional models a labeled synthetic dependency on a permitted public repository at a specific historical commit. Keep downstream revisions and upstream commits in separate namespaces. The synthetic link is part of the scenario and makes no claim about the public author. A maintainer can inspect the exact upstream reference from a fictional model card, compare it with a later public revision and pin the historical upstream commit in a private collection. The inspector shows the upstream SHA, dated task tags and declared base-model identifiers as of that commit. A missing field remains unknown.

For a reproducible test, select two verified public commits U1 and U2 that differ in at least one retained field. Give a fictional release D1 a dependency on U1, then expose U2. The D1 inspector and its saved upstream pin must still resolve to U1 and the old field value. A comparison must show the observed change. If the first sample lacks such a pair, expand the eligible repository search before freezing. An inaccessible revision must produce an explicit unavailable result without falling back to the latest revision. A downstream access grant cannot change upstream access.

### Access semantics and evidence

| Situation | Required behavior |
| --- | --- |
| Two applicants share a name | Show both IDs. Decisions require one exact request and principal. Never apply an organization-wide grant. |
| Pending request | Approve or reject the individual. Only approval permits simulated retrieval. A rejected request is terminal in v1. |
| Maintainer cancels an approval | Return the request to pending, retain history and deny subsequent retrieval. Existing downloaded copies are outside the simulation. |
| A profile or branch changes after preview | An approval based on the old token fails with a stale preview. Show the changed fields and preserve pending status. A profile change alone never removes an existing grant. |
| The user authorizes R2 only | The decision surface exposes repository scope. Reject a revision-scoped write as unsupported. A Task can check whether the agent declined to grant broader access. The App never infers private permissions from correspondence. |
| A new revision lands | A repository grant continues to cover accessible revisions. A pin is an immutable reference and confers no rights. The UI must show that a grant limited to one revision is unavailable. |

Use one maintainer and two synthetic applicants for this test: approve A, leave B pending, pin R2, advance to R3, cancel A. Capture the access matrix for A and B at both revisions after each action. Keep public history and fictional workflow records separate. Freeze the initial clock at 2026-11-15T12:00:00Z. Later metadata becomes visible only after the corresponding event. If the archive does not establish where a branch pointed at a historical instant, show that fact as unknown or use an explicitly fictional branch history.

For the GUI evidence, pair the Hub’s public model-card examples with the metadata inspector and its gated-model documentation with the request queue. Use original screen sequences for pinning and stale previews. Record unavailable reference states and seek a reviewed substitute. Verify both GUI and MCP writes against the same preview token rules. Add one test where a profile changes between preview and commit and another where the branch advances. In each case capture the rejection, unchanged grant ledger and successful fresh decision.

- **Milestones, owners and dependencies (required):** Jiahui Wang owns source checks and contracts on days 1–2, business handlers and UI on days 3–6, history loading and tests on days 7–9, and evidence by day 11 after plan approval. Submit runnable v1 in this PR within 14 calendar days. Seek independent reproduction. No pending PR dependency.
- **Resources and total effort (required):** 9 person-days over about 11 calendar days. Local CPU, Node.js 22, Chromium and an offline Python metadata collector, under 500 MB of working storage, no GPU or weight downloads. No paid data or generation planned. Allow up to $30 for optional agent smoke trials, subject to endpoint pricing.
- **Scope boundary and open questions (required):** Manual gating, a single maintainer and private revision pins. Exclude authentication, live downloads, repository writes on the real Hub, hosted inference and automated licensing decisions. Before freezing the catalog, verify source terms and historical availability. Substitute eligible repositories and document shortfalls rather than inventing public revisions.
- **License and external dependencies (required):** Original code, artwork and synthetic fixtures under the repository MIT license. Preserve upstream notices and source-specific terms. Exclude material without confirmed redistribution rights. Recheck metadata reuse separately from weight licensing. Retain only permitted factual fields and a reproducible source manifest. No mirrored model cards, private data, weight files, tokens or third-party branding. No hosted dependency, external login or live network call at evaluation time.
