# America Daily (dated-slice v1)

A simulated national news site for PALE, built from a real dated snapshot of public news pages: the Dec 6, 2026
home page and 9 section fronts with 8 full articles, and the Dec 7 to 14, 2026 sitemap day pages with the Dec 14
home page. One generated reader per run can read, search, save, follow topics, keep a reading history, manage
preferences and run a subscription through three real plans with simulated payment. Approved proposal:
`proposals/environment/america-daily.md` (PR #420).

**Scope, honestly.** This is a thin first slice, not the proposed full archive. It covers 3,772 real records, of
which 8 carry article text; the rest are headline and URL with the body marked unavailable. The 2025-01-01 to
2026-12-31 window is not covered. 12 of the 38 declared tools and 6 of the proposed events are not implemented
and say so. See `SPEC.md`, `FUNCTIONS.md` and `dataset/README.md`.

Copyright: v1 collects the real archive content in full. The handling of copyrighted text and images will be agreed with maintainers before merge.

## Run it

From the repository root (Node 18+, no install needed except for the browser test):

```sh
node --test apps/america-daily/tests/business.test.cjs     # business tests, App only
npm run app:verify -- --app apps/america-daily             # public runtime verification
node runtime/web/server.cjs --app america-daily --registry apps/america-daily/registry.json --run web-demo
# open the printed access link
node apps/america-daily/tests/browser.test.cjs             # Playwright, real clicks, checks MCP state
node apps/america-daily/examples/mail-integration/run.cjs  # renewal reminder to the real Mail App
```

## What runs

- Home and section fronts as captured, with the latest records published by virtual now.
- Article pages: captured text only for the captured version; otherwise "unavailable" with the reason. Correction
  notes appear only with the version that carries them.
- Search over headlines, labels, bylines and available text, with section, kind, topic and date filters.
- Reader account: profile and preferences, explicit reading history, saved articles, followed topics, alerts.
- Subscription: introductory offer, subscribe, auto-renew on and off, cancel at period end, resume, billing
  history; renewal and expiry at cycle close; simulated payment that can decline.
- Renewal reminder event with a Mail copy delivered through Messaging; a failed delivery never undoes the reminder.
- Web pages on the shared Web Host that read and write only through the same MCP tools.

## Not implemented

Live updates, puzzles, sharing, newsletters, plan changes and retention offers (tools return
`not_implemented`); breaking, revision, live, travel-story, price-change and newsletter events; images and video
media; reference captures and the layout comparison report; the full 2025 to 2026 archive.

## Package map

| Path | Content |
| --- | --- |
| `dataset/corpus.json` | The content corpus (single source of truth) |
| `src/` | `corpus.cjs` (time-gated reads), `operations.cjs` (tools), `subscription.cjs`, `events.cjs`, `model.cjs` (seed checks), `publisher.cjs` (Mail) |
| `gui/` | Web pages (`index.html`, `src/app.js`, `src/style.css`); `src/view.js` is the legacy reviewer renderer |
| `scripts/` | Dataset and contract builders (`build-contracts.cjs --check` keeps tools, schemas and policies in sync) |
| `tests/` | Business tests, browser test, harness |
| `examples/` | Event example used by `app:verify`, Mail integration |
| `evidence/` | Commands and results |
