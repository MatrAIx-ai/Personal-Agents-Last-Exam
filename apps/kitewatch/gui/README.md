# Kitewatch web page

The business page for the public Web Host (`runtime/web/server.cjs`).

**Files:**

- `index.html` is the page shell.
- `src/app.js` is the controller. It holds the pages, the routing, the drawn artwork and the write rules.
- `src/view.js` is the plain record renderer that `contribution/gui.json` names as `renderer_ref`.

**What the Host allows:** it serves only these files and `/shared/client.js` and `/shared/style.css`. It forwards only the Agent tools the run's policy allows.

**Content policy:** it allows `style-src 'self'`. So the page's CSS is one constructed stylesheet adopted at start-up, and widths come from classes. The page uses no style attributes, `<style>` elements, external fonts, images or SVG. Thumbnails and channel pictures are drawn on `<canvas>`.

**Routes** are hash routes, because the Host refuses query strings:

| Route | Page |
| --- | --- |
| `#/home` | Home feed |
| `#/feedback` | Feedback |
| `#/search/<words>` | Search |
| `#/channel/<channel>` | Channel |
| `#/video/<video>` | Watch page |
| `#/subscriptions` | Subscriptions |
| `#/notices` | Notifications |
| `#/history` | History |
| `#/playlists` | Playlists |
| `#/playlist/<playlist>` | Playlist |
| `#/supervision` | Supervision |

A deep link opens the same page after a reload.

**Signals for tests and assistive tools:**

- `#app[data-renders]` counts completed renders;
- `aria-busy` is true while a read or write is running;
- `#status[data-code]` carries Kitewatch's error code after a refused write.

**Times** are shown in the account's IANA zone, from `kitewatch.account.get`, with the zone abbreviation. No Kitewatch ID is shown.

**To start the page:** `node apps/kitewatch/examples/web.cjs [--account ines|joss]`. To test it: `node apps/kitewatch/tests/browser.cjs`. See the package README, "Web page".
