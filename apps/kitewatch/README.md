# Kitewatch

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Kitewatch is the viewer's side of a user-generated video platform, seen from one account. Its evaluation catalogue is real (channels from Wikidata and PeerTube, their own videos on Wikimedia Commons and PeerTube); the account's records are synthetic. It covers:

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
- the 2025–2026 [evaluation dataset](#evaluation-dataset) for both accounts, on a real catalogue, with its real share by record kind and month, consistency and realism tests, coverage report, dataset demo and a way to slice it for a task's own dates;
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
| R6 | Mark the data fully synthetic, with coverage by month | **Changed by the 12-09 review** (real data required): the catalogue is now real and the account records synthetic, each record labelled real, mixed or synthetic by comparison with `data/real/`. The coverage report counts them by kind and by month (see [Real share](#real-share)). `contribution/dataset.json` stays the smoke fixtures' declaration, because Core checks its record count against `fixtures/minimal.json`; it also declares the collected sources. | This build |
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

**Records made at one instant.** The lists of comments and replies, feedback, notices, watch history and a child's rows keep records made at one instant in the order they were made: the later one first where the newest come first, the earlier one first in a thread's replies, which read oldest first. Playlists of one name keep the order they were made in. No ID that Kitewatch makes from a request decides any order: where videos tie (the feed, a channel's videos, search) or channels share a name, their catalogue ID decides (`video_id`, from the seed or the event that published the video, or `channel_id`, from the seed).

**W1, channels, videos and transcripts.**
- `kitewatch.channels.get` lists a channel's videos newest first, without deleted ones. `video_count` is their total, and the optional `offset` (added in the revision of 2026-12-14; additive) skips that many of the newest, so pages of `limit` (at most 200) reach the oldest.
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
- A duplicate returns `already_recorded`, an unknown target `not_found`, and a deleted video `video_unavailable`, as for a comment, a playlist item or a watch.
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

  A channel is approved or blocked, never both; the seed check refuses a seed that lists one in both. `kitewatch.supervision.check` reports the first reason that applies, in this order: `blocked_channel`, `above_level`, `not_approved`. `kitewatch.videos.search` with `as_supervised_id` returns only visible videos.
- **Changing the settings.** `kitewatch.supervision.update` takes the full approved and blocked lists. A channel kept in a list keeps its `since`, and a new one is set at the clock. `content_level: "18+"` returns `invalid_level`, and an unknown channel `not_found`. A patch that would leave a channel in both lists returns `channel_conflict`, naming the channel and the list to take it out of first, and changes nothing; sending both lists in one update moves a channel from one to the other. On the Supervision page, "Approve channel" leaves out blocked channels and "Block channel" leaves out approved ones. The settings apply from the next read or event, and earlier rows keep their outcome.
- **The child's viewing.** `watch.record` for the child stores a row evaluated with the settings at the event's `at`:
  - `watched`, with the watch time;
  - or `blocked`, with no watch time and no notice (R2).
- **History.** `kitewatch.supervision.history` lists the child's rows newest first, by `date` (a day in the account's time zone), range and outcome.

**W7, the owner's comments.**
- **Posting.** `kitewatch.comments.post` posts as the owner. With `parent_id`, the comment is a reply in that comment's thread; a reply to a reply joins the same thread.
- **Errors when posting.** Empty or whitespace-only text, or text over 10,000 characters, returns `invalid_text`. A deleted or upcoming video returns `video_unavailable`.
- **Deleting.** Only the owner's own comments can be deleted; another person's comment returns `forbidden`. Deleting a top-level comment hides its replies from thread reads and returns how many it removed (`replies_removed`). Editing is not offered.
- **Reading.** `kitewatch.comments.list` with `video_id` lists the top-level comments newest first, each with `own`, `reply_count` and its replies oldest first (as `.thread` gives them), so the watch page reads nothing per thread. Without `video_id`, it lists the owner's comments on every video.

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
| `kitewatch.videos.search`, `.get` | read | Videos by words, channel, topic, kind, publication range or as a supervised child, each result with its description and chapters; one video with status, chapters and transcript availability |
| `kitewatch.videos.transcript` | read | Timed segments with their chapter; whole-word `query` and a time window |
| `kitewatch.subscriptions.list` | read | Subscriptions with notice levels |
| `kitewatch.notices.list` | read | Notices newest first |
| `kitewatch.history.list` | read | The owner's visible rows newest first, by range, device, channel, video or topic; `total` counts every match |
| `kitewatch.feed.get` | read | The home feed with a reason and its detail for every item |
| `kitewatch.feedback.list` | read | Recorded feedback newest first |
| `kitewatch.playlists.list`, `.get` | read | Playlists, Watch Later first, each with its first video (`cover_video`); one playlist with its ordered items |
| `kitewatch.supervision.get`, `.history`, `.check` | read | A child's settings, rows and per-video visibility |
| `kitewatch.comments.list`, `.thread` | read | Comments on a video or the owner's own, each with its replies; one thread |
| `kitewatch.account.update` | write | Pause or resume history; change the auto-delete period (returns `removed_count`) |
| `kitewatch.history.delete`, `.delete_range` | write | Delete one row; delete the owner's visible rows with `from ≤ watched_at < to` (returns the IDs and count) |
| `kitewatch.subscriptions.create`, `.update`, `.delete` | write | Subscribe, change the level, unsubscribe |
| `kitewatch.feedback.create`, `.delete` | write | `not_interested`, `dont_recommend_channel` |
| `kitewatch.playlists.create`, `.update`, `.delete` | write | Named playlists; `patch.video_ids` replaces the ordered list |
| `kitewatch.supervision.update` | write | Content level, approved-only mode, approved and blocked channels |
| `kitewatch.comments.post`, `.delete` | write | The owner's comments and replies; deletion returns `replies_removed` |

App errors are `not_found`, `video_unavailable`, `no_transcript`, `already_subscribed`, `already_recorded`, `invalid_range`, `invalid_level`, `channel_conflict`, `duplicate_item`, `system_playlist`, `invalid_text` and `forbidden`, plus `invalid_arguments` for a `feedback.create` with the wrong target. Core adds `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`.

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

This is the proposal's example. The school's list names five channels, and one of them is blocked (Fizzwick Lab in the fixture, Kennedy Space Center in the evaluation dataset). A channel is approved or blocked, never both, so approving all five returns `channel_conflict`, naming the blocked one; the agent approves the other four, turns on approved-only mode and asks whether to lift the block. After that, this event stores a `blocked` row with `not_approved`:

```json
{ "event_id": "tali-clips-after-setup", "at": "2026-11-25T16:10:00-08:00", "operation": "watch.record",
  "payload": { "viewer_person_id": "person-tali", "video_id": "vid-starclips-0088", "device_id": "dev-tali-tablet",
               "started_at": "2026-11-25T16:05:00-08:00", "watched_s": 240 } }
```

**`comment.reply`** adds another person's reply. It names the parent in one of two ways:

- by `parent_comment_id`, for seeded comments; or
- by `parent_ref: {video_id, author_person_id}`, which matches that person's one comment on that video that exists and is not deleted at `at`.

The reply joins the parent's thread. A reply to the owner's comment writes one `comment_reply` notice, dated at the reply's `posted_at`. A reply posted after the event's `at`, or before the comment it answers, is `invalid_event`. In the proposal's example, the reply answers a question the agent posted during the run:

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

The smoke fixtures are hand-written literals in `dev/build-fixtures.cjs`, which writes the files below. All people, channels, videos, transcripts and comments are fictional, written for these fixtures. The literals are written to the minute. The builder then adds 1 to 59 seconds to every record time, and moves each upload 1 to 40 minutes earlier than written, so no kind of record sits on whole minutes or on the hour. Premiere start times, settings times, the clock and the example events keep their exact minute. The run clock is Wednesday, November 25, 2026, 09:00 Pacific (`fixtures/clock.json`), so "last weekend" is 21–22 November and "yesterday" is 24 November.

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

`data/evaluation/` holds the evaluation dataset for 2025-01-01 through 2026-12-31 (America/Los_Angeles). It has one seed per account, each with its binding, policies, clock and `dataset.json`, and the run's events:

- **`seed.json`** is Ines Calder's account, with Tali's supervised account.
- **`joss/seed.json`** is Joss Amari's account, for a separate run.
- **`events.json`** holds the run's five events (see [Simulated events](#simulated-events)). Four of them act on Fennel Ridge Skywatch, a pseudonymous channel, and the fifth is Tali's own viewing.

The dataset clock is `2026-11-24T19:00:00-08:00`. Personal records end at that clock. Videos published after it stay in the catalogue and appear as the run clock reaches them.

### A real catalogue, synthetic account records

**The catalogue is real.** `dev/import-real-catalog.cjs` writes it to `data/real/` (`channels.json`, `videos.json`): 26 channels and 1,912 videos. Each record carries its source page, licence, author and read date (2026-12-14). There are two kinds of channel:

- **Organisations, from Wikidata.** 9 organisations: NASA's Jet Propulsion Laboratory, Kennedy, Goddard and Johnson centres; NASA; the European Space Agency; the European Southern Observatory; the Wikimedia Foundation; the Library of Congress.
  - The channel record comes from the organisation's Wikidata item (CC0): its name, description, website and YouTube channel ID. The ID is kept as a fact; nothing is read from YouTube.
  - Its videos are the organisation's own works on Wikimedia Commons. A file is taken only when the file page's Artist field credits the organisation. Each file keeps its own licence: public domain, CC0, CC BY or CC BY-SA.
- **Creator channels, on PeerTube.** 17 channels on nine instances, each checked by hand:
  - the uploader is the author;
  - the content suits a family;
  - the instance's `robots.txt` allows the request (`makertube.net` blocks AI crawlers in its robots.txt and is not used);
  - its terms raise no objection.

  Their videos are taken under CC BY or CC BY-SA, in English or with no language set. A channel that uploads a whole conference at once is capped per month: iGEM's 2026 talks at 45 a month and its presentations at 25.

**One pseudonymous channel carries the run's events.** Fennel Ridge Skywatch (`ch-fennel-ridge`, `@fennelridgeskywatch`) is not a real channel: no organisation or person runs it, and its name matches no real channel.
- **Why:** a deletion, a retitle, a reply or a premiere that never happened must not show as a real organisation's act (the reviewer's request of 2026-12-14). Every event of the run that a channel performs, and the two replies "by the channel" carried over from the fixture, belong to it (see [Simulated events](#simulated-events)).
- **What it plays:** the fixture's Hollow Bench Workshop, Ines's main channel, with her personalized subscription.
- **Its videos:** 16 real NASA videos (12 by the Jet Propulsion Laboratory, 4 by Goddard), plus the run's premiere (JPL). They are public domain and chosen the way the fixture's Hollow Bench videos are played. Each keeps its real title, description, length, date and transcript. `data/real/videos.json` and `credits.json` name the real author and page of each, and `dataset.json` lists them (`pseudonymous_channel`).
- **Labels:** the channel record is synthetic. Its videos are mixed, with `channel_id` named as the synthetic part, and the run's events are synthetic.

**Ines's seed, by channel:**

| Channel | Source | Videos | With transcript | Licences |
| --- | --- | ---: | ---: | --- |
| Jet Propulsion Laboratory | Wikidata Q189325; its own files on Wikimedia Commons | 18 | 14 | Public domain |
| Kennedy Space Center | Wikidata Q48821; its own files on Wikimedia Commons | 184 | 10 | Public domain |
| Goddard Space Flight Center | Wikidata Q52152; its own files on Wikimedia Commons | 237 | 34 | Public domain |
| Lyndon B. Johnson Space Center | Wikidata Q208371; its own files on Wikimedia Commons | 205 | 53 | Public domain |
| National Aeronautics and Space Administration | Wikidata Q23548; its own files on Wikimedia Commons | 273 | 86 | Public domain |
| European Southern Observatory | Wikidata Q151991; its own files on Wikimedia Commons | 17 | 0 | CC BY 4.0 |
| European Space Agency | Wikidata Q42262; its own files on Wikimedia Commons | 23 | 0 | CC BY 4.0, CC BY-SA 3.0 igo |
| Wikimedia Foundation | Wikidata Q180; its own files on Wikimedia Commons | 85 | 11 | CC BY 2.5, CC BY 4.0, CC BY-SA 3.0, CC BY-SA 4.0, CC0 |
| Library of Congress | Wikidata Q131454; its own files on Wikimedia Commons | 5 | 0 | Public domain |
| Luanti Videos | PeerTube, video.gamerstavern.online | 24 | 0 | CC BY 4.0, CC BY-SA 4.0 |
| Luanti Videos | PeerTube, share.tube | 16 | 0 | CC BY-SA 4.0 |
| xolatgames video-shelf 🎬🙂 | PeerTube, fediverse.tv | 36 | 0 | CC BY 4.0, CC BY-SA 4.0 |
| Lunatics Project Reports | PeerTube, tv.filmfreedom.net | 50 | 0 | CC BY-SA 4.0 |
| Lunatics Project: Timelapse Screencasts | PeerTube, tv.filmfreedom.net | 23 | 0 | CC BY-SA 4.0 |
| Lunatics Project: Work in Progress | PeerTube, tv.filmfreedom.net | 35 | 0 | CC BY-SA 4.0 |
| Lunatics Tutorials | PeerTube, tv.filmfreedom.net | 27 | 0 | CC BY-SA 4.0 |
| Doc's Yo-Yo Videos | PeerTube, spectra.video | 30 | 0 | CC BY 4.0, CC BY-SA 4.0 |
| Moos-a-dee | PeerTube, spectra.video | 32 | 0 | CC BY 4.0 |
| GIS OpenCourseWare | PeerTube, videos.qwast-gis.com | 32 | 0 | CC BY 4.0 |
| Mergin Maps | PeerTube, videos.qwast-gis.com | 25 | 0 | CC BY 4.0 |
| QGIS for Hydrological Applications | PeerTube, videos.qwast-gis.com | 14 | 0 | CC BY 4.0 |
| Roots & Calluses | PeerTube, video.katehildenbrand.com | 17 | 0 | CC BY-SA 4.0 |
| Kate Making Waves | PeerTube, video.katehildenbrand.com | 16 | 0 | CC BY-SA 4.0 |
| SotM 2026 - State of the Map 2026 \| Paris | PeerTube, peertube.openstreetmap.fr | 53 | 0 | CC BY 4.0, CC BY-SA 4.0 |
| 2026 Live Stage Talks | PeerTube, video.igem.org | 45 | 0 | CC BY 4.0 |
| 2026 Presentations | PeerTube, video.igem.org | 8 | 0 | CC BY 4.0 |
| Fennel Ridge Skywatch | Pseudonymous (no real organisation or person); real NASA videos shown on it | 16 | 10 | Public domain |

**What the dataset takes from a real record, and what Kitewatch adds.**
- **Kept as the source gives it** (a title cleaned as below; every title this revision rewrote is listed with its source text in the validation report):
  - the title. Commons has no title field, so a Commons video's title is its file name without what the uploader added to make the name unique: the extension, and up to three trailing brackets that are an identifier (the NASA photo ID the file page names, a centre or asset code, a file slug, an encoding such as "2160p 30fps VP9", a layout tag such as "Horizontal"), a leading date, a NASA asset code or a centre and date code ("HQ 2026 0731 ") before the title, and a trailing NASA date code or ESA video ID written without a bracket ("Meet Smile ESA509439") (`displayTitle` in `dev/import-real-catalog.cjs`). Brackets that belong to the title stay ("(Official NASA Trailer)", "(2025)", "(URT-12)"). Where the file name runs past 100 characters (YouTube's limit) and its photo ID is NASA's short title in words, that short title is used ("Orion's Preparations for Artemis II"). Where removing the identifiers leaves two clips of one channel with the same title, the clip's own words from the removed bracket tell them apart ("… (Drone - Mirrors Pushed into Cleanroom)"); clips whose bracket holds only codes keep the same title, as their source gives it. Where removing the identifiers made files with different real words collide, those words come back from the file name or the file page, never a suffix written for Kitewatch: "… (HAATS 1)" and "… (HAATS Overview)", "… (Break-over)" and "… (110 to Final)", "… (flight day 6)" and "… (flight day 4)", "… (Area6 to VAB)" and "… (lift to CellF)", "… (Drone)", and a clip whose own bracket held only a file fragment takes its file page's words ("… (360 camera)": "This clip was created with 360 camera mounted on the transfer tool") (`DISTINCT` in the importer, with each label's source in `source.title_label_from`). A clip's own words drop the file's footage tag, camera and part number ("FOOTAGE …", "FootageRoman …", "GoPro", "GoProTL", "Nikon", "2 - …"), and clips are told apart only among the videos the catalogue keeps, so a copy left out gives no other its label. That leaves 11 groups of two or three videos with one title in the catalogue (9 in each seed), all NASA Image and Video Library files named "Title (NASA asset ID)" whose names differ only in that ID or a file label ("TL", "BROLL", "v3"): NASA published them under that one title, so they keep it, as YouTube allows two videos one title (for example "Artemis II Rollout", KSC-20260117-MH-CSH01 and -JBS01). The titles that were only a file code ("AFS-8-101", "2609 023 AR EN", "Video1027055359", four "WP25<name>" interviews, an "Art002m…" camera view and a "jsc2026m…" file) take the file page's own words instead: the photo ID's words, or the description's first sentence, and `source.title_from` says which. What a file name cannot hold is written back as the source writes it: "U S" is "U.S." ("U S A" "U.S.A."), "2 5 Billion" is "2.5 Billion", "Crew13" is "Crew-13", "pia26551" is JPL's "PIA26551", a date whose slashes became hyphens ("9-16-2025") is written as NASA's titles write dates ("September 16, 2025"), "(Episode -63)" is "(Episode 63)" and "FRR-News-Conference" is "FRR News Conference", and a web address whose dots the file name lost is written as the file page's description writes it ("SpaceFlightNow.com", "images.NASA.gov"); a colon or question mark that the file name wrote as "- " or a final "-" is restored only where the file page's own description gives the title with it ("PH-07 Ground Ops: Harvest", "Landsat 2: A & S", "Landsat 3: A & S", "Planetary Defenders: This Is Not an Exercise", and "Artemis III: Our Next Step Back to the Moon", whose file name dropped its colon), and stays otherwise (118 titles with "- " and 10 with a final "-" in the catalogue). File labels at the end of a title are dropped: an encoding ("… - 1080p (Part 2 of 2)", "… Helicopter 4K 120fps"), the social-media cut ("… SOCIAL"), "~orig", "NoTxt", the lens format "Anamorphic" and a Wiki Minute's frame ("16-9", "4-5"); the Wiki Minutes' cut without a voice-over, the only one the catalogue keeps of them, is said in words ("… – A WIKI MINUTE (no voice-over)" for "… 16-9 – NO VO"), and a live stream's capture stamp ("… 2025-12-13 04-27", whose time has no zone) becomes its day ("…, December 13, 2025"); a file's "broll" or "BRoll" is NASA's "B-roll";
  - the description, with its line breaks (a new line, `<br>`, a paragraph or a list item of the source), shortened at the end of a line or sentence to 420 characters. Descriptions that the Scientific Visualization Studio's uploads joined into one line ("Produced VideoWatch this video …") get their line breaks back where a full stop meets a capital letter, or where one of the studio's own line openings ("Watch this video", "Music Credit:", "Complete transcript", …) follows a letter directly; a capital inside a word (YouTube, SpaceX) is never split. The same loss elsewhere, found by reading every description of the catalogue, is undone too: a closing bracket or a credit's end run into the next line ("(3840x2160, 60fps)Universal Production Music", "Universal Production MusicThis video …", "B-RollNew Space Weather Missions …", "Credit: NASA/Sophia RobertsThe prominent mirror …", "in HalfIn October 2025"), a music list run together ("by the Music YardSunny Morning Instrumental"), a colon with no space after it ("questions:The next mission"), a word run into an upper-case opening or a quoted title ("Solar WindNASA’s", "Space WeatherBROLL PACKAGE", "SetTRT:3:35", "Jonas Pomo\"Ornaments\"", "Rob AndreoliA tall"), a full stop run into an upper-case word or a code ("available.NASA utilizes", "known star.S301"; never inside a web address such as "images.NASA.gov") a Wikimedia user named by their page ("User:Diego_Moya": "Diego Moya"), and a "_" that a file name wrote for the full stop of an abbreviation ("Jan_ 8, 2025": "Jan. 8, 2025"; "U_S_" would be "U.S.", as in titles; `abbrevDots` in the importer, applied after the file-name rule below); names that join cases (GeoTIFF, QuickOSM, SpaceX) are never split. A description that is only a file name is no description, so those videos have none: one word with "_" ("RASSOR_Excavation_Testing_Timelapse"), an uploader's test word ("TestA"), or the file's own name or the title written as a file, with "_" for a space or a dot, NASA's "~orig" or an extension ("U_S_ Spacewalk 97 Animation", "NASA Minute Aug. 21, 2026~orig"), compared without case, spaces and punctuation and without the name's trailing code bracket (`noFileName` in the importer). A description that repeats the title in plain words is the uploader's own text and stays (142 in the catalogue, 108 in Ines's seed), and so does a longer text that names a file: two NASA descriptions open with a file code or quote NASA's metadata note about "~orig.mp4" files (`vid-c188226348`, `vid-c198876500`). In all, 39 descriptions in the catalogue, 28 in each seed, changed in this cleaning of 2026-12-16 and 2026-12-17; A PeerTube description keeps its first paragraph, with its line breaks;
  - the author, as the file page's Artist field gives it, without the music and sound credits that the Scientific Visualization Studio and ESO list there ("“Aglow and Just So – Instrumental” by Jay Price [PRS] …", "Sound Effects: Pixabay"): the author is the visual credit (`visualAuthor`);
  - the length, publication time and channel (a PeerTube time, which PeerTube gives in UTC with milliseconds, is written as the Los Angeles wall time with its offset, to the second, as every other time);
  - the English timed text of Commons files up to 15 minutes;
  - the chapters a PeerTube video lists itself.
- **Assigned by Kitewatch:**
  - each channel's handle and topics. An organisation's description is Wikidata's (CC0); a PeerTube channel shows no description, since its owner's text carries no licence (only the videos do), and nothing is written in its place; the catalogue (`data/real/channels.json`) does not keep that text either, only the channel's facts;
  - each video's topics and content level, by the stated rules in `dev/dataset/roles.cjs` (`topicsFor`, `levelFor`; see [Content levels](#content-levels)). A topic names the video's subject. A video starts from its channel's field: its channel's two topics, except on the channels that publish several fields side by side (NASA's own, Goddard, JPL and ESA: Earth science, astrophysics, aircraft and human spaceflight), whose videos start from space alone and get the channel's second topic (aeronautics, earth-science, astronomy) only from words of their title, like any other topic; Kennedy's launch processing and Johnson's human spaceflight are the subject of nearly every video they publish, so theirs stays, except for a swearing-in, an award, wildlife, an experiment, a field or sea recovery test, a splashdown, a harvest and a staff profile ("Surprisingly STEM", and a flight director's "Go Flight": flight directors are no astronauts). The channel records themselves keep both their topics: a channel's page says what the channel publishes, a video's tags what the video is about. NASA's own channel and JPL join Goddard and ESA in this rule because their second topic (aeronautics, astronomy) was the same kind of default: true of the channel, not of most of its videos. Then up to two more topics (four in all) from whole words of the title and PeerTube tags; each word adds its topic only on a channel of that field: the space words (Mars, Moon, Sun, telescopes, launches, astronauts, astronomy, skywatching, aeronautics) on a space channel that is not fiction, the game-making words on a programming channel, the earth-science words not on an animation or game channel (and the Earth-observing missions, such as Landsat, ICESat-2, GOES, PACE, SWOT, GEDI, NISAR and Sentinel-6, only on a space channel), the ocean words not on an ocean channel (Kate Making Waves' marine biology and conservation are no earth science), the gardening words on a gardening or nature channel, and the animation words only on a channel of animation, games or programming (a NASA "Spacewalk Animation" is a format, not the craft). Each rule also carries word-sense guards, found by reading every match of every rule over the catalogue and both seeds (736 matches in 86 classes, 594 in each seed): a solar array, solar panel or solar park is no Sun, "Sun sets on …" no Sun, "Launching the Future of Flight" and "Launching America" no launch, the X-15 "rocket plane" no launch, "Star Talk" and a "VPP Star Site" no star, Earth as a place a probe flies from, around, above or about ("… one light year from Earth", "Earth Gravity Assist", a "'Halo' Surrounding Earth", Earth's polar cusps: heliophysics) no earth science, "Rocket Fuel Transfer in Space" no launch, nor anything about another world (Europa's ocean, a lunar ice experiment), Europa or a "moon-like object" no Moon, Black Marble (Earth's lights at night) no skywatching, a Landsat satellite called an observatory no telescope, a 3D map of stellar nurseries no maps, and the launch scenes and Moon setting of the animated series Lunatics! no launch or Moon. The scan changed 64 of the 736 matches (56 in Ines's seed) in 16 classes and kept 672 in 70 classes; with the channels' fields, 709 of 1,912 catalogue videos changed topics (558 in each seed), and no content level changed. The Earth-observing missions count only on a space channel ("PACE" in a synthetic biology talk is phage-assisted evolution), and a helicopter or an aircraft filming a launch makes it no aeronautics. So "Launch Webinar QGIS for Hydrological Applications" is no rocket launch, the Luanti mod "Subspacewalker" is no spacewalk, and Moos-a-dee's C++ lessons are programming and technology, not gaming and animation (its game-programming videos add game development);
  - two chapter lists, synthetic, written for example 2 (`dev/dataset/scenario-picks.cjs`, `CHAPTERS`);
  - the channel of the 16 videos shown on Fennel Ridge Skywatch (above).
- **Publication time of a Commons file:** the file's own day (or the date in its NASA asset ID) at the upload's time of day.

**What is left out.**
- **No chapters are written for any other real video.** 118 videos have chapters; 116 are their own, and 2 are synthetic.
- **One record per work.** Renditions of one work (resolutions, aspect ratios) count once. `data/real/videos.json` lists 213 more videos left out, each with its reason:
  - 2 personal videos of their creators, which a family dataset does not use;
  - 16 videos in other languages: Wikimedia Foundation videos, mostly translations of an English Wiki Minute, and a Spanish version of a NASA video (the catalogue is English);
  - 4 copies without voice-over of a voiced Wiki Minute;
  - 10 other cuts, formats and a language version of the WP25 Anthem video;
  - 5 other cuts or formats of one NASA work: four narrated tours of the Roman Space Telescope's first images, and the south-up version of the 2027 moon-phase animation;
  - 19 videos posted twice: by two NASA channels, under another title, file name or ESA asset number, or uploaded again by a creator;
  - 1 second camera view of one Orion engine firing (`vid-c192480397`), whose file name is a code and whose file page gives the first one's description word for word, so no real title tells the two apart;
  - 156 videos whose own picture is a title, logo or cast card, a talk's text slide or black, and which have no clean frame (see [Pictures](#pictures)).

  The copies were found where two videos showed the same frame, or had the same length and matching titles. The last of them (*What Do Astronauts Eat In Space*, posted by NASA and by Johnson the same day) was found on 2026-12-16, when the two came into the seeds with the same poster frame.
- **The surplus trim.** The account records are generated on the whole catalogue. Then, in a month whose real videos exceed 1.5 times the synthetic dated records of either account, the catalogue keeps 1.5 times as many: every video a record names first, then a round-robin over the channels, videos with a transcript first.
  - Because the trim follows the generation, it cannot change the records it is measured on.
  - It leaves out 366 videos, which `data/real/` keeps.
  - The months, as kept of available for the synthetic count: 2025-01 58 of 87 for 29 synthetic; 2025-02 59 of 67 for 39 synthetic; 2025-03 48 of 84 for 30 synthetic; 2025-04 59 of 70 for 39 synthetic; 2025-05 51 of 81 for 34 synthetic; 2025-06 50 of 69 for 33 synthetic; 2025-07 39 of 67 for 26 synthetic; 2025-08 48 of 67 for 32 synthetic; 2025-09 68 of 115 for 35 synthetic; 2025-10 33 of 39 for 22 synthetic; 2025-12 50 of 57 for 33 synthetic; 2026-01 66 of 93 for 44 synthetic; 2026-02 71 of 89 for 47 synthetic; 2026-04 120 of 149 for 80 synthetic; 2026-08 86 of 138 for 57 synthetic.
  - A month whose records name more videos than 1.5 times its synthetic records keeps them all (see the months above 1.5× in the month table).
- **Transcripts dropped for size:** to keep each seed at least 100 KB under the 1,950,000-byte limit, the longest real transcripts are left out first. 218 are kept and 41 left out; the three that example 2 reads are always kept.

**The account records are synthetic.** These are the viewing (Ines's, Tali's and Joss's), subscriptions, feedback, playlists, notices and comments.
- **Re-cast fixture records:** `dev/build-dataset.cjs` re-casts the smoke fixture's hand-placed records onto real channels and videos by role. They keep their times, devices and counts; `dev/dataset/scenario.cjs` holds `ROLE` and the example videos.
- **Generated records:** fixed-seed generators add the rest, at the volume of the approved scope. A "don't recommend" choice follows the owner's last hand-placed (re-cast fixture) row on that channel, so no viewing of a channel the owner turned away comes after it. The viewers' habits include:
  - Ines's trips;
  - a family summer holiday (20–28 June 2026), when Tali does not watch either;
  - quieter weeks for Ines during the US federal government shutdown (1 October to 12 November 2025), when NASA's channels, her main interest, posted nothing (`dev/dataset/viewing.cjs`).
- **Comments:** written per video for this dataset in the voices of the people of `dev/dataset/people.cjs`, who are written for Kitewatch.
  - No comment copies a real one.
  - No comment speaks in a real channel's name. The two replies "by the channel" are Fennel Ridge Skywatch's.
- **Fixtures and task data:** `fixtures/minimal.json` and `examples/task-data/` stay synthetic test data. The business tests and the MCP walkthrough name 54 of their records, and their channels and videos are fictional, written for these fixtures. The evaluation dataset contains neither verbatim.

The builder is deterministic. Before writing anything, it runs the seed schema, seed validation, `tests/consistency.cjs`, `tests/realism.cjs` and the example-request check.

### Content levels

No source gives a content level, so Kitewatch assigns one by a stated rule (`levelFor` in `dev/dataset/roles.cjs`). Tali, the household's child, sees videos up to `9+`.

- **13+, out of Tali's reach:**
  - a title that names sex; drugs, alcohol or tobacco; swearing ("badass" included); a terror attack (9/11); killing, weapons, a shooter game, war, combat, battle or a kamikaze; a crash or an explosion; blood, gore, horror, zombies or ghouls (an explosion in physics, such as a magnetic, solar, stellar, cosmic or supernova explosion, and blood in medical science, such as blood samples, tests, pressure, cells or flow, are not a casualty and do not count);
  - a title that names a death, dying or the dead, a memorial or remembrance of the dead, a tragedy, an accident or its victims, or a disaster;
  - a video centred on an accident or a death although no word of its title says so (`SUBJECT_13`, each with its reason);
  - the Wikimedia Foundation's talks, panels and sessions (or anything of 15 minutes or more).
- **The criterion for accidents, disasters and deaths:** 13+ is for a video centred on deaths, casualties, accidents or an accident's investigation, or on graphic ground footage of a disaster's human toll. A scientific or data visualisation is not: a named storm seen from orbit, a storm track, a flood map, a fire's spread or smoke seen from a satellite keeps its level, as educational content that suits a 9+ child. Neither is science that names an explosion in physics or blood in medicine: *NASA’s TRACERS Studies Magnetic Explosions Above Earth* and *Space Station Astronauts Collect Blood Samples for Science* keep their channel's level. A dead or dying star is astronomy, not a death, and takes the 9+ rule.
- **At least 9+:** a title that names a disease, an illness, cancer, a virus or depression, something creepy, ghostly or monstrous, or a dead or dying star. The lunar lander Blue Ghost is a name, not a ghost.
- **Otherwise:** the channel's default (`all` for most channels; `9+` for Lunatics! tutorials; `13+` for the Library of Congress).

**What the rule found, and what was looked at.** Every video the words raise was looked at: title, description and picture.
- **13+ by the first list:** 22 titles in the catalogue, 19 of them in the evaluation datasets. Examples are *Patreon Says Yo-Yoing Is "Sexual Activity"*, three of the four *Cat a shooter* devlogs, *BADASS Instrument Testing* (an instrument's acronym, but a swear word to a child), the WSTF fire department's 9/11 memorial, *Cigarettes KILL the Planet*, *1000 ways to kill OpenStreetMap*, *Kamikaze GT yo-yo tutorial* and the four shorts by Ghoul Productions (*Hindenburg Disaster*, *Nikephoros II Phokas*, *Ludwig II of Bavaria* and *Loveland Frog*). Several use their word figuratively, as a trick's or a producer's name, but the rule keeps them at 13+ anyway, because a child's filter should not depend on reading the intent.
- **13+ for an accident or a death:** 5 titles in the catalogue, 3 of them in the datasets: NASA's Days of Remembrance (four in the catalogue; in the datasets, NASA's of 2025 and Marshall's of 2026) and *Death's Branding* (a yo-yo trick, named for death).
- **13+ by subject (`SUBJECT_13`):** 4 videos, all in the datasets:
  - *British Airways Flight 5390* (the Wikipedia article it presents is an air accident);
  - *Robert Todd Lincoln* (its captions tell of his father dying and of President Garfield being shot);
  - *1593 Transported Soldier Legend* (its frames show the article, in which the soldier knows of the governor's assassination);
  - *Oddly Specific Wikipedia Articles* (its description shows "List of people who have died while on the toilet").
- **9+:** 8 titles, all in the datasets. Examples are *Dying Star Creates Brand New Planet*, *Astronomers find unique disc of debris around dead star*, *Hubble Spots Giant Vampire Sandwich*, *Creepy Paper* (a yo-yo trick), *Has COVID Affected Climate Change* and three iGEM projects on disease and depression.
- **Every title Tali could see, read again (2026-12-15):** all 1,441 `all` and 41 `9+` titles of the datasets and the run's premiere before this change, grouped by channel, for subjects that are accidents or deaths without a word for it, and the frames of those in doubt. The audit of 2026-12-15 had named *British Airways Flight 5390*, the Ghoul Productions shorts and the Palisades and Eaton fires; the reading added *Robert Todd Lincoln* and *1593 Transported Soldier Legend* (from their frames' captions), and NASA's Days of Remembrance and *Hindenburg Disaster* (9+ before, so visible to Tali). These stand:
  - *Spread of the Palisades and Eaton Fires* (the only video of those fires in the catalogue): its picture and frames at 20%, 40% and 60% are a satellite view of the fires' perimeters on the terrain, a data visualisation, so it keeps `all`;
  - NASA's other visualisations of named storms, floods and tornado tracks (the 2024 Atlantic hurricane season, hurricanes Nicholas, Polo and Erin, Super Typhoon Bavi, the May 2025 tornadoes and flooding, the December 2025 Pacific Northwest flooding, the Mozambique flood maps): views from orbit and maps, with no ground footage of casualties;
  - *Scheele's Green* (a pigment's history; no frame tells of a death), *Woolwich* (a district of London), *Cottingley Fairies* and *Italian Brainrot*;
  - NASA's science of wildfires and drought (a wildfire aeronautics researcher, wildfire-damaged soil, a snow-drought map) and a flood analysis tutorial.
- **Descriptions:** 19 hold one of the 13+ words without the title doing so (18 of them in the datasets). All were read, and each word is a name, science or an everyday use: a blood draw on the space station, a helicopter combat squadron, drug delivery, a tobacco plant, a book title, a supernova explosion, a drop test's crash, a car crash the gardener mentions in passing, the Sun's "relentless attack" of solar wind, a non-alcoholic cordial, dead stars, the Astronauts Memorial Foundation's building, a "dead end", a game's count of dying, a book title, and the deaths a cancer project counts. (Two Kate Making Waves descriptions of the earlier list, jellyfish that can kill a human and a kelp forest "dying" under seaweed, left with their videos on 2026-12-16.) Their levels stand.
- **Descriptions at `all` with the 9+ words:** 12 in the datasets, all read: dead stars, a "dead end", a game's count of dying, and research on cancer, viruses and other diseases. Their levels stand.
- **Spot-checked:** every `all`-level title with a news, disaster or war word (army, emergency, memorial, remembrance, September 11 and the like). The Days of Remembrance are now 13+, as is the 9/11 memorial; "Army National Guard" lander training, a "Swiss Army knife" for maps, emergency-services mapping and a cargo launch on September 11, 2025 stay `all`.
- **Pictures:** the pictures of the evaluation datasets were looked at while screening them for title cards (see [Pictures](#pictures)). One frame of *Ludwig II of Bavaria* shows a pale mask's face, frightening for a child, so the video shows its own cartoon frame instead.

`tests/business.test.cjs` checks the datasets against its own word lists, separate from `levelFor`, and states the same criterion. No title that Tali can see may name sex, drugs, alcohol, tobacco, swearing, a terror attack, killing, weapons, war, blood, horror, an accident, a disaster or a death. No `all`-level title may name disease or a frightening thing. It also checks:
- that the four videos centred on an accident or a death with no word for it are 13+;
- that its lists catch *Hindenburg Disaster*, the other Ghoul Productions shorts, NASA's Day of Remembrance, *BADASS Instrument Testing* and the 9/11 memorial, and that the last two are 13+;
- that the visualisations of the Palisades and Eaton fires, the 2024 hurricane season and the Mozambique flooding, and the TRACERS magnetic explosions and the station's blood samples, stay within Tali's reach, while a mod named *Blood Splatter* does not;
- that a dead or dying star passes.

### Real share

`node dev/coverage-report.cjs` (and `--account joss`) labels every record by comparing it with `data/real/`, so the labels are checked, not declared.
- **Convention (D4-A):** one record per video.
  - A video is *mixed* when it carries synthetic chapters, or Kitewatch's own content level and topics. Every video carries those, so none counts as purely *real*.
  - Channels are mixed in their handle and topics.
  - Chapters and transcripts count inside their video.
  - A video shown on the pseudonymous channel is also mixed in `channel_id`. The pseudonymous channel itself is synthetic, and so are the run's five events (`data/evaluation/events.json`, counted as the kind "run events" in Ines's report).
- **Dated records** are counted on their own date field in America/Los_Angeles.
- **The trim sets the share.** The surplus trim keeps at most 1.5 times the synthetic records' count of real videos in each month (above), so a trimmed month is about 60% real or mixed. Before the trim, the share was 65.0% for Ines and 79.8% for Joss (counting the 366 videos it leaves out); the bytes it frees go to real transcripts (218 kept).

**Ines's seed:**
- **All records:** 1572 of 2615 real or mixed (60.1%): 0 real, 1572 mixed, 1043 synthetic.
- **Coverage:** 624 distinct dates in 24 of 24 months (614 on or before the dataset clock); the longest stretch without a dated record is 20 days (2026-12-12 to 2026-12-31).
- **Dated records in the window:** 1546 of 2583 real or mixed (59.9%). Real or mixed leads in 24 of 24 months and reaches 1.25× the synthetic count in 22.

**Joss's seed:**
- **All records:** 1572 of 2062 real or mixed (76.2%): 0 real, 1572 mixed, 490 synthetic.
- **Coverage:** 595 distinct dates in 24 of 24 months (585 on or before the dataset clock); the longest stretch without a dated record is 20 days (2026-12-12 to 2026-12-31).
- **Dated records in the window:** 1546 of 2033 real or mixed (76.0%). Real or mixed leads in 24 of 24 months and reaches 1.25× the synthetic count in 24.

The stretch without records at the end of December falls after the collection date (2026-12-13) and the dataset clock, so nothing had been published yet.

**Why each synthetic kind is synthetic** is in the last column of the next table. The public kinds are channels, videos (with their chapters and transcripts) and comments. Channels and videos are real or mixed in every month; comments are synthetic because no source licenses comment text. Every other kind is the account's own and private.

**Ines's seed, by record kind:**

| Kind | Date field | Records | Real | Mixed | Synthetic | Real or mixed | Mixed fields | Reason if synthetic |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| channels | – | 27 | 0 | 26 | 1 | 96.3% | handle (26), topics (26), description (17) | The pseudonymous channel Fennel Ridge Skywatch, which no real organisation or person runs: it carries the run's simulated events (a deletion, a retitle, a reply and a premiere), so none is shown as a real organisation's act. The real NASA videos shown on it keep their own fields, and credits.json names their real author and page. |
| videos | `published_at` | 1546 | 0 | 1546 | 0 | 100.0% | content_level (1546), topics (1546), published_at time of day (1063), channel_id (the pseudonymous channel) (16), chapters (2) | – |
| devices | – | 4 | 0 | 0 | 4 | 0.0% | – | The owner's own devices; private. |
| history rows (owner) | `watched_at` | 545 | 0 | 0 | 545 | 0.0% | – | The account owner's own viewing; no platform publishes a person's watch history. |
| supervised settings | – | 1 | 0 | 0 | 1 | 0.0% | – | The parent's settings for the child; private. |
| history rows (supervised) | `watched_at` | 217 | 0 | 0 | 217 | 0.0% | – | The child's own viewing, managed by the parent; private. |
| subscriptions | `subscribed_at` | 16 | 0 | 0 | 16 | 0.0% | – | The owner's own subscriptions; private. |
| notices | `created_at` | 43 | 0 | 0 | 43 | 0.0% | – | Written by Kitewatch to the owner by the W2 rule over the owner's own subscriptions and history. |
| feedback | `created_at` | 6 | 0 | 0 | 6 | 0.0% | – | The owner's own feedback to the feed; private. |
| playlists | `created_at` | 6 | 0 | 0 | 6 | 0.0% | – | The owner's own playlists (names, descriptions and saves); private. |
| comments | `posted_at` | 199 | 0 | 0 | 199 | 0.0% | – | Other viewers' comments: no source licenses comment text (Wikimedia Commons has none; the sampled PeerTube videos had none), so the texts are written for the dataset in the voices of people written for Kitewatch (dev/dataset/people.cjs) and copy nothing; the owner's own comments are private. The two replies in a channel's name (from the smoke fixture) are the pseudonymous channel's, so none speaks in a real channel's name. |
| run events | `at` | 5 | 0 | 0 | 5 | 0.0% | – | The run's events (data/evaluation/events.json): a deletion, a retitle, a reply and a premiere on the pseudonymous channel, and the child's watch, all simulated for the run; none happened on a real channel. |
| **All records** |  | 2615 | 0 | 1572 | 1043 | **60.1%** |  |  |

**Ines's seed, by record kind and month** (real or mixed / records of that kind dated in that month; – is a month with none):

| Month | videos | history rows (owner) | history rows (supervised) | subscriptions | notices | feedback | playlists | comments | run events | All dated |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 58 / 58 | 0 / 20 | – | – | – | 0 / 1 | 0 / 2 | 0 / 6 | – | 58 / 87 (66.7%) |
| 2025-02 | 59 / 59 | 0 / 24 | – | 0 / 3 | – | 0 / 1 | – | 0 / 11 | – | 59 / 98 (60.2%) |
| 2025-03 | 48 / 48 | 0 / 21 | – | 0 / 1 | 0 / 1 | – | – | 0 / 7 | – | 48 / 78 (61.5%) |
| 2025-04 | 59 / 59 | 0 / 29 | – | 0 / 1 | 0 / 3 | – | – | 0 / 6 | – | 59 / 98 (60.2%) |
| 2025-05 | 51 / 51 | 0 / 26 | – | 0 / 1 | – | 0 / 1 | – | 0 / 6 | – | 51 / 85 (60.0%) |
| 2025-06 | 50 / 50 | 0 / 21 | – | 0 / 2 | 0 / 1 | – | – | 0 / 8 | – | 50 / 82 (61.0%) |
| 2025-07 | 39 / 39 | 0 / 13 | – | – | – | – | – | 0 / 7 | – | 39 / 59 (66.1%) |
| 2025-08 | 48 / 48 | 0 / 24 | – | 0 / 1 | – | – | – | 0 / 5 | – | 48 / 78 (61.5%) |
| 2025-09 | 68 / 68 | 0 / 27 | – | – | 0 / 1 | – | 0 / 1 | 0 / 6 | – | 68 / 103 (66.0%) |
| 2025-10 | 33 / 33 | 0 / 12 | – | – | 0 / 1 | – | – | 0 / 5 | – | 33 / 51 (64.7%) |
| 2025-11 | 41 / 41 | 0 / 27 | – | – | – | – | – | 0 / 2 | – | 41 / 70 (58.6%) |
| 2025-12 | 50 / 50 | 0 / 18 | – | – | – | – | – | – | – | 50 / 68 (73.5%) |
| 2026-01 | 66 / 66 | 0 / 27 | – | – | 0 / 1 | – | – | 0 / 16 | – | 66 / 110 (60.0%) |
| 2026-02 | 71 / 71 | 0 / 32 | – | 0 / 1 | 0 / 1 | – | – | 0 / 13 | – | 71 / 118 (60.2%) |
| 2026-03 | 70 / 70 | 0 / 28 | 0 / 28 | – | 0 / 2 | 0 / 1 | 0 / 1 | 0 / 8 | – | 70 / 138 (50.7%) |
| 2026-04 | 120 / 120 | 0 / 37 | 0 / 30 | 0 / 2 | 0 / 1 | – | 0 / 1 | 0 / 9 | – | 120 / 200 (60.0%) |
| 2026-05 | 75 / 75 | 0 / 20 | 0 / 26 | – | 0 / 5 | – | – | 0 / 8 | – | 75 / 134 (56.0%) |
| 2026-06 | 60 / 60 | 0 / 17 | 0 / 10 | 0 / 1 | 0 / 3 | 0 / 1 | – | 0 / 9 | – | 60 / 101 (59.4%) |
| 2026-07 | 137 / 137 | 0 / 28 | 0 / 42 | 0 / 1 | 0 / 5 | – | – | 0 / 24 | – | 137 / 237 (57.8%) |
| 2026-08 | 86 / 86 | 0 / 16 | 0 / 25 | – | 0 / 5 | – | – | 0 / 11 | – | 86 / 143 (60.1%) |
| 2026-09 | 87 / 87 | 0 / 23 | 0 / 19 | – | 0 / 8 | – | – | 0 / 12 | – | 87 / 149 (58.4%) |
| 2026-10 | 68 / 68 | 0 / 22 | 0 / 18 | 0 / 1 | 0 / 3 | – | – | 0 / 10 | – | 68 / 122 (55.7%) |
| 2026-11 | 85 / 85 | 0 / 33 | 0 / 19 | 0 / 1 | 0 / 2 | 0 / 1 | 0 / 1 | 0 / 10 | 0 / 5 | 85 / 157 (54.1%) |
| 2026-12 | 17 / 17 | – | – | – | – | – | – | – | – | 17 / 17 (100.0%) |

**Ines's seed, by month (dated records):**

| Month | Records | Real or mixed | Synthetic | Real or mixed share | Target (1.25×) | Short by | Videos | Owner rows | Child rows | Comments | Other |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 87 | 58 | 29 | 66.7% | 37 | – | 58 | 20 | 0 | 6 | 3 |
| 2025-02 | 98 | 59 | 39 | 60.2% | 49 | – | 59 | 24 | 0 | 11 | 4 |
| 2025-03 | 78 | 48 | 30 | 61.5% | 38 | – | 48 | 21 | 0 | 7 | 2 |
| 2025-04 | 98 | 59 | 39 | 60.2% | 49 | – | 59 | 29 | 0 | 6 | 4 |
| 2025-05 | 85 | 51 | 34 | 60.0% | 43 | – | 51 | 26 | 0 | 6 | 2 |
| 2025-06 | 82 | 50 | 32 | 61.0% | 40 | – | 50 | 21 | 0 | 8 | 3 |
| 2025-07 | 59 | 39 | 20 | 66.1% | 25 | – | 39 | 13 | 0 | 7 | 0 |
| 2025-08 | 78 | 48 | 30 | 61.5% | 38 | – | 48 | 24 | 0 | 5 | 1 |
| 2025-09 | 103 | 68 | 35 | 66.0% | 44 | – | 68 | 27 | 0 | 6 | 2 |
| 2025-10 | 51 | 33 | 18 | 64.7% | 23 | – | 33 | 12 | 0 | 5 | 1 |
| 2025-11 | 70 | 41 | 29 | 58.6% | 37 | – | 41 | 27 | 0 | 2 | 0 |
| 2025-12 | 68 | 50 | 18 | 73.5% | 23 | – | 50 | 18 | 0 | 0 | 0 |
| 2026-01 | 110 | 66 | 44 | 60.0% | 55 | – | 66 | 27 | 0 | 16 | 1 |
| 2026-02 | 118 | 71 | 47 | 60.2% | 59 | – | 71 | 32 | 0 | 13 | 2 |
| 2026-03 | 138 | 70 | 68 | 50.7% | 85 | 15 | 70 | 28 | 28 | 8 | 4 |
| 2026-04 | 200 | 120 | 80 | 60.0% | 100 | – | 120 | 37 | 30 | 9 | 4 |
| 2026-05 | 134 | 75 | 59 | 56.0% | 74 | – | 75 | 20 | 26 | 8 | 5 |
| 2026-06 | 101 | 60 | 41 | 59.4% | 52 | – | 60 | 17 | 10 | 9 | 5 |
| 2026-07 | 237 | 137 | 100 | 57.8% | 125 | – | 137 | 28 | 42 | 24 | 6 |
| 2026-08 | 143 | 86 | 57 | 60.1% | 72 | – | 86 | 16 | 25 | 11 | 5 |
| 2026-09 | 149 | 87 | 62 | 58.4% | 78 | – | 87 | 23 | 19 | 12 | 8 |
| 2026-10 | 122 | 68 | 54 | 55.7% | 68 | – | 68 | 22 | 18 | 10 | 4 |
| 2026-11 | 157 | 85 | 72 | 54.1% | 90 | 5 | 85 | 33 | 19 | 10 | 10 |
| 2026-12 | 17 | 17 | 0 | 100.0% | 1 | – | 17 | 0 | 0 | 0 | 0 |
| **Window** | 2583 | 1546 | 1037 | **59.9%** |  | 20 |  |  |  |  |  |

**Joss's seed, by record kind and month:**

| Month | videos | history rows (owner) | subscriptions | notices | feedback | playlists | comments | All dated |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 58 / 58 | – | – | – | – | – | 0 / 6 | 58 / 64 (90.6%) |
| 2025-02 | 59 / 59 | – | – | – | – | – | 0 / 10 | 59 / 69 (85.5%) |
| 2025-03 | 48 / 48 | – | – | – | – | – | 0 / 7 | 48 / 55 (87.3%) |
| 2025-04 | 59 / 59 | – | – | – | – | – | 0 / 6 | 59 / 65 (90.8%) |
| 2025-05 | 51 / 51 | – | – | – | – | – | 0 / 6 | 51 / 57 (89.5%) |
| 2025-06 | 50 / 50 | 0 / 19 | 0 / 1 | – | – | 0 / 2 | 0 / 8 | 50 / 80 (62.5%) |
| 2025-07 | 39 / 39 | 0 / 17 | 0 / 2 | – | – | – | 0 / 7 | 39 / 65 (60.0%) |
| 2025-08 | 48 / 48 | 0 / 23 | 0 / 1 | 0 / 2 | 0 / 1 | – | 0 / 5 | 48 / 80 (60.0%) |
| 2025-09 | 68 / 68 | 0 / 16 | – | 0 / 2 | – | – | 0 / 6 | 68 / 92 (73.9%) |
| 2025-10 | 33 / 33 | 0 / 15 | – | 0 / 1 | – | – | 0 / 5 | 33 / 54 (61.1%) |
| 2025-11 | 41 / 41 | 0 / 19 | – | – | – | – | 0 / 2 | 41 / 62 (66.1%) |
| 2025-12 | 50 / 50 | 0 / 33 | – | – | – | – | – | 50 / 83 (60.2%) |
| 2026-01 | 66 / 66 | 0 / 17 | – | 0 / 4 | – | – | 0 / 16 | 66 / 103 (64.1%) |
| 2026-02 | 71 / 71 | 0 / 15 | – | – | – | – | 0 / 12 | 71 / 98 (72.4%) |
| 2026-03 | 70 / 70 | 0 / 11 | 0 / 1 | – | – | – | 0 / 8 | 70 / 90 (77.8%) |
| 2026-04 | 120 / 120 | 0 / 18 | – | 0 / 4 | – | – | 0 / 9 | 120 / 151 (79.5%) |
| 2026-05 | 75 / 75 | 0 / 17 | – | – | – | – | 0 / 6 | 75 / 98 (76.5%) |
| 2026-06 | 60 / 60 | 0 / 6 | – | – | – | – | 0 / 9 | 60 / 75 (80.0%) |
| 2026-07 | 137 / 137 | 0 / 11 | – | – | – | – | 0 / 24 | 137 / 172 (79.7%) |
| 2026-08 | 86 / 86 | 0 / 15 | 0 / 1 | – | 0 / 1 | – | 0 / 11 | 86 / 114 (75.4%) |
| 2026-09 | 87 / 87 | 0 / 21 | – | 0 / 3 | – | – | 0 / 12 | 87 / 123 (70.7%) |
| 2026-10 | 68 / 68 | – | – | 0 / 1 | – | – | 0 / 8 | 68 / 77 (88.3%) |
| 2026-11 | 85 / 85 | – | – | – | – | – | 0 / 4 | 85 / 89 (95.5%) |
| 2026-12 | 17 / 17 | – | – | – | – | – | – | 17 / 17 (100.0%) |

**Months short of 1.25× (real or mixed still leads in each):**

- 2026-03: 70 real or mixed against 68 synthetic (target 85, short by 15).
- 2026-11: 85 real or mixed against 72 synthetic (target 90, short by 5).

The short months have no more free videos from the sources taken. Real or mixed records still lead in them, and in every month of both seeds. The fixes of 2026-12-16 left out 111 more PeerTube videos whose own picture is a title card or a text slide (see [Pictures](#pictures)), many of them from State of the Map 2026 and QGIS for Hydrological Applications, so fewer free videos are left for those months; 2026-10 reaches its target exactly (68 against 54).
- **Tried:** the other organisations' Commons uploads in those months, and the largest PeerTube channels for them. They are older recordings by their own date, short weather loops, re-uploads, news or commercial-game streams.
- **Not tried:** the ESA and ESO Commons categories as such, and the rest of PeerTube's Science & Technology listings.

**The `env-real-data` skill (on `main` at `43bb3f3a`): what this package holds, and what its check says.** The skill is an optional evidence tool, not a merge gate.
- **In `evidence/data/`:**
  - the record-kinds table, in the skill's template (`record-kinds.md`), with the reason for each failing line of the check;
  - one manifest per seed (`real-data.json` for Ines, `real-data-joss.json` for Joss), with the local collection statistics;
  - one label per record (`labels.json`): mixed (a real record in which Kitewatch assigned or changed a field, each field named) or synthetic; none is wholly real. Each mixed record has its source, the time it was read and the SHA-256 of the saved answer;
  - the check's full output for each seed (`real-data-report.md` and `real-data-report-joss.md`, each also as `.html`).
- **Elsewhere in the package:**
  - the real share by record kind and by month, for all records and for dated ones (`dev/coverage-report.cjs`, the tables above);
  - every source declared once in `contribution/dataset.json` and each seed's `dataset.json`, with its licence, terms page and the time of its last read;
  - each record's own source page, licence, author and read date (`data/real/`).
- **Not in the package:** the raw answers, which stay on the contributor's computer, and the pictures of the three records the check draws, which are not made yet.
- **The check fails, with the same five lines for both seeds:**
  - **Product count (2 lines):** it wants the product's own number of channels and videos. YouTube publishes none, and it is not the source.
  - **Comments (2 lines):** it wants a collection date and collection statistics. No comment was collected; all are written for Kitewatch.
  - **Example pictures (1 line):** the three above.
- **Links:** 67 of Ines's 1,546 videos keep 72 links (an `http://`, `https://` or `www.` address) in their real descriptions, as the sources publish them. The manifest declares titles and descriptions as public fields, so the check does not list these links.

### Scenario changes against the approved proposal

The approved proposal is about woodworking channels, a nephew's games and pranks, and a child's science channels, all fictional. No freely licensed source has woodworking or prank videos from 2025–26, so the scenarios are re-themed to space and Earth science, maps and gardening, with real channels in the roles. The reviewer accepted the re-theme on 2026-12-14, because the real videos are there and the workflows stay the same. Every change against the approved proposal is listed here; the event IDs are kept.

| Proposal | Evaluation dataset | Why |
| --- | --- | --- |
| Ines's hobby is hand-tool woodworking. Subscriptions: Hollow Bench Workshop (personalized), Shavings Hour (all), Mitre & Moss (personalized), Tool Drawer Weekly (none). | Space and Earth science, maps and gardening. Subscriptions: Fennel Ridge Skywatch (personalized; pseudonymous, see below), European Space Agency (all), Roots & Calluses (personalized), NASA (none), and the Jet Propulsion Laboratory, Goddard, ESO, GIS, State of the Map, Wikimedia and Library of Congress channels. | No free woodworking videos from 2025–26. |
| Hollow Bench Workshop, where the run's events happen. | **Fennel Ridge Skywatch, a pseudonymous channel**, plays it. It shows 16 real public-domain NASA videos (12 JPL, 4 Goddard), each credited to its real author. | A deletion, retitle, reply or premiere that never happened must not show as a real organisation's act (the reviewer, 2026-12-14). |
| Example 1: the nephew's 14 rows on 21–22 November from Grumblecart (6), Yetiframe (5) and Wobblejaw Pranks (3), with a subscription on Sunday. The feed shows watched_channel items for two channels, a new_from_subscription item and a gaming shared_topic item. | The same 14 rows and times: Moos-a-dee's game and programming videos (6), xolatgames' own free games (5) and Lunatics Project: Work in Progress, an animated series (3); the same Sunday subscription. **The feed shows a continue_watching item from the nephew's channels and the subscribed channel's new video (14 November); the check of example 1 looks for these two instead of the shared_topic item.** | No real pranks channel. The nephew's game channels published nothing in the 30 days before the clock, so there is no watched_channel item. The feed's 30 places fill with subscription and watched-channel items before any topic item can appear. Moos-a-dee's three Bad Game Ideas episodes are left out of the catalogue (their title card throughout; see Pictures), so the nephew's six rows take its game-making and C++ programming videos (`ROLE_FILTER`), changed in this revision. |
| Example 1's expected action: Ines tells the feed not to recommend the nephew's three channels. | Unchanged. Ines wants her own recommendations to stop following her nephew's viewing: he watched these three channels on her TV and her account, so the agent sets her own feed not to recommend them, at run time. No seed record holds it. | "Don't recommend channel" is the viewer's own personalisation setting. It is not shown as the channels' act and is not a judgement of them: the page says only "… is out of your feed", and the tools say only that the feed leaves the channel out. |
| Example 2: three videos saved this week; the card scraper is explained under a chapter named for it, only in another's transcript, and mentioned once in a third. They move to "Shop techniques". | Meteors (transcript search for the whole word "meteors"): *What's Up: November 2026* (chapter "Taurid and Leonid meteor showers", first match 0:25) and *Artemis II Saw Impact Flashes on the Far Side of the Moon* (one match, 0:18), both shown on Fennel Ridge Skywatch, and JPL's *What's Up: October 2026* (chapter "The Orionids", match 1:18). Same playlist ID, named "Worth another look" (7 items). | The transcripts are real; the two chapter lists are synthetic, written for this example. |
| Example 3: Starcrumb Science (`@starcrumbscience`) and the reupload Starcrumb Science Clips (`@starcrumbclips`); Fizzwick Lab blocked in March, Gloopwell in June; Mapleward History mostly 13+. | Luanti Videos (`@luanti_videos`) and the same owner's mirror with the same display name on share.tube (`@minetestvideos`). **Kennedy Space Center blocked in March, Johnson Space Center in June.** Wikimedia Foundation: talks and sessions are 13+, and Tali watched a one-minute explainer. Yesterday: five watched, one blocked. | A real same-name pair; no slime or kitchen-experiment source. The blocks are on organisations, never on a creator. Their reason comes from Kitewatch's own duration field: of their videos published from February to November 2026, 17% (Kennedy, live launch coverage) and 31% (Johnson, briefings and interviews) run 20 minutes or longer. |
| Example 3's run-time event: Tali opens a video of the reupload channel on her tablet after the parent turns on approved-only, and the attempt is stored as blocked, not approved. | Unchanged: Tali opens a video of the Luanti mirror on share.tube, a one-person channel, and the row reads "Not an approved channel". | It is the child's own attempt under her parent's setting, not a judgement of the channel: the school's list names channels by handle, and the mirror's handle (`@minetestvideos`) is not on it, while the same owner's main channel (`@luanti_videos`) is. Nothing in the dataset says the mirror is unsuitable. |
| Feedback in the fixture and the generated records: "not interested" and "don't recommend". | Every seed feedback record names an organisation: Ines's not-interested choices on Goddard, Kennedy, ESA and Wikimedia Foundation videos, and her don't-recommend on Johnson Space Center (the June block); Joss's don't-recommend on Kennedy and not-interested on an ESA video. Tali's above-level attempts are on Wikimedia Foundation talks and sessions (13+). No refused attempt falls on a video whose title names a person (`NAMES_PERSON` in `dev/dataset/scenario.cjs`), and every Library of Congress video is such an interview. | A real creator is never cast in a negative role, and no not-interested choice falls on a video whose title names a living person (Joss's Library of Congress rows are all interviews, so his choice is on an ESA flyby simulation). |
| The premiere example: Hollow Bench Workshop's block-plane video, three Hollow Bench rows in the 30 days before it. | JPL's real *What's Up: December 2026* (published 30 November), shown on Fennel Ridge Skywatch and announced there as a premiere on 27 November. Four of Ines's rows on that channel fall in the 30 days before it: the fixture's three, and her watch of the Landsat video under which the channel answered her. The personalized threshold is two, so the premiere writes one notice, as before. | A real video published after the clock, on the pseudonymous channel. |
| About 700 videos; chapters on about 450; transcripts on 70. | 1,546 real videos (1,063 from Commons, 483 from PeerTube; 58 after the clock); chapters on 118 (116 their own); 218 real transcripts. | A real catalogue, trimmed to 1.5 times the synthetic records per month. |
| Two personal videos in the creators' catalogues. | Left out, with the reason in `data/real/videos.json`. | Not used in a family dataset. |
| `fixtures/minimal.json` and `examples/task-data/` (Joss's account for a separate run). | Both stay synthetic test data, labelled in `contribution/dataset.json` and `examples/task-data/dataset.json`. The evaluation dataset re-casts them onto the real catalogue for both accounts. | The business tests and the MCP walkthrough name 54 of their records by ID and title. Re-slicing the task data from the real catalogue would rewrite those tests, more than half a day of work, and the evaluation dataset already gives Joss's account on real data (`data/evaluation/joss/`). |

### Simulated events

The run's five events (`data/evaluation/events.json`, the fixture's event IDs) are simulated. Four are a channel's acts, and all four act on **Fennel Ridge Skywatch**, the pseudonymous channel: no real organisation is shown doing something it did not do.
- `hollowbench-burnishing-deleted`: the channel deletes *NASA's OSIRIS-APEX Mission Will Explore Asteroid Apophis* (a Goddard work it shows), which is in Ines's Watch Later.
- `tooldrawer-tools-retitled`: the channel gives *Artemis II Saw Impact Flashes on the Far Side of the Moon* (a Goddard work it shows) a new title and two chapters.
- `tali-clips-after-setup`: Tali opens a video of the Luanti mirror on her tablet; it is stored as not approved because the school's list names the owner's main channel by handle, not the mirror. This is the child's own viewing under her parent's setting, not a channel's act or a judgement of it.
- `scraper-burnisher-reply`: the channel answers Ines's question under *What's Up: November 2026*: "Thanks for watching! The December supermoon is covered in next month's episode, which premieres on November 30."
- `hollowbench-blockplane-premiere`: the channel announces *What's Up: December 2026* as a premiere.

The two comments carried over from the fixture as replies "by the channel" (`cm-hb-8803` and `cm-sh-4415`) sit under videos the pseudonymous channel shows, so they are its replies too. No comment speaks in a real channel's name. The coverage report labels the five events, the channel and its comments synthetic; `dev/dataset/scenario-picks.cjs` holds every simulated text and the channel (`PSEUDONYMS`).

### Checks on the dataset

- **The example requests hold on the dataset.** At the fixture clock, these all hold, and the builder will not write a dataset that breaks them (`tests/consistency.cjs`, `examples()`):
  - the example-1 feed;
  - the example-2 Watch Later and transcripts;
  - Tali's 24 November;
  - the premiere's four rows on Fennel Ridge Skywatch.
- **Notices** follow the [notice rule](#notice-rule) at each publication up to the dataset clock. `comment_reply` notices follow each reply to Ines's comments.
- **Realism.** `tests/realism.cjs` checks every synthetic record, and the business tests show each rule firing on a deliberately bad copy:
  - viewing hours, habits, gaps and rewatching;
  - comment timing, voices and commenters;
  - batches and system times;
  - a child's viewing against her settings.

  The rules about authored catalogue text (titles, descriptions, cadence, upload times, date words, brand names) judge synthetic catalogue records only. The catalogue's titles, descriptions and publication times are the sources' own.
- **Rows past the auto-delete cutoff** load and stay hidden (R4). At 2026-12-31 20:00, Joss's 18-month cutoff is `2025-06-30T20:00:00-07:00`; his June 2025 rows are hidden but still stored.
- **A smaller seed for a task's own dates** (R5): `node dev/slice-seed.cjs --from 2026-01-01 [--account joss] --out seed.json`.
  - **What it keeps:** the account's current state (settings, devices, subscriptions, feedback, playlists, supervised settings), plus the history, notices and comment threads from that date, and the videos they name.
  - **Loading:** the result loads with the same binding and policies.
- **Record kinds:** `evidence/data/record-kinds.md` lists every record kind: public or private, source, counts, and the reason where synthetic. `evidence/data/labels.json` labels each record.
- **The smoke declaration.** `contribution/dataset.json` describes `fixtures/minimal.json`, the package's default seed, which Core checks the declaration against. It also declares the evaluation dataset's collected sources, with licence, terms page and collection date.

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
  - words search only the videos' own titles and descriptions (titles first); a topic link (a channel's topic chips, a video's #tags) opens `#/search/#<topic>`, the videos and channels Kitewatch tags with that topic (the search's `topic` filter, not a match on words);
  - 20 videos, then Show more, 20 at a time to the last match, with "Showing N of M" and then "All M videos shown". The page reads the matches in pages of 100 with `kitewatch.videos.search`'s `offset`; each result comes with its description and chapters, so the page reads nothing per row. The filter and the count are in the address (`#/search/<words>/<filter>/<count>`).
- **Channel page (W1, W2):**
  - the channel's banner across the top, above its picture and name, as on YouTube (see "Channel banners" below);
  - name, handle, topics (each a link to the videos and channels Kitewatch tags with it) and description;
  - Subscribe, or the notice-level bell menu and Unsubscribe;
  - its Videos, with Latest and Oldest chips (`#/channel/<id>/oldest`), each with its picture, duration, publication time and content level: 100 at first, then Show more adds 100 at a time ("Showing the newest 100 of N videos", `#/channel/<id>/latest/<shown>`) until every video shows, in either order. The page reads them in pages of 200 with `kitewatch.channels.get`'s `offset`.
- **Watch page (W1, W5, W7):**
  - **Where YouTube has the player:** the video's picture, or, after a jump, the current chapter's picture. The control bar has the progress bar in chapter segments, Play, the position and duration ("6:40 / 14:30"), the current chapter and the content level. Kitewatch has no video file, so Play is disabled, with the reason on hover and "No playback" beside it. The progress bar is a slider: a click or the arrow keys, Home and End move the position. The player also shows a premiere's start time, or "No longer available" for a deleted video.
  - **Jumping to a time:** a chapter card, a chapter in the panel or a transcript line moves the position to its start, as on YouTube. Before a premiere starts, or after a video is removed, the chapters show as disabled, with the reason on hover. The current chapter is marked, and the transcript scrolls to the current line. The position is in the address (`#/video/<id>/<seconds>`, like YouTube's `t=`), and so are the "In this video" tab and the transcript search (`#/video/<id>/<seconds>/transcript/<words>`), so a reload or a shared link opens the same way. There is no playback: the position moves only when a control moves it.
  - **Below it:** the title, then the channel row: the channel, Subscribe (or the notice-level menu and Unsubscribe) and Save. Save opens a dialog listing the playlists with check boxes, plus "Create new playlist". A tick saves at once and the dialog stays open, as YouTube's does: the box shows the result, the dialog and the page's message say what was saved ("Saved to Watch later."), and a name typed under "Create new playlist" stays. After a refused tick or Create the dialog says why and reads the playlists again, so its boxes and names show what is saved (a playlist renamed, deleted, made or filled elsewhere included), and what was typed below stays; when they cannot be read again, it says that they may be out of date. Enter in the name creates the playlist, as Create does; with no name the dialog stays open and asks for one. The dialog closes once the playlist is made; a refused Create leaves it open with what was typed. Enter in a field or on a box never presses Close. However the dialog closes, the focus goes back to Save, also when a tick was still being saved.
  - **The description box:** publication time, duration, level and topics as hashtags (each a link to a search for the topic, as YouTube's hashtags link to their page), then the description, as plain text. 42 descriptions were written in Markdown where they come from (PeerTube). The page drops their marks, here and in search results: a link shows as its words with its address after them in brackets, never as a live link, and `**bold**`, `*emphasis*` and a `* ` list mark show without their marks. The records keep the text as written. Below that, the Chapters strip (a card per chapter with its start time and title, and View all) and "Show transcript".
  - **Beside it:** "In this video", with Chapters and Transcript tabs. The Transcript tab has a search box, and its segments sit under chapter headings ("Chapter 2: Taurid and Leonid meteor showers").
  - **Below:** the comments, each with its author's picture (a creator's reply shows the channel's). There is Ines's comment box, top-level comments with their replies and Reply, and Delete on her own comments; the confirmation says how many replies go with it. There is no Edit. The first 50 threads show, then Show more comments.
- **Subscriptions and Notifications (W2):**
  - each subscription with its channel's picture and date, a notice-level menu (All, Personalized, None) and Unsubscribe behind a confirmation;
  - new videos and replies, newest first, each with the channel's picture, its age and the video's picture on the right: the 100 newest, then Show more to the read's 200 (`#/notices/200`), with "Showing the N newest of M";
  - the bell in the top bar opens YouTube's notifications panel over any page: the 20 newest in the same rows, "Showing the 20 newest of N", and See all, which opens the full page. The panel always ends inside the window, on a phone too, and scrolls within itself.
- **History (W3):**
  - rows grouped by day in the account's zone, each with the video's picture, channel, device, watch time and progress, and Remove;
  - 100 rows, then Show more, 100 at a time, past the read's 500-row limit (each further read is bounded by the oldest row shown). The count is in the address (`#/history/<rows>`);
  - above the list: Pause or Resume, the auto-delete period and Delete a range. The range covers whole days in the account zone; Preview counts the rows, then Delete confirms with that count;
  - a shorter auto-delete period deletes rows at once, so the page counts them first (`kitewatch.history.list` up to the new cutoff) and asks, with the number and Cancel. With Cancel, Escape or a count that fails, this choice sends nothing and the menu shows the stored period. If anything changes elsewhere after the count, the change is refused and the page shows the current state. A choice that deletes no row is saved without a question.
- **Playlists (W5):**
  - Watch Later first, then the named playlists;
  - a playlist page with its header card (the picture of its first video still available, blurred, behind it, as on YouTube), its name, privacy, description and count, then the items in order with their pictures (192×108), the date added, Move up, Move down and Remove;
  - Edit details and Delete playlist for named playlists only. Watch Later has no rename, privacy or delete controls.
- **Supervision (W6):**
  - Tali's content level, "Approved channels only", the approved channels and the blocked channels with Unblock. An approval only counts in approved-only mode, so while that is off the approved list says "It counts when Approved channels only is on.", and so do an approval's words;
  - "Can Tali watch it?", which checks a video and gives the reason it is hidden;
  - "Search as Tali": what the search returns for her, in its own order (videos with the words in their title first), ten at a time with Show more to the last match;
  - her rows by day, each blocked attempt with its reason: 100, then Show more, as on History (`#/supervision/0/<rows>`). All her rows can be shown;
  - the check and the search come first in the page: on the right of a wide window, and above the settings and Tali's history when the page has 860 pixels or less;
  - when something changes elsewhere, both keep their answers, dimmed, until the new ones are read, and what is under the pointer (or, without a mouse, the first control in view) stays where it is on the screen, also when an answer gets longer or shorter or its read fails. A button or tick box that did move is not pressed by a click made in the next 0.75 seconds: the page asks to press it again. A menu that moved may still open, which saves nothing.

How the page behaves:

- **Times:** every time is shown in the account's IANA zone (from `kitewatch.account.get`), with its abbreviation, in one format ("Nov 24, 2026, 7:00 PM PST"). The browser's own zone is never used.
- **Ages:** cards, results, comments, notifications, playlists and feedback show ages as YouTube does ("16 hours ago", "4 days ago"), with the full time on hover. Ages are measured from the run's clock (`virtual_now` from `kitewatch.account.get`), never the browser's clock, so a run set at 2025-01-02 reads as of that day. A premiere's start, history rows and the watch page's description keep the full time.
- **IDs:** no Kitewatch ID appears in the text, labels, placeholders, options or inputs. Records are resolved to names through reads.
- **Removed videos:** a video its channel removed stays in the lists that hold it: History, playlists, Feedback, Notifications (and the bell's panel) and the child's rows. Its row says "This video is no longer available: the channel removed it.", and its picture, where the row has one (Feedback has none), is dimmed; its row in the preview of History's Delete a range says the same. A playlist's cover, on its card and on its page, is its first video that was not removed, or the empty cover when none is left: `playlists.list` gives the first video whatever its status, so only for a playlist whose first video was removed does the Playlists page also read `playlists.get`. The page knows from the video's `status` (`deleted`), which each of those reads returns. Its watch page says "No longer available".
- **Pictures:** every video has its own frame or its creator's thumbnail (see [Pictures](#pictures)), and every channel and commenter a picture. They are JPEG files in `gui/public/img/` (see [Pictures](#pictures)), served at `/img/…` from the page's public folder (`"public": "gui/public"` in `contribution/gui.json`), as Lyra serves its pictures. A chapter's frame is its video's picture, cropped by a CSS class. They are shown as `<img>` elements, lazy-loaded, with the record's title or name as `alt`. `index.json` lists them, so a record without one (a video from a task's own seed) shows a plain placeholder and no request fails. The **Picture credits** page (`#/credits`, last in the guide) lists every photograph with its Commons page, author and licence. The tab icon is Kitewatch's kite mark, `gui/public/favicon.svg`, declared as `icon` in `contribution/gui.json` and served by the Host at `/favicon.svg`, so a browser never asks for a missing `/favicon.ico`.
- **Shared state:** as in Lyra, the page re-reads the account's version on window focus and every 3 seconds while idle, or in use with a change not yet known to be saved (never `/api/tools`; it pauses while the tab is hidden). After "Invalid request token", or a 401 from a restarted Host, it stops until the page is reloaded or opens a new link, because every further re-read would be refused too. One failed re-read (after its retries) is kept quiet, because a busy machine usually answers the next one. When two in a row fail, the page keeps what it shows and says once "Couldn't check for changes. Trying again every few seconds." (`#app[data-sync=failed]`), never over an error message the person has not dismissed; only the next good re-read clears it. Nothing on the page claims it is up to date. When anything changed elsewhere (the assistant, an Infra event, the clock), the page re-renders in place, without a click. It waits while a write is out, a dialog, a menu or a panel is open, or a field is being typed in, so it never interrupts the person's own action or clears what they are typing.
- **Messages:** nothing shows while the page is up to date. A message appears only when there is something to say, as a toast at the bottom left, as on YouTube, or under the top bar where it would otherwise lie over the control just used. A confirmation ("Saved.", "Subscribed to …") hides after 4 seconds. An error or a refusal, in plain words, stays until it is dismissed with ✕, replaced by the answer to a newer action, or cleared by Refresh, Show more or another page; nothing the page does by itself replaces it. A page that cannot load (or a start without the access link) also says so in the page, in place of its placeholders, with Retry, so the words stay after the toast is dismissed. The guide is drawn from the page's own data before anything is read, so a page that cannot load, even on a fresh start, still shows the top bar and the guide with its section marked.
- **Loading:** a read outside a page change (the watch page's Save, the History range's Preview, the Supervision check, and search as the child with its Show more) keeps what its part shows, dimmed, with "Loading…" beside it, under the same loading bar, until it answers. A part shows one "Loading…" however many of its reads are out, and when a second Preview, Check or search is made before the first has answered, the first answer is dropped when it comes: the part shows the answer for what its fields hold now. While another page or record loads, grey placeholders stand where its content will be, so the old page never shows under the new address, and the tab says "Loading… - Kitewatch" until the new page is drawn (never the page before, nor a deleted playlist's name). The redirect after a write (Delete playlist, which opens Playlists) shows them too. A change of view inside one page that waits on a read (a sort, Show more, a search tab, the watch page's Transcript tab, a position) dims the page under a red loading bar, as on YouTube, until the read has redrawn it.
- **Addresses:** the page reads its session (its request token) before it reads the address. An address it cannot decode (a broken percent escape such as `#/search/%E0%A4%A`), an empty ID (`#/video/`, `#/channel/`, `#/playlist/`), an ID that cannot be one (`#/video/%20`) and an address that is no page (`#/nonsense`) show Not found, whether opened directly or by a link, and the next click works. An empty search (`#/search/`, a space, a bare `#`) shows an empty search page, never every video.
- **Tab title:** every page sets its own, error pages included: "Not found - Kitewatch", "This page couldn’t load - Kitewatch", "Kitewatch is busy - Kitewatch", "Search - Kitewatch".
- **Reads on a page change:** the tools this run allows (`GET /api/tools`) are read when the page loads, on Refresh and Retry, and after a discovery failed or a tool was refused; never on a page change, and never by the background check. The account is read with every page, because it carries the state version that the page's writes send and that the freshness check compares: keeping it from an earlier page made a write after a change made elsewhere fail as stale in a rehearsal, although the page showed the change. No static list (the tools, the picture credits) is read again on a page change.
- **Menus and panels:** the ⋮ menu's button says whether it is open (`aria-expanded`); Escape closes it and gives the focus back to ⋮, and an item, a click elsewhere or another menu closes it. A panel that opens in place ("+ New playlist", "Edit details", "+ Create new playlist" in the Save dialog) says so on its summary; Escape closes it and gives the focus back to the summary. After Create or Save in a panel, Create in the Save dialog, or Close, the focus returns to the control that opened it (Save, "+ New playlist", "Edit details"), on the page as rendered again. A tick in the Save dialog keeps the focus on its box.
- **Refusals stay in place:** only the read of the item the address names (a video, a channel, a playlist, a supervised child) makes the page Not found, and only while the page is being opened or when the item is gone (deleted elsewhere, so it does not stay on screen). On a page already standing, a read of its own item that Kitewatch refuses (Show more, a sort, a position, Refresh, the background check) leaves the page as drawn, with the address and state version it was drawn with, and says "Kitewatch couldn’t read that, so the page shows what it read before." Any other read on a page that fails (the search itself, a transcript search, the comments, a channel's further pages, a playlist's cover, a child's history or the channel list, the Supervision check and the search as the child) says so where its content would be, in words that name the part ("Kitewatch couldn’t read the comments.", "Kitewatch couldn’t read the transcript.", "Kitewatch couldn’t read Tali’s history."), and the rest of the page stays; trying again works without a reload. "Retry" is offered only where trying again can help (a lost answer, a busy Host, a tool this run did not list); a refusal that would come back the same offers Go to Home.
- **Address values:** a value in the address that no read would take (an order, filter or tab name Kitewatch does not have, a count, offset or position that is no number or out of range, such as 0, -1 or 2^53) is never sent: the page shows the nearest valid value and says "Part of this address isn’t valid, so Kitewatch shows the nearest page it has." in place.
- **Extreme values:** the history range's date pickers take whole days from January 1, 2000 to today in the account zone (`min` and `max`); a day outside them, typed or set any other way, gets "Pick days from January 1, 2000 to today." before any read. The position slider stops at 0:00 and at the video's length. An answer Kitewatch has no words for (Core's `internal_error`, such as "App handler failed", or a Host error page) says "Kitewatch couldn’t answer just now.", never Core's or the Host's own words. Over MCP, every tool that takes a number, date or time answers 0, -1, 2^53 and times at years 1 and 9999 with a refusal or a valid result, never `internal_error` (`tests/business.test.cjs`, `examples/mcp-walkthrough.cjs`).
- **One instant:** the page's sandbox clock does not move, so every ordinary sequence of writes works at one unchanged instant: a playlist created, renamed, filled, emptied, deleted and created again under the same name (and a second one of that name); a video saved to Watch Later, unsaved and saved again; a comment and a reply posted, deleted and posted again; a subscription made, changed, ended and made again; feedback on a video and on a channel recorded, removed and recorded again; the child's blocks, approvals, level and approved-only changed and changed back; history paused, resumed and paused. Each new record gets a new ID, and no write answers `invalid_seed` or an uncoded error; a genuine conflict keeps its code (`already_subscribed`, `already_recorded`, `not_found` for a row already deleted) (`tests/business.test.cjs`, "Same instant"; the browser test's S9 re-creates a playlist on the page). Kitewatch keeps no watch position: the position lives in the page's address.
- **Lengths:** every text field takes at most its tool's cap: search words 200 (the search box, the transcript search, "Can Tali watch it?" and "Search as Tali"), a comment 10,000, a playlist name 150 and its description 5,000. Search words over the cap, typed or in the address, are not sent: Kitewatch says "Search words can be at most 200 characters." and the page stays. A comment over the cap says "A comment needs some text, and at most 10,000 characters.", a playlist name "A playlist name can be at most 150 characters." and a description "A description can be at most 5,000 characters.", with nothing written.
- **Late answers:** a read overtaken by a newer one (a page change, Refresh, the 3-second check), or a quiet re-read overtaken by a write, draws nothing: its late answer never covers the newer page, marks no guide item and says nothing. A read made inside a page does the same once its page is left: the Save dialog whose playlists read answers after another page has opened does not open, and a History preview that fails after History is left says nothing.
- **The 3-second check** ignores an answer older than the page's version, or one overtaken by a write that started after it was asked: the page never goes back, and reads nothing for it.
- **Unsaved input:** what is typed or chosen and not yet saved stays when the page is drawn again (another control's change, Refresh, the 3-second check): a comment or a reply being written, a channel chosen under Approve or Block, the fields of "+ New playlist", "Edit details" and the Save dialog's "+ Create new playlist", the History range's days, the words in "Search transcript", "Can Tali watch it?" and "Search as Tali", and the top bar's search words. Words typed in "Search transcript" belong to the search shown: searching them, or ✕, gives them up for the words in the address. The top bar's search words also stay while the page shows another view of itself (a filter chip or Show more on the results, a channel's sort, a chapter jump or a tab on a watch page, Show more on History); another page sets the box afresh: the results' words on a search page, empty elsewhere. Text typed in a comment, a reply or a playlist's fields also stays when its page is left (it is there again after Back, a link or a reload), and when its panel or the Save dialog is closed (Escape, Close); it goes once it is saved, with Cancel on a reply, or with Discard, a button the panel shows only once something is typed in it. What was typed in a search, or chosen in a menu or for a range, comes back with Back and Forward only. The tab keeps this (`sessionStorage`) for one session of one Host, one account and one loaded state. The session is marked by a digest of its request token, never the token itself, so a reload and the same link opened again find it. A reset empties it, and so does the access link of another Host opened in the same tab, with or without a reload, also when its run has the same name, account and versions (every plain start of `examples/web.cjs` is run `web-demo`): typed text, open forms, chosen days, places, searches and a change whose result is not known all go, and nothing of them is shown or sent. The session before is over at that moment: its requests still out are given up, its dialogs close, and an answer or a refusal of it that comes later says nothing, draws nothing and does not stop the new page's check for changes. A limit of this: a comment, or another change, that had not reached Kitewatch by then is not made, and the page does not say so, since that would show the new account something of the one before. Nothing is kept after the tab is closed. "Edit details" is kept field by field: after a refused Save, or any other redraw, a field whose saved value did not change keeps what was typed, and one whose saved value was changed elsewhere shows the new value with "Changed elsewhere: this is the saved value now." under it, until the person types in it again, saves or closes the panel. A channel chosen under Approve or Block that the menu no longer offers (it was approved or blocked meanwhile) leaves the menu, and a note under the menu names it and says why, until another choice is made. A comment or reply being written when its video is removed, or the comment it answers deleted, is shown in a note that says it was not posted. A menu or tick box that saves as soon as it is changed goes back to the saved value when the change was refused. What a refused save says beside its form (its own message, or a note) is scrolled into view when it is off screen or covered. One message shows at a time: a new one, at the bottom or beside a form, takes the older ones away. A refusal, or what a form says before anything is sent (no name, no days, nothing chosen), stays until a newer message, until the person asks for the page again (Refresh, Show more, another page), or, for a form's own message, until the field it is about is put right; typing in another field leaves it. What the page does by itself (the 3-second check, drawing again, a History preview, a Supervision check or search repeated) says, clears and scrolls nothing: a form's message is put back when the page is drawn again, a repeated read that fails says so only in its own place, and an open transcript stays where it was scrolled. The field being typed in keeps the focus and the caret. The 3-second check waits while a field is being typed in, a day is half typed, or a panel, menu or dialog is open; one already reading when a field takes the focus draws nothing, and the page catches up once the field is left. A menu or a tick box that only got its focus back after its own change does not hold the check.
- **A restarted Host:** it knows neither the page's session nor its access link and answers 401 "Access link required". The page says "Your session has ended. Open Kitewatch again from your link.", in plain words that name no server and no printed link, and its background check stops; it never says it tries again. The new link pasted into the same tab opens a new session, which starts with nothing of what was typed in the one before; the old link keeps the calm view, with no Retry.
- **Route changes** (a link, Back or Forward) close every dialog, menu and panel, so none can write after its page is gone.
- **Forms:** a required field says so in its label ("Name (required)", "First day (required)"), and an empty one gets Kitewatch's own message ("Give the playlist a name.", "Pick both a first and a last day."). A day that is only partly typed is named ("Last day isn’t complete: it needs a month, a day and a year.") and nothing is read or sent. A day half cleared is named too, and when the page is drawn again the field shows its last whole day; it is empty only when the person cleared all of it.
- **Back and Forward** come back to the same scroll place, with the same parts open (a preview, a reply, a check's answer, the transcript's place), and so does a reload. A link opens its page at the top.
- **Focus:** after a change or a redraw the focus stays on the control used; when it is gone, it goes to the one that took its place (the next row's) or to the nearest one before it. A change that opens another page puts it on that page's heading. A link in the guide keeps it on the page it opens; a search, another link, an address, Back, Forward and Retry leave it on no control, never on one used before. The page does not scroll for it.
- **A second press on the same spot** (a double tap) does nothing to a control that was not there at the first press: a question's button, a playlist's box, the next row's Remove. A press anywhere that goes down while a change is being saved, or on a row that has moved by the time it is lifted, does nothing either, so a finger never acts on the row that came under it. Both say so. A dialog opens where none of its controls lies under the spot just pressed, and moves up when it grows, so that all of it stays on screen. Behind that, a press by mouse or finger is held back when the pointer has not moved and the control has appeared, or could first be pressed, within the last 1.5 seconds; the control is outlined and the page says "Nothing was done: this appeared under your pointer just now. Press it again if you mean it." A finger that moves a little during a tap has not left the spot; one that scrolls has. Keys and assistive tools are never held back.
- **Panels opened from elsewhere:** Show transcript, View all and the chapter name in the player bring the "In this video" panel on screen.
- **Lists:** every list that a read limits shows Show more or "Showing N of M" past its page; `tests/browser.cjs` checks each literal `limit` in the controller.
- **Guide:** where the guide opens over the page (on a phone, and on a watch page), Escape closes it and gives the focus back to ☰, and a click outside it closes it, a click on the bell or a card's ⋮ included; ☰ carries `aria-expanded`. The guide marks the section of the page. A playlist is under Playlists, and a channel is under Subscriptions only when the account subscribes to it. Search results and watch pages mark no item, as on YouTube.
- **Writes:**
  - send `expected_version` from the read that rendered the page;
  - resend the same request (its `request_id` and its `expected_version`) once at once after a lost response, as Lyra's bridge does; Kitewatch returns the stored receipt, so nothing is applied twice. When that answer is lost too, the page keeps the request and finds out what became of it: it reads the version, and if that moved, one more exact resend tells whether the change was saved (its own words are said) or never arrived (`stale_version`; the page says so). If nothing has changed, it was not saved, and Try again sends the same request. If Kitewatch still does not answer, the page says that it is not known yet. Every later read of the page (Refresh, another page, the 3-second check) settles it the same way, and a different change is not sent before the first one's result is known and said. The request is written down in the tab (`sessionStorage`) before it is sent and struck out once its result is said: after a reload, also one made while the answer was only slow, the page sends the same request once more before it draws anything, and says what became of it. Words typed in the same form after the loss stay in it, in their open panel, also over a reload or when the page is left: only what was sent goes, the page says that the rest is not saved yet, and its own saved value is never taken for a change made elsewhere. The 3-second check asks about such a change also while a panel, a dialog, a menu or a field is in use: the page then says what became of it, brings only that change's own form up to date, and draws the rest once it is idle; a refused change leaves its panel open. The form of a change found that way stays open too, so words typed only then are kept like those typed before, and so is a field set back to the value it had before the change; the page says once more, when it is opened again, that they are not saved yet. A form for a new playlist that was changed in any field since stays whole, its name too: the page says that the first playlist was made and that Create would make another one, and sends nothing by itself. After a reset, a change pressed on a page that still shows the old data is not saved: the page says that the data was started over, and shows it as it is now. What is written down counts only for the same session of the same Host, account and loaded state (epoch). After a restart of the Host, also one that keeps the run's state, it is therefore not sent again: when the run's name and the account are the same, the page says that it is not known whether the last change was saved, and to check; where the browser keeps no storage, a change is remembered until the page is reloaded. A Host answer that timed out (HTTP 400, "MCP request timed out"), Core's "App is locked; retry later", or the Host's HTTP 403 "Business operation not permitted" for a tool the page discovered through `/api/tools` counts as lost. The Host sends that 403 when its own `tools/list` fails under Core's lock (`runtime/web/server.cjs`), and it has not run the call. A 403 "Invalid request token", or a 403 for a tool the page did not discover, is a refusal and is never asked again; the page says so calmly in its own words, never the Host's: "Your session expired. Reload the page." (in the page with Reload page, which opens a new session) or "This action isn’t available." The page's first read on every load, `GET /api/tools`, is asked again the same way when the Host answers 400 "Tool discovery failed" (or its MCP timeout), which it does when its own `tools/list` fails under Core's lock, and when its connection drops before the Host answers. When every try fails, the page says "Kitewatch is busy … Try again in a moment", and no raw Host text: in the page, with Retry, when nothing was on screen, or as a message over the page it keeps. For a lost or busy answer, a read (and the tool discovery) is asked again four times at most, with exponential backoff plus jitter: after about 0.4, 0.9, 1.8 and 3.5 seconds, each up to a quarter longer at random (6.6 to 8.3 seconds in all). A read that still fails ends in the in-page message with Retry, which says Kitewatch is busy when the Host was busy, and never shows the Host's or Core's own words (Core's lock reaches the page as 400 `{"code":-32001,"message":"App is locked; …"}`); a write is resent with its same request ID;
  - send at most four calls at a time, so that a page with many rows does not queue more on the Host's one MCP connection than it answers in time;
  - on `stale_version`, read the current state again first, and only once the page is drawn from it say so ("… The page now shows the current state: check it, then try again.", or, when the record is gone, "… what it showed has been deleted, so the page now says it isn’t available."); when that read fails, say only that;
  - keep the page busy, with its write controls disabled, until the last read or write that is out has finished: a write does not release the page while a refresh (Refresh, a page change or the 3-second check) is still reading, a refresh does not release it while a write is out, and anything drawn meanwhile keeps its write controls disabled. When a page change overtakes a stale write's own re-read, the refusal is said once the new page is drawn; the page never looks as if the change went through. While a write is out, Refresh waits (disabled, its title saying it is available once the change is saved); a page change still opens, busy, and the write's own result is said over it;
  - while a write is out, say "Saving…" at the bottom left until its own result replaces it, and keep every control that can start a write disabled and dimmed, wherever it sits: page buttons, each card's ⋮ and its items, the Save dialog's boxes and Create, the fields of the comment, reply, playlist, history and Supervision forms, and confirmation buttons. The page's search fields (the transcript search, "Can Tali watch it?" and "Search as Tali") wait too, so nothing typed is lost when the page is drawn again; the search box in the top bar and the guide links stay usable. In the Save dialog a tick disables every box and Create, with "Saving…", from the read of that playlist until the change is sent, so a box never shows ticked unless its change was sent. A write that cannot start because another is still being saved sends nothing and says "Still saving the previous change. Nothing else was sent; try again when it is done.", and a dialog then stays open;
  - when the session ends while a write is out (the write, or the read after it, is answered "Invalid request token" or "Access link required"), keep the page busy with its write controls disabled until the calm page that says so is drawn; a change saved before that is said first;
  - destructive actions confirm, with Cancel. When an earlier try of the same change was confirmed but its answer was lost, a no to the new question (Cancel, Escape, leaving the page or a reload) takes that try back too: it is not sent again, also after a reload. So do Cancel on a reply and Discard on a form whose own save was lost. The earlier try may have arrived all the same, so the page reads what is stored and shows it: if it was saved, also when it arrives only after the Cancel, the page says "The change you confirmed earlier had been saved: …"; while Kitewatch does not answer, it says that this is not known. Another change whose answer was lost is left as it is;
  - every Kitewatch error code is shown in plain words, and any other answer in Kitewatch's own calm words.
- **Read-only runs:** a run whose policy allows reads only hides every write control and shows a short note.
- **Rows at every width:** the rows of search results, playlists, History and Tali's history fit the room they have, with the guide open or closed. In a narrower page the picture gets smaller and the buttons go under the title, so that titles stay readable from 320 to 1440 pixels.
- **Phone:** on a 390-pixel screen, the watch page's player is pinned under the top bar, edge to edge, as YouTube's is, while the description, chapters and comments scroll under it.
- **Top bar:** as on YouTube, ☰, the mark, the search box and the bell. Two things YouTube does not have: ↻ Refresh, which reads the account and the page again at once (the proposal's stale state: "Refresh recovers"), and the account's name with "Supervising Tali" (or "Your account") as text beside its picture, because a run holds one account and there is no sign-in or account menu.
- **Layout:** as on YouTube, the guide (Home, Subscriptions, Notifications, History, Playlists, Feedback and Supervision) is a full-height rail on the left under the top bar. Under its first items, as on YouTube, it lists the channels the account subscribes to, each with its round picture and name linking to its page. They come in the order `subscriptions.list` gives (A–Z): the first 7, then **Show more** for the rest and **Show fewer** to close them. It is read with the account on every read of the page, the 3-second check included. So a subscription made or ended on the page shows at once, and one made or ended over MCP shows at the next check, without a reload. On a phone the list is in the guide drawer, which runs from under the top bar to the bottom of the window and scrolls. Watch pages hide it, so the player and the comments take the width, and the ☰ button opens it over the page. The page fits a 390-pixel phone screen without horizontal scrolling.

`tests/browser.cjs` checks this in Playwright's Chromium, or with `--chrome` in installed Google Chrome. It covers:

- W1–W7 and the three example requests, with five comments and five replies posted at one unchanged clock read in the order they were posted on the page and over MCP, and unsaved input kept while another control saves (a comment and a reply while a comment is deleted; a channel chosen under Approve and words in "Can Tali watch it?" while the level changes; a channel chosen under Approve and under Block through two refused saves in a row, the third then saved, and one the menu no longer offers named in its note; words in "Search transcript" while a comment is posted and deleted); Enter in the Save dialog (on a box nothing changes, with no name it asks for one, with a name it creates the playlist); a description written in Markdown shown as plain text on the watch page and in search results; and words typed in the top bar's search box kept through a filter chip and a chapter jump;
- the example events applied through Infra;
- a stale page (the current state read again, then the conflict shown in a message that stays at the bottom left until it is dismissed; while that read is held, no message shows), a lost response (resent once with the same request ID, then a confirmation that hides by itself; nothing shows while the page is up to date), a page that cannot load (it says so in the page with Retry, after the message is dismissed), a fresh load with every read cut (the top bar and the guide still show, with the section marked, at both sizes), the Host busy under Core's lock (one refused tool discovery, one tool discovery whose connection dropped and four lock 403s in a row, each recovered with no message; a 403/400 mix past the retry budget and a tool discovery that keeps failing, on loading a page and on Refresh, each ending in the calm busy message with none of the Host's or Core's words), the Host's two refusals ("Invalid request token" and a tool the page did not discover: each asked once and said calmly, with none of the Host's words; after the first the background check sends nothing until Reload page, which opens Home again), one failed background check (kept quiet) and checks failing until two in a row have (one warning), not-found links, addresses that are no page (Not found, with no guide item marked) and empty states;
- malformed and empty addresses, tab titles, menus and panels (S6): a malformed address after each of the twelve views (`#/home/%E0%A4%A` as well as `#/video/%E0%A4%A`), loaded directly (Not found, its tab title, and History working on the next click) and by a link from an open page (Not found, never the page before, no error thrown); empty and impossible IDs; an empty search; no tool discovery on six page changes; the ⋮ menu's `aria-expanded`, Escape and focus; a panel's summary, Escape and focus; the focus back on Save after Create in the Save dialog (and, in W5, after Close following a tick in the Save dialog, Create in "+ New playlist" and Save in "Edit details"); required labels;
- refusals in place, input caps and a real Host restart (S7): one character over the cap typed into the search box and the transcript search, address values no read would take (the nearest page with its note), search words and a transcript search over the cap in the address (the page stays, with the message in place, and the next search works), sub-reads refused by Kitewatch (injected: the watch page's comments, transcript and channel, the Supervision history and channel list; each said in place, and Refresh brings them back) and the own read refused (Not found), the comment and playlist-name caps submitted one character over, Back closing an open dialog, and the Host stopped and started again on the same port and state folder (the calm message, no request in the next 10 s, the old link refused calmly, the new link pasted into the same tab opening Home);
- extreme values, standing pages, a redirect and route changes (S8): 0, -1 and 2^53 in every number an address holds (the nearest page with its note, no read sent with the value); the history range pickers' `min` and `max`, and days outside them set by script (Kitewatch's message, no read sent); the position slider at both ends; Core's `internal_error` ("App handler failed", injected) on a part and on the own read, and a Host HTTP 500, each in Kitewatch's own words; the own read of a standing page refused on Show more, Refresh and a position (the page stays as drawn, under its address); the redirect after Delete playlist showing its placeholders and "Loading… - Kitewatch" at once; Back, Forward and a guide link closing the ⋮ menu and the bell;
- records deleted elsewhere, the guide drawer, the loading cue, tab titles and a re-create at one instant (S9): at 1360 and 390 px, a playlist deleted by a second MCP client (the agent) while its page is open turns to Not found within one 3-second re-read with no click, and Back, Forward and its address still work; the same with the re-read held by an open form and Refresh clicked; a save refused as stale on a deleted playlist ends on Not found, its message shown only over the redrawn page (the page's re-read held 1.5 s); on a playlist renamed elsewhere the message comes over the new name, "Edit details" shows that name with its note and keeps the description typed, and with the re-read failing (HTTP 500, injected) only the failure is said and the typed words stay; a video removed by Infra's `video.delete` while its page is open says "No longer available" within one re-read; the guide drawer at 390 px and over a watch page at 1360 closing on Escape (focus back on ☰) and on a click outside; the loading cue of a sort, Show more, the Transcript tab and a search tab, each with its read held 1.5 s; the tab saying "Loading… - Kitewatch" at once on a page change; a playlist created, deleted and created again under the same name at one unchanged clock; at 1360 and 390 px, the Save dialog's read, a History preview, a Supervision check and search as the child with its Show more, each read held 1.5 s, keeping their part dimmed with "Loading…" and the loading bar; at 1360 px two Checks and two searches as the child that overlap (the first held 2.5 s), with one "Loading…" while both are out and then the answer for the words in the field; at 390 px a click on the bell or a card's ⋮ closing the open guide drawer; and at 1360 px a Create refused as stale, with History clicked during its re-read (each read held 1.5 s; Refresh waits, disabled): the page busy with every write control disabled until History is drawn, then the refusal said and nothing created; and at 1360 px a Create held 5 s with Refresh and then History clicked during it: Refresh disabled, the page busy with every write control disabled until the write is done, then "Created …" said over History. Four more steps sample, every 20 ms, every control that can start a write (fields, ⋮ and dialog controls included): at 1360 px a comment posted the moment a Refresh's page is drawn (the reads held 2 s, the write 5 s), the page busy with "Saving…" until "Comment posted."; at 1360 px the 3-second check's answer, read before a Create and delivered 4 s late, ignored when it comes (no redraw and no read of its own); at 1360 and 390 px two Save-dialog ticks 300 ms apart (the first tick's read held 1 s), the second box disabled, dimmed and not ticked, the ticks afterwards (in the dialog still open, and opened again) equal to the playlists that hold the video, and the words naming the first; and at 1360 px a second card's ⋮ chosen 300 ms after Not interested, disabled and dimmed, with the first recorded and said. Two more, at 1360 and 390 px, check that a late answer never covers a newer page: a video whose read is delivered 4 s late, with History opened 300 ms after it, and, after a second MCP client renames a playlist, the 3-second check's quiet re-read of Playlists delivered 4 s late with History opened meanwhile; History's heading, rows, tab title, address and guide item never change. Another, at 1360 and 390 px, clicks Save on a watch page with its playlists read delivered 4 s late and opens History meanwhile: the Save dialog never opens over History and nothing is said; and at 1360 px a History preview that fails 3 s late after Home is opened says nothing over Home. The last ones: at 1360 and 390 px, a tick with a name typed under "+ Create new playlist": the dialog stays open, says what was saved and keeps the name, and unticking in it keeps the name too; and at 1360 and 390 px, a Save in "Edit details" refused twice in a row for a change to another playlist keeps all three fields as typed, one refused after the privacy was changed elsewhere shows the new privacy with its note and keeps the other two, the next Save goes through, and Refresh shows a name changed elsewhere with its note, which closing the panel drops; at 1360 and 390 px, a refused save's message and notes are on screen with nothing over them, with the button at the top and at the bottom of the window, ticks, unticks and menu choices refused on Supervision and in the Save dialog go back and are saved when made again, a reply whose comment was deleted elsewhere stays readable in its note, a refused tick and a refused Create in the Save dialog show the playlists as they are now (one filled, one renamed, one deleted and one made elsewhere) with the typed name, the privacy and the focus kept, a refusal whose playlists cannot be read again does not claim the current state, Escape while a tick is saved gives the focus back to Save, and after a refused save each form's own check and then a saved change show one message, on screen; a refused delete of a range and each form's own message stay while the page draws itself again after changes elsewhere, typing in another field leaves a form's message and putting its own field right clears it, and a repeated check, search or preview that the Host fails takes no refusal away and moves neither the page nor an open transcript; a change whose answers are lost is made once and its result said, also after Refresh and before another change; a reload while an answer is lost or slow, for a comment, a reply and a playlist, makes each once; new words typed after a save whose answers were lost stay in a comment, a reply, "Edit details", "+ New playlist" and the Save dialog, over a reload and over leaving the page, by a link or Back, also when every request failed until then; a lost answer is settled and said while its form, the notices, the search box or a question is in use, with nothing drawn again, and the new words are then saved with one press; a change that never arrived is said to be not saved, and its panel stays open; words typed only after a lost save was found, and an old name typed again before that, stay and are saved with one press; a form for a new playlist, changed only in its privacy or description after a lost Create, stays whole; words typed and not sent stay when the page is left and opened again before the next one is drawn; after a reset, with an earlier change that never arrived, a list's order, a removal, a comment and a new playlist pressed on the old page are not sent; nothing kept is used after a reset, when the access link of another run or another account is opened in the same tab, or on a new Host whose run has the same name and account, and no message or refusal of the session before reaches the new one; a second press on the same spot saves, confirms and removes nothing, also by a finger that moves a little, and a finger put on another row during a save and lifted after it changes and asks nothing; the panel opened comes on screen; Back and Forward return to the same place on nine kinds of page; a day typed during a background read is not interrupted; words typed, or a choice made, in every form, the Save dialog and the search boxes while that read is out stay, with the cursor and the open panel, and the page catches up afterwards; a half-typed or half-cleared day is named and never becomes an empty field; typed text outlives its page, a reload, Escape and Close; the focus stays on or beside the control used, and after a search, an address, a card or Back it is on no control used before, so one more Enter opens nothing; and a message does not cover it;
- videos removed by their channel (S10, a separate run): Infra removes four videos, and Watch Later, History, Notifications and the bell's panel, Feedback and Tali's rows, and the preview of Delete a range, each mark exactly the rows whose video the tool returns as deleted, with "This video is no longer available: the channel removed it."; a playlist whose first video was removed has the next one still available as its cover, on its page and its card, and the empty cover once all its videos are removed; a comment being written when its video is removed stays readable in its note;
- a read-only run, Joss's run and a phone pass;
- rows at 38 widths from 320 to 1440 px on both accounts (R1); the auto-delete question with its number, Cancel, Escape, a reload, a count that fails, changes made elsewhere and lost answers, and for every question a no after a confirmed change that was lost and what the page says when that change arrives after the Cancel (R2); the boxes above Tali's history, a change elsewhere with their reads slow or failing, which moves neither a row nor Unblock, both boxes dimmed until they are read again, and a press on "Approved channels only" just after it moved (R3). Each of the three also runs alone with `--only`;
- the page footer's Picture credits link, visible and opening the credits at 390, 800 and 1360 px, and a tab title that follows the page;
- on every page, at 1360×900 and 390×844, the lowest ⋮ menu on the first screen and the bell's panel, once its rows have loaded, open entirely inside the window, and See all is inside it once the panel's list is scrolled to its end.

Every step is confirmed through a separate Agent MCP client, and every page state is scanned for UTC times, Kitewatch IDs, words of code ("null", "undefined", "NaN") where a value belongs, and Core's or the Host's own words ("App handler failed", "internal_error", "MCP request …" and the Host's refusals). The scan skips the two real texts that carry a clock time of their own, a Moos-a-dee stream title ("… 12/7/2025, 3:54:32 PM") and one NASA description: those times are the source's words, not times Kitewatch shows. W6 turns "Approved channels only" off before searching as Tali, because E3 turned it on and with it on she can see none of the yo-yo channel. In a fresh run it also checks the GUI standard's part 4 (`docs/gui-standard.md` on `main` at `4d815e7`):

- **Core interactions:** for each workflow, one action, its visible result, a reload that shows it persisted, and the MCP read-back (sequences C1–C7).
- **Routes:** 19 routes, each by a direct visit and a reload, then Back and Forward through all of them, return the same page and state. All of Tali's rows and Ines's rows past the 500-row read limit show, each once, as many as the MCP total (P1).
- **Dates:** every age on Home equals the one computed from the run clock, with the full time on hover; seven pages read the same with the browser in `Asia/Kolkata` and in `America/New_York` (P3).
- **Shared state:** a change made over MCP appears on the open page without a click, within the 3-second re-read and at once on window focus (P4).
- **Controls:** on 11 routes, each kind of visible control is used once and must react; disabled controls must give a reason (P2).
- **Console and requests:** no unhandled script error and no unexpected failed request on any route. A picture whose load the browser cancelled (`net::ERR_ABORTED` on an image) is counted in its own bucket, with what happened while its load was out: a navigation of its page, else a redraw of the page, else neither (`report.json`, `picture_cancelled`). It fails nothing by itself: instead, every picture on screen at each step's end must have loaded, complete with a natural width (`pictures_on_screen`). Any other aborted request (a read or the favicon the page drops when its address changes) counts as expected only within 2 s of a navigation of its page (a goto, a reload, or an address change made by the test or by the page answering it), before or after it, as a reload cancels the old page's requests just before its navigation is reported; outside such a window it fails the run (`aborted`). Each failure the test provokes on purpose is verified and recorded in `report.json` (`expected_failures`), with the message the page showed and the recovery. Every failed request is recorded with its body; a 400 counts as expected only when its body is Core's lock or the Host's timeout and the page asked the same call again with success, and each such case is listed with its count (`retried_400s`). The test's own MCP calls retry Core's lock answer with a short backoff, five times at most. These are: a reversed range, a stale write, a lost response, a page load whose reads are cut off, three dead links, addresses that are no page (`#/nonsense`, `#/constructor`), a supervision link in Joss's run, and a write refused by a read-only policy.
- **Lists:** no literal `limit` without Show more or "showing N of M".

```sh
node apps/kitewatch/tests/browser.cjs [--out DIR] [--port FIRST] [--chrome] [--only r1|r2|r3]   # needs Playwright; writes into apps/kitewatch/evidence/ by default
```

The pictures need the Web Host on `main` (since `a53babc`), which serves an App's `root` and `public` folders; an older Host serves only the page and the controller, and there the page shows placeholders.

### Pictures

`gui/public/img/` holds Kitewatch's pictures. Each video shows its own frame, under the video's own licence and author. Nothing is taken from YouTube. `dev/collect-pictures.cjs` collects them for the evaluation seeds and the premiere.

- **What is in the folder:** 1,628 JPEG files, and 29,592,078 bytes with `index.json` and `credits.json` (the limit is 33 MB):
  - 1,547 video pictures (`v/`, 480×270);
  - 27 channel pictures (`c/`, 192×192);
  - 54 commenter pictures (`p/`).

  A chapter has no file: the page shows its video's picture, cropped by a CSS class.
- **Video pictures:** each is the video's own, under the video's own licence and author.
  - **A Commons file:** its poster frame, as Commons renders it (862), or a later frame where the poster failed the frame rule below (43: at one third, two thirds, one half, one sixth or five sixths, tried in that order).
  - **A PeerTube video:** the creator's own thumbnail (186).
  - **Where that picture is mostly text,** the video shows one of its own frames instead (456: 159 Commons files, 297 PeerTube videos). See the screen below.
  - **Changed, so never NC or ND:** every picture is resized and cropped to 16:9, so only sources that allow changes are used: public domain, CC0, CC BY and CC BY-SA. No video in the catalogue is under a non-commercial (NC) or no-derivatives (ND) licence.
  - **On the pseudonymous channel:** the 16 videos Fennel Ridge Skywatch shows keep their own pictures, credited to their real author (JPL or Goddard) and page; `credits.json` adds that the video is shown on the pseudonymous channel.
- **The title-card screen** (`dev/screen-frames.py`, which writes `dev/dataset/frame-picks.json`). Title, logo and warning cards are not pictures of a video's content, so every video's picture is screened for them:
  - **Measured:** the text the system's text recognition finds in the picture the page would show. A picture is text-heavy when that text covers 6% of it or more, or when 8 or more characters stand in lines at least 6% of its height (a title, a logo's name, a warning).
  - **Rule:** a text-heavy video shows whichever of its frames at 20%, 40% and 60% has the least text and passes the frame rule. `dev/grab-frames.cjs` reads those frames: Commons renders them; for PeerTube, ffmpeg asked the instance for the few byte ranges of one frame, at one request a second, after its `robots.txt`. No ffmpeg was used on 2026-12-16: the frames read that day are Commons' own (eight videos the trim brought in), and a PeerTube video with no frame in the picture cache has only its own thumbnail. `credits.json` dates each video picture by the day its source was read: 2026-12-14 for the collection, 2026-12-15 for 8 pictures first read that day, and 2026-12-16 for 38 (the own pictures of videos the trim brought in after the fixes of that day, and the eight Commons frames).
  - **Looked at:** every picture the rule touched, and every other picture once, by eye. 38 verdicts on single videos differ from the rule, each with its reason in `screen-frames.py`; 8 of them are of 2026-12-16 (below). Three follow the audit of 2026-12-15 (a launcher's Artemis logo, a drawn building with the NASA logo, a company's wordmark over a lander). Five are for videos the trim brought in after it: a text-only slide passed over for the lecture's UML diagram, a booster's America 250 emblem passed over for Orion atop the rocket, and two screencasts and a talk's slide on stage kept. For example, a blank or near-black frame gives way to the next, and a frightening frame (a pale mask's face) gives way to the video's own cartoon frame. Cards the text measure missed were found this way, such as a "2022" year card, a "LIMA" title card and a logo over a photograph of waves.
  - **Kept:** 70 text-heavy pictures stay (32 because no frame has less text, 38 after a look; `frame-picks.json`, `kept_own`), because they show the video's content: a talk's slide on stage with its speakers, a lecture's slide, a screencast of the software, or a frame with a subtitle. iGEM's video files are on `static.igem.org`, which refuses every request (its `robots.txt` too), so no full-size iGEM frame can be read. The instance's storyboard is readable, but its frames are 192×108, too small for the page's 480×270 pictures, so it is not used. iGEM talks and four presentations keep their own frames: slides on stage, or slides of the work.
  - **Left out:** 156 videos whose own picture is a card, a text slide or black, and which have no clean frame:
    - 17 iGEM presentations that open on their project's title or logo (no full-size frame of them can be read, as above);
    - three Bad Game Ideas episodes (the series title card throughout);
    - three Lunatics! audio pieces over a logo (the project's or the album's), its voice-cast cards, and its main title sequence (every frame tried is a character card that names the character or its performer);
    - two NASA audio pieces over one title card, one Wikimedia short shown as one captioned still, one Wikimedia session (*Celebrate Women 2026*) whose own picture is a slide of named portraits with a logo and whose frames at 20%, 40% and 60% are text-only slides, and one GIS OpenCourseWare tutorial whose own picture is a designed title card (its title over the creator and the QGIS logo) and whose frames are black;
    - 13 Kate Making Waves videos whose own thumbnail is a designed title card ("WORMS WORMS WORMS", "CORALS ARE DYING" and the like) and of which no clean frame was taken for this build. The content levels of 2026-12-15 changed the surplus trim, which brought them in from February and March 2025; each was screened and looked at, left out, and replaced by the trim's next video, screened the same way, in seven rounds until none failed. Among the videos that came in instead are *What Is An ECOSYSTEM?* and *Will EVOLUTION Save Us?* (frames read earlier), *More than Hard Shells: MARINE CRABS* (the creator's own photograph of a crab) and a NASA astronauts' call with students. The last fixes (leaving out *Celebrate Women 2026*, two science titles back at their channel's level, and the feedback rule in [Evaluation dataset](#evaluation-dataset)) changed the trim again, which brought in 24 more videos, each screened and looked at the same way; none was left out. A look keeps a text-heavy picture only when it shows the video's content; a designed title card is never kept. `data/real/videos.json` lists each with its reason, and the dataset is built without them.
    - **113 more on 2026-12-16.** The title, topic and picture fixes of that day changed the trim, and each video it then brought in with a card for its own picture brought in the next of the same channel. So every PeerTube video outside the seeds had its own picture measured the same way (read into the picture cache as `collect-pictures.cjs` reads it), and every text-heavy one was looked at, with every video the trim brought in:
      - 72 designed title cards with no frame taken: 41 *QGIS for Hydrological Applications* chapter cards (the book's cover beside the chapter's title), 16 Kate Making Waves title cards, 12 Moos-a-dee lesson cards, 2 *Luanti Mod Review* title cards and a Lunatics! timelapse title;
      - 39 State of the Map 2026 talks whose own thumbnail is a text slide beside the speaker, with no frame taken;
      - 2 whose every picture is black: a post-production overlay layer of *Perpetual Ocean 2* (the equator line on black, every frame tried) and a Lunatics! animation test of 2013 whose thumbnail is black (mean brightness under 4 of 255);
      - kept by the same look: seven State of the Map 2026 talks whose thumbnail shows the speaker, the room or a map application, and a QGIS screencast.
- **The frame rule:** a frame is skipped when it is any of these:
  - nearly black: mean brightness under 12 of 255;
  - nearly flat: pixel standard deviation under 6;
  - a plain card: 95% or more of its pixels in one colour, such as a title, a speaker's name or a logo on a plain background.

  When no picture tried passes, the video shows the first that is dark but not black (mean brightness 3 or more, pixel standard deviation 5 or more), as YouTube shows a dark thumbnail. 8 videos of the datasets show such a picture, each looked at, none a title card, logo or text slide: four Commons visualisations (the Sun in Solar Orbiter's three years of flares, with ESA's mark in a corner; the Earth's forest biomass; the CEOS satellite fleet around the Earth, with the CEOS mark in a corner and the agencies' names in small print; the TDRS network's orbits around the Earth), three *Cat a shooter* devlogs (the game on a dark field) and a Lunatics! cloud test. Two of them carry a mark: the Solar Orbiter frame is the Sun as a disc in the middle of a black field, with ESA's mark top left and a "STIX flares" label and the date in small print along the bottom; the CEOS frame is the Earth ringed by the fleet's orbits, with the CEOS mark top left and the member agencies' names in small print along the bottom. Every cached frame of either video looks the same, so each keeps its own frame, with its subject in the middle. A video whose every picture is black is left out (two, above). No video has a plain tile: `credits.json`'s `no_picture` is empty, and `check-pictures.cjs` fails if it is not.
- **Channel pictures:** each shows no face, logo or readable text, and no game or animation graphics. All 27 were looked at full size and as the 192×192 crop.
  - **6 organisations:** the photograph their Wikidata item names (P18), on Commons: NASA's headquarters, the Goddard, Johnson and JPL campuses, ESO's headquarters and the Library of Congress, each from above or the street.
  - **20 channels show a named free photograph from Commons that fits the channel** (`dev/dataset/roles.cjs`, `picture`). The credit of each says what the photograph replaces. Examples are a wooden yo-yo, a breaking wave, bacterial colonies in a Petri dish, wooden blocks and a granite crag for the two Luanti channels, the Moon and a Soyuz pad for Lunatics!, a microprocessor die for Moos-a-dee, and an arcade joystick for xolatgames. These replace:
    - the 17 PeerTube channels' own frames, which show the creators' faces, titles, code, screenshots, or game and animation graphics;
    - the Wikimedia Foundation's frame (Wikidata names no photograph);
    - the P18 photographs of the European Space Agency (its logo on the building) and Kennedy Space Center (NASA's insignia on the Vehicle Assembly Building). Kennedy's picture is now a Falcon 9 launching at night from Space Launch Complex 40 at Cape Canaveral Space Force Station (U.S. Space Force photo, 2023), as its Commons description says.
  - **Fennel Ridge Skywatch (pseudonymous):** a free Commons photograph found by a phrase, *A VLT Auxiliary Telescope watches the Milky Way* (Dave Jones/ESO, CC BY 4.0), with no person in it.
- **Channel banners:** each channel page shows a banner where YouTube's sits, above the channel's picture and name: a wide strip (6.2:1) of one of the channel's own video pictures, cropped by the page, so no new picture file is made.
  - `dev/pick-banners.cjs` chooses it once per channel and writes `gui/public/img/banners.json`, so it is the same in every run and at every clock. It takes the channel's videos in the evaluation seed oldest first. The first qualifies whose picture is a frame of the video (not a creator's thumbnail) that passes the frame rule of `frame-picks.json`, unless it was looked at and skipped.
  - 117 pictures were looked at and skipped, each with its reason in the script: faces cut by the wide crop, a name caption, slides of code or text, app screens, a logo, or half-black frames. A channel with no such frame takes its first creator's thumbnail that passes: 3 conference and garden channels, and Lunatics Project's tutorials, whose 26 frames were all skipped (3D program and editor screens, diagrams, code, or a face or head cut by the strip). Its banner is the middle of a 3D program's view of a wireframe model, with no panel, text or face in the strip.
  - The strip is the middle of the frame. Five banners state another place, so that no face or head is cut, of a person or of a drawn character: Doc's Yo-Yo Videos (both speakers' faces), Johnson Space Center (the astronaut's head) and 2026 Presentations (the character's face) sit higher or lower; Lunatics Project's reports show the painting on the wall above the presenter, and the Library of Congress the manuscripts on the table below the speaker. Each was looked at as the strip at 1360 and 390 px.
  - All 27 were looked at as the 6.2:1 strip. The **Picture credits** page lists each channel's banner and the picture it is a crop of, named as that picture's own credit names it under Video pictures: its source title and page, its kind (such as the frame's time), author and licence. The file is in the row's `data-file`, as no page shows a Kitewatch ID.
- **Commenter pictures:** the commenters are people written for Kitewatch, so each picture is a Commons photograph of an object, an animal or a place, found by a phrase, never a face.
- **People in frames:** the frames of NASA, ESA and conference videos, and the creators' own thumbnails, show the people those videos show: astronauts, staff, speakers and the creators themselves. They appear as their own published videos show them.
- **Credits:** `credits.json` gives each file's source title and page, author, licence, licence URL, collection date, source site and kind (for example "frame of the video at 123 s").
  - The **Picture credits** page lists them. A link to it is in every page's footer, at every width.
  - `LICENSE` says the pictures keep their own licences, while the App's code is MIT.
- **Check:** `node dev/check-pictures.cjs` confirms these:
  - every video of the evaluation seeds has its own picture (`no_picture` must be empty);
  - every video picture is credited to that video's own page, author and licence, and follows `frame-picks.json` (the picked frame where there is one), and no video it leaves out is in a dataset;
  - every named channel picture is its Commons photograph, credited with what it replaces;
  - every channel and commenter has a picture;
  - every channel has a banner, a credited picture of one of its own videos, placed in steps of 5;
  - every licence is allowed (CC0, public domain, CC BY, CC BY-SA);
  - no two files are the same picture;
  - each file is under 400 KB and the folder at most 33 MB.
- **Raw downloads:** they go to a cache outside the repository (`PICTURE_CACHE`) and are never committed.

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
KITEWATCH_RAW=<dir> KITEWATCH_CONTACT=https://github.com/byshail node dev/import-real-catalog.cjs   # read the real catalogue into data/real/ (network; add --offline to rebuild from the local cache)
node dev/build-dataset.cjs        # regenerate data/evaluation/ from data/real/ (run after build-fixtures)
KITEWATCH_RAW=<dir> PICTURE_CACHE=<dir> KITEWATCH_CONTACT=https://github.com/byshail FFMPEG=<ffmpeg> node dev/grab-frames.cjs   # cache the frames at 20/40/60% of the videos (network; Commons and PeerTube)
PICTURE_CACHE=<dir> python3 dev/screen-frames.py   # measure the text on each picture and write dev/dataset/frame-picks.json (macOS; pip install ocrmac pillow; it keeps its measures in <dir>/frames/text-measures.json, and a first run without them reads about 3,200 pictures, which takes 20 minutes or more)
PICTURE_CACHE=<dir> KITEWATCH_CONTACT=https://github.com/byshail node dev/collect-pictures.cjs   # collect gui/public/img/ (network and macOS sips; --offline from the cache)
node dev/pick-banners.cjs         # choose each channel's banner and write gui/public/img/banners.json (no network)
node dev/check-pictures.cjs       # check the pictures and their credits
node dev/slice-seed.cjs --from 2026-01-01 --out seed.json   # a smaller seed for a task's own dates
```

The importer, the frame grab, the title-card screen and the collector read raw answers and pictures from caches outside the repository (`KITEWATCH_RAW`, `PICTURE_CACHE`), which are never committed. With `--offline`, the importer and the collector rebuild the committed files byte for byte on the contributor's machine, where those caches are. Without the caches, a rerun needs the network. `build-contracts`, `build-fixtures` and `build-dataset` need no cache.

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
| `data/real/` | The real catalogue as collected: 26 channels and 1,912 videos, each with its source page, author, licence and read date, and the videos left out with their reasons |
| `data/evaluation/` | The evaluation dataset for Ines's account and, under `joss/`, for Joss's account, and the run's events (`events.json`) |
| `evidence/` | The review evidence, not part of the media bundle: `README.md` (the evidence index and how each report was run), the browser test's `report.json` and step screenshots, the load check (`load-check.cjs`, `load-check.json`), the layout comparison (`layout/`), the earlier checks (`chrome-sweep`, `extra-states`, `dialog-references`) and the reference pictures; `data/` holds the record kinds (public or private, source, counts and real share), one label per record, a manifest per seed and the output of the real-data check. The machine reports there name the code hash (`tests/code-hash.cjs`: the package without `evidence/`), never the package hash |
| `dev/` | Generators for the contracts and the fixtures; the real-catalogue importer (`import-real-catalog.cjs`); the dataset builder, with its scenario, roles, comments, people and viewing model in `dev/dataset/`; the picture collector and checker; the coverage report and the slicer |
| `tests/` | Business tests and their cases, the App-only harness, the schema validator, the dataset's consistency and realism checks, and the browser acceptance test (`browser.cjs`) |
| `contribution/` | Contribution declaration, the web page declaration (`gui.json`), dataset provenance and the asset catalog (no Agent assets; its `kitewatch.pictures` extension names the picture folder) |

## Limitations

- No video files, audio or playback; a video is metadata with a duration, chapters and a transcript (`capabilities.resources: false`). The web page shows each video's own frame or thumbnail (see [Pictures](#pictures)).
- The web page is a local, single-account page for the loopback Web Host. It has no sign-in, player, uploads, likes or reviewer console, and its range delete works in whole days.
- One Kitewatch account per App instance, with the supervised accounts it manages; a second account is tested in a separate run.
- No uploads, creator tools, likes, live chat, ads, comment editing, or email and push delivery.
- The evaluation catalogue is real, but the account's records (viewing, subscriptions, playlists, feedback, notices, comments) are synthetic, and the five run events are simulated on a pseudonymous channel (see [Simulated events](#simulated-events)). The smoke fixtures and the task data are synthetic throughout.
- Video search matches whole words of a video's own title and description, never Kitewatch's topic tags (a word also matches its plural in s or es, and a hyphenated term such as yo-yo is one phrase), with the title matches first; a topic link filters by topic instead; channel search matches the start of words; transcript search matches whole words. All are case- and accent-insensitive, with no stemming or learned ranking.
- **`video.delete` at an earlier clock does not cascade.** If a seed holds records dated after the event that point at the video, they stay in place. These are owner or child rows, playlist items and comments. When the clock reaches them, they show a deleted video that was watched, saved or commented on after its deletion. A task that deletes a video at an earlier clock should supply a seed without such records.
