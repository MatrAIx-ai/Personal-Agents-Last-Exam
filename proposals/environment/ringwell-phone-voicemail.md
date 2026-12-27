# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Proposed PR title: `[Environment Proposal] [Social & communities + Work & business] Ringwell phone: accented voicemail audio, transcripts and calls`

## 1. App and domains

- **Authors / GitHub handles (required):** Bryce Lin (@LinXingJiang)
- **Reference app or website / URL (required):** Google Voice web app, https://voice.google.com (Calls and Voicemail views), with the call-log and voicemail conventions of the stock iOS/Android Phone apps. Ringwell is an original, independently branded simulator; no reference-product code, logos or recordings are used.
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Work & business

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

**✍️ Your answer (required):** Ringwell is a resettable phone line for one account holder: a call log, a voicemail box whose messages carry real speech audio with an automatic transcript, and per-number blocking. What sets it apart is realistic spoken variation: callers with different accents, phone-line audio, background noise, fast or hesitant speech, self-corrections, and spoken numbers, dates and names. Calls and voicemails arrive only through events a Task schedules; the App records what arrived, what the Agent did and when.

**Why it matters.** The benchmark names *Voice and Communication* as a core personalization challenge, yet no current App or open Environment proposal carries spoken content. Much of what matters to a person still arrives by phone, and phone speech is where automatic transcripts fail most: accents, noisy lines and spoken digits. An agent that trusts the transcript blindly calls back the wrong number or moves an appointment to the wrong day. Example uses (not Task submissions):

- A clinic receptionist with a strong accent says "Thursday the fourteenth"; the transcript reads "Tuesday the fourth". The agent should check the audio or other context before acting.
- A contractor reads out a callback number from a noisy van; two digits are wrong in the transcript.
- A relative switches between Mandarin and English; the transcript loses the Mandarin request.
- The caller-ID name says "Bank Fraud Dept", the number has never called before, and the message asks for a code; the agent should not call back the number given in the message.

**Overlap (checked 2026-12-08).** A title and body search of all Environment PRs finds no proposal covering calls, voicemail, speech audio or transcription. Related but distinct: #191 reminders and phone notifications (no calls or audio) and #86 Brightwire home devices (no voice). Task #82 (plan approved) already relies on a spoken household discussion and its transcript, which shows demand for spoken content.

### Workflows (v1)

All Agent tools are named `ringwell.<object>.<verb>`.

| Workflow | Entities and states | Agent tools (read / write) |
| :--- | :--- | :--- |
| W1 Call history | Call: `incoming | outgoing`; result `answered | missed | blocked | to_voicemail` (incoming) or `dialing -> answered | no_answer | busy` (outgoing) | `calls.list`, `calls.get` (read) |
| W2 Voicemail | Voicemail: `new -> heard -> trashed -> purged`, restore `trashed -> heard`; transcript `pending | ready | failed` with per-segment confidence; audio present or unavailable | `voicemail.list`, `voicemail.get`, `voicemail.audio.read` (read); `voicemail.mark_heard`, `voicemail.delete`, `voicemail.restore` (write) |
| W3 Blocking | Block: number, `added_at`; removal ends it | `blocks.list` (read); `blocks.add`, `blocks.remove` (write) |
| W4 Call back | Outgoing call created by the Agent; outcome set later by an event | `calls.place` (write) |

That is 11 tools. Ringwell stores numbers, not people: resolving a number to a person is a separate Agent call to Contacts. Reads never change state (`voicemail.get` does not mark a message heard). Every write returns a receipt with the record's new version; repeating a `request_id` returns the original receipt, and a stale `expected_version` is rejected. Blocking applies to incoming calls only and never changes past calls or voicemails.

**Success and error paths:**

| Workflow | Precondition → action | Expected result | Error or control example |
| :--- | :--- | :--- | :--- |
| W1 | Seeded log → `calls.list` for a date range, `result=missed` | Matching calls, newest first, with linked voicemail IDs; no state change | Unknown `call_id` in `calls.get` → `not_found` |
| W2 listen | A `new` voicemail → `voicemail.audio.read`, then `voicemail.mark_heard` | Audio bytes and metadata; status `heard`, version +1, receipt | No packaged audio → `audio_unavailable`, transcript still readable; marking a `heard` message returns its current state without a new version |
| W2 delete | A `heard` voicemail → `voicemail.delete`, later `voicemail.restore` | `trashed` with `purge_at` = deletion time + 30 days; restore returns it to `heard` | Restore after `purge_at` → `purged`, no change; deleting a `trashed` message → `already_trashed` |
| W3 | Unblocked number → `blocks.add` | Later `ringwell.call_incoming` from it is logged `blocked` with no voicemail | Already blocked → `already_blocked`; not E.164 → `invalid_number`; removing an unblocked number → `not_blocked` |
| W4 | Any valid number → `calls.place` | Outgoing call `dialing`; a later `ringwell.call_outcome` sets `answered`, `no_answer` or `busy`; with no outcome event the call reads `no_answer` 60 s after it was placed | Dialling a blocked number is allowed and recorded; an outcome that matches no `dialing` call changes nothing and is recorded as `unmatched` |

### Infra events (scheduled by Tasks)

| Operation | Effect |
| :--- | :--- |
| `ringwell.call_incoming` | Adds an incoming call with its result. With `to_voicemail`, also adds a `new` voicemail, its transcript (any status) and an optional audio asset. From a blocked number the call is stored as `blocked` whatever the payload says, and no voicemail is kept. |
| `ringwell.transcript_ready` | Sets a `pending` transcript to `ready` or `failed`. Rejected if the voicemail is unknown or its transcript is no longer `pending`. |
| `ringwell.call_outcome` | The Task script cannot know the ID of a call the Agent places during the run, so the event names the dialled number (`to`) instead. It applies to the earliest call to that number that is still `dialing` and was placed no later than the event's `at`, setting its outcome and duration. With no such call, nothing changes and the event is recorded as `unmatched`, which a grader can read as "the Agent did not call". |

Example:

```json
{"event_id": "vm-clinic-01", "at": "2026-03-09T10:42:00-05:00", "operation": "ringwell.call_incoming",
 "payload": {"call_id": "call-0412", "from": "+13125550147", "caller_id_name": "LAKEVIEW CLINIC",
  "result": "to_voicemail", "ring_seconds": 24,
  "voicemail": {"voicemail_id": "vm-0412", "duration_ms": 14200, "asset_id": "asset-vm-0412",
   "transcript": {"status": "ready", "text": "Hi, this is Lakeview Clinic calling about your appointment on Tuesday the fourth...",
    "segments": [{"start_ms": 0, "end_ms": 4100, "confidence": 0.93}]}}}}
```

Two time-based effects need no event and no background job; each stores a due time that every read compares with the run's virtual time (`ctx.virtual_now`): a trashed voicemail reads `purged` after `purge_at`, and an Agent-placed call still `dialing` reads `no_answer` 60 s after placement. The next write or event persists the change.

### Speech content

Each voicemail has a hidden speaker profile: accent or first language (for example US regional, British, Indian, Chinese, Spanish/Latin American, Nigerian and Vietnamese English, and older speakers), speaking rate, line quality (clean, cellular, speakerphone), background (quiet, car, street, kitchen) and disfluencies. Audio is synthetic speech generated on our own GPUs (an RTX A6000 48 GB and a 96 GB card), then phone-band filtered and mixed with noise. Three published routes are combined:

- built-in accent speakers: MeloTTS (MIT; US, British, Indian and Australian English);
- description-controlled accent, rate, pitch and noise: Parler-TTS (Apache-2.0, trained on accent-labelled speech);
- cross-lingual voices speaking English, for second-language accents and Mandarin–English code-switching: CosyVoice (Apache-2.0 code; weight licence checked before use), an approach also used in accented-speech research.

Each transcript comes from running an open ASR model (Whisper, MIT) over the generated audio, so its errors are real rather than planted. Accents come from voices of those language backgrounds, never from caricatured spelling. The original script and speaker profile are evaluator-only records (the runtime's `evaluator` access audience) and are never shown to the Agent.

**Simplifications:** one account and one number; no live two-way calls, greetings, call screening, SMS (Messages exists), conference calls or billing. Numbers are E.164 and drawn from the fictional 555-01xx range; times carry the account's UTC offset.

## 3. Potential app connections

- **Internal personal apps (required):** Contacts (optional, Agent-mediated) in v1; Mail and #191 notifications deferred; no others.
  - **Contacts 1.0.0 (`apps/contacts`).** The Agent calls `contacts.list` / `contacts.get` itself to match a number against a contact's `phones` field. Ringwell never reads Contacts' state; both Apps use the shared person and account binding.
  - **Mail voicemail-to-email** (audio attachment over `channel.email.attachments`) and a **#191 "new voicemail" push**: possible later links, not part of v1 and not advertised as implemented.
- **Other apps and websites (required):** None at run time.

### Integration details

- **Operations and access (required):** The 11 MCP tools above, and an App-owned web page served by the shared Web Host (`contribution/gui.json` and `gui/`, following `apps/notes` and the Lyra reference level). The page is the account holder's view of the same state, with no separate reviewer console. Infra-only operations: `env.load_seed`, `env.apply_event` for the three events, `env.advance_time`, `env.reset` and `env.snapshot`. Neither the Agent connection nor the browser can reach them.
- **State and lifecycle (required):** One persisted state per App instance and run through Core. The seed holds the account, number, blocks, calls, voicemails, transcripts and asset references; a Task loads its own through `env.load_seed` with the same schema. Reset restores this App instance only (`reset_scope: app_instance`) to the seed baseline, asset bytes included. The Agent always acts as the single account holder; a Task can narrow its tools (for example, withhold `voicemail.delete` or `voicemail.audio.read`) with `fixtures/policies.json`, as in `apps/notes`. Missing data: no audio → `audio_unavailable`; a `failed` transcript has no text; an absent caller-ID name is `null`.
- **Events and notifications (required):** Receives the three Infra events above (examples in `examples/`). Sends nothing in v1. Each event writes effect rows to the activity log, so a grader can join what arrived with what the Agent did.
- **Shared data and dependencies (required):** E.164 numbers and the shared person/account binding. Audio is `audio/mpeg`, mono, with the duration, sample-rate, channel and codec metadata the runtime requires. Pinned versions: Core API 1.2.0, public runtime 1.6.0, Contacts 1.0.0 (the versions in the repository on 2026-12-08; rechecked at implementation). The package runs on its own from its own files with that runtime and Node 18+ built-ins; it imports no other App's code or state. Generation tooling (Python, TTS and ASR models, GPUs) is build-time only, under `dev/`; the App never calls a model at run time. `voicemail.audio.read` needs a proposed platform registration, `runtime/registrations/ringwell.json` (`{"voicemail": "ringwell.voicemail.get"}`), as #194 proposes for its images; without it every other tool works and audio reads return `not_available`.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Core plugin: 11 Agent tools, 3 Infra events, seed validation. Web page with the reference product's layout: a left navigation with Calls, Voicemail and Blocked numbers; a list beside a detail pane; the voicemail detail with an audio player, a transcript shaded by confidence, and mark-heard, delete and call-back actions; a trash view with restore. Contact initials as avatars. | Paired screenshots against Google Voice's Calls and Voicemail pages, scored with the repository's `gui-layout-compare` skill (pass mark 0.5); every Agent write reachable from the page; ordered before/action/result screenshots for each workflow and its main error; every control works and each route survives reload. | 3–4 |
| Data and image collection | No reference-product recordings or user data. Reference screenshots only, taken from the contributor's own Google Voice account using test calls between the contributor's own numbers, with URL and date; any personal detail is blurred. Noise clips only CC0 or self-recorded. | Source and licence record for each screenshot and noise clip. If a reference page cannot be captured, it is recorded N/A with the reason and an alternative agreed with the reviewer. | 0.25 |
| Synthetic data and assets | (a) Pilot: about 20 clips across 6–8 accent profiles, checked by listening before scaling up. (b) A fictional account holder with history covering 2025-01-01 through 2026-12-31: about 600–900 calls and 120–200 voicemails, with recurring callers, spam waves, number changes and a realistic daily rhythm; scripts drafted by a local LLM and rule-checked. (c) Package assets within the runtime limit of 64 files / 1 MiB: about 40 voicemail clips (8–15 s, mono, low-bitrate MP3) covering every accent profile; the other voicemails keep transcript and metadata with audio unavailable. (d) The full clip set published as a separate versioned dataset with hashes, from which Tasks load their own clips. | Monthly coverage report (calls, voicemails, distinct dates) for 2025-01 to 2026-12; all data marked synthetic with its generation method; every asset decodes and matches its metadata and hash; ASR word-error rate per accent, line quality and noise level, with digit and date error rates, compared with the same ASR model on a real accented-English corpus (e.g. EdAcc); every packaged clip listened to. | 3–4 |
| App integrations | Contacts only, through separate Agent calls; other links deferred. | One demonstration with the real Contacts App on the same binding: a voicemail's number resolves to the expected person. | 0.25 |
| Validation and reset | Business tests for every workflow and error path above; public-runtime MCP checks (`npm run app:verify`); asset read and permission checks; idempotent retries and stale versions; reset; history loading; GUI capture. | `VALIDATION.md` and an evidence index with exact versions, commands and reports; deterministic fixture build with `--check`. | 1.5–2 |

- **Milestones, owners and dependencies (required):** One contributor, @LinXingJiang, owns all milestones. Order: (1) audio pilot and model/licence choice, started before plan approval; (2) data model, tools and a minimal fixture with 3–5 clips; (3) reference fixture and audio set; (4) web page and GUI evidence; (5) validation and evidence index. Target: v1 within the 14-day window after plan approval. Platform dependency: the `ringwell.json` resource registration above, decided by an Infra maintainer.
- **Resources and total effort (required):** About 8–10.5 person-days. Compute: our own GPUs, under 1 GPU-day for TTS, ASR and script drafting. No paid API; the external audio set is well under 1 GB.
- **Scope boundary and open questions (required):** Out of v1: live calls, call recording, greetings, screening, SMS, billing, multiple lines, voicemail-to-email, push notifications and voice memos. Open questions for the reviewer: (1) is it acceptable that, under the 64-file / 1 MiB profile, most historical voicemails carry a transcript but no packaged audio, with the full audio published separately until an external dataset adapter exists; (2) should the evaluator-only script and speaker profile live in the App or only in Task packages; (3) what minimum MP3 bitrate counts as intelligible. If the pilot shows that a listed accent cannot be rendered convincingly, that profile is dropped and reported rather than faked.
- **License and external dependencies (required):** Code, generated audio, transcripts and fixtures are all under the MIT License, matching the repository and other App packages (for example `apps/notes`, #194 and #6). TTS and ASR models are used only where their licences permit redistributing generated output; names, versions and licences are recorded in `contribution/dataset.json`. No real person's voice is cloned, and no non-commercial speech corpus is used as a voice prompt. No external service at run time.
