# Kitewatch web page

The business page for the public Web Host (`runtime/web/server.cjs`).

**Files:**

- `index.html` is the page shell.
- `src/app.js` is the controller. It holds the pages, the routing, the picture layer and the write rules.
- `public/img/` holds the pictures, `index.json` and `credits.json`, written by `dev/collect-pictures.cjs` and checked by `dev/check-pictures.cjs`:
  - each video's own frame or its creator's thumbnail;
  - channel and commenter pictures;
  - a chapter's frame is its video's picture, cropped by a CSS class.
- `src/view.js` is the plain record renderer that `contribution/gui.json` names as `renderer_ref`.

**What the Host allows:** it serves the page, the controller, `/shared/client.js` and `/shared/style.css`, and the files of the page's `root` (`gui`) and `public` folder (`gui/public`), declared in `contribution/gui.json` as Lyra declares them, so the pictures are at `/img/…`. The Host on `main` serves them since `a53babc`; an older Host does not, and there the page shows placeholders. It forwards only the Agent tools the run's policy allows.

**Content policy:** it allows `style-src 'self'` and `img-src 'self'`. So the page's CSS is one constructed stylesheet adopted at start-up, and widths come from classes. The page uses no style attributes, `<style>` elements or external fonts. Its pictures are JPEG files from its own folder, shown only as `<img>`; a chapter's crop is a class (`crop-0` to `crop-5`, using `object-view-box`), not a style attribute.

**Routes** are hash routes, because the Host refuses query strings:

| Route | Page |
| --- | --- |
| `#/home` | Home feed |
| `#/feedback` | Feedback |
| `#/search/<words>[/<all\|videos\|channels>[/<count>]]` | Search, with its filter and the number of videos shown |
| `#/channel/<channel>[/latest\|oldest[/<shown>]]` | Channel, newest or oldest first; 100 videos, then Show more adds 100 at a time to the last |
| `#/video/<video>[/<seconds>[/<chapters\|transcript>[/<words>]]]` | Watch page, at a position, with the "In this video" tab and the transcript search |
| `#/subscriptions` | Subscriptions |
| `#/notices[/200]` | Notifications |
| `#/history[/<rows>]` | History, with the number of rows shown |
| `#/playlists` | Playlists |
| `#/playlist/<playlist>` | Playlist |
| `#/supervision[/<child>[/<rows>]]` | Supervision |
| `#/credits[/<count>]` | Picture credits: every picture with its source page, author and licence |

A deep link opens the same page and state after a reload, and Back and Forward return them. Any other address (`#/nonsense`), an address with a broken percent escape (`#/search/%E0%A4%A`), an empty ID (`#/video/`) or an ID that cannot be one (`#/video/%20`) shows Not found with Go to Home, and no guide item is marked; the page reads its session before the address, so the next click works. An empty search (`#/search/`) shows an empty search page (`[data-empty-search]`).

**Signals for tests and assistive tools:**

- `#app[data-renders]` counts completed renders;
- `aria-busy` is true while a read or write is running, and `[data-write]` controls are disabled (and dimmed) meanwhile, in the page and in a dialog: buttons, each card's ⋮ and its items, the Save dialog's boxes, and the fields of the forms that write. The page's search fields carry `[data-lock]` and wait with them. Whichever of a write and a refresh finishes last releases the page (`loading(false)`), and `paint()` disables the write and search controls of anything it draws while one is still out. `paint(r, …)` draws only for the read that is still the page's own (`r.live()`): an overtaken read, or a quiet re-read overtaken by a write, draws nothing. A read made inside a page (the Save dialog's playlists, the History preview) opens nothing and says nothing once its page is left;
- `#toast` is the message at the bottom left, with its words in `#toast-text`. While a write is out it says "Saving…" (`#toast[data-saving]`) until the write's own words replace it. A confirmation hides after 4 s. After a refused write the toast carries Kitewatch's error code in `data-code` and stays until it is dismissed (`[data-action=dismiss-message]`), replaced, or another page opens;
- `[data-load-error]` is the in-page message of a page that could not load, with `[data-action=retry]`; its value is the error's code, `busy` when the Host stayed busy (Core's lock) through every retry;
- `[data-action=bell]` opens the notifications panel (`#notif-panel`), whose rows are `[data-panel-notice]`; the full page's rows are `[data-notice]`;
- `#app[data-syncs]` counts the quiet re-renders after a change made elsewhere (the 3-second re-read and window focus);
- `[data-loading]` marks the placeholders shown while another page or record loads, including the redirect after Delete playlist;
- `[data-guide-subs]` is the guide's Subscriptions section (its value is the number of subscriptions): one `[data-guide-channel]` link per channel shown, in the order `subscriptions.list` gives, and `[data-action=guide-more]`, the Show more or Show fewer button (`aria-expanded`), when there are more than 7;
- `.channel-banner` is a channel page's banner, above its picture and name: `data-banner` names the video whose picture it is a wide strip of, and `data-pos` where the strip sits (0 the top of the frame to 100 the bottom), as `public/img/banners.json` states; on Picture credits, each banner's row is `[data-credit="banner:<channel>"]`, with the file it is a crop of in `data-file`;
- `#app[data-loading=part]` and `[data-reading]` mark a read outside a page change (the Save dialog's playlists, the History range's Preview, the Supervision check, search as the child and its Show more): the part keeps what it shows, dimmed, with `[data-reading-label]` ("Loading…") beside it, under the `.kw-progress` bar. One label per part, owned by its newest read; each part's reads are numbered (`latest()` in `app.js`), and an answer or refusal that comes back after a newer read of the part was made is dropped;
- `#app[data-loading=view]` is set while a change of view inside one page (a sort, Show more, a tab, a position) waits on its read: the page dims (`main` at 45% opacity) under the `.kw-progress` bar, until the read has redrawn it;
- `#app[data-kept]` counts the reads of a page already standing that failed, after which the page stayed as drawn;
- `time[data-age]` is an age ("4 days ago") measured from the run clock, with the full time as its `title`.

**Footer and tab title:** every page ends with a footer holding the **Picture credits** link (`[data-footer-link=credits]`), at every width, outside the guide drawer. The tab title is the page's heading followed by " - Kitewatch"; Home's is "Kitewatch". While another page loads it is "Loading… - Kitewatch", set at once, so the tab never keeps the page before. A page that could not load is "This page couldn’t load - Kitewatch" ("Kitewatch is busy - Kitewatch" when the Host stayed busy).

**Menus and panels:** ☰ carries `aria-expanded`; where the guide opens over the page (a phone, a watch page), Escape closes it with the focus back on ☰, and a click outside it closes it (a listener in the capture phase, so a click on the bell or a card's ⋮, which keep their clicks to themselves, closes it too). The ⋮ menu's button carries `aria-expanded`; Escape closes it and gives the focus back to the button. A panel that opens in place is a `<details>` whose summary carries `aria-expanded`; Escape closes it and focuses the summary. After a write from a panel or the Save dialog, the focus returns to the control that opened it.

**Widths:** lists and pages with rows are CSS size containers (`kw-rows`, `kw-page` in `app.js`), so a row's layout follows the room it has, not the window's width; the phone rules (700 px and narrower) still follow the window. On Supervision the two check boxes are first in the document and placed in the right column of a wide page.

**Auto-delete:** choosing a shorter period first reads how many rows it would delete (`countBefore()`), with the write controls disabled meanwhile, then asks in the shared dialog. The save sends the version of the page the rows were counted for, so a number that is no longer true deletes nothing.

**A no after a lost save:** `confirmDialog({same})` tells which kept request the question replaces. That request is marked `cancelled` in the tab's storage before the question can be answered, so a reload with the question open does not send it either. `takeBack()` then reads the page: with the version unchanged the request is kept, marked, and not sent, and the message that offered to send it again goes. Once the version is newer, also later, one exact resend, which can only bring its stored result or `stale_version`, tells whether it had been saved.

**Supervision's place:** a redraw copies the last answers into the new boxes (`keepAnswer()`), and `answerIn()` swaps in the new ones; `holdPlace()` scrolls by the difference, and the page sets `overflow-anchor: none` so that the browser does not correct it a second time.

**Reads:** `GET /api/tools` is read when the page loads, on Refresh and on Retry, never on a page change or by the background check; the account is read with every page, because it carries the state version that writes send and the freshness check compares (keeping it from an earlier page made a write fail as stale in a rehearsal). An address value no read would take (0, -1 or 2^53 among them) shows the nearest page with `[data-address-note]`. Only the read of the item the address names makes a page Not found, and only while that page is being opened or when the item is gone (deleted elsewhere); any other read that fails is said in place (`[data-part-error]`, inside `[data-search-error]`, `[data-transcript-error]`, `[data-comments-error]` or `[data-channel-error]` where the part has its own box) and the page stays. On a page already standing, a refused read of its own item (Show more, a sort, a position, Refresh, the background check) leaves the page as drawn, puts back the address and the state version it was drawn with, and says "Kitewatch couldn’t read that, so the page shows what it read before." Text fields carry their tool's `maxlength`, and a value over it set by script is refused in Kitewatch's own words before any write. The history range's date pickers carry `min` 2000-01-01 and `max` today in the account zone; a day outside them, typed or set by script, gets "Pick days from January 1, 2000 to today." (`[data-code=out_of_bounds]`) before any read. An answer Kitewatch has no words for (Core's `internal_error`, a Host error page) says "Kitewatch couldn’t answer just now.", never Core's or the Host's words.

**Access link:** an access link in the address (`#access=…`), at start or pasted into the open tab, opens a session. After a Host restart (401) the page shows `#toast[data-code=link_invalid]`, sets `#app[data-sync=stopped]` and sends nothing more until a new link opens a session. A route change closes every dialog, menu and panel.

**Times** are shown in the account's IANA zone, from `kitewatch.account.get`, with the zone abbreviation; ages are measured from the run clock that the same read returns (`virtual_now`). No Kitewatch ID is shown.

**To start the page:** `node apps/kitewatch/examples/web.cjs [--account ines|joss]`. To test it: `node apps/kitewatch/tests/browser.cjs`. See the package README, "Web page".
