# CivicDesk Web App

`index.html`, `src/app.js` and `src/pages.js` own the business pages; `style.css` is the App's stylesheet and `public/` its pictures (drawn for the package as SVG in `assets/sources/`, rendered to PNG by `assets/make-images.cjs`, CC0). The shared public `runtime/web/client.js` supplies the element helper and downloads; `runtime/web/server.cjs` serves the App, its static files (`root: gui`, `public: gui/public`, `spa: true` in `contribution/gui.json`) and forwards only permitted Agent MCP tools. `src/view.js` is the compatible read-only reviewer renderer.

From the repository root:

```sh
node runtime/web/server.cjs --app civicdesk --registry apps/civicdesk/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Seed, reset and events stay in the separate Infra MCP process; the pages call the same `civicdesk.*` tools as any agent, under the same policy, and keep no business state of their own.

Pages, laid out like a public rulemaking portal (the reference comparison is in `../evidence/layout/`): home with search, browse links, the dockets closing soon and an explore column (`/`); docket search with a refine column, result cards, sorting and pagination (`/search`); document search across dockets (`/search/document`); the docket page with its tabs, information boxes, summary and supplementary information (`/docket/<id>`, `/docket/<id>/document`); the document page with its content and download (`/document/<docket>/<id>`); the comment form with the identity cards, counter, supplemental option and public-record notice (`/commenton/<id>`), the review step with the acknowledgment (`/commenton/<id>/review`) and the receipt (`/comment/<id>`); my comments with status facets (`/comments`); and the guidance page (`/guidance`). Routes are real paths: the Host serves the page for any route, so reload, back/forward and direct visits work. The Host's Content-Security-Policy allows no inline styles or scripts; everything is in the package's files. Writes carry the current version and a retry-stable request ID. `../evidence/capture.cjs` drives these pages in a real Chrome and records the screenshot sequences and interaction checks in `../evidence/`.
