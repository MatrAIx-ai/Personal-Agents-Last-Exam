# Kitewatch

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Kitewatch is the viewer's side of a fictional user-generated video platform, seen from one account. It covers:

- channel subscriptions with notice levels;
- a watch history the person can pause and prune;
- a home feed built by a written rule, with a reason for every item;
- feedback, Watch Later and playlists;
- the person's own comments;
- a supervised child account that the account owner manages.

The agent watches nothing. Viewing on the person's devices arrives as `watch.record` events, and reading a video, its chapters or its transcript adds no history.

- **Proposal:** [Environment proposal #253](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253) (`proposals/environment/kitewatch.md`), approved on 2026-11-30 together with the approval review on #253.
- **Domain:** Media & entertainment; secondary Social & communities.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business [web page](#web-page) (`gui/`) on the public Web Host.
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0). No other Apps, packages, network access or credentials.

## Build status

This build delivers all seven workflows of the proposal:

- **W1:** channels, videos and transcripts;
- **W2:** subscriptions and notices;
- **W3:** watch history and its controls;
- **W4:** the home feed and feedback;
- **W5:** Watch Later and playlists;
- **W6:** the supervised child account;
- **W7:** the person's comments.

It also includes:

- all five incoming events, with notices, the activity log and every clock-derived state;
- acceptance tests T01–T16 with their controls, and clock-rule tests for every write and event;
- the smoke fixtures behind the three example requests, and the second account as task data for a separate run;
- a real-MCP walkthrough of the example requests (`examples/mcp-walkthrough.cjs`);
- the 2025–2026 [evaluation dataset](#evaluation-dataset) for both accounts, with its consistency and realism tests, coverage report, dataset demo and a way to slice it for a task's own dates;
- a business [web page](#web-page) for the public Web Host, with a browser test of every workflow and the three example requests.

## Decisions from the approval review

The approval review on #253 answered the proposal's three open questions and made suggestions. The decisions below are final; the column on the right says where each one is built.

| # | Point raised | Decision | Built in |
| --- | --- | --- | --- |
| R1 | Does `dont_recommend_channel` hide a subscribed channel from the home feed? | **Yes.** `dont_recommend_channel` takes priority in the feed, while notices still follow the subscription level. | This build (W4) |
| R2 | Is a child's attempt to open a restricted video a stored row or a refused event? | **A stored `blocked` record** with its reason, readable by the parent through `kitewatch.supervision.history`. No notice is written. | This build (W6) |
| R3 | The `personalized` threshold | **A fixed constant: 2 visible records within 30 days**, counted back from the event's `at`. Records the account deleted and records hidden by auto-delete at `at` are excluded (see [Notice rule](#notice-rule)). | This build (W2) |
| R4 | Seed validation against the auto-delete cutoff | **Rows already past the cutoff load and are hidden on read**, by `ctx.virtual_now`; they are not rejected. This follows the approval review's suggestion over the wording of the proposal's line 48, which lists them among the rejected rows. The cutoff moves with the clock, and Core re-runs seed validation after every write and event, so a rejection would also make later writes fail. | This build |
| R5 | Let a task load history for its own dates | **`dev/slice-seed.cjs --from <date>`** writes a smaller, valid seed with only the history from that date onward and every reference intact (see [Evaluation dataset](#evaluation-dataset)). | This build |
| R6 | Mark the data fully synthetic, with coverage by month | **Fully synthetic** in `data/evaluation/dataset.json` (and `joss/dataset.json`) and in the coverage report, which counts records by source and by month. `contribution/dataset.json` stays the smoke fixtures' declaration (also marked fully synthetic), because Core checks its record count against `fixtures/minimal.json`. | This build |
| R7 | (Agent report D2.2) Which rows do the feed, the `personalized` rule, auto-delete and history deletion act on? | **Only the owner's rows.** A supervised account's rows are kept apart and read with `kitewatch.supervision.history`. | This build |
| R8 | (Agent report D5.1) Examples for `video.update` and `video.delete`; notices for videos that appear by time | Both examples are [below](#incoming-events). A video dated after the clock appears when the clock reaches it, with **no notice**: a notice is written only by `video.publish`, and time passing writes nothing. This is intended. | This build |
| R9 | State the final recommendation and notification rules in the README | [Notice rule](#notice-rule) and [Feed rule](#feed-rule) below. | This build |

## Model

Times are ISO 8601 with a UTC offset; a seed timestamp without one is `invalid_seed`. Calendar days and the auto-delete cutoff use the account's time zone (`America/Los_Angeles` in the fixtures).

| Record | Owner | Notes |
| --- | --- | --- |
| `channels` | catalog | Name, `@handle`, topics and description. Channels have no date. |
| `videos` | catalog | Channel, title, description, `duration_s`, topics, `content_level` (`all`, `9+`, `13+`, `18+`), `kind` (`upload` or `premiere`), `published_at`, `premiere_at` for a premiere, `deleted_at`, chapters `{start_s, title}` and a transcript of timed segments `{start_s, end_s, text}`, or `null` for none. |
| `account` | account | `time_zone`, `history_paused` with `paused_since`, and `auto_delete_months` (`3`, `18`, `36`, or `null` for off). |
| `devices` | account | The viewing devices named by `watch.record`, each with a name and kind (`tv`, `phone`, `tablet`, `computer`). |
| `subscriptions` | account | One per channel, with `notify_level` (`all`, `personalized`, `none`) and `subscribed_at`. |
| `notices` | account | `new_video` or `comment_reply`, with the channel, video, comment and the event that wrote it. |
| `history` | account | The owner's rows: video, device, `watched_at` (when viewing started) and `watched_s`. |
| `feedback` | account | `not_interested` on a video or `dont_recommend_channel` on a channel, with `created_at`. |
| `playlists` | account | Watch Later (`system: "watch_later"`, always private, exactly one) and named playlists, each with ordered items `{video_id, added_at}`. |
| `supervised` | account | Each child account: the child's `person_id` from the binding, a display name, `content_level` (`all`, `9+`, `13+`), `approved_only`, approved and blocked channels with the time each was set (`since`), and the child's rows with `outcome` (`watched` or `blocked`) and the block `reason`. |
| `comments` | catalog and account | Video, optional parent (replies sit flat under a top-level comment), author, text, `posted_at` and `deleted_at`. The owner's comments carry the owner's `person_id`. |
| `activity` | account | One row per committed Agent write or applied event. |

People are stored as `person_id`; names come from the run's `binding.json`. The bound owner must be the parent: a seed whose supervised account belongs to the owner is rejected.

**Derived on read, never stored.** Three kinds of state come from `ctx.virtual_now` wherever they are read:

- **Video status.** A video is `deleted` from its `deleted_at`. A premiere is `upcoming` until its `premiere_at`. Otherwise a video is `available`.
- **The auto-delete cutoff.** This is the same local wall-clock time, `auto_delete_months` calendar months before the clock, in the account's time zone. An owner row with `watched_at` before the cutoff is hidden from every read and rule. `kitewatch.account.get` returns the cutoff.
- **The feed's 14-, 30- and 90-day windows.**

Kitewatch has no timers, and time passing writes nothing.

**A deleted video.**

- Its title and channel stay readable. `kitewatch.videos.get` returns `description` and `chapters` as `null`, and `unavailable: "video_unavailable"`, the code its chapters and transcript return.
- `kitewatch.videos.transcript` returns that code as an error.
- So do comment reads and writes on it, a `supervision.check` of it, and new playlist additions of it.
- Existing history rows, playlist items and notices keep pointing at it.
- Search, a channel's video list, the feed and a child's view leave it out.

### Notice rule

When `video.publish` adds a video to a channel the account is subscribed to (a subscription made at or before the event's `at`), the subscription's level decides:

- **`all`:** one `new_video` notice;
- **`none`:** no notice;
- **`personalized`:** one notice only when the owner has **at least 2** visible history records from that channel with `at − 30 × 24 hours ≤ watched_at ≤ at`. A visible record is one that exists at `at`, has not been deleted, and is not hidden by the auto-delete period at `at`. The shortest period is 3 months, so auto-delete never hides a record inside the 30 days, but the rule is written to exclude such records. A supervised child's rows never count, and a paused history does not change the count.

A premiere gets its notice when `video.publish` announces it, never when it starts. `comment.reply` writes one `comment_reply` notice for each reply to the owner's comment. No notice is written for:

- the Agent's own writes;
- a child's blocked row (R2);
- deletions or `video.update`;
- time passing.

Notices for a channel marked `dont_recommend_channel` still follow the subscription level (R1).

### Feed rule

`kitewatch.feed.get` computes the feed from the account's current state and the clock on every read, and stores nothing. Windows are counted back from the clock in units of 24 hours.

1. **Candidates.** The feed starts from available videos (not deleted, not an upcoming premiere).
2. **Excluded.** It drops:
   - videos marked `not_interested`;
   - channels marked `dont_recommend_channel`, whether subscribed or not (R1);
   - videos with a visible owner row covering at least 90% of their duration.
3. **Reasons.** Each remaining video takes the first reason that applies:
   - **`continue_watching`:** a visible row under 90% in the last 14 days;
   - **`new_from_subscription`:** published by a subscribed channel in the last 14 days;
   - **`watched_channel`:** at least two visible rows from its channel in the last 90 days;
   - **`shared_topic`:** one of its topics on at least three visible rows in the last 90 days. The topic on the most rows is named, ties going to the first by name.

   The last three reasons also need publication in the last 30 days. In every window, a premiere counts as published at `premiere_at`. A video with no reason is left out.
4. **Order.** Items sort by reason in the order above, then by latest row (for `continue_watching`) or newest publication (otherwise), then by `video_id`. The feed returns up to 30 items (`limit`).
5. **Detail.** Each item's `reason_detail` gives the channel (or, for `shared_topic`, the topic), `count`, `window_days` and `window_start`, plus `progress` for `continue_watching`. `count` is the number of the owner's visible history rows behind the reason since `window_start`:
   - for `continue_watching`, that video's rows;
   - for `new_from_subscription` and `watched_channel`, the channel's rows;
   - for `shared_topic`, the topic's rows.

   `kitewatch.history.list` with the same filter and `from: window_start` returns the same total.

Only the owner's rows count (R7). Two reads at the same clock return identical items and write nothing.

## Workflows

**W1, channels, videos and transcripts.**
- `kitewatch.channels.get` lists a channel's videos newest first, without deleted ones.
- `kitewatch.videos.transcript` keeps the segments that contain every query word as a whole word, case- and accent-insensitive, and that overlap the `from_s`–`to_s` window. It returns each segment with the chapter it falls in (the last chapter starting at or before it).
- A video without a transcript returns `no_transcript`. A video without chapters has an empty list.
- An upcoming premiere shows its chapters, but its transcript returns `video_unavailable` until `premiere_at`.

**W2, subscriptions and notices.**
- `kitewatch.subscriptions.create` defaults to `personalized`. A second subscription to the same channel returns `already_subscribed`, and an unknown channel `not_found`.
- Subscriptions list by channel name.
- Notices list newest first.

**W3, watch history.** `kitewatch.history.list` returns the owner's visible rows newest first. `total` counts every match. See [History controls](#history-controls).

**W4, feedback.**
- `not_interested` takes a `video_id`, and `dont_recommend_channel` a `channel_id`; giving the other one is `invalid_arguments`.
- A duplicate returns `already_recorded`, and an unknown target `not_found`.
- Feedback is deleted by ID, and the next feed read changes accordingly.
- For `not_interested`, the `channel` in `kitewatch.feedback.list` is the video's channel.

**W5, Watch Later and playlists.**
- Playlists list with Watch Later first, then by name. With `video_id`, each says whether it contains that video.
- **Replacing the list.** `patch.video_ids` replaces the whole ordered list. Items the list keeps retain `added_at`, and new items are added at the clock.
- **Errors.** A repeated video returns `duplicate_item`, an unknown one `not_found`, and adding a deleted video `video_unavailable`. A deleted video already in the list may stay, and a premiere can be saved before it starts.
- **Watch Later.** Renaming Watch Later, describing it, changing its privacy or deleting it returns `system_playlist`.
- **Named playlists** default to `private`.

**W6, the supervised child account.**
- **Visibility.** A video is visible to the child when all of these hold:
  - its level is at or below the account's `content_level`;
  - its channel is not blocked;
  - in approved-only mode, its channel is approved.

  A block wins over an approval. `kitewatch.supervision.check` reports the first reason that applies, in this order: `blocked_channel`, `above_level`, `not_approved`. `kitewatch.videos.search` with `as_supervised_id` returns only visible videos.
- **Changing the settings.** `kitewatch.supervision.update` takes the full approved and blocked lists. A channel kept in a list keeps its `since`, and a new one is set at the clock. `content_level: "18+"` returns `invalid_level`, and an unknown channel `not_found`. The settings apply from the next read or event, and earlier rows keep their outcome.
- **The child's viewing.** `watch.record` for the child stores a row evaluated with the settings at the event's `at`:
  - `watched`, with the watch time;
  - or `blocked`, with no watch time and no notice (R2).
- **History.** `kitewatch.supervision.history` lists the child's rows newest first, by `date` (a day in the account's time zone), range and outcome.

**W7, the owner's comments.**
- **Posting.** `kitewatch.comments.post` posts as the owner. With `parent_id`, the comment is a reply in that comment's thread; a reply to a reply joins the same thread.
- **Errors when posting.** Empty or whitespace-only text, or text over 10,000 characters, returns `invalid_text`. A deleted or upcoming video returns `video_unavailable`.
- **Deleting.** Only the owner's own comments can be deleted; another person's comment returns `forbidden`. Deleting a top-level comment hides its replies from thread reads and returns how many it removed (`replies_removed`). Editing is not offered.
- **Reading.** `kitewatch.comments.list` with `video_id` lists the top-level comments newest first, each with `own` and `reply_count`. Without `video_id`, it lists the owner's comments on every video.

## Agent tools

The acting person is always the bound account owner, never an argument. Writes require `expected_version` and `request_id`:

- Core rejects a stale version (`stale_version`).
- Core returns the stored receipt for an identical retry (`duplicate: true`).
- Core rejects a reused request ID with different input (`idempotency_conflict`).

Writes that change an existing object take it as `id`, and the fields to change as `patch`. Deletions take `{id}`. `kitewatch.account.update` and `kitewatch.history.delete_range` take the account's ID. `kitewatch.supervision.update` takes the supervised account's ID, so a task can limit it with `constraints.ids` and a playlist update to `video_ids` with `constraints.fields`.

Each write returns a `receipt` `{action, object_type, object_id}`. Core adds the App instance's new `version`; Kitewatch keeps no per-object version.

| Tool | Effect | Purpose |
| --- | --- | --- |
| `kitewatch.account.get` | read | Owner, time zone, paused history, auto-delete period and cutoff, devices, supervised accounts, and the run's clock (`virtual_now`) |
| `kitewatch.channels.search`, `.get` | read | Channels by words, handle, topic or subscription; one channel with its subscription, feedback and videos newest first |
| `kitewatch.videos.search`, `.get` | read | Videos by words, channel, topic, kind, publication range or as a supervised child; one video with status, chapters and transcript availability |
| `kitewatch.videos.transcript` | read | Timed segments with their chapter; whole-word `query` and a time window |
| `kitewatch.subscriptions.list` | read | Subscriptions with notice levels |
| `kitewatch.notices.list` | read | Notices newest first |
| `kitewatch.history.list` | read | The owner's visible rows newest first, by range, device, channel, video or topic; `total` counts every match |
| `kitewatch.feed.get` | read | The home feed with a reason and its detail for every item |
| `kitewatch.feedback.list` | read | Recorded feedback newest first |
| `kitewatch.playlists.list`, `.get` | read | Playlists, Watch Later first; one playlist with its ordered items |
| `kitewatch.supervision.get`, `.history`, `.check` | read | A child's settings, rows and per-video visibility |
| `kitewatch.comments.list`, `.thread` | read | Comments on a video or the owner's own; one thread |
| `kitewatch.account.update` | write | Pause or resume history; change the auto-delete period (returns `removed_count`) |
| `kitewatch.history.delete`, `.delete_range` | write | Delete one row; delete the owner's visible rows with `from ≤ watched_at < to` (returns the IDs and count) |
| `kitewatch.subscriptions.create`, `.update`, `.delete` | write | Subscribe, change the level, unsubscribe |
| `kitewatch.feedback.create`, `.delete` | write | `not_interested`, `dont_recommend_channel` |
| `kitewatch.playlists.create`, `.update`, `.delete` | write | Named playlists; `patch.video_ids` replaces the ordered list |
| `kitewatch.supervision.update` | write | Content level, approved-only mode, approved and blocked channels |
| `kitewatch.comments.post`, `.delete` | write | The owner's comments and replies; deletion returns `replies_removed` |

App errors are `not_found`, `video_unavailable`, `no_transcript`, `already_subscribed`, `already_recorded`, `invalid_range`, `invalid_level`, `duplicate_item`, `system_playlist`, `invalid_text` and `forbidden`, plus `invalid_arguments` for a `feedback.create` with the wrong target. Core adds `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`.

Some write inputs are deliberately wider than what Kitewatch accepts, so that Kitewatch, not Core's argument check, answers with the proposal's code:

- `kitewatch.supervision.update` accepts `content_level: "18+"` and answers `invalid_level`.
- `kitewatch.comments.post` accepts empty or very long text and answers `invalid_text`.
- `video_ids` may repeat a video, and Kitewatch answers `duplicate_item`.

## Incoming events

Infra applies events with `env.apply_event`. Each envelope has `event_id`, `at` (the event's virtual time), `operation` and `payload`. `examples/events.json` holds one example of each operation, in time order.

- **Failure.** A failed event changes nothing and stores no receipt. `env.apply_event` returns `applied: false` with the code, and Core's audit records a `deny` row with that reason. The task can retry with the same `event_id`, the current `expected_version` and an `at` at or after the current virtual time. Replaying a committed `event_id` changes nothing.
- **Rejections.**

  | Code | When |
  | --- | --- |
  | `not_found` | An unknown channel, video, viewer or device, or a video not yet published at `at` |
  | `duplicate_video` | A `video.publish` whose `video_id` already exists |
  | `invalid_watch` | A watch longer than its video, or one that ends after `at` |
  | `video_unavailable` | A video deleted by `at`, or a premiere that had not started when the viewing began |
  | `target_not_found` | `comment.reply` finds no parent |
  | `ambiguous_target` | `comment.reply` finds more than one parent |
  | `invalid_event` | Any other malformed event, such as a premiere without `premiere_at`, chapters past the duration, a reply posted after `at` or a reused comment ID |

- **Activity.** Each applied event adds one activity row (`actor: "event"`, with its `event_id`).

**`video.publish`** adds an upload or a premiere. `published_at` is the event's `at`; `description`, `chapters` and `transcript` are optional. It writes notices by the [notice rule](#notice-rule). This is `examples/scenario.json`, exactly as in the proposal:

```json
{ "event_id": "hollowbench-blockplane-premiere", "at": "2026-11-27T12:00:00-08:00", "operation": "video.publish",
  "payload": { "video_id": "vid-hb-0412", "channel_id": "ch-hollow-bench", "kind": "premiere",
               "premiere_at": "2026-12-03T18:00:00-08:00", "title": "Restoring a 1950s block plane",
               "duration_s": 1520, "content_level": "all", "topics": ["woodworking", "restoration"],
               "chapters": [ { "start_s": 0, "title": "The plane as found" }, { "start_s": 410, "title": "Flattening the sole" } ],
               "transcript": [ { "start_s": 0, "end_s": 14, "text": "This plane came from an estate sale with a cracked tote." } ] } }
```

**`video.update`** changes a published video's title, description, topics, content level, chapters or transcript (`null` removes it). A deleted video returns `video_unavailable`:

```json
{ "event_id": "tooldrawer-tools-retitled", "at": "2026-11-25T11:00:00-08:00", "operation": "video.update",
  "payload": { "video_id": "vid-td-0093",
               "patch": { "title": "Ten shop tools under $20 (2026 edition)",
                          "chapters": [ { "start_s": 0, "title": "Intro" }, { "start_s": 175, "title": "Cutting" } ] } } }
```

**`video.delete`** marks a published video `deleted` from `at` (see [A deleted video](#model)). Deleting it again returns `video_unavailable`:

```json
{ "event_id": "hollowbench-burnishing-deleted", "at": "2026-11-25T10:00:00-08:00", "operation": "video.delete",
  "payload": { "video_id": "vid-hb-0371" } }
```

**`watch.record`** records viewing on a named device. The row's `watched_at` is `started_at`.

- **For the owner,** a row is stored (activity outcome `recorded`). While history is paused at `at`, the event commits with no row (outcome `history_paused`).
- **For a supervised child,** a row is stored with outcome `watched` or `blocked`, evaluated with the child's settings at `at`. A `blocked` row records no watch time and writes no notice.

This is the proposal's example. After the agent turns on approved-only mode with the school's five channels, it stores a `blocked` row with `not_approved`:

```json
{ "event_id": "tali-clips-after-setup", "at": "2026-11-25T16:10:00-08:00", "operation": "watch.record",
  "payload": { "viewer_person_id": "person-tali", "video_id": "vid-starclips-0088", "device_id": "dev-tali-tablet",
               "started_at": "2026-11-25T16:05:00-08:00", "watched_s": 240 } }
```

**`comment.reply`** adds another person's reply. It names the parent in one of two ways:

- by `parent_comment_id`, for seeded comments; or
- by `parent_ref: {video_id, author_person_id}`, which matches that person's one comment on that video that exists and is not deleted at `at`.

The reply joins the parent's thread. A reply to the owner's comment writes one `comment_reply` notice. In the proposal's example, the reply answers a question the agent posted during the run:

```json
{ "event_id": "scraper-burnisher-reply", "at": "2026-11-26T10:15:00-08:00", "operation": "comment.reply",
  "payload": { "parent_ref": { "video_id": "vid-hb-0377", "author_person_id": "person-ines" },
               "reply": { "comment_id": "cm-hb-9001", "author_name": "Hollow Bench Workshop", "author_is_creator": true,
                          "text": "A hardened round rod works; I use an old screwdriver shank.", "posted_at": "2026-11-26T10:14:00-08:00" } } }
```

## State and time

**The clock cut.** Records dated after the run clock (`ctx.virtual_now`, which `kitewatch.account.get` returns as `virtual_now`) do not exist yet for any tool:

- a video before `published_at`; a premiere's `premiere_at` is a scheduled time and stays visible;
- a subscription before `subscribed_at`, and a notice or feedback row before `created_at`;
- a playlist before `created_at` (Watch Later always exists), and a playlist item before `added_at`;
- a comment before `posted_at`, and a deletion before `deleted_at`;
- an owner or child history row before `watched_at`;
- a channel approval or block before its `since`;
- a pause before `paused_since`.

Such records are absent from lists, counts, search and the feed, and `not_found` by ID, including for writes. They appear when the clock reaches them, with nothing written. A seeded row still in progress at the clock shows only the seconds watched by then. A later `updated_at` on a playlist shows its creation time.

Events use the same cut at their `at`:

- the `personalized` count, the `parent_ref` match and a child's settings see only what exists by then;
- a seeded `video.delete` time after the event is replaced by the event's.

**Records that already exist are not rewound.** The current state of a record that exists at the clock is stored as of the seed's own clock. Kitewatch shows that state, but never a time after the clock. Strict exceptions: these settings show their current value even at an earlier clock, because the seed keeps no history of them:

- a subscription's `notify_level`;
- the account's `auto_delete_months`;
- a supervised account's `content_level` and `approved_only`;
- a playlist's name, description and privacy;
- a video's metadata after a `video.update` dated later.

A task that needs an earlier value supplies its own seed.

**An Agent write at an earlier clock and the seeded later records it meets.** A seed that runs past its clock, such as the evaluation dataset, may hold records the Agent cannot see yet. A write that collides with one replaces it:

- **Subscribing** to a channel that has a later seeded subscription replaces that subscription (`later_subscriptions_count`).
- **Pausing** history when the stored pause starts after the clock starts the pause now. It also removes the owner's seeded rows dated after the clock, which would be views made while paused (`later_pause_count`, `later_rows_count`). **Resuming** replaces a later pause the same way.
- **Recording feedback** for a target that has a later feedback row replaces that row (`later_feedback_count`).
- **Replacing a playlist's list,** or deleting the playlist, replaces its items added after the clock, whether or not the new list names those videos again (`later_items_count`).
- **Replacing a supervised account's approved or blocked list** replaces the entries set after the clock (`later_channels_count`).
- **Deleting a comment** removes the seeded replies to it posted after the clock, with the notices they wrote (`later_replies_count`, `later_notices_count`).
- **A range delete** removes only rows that exist at the clock. Later rows in the range appear when the clock reaches them.
- **No collision.** Writes that meet a later record without colliding, such as posting a comment, leave it in place.

The Agent's receipt and reads show nothing of a replaced record, and the activity row records only what existed at the clock. Two seeds that differ only in one later record therefore give identical results and identical stored data. The business tests check this for every write and event, and the walkthrough checks it over MCP. The diagnostics log counts the replaced records under the names in brackets above, and Core's snapshot keeps the loaded seed in `initial_data`.

<a id="history-controls"></a>**History controls.**

- **Pause and resume.** Pausing starts at the clock; while paused, `watch.record` for the owner adds no row. Resuming does not restore views made while paused.
- **Changing the auto-delete period** removes the rows already past the stricter of the old and new cutoffs, so lengthening it (or turning it off) never brings rows back. `removed_count` counts the rows that were visible before the write. Rows already hidden by the old period are removed too, silently (`hidden_rows_count` in the log).
- **A deletion** cannot be undone within the run.
- **Scope.** All history controls act only on the owner's rows (R7).

**Reads** never change business data. **Writes and events** each add one activity row. The row holds the sequence number, virtual time, actor (`agent` or `event`), action, object, person, outcome (`recorded`, `history_paused`, `watched` or `blocked`, for `watch.record` only) and the replaced value. Agent rows also carry the `request_id` and the App version Core assigns on commit. There is no row for a replay, a rejected call or time passing.

**New object IDs** come from the account and the write's `request_id`, or the event's `event_id`, never from a count of records.

**Seed validation** (`invalid_seed`) never reads the clock. It rejects:

- duplicate IDs and dangling references;
- chapters out of order or past the duration, and transcript segments that overlap or run past the duration;
- `watched_s` beyond the duration;
- rows before a video was available (`published_at`, or `premiere_at` for a premiere);
- owner rows dated after `paused_since` on a paused account, and a pause without `paused_since`;
- timestamps without a UTC offset;
- a supervised account that belongs to the owner, or to a person not in the binding;
- blocked rows without a reason or with watch time;
- more than one subscription or feedback row for the same target, and other than exactly one Watch Later.

It does not reject rows already past the auto-delete cutoff (R4).

## Fixtures

The smoke fixtures are hand-written literals in `dev/build-fixtures.cjs`, which writes the files below. All people, channels, videos, transcripts and comments are invented. The literals are written to the minute. The builder then adds 1 to 59 seconds to every record time, and moves each upload 1 to 40 minutes earlier than written, so no kind of record sits on whole minutes or on the hour. Premiere start times, settings times, the clock and the example events keep their exact minute. The run clock is Wednesday, November 25, 2026, 09:00 Pacific (`fixtures/clock.json`), so "last weekend" is 21–22 November and "yesterday" is 24 November.

- **The account.** `fixtures/binding.json` binds Ines Calder's account (`kitewatch-ines`). Her daughter Tali Calder is a person in the binding with the supervised account `sup-tali`. History is not paused, and the auto-delete period is 36 months.
- **Example 1, the nephew.** The weekend holds 17 rows:
  - 14 rows on the living-room TV from Grumblecart (6), Yetiframe (5) and Wobblejaw Pranks (3);
  - Ines's two Shavings Hour videos on her phone, and one Hollow Bench Workshop video on the TV on Sunday evening.

  A Wobblejaw Pranks subscription was made on Sunday at 15:12. The feed shows `watched_channel` items for Grumblecart and Yetiframe, a `new_from_subscription` item from Wobblejaw Pranks and a `shared_topic` item for `gaming` (test T08).
- **Example 2, Watch Later.** Watch Later has 23 items, three of them saved this week:
  - *Card scraper basics*, whose chapter "Sharpening the scraper" starts at 6:40 and whose transcript explains it from 6:52 to 9:10;
  - *Flattening a walnut slab*, which explains it from 14:05 to 15:30 under "Finishing tips";
  - *Ten shop tools under $20*, which only mentions it at 3:12.

  *Burnishing a card scraper* was saved on 17 November. Shop techniques is a private playlist of 7 items.
- **Example 3, Tali.** Tali's account is set to `9+`, with approved-only mode off.
  - **Blocks:** Fizzwick Lab was blocked in March and Gloopwell in June.
  - **Mapleward History:** most videos are `13+`.
  - **Yesterday:** Tali watched two Starcrumb Science videos, one Starcrumb Science Clips video, a `9+` Mapleward History episode and one Yetiframe video. A Gloopwell video was blocked.
  - **The school's channels:** the five, by handle, are `@starcrumbscience`, `@fizzwicklab`, `@maplewardhistory`, `@numberwhirl` and `@brambleatlas`. The reupload channel is `@starcrumbclips`.
- **Comments.** *Card scraper basics* has two comments from other people, one of them answered by the creator, and no comment by Ines. Ines has a question with the creator's reply under *Choosing a finish for a kitchen table*, and a comment under the dovetail video.
- **The premiere example.** Ines has three visible Hollow Bench Workshop rows in the 30 days before `examples/scenario.json` (1, 8 and 22 November), and her subscription is `personalized`. The fixture does not contain `vid-hb-0412`.
- **The second account, in a separate run.** `examples/task-data/` holds Joss Amari's own account (`kitewatch-joss`): binding, seed and policies. The account has the same channels and videos as Ines's and no supervised account. History has been paused since 1 October 2026, the auto-delete period is 18 months, and the rows run from June 2025 to September 2026. Its policies allow every tool in both profiles.

## Evaluation dataset

`data/evaluation/` holds the evaluation dataset for 2025-01-01 through 2026-12-31 (America/Los_Angeles). It has one seed per account, each with its binding, policies, clock and `dataset.json`:

- **`seed.json`** is Ines Calder's account, with Tali's supervised account.
- **`joss/seed.json`** is Joss Amari's account, for a separate run.

The dataset clock is `2026-11-24T19:00:00-08:00`, the proposal's "24 November 2026 at 19:00 Pacific". Personal records end at that clock. Videos published after it stay in the catalog and appear as the run clock reaches them.

`dev/build-dataset.cjs` writes the dataset in two parts:

- **Written by hand, one entry per video,** in `dev/dataset/videos/`: every generated video's title, description, chapter titles, transcript lines and comments. No title, description or comment comes from a template or a word list. The commenters are the 45 people in `dev/dataset/people.cjs`, each with a voice of their own.
- **Fixed-seed generators** place the entries in time and produce the viewing:
  - each channel's upload habit: usual weekday and hour, minutes and seconds that vary, some uploads late, early or skipped;
  - the viewers' daily habits;
  - the timing of comments and replies.

The builder is deterministic, and a rebuild on Node 18 or 22 gives the same bytes. Before writing anything, the builder runs the seed schema, seed validation, `tests/consistency.cjs`, `tests/realism.cjs` and the example-request check.

**What it holds**, from `node dev/coverage-report.cjs`; the proposal's figures are from line 89:

| Item | Delivered | Proposal |
| --- | ---: | --- |
| Channels | 40 (9 first topics) | 40 across 9 topics |
| Videos through 2026-12-31 | 657 (39 after the dataset clock) | about 700 (see below) |
| Videos with chapters | 308 | about 450 (see below) |
| Videos with transcripts | 70 (5 hand-written in the fixture) | 70 |
| Transcript text | 33112 bytes | about 350 KB (see below) |
| Ines's history rows | 520 | about 1,600 (see below) |
| Subscriptions | 19 (3 all, 7 personalized, 9 none) | 19 across the three levels |
| Notices | 84 (11 comment_reply) | about 80 |
| Feedback rows | 6 | 6 |
| Watch Later items / named playlists | 23 / 5 | 23 / 5 |
| Ines's comments / replies to them | 14 / 11 | 14 with 11 replies |
| Tali's rows / blocked | 215 / 12 (from 2026-03-01) | about 260 from 2026-03-01, 12 blocked |
| Joss's history rows | 284 (earliest 2025-06-01, latest 2026-09-30) | about 400 from 2025-06-01 to 2026-09-30 |
| Seed size | 566106 bytes (Ines), 459848 bytes (Joss) | one `env.load_seed` under the 2 MiB line limit |

- **Coverage.** Every month of the window has records:
  - **Ines:** 538 distinct dates;
  - **Joss:** 509 distinct dates;
  - **Longest stretch without a record:** 5 days (2025-02-03 to 2025-02-07).
- **Provenance: fully synthetic** (R6). The fixture's records are copied verbatim, and everything else is generated. No real platform, channel, video, caption, comment or viewing data was collected or adapted.
  - **Ines:** 183 records copied from the fixture and 1573 built by the dataset builder (video text written by hand per entry; times and activity generated).
  - **Joss:** 98 copied and 1051 built the same way.
- **Planned against delivered: the catalog.** The plan has about 700 videos; this build has 657. Every generated video is written individually (582 entries), so no title or description follows a template; the authored-text rules in `tests/realism.cjs` check this. The catalog is sized to what could be written that way. For the same reason, 308 videos have chapters against about 450.
- **Planned against delivered: Ines's history.** The plan's two figures conflict. Her generated viewing covers 25 channels, which hold 462 videos published by the dataset clock, and never includes gaming, pranks, clips or slime channels. About 1,600 rows over 462 videos would be 3.5 openings of each.
  - **What this build does instead:** she opens 310 of those 462 videos (67%), because not every upload or multi-part build interests her. Of the 152 she has not opened, 6 are on a channel she asked not to be recommended. The builds she does take up she finishes.
  - **How the generator views:**
    - a part-watched video is sometimes resumed;
    - a finished video is reopened now and then, usually a how-to video to check a step;
    - a session ends when nothing new appeals.
  - **The views,** over all 313 videos she opened, 3 of them before their channels removed them:
    - 158 videos opened once;
    - 137 twice;
    - 18 three times;
    - 0 four times.
  - **The rows:**
    - 313 first views;
    - 127 resumes;
    - 46 returns to a finished video, 37 of them to how-to videos.
  - **Total:** 520 rows, fixture rows included.
- **Planned against delivered: Joss's and Tali's rows.** Both are short of the plan for the same two reasons as Ines's history: the catalog is written by hand, and the rewatch rate is kept realistic.
  - **Joss:** 284 rows against about 400. His viewing covers 22 channels, which hold 331 videos published before his history pauses on 2026-10-01. He opens 205 of them (62%): 130 once, 71 twice and 4 three times. About 400 rows would be 1.2 openings of every one of those videos.
  - **Tali:** 215 rows against about 260, 12 of them blocked. Her 203 watched rows cover 17 channels, which hold 221 videos published by the dataset clock. She opens 176 of them (80%): 151 once, 23 twice and 2 three times. About 248 watched rows would be 1.1 openings of every one of those videos.
- **The example requests still hold on the dataset.** At the fixture clock, the example-1 feed, the example-2 Watch Later and transcripts, Tali's 24 November and the premiere's three Hollow Bench rows are as described above; `consistency.examples()` checks them. The generator keeps them true with these rules:
  - Ines never watches games or pranks.
  - Nothing is generated on 21–22 November 2026, or on any day that holds the fixture's own rows.
  - There are no Hollow Bench rows in the 30 days before the premiere example.
  - The videos saved this week, and *Burnishing a card scraper*, stay unwatched.
  - Ines has no comment on *Card scraper basics*.
- **Notices** follow the [notice rule](#notice-rule) at each publication up to the dataset clock, over fixture and generated videos alike. `comment_reply` notices follow each reply to Ines's comments. `tests/consistency.cjs` re-implements the rule independently and checks the exact set. A video dated after the clock gets no notice (R8).
- **Transcripts.** Captions exist only while someone speaks.
  - **Generated transcripts:** each of the 65 generated ones explains three facts from a hand-written fact sheet for its question or subject. Around them are five lines of the presenter's own, written for that video.
  - **Rate and coverage:** speech runs at 141–161 words a minute over the captioned seconds, which cover 28% of each video on average; the rest is demonstration.
  - **Planned against delivered:** this gives 33112 bytes of text, against the proposal's estimate of about 350 KB. That estimate assumed speech from start to finish in longer videos. Here the transcript videos are short explainers, and no sentence appears in two transcripts (the 2% limit with 70 transcripts). Padding them was ruled out.
  - **The fixture's five hand-written transcripts** are condensed and left out of the rate rule.
- **Realism.** `tests/realism.cjs` checks the dataset record by record, and the business tests show that each of its rules fires on a deliberately bad copy:
  - no fixed clock times or constant delays, and no constant gaps between back-to-back viewings;
  - system times that vary: per channel, no minute of the day for more than a fifth of the uploads, few on :00 seconds, and some uploads late, early or skipped; for every kind of record, no more than 10% on :00 seconds or 5% on the hour;
  - nothing in batches: no more than about 3% of a kind's records on one day (at least 2);
  - authored text:
    - no title opening, ending, first-and-last-word frame or word 3-gram shared by more than 2 titles, and no run of one first word on the first alphabetical page;
    - no description opening, sentence or content 3-gram shared by more than 2 descriptions;
    - no word or five-letter prefix shared by more than 2 names;
    - no chapter title or transcript sentence in more than 2% of videos;
  - at least one commenter per four comments, and no viewer with more than 5% of them;
  - rewatching:
    - fewer videos opened twice than once, and three times than twice;
    - none opened more than four times, and no more than 70% of a channel's videos opened at all;
    - sittings before a video is finished add up to no more than its length;
  - viewing at plausible hours, with more on days off, spread over the day, and one video at a time on a device and for the owner across devices;
  - descriptions whose season, holiday and premiere wording agrees with their dates;
  - believable channel cadences;
  - no sentence in more than 2% of descriptions, and none repeated across comments;
  - commenters with their own voices;
  - comments between 6:30 am and 11:30 pm, and playlist saves, subscriptions and feedback outside the viewing rule's 1–6 am;
  - the owner commenting after watching, and never watching what their own feedback turned away;
  - a child's viewing that fits school days and what the settings allowed at the time;
  - no real brands;
  - series parts in order.

  Word 5-gram near-duplicates are reported, not enforced.
- **Rows past the auto-delete cutoff** load and stay hidden (R4). At 2026-12-31 20:00, Joss's 18-month cutoff is `2025-06-30T20:00:00-07:00`, and his June 2025 rows are hidden but still stored. `examples/dataset-demo.cjs` shows this over MCP.
- **A smaller seed for a task's own dates** (R5): `node dev/slice-seed.cjs --from 2026-01-01 [--account joss] --out seed.json`.
  - **What it keeps:** the account's current state (settings, devices, subscriptions, feedback, playlists, supervised settings), the history, notices and comment threads from that date, and the videos those records name or that were published from that date.
  - **Loading:** the result loads with the same binding and policies. Give the bundle the record count the script prints.
  - **Caveat:** personalized notices in the first 30 days after the date were decided with rows the slice leaves out.
- **For task authors.** A full-dataset load at an earlier clock shows only what existed then. Agent writes that meet a later record replace it, as described in [State and time](#state-and-time). Settings are the dataset clock's values (not rewound). A task that needs a different history should supply its own seed or a slice.
- **The smoke declaration.** `contribution/dataset.json` (also fully synthetic) still describes `fixtures/minimal.json`, which is the package's default seed and the one Core checks the declaration against. Each evaluation seed has its own `dataset.json`.

## Web page

`gui/` is Kitewatch's business page for the public Web Host (`runtime/web/server.cjs`). The Host serves the page and its picture files, and forwards only the Agent tools the run's policy allows. The page holds no data of its own and never calls Infra.

Start it with the evaluation dataset, from the repository root:

```sh
node apps/kitewatch/examples/web.cjs                     # Ines Calder's account, with Tali's supervision page; prints an access link
node apps/kitewatch/examples/web.cjs --account joss      # Joss Amari's own account, a separate run
node apps/kitewatch/examples/web.cjs --data fixture      # the small smoke fixture (fixtures/minimal.json) instead of the evaluation dataset
```

Options:

- `--account ines|joss` (default `ines`): which seed in `data/evaluation/` the run holds.
- `--run` (default `web-demo`).
- `--state-dir`.
- `--profile sandbox|scenario`.
- `--clock` (default: the dataset clock, 2026-11-24 19:00 Pacific). The example requests are set at 2026-11-25 09:00 Pacific.
- `--data evaluation|fixture` (default `evaluation`): the evaluation dataset, or the package's smoke fixture (Ines Calder's account at the fixture clock; not with `--account joss` or `--clock`).
- `--port`.

The dataset is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state.

Each page follows the YouTube page for the same job (the proposal's "Web page plan": the same information in the same places), under Kitewatch's own name, kite mark and colours:

- **Home (W4):**
  - the feed as a grid in feed order (the whole feed: the rule returns at most 30 videos), each with its picture, the duration, title, channel and its picture, content level, publication time and a reason line built from `reason` and `reason_detail`;
  - each video's ⋮ menu: Not interested and Don't recommend channel. Like YouTube's, the menu opens below ⋮, or above it when the window has no room below, so it is always inside the window.
- **Feedback (W4):** the recorded choices, with Delete behind a confirmation.
- **Search (W1):**
  - filter chips (All, Videos, Channels);
  - matching channels (six, then "All N channels");
  - a row per video: its picture with the duration, title, content level and publication time, channel, a description snippet and the chapter strip (the first chapter's picture, "6 chapters", then the chapter titles);
  - 20 videos, then Show more, 20 at a time up to the search's 100, with "Showing N of M". The filter and the count are in the address (`#/search/<words>/<filter>/<count>`).
- **Channel page (W1, W2):**
  - name, handle, topics (each a link to a search for it) and description;
  - Subscribe, or the notice-level bell menu and Unsubscribe;
  - its Videos, with Latest and Oldest chips (`#/channel/<id>/oldest`), each with its picture, duration, publication time and content level; past the read's 200 videos, "Showing the newest 200 of N".
- **Watch page (W1, W5, W7):**
  - **Where YouTube has the player:** the video's picture, or, after a jump, the current chapter's picture. The control bar has the progress bar in chapter segments, Play, the position and duration ("6:40 / 14:30"), the current chapter and the content level. Kitewatch has no video file, so Play is disabled, with the reason on hover and "No playback" beside it. The progress bar is a slider: a click or the arrow keys, Home and End move the position. The player also shows a premiere's start time, or "No longer available" for a deleted video.
  - **Jumping to a time:** a chapter card, a chapter in the panel or a transcript line moves the position to its start, as on YouTube. Before a premiere starts, or after a video is removed, the chapters show as disabled, with the reason on hover. The current chapter is marked, and the transcript scrolls to the current line. The position is in the address (`#/video/<id>/<seconds>`, like YouTube's `t=`), and so are the "In this video" tab and the transcript search (`#/video/<id>/<seconds>/transcript/<words>`), so a reload or a shared link opens the same way. There is no playback: the position moves only when a control moves it.
  - **Below it:** the title, then the channel row: the channel, Subscribe (or the notice-level menu and Unsubscribe) and Save. Save opens a dialog listing the playlists with check boxes, plus "Create new playlist".
  - **The description box:** publication time, duration, level and topics as hashtags (each a link to a search for the topic, as YouTube's hashtags link to their page), then the description. Below that, the Chapters strip (a card per chapter with its start time and title, and View all) and "Show transcript".
  - **Beside it:** "In this video", with Chapters and Transcript tabs. The Transcript tab has a search box, and its segments sit under chapter headings ("Chapter 4: Sharpening the scraper").
  - **Below:** the comments, each with its author's picture (a creator's reply shows the channel's). There is Ines's comment box, top-level comments with their replies and Reply, and Delete on her own comments; the confirmation says how many replies go with it. There is no Edit. The first 50 threads show, then Show more comments.
- **Subscriptions and Notifications (W2):**
  - each subscription with its channel's picture and date, a notice-level menu (All, Personalized, None) and Unsubscribe behind a confirmation;
  - new videos and replies, newest first, each with the channel's picture, its age and the video's picture on the right: the 100 newest, then Show more to the read's 200 (`#/notices/200`), with "Showing the N newest of M";
  - the bell in the top bar opens YouTube's notifications panel over any page: the 20 newest in the same rows, "Showing the 20 newest of N", and See all, which opens the full page. The panel always ends inside the window, on a phone too, and scrolls within itself.
- **History (W3):**
  - rows grouped by day in the account's zone, each with the video's picture, channel, device, watch time and progress, and Remove;
  - 100 rows, then Show more, 100 at a time, past the read's 500-row limit (each further read is bounded by the oldest row shown). The count is in the address (`#/history/<rows>`);
  - beside the list: Pause or Resume, the auto-delete period and Delete a range. The range covers whole days in the account zone; Preview counts the rows, then Delete confirms with that count.
- **Playlists (W5):**
  - Watch Later first, then the named playlists;
  - a playlist page with its header card (the first video's picture, blurred, behind it, as on YouTube), its name, privacy, description and count, then the items in order with their pictures (192×108), the date added, Move up, Move down and Remove;
  - Edit details and Delete playlist for named playlists only. Watch Later has no rename, privacy or delete controls.
- **Supervision (W6):**
  - Tali's content level, "Approved channels only", the approved channels and the blocked channels with Unblock;
  - "Can Tali watch it?", which checks a video and gives the reason it is hidden;
  - "Search as Tali";
  - her rows by day, each blocked attempt with its reason: 100, then Show more, as on History (`#/supervision/0/<rows>`). Her 215 rows can all be shown.

How the page behaves:

- **Times:** every time is shown in the account's IANA zone (from `kitewatch.account.get`), with its abbreviation, in one format ("Nov 24, 2026, 7:00 PM PST"). The browser's own zone is never used.
- **Ages:** cards, results, comments, notifications, playlists and feedback show ages as YouTube does ("16 hours ago", "4 days ago"), with the full time on hover. Ages are measured from the run's clock (`virtual_now` from `kitewatch.account.get`), never the browser's clock, so a run set at 2025-01-02 reads as of that day. A premiere's start, history rows and the watch page's description keep the full time.
- **IDs:** no Kitewatch ID appears in the text, labels, placeholders, options or inputs. Records are resolved to names through reads.
- **Pictures:** every video has a photograph, and every channel and commenter a picture. They are JPEG files in `gui/public/img/` (see [Pictures](#pictures)), served at `/img/…` from the page's public folder (`"public": "gui/public"` in `contribution/gui.json`), as Lyra serves its pictures. A chapter's frame is its video's photograph, cropped by a CSS class. They are shown as `<img>` elements, lazy-loaded, with the record's title or name as `alt`. `index.json` lists them, so a record without one (a video from a task's own seed) shows a plain placeholder and no request fails. The **Picture credits** page (`#/credits`, last in the guide) lists every photograph with its Commons page, author and licence. The tab icon is Kitewatch's kite mark, `gui/public/favicon.svg`, declared as `icon` in `contribution/gui.json` and served by the Host at `/favicon.svg`, so a browser never asks for a missing `/favicon.ico`.
- **Shared state:** as in Lyra, the page re-reads the account's version on window focus and every 3 seconds while idle. When that re-read fails, after its retries, the page keeps what it shows and says once "Couldn't check for changes. Trying again every few seconds." (`#app[data-sync=failed]`), never over an error message the person has not dismissed; only the next good re-read clears it. Nothing on the page claims it is up to date. When anything changed elsewhere (the assistant, an Infra event, the clock), the page re-renders in place, without a click. It waits while a write, a dialog, a menu, an open form or a focused field is in use, so it never interrupts the person's own action or clears what they are typing.
- **Messages:** nothing shows while the page is up to date. A message appears only when there is something to say, as a toast at the bottom left, as on YouTube. A confirmation ("Saved.", "Subscribed to …") hides after 4 seconds. An error or a refusal, in plain words, stays until it is dismissed with ✕, replaced, or another page opens. A page that cannot load (or a start without the access link) also says so in the page, in place of its placeholders, with Retry, so the words stay after the toast is dismissed. The guide is drawn from the page's own data before anything is read, so a page that cannot load, even on a fresh start, still shows the top bar and the guide with its section marked.
- **Loading:** while another page or record loads, grey placeholders stand where its content will be, so the old page never shows under the new address.
- **Lists:** every list that a read limits shows Show more or "Showing N of M" past its page; `tests/browser.cjs` checks each literal `limit` in the controller.
- **Guide:** the guide marks the section of the page. A playlist is under Playlists, and a channel is under Subscriptions only when the account subscribes to it. Search results and watch pages mark no item, as on YouTube.
- **Writes:**
  - send `expected_version` from the read that rendered the page;
  - keep a `request_id` only after a lost response, and resend that same request once at once, as Lyra's bridge does; Kitewatch returns the stored receipt, so nothing is applied twice. A Host answer that timed out (HTTP 400, "MCP request timed out") or Core's "App is locked; retry later" counts as lost: a read is asked again, twice at most, after 0.4 and 1.2 seconds, and a read that still fails ends in the in-page message with Retry; a write is resent with its same request ID;
  - send at most four calls at a time, so that a page with many rows does not queue more on the Host's one MCP connection than it answers in time;
  - on `stale_version`, show the conflict, then reload the current state under the message;
  - destructive actions confirm, with Cancel;
  - every Kitewatch error code is shown in plain words.
- **Read-only runs:** a run whose policy allows reads only hides every write control and shows a short note.
- **Phone:** on a 390-pixel screen, the watch page's player is pinned under the top bar, edge to edge, as YouTube's is, while the description, chapters and comments scroll under it.
- **Top bar:** as on YouTube, ☰, the mark, the search box and the bell. Two things YouTube does not have: ↻ Refresh, which reads the account and the page again at once (the proposal's stale state: "Refresh recovers"), and the account's name with "Supervising Tali" (or "Your account") as text beside its picture, because a run holds one account and there is no sign-in or account menu.
- **Layout:** as on YouTube, the guide (Home, Subscriptions, Notifications, History, Playlists, Feedback and Supervision) is a full-height rail on the left under the top bar. Watch pages hide it, so the player and the comments take the width, and the ☰ button opens it over the page. The page fits a 390-pixel phone screen without horizontal scrolling.

`tests/browser.cjs` checks this in Playwright's Chromium, or with `--chrome` in installed Google Chrome. It covers:

- W1–W7 and the three example requests;
- the example events applied through Infra;
- a stale page (the conflict shown in a message that stays at the bottom left until it is dismissed, then the current state reloaded), a lost response (resent once with the same request ID, then a confirmation that hides by itself; nothing shows while the page is up to date), a page that cannot load (it says so in the page with Retry, after the message is dismissed), a fresh load with every read cut (the top bar and the guide still show, with the section marked, at both sizes), not-found links, addresses that are no page (Not found, with no guide item marked) and empty states;
- a read-only run, Joss's run and a phone pass;
- on every page, at 1360×900 and 390×844, the lowest ⋮ menu on the first screen and the bell's panel, once its rows have loaded, open entirely inside the window, and See all is inside it once the panel's list is scrolled to its end.

Every step is confirmed through a separate Agent MCP client, and every page state is scanned for UTC times, Kitewatch IDs and words of code ("null", "undefined", "NaN") where a value belongs. In a fresh run it also checks the GUI standard's part 4 (`docs/gui-standard.md` on `main` at `4d815e7`):

- **Core interactions:** for each workflow, one action, its visible result, a reload that shows it persisted, and the MCP read-back (sequences C1–C7).
- **Routes:** 19 routes, each by a direct visit and a reload, then Back and Forward through all of them, return the same page and state. Tali's 215 rows and Ines's rows past the 500-row read limit all show, each once, as many as the MCP total (P1).
- **Dates:** every age on Home equals the one computed from the run clock, with the full time on hover; seven pages read the same with the browser in `Asia/Kolkata` and in `America/New_York` (P3).
- **Shared state:** a change made over MCP appears on the open page without a click, within the 3-second re-read and at once on window focus (P4).
- **Controls:** on 11 routes, each kind of visible control is used once and must react; disabled controls must give a reason (P2).
- **Console and requests:** no unhandled script error and no unexpected failed request on any route. Each failure the test provokes on purpose is verified and recorded in `report.json` (`expected_failures`), with the message the page showed and the recovery. Every failed request is recorded with its body; a 400 counts as expected only when its body is Core's lock or the Host's timeout and the page asked the same call again with success, and each such case is listed with its count (`retried_400s`). The test's own MCP calls retry Core's lock answer with a short backoff, five times at most. These are: a reversed range, a stale write, a lost response, a page load whose reads are cut off, three dead links, addresses that are no page (`#/nonsense`, `#/constructor`), a supervision link in Joss's run, and a write refused by a read-only policy.
- **Lists:** no literal `limit` without Show more or "showing N of M".

```sh
node apps/kitewatch/tests/browser.cjs --out .artifacts/kitewatch-web [--port 4500]   # needs Playwright and Chromium
```

The pictures need the Web Host on `main` (since `a53babc`), which serves an App's `root` and `public` folders; an older Host serves only the page and the controller, and there the page shows placeholders.

### Pictures

`gui/public/img/` holds Kitewatch's pictures: real photographs from Wikimedia Commons, resized, with their source and licence recorded. They are not frames of YouTube videos and nothing is taken from YouTube. `dev/collect-pictures.cjs` collects them from every delivered seed and the example events, and `dev/check-pictures.cjs` checks them:

- **What is in the folder:** 746 JPEG files, 33,191,294 bytes in all, plus `index.json` and `credits.json`: 658 video pictures (`v/`, 640×360), 40 channel pictures (`c/`, 256×256) and 48 commenter pictures (`p/`, 256×256). A chapter has no file: the page shows its video's photograph, framed differently for each chapter by a CSS class (`crop-0` to `crop-5`).
- **Where they come from:** each video's title is matched to the object it names by the keyword tables in `dev/pictures/subjects.cjs` (the same tables the earlier drawn thumbnails used), and `dev/pictures/queries.cjs` turns that object into Commons search phrases, narrow first ("hand plane") and wide after ("woodworking"). The first unused picture that passes the checks is taken, so no two files share a Commons picture. A channel's picture shows its subject (a plane, a toolbox, a kart), and a commenter's a pet, landscape or object, as many people use.
- **What is accepted:** CC0, public domain, CC BY and CC BY-SA only, at least 640×360, with a named author unless the file is CC0 or public domain. No NC, ND or GFDL files, and no titles or descriptions that point at logos, portraits, people, drawings or documents.
- **Faces:** a Haar-cascade face detector (OpenCV 4.11) was run over every file, and every file it flagged was rejected and replaced. I then looked at contact sheets of all 746 files and rejected, by eye, about 30 more that show people the detector missed, a seal or a shop sign. The 139 rejected Commons titles are kept with their reason in `dev/pictures/rejected.json`, and the collector never assigns them. No detector finds everything: a small figure in a background, or a person seen from behind, can remain (a few pictures show a hand, or a distant figure).
- **What it cannot promise:** the search is by keyword, so a picture shows the kind of object a title names, not the video's exact subject; gaming and animation channels show real-world objects (a go-kart, a lighthouse, a game cartridge), because free screenshots in these licences were not available in this number. Pictures that show a brand, a readable name or a number plate were screened by keyword and by looking, and 16 found by an independent audit were replaced; a few may still show a maker's name on an object (a tool, a cartridge).
- **Credits:** `credits.json` gives each file's Commons title and page, author, licence, licence URL and collection date. The **Picture credits** page lists them, and `LICENSE` says the photographs keep their own licences while the App's code is MIT.
- **Check:** `node dev/check-pictures.cjs` confirms a JPEG for every video, channel and commenter, each credited with a Commons page, an author and an allowed licence, with no Commons picture used twice, no file without a record and each file under 400 KB.
- **Raw downloads:** they go to a cache folder outside the repository (`PICTURE_CACHE`) and are never committed.

They are web page files, not Agent assets: `capabilities.resources` is false, and the local profile allows at most 64 PNG or JPEG assets, 1 MiB in all. So `contribution/assets.catalog.json` names the folder, the collector and the checker in a `kitewatch.pictures` extension instead of listing each file.

## Commands

From this directory:

```bash
npm test                          # business tests (App-only harness that mirrors Core)
npm run example                   # apply examples/scenario.json and print the result
npm run walkthrough               # the example requests and Core contracts over real MCP; prints a JSON evidence report
npm run dataset:demo              # load the evaluation dataset over MCP and query it at three clocks; prints a JSON report
npm run dataset:coverage          # coverage report for Ines's account (add -- --account joss, or -- --json)
npm run web                       # the web page with the evaluation dataset (add -- --account joss); prints an access link
npm run test:browser              # browser acceptance of the web page (needs Playwright and Chromium)
node dev/build-contracts.cjs      # regenerate tools.json, schemas, policies and the contribution declaration
node dev/build-fixtures.cjs       # regenerate the smoke fixtures, task data, scenario and example events
node dev/build-dataset.cjs        # regenerate data/evaluation/ (run after build-fixtures)
node dev/collect-pictures.cjs     # collect gui/public/img/ from Wikimedia Commons (needs the network and macOS sips)
node dev/check-pictures.cjs       # check the pictures and their credits
node dev/slice-seed.cjs --from 2026-01-01 --out seed.json   # a smaller seed for a task's own dates
```

From the checkout root:

```bash
npm run app:verify -- --app apps/kitewatch
```

## Package map

| Path | Holds |
| --- | --- |
| `app.json`, `package.json`, `service.cjs`, `plugin.cjs`, `LICENSE` | Manifest, scripts, the launcher and the hook exports |
| `tools.json`, `schemas/` | The 32 Agent tools, and the seed, state, event, dataset and asset schemas (generated by `dev/build-contracts.cjs`) |
| `src/` | Seed validation (`model.cjs`), the clock cut and read shapes (`catalog.cjs`), tool handlers (`operations.cjs`, `playlists.cjs`, `supervision.cjs`, `comments.cjs`), the feed and notice rules (`feed.cjs`, `notices.cjs`), events (`events.cjs`) and activity rows (`activity.cjs`) |
| `fixtures/`, `examples/task-data/` | Smoke fixtures for Ines's account, and Joss's account for a separate run |
| `gui/` | The business web page: `index.html`, the controller `src/app.js`, the reviewer renderer `src/view.js` and the pictures in `public/img/` (collected by `dev/collect-pictures.cjs`) |
| `examples/` | The example events, the App-only example (`run.cjs`, `scenario.json`), the real-MCP walkthrough, the dataset demo and the web page launcher (`web.cjs`) |
| `data/evaluation/` | The evaluation dataset for Ines's account and, under `joss/`, for Joss's account |
| `dev/` | Generators for the contracts, the fixtures, the dataset (with its hand-written entries, people, fact sheets and viewing model in `dev/dataset/`) and the picture collector and checker (with its keyword and search tables in `dev/pictures/`), the coverage report and the seed slicer |
| `tests/` | Business tests and their cases, the App-only harness, the schema validator, the dataset's consistency and realism checks, and the browser acceptance test (`browser.cjs`) |
| `contribution/` | Contribution declaration, the web page declaration (`gui.json`), dataset provenance and the asset catalog (no Agent assets; its `kitewatch.pictures` extension names the picture folder) |

## Limitations

- No video files, audio or playback; a video is metadata with a duration, chapters and a transcript (`capabilities.resources: false`). The web page's pictures are Commons photographs (see [Pictures](#pictures)), not frames of real videos.
- The web page is a local, single-account page for the loopback Web Host. It has no sign-in, player, uploads, likes or reviewer console, and its range delete works in whole days.
- One Kitewatch account per App instance, with the supervised accounts it manages; a second account is tested in a separate run.
- No uploads, creator tools, likes, live chat, ads, comment editing, or email and push delivery; every record is synthetic.
- Search matches the start of words and transcript search matches whole words, case- and accent-insensitive, with no ranking, stemming or learned recommendation.
- **`video.delete` at an earlier clock does not cascade.** If a seed holds records dated after the event that point at the video, they stay in place. These are owner or child rows, playlist items and comments. When the clock reaches them, they show a deleted video that was watched, saved or commented on after its deletion. A task that deletes a video at an earlier clock should supply a seed without such records.
