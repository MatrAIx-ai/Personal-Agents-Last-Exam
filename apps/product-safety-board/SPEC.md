# Product Safety Board: behaviour specification (stage 1)

Approved proposal: `proposals/environment/product-safety-board.md` (PR #422). This file states what the
package does now and the rules it follows. Anything the proposal lists that is not here is not built yet.

## State layers

1. **Recall corpus.** `dataset/recalls.json`, read only, loaded once per process, pinned by SHA-256 in every
   seed (`corpus.dataset_id`, `corpus.sha256`). It is the only copy of the recall data the App reads.
2. **Run content overlay.** `content` in the account data: `held_back` (recalls hidden until a publish
   event), `released` and `revisions` (event revisions with their time). Empty in all six seeds; the events
   that fill it are not implemented yet.
3. **Account state.** One active consumer per run (one of the six generated households): profile and alert
   preferences, My Products, watchlist, saved recalls, reports, claims, subscriptions, alerts and an outbox
   for Mail copies.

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

## Writes in this stage

`saved.add` / `saved.remove` (only a recall visible now can be saved), `watchlist.add` / `watchlist.remove`
(duplicate kind and value refused), `preferences.update` (`recall_alerts`, `claim_updates`,
`report_updates`), `alerts.acknowledge`. IDs come from per-account counters and never repeat.

## Not implemented yet

Recall matching (`products.check_recalls`), product writes and registration cards, remedy claims,
incident reports, alert subscriptions, the six scenario events and the Mail publisher. News releases and
safety warnings were not collected, so their tools return `not_implemented` permanently unless such data is
added. See `FUNCTIONS.md`.
