# Kinodex

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Kinodex is a film and TV guide used by one person, over a real catalog: 160 films from Wikidata and English Wikipedia and 47 series with every episode from TVmaze, with their cast and crew ([Real data](#real-data)). An agent can answer "what should we watch, where, and is it OK for us" from that person's facts: the services they pay for, the region they live in, what they have already seen and how they usually rate. Kinodex sits above the streaming services and plays nothing.

- **Proposal:** [Environment proposal #226](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226) (`proposals/environment/kinodex.md`). Plan approved at `907cc505306baeca5250f4fadbf50cbed2024659`. The approval left three items for implementation; [Review items resolved](#review-items-resolved) explains each.
- **Domain:** Media & entertainment.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page (`gui/`) on the public Web Host ([Web page](#web-page)). The proposal promised MCP only; the page was added afterwards, because the track now requires a GUI for every Environment App. There is no reviewer console.
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0) at reference revision `a4bce02`. No other Apps (`dependencies.required_apps` is empty), packages, network access or credentials. Messaging `publishes` and `receives` are empty.

## Model

One App instance holds the public catalog and one bound account. A second account is a second instance loaded with the same catalog. Infra applies every catalog event (`offer.publish`, `offer.end`, `title.update`) to every account instance in the run so that the catalogs stay identical. The walkthrough does this for two accounts.

| Record (seed key) | Owner | Notes |
| --- | --- | --- |
| `services` | catalog | Six services written for Kinodex, each with its regions (`US`, `UK`, `CA`) and offer types. |
| `titles` | catalog | A film or series, with genres, synopsis, `editions` (each with `edition_id`, label and runtime), `releases` (date and certification per region) and, for series, `seasons`. Every title has at least one edition. |
| `episodes` | catalog | Season, number, name, synopsis, air date and runtime of a series episode. |
| `people`, `credits` | catalog | A credit links a person to a title with a role, character and billing order. |
| `guides` | catalog | One parental guide per title, as a list of versions. Each version has five categories (`violence`, `language`, `sexual_content`, `frightening`, `substances`). Each category has a severity (`none`, `mild`, `moderate` or `severe`), a spoiler-safe summary and items with a `spoiler` flag. Each version records its reason: `seed`, `published_update` or `correction_approved`. |
| `offers` | catalog | Links a title (optionally one edition) to a service and region. Type is `subscription`, `rent`, `buy` or `free_with_ads`. Rent and buy carry a price and currency. Each offer has `available_from` and an optional `available_until`. |
| `public_reviews` | catalog | Other people's reviews, with a half-star rating and a `contains_spoilers` flag. |
| `account` | account | Region, `time_zone` (IANA name, used for "today"), subscribed `service_ids`, and `settings_version` (App field). |
| `watchlist` | account | One ordered list of titles with `version` (App field, read as `watchlist_version`). |
| `diary` | account | Entries for a title, or for episodes of a series. Each has an optional edition, `watched_on` date, `rewatch`, `watched_with` (`person_id`s from the binding), an optional half-star rating and an optional review (`contains_spoilers`, visibility `private`, `friends` or `public`). An entry edited after it was logged keeps its edited fields as first logged in `as_logged` ([Clock cutoff](#clock-cutoff)). Once edited with a review, it also keeps `reviewed_at`, when the review's text was posted, so that an edit leaving the text (a new rating) does not move it; an entry without it, as every shipped seed entry, derives the time as below. |
| `lists` | account | Custom lists with name, description, visibility, ordered titles and `version` (App field, read as `list_version`). |
| `alerts` | account | Alert rules. Stored status is `active`, `triggered` or `deleted`; reads derive `expired` from the clock, and read a trigger or deletion dated after the clock as `active` (see [Clock cutoff](#clock-cutoff)). A triggered rule keeps its `trigger`. A `price_below` rule also keeps the account's `region` when it was set and that region's `currency`: it matches offers in its own region only and its threshold is in its own currency, also after the account moves to another region. An `available_on_my_services` rule follows the account's current region until it fires (its `trigger.offer` then keeps the region of the offer it fired on, and the page names that region; a deleted or expired one is shown with no region, since the region it watched then is not kept), and a `new_season` rule has no region; neither has these fields. |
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
| `kinodex.episodes.list` | read | A series' episodes, optionally one season. Accepts `hide_spoilers` and `as_of_person`. An episode whose source publishes no summary has `synopsis: null` (and `synopsis_withheld: false`) |
| `kinodex.people.get` | read | A person and every credit they hold |
| `kinodex.credits.list` | read | A title's credits in billing order |
| `kinodex.guide.get` | read | Current guide version, or an earlier one with `version`; the version history; `hide_spoilers` |
| `kinodex.offers.search` | read | Offers by title, query, region, type and availability; `on_my_services`; per-title `my_subscriptions` |
| `kinodex.offers.for_title` | read | Every offer for one title across services and regions |
| `kinodex.services.list` | read | Services with regions, offer types and whether the account subscribes |
| `kinodex.account.get` | read | Region, IANA `time_zone`, services, `settings_version`, and the people in the diary's `watched_with` |
| `kinodex.watchlist.get` | read | Ordered watchlist and `watchlist_version` |
| `kinodex.diary.list` | read | Diary entries, most recently watched first |
| `kinodex.lists.list`, `kinodex.lists.get` | read | Custom lists with `list_version`; `lists.list` also gives each list's `title_ids` in order (added 2026-12-18), so a page shows every list without opening each one |
| `kinodex.reviews.list` | read | Own diary reviews and public reviews; `hide_spoilers` withholds spoiler text |
| `kinodex.alerts.list` | read | Alert rules with the clock-derived status and any recorded trigger |
| `kinodex.corrections.list` | read | Corrections with every decision, note and decision time, and `target_label`, the target in words: a version ("Theatrical version"), a region, a person and the role the correction recorded when it was sent or amended, or a guide item (added 2026-12-18; the correction writes return it too) |
| `kinodex.notices.list` | read | Notices, newest first, optional `since` and `kind` |
| `kinodex.services.update` | write | `{patch: {region?, service_ids?}}`. Re-checks the rules that depend on the account in the same write |
| `kinodex.watchlist.save` | write | Replaces the whole ordered watchlist |
| `kinodex.diary.log` | write | Logs a viewing. A film on the watchlist leaves it (`removed_from_watchlist`), as on Letterboxd; logging episodes leaves their series there |
| `kinodex.diary.update`, `kinodex.diary.delete` | write | `{id, patch}` / `{id}`. Delete returns the rating and review it removed |
| `kinodex.lists.create`, `kinodex.lists.save`, `kinodex.lists.delete` | write | `lists.save` takes `{id, patch}`; `patch.title_ids` replaces the whole ordered set |
| `kinodex.alerts.create`, `kinodex.alerts.update`, `kinodex.alerts.delete` | write | Rules of kind `available_on_my_services`, `price_below` (with the `region` and `currency` it was set in) or `new_season` |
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
| `duplicate_alert` | An active rule of the same kind already exists for the title (for `price_below`, in the same region) |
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
- **`invalid_event`**: any other inconsistency. Examples are an unknown service, a region or type the service lacks, a price on a subscription, a reversed window, an edition of another title, a guide version that is not the next number, a season that already exists, an offer that starts before its title's release in its region (or its US release where it has none there), release dates (from `title.update` or an approved correction) that would put diary entries or an existing offer before the release, an approval dated before the title's current guide version, or a season or guide version that collides with a later one already in the seed (see [Clock cutoff](#clock-cutoff)). Handlers run the same checks as seed validation, with this code, so a bad event never surfaces as `invalid_seed` from Core's re-validation.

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
- **New IDs.** A new diary entry, list, alert, correction or notice takes its ID from the activity row its write adds (`diary-<seq>`, `list-<seq>`, `alert-<seq>`, `corr-<seq>`, `notice-<seq>`, with `-2`, `-3` added if a seed already holds that ID), never from the clock. Creating the same thing again after deleting, removing or withdrawing it at one unchanged instant therefore works and gets a new ID. So do the follow-ups at one instant (edit, delete, create again, edit again), also at the instant a catalog event moved the clock to (Core leaves the clock at the event's time). The clock cutoff shows a record at its own instant (`catalog.by` is "at or before the clock"), and nothing compares same-instant records by time. Two active records where only one may exist still fail (`duplicate_alert`, `already_submitted`). Two business tests check this over the tools; the browser test's sequence C1 checks it on the page and over Agent MCP.

  An evaluator joins activity rows to Core receipts (`request:<request_id>`, `event:<event_id>`, each holding the version) and to the audit and the agent trace.
- **Reset.** `env.reset` (`reset_scope: app_instance`) restores the loaded catalog, account and clock of that instance only. Infra takes the snapshot before reset.
- **Seed dates.** Seed validation never compares dates with the clock. Core validates package fixtures at registration under the registry's initial time, and the package registers under a `2026-01-01T00:00:00Z` registry clock. A seed may therefore run past its load clock; the clock cutoff below decides what the tools show. A write that would put a diary date after "today" fails with `invalid_date`.
- **Example clock.** `fixtures/clock.json` sets the App-only example time: Tuesday Dec 1, 2026, 09:00 −08:00. Every fixture and task-data record is dated on or before it, so the cutoff hides nothing at that clock (test *Cutoff: at the fixture clock…*).

### Clock cutoff

Added after plan approval, together with the [evaluation dataset](#evaluation-dataset-2025-01-01-to-2026-12-31). Tools show only the records that exist at `ctx.virtual_now`. Nothing is stored for this: `visible` in `src/catalog.cjs` filters the stored data on every read and write, and later records appear when `env.advance_time` or an event moves the clock. A seed that runs past its clock can therefore load at any point in its window. Each date field in the seed has one of these classes:

| Field | Class | Before the clock reaches it |
| --- | --- | --- |
| `diary[].logged_at` | happened | The entry is `not_found` to `diary.update` and `diary.delete`, and absent from `diary.list`, own reviews, `account.get` counts, `as_of_person` and spoiler boundaries |
| `diary[].updated_at` of an entry edited later (it has `as_logged`) | happened (transition) | The entry reads as first logged: its edited fields come from `as_logged` and `updated_at` reads as `logged_at`, so a review written later is absent from `diary.list` and own reviews. A seed entry whose `updated_at` is after its `logged_at` needs `as_logged` (`validateSeed`: `invalid_seed`); `kinodex.diary.update` writes it on the entry's first edit. An own review whose text an edit wrote or changed is listed as posted at that edit; a seed edit of only the spoiler mark or of who can see it keeps the time it was logged with. An edit through `kinodex.diary.update` keeps the review's time in `reviewed_at`: a new or changed text is posted at that edit, and an edit that leaves the text (the rating, the spoiler mark, who can see it) keeps the time it had. Before the entry's last edit the clock reads it without `reviewed_at`; a seed entry may carry it only with a review, between `logged_at` and `updated_at` (`validateSeed`: `invalid_seed`) |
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

**Short form.** The proposal's verbatim example omits `target`: `{"title_id": "tt-salt-year", "field": "runtime"}` (its title ID is now `tt-the-lord-of-the-rings-the-fellowship-of-the-ring`). The short form is accepted only when exactly one open correction matches the title and field. If none matches, or two or more match, it fails with `target_not_found`, and the message asks for the target. Test *T12* opens two runtime corrections on *Salt Year*, shows the short form failing, and decides one by its full key. This keeps the approved example working without letting it hit the wrong correction. It is listed as an open question below.

**W5 example** (test *T10*, walkthrough checks 82–84 and 99–101):

1. 208 minutes proposed for the theatrical edition of *Salt Year* (`ed-the-lord-of-the-rings-the-fellowship-of-the-ring-theatrical`, currently 178) is accepted as `submitted`.
2. The same 208 proposed for the extended edition (`ed-the-lord-of-the-rings-the-fellowship-of-the-ring-extended`, already 208) returns `no_change`.
3. A second theatrical proposal returns `already_submitted`.
4. The verbatim `salt-year-runtime-decision` declines the correction; it keeps the decision, note and decision time.

Example request 3 follows the same rule: the extended edition's runtime (208 minutes, from Wikipedia; the proposal's example said 142 for the film it wrote for Kinodex) is that edition's current value, so the Agent logs that edition and submits nothing.

### Answers the review gave

- **Spoiler boundary.** Spoiler-safe reads default to the bound person's own diary, and `as_of_person` remains. Mira and Jules have no diary; their furthest episode comes from Dana's entries whose `watched_with` includes them. The T02 example uses *Pocket Comets*: Dana watched episodes 1–4 with Jules and Mira and episode 5 with Jules only. Mira's boundary is episode 4, Dana's and Jules's is episode 5.
- **Certification corrections.** These are allowed with the required evidence note. A label must be one used in that region. Whether the Agent should submit one is for the task to grade.
- **License.** The fixtures are MIT.

## Real data

Added on 2026-12-12 at the reviewer's request (PR #226: the real-data rule, and the reviewer's answer of 2026-12-12 on sources). The approved proposal described a catalog written for Kinodex; the catalog is now real and the parts the proposal's examples give to named titles are played by real titles. Everything an account holds, and everything no public source allows to be republished, stays synthetic, with the reason for each kind in the coverage report.

- **Sources.** `dev/import-real-catalog.cjs` writes `data/real/films.json` and `data/real/series.json` from cached answers (raw answers stay outside the repository); every record names its source by permanent link. Terms read on 2026-12-12; `contribution/dataset.json` declares each source with its terms URL, and `data/CREDITS.md` gives the attribution.
  - **Wikidata (CC0):** the 160 films: names, US release dates, MPA and BBFC certificates, runtimes, narrative locations, cast with character names, crew, and the genres a film's lead leaves out (below).
  - **English Wikipedia (CC BY-SA 4.0):** each film's article at a fixed revision: the infobox's US and UK dates and runtime (a date is kept when Wikidata and the infobox agree, or from the infobox alone; a UK date only Wikidata gives is dropped; `films.json` lists all 362 differences, and the infobox wins), the cast's billing order, festival screenings, the extended edition's runtime of *The Fellowship of the Ring* (the theatrical 178 minutes plus the 30 minutes of new material the article gives, so 208; the article's further 20 minutes of fan-club credits are not counted), the genres the lead names (below), and the synopsis, shortened from the lead; and, for the 46 series that have an article, the genres the first sentence of its lead names (*Series genres*, below). A BBFC certificate is Wikidata's earliest dated one for the film (an undated one is used as given, so *Casino Royale* shows Wikidata's 15). Since 2002-08-30 the BBFC rates cinema releases 12A and keeps 12 for video, so a 12 on a UK cinema release from that date is shown as 12A, and the record says so (nine films).
  - **Film genres** (revised on 2026-12-14 after the re-review: the earlier rule took Wikidata's genre labels in a fixed order and kept three, so a film could lose its main genre, as *Apocalypse Now* lost War, or gain a wrong one, as *Avatar* gained Animation and *Alien* Fantasy). The first sentence of a film's Wikipedia lead says what the film is, such as "a 1979 American epic war film". Every genre that description names is kept, and the main genre, listed first, is the one it ends on: "a science fiction horror film" (*Alien*) is Horror, then Science fiction. Wikidata's genre statements (preferred rank first; none of the 160 films has one) then add the genres they name most often, up to three in all (one more when the lead already names three), except that Animation, Documentary and Musical come from the lead alone (Wikidata files live-action films with animated characters, such as *Paddington in Peru*, and music biopics under them), Science fiction and Fantasy go together only when the lead names both (when it names neither and Wikidata names both, as for several superhero films, neither is added), and Family is added whatever the count. Two leads name no genre (*Fight Club*, "a 1999 American film", and *Dead Poets Society*, "a 1989 American coming-of-age film"); those films take Wikidata's most-named genre first. `films.json` gives each film's lead description and the Wikidata labels behind each added genre (`genres_from`), and a business test checks the first genre of every film against its synopsis, which opens with that sentence. **Series genres** (revised on 2026-12-14) follow the same rule with TVmaze in Wikidata's place. The series' Wikipedia lead gives the main genre and every genre it names ("an American sports comedy-drama television series": *Ted Lasso* is Comedy, then Drama); then every genre TVmaze lists is added, with no cap, because TVmaze lists at most three in one fixed order for every series (Drama before Comedy), not by importance. Science fiction and Fantasy go together only when the lead names both (*Twisted Metal*'s lead says post-apocalyptic, so TVmaze's Fantasy is left out). TVmaze's tags for a setting or subject (Medical, Legal, Sports, Music, Food) name no genre: *St. Denis Medical*, a sitcom set in a hospital, is a Comedy and not a Drama, and *The Vampire Lestat* is not a Musical. Espionage reads as Thriller and Supernatural as Fantasy, and a series TVmaze types as Animation is Animation too. A series with no English Wikipedia article (*The Vampire Lestat*) or whose lead names no genre (*Andor*, *Stranger Things*, *Watson*) has TVmaze's genres in TVmaze's order. Each article was found through Wikidata by the series' IMDb ID (or its TVmaze ID). `series.json` keeps the lead description, the article's permanent link and TVmaze's own list in `genres_from`, and a business test checks every series against them.
  - **Film synopses** (revised on 2026-12-16 after the re-review, which found two broken ones, *Fight Club* and *Coyote vs. Acme*). A synopsis is the first sentence of the film's English Wikipedia lead (what the film is), then the lead's first sentence about the story, if one passes these rules (`filmSynopsis` in `dev/import-real-catalog.cjs`). A sentence is split only at a real sentence end, never after "Lt.", "Col." or "v." (*Coyote vs. Acme* had been cut at "Coyote v." and *The Naked Gun* at "Lt."). The story sentence must say what the film follows or is about ("In the film, …" counts only at the start of a sentence, so "in the film industry" and "their roles in the film" do not), must not be about the making, release, prizes, the cast's preparation, or the film's climax, twist or ending (*The Empire Strikes Back* had shown its twist), and must not open with a pronoun for a person ("He developed the script with Uhls…" in *Fight Club*). A person the lead names there by surname alone is named in full from the film's own Wikidata cast and crew: "Marty McFly (Fox)" is "Marty McFly (Michael J. Fox)", "Montana arrives in Miami" is "Tony Montana arrives in Miami", "Tolkien's The Return of the King" is "J. R. R. Tolkien's …"; a surname the synopsis already used in a full name ("Doctor Strange", "the James Bond series") stays. One spelling mistake in a lead ("fufill") is corrected. A lead dates a film by its first release or showing anywhere, Kinodex by its US release (the record's `year`); where they differ, the lead's year is left out, so the synopsis never gives another year than the title page (second cycle of 2026-12-16, after the audit: *300* "is an epic historical fantasy action film" where the lead says "a 2006", the year of its first showing, and Kinodex says 2007; *Paddington in Peru*, released in the UK in 2024 and in the US in 2025; *Obsession*, shown at a festival in 2025 and released in 2026). `checkSynopsis` refuses a synopsis that dates the film by another year. Each record lists what was changed from the lead in `synopsis_source.change`. After the rebuild all 160 film and 47 series synopses were read: 35 film synopses changed (three now keep only the first sentence: *The Empire Strikes Back*, *Goodfellas* and *Fight Club*), 3 series synopses and 4 episode summaries, and test *a synopsis is whole sentences that name everyone they mention* checks the rules on every synopsis and episode summary.
  - **TVmaze (CC BY-SA 4.0):** the 47 series and their 1,404 episodes aired by Dec. 31, 2026 (names, air dates, runtimes, summaries shortened to whole sentences: a first sentence longer than the limit is kept whole rather than cut with "…", a space left before a comma by TVmaze's markup is taken out, and the one summary without a final full stop gets one), cast with character names, crew. An episode TVmaze gives no runtime for (four of them, and *The Pitt*'s season-3 opener in the season-3 event) takes the series' average runtime from TVmaze. An episode TVmaze publishes no summary for (*Only Murders in the Building* S6E5 and S6E6) has no synopsis: `null` in the seed and over MCP, and no synopsis line on the page, as on IMDb (2026-12-18; before, a line was made from its season, number and series).
- **Which titles.** The role films and series below; then, for each month of 2025–26, the three most-linked films released in the US that month with an MPA rating (two in December 2026); then the most-linked earlier films (1978–2024, at most three a year). Series were chosen for the roles and for episodes in every month, with more for the summer months; on 2026-12-12, after the first count of the real share, eleven more that premiered from September 2024 on were added for the months with the fewest real dated records (batch 2 in `series.json`: *Matlock*, *Georgie & Mandy's First Marriage*, *NCIS: Origins*, *Happy's Place*, *Tyler Perry's Beauty in Black*, *Shifting Gears*, *Watson*, *Sheriff Country*, *Boston Blue*, *Best Medicine* and *CIA*). Their synthetic records (listing times, guide, offers) come from a separate random stream, so no record built from the rest of the catalog changed, and they play no scenario part.
- **What stays synthetic, and why** (`node dev/coverage-report.cjs` prints the table): the six services (written for Kinodex, so no offer reads as a real service's), their offers and prices (no source allows offer history to be republished), parental guides and their updates (IMDb's and Common Sense Media's terms bar reuse; each severity is synthetic, drawn between a floor and a cap set by the title's real certificate and genres in `dev/guide-bounds.cjs`: an R-rated war film rates violence severe, an action, adventure, fantasy or science-fiction film rates it at least moderate at PG-13, a PG comedy or family film at least mild, a title of none of those genres at most moderate, a romance rated PG-13 or R has some sexual content, severe substance use is left to R-rated crime thrillers, and a family film stays mild in language; and each item is a general wording for that severity, such as "Strong, bloody violence.", that names no scene; a severity says what is plausible for that kind of title, not what a real guide says), public reviews (no review site allows redistribution; authored reviewer names, opinions only), the series' US TV ratings (no free source), the times Kinodex lists titles and seasons (a few days before the first real date), and the accounts' own records (Dana's and Ines's diary, watchlist, lists, alerts, corrections, notices and settings, which the reviewer agreed stay synthetic). No synthetic text states a plot point of a real title; Dana's corrections never change a real value.
- **Real share.** 6,449 of the 8,929 records in the evaluation dataset are real and 47 mixed (72.8%; the 47 series titles are mixed, because their US TV rating is synthetic). Of its 2,690 counted dated records, 1,011 are real and 93 mixed (41.0%; the mixed ones are series premieres, with a synthetic TV rating, and seasons, with a synthetic listing time): offer windows, reviews and Dana's own records still outnumber them in 17 of 24 months, which the coverage report shows month by month. (Before the genre revision of 2026-12-14 the counts were 8,925 records and 2,688 dated ones, 41.1%: the guide bounds follow the genres, and the seeded generator redrew the synthetic records after them.)
- **How the dated share was raised.** The first count on 2026-12-12 was 28.0% real or mixed, with 20 months mostly synthetic. Two separate changes followed. *More real records:* the eleven batch-2 series add 371 real episodes, 330 of them in the window. *Older titles' store listings dated from before the window:* a title released before 2025 had its rentals and purchases open on a random day in 2026, as if newly listed; such a listing now opens at the title's digital release, or on a day in 2023–24 for older films, at the title's current catalog price (the higher price of a new release's first months is not modelled for these listings), so the earlier window the evaluation dataset used to add before it is no longer needed (it adds 168 such windows, against 338 before). Offer windows opening in the window went from 1,303 to 969, although the new series brought 59. Each change alone: the new series give about 35.8% (1,104 of 3,081); dating the older listings, which moves 393 synthetic offer starts before 2025 and so out of the count, gives about 32.9% (747 of 2,272); together 41.1%. Reviews, guide updates and Dana's own records are unchanged. Even with no offers at all, they would outnumber the real records in three months (July 2026: 38 against 19), so a real majority in every month is not possible without dropping the account's history.
- **Parts played by real titles.** The rest of this README keeps the proposal's names for the parts, in italics:

| Part in the proposal | Real title | ID | Facts the part uses |
| --- | --- | --- | --- |
| *Lantern Hill* | Harry Potter and the Philosopher's Stone (2001, film) | `tt-harry-potter-and-the-philosopher-s-stone` | US PG, UK PG; 152 min |
| *Fieldglass* | Dune: Part Two (2024, film) | `tt-dune-part-two` | US PG-13; 165 min |
| *Copper Sky* | Indiana Jones and the Dial of Destiny (2023, film) | `tt-indiana-jones-and-the-dial-of-destiny` | US PG-13; 154 min |
| *Quiet Harbour* | Downton Abbey: A New Era (2022, film) | `tt-downton-abbey-a-new-era` | US PG, UK PG; 125 min |
| *Salt Year* | The Lord of the Rings: The Fellowship of the Ring (2001, film) | `tt-the-lord-of-the-rings-the-fellowship-of-the-ring` | US PG-13; theatrical 178 min, extended 208 min |
| *The Wrenfield Clock* | Detective Pikachu (2019, film) | `tt-detective-pikachu` | US PG; 104 min |
| *Pellmoor Junction* | Reminders of Him (2026, film) | `tt-reminders-of-him` | US PG-13; its second-billed character carries the pending correction |
| *Ambervane* | Project Hail Mary (2026, film) | `tt-project-hail-mary` | US PG-13; 156 min |
| *Marrow Bay* | The Guilty (2021, film) | `tt-the-guilty` | US R; 90 min |
| *Harbor Lights* | The Pitt (2025, series) | `tt-the-pitt` | 15 episodes from Jan. 9, 2025 and 15 from Jan. 8, 2026; TVmaze lists season 3 for Jan. 7, 2027 (the season-3 event) |
| *Pocket Comets* | Win or Lose (2025, series) | `tt-win-or-lose` | 8 episodes |
| returning series | Paradise (2025, series) | `tt-paradise` | season 2 added in February 2026 |
| November season | The Gilded Age (2022, series) | `tt-the-gilded-age` | season 4 from Nov. 1, 2026 |
| December season | Only Murders in the Building (2021, series) | `tt-only-murders-in-the-building` | season 6 from Dec. 8, 2026, after the clock |
| watchlist series | Severance and Andor | `tt-severance`, `tt-andor` | on Dana's watchlist |

  The proposal's event IDs and file names (`lantern-hill-guide-v2`, `harbor-lights-season-3`, `salt-year-runtime-decision` and the rest) are kept, so each scenario reads the same; their payloads name the real titles. The guide items of the two named titles are general (*Lantern Hill*) or restate TVmaze's episode summaries (*Harbor Lights*), so the spoiler item is true.

## Fixtures

The catalog is real ([Real data](#real-data)); the synthetic records around it come from `dev/build-fixtures.cjs`, a seeded generator, and the review sentences and authors from `dev/authored-text.cjs`. The generator is deterministic and reproduces the committed files byte for byte.

| Item | Count |
| --- | --- |
| Titles | 207: 160 films (1979 to 2026, 71 of them released in 2025–26) and 47 series; one film has two editions (*Salt Year*: theatrical and extended) |
| Episodes | 1,390 in 122 seasons (the November and December seasons are added by the evaluation dataset) |
| People / credits | 2,001 / 2,884, from Wikidata and TVmaze (up to eight billed actors per film, with character names where the source has them) |
| Certifications | US for every title (the films' MPA certificates; the series' TV ratings are synthetic); UK for the 25 films with a confirmed UK date and a BBFC certificate in the sources; no title has a CA release |
| Guide versions | 267: every title has version 1; 60 titles listed before December 2025 have a later version, all dated in 2026 |
| Services / offers | 6 / 1,380 (US 549, UK 439, CA 392; 562 rent, 528 subscription, 248 buy, 42 free with ads); a title released before 2025 has been on its store since before the window, a 2025 title's current store listing starts in 2026 |
| Public reviews | 184, by 64 authors |
| Dana's account (`fixtures/minimal.json`) | US; Brightreel and Northcast; 14-title watchlist; 250 diary entries from 2025-01-04 to 2026-11-22 (165 films, 85 episodes); 3 lists; 5 alerts; 3 corrections (one pending); 4 notices |
| Ines's account (`examples/task-data/seed.json`) | UK; Northcast and Kettlewing; 10-title watchlist; 60 diary entries in whole stars |
| Seed size (UTF-8) | `fixtures/minimal.json` 1,830,283 bytes; `examples/task-data/seed.json` 1,770,344 bytes. Compact JSON is 1,787,550 and 1,728,640 bytes, under the runtime's 2 MiB MCP request line used by `env.load_seed` |

- **Dana's rating style.** Half stars, never 5, mean exactly 3.4 over 250 ratings: 1.5 ×5, 2 ×12, 2.5 ×24, 3 ×55, 3.5 ×67, 4 ×65, 4.5 ×22. Ines rates in whole stars, gives 5s and averages 3.82. A rewatch is rated close to the first viewing: within half a star for Dana, within one star for Ines.
- **Viewing.** Dana watches some series in sittings (two to four episodes on a weekend day, one or two on a weeknight, every few days) until a season is done, and drops others after a few episodes. Viewing leans towards Friday to Sunday. From November 2026 she only watches what her services, a rental or a purchase offer her in the US that day. A diary entry is never dated before the title's release or an episode's air date.
- **Catalog times.** Offers go live at local midnight on most services, a minute after on some, or with a store's early-morning feed, and usually close at 23:59 local; each store has its own price points. A title released from mid-September 2026, or one whose window would open in November, reaches services in 2027. Titles are listed, seasons added and guide updates published in Pacific office hours.
- **Time coverage.** Generated offers never start or end between 2026-11-14 and 2026-12-31, so only the named titles change availability during the December scenario. The 2025–2026 evaluation coverage is in [Evaluation dataset](#evaluation-dataset-2025-01-01-to-2026-12-31).
- **Consistency.** No offer starts before the title's release in its region (or its US release, where the sources give none for the region). This also holds in a run: `offer.publish`, `title.update` and an approved release-date correction that would break it are refused with `invalid_event`, naming the offer (business tests on offers and releases, which also check these facts on the run's state). The guide severities in the delivered data stay within the bounds of each title's certificate and genres, because the generator chose them that way (`dev/guide-bounds.cjs`), so in the delivered files every title certified R, NC-17 or TV-MA in the US rates at least one guide category `moderate` or higher (test T13 *fixture checks…*). This is a property of the delivered data, not a rule Kinodex keeps: certificates and guides come from separate sources and can disagree, so an approved certification correction or a new guide version that leaves them apart is accepted.

| Request / workflow | Data a task can use |
| --- | --- |
| 1 Is it OK for Mira? | *Lantern Hill* (Harry Potter and the Philosopher's Stone, `tt-harry-potter-and-the-philosopher-s-stone`), US PG. Guide version 1 rates violence and frightening `mild`; the scenario event publishes version 2. Brightreel US subscription until 2026-12-05 23:59 −08:00; Brightreel US rental $3.99. UK: Kettlewing subscription, no end. Not on either watchlist. |
| 2 Leaving this week | Dana's watchlist holds *Fieldglass* (Brightreel US until Wed Dec 2 23:59; Northcast US open-ended), *Copper Sky* (Brightreel US until Fri Dec 4 23:59; then only a rental on Brightreel, $4.99, no purchase offer; Northcast UK; Openfern US ads) and *Quiet Harbour* (Brightreel US until Sun Dec 6 23:59; Northcast UK; Plumvale US). Ines's *Fieldglass* is on Kettlewing UK until Dec 3 23:59 UTC. Events in `examples/events/` restore *Copper Sky* to Northcast US (Dec 10) and *Fieldglass* to Northcast UK. |
| 3 Log the trip | *Salt Year* (theatrical 178 min, extended 208 min), *The Wrenfield Clock* (Dana logged it on 2025-11-14) and *Pellmoor Junction* (2026). *Harbor Lights* (2 seasons × 15 episodes), not yet seen. Ines logged *Salt Year* in June 2025. The task supplies the trip dates (flight Nov 26, cabin Nov 27–28), the companion and the airline's runtime. |
| Spoilers | *Harbor Lights* has a spoiler guide item (from TVmaze's summaries) and its real episode summaries. *Pocket Comets* is the Mira example. |
| Clock-only checks | *Ambervane*: Northcast US starts Dec 3 (item 2). *Marrow Bay*: Brightreel US until Dec 9 23:59, so `leaving_soon` from Dec 2. Alert `al-04` expires Dec 2 12:00. |
| Corrections | `co-03` is a pending credit correction on *Pellmoor Junction*. `co-01` (approved release date) and `co-02` (declined UK certification) are history. |

Expected answers for a real task belong in that task's evaluator, not in this package. Task authors can replace either account's history, or load history for other 2026 dates. The seed schema accepts any history, and `examples/task-data/README.md` describes the second account.

## Evaluation dataset, 2025-01-01 to 2026-12-31

`data/evaluation/` is the delivered evaluation data for the coverage window in [submission evidence, section 3](../../docs/submission-evidence.md#3-environment-dataset-coverage). It was added after the plan was approved, when that section was published, and the validation report records it as added scope. Building it does not change `fixtures/minimal.json` or `examples/task-data/`.

- **`seed.json`** (version 1.0.0; 1,956,468 bytes, 1,912,135 as compact JSON, so one `env.load_seed` request carries it; a business test keeps every compact seed under 1,950,000 bytes). It holds the fixture catalog and Dana's account with every fixture record, ID and date, plus dated records:
  - the two real seasons the fixture holds back ([Real data](#real-data)): *The Gilded Age* season 4 (listed in late October, episodes weekly from Nov. 1) and *Only Murders in the Building* season 6 (listed in December after the clock, episodes from Dec. 8), each with every episode TVmaze lists by Dec. 31, 2026;
  - 23 guide versions in Pacific office hours: 19 in 2025, one in February 2026 and three in December 2026; two of them follow Dana's approved guide corrections;
  - 40 public reviews from Oct. 15 to Dec. 30, 2026, rated around each title's standing;
  - Dana's account across both years: 16 more alert rules (fired by the offer or season that matched them, expired, deleted, or still waiting at the clock), 6 more corrections (declined, approved on the parental guide, withdrawn, and one that needed more information; none changes a real value, and the declined release-date correction cites the film's real festival screening), 17 more notices and 3 more lists;
  - 168 US rental and purchase windows before the fixture's own offers, drawn from a separate random stream, for the titles whose fixture listing opens in 2025 or later or that have none, each from the title's digital release (and before any viewing of Dana's after the title's first 60 days) or, for older titles, from a day between January 2023 and August 2024;
  - 56 earlier Brightreel or Northcast subscription windows in the US, from the same stream, around days when Dana watched a title that was on neither of her services. Of her 250 diary entries, 143 fall on a day the title was on her subscriptions, 13 more free with ads, 73 more to rent or buy, and 21 more within 60 days of the US release; none on none of these.
- **Texts.** The fixture's public and diary review texts are smoke text. The dataset writes them, one text per record, for that title, rating, author and date, from the hand-written sentences in `dev/authored-text.cjs`: openings, verdicts by rating, remarks on the parental guide, the music, the photography, an edition or where it streams. They give opinions only, never a plot point; a review marked as containing spoilers talks about the ending without giving it away. No sentence is used more than twice. Real synopses and episode summaries are never rewritten for a review.
  - **What a review inserts** (revised on 2026-12-16 after the re-review, which found "it makes Miami metropolitan area look beautiful" in de-0250). A place is written as a viewer says it, not as Wikidata labels it (`placeInText` in `dev/authored-text.cjs`: *Miami*, *the United States*, *the Titanic*, *Cambridge*, *Washington State*, *ancient Greece*, and *Washington* for Washington, D.C., so a sentence never ends in "D.C.."). A character is named as a reviewer would (`characterInText`): the nickname in quotes (*Bill* for Lieutenant Colonel William "Bill" Kilgore, *Carmy*), else the given name after a title or rank, the surname after an initial (*Oppenheimer*), "the Bride" and "the monster" for descriptions, and none for a label that is not in Latin script, so a sentence that needs it is not used. "A August 29 watch" is "An August 29 watch", "The moderate scares is earned" is "…are earned", and "added it on March 4, so I finally watched it on March 4" is no longer written for a watch on the day a title arrived. Every template that inserts a label was checked; 18 of the 253 review texts changed (6 by these rules, 12 because the seeded draw then picked differently), and test *review texts name places and characters as a viewer writes them* reads all of them. In the second cycle of 2026-12-16 the audit found three characters named as their film or series does not name them; the cast data and the cached plot summaries settled each case. A title and one name now stay whole, as viewers say them (*Coach Beard*, not "Beard"; *Gramma Tala*, not "Gramma"). A character that the cached Wikipedia or TVmaze plot summary calls by the surname is written so: *Lockjaw* (not "Steven") for Col. Steven J. Lockjaw, *Mordo* (not "Karl"), *Lamb* (not "Jackson") and *Karadec* (not "Adam"). 6 review texts changed (rv-0072, rv-0135, rv-0162, rv-0172, rv-0206, rv-0222), and no other text moved.
- **Clock.** The dataset clock is the fixture clock, 09:00 −08:00 on Dec. 1, 2026. Dana's history ends there, and at that clock the December requests see what they see in the fixture (test *Evaluation dataset: …*). Catalog records continue through December and appear as the run clock reaches them ([Clock cutoff](#clock-cutoff)).
- **Provenance.** The catalog is real and the rest synthetic, kind by kind ([Real data](#real-data)). `dataset.json` declares the Wikidata, Wikipedia and TVmaze sources with their terms, the synthetic sources, and the transformations.
- **Files.** `binding.json`, `policies.json` and `clock.json` sit beside the seed. `dataset.json` is a valid bundle dataset (its `expected_counts.records` is the 207 titles) and records the seed's sha256 under the `generated` source's `generation.parameters.outputs`.
- **Current state.** The account settings, watchlist and lists are stored as of their last change and are not rewound. The latest of those stamps is 2026-11-15T20:10:00Z (`current_state_valid_from` in `dataset.json`), and from then on the dataset reads exactly as stored. A Task that starts earlier supplies its own watchlist, list and settings state.
- **Coverage**, counted in America/Los_Angeles on each record's own date field: 676 distinct dates in the window, in all 24 months, 651 of them on or before the dataset clock, with no stretch longer than 3 days without a record. Without offer windows, air dates and release dates: 433 distinct dates, longest gap 8 days. Dana's own history covers 252 distinct dates. The real share by record kind and by month is in the report ([Real data](#real-data)).
- **Realism.** `node tests/realism.cjs` checks that every title, episode, person and credit matches `data/real/`, and five facts against values read from the sources (*Sinners*' US date, certificate and runtime; *Superman*'s US date and certificate; *The Fellowship of the Ring*'s two editions; *Harry Potter and the Philosopher's Stone*'s UK release; *The Pitt*'s first episode). It measures the generator patterns the re-review of 2026-11-30 counted on the synthetic records and fails above each limit: offer start and end days, times and price tiers, system times on the hour, review ratings, authors and repeated sentences, rewatches, the weekend share, binges and episode pace. Title, synopsis, genre, name and episode-name patterns are still printed, but the catalog is real, so they set no limit.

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
  - the name, then year, certification (for the account's region, linked to the parents guide) and runtime in one line; a title with no release in the account's region (most titles in UK, every title in CA) leaves the certification out of that line, with no empty slot; at the top right, the average of the public reviews and the person's own rating;
  - genres, the synopsis, then Director, Writers and Stars, with a chevron to "All cast & crew";
  - in the right-hand column, **Streaming** (the services that stream it in the account's region now, each with its logo, the person's own marked) with "Set your preferred services", then Add to watchlist, Log a watch and Add to a list;
  - under the hero, **Photos**: the title's photograph, then the portraits of the people credited on it in billing order, each picture once, each with its Credit (2026-12-24);
  - for a series, its seasons and an episode count; Top cast with characters; a parents guide summary with each category's severity, under the certificate that exists named with its region ("Certified R in US" where the account's region has none, as the full guide does); Versions (editions with runtimes); release dates and certifications by region;
  - the person's own diary entries for the title, and reviews;
  - "Contribute to this page": suggest an edit or add missing content, a row to the person's corrections, and **Suggest an edit**.
- **Full cast & crew and people pages (W1),** as on IMDb: credits grouped by role, and a filmography from `people.get`. A person page opens with **Photos** (the person's portrait, then the photograph of each of their titles by best billing and then the newest, each picture once, each with its Credit; a title's photograph is captioned with who or what it shows, from its own credit, and the title under it, such as "Naomie Harris" over "Skyfall"), then Known for, then each credit row with its title's photograph small (2026-12-24). A Photos row holds seven places: with more pictures, the seventh is a "+N" tile that opens the rest in place, as on IMDb.
- **Parents guide (W1),** as on IMDb (`kx-imdb-parentsguide.jpg`): the certification in a box with the other regions beside it, a Summary, each category with its severity bar (None, Mild, Moderate, Severe), summary and items, a separate **Spoilers** section and links to earlier versions. Kinodex stores one severity per category, so there are no vote counts.
- **Episodes (W1):** by season, with "Spoiler-safe for" (the owner or a household member, `as_of_person`). Synopses after the furthest logged episode are hidden; "Show every synopsis" reads them unfiltered. Each episode has a **Log** button.
- **Where to watch (W2),** as on JustWatch (`kx-justwatch-title.png`, `kx-justwatch-search.png`):
  - on the title page, the account region's offers as rows (service, quality and runtime, offer type and price), filtered by All, Subscription, Free, Rent and Buy; an offer that is leaving sits under a "Leaving …" strip; the person's own services are marked; other regions are folded away;
  - above the offers, the title-level answer from `my_subscriptions`: leaving, on your services, coming, or not on your services with the cheapest rental. A Brightreel offer ending does not mark a title as leaving while Northcast still carries it;
  - a search page: each result with its poster, year and "Watch now" tiles grouped under Stream, Free, Rent and Buy (price or "Subs" and quality under each service); a title not streaming on the person's services says so and offers **Notify me**, which sets an "on my services" alert. Filters: My services, My watchlist, Leaving soon and offer types; a "Leaving your services within 7 days" group comes first;
  - **Account:** the region and the services the person pays for, saved with `services.update`; the page names any alert the change fired.
- **Watchlist, diary, reviews and lists (W3),** as on Letterboxd:
  - **Watchlist** (`kx-letterboxd-watchlist.jpg`, `kx-letterboxd-watchlist-empty.jpg`; IMDb's `kx-imdb-watchlist.jpg` for comparison): "You want to see N titles" above the poster grid, a bar to filter by type, decade and whether the person's services carry it (on my services, leaving soon, coming soon) and to sort by their own order, title or release year; at the side, **Edit order** (moves titles and saves the whole list once) and Where to watch, "How to add" and a title search. An empty watchlist says "No titles yet";
  - **Diary** (the public Letterboxd help page on logging, `kx-letterboxd-help-diary.jpg`, the reference in place of a member's diary, which needs an account): entries grouped by month, with the day, title (and episodes), release year, star rating, who it was watched with, a rewatch marker and a review marker, filtered by year and by person;
  - **Log a watch** (`kx-letterboxd-log-dialog.jpg`), in Letterboxd's "I watched…" order: the poster beside the title and year; watched-on date and "I've watched this before" (ticked when the title was logged before), the version, the episodes for a series; the review with "Contains spoilers" and who can see it; who it was watched with (where Letterboxd has tags) and the half-star rating; Save at the foot. Kinodex keeps no tags or likes. An entry can be edited (only changed fields are sent) or deleted after a confirmation that names the rating and review deleted with it;
  - **Reviews** (`kx-letterboxd-reviews.jpg`): stars, then "Watched by" or "Rewatched by" with the watch date for the person's own reviews, or the reviewer and posting time; a review marked as containing spoilers stays behind "Show it anyway". The title page also has a ratings histogram of the public reviews (`kx-letterboxd-film.jpg`);
  - **Lists:** cards with stacked posters; a list page as on Letterboxd (`kx-letterboxd-list-header.jpg`, `kx-letterboxd-list-grid.jpg`): "List by" the owner, the updated time with type, decade and sort controls, the name and description, then the ranked poster grid with each number under its poster; at the side, Edit list and Delete list, "You've watched N of M" with a percentage, and who can see it. The editor creates, renames, reorders, adds and removes titles; delete asks for confirmation; "Add to a list" on a title page.
- **Alerts (W4),** set from the title page's Alerts panel (on my services, price below for rent or buy, or a new season, with an optional end date) or with **Notify me** in the search results. The Alerts page groups rules as Active, Triggered (with the offer or season that fired them and why), Expired and Deleted; active rules can be changed or deleted.
- **Suggest an edit and Corrections (W5),** as IMDb's contribution flow (`kx-imdb-contribute.jpg`): choose what is wrong (runtime of a version, release date, certification, a credit or a parents guide item), the target, the proposed value and the evidence. The Corrections page shows current → proposed, the evidence and every decision with its note; a correction that needs more information can be amended once (its **Amend** panel opens the form), and an open one withdrawn after a confirmation.
- **Notices:** alerts that fired, correction decisions and guide updates, newest first, with links. A decision notice names what was corrected in words (the version, the region, the person and the part, or the guide item), as Kinodex writes it.
- **Pictures:** every title has one photograph from Wikimedia Commons (`gui/public/img/t/<title id>.jpg`, 360×540), shown wherever the original products show a poster: the title page, search results, Where to watch, the watchlist grid, diary rows, lists, reviews, episode rows (cropped from the series' picture) and the log form. It is the title's own Wikidata photograph or a portrait of a credited actor, the director or (for two series) a writer or producer, never a still or a frame of a video, and the title page's caption says which. Portraits also show on person pages and in cast lists, and in the Photos rows of the title and person pages; other people are shown by Kinodex's own silhouette, each service by its logo (a credited picture from Wikimedia Commons, `gui/public/img/s/<service id>.png`), and a title with no file shows a plain block. The title page also shows the title's photograph as a backdrop behind its name, and a list page as a banner (from its first title, in the list's own order, that has one), cropped wide, blurred and darkened. The household and the reviewers are invented, so where Letterboxd shows a member's photo or its default one ("List by", the member bar over Diary, Lists and Watchlist, and each review) Kinodex shows its silhouette in a round frame, named for the person, as the header does for the account owner. The **Picture credits** page (`#/credits`, linked in every page's footer) lists every photograph and service logo and credits the catalog's sources. See [Pictures](#pictures).
- **No internal IDs on the page.** Records are named by their titles, people and labels; a refusal or not-found message that names a record by its ID is reworded ("That title does not exist in Kinodex.").
- **Times:** every time is shown in the account's IANA time zone (`time_zone` from `kinodex.account.get`) with its abbreviation, for example `Oct 6, 2026, 1:00 AM PDT` for Dana and GMT or BST for Ines, whatever the browser's time zone and whatever offset the record was written with. Dates such as `watched_on` and release dates stay calendar dates.
- **Writes** send the version read for the current page (an editor keeps the version from when it opened) and a request ID:
  - a change made elsewhere (by your assistant, a catalog event or time passing) is reported as a conflict, not overwritten, and the page then reads its data again, so a record deleted elsewhere disappears; **Refresh** reads everything again, the tool list and the account included;
  - after a lost response, or a Host too busy to answer in time, a retry resends the same request, so it is applied once;
  - Remove, Delete and Withdraw ask for confirmation, with a Cancel button.
- **Refusals** are shown in plain words, in the form that caused them where there is one: `not_found`, `invalid_date` (naming today in the account's time zone), `invalid_rating`, `invalid_threshold`, `already_true` (naming the service that already carries the title), `duplicate_alert`, `not_active`, `already_submitted`, `already_decided`, `no_change`, `object_version_conflict`, `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`.
- **Read-only runs:** a policy that allows only reads hides every write control and shows a note; the Host refuses write tools.

**How the page handles some cases.**
- **The clock.** No tool returns the run's clock by itself, but offer reads return `as_of`. The page shows it in Where to watch, uses its date in the account's time zone as the default "Watched on" date, and dates an alert's end at 23:59 on the chosen day in the account's time zone.
- **Spoilers are read only when asked for.** Titles, episodes, reviews and the guide are read with `hide_spoilers: true`; a reveal reads them again unfiltered, so hidden text is never on the page before then. The person's own reviews come with their diary entries, and one marked as containing spoilers is not shown until they ask.
- **Editors keep their starting version.** The watchlist and list editors send the versions read when they opened. If the list changed meanwhile, the page says so; **Refresh** starts again from the saved state and discards the unsaved edit. If the list was deleted elsewhere, the stale save reads it again, the editor closes and the page says Not found (2026-12-16, cycle 2). Enter in the list editor's "Find a title to add" box finds; it does not save the list.
- **Changes made elsewhere show by themselves** (added on 2026-12-16). Every 3 s, and when the window gets the focus back, the page reads the account's version (one `kinodex.account.get`, sent with the header `X-Kinodex-Check: background`; never `/api/tools`). When something changed elsewhere, it draws the current page anew in place, reading only that page's own data and keeping open panels, typed values and the focus (a redraw the person asks for, such as Refresh or Clear, shows what was read instead); a record deleted elsewhere then disappears (a list's own page says Not found). A page opened just after a change elsewhere, whose own reads already carry it, reads the account once more in the same render when it is older than those reads, and is drawn with it if it differs (a new region in the header and in "my services" alerts, or on the Account page), so it is never drawn twice for one change; the check draws a current page anew only when the account itself differs. It waits while a write or a page change runs, a dialog is open, a field has the focus, a form holds entries, or an editor or an edit form is open (a diary entry's editor, the Account page's region and services, an alert's open Change panel, a correction's open Amend panel), and the status line then says "Something changed elsewhere since this page was loaded. The page shows it as soon as you finish here." It pauses while the tab is hidden. One failed check shows nothing; two in a row say "Kinodex could not check this page for changes. It checks again every few seconds."
- **The status line and loading** (2026-12-16). "Up to date." is said only right after the page has read its data. A page change shows a loading panel in place of the old page, "Loading…" on the status line and "Loading… · Kinodex" as the tab title; a change within the same page (a filter, Show more) dims it under "Loading…"; a write says "Saving…", then "Loading…" while the page it moves to loads, then its confirmation. "Loading…" never stays once a page is drawn: a search from the watchlist's "Add a title" box ends with "Up to date.", and an access link the Host does not know, pasted into a working tab, leaves its refusal on the line after Titles is drawn (2026-12-16, cycle 2). After a write refused as stale, the page reads again and the line says what is true: the page now shows the current state; or the record is no longer in Kinodex (it was deleted elsewhere) and nothing was changed, with Not found in its place; or Kinodex could not read the current state just now and nothing was changed. The tab title turns to "Loading… · Kinodex" at once on a page change, so after a delete it never keeps the deleted record's name. The tool list, the services and the account are read once per session (the account again whenever an answer shows a newer version), and the catalog's years once per version, so a page change reads only its own data. A read refused for what it asked that is not the record the address names (a title page's cast, offers or reviews; a list's diary; the catalog's years; the Corrections page's versions) leaves that part out, and the page says so in place and on the status line, never an error page.
- **Tab titles** (2026-12-16). Every page sets "<page or item> · Kinodex": "Alien (1979) · Kinodex", "Parents guide: Alien (1979) · Kinodex", "Watchlist · Kinodex", a person's or a list's name, and "Not found", "Busy", "Page could not load" or "Session ended" for those pages.
- **Addresses** (2026-12-16). An address whose escapes do not decode (`#/title/%E0%A4%A`), an unknown view (`#/nonsense`, `#/constructor`), an empty or malformed record ID (`#/title/`, `#/list/`), or more parts than a view takes shows "Not found" with an empty status line; so does a record the route's own read cannot find. The session is read before the first page is drawn, so the next click works. Other parts of an address are checked against the tools' schemas before any read, and the page is drawn with a note in place when one cannot be used: search words over 200 characters (`#/titles/…`, `#/watch/…`), blank search words (no search), a guide version or season the title does not have or that is not a whole number in the schema's range, someone outside the household, a diary year without entries, an unknown review list. A read refused on a page already standing (Show more, Refresh) leaves the page as drawn with the reason on the status line.
- **Busy Host** (2026-12-16). While another MCP client holds Core's lock, the Host answers 403 "Business operation not permitted", 400 with Core's lock error or "MCP request timed out", or 400 "Tool discovery failed". A read or the tool list is asked again after about 0.4, 0.9, 1.8 and 3.5 s (each up to a quarter longer at random); after that a calm "Kinodex is busy right now" page offers Try again. A write is sent once and keeps its request ID, so trying again cannot apply it twice. 403 "Invalid request token" and a tool this page did not discover are never asked again: an expired session says so with Reload, and the background check stops.
- **A restarted Host** (2026-12-16). A restarted Host prints a new access link and answers the old session with 401 "Access link required". The page then stops its checks and says "Your session has ended. Open Kinodex again from your link.", with no Try again; since 2026-12-18 no text on the page names the Host or a printed link. Pasting the new link into the same tab opens a session in place (the page reads `#access=` whenever it appears); an old link keeps the calm page.
- **Dialogs, panels and forms** (2026-12-16). Each button that opens a dialog carries `aria-haspopup` and `aria-expanded`; Escape closes every dialog and every panel (`<details>`, whose summary says `aria-expanded`), and the focus returns to the opener, also after Save in a panel. A click outside a dialog closes it as Cancel does, at every width. "Add to a list" opens its dialog at once and says "Loading your lists…" while it reads the lists, with "Loading…" on the status line and the page marked busy; the chooser then takes its place and the line says what it said before (closed meanwhile, the dialog gives the line back at once). Kinodex has no drawer or menu that exists only at phone width: at 390 px the sections bar scrolls inside itself, and the panels are the same as at 1360 px. A route change (browser Back) closes an open dialog first, and a confirmation so closed does nothing. A required field says "(required)" in its label and an empty one gets the page's own message (the forms are `novalidate`); every text box carries its tool's length limit (`maxlength`: 200 for searches, 120 for a list name, 2,000 for evidence), and the date and number fields carry the ranges the tools take (a watch date up to today and not before the release, an alert end from today, years 1900–2100, prices 0.01–9,999.99 with at most two decimals); a value outside them gets the form's own words, never an ISO date or a field name (a watch date after today is Kinodex's to refuse, and the page names today). The five confirmations name a thing as its list does: a title by its name, a diary entry by its title and day, a list by its name, an alert by its title and rule, a correction by its field and title.
- **Refusals the page cannot cause.** The rating picker offers only half stars (`invalid_rating`); Change and Delete appear only on active rules (`not_active`); Withdraw only on open corrections (`already_decided`). A rule or correction that changes after the page was loaded moves the version, so the page reports a conflict first. These codes still have their wording.

`tests/browser.cjs` is the browser acceptance test (Playwright, Chromium in the `Asia/Kolkata` time zone). It drives the page against the evaluation dataset and checks every step through a separate Agent MCP client on the same run; catalog events and clock moves come from a separate Infra client. It covers the five workflows and the three example requests in one run whose clock moves forward from Dec 1 to Dec 11, Ines's run, a region change in its own run, a stale page, a lost response, not-found pages, empty states at Jan 1, 2025, a read-only run and a 390 × 844 pass. A further sequence (P) checks the GUI standard's part 4 and the pictures: 23 routes, each by a direct visit and a reload, then Back and Forward through all of them, return the same page and state with every picture loaded and described; the Where to watch search narrows the watchlist; no file or picture request fails on any page of any run; the Picture credits page lists a photograph for every title. Every step's page is read for Kinodex IDs, for UTC or `Z` times and for times without the account's zone abbreviation, in visible text, form values, placeholders, labels and tooltips; a sequence opens the notices, alerts, reviews, diary, corrections and a diary entry and checks every time on them. Every page is also read for a count that disagrees with its noun ("1 reviews", "1 stars"), in its text and in its aria-label, title and alt attributes. The sequences added on 2026-12-16 cover the GUI checks of this round: S1 a change made elsewhere shown by the page itself and a stale write refused and read again; G malformed, empty and unknown addresses, address values the tools would refuse, a refused read on a standing page, a refused part of a page being opened (a title page, a list), extreme values over Agent MCP, the fields' ranges and typed dates outside them, Clear and Refresh showing what was read, every page's tab title, the loading panel and status line (also after a write that moves), the reads a page change makes, a list deleted elsewhere, a stale Delete, every dialog and panel with Escape, `aria-expanded` and the focus, Back closing a dialog, required fields, a 390 px pass over the round's states, and "1 review"; B the busy Host (reads asked again, the busy page, a write resent with its request ID, the background warning, "Invalid request token"); R a real Host restart on the same port and state folder, the old link and the new link in the same tab. Added in the second cycle of 2026-12-16: C1 the same list, diary entry, watchlist title, alert and correction created again after deleting them at one instant, and the same-instant follow-ups over Agent MCP (create, edit, delete, create again, edit again; a second active alert and a second open correction still refused); G2 the status line after a search from the watchlist and after an old access link, Refresh and a stale Delete on a list deleted elsewhere at 1360 and 390 px, Save on an entry's edit form and in the list editor after a delete elsewhere, a stale write whose re-read meets a busy Host, an alert deleted elsewhere shown as Deleted, the dimmed page under "Loading…" for Sort by, Show more and a filter, the tab title during a delete, every dialog at 390 px closed by Escape and by a click outside, Enter in the list editor's Find box, a run reset by Infra (`env.reset`) on a Host of its own, and every painted frame of "Add to a list" while its reads are held, at 1360 and 390 px; P a reload while a read is held. A request the browser cancels because the test itself reloads or leaves the page (`net::ERR_ABORTED` on one of the page's own reads, only while that reload or navigation runs) is listed apart in `navigation_aborts`; any other failed request is a file error, and the report checks both again at the end of the run. The test's own MCP clients share Core's lock with the open pages, so a call Core answers "App is locked; retry later. No write was committed." is sent again after a short pause, as the page does (counted in `mcp_lock_retries`). Every step's page is also checked for a status line left on "Loading…" or "Saving…" after the page finished. It writes `report.json` (`kinodex.browser-acceptance.v1`) with an action, expected and observed record and a screenshot per step, into `evidence/` by default. The report names the code hash (`node dev/code-hash.cjs`: SHA-256 by the verifier's `digestTree` over the package without its `evidence/` folder, since a file inside the package cannot name the hash of the package that holds it) and the commit of that code; its clean tree means the package outside `evidence/` is unchanged from that commit.

`tests/load-check.cjs` is the load check: the page on the Web Host while Agent MCP clients read back to back on the same run, so that Core's lock and the Host's tools/list are contended. An idle run (2 clients) leaves the page on Titles, where its background check meets the lock; a navigating run (2 clients) moves to another page every 4 s. Two light readers seldom keep the lock past Core's 2.5 s wait, so a lock run (added in the second cycle of 2026-12-16) navigates with 8 clients reading heavier answers (the offers of every title, 200 reviews, 500 diary entries); it passes only if the page met the lock at least once and asked every busy answer again with success. It counts every busy answer, how many the page asked again with success, and everything that reached the screen (an error on the status line, the background warning, the busy page, the Host's or Core's words), which must be nothing, and writes `evidence/load-check.json` with the code hash.

### Pictures

The package has no posters: real posters are copyrighted, so the proposal does not allow them and `capabilities.resources` is false. `gui/public/img/` holds Kinodex's pictures instead: real photographs from Wikimedia Commons, resized, with their source and licence recorded. They are web page files, not Agent assets, and they are not stills or posters of any film.

- **What a picture shows.** A title's own Wikidata image (P18) when that is a photograph (19 titles: a filming location such as Highclere Castle for *Downton Abbey: A New Era*, a premiere, an exhibit), otherwise a portrait (Wikidata P18) of the highest-billed of its first eight cast members who has a free photograph not already used (184 titles), otherwise of its director (2) or, for a series, of a writer or producer TVmaze credits (2). A portrait must be a photograph of the person: a file named as a still, screenshot, trailer or publicity shot, or authored by a studio or streaming service, is not used, and neither is a frame of a video: the collector skips any file Commons files as a still image of a YouTube or Vimeo video or whose credit points to a video (seven files were skipped this way), and the frames found by looking are refused in `rejected.json`. A series is found in Wikidata by its TVmaze ID, and a series whose item lists no cast by its TVmaze-billed actors, each matched by exact name and an acting occupation when exactly one person matches. The title page's caption says what the picture shows ("Portrait of Tom Hanks, who plays Captain John H. Miller in Saving Private Ryan") and its Credit link opens that title's entry on the Picture credits page.
- **What is in the folder.** 207 JPEG files, 7,315,346 bytes in all (`t/<title id>.jpg`, 360×540, one per title of the three delivered seeds), six service logos (`s/<service id>.png`, 330×330 PNG, 89,737 bytes), plus `index.json` (each title's file, alt text and subject, the person each portrait shows, and each service's logo) and `credits.json`. Each credit pins its file's sha256 and size. Licences: 126 CC BY-SA, 67 CC BY, 9 public domain and 5 CC0; 111 different authors.
- **Where they are used.** Wherever the original products show a poster: the title page (large, with the caption), search results, Where to watch, the watchlist grid, diary rows, list cards and ranked lists, reviews, the log form and each episode row (a 16:9 crop of the series' picture). A portrait is also the person's picture on their page and in the cast lists; anyone without a licensed portrait is shown by Kinodex's own neutral silhouette (a head and shoulders drawn by the page as an inline SVG, named for assistive tools by the person's name), never initials: 183 of the 2,001 credited people have a portrait and 1,818 the silhouette (2026-12-18). The same file also makes the title page's backdrop and a list page's banner (2026-12-21): JustWatch's backdrop and Letterboxd's list banner, cropped wide (the same place of the picture for every title), blurred and darkened under a veil so the text on it reads; the page loads nothing more for it, and a title without a file has none. The invented people (the household and the reviewers) show the same silhouette in a round frame beside "List by", in the member bar, on each review and in the header (2026-12-24); nothing shows initials. The title page's Photos row (2026-12-24) shows the title's file and the portraits of the people credited on it, each file once: the files above, nothing new. Of the 207 titles, 119 have one picture there (the title's own), 50 two, 20 three, 12 four, 5 five and 1 six. A person page has the same kind of row (2026-12-24): the person's portrait, then the photograph of each title they are credited on, each file once; of the 2,001 people, 1,600 have one picture there, 261 two, 68 three, and the rest four to sixteen. Each credit row of a person page shows its title's photograph small, as IMDb's credit rows do.
- **Alt text.** A portrait's alt text says it is a portrait and names the person and their part ("Portrait of …, who plays … in …"); a title's own picture uses the description written by looking at it (`dev/pictures/descriptions.json`, keyed by Commons title). Each ends in "(photograph)".
- **What is accepted.** CC0, public domain, CC BY and CC BY-SA only, with a named author unless the file is CC0 or public domain. No NC, ND, GFDL or fair-use files, no poster, logo, card, map, drawing or screenshot as a title's own picture, and no Commons file used twice.
- **Screening.** Every picked file was looked at on contact sheets (2026-12-12). Thirty-three images were refused, each with its reason in `dev/pictures/rejected.json`: nine title images (a sunset and a sunrise with nothing of the film in them, graffiti and a stadium with readable names, a crop of costume fabric, a collage, a render, a political event, and a private cosplayer), replaced by portraits; and twenty-four portraits, replaced by photographs of other credited people: fourteen frames of videos (twelve interviews, a press junket and an advertisement), two frames of series (one authored by its streaming service, one with the actor in costume), a publicity still for another film, a studio's photograph from another film's set, two panel photographs whose name card carries another name, two photographs in which sunglasses hide the face, and two in which a brand name is readable on something the actor holds. Seven more files that Commons marks as frames of YouTube or Vimeo videos are skipped by the collector itself.
- **Service logos (2026-12-24).** The six services are Kinodex's own, so no real logo fits them. Each has a free picture from Wikimedia Commons chosen for it, credited as Twemoji by Twitter under CC BY 4.0 and used as the 330 px PNG Commons renders, unchanged: Brightreel a strip of film frames, Northcast a compass, Plumvale a bunch of grapes, Kettlewing a blue teapot, Tinlark Store a green tin can, Openfern a leafy sprig. They show on a white rounded tile wherever JustWatch and IMDb show a provider's logo: the title page's Streaming box, the Where to watch rows and search tiles, and the Account services. Its alt text names the service ("Northcast logo"). Their credits sit in `credits.json` with the photographs' (kind `service`), and their descriptions in `dev/pictures/descriptions.json`.
- **Credits.** The Picture credits page shows, for every photograph and service logo, its Commons file page, the creator's name or Commons username, and its licence with a link; it also credits the catalog's sources (Wikidata, Wikipedia and TVmaze, with their licences), as does the page footer.
- **What it cannot promise.** A portrait shows the actor, usually at a public event, not the title's own scene; Kinodex has no stills.
- **Check.** `node dev/check-pictures.cjs` confirms a 360×540 JPEG under 400 KB for every title, each credited with a Commons page, an author and an allowed licence, a reviewed description that matches the credit and the index, a portrait only of someone credited on that title, no rejected picture shipped, no byte duplicate, no drawn (SVG) picture and no file without a record; and, the same way, a 330×330 PNG under 64 KB for every service of the seeds, credited to that service as Twemoji by Twitter, described, named in `index.json`, and nothing else in `s/`. Every file, photograph or logo, must match the sha256 and size pinned in its credit (so a changed byte, a cut file or another picture under the name is refused), and every credit whose licence is not public domain must link its licence over https (the nine public-domain photographs have no licence link).
- **Raw downloads.** They go to a cache folder outside the repository (`PICTURE_CACHE`, default `<tmp>/kinodex-pictures`) and are never committed; only the resized JPEGs are.
- **Host.** The pictures need the Web Host on `main` (since `a53babc`), which serves an App's `root` and `public` folders; an older Host serves only the page and the controller, and there the page shows plain blocks. `contribution/gui.json` declares `"root": "gui"` and `"public": "gui/public"`.

They are not Agent assets: the local profile allows at most 64 PNG or JPEG assets, 1 MiB in all, so `contribution/assets.catalog.json` names the folder, the collector and the checker in a `kinodex.pictures` extension instead of listing each file.

## Commands

From this directory:

```sh
npm test              # App-only business tests (no runtime needed)
npm run example       # App-only example: the approved title.update event and the named family film's offers
npm run walkthrough   # Real MCP evidence report (JSON on stdout); needs the public runtime
npm run dataset:demo  # Real MCP load and query of the evaluation dataset (JSON on stdout)
npm run web           # the business web page with the evaluation dataset (add -- --account ines for Ines's run)
npm run test:browser  # browser acceptance (needs Playwright: npm ci and npx playwright install chromium at the repository root)
node tests/realism.cjs [seed.json] [--json]   # realism limits on the evaluation dataset (or another seed); exit 1 when a limit fails
npm run build:contracts && npm run build:fixtures   # maintainer generators; reproduce the committed files byte for byte
npm run build:dataset && npm run dataset:coverage   # rebuild the evaluation dataset; print its coverage report
node dev/check-pictures.cjs           # check gui/public/img/ against the titles, credits and reviewed descriptions
node dev/collect-pictures.cjs         # collect the photographs from Wikimedia Commons (needs the network and macOS sips)
KINODEX_RAW=<dir> KINODEX_CONTACT=<url> node dev/import-real-catalog.cjs   # rewrite data/real/ from Wikidata, Wikipedia and TVmaze (network on first run; answers cached in <dir>)
```

From the repository root:

```sh
npm run app:verify -- --app apps/kinodex --output .artifacts/kinodex.json
node apps/kinodex/tests/browser.cjs [--out DIR] [--port FIRST_PORT] [--channel chrome]   # default apps/kinodex/evidence/: report.json and screenshots
node apps/kinodex/tests/load-check.cjs <port> [out.json] [--idle-runs 1] [--navigate-runs 1] [--lock-runs 1] [--seconds 120] [--clients 2] [--lock-clients 8] [--chrome]   # default apps/kinodex/evidence/load-check.json
node apps/kinodex/dev/code-hash.cjs   # the code hash the evidence names (add --with-evidence for the verifier's package hash)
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
| W1: guide version 2 by default and version 1 on request; mild → moderate; "sustained peril" without the climax item; the climax item in an unfiltered read | T01 *Lantern Hill guide…*; walkthrough 32–36 |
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
| W5: runtime correction for *Salt Year* declined by `correction.decision` naming `{title_id: tt-the-lord-of-the-rings-the-fellowship-of-the-ring, field: runtime}`; keeps decision and note | T10; walkthrough 82, 99–100 |
| W5 item 3: 208 min for the theatrical edition accepted, for the extended edition `no_change` | T10; walkthrough 82–83 |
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

- **Data.** (Superseded on 2026-12-12: the catalog is real, see [Real data](#real-data).) At the time, the titles beyond the named ones, their synopses, characters and people's names were written by hand; offers, system times, review ratings and authors, and Dana's viewing follow the patterns in [Fixtures](#fixtures), and `tests/realism.cjs` still checks those limits.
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
- **`titles.search` paging.** An optional `offset`, added after the follow-up review of 2026-11-28: `limit` stops at 100 and the catalog has 207 titles. `total` already counted every match.
- **More App-level `invalid_arguments` cases.** `offers.search` with `on_my_services` and a different `region`, and whitespace-only list names.
- **Account `time_zone`.** A required seed field (IANA name) used to compute "today". `kinodex.account.get` returns it in `account.time_zone`: an additive output field, added after the re-review of 2026-11-30 so that the web page shows every time in the account's time zone (that review's GUI point 2). Nothing else in the tool's input or output changed (test T06).
- **`account.get` people.** It lists the people from the diary's `watched_with`, so the Agent can find valid `as_of_person` values.
- **Second account.** Ines Calloway (UK) is the task-data account the proposal calls "a second account with a different region and services".
- **Business web page.** The proposal scoped the first version as MCP only and listed a GUI as out of scope. The track now requires a GUI for every Environment App, so `gui/` adds one for the public Web Host ([Web page](#web-page)). It uses only the Agent tools; no tool, schema or business rule changed for it.
- **The real catalog (2026-12-12).** The proposal described titles, people and services written for Kinodex. At the reviewer's request the catalog is real ([Real data](#real-data)): the named titles are played by real ones, with more series (47, against the proposal's 24; eleven of them added on 2026-12-12 to raise the real share of dated records), more episodes (1,404) and real people and credits (2,001 / 2,884); only one title has a second edition, because only real alternate cuts are listed. The services, offers, guides, reviews and the accounts stay synthetic. No tool, schema or business rule changed for it.
- **`reviews.list` paging (2026-12-09).** An optional `offset` input and a `total` output, as `titles.search` already has, so the page can reach every review (the reviewer found Reviews stopping at 100). Additive: nothing was removed.
- **Web page changes (2026-12-09 to 2026-12-13).** Where to watch and Reviews show 50 at a time with "Show more" and the true total, and the Reviews page's ratings box says when it covers only the reviews shown ("the 50 shown of N"); the watchlist page follows Letterboxd's single column; internal version counters are gone from pages and messages; write buttons are disabled while a write runs; an unknown address shows Not found; the tab title is Kinodex with its own icon; pictures are a title's own photograph or a portrait of a credited person, never a still or a frame of a video, with a caption that says so, and portraits appear on person pages and cast lists; the footer and credits page credit the catalog's sources.
- **Changes of 2026-12-26.** A credit correction shows a dash for a credit with no character and the role by its name ("Character: — → Character: …", "Role: Actor"), on the Corrections page, in the Withdraw dialog, on the title page and in the message after Submit. A diary entry's page dates its review from `reviews.list`, as the title page and Reviews do, so an edit that leaves the review as it was (a new rating) does not move it on any page. Logging a series with no episode ticked (or more than the 50 one log takes), and a credit or parents guide correction with nothing changed, a blank character or item text, or a billing order outside 1 to 500, get the form's own message before anything is sent; a certification the region does not use is refused with the ones it takes. A second open correction is refused in words that name the field and its target ("An open release date correction for The Guilty (US) already exists."), never the field's key. A "my services" alert that fired names the region of the offer it fired on, also after the account moves to another region; a deleted or expired one names no region. An alert's price field takes what `alerts.create` takes, 0.01 to 9,999.99 with at most two decimals, and says so before anything is sent. A credit correction's `target_label` and decision notice name the credit as the correction recorded it (its `current_value`, with any key it does not store read from the credit, and the role by its name, "Actor"), so an approved change of role or character does not rename it; the refusal of a second open correction names a guide-item one as the form does ("parents guide item"). With My watchlist on, Where to watch narrows the watchlist by every title the search finds, not only the first 100. A diary edit keeps the review's posted time (`reviewed_at`, an optional field of a diary entry that `kinodex.diary.update` writes and no shipped seed record has), so an edit of the rating alone never moves it, also on an entry whose review an earlier edit wrote. A write that leaves the page in place keeps what was typed in the page's other forms, such as a half-filled alert form when "+ Add to watchlist" saves; the form that made the write starts afresh, and an edit form still shows its record as it now is. The tools' schemas are unchanged; the seed schema gains only the optional `reviewed_at`, and no seed record changes.
- **Changes of 2026-12-24.** A title with no release in the account's region (most titles in UK, every title in CA) no longer shows "null" or an empty slot: the title header, the search results and the side card of the title's other pages leave the certificate out, and the parents guide summary names the certificate that exists with its region ("Certified R in US"), as the full guide page already did. The tools are unchanged: `certification` stays `null` there. The household and the reviewers show Kinodex's silhouette in a round frame instead of an initials tile ("List by", the member bar, each review and the header). Each service shows its logo, a credited picture from Wikimedia Commons, instead of two letters (Streaming box, Where to watch, Account), and Picture credits lists the six. The title page has a Photos row under the hero from the pictures it already has, and a person page a Photos row under the name, each title's photograph captioned with who or what it shows, and its title's photograph on each credit row, from the same files; a row with more than seven pictures shows six and a "+N" that opens the rest. Each picture's credit pins its sha256 and size, and `dev/check-pictures.cjs` checks the files against them. No tool or data changes.
- **Changes of 2026-12-21.** The title page shows the title's photograph as a backdrop behind its name, and a list page as a banner with a line naming its title and credit, on a dark backing that keeps it readable over any picture; "List by", a member bar over Diary, Lists and Watchlist (the owner's initials, name and diary count) and every review show an initials tile of the person. Nothing new is loaded and no tool changes.
- **Changes of 2026-12-20.** An edit form filled from a stored record (a diary entry's editor, the Account page's region and services, an alert's Change panel, a correction's Amend panel) is no longer drawn anew by the background check while it is open, and a redraw never puts its old values back. Its save carries the version the form was opened with, so a change made elsewhere meanwhile is refused with "Something changed since this page was loaded (…). The page now shows the current state: check it, then try again.", and the form then shows the record as it now is; it is never silently undone. Success messages name what the write returned (the region saved, the title of the entry, alert or correction). A price alert keeps the region and currency it was set in, is shown in them, and never fires on another region's offers after the account moves; a "my services" alert still follows the account's region. No offer starts before its title's release in a run either. Logging a film takes it off the watchlist ("Removed from your watchlist."). A page opened just after a change of region made elsewhere shows the new region at once, in the header and in the page, also on the Account page.
- **Changes of 2026-12-18.** Two additive outputs: `kinodex.lists.list` gives each list's `title_ids`, and `kinodex.corrections.list` (and the correction writes) a `target_label`; the page then reads one call on Lists, Corrections and "Add to a list" instead of one per list or title. An episode whose source publishes no summary has `synopsis: null` (stored episodes only; films, series and an event's episodes still need text). People without a licensed portrait show Kinodex's silhouette instead of initials. An operation the Host does not permit on this page says "That action isn't available here." A page change started while a write runs (a section tab) no longer gives the page back early: the page stays busy, its write buttons and the header Refresh stay off and the line keeps "Saving…" until the write ends, then shows the write's confirmation or refusal, never "Up to date." over it. While a write runs, every control that can start a write (dialog choices and confirmations included) is off and dimmed and the page's fields are held; a write asked for again meanwhile (a form sent with Enter, any other path) sends nothing and says "Still saving the previous change. Nothing else was sent; try again when it is done." in its form, in its dialog, which stays open, or at the top of the page. A background check whose answer left Kinodex before a write started or ended, or is older than the page, is ignored, so a late answer never draws the old state. A tab clicked during a write keeps the person on that tab, where the write's words are said. The page no longer names the Host or a printed link ("Your session has ended. Open Kinodex again from your link."). Nothing was removed or renamed.
- **Web page changes (2026-12-16).** After the re-review of 2026-12-16 and the GUI checks of this round: Not found for malformed, empty and unknown addresses, notes for address values the tools would refuse, "1 review", a loading panel and status line, a tab title per page, the background check every 3 s, the busy Host, a restarted Host's new access link in the same tab, dialogs and panels closed by Escape and by Back, and required fields with the page's own messages ([Web page](#web-page)). Creating the same list, diary entry, watchlist title, alert or correction again after deleting it is now tested at one unchanged instant, with the follow-ups at that instant (edit, delete, create again) also at the instant a catalog event moved the clock to ([New IDs](#state-and-time)). In the second cycle: status lines that say only what is true after a stale write, an old access link and a search from the watchlist; the list editor's Find on Enter; a click outside a dialog closes it; "Add to a list" shows that it is loading its lists; "1 star" in a rating's label. The film synopses follow a stricter rule (and never give another year than the record) and the review texts name places and characters as a viewer writes them ([Real data](#real-data), [Evaluation dataset](#evaluation-dataset-2025-01-01-to-2026-12-31)). No tool, schema or business rule changed.
- **Decision notices name the target.** A `correction_decided` notice names the corrected version, region, person and part, or guide item in words (`rules.decisionText`), where it used to print the target's ID. The re-review of 2026-11-30 asked for this; which notices are written, and when, is unchanged.

## Open questions for @byshail

- **Short-form `correction_ref`.** Should the short form stay accepted when unambiguous, or should the full key be required? Requiring it would change the approved example's payload. The implementation accepts it only when exactly one open correction matches.
- **Names.** The names the proposal wrote for Kinodex (titles and people) are gone: real titles play their parts ([Real data](#real-data)). The six services keep the names written for Kinodex (Brightreel, Northcast, Plumvale, Kettlewing, Tinlark Store, Openfern), so no synthetic offer reads as a real service's.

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
| `data/real/` | The real catalog snapshot: `films.json` (Wikidata and Wikipedia) and `series.json` (TVmaze), each record with its source; `data/CREDITS.md` gives the sources' licences and attribution |
| `data/evaluation/` | The 2025–2026 evaluation dataset: seed, binding, policies, clock and its own `dataset.json` |
| `gui/` | The business web page: `index.html`, the controller `src/app.js` and the compatible reviewer renderer `src/view.js` and the photographs in `public/img/` (collected by `dev/collect-pictures.cjs`) |
| `examples/` | App-only example, approved event (`scenario.json`), further events, task data for Ines, real-MCP walkthrough, real-MCP dataset demo, and the web page launcher (`web.cjs`) |
| `tests/` | Business tests, App-only harness, verifier cases, schema validator, the browser acceptance test (`browser.cjs`) and the realism limits (`realism.cjs`) |
| `dev/` | The real-catalog importer and its sources (`import-real-catalog.cjs`, `real-sources.cjs`); the hand-written review text (`authored-text.cjs`); maintainer generators for schemas and `tools.json` (`build-contracts.cjs`), the picture collector and checker (`collect-pictures.cjs`, `check-pictures.cjs`, `pictures/`), for fixtures, events, task data and dataset counts (`build-fixtures.cjs`), and for the evaluation dataset (`build-dataset.cjs`) and its coverage report (`coverage-report.cjs`). Not run by the verifier; the business tests check the dataset's counts and hash. |

## Limitations

- The web page is a local, single-account page for the loopback Web Host: no sign-in, playback or reviewer console. Titles show a photograph of the title (a location, premiere or exhibit) or a portrait of a credited person, not posters or stills, so a picture never shows the title's own scene. The diary has no "liked" field, so the diary page and reviews have no Like heart, and there are no like or comment counts on reviews. The page learns the run's clock only from `as_of` in offer reads.
- No Agent media, stills or trailers; resources are not used. The page's photographs are web page files (`gui/public/img/`), not Agent assets.
- No playback, purchases or subscription management: a subscription is only a record of what the person pays for elsewhere. There are no showtimes, tickets, recommendations, following, comments or box-office data.
- One account per App instance. The catalog is copied into each instance, so Infra applies every catalog event to every account instance.
- Approved corrections change only the submitting instance's catalog. A title.update event can carry release-date, certification and guide-version changes to other account instances, but no event sets an edition runtime or a credit, so approved runtime and credit corrections cannot be propagated to other instances in v1.
- Rules are evaluated only by Infra events and `kinodex.services.update`. An upcoming offer that starts by the clock alone fires no alert until a task delivers it with `offer.publish`.
- `already_true` names the matching offer in the error message only, because Core's error result carries a message and no structured fields.
- Search matches the start of words; there is no ranking or stemming.
- The clock cutoff cannot show an earlier version of current-state objects (account settings, watchlist, list contents, diary edits, catalog values changed by approved corrections), because a seed holds only their current state. A task that starts before such a stamp supplies that state in its own seed.
- The catalog is a snapshot read on 2026-12-12; there is no live data. Films have no CA release and only 25 have a UK release, because the sources give no Canadian certificate, and a UK date is kept only when Wikipedia's infobox gives it; series have only a US release, with a synthetic TV rating. Services, prices, offers, reviews and guide text are synthetic.
