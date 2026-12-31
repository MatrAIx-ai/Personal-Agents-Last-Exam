# Environment Track proposal

**PR title format:** `[Environment Proposal] [Media & entertainment] CueNudge subtitle timing corrections`

## 1. App and domains

- **Authors / GitHub handles (required):** Yichen Guo ([@eason-hk-barcelona](https://github.com/eason-hk-barcelona)).
- **Reference app or website / URL (required):** CueNudge is an independent, single-page subtitle timing editor. [ReelFlock Subtitle Shifter](https://reelflock.com/en/subtitle-shifter/) provides the public reference for pasting text, choosing a range, shifting by an offset and comparing times. The saved revision and undo rules below are local to CueNudge.
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** A viewer has two cuts of the same home video. Only the middle captions of the shorter cut are early. Their agent must reopen the right draft, shift the requested lines, keep approved captions on either side fixed and produce a corrected SRT. A later request can reverse the last change without overwriting an intervening correction.

The single screen has a draft selector, a paste field, first and last cue numbers, a signed offset in milliseconds and a before/after table. A local download serializes the selected saved version. No video or audio is needed.

| Operation | Example and observable result | Failure case |
| --- | --- | --- |
| Load a draft | Paste a numbered UTF-8 SRT under a cut name. Save a new draft with its own ID or reopen a dated cut from the list. | Reject malformed timing lines and ambiguous numbering with a block number. Two drafts can share a display name. Never pick one by name alone. |
| Preview and apply | Select cues 2–3 and shift both by +500 ms. Cue 3 ends at 7,350 ms. Cue 4 still starts at 7,700 ms. Apply once and record the revision. | +900 ms instead puts the end at 7,750 ms. Show the conflict and leave the stored text unchanged. Editing the range or cancelling discards the old preview. |
| Undo and export | Restore the prior timing with one new revision, or export the specified current revision and verify the downloaded text. | A different tab has saved a newer revision. Reject a stale apply, undo or export and reload the actual cut. Never silently shift it twice. |

Each cue has a stable position in its draft. Timing edits preserve the exact text, line breaks within each cue and duration. Require 1–200 consecutively numbered blocks and at most 64 KiB of normalized UTF-8 text. In this scope, timestamps use two-digit hours and integer milliseconds. A range is contiguous and inclusive. Reject a negative start, end at or after 100 hours, nonpositive duration, out-of-order start or overlap. Touching intervals are allowed. The no-overlap rule is an editor choice. Normalize CRLF to LF and omit an optional BOM on export.

[CutRoom #239](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/239) covers release review and media assets. [Quorumble #298](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/298) supplies meeting transcripts. [Task #840](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/840) selects a display preset. CueNudge changes the time intervals in a viewer's personal subtitle track. None of these PRs is a dependency.

## 3. Potential app connections

- **Internal personal apps (required):** None. Use pasted text, App-owned drafts and local export. No reads or writes to Files, Mail or the clipboard on the user's behalf.
- **Other apps and websites (required):** None at runtime. No speech recognition, translation, remote uploads, streaming or publication.

### Integration details

- **Operations and access (required):** One HTML page, CSS and plain JavaScript on the [Web Host](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/web/README.md). Six Agent MCP tools share the Node business layer. `list`, `get` (including canonical SRT for export) and `preview` are reads. `create`, `apply` and `undo` are writes. The browser makes a local UTF-8 download from a successful read. Render captions as literal text.
- **State and lifecycle (required):** Bind one account per run. Store draft ID, cut label, immutable cue text, current timing, revision, one undo snapshot and a compact change history. Apply requires the previewed draft ID, base revision, range and offset. Revalidate all constraints before committing. Undo consumes its snapshot. Use Core expected versions and request IDs. Identical retries return the original receipt, conflicting reuse fails. Only Infra can load a history, set virtual time, snapshot or reset. Reset restores the seed and drops subsequent edits and receipts.
- **Events and notifications (required):** No external event handler or notification channel. Simulate a competing edit through another authorized client against the same run. Timestamp saves with `ctx.virtual_now`.
- **Shared data and dependencies (required):** Self-contained App with a package-local registry example on [PALE runtime 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/README.md), Core API 1.2.0. Text in JSON only. No binary asset store or standalone server.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | One editor, an inline draft list, a parser and pure range transforms. Use the same authored input on the public reference and the App. | Compare the paste, range and preview states at matched viewports. Capture the interaction through apply, reload, undo and rejection. | 1.5 |
| Data and image collection | Check the public controls and [Library of Congress SRT description](https://loc.gov/preservation/digital/formats/fdd/fdd000569.shtml). Record dates, URLs and reuse notes. No catalogue or artwork. | Preserve raw reference captures locally and publish permitted, redacted evidence. Verify the chosen subset against representative examples. | 0.25 |
| Synthetic data and assets | Author 24 short original scenes. Generate four account histories with about 48 cuts and 96 edits across 2025-01-01 through 2026-12-31 UTC. Include alternate cuts, tiny gaps, multiline text and prior corrections. | Check every revision by replay. Report monthly counts, source labels, distinct save dates and gaps. Use a separate four-cue smoke fixture. | 0.75 |
| App integrations | Register six tools, the Web Host controller and account-bound seeds. No external dependency. | Load histories under 2 MiB each through public Core. Compare the exact downloaded UTF-8 bytes with the MCP readback. | 0.5–1 |
| Validation and reset | Business tests, Node 18/22, `npm run app:verify`, MCP and browser tests. Include stale writes, retries, invalid ranges and reset. | Run `gui-layout-compare` for agreed reference views. Index commands, versions, before/after text, byte checks, ordered screenshots and any gaps. | 1–1.5 |

- **Milestones, owners and dependencies (required):** Yichen Guo owns delivery and maintenance. Confirm data and reference scope on day 1, implement the editor and tools on days 2–4, load histories and check evidence on days 5–7. Target a runnable first submission in this PR by day 8 after design approval.
- **Resources and total effort (required):** 4–5 person-days. Local Node, Chromium and text fixtures under 5 MB combined. No paid API, GPU, hosted service or framework build.
- **Scope boundary and open questions (required):** Please confirm the private-only history plan and manual review of local draft and undo controls that lack a reference counterpart. The source tool processes user-supplied text without exposing a public history. November 2026 entries are synthetic. Record the actual date of reference checks separately. If public date anchors are required for this scope, agree on appropriate material before implementation. Exclude styling, WebVTT, retiming for gradual drift and media playback.
- **License and external dependencies (required):** MIT for original code, dialogue and fixtures. No film transcripts, third-party subtitle files or copied logos. No online dependency during evaluation.
