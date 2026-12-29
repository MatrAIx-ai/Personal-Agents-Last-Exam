# Layout comparison with Meetup

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each
Stoopside page beside the live Meetup page it models, scored from 0 to 1 on the structures the browser laid out (top
bar, side rail, columns, content column, card grid, list rows, picture share). Pass mark: average 0.50 with every
expected pair scored.

**Result: average 0.81 over 6 pairs, pass.** Before this round's redesign the same pairs averaged 0.23 (fail). The
measurement of 2026-12-03 gave 0.86; the re-measurement of 2026-12-06 below, after the photos changed, measures the
same Stoopside structures (only picture shares moved, by under one point) but Meetup's event page now shows one
"You may also like" card instead of three, so it has no card grid and the event pair fell from 0.76 to 0.48.

**2026-12-22, published names.** The six Stoopside pages were measured again at `2cf2c73`, after the public place
names were put back, against the same reference facts: every fact and score is the same (average 0.81). The report's
Stoopside pictures are the new ones; the Meetup pictures are those of 2026-12-06.

**2026-12-25, maps and photo avatars.** The six Stoopside pages were measured again at `bba03f6`, against the same
reference facts of 2026-12-06. The average is still 0.81. The event pair went from 0.48 to 0.47: the map and the
avatars raise its picture share from 14% to 18%, and Meetup's page measures 8%. The group pair went from 0.99 to
0.98. The table, the report and its Stoopside pictures are from this measurement.

**2026-12-26, page fixes.** The six Stoopside pages were measured again after the fixes of the fourth review, against the
same reference facts: every fact and score is the same (average 0.81), so the report is unchanged.

**2026-12-28.** Measured once more at the same 1280 x 900 window after the receipt was made to stay at the top of the window:
no fact differs.

| Pair | Stoopside page | Meetup page | Before | After |
| --- | --- | --- | --- | --- |
| home | `/` | https://www.meetup.com/ | 0.38 | 0.66 |
| find-events | `/find?source=EVENTS` | https://www.meetup.com/find/?source=EVENTS&location=us--ny--New%20York | 0.13 | 0.95 |
| find-groups | `/find?source=GROUPS` | https://www.meetup.com/find/?source=GROUPS&location=us--ny--New%20York | 0.14 | 0.85 |
| group | `/group/g-choir` | https://www.meetup.com/nycnonprofit/ | 0.13 | 0.98 |
| group-events | `/group/g-choir/events` | https://www.meetup.com/nycnonprofit/events/ | 0.13 | 0.93 |
| event | `/event/e-0301` | https://www.meetup.com/nycnonprofit/events/317300607/ | 0.48 | 0.47 |

The report page, [`report/index.html`](report/index.html), shows each pair side by side with its structure table (it
opens from a checkout; GitHub shows the HTML as source). [`layout-compare.txt`](layout-compare.txt) is the same in
text. [`reference.json`](reference.json) and [`candidate.json`](candidate.json) are the measured facts (the `shot`
paths in them name the raw pictures, kept outside the repository; the report holds its own copies).

## Pairs

One pair per web workflow that has a public Meetup page, plus the entry page:

| Workflow | Pair |
| --- | --- |
| Entry (home, what waits for the user, events near them) | `home` |
| 1. Groups: discovery and the group page | `find-groups`, `group` |
| 2. Events: finding events, a group's events, the event page | `find-events`, `group-events`, `event` |
| 1. Member directory (`/group/<id>/members`) | N/A: `https://www.meetup.com/nycnonprofit/members/` (and `/microsoft-reactor-redmond/members/`) shows "Login to Meetup" without an account that is a member of the group |
| 3. Discussions (`/group/<id>/discussions`) | N/A: `https://www.meetup.com/microsoft-reactor-redmond/discussions/` (and `/nycnonprofit/discussions/`) shows "Login to Meetup" without an account |
| 2. RSVP form, Edit attendance, Not going | N/A: Meetup's RSVP dialog needs a signed-in account |
| 2. Your events (`/your-events`) | N/A: `https://www.meetup.com/your-events/` needs a signed-in account |
| 2. Event create, edit, cancel (`/change/...`) | N/A: organizer tools need a signed-in organizer account (a paid Meetup subscription) |
| 2. Waitlist offer and claim | N/A: needs a signed-in account and a place on a real group's waitlist |
| 3. Post composer, 4. sign-up sheets, 5. view-as | N/A: no Meetup page (Stoopside's own rules in the approved proposal), and Meetup's message and post screens need an account |
| Profile (`/profile`) | N/A: Meetup's profile editor needs a signed-in account |

The sign-in pages are left out of both facts files, as the skill asks. Their Stoopside pages exist and are covered by
`tests/web-checks.cjs` and `tests/click-through.cjs`. The eight signed-in Meetup screenshots in `../reference/`
(2026-11-28, 800 px, first screen) cannot be scored, because the measurement needs the live page; they stay in the
evidence index as image pairs for a manual look. No help article stands in for a business page here.

## Differences kept, and why

- **Home.** Meetup's signed-out home has a large illustration, category tiles and an "online events" list (the 48 px
  rows of two cells that the reference has and Stoopside does not). Stoopside's home is the signed-in user's: a
  welcome with their four group pictures, what waits for their answer, events near them as cards four across, their
  groups. Picture share 31% against 50%.
- **Find groups.** Same search band, topic strip and one centred list of group rows with a cover picture; the
  covers are smaller than Meetup's, so the picture share is 12% against 29%.
- **Event.** Same two columns (620 px main column, picture and time card on the right), attendees, and three event
  cards under them ("More events near Hillcrest", Meetup's "You may also like"). On 2026-12-06 Meetup's signed-out
  event page showed a single "You may also like" card, so the measurement finds no card grid there and scores the
  pair 0.48; on 2026-12-03 it showed three cards and the pair scored 0.76 with the same Stoopside page. Meetup has a
  short list of link rows (see more events, report event) that Stoopside has not. The report also notes that this
  event page is close to Meetup's group page (0.94): both put a wide main column beside a narrow one; the pair is
  the event page on both sides.
- **Place.** A Stoopside group has no location field, so the place line is the first word of the group's name with
  its time zone ("Hillcrest · Pacific Time").
- **Pictures.** Photos from Wikimedia Commons (CC0, public domain, CC BY or CC BY-SA) matched to the group and the
  event title (see `../../gui/img/PROVENANCE.md`), not organizer uploads; member avatars are photos of pets,
  plants and things, not of people.

## How it was measured

| Item | Value |
| --- | --- |
| App commit | `bba03f6` (branch `proposal/env-stoopside`, candidate measured 2026-12-25); the measured pages are the ones in that commit. `2cf2c73` (2026-12-22) and `812f6a2` (2026-12-06) gave the same facts as each other. The measurements at `e95e33f` and `9ad3ca5` (2026-12-03) gave the same Stoopside facts apart from picture shares |
| Host | public runtime 1.6.0, business Web Host `runtime/web/server.cjs` (last change `0456db5`), started by `apps/stoopside/scripts/web-fixture.cjs hillcrest` |
| Browser | Google Chrome 158.0.8127.108 (`--browser chrome`), driven by Playwright 1.56.0 (Python), headless |
| Viewport and settle | 1280 x 900 CSS px, settle 4000 ms after load, on both sides |
| Synthetic run and account | run `web-hillcrest`, fixture `fixtures/hillcrest.json` (the manifest seed) at its clock 2026-11-18 09:00 PST, registry `web.hillcrest.registry.json`, account `st-jonah` (Jonah F., synthetic); no writes before measuring |
| Reference capture | live pages, measured on 2026-12-06 (05:13 UTC) from this machine, no sign-in, no cookies set (Meetup's cookie notice is open on its pages, as for any first visit) |
| Raw material | reference and App pictures, the before-redesign facts and report, and the downloaded original photos are kept outside the repository in `~/dev/PersonalAgentEval/gui-raw/stoopside/` |

| Pair | Stoopside URL (origin `http://127.0.0.1:52807`) | Reference URL |
| --- | --- | --- |
| home | `/` | https://www.meetup.com/ |
| find-events | `/find?source=EVENTS` | https://www.meetup.com/find/?source=EVENTS&location=us--ny--New%20York |
| find-groups | `/find?source=GROUPS` | https://www.meetup.com/find/?source=GROUPS&location=us--ny--New%20York |
| group | `/group/g-choir` | https://www.meetup.com/nycnonprofit/ |
| group-events | `/group/g-choir/events` | https://www.meetup.com/nycnonprofit/events/ |
| event | `/event/e-0301` | https://www.meetup.com/nycnonprofit/events/317300607/ (the next date of the same weekly event, upcoming on the capture date; the 2026-12-03 measurement used the then upcoming date, `317300605`) |

Commands (from the repository root; `PY` is a Python with Playwright 1.56.0, `S` the skill's `scripts/` folder):

```sh
S=skills/env/skills/gui-layout-compare/scripts
node apps/stoopside/scripts/web-fixture.cjs hillcrest
#   prints the access link, http://127.0.0.1:<port>/#access=<token>
O=http://127.0.0.1:<port>

# step 2: measure both sides
$PY $S/layout_facts.py reference.json --width 1280 --height 900 --settle-ms 4000 --shots shots \
  home=https://www.meetup.com/ \
  find-events='https://www.meetup.com/find/?source=EVENTS&location=us--ny--New%20York' \
  find-groups='https://www.meetup.com/find/?source=GROUPS&location=us--ny--New%20York' \
  group=https://www.meetup.com/nycnonprofit/ group-events=https://www.meetup.com/nycnonprofit/events/ \
  event=https://www.meetup.com/nycnonprofit/events/317300607/
$PY $S/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 4000 --shots shots-app \
  --first "$O/#access=<token>" \
  home=$O/ find-events="$O/find?source=EVENTS" find-groups="$O/find?source=GROUPS" \
  group=$O/group/g-choir group-events=$O/group/g-choir/events event=$O/event/e-0301

# step 3: score and write the report page
$PY $S/layout_compare.py reference.json candidate.json --title "Stoopside and Meetup" --report report > layout-compare.txt
```

The before scores were measured the same way on 2026-12-03, on the same Hillcrest run, against the pages at
`0fdf172` (the merge of `main` before the redesign), with the old fragment routes: `/#/groups` for home and for
Find groups, `/#/your-events` for Find events (that version had no event search), `/#/group/g-choir`,
`/#/group/g-choir/events` and `/#/event/e-0301`.

Personal data: the facts files and the report hold layout numbers, page titles and screenshots of public Meetup
pages (as any visitor sees them) and of synthetic Stoopside data only; nothing signed in.
