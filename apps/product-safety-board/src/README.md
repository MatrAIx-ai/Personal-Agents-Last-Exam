# Source

- `corpus.cjs`: loads `../dataset/recalls.json` once (the single source of truth) and serves time-gated
  recall search, detail and categories; applies the run content overlay (held-back recalls, event revisions).
- `operations.cjs`: the 39 tools; `NOT_IMPLEMENTED` lists the 19 that return `not_implemented` in this stage.
- `model.cjs`: seed validation (binding, corpus pin, UPC check digits, dates not after virtual now) and the
  record and object lists Core counts.
- `events.cjs`: the six proposal events, declared; none implemented yet.
- `util.cjs`: errors, IDs, US Eastern date helpers.

Still to build: matching (exact / possible / unknown / confirmed mismatch, claims on exact only), claims,
the Mail publisher and the event handlers.
