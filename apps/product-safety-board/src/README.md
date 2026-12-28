# Source

- `corpus.cjs`: loads `../dataset/recalls.json` once (the single source of truth) and serves time-gated
  recall search, detail and categories; applies the run content overlay (held-back recalls, event revisions).
- `matching.cjs`: product to recall matching with per-field evidence; exact / possible / unknown / mismatch /
  no_match; sold-date windows derived from the real sold-at text.
- `operations.cjs`: the 39 tools, product writes, the claim lifecycle; `NOT_IMPLEMENTED` lists the 9 tools that
  return `not_implemented`.
- `notify.cjs`: alerts (recall match, watchlist, claim status) and the Mail copies queued in the outbox.
- `publisher.cjs`: publishes pending copies through Messaging (Mail's `channel.email` contract) and records each
  outcome with `psb.notification.delivery_recorded`.
- `events.cjs`: implemented `psb.recall.publish`, `psb.recall.update`, `psb.recall.remedy_change`,
  `psb.claim.status_change` and `psb.notification.delivery_recorded`; `psb.news.publish` and
  `psb.report.status_change` are declared and return `not_implemented`.
- `model.cjs`: seed validation (binding, corpus pin, UPC check digits, dates not after virtual now, references)
  and the record and object lists Core counts.
- `util.cjs`: errors, IDs, US Eastern date helpers.
