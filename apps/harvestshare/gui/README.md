# HarvestShare GUI

Five hash-routed views served by `runtime/web/server.cjs` (pale.web) over the
same Core run state as the `harvestshare.*` tools: `hs-share` (member home),
`hs-box-preview` (featured catalogue grid), `hs-swap` (item-picker catalogue
grid, swaps and add-ons), `hs-pickup` (pickup site and day), `hs-credits`
(credit ledger). Catalogue cards show the licensed static pictures under
`gui/public/img/` (manifest: `evidence/data/pictures.json`); no remote fetch.
Audience: agent/reviewer. Every navigation item, filter, sort, search,
pagination, dialog and form is wired to a tool call; dead controls are defects.
