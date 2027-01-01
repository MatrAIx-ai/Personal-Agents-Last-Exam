# Stoopside pages

Stoopside's business pages for the shared Web Host (`runtime/web/server.cjs`), declared with the optional `pale.web` extension in `contribution/gui.json`:

| File | What it is |
| :--- | :--- |
| `index.html` | the entry page; the Host returns it for every route address (`spa: true`) |
| `src/app.js` | routes (History API), page rendering and every tool call |
| `src/pictures.js` | which photo a group or event gets (from the generated `src/picture-map.js`), a member's avatar, the map of a place, and the event topics |
| `src/avatars-and-maps.js` | the avatar photos in order, and the map file of each real place |
| `src/help.js` | the text of the Help page, in a member's words (`help.get` has the same rules for agents) |
| `style.css` | all styling (the Host allows no inline styles or scripts) |
| `favicon.svg`, `img/logo.svg`, `img/icons/` | the mark, logo and icons, drawn for Stoopside |
| `img/photos/` | photos from Wikimedia Commons (CC0, public domain, CC BY, CC BY-SA); source, author, license and changes for each in `img/PROVENANCE.md` |
| `img/avatars/` | member avatars: CC0 photos of pets, plants, places and things from Wikimedia Commons, no people |
| `img/maps/` | maps of the real places, exported from the USGS National Map (public domain) |

From the repository root:

```sh
node apps/stoopside/scripts/web-fixture.cjs
```

Open the access link the script prints. With no argument (and with `npm run web` in `apps/stoopside`) it starts the Host on the manifest seed, Hillcrest, at its clock (2026-11-18 09:00 PST, `web.hillcrest.registry.json`), inside the 2025-2026 coverage window. `node apps/stoopside/scripts/web-fixture.cjs maple-street` (`npm run web:maple-street`) starts the Host with `web.registry.json` (2027-03-01 09:00 EST) and loads the Maple St fixture at its clock through Infra's `env.load_seed`; see the package README, section Pages.

## Pages

The layout follows Meetup's pages; `evidence/layout/` has the measured comparison with the live pages and `evidence/README.md` the paired screenshots.

- **Home** (`/`): a welcome with the user's group pictures, what waits for their answer, "Events near ..." as picture cards, their groups and more groups.
- **Find events, Find groups** (`/find?source=EVENTS`, `/find?source=GROUPS`): a search band with the Events and Groups pills, filters and a topic strip; every filter is in the address, so a reload or a shared link shows the same list. The search text and the filters are kept together.
- **Group** (`/group/<id>`, `/group/<id>/events`, `/members`, `/discussions`): the cover picture beside the name, place, member count and organizers; tabs; Join, Leave, Write a post and Create an event as buttons; About with upcoming and past events as cards and the latest discussions, Organizers and member faces on the right. Events shows upcoming events, with cancelled ones under their own heading, or past events (`?type=past`), six at first then Show more; Members has the search and, for co-organizers, the export; Discussions shows posts as threads, ten at first then Show more; every reply is under its post, and a reply to a reply names whom it answers.
- **Your events** (`/your-events`, `/waitlist`, `/past`, `/cancelled`): the events the user answered in every group; the Waitlist and Cancelled tabs appear when there is one.
- **Event** (`/event/<id>`): title, hosts, group, details, attendees, sign-up sheets and posts on the left; the event picture, the time and place card and Your RSVP on the right; more events as cards; an attend bar at the bottom with the primary button (Attend, Claim your place, Reconfirm or Edit attendance) that opens the RSVP form with its steppers, preview and confirm.
- **Change, composer, sheet, profile, help**: each on its own address, with the same preview, confirm and receipt steps.

Members have photo avatars (pets, plants, places and things, never a person), picked by the member's ID, so a member has the same picture on every page and no two members of a fixture share one. The time and place card shows a map with a pin when the event is at a real place. Record IDs (`e-0121`, `m-027`, `pv-0001`, a notice ID) are never printed: they are in the address and in `data-` attributes, where the browser checks read them.

The pages hold no business state: every value shown is a Stoopside tool result (the Help page's text is the exception), and a reload reads again. Times are in the group's IANA time zone with the name in force on that date; previews are sentences with Confirm and Cancel; a receipt stays on the page after a confirm and after a reload of that page; errors stay next to their form, in a sentence for that mistake; Enter in a form does what its main button does; delete and leave ask first; controls the profile or the user's role cannot use are hidden (the tools still enforce every rule).

`tests/web-checks.cjs` drives every page in Chromium, on Maple St and on Hillcrest, and compares what it sees with the tool results over MCP; `--evidence` writes the screenshots indexed in `evidence/README.md`. `tests/click-through.cjs` visits every route, follows every link and presses every control, and checks reload, back, forward and direct visits.
