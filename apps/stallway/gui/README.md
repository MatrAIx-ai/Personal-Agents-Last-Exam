# The page

Plain HTML, CSS and JavaScript modules. No framework, no build step, nothing from another site.

| File | What is in it |
| --- | --- |
| `index.html`, `style.css`, `favicon.svg` | Shell, styles, mark |
| `src/app.js` | Session, routes, header, footer, order of loading |
| `public/ui/plain.js` | Rules that need no browser: refusals without tool names, order of the pictures |
| `public/ui/kit.js` | Shared parts: elements, tool calls, money, dates, dialogs |
| `public/ui/shop.js` | Home, search, stores, product |
| `public/ui/browse.js`, `browse.css` | Explore, departments, deals, stores you follow; the parts and styles these share with the account and order pages |
| `public/ui/bag.js` | Bag and checkout |
| `public/ui/orders.js` | Orders, parcels, returns, reports |
| `public/ui/account.css` | Styles of the bag, checkout and account pages |
| `public/ui/me.js` | Saved, notices, account |
| `public/pics/` | 1,846 product pictures, see [data/README.md](../data/README.md) |
| `src/view.js` | The small read-only renderer for reviewers; not the shopping page |

- The page has no rules of its own. Prices, dates and refusals come from the tools.
- Text from stores, reviews and listings is set as text and never as HTML.
- Dates are shown in the account's zone, whatever zone the viewer is in.
- When a write is refused because something changed, the page reads again, says so and keeps what was typed.
- The name, mark, icons, wording and pictures were made for this package; Shop's logo, lettering and pictures were not used. Layout, sizes and colors follow Shop closely: violet for actions, near-white surfaces, near-black text, black sale badges. Green, amber and red only say how something stands. Stores have no logos, so each gets a round mark with its initials and a dark color made from its name.
- Side margins are 32, 48 or 64 pixels and product columns 6 or 7, depending on the window. Reading pages such as orders and checkout stop at 1,266 pixels.

## Loading

- A page is shown as soon as its own read is in; until then its outline is shown. The bag count, ratings of stores, reviews and suggestions follow, one read at a time, and stop when the reader goes on.
- Every answer names the version of the App's state. An earlier answer is used again only when the read just made for the page has the same version, so nothing is shown that a write or an outside event has changed since. Departments and the names and ratings of stores are fixed and read once.
- Long lists load one page of 20 to 30 rows, and "Show more" asks for the next rows only. The address keeps how many are shown. If something changed in between, the list is read again, so no row is missed or shown twice.
