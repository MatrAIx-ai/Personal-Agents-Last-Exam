# Tidepool Audio web page

`index.html` and `src/app.js` are Tidepool's business page for the public Web Host (`runtime/web/server.cjs`). The controller owns the views, action labels, forms and record presentation. It imports only `el` from the shared `runtime/web/client.js`.

Each page follows the product a listener would use for that job, with Tidepool's own name, mark and colours:
- **Library, playlists, search and the family plan:** the left sidebar with Home, Search and Your Library; playlist pages with a header block and the track table (#, title with the explicit badge, album, added by, date added, duration) and a row menu; search grouped by type; the Premium Family-style plan page with members, filters, invitations and Change plan (Spotify).
- **Podcasts:** the show page with Follow, its settings and the episode list; the episode page with progress, Resume from, chapters and notes; Up Next; Downloads with storage, the offline check and Clean up; History with Continue listening (Apple Podcasts and Pocket Casts).
- **Notifications and the account menu:** Tidepool's own pages for these.

Its CSS is a constructed stylesheet (`document.adoptedStyleSheets`) layered over the shared `/shared/style.css`; progress and storage bars set their width through the element's `style` property. The Host's content policy refuses `style` attributes and `<style>` elements, and the page uses neither. `src/view.js` remains the compatible reviewer renderer.

Every record comes from Tidepool's Agent tools through the Host; the page never calls Infra and keeps no records between renders.

**Times, IDs and covers.**
- Every time is shown in the family's home zone with its abbreviation ("Nov 22, 2026, 8:01 AM PST"). No read names a zone, so the page takes it from the offset of `family.get`'s billing period, which starts at midnight in the home zone's standard offset. Raw times and dates inside Tidepool's notice and refusal texts are rewritten the same way.
- No record ID reaches the page's text, labels, placeholders, inputs or tooltips; a refusal whose wording names one is shown in the page's own words. The invite form lists people by name (`members.list`).
- Covers are drawn on `<canvas>` from each record's ID, with the title in a system font: no image files, SVG or data URLs.

**Routes.** Navigation uses hash routes, because the Host refuses query strings:
- `#/home`
- `#/search/<words>/<type>`
- `#/library/<playlists|albums|podcasts>` and `#/saved`
- `#/playlist/<id>`, `#/playlist/<id>/settings` and `#/playlist-new`
- `#/album/<id>`, `#/artist/<id>` and `#/track/<id>`
- `#/show/<id>` and `#/episode/<id>`
- `#/upnext`, `#/downloads` and `#/history`
- `#/notifications`
- `#/family`, `#/member/<id>`, `#/plan` and `#/plan/<individual|duo|family>`

**Render signals.** `#app[data-renders]` counts completed renders and `aria-busy` marks work in progress, so a browser test can tell when a navigation or write has finished. A refused write does not re-render: `#status[data-code]` carries Tidepool's code.

Start it with `node apps/tidepool/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
