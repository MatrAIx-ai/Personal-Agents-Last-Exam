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
- **Interface:** Agent MCP and Infra MCP through the public runtime. There is no web page in this build.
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
- a real-MCP walkthrough of the example requests (`examples/mcp-walkthrough.cjs`).

The 2025–2026 evaluation dataset and the web page come in the next builds.

## Decisions from the approval review

The approval review on #253 answered the proposal's three open questions and made suggestions. The decisions below are final; the column on the right says where each one is built.

| # | Point raised | Decision | Built in |
| --- | --- | --- | --- |
| R1 | Does `dont_recommend_channel` hide a subscribed channel from the home feed? | **Yes.** `dont_recommend_channel` takes priority in the feed, while notices still follow the subscription level. | This build (W4) |
| R2 | Is a child's attempt to open a restricted video a stored row or a refused event? | **A stored `blocked` record** with its reason, readable by the parent through `kitewatch.supervision.history`. No notice is written. | This build (W6) |
| R3 | The `personalized` threshold | **A fixed constant: 2 visible records within 30 days**, counted back from the event's `at`. Records the account deleted and records hidden by auto-delete at `at` are excluded (see [Notice rule](#notice-rule)). | This build (W2) |
| R4 | Seed validation against the auto-delete cutoff | **Rows already past the cutoff load and are hidden on read**, by `ctx.virtual_now`; they are not rejected. This follows the approval review's suggestion over the wording of the proposal's line 48, which lists them among the rejected rows. The cutoff moves with the clock, and Core re-runs seed validation after every write and event, so a rejection would also make later writes fail. | This build |
| R5 | Let a task load history for its own dates | A smaller seed for a task's own dates. | Dataset build |
| R6 | Mark the data fully synthetic, with coverage by month | The smoke fixtures are declared synthetic in `contribution/dataset.json`. The evaluation dataset and its coverage report will say the same, by month. | This build; dataset build |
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
| `kitewatch.account.get` | read | Owner, time zone, paused history, auto-delete period and cutoff, devices, supervised accounts |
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

**The clock cut.** Records dated after the run clock (`ctx.virtual_now`) do not exist yet for any tool:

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

The smoke fixtures are hand-written literals in `dev/build-fixtures.cjs`, which writes the files below. All people, channels, videos, transcripts and comments are invented. The run clock is Wednesday, November 25, 2026, 09:00 Pacific (`fixtures/clock.json`), so "last weekend" is 21–22 November and "yesterday" is 24 November.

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

## Commands

From this directory:

```bash
npm test                          # business tests (App-only harness that mirrors Core)
npm run example                   # apply examples/scenario.json and print the result
npm run walkthrough               # the example requests and Core contracts over real MCP; prints a JSON evidence report
node dev/build-contracts.cjs      # regenerate tools.json, schemas, policies and the contribution declaration
node dev/build-fixtures.cjs       # regenerate the smoke fixtures, task data, scenario and example events
```

From the checkout root:

```bash
npm run app:verify -- --app apps/kitewatch
```

## Limitations

- No video files, audio, thumbnails or playback; a video is metadata with a duration, chapters and a transcript (`capabilities.resources: false`).
- One Kitewatch account per App instance, with the supervised accounts it manages; a second account is tested in a separate run.
- No uploads, creator tools, likes, live chat, ads, comment editing, or email and push delivery; every record is synthetic.
- Search matches the start of words and transcript search matches whole words, case- and accent-insensitive, with no ranking, stemming or learned recommendation.
- **`video.delete` at an earlier clock does not cascade.** If a seed holds records dated after the event that point at the video, they stay in place. These are owner or child rows, playlist items and comments. When the clock reaches them, they show a deleted video that was watched, saved or commented on after its deletion. A task that deletes a video at an earlier clock should supply a seed without such records.
