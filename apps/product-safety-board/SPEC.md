# Product Safety Board: behaviour specification 

Approved proposal: `proposals/environment/product-safety-board.md` (PR #422). This file states what the
package does now and the rules it follows. Anything the proposal lists that is not here is not built yet.

## State layers

1. **Recall corpus.** `dataset/recalls.json`, read only, loaded once per process, pinned by SHA-256 in every
   seed (`corpus.dataset_id`, `corpus.sha256`). It is the only copy of the recall data the App reads.
2. **Run content overlay.** `content` in the account data: `held_back` (recalls hidden until a publish
   event), `released` (filled by `psb.recall.publish`) and `revisions` (event revisions with their time, added by
   `psb.recall.update` and `psb.recall.remedy_change`; a revision is in effect only from its time). Seed hh-01 holds back recall 27-116 (the AnkerWork
   speaker it owns); the other seeds hold nothing back.
3. **Account state.** One active consumer per run (one of the six generated households): profile and alert
   preferences, My Products, watchlist, saved recalls, reports, claims, the match log (which product and
   recall pairs already alerted), subscriptions, alerts and an outbox for Mail copies.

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
ignored) and `model`. No source record carries a structured model number, so `model` matches the value as a
whole word in the title, description or product description (or a model added by an event revision); the
result carries a note saying so. Sort is by RecallDate, newest first by default, ties by source RecallID.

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
| model | product model listed (structured, or as a whole word in the text) | the recall lists models, the product has none | product model not among listed models |
| sold date | exact purchase date inside the window | approximate or no purchase date; no readable window | exact purchase date outside the window |
| retailer | supporting evidence only, never decides | | |

The sold-date window is derived from the real sold-at text (`from Month YYYY through Month YYYY`, `in Month
YYYY`, day forms, `YYYY through YYYY`, `since YYYY`); several ranges are joined. Results:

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

## Alerts and Mail

- **Recall match alerts.** After `products.add`, `products.update` and `psb.recall.publish`, every product and
  recall pair that first becomes exact or possible creates a `recall_match` alert; a pair alerts again only
  when it upgrades from possible to exact (`match_log`). A published recall that matches a watchlist entry
  creates a `watchlist` alert.
- **Claim alerts.** `claims.submit`, `claims.provide_info` and withdrawing a submitted claim create a
  `claim_status` alert. A draft sends nothing.
- When the matching preference is on (`recall_alerts`, `claim_updates`), the alert gets a Mail copy in the
  outbox (`pending_delivery`) with frozen title, body and time, addressed to the account owner's person.
  Preference off: the alert is kept, no copy.
- `src/publisher.cjs` publishes each pending copy through Messaging as Mail's `channel.email` message
  (`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, deep link to `recall-detail` or
  `claim-detail`), then records the receipt with the Infra event `psb.notification.delivery_recorded`
  (`delivered`, `delivery_failed` or `delivery_unknown`, with code and Mail event id). The alert, claim or
  published recall is never changed by the delivery outcome.

## Events

- `psb.recall.publish {recall_id}`: the recall must be held back in this run, not yet released, and the event
  time no earlier than the start of its real RecallDate (US Eastern). It becomes visible from the event time;
  alerts as above.
- `psb.notification.delivery_recorded {notification_id, status, code, stop_run, router_event_id}`: once per
  copy; a second outcome or an unknown copy is `invalid_event`.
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
- Event time must equal the virtual now Core sets from it; Core deduplicates a repeated event_id.

## Other writes

`saved.add` / `saved.remove` (only a recall visible now can be saved), `watchlist.add` / `watchlist.remove`
(duplicate kind and value refused), `preferences.update` (`recall_alerts`, `claim_updates`,
`report_updates`), `alerts.acknowledge`. IDs come from per-account counters and never repeat.

## Not implemented

Incident reports, alert subscriptions and the event `psb.report.status_change`, with their pages. News releases and safety
warnings were not collected, so their tools and `psb.news.publish` return `not_implemented`. See
`FUNCTIONS.md`.
