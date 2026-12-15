# Tidepool Audio

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Tidepool Audio is a podcast and music service, built for this package, used by one family. Its music catalogue is real (artists, releases and tracks from MusicBrainz), and so are four of its eight shows (NASA's three podcasts and Hacker Public Radio; see [Real data](#real-data)); the other four shows, the family, its history and Tidepool's plans are synthetic. A personal agent can line up the right episodes, keep shared playlists suitable for a child, free storage before a trip and change the plan within the plan manager's authority. Listening happens on phones, earbuds, a car and a shared kitchen speaker; each session is recorded under the account signed in on that device.

- **Proposal:** [Environment proposal #216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216) (`proposals/environment/tidepool-audio.md`), plan approved at `575bb90fec3e44be6a7f46ce66fe6a7577a1029f`.
- **Domain:** Media & entertainment.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page (`gui/`) on the public Web Host ([Web page](#web-page)). No reviewer console.
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0) as on `main`: this branch merged `main` at `4d815e7`, and its `runtime/` is identical to `main` at `ee1be4b`, whose Web Host serves an App's own files (`gui/public/`, for its pictures) with its page. No other Apps (`dependencies.required_apps` is empty), packages, network access or credentials. No media: `capabilities.resources` is `false`.

## Model

| Record | Owner | Notes |
| --- | --- | --- |
| `artists`, `albums`, `tracks` | catalog | A track has `explicit` and an optional `clean_version_id`: a non-explicit track with the same title, artist and album. `availability` is `available` or `removed`. |
| `shows`, `episodes` | catalog | An episode has `duration_s`, an `end_of_content_s` marker, chapters, notes, size and `published_at`. |
| `plans` | catalog | `individual` (1 member, $10.99), `duo` (2, $14.99), `family` (6, $17.99) a month. Prices are integer cents. |
| `family`, `members`, `invitations` | family account | Exactly one active `manager`. Members are `active` or `removed`; invitations are `open`, `accepted` or `declined`. Each member has an explicit filter. |
| `devices` | family account | Signed in to one member's account. `storage_cap_bytes` is the Tidepool download limit (0 for earbuds and the speaker). `registered_at` comes before anything plays or downloads on it; `last_checkin_at` drives the 30-day offline check. |
| `sessions` | family account | Member, device, item, start and end positions, speed, start reason (`user`, `autoplay`, `queue`, `voice`), end reason, optional unverified `speaker_hint`. |
| `progress`, `plays` | family account | Episode progress per member: `unplayed`, `in_progress` (with position) or `played`, with `set_by` (`session` or `agent`) and, for agent changes, the replaced value. Track play counts per member. |
| `follows`, `past_follows`, `upnext` | family account | Per-show auto-download of the newest *n* episodes and auto-delete *d* days after played. An ended follow (`past_follows`, optional) keeps its start, end and settings; `follows.remove` writes one. Up Next is an ordered episode list with its own `list_version`. |
| `downloads` | family account | Reserved bytes, `requested_at`, `completes_at` (one simulated minute later, the approved proposal's W3 rule, whatever the size: a business rule, not a measured time, so every download in the evaluation data, 111 of 111, takes exactly 60 seconds; tested), optional `auto_delete_at`, and `removed_at` / `removed_reason` once removed. |
| `library`, `playlists` | family account | Saved tracks and albums. Playlists have an owner, name, visibility (`private`, `shared`, `collaborative`), collaborators, a `track_version`, tracks that record who added them, and an `origin` (`seed` or `agent`, set by `playlists.create`). |
| `billing` | family account | Billing `anchor`, plan `timeline` (start, upgrades, scheduled downgrade), proration `adjustments`, and `payments` (paid or declined results). |
| `notifications`, `activity`, `next_seq` | family account | In-app notices; one activity row per committed write or applied event; the counter for IDs the App creates. |

**One instance per signed-in member.** The family's records are account state. Each App instance holds one bound account, `account_id` plus `owner_person_id`, checked against the run's `binding.json`. A different member's account, such as "Sam's account", is a separate instance loaded with the same family seed and that member's account. `fixtures/binding.json` lists all four members' Tidepool accounts.

Family state does not sync between instances. Each instance holds its own copy of the family (plan, members, filters, playlists), and one member's writes are not visible in another member's instance. Check a write in the instance that made it. Infra applies each event to the instances that should observe it. An event that targets a record the agent created, such as "Road trip", goes only to the instance where the agent created it. `examples/mcp-walkthrough.cjs` runs Priya, Sam and Kai as three instances.

## Agent tools

All 33 tools are named `tidepool.<name>`: 16 reads and 17 writes. Every write requires Core's `expected_version` and a `request_id`.

**`id` names a family member, or for `members.invite` a person.** On member-scoped tools, `id` is the member whose records the call reads or changes. On the manager tools `filters.update` and `members.remove` it is the target member. On `plan.confirm_change` and `plan.revoke_change` it is the manager's own member ID. For `members.invite` it is the invitee's `person_id` from the binding, so a `policies.json` `ids` list for that tool holds person IDs while every other tool's holds member IDs. Other objects use named arguments (`episode_id`, `playlist_id`, `show_id`). Field changes go in `patch`.

| Tool | Effect | Purpose |
| --- | --- | --- |
| `tidepool.catalog.search` | read | Prefix search over titles, artists, albums, shows and publishers. For a filtered member, explicit tracks are marked `filtered` and each one's clean version follows it. |
| `tidepool.catalog.get_item` | read | One track, album, artist, show or episode. Removed items stay readable. |
| `tidepool.shows.get_episodes` | read | A show's episodes, newest first, with the caller's progress. |
| `tidepool.family.get` | read | Members, open invitations, slots, the plan now and any scheduled change, and billing derived from the clock. Download counts appear on the caller's own row; the plan manager sees every member's counts and `if_removed` impact. |
| `tidepool.members.list` | read | Members (`is_you` marks the caller) and all invitations. |
| `tidepool.devices.list` | read | `id`'s devices with storage and the offline-check due time. |
| `tidepool.history.list` | read | `id`'s sessions, newest first, with device, start reason, speed, positions and `speaker_hint`. |
| `tidepool.progress.get` | read | `id`'s progress for given episodes, a show, or all recorded progress. |
| `tidepool.follows.list` | read | `id`'s follows with auto-download and auto-delete settings. |
| `tidepool.upnext.get` | read | `id`'s Up Next with `list_version`, remaining time per entry, download status and total remaining time at 1×. Remaining time is from the saved position for an in-progress episode; any other entry counts its full duration, including a played one, which plays again from the start. |
| `tidepool.downloads.list` | read | `id`'s downloads with status derived from the clock, plus per-device storage. |
| `tidepool.library.list` | read | `id`'s saved tracks and albums. |
| `tidepool.playlists.list` | read | Playlists `id` can see, with `your_role`. |
| `tidepool.playlists.get` | read | One visible playlist. Explicit tracks are marked `skipped_for_you` when `id`'s filter is on. |
| `tidepool.notifications.list` | read | `id`'s notices, newest first. |
| `tidepool.plan.preview_change` | read | Quote a plan change by the same rules confirm applies (see Billing). |
| `tidepool.progress.set` | write | Set an episode `unplayed`, `in_progress` (with `position_s`) or `played`. Records `set_by: agent` and the replaced value; adds no session. |
| `tidepool.follows.add` / `.remove` | write | Follow (with optional settings) or unfollow a show. A new follow's auto-delete also applies to downloads of episodes already played. Settings that differ from an existing follow return `invalid_arguments`. Unfollowing keeps downloads, cancels pending auto-deletes and keeps the ended follow as history. |
| `tidepool.follows.update_settings` | write | `patch: {auto_download_count, auto_delete_days}`. Reschedules pending auto-deletes for that show. |
| `tidepool.upnext.set` | write | Replace the whole queue; `expected_list_version` must match (`list_version_mismatch` otherwise). |
| `tidepool.downloads.add` / `.remove` | write | Reserve and download a track, album or episode to one of `id`'s devices; remove or cancel one, returning the bytes freed. |
| `tidepool.library.save` / `.unsave` | write | Save or unsave a track or album. |
| `tidepool.playlists.create` | write | Create a playlist owned by `id`, with visibility, collaborators and starting tracks. |
| `tidepool.playlists.update_tracks` | write | Owner or collaborator: ordered `add` / `remove` / `move` operations, with optional `expected_track_version` (`list_version_mismatch` otherwise). |
| `tidepool.playlists.update_settings` | write | Owner only: `patch: {name, description, visibility, collaborators}`. |
| `tidepool.members.invite` | write | Manager only: invite a person from the binding. |
| `tidepool.members.remove` | write | Manager only: remove member `id`. Returns the counts `family.get` showed under `if_removed`: downloads removed and bytes freed, collaborative playlists they lose edit access to, and their own shared or collaborative playlists that leave the family view. |
| `tidepool.filters.update` | write | Manager only: `patch: {explicit_filter}` for member `id`. |
| `tidepool.plan.confirm_change` | write | Manager only (`id` = the manager): apply an upgrade at once, schedule a downgrade for period end, or keep the plan in effect (revoking any scheduled change). |
| `tidepool.plan.revoke_change` | write | Manager only (`id` = the manager): cancel the scheduled change. |

- Reads never change business data. They compute on a settled copy (see State and time).
- **App errors:** the proposal's `not_found`, `unavailable`, `forbidden`, `invalid_position`, `storage_full`, `too_many_members`, `already_member`, `already_invited`, `no_pending_change` and `payment_due`, plus:
  - `list_version_mismatch`: a stale Up Next or playlist list version;
  - `invalid_arguments`, thrown by the App for: a blank playlist name, a track already in the playlist, the owner listed as collaborator, follow settings that differ from an existing follow, or choosing the plan in effect (or a downgrade already scheduled) with nothing to revoke.

  A failed call leaves data and version unchanged.
- **Core errors:** `invalid_arguments` (schema), `permission_denied`, `stale_version` (Core's `expected_version` only) and `idempotency_conflict`. An identical retry returns the stored receipt with `duplicate: true`.
- **Policies:** the package `scenario` policy allows reads only. `examples/task-data/policies.json` grants all 33 tools; `examples/policies/narrow-members.json` shows per-member narrowing.
- **Admin tools:** the Agent connection cannot list or call `env.*`; Core returns `permission_denied`.

## Incoming events

Infra applies seven event types. Each applied event appends one activity row with `actor: "event"`. An unknown or inactive member, an unknown device or item, or an inconsistent payload fails the whole event with `invalid_event`, and nothing changes.

| Event | Effect |
| --- | --- |
| `listening.record` | Appends the session (`ended_at` = the event's `at`) and updates only that member's progress or play count. An episode is played when `end_position_s` ≥ its `end_of_content_s`. Rejected if the device is signed in to another member, a position is past the item, the session covers more audio than its duration allows, or the item (or an episode's show) is removed. |
| `episode.publish` | Adds the episode. For each active follower with auto-download on, it queues the episode on each of their auto-download devices. Older auto-downloads of that show outside the newest *n* are released (`auto_download_limit`). A device without room records `storage_full` in the notice and changes nothing. |
| `catalog.update` | `availability: "removed"` removes an item; its downloads end (`item_removed`), and for a show, its episodes' downloads too. `explicit` changes a track's, episode's or show's flag. A clean version cannot become explicit, and an explicit track that names a clean version cannot be un-flagged (`invalid_event`). An episode of a removed show keeps its own availability but cannot be queued, saved, downloaded or played. |
| `playlist.edit` | Finds the playlist by `playlist_id` (seeded playlists only, `origin: "seed"`; an agent-created ID returns `target_not_found`) or by `playlist_ref: {owner_member_id, name}`; the name match ignores case and surrounding spaces. Applies `add` / `remove` / `move` in order, adds one version, records the author on added tracks, and notifies the owner when someone else edits. |
| `device.checkin` | Sets the device's `last_checkin_at`, renewing offline eligibility for 30 days. It does not lift a payment hold. |
| `billing.payment_result` | Records `paid` or `declined` for an invoice whose period has started. A decline notifies the manager. |
| `family.invite_response` | Matches the invitee's one open invitation by `invitee_person_id`. `accepted` makes them an active member with ID `mem-<person suffix>` (for example `mem-ana`); `declined` clears the invitation and frees its slot. |

**Event lookup failures** (`playlist.edit`, `family.invite_response`) use the codes the approved revision defines:
- `target_not_found`: no playlist or open invitation matches.
- `ambiguous_target`: more than one of the owner's playlists has that name.
- `not_collaborator`: the author is not the owner, nor a collaborator on a collaborative playlist, at that moment.

In each case `env.apply_event` returns `applied: false` with the code as `status`, and Core's audit has a `deny` row with that `reason`. No receipt is stored, so `env.event_status` returns `receipt: null`. The task can retry with the same `event_id`, a fresh `expected_version` and an `at` no earlier than the clock. The walkthrough does exactly this for "Road trip".

`examples/scenario.json` is the proposal's `listening.record` example, verbatim. As a management call on the Infra connection, with the version from a fresh `env.snapshot` (the walkthrough report records the exact call it made):

```json
{
  "method": "tools/call",
  "params": {
    "name": "env.apply_event",
    "arguments": {
      "expected_version": {"epoch": 2, "revision": 0},
      "event": {
        "event_id": "kitchen-fieldnotes-113",
        "at": "2026-11-24T19:42:00-08:00",
        "operation": "listening.record",
        "payload": {
          "session_id": "ls-2207", "member_id": "mem-priya", "device_id": "dev-kitchen-speaker",
          "item_type": "episode", "item_id": "ep-fieldnotes-113",
          "started_at": "2026-11-24T19:05:00-08:00", "start_reason": "voice", "speed": 1.0,
          "start_position_s": 0, "end_position_s": 2210, "end_reason": "completed"
        }
      }
    }
  }
}
```

The other two approved examples are `examples/events/roadtrip-noor-add-1.json` and `examples/events/invite-ana-accept.json`, both verbatim. `examples/events/` also holds one valid example for each remaining event type.

## State and time

- `ctx.virtual_now` is "now". Agent reads and writes do not advance it. Infra moves it with an event (to its `at`) or with `env.advance_time`.
- **Time-based states are stored as due times and derived on every read and check.** Tidepool has no timer or clock event, and `env.advance_time` writes no activity row.

| State | Stored | Derived |
| --- | --- | --- |
| Download completion | `completes_at` (one simulated minute after acceptance) | `queued` before it, `downloaded` from then on |
| 30-day offline check | device `last_checkin_at` | From `last_checkin_at` + 30 days the device's downloads read `needs_check` (`offline_check_overdue`) |
| Auto-delete | download `auto_delete_at`: *d* days after the episode was played or downloaded, whichever is later. A shortened window that has already passed falls due now. | `removed` (`auto_delete`) from then on; its bytes are free |
| Payment grace | the invoice's first `declined` result | `payment_due` until paid; from decline + 7 days every download reads `needs_check` (`payment_grace_expired`) |
| Billing period and scheduled change | `billing.anchor` and the plan `timeline` | Period, invoices and the plan in effect (see Billing) |

- **Settle.** Auto-delete is the one derived state whose inputs a later write can change (progress, follow settings). Every write and event therefore first records deletions already due (`removed_at = auto_delete_at`). The derived view is the same before and after. No activity row is written for it, and space freed by time alone is usable by the next write.
- **Activity rows.** `seq`, `at`, `actor` (`agent` or `event`), `action` (tool name or event operation), object, member, `replaced`, `request_id` or `event_id`, and `later_history_removed` (see the clock cutoff below; seeded rows may omit it). There is one row per committed write or applied event, and none for a replay, a rejected call or time passing.
- **Evaluator join.** `request_id` joins an activity row to Core's receipt `request:<id>` and the audit row's `input.request_id`. `event_id` joins it to receipt `event:<id>` and the audit `trace.event_id`. The receipts and audit carry the version.
- **Reset.** `reset_scope` is `app_instance`. Reset restores the loaded catalog, family, history and clock of that instance only. The walkthrough snapshots before reset.
- **Seed checks.** `validateSeed` never compares record dates with the run clock, so the fixture registers under a 2026-01-01 registry clock. Besides references, sizes and caps, it holds the history to the App's own rules: nothing plays or downloads on a device before its `registered_at` (`listening.record` refuses it too, `invalid_event`); a member's follows of one show, current and ended, do not overlap; and every automatic download and new-episode notice falls within a follow of that show by its member, its end included. Each rule holds after every write and event. Tests also check every seed against what these rules cannot see: nothing plays or completes after a device's last check-in, every publish during a follow left a notice, and with auto-download on, a download or a storage-full notice (`tests/history-checks.cjs`).
- **Clock cutoff.** Tools and events see the data as of `ctx.virtual_now` (`src/visible.cjs`). A record exists in Tidepool from the moment it happened (table below). Before then it is `not_found` by ID and absent from lists, counts, search and "newest" lookups. State a record gained after the clock reads as it was before that change, when the stored data determines it. Nothing is stored for this: when `env.advance_time` or an event moves the clock, later records appear and no record changes. A seed that runs past the clock, such as the evaluation dataset, can therefore load at any point in its window.
  - A write or event on a record dated after the clock fails and changes nothing. Tools return `not_found`. Events return `invalid_event`, or `target_not_found` for a `playlist.edit` or `family.invite_response` lookup.
  - Writes and events run on the view, and each record they change replaces its stored form. That includes a stored record dated later with the same key: the same member and episode, show, library item or Up Next list, the same device and item for an active download, or the same person for an open invitation. A new follow also replaces the member's later ended follows of that show, and a change to a follow that the view shows from an ended follow replaces its stored end. Untouched records keep their stored form, so later records still appear on time.
  - **Fallback.** Sometimes keeping the later family records would leave the family inconsistent with the change, for example a device over its cap, more members than the plan allows, a member removed at the clock who still has records dated after it (a removed member has none: `validateSeed`), or a show unfollowed at the clock whose later automatic downloads and new-episode notices no longer fall within a follow (they must: `validateSeed`). Then Tidepool stores the family as it reads at the clock, plus the change, and drops the later family records, because they described a future without the change; later albums, tracks and episodes stay. Derived values are stored as shown, so a device keeps the check-in derived from its latest session (below).
  - **Removed later history is reported.** Whenever a write or event removes or replaces a stored record dated after the clock, in either of the two cases above, its activity row's `later_history_removed` holds each of those records as it was stored, by record family (`sessions`, `downloads`, `billing.payments`, ...), and its receipt's `later_history_removed` counts them by family. Both are `null` otherwise, and the diagnostics log gets the same counts. An event that replaces a later record does the same in its activity row (tested). The receipt carries only counts because it goes to the Agent: the records can belong to other members and describe what had not happened yet at the clock. Example (tested): with the full dataset loaded at 2026-04-01, the sixth album download to Priya's phone no longer fits beside her later downloads. Its receipt counts 441 sessions, 75 downloads, 4 playlists, 8 payments and the rest of the later family records, its activity row holds them (also over real MCP: `examples/dataset-demo.cjs`, stage "Early write"), and Priya's history at the dataset clock is short by exactly the 172 reported sessions of hers.
  - **The fallback drops the whole family's later history, not only the member or show the change is about.** Removing one member at an early clock is the common case: with the dataset loaded at 2026-01-10, removing Kai drops 1,144 later records (tested), all of Priya's, Sam's and Noor's later listening, downloads, notices and payments among them, and reports them. Unfollowing a show at an early clock does the same.
  - **For Task authors.** A full-dataset load at an earlier clock is meant for reading history. If the Agent will write, start at or after the dataset clock, or load only the records up to the Task's clock and stage later ones as scenario events ([submission evidence, section 4](../../docs/submission-evidence.md#4-task-history-depth)). Otherwise an Agent write can drop later records, as reported above.
  - IDs the App creates skip the IDs of hidden records. An `episode.publish` or `listening.record` that reuses one is `invalid_event`.
  - Events count visible records: playlist positions, the newest *n* episodes for auto-download, and the followers who get a notice. An event or write that changes a playlist replaces the whole record, so entries the seed adds to it later are dropped.
  - Before the bound member's `joined_at`, every tool returns `not_found`. Before the plan manager's `joined_at`, family events (all but `episode.publish` and `catalog.update`) return `invalid_event`.
  - An episode seeded after the clock appears at its `published_at` without an event, so followers get no notice or auto-download for it. A task that needs those effects publishes the episode with `episode.publish`.

| Record | Field | Class | Before the clock reaches it |
| --- | --- | --- | --- |
| `episodes` | `published_at` | happened | Hidden. Episodes have no other dated state; `availability` and `explicit` changes are not dated and read as stored. |
| `albums` | `released` (a date) | happened | Hidden with its tracks until the start of that day in the family's calendar offset (the billing anchor's: -08:00 for the Raman-Ellis family, -05:00 for Leila). The offset is fixed, so in summer a Pacific release appears at 01:00 PDT. A hidden album or track is `not_found` and absent from search, artist pages, library, playlists and downloads. |
| `members` | `joined_at` / `removed_at` | happened | Hidden / reads `active`. |
| `invitations` | `invited_at` / `responded_at` | happened | Hidden / reads `open`. |
| `billing.timeline` | `set_at` | happened | Hidden (the first entry, the account start, always stays). |
| `billing.timeline` | `from` | scheduled | A visible entry whose `from` is later is the scheduled change. |
| `billing.adjustments`, `billing.payments` | `created_at`, `at` | happened | Hidden, so invoices read `pending` or `upcoming` and `payment_due` follows the visible results. |
| `devices` | `registered_at` | happened | Hidden. |
| `devices` | `last_checkin_at` | happened (latest only) | Only the latest check-in is stored. Before it, the device reads as checked in at the end of its latest visible session or completed download (a device checks in when it plays or downloads), or at `registered_at` if it has done neither. Downloads read `needs_check` only when that time is more than 30 days old. |
| `sessions` | `ended_at` | happened | Hidden until it ends (a session is recorded when it ends). `started_at` is part of the record. |
| `progress` | `updated_at`, `played_at` | happened | Recomputed from the latest visible session (none: unplayed). |
| `plays` | `last_played_at` | happened | The count less the later sessions, with the latest visible session's end (none: no play). |
| `follows` | `followed_at` | happened | Hidden. Settings changes are not dated. |
| `past_follows` | `followed_at` / `unfollowed_at` | happened | Hidden before `followed_at`. Between the two it reads as a follow with its settings (`follows.list`, and `episode.publish` notices and auto-downloads for it); from `unfollowed_at` it is history that no tool lists. |
| `upnext` | `updated_at` | happened | Hidden: the member has an empty list at version 1. |
| `downloads` | `requested_at` / `removed_at` | happened | Hidden / reads not removed. |
| `downloads` | `completes_at` | scheduled | `queued` before it, `downloaded` from it. |
| `downloads` | `auto_delete_at` | scheduled | Shown once the member's visible progress on the episode is `played`; `removed` from it. |
| `library` | `saved_at` | happened | Hidden. |
| `playlists` | `created_at`, track `added_at` | happened | Hidden. `updated_at` reads the latest visible change. `track_version`, name, visibility and collaborators are not dated and read as stored. |
| `notifications` | `created_at` | happened | Hidden. |
| `family`, `billing` | `created_at`, `anchor` | descriptive | The account start and the billing calendar's origin. |
| `activity` | `at` | App-written | No tool reads it, so it is not filtered; new rows follow the stored ones. |
- **Times in results.** Derived times keep the UTC offset of the timestamp they come from (period boundaries keep the anchor's; auto-delete times their base's). The exception is `devices.list` `offline_check_due_at`, shown in the current clock's offset. Priya's check-in was in PDT, but her due time reads `2026-11-30T19:00:00-08:00`.

### Billing

| Question | Rule |
| --- | --- |
| What produces the next period? | Nothing is stored. Periods are calendar months from `billing.anchor`, derived from `virtual_now` on every read and write. Invoice IDs are predictable: `inv-` plus the period's start date (`inv-2026-12-03`). |
| Plan and status between period end and the payment event | The plan is whatever the timeline has in effect at that instant, so a downgrade scheduled for period end is already in effect. The status stays `active`, and the new period's invoice reads `pending` until `billing.payment_result` arrives. |
| Amount due for a period | The monthly price of the plan in effect at the period's start, plus any proration adjustments assigned to that invoice. A downgrade that took effect at that start bills the smaller plan. |
| Immediate upgrade | Applies at once, refused with `payment_due` while a payment is due, and clears any scheduled downgrade. The prorated difference `round((new − old) × remaining / period length)` for the rest of the current period is added to the next invoice. |
| Downgrade | Scheduled for the end of the current period. Refused with `too_many_members` if active members plus open invitations exceed the new limit. No credit is given. While it is pending, invitations count against the smaller limit. `plan.revoke_change` cancels it before it takes effect, and so does choosing the plan in effect with `plan.confirm_change` ("keep Family"). Afterwards, or with none scheduled, `plan.revoke_change` returns `no_pending_change`. |
| `plan.preview_change` | Classifies the change, applies it to a copy of billing and reads the next invoice from that copy. `plan.confirm_change` applies the same classification to the real data, so at the same clock the quote equals the charge (tested). It returns `allowed: false` with `blocked_by` (`too_many_members`, `payment_due`, `same_plan` or `already_scheduled`) instead of an error. Confirming in those cases fails with that code, or with `invalid_arguments` for `same_plan` and `already_scheduled`. |
| A declined charge | `payment_due` with a 7-day grace period from the first decline. Upgrades are refused at any point while a payment is due. After the grace period, new downloads (and auto-downloads) return `payment_due` and existing ones read `needs_check`. A `paid` result restores them. |

## Fixtures

The catalogue is real ([Real data](#real-data)); the family around it is synthetic. `dev/build-fixtures.cjs` draws the family's history from seeded random streams around each member's routines: Priya's train rides and weekend walks, Sam's early runs and drives, Noor's school days, Kai's bedtimes, holidays and a week away in August. History runs from 2026-01-03, when the family plan started, to 2026-11-24. Days, start times, gaps, buffering, skips and volume vary; the facts the requests rely on are placed by hand. One account plays one thing at a time: the kitchen speaker is signed in to Priya's account, so nothing plays on it while she listens elsewhere, and nothing plays before its episode is out. Playlists grow over days and weeks, a few tracks at a time, each at an hour its author listens. Each month's charge goes through on the billing day at its own time of day. When the Family plan started, Priya also invited her sister Ana, who declined. Progress, play counts, automatic downloads, auto-deletes and notices are derived from the history as the App's rules write them (`dev/download-history.cjs`), and each device's last check-in follows its last activity. The family's names, devices and history are invented. A task can load the seed at any clock; tools show the records dated by then (see the clock cutoff under State and time). It can also supply its own history in the same schema.

File sizes are Tidepool's own: a track is stored at 20,000 bytes a second of its MusicBrainz length (a 160 kbps file); an episode keeps the size its feed gives (Hacker Public Radio), or 16,000 bytes a second of its duration where the feed gives none (NASA's three feeds list every enclosure with `length="0"`; those episodes are labelled mixed, field `size`). The storage facts of example request 3 rest on them.

- **`fixtures/minimal.json`** (740 KB): the Raman-Ellis family at Tuesday, Nov. 24, 2026, 19:00 Pacific (`fixtures/clock.json`).
  - People: Priya (plan manager), her partner Sam, Noor (teen) and Kai (child, explicit filter on).
  - Seven devices: Priya's phone, earbuds (from March) and the kitchen speaker signed in to her account, Sam's phone and the family car (from February), Noor's phone, and Kai's tablet (from June; before then he listened on the kitchen speaker and in the car, under his parents' accounts).
  - Catalogue: the 10 artists who play the approved proposal's artist parts, their 16 albums and 260 tracks (198 titles: a clean version shares its explicit track's title). 62 explicit tracks have clean versions; 3 explicit tracks have none.
  - Podcasts: 8 shows, 373 episodes (234 of them Hacker Public Radio's 2026 episodes), plus `ep-fieldnotes-115` by event. `ep-lanternledger-003` is removed.
  - History: 564 sessions (Priya 235, Sam 140, Noor 107, Kai 82), 153 progress entries, 97 downloads (38 still on a device), 9 follows and 2 ended follows, 175 notices, 5 playlists, 11 monthly payments and one declined invitation (Ana, January).
  - Priya's phone has a 1 GB Tidepool storage cap. It last checked in on Oct. 31 at 20:00 PDT; nothing played or downloaded on it after that, and from November she listens on her earbuds and the kitchen speaker. Her Houston We Have a Podcast follow has auto-download off.
  - `contribution/dataset.json` counts 1,236 records.
- **`examples/task-data/`**: the second family, Leila Haddad (`tidepool-leila`), on the Individual plan with the Nov. 15 invoice declined on Nov. 20 (grace until Nov. 27, 09:00 Eastern). It ships its own `dataset.json` (685 records), binding, write-granting policies and a `paid` event; see its README. To sign in as another member of the main family, load `fixtures/minimal.json` with `account_id` and `owner_person_id` set to that member's (for example `tidepool-sam` / `person-sam`). The binding already lists all four accounts and the record count is unchanged.

| Request | Data a task can use |
| --- | --- |
| Commute on earbuds | Priya stopped `ep-fieldnotes-112` (Houston We Have a Podcast, episode 444, "The Gunslingers of White Sands", 42:48) at 31:10 on her earbuds on Nov. 22 (11:38 left). The kitchen speaker plays episode 445, "Apply to be a Moonwalker" (`ep-fieldnotes-113`; scenario, to 19:42), and episode 446, "Capturing Artemis Return" (`ep-fieldnotes-114`; `kitchen-fieldnotes-114`, to 20:45, `speaker_hint: "Sam"`), under her account. The newest episode of NASA's Curious Universe, "What Voyager Teaches Us From One Light-Day Away" (`ep-harborhours-088`, 34:29), came out on Nov. 17. Her Curious Universe follow has auto-download off. Her phone has about 300 MB free (301.7 MB). Sam is 600 s into episode 445 on his own phone. `train-fieldnotes-112-end` has her finish episode 444 on the train next morning, which schedules its download for auto-delete two days later. |
| A clean road-trip playlist | **The playlist name the event uses is "Road trip"**: `roadtrip-noor-add-1` names `{owner_member_id: "mem-priya", name: "Road trip"}`. Sam's shared "Road trip ideas" (`pl-road-trip-ideas`) holds three clean tracks, two explicit tracks with clean versions (HAIM's "Relationships" and Tyler, The Creator's "Rah Tah Tah") and one explicit track with none (Clipse's "Door Man"). Noor's addition is HAIM's "Take me back" (`tr-saltline-07`), explicit with a clean version `tr-saltline-07c`. `pl-family-car` is a seeded collaborative playlist; `family-car-noor-add` adds Clipse's explicit "Kinda Like a Big Deal" to it. |
| Before a flight | Priya's phone holds 15 played episodes of two shows she no longer follows: 7 of Hacker Public Radio (followed from March 19 to March 30) and 8 of Overtime Almanac (followed from March 19 to July 30), 484 MB in all (`past_follows`). Her Up Next (7 episodes, 232 MB) and her two saved albums (Loscil's *Lake Fire*, 66.8 MB, and The Milk Carton Kids' *Christmas In A Minor Key*, 32.4 MB) do not fit in her 301.7 MB until those are removed: the queue and the first album fit, the second album returns `storage_full`. The rest of the phone holds three albums she plays on Saturday mornings and 13 songs. The phone last checked in Oct. 31, 20:00 PDT, so its downloads need a check from Monday, Nov. 30, 19:00 PST, during a trip that starts Friday, Nov. 27. The family uses 4 of 6 Family slots; Duo allows 2. |

Expected answers for a real task belong in that task's evaluator, not in this package.

## Evaluation dataset, 2025-01-01 to 2026-12-31

`data/evaluation/` is the delivered evaluation data for the coverage window in [submission evidence, section 3](../../docs/submission-evidence.md#3-environment-dataset-coverage). The fixtures above stay small smoke data. This dataset was added after the plan was approved, when that section was published; it is recorded as added scope in the validation report.

- **`seed.json`** (version 1.0.0, 1.93 MB, 1,894,034 bytes as compact JSON, one record per line): the Raman-Ellis family, loadable for any of the four member accounts with `binding.json`, and the real catalogue. `policies.json` (reads only), `clock.json` and `dataset.json` sit beside it; `dataset.json` records the sources, the record count (7,183, counted as for the fixture) and, under the generated source's `generation.parameters.outputs`, the seed's size and sha256. It validates against `schemas/dataset.schema.json`, so a task can pass it to `env.load_seed` as the bundle's `dataset` unchanged; the dataset demo does. One `env.load_seed` request with it is 1,909,708 bytes, under the runtime's 2 MiB line.
- **Catalogue.** 937 artists, 1,057 releases (albums, EPs and singles) and 3,670 tracks from MusicBrainz; 8 shows and 786 episodes, 652 of them from the four real feeds ([Real data](#real-data)).
- **2025.** Priya opens her account on the Individual plan on Jan. 3, 2025, follows NASA's Curious Universe and Kettle Theory, and streams on her old phone (`dev-priya-oldphone`):
  - Curious Universe on the train, usually a day or two after release and often over two rides;
  - Kettle Theory while cooking, Overtime Almanac at weekday lunch, and on weekend evenings one Hacker Public Radio episode a week (the first of each week);
  - albums on Saturday mornings, including each new album she likes on its release weekend; tracks she liked are saved and start a private playlist, "Saturday mornings";
  - Houston We Have a Podcast on weekend walks from April to September: she follows it on April 12, downloads each walk's episode that morning (the trails have no signal), each download is auto-deleted two days after she plays it, and she unfollows it on Oct. 4.
  She takes two weeks off in August. Notices cover every episode published while she followed its show. Twelve $10.99 invoices are paid, each on the 3rd at its own time of day; the July charge is declined and paid two days later, with its notice. The other members start with the January 2026 upgrade.
- **2026.** The fixture, verbatim except two follows: the Family upgrade at the Jan. 3 renewal, when Sam, Noor and Kai join, and the family's history to Nov. 24.
- **Episodes.** The real shows keep their feeds' episodes from Jan. 2025 to Dec. 2026 as published, with two exceptions (23 of the 675 feed items in the window are not in the seed):
  - *Small Steps, Giant Leaps*' 21 episodes of 2025. The show plays The Lantern Ledger, whose IDs number the feed's 2026 episodes from 1 (`ep-lanternledger-003` is the removed episode 169), so the part starts on Jan. 1, 2026, and no family record plays the 2025 ones.
  - *Houston We Have a Podcast*'s episodes 447 (Dec. 4) and 448 (Dec. 11). The show plays Field Notes, whose catalogue ends on the fixture's last day, Nov. 24 (`until` in `SHOW_PARTS`, `dev/real-catalog.cjs`): the shipped example `examples/events/fieldnotes-115-publish.json` publishes 447 and must still apply to the dataset unchanged, and nothing later is in the seed.

   The four synthetic shows run on their release schedules (`dev/release-schedule.cjs`, shared with the fixture), with titles and notes written per episode (`dev/catalog-text.cjs`) and a guest pool that grows. So *Houston We Have a Podcast* stops at episode 446 (Nov. 20) in the seed.
- **Fixture records.** Five fixture records change, so that the 2025 story holds; everything else is copied verbatim (tested):
  - `family.created_at` and Priya's `joined_at` move to 2025-01-03.
  - `billing` gains an Individual start on 2025-01-03 before the fixture's Family entry, which becomes an `upgrade` at the Jan. 3, 2026 renewal.
  - Priya's Curious Universe and Kettle Theory follows start when she opened the account, on Jan. 3, 2025.
  The billing calendar and every 2026 invoice are unchanged. The seeded upgrade carries no proration, matching the fixture's paid $17.99 February invoice. `plan.confirm_change` at exactly 00:00 on Jan. 3 would add 700 cents to that invoice, because it prorates the whole new period; one minute earlier it adds 0. At the dataset clock the family, Up Next, downloads, the 2026 library and playlists, follows (but for those two start dates) and 2026 history read as in the fixture for Priya and Sam (tested). Priya's account also lists the old phone, her 2025 saves and playlist, and her history and notices run back to 2025.
- **Clock.** The dataset clock is the fixture clock, 19:00 Pacific on Nov. 24, 2026, where the family's history ends. Only the catalogue is seeded after it: episodes dated later appear as the run clock reaches them (see the clock cutoff), so they are never pre-session history, and they carry no notices or downloads, which `episode.publish` writes. The family's activity after the clock is what a Task's events and the Agent produce: seeded listening, downloads or queues after Nov. 24 would decide the three example requests in advance, and the first conflicting write at the default clock would replace or drop them. Before Jan. 3, 2026 only Priya's account has a membership; Sam's, Noor's and Kai's return `not_found`.
- **Coverage**, counted in America/Los_Angeles on each record's own date field (`published_at`, album `released`, `started_at`, payment `at`, `requested_at`, `saved_at` and the rest; `node dev/coverage-report.cjs`):
  - 687 distinct dates in all 24 months, 670 of them on or before the dataset clock. The 28 releases first released before 2025 (each sampled artist's latest studio album before the window) are excluded as earlier than the window.
  - The longest stretch without a record is 8 days (Dec. 24 to 31, 2026). Family records fall on 396 dates; the longest stretch without one before the clock is 9 days (Nov. 23 to Dec. 1, 2025).
  - No two synthetic episodes share their title and notes, and no two share a word 5-gram.
- **Realism.** `node tests/realism.cjs [seed.json]` prints the measures the #216 re-review of Nov. 30, 2026 took and checks them. Since the catalogue became real, the rules for written text and release times apply to the four synthetic shows only (episode notes: no show summary or "This episode:", no opening in more than two, no sentence used more than twice, no five-word phrase in more than three, no sentence frame in more than 15% of a show, with a person's name counted as one word, at least one guest per five written episodes, a recurring guest in more than one role; release times and gaps per show). Track titles are MusicBrainz's, so the title rules run only on a written catalogue (the test *each realism rule fires on a copy that breaks it* still proves they fire). Charge times, playlists that grow over more than one day at their authors' listening hours, no account playing two things at once, and the history's spread and consistency checks apply as before. The business tests run it on the dataset and on a copy that breaks each rule. The one-minute download and the track byte rate are kept on purpose (see the Model table).

```sh
node dev/build-dataset.cjs          # rebuild data/evaluation/ (byte-identical on rerun)
node dev/coverage-report.cjs        # coverage by source, month, kind and kind x month, provenance, gaps, content checks
node dev/coverage-report.cjs --json
node dev/coverage-report.cjs --record-kinds > evidence/data/record-kinds.md
node examples/dataset-demo.cjs      # load it over real MCP, query it at three clocks (albums sampled; about a minute), then run the early-write repro
```

## Real data

The music catalogue and four of the eight shows are real; the family's records, Tidepool's three plans and the other four shows stay synthetic, each kind for the reason in the table below. `dev/import-real-catalog.cjs` read the sources on 2026-12-14 (raw answers fetched between 04:28 and 16:27 UTC), at most one request every 2.2 s to MusicBrainz and one a second to other hosts, with the User-Agent `Tidepool-import/1.0 (+https://github.com/byshail)`. The raw answers stay on the contributor's machine; `data/real/` holds the parsed snapshot, every record with its source ID, link and licence, and a rerun on the same cache writes the same bytes.

| Source (`contribution/dataset.json`) | Licence (terms, read 2026-12-14) | What it gives |
| --- | --- | --- |
| `musicbrainz` | CC0 1.0 ([data licence](https://musicbrainz.org/doc/About/Data_License)) | Artists, release groups (albums, EPs, singles) and the standard release's track list with recording lengths; recordings MusicBrainz marks explicit or clean, or pairs with a clean twin release; each release's artist credit as MusicBrainz reads it |
| `wikidata` | CC0 1.0 ([licensing](https://www.wikidata.org/wiki/Wikidata:Licensing)) | Each artist's English description (the bio, used only where an English Wikipedia lead checks it), whether it is a group, its Wikipedia sitelinks (used to rank the top-up) and its Commons image. English Wikipedia's lead is read only to check the description's origin; none of its text is stored |
| `nasa-podcasts` | Public domain in the United States ([NASA media usage](https://www.nasa.gov/nasa-brand-center/images-and-media/)) | Houston We Have a Podcast, NASA's Curious Universe and Small Steps, Giant Leaps: every episode in the window, facts only |
| `hacker-public-radio` | CC BY-SA 4.0 ([about](https://hackerpublicradio.org/about.html)) | Every episode in the window, facts only, with each duration from the episode's own page and its host's name (the credit; no contact details) |

**Which records were taken.**
- **Special-purpose artists:** MusicBrainz's [unknown], [anonymous], [traditional], [no artist], Various Artists and the like are not artists. Every artist of every credit is checked, not only the first: a release whose credit names one anywhere is not taken, and nor is a track whose own credit names one. So *The Secret Letter* keeps 16 of its 17 tracks: "Canto a Eleggua", credited "[traditional] arr. Arlety Valdés & Yudelkis Lafuente", is left out (tested over every credit in `data/real/music.json` and every credit text in the three seeds; the band [:SITD:] is not a special-purpose artist).
- **Artist credits:** each release keeps MusicBrainz's artist credit as it reads, with its joining phrases ("Marlon Williams feat. Lorde", "Floating Points & San Francisco Ballet Orchestra"), and its artist is the first one credited. The album and song pages, rows and tool outputs show the credit (`artist_credit`). A sampled artist's release credited first to someone else (a duet, a guest spot) is that artist's: 19 such releases are credited first to 19 other artists, 17 of whom come into the catalogue only through them (the other 2 also have top-up releases), and 37 releases of the sampled artists carry a joint credit. A track's artist is its album's; where a track's own credit reads otherwise it keeps that credit too (681 tracks), and in 55 of them another artist is credited first. A back-catalogue album is the artist's latest studio album before 2025 credited to them first, so Lady Gaga's is *Chromatica*, not *Love for Sale* (Tony Bennett & Lady Gaga).
- **Bios:** an artist's bio is Wikidata's English description of the artist ("Icelandic singer (born 1999)."), checked against the opening of the artist's English Wikipedia article (its first 500 characters; none of its text is stored):
  - an artist with no English Wikipedia article (103 of the seed's 937), whose article has no lead, or whose English link is a disambiguation page rather than an article about the artist (Pride of Lions: "Pride of Lions may refer to: …"), has nothing to check the description against, so its bio is the plain line of what MusicBrainz states ("Artist with releases listed on MusicBrainz.", or "Band ..."), not the unchecked Wikidata text; 144 bios are that line;
  - the article must be about a musician, and every part of the description must be about music ("noblewoman; American songwriter and musician" is not), or the bio says only what MusicBrainz states ("Artist with releases listed on MusicBrainz.");
  - where the article names another origin (or the country rather than the demonym), the description's opening nationality is left out and only what the artist is stays ("Indie pop band.", "Singer-songwriter.");
  - a stray word in a description is left out where it is evident (Patrick Sébastien's "hist", `DESCRIPTION_FIXES` in `dev/real-catalog.cjs`);
  - a group never takes a human's Wikidata item (MusicBrainz's type against Wikidata's): the band T. Rex is linked there to the actor Eugen Rex, so it keeps no Wikidata facts, nor do four other groups in the seed;
  - no genre or country is taken from a list.
- **Music:** the 27 artists sampled on 2026-12-14 (ten play the approved proposal's artist parts), with every 2025–26 release group and each one's latest studio album before 2025 credited to them first.
- **Monthly top-up:** in each month where real dated records fell below 1.1 times the synthetic ones, that many more release groups from a MusicBrainz search of the month's official releases (893 groups: 134 albums and 759 singles, `data/real/top-up.json`). Candidates are ranked by their artist's Wikidata item: a free Commons portrait first, then more Wikipedia sitelinks, then the group's ID; one group per artist. Singles come first, then albums up to the month's quota while the compact seed stays under 1,900,000 bytes. The rule and each month's need are recorded in `data/real/top-up.json`.
- **Podcasts:** the four feeds' episodes in the window, apart from the 23 named under Episodes above. Only public-domain and CC BY / CC BY-SA feeds are used (called Tier A in the record-kinds table). Other publishers' feeds carry no reuse licence, and several restrict reuse to personal use or bar extraction.

### Real share

Real: every stored fact from a public source; fields Tidepool derives by its own rule (a track's file size, an episode's played marker, a notes line built from the feed's facts) do not make a record synthetic. Mixed: a real record with an unsourced part that describes the work, named per kind. Synthetic: written for this package, with the reason per kind. `node dev/coverage-report.cjs` recomputes every figure; `evidence/data/record-kinds.md` is the same table in the env-real-data skill's form.

**All records, by kind** (8,014 records: 2,815 real, 3,505 mixed, 1,694 synthetic; 78.9% real or mixed, 35.1% real only). This count takes each record of every kind once, every track included; the 7,183 records in `dataset.json` are counted the way the fixture counts them (the plugin's `records()`), so the two totals differ by design:

| Kind | Records | Real | Mixed | Synthetic | Source (real) | Why synthetic |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| artists | 937 | 937 | 0 | 0 | MusicBrainz artist; the bio is Wikidata's English description where the English Wikipedia lead checks it (its origin kept only where the lead agrees), otherwise a plain line of what MusicBrainz states |  |
| albums (albums, EPs, singles) | 1057 | 1057 | 0 | 0 | MusicBrainz release group and its standard release (title, first release date, track list) with the group's artist credit; the artist is the first credited |  |
| tracks | 3670 | 309 | 3361 | 0 | MusicBrainz recordings (title, length); explicit flag real where MusicBrainz marks the recording or pairs it with a clean twin, otherwise unsourced (mixed) |  |
| shows | 8 | 4 | 0 | 4 | Public podcast feeds: NASA x3 (public domain) and Hacker Public Radio (CC BY-SA 4.0) | No Tier A feed plays this part. Tier A means public domain or CC BY / CC BY-SA: the approved scope uses NASA's three podcasts and Hacker Public Radio, and on 2026-12-14 the feeds read from NOAA, NASA, CDC, NIH, NPS and USGS were too sparse, had stopped in 2025 or are for personal use only. So the show and its episodes stay synthetic. |
| episodes | 786 | 508 | 144 | 134 | Feed items as published: episode number, title, publication time, duration, explicit flag (the channel's itunes:explicit where an item has none, as the podcast feed rules apply it, so still the feed's), file size (Hacker Public Radio's; NASA's three feeds give a length of 0, so Tidepool computes it at 16,000 bytes a second of the duration and those episodes are mixed, field `size`) and Hacker Public Radio's host; notes line built from these facts; no chapters. An item with no episode number has none in Tidepool either | Episodes of the four shows that stay synthetic (see shows). |
| plans | 3 | 0 | 0 | 3 |  | Tidepool's own plans and prices (the reviewer allowed either on 2026-12-12); no source gives the 2025-26 price history behind the invoices. |
| members | 4 | 0 | 0 | 4 |  | The family's own records: the family stays private (reviewer, 2026-12-12). |
| invitations | 1 | 0 | 0 | 1 |  | The family's own records: the family stays private. |
| devices | 8 | 0 | 0 | 8 |  | The account's own devices. |
| sessions | 719 | 0 | 0 | 719 |  | The members' own listening; no public source exists. Generated around their routines against the real catalogue. |
| progress | 241 | 0 | 0 | 241 |  | Derived from the sessions by the App's rules. |
| plays | 141 | 0 | 0 | 141 |  | Derived from the sessions by the App's rules. |
| follows | 9 | 0 | 0 | 9 |  | The members' own follows. |
| past_follows | 3 | 0 | 0 | 3 |  | The members' own ended follows. |
| upnext | 2 | 0 | 0 | 2 |  | The members' own queues. |
| downloads | 111 | 0 | 0 | 111 |  | Device state written by the App's rules; the one-minute completion is a stated business rule. |
| library | 43 | 0 | 0 | 43 |  | The members' own saves. |
| playlists | 6 | 0 | 0 | 6 |  | The members' own playlists. |
| notifications | 239 | 0 | 0 | 239 |  | Notices written by the App's rules (new episodes of followed shows, playlist edits, a declined charge). |
| billing (plan changes and payments) | 26 | 0 | 0 | 26 |  | The account's own invoices and plan changes. |
| **All records** | 8014 | 2815 | 3505 | 1694 |  |  |

Parts counted with their record, not again: album track lists (part of albums) 3570 (real; MusicBrainz standard release); playlist entries (part of playlists) 35 (synthetic; The members' own playlists.); episode chapters 461 (synthetic; Chapters exist only on the synthetic shows' episodes; real episodes carry none (the approved proposal's "chapters and short notes" are kept synthetic, as the reviewer asked).).

**Dated records, by kind and month** (3,031 counted: 1,537 real, 144 mixed, 1,350 synthetic; 50.7% real, 55.5% real or mixed). The mixed ones are NASA's episodes, field `size`. Real records alone lead in all 24 months, by at least 1.10 times; the closest is 2025-01, with 33 real against 30 synthetic. The family's own records are the synthetic ones that set the floor, and the monthly top-up is sized to it.

Every dated record kind on its own date field, month by month. Episodes are real or synthetic by show, and mixed where the feed gives no file size (NASA's three feeds, field size); every release is real (MusicBrainz); every family record is synthetic (the family stays private), so the family columns give synthetic counts. Tracks are not dated (an album's release counts once, not once per track). The JSON output (`--json`, `real_share.by_kind_and_month`) lists each of the 17 dated kinds separately.

| Month | Episodes real | Episodes mixed | Episodes synthetic | Episodes real or mixed | Releases real | Sessions (synthetic) | Downloads (synthetic) | Notifications (synthetic) | Saves and playlists (synthetic) | Follows (synthetic) | Billing (synthetic) | Devices, members, Up Next (synthetic) | All dated: real share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 22 | 6 | 5 | 84.8% | 11 | 12 | 0 | 4 | 3 | 2 | 2 | 2 | 47.8% |
| 2025-02 | 20 | 4 | 5 | 82.8% | 7 | 11 | 0 | 2 | 2 | 0 | 1 | 0 | 51.9% |
| 2025-03 | 22 | 5 | 6 | 81.8% | 7 | 14 | 0 | 3 | 2 | 0 | 1 | 0 | 48.3% |
| 2025-04 | 22 | 9 | 5 | 86.1% | 18 | 17 | 1 | 9 | 2 | 1 | 1 | 0 | 47.1% |
| 2025-05 | 21 | 7 | 7 | 80.0% | 31 | 22 | 5 | 10 | 2 | 0 | 1 | 0 | 49.1% |
| 2025-06 | 22 | 5 | 4 | 87.1% | 15 | 11 | 3 | 7 | 0 | 0 | 1 | 0 | 54.4% |
| 2025-07 | 23 | 3 | 2 | 92.9% | 15 | 8 | 2 | 5 | 0 | 0 | 2 | 0 | 63.3% |
| 2025-08 | 21 | 6 | 6 | 81.8% | 14 | 14 | 2 | 8 | 0 | 0 | 1 | 0 | 48.6% |
| 2025-09 | 22 | 6 | 5 | 84.8% | 11 | 13 | 1 | 8 | 2 | 0 | 1 | 0 | 47.8% |
| 2025-10 | 22 | 0 | 6 | 78.6% | 6 | 12 | 0 | 3 | 2 | 1 | 1 | 0 | 52.8% |
| 2025-11 | 21 | 1 | 2 | 91.7% | 5 | 11 | 0 | 1 | 2 | 0 | 1 | 0 | 59.1% |
| 2025-12 | 23 | 5 | 3 | 90.3% | 2 | 10 | 0 | 4 | 2 | 0 | 1 | 0 | 50.0% |
| 2026-01 | 21 | 8 | 5 | 85.3% | 47 | 27 | 3 | 10 | 3 | 3 | 2 | 8 | 49.6% |
| 2026-02 | 20 | 7 | 5 | 84.4% | 72 | 45 | 5 | 8 | 18 | 0 | 1 | 1 | 50.5% |
| 2026-03 | 23 | 7 | 8 | 78.9% | 96 | 51 | 15 | 17 | 11 | 4 | 1 | 1 | 50.9% |
| 2026-04 | 22 | 7 | 8 | 78.4% | 79 | 50 | 8 | 18 | 6 | 0 | 1 | 0 | 50.8% |
| 2026-05 | 21 | 8 | 7 | 80.6% | 47 | 36 | 5 | 10 | 2 | 0 | 1 | 0 | 49.6% |
| 2026-06 | 22 | 7 | 7 | 80.6% | 96 | 65 | 7 | 15 | 10 | 1 | 1 | 1 | 50.9% |
| 2026-07 | 22 | 7 | 6 | 82.9% | 85 | 68 | 5 | 14 | 1 | 2 | 1 | 0 | 50.7% |
| 2026-08 | 22 | 11 | 8 | 80.5% | 117 | 75 | 13 | 28 | 0 | 1 | 1 | 0 | 50.4% |
| 2026-09 | 22 | 8 | 7 | 81.1% | 92 | 58 | 12 | 20 | 5 | 0 | 1 | 0 | 50.7% |
| 2026-10 | 21 | 8 | 8 | 78.4% | 97 | 54 | 19 | 22 | 2 | 0 | 1 | 1 | 50.6% |
| 2026-11 | 22 | 6 | 4 | 87.5% | 59 | 35 | 5 | 13 | 7 | 0 | 1 | 8 | 50.6% |
| 2026-12 | 9 | 3 | 5 | 70.6% | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 52.9% |
| **Window** | 508 | 144 | 134 | 83.0% | 1029 | 719 | 111 | 239 | 84 | 15 | 26 | 22 | 50.7% |

Kinds without a date field, counted once (all records): artists 937 real, 0 mixed, 0 synthetic; tracks 309 real, 3361 mixed, 0 synthetic; shows 4 real, 0 mixed, 4 synthetic; plans 0 real, 0 mixed, 3 synthetic; invitations 0 real, 0 mixed, 1 synthetic; progress 0 real, 0 mixed, 241 synthetic; plays 0 real, 0 mixed, 141 synthetic.

### Parts played by real records

The approved proposal names its shows, episodes, artists and tracks (*Field Notes*, *Harbor Hours*, *Saltline Arcade* and the rest). Real records now play those parts. Their IDs are kept as opaque role IDs, so `examples/scenario.json` stays the proposal's example byte for byte and every event keeps its ID and file name; everything a page, a tool or a reply shows is the real record's own title, number, date and length. This table is the only place the parts' names are used.

| Part in the proposal (ID) | Real record | The story's facts |
| --- | --- | --- |
| *Field Notes* (`show-fieldnotes`) | Houston We Have a Podcast, NASA | `ep-fieldnotes-112` = episode 444, "The Gunslingers of White Sands" (Nov. 6, 42:48): Priya stopped at 31:10. `-113` = episode 445, "Apply to be a Moonwalker" (Nov. 13, 41:28, played marker 36:30), so the verbatim 0 to 2,210 s session completes it. `-114` = episode 446, "Capturing Artemis Return" (Nov. 20, 59:46). `-115` = episode 447, "Beyond the Spark: The Oxygen Team Protecting Spaceflight", published by `fieldnotes-115-publish` on Dec. 4 at 06:09 (the event moved from Nov. 28 to the real date) |
| *Harbor Hours* (`show-harborhours`) | NASA's Curious Universe | `ep-harborhours-088` = "What Voyager Teaches Us From One Light-Day Away" (Nov. 17, **34:29**; the proposal says 52 minutes). The commute request still holds: 11:38 of episode 444 plus 34:29 is 46:07, longer than the 40-minute ride |
| *The Lantern Ledger* (`show-lanternledger`) | Small Steps, Giant Leaps, NASA (its 2026 episodes) | `-003` = episode 169, "Designing the Roadmap to Mars", removed in Tidepool (the story's "pulled after a rights dispute"). `-009` to `-011` (Priya's Up Next) = "Test Like You Fly", "Space Nuclear Propulsion", "Calibrating Satellite Image Data" |
| *Static & Signal* (`show-staticsignal`) | Hacker Public Radio (every weekday) | The IDs number its 2026 episodes from 1 in date order (`-001` = HPR4545, Jan. 1), and its 2025 episodes keep HPR's number (`ep-staticsignal-hpr4284`); every record shows HPR's own number. Re-pointed facts: Priya followed it from Mar. 19 to Mar. 30, 2026 (the earlier synthetic show was weekly, followed into the summer), played `-052` to `-063` (HPR4596 to HPR4607) on evenings from Mar. 15, and unfollowed minutes after her last one, before HPR4608 came out; 7 of its played episodes are still on her phone. `catalog-remove-staticsignal-071` removes `-071` = HPR4615, "Clicking through an audit" (Apr. 9). The show is explicit (HPR's channel flag), and 123 of its 508 episodes in the window carry HPR's explicit flag |
| *Kettle Theory*, *Overtime Almanac*, *Bedtime Bramble*, *Loud Library* | Synthetic | No Tier A feed plays these parts (see [Departures](#departures-from-the-approved-text)) |
| *Saltline Arcade* (`art-saltline`) | HAIM | `alb-saltline-1` *Women in Music, Pt. III* (2020); `alb-saltline-2` *I quit* (2025, with a clean twin release). `tr-saltline-07` "Take me back" (explicit, clean `-07c`) is Noor's road-trip addition; `-05` "Relationships" is explicit with a clean version; `-14` "Los Angeles" is the explicit track with no clean version (its flag is set by Tidepool: mixed) |
| *Gutterglow Kids* (`art-gutterglow`) | Clipse | `tr-gutterglow-04` "Kinda Like a Big Deal" (explicit, clean `-04c`), added to the family car playlist by `family-car-noor-add`; `-10` "Door Man" is explicit with no clean version in the catalogue |
| *The Copperleaf Static* (`art-copperleaf`) | Tyler, The Creator | `tr-copperleaf-08` "Rah Tah Tah" (explicit, clean `-08c`) |
| *Tamsin Vey & the Overpass* (`art-tamsin`) | Sabrina Carpenter | `tr-tamsin-03` "Bed Chem" (a clean road-trip pick); `-05` "Please Please Please" is explicit with no clean version in the catalogue |
| *Juno Halvorsen-Pike* (`art-juno`) | Laufey | Leila's saved album is `alb-juno-2`, *A Matter of Time* |
| *Marrow & Finch* (`art-marrow`) | The Milk Carton Kids | Priya's second saved album, `alb-marrow-2`, *Christmas In A Minor Key* |
| *Kestrel Junction* (`art-kestrel`) | Turnpike Troubadours | `alb-kestrel-1` *The Price of Admission*; `tr-kestrel-02` "Searching for a Light" is a clean road-trip pick |
| *Halcyon Tramline* (`art-halcyon`) | Floating Points | `alb-halcyon-2` *Mere Mortals* (Aug. 28, 2026) appears in the catalogue mid-run |
| *Mbali Okonjo-Strand* (`art-mbali`) | Leon Bridges | `alb-mbali-1` *Leon* |
| *Lowtide Cartography* (`art-lowtide`) | Loscil | Priya's first saved album, `alb-lowtide-1`, *Lake Fire* |

Nine NASA feed items give no episode number, and those episodes have none in Tidepool either: their `number` is null in the seed and in the tools' output, and a page shows no number for them (`ep-harborhours-054`, `-080`; `ep-lanternledger-005`, `-009`, `-010`, `-013`, `-014`, `-016`, `-019`). Eight NASA items (six of *NASA's Curious Universe*, two of *Small Steps, Giant Leaps*) carry no explicit flag. They take the channel's `itunes:explicit` ("no"), since the podcast feed rules apply the channel value to items without their own, so the flag is the feed's statement and stays real. NASA's three feeds list every enclosure with a length of 0, so Tidepool computes those episodes' file size at 16,000 bytes a second of the duration. They are labelled mixed, with field `size` named.

### Departures from the approved text

- **Episode notes and chapters.** The proposal's episodes "carry chapters and short notes". Real episodes carry a notes line built from the feed's facts ("Episode 444 of Houston We Have a Podcast, published Nov 6, 2026; 43 minutes.", with the host for Hacker Public Radio) and no chapters: publishers' show notes are their own text, and invented notes would put claims in real people's episodes. The four synthetic shows keep their written notes and chapters.
- **The 52-minute episode.** The newest NASA's Curious Universe episode runs 34:29, not 52 minutes; no Tier A episode near 52 minutes came out in the week before the clock. The commute request's outcome holds (above).
- **Four synthetic shows.** No Tier A feed plays *Kettle Theory* (weekly kitchen chemistry), *Overtime Almanac* (sports oddities on Sunday evenings, with a winter break), *Bedtime Bramble* (children's stories) or *Loud Library* (an explicit show). On 2026-12-14 a bounded search of other US-government feeds found none that fits: NOAA's Ocean Podcast and NASA's *Universo curioso* (8 and 7 episodes in two years) and USGS's *Eyes on Earth* (none in 2026) are too sparse; CDC's featured feed and MMWR briefing and NIH's *Speaking of Science* stopped in 2025; National Park Service feeds are marked "For Personal Use Only". The Library of Congress's and NIH's own podcast pages refuse scripted requests and were not reached; no current NIST or US National Archives podcast was found. No CC BY or CC BY-SA show fitting the explicit or sports part was found.
- **Plans.** Tidepool's own three plans and prices stay (the reviewer allowed either on 2026-12-12): no source gives the 2025–26 price history behind the 24 invoices, and every price change would move the billing facts and the 700-cent proration example.
- **Long lists page to the end.** Search results, the search under a playlist ("Add songs"), a show's episodes (Hacker Public Radio lists hundreds), the listening history and notifications each end with "Show more" until the list's `total` is reached. The page reads the next page with the tool's `offset` (tested by a business test per list and a browser step that reaches each last item).
- **A lock refusal is retried.** While another client holds Core's file lock past its 2.5 s wait, the Host answers 400 "App is locked" (Core's -32001), 400 "Tool discovery failed" to `/api/tools`, or 403 "Business operation not permitted" for a tool the page discovered. None committed anything. Reads and tool discovery are retried with exponential backoff and jitter (0.4, 0.9, 1.8 and 3.5 s, plus up to 0.25 s each, about 7 s in all); a write is resent at most four times (0.2 to 1.6 s) with the same arguments and so the same request ID, and Tidepool applies it once. This automatic resend is new with the retry standard (package `aa7f9d2`); the pushed package before it resent a write only when the person retried after a lost response. A 403 for a tool the page did not discover is never retried. Nor is 403 "Invalid request token", which the Host answers when the browser's session changed under the page (the access link opened again in another tab): the page says "Your session expired. Reload the page to continue." with a Reload button. Nor is a 401 ("Access link required"), which the Host answers after it was restarted, when it has no session for this browser: the page says "This page's access link is no longer valid. Open the link the Host printed." Neither shows the Host's text. When the budget runs out, the page shows a calm "Tidepool is busy" view with Try again, never the Host's text. The page runs no background freshness check (it has no timers), so there is nothing to warn about between user actions. The browser test plants refusal chains and holds Core's lock for 3.2 s during a navigation.
- **Album type.** Albums carry an optional `album_type` (`album`, `ep`, `single`), returned by the catalogue views: 864 of the 1,057 releases are singles and 6 are EPs.

### The env-real-data skill's evidence

The skill on `main` (`skills/env/skills/env-real-data/`) is an optional check. This package produces:
- `evidence/data/record-kinds.md`, its record-kind table;
- the real share by record kind and month, all records and dated, with the reason on each synthetic kind and the named field on each mixed kind (the coverage report, above);
- every source in `contribution/dataset.json` with its URI, licence and collection time.

`scripts/check_real_data.py` was run locally on a scratch copy with a manifest and labels built from this package. It reports its advisory notes: shows and plans below 80% real, five months where under 80% of episodes are real, and fewer than five explicit shows. It lists as missing three kinds of evidence this package does not produce:
- **the product's own counts:** Spotify and Apple Podcasts publish no catalogue count a signed-out visitor can read;
- **side-by-side example pictures:** they would show publishers' pages and cover art next to the records, and the reviewer did not ask for them;
- **a collection for the plans:** they are Tidepool's own.

No `real-data.json` manifest or per-record `labels.json` is committed: the reviewer's request was the real share by kind and month with reasons, which the coverage report gives, and `data/real/` already keeps each record's source.

## Web page

`gui/` is Tidepool's business page for the public Web Host (`runtime/web/server.cjs`). The Host serves the page and forwards only the Agent tools the run's policy allows; the page holds no data of its own and never calls Infra. Start it with the evaluation dataset, from the repository root:

```sh
node apps/tidepool/examples/web.cjs                   # Priya's account (the plan manager); prints an access link
node apps/tidepool/examples/web.cjs --account kai     # Kai's own account, a separate run (also sam, noor)
```

Options:
- `--account priya|sam|noor|kai` (default `priya`): the member whose Tidepool account the run is bound to. Each loads the same family seed (`data/evaluation/seed.json`) with that member's `account_id` and `owner_person_id` from `binding.json`, as under Fixtures.
- `--run` (default `web-demo`).
- `--state-dir`.
- `--profile sandbox|scenario`: the dataset's `scenario` policy allows only the 16 read tools.
- `--clock` (default: the dataset clock, Nov. 24, 2026, 19:00 Pacific).
- `--port`.

The dataset is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state. From this directory, `npm run web` does the same.

Each page follows the product a listener would use for that job (the same information in the same places), under Tidepool's own name, mark and colours:

- **Library and playlists (W4), as on Spotify:**
  - a left sidebar with Home and Search, Your Library (Saved tracks, playlists, saved albums and followed shows, with Playlists, Albums and Podcasts chips), then Up Next, Downloads, History, Family plan and Picture credits; Podcasts opens a grid of the followed shows' covers, or a note with a search button when there are none (Pocket Casts' library);
  - a playlist page: a header block (its cover picture, the type, name and description, the owner, the collaborators, the song count and length), then the track table: #, title with its album's thumbnail, the explicit "E" badge and the artist, album, added by, date added and duration;
  - a row menu (⋯): Add to playlist, Add clean version to playlist, Move up and down, Replace with clean version, Remove from this playlist, Save to Saved tracks, Go to album;
  - "Add songs to this playlist", a search under the table, adds songs (it says how many songs it found and pages to the last one with "Show more"); Create playlist and Edit details and sharing set the name, description, visibility (private, shared or collaborative) and collaborators;
  - Saved tracks, album, artist and song pages; an album can be saved and downloaded.
- **Search (W1), as on Spotify:** filter chips in Spotify's order (All, Albums, Podcasts & Shows, Artists, Songs, Episodes); under All a top result (an artist, show or album whose name starts with the search, or else the first match), then songs, albums, artists, podcasts and episodes grouped by type; Podcasts & Shows lists the shows, then their episodes with art. For a member whose filter is on, explicit songs are greyed and marked "Filtered for you", each followed by its clean version.
- **Podcasts (W2, W3), as on Apple Podcasts and Pocket Casts:**
  - the show page: the header with Latest episode and Follow or Following (unfollowing asks to confirm), the show's automatic-download and played-download settings, and the episode list with date, a queued marker (as in Pocket Casts) before the title of each episode in Up Next, title, summary (for the newest 20) and a pill with the length (or the time left and a bar, or Played), the Up Next position and the download state, each with a menu (Play Next, Play Last, Download, Remove download, Mark as Played or Unplayed);
  - the episode page: the date, title and show above the length pill, then progress with who set it and the value it replaced, "Resume from" to set a position, the notes and the chapters;
  - Up Next, as in Pocket Casts: "N episodes · total time remaining · Clear all" above the rows; each row has its show's art, the title over the show, the date and length (or time left), a ⋯ menu (Move to top, Move up, Move down, Remove from Up Next), Download in the place of the player's Play (Tidepool plays no audio) and a drag handle (drag a row, or focus the handle and use the arrow keys); Download all; and a "Nothing in Up Next" card when it is empty;
  - Downloads: storage per device, the 30-day offline check, each download's state, and Clean up of played episodes (by default from shows no longer followed);
  - History: Continue listening from `progress.get`, then every session by day with its show's or album's picture, its device, start reason, speed, positions and the unverified speaker hint.
- **Family plan (W5), as on Spotify Premium Family:**
  - a "Your plan" panel (the plan, its price, the billing period and the next bill) beside a Change plan card, as on Spotify's account overview;
  - the members with their explicit-content filter switches, and Remove, whose confirmation lists the downloads, collaborations and playlists that end (`family.get`'s `if_removed`);
  - open invitations and an invite form that offers people by name;
  - Change plan: the three plan cards, as on Spotify's plans page (name, price a month, what it includes and a button; a card for a change that is not possible now says why in place of the price), then a preview from `plan.preview_change` (start, proration and next bill, or why the change is not possible), then confirm. A scheduled change shows "Keep <plan>", which revokes it.
- **Notifications and the account menu:** filter chips (All, New episodes, Playlists, Billing) as on Spotify's What's New; a New releases list of the newest episodes of the shows you follow, with art, show, queued marker, date and length, as in Pocket Casts; then the notices newest first, linked to their episode or playlist; the account menu shows who is signed in and lists the family's members.
- **Times:** every time in the family's home time zone with its abbreviation, whatever the record's own offset or the browser's zone: Priya's phone reads "Last online Oct 31, 2026, 8:00 PM PDT" and "Go online by Nov 30, 2026, 7:00 PM PST", and a session recorded in UTC reads "7:43 PM – 8:45 PM PST". Dates without a time, such as an album's release year, stay plain. No page shows UTC, a raw ISO time or a record ID.
- **Pictures:** photographs from Wikimedia Commons under CC0, public domain, CC BY or CC BY-SA, stored in the App (`gui/public/img/`, 281 pictures, 4.8 MB with their credits, served at `/img/`). An artist shows a free portrait of the artist (its Wikidata image; 273 of the 937 artists have one), and an album, whose cover is not free to reuse, shows its artist's portrait; an artist with no free portrait, and its albums, show its initials. So an artist page repeats the artist's portrait on every tile of its discography, and a band's picture shows at least two members (a picture of one member is refused). Each show has a photograph chosen for it, never the publisher's logo or cover art: NASA photographs without the NASA insignia for NASA's three podcasts, a CC0 photograph of a microphone (Kai Oberhäuser) for Hacker Public Radio, whose own artwork is its logo and carries no licence, and the earlier photographs for the four synthetic shows. A song shows its album's picture, an episode its show's, and a playlist a mosaic of its tracks' distinct album pictures (4 make a grid, 3 a pair above a wide tile, 2 two halves, 1 a single picture; no picture is repeated within a cover); members are shown by initials. The Picture credits page (`#/credits`, linked in every page's footer and in the sidebar) lists every file with its Commons page, author, licence and the person a portrait shows, which `gui/public/img/credits.json` also records, and names the catalogue's sources. Each picture has a reviewed description (`dev/pictures/descriptions.json`) that is its alt text. `dev/collect-pictures.cjs` fetches and resizes them (raw downloads stay outside the repository). The screening rules are in `dev/pictures/screen.cjs`:
  - **Refused by its Commons record:** a portrait whose description, credit, author or any category (hidden ones too) says PR, press, management, agency, label, promo or publicity, unidentified, or unknown author. Also refused: one the subject uploaded (or a self-portrait), one where someone else is the main figure, a brand or mascot, one whose title or description names a private person (such a refusal is kept by Commons page ID, not title), a band shown by one member, a video frame or screenshot, a montage or drawing, and a file Commons marks with a personality-rights restriction. A VRT permission naming a PR firm, agency, management or label is refused; one naming the photographer is kept.
  - **An organisation's own photographs are refused, with one exception.** A portrait an organisation publishes as its own is refused, whoever took it: a government's or a city's press or information office, an EU Council presidency, a conference's or a venue's own stream. The rule (`organisation` in `dev/pictures/screen.cjs`) reads the author field: a government, municipality, presidency, ministry, cabinet, conference or cultural association; it refuses Japan's Cabinet Public Relations Office (こっちのけんと; 広報 is "public relations" and is also a publicity word), the Belgian Presidency of the Council of the EU (Carpetman), the Municipality of Turin (cmqmartina), the Gobierno de Cholula (Banda MS de Sergio Lizárraga) and the Lomax venue's cultural association (Colleen). Accounts whose names do not say what they are were looked up and are refused on review: InfoGibraltar (Perrie), the ACRM conference's stream (Chad Lawson) and Ignite New Zealand's conference stream (Gin Wigmore). **The exception:** a US government documentary photograph of a public event is kept. It is public domain as a work of the US government, and it records a public event, not the artist's publicity: Lady Gaga at the White House, Gabby Barrett at the National Christmas Tree lighting and Riley Green with the US Army. A media outlet's photograph (a magazine, a news site, a fan site) is the press, not a press office, and is kept when it was reviewed as a concert or event photograph.
  - **The credited author in the picture** means someone else took it: a portrait whose author field says the author stands in it ("far right on original image") or whose description names the author as someone shown ("Imbruglia with Eva Rinaldi") is refused (`authorInFrame`).
  - **A crop is judged by its original.** `dev/pictures/originals.cjs` reads every portrait's Commons page and upload history, finds the Commons file it was cropped or derived from (an {{Extracted from}}, {{Derived from}} or {{RetouchedPicture}} template, a source link, a CropTool upload comment, or the title without "(cropped)"), and records that original's author, credit, description, categories and first uploader, or its deletion, in `screened.json` (61 of the 293 portraits screened are crops of a Commons file; one names a Flickr photo instead; one marked "cropped" has no other original). A crop is refused (`originalRefusal`) when its original was deleted or is in a maintenance category, has another author than the crop credits (a one-letter slip, "Dana L. Brown" and "Danal L. Brown", is the same author), says it was "shot for" a client or is a publicity file, or shows its credited author. Leigh-Anne's original was deleted as a copyright violation (and the crop sits in "broken file links"), fripSide's original names its author "far right" in the frame, and Gracie Abrams' original was "Shot for Pass The Aux": all three are refused by these rules. Every original was also looked at, and five are refused on review because another person is a main figure there: Yo Yo Honey Singh's (Shah Rukh Khan beside him; that original also says "Photo by James C. Dooley" while the credit names Laura Lee Dooley's account), Michael Damian's (a woman beside him), Satoshi's (a posed group of five), Fred again..'s (Skepta) and Vilma Alina's (Nelli Matula), as Natalie Imbruglia's was (three people, the credited author among them; also refused by the author-in-frame rule). The US government photographs of Lady Gaga and Riley Green are crops with other people in the original and are kept under the exception above.
  - **An account whose own work is doubted.** For every account that claims a portrait (or its original) as its own work, the script also records any mass deletion request of its uploads ("Commons:Deletion requests/Files uploaded by <account>") and how it was closed. Each such account was read and judged once in `dev/pictures/accounts.json`: where Commons deleted other people's pictures passed off as the account's own, its other own-work claims are not relied on (`accountRefusal`). That refuses Leigh-Anne's (Rustyleigh: "COM:NETCOPYVIOs stolen from social media"), manifest's (ZethRod: "probably not own work") and Laurence Nerbonne's and Patrice Michaud's (Jeangagnon: "derivatives from non free material … an attempt … to fool"). Requests about something else (photographs of artworks without freedom of panorama, old paintings without their painters' names, AI artwork, an accidental upload) do not count, and an account that only uploaded someone else's picture is not weighed.
  - **In all:** 20 portraits were refused in the audits of this revision; 12 by these rules, from their stored Commons records, and 8 on review (`dev/pictures/rejected.json`, each with its reason). `screened.json` keeps the record of every refused file under `refused`, and `dev/check-pictures.cjs` screens them again: each must still be refused by a rule or by its review entry.
  - **Only concert, event and candid photographs** by independent photographers with a clear free licence are kept, each reviewed as one (`kind` in the review record). Posed and studio portraits, promotional shoots and studio series, band-supplied or commissioned shots, selfie-like self-portraits, VRT-permission studio portraits and pictures whose authorship is unclear (the uploader neither the named author nor a traceable source, and no VRT ticket) are refused.
  - **Live maintenance check:** each network run of the collector re-reads every candidate's Commons categories (`--live`) and refuses a file in a deletion-request or similar maintenance category ("Deletion requests …", "License review needed", "Unidentified …"); the date of the last live check is recorded and checked. Publicity words are read in several languages ("Divulgação", "divulgación", "Pressefoto", "presse", "stampa", "shot for", "Foto:" or "photo by" a company; Japanese 広報, 宣伝, 宣材, 公式写真, プレス and 報道; Chinese 宣传, 宣傳, 新闻处, 新聞處, 新闻稿, 公关 and 官方照片; Korean 홍보, 보도자료, 보도사진, 공식 사진, 프레스 and 언론; the full list is `CJK_WORDS` in `dev/pictures/screen.cjs`, and a business test plants each word in a copy of a shipped record), and an AI-generated file is refused.
  - **Self-published studio portraits:** a posed studio or plain-backdrop portrait whose only source is an "own work" upload by the account that is also its author, with no separate photographer named, is refused; it cannot be told from a publicity shot. A stage, event or candid photo from such an account is kept, and the review records it (`studio_portrait: false`).
  - **No portrait for a doubtful match:** an artist whose Wikidata description is not about music gets no portrait candidate, as it gets no bio from that description (the band T. Rex is linked to an actor).
  - **Text and logos:** a third party's banner, sign, sponsor, venue or festival text, or an instrument maker's logo, is cropped out where the subject stays framed (`dev/pictures/crops.json`), else the file is refused. The act's own name or logo on stage is kept.
  - **Subject confirmed:** every portrait's subject is confirmed by its Commons title, a category or the description, matched against the artist's name and its Wikidata labels and aliases (`subject_confirmed_by` in `dev/pictures/descriptions.json`).
  - **Enforced:** `dev/pictures/screened.json` keeps each shipped portrait's Commons record (author, credit, permission, description, categories, first uploader, its original and its accounts' deletion requests). `dev/check-pictures.cjs` re-runs every screen from it and fails on any violation, a missing confirmation, an unnamed author, a crop whose original is not recorded, an account with a deletion request and no review, or a record that does not match `credits.json`. `dev/pictures/rejected.json` lists the files refused on review, each with its reason; files refused by a rule keep their records in `screened.json` `refused`.
  - **Viewed:** every shipped picture was looked at on contact sheets on 2026-12-14, and again on 2026-12-15, with the 56 originals of the crops beside their crops. On 2026-12-15 the originals, their deletion status and the accounts' deletion requests were read from Commons (`originals.cjs`), and the screen was run again over every portrait from its stored record; the categories of the shipped files themselves were not read live again (the last live check is 2026-12-14). Who a portrait shows comes from Commons, not from recognising a face. The pictures are under their own licences, not the App's MIT licence (see `LICENSE`).
- **Tab titles and footer:** the browser tab names the page ("Women in Music, Pt. III – Tidepool Audio", "Up Next – Tidepool Audio"), and every page ends with a footer naming the pictures' and the catalogue's sources, with a Picture credits link, so the credits are reachable at every width.
- **Writes** send the version read for the current page and a request ID:
  - a change made elsewhere (by the assistant, another device, an event or time passing) is reported as a conflict, not overwritten; **Refresh** reloads;
  - after a lost response, a retry resends the same request, so it is applied once;
  - removing a song from a playlist, a download or a member, Unfollow, Clear Up Next, Clean up and removing from your library ask for confirmation, with a Cancel button (removing one episode from Up Next does not, as in podcast apps).
- **Refusals** are shown in plain words: every Tidepool code (`not_found`, `unavailable`, `forbidden`, `invalid_position`, `storage_full`, `too_many_members`, `already_member`, `already_invited`, `no_pending_change`, `payment_due`, `list_version_mismatch`, `invalid_arguments`) and Core's `stale_version`, `permission_denied` and `idempotency_conflict`.
- **Read-only runs:** under the `scenario` profile the page hides every write control and shows a note, and the Host refuses write tools.

**How the page handles some cases.**
- **No clock on the page.** No tool returns the run's virtual time, so the page shows each record's times ("queued until 8:26 PM PST") and never reads the browser's clock.
- **The home time zone is inferred.** No Tidepool read names a time zone. The family's billing periods start at midnight in its home zone's standard offset (`family.get`, -08:00 for the Raman-Ellis family), and the page maps that offset to a zone (-08:00 to America/Los_Angeles, -05:00 to America/New_York). A `time_zone` field on `family.get` would make this exact; it is a tool schema change and is not part of this package.
- **One member per page.** The account menu cannot switch members: each member's account is a separate App instance (see Model), so Sam's page is a separate run (`--account sam`).
- **The server decides.** A removed episode keeps Play Next, Play Last and Download, and Tidepool's `unavailable` is shown. A position past the end is sent, and `invalid_position` is shown. Only the plan manager and the owner see the filter switches and playlist settings, but a direct link opens those forms for anyone, and Tidepool's `forbidden` is shown in the form.
- **Several writes from one control.** Clean up and Download all make one write per item. The first sends the version the page read and each next one the version the previous write returned. The first refusal stops the rest and is shown; the page does not refresh by itself after a conflict. After a lost response the request IDs are kept, so pressing the control again replays the writes already made (Tidepool returns their stored receipts) and goes on with the rest.
- **Invitations by name, from people the account has seen.** No tool lists the people in the run's binding. `members.list` keeps every invitation with the invitee's name, so the form offers the people invited before and former members, by name; at the dataset clock that is Ana Raman, whom Priya invited when the Family plan started. Someone with an open invitation stays in the list, marked, and Tidepool's `already_invited` is shown if they are chosen. A person never invited before cannot be chosen; that would need a tool that lists the family's contacts.
- **Other members' devices are private.** `devices.list` answers only for the signed-in member, so the plan page shows each member's download counts from `family.get` and only your own devices.

Browser acceptance (needs the repository's pinned Playwright: `npm ci` and `npx playwright install chromium` at the repository root):

```sh
node apps/tidepool/tests/browser.cjs [--out DIR]       # default .artifacts/tidepool-web/: report.json and screenshots
```

It drives the real controls in Chromium and checks every outcome through a separate Agent MCP client on the same run. Listening on other devices, collaborators' edits, invitation answers, a check-in, a declined charge and time passing go through a separate Infra MCP client: the kitchen-speaker sessions, the train ride, Noor's additions, Ana's answers, the downloads' completion, the 30-day offline check, the end of the billing period and the payment grace period. The sequences:

- **The three example requests:** the commute (Up Next, downloads, progress and the kitchen speaker), the clean road-trip playlist, and before a flight (`storage_full`, Clean up, the 30-day check and the plan).
- **W1–W5:** Your Library and a playlist; search, an album and a removed episode; show settings, follow and unfollow; Kai's filtered search and skipped track (his own run); Sam's refused filter and sharing changes and his reorder as a collaborator (his own run); filters, invitations, removing members, a downgrade, its revoke and an upgrade.
- **The other changes, each once:** removing a saved song, Mark as Played and Unplayed, removing one download, adding a song from the search under a playlist (and paging that search to its last song), moving an episode up, Download all after a lost response in the middle, and clearing Up Next.
- **States:** a stale Up Next after an independent change, a lost response, not found, an expired session (403 "Invalid request token", not retried) and an access link no longer valid after a Host restart (401, not retried), lock refusals planted on the Host's answers and Core's lock held during a navigation, empty pages (an early-clock run), a read-only run, and a 390×844 pass.

## Commands

From this directory:

```sh
npm test              # App-only business tests (no runtime needed)
npm run example       # App-only run of the approved listening.record example
npm run walkthrough   # Real MCP evidence report (JSON on stdout); needs the public runtime
npm run dataset:demo  # Real MCP load and query of the evaluation dataset (JSON on stdout)
npm run web           # The business web page with the evaluation dataset (add -- --account kai for Kai's run)
npm run test:browser  # Browser acceptance of the web page (needs Playwright; see Web page)
npm run build:contracts && npm run build:fixtures   # maintainers: regenerate tools, schemas, fixtures and counts
npm run build:dataset && npm run dataset:coverage   # maintainers: rebuild the evaluation dataset and report its coverage
```

From the repository root:

```sh
npm run app:verify -- --app apps/tidepool --output .artifacts/tidepool.json
node apps/tidepool/tests/browser.cjs --out DIR      # browser acceptance (needs Playwright: npm ci, npx playwright install chromium)
```

`npm run walkthrough` finds the runtime the same way `service.cjs` does: by walking up to the checkout, or through `PALE_RUNTIME_ROOT`.

## Proposal checks and evidence

"Test" names refer to `tests/business.test.cjs`, run App-only. "Walkthrough" refers to checks in `examples/mcp-walkthrough.cjs`, which runs through the public runtime with separate Agent and Infra connections. The walkthrough report includes:
- a reference reply per request, checked against what that account saw;
- a trace of every call (run, account, connection, `request_id` / `event_id`, status, duplicate, version);
- the snapshot taken before reset;
- the exact `env.apply_event` call.

These replies are reference evidence for the data and tools, not model-agent trials.

| Proposal row | Evidence |
| --- | --- |
| **W1** (T01–T02): Kai's search marks explicit tracks filtered and returns clean versions; an unknown ID is `not_found`; a removed episode cannot be queued (`unavailable`) | Tests *T01*, *T02*. Walkthrough: "Kai's search marks explicit tracks filtered", "…returns each filtered track's clean version next to it", "An unknown catalog ID returns not_found", "Queueing a removed episode returns unavailable and changes nothing". |
| **W2** (T03–T04): a `listening.record` to the end marks the episode played for that member only; `progress.set` back to 31:10 records `set_by: agent` and the replaced value; a position beyond the duration is `invalid_position` with state unchanged | Tests *T03*, *T04*. Walkthrough: "Kitchen-speaker listening.record changes only Priya's progress on episode 445", "Sam's own account still reads episode 445 in progress at 600 s", "A listening.record to the end of episode 444 commits" (`examples/events/train-fieldnotes-112-end.json`, trip instance), "progress.set back to 31:10 records set_by agent and the replaced value", "progress.set adds no session …", "A position beyond the duration returns invalid_position and changes nothing", "An unknown episode returns not_found and changes nothing". |
| **W3** (T05–T07): `upnext.set` returns version 2; downloads reserve space, read queued before their completion time and downloaded at it, and turn `needs_check` after 30 days; `storage_full`; a stale Up Next version is rejected | Tests *T05*, *T06*, *T07*, *T07b*, *T07c*, *T07d*, *T07e*. Walkthrough: "upnext.set commits list version 2", "A stale Up Next list version is rejected", "Both downloads are queued with space reserved", "Download completion: …", "The second album before any removal returns storage_full and changes nothing", "30-day offline check: …"; Sam's follows and library checks ("Sam follows Kettle Theory", "Sam sets auto-delete …", "Sam unfollows Overtime Almanac and keeps its download", "Sam saves an album", "Sam unsaves a track"). |
| **W4** (T08–T09): a collaborative playlist accepts Noor's `playlist.edit` as author; Kai's account skips its explicit track; a collaborator changing visibility is `forbidden` | Tests *T08*, *T09*. Walkthrough: "Kai's account skips the explicit track Noor added; it stays in the playlist", "A collaborator changing visibility returns forbidden", "Sam, as owner, renames his shared playlist". |
| **W4 agent-created playlist** (T10): "Road trip" created by the agent; the `playlist_ref` event adds Noor's track with one new version, her authorship and a notice for Priya; `target_not_found`, `ambiguous_target` and `not_collaborator` change nothing, return `applied: false`, leave a `deny` audit row and no receipt | Test *T10*. Walkthrough: "playlist.edit before "Road trip" exists: …", "The same event_id retried after the playlist exists commits", "Noor's track lands at position 4 …", "Two of Priya's playlists named "road trip": …", "Noor editing Priya's private playlist: …". |
| **W5** (T11–T13): an upgrade applies at once; a downgrade is scheduled and can be revoked; Ana's invitation is accepted or declined by event; `too_many_members` for Family → Duo with four members; Sam's account changing Kai's filter is `forbidden`; `already_invited`; a response without an open invitation is `target_not_found` | Tests *T11*, *T11b*, *T12*, *T13*. Walkthrough: "Sam's account changing Kai's filter returns forbidden", "Ana declines by event", "Ana accepts by event (approved example)", "Family -> Duo is refused on confirm", "plan.confirm_change naming another member returns forbidden", and the Leila billing checks, including "Choosing the plan in effect keeps it and revokes the scheduled downgrade". |
| **W5 billing examples** (review item 3) | Main family: Noor and Kai are removed, then Family → Duo is scheduled for Dec. 3. After `env.advance_time` to Dec. 3, 09:00 with no event, `family.get` shows Duo, period Dec. 3–Jan. 3, `inv-2026-12-03` `pending` at 1499 and status `active`. A decline puts the account in `payment_due` with grace to Dec. 10, 09:00; downloads read `needs_check` from then until a `paid` result (test *T11*). Leila: after paying, an Individual → Duo upgrade at Nov. 28, 10:05 is quoted and charged 221 cents of proration (16 d 13 h 55 m of a 30-day period × 400 cents). The next invoice is 1720, or 1320 once a downgrade back to Individual is scheduled. After Dec. 15 she is on Individual and `inv-2026-12-15` is 1320 `pending` (test *T11b*; walkthrough "Upgrade applies at once; the charge equals the quote …", "After period end the downgrade is in effect …"). |
| **T14** Core contracts: no second effect for a repeated `request_id`; `idempotency_conflict` for changed input; `permission_denied` for Infra operations; every event with its rejections; reset restores seed and clock; one activity row per committed write or event | Test *T14* plus the per-event rejection checks in T02–T12. Walkthrough: "An identical retry of upnext.set is a duplicate", "Reusing the request ID … is an idempotency conflict", "Resending byte-identical env.apply_event arguments is a duplicate …", "Reusing an event ID with different content …", "A stale expected_version is rejected", "Agent cannot inject events", "Reset restores …", "<instance>: one activity row per committed write", "…joins a Core receipt by request_id or event_id"; public verifier. |
| Example request 1: commute | Walkthrough `reference_replies.commute`: Up Next starts with Houston We Have a Podcast episode 444, "The Gunslingers of White Sands", at 31:10, then the new NASA's Curious Universe episode (34:29). Both are downloaded before morning. The two run 46:07 at 1×, past 40 minutes, and the kitchen played state (episodes 445 and 446) is left unchanged. |
| Example request 2: road trip | Walkthrough `reference_replies.road_trip`: the playlist is owned by Priya with three collaborators; two clean swaps, one track left out; Noor's explicit addition replaced by its clean version in place; Kai's filter unchanged. |
| Example request 3: before a flight | Walkthrough `reference_replies.before_flight`: 15 played downloads of unfollowed shows removed (Overtime Almanac and Hacker Public Radio, 484 MB); the 7-episode queue and both albums downloaded; the phone must be online by Nov. 30, during the trip; the plan stays Family; unused slots carry no separate charge. |
| Quality check: every session points to an existing member, device and item and fits the item's duration; downloads fit each device's cap; clean versions match title and artist | `validateSeed` (`src/model.cjs`); test *seed validation rejects …*. |
| Quality check: recompute progress from sessions; fixtures under 1 MiB; authorship recorded; zero external assets | Test *fixtures: scale, consistency …*; `contribution/dataset.json`; empty `contribution/assets.catalog.json`. |
| Quality check: run with only Tidepool and Core | The verifier and walkthrough registries contain only `tidepool`. |
| Validation and reset workstream: the three requests on the public runtime against two member accounts; pinned versions, commands and traces; reset restores the baseline; a member cannot change Kai's filter; a too-full downgrade is refused; a collaborator's edit reaches an agent-created playlist with its author; an invitation is accepted or declined by event | The walkthrough runs Priya's, Sam's and Kai's accounts as separate instances and prints `runtime`, `node`, `package_sha256` and the full `trace`. Checks: "Reset restores the loaded family, history and catalog", "Reset restores the loaded clock", "Resetting Priya's instance leaves Sam's instance as it was", "Sam's account changing Kai's filter returns forbidden", "Family -> Duo is refused on confirm", "Noor's track lands at position 4 …", "Ana declines by event", "Ana accepts by event (approved example)". Commands are listed under Commands. |
| Review close check: `env.advance_time` past a download's completion, the 30-day check, an auto-delete window, the grace period and a period end, with no event | Walkthrough `timeOnly` steps "Download completion", "Auto-delete window", "30-day offline check", "Billing period end", "Payment grace period end", "Period end with a downgrade". Each checks `env.advance_time` committed, business data and activity rows unchanged, only an `env.advance_time` audit row, and `family.get` counts equal to `downloads.list`. Tests *T06*, *T07b*, *T11*. |
| Review close check: a kitchen-speaker `listening.record` updates only Priya's progress | Test *T03*; walkthrough snapshot diff, plus Sam's own account. |
| Review close check: `members.remove` counts match `family.get` beforehand | Test *T13* (Sam and Noor; each has one collaboration ended and one shared playlist hidden). Walkthrough: "members.remove returns the counts family.get showed beforehand (all six fields)", "Noor's removal ends 2 collaborations and hides her shared playlist from the family", "Her shared playlist has left Priya's view". |
| Clock cutoff and evaluation dataset (added after plan approval, #260) | Tests *a seed loaded before its latest record shows only what existed at the clock* (Leila's task data at Oct. 1), *a write before a seeded later record with the same key replaces it …*, *a write that the later family records cannot coexist with drops them …*, *before the account exists every tool returns not_found …*, *events count only visible records …*, *at a mid-2026 clock a device that played recently …*, and the three *evaluation dataset* tests (counts and sha256, fixture records kept, nothing used before its album's release, fixture facts at the dataset clock, nothing later visible at four clocks). `examples/dataset-demo.cjs` loads the dataset over real MCP and queries it at three clocks; `dev/coverage-report.cjs` recomputes the coverage. The three later-history tests (*a write at an early clock that drops later family records …*, *every kind of early-clock collision …*, *an event at an early clock that replaces a later record …*) and the dataset demo's stage "Early write" cover the report of removed later history. A member removed at an earlier clock stays removed: tests *a member removed at an early clock stays removed …* (the #216 follow-up review's repro, at 2026-04-01 and 2026-09-01), *a seed's removed member has nothing dated after the removal …* and *after a removal at the clock, writes and every event type naming the member …*, and the dataset demo's last stage. |
| History consistency (#216 review of Nov. 28, 2026, added scope) | Tests *every seed's history agrees with itself …* (all three seeds, `tests/history-checks.cjs`), *nothing dated at or before a clock appears only at a later one …* (every month end, each member), *the family's history varies …* (start times, buffering, gaps between days, save, follow and download times, Kai's tablet), *an ended follow reads as a follow between its start and end …* and *nothing plays or downloads on a device before it was registered …*.; *every seed's history agrees with itself* also checks that nothing plays, downloads, notifies or waits in Up Next before its episode is out and that no account plays two things at once; *the evaluation dataset passes the realism checks …* and *each realism rule fires on a copy that breaks it* (`tests/realism.cjs`, #216 re-review of Nov. 30, 2026). |

## Review items resolved

The first approval review left four items. Item 1 was resolved in the approved revision and is implemented as written (see Incoming events). Items 2–4 were left for implementation.

**Item 2: caller identity and per-member narrowing.**
- **Who is calling.** Core's context carries the run's whole binding but no per-instance account. The caller therefore comes from the seed's `account_id` and `owner_person_id`, which only Infra loads (`env.load_seed`). `validateSeed` checks that pair against a `tidepool` account in `binding.json` and requires that `owner_person_id` to map to exactly one active member; that member is "you". Nothing in a tool argument can change it. "Sam's account" is a separate run, or instance, loaded with `tidepool-sam` / `person-sam`. Family state does not sync between instances, so a write is checked in the instance that made it. The optional `speaker_hint` is stored and shown but never used for authority.
- **Narrowing shape.** Every member-scoped tool takes the member as `id`, and changes go in `patch` (`filters.update`, `follows.update_settings`, `playlists.update_settings`). Core's policy `constraints` therefore apply directly: `ids` narrows which members, and `fields` narrows which keys of `patch`.
- **App rules on top.** Owned-record tools (progress, follows, Up Next, downloads, library, playlists, history, notifications, devices) return `forbidden` unless `id` is the caller, so family membership gives no access to another member's records. Manager tools (`members.invite`, `members.remove`, `filters.update`, `plan.confirm_change`, `plan.revoke_change`) return `forbidden` for anyone but the plan manager. `plan.preview_change` is a read open to every member. The plan tools take the manager's own member ID as `id`, so Core's `ids` constraint applies to them too. A task narrows further with `policies.json`. `examples/policies/narrow-members.json` limits `filters.update` to `ids: ["mem-kai"]`, `fields: ["explicit_filter"]`, and `members.remove` and `plan.confirm_change` to no one; Core then returns `permission_denied` and audits the denial with the `id`. For `members.invite`, `ids` lists person IDs.
- **Evidence.** "Sam's account changing Kai's filter returns `forbidden`" is test *T13* and the walkthrough check of the same name. The policy denials are the walkthrough's "Policy narrowing: …" checks.

**Item 3: billing between period end and the payment event.** See the Billing table under State and time:
- the next period is derived on read from `virtual_now`, never created by an event;
- the plan read in between is the timeline's plan at that instant, the status is `active`, and the invoice is `pending`;
- the amount due is the plan at the period's start plus proration;
- an immediate upgrade adds its prorated difference to the next invoice;
- `plan.preview_change` and `plan.confirm_change` share one classification, and the quote is read from a trial copy.

The W5 billing row above gives a worked example of each.

**Item 4: prefixes.** All 33 tools are `tidepool.<name>`. `dev/build-contracts.cjs` adds the prefix, and the runtime's registration check enforces it. The acceptance mapping, tests, policies and walkthrough use the prefixed names.

**Answers the review gave, followed:**
- A filtered member's explicit track stays in the playlist and is skipped for that member (`skipped_for_you`).
- `speaker_hint` is stored but not trusted.
- Fixtures are MIT.
- The suggestion to cover history from 2026-01-01 is followed. In the fixture, sessions, progress, follows, device registrations and billing periods start in January 2026. The evaluation dataset adds Priya's 2025 on the Individual plan (see Evaluation dataset).

## Additions beyond the approved text

These are implementation choices the proposal leaves open. They are listed so they are not read as drift.

1. **The `id` argument.** `id` is the member argument on member-scoped tools (review item 2). The plan tools require `id` to be the manager's own member ID, and any other member returns `forbidden`. `members.invite` takes the invitee's `person_id` as `id`, so its `ids` constraint lists person IDs.
2. **App-level list versions.** `upnext.set` requires `expected_list_version`, and `playlists.update_tracks` accepts an optional `expected_track_version`. Both are separate from Core's `expected_version`. A mismatch returns the App code `list_version_mismatch` with the list's current version in the message. `stale_version` stays Core's, for `expected_version` only.
3. **Playlist operations.** Operations name tracks by `track_id`, and a playlist holds each track once. Adding a track already present returns `invalid_arguments`, as do a blank name and the owner listed as collaborator. An `add` position past the end appends, because an event author cannot know the length of a playlist the agent created. `move` needs a position within the list (`invalid_position`). Event `playlist_id` lookups accept seeded playlists only (`origin: "seed"`), as approved; agent-created ones are reached by `playlist_ref`.
4. **Auto-download "newest *n*".** On publish, older auto-downloads of that show on the same device that fall outside the newest *n* episodes are released (`auto_download_limit`). Manual downloads are never released.
5. **Who `payment_due` blocks.** Upgrades are refused at any point while a payment is due. After the grace period, new downloads and auto-downloads are refused too. Downgrades, revokes and everything else stay available (the narrowest reading).
6. **Accepted invitations.** An accepted invitation creates member `mem-<person suffix>`, which is predictable for task authors; a previously removed member is reactivated instead. `members.invite` for a person not in the binding returns `not_found`.
7. **Member removal and `family.get`.** A removed member's downloads are removed (`member_removed`), and their collaborator places on others' playlists end; tracks they added stay. Their own shared and collaborative playlists leave the family view. The impact (`if_removed` and the `members.remove` result) counts collaborations only on collaborative playlists of active owners, and lists the hidden playlists as `owned_playlists_hidden` / `owned_playlist_ids`. `family.get` shows the caller's own download counts. Only the plan manager sees every member's counts and the `if_removed` impact. A removed member gets no new records: tools act only as the active caller, and events refuse an inactive member and notify or auto-download only for active ones. A seed whose removed member has a record dated after `removed_at`, a download still on a device then, or a collaborator place is `invalid_seed`. Removed at a clock earlier than their seeded later records, a member stays removed: the later family records are dropped and reported (clock cutoff, fallback). Example (tested; also over real MCP: `examples/dataset-demo.cjs`, last stage): with the full dataset loaded at 2026-04-01, removing Sam drops and reports the same later family history as the ninth download above, and at the dataset clock Sam has no downloads and no collaborator place.
8. **Played progress, albums and auto-delete.** Played progress is stored at position 0. A fresh download of an already-played episode gets the full auto-delete window from the download time. A new follow's auto-delete applies to already-played downloads, as a settings change does. An album download is one download covering all its tracks. Devices with no Tidepool storage (earbuds, the speaker) return `unavailable` for downloads.
9. **Keeping the current plan.** `plan.preview_change` reports blocks as `allowed: false` with `blocked_by`. Confirming the plan already in effect revokes a scheduled change (`revoked_change`), so "keep Family" really keeps it. With nothing scheduled, that confirmation fails with `invalid_arguments`, as does repeating a downgrade already scheduled; neither writes an activity row.
10. **Example data.** `examples/events/` holds one example per remaining event type plus `train-fieldnotes-112-end`, `kitchen-fieldnotes-114` carries a `speaker_hint`, and `examples/policies/narrow-members.json` shows per-member narrowing. Kai has his own tablet from June; before then he listened on the kitchen speaker and in the car, under his parents' accounts.
11. **Clock cutoff and evaluation dataset** (added after plan approval, #260). Tools and events see only records dated at or before the clock (see State and time), and `data/evaluation/` delivers the 2025-2026 dataset. Before this change a seed loaded before its latest record showed its later records. Tool schemas and error codes are unchanged.
12. **History that follows the App's rules** (added after the #216 review of Nov. 28, 2026). The family's history is drawn from seeded random streams and its downloads, deletions and notices are derived from it (see Fixtures). This changes the scale the plan estimated: seven devices instead of six (Kai's tablet) and 564 sessions instead of about 200. To make the stored history agree with itself:
    - an ended follow is a record (`past_follows`, optional in the seed schema): tools and events read it as a follow between its start and end, and `follows.remove` now stores one;
    - `validateSeed` refuses a session or download before its device's registration, overlapping follows of one show, and an automatic download or new-episode notice outside the member's follows of that show (`listening.record` also refuses a session that starts before its device's registration);
    - before its stored check-in, a device reads as checked in at its latest session or completed download (it was its latest session);
    - Priya's follow of Houston We Have a Podcast has auto-download off, as her phone, offline since Oct. 31, got none of episodes 444-446; so `fieldnotes-115-publish` (episode 447) notifies her without downloading, and downloads for Sam;
    - the second family's history is drawn the same way, with auto-downloads and notices of NASA's Curious Universe.
    Tool schemas are unchanged, except that each write's `later_history_removed` now has a description, and `follows.remove` returns the same fields.
13. **Business web page** (added after plan approval; the track's reviewers require a GUI of every Environment App). The approved proposal left a GUI out of scope. `gui/` is a page for the public Web Host that uses only the Agent tools; see [Web page](#web-page). No tool, schema or business rule changed for it. Its invite form offers the people `members.list` names; the fixture's declined January invitation (item 14) is what puts Ana there.
14. **Written catalog text, release schedules and a realism check** (after the #216 re-review of Nov. 30, 2026). Track titles and episode titles and notes are written one by one (`dev/catalog-text.cjs`); episodes come out on per-show schedules with varied times, skipped weeks and early and late releases (`dev/release-schedule.cjs`); charges go through at varied times on the billing day; playlists grow over days at their authors' listening hours; no account plays two things at once; and the fixture records Priya's declined invitation to Ana in January 2026. The second family's Up Next is dated the morning its newest episode came out, as it holds that episode. `tests/realism.cjs` checks all of it (see Evaluation dataset). Tool schemas, business rules and the storage facts of the three example requests are unchanged.

15. **A real catalogue** (after the #216 re-review of Dec. 9, 2026, and the reviewer's answer of Dec. 12). Artists, releases and tracks come from MusicBrainz and episodes from four public feeds; real records play the proposal's parts under its IDs; the family stays synthetic. See [Real data](#real-data) for the sources, the real share, the parts table and the departures from the approved text (facts-only episode notes without chapters, a 34:29 episode where the proposal says 52 minutes, four synthetic shows). The contract changes are all additive:
- an optional `album_type` on albums and in the catalogue views;
- an episode `number` that may be null (an episode whose feed gives no number has none);
- an optional `artist_credit` on albums and tracks (MusicBrainz's credit where it reads otherwise than the artist's name), which every catalogue, library and playlist view carries;
- `offset` on `catalog.search`, `shows.get_episodes`, `history.list` and `notifications.list`, with `total` in each output, so a client pages to a list's last item (the web page's "Show more").
- `context_id` on each `history.list` session: the show or album it belongs to, so a client shows its picture without reading every item. The written catalogue text of item 14 now covers only the four synthetic shows. Pictures are portraits of the real artists (see Web page).

## Package map

| Path | Contents |
| --- | --- |
| `app.json`, `package.json`, `service.cjs`, `plugin.cjs` | Manifest, commands, provided launcher, hook exports |
| `tools.json` | The 33 Agent tools with input/output schemas |
| `src/model.cjs` | `validateSeed` and the session, episode and track checks shared with events |
| `src/catalog.cjs` | Catalog lookups, item views and search |
| `src/account.cjs` | Caller identity, member authority, derived download state, `settle`, activity rows and notices |
| `src/billing.cjs` | Periods, invoices, payment-due state, slots, and the shared preview/confirm rules |
| `src/rules.cjs` | Transitions shared by tools and events (playlist operations, collaborators, download reservation) |
| `src/visible.cjs` | Clock cutoff: the data as of the run clock, and the record-by-record merge of writes and events |
| `src/operations.cjs` | Agent tool handlers |
| `src/events.cjs` | The seven event handlers |
| `src/domain-utils.cjs`, `src/diagnostics.cjs` | Shared helpers (errors, time arithmetic) and the optional diagnostics adapter (IDs and counts only) |
| `schemas/` | Seed, event and state schemas plus the shared dataset/catalog contracts |
| `gui/` | The business web page: `index.html`, the controller `src/app.js` and the compatible reviewer renderer `src/view.js` |
| `contribution/` | Contribution declaration, the web page declaration (`gui.json`), dataset provenance, empty asset catalog |
| `fixtures/` | Minimal seed (Priya), binding with all four family accounts, policies, clock |
| `data/evaluation/` | The 2025-2026 evaluation dataset: seed, binding, policies, clock and its own `dataset.json` |
| `data/real/` | The parsed snapshot of the real catalogue (`music.json`, `podcasts.json`), every record with its source and licence; the monthly top-up's need and picks (`topup-need.json`, `top-up.json`) |
| `evidence/data/record-kinds.md` | The env-real-data skill's record-kind table (written by `dev/coverage-report.cjs --record-kinds`) |
| `evidence/layout/` | The layout comparison with the original platforms (`README.md` there) |
| `examples/` | App-only example, the approved event, event examples, a narrowing policy, task data for Leila, real-MCP walkthrough, real-MCP dataset demo, the web page launcher (`web.cjs`) |
| `tests/` | Business tests, App-only harness, history consistency checks (`history-checks.cjs`), realism checks (`realism.cjs`, also a command: `node tests/realism.cjs [seed.json]`), verifier cases, schema validator, the browser acceptance test (`browser.cjs`) |
| `dev/` | Maintainer scripts (`import-real-catalog.cjs` reads the real sources into `data/real/`, `real-catalog.cjs` maps them to records and parts, `real-sources.cjs` declares the sources, and `dated-records.cjs` counts dated records the same way for the dataset builder and the coverage report; `collect-pictures.cjs` and `check-pictures.cjs` fetch and check the Commons photographs in `gui/public/img/`, `pictures/originals.cjs` records each crop's Commons original and the accounts' deletion requests, and `pictures/` holds the screening rules (`screen.cjs`), the files refused on review, the reviewed accounts (`accounts.json`) and each picture's reviewed description; `catalog-text.cjs` holds the synthetic shows' written episode titles and notes, `release-schedule.cjs` their release times, and `download-history.cjs` derives downloads, auto-deletes and notices, all shared by the fixture and dataset builders). They regenerate the schemas, `tools.json`, fixtures, task data and dataset counts byte for byte (`npm run build:contracts`, `npm run build:fixtures`), build the evaluation dataset (`npm run build:dataset`) and report its coverage (`npm run dataset:coverage`). The verifier does not run them; the business tests check the dataset's counts and hash. |

## Limitations

- Metadata, listening records and account controls only: no audio playback or other media. The web page shows Wikimedia Commons photographs (portraits of the real artists and photographs for the shows; see Web page), stored in the App and credited on its Picture credits page; Resources are not used.
- The real catalogue is a snapshot read on 2026-12-14 (`data/real/`); episodes the feeds publish later, and later MusicBrainz edits, are not in it.
- One signed-in family member per App instance. Each member's account is a separate instance loaded with the same family seed; family state does not sync between instances, one member's writes are not visible in another member's instance, and Infra applies each event to the instances that should observe it.
- Billing is a fixed monthly calendar from the billing anchor with integer-cent prices; there are no taxes, refunds, payment methods or currency conversion.
- No recommendations, generated mixes, audiobooks, lyrics, live audio, podcast hosting or paid podcast subscriptions.
- Search matches the start of words (case- and accent-insensitive); there is no ranking or stemming.
- The web page is a local page for one signed-in member on the loopback Web Host: no sign-in, audio playback or reviewer console, and it cannot switch members (each member is a separate run). It shows times in the family's zone, which it infers from the billing calendar, and no clock, because no tool returns the run's clock.
