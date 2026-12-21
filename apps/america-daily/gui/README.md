# Web pages

`index.html`, `src/app.js` and `src/style.css` are served by the shared Web Host (`runtime/web/server.cjs`) through
the `pale.web` extension in `../contribution/gui.json`. The page talks only to the Host's fixed Agent MCP
connection: every value shown is an America Daily read and every change is an America Daily write, with the
version of the last read and one request_id per intended change. There is no browser-side business store.

Routes (URL hash, so reload, back/forward and direct visits restore the page): `#/`, `#/section/<id>`,
`#/article/<id>`, `#/search?q=&section=&kind=&offset=`, `#/saved`, `#/history`, `#/topics?q=`, `#/account`,
`#/subscription`. All are reachable from the masthead and section navigation or from links on other pages.

Look: masthead, section bar and serif headlines in the style of the earlier mirror, with self-made CSS only. No
images are included or fetched, no remote fonts, no inline styles (the Host's CSP). The real publication name is
replaced by "America Daily" on screen and source URLs are not shown; MCP data keeps the captured text.

Not built: live, video, puzzles, newsletters and sharing pages (the footer says so); reference captures and the
`gui-layout-compare` report.

```sh
node runtime/web/server.cjs --app america-daily --registry apps/america-daily/registry.json --run web-demo
node apps/america-daily/tests/browser.test.cjs
```
