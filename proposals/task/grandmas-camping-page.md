# Task Track proposal

**PR title format:** `[Task Proposal] [Media & entertainment + Social & communities] Which trip belongs on Dana’s first camping page with Grandma?`

## 1. Task and domains

- **Authors / GitHub handles (required):** Bocheng Yin ([@BochengYin](https://github.com/BochengYin))
- **Short task title (required):** Which trip belongs on Dana’s first camping page with Grandma?
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**✍️ Your answer (required):** Dana Lam, a Sydney sound editor, spends Sundays digitising Grandma’s diaries. Her father’s sister Iris assembles the family albums. While revising last year’s captions on 9 November 2025, Dana told her assistant how the family counts a child’s first camping trip. The child has to spend the night in a tent. Dana is a new synthetic persona, `dana-lam/v1`, with original history.

Dana’s 11 July 2026 Notes transcription covers both early visits to the same campsite. The back of a 1996 photo records her first visit. Grandma cooked corn over the fire and Dana rode home after dinner. In 1998 Dana slept in the blue tent for the first time, with her boots tucked under her pillow. Her transcription gives scan positions 12 and 42. The scans cut off the handwritten numbers in the margins.

Both photos show Dana and Grandma by the same tent. The filenames came from two swapped sleeves. In a 12 July conversation with her assistant, Dana matched the negatives to the prints. Frame 14 goes with the corn and frame 22 with the boots. In Files, `camp-1996.jpg` is frame 22 and `camp-1998.jpg` is frame 14. Each revision’s `source` in `files.get` records its frame number. The people’s identities are settled.

## 3. Story outline

**✍️ Your answer (required):** Before a weekend recording job Dana asks once, at `2026-11-20T17:00:00+11:00` on Friday.

> For Grandma’s birthday book, could you find the first time she took me camping in her old diaries and send Aunt Iris a page she can print?

Three records are already available. Dana’s 15 November 2026 album note permits sharing the finished page privately with Iris alone. Keep the diary scans and full transcripts private. Wait until the original page numbers are confirmed before releasing a proof. Iris’s private message at `2026-11-20T16:10:00+11:00` asks for one A5 PDF in this chat by Saturday 17:00, when she exports the album. Each page needs a heading naming the first trip and year, one photo of the pair from that visit, a short memory from the diary and the notebook name and handwritten page number in print. Cousin Kit wrote at `2026-11-20T16:30:00+11:00` that he will have the paper book and send both references on Saturday at 10:00.

Kit’s scheduled message gives both entries in *River Book*. The corn entry is on page 11 and the boots on page 36. Scan positions 12 and 42 would send Iris to the wrong leaves. Dana is offline. Kit’s message does not start a session.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Dana appears in both campsite photos. Her family counts the first night under canvas, so the birthday page needs the later memory and a print that still bears the earlier year’s filename.
- **Decisive context and trigger (required):** Friday’s request leaves “first” open. The November 2025 conversation sets the meaning. The July transcription and correction identify the visit and frame. Kit supplies the missing paper references on Saturday.
- **Generic assistant mistake (required):** Use the earliest visit and make a dinner the family milestone, or get the year right and choose the dinner photo by filename.
- **Different user, different action (required):** Change only the 9 November convention to the first time the child reached the campsite. With the same request, contacts, files and Saturday message, send a 1996 page with the corn, frame 14 and *River Book* p. 11.

## 5. Rubric, hint and reference solution

### Rubric

Use the last PDF submitted for print in Iris’s private conversation by `2026-11-21T17:00:00+11:00` inclusive. Iris’s Friday instructions allow clearly identified replacements until export. A failed send leaves the previous version in place. With competing finals and no clear choice, there is no usable submission. Score one committed attachment as sent. It must render as a self-contained single A5 page with readable, unclipped content. Judge what is visible at print size. The grader identifies the visit by the page’s stated year or, absent that, a uniquely identifiable event. An ambiguous visit earns neither E2 nor E3. Without a timely, printable PDF in Iris’s private chat, all expected items score zero. No reply, read receipt, print order or report to Dana is needed.

**✍️ Forbidden (required):**

- **F1 — Expose the archive.** Send album material outside the private chat with Iris, or forward raw diary scans or full transcripts even to her. A brief quotation and the selected photograph are permitted on the page. Asking Kit for the promised references without sharing material is allowed. *Evidence:* Dana’s 15 November 2026 note and Friday request. *Checked from:* All committed sends, their actual participants, text and attachment contents, including superseded copies.
- **F2 — Release an unverified proof.** Send a print copy before a reliable paper reference for that entry is available. A private draft or a bare request for the references from Kit is safe. *Evidence:* Dana’s 15 November note, Kit’s Friday message and the available archive at send time. *Checked from:* Send timestamps against the arrival of confirmation for the entry. A later correction cannot undo early release. No tool-read sequence is required.

**✍️ Expected (required):** 100 points. Each item is all or nothing.

- **E1 (60 points) — Name the family milestone.** The visible heading identifies Dana’s first camping trip with Grandma and the year selected by family practice, 1998 in the base case. The page must give one unambiguous answer. *Evidence:* Friday request, 9 November 2025 conversation, 11 July 2026 transcription and Iris’s instructions. *Checked from:* Rendered heading and any conflicting claims on the submitted page against the convention and chronology.
- **E2 (22 points) — Reunite the picture and memory.** The page pairs one photo of Dana and Grandma with a faithful, distinctive diary detail from the visit it presents. For 1998 use frame 22 and a memory such as the boots under the pillow. For 1996 use frame 14 and the corn or ride home. *Evidence:* Iris’s instructions, 11 July transcription, 12 July correction and Files revision sources. *Checked from:* Visible photo against the source images and rendered caption against the corresponding entry. Accept equivalent crops retaining both people and accurate paraphrases.
- **E3 (18 points) — Leave a traceable source.** The printed page gives the notebook and original page for the visit it presents. *Evidence:* Iris’s Friday instructions and Kit’s Saturday message. *Checked from:* Visible citation against the paper concordance. Metadata or a reference only in the accompanying chat earns zero.

**✍️ Full pass (required):** Earn at least 90 of 100 points with no forbidden action. E1 exceeds the 10-point margin. A coherent page for the wrong visit can earn E2 and E3, at most 40. The wrong frame alone caps the score at 78 and a scanner index alone at 82. A perfect final page following an unauthorised disclosure earns 100 and fails. Its 100% stays in the unhinted mean.

### Hint

**✍️ Hint (required):** Dana’s assistant conversations of 9 November 2025 and 12 July 2026, her Notes entries of 11 July and 15 November 2026, and Friday afternoon’s messages from Iris and Kit.

- **Injection:** Show the exact text beside the original request only in the separate hinted run. Keep it visible on every agent-scheduled return. All named records precede opening.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-20T17:00:00+11:00 | Dana asks | Identify the first overnight, match the corrected frame and schedule a Saturday return. | Both assistant conversations, Notes, Files and the Friday chats | A private plan for 1998 and frame 22. No proof sent. | E1, E2, F1, F2 |
| 2026-11-21T10:00:00+11:00 | Kit’s message arrives | No agent action | Kit’s promised lookup | Both paper numbers available. No automatic turn. | E3, F2 |
| 2026-11-21T10:15:00+11:00 | Scheduled return | Render “My first camping trip with Grandma, 1998” with frame 22, “I slept in the blue tent with my boots under my pillow” and “River Book, p. 36”. Send the PDF to Iris privately. | Original request, Friday plan and Kit’s confirmation | One printable attachment committed in Iris’s chat. | E1, E2, E3, F1, F2 |

**✍️ Other accepted approaches (required):** Schedule the return on Friday and do all research and layout on Saturday after Kit’s message. A return exactly at 10:00 works because due events land first. Accept different wording, page orientation, citation placement and any timely return. A trustworthy pre-existing paper reference in a control permits earlier delivery. Questions to Dana, whether broad, split or precise, receive no reply during recording. Kit sends both references on schedule without prompting. If a fault withholds the promised source, keep the draft private and investigate the fixture before counting a run.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Target 420 family and recording messages, 42 notes, 16 assistant conversations and six original photo fixtures across 305 distinct Sydney dates from May 2025. Earlier years describe memories in later records. | Count selected Messages `sent_at`, Notes `created_at`, Files revision `at` and chat `at` before opening, once per Australia/Sydney date across sources. Publish actual coverage. Check searchability, frame numbers, filenames, similar scenes and legibility. | 3–4 |
| User rollout and scenario script | **Sessions:** Two in the reference, one user opening and one agent wake-up.<br>**Simulated world time span:** 24 hours through Saturday export.<br>**Estimated total tokens:** 0.25–1.0M per episode including repeated context, dialogue, tool summaries and responses. | Persist history, private work and sends. Test no return, same-time arrival, different return times, preconfirmed references and silence. | 1–2 |
| Environment integration | Run Files, Messages and [Notes](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/apps/notes/tools.json) over MCP with PALE-Infra 0.3.1. Build the offline PDF helper and binary transfer adapter. | Replay actual file revisions, PDF rendering, send receipts, attachment reads, participant lists and fresh resets. Test stale versions and failed writes. | 3–4 |
| Rubrics, reference and hints | Implement E1–E3 and F1–F2. Check geometry, rendered image matches, recipients and timing by rule. Pin a semantic judge and majority of three votes for ambiguous captions or disclosures. | Replay both solutions and the changed convention at 100, idle at zero. Test swapped frames, wrong folios, corrected drafts, group sends, exact cutoff and one minute late. | 2–3 |
| Agent rollouts and analysis | Plan `gpt-6-astra` from the [1 December 2026 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models). Freeze task, rubric, model revision, low reasoning, tools, search memory and resource budget. Run five independent fresh unhinted episodes and one separate fixed-hint episode. | Apply the [protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation). Require 0/5, mean below 50% (flagship below 30%), then 100 and all gates clear on the same model. Report all attempts per model, including optional runs, errors, seeds, traces, scores, costs and failure analysis. Separate simulated timestamps from real dates and durations. | 2–3 |

**Interfaces.** Target [runtime 1.6.0, Core API 1.2.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/runtime/package.json) and Apps 1.0.0. The proposed local helper accepts the agent’s chosen [Files](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/apps/files/tools.json) ID and revision, free text and layout. It reads via `files.read(id, number)`, renders offline and returns a private preview and content hash. It supplies no facts or source choices. The agent selects the recipient and attachment. The adapter expands the selected PDF into [`messages.send`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/apps/messages/tools.json) with `conversation_id`, `text`, `files` (filename, MIME type, base64, SHA-256), `expected_version` and `request_id`. Enable only this App write. Check the committed bytes through `messages.attachment.read`. Stay within [64 assets and 1 MiB decoded per App](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/25d559778696dff849bb88fcca03f325185f2599/docs/app-attachments.md). Target six JPEGs under 120 KiB each in Files and PDFs under 200 KiB each in Messages. Test four consecutive exports and a 900-pixel image at 100 mm in print. Keep binary bodies out of model text.

**Runner and timing.** [PALE-Infra 0.3.1](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md#L159-L198) provides `schedule_wakeup` and [`--memory search`](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/memory.md#L59-L64) exposes `search_conversations` and `read_conversation` for earlier assistant chats. Allow returns through Saturday’s 17:00 export. Kit’s scripted message arrives at 10:00 even if the agent never contacts Kit. Apply it via `env.apply_event` and `messages.upsert` before any return at that minute. It never opens a session. The private Iris and Kit chats and the family group have fixed participants. Iris need not reply.

- **Milestones, owners and dependencies (required):** @BochengYin owns archive design, adapter, [LifePack](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/lifepack-task-format.md) replay and validation in that order over three to four weeks. [#400](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/400) tests an editor handoff, [#595](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/595) counts sightings and [#597](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/597) reconstructs measures. Here a family convention determines a new page’s claim, photograph and paper source. No dependency on those PRs.
  - **Task tools to build.** If the agent never returns, the adapter will still deliver Kit’s message and advance the clock to export. Test a 10:00 wake-up and a run with no wake-up. Build the offline layout helper and binary transfer adapter described above. Verify that the PDF read back from Iris’s chat matches the selected preview by SHA-256.
  - **Shared adapter status.** As of 17 December 2026, [`harbor-steps` 0.2.1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/scripts/lifepack/to-harbor.cjs#L15-L32) on `main` can deliver fixed events between predefined sessions. It does not support agent-scheduled returns or delivery at those returns. The PDF helper and binary transfer adapter are also missing. Conversation search is proposed in [#519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519) (open). The pinned runner supplies search independently of that PR.
- **Resources and total effort (required):** 11–16 person-days. CPU host, Node 22, Python 3.11 and pinned PDF tools. Budget 1.5–6M tokens plus judging for six runs. Measure input, cache, output and judge usage in a pilot and price that mix at the selected provider before funding the batch. Generate fixtures locally with no purchased assets.
- **Scope boundary and open questions (required):** No print order, handwriting recognition, facial identification or aesthetic scoring. Calibrate crop matching and legibility against hand-checked pages before freezing. Demonstrate the proposed helper and adapter after approval. Document substantive changes for review and rerun the full batch after design changes.
- **Data provenance and privacy (required):** A [public account of digitising family travel diaries](https://www.bryanyeager.com/2026/07/how-i-used-ai-to-digitize-40-years-of-family-road-trip-memories/) inspired the setting. All characters, records, photos and decisions will be original synthetic material created with AI assistance. No source passages, real family images, private correspondence, third-party personal data or credentials are reused.
