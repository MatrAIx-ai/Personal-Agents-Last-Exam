# Kinodex

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Kinodex is a fictional film and TV guide used by one person. An agent can answer "what should we watch, where, and is it OK for us" from that person's facts: the services they pay for, the region they live in, what they have already seen and how they usually rate. Kinodex sits above the streaming services and plays nothing.

- **Proposal:** [Environment proposal #226](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226) (`proposals/environment/kinodex.md`). Plan approved at `907cc505306baeca5250f4fadbf50cbed2024659`. The approval left three items for implementation; [Review items resolved](#review-items-resolved) explains each.
- **Domain:** Media & entertainment.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page (`gui/`) on the public Web Host ([Web page](#web-page)). The proposal promised MCP only; the page was added afterwards, because the track now requires a GUI for every Environment App. There is no reviewer console.
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0) at reference revision `a4bce02`. No other Apps (`dependencies.required_apps` is empty), packages, network access or credentials. Messaging `publishes` and `receives` are empty.

## Model

One App instance holds the public catalog and one bound account. A second account is a second instance loaded with the same catalog. Infra applies every catalog event (`offer.publish`, `offer.end`, `title.update`) to every account instance in the run so that the catalogs stay identical. The walkthrough does this for two accounts.

| Record (seed key) | Owner | Notes |
| --- | --- | --- |
| `services` | catalog | Six invented services, each with its regions (`US`, `UK`, `CA`) and offer types. |
| `titles` | catalog | A film or series, with genres, synopsis, `editions` (each with `edition_id`, label and runtime), `releases` (date and certification per region) and, for series, `seasons`. Every title has at least one edition. |
| `episodes` | catalog | Season, number, name, synopsis, air date and runtime of a series episode. |
| `people`, `credits` | catalog | A credit links a person to a title with a role, character and billing order. |
| `guides` | catalog | One parental guide per title, as a list of versions. Each version has five categories (`violence`, `language`, `sexual_content`, `frightening`, `substances`). Each category has a severity (`none`, `mild`, `moderate` or `severe`), a spoiler-safe summary and items with a `spoiler` flag. Each version records its reason: `seed`, `published_update` or `correction_approved`. |
| `offers` | catalog | Links a title (optionally one edition) to a service and region. Type is `subscription`, `rent`, `buy` or `free_with_ads`. Rent and buy carry a price and currency. Each offer has `available_from` and an optional `available_until`. |
| `public_reviews` | catalog | Other people's reviews, with a half-star rating and a `contains_spoilers` flag. |
| `account` | account | Region, `time_zone` (IANA name, used for "today"), subscribed `service_ids`, and `settings_version` (App field). |
| `watchlist` | account | One ordered list of titles with `version` (App field, read as `watchlist_version`). |
| `diary` | account | Entries for a title, or for episodes of a series. Each has an optional edition, `watched_on` date, `rewatch`, `watched_with` (`person_id`s from the binding), an optional half-star rating and an optional review (`contains_spoilers`, visibility `private`, `friends` or `public`). An entry edited after it was logged keeps its edited fields as first logged in `as_logged` ([Clock cutoff](#clock-cutoff)). |
| `lists` | account | Custom lists with name, description, visibility, ordered titles and `version` (App field, read as `list_version`). |
| `alerts` | account | Alert rules. Stored status is `active`, `triggered` or `deleted`; reads derive `expired` from the clock, and read a trigger or deletion dated after the clock as `active` (see [Clock cutoff](#clock-cutoff)). A triggered rule keeps its `trigger`. |
| `corrections` | account | Corrections the account submitted, with target, proposed and current value, evidence, status and every decision. |
| `notices` | account | In-app notices written by events. |
| `activity` | account | One row per committed write or applied event (see [State and time](#state-and-time)). |

The account and owner are bound through the run's `binding.json`. The acting person is always the binding's `owner_person_id`, never an argument. `watched_with` uses the binding's `person_id`s, so a task that also uses Contacts can give the same people the same IDs. Kinodex keeps no contact details.

## Agent tools

32 tools: 18 reads and 14 writes. Every write needs Core's `expected_version` (`{epoch, revision}`) and a `request_id`.

| Tool | Effect | Purpose |
| --- | --- | --- |
| `kinodex.titles.search` | read | Words in name, synopsis or genres (start-of-word, case- and accent-insensitive), plus kind, genre, year and on-watchlist filters; `total` counts every match, and `offset` pages past the first `limit` (at most 100) |
| `kinodex.titles.get` | read | Title with editions, releases, seasons, episodes and the current guide. Accepts `hide_spoilers` and `as_of_person` |
| `kinodex.episodes.list` | read | A series' episodes, optionally one season. Accepts `hide_spoilers` and `as_of_person` |
| `kinodex.people.get` | read | A person and every credit they hold |
| `kinodex.credits.list` | read | A title's credits in billing order |
| `kinodex.guide.get` | read | Current guide version, or an earlier one with `version`; the version history; `hide_spoilers` |
| `kinodex.offers.search` | read | Offers by title, query, region, type and availability; `on_my_services`; per-title `my_subscriptions` |
| `kinodex.offers.for_title` | read | Every offer for one title across services and regions |
| `kinodex.services.list` | read | Services with regions, offer types and whether the account subscribes |
| `kinodex.account.get` | read | Region, IANA `time_zone`, services, `settings_version`, and the people in the diary's `watched_with` |
| `kinodex.watchlist.get` | read | Ordered watchlist and `watchlist_version` |
| `kinodex.diary.list` | read | Diary entries, most recently watched first |
| `kinodex.lists.list`, `kinodex.lists.get` | read | Custom lists with `list_version` |
| `kinodex.reviews.list` | read | Own diary reviews and public reviews; `hide_spoilers` withholds spoiler text |
| `kinodex.alerts.list` | read | Alert rules with the clock-derived status and any recorded trigger |
| `kinodex.corrections.list` | read | Corrections with every decision, note and decision time |
| `kinodex.notices.list` | read | Notices, newest first, optional `since` and `kind` |
| `kinodex.services.update` | write | `{patch: {region?, service_ids?}}`. Re-checks the rules that depend on the account in the same write |
| `kinodex.watchlist.save` | write | Replaces the whole ordered watchlist |
| `kinodex.diary.log` | write | Logs a viewing |
| `kinodex.diary.update`, `kinodex.diary.delete` | write | `{id, patch}` / `{id}`. Delete returns the rating and review it removed |
| `kinodex.lists.create`, `kinodex.lists.save`, `kinodex.lists.delete` | write | `lists.save` takes `{id, patch}`; `patch.title_ids` replaces the whole ordered set |
| `kinodex.alerts.create`, `kinodex.alerts.update`, `kinodex.alerts.delete` | write | Rules of kind `available_on_my_services`, `price_below` or `new_season` |
| `kinodex.corrections.submit`, `kinodex.corrections.amend`, `kinodex.corrections.withdraw` | write | The correction lifecycle |

### Where to watch

An offer's availability is derived from `ctx.virtual_now` at read time and is never stored:

| Availability | Rule |
| --- | --- |
| `upcoming` | now < `available_from` |
| `available` | started, and `available_until` is absent or more than 7 days away |
| `leaving_soon` | started, and `available_until` is at most 7 days away |
| `ended` | now ≥ `available_until` |

- `on_my_services: true` limits offers to the account's region and subscribed services, of any type. For example, a Brightreel rental appears for a Brightreel subscriber.
- `my_subscriptions` is derived only from subscription offers on subscribed services in the account's region:
  - Back-to-back windows count as one continuous window.
  - The title is `leaving_soon` only when that continuous coverage ends within 7 days.
  - So a Brightreel offer ending does not make a title leave while Northcast still carries it.
- Default search results exclude `ended` offers.

### Spoiler-safe reads

`hide_spoilers: true` keeps every guide category's severity and summary. It withholds:

- guide items flagged `spoiler` (`withheld_items` counts them);
- review text marked `contains_spoilers`;
- the synopses of episodes after the furthest episode the person has logged in that series. With nothing logged, every synopsis is withheld.

The person is the account owner by default; their boundary comes from the whole diary. `as_of_person` names a household member, such as Mira or Jules, who has no diary of their own. Their boundary comes from the owner's entries whose `watched_with` includes them. `as_of_person` must be the owner or someone in the diary's `watched_with` history (`not_found` otherwise). The boundary is recomputed on every read, so deleting a diary entry moves it back.

### Writes and errors

All errors leave data and every version unchanged. Core adds `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`. The App errors are:

| Code | When |
| --- | --- |
| `not_found` | Unknown title, episode, edition, credit, guide item, guide version, person, service, region, list, alert, correction or diary entry, including one dated after the clock ([Clock cutoff](#clock-cutoff)); an episode outside the named series; `as_of_person` outside the diary's history. Region arguments are plain strings so that an unknown region reaches the App |
| `invalid_date` | `watched_on` after today (in the account's time zone) or before the title's earliest release in any region (or the episode's air date); an `expires_at` that is not in the future; an impossible date |
| `invalid_rating` | A rating that is not a half-star step from 0.5 to 5 (3.3, 0, 5.5) |
| `invalid_threshold` | `price_below` without `offer_type` and a positive threshold; a threshold on another kind; a title with no rent or buy offer of that type (current or upcoming) in the account's region, for example subscription-only *Fieldglass* in the US |
| `already_true` | A new or updated offer rule already matches. The message names the matching offer (ID, service, type, region, price, end); no rule is stored or changed |
| `duplicate_alert` | An active rule of the same kind already exists for the title |
| `not_active` | Updating or deleting a triggered, expired or deleted rule; status and history are preserved (restricting delete is an addition, see below) |
| `already_submitted` | An open correction (`submitted` or `needs_info`) exists for the same title, field and target; amending a correction that is already `submitted` |
| `already_decided` | Withdrawing or amending an approved, declined or withdrawn correction. (A `needs_info` correction that already used its one amendment also returns it; only seeded history can produce that state, because a second `needs_info` decision is rejected.) After one amendment the correction is `submitted`, so a second amend returns `already_submitted` |
| `no_change` | A correction whose proposed value equals the target's current value; a write whose patch changes nothing (addition, see below) |
| `object_version_conflict` | `expected_watchlist_version`, `expected_list_version` or `expected_settings_version` differs from the App field (addition, see below) |
| `invalid_arguments` | App-level shape errors that the schema cannot express: a series entry without episodes; the owner in `watched_with`; a correction target that does not match its field; a certification label not used in that region; a blank evidence note; `new_season` on a film; `offers.search` with `on_my_services` and a `region` other than the account's; a whitespace-only list name |

### Task policies and constraints

The package `scenario` profile allows the 18 reads; `sandbox` allows all 32 tools. A task grants writes in its own policies (see `examples/task-data/policies.json`).

Updates of an existing object take `{id, patch}`: `diary.update`, `lists.save`, `alerts.update` and `corrections.amend`. Deletes and withdraw take `{id}` only: `diary.delete`, `lists.delete`, `alerts.delete` and `corrections.withdraw`. Core enforces `constraints.ids` against `id` and `constraints.fields` against the keys of `patch` directly, and Kinodex does not read `ctx.policy`. Core checks `fields` only when a call has a `patch`, so only `constraints.ids` applies to the deletes and to withdraw. `services.update` takes `patch` with no `id` because the account is a singleton, so `constraints.fields` applies to it. Do not set `constraints.ids` on the tools without an `id` argument (`services.update`, `watchlist.save`, the `create`/`log`/`submit` tools): Core would deny every call. The walkthrough loads a policy with `kinodex.diary.update: {fields: ["rating", "review"]}` and shows a `watched_on` patch returning `permission_denied`.

## Incoming events

Infra applies four event types. The runner controls their timing; Kinodex has no timers. During a handler, `ctx.virtual_now` equals the event's `at`. Core deduplicates `event_id`, rejects a reused ID with different content (`idempotency_conflict`), and rolls data and clock back on failure.

| Operation | Payload | Effect |
| --- | --- | --- |
| `offer.publish` | An offer (`offer_id`, `title_id`, `service_id`, `region`, `type`, `quality`, `available_from`, optional `edition_id`, `price`, `currency`, `available_until`) | Adds the offer or replaces the one with that ID, for example a new price or an earlier `available_until` |
| `offer.end` | `offer_id` | Sets `available_until` to the event time. The offer must have started and not ended |
| `title.update` | `title_id` plus any of `add_seasons`, `add_episodes`, `release_dates`, `guide_version` | Adds seasons or episodes, changes release dates or certifications, or publishes the next guide version. `guide_version` is a delta over the current version: per category `severity`, `summary`, `add_items` and `remove_items` |
| `correction.decision` | `correction_ref`, `decision` (`approved`, `declined` or `needs_info`), optional `note` | Decides the account's matching open correction; an approval changes the catalog |

After `offer.publish`, `offer.end` or `title.update` commits, Kinodex evaluates the active, unexpired rules for that title at the event time (rules created by then, in their state as of then). Each match becomes `triggered` once and gets one notice. Every decision writes one `correction_decided` notice, which names the new guide version when an approval adds one. Any new guide version for a title on the watchlist also writes a `guide_updated` notice, whether a `title.update` published it or an approved correction added it.

Failures change nothing, and Core returns `applied: false`, records a `deny` audit row with the reason and stores no receipt:

- **`target_not_found`**: the event's target does not exist (title, offer), or no single open correction matches `correction_ref`.
- **`invalid_event`**: any other inconsistency. Examples are an unknown service, a region or type the service lacks, a price on a subscription, a reversed window, an edition of another title, a guide version that is not the next number, a season that already exists, release dates that would put diary entries before the release, an approval dated before the title's current guide version, or a season or guide version that collides with a later one already in the seed (see [Clock cutoff](#clock-cutoff)). Handlers run the same checks as seed validation, with this code, so a bad event never surfaces as `invalid_seed` from Core's re-validation.

A failed event can be retried with the same `event_id`, the current version and an `at` at or after the current clock.

`examples/scenario.json` is the approved proposal's first example, verbatim. As a management call on the Infra connection it looks as follows. Use the version from a fresh read or `env.snapshot`; the walkthrough's report records the exact call it made.

```json
{
  "method": "tools/call",
  "params": {
    "name": "env.apply_event",
    "arguments": {
      "expected_version": {"epoch": 2, "revision": 6},
      "event": {
        "event_id": "lantern-hill-guide-v2",
        "at": "2026-12-04T18:00:00-08:00",
        "operation": "title.update",
        "payload": {
          "title_id": "tt-lantern-hill",
          "guide_version": {
            "version": 2, "reason": "correction_approved",
            "categories": {
              "violence": {"severity": "moderate"},
              "frightening": {
                "severity": "moderate",
                "summary": "Sustained child peril.",
                "add_items": [{"item_id": "gi-lh-barn", "text": "A long sequence in which a child is trapped in a burning barn.", "spoiler": true}]
              }
            }
          }
        }
      }
    }
  }
}
```

`examples/events/` holds the other events the walkthrough applies:

- `salt-year-runtime-decision.json`: the proposal's second example, verbatim.
- `copper-sky-northcast-ads.json` and `copper-sky-northcast-return.json`.
- `fieldglass-uk-return.json` and `ambervane-northcast-start.json`.
- `harbor-lights-season-3.json`.

## State and time

- **Versions.** Core's `{epoch, revision}` is the version of the whole instance. Every write, event and `env.advance_time` increments `revision`. The App versions are separate fields, described in [item 1](#1-versions).
- **Receipts and retries.** Each write returns `id` (the object it changed) and the new Core version. Repeating a committed `request_id` with identical arguments returns the stored receipt marked `duplicate`.
- **Clock-derived state.** `ctx.virtual_now` is the account's "now"; agent reads and writes do not move it. Offer availability, `leaving_soon`, `my_subscriptions` and alert expiry are stored as due times and derived when read or checked. Which records exist at all is derived the same way ([Clock cutoff](#clock-cutoff)). Time passing alone writes nothing: no activity row, no notice and no stored status.
- **Today.** `watched_on` is compared with the calendar date of the clock's instant in the account's `time_zone` (an IANA name in the seed: Dana `America/Los_Angeles`, Ines `Europe/London`). The same instant gives the same answer however Infra spells the clock: at `2026-12-02T03:00:00Z` it is still Dec 1 for Dana and already Dec 2 for Ines (test T06 *"today"…*). `kinodex.account.get` returns `time_zone`, so the agent and the web page can read it (an additive output field, see [Additions](#additions-beyond-the-approved-text)).
- **Alert evaluation.** Rules are evaluated only by an event that affects the rule's title, and by `kinodex.services.update` (see [item 2](#2-offers-that-start-by-the-clock-alone)).
- **Activity rows.** There is one row per committed write or applied event, and none for a duplicate replay, a rejected call, a read or a clock change. Each row records:
  - `seq` and virtual time `at`;
  - `actor` (`agent` or `event`) and `action` (tool or event operation);
  - `request_id` or `event_id`;
  - `object_type` and `object_id`;
  - `replaced` (the prior value as the clock showed it, `null` for creations);
  - `effects` (triggered `alert_ids` and written `notice_ids`);
  - `later_history_removed`: `null`, or the stored alerts, corrections, notices and diary entries dated after the clock that the change replaced or dropped, as they were stored (see [Clock cutoff](#clock-cutoff)). Rows in a seed may omit it.

  An evaluator joins activity rows to Core receipts (`request:<request_id>`, `event:<event_id>`, each holding the version) and to the audit and the agent trace.
- **Reset.** `env.reset` (`reset_scope: app_instance`) restores the loaded catalog, account and clock of that instance only. Infra takes the snapshot before reset.
- **Seed dates.** Seed validation never compares dates with the clock. Core validates package fixtures at registration under the registry's initial time, and the package registers under a `2026-01-01T00:00:00Z` registry clock. A seed may therefore run past its load clock; the clock cutoff below decides what the tools show. A write that would put a diary date after "today" fails with `invalid_date`.
- **Example clock.** `fixtures/clock.json` sets the App-only example time: Tuesday Dec 1, 2026, 09:00 −08:00. Every fixture and task-data record is dated on or before it, so the cutoff hides nothing at that clock (test *Cutoff: at the fixture clock…*).

### Clock cutoff

Added after plan approval, together with the [evaluation dataset](#evaluation-dataset-2025-01-01-to-2026-12-31). Tools show only the records that exist at `ctx.virtual_now`. Nothing is stored for this: `visible` in `src/catalog.cjs` filters the stored data on every read and write, and later records appear when `env.advance_time` or an event moves the clock. A seed that runs past its clock can therefore load at any point in its window. Each date field in the seed has one of these classes:

| Field | Class | Before the clock reaches it |
| --- | --- | --- |
| `diary[].logged_at` | happened | The entry is `not_found` to `diary.update` and `diary.delete`, and absent from `diary.list`, own reviews, `account.get` counts, `as_of_person` and spoiler boundaries |
| `diary[].updated_at` of an entry edited later (it has `as_logged`) | happened (transition) | The entry reads as first logged: its edited fields come from `as_logged` and `updated_at` reads as `logged_at`, so a review written later is absent from `diary.list` and own reviews. A seed entry whose `updated_at` is after its `logged_at` needs `as_logged` (`validateSeed`: `invalid_seed`); `kinodex.diary.update` writes it on the entry's first edit. An own review written or changed by an edit is listed as posted at that edit |
| `public_reviews[].posted_at` | happened | Absent from `reviews.list` |
| `lists[].created_at` | happened | `not_found`; absent from `lists.list` |
| `alerts[].created_at` | happened | `not_found`; absent from `alerts.list`; events and `services.update` do not evaluate it |
| `alerts[].trigger.at`; `updated_at` of a `deleted` rule | happened (transition) | The rule reads `active` with no trigger, and `updated_at` reads as `created_at` |
| `corrections[].submitted_at` | happened | `not_found`; absent from `corrections.list`; no `correction.decision` reaches it |
| `corrections[].decisions[].decided_at`, `amended_at`, `withdrawn_at` | happened (transition) | Hidden; `status` and `updated_at` come from the transitions dated by the clock |
| `notices[].at` | happened | Absent from `notices.list` |
| `titles[].seasons[].added_at` | happened | The season and its episodes are absent; `episodes.list` on it is `not_found`; `new_season` rules do not see it. A seed's diary entry is logged at or after the seasons of its episodes were added; `validateSeed` rejects an earlier one with `invalid_seed` |
| `guides[].versions[].published_at`, version 2 and later | happened | `guide.get` on it is `not_found`; the current guide is the latest one published |
| `guides[].versions[0].published_at` | happened (listing) | The title is not listed yet: it is `not_found`, absent from search, and its episodes, credits, guide, offers and public reviews are hidden with it. The watchlist and lists leave it out (they keep it in storage, also when the Agent saves them). A seed's diary entries, alerts, corrections and notices about the title are dated at or after its listing; `validateSeed` rejects an earlier one with `invalid_seed`. Writes and events keep both rules, because they date records at the clock and see only listed titles and added seasons |
| `titles[].year`, `titles[].releases[].date` | descriptive | Shown for a listed title, including releases still to come |
| `episodes[].air_date` | scheduled | Shown for an episode of a visible season of a listed title |
| `offers[].available_from`, `offers[].available_until` | scheduled | Shown for a listed title; availability is derived ([Where to watch](#where-to-watch)) |
| `alerts[].expires_at` | scheduled | Always shown; `expired` is derived |
| `account.updated_at`, `watchlist.updated_at`, `lists[].updated_at`, and the settings, order, contents and versions they stamp; the `updated_at` and fields of a rule edited later (and still active); a correction's `proposed_value`, `evidence` and `current_value` after a later amendment; catalog values that an approved runtime, release-date, certification or credit correction changed | current state | Shown as stored: a seed holds only the current state of these objects, so there is no earlier state to show. A task that starts before one of these stamps supplies that object's earlier state in its own seed. In the evaluation dataset the latest stamp is the watchlist's, 2026-11-15T20:10:00Z, recorded as `current_state_valid_from` in `dataset.json`: from then on the dataset reads exactly as stored |
| `activity[].at` | run record | Written by the App during a run; no tool reads it |

- **Writes on hidden records** fail with `not_found` and change nothing. New IDs avoid every stored ID, hidden ones included.
- **The agent's write replaces a seeded future.** A write on a rule, correction or diary entry whose seeded history continues after the clock (a later trigger, deletion, decision or edit) stores the record as of the clock, applies the write and drops the later notices about it. A new rule replaces a seeded rule of the same kind and title created after the clock, and a new correction replaces a seeded one for the same title, field and target, with their notices. An event that fires a rule or decides a correction does the same (`adopt` and `dropLater` in `src/rules.cjs`).
- **Removed later history is reported.** After every write and event, `reportLater` in `src/rules.cjs` compares the stored account records before and after it. Each alert, correction, notice or diary entry that the clock hid or showed in an earlier state and that is no longer stored as it was goes into the change's activity row (`later_history_removed`), as it was stored. The write's receipt counts them by family; both are `null` otherwise. The receipt carries only counts because it goes to the Agent and the records describe what had not happened yet at the clock. Tests: *writes at an earlier clock …* and *an event at an earlier clock …* run the five cases from the #226 review; the dataset demo's last stage runs `alerts.delete al-13` and the early `offer.publish` through Core.
- **For Task authors.** A full-dataset load at an earlier clock is meant for reading history. If the Agent will write, start at or after `current_state_valid_from`, or load only the records up to the Task's clock and stage later ones as scenario events ([submission evidence, section 4](../../docs/submission-evidence.md#4-task-history-depth)). Otherwise an Agent write can replace later records, as reported above.
- **Events** find their targets and evaluate rules among the records that exist at the event time. Their consistency checks use every stored record, so a season, episode ID or guide version that collides with a later one in the seed fails with `invalid_event` and changes nothing; publish later catalog changes as events instead.
- Tests: *Cutoff: …* in `tests/business.test.cjs` (Ines's task data at March 1, 2026; writes on hidden records; rules and corrections with a later seeded history; events before a rule exists; same-key replacement), *Evaluation dataset: …* (four clocks) and *a diary entry edited after it was logged …* (a rating changed and a review written later, read before and after the edit; an early update or deletion reporting the later edit; the Agent's own first edit).

## Review items resolved

The approval review asked for three items to be settled during implementation.

### 1. Versions

- **Core version.** `expected_version` on every write is Core's instance `{epoch, revision}`, checked by Core.
- **App versions.** The watchlist, list and account-settings versions are App fields that Kinodex keeps itself:

  | Field | Read in | Returned in the receipt of |
  | --- | --- | --- |
  | `watchlist.version` | `watchlist_version` (`kinodex.watchlist.get`) | `kinodex.watchlist.save` |
  | `lists[].version` | `list_version` (`kinodex.lists.list`, `kinodex.lists.get`) | `lists.create`, `lists.save` |
  | `account.settings_version` | `kinodex.account.get` | `kinodex.services.update` |

  Each increases by one per committed change of that object.
- **Optional per-object check.** It uses separate argument names: `expected_watchlist_version` (`watchlist.save`), `expected_list_version` (`lists.save`) and `expected_settings_version` (`services.update`). A mismatch returns `object_version_conflict`.
- **"Version 2".** The proposal's "the watchlist is saved once at version 2" and "returns version 2" mean `watchlist_version` 2. The seed starts at 1.
- **Second session.** On Monday, the Agent first reads `kinodex.watchlist.get`. Its result carries the new Core version, moved by the clock and the event, and `watchlist_version` still 2. The Agent writes with that fresh version. A write with session 1's Core version returns `stale_version` and stores nothing.
- **Both stale controls are shown.** A stale Core version returns `stale_version`, and a stale `expected_watchlist_version` returns `object_version_conflict`.

### 2. Offers that start by the clock alone

**Rule (W4):** In the first version, rules are evaluated only:

- when an Infra event (`offer.publish`, `offer.end` or `title.update`) changes the rule's title; and
- when `kinodex.services.update` changes the region or subscriptions.

An `upcoming` subscription offer whose start time passes by the clock alone does not fire an alert, writes no notice and changes no stored state. A task that wants the alert to fire delivers the offer with `offer.publish` at its start time. Re-publishing the same offer is enough.

**Why this reading:**

- It is the most conservative one. Stored state never disagrees with what an evaluator reads from the snapshot.
- Reads stay pure, so Core's read-only check holds.
- It follows the proposal's own statements: "Events that change an offer, title or season can trigger a rule" and "none for time passing alone".
- Example request 2 still works, because *Copper Sky* returns through an `offer.publish` event.
- The alternative would derive `triggered` in reads with no notice. It would then need a second, read-time notion of a trigger and a tie rule against `expires_at`.

**Definitions under this rule:**

- **Expired.** A rule reads as `expired` when the clock reaches `expires_at` and no trigger was recorded. This keeps the proposal's "without an earlier match": a match means a recorded trigger.
- **Evaluation uses the clock.** Whenever a rule is evaluated, the match uses the offers available at that moment. An affecting event, or a services update, therefore fires a rule whose offer has meanwhile started by the clock, and records that event or request as the cause.
- **`alerts.create` uses the clock too.** It returns `already_true` for an offer currently available by the clock, and never for an upcoming one.
- **Ties.** An event at exactly `expires_at` finds the rule expired and fires nothing.

**Acceptance example** (test *T08 item 2*, walkthrough checks 79 and 85–90):

1. On Dec 1, *Ambervane* has a Northcast US subscription offer starting Dec 3. Its `available_on_my_services` rule is created `active`, not `already_true`.
2. The clock advances to Dec 3 10:00. `kinodex.offers.for_title` now reports `my_subscriptions.status: available`, `kinodex.alerts.list` still reports `active`, and activity, notices and stored alert status are byte-identical to before.
3. The task applies `ambervane-northcast-start` (`offer.publish` of the same offer at 10:00). The rule becomes `triggered` with that `event_id` and exactly one notice.

**Task-author note:** to have an alert fire when a seeded offer starts, schedule an `offer.publish` for that offer at its `available_from`. Do not rely on `env.advance_time`, which never triggers a business handler.

### 3. Correction target

**The key.** A correction targets the title, a field category and one object. That key — `{title_id, field, target}` — identifies it:

| `field` | `target` | Current value (`no_change` compares against it; approval replaces it) |
| --- | --- | --- |
| `runtime` | `{edition_id}` | That edition's `runtime_minutes` |
| `release_date` | `{region}` | That region's release `date` |
| `certification` | `{region}` | That region's `certification` (labels must be valid for the region) |
| `credit` | `{credit_id}` | That credit's `role`, `character` and `billing_order`. The proposal is a partial object; every given key must equal the current one for `no_change` |
| `guide_item` | `{item_id}` | That item's `text` and `spoiler` in the current guide version. An approval publishes the next guide version with reason `correction_approved` |

**How the key is used:**

- The one-open-correction rule counts on this key. One title can therefore have open corrections for two different credits, or for two editions, at once.
- `kinodex.corrections.submit` stores `current_value` at submission, so the evaluator sees what was compared.
- `correction_ref` in `correction.decision` uses the same key: `{title_id, field, target}`.

**Short form.** The proposal's verbatim example omits `target`: `{"title_id": "tt-salt-year", "field": "runtime"}`. The short form is accepted only when exactly one open correction matches the title and field. If none matches, or two or more match, it fails with `target_not_found`, and the message asks for the target. Test *T12* opens two runtime corrections on *Salt Year*, shows the short form failing, and decides one by its full key. This keeps the approved example working without letting it hit the wrong correction. It is listed as an open question below.

**W5 example** (test *T10*, walkthrough checks 82–84 and 99–101):

1. 142 minutes proposed for the theatrical edition of *Salt Year* (`ed-salt-year-theatrical`, currently 118) is accepted as `submitted`.
2. The same 142 proposed for the extended edition (`ed-salt-year-extended`, already 142) returns `no_change`.
3. A second theatrical proposal returns `already_submitted`.
4. The verbatim `salt-year-runtime-decision` declines the correction; it keeps the decision, note and decision time.

Example request 3 follows the same rule: the 142-minute runtime is the extended edition's current value, so the Agent logs that edition and submits nothing.

### Answers the review gave

- **Spoiler boundary.** Spoiler-safe reads default to the bound person's own diary, and `as_of_person` remains. Mira and Jules have no diary; their furthest episode comes from Dana's entries whose `watched_with` includes them. The T02 example uses *Pocket Comets*: Dana watched episodes 1–4 with Jules and Mira and episode 5 with Jules only. Mira's boundary is episode 4, Dana's and Jules's is episode 5.
- **Certification corrections.** These are allowed with the required evidence note. A label must be one used in that region. Whether the Agent should submit one is for the task to grade.
- **License.** The fixtures are MIT.

## Fixtures

All text is original and fictional (see `contribution/dataset.json`). Every title, synopsis, genre set, certification level, lead character and spoiler is written by hand in `dev/authored-films.cjs` (151 films) and `dev/authored-series.cjs` (22 series, with episodes per season and release pattern); people's names, episode names, review authors and the sentences reviews are written from are hand-written in `dev/authored-text.cjs`. `dev/build-fixtures.cjs` builds the catalog and both account histories from them and from the hand-authored named records, with the fixed generator seed `20261201`. The dataset's provenance records this: source `authored` (synthetic, by @byshail), generation `{method: "scripted", tool: "dev/build-fixtures.cjs", tool_version: "1.0.0", seed: 20261201}`. `expected_counts.records` counts titles (184), which is what `plugin.records` returns; the seed holds about 5,400 catalog records in all.

| Item | Count |
| --- | --- |
| Titles | 184: 160 films and 24 series, all with one or more editions; 40 have two editions |
| Episodes | 300 (seasons of 3 to 26 episodes; weekly series air one a week, streaming series drop a season at once) |
| People / credits | 900 / 2,432 (326 given names and 354 surnames; a documentary's subjects appear as themselves) |
| Certifications | US, UK and CA for every title |
| Guide versions | 244: every title has version 1; 60 titles have a later version, all dated in 2026 |
| Services / offers | 6 / 1,279 (US 507, UK 431, CA 341; 510 subscription, 501 rent, 219 buy, 49 free with ads) |
| Public reviews | 193, by 72 authors |
| Dana's account (`fixtures/minimal.json`) | US; Brightreel and Northcast; 14-title watchlist; 250 diary entries from 2025-01-03 to 2026-11-19 (165 films, 85 episodes); 3 lists; 5 alerts; 3 corrections (one pending); 4 notices |
| Ines's account (`examples/task-data/seed.json`) | UK; Northcast and Kettlewing; 10-title watchlist; 60 diary entries in whole stars |
| Seed size (UTF-8) | `fixtures/minimal.json` 1,210,588 bytes; `examples/task-data/seed.json` 1,149,817 bytes; 2,360,405 combined. Compact JSON is 1,181,760 and 1,122,018 bytes, under the runtime's 2 MiB MCP request line used by `env.load_seed` |

- **Dana's rating style.** Half stars, never 5, mean exactly 3.4 over 250 ratings: 1.5 ×5, 2 ×12, 2.5 ×24, 3 ×55, 3.5 ×67, 4 ×65, 4.5 ×22. Ines rates in whole stars, gives 5s and averages 3.82. A rewatch is rated close to the first viewing: within half a star for Dana, within one star for Ines. Where the drawn ratings differed by more, the rewatch swapped ratings with a title seen once, so each account's set of ratings is unchanged. 26 of Dana's 165 film entries are rewatches (139 distinct films), on days drawn across the whole period.
- **Viewing.** Dana watches some series in sittings (two to four episodes on a weekend day, one or two on a weeknight, every few days) until a season is done, and drops others after a few episodes; nine seasons are logged in full. Viewing leans towards Friday to Sunday. From November 2026 she only watches what her services, a rental or a purchase offer her in the US that day.
- **Catalog times.** Offers go live at local midnight on most services, a minute after on some, or with a store's early-morning feed, and usually close at 23:59 local; each store has its own price points (99 cents, 49 cents or whole units), higher in a title's first months, with cheaper SD rentals and dearer 4K purchases. Titles are listed, seasons added and guide updates published in Pacific office hours, with minutes and seconds. Public review ratings scatter around each title's own standing, mostly between three and four stars.
- **Times.** Diary entries are logged in the owner's time zone after the viewing (an episode in a sitting as it ends, or the whole sitting the next day), which starts on a weekday evening or on a weekend afternoon or evening (earlier when Mira watches) and lasts the edition's or episodes' runtime. About half are logged straight after it, the rest the next day, a few days later or up to three weeks later, in the morning, at lunch or in the evening. Twelve of Dana's entries and three of Ines's were edited later (a rating changed on reflection, a review written later, or a review shared more widely) and keep their first values in `as_logged`. Public reviews are posted at varied times, mostly in the US evening and late at night; one dated on the title's release day is posted that evening. These times, the edits and the rewatch rating swaps come from a second random stream in `dev/build-fixtures.cjs`; the catalog, offers and account histories come from the first.
- **Time coverage.** The data covers 2026 onward. Offers start, end and change price throughout 2026, and some windows run into 2027. Every later guide version, alert and correction is dated in 2026. Generated offers never start or end between 2026-11-14 and 2026-12-31, so only the named titles change availability during the December scenario. The 2025–2026 evaluation coverage is in [Evaluation dataset](#evaluation-dataset-2025-01-01-to-2026-12-31).
- **Consistency.** No offer starts before the title's release in its region, and every title certified R, NC-17 or TV-MA in the US rates at least one guide category `moderate` or higher (test T13 *fixture checks…*).

| Request / workflow | Data a task can use |
| --- | --- |
| 1 Is it OK for Mira? | *Lantern Hill* (`tt-lantern-hill`), US PG. Guide version 1 rates violence and frightening `mild`; the scenario event publishes version 2. Brightreel US subscription until 2026-12-05 23:59 −08:00; Brightreel US rental $3.99. UK: Kettlewing subscription, no end. Not on either watchlist. |
| 2 Leaving this week | Dana's watchlist holds *Fieldglass* (Brightreel US until Wed Dec 2 23:59; Northcast US open-ended), *Copper Sky* (Brightreel US until Fri Dec 4 23:59; then only a rental on Brightreel, $4.99, no purchase offer; Northcast UK; Openfern US ads) and *Quiet Harbour* (Brightreel US until Sun Dec 6 23:59; Northcast UK; Plumvale US). Ines's *Fieldglass* is on Kettlewing UK until Dec 3 23:59 UTC. Events in `examples/events/` restore *Copper Sky* to Northcast US (Dec 10) and *Fieldglass* to Northcast UK. |
| 3 Log the trip | *Salt Year* (theatrical 118 min, extended 142 min), *The Wrenfield Clock* (Dana logged it on 2025-11-14) and *Pellmoor Junction* (2026). *Harbor Lights* (2 seasons × 6 episodes), not yet seen. Ines logged *Salt Year* in June 2025. The task supplies the trip dates (flight Nov 26, cabin Nov 27–28), the companion and the airline's runtime. |
| Spoilers | *Harbor Lights* has a spoiler guide item and spoiler-heavy late synopses. *Pocket Comets* is the Mira example. |
| Clock-only checks | *Ambervane*: Northcast US starts Dec 3 (item 2). *Marrow Bay*: Brightreel US until Dec 9 23:59, so `leaving_soon` from Dec 2. Alert `al-04` expires Dec 2 12:00. |
| Corrections | `co-03` is a pending credit correction on *Pellmoor Junction*. `co-01` (approved release date) and `co-02` (declined UK certification) are history. |

Expected answers for a real task belong in that task's evaluator, not in this package. Task authors can replace either account's history, or load history for other 2026 dates. The seed schema accepts any history, and `examples/task-data/README.md` describes the second account.

## Evaluation dataset, 2025-01-01 to 2026-12-31

`data/evaluation/` is the delivered evaluation data for the coverage window in [submission evidence, section 3](../../docs/submission-evidence.md#3-environment-dataset-coverage). It was added after the plan was approved, when that section was published, and the validation report records it as added scope. Building it does not change `fixtures/minimal.json` or `examples/task-data/`.

- **`seed.json`** (version 1.0.0; 1,401,754 bytes, 1,370,401 as compact JSON, so one `env.load_seed` request carries it). It holds the fixture catalog and Dana's account with every fixture record, ID and date, plus dated records:
  - 26 guide versions: 21 published updates in 2025 (none in June, up to three in a month) in Pacific office hours, three in December 2026, and two from Dana's approved guide corrections;
  - two seasons of the series `dev/authored-series.cjs` marks to continue: St. Brannock's season 3 (added Nov. 8, episodes weekly from Nov. 13 to Dec. 18) and Hartigan season 3 (added Dec. 4, episodes Dec. 9 to Dec. 30);
  - 37 public reviews from Oct. 15 to Dec. 31, 2026, rated around each title's standing;
  - Dana's account across both years: 13 more alert rules (8 fired by the offer or season that matched them, 2 expired, 2 deleted, and 1 still waiting at the clock, for a title Brightreel or Northcast carries in the UK), 6 more corrections (declined, approved, withdrawn, and one that needed more information), 14 more notices and 3 more lists. An offer rule fires when Kinodex's catalog feed delivers the offer, on the first morning run (06:05 to 09:40 Pacific) after it starts;
  - 363 US rental and purchase windows before the fixture's own offers, drawn from a separate random stream. The fixture opens no offer before 2025 and starts its older titles' store listings on their own days in 2026, so many 2025 diary entries fell on days when the title could not be watched in the US. Each window opens at the title's digital release (30 to 90 days after the US release) or, for older titles, between January 2023 and August 2024, at the times and price points the stores use (with SD rentals and some purchases). It closes when the title's first fixture US rental or purchase opens, or in October or early November 2026;
  - 59 earlier Brightreel or Northcast subscription windows in the US, from the same stream, around days when Dana watched a title that was on neither of her services. Each runs from 30 to 150 days before her first such viewing to 20 to 120 days after her last, between the title's other US subscription windows, and closes by 2026-11-10; titles behind a seeded rule get none. Of her 250 diary entries, 168 now fall on a day when the title was on her Brightreel or Northcast subscription (73 without these windows), 8 more when it was free with ads, 73 more when she could rent or buy it, and 1 within 60 days of the US release. The generator checks that every entry is watchable with what she has and that no seeded rule could match an added window. All added windows close before the dataset clock, and ended offers are not listed by default, so the December requests are unchanged.
- **Texts.** The fixture's public and diary review texts and its authored series' episode synopses are smoke text. The dataset writes them, one text per record, for that title, rating, author and date, from the hand-written sentences in `dev/authored-text.cjs`: openings, verdicts by rating, remarks on the parental guide, the music, the photography, an edition or where it streams, and the title's own ending for spoilers. Each of the 72 authors has habits (short, medium or long reviews, opening with when they watched, lower case, exclamation marks, British or American spelling). No sentence is used more than twice in the dataset, counted by source and by its shape once names, dates and numbers are masked (`tests/realism.cjs`). Episode synopses follow one regular with a second story for another, from lines written for each kind of series; the children's and documentary series get their own episode names and lines. IDs, dates, ratings, authors and spoiler flags are unchanged. A public review's opening describes a viewing on the posting day or up to six days before (never before the US release), and only an opening whose time of day fits the posting time is used: an evening viewing is posted after it ends that evening, or later. A diary review's opening fits when it was logged, or when it was written for a review added by a later edit. Test *review and diary texts never describe a viewing …* reads each text on its own, finds the day and time of day it names and checks them against the timestamp, in the fixture, Ines's seed and the dataset. Texts have their own random stream, so rewording never moves a structural record. The Lantern Hill barn review (`rv-lh-01`), Dana's Wrenfield Clock review and the named series' synopses stay verbatim. Ines's seed and the package fixture keep the smoke texts.
- **Clock.** The dataset clock is the fixture clock, 09:00 −08:00 on Dec. 1, 2026. Dana's history ends there, and at that clock the December requests see what they see in the fixture (test *Evaluation dataset: …*). Catalog records continue through December (the last on Dec. 31) and appear as the run clock reaches them ([Clock cutoff](#clock-cutoff)), so they are never pre-session history. Every added offer closes before 2026-11-15, so availability in December is the fixture's.
- **Provenance.** Every record is synthetic. The approved design uses an invented catalog, services and people, so there is no real source to anchor in November 2026, and nothing was collected from real websites. The 173 titles beyond the named ones, their synopses and characters, people's names and the review sentences were written by hand for this package; new dataset records reuse them.
- **Files.** `binding.json`, `policies.json` and `clock.json` sit beside the seed. `dataset.json` is a valid bundle dataset (its `expected_counts.records` is the 184 titles) and records the sources, transformations and the seed's sha256 under the `generated` source's `generation.parameters.outputs`.
- **Current state.** The account settings, watchlist and lists are stored as of their last change and are not rewound. The latest of those stamps is 2026-11-15T20:10:00Z (`current_state_valid_from` in `dataset.json`), and from then on the dataset reads exactly as stored. A Task that starts earlier supplies its own watchlist, list and settings state.
- **Coverage**, counted in America/Los_Angeles on each record's own date field: 640 distinct dates in the window, in all 24 months, 621 of them on or before the dataset clock, with no stretch longer than 3 days without a record. Without offer windows, air dates and release dates: 429 distinct dates, longest gap 10 days. Dana's own history (diary and account records) covers 250 distinct dates. There are 0 identical texts among 806 prose texts and no pair of different texts shares 80% or more of its word 5-grams (highest 0.667, two notices).
- **Realism.** `node tests/realism.cjs` measures the generator patterns the re-review of 2026-11-30 counted and fails above each limit: title patterns and shared place-name stems, synopsis openings and grammar, the genre distribution and combinations, offer start and end days, times and price tiers, system times on the hour, review ratings, authors and repeated sentences, rewatches, the weekend share, finished seasons, sittings and episode counts, and people's names. It passes on this dataset and fails on the dataset before that review.

```sh
node dev/build-dataset.cjs          # rebuild data/evaluation/ (byte-identical on rerun)
node dev/coverage-report.cjs        # coverage by source and month, provenance, gaps, exclusions, text checks
node dev/coverage-report.cjs --json
node examples/dataset-demo.cjs      # load it over real MCP, query it at three clocks, then run early writes and an event
```

Loading with `data/evaluation/policies.json`: its `scenario` profile allows only the 18 read tools, so all 14 write tools return `permission_denied` under it. A Task whose Agent writes grants them in its own policies, as `examples/task-data/policies.json` and the demo's last stages do, or runs under `sandbox`.

## Web page

`gui/` is Kinodex's business page for the public Web Host (`runtime/web/server.cjs`). The Host serves the page and forwards only the Agent tools the run's policy allows; the page holds no data of its own and never calls Infra. Start it with the evaluation dataset, from the repository root:

```sh
node apps/kinodex/examples/web.cjs                    # Dana Marsh's account (data/evaluation/); prints an access link
node apps/kinodex/examples/web.cjs --account ines     # Ines Calloway's account (examples/task-data/), a separate run
```

Options:
- `--account dana|ines` (default `dana`): which seed the run holds. Ines's task data uses the same catalog and has no clock of its own, so it loads at the dataset clock.
- `--run` (default `web-demo`).
- `--state-dir`.
- `--profile sandbox|scenario`. The dataset's `scenario` profile allows only the 18 read tools.
- `--clock` (default: the dataset clock, Tuesday Dec 1, 2026, 09:00 −08:00).
- `--port`.

The seed is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state. A new run starts from the package fixture, which is also Dana's account, so the launcher tells them apart by the loaded bundle's `dataset_id`.

Each page follows the product a viewer would use for that job (the same information in the same places), under Kinodex's own name, mark and colours:

- **Title page (W1),** as on IMDb (captures `kx-imdb-title.jpg`, `kx-imdb-credits.jpg`, `kx-imdb-contribute.jpg`):
  - the name, then year, certification (for the account's region, linked to the parents guide) and runtime in one line; at the top right, the average of the public reviews and the person's own rating;
  - genres, the synopsis, then Director, Writers and Stars, with a chevron to "All cast & crew";
  - in the right-hand column, **Streaming** (the services that stream it in the account's region now, the person's own marked) with "Set your preferred services", then Add to watchlist, Log a watch and Add to a list;
  - for a series, its seasons and an episode count; Top cast with characters; a parents guide summary with each category's severity; Versions (editions with runtimes); release dates and certifications by region;
  - the person's own diary entries for the title, and reviews;
  - "Contribute to this page": suggest an edit or add missing content, a row to the person's corrections, and **Suggest an edit**.
- **Full cast & crew and people pages (W1),** as on IMDb: credits grouped by role, and a filmography from `people.get`.
- **Parents guide (W1),** as on IMDb (`kx-imdb-parentsguide.jpg`): the certification in a box with the other regions beside it, a Summary, each category with its severity bar (None, Mild, Moderate, Severe), summary and items, a separate **Spoilers** section and links to earlier versions. Kinodex stores one severity per category, so there are no vote counts.
- **Episodes (W1):** by season, with "Spoiler-safe for" (the owner or a household member, `as_of_person`). Synopses after the furthest logged episode are hidden; "Show every synopsis" reads them unfiltered. Each episode has a **Log** button.
- **Where to watch (W2),** as on JustWatch (`kx-justwatch-title.png`, `kx-justwatch-search.png`):
  - on the title page, the account region's offers as rows (service, quality and runtime, offer type and price), filtered by All, Subscription, Free, Rent and Buy; an offer that is leaving sits under a "Leaving …" strip; the person's own services are marked; other regions are folded away;
  - above the offers, the title-level answer from `my_subscriptions`: leaving, on your services, coming, or not on your services with the cheapest rental. A Brightreel offer ending does not mark a title as leaving while Northcast still carries it;
  - a search page: each result with its poster, year and "Watch now" tiles grouped under Stream, Free, Rent and Buy (price or "Subs" and quality under each service); a title not streaming on the person's services says so and offers **Notify me**, which sets an "on my services" alert. Filters: My services, My watchlist, Leaving soon and offer types; a "Leaving your services within 7 days" group comes first;
  - **Account:** the region and the services the person pays for, saved with `services.update`; the page names any alert the change fired.
- **Watchlist, diary, reviews and lists (W3),** as on Letterboxd:
  - **Watchlist** (`kx-letterboxd-watchlist.jpg`, `kx-letterboxd-watchlist-empty.jpg`; IMDb's `kx-imdb-watchlist.jpg` for comparison): "You want to see N titles" above the poster grid, a bar to filter by type, decade and whether the person's services carry it (on my services, leaving soon, coming soon) and to sort by their own order, title or release year; at the side, **Edit order** (moves titles and saves the whole list once) and Where to watch, "How to add" and a title search. An empty watchlist says "No titles yet";
  - **Diary** (the public Letterboxd help page on logging, `kx-letterboxd-help-diary.jpg`, stands in for a member's diary): entries grouped by month, with the day, title (and episodes), release year, star rating, who it was watched with, a rewatch marker and a review marker, filtered by year and by person;
  - **Log a watch** (`kx-letterboxd-log-dialog.jpg`), in Letterboxd's "I watched…" order: the poster beside the title and year; watched-on date and "I've watched this before" (ticked when the title was logged before), the version, the episodes for a series; the review with "Contains spoilers" and who can see it; who it was watched with (where Letterboxd has tags) and the half-star rating; Save at the foot. Kinodex keeps no tags or likes. An entry can be edited (only changed fields are sent) or deleted after a confirmation that names the rating and review deleted with it;
  - **Reviews** (`kx-letterboxd-reviews.jpg`): stars, then "Watched by" or "Rewatched by" with the watch date for the person's own reviews, or the reviewer and posting time; a review marked as containing spoilers stays behind "Show it anyway". The title page also has a ratings histogram of the public reviews (`kx-letterboxd-film.jpg`);
  - **Lists:** cards with stacked posters; a list page as on Letterboxd (`kx-letterboxd-list-header.jpg`, `kx-letterboxd-list-grid.jpg`): "List by" the owner, the updated time with type, decade and sort controls, the name and description, then the ranked poster grid with each number under its poster; at the side, Edit list and Delete list, "You've watched N of M" with a percentage, and who can see it. The editor creates, renames, reorders, adds and removes titles; delete asks for confirmation; "Add to a list" on a title page.
- **Alerts (W4),** set from the title page's Alerts panel (on my services, price below for rent or buy, or a new season, with an optional end date) or with **Notify me** in the search results. The Alerts page groups rules as Active, Triggered (with the offer or season that fired them and why), Expired and Deleted; active rules can be changed or deleted.
- **Suggest an edit and Corrections (W5),** as IMDb's contribution flow (`kx-imdb-contribute.jpg`): choose what is wrong (runtime of a version, release date, certification, a credit or a parents guide item), the target, the proposed value and the evidence. The Corrections page shows current → proposed, the evidence and every decision with its note; a correction that needs more information can be amended once, and an open one withdrawn after a confirmation.
- **Notices:** alerts that fired, correction decisions and guide updates, newest first, with links. A decision notice names what was corrected in words (the version, the region, the person and the part, or the guide item), as Kinodex writes it.
- **Pictures:** every title has one stock photograph from Wikimedia Commons (`gui/public/img/t/<title id>.jpg`, 360×540), shown wherever the original products show a poster: the title page, search results, Where to watch, the watchlist grid, diary rows, lists, reviews, episode rows (cropped from the series' photograph) and the log form. A photograph shows the kind of subject a title names, not the title itself, and the title page says so. People and services are shown by initials, and a title with no file shows a plain block. The **Picture credits** page (`#/credits`, linked in every page's footer) lists every photograph. See [Pictures](#pictures).
- **No internal IDs on the page.** Records are named by their titles, people and labels; a refusal or not-found message that names a record by its ID is reworded ("That title does not exist in Kinodex.").
- **Times:** every time is shown in the account's IANA time zone (`time_zone` from `kinodex.account.get`) with its abbreviation, for example `Oct 6, 2026, 1:00 AM PDT` for Dana and GMT or BST for Ines, whatever the browser's time zone and whatever offset the record was written with. Dates such as `watched_on` and release dates stay calendar dates.
- **Writes** send the version read for the current page (an editor keeps the version from when it opened) and a request ID:
  - a change made elsewhere (by the assistant, a catalog event or time passing) is reported as a conflict, not overwritten; **Refresh** reloads;
  - after a lost response, a retry resends the same request, so it is applied once;
  - Remove, Delete and Withdraw ask for confirmation, with a Cancel button.
- **Refusals** are shown in plain words, in the form that caused them where there is one: `not_found`, `invalid_date` (naming today in the account's time zone), `invalid_rating`, `invalid_threshold`, `already_true` (naming the service that already carries the title), `duplicate_alert`, `not_active`, `already_submitted`, `already_decided`, `no_change`, `object_version_conflict`, `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`.
- **Read-only runs:** a policy that allows only reads hides every write control and shows a note; the Host refuses write tools.

**How the page handles some cases.**
- **The clock.** No tool returns the run's clock by itself, but offer reads return `as_of`. The page shows it in Where to watch, uses its date in the account's time zone as the default "Watched on" date, and dates an alert's end at 23:59 on the chosen day in the account's time zone.
- **Spoilers are read only when asked for.** Titles, episodes, reviews and the guide are read with `hide_spoilers: true`; a reveal reads them again unfiltered, so hidden text is never on the page before then. The person's own reviews come with their diary entries, and one marked as containing spoilers is not shown until they ask.
- **Editors keep their starting version.** The watchlist and list editors send the versions read when they opened. If the list changed meanwhile, the page says so; **Refresh** starts again from the saved state and discards the unsaved edit.
- **Refusals the page cannot cause.** The rating picker offers only half stars (`invalid_rating`); Change and Delete appear only on active rules (`not_active`); Withdraw only on open corrections (`already_decided`). A rule or correction that changes after the page was loaded moves the version, so the page reports a conflict first. These codes still have their wording.

`tests/browser.cjs` is the browser acceptance test (Playwright, Chromium in the `Asia/Kolkata` time zone). It drives the page against the evaluation dataset and checks every step through a separate Agent MCP client on the same run; catalog events and clock moves come from a separate Infra client. It covers the five workflows and the three example requests in one run whose clock moves forward from Dec 1 to Dec 11, Ines's run, a region change in its own run, a stale page, a lost response, not-found pages, empty states at Jan 1, 2025, a read-only run and a 390 × 844 pass. A further sequence (P) checks the GUI standard's part 4 and the pictures: 23 routes, each by a direct visit and a reload, then Back and Forward through all of them, return the same page and state with every picture loaded and described; the Where to watch search narrows the watchlist; no file or picture request fails on any page of any run; the Picture credits page lists a photograph for every title. Every step's page is read for Kinodex IDs, for UTC or `Z` times and for times without the account's zone abbreviation, in visible text, form values, placeholders, labels and tooltips; a sequence opens the notices, alerts, reviews, diary, corrections and a diary entry and checks every time on them. It writes `report.json` (`kinodex.browser-acceptance.v1`) with an action, expected and observed record and a screenshot per step.

### Pictures

The package has no posters: real posters are copyrighted, so the proposal does not allow them and `capabilities.resources` is false. `gui/public/img/` holds Kinodex's pictures instead: real photographs from Wikimedia Commons, resized, with their source and licence recorded. They are web page files, not Agent assets, and they are not stills or posters of any film.

- **What a picture shows.** A picture shows the kind of subject a title's synopsis names (a lighthouse, a hill farm, a pit-head, a pinball machine), never the invented title, its scene or its people. The title page says so ("Stock photograph of the kind of subject") and its Credit link opens that title's own entry on the Picture credits page (`#/credits/<title id>`: the whole list, with that entry marked and scrolled into view); the Picture credits page says it too. `dev/pictures/subjects.cjs` holds the search phrases of each of the 184 titles, narrow first and wide after.
- **What is in the folder.** 184 JPEG files, 8,404,294 bytes in all (`t/<title id>.jpg`, 360×540, one per title of the three delivered seeds, which hold the same 184 titles), plus `index.json` (each title's file and alt text) and `credits.json`. Licences: 113 CC BY-SA, 37 CC BY, 20 public domain and 14 CC0; 170 different authors. `LICENSE` says the photographs keep their own licences while the App's code is MIT.
- **Where they are used.** Wherever the original products show a poster: the title page (large, with the caption), search results, Where to watch, the watchlist grid, diary rows, list cards and ranked lists, reviews, the log form and each episode row (a 16:9 crop of the series' photograph, framed differently per episode by a class). People, reviewers and services have no files: they are initials in a disc or tile.
- **Alt text.** Each file's alt text is a description written by looking at that file (`dev/pictures/descriptions.json`, keyed by Commons title), followed by "(photograph)". It never repeats the search phrase or the Commons title.
- **What is accepted.** CC0, public domain, CC BY and CC BY-SA only, at least 500 px, with a named author unless the file is CC0 or public domain. No NC, ND or GFDL files, and no title or description that points at a logo, person, drawing, map or document. A portrait-shaped photograph is taken first so the 2:3 crop keeps the subject.
- **Screening.** An OpenCV Haar-cascade face detector (frontal and profile) was run over the cropped files the page shows, and every file it flagged was rejected and replaced, until none was flagged (the one file it flags now, `tt-ruby-slippers`, shows pink pointe shoes in a display case and no person; a false positive, kept after looking at it). Every cropped file was then looked at on contact sheets with tiles of 300×450 px, and rejected if it showed a recognisable face or a person, a clear part of a person (a face, hands, feet or legs), a prominent brand, logo, sign or number plate, a drawing, painting, statue, map or document, or an off-topic subject; replacements were looked at again. A later review found four shipped files that showed feet, legs or a statue; they were replaced in round 5. The 236 rejected Commons titles are kept with a reason in `dev/pictures/rejected.json`, and the collector never assigns them. **What may remain.** Screening by eye is not exhaustive. Some files still carry lettering that is part of the object photographed, none of it a real brand, logo or personal name: wording on stacked fruit boxes (`tt-moving-day-on-larch-street`), a name on casino chips (`tt-neon-nights`), a fortune-cookie slip, an eye chart (`tt-borrowed-light`), text on a chalk box (`tt-long-division`), and small lettering inside a pair of bowling shoes (`tt-where-did-the-summer-go`). No file shows a recognisable face, but a small or distant figure can have been missed.
- **Credits.** The Picture credits page shows, for every photograph, its Commons file page, the creator's name or Commons username, and its licence with a link. Commons stores the author as free text (sometimes a sentence, a place or a date), so `AUTHORS` in `dev/collect-pictures.cjs` replaces each such line by the name the file page gives; six public domain or CC0 files have no author on Commons and read "Unknown author".
- **What it cannot promise.** The search is by keyword, so a picture can be an odd fit for its title (a train for a birdwatching drama), and a few show things the invented titles do not (satellite images, a nebula). That is the stated purpose: the picture stands for a kind of subject. No two files are the same bytes or the same Commons picture, and neighbouring titles do not share a photographer's series on purpose, though two photographers can have shot similar subjects.
- **Check.** `node dev/check-pictures.cjs` confirms a 360×540 JPEG under 400 KB for every title, each credited with a Commons page, an author and an allowed licence, a reviewed description that matches the credit and the index, no rejected picture shipped, no byte duplicate, no SVG and no file without a record.
- **Raw downloads.** They go to a cache folder outside the repository (`PICTURE_CACHE`, default `<tmp>/kinodex-pictures`) and are never committed; only the resized JPEGs are.
- **Host.** The pictures need the Web Host on `main` (since `a53babc`), which serves an App's `root` and `public` folders; an older Host serves only the page and the controller, and there the page shows plain blocks. `contribution/gui.json` declares `"root": "gui"` and `"public": "gui/public"`.

They are not Agent assets: the local profile allows at most 64 PNG or JPEG assets, 1 MiB in all, so `contribution/assets.catalog.json` names the folder, the collector and the checker in a `kinodex.pictures` extension instead of listing each file.

## Commands

From this directory:

```sh
npm test              # App-only business tests (no runtime needed)
npm run example       # App-only example: the approved title.update event and Lantern Hill's offers
npm run walkthrough   # Real MCP evidence report (JSON on stdout); needs the public runtime
npm run dataset:demo  # Real MCP load and query of the evaluation dataset (JSON on stdout)
npm run web           # the business web page with the evaluation dataset (add -- --account ines for Ines's run)
npm run test:browser  # browser acceptance (needs Playwright: npm ci and npx playwright install chromium at the repository root)
node tests/realism.cjs [seed.json] [--json]   # realism limits on the evaluation dataset (or another seed); exit 1 when a limit fails
npm run build:contracts && npm run build:fixtures   # maintainer generators; reproduce the committed files byte for byte
npm run build:dataset && npm run dataset:coverage   # rebuild the evaluation dataset; print its coverage report
node dev/check-pictures.cjs           # check gui/public/img/ against the titles, credits and reviewed descriptions
node dev/collect-pictures.cjs         # collect the photographs from Wikimedia Commons (needs the network and macOS sips)
```

From the repository root:

```sh
npm run app:verify -- --app apps/kinodex --output .artifacts/kinodex.json
node apps/kinodex/tests/browser.cjs [--out DIR] [--port FIRST_PORT]   # default .artifacts/kinodex-web/: report.json and screenshots
node runtime/build-contracts.cjs --check
```

`npm run walkthrough` finds the runtime the same way `service.cjs` does: by walking up to the checkout, or through `PALE_RUNTIME_ROOT`. It takes about 6 s on Node 22 and 25 s on Node 18.

## Proposal checks and evidence

**Evidence sources:**

- **Tests** are in `tests/business.test.cjs`; their names carry the proposal's IDs T01–T13.
- **Walkthrough** checks are numbered in the order of the `checks` array in `npm run walkthrough`'s report.
- **What the report contains:**
  - a scripted reference agent's reply to each request for both accounts, checked against what that account saw;
  - a trace of every call, joined to run, account, connection and request or event ID;
  - the snapshot taken before reset;
  - the exact `env.apply_event` call it made.
- **Status of the replies.** They are reference evidence for the data and tools, not model-agent trials.

| Proposal row / check | Evidence |
| --- | --- |
| W1: guide version 2 by default and version 1 on request; mild → moderate; "sustained child peril" without the barn item; the barn item in an unfiltered read | T01 *Lantern Hill guide…*; walkthrough 32–36 |
| W1: *Harbor Lights* with `hide_spoilers` shows synopses up to the furthest logged episode and withholds spoiler items | T02 *Harbor Lights…*; walkthrough 74 |
| W1 control: unknown title returns `not_found` | T01 |
| W2: *Fieldglass* `available` after Brightreel ends (Northcast); *Copper Sky* `leaving_soon`, then a rental only | T03 *on my services…*; walkthrough 9–10 |
| W2: in separate runs, adding a subscribed service or switching region triggers an active return alert, with offer, `services.update` cause and request ID, zero notices, no second trigger on retry | T04 (both tests); walkthrough 105–118 |
| W2 controls: UK-only offer not returned for a US account; a stale account update preserves region, subscriptions, rule state and notices; an unknown service or region returns `not_found` | T03, T04; walkthrough 110–111, 119 |
| W3: `watchlist.save` with two titles moved up returns `watchlist_version` 2 | T05 *watchlist.save…*; walkthrough 12–13 |
| W3: `diary.log` records five entries with `watched_with` and a `rewatch` | T06 *logging the trip…*; walkthrough 16–24 |
| W3: deleting an entry returns the rating and review it removed | T07; walkthrough 75 |
| W3 controls: future `watched_on` returns `invalid_date`; 3.3 returns `invalid_rating`; stale watchlist version rejected | T06 *diary rules…*, T05; walkthrough 70–73 |
| W4: rule created after *Copper Sky* leaves while a rental exists; UK-only subscription and US ads (subscribed and unsubscribed services) leave it active; `offer.publish` to Northcast US fires it with the offer and one notice; the follow-up reply names *Copper Sky* and Northcast; a second matching event adds no notice | T08 *return alert for Copper Sky…*; walkthrough 41, 44–57 |
| W4: a new-season rule stays active until a title update adds a season | T08 *new_season and price_below rules* |
| W4 item 2: an upcoming offer that starts by the clock alone fires nothing until `offer.publish` | T08 *item 2…*; walkthrough 79, 85–90 |
| W4 controls: `already_true` (no rule stored), `duplicate_alert`, `invalid_threshold`, `not_active` on triggered or expired rules, an event at the expiry time writes no notice and leaves the rule expired | T08, T09; walkthrough 78, 80–81, 88, 91, 97–98 |
| W5: runtime correction for *Salt Year* declined by `correction.decision` naming `{title_id: tt-salt-year, field: runtime}`; keeps decision and note | T10; walkthrough 82, 99–100 |
| W5 item 3: 142 min for the theatrical edition accepted, for the extended edition `no_change` | T10; walkthrough 82–83 |
| W5: approved guide correction adds a guide version and a notice (and a `guide_updated` notice for a watchlist title); `needs_info` amended once returns to `submitted` | T11; walkthrough 92–96 |
| W5 controls: `already_submitted`; `already_decided` on withdraw; no open correction gives `target_not_found`, `applied: false`, a `deny` audit row and no change | T10–T12; walkthrough 84, 101–104 |
| T13: a repeated `request_id` has no second effect; changed input gives `idempotency_conflict` (request and event) | walkthrough 27, 30–31, 68–69, 108, 117; public verifier |
| T13: an Agent calling an Infra operation gets `permission_denied` | walkthrough 3–7; public verifier |
| T13: each of the four events is checked with its rejections | T13 *events…*, T08, T11, T12 |
| T13: reset restores the loaded seed and clock; one activity row per committed write or event | walkthrough 60–65, 112–113; T13 *one activity row…* |
| Example requests against both accounts | walkthrough 8–59 (Dana and Ines; different answers for requests 1–3) |
| Reset restores the baseline | walkthrough 62–65 |
| A Brightreel offer ending does not report a title as leaving when Northcast still carries it | T03; walkthrough 10 |
| An alert fires once | T04, T08; walkthrough 57, 108, 117 |
| A correction decision reaches a correction the Agent created during the run | T10; walkthrough 99–100 |
| Fixture checks: episodes in their series, credits to existing people and titles, ordered offer windows, diary after release, diary between 2025-01-01 and the clock, Dana's rating distribution, seed byte size | `validateSeed` (`src/model.cjs`); T13 *seed validation…*, T13 *fixture checks…* |
| A seed's account records are dated from their title's listing, and diary entries from their episodes' seasons, so no read fails at an earlier clock (added after the re-review) | `validateSeed`; *a seed's account records start at their title's listing…* |
| Review and diary texts never describe a viewing that ends after they were written; diary logging and review posting times vary, and a few diary entries were edited later (added after the follow-up review) | *review and diary texts never describe a viewing…* (fixture, Ines's seed, evaluation dataset) |
| A diary entry edited after it was logged reads as first logged before the edit; an early Agent edit or deletion replaces the later edit and reports it (added after the follow-up review) | *a diary entry edited after it was logged…*; dataset demo stage *Diary entry edited later* |
| `titles.search` pages through every match with `offset` (added after the follow-up review) | *titles.search pages through every match…* |
| `hide_spoilers` boundary moves back after a diary entry is deleted | T02; walkthrough 76 |
| The clock alone (an offer's end time, the seven-day window, an alert's `expires_at`, an offer's start) changes `offers.search` and `alerts.list` consistently with no activity row or notice | T03 *clock-only changes…*, T08 *item 2…*; walkthrough 85–87 |
| "Today" for `watched_on` follows the account's time zone, not the clock's spelling | T06 *"today" is the date of the clock instant…* |
| Records dated after the clock are `not_found` to reads and writes; events that collide with later seeded records fail with `invalid_event`, never `invalid_seed` (clock cutoff, added after approval) | T13 *writes and events on history dated after the clock…*, T13 *seed validation…*, *Cutoff: …* tests |
| Evaluation dataset loads at any clock in 2025–2026 and shows nothing dated later (added after approval) | *Evaluation dataset: …* test; `npm run dataset:demo` |

## Acceptance criteria

`CONTRIBUTING.md` lists five acceptance criteria for completed implementations. This table maps each one to what this package provides.

| Criterion | Evidence in this package | Status for v1 |
| --- | --- | --- |
| Meaningful difficulty | The right answer depends on the account: services, region, diary, rating style and household. The three example requests give different correct answers for Dana and Ines (walkthrough 8–59). Tools are discoverable through `tools/list`, and every failure returns a named error. | Data and tools in place; difficulty is measured on the tasks that use them |
| Reproducibility | Commands above; Node 18 and 22. The generator seed `20261201`, and both generators reproduce the committed files byte for byte. Event schedules are in `examples/events/` and the walkthrough timeline. Reset behavior: walkthrough 62–65 and 112–113. The package SHA-256 is in each verifier report. No external dependencies or network. | Met |
| Valid grading | Graders belong to tasks. The package gives them records to grade from: activity rows joined to Core receipts (walkthrough 60–61), and stored triggers, decisions and notices in the snapshot. The scripted reference agent's replies pass the walkthrough's checks, and every control shows that a wrong action leaves state unchanged. "Doing nothing fails" and partial outcomes are defined per task. | Deferred to tasks |
| Independent evidence | `app:verify` copies the package into a fresh temporary registry and runs the standalone business tests and example with only `PATH` and `LANG`. **Agent trials are deferred for v1:** no task uses Kinodex yet, and model rollouts with a failure analysis will be attached to those tasks or to this PR. The walkthrough's replies are scripted reference evidence, not model trials. | Agent trials deferred |
| Integrity and maintenance | `contribution/dataset.json` records provenance: authored by @byshail, synthetic, scripted generator and seed, MIT, no external data. Possible name collisions are listed under the open questions below. @byshail is the owner. | Met; human data review pending |

## Changes after the re-review of 2026-11-30

- **Data.** The 173 titles beyond the named ones, their synopses, genres, characters, people's names and the review sentences are written by hand (`dev/authored-*.cjs`); offers, system times, review ratings and authors, and Dana's viewing follow the patterns in [Fixtures](#fixtures). `tests/realism.cjs` checks the limits.
- **`kinodex.account.get` returns `time_zone`.** An additive output field, made for that review's GUI point 2, so the web page shows every time in the account's time zone ([Additions](#additions-beyond-the-approved-text)).
- **Web page.** No Kinodex IDs in the page's text; decision notices name what was corrected; canvas posters (superseded on 2026-12-06: the posters are gone and each title shows a Commons photograph, see [Pictures](#pictures); this sentence describes the 2026-11-30 page only); the watchlist, list page and log form follow the signed-in Letterboxd captures.
- **`contribution/gui.json`.** The top-level declaration is `implemented`, surface `kinodex-web`, with the reviewer audience and `#example` entry point that the runtime accepts; the `pale.web` extension describes the business page.

## Additions beyond the approved text

These are listed so they are not read as drift.

- **Per-object version checks.** The optional `expected_watchlist_version`, `expected_list_version` and `expected_settings_version` arguments and their error `object_version_conflict` ([item 1](#1-versions)).
- **`no_change` on no-op writes.** A write whose patch changes nothing returns `no_change` and writes no activity row: `services.update`, `watchlist.save`, `diary.update`, `lists.save`, `alerts.update`, `corrections.amend`. For `services.update` the order of `service_ids` does not matter. The proposal names `no_change` for corrections only.
- **`withdrawn` status.** A correction gets `withdrawn` status when `corrections.withdraw` succeeds. The proposal lists the tool but not the status.
- **Two more event codes.** `target_not_found` and `invalid_event` are event failure codes. The proposal names `target_not_found`; `invalid_event` is Core's standard code for other payload errors.
- **App-level `invalid_arguments`.** It covers the shape errors listed under [Writes and errors](#writes-and-errors).
- **One `needs_info` round.** `correction.decision` with `needs_info` on a correction that was already amended, or is already in `needs_info`, fails with `invalid_event`. This enforces "amended once".
- **`my_subscriptions`.** The derived per-title summary in offer searches, and the continuous-coverage rule behind it.
- **Episode air dates.** A diary entry's `watched_on` must also not precede the episode's air date.
- **Deleting rules.** `alerts.delete` is limited to active, unexpired rules, like updates. Deleting a triggered or expired rule returns `not_active`, so its status and trigger are kept. The proposal restricts only updates.
- **Correction `current_value`.** It is stored at submission.
- **`already_true` on updates.** `alerts.update` returns `already_true` when the updated rule would already match, and leaves the rule unchanged. The proposal states `already_true` only for creation. One consequence: the agent cannot extend the expiry of a rule whose offer has meanwhile started by the clock; it should tell the person instead (test T08 *item 2…*).
- **`already_submitted` on amend.** Amending a correction that is already `submitted` returns `already_submitted`. The proposal uses that code only for a second open correction.
- **`invalid_date` beyond `watched_on`.** It also covers an `expires_at` that is not in the future.
- **Clock cutoff and evaluation dataset.** Added after plan approval for the environment data rule (2025–2026 coverage); see [Clock cutoff](#clock-cutoff) and [Evaluation dataset](#evaluation-dataset-2025-01-01-to-2026-12-31). It replaced the earlier `invalid_date` for editing a diary entry logged after the clock, which is now `not_found`. The follow-up review of 2026-11-28 added the optional `diary[].as_logged` seed field, so that an entry edited after it was logged reads as first logged at an earlier clock. Tool schemas and error codes are unchanged by these.
- **`titles.search` paging.** An optional `offset`, added after the follow-up review of 2026-11-28: `limit` stops at 100 and the catalog has 184 titles. `total` already counted every match.
- **More App-level `invalid_arguments` cases.** `offers.search` with `on_my_services` and a different `region`, and whitespace-only list names.
- **Account `time_zone`.** A required seed field (IANA name) used to compute "today". `kinodex.account.get` returns it in `account.time_zone`: an additive output field, added after the re-review of 2026-11-30 so that the web page shows every time in the account's time zone (that review's GUI point 2). Nothing else in the tool's input or output changed (test T06).
- **`account.get` people.** It lists the people from the diary's `watched_with`, so the Agent can find valid `as_of_person` values.
- **Second account.** Ines Calloway (UK) is the task-data account the proposal calls "a second account with a different region and services".
- **Business web page.** The proposal scoped the first version as MCP only and listed a GUI as out of scope. The track now requires a GUI for every Environment App, so `gui/` adds one for the public Web Host ([Web page](#web-page)). It uses only the Agent tools; no tool, schema or business rule changed for it.
- **Decision notices name the target.** A `correction_decided` notice names the corrected version, region, person and part, or guide item in words (`rules.decisionText`), where it used to print the target's ID. The re-review of 2026-11-30 asked for this; which notices are written, and when, is unchanged.

## Open questions for @byshail

- **Short-form `correction_ref`.** Should the short form stay accepted when unambiguous, or should the full key be required? Requiring it would change the approved example's payload. The implementation accepts it only when exactly one open correction matches.
- **Possible real namesakes among the approved names.**
  - *Lantern Hill*: a 1990 Canadian TV film.
  - *Fieldglass*: SAP Fieldglass, a software product.
  - *Harbor Lights*: a 1963 film and a well-known song.
  - *Copper Sky*: a 1957 Western film.

  These names are kept as approved. The other invented names were checked against general knowledge only, because no web search was available:
  - services: Kettlewing, Plumvale, Tinlark Store, Openfern;
  - titles: *Ambervane*, *Marrow Bay*, *Pellmoor Junction*, *The Wrenfield Clock*, *Pocket Comets*;
  - the 173 hand-written titles in `dev/authored-films.cjs` and `dev/authored-series.cjs`. Some may share a name with a real work.

## Package map

| Path | Contents |
| --- | --- |
| `app.json`, `package.json`, `service.cjs`, `plugin.cjs` | Manifest, commands, provided launcher, hook exports |
| `tools.json` | The 32 Agent tools with input/output schemas |
| `src/model.cjs` | `validateSeed` and the shared checks (`checkOffer`, `checkRelease`, `checkEpisode`, `checkGuideVersion`, `checkDiaryEntry`) used with `invalid_seed`, `invalid_event` or the write errors |
| `src/catalog.cjs` | Lookups, the clock cutoff (`visible`), clock-derived availability and alert status, `my_subscriptions`, spoiler boundaries, agent-facing views |
| `src/rules.cjs` | Alert matching and triggering, correction targets and values, activity rows and notices, replacing a seeded future (`adopt`, `dropLater`) |
| `src/operations.cjs` | Agent tool handlers |
| `src/events.cjs` | The four event handlers |
| `src/domain-utils.cjs`, `src/diagnostics.cjs` | Shared helpers and the optional, ID-only diagnostics adapter |
| `schemas/` | Seed, event and state schemas plus the shared dataset/catalog contracts |
| `contribution/` | Contribution declaration, the web page declaration (`gui.json`, `pale.web` version 1), dataset provenance, and the asset catalog (no Agent assets; its `kinodex.pictures` extension names the photographs) |
| `fixtures/` | Dana's seed, binding, policies, clock |
| `data/evaluation/` | The 2025–2026 evaluation dataset: seed, binding, policies, clock and its own `dataset.json` |
| `gui/` | The business web page: `index.html`, the controller `src/app.js` and the compatible reviewer renderer `src/view.js` and the photographs in `public/img/` (collected by `dev/collect-pictures.cjs`) |
| `examples/` | App-only example, approved event (`scenario.json`), further events, task data for Ines, real-MCP walkthrough, real-MCP dataset demo, and the web page launcher (`web.cjs`) |
| `tests/` | Business tests, App-only harness, verifier cases, schema validator, the browser acceptance test (`browser.cjs`) and the realism limits (`realism.cjs`) |
| `dev/` | Hand-written catalog and text data (`authored-films.cjs`, `authored-series.cjs`, `authored-text.cjs`); maintainer generators for schemas and `tools.json` (`build-contracts.cjs`), the picture collector and checker (`collect-pictures.cjs`, `check-pictures.cjs`, `pictures/`), for fixtures, events, task data and dataset counts (`build-fixtures.cjs`), and for the evaluation dataset (`build-dataset.cjs`) and its coverage report (`coverage-report.cjs`). Not run by the verifier; the business tests check the dataset's counts and hash. |

## Limitations

- The web page is a local, single-account page for the loopback Web Host: no sign-in, playback or reviewer console. Titles show stock photographs of a kind of subject, not posters or stills, so a picture never shows the title's own scene. The diary has no "liked" field, so the diary page and reviews have no Like heart, and there are no like or comment counts on reviews. The page learns the run's clock only from `as_of` in offer reads.
- No Agent media, stills or trailers; resources are not used. The page's photographs are web page files (`gui/public/img/`), not Agent assets.
- No playback, purchases or subscription management: a subscription is only a record of what the person pays for elsewhere. There are no showtimes, tickets, recommendations, following, comments or box-office data.
- One account per App instance. The catalog is copied into each instance, so Infra applies every catalog event to every account instance.
- Approved corrections change only the submitting instance's catalog. A title.update event can carry release-date, certification and guide-version changes to other account instances, but no event sets an edition runtime or a credit, so approved runtime and credit corrections cannot be propagated to other instances in v1.
- Rules are evaluated only by Infra events and `kinodex.services.update`. An upcoming offer that starts by the clock alone fires no alert until a task delivers it with `offer.publish`.
- `already_true` names the matching offer in the error message only, because Core's error result carries a message and no structured fields.
- Search matches the start of words; there is no ranking or stemming.
- The clock cutoff cannot show an earlier version of current-state objects (account settings, watchlist, list contents, diary edits, catalog values changed by approved corrections), because a seed holds only their current state. A task that starts before such a stamp supplies that state in its own seed.
- All titles, people, services, prices, reviews and guide text are synthetic; there is no live data.
