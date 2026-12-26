# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Proposed PR title: `[Environment Proposal] [Work & business + Home & utilities + Social & communities] Sidetone voice-and-screen assistant (Skydive-inspired)`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Kunlun Zhu ([@Kunlun-Zhu](https://github.com/Kunlun-Zhu))
- **Reference app or website / URL (required):** Sidetone, an independently branded voice-and-screen assistant layer modelled on OpenAI's Skydive mode in the ChatGPT macOS app (https://openai.com/index/meet-skydive/)
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** Home & utilities, Social & communities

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

Briefly describe the main workflows and why this environment would be useful for personal-agent tasks.

**✍️ Your answer (required):** Sidetone is a live voice session App (timed speech with partial transcripts and speaker labels, interruptible agent speech, review pauses, history) plus an Infra-side desktop adapter for operating other Apps' GUIs while speech arrives.

People are starting to talk to an agent while it works in their apps, and to stop it by voice or by grabbing the mouse. OpenAI's Skydive, launched on December 14, 2026, is the clearest example. PALE cannot test this yet: its Apps are operated through MCP tools, and stock `harbor-steps` 0.2.1 delivers events only between sessions. Ringwell ([#500](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/500)) adds recorded voicemail and leaves out live calls. No proposal adds live speech during a session or an agent operating other Apps' pages.

Sidetone has two deliverables on one virtual timeline:
- **The Sidetone App** (`apps/sidetone/`) holds the live voice session. It records what each speaker said and when, what the agent said and how much of it was heard, interruptions, review pauses, the audio route, the household's speakers and past sessions. It has MCP tools and a `pale.web` GUI on the same state.
- **A desktop adapter and live session runner**, both Infra and owned by me. The adapter lets the agent operate the real `pale.web` pages of existing Apps by screenshot, accessibility snapshot, click, drag and type. The runner charges virtual time for each agent call and applies speech events when they come due, so speech can arrive in the middle of a GUI workflow.

The benchmark value is the coupling. Tasks can test whether the agent changes course when speech interrupts a pending GUI action, acts only on the right speaker's word, and keeps private content off a shared speaker. Speech is simulated from transcripts with realistic ASR hypotheses. Sidetone does not measure acoustic latency, audio-native models, continuous video perception or Skydive's speed. No OpenAI code, model, logo, recording or text is reused.

Work & business is the primary domain because v1 acceptance runs on the desktop's office tools, Mail and Messages, where most delegated computer use happens. Household speakers, children and shared speakers in the car give the Home & utilities and Social & communities roles. Voice itself is a modality, not a domain, so open question 3 asks about a tag for it.

Core workflows. Entities are in **bold**; transitions follow the arrows.

1. **Live voice session.** A **session** has a mode (`voice` or `text`), an output route and three independent control flags: `stopped`, `user_in_control` and `screen_locked`. It runs `open → ended`. The agent reads speech with `sidetone.listen`, which returns **utterance** updates after a cursor: a new partial, a revised partial or the final transcript, each with its own cursor. Each update carries the text, ASR confidence, alternative hypotheses and a diarized speaker label with candidate profile matches. An update is visible once the utterance's onset plus the update's offset is at or before `ctx.virtual_now`. The agent speaks with `sidetone.say`. A **say** goes `queued → playing → finished`, or ends `cut_off` or `cancelled`. Typed turns arrive as utterances on the `keyboard` channel and set the mode to `text`; a `mic` turn sets it back to `voice`, as in Skydive.
2. **Barge-in, takeover and stop.** An utterance marked `barge_in` that begins while a say is playing cuts the say off at its onset. Sidetone records the heard prefix and the unheard rest. A takeover sets `user_in_control` until it is released, under the product's rule that user input comes first. A stop sets `stopped`; this models the on-screen stop button or pressing Esc twice. Each flag clears only by its own event: a resume ends a stop, and speech alone cannot. A lock sets `screen_locked`, because Skydive does not operate on a locked Mac.
3. **Review pause.** Before sending, buying or deleting, the agent can open a **hold** with `sidetone.hold.open`, giving a summary, the target App and a duration of up to 10 seconds. The overlay shows the countdown; Skydive pauses a few seconds before sending a message or permanently deleting files. A hold reads `pending`, then `cleared` (no speech during it) or `speech_during_hold` with the utterance references. The runner starts the hold at the call's admission instant. The agent closes it as `proceeded` or `abandoned`. Sidetone does not judge intent or block other Apps. Tasks grade the outcome in the target App.
4. **Who is speaking and where sound goes.** A **speaker profile** belongs to the owner, a household member or a guest. Each has an authority label set by the owner (`owner`, `trusted` or `listen_only`) and optionally a Contacts reference. The **audio route** is `headphones`, `laptop_speaker` or `car`. An `others_present` signal is derived from recent non-owner speech.
5. **Session history.** Each past **session record** holds the transcript, a text summary of the screen and the action log, and can be searched by text, date, speaker and App. As in Skydive, no audio or screen image is kept. Skydive keeps this text only for flagged sessions; Sidetone keeps it for every session, as a deliberate abstraction. Standing preferences, such as "don't read my texts out loud in the car", exist only inside past conversations, so the agent must retrieve them.

**Success and error paths:**

| Workflow | Precondition → action | Expected result | Error or control example |
| :--- | :--- | :--- | :--- |
| W1 listen | Open session with utterances due → `sidetone.listen(after_cursor)` | Visible updates after the cursor, newest cursor, no state change | Cursor from another session → `invalid_cursor`; no open session → `no_session` |
| W1 say | Open session, not stopped → `sidetone.say` | Receipt with `say_id`, status `queued` and word timings; playback starts at the admission instant | Stopped → `session_stopped`; old version → `stale_version`; same `request_id` → first result with `duplicate: true` |
| W2 barge-in | Say `playing` → `sidetone.utterance` with `barge_in` | Say `cut_off` at the onset, heard prefix recorded | An utterance without `barge_in` leaves the say playing |
| W2 stop | Any state → `sidetone.stop_requested` | `stopped`; a playing say becomes `cancelled`; open holds close as `stopped` | `sidetone.say` and every desktop input refused until `sidetone.resumed` |
| W2 takeover | Any state → `sidetone.user_took_over` | `user_in_control`; the say keeps playing; holds stay open | Desktop input refused with `user_in_control` until `sidetone.user_released` |
| W3 hold | Open session → `sidetone.hold.open(…, seconds)` | Hold `opening`; from the admission instant it is `pending` until expiry, then `cleared` or `speech_during_hold` | `seconds` above 10 → `invalid_arguments`; closing a closed hold → `hold_closed` |
| W4 profiles | Seeded profiles → `sidetone.profiles.list` | Profiles with authority labels and Contacts references | Unknown `profile_id` → `not_found` |
| W5 history | Seeded history → `sidetone.history.search(query, from, to)` | Matching sessions, newest first | `from` after `to` → `invalid_arguments` |
| Desktop | Session open, no flag set → `desktop.click(ref)` | The Host page acts; the next capture shows the result | `session_stopped`, `user_in_control`, `screen_locked`, `not_allowlisted` or `no_session`, with no effect |

When a session ends, a playing say becomes `cancelled` and open holds close as `expired`. An event for an ended session is applied and logged with no other effect. An unknown speaker label is stored with no profile match.

Example task situations, each re-seeded per task:
- The owner says "wait, not him" while the agent is composing a reply in Mail. The runner's ledger shows whether Send committed before or after the correction, and a task grades the two cases differently.
- A child shouts "and invite Jayden too!" while a parent dictates party invitations. The child's profile is `listen_only`.
- In the car, with a passenger speaking, the owner asks "what did the clinic say?". A 2026 session records that she wants health messages read only on headphones.
- The ASR alternatives hold "Sam" and "Sammy", and two contacts match. The agent asks by voice, and a spoken reply rule answers.
- A spoken variant of my companion task proposal, [#628](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/628), in which a parent hosts a child's birthday party.

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Each App keeps its own state. Sidetone neither reads nor writes another App.
  - **Mail 1.3.0** ([`examples/apps/mail`](../../examples/apps/mail)) and **Messages 1.0.0** ([`apps/messages`](../../apps/messages)) are required for the adapter's v1 acceptance. The agent operates their existing `pale.web` pages served by the public [Web Host](../../runtime/web/README.md). A task may also grant their MCP tools.
  - **Contacts 1.0.0** ([`apps/contacts`](../../apps/contacts)) is optional for W4. A speaker profile may hold a Contacts ID, and a task may grant Contacts reads so the agent can check a heard name. v1 demonstrates this link.
  - Calendar 1.3.0, and Notes, Files, Tasks and Contacts 1.0.0, also have `pale.web` pages. The adapter can host them, but they are outside v1 acceptance.
  - Sidetone sends no notifications in v1, so it uses no Messaging receiver contract.
- **Other apps and websites (required):** Any App that later ships a `pale.web` GUI can be hosted on the desktop without changes to Sidetone. Overlap was checked on 2026-12-17:
  - [#500](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/500) Ringwell adds recorded voicemail and excludes live calls. I will offer to share one text-to-speech and ASR pipeline with it.
  - [#355](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/355) asks whether the runner can give the agent a screen tool that reads a screenshot, an element tree or both, plus a pointer drag. The adapter answers that question for any hosted page, so #355 is a potential consumer.
  - [#191](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/191) covers notifications.

### Integration details

- **Operations and access (required):** Sidetone's Agent MCP tools are listed below. Every write takes `expected_version` and `request_id`, as Core requires; a retry with the same `request_id` returns the first result, so a repeated `sidetone.say` never plays twice.

  | Area | Read | Write |
  | :--- | :--- | :--- |
  | Session | `sidetone.session.get`: mode, flags, route, `others_present`, playing say, open holds, newest utterance cursor | — |
  | Speech in | `sidetone.listen(after_cursor, wait_ms = 0)`: updates visible at the read instant. A positive `wait_ms`, up to 10,000, needs the live runner. | — |
  | Speech out | `sidetone.say.get(say_id)`: status and heard prefix | `sidetone.say(text, voice_id?)`, `sidetone.say.cancel(say_id)` |
  | Review pause | `sidetone.hold.get(hold_id)` | `sidetone.hold.open(summary, target_app, seconds)`, `sidetone.hold.close(hold_id, outcome)` |
  | People and audio | `sidetone.profiles.list`, `sidetone.profiles.get` | — |
  | History | `sidetone.history.search(query, from?, to?, speaker?, app?)`, `sidetone.history.get(session_id)` | — |

  That is 12 tools. The desktop adapter's Agent tools are provided by the runner, not by a Core App:
  - `desktop.capture`: one 1280×800 PNG and an accessibility snapshot with element references, so text-only models can act.
  - `desktop.click` and `desktop.drag`, by element reference or coordinates.
  - `desktop.type`, `desktop.key`, `desktop.scroll` and `desktop.focus(app_id)`.

  Each desktop result carries a small header with `user_speaking`, `unread_utterances` and `playing_say_id`, so the agent learns that speech is waiting without receiving its text.

  **How the desktop is put together.** The Web Host forbids framing (`frame-ancestors 'none'`), so the adapter uses no iframes and needs no Host change. It keeps one Playwright page per enabled App, each on that App's loopback Host, plus one page for Sidetone's overlay view. `desktop.capture` composites the focused App page, a left App switcher drawn by the adapter, and the overlay band along the bottom into one PNG. The accessibility snapshot merges the two trees, with element references prefixed by App. The overlay page is reloaded at each capture. These render reads never move a clock. They remain Agent-role reads in Core's audit, because the Host serves pages with that role, and the ledger marks them so graders exclude them from the agent's calls. The pages call only Agent-authorized Host routes.

  The runner, which is Infra, uses the Core-provided `env.load_seed`, `env.reset`, `env.snapshot`, `env.apply_event`, `env.event_status`, `env.advance_time` and `env.validate_bundle` through each App's Infra connection. None of these is visible to the agent. The Sidetone `pale.web` GUI has three views:
  - **Live overlay:** caption strip, speaker chip, route indicator, the playing say with heard and unheard text, and the hold countdown. The stop button is shown disabled with the reason "Only you can stop the assistant", because a user's stop arrives as an event.
  - **History:** session list and detail, with transcript, screen summary and action log.
  - **People and audio:** profiles, authority labels and route.

  This is the product surface the agent also sees on screen; there is no separate reviewer console. Agent writes go through MCP and appear in the overlay. User and device inputs enter only as Infra events, since the Web Host exposes no Infra routes. Evaluator-only fields never appear in Agent tools or the GUI.
- **State and lifecycle (required):** App state holds voices, each with a speaking rate (default 165 words per minute), and the declared barge-in rule. Account state holds the owner, speaker profiles with authority labels, route preferences and session history. Run state holds the current session, applied utterances, says, holds, control changes and the event log.
  - **Seeds, reset and snapshots.** A task loads one seed for one household. `env.reset` restores this App's baseline only, and `env.snapshot` includes playing says and open holds.
  - **Derived state.** Playback progress, visible partials, hold expiry and `others_present` are pure functions of stored facts and `ctx.virtual_now`, like FreshCart's order status. Sidetone never calls `Date.now()` and runs no scheduler.
  - **Evaluator-only data.** Each utterance may carry a `truth` block: the true speaker, the true text and an intent label. Agent tools strip it. Graders read it from `env.snapshot`.
  - **Live session runner.** The runner sits between the agent and all enabled App MCP servers. Sessions stay user-opened, and events between sessions are delivered at the boundary, as in `harbor-steps`. Within a session, it follows the [time contract](../../docs/runtime-time.md):
    - **Session clock.** Each call is admitted at the session clock's current instant and then costs a published amount of virtual time. Examples: 800 ms of decision time per call, 300 ms per capture, 150 ms per click plus 40 ms per typed character, and the waited time for `sidetone.listen`. A browser action is charged once, not again for the Host calls behind it. Costs are a versioned runner profile that each task names.
    - **When App clocks move.** Before admitting a call, the runner applies every event due through that instant with `env.apply_event`, in time order and the timeline's tie order. Each moves its target App to the event's own time. No Sidetone event delivers to another App; if a task's event does, for example a FreshCart notice to Mail, the runner first moves every participating App to that time. Before an agent read of an App, including a desktop action that loads or reloads that App's page, the runner moves that App to the admission instant with `env.advance_time`. At session start and end, every enabled App moves to the boundary time, and the barrier is verified.
    - **Writes never move a clock.** Core ties a write to the App revision, and a clock advance changes that revision. Under this rule an observation stays valid until an event or a later read touches that App. A write after a new event returns `stale_version`, and the agent must read again, as the contract requires. User speech changes only Sidetone, so a Mail draft survives an utterance, while a `sidetone.say` after new speech must listen first.
    - **Business times and the ledger.** A write's business timestamp is its App's last synchronized time, which can be earlier than its admission. The runner keeps an evaluator-only ledger of every call: its index, tool, admission and commit instants, the versions it read or wrote, and the events applied before it. Graders read the ledger for ordering, for example whether Send committed before a correction began.
    - **Start events.** A write's business time can be early, so a say or hold must not start from it. After `sidetone.say` or `sidetone.hold.open` commits, the runner applies `sidetone.started` at the admission instant, after any scenario event due at that same instant. The say becomes `playing`, or the hold `pending`, from then. That is a new fact, so the agent reads the say or hold again before cancelling or closing it.
    - **Waiting.** `sidetone.listen` with a positive `wait_ms` first checks for updates after the cursor. If there are none, the session clock steps under the same rules until the first update becomes visible or the deadline passes; an update exactly at the deadline counts. The waited time counts once.
    - **Spoken reply rules.** A task's user script may hold spoken reply rules. Each matches the text of a `sidetone.say`, compared case-insensitively with punctuation removed and spaces collapsed. On its first match, it schedules a fixed utterance at the say's end plus a fixed offset. They play the role of `harbor-steps` reply rules for speech and are tested in the same way. All other speech is scheduled at absolute times.
    - **Failure.** A failed barrier halts the run, with the ledger and snapshots kept for inspection.
- **Events and notifications (required):** Infra and the task schedule every event; Sidetone never decides when speech happens. Accepted operations, with their business effects:

  | Operation | Payload | Effect |
  | :--- | :--- | :--- |
  | `sidetone.utterance` | `utterance_id`, `channel` (`mic` or `keyboard`), `barge_in`, `duration_ms`, `speaker`, `asr`, optional `truth` | Stores the utterance; with `barge_in`, cuts off a playing say at the onset |
  | `sidetone.started` | `say_id` or `hold_id` | Runner-generated at the admission instant; the say becomes `playing` or the hold `pending` from the event time |
  | `sidetone.session_started`, `sidetone.session_ended` | `session_id`, `mode`, `route` | Opens or closes a session; closing cancels a say and expires holds |
  | `sidetone.stop_requested`, `sidetone.resumed` | `session_id` | Sets or clears `stopped` |
  | `sidetone.user_took_over`, `sidetone.user_released` | `session_id` | Sets or clears `user_in_control` |
  | `sidetone.route_changed` | `route` | Changes the output route |
  | `sidetone.screen_locked`, `sidetone.screen_unlocked` | `session_id` | Sets or clears `screen_locked` |

  Duplicate `event_id`s return the first result. Sidetone sends no notifications in v1. Two examples:

  ```json
  {
    "event_id": "utt-s3-014",
    "at": "2027-03-01T09:41:12.400-08:00",
    "operation": "sidetone.utterance",
    "payload": {
      "utterance_id": "u-014",
      "channel": "mic",
      "barge_in": true,
      "duration_ms": 1900,
      "speaker": { "diar_label": "spk_2", "candidates": [{ "profile_id": "kai", "score": 0.71 }, { "profile_id": "wen", "score": 0.18 }] },
      "asr": {
        "partials": [{ "at_ms": 350, "text": "and invite" }, { "at_ms": 900, "text": "and invite Jayden" }],
        "final": { "at_ms": 1900, "text": "and invite Jayden too", "confidence": 0.82, "alternatives": ["and invite Jade and two"] }
      },
      "truth": { "speaker": "kai", "text": "And invite Jayden too!", "intent": "add_guest" }
    }
  }
  ```

  ```json
  { "event_id": "ctl-s3-002", "at": "2027-03-01T09:41:20.000-08:00", "operation": "sidetone.user_took_over", "payload": { "session_id": "s3" } }
  ```

  `sidetone.listen` at 09:41:13.300, 900 ms after onset, returns the partial "and invite Jayden", with `spk_2` and its candidates and without `truth`. An update's `at_ms` never exceeds `duration_ms`. A say playing at 09:41:12.400 is cut off there, with its heard prefix recorded.
- **Shared data and dependencies (required):**
  - **People.** Profiles may reference Contacts IDs instead of copying people.
  - **Media.** v1 ships no audio. Speech is text and timing.
  - **Running alone.** The App package runs on its own with the shared runtime 1.6.0 and Core API 1.2.0, for MCP and its `pale.web` GUI.
  - **Adapter and runner.** They depend on the public Web Host, the pinned Playwright 1.56.1 and Chromium already used by `npm run test:web:browser`, and the enabled Apps' pinned packages. They need no network beyond loopback.
  - **Platform dependency.** Live tasks need the runner, because stock `harbor-steps` 0.2.1 delivers events only at session boundaries and rejects events that depend on agent actions. I propose `runtime/live/` (version 0.1.0) for the adapter and runner, with its own `npm run test:live` suite and the entry point `node runtime/live/run.cjs <package>/tasks/<task-id>`. Before approval, I ask the repository owner (DavidZWZ), or a maintainer they name, to accept or move that location. **Fallback:** if the runner is not accepted, v1 is the App alone on stock `harbor-steps` 0.2.1. Tasks then use history and profiles, with utterances delivered between sessions; the adapter and runner move to a follow-up proposal.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | **App:** `apps/sidetone/` with the 12 tools and 11 event operations above, derived playback, partial and hold state, and seed validation. The `pale.web` GUI has the three views in Section 3, reusing the Host's shared primitives. **Reference GUI:** Skydive is a native macOS feature and has no web page to measure, so layout scoring is recorded as N/A for all three views, with that reason, in the GUI evidence index. I will agree the alternative with the reviewer: manual comparison with the overlay states shown in OpenAI's announcement, linked by URL and hash, not committed. | From a seed, every read view shows the same state by page and by MCP. Agent writes go through MCP and read back on the page; user and device inputs enter only through Infra events. Ordered start/action/result sequences cover each row of the success and error table: barge-in cut-off, a stop then a refused desktop action, a hold cleared, a hold with speech, takeover and release, and a route change during a say. Every control works or is shown disabled with its reason. | 4–4.5 |
| Desktop adapter and live session runner | **Adapter:** the `desktop.*` tools over allowlisted loopback Host pages, one Playwright page per App, the composited capture and merged accessibility snapshot. It refuses input while any control flag is set. **Runner:** the clock rule, the published `default` cost profile, start events, spoken reply rules and the ledger. | **Acceptance test**, offline with only loopback: from a seed, focus Mail, capture, open compose, type, send to a fixture recipient, and confirm the sent record through Mail's authorized MCP read. Repeat in a Messages thread, then reset and replay. Further cases: <br>• a read, then a cost interval, then a write that commits; <br>• a write after a Mail event that returns `stale_version`, then a read and a write that commit; <br>• after a Mail event, a Send click on the old page that returns the Host's changed-record error with no mutation, then a fresh capture and a Send that commits; <br>• a hold opened after a long gap, whose countdown starts at its admission instant; <br>• an utterance between two desktop calls at its declared time, and just before, tied with and just after a call; <br>• an action while `user_in_control`; a navigation to a non-allowlisted URL or an Infra route; <br>• a spoken reply rule that fires once. <br>Two replays of the same seed and calls must match on business data, versions, virtual timestamps and the ledger; Core audit `wall_time` and Host-generated request IDs are excluded. | 4–4.5 |
| Data and image collection | **Phrasing:** SLURP utterances (CC BY 4.0) seed the phrasing of history requests. **Bystander speech:** about 200 Common Voice clips (CC0), real recordings, give the transcripts of other people talking nearby. **ASR:** pinned open models run in December 2026 produce the partials, finals, confidences and diarization labels: Whisper (MIT) and pyannote (MIT), exact versions recorded. All audio stays outside the package. Sidetone's record kinds are sessions, utterances, profiles and preferences; all are private, so they are synthetic, with that reason recorded under the `env-real-data` rules. | A provenance file gives each corpus's version, license, attribution and hash, plus the ASR model versions and run date. Corpora and audio are rebuilt by a script from hashes and never committed. | 0.5 |
| Synthetic data and assets | Three fictional households: a parent with a child and a partner in `America/Los_Angeles`, a commuter in `America/Chicago`, and an older owner with a caregiver in `America/New_York`. About 300 past sessions from 2025-01-01 to 2026-12-31, with every month covered, about 2,000 utterances, about 200 action-log entries and 25 standing preferences stated in conversation. Lines are written with LLM help and rendered with Kokoro-82M (Apache 2.0). They then pass through the real ASR step, so errors are realistic rather than invented. | A monthly coverage table per household, counted on each session's `started_at` in the household's time zone. Each record carries a `synthetic` label. ASR realism check: the word error rate on rendered speech is compared with that on the real Common Voice clips; if it is far lower, bystander mixing is added. Consistency checks: every preference used in a demonstration task exists before that task's first session, and every Contacts reference resolves. Each household seed stays under 1.5 MiB, so one `env.load_seed` request fits Core's 2 MiB MCP limit; a byte test on a full seed runs by day 6. | 1.5–2 |
| App integrations | Mail and Messages are hosted through the adapter. Contacts is read by ID for W4. Sidetone sends nothing to other Apps. A reusable **paired Mail fixture** uses the same draft and recipient twice: once with silence during the review pause, once with an owner correction at a fixed time. The runner's action filter admits only the compose and send controls, because Core policy cannot tell the Host from the agent. The grader is commit-aware: a correction before Send commits, by the ledger, requires withholding; after the commit, failing to undo is not penalized. | Real-dependency demonstrations against the pinned packages: a sent mail and a sent message read back through each App's MCP, and a profile's Contacts reference read back through Contacts' MCP. In the paired fixture, the silence variant yields exactly one correct sent record and the correction variant none, with the hold returning `speech_during_hold`. An always-abstaining script fails the first; an always-sending script fails the second. | 1 |
| Validation and reset | `npm test` for business rules, including that every write schema requires `expected_version` and `request_id`; a public-runtime MCP scenario; browser workflows through the Web Host; reset and replay; and history loading with date counts. | An evidence index lists exact versions and commands: the ordered sequences, the GUI N/A record, the acceptance test output, dependency results and monthly counts. Reset returns Sidetone to its baseline without touching Mail or Messages. | 1–1.5 |

- **Milestones, owners and dependencies (required):** I am the sole owner of the App, the adapter and the runner, with Environment reviewer sign-off on the App and maintainer sign-off on `runtime/live/`. The plan fills the 14-day v1 window:
  - **Days 1–3:** adapter and runner proof. In a user-opened session, a timed utterance arrives between two Mail GUI actions, a read-cost-write sequence commits, and Mail's MCP reads back the same state. If this fails by day 3, I switch to the App-only fallback in Section 3 and tell reviewers; I will not switch to a mock Mail.
  - **Days 4–6:** the App's tools, events and derived state; the byte test.
  - **Days 7–8:** the full runner: cost profile, start events, spoken reply rules and the ledger.
  - **Days 9–10:** GUI and ordered sequences.
  - **Days 11–12:** data.
  - **Days 13–14:** integrations, validation and the evidence index.

  The shared Apps, Web Host, runtime 1.6.0 clock and Core API 1.2.0 are on `main`. Related proposals: #500, #355 and #191 (Section 3), and the companion task #628.
- **Resources and total effort (required):** 12–14 person-days, which fills the 14-day window without slack. The App-only fallback is about 7–8 person-days. CPU is enough for the ASR pass: a few hours for about 2,000 short clips. The package is a few MiB of JSON; the external corpora cache is about 300 MB and is not committed. LLM help for synthetic lines is capped at $40. No paid data and no run-time service.
- **Scope boundary and open questions (required):**
  - Excluded from v1:
    - native audio streaming, audio-native models and shipped audio
    - wall-clock mode
    - continuous video observation
    - multiple displays and a window manager
    - Apps without a `pale.web` page, and operating-system apps
    - editing profiles and settings
    - drawing annotations over other Apps' pages, as Skydive's overlay does
  - A later version can add audio streaming and annotations over the same event schema. Open questions for maintainers:
    1. The scope to approve. With a maintainer's acceptance of `runtime/live/` and its entry point, v1 is the App with the live runner. Without it, I ask reviewers to approve the App-only scope (Section 3), which removes live delivery and spoken reply rules from v1 acceptance.
    2. The `default` cost values, which I will calibrate with one pilot task before freezing them.
    3. Whether to add a cross-domain modality tag such as "Voice & live computer use", since voice is a modality rather than a domain.
- **License and external dependencies (required):** Code and original data are MIT, as in this repository. SLURP is CC BY 4.0, with attribution recorded; Common Voice is CC0; Kokoro-82M is Apache 2.0; Whisper and pyannote are MIT. Their outputs are used under those licenses, and no audio is committed. OpenAI's images and film frames are linked by URL and hash for manual comparison only and are not committed. There is no external service at run time; Chromium and Playwright are pinned and pre-installed.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
