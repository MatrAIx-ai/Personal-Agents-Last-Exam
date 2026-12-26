# The page

Plain HTML, CSS and JavaScript modules. No framework, no build step, nothing from another site.

| File | What is in it |
| --- | --- |
| `index.html`, `style.css`, `favicon.svg` | Shell, styles, mark |
| `src/app.js` | Session, routes, header, footer, notices |
| `public/ui/kit.js` | Shared parts: elements, tool calls, money, dates, dialogs |
| `public/ui/shop.js` | Home, search, stores, product |
| `public/ui/bag.js` | Bag and checkout |
| `public/ui/orders.js` | Orders, parcels, returns, reports |
| `public/ui/me.js` | Saved, notices, account |
| `public/pics/` | 1,846 product pictures, see [data/README.md](../data/README.md) |
| `src/view.js` | The small read-only renderer for reviewers; not the shopping page |

- The page has no rules of its own. Prices, dates and refusals come from the tools.
- Text from stores, reviews and listings is set as text and never as HTML.
- Dates are shown in the account's zone, whatever zone the viewer is in.
- When a write is refused because something changed, the page reads again, says so and keeps what was typed.
- The name, mark, colors and icons were made for this package. Shop's were not used.
