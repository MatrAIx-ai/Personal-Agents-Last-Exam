# Source

- `corpus.cjs`: loads `../dataset/recalls.json` once (the single source of truth) and serves time-gated
  recall search, detail and categories; applies the run content overlay (held-back recalls, event revisions).
- `matching.cjs`: product to recall matching with per-field evidence; exact / possible / unknown / mismatch /
  no_match; sold-date windows derived from the real sold-at text.
- `operations.cjs`: the 39 tools, product writes, the claim lifecycle, incident reports and email alert sign-ups.
- `news.cjs`: news releases and safety warnings from `../dataset/news.json` (ships empty; filled only by
  `../scripts/import-news.cjs` from real pages), gated by virtual time and by `psb.news.publish`.
- `notify.cjs`: alerts (recall match, watchlist, sign-up, claim status, report status) and the Mail copies queued
  in the outbox.
- `publisher.cjs`: publishes pending copies through Messaging (Mail's `channel.email` contract) and records each
  outcome with `psb.notification.delivery_recorded`.
- `events.cjs`: `psb.recall.publish`, `psb.recall.update`, `psb.recall.remedy_change`, `psb.claim.status_change`,
  `psb.news.publish`, `psb.report.status_change`, `psb.alerts.evaluate` and `psb.notification.delivery_recorded`.
- `model.cjs`: seed validation (binding, corpus pin, UPC check digits, dates not after virtual now, references)
  and the record and object lists Core counts.
- `util.cjs`: errors, IDs, US Eastern date helpers.
