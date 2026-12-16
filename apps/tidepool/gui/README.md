# Tidepool Audio web page

`index.html` and `src/app.js` are Tidepool's business page for the public Web Host (`runtime/web/server.cjs`). The controller owns the views, action labels, forms and record presentation. It imports only `el` from the shared `runtime/web/client.js`.

Each page follows the product a listener would use for that job, with Tidepool's own name, mark and colours:
- **Library, playlists, search and the family plan:** the left sidebar with Home, Search and Your Library; playlist pages with a header block and the track table (#, title with the explicit badge, album, added by, date added, duration) and a row menu; search grouped by type; the Premium Family-style plan page with members, filters, invitations and Change plan (Spotify).
- **Podcasts:** the show page with Follow, its settings and the episode list; the episode page with progress, Resume from, chapters and notes; Up Next; Downloads with storage, the offline check and Clean up; History with Continue listening (Apple Podcasts and Pocket Casts).
- **Notifications and the account menu:** Tidepool's own pages for these.

Its CSS is a constructed stylesheet (`document.adoptedStyleSheets`) layered over the shared `/shared/style.css`; progress and storage bars set their width through the element's `style` property. The Host's content policy refuses `style` attributes and `<style>` elements, and the page uses neither. `src/view.js` remains the compatible reviewer renderer.

Every record comes from Tidepool's Agent tools through the Host; the page never calls Infra. Between renders it keeps only what makes it faster: the picture index (`public/img/index.json`) and credits; the first album pictures of each playlist, read again when its track list changes; each episode's notes (catalogue text that does not change), read once for a show page; the tool list, read once per session and on Refresh; and the sidebar's playlists, library and follows, read again whenever Tidepool's version (from `family.get`, read on every page change) has changed.

**Times, IDs and covers.**
- Every time is shown in the family's home zone with its abbreviation ("Nov 22, 2026, 8:01 AM PST"). No read names a zone, so the page takes it from the offset of `family.get`'s billing period, which starts at midnight in the home zone's standard offset. Raw times and dates inside Tidepool's notice and refusal texts are rewritten the same way.
- No record ID reaches the page's text, labels, placeholders, inputs or tooltips; a refusal whose wording names one is shown in the page's own words. The invite form lists people by name (`members.list`).
- Pictures are Wikimedia Commons photographs in `public/img/` (served at `/img/`, listed by `index.json` with each one's alt text, credited in `credits.json` and on the Picture credits page, which every page's footer links). An artist shows a free portrait of the artist (its Wikidata image); an album, whose cover is not free to reuse, shows its artist's portrait; an artist with no free portrait, and its albums, show initials. A show has a photograph chosen for it, never the publisher's logo. A song shows its album's picture, an episode its show's, a playlist a mosaic of its tracks' distinct album pictures (one picture is never repeated within a cover), and members are initials. The page draws no pictures itself.
- The browser tab names the page: an item page by its title ("Women in Music, Pt. III – Tidepool Audio"), any other page by its section ("Up Next – Tidepool Audio"), and a page that could not be shown by its heading ("Not found – Tidepool Audio", "Tidepool is busy – Tidepool Audio", "This page couldn’t load – Tidepool Audio"). While a page loads, the tab names its section, or only "Tidepool Audio" for an item not yet read.
- An address that is no page shows Not found: a malformed escape (`route()` never throws), an empty ID, an unknown view or filter (`noPage()`), or an ID Tidepool cannot read. An empty search, or one of spaces, shows the Search page. The session is read before the address, so the next click after such an address works.
- A page change paints placeholders (`[data-loading]`) and says "Loading…" until the page has read its data; only then does the status line say "Up to date.". A same-page read dims the page (`#app[aria-busy=true]`).
- Every 3 s, and when the tab comes back into view, the page reads `family.get` and compares its version with the one the page was drawn from; if it changed, it re-renders in place (a quiet render: no placeholders, no scroll, the focus and open `<details>` kept). It waits while a write or read runs, a dialog is open, a field has the focus or a form has unsaved input, and then says on the status line that the page changed elsewhere. Two failed checks in a row say so on the status line (`#status[data-code=sync_failed]`); an ended session stops the checks until a new one opens. `pageVersion`, which writes send, changes only with the page that shows it.
- A write refused because the page is behind (`stale_version`, `list_version_mismatch`, `not_found`, `unavailable`) reads the page again and keeps the message; a lost response is not read again, so its retry resends the same request.
- Menus, choosers and confirmations are one modal `<dialog>`: Escape closes it, its opener carries `aria-haspopup="dialog"` and `aria-expanded`, and the focus returns to the opener, also after the choice re-renders the page (`focusKey()` and `refocus()` find the control again by what names it; a two-state button such as Follow is found by `data-toggle`). Escape closes an open `<details>`. A required field says so in its label and gets the page's own message when empty.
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

**Render signals.** `#app[data-renders]` counts completed renders and `aria-busy` marks work in progress, so a browser test can tell when a navigation or write has finished; quiet renders from the 3 s check are counted in `#app[data-syncs]` instead, and `#app[data-sync]` says whether the last check succeeded. `#status[data-code]` carries Tidepool's code after a refusal; a refusal that means the page is behind is followed by one re-render that keeps it.

Start it with `node apps/tidepool/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
