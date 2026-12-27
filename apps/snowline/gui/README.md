# Snowline GUI

Six hash views on declared routes: `sl-pass-list`, `sl-lesson-book`,
`sl-rental-reserve`, `sl-lift-status`, `sl-lesson-manage`,
`sl-weather-warning` (the weather-warning view is a named view, so the views
list, the layout pairs and the build list agree).

Layout follows the reference product's shape: promotions bar, white header
with navigation, hero, pass/lesson/rental cards with pictures and prices,
booking forms, lift-status statistics and tables, and a full footer. Pages and
MCP tools share one run state and virtual clock through `window.paleBridge`
(`gui/src/app.js`); writes carry `expected_version` and a fresh `request_id`.
Without a bridge, labelled demo data (`gui/src/demo-data.js`, generated from
the delivery seed) renders the pages and writes report themselves unavailable
instead of faking success.

Controls: navigation, search filter, price/name sort, guest/date selectors,
buy/book/reserve buttons and forms, lift status tabs, lesson/rental move and
cancel, pass cancel, refresh. Reload, back/forward and direct hash visits
return the same page (hash routing).
