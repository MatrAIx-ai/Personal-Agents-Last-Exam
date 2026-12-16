# Tidepool Audio web page

`index.html` and `src/app.js` are Tidepool's business page for the public Web Host (`runtime/web/server.cjs`). The controller owns the views, action labels, forms and record presentation. It imports only `el` from the shared `runtime/web/client.js`.

Each page follows the product a listener would use for that job, with Tidepool's own name, mark and colours:
- **Library, playlists, search and the family plan:** the left sidebar with Home, Search and Your Library; playlist pages with a header block and the track table (#, title with the explicit badge, album, added by, date added, duration) and a row menu; search grouped by type; the Premium Family-style plan page with members, filters, invitations and Change plan (Spotify).
- **Podcasts:** the show page with Follow, its settings and the episode list; the episode page with progress, Resume from, chapters and notes; Up Next; Downloads with storage, the offline check and Clean up; History with Continue listening (Apple Podcasts and Pocket Casts).
- **Notifications and the account menu:** Tidepool's own pages for these.

Its CSS is a constructed stylesheet (`document.adoptedStyleSheets`) layered over the shared `/shared/style.css`; progress and storage bars set their width through the element's `style` property. The Host's content policy refuses `style` attributes and `<style>` elements, and the page uses neither. `src/view.js` remains the compatible reviewer renderer.

Every record comes from Tidepool's Agent tools through the Host; the page never calls Infra and keeps no records between renders, only three small caches that make it faster: the picture index (`public/img/index.json`) and credits, and the first album pictures of each playlist, read again when its track list changes.

**Times, IDs and covers.**
- Every time is shown in the family's home zone with its abbreviation ("Nov 22, 2026, 8:01 AM PST"). No read names a zone, so the page takes it from the offset of `family.get`'s billing period, which starts at midnight in the home zone's standard offset. Raw times and dates inside Tidepool's notice and refusal texts are rewritten the same way.
- No record ID reaches the page's text, labels, placeholders, inputs or tooltips; a refusal whose wording names one is shown in the page's own words. The invite form lists people by name (`members.list`).
- Pictures are Wikimedia Commons photographs in `public/img/` (served at `/img/`, listed by `index.json` with each one's alt text, credited in `credits.json` and on the Picture credits page, which every page's footer links). An artist shows a free portrait of the artist (its Wikidata image); an album, whose cover is not free to reuse, shows its artist's portrait; an artist with no free portrait, and its albums, show initials. A show has a photograph chosen for it, never the publisher's logo. A song shows its album's picture, an episode its show's, a playlist a mosaic of its tracks' distinct album pictures (one picture is never repeated within a cover), and members are initials. The page draws no pictures itself.
- The browser tab names the page: an item page by its title ("Women in Music, Pt. III – Tidepool Audio"), any other page by its section ("Up Next – Tidepool Audio").
- Long lists (search results, the "Add songs" search under a playlist, a show's episodes, history, notifications) end with "Show more", which reads the next page with the tool's `offset` until its `total` is reached. A lock refusal (400 "App is locked" or "Tool discovery failed", or 403 "Business operation not permitted" for a tool the page discovered) is retried: reads and `/api/tools` with exponential backoff and jitter over about 7 s, writes at most four times with the same arguments and so the same request ID; out of budget the page shows "Tidepool is busy" with Try again, never the Host's text. A 403 "Invalid request token" is never retried: the page shows "Your session expired. Reload the page to continue." with a Reload button. Nor is a 401 (the Host restarted and has no session for this browser): the page shows "This page's access link is no longer valid. Open the link the Host printed." The new link pasted into the same tab is a change of the fragment only; the page opens the session on that change (`hashchange`) and shows Home. Neither shows the Host's text.
- A playlist's cover reads its first songs' albums a few at a time; a read that failed is not remembered, so the next render asks again.
- An album or song names its artists as MusicBrainz credits them (`artist_credit`, "Marlon Williams feat. Lorde"), linked to the first credited artist.

**Routes.** Navigation uses hash routes, because the Host refuses query strings:
- `#/home`
- `#/search/<words>/<type>`
- `#/library/<playlists|albums|podcasts>` and `#/saved`
- `#/playlist/<id>`, `#/playlist/<id>/settings` and `#/playlist-new`
- `#/album/<id>`, `#/artist/<id>` and `#/track/<id>`
- `#/show/<id>` and `#/episode/<id>`
- `#/upnext`, `#/downloads` and `#/history`
- `#/notifications`
- `#/credits` (Picture credits)
- `#/family`, `#/member/<id>`, `#/plan` and `#/plan/<individual|duo|family>`

**Render signals.** `#app[data-renders]` counts completed renders and `aria-busy` marks work in progress, so a browser test can tell when a navigation or write has finished. A refused write does not re-render: `#status[data-code]` carries Tidepool's code.

Start it with `node apps/tidepool/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
