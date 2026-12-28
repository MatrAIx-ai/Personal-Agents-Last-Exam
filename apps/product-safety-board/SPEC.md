# Product Safety Board: behaviour specification 

Approved proposal: `proposals/environment/product-safety-board.md` (PR #422). This file states what the
package does now and the rules it follows. Every tool and event the proposal lists is built; what data is missing is under Not included.

## State layers

1. **Recall corpus.** `dataset/recalls.json`, read only, loaded once per process, pinned by SHA-256 in every
   seed (`corpus.dataset_id`, `corpus.sha256`). It is the only copy of the recall data the App reads.
2. **Run content overlay.** `content` in the account data: `held_back` (recalls hidden until a publish
   event), `released` (filled by `psb.recall.publish`) and `revisions` (event revisions with their time, added by
   `psb.recall.update` and `psb.recall.remedy_change`; a revision is in effect only from its time). Seed hh-01 holds back recall 27-116 (the AnkerWork
   speaker it owns); the other seeds hold nothing back. `news_held_back` and `news_released` do the same for
   news releases and warnings (`psb.news.publish`).
3. **Account state.** One active consumer per run (one of the six generated households): profile, alert
   preferences and the household's people (members who use products and gift recipients, by person reference
   from the run binding), My Products, watchlist, saved recalls, incident reports, claims, the match log (which
   product and recall pairs already alerted), email alert sign-ups, alerts and an outbox for Mail copies.
4. **News and warnings.** `dataset/news.json`, read only. It ships empty with the reason in its `_provenance`
   (the agency site refused automated requests from the build environment); `scripts/import-news.cjs` fills it
   from real pages. No item is ever generated.

State is isolated by `run_id` and `app_id` (Core). `env.reset` returns the loaded seed.

## Time

- The default virtual start is `2026-12-28T09:00:00-05:00` (`fixtures/clock.json`), after the last pull.
- A recall is visible from the end of its RecallDate in US Eastern time (23:59:59 local, daylight time from
  the second Sunday of March to the first Sunday of November). A date-only publish date is taken as the
  latest moment it can mean, so nothing appears before it could have been public. Before that a recall is
  `not_found`, exactly like an unknown ID, and it is absent from search, categories and saved lists.
- 349 records have a LastPublishDate later than their RecallDate (`historyUnavailable`): the stored text is
  the version last published on LastPublishDate and the earlier text was not captured. Between the end of
  RecallDate and the end of LastPublishDate the record shows its identity fields (number, dates, title,
  product name, type, images) and reports every other field as unavailable with the reason. Hazard, UPC,
  firm and model filters do not match it in that interval.
- Event revisions apply only from their event time (overlay `revisions[].at`).

## Search (`recalls.search`)

Filters combine with AND: `query` (every word must appear in the identity text, plus the detail text when it
is in effect), `product`, `manufacturer` (manufacturers, importers, distributors, other firms and the title),
`hazard`, `category_id`, `date_from` / `date_to` (RecallDate, inclusive), `upc` (exact digits, separators
ignored) and `model`. `model` matches the model numbers the recall names (see Model numbers below; case and
separators ignored, so `bhc-001` finds BHC001), or the value as a whole word in the title, description or product
description, or a model added by an event revision; the result carries a note saying so. The `query` box also
takes a UPC (8 or more digits, separators ignored) or a model number. Text comparisons ignore case, accents and
apostrophe style, so "children's", "children’s" and "childrens" give the same results. Sort is by RecallDate,
newest first by default, ties by source RecallID.

## Model numbers

No source record has a structured model (Products[].Model is empty in every pull). `scripts/build-models.cjs`
parses the model numbers each recall names in its own text (title, product name, product names and descriptions,
description) into `dataset/recall-models.json`, with the parse method per recall; `recalls.json` keeps the raw text
unchanged, and a test keeps the file in sync with the parser (`src/models.cjs`).

- `labelled`: codes after a model label ("model", "models", "model number(s)", "model no.", "Model:", "item number",
  "style number") and the codes listed after it ("P100, P160 and P200"). A labelled code contains a digit, so
  "Model Year" or "model blade" is not a model.
- `code_pattern`: stand-alone codes written in capitals with a letter and at least two digits (DWA11060, XR-8801),
  except measurements (65W, 30000MAH, 52.5 LB, decimals), standards (ASTM F2194), batch, lot, SKU, serial, date and
  retailer codes (Amazon FNSKU labels), every code of a list that follows such a word ("batch codes PO30592, PO30641
  and PO30685"), either end of a serial number range ("KK23288361 through KK23388361"), runs of 13 or more digits,
  coin cells, model years and sizes.
- Label identifiers that are not models are never read as models, labelled or not: apparel registered
  identification numbers (RN123280), Canadian CA numbers (CA07099), wool product labels (WPL) and FCC IDs.
- Counts over the 996 records: 532 name at least one model (labelled 347, code_pattern 131, both 54); 464 name none.
  Test: `#6 label, batch, lot, SKU and serial identifiers are not read as models` in `tests/review.cases.cjs`.

The recall page and `recalls.get` show these as the recall's model numbers (`models_source: parsed from the recall
text`), never "None listed" beside a model in the text.

## Matching (`products.check_recalls`)

Each product is compared with every recall visible now. A recall is a candidate when the product UPC is in
its UPC list, or the product brand appears in it and at least half of the product-name words (brand words
excluded, simple plural folding) appear in its title or product names, or at least three quarters of the
product-name words do. Each candidate gets per-field evidence:

| Field | match | missing / uncertain | mismatch |
| --- | --- | --- | --- |
| manufacturer | brand words appear in the recall title, product names, description or firms | the product has no brand | the brand does not appear |
| product | 75% or more of the name words | 50% to 75% (uncertain) | (never decides alone) |
| UPC | product UPC listed | the recall lists UPCs, the product has none | product UPC not listed |
| model | product model is one the recall names, or appears as a code in its text | the recall names models and the product has none (missing); the recall names no model, so a product model cannot be confirmed (uncertain) | the recall names models and the product's is neither among them nor anywhere in the text |
| sold date | exact purchase date inside the window | approximate or no purchase date; no readable window | exact purchase date outside the window |
| retailer | supporting evidence only, never decides | | |

**Model rule.** A product whose model is given and is not among the models a recall names (and not anywhere in its
text) is a confirmed mismatch, never exact. A recall that names no model cannot confirm a model match, so a
product with a model is at most possible against it. Over all 996 records, a product built from each record with
an invented model is never exact (458 possible, 538 mismatch); with the first model the record names it is exact
for 505 of the 532 records that name one (the rest differ on a guessed brand or a missing UPC). Test:
`tests/review.cases.cjs`.

The sold-date window is derived from the real sold-at text. Every date it names is a period: a day ("January 20,
2025"), a month ("March 2025", "March of 2025"), a season ("fall 2024") or a year ("2004"); a month without a year
takes the year of the next date. With two or more dates the window runs from the earliest start to the latest end,
so several sellers or ranges are joined ("as early as 2004 through April 2024 ... from May 2024 through May
2025"). With one date the word before it decides: "from", "since", "starting", "beginning" or "as early as" run to
the recall date; "through", "until" or "before" leave the start open; otherwise ("in", "during") the window is
that period. Prices and other numbers are not dates; words glued by a source typo ("throughSeptember") are split.
993 of 996 records give a window; the other three (25-444, 26-741, 27-099) name no date. Results:

- **exact**: no field disagrees and nothing is missing or uncertain. **Only exact may be claimed.**
- **possible**: no field disagrees, brand known, but something needed for exact is missing or uncertain.
- **unknown**: no field disagrees but the product has no brand (insufficient data), unless its UPC matched.
- **mismatch**: a confirmed mismatch, where a field present on both sides disagrees. This is distinct from
  insufficient data. At most 10 confirmed mismatches are listed per product, with the full count.
- **no_match**: no candidate. Every result carries the note that no match is never proof of safety.

While a recall's text is not yet in effect (history unavailable, see Time) only identity fields are compared
and the result is at most possible. Revisions in effect at now (UPCs, models, sold-at, remedy) are used.

## Remedy claims (App-modeled)

`claims.create` needs a visible recall, a product in My Products that is an **exact** match for it at the
current time (otherwise `match_not_exact` with the disagreeing or unconfirmed fields), one of the recall's
remedy options in effect now (`remedy_not_offered` otherwise; case is ignored and the recall's spelling kept)
and no open claim for the same product and recall (`duplicate_open_claim`). States: `draft -> submitted ->
acknowledged -> approved -> fulfilled -> closed`, `submitted -> needs_info -> submitted` (consumer
`provide_info`), `submitted -> rejected`, `draft | submitted -> withdrawn`. Consumer writes cover create,
submit (exact match and option checked again), provide_info and withdraw; the firm-side moves come from the event
`psb.claim.status_change`. Each claim keeps a history and its match snapshot. A product
with an open claim cannot be removed.

## Households (generated)

Six households. Each seed is built in two steps:
- `scripts/build-households.cjs` (fixed generator version, one seed per household) writes
  `dataset/households.generated.json`: household members and gift recipients (invented people), products and a
  dated history. Products made from real recalls copy the recall's name, brand (a word of the recalling firm's
  name), retailer, price and sold window, with a model the recall names and a date in the window (exact), no
  model and an approximate date (possible), a model the recall does not name (near miss) or no brand (unknown).
  Each is kept only when the App matcher gives that class at the fixture time and at the end of the dataset.
  Generic items (invented listings of common products) are kept only when the matcher finds no recall at all.
- `scripts/build-contracts.cjs` replays the history in time order through the App's own tool and event handlers
  (products added, registration cards, stop-use, watchlist, saved recalls, sign-ups, incident reports and their
  review, remedy claims and the firm's moves, alerts read). Preferences are off while it replays, so the history
  carries no Mail copy; every alert is `origin: seed`. The hand-authored products join at the set-up time.

The intended class and recall (`matchClass`, `recallId`) stay in the dataset files as ground truth for scoring and
never enter App state. `tests/households.cases.cjs` checks the counts, the classes and that the file is
reproducible.

## Incident reports (App-modeled)

`reports.submit` takes a product from My Products or a product name, the incident date (not after today), a
description (20 characters or more), the injury, the person involved (a person reference from the run binding),
where it happened, an optional related recall (visible now), and two choices: publish the report and share contact
details with the manufacturer. States: `submitted -> under_review -> sent_to_manufacturer -> published`, and
`submitted | under_review | sent_to_manufacturer -> not_published`, moved only by the event
`psb.report.status_change` (a report without the consumer's consent to publish is never published). The consumer
can add information while the report is open and withdraw it while it is submitted or under review. Every status
creates a `report_status` alert with a Mail copy when "report updates" is on. No report reaches a real agency or
manufacturer; every report carries that label.

## Email alert sign-ups

`subscriptions.subscribe {kind category|keyword, value, topics}` signs up for recalls, news releases and warnings
(all three by default) in a product category (an ID from `recalls.categories`) or mentioning a keyword (all its
words, the same word rules as the watchlist). Items that turn public while the sign-up is active create a
`subscription` alert with a Mail copy (`recall_alert` for a recall, `news_alert` for a news release or warning).
A sign-up is itself the request for email, so these copies do not depend on the preferences. A second active
sign-up for the same category or keyword is `already_subscribed`. `subscriptions.unsubscribe` ends it; it stays
listed as ended.

## News releases and warnings

`news.search`, `news.get`, `warnings.list` and `warnings.get` read `dataset/news.json`. An item is visible from the
end of its date in US Eastern time, or, when the run holds it back, from its `psb.news.publish` event. Search takes
words, a category, a date range and paging. While the file is empty the lists return no items with
`dataset_status: "empty"` and a note with the reason, and the item reads are `not_found` with the reason.

## Alerts and Mail

- **Recall match alerts.** Every product and recall pair that first becomes exact or possible creates a
  `recall_match` alert; a pair alerts again only when it upgrades from possible to exact (`match_log`). A recall that
  turns public after a watchlist entry was added and mentions it (title, product names and descriptions, firms, and
  once in effect the hazard and description; words compared with simple plural folding) creates a `watchlist` alert.
- **Alerts that become due as the clock moves.** Core's `env.advance_time` moves the clock without calling the App,
  and reads never write. So one pure function (`dueAlerts` in `src/notify.cjs`) finds every alert that is due at the
  current time and not yet recorded: a recall turned public on its date (or by `psb.recall.publish`), a product was
  added or changed, or a recall revision made a new match. Reads show these at once (`alerts.list` with
  `recorded: false`, counted in `account.get`); every write and every business event records them first, with a
  Mail copy when the preference is on, before its own change; the Infra event `psb.alerts.evaluate` records them
  alone. Each due alert has a deterministic ID (`al-<product>-<recall number>-<result>`, `al-<watchlist entry>-<recall
  number>`), so the alert a read showed is the one recorded, and it cannot be recorded twice. Its time is when it
  became knowable (the later of the recall's public time and the product's or entry's added time); `recorded_at` and
  the Mail copy carry the time it was recorded. Sign-up alerts work the same way (`al-<sign-up>-<recall number or
  item>`).
- **Seed history.** Each household seed holds the alerts of its generated history up to the account set-up time
  (2026-12-01 12:00 ET), with `origin: seed` and no Mail copy (they predate any run). Everything later is found
  by the run, so a seed loads at any time from set-up on (for example December 2, then the clock moved to December 5).
- **Email status.** `alerts.list` gives each alert's `email_status` from its Mail copy's recorded delivery result:
  `pending_delivery` (queued, not yet delivered), `delivered`, `delivery_failed`, `delivery_unknown`, `none` (the
  preference was off), `not_queued_yet` (due, not yet recorded) or `before_run` (seed history). The page words
  follow it; nothing says "sent" before Mail stored the copy.
- **Claim alerts.** `claims.submit`, `claims.provide_info` and withdrawing a submitted claim create a
  `claim_status` alert. A draft sends nothing.
- **Report alerts.** Each incident report status (submitted, each review move, withdrawn) creates a `report_status`
  alert.
- When the matching preference is on (`recall_alerts`, `claim_updates`, `report_updates`), the alert gets a Mail copy in the
  outbox (`pending_delivery`) with frozen title, body and time, addressed to the account owner's person.
  Preference off: the alert is kept, no copy.
- `src/publisher.cjs` publishes each pending copy through Messaging as Mail's `channel.email` message
  (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, deep link to `recall-detail`,
  `claim-detail`, `report-status`, `news-detail` or `warning-detail`), then records the receipt with the Infra event `psb.notification.delivery_recorded`
  (`delivered`, `delivery_failed` or `delivery_unknown`, with code and Mail event id). The alert, claim or
  published recall is never changed by the delivery outcome.

## Events

- `psb.recall.publish {recall_id}`: the recall must be held back in this run, not yet released, and the event
  time no earlier than the start of its real RecallDate (US Eastern). It becomes visible from the event time;
  alerts as above.
- `psb.notification.delivery_recorded {notification_id, status, code, stop_run, router_event_id}`: once per
  copy; a second outcome or an unknown copy is `invalid_event`. A transport record: it records no due alerts.
- `psb.alerts.evaluate {}`: records the alerts that became due as the clock moved, with their Mail copies (see
  Alerts and Mail). Not in the proposal's event list; added because `env.advance_time` invokes no App code. Every
  other business event records due alerts before its own change too.
- `psb.recall.update {recall_id, source_recall_id, kind update|expansion}`: adds a revision to a visible recall
  from another real record (for example a reannouncement or expansion), which must itself be dated no later than
  the event. Its UPCs and models are added, its units and sold-at text appended, with an update note naming the
  source record. A source already applied, or no source, is `invalid_event`: no update text is invented. New exact
  or possible matches alert as above. A run whose clock is before the event never sees the revision.
- `psb.recall.remedy_change {recall_id, remedy_options, remedy_ref, remedy_text?}`: the pulled records carry no
  remedy revisions, so the new options come from the scenario and the revision is labelled `origin: scenario`
  and "not from the source record" wherever it is shown. Open claims on the recall get `remedy_changed` (time,
  revision, new options, whether their option is still offered; the claim keeps its option). Consumers with an
  exact or possible match or an open claim get a `remedy_change` alert and a Mail copy (`recall_alerts`). New
  claims must use the new options.
- `psb.claim.status_change {claim_id, to, reason?, fulfillment?}`: firm-side moves `submitted -> acknowledged |
  needs_info | rejected`, `acknowledged -> approved`, `approved -> fulfilled` (needs fulfillment details),
  `fulfilled -> closed`; anything else is `invalid_event`. Each move adds history (by `event`), a `claim_status`
  alert and a Mail copy (`claim_updates`).
- `psb.news.publish {item_id, kind, categories?}`: the item must be in `dataset/news.json` (nothing is invented:
  with the file empty every publish is `invalid_event`), of that kind, held back in this run, not yet released, and
  the event no earlier than the start of its date. It becomes visible from the event time; sign-ups alert.
- `psb.report.status_change {report_id, to, manufacturer_comment?}`: the review moves above; anything else is
  `invalid_event`. Adds history (by `event`), an optional manufacturer comment, a `report_status` alert and a Mail
  copy (`report_updates`).
- Event time must equal the virtual now Core sets from it; Core deduplicates a repeated event_id.

## Other writes

`products.update` changes any product detail, including `used_by` (a household member) and `gift_recipient` (both
person references from the run binding, or null), and runs the recall check again. `saved.add` / `saved.remove`
(only a recall visible now can be saved), `watchlist.add` / `watchlist.remove`
(duplicate kind and value refused), `preferences.update` (`recall_alerts`, `claim_updates`,
`report_updates`), `alerts.acknowledge`. IDs come from per-account counters and never repeat.

## Not included

No news releases or safety warnings are in the package yet (see News releases and warnings). Most recall photos are
not included (13 of 3,369): `evidence/data/missing-photos.json` lists the others and `scripts/import-images.cjs`
imports files downloaded by hand, with source, date and reuse status; the App finds a photo by pool key or by the
URL the record gives. See `FUNCTIONS.md` for the tools.
