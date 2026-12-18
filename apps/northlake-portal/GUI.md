# Northlake Patient Portal Web App

`gui/index.html`, `gui/style.css` and `gui/src/` own the business pages; the shared public `runtime/web/client.js` supplies the session, the tool bridge and safe DOM helpers, and `runtime/web/server.cjs` serves the App and forwards only permitted Agent MCP tools. `src/view.js` is the compatible read-only reviewer renderer.

From the repository root:

```sh
node runtime/web/server.cjs --app northlake-portal --registry apps/northlake-portal/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints: it is the session (the runtime binds the instance to one patient, so there is no password). Seed, reset and events stay in the separate Infra MCP process; the pages call the same `northlake-portal.*` tools as any agent, under the same policy, and keep no business state of their own.

Files, all under `gui/`: `src/app.js` (session, routing, the versioned write helper), `src/ui.js` (top bar with the menu panel, footer, formatting and building blocks), `src/pages.js` (home, message center, interstitial, errors), `src/pages-care.js` (visits, scheduling, providers, wait list, care team), `src/pages-billing.js` (billing summary, account tabs, charges, payments, statements, insurance, personal information), `src/pages-records.js` (results, medications, health summary, letters). The Host's Content-Security-Policy allows no inline styles or scripts: the stylesheet is `style.css` (declared as `pale.web.style`), element styles are never set inline, and pictures are PNG files under `public/`, drawn by `assets/draw-sources.cjs` and rendered by `assets/make-images.cjs` (run both after changing a drawing). Routes are real paths (`pale.web.spa`), so reload, back/forward and direct visits work; a write navigates to the page that shows its result with a `?done` style flag in the query string, never by mutating cached state.

The pages are laid out like the product they model (MyChart as a health system deploys it: the same pages, sections, entries and placement) under Northlake's own name and colours; see `evidence/layout/README.md` for the measured comparison and `evidence/capture.cjs` for the screenshot sequences and interaction checks.

The served folder `gui/` holds only what the pages need: `index.html`, `style.css`, `src/` and the pictures in `public/`. The vector sources of the pictures and the two scripts that draw and render them live outside it, in `scripts/gui-images/` (`node apps/northlake-portal/scripts/gui-images/draw-sources.cjs`, then `node apps/northlake-portal/scripts/gui-images/make-images.cjs`), so nothing but the page, its modules and its pictures answers over HTTP.
