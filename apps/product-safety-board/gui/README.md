# GUI

The Product Safety Board pages run on the shared PALE Web Host (`runtime/web/server.cjs`) through the `pale.web`
extension in `../contribution/gui.json`. They read and write only through the App's MCP tools on the Host's fixed
Agent connection, so the pages and an agent share one state. There is no embedded data: `../dataset/recalls.json`
is the only copy of the recall records, loaded by `src/corpus.cjs` inside the App.

| File | Role |
| --- | --- |
| `index.html` | Entry page (loads the shared Host stylesheet, `style.css` and `app.js`) |
| `src/app.js` | Pages, routes, forms and versioned writes |
| `src/style.css` | Agency look: navy header, red accent, white panels. Self-made, no remote fonts or images |
| `src/view.js` | Legacy reviewer renderer kept for older validators (`renderer_ref`) |

Start it from the repository root and open the printed access link:

```sh
node runtime/web/server.cjs --app product-safety-board --registry apps/product-safety-board/registry.json --run web-demo
```

## Pages and routes

Routes live in the URL hash, so reload, back/forward and direct visits restore the same page.

| Route | Page |
| --- | --- |
| `#/` | Home: recall search box, latest recalls, account summary |
| `#/recalls` | Recalls list with filters (words, product, manufacturer, hazard, category, UPC, model, date range, sort) and paging |
| `#/recalls/:recall_id` | Recall detail: photo, hazard, remedy, units, contact, description, incidents, sold at, firms, UPCs, models, updates |
| `#/account` | Account dashboard |
| `#/account/products` | My Products with each product's recall check |
| `#/account/products/:product_id` | Product detail: match evidence per field, registration card, stop-use, remove, claims |
| `#/account/products/new` | Add a product |
| `#/account/claims`, `#/account/claims/:claim_id`, `#/account/claims/new` | Remedy claims (App-modeled), claim detail, claim form |
| `#/account/watchlist`, `#/account/saved`, `#/account/alerts`, `#/account/preferences` | Watchlist, saved recalls, alert history, email preferences |
| `#/account/products/:product_id/edit` | Edit product details: every field, who uses it (household member) and gift for (gift recipient) |
| `#/news`, `#/news/:item_id`, `#/warnings`, `#/warnings/:item_id` | News releases and product safety warnings with search; while no items are included the page says so |
| `#/report`, `#/account/reports`, `#/account/reports/:report_id` | Report an unsafe product (App-modeled), my reports, report status with add information and withdraw |
| `#/account/subscriptions` | Email alert sign-ups by keyword or product category, with unsubscribe |

Writes send the version of the last read. Each write control keeps one `request_id`: a button for as long as it is
on the page, a form until one of its fields is edited. A second press, or a retry after a lost answer, repeats the
same request and Core answers with the first receipt (`duplicate: true`), so nothing is applied twice. The control is
disabled while its request is pending, and for a moment after the page is redrawn a press on a write control that
now sits where the pressed one was is ignored, so a press meant for "Submit claim" never lands on a control that
moved into its place. Saving never turns into its opposite in place (a saved recall shows a disabled "Saved"), and
destructive actions (withdraw a claim, remove a product) sit in their own panel and ask to confirm. A page that is
out of date shows the conflict and a Refresh button instead of overwriting. A remedy can be requested only from an exact match;
a direct visit to the claim form for any other pair is refused by the App (`match_not_exact`) and the message shown.

Messages and typed text: the result of an action sits in a status bar that stays at the top of the window, and a
refusal is also written beside the form or control that caused it. A new page opens at its top; "All recalls"
returns to the last search, filters, sort and page. Text typed into a write form is kept (in the tab's session
storage) through redraws, Refresh after a conflict, and a link and Back, until it is saved. Recall filters are
checked in the page first, so a short UPC, a from-date after the to-date, a year that is not four digits or an
overlong field is explained in words beside the filters, with the typed values kept; a request that cannot reach
the site says so instead of showing the browser's error. Recall numbers always read 27-112. Where the source record
is odd (no hazard statement, a remedy option of one letter, remedy text filed as an option), the page shows it as
filed with a short neutral note. A claim whose product was removed names the product without a link.

## Pictures

The Host serves `../dataset/images/` as the `pale.web` `root`, so the 13 recall photos in the image pool load from
the same origin. Every other recall shows a "Photo not included" box; the source photo URL stays in the MCP data. The
missing photos are listed in `../evidence/data/missing-photos.json`, and `../scripts/import-images.cjs` adds photos
downloaded by hand.

## Name and text

Recall text is real crawled text and is shown unchanged, except that the real agency name and domains are
replaced on screen by Product Safety Board, PSB and psb.example. The MCP data keeps the captured text.

## Not included

No news releases or safety warnings are in the package yet. Their pages exist and say so in plain words; they fill
once real items are imported with `scripts/import-news.cjs`.

Browser acceptance: `node apps/product-safety-board/tests/browser.test.cjs` (see `../evidence/README.md`).
