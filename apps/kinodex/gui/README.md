# Kinodex web page

`index.html` and `src/app.js` are Kinodex's business page for the public Web Host (`runtime/web/server.cjs`). The controller owns the views, action labels, forms and record presentation. It imports only `el` from the shared `runtime/web/client.js`.

Each page follows the product a viewer would use for that job, with Kinodex's own name, mark and colours:
- **Title page, full cast & crew, people, the parents guide, episodes and "Suggest an edit" (IMDb):** the name with year, certification and runtime in one line and the ratings at the top right; genres, Director, Writers and Stars; a Streaming column with "Set your preferred services" and the watchlist and log buttons; Top cast, a guide summary, versions and release dates; the guide with its certification line, a severity bar per category and a separate Spoilers section; "Contribute to this page", the correction form and the person's corrections.
- **Where to watch (JustWatch):** on the title page, offer rows filtered by All, Subscription, Free, Rent and Buy, with a "Leaving" strip; a search with Stream, Free, Rent and Buy tiles per result and **Notify me** for titles not on the person's services; the services settings; alerts.
- **Diary, Log a watch, reviews, the watchlist and lists (Letterboxd):** entries grouped by month, the log form, reviews with "Watched by" or "Rewatched by" and a "contains spoilers" gate, a ratings histogram, a poster grid and ranked lists with an editor.
- **Reference captures** (kept with the validation evidence): `kx-imdb-title.jpg`, `kx-imdb-credits.jpg`, `kx-imdb-parentsguide.jpg`, `kx-imdb-contribute.jpg`, `kx-justwatch-title.png`, `kx-justwatch-search.png`, `kx-letterboxd-film.jpg`, `kx-letterboxd-reviews.jpg` and `kx-letterboxd-help-diary.jpg`. Each sequence in `tests/browser.cjs` names the captures it follows.
- **Notices and the account:** Kinodex's own pages for these.

Its CSS is a constructed stylesheet (`document.adoptedStyleSheets`) layered over the shared `/shared/style.css`. The Host's content policy refuses `style` attributes and `<style>` elements, and the page uses neither. Each title has one photograph from Wikimedia Commons (`public/img/t/<title id>.jpg`, 360×540, with `index.json` and `credits.json`), shown as an `<img>` wherever the original products show a poster, with a reviewed description as its alt text; a title without a file shows a plain block. A photograph is the title's own Wikidata picture or a portrait of a credited actor (the highest-billed with a free photograph not used elsewhere) or the director, never a film still or publicity shot, and the title page's caption says which. A person with a portrait shows it on their page, in cast lists and in the Photos rows (a title page's: the title's photograph and its people's portraits; a person page's: the portrait and the photographs of their titles, whose credit rows also show each title's photograph small); other people, the household and the reviewers show Kinodex's silhouette (an inline SVG head and shoulders, named for the person). Each service shows its logo, a credited picture from Wikimedia Commons (`public/img/s/<service id>.png`). The **Picture credits** page (`#/credits`, linked in every page's footer) lists every photograph and service logo with its Commons page, author and licence, and credits the catalog's sources (Wikidata, Wikipedia and TVmaze). There are no fonts or SVG files. Times are shown in the account's time zone when `kinodex.account.get` reports it, otherwise in each record's own offset; Kinodex IDs never appear in the page's text. `src/view.js` remains the compatible reviewer renderer.

Every record comes from Kinodex's Agent tools through the Host; the page never calls Infra and keeps no records between renders, apart from the tool list, the services, the account and the catalog's years, which it reads once and again when a newer version shows (a page change reads only that page's own data). Every 3 s it reads the account's version and, when something changed elsewhere, draws the current page anew in place; it stops after an expired session or an access link the Host no longer knows (a restarted Host), and the new link pasted into the same tab opens a session there. See the App README's [Web page](../README.md#web-page) section for the status line, loading, tab titles, addresses, the busy Host and the restart. Spoiler text (guide items, other people's reviews, later episode synopses) is read only after the person asks for it. The person's own reviews come with their diary entries, and one marked as containing spoilers is not shown until they ask.

**Routes.** Navigation uses hash routes, because the Host refuses query strings:
- `#/titles/<words>`
- `#/title/<id>`, `#/title/<id>/credits`, `#/title/<id>/guide/<version>`, `#/title/<id>/episodes/<season>/<person>` and `#/title/<id>/edit/<field>`
- `#/person/<id>`
- `#/watch/<words>`
- `#/watchlist` and `#/watchlist/edit`
- `#/diary/<year>`, `#/entry/<id>`, `#/entry/<id>/edit` and `#/log/<title>/<episode>`
- `#/reviews/<all|mine|public>`
- `#/lists`, `#/list/<id>`, `#/list/<id>/edit` and `#/list/new`
- `#/alerts`, `#/corrections`, `#/notices`, `#/account` and `#/credits`

An address whose escapes do not decode, an unknown view, an empty or malformed record ID, or more parts than a view takes is no page: "Not found". A search, season, guide version, person, year or review list the page cannot use gives the page with a note.

**Render signals.** `#app[data-renders]` counts completed renders and `aria-busy` marks work in progress, so a browser test can tell when a navigation or write has finished; `#app[data-syncs]` counts the background check's quiet redraws, and `#app[data-view]` names the page shown (`not-found`, `busy`, `error` and `access` for those pages). A refused write does not re-render: `#status[data-code]` carries Kinodex's code, and `#status[data-state]` says what the status line holds (`fresh`, `loading`, `saving`, `changed`, `sync`, `expired`, `busy`, `message`, `error` or `none`).

**Files the Host serves.** `contribution/gui.json` names the page's `root` (`gui`) and `public` (`gui/public`) folders, so the photographs are at `/img/…`. The Host on `main` serves them since `a53babc`; an older Host serves only the page and the controller, and there the page shows plain blocks.

Start it with `node apps/kinodex/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
