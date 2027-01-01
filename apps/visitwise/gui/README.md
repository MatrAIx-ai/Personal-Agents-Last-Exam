# Visitwise web GUI

The web pages of Visitwise, a doctor search and booking App for ten cities of the United States. They are laid out like
Zocdoc's, with Visitwise's own name, mark, words, drawings and data. Plain JavaScript ES modules, one stylesheet, one
typeface and SVG files: no build step, no dependency, nothing fetched from another site. They run on the shared PALE Web
Host (`runtime/web/server.cjs`), which serves these files and passes every call to the Agent MCP tools
(`agent-mcp-bridge`). The GUI keeps no business data: every page reads the App when it opens, and every change is a
`visitwise.*` tool call. The exception is the booking form, which draws itself again from the reads it already holds when a
reason or a way to pay is chosen; nothing is written until Book, and the App checks the booking then.

## Running it

From the repository root:

```sh
node apps/visitwise/gui/serve.cjs
```

It starts the Web Host on a new run in a new folder under the system's temporary folder, on 127.0.0.1 only, loads a seed
through the Infra MCP (`env.snapshot`, then `env.load_seed`), closes the Infra connection and prints a link to open. Ctrl-C
stops it.

- **Seed**: `seeds/default.json`, which is also what a new run of the bare Host opens. `--seed NAME` picks
  `seeds/NAME.json` or the account of that id in `seeds/index.json` (such as `ines-valdovinos`), `--seed minimal` the
  small household of `fixtures/minimal.json`, and a path any file. The script loads it over the run's own start.
- **People**: a file in `seeds/` is loaded with `seeds/binding.json`, any other with `fixtures/binding.json`.
- `--port`, `--run` and `--state-dir` are optional. The run must be new.

## Pages

| Address | Page |
| --- | --- |
| `/` | Home: the public page; logged in also My Visitwise, with one's next visits, Recently saved, Well Guide and care team |
| `/search` | Results: filters, list, map |
| `/doctor/<id>` | A clinician or a care site, as a sheet over the results, with the booking card |
| `/specialties`, `/specialties/<id>` | All specialties; one specialty in a city |
| `/doctors`, `/practices`, `/hospitals`, `/insurance`, `/locations`, `/conditions`, `/procedures`, `/treatments`, and one record of each | The directories |
| `/book/<hold>` | Booking a held time |
| `/appointments`, `/appointments/<id>`, `…/reschedule`, `…/cancel`, `…/review` | Visits |
| `/well-guide` | The Well Guide: each one's routine visits, from the visits booked here; no advice |
| `/care-team`, `/messages`, `/account/insurance`, `/account/family`, `/account/reviews`, `/account/fees`, `/account/profile`, `/account/settings` | The account |
| `/login`, `/signup`, `/password` | Logging in |
| `/how-it-works`, `/help`, `/help/<topic>`, `/about`, `/about/<page>`, `/privacy-choices` | Information |

`src/router.js` holds the table of routes; `contribution/gui.json` names the same ones. Every choice is in the address, so
a reload, Back and a pasted address show the same page. `/open?route_id=…&object_id=…` leads to a route by its id (the
links of notices), and an unknown record has its own page with a way on.

## Files

| Path | Holds |
| --- | --- |
| `index.html`, `app.js` | The shell document and its start |
| `style.css` | The theme (tokens first), then each page, then the narrower windows (1760 to 390 px) |
| `src/router.js`, `shell.js`, `links.js`, `session.js` | Routes; the header, menus and footer; what each entry leads to, or says it is not here; logged in or not |
| `src/bridge.js`, `dialog.js` | Calls to the App one at a time, the version each write needs, one resend of a lost write, and the messages of a refused one |
| `src/parts.js`, `format.js`, `meta.js`, `places.js`, `searchbar.js` | Shared pieces; times and money; words for codes; cities, boroughs and ZIP codes; the search bar and the plan picker |
| `src/guide.js` | What the Well Guide makes of the household's visits |
| `src/map.js`, `geo/` | The map, drawn from one base map per city |
| `src/avatar.js`, `marks.js` | Portraits, the outline and the building mark; carrier and practice marks |
| `src/pages/` | The pages |
| `public/` | Icons, drawings, photographs and the typeface |
| `serve.cjs` | The command above |

## What the pages promise

- **Nothing invented.** A value the App does not have reads "Not listed" or "No reviews yet". Most clinicians come from
  public records, with no photograph, rating or languages; they get an outline, and a care site a building. "New patient
  appointments" is said only where a listing published it.
- **A customer's wording, and one plain statement.** Pages and messages speak as a booking site does. `/about` and
  `/about/terms` say that this is a demonstration site, that nothing reaches an office, and that open times, terms, fees,
  questions, some networks and every account are made up; the footer of every page links to both. Elsewhere, fees and windows
  are called Visitwise's own terms, a network no insurer publishes is called unconfirmed, and a change on the practice's side
  is told in the passive. A review made up by an event is the exception: it is boxed and marked where it stands.
- **Times are the office's.** The App sends each time with its offset, and the page prints it as written with the zone
  (`10:10 AM ET`), whatever zone the visitor is in.
- **Open times are ours, and the page says so** on the profile and in the booking. No office hours are shown.
- **Filters lead somewhere.** They offer the values the App counted for this search (`filter_options`); a kind of visit nobody
  has on the dates shown says so.
- **The page tells what the App understood, and why a list is empty** (`understood_as`, `place.others` and `none_found` of
  `visitwise.search`): which of several places of one name was taken, an everyday word, no one of that kind in the city, no open time on these dates.
- **A refused form shows its first error** in view and with the focus, on a phone too (`reveal` in `dialog.js`), and an error about one
  field goes as soon as that field holds something else.
- **Nothing that would be refused is chosen in advance.** A plan the clinician does not take cannot be picked, and a second visit
  of the same person at one time is asked about once more.
- **Logging in is page state.** The App is told an email address. A password is checked for its length in the field and is
  never sent or kept; the page says so.
- **What cannot exist offline stays where the reference has it and says so**, with what to do instead: the care assistant,
  the phone assistant, the phone app and its code, social accounts, joining as a practice, messages to an office, form and
  card uploads, the video room, the device's location, and outside maps (`data-nothere`; the texts are `NOT_HERE` in
  `src/links.js`). Only advertising labels (sponsored rows, top practice, Patient Choice) are left out.
- **The map works from the keyboard**: arrow keys, + and −, Home, End, Page Up and Page Down, listed under "Keyboard shortcuts".

## Sources

- **Typeface**: Figtree, by The Figtree Project Authors, SIL Open Font License 1.1 (`public/fonts/OFL.txt`).
- **Icons, logo and drawings**: made for this App.
- **Carrier and practice marks**: a letter on a shape, not a logo.
- **Base maps** (`src/geo/`): U.S. Census Bureau TIGER/Line, and Natural Earth far outside a city, both public domain; see
  `data/NOTICE-census.md` and `data/PROVENANCE.md`.
- **Photographs** (`public/photos/`): as published on the listings of the v2 sample; see `data/PROVENANCE.md`.

`contribution/assets.catalog.json` is empty on purpose. It lists the files Core keeps with a run and hands out through an App's
resource tools: attachments and the like, in `assets/`, as PNG, JPEG, PDF or one of a few other formats, 64 at most. Visitwise has
no such tool (`resources: false` in `app.json`). The font, the icons and the 25 photographs are files of the pages; the Web Host
serves them from `public/`, as it does Lyra's. Where each comes from and under which terms is in `contribution/dataset.json`
(`figtree-font`, `visitwise-artwork`, `zocdoc-pages`).

## Tests

The browser tests are in `tests/browser/` (`gui.test.cjs`, cases by area in `cases/`). `evidence/runs/README.md` has the
command. They run on whichever seed `serve.cjs` opens, and pick their records by asking the App, so a new catalog or seed
does not break them.
