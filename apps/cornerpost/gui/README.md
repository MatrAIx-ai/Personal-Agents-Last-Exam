# Cornerpost Web GUI

Interactive Yelp-inspired web interface for Cornerpost, served by the public PALE Web Host (`runtime/web/server.cjs`) over the authenticated Agent MCP bridge (`adapter: pale.mcp_bridge`, `authoritative_state: app_runtime`).

## Start locally

From the repository root:

```sh
node runtime/web/server.cjs --app cornerpost --registry apps/cornerpost.registry.json --run cornerpost-demo --port 8792
```

Open the printed `http://127.0.0.1:8792/#access=...` link.

## Supported routes & controls

- `/` — Home page with search bar, category browse cards, and featured local businesses.
- `/search` — Search results with category, text, area, price-tier, open-only filters, a sort selector, expandable weekly hours and pagination. Compare up to four leading matches on each page by rating, area, price and weekend hours. Each comparison links to its business and can focus the corresponding result.
- `/places/<id>` — Business detail page with keyboard-accessible photo previews, a shortcut to reviews, rating breakdown, recommended reviews (`relevant`, `newest`, `highest`, `lowest`), keyword/star filters, review photos via `cornerpost.reviews.photo.get`, owner replies, edit history, report/withdraw controls, link to not-recommended reviews, Ask a Question dialog, Q&A list, Save to List dialog, hours, contact info, external reference, and dated listing history.
- `/places/<id>/not-recommended` — Dedicated not-recommended reviews page with all four sorts, filters, counts and pagination.
- `/reviewers/<id>` — Public reviewer profile with join date, review counts, and paginated review history.
- `/places/<id>/review` — Write, edit, or delete the signed-in account's review, with optional PNG/JPEG photo upload.
- `/lists` and `/lists/<id>` — Create, rename, and delete saved lists; add/remove listings; edit private notes.

## Scope boundaries

- No sign-in, join, or password pages (the run's single account is signed in from start).
- No maps, ads, reservations, messaging, deals, or owner console.
- No business state is stored in `localStorage` or `sessionStorage`; every read and write goes through the 22 Agent MCP tools.
