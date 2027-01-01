# Runs

Commit `96796a361bbc51c4b1bef850efdcb11bbf3be71c`, package sha256 `142c00bb90358a85be609a9b9e9fae8253931a96403eeff1d9bf23180a9ba961` (from `app:verify`), on 2027-01-01. Everything below passed. Version 2's logs are in the history at `73005727`.

## Without a browser

The steps of [`official.sh`](official.sh), each Node version in a clean clone of its own, in `node:22-bookworm` (v22.24.0) and `node:18-bookworm` (v18.20.8), without a network. Base revision: `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`.

| File (also in `node18/`) | What | Command | Node 22 | Node 18 |
| :--- | :--- | :--- | :--- | :--- |
| [business.log](node22/business.log) | Every workflow and refusal, without the runtime | `npm test --prefix apps/visitwise` | 175 of 175, 20s | 175 of 175, 23s |
| [mcp.log](node22/mcp.log) | Real Core over MCP, events, retries, Mail | `npm run test:mcp` | 16 of 16, 15s | 16 of 16, 16s |
| [long.log](node22/long.log) | The checks over all accounts and the whole catalog | `npm run test:long` | 13 of 13, 33s | 13 of 13, 39s |
| [app-verify.json](node22/app-verify.json) | The runtime's verifier, with Mail | `npm run app:verify -- --app apps/visitwise --with examples/apps/mail` | 88 of 88 checks, 23s | 88 of 88 checks, 26s |
| [root.log](node22/root.log) | The repository's own tests | `npm test` | 22 of 22 stages, 50s | 22 of 22 stages, 60s |
| [example.log](node22/example.log) | The example scenario | `npm run example` | passed | passed |
| [other-steps.log](node22/other-steps.log) | Tools and schemas up to date; contracts; which Apps CI would check; the submission validator of this commit; the same of the base revision | `check:tools; contracts:check; select-apps.cjs; verify-submissions.cjs (twice)` | passed | passed |

The short names are scripts of `apps/visitwise/package.json`, `app:verify` and `contracts:check` of the repository. `app-verify.json` lists under `remaining` what a program cannot check.

```sh
apps/visitwise/evidence/runs/official.sh <clone> visitwise 96796a36 43bb3f3a <out>
```

## Browser

The suite in three lanes at once, as [`browser.sh`](browser.sh) runs it, in `mcr.microsoft.com/playwright:v1.56.1-noble` (Node v22.20.0, Playwright 1.56.1, Chromium 141.0.7390.37, headless), from 2027-01-01 11:31:58 UTC. 89 different tests, 97 passes with the ones that run in every lane, none failed, 13 min 00 s.

| Lane | Test files | Tests | Time |
| :--- | :--- | ---: | ---: |
| [a](browser/lane-a.log) | site, walk, walk2, walk3, whole (without its long tests) | 44 of 44 | 11 min 09 s |
| [b](browser/lane-b.log) | search, booking, visits, account, signed-in, whole (without its long tests) | 45 of 45 | 6 min 05 s |
| [c](browser/lane-c.log) | whole, with the sweep | 8 of 8 | 13 min 00 s |

The sweep clicks, types into or changes the controls of every kind of page, 1,183 actions, and wants an answer each time (of a long family of like controls it takes the first, the middle and the last): [its report](../sequences/control-sweep/report.md). The pictures and steps of the other tests are in [`../sequences/`](../sequences/README.md).

```sh
npm install --prefix <deps> playwright@1.56.1
apps/visitwise/evidence/runs/browser.sh <clean clone> <deps> <out>
```

| Test | Lane, time |
| :--- | :--- |
| the access link opens the home page and leaves no token in the address bar | a 4 s |
| header and footer: the same entries on every kind of page, each opens a page or says plainly that it is not here | a 51 s |
| directories: each lists what the App has for the city, by letter, page and name, and its rows open | a 17 s |
| New York: the places are grouped by borough, with the borough’s own count | a 1 s |
| pagers: the page numbers mark each gap with “…”, which is not a control, on the first, a middle and the last page | a 3 s |
| navigation: a direct visit, a reload and back/forward return the same page for every route; deep links; a released hold | a 1 min 25 s |
| links: every link on every page stays on the site and names a page and a record that exist | a 1 min 05 s |
| unknown addresses: each kind of missing record has its own page, with a way on and no Try again | a 9 s |
| refusals: an unknown plan and a range over 14 days in the address are explained, with a way on; nothing is written | a 4 s |
| phone width (390 × 844): every page fits the window, no text is cut off, and the menu button opens the site’s pages | a 38 s |
| home page: two rows of real clinicians, the city and visit-reason lists open in place, and every city link finds someone | a 7 s |
| the demonstration is stated on About and in the Terms, which every footer links to, and on no other page | a 28 s |
| help: the search box filters the answers, topics open, and the listings page says what comes from public records | a 3 s |
| search words: what people say leads to who they mean, Enter takes the marked suggestion, and unknown words say so | a 20 s |
| search places: a town means ten miles around it, a neighborhood is known, and a name two cities have is explained | a 11 s |
| empty lists: each says the true reason, as the App gives it, and offers what helps | a 6 s |
| filters: a weekday hides times without calling the day empty, every choice of the date menu is in reach, languages say when there are none | a 4 s |
| home, specialties and plans: only rated clinicians are highly rated, and what a city does not have is not offered | a 10 s |
| maps: no view of a city shows blank ground, near or far | a 17 s |
| a profile: reworded reviews are not quoted, the note stands first, and what is ours is said to be | a 4 s |
| no page or message sends anyone to an office’s phone about a visit, or speaks for the office | a 9 s |
| booking for a child: the right reasons first, one kind of visit, and no plan that would be refused | a 5 s |
| two visits at the same time: asked once more, then booked | a 10 s |
| logged out: a picked time is still there after logging in, and sign-up shows a form and nobody’s address | a 8 s |
| family and forms: a baby is nobody’s spouse, and a remark goes once the field is filled | a 2 s |
| a checkup for an adult: primary care first, no pediatrician, and the reasons of the kind of doctor meant | a 10 s |
| phrases: the word that is known counts, a child or teen word says who it is for, and both survive a filter | a 11 s |
| a forgotten password, logged out: the message is in the mailbox, and whoever has its link goes on | a 6 s |
| sign-up: 18 or older, and each mistake names its field, says what to do, and goes once it is right | a 4 s |
| one card for the family: ticked once, and everyone has it | a 2 s |
| a town outside our area: who is within ten miles, or that we do not cover it and where the nearest place is | a 5 s |
| what was left: whose times these are, a plan nobody takes, the expanded map, plan names on a phone | a 9 s |
| a refused form on a phone scrolls to its error and sets the focus there, every form | a 8 s |
| a booking on a phone that the App refuses: the reason in view and with the focus | a 4 s |
| sign-up on a phone: the error in view, and the one about the ZIP code goes with that ZIP code | a 4 s |
| a name of several places: the nearest to home, said on the page, and the others one click away | a 27 s |
| the number beside a filter option is how many the page lists once it is chosen | a 1 min 41 s |
| from a booking to the family page and back: the held time is named there, and the person added is the patient | a 8 s |
| a map with nobody on it names the town that was looked at, or the towns around it | a 24 s |
| a practice shows the stars its clinicians have, and says that there are none only where there are none | a 4 s |
| accounts by situation: a visit with an unanswered question and a visit whose plan is no longer accepted say so, and each can be settled | a 10 s, b 11 s, c 11 s |
| a new person: signs up, adds the insurance card and the family, and books a first visit for the child | a 11 s, b 11 s, c 11 s |
| no console errors on any page the tests opened, except the expected ones | a 1 s, b 1 s, c 1 s |
| no page or dialog the tests opened showed the text “null”, “undefined” or “NaN” | a 1 s, b 1 s, c 1 s |
| search: home, specialty, place and plan, one result for list and map, a language and a Saturday, sort, page 2 | b 15 s |
| filters: each chip offers only values that find someone, with their count, and picking one gives that many | b 9 s |
| places: away from home a name several cities share is the nearest one, with the others named, a borough is found, and nonsense is explained | b 10 s |
| profile and availability: the profile sheet over the results, offices, plans, reviews, open times by office and by week | b 13 s |
| map controls: the keys move and zoom it, Re-center brings it back, and what it cannot do says so | b 4 s |
| other cities: New York, Chicago and Phoenix each show their own clinicians, map and time zone, from the results to a booked visit | b 25 s |
| a care site is a place: a building mark, no “Dr.”, no gender and no outline of a person | b 2 s |
| a clinician from public records alone: no photo, rating or languages; the page says so in words and claims nothing else | b 4 s |
| new patients: a clinician who stops taking them says so on the row and the profile | b 2 s |
| photos: each clinician shows the photo the listing published, with the recorded bytes; other paths under /photos are refused | b 2 s |
| book for a dependent: hold, booking page, Mia with her plan and intake, confirm, appointments, notice and Mail | b 12 s |
| slot taken: hold, Infra closes the slot, Book is stale, Reload shows the slot was taken and the three alternatives, pick one, booked | b 9 s |
| hold expired: hold, Infra advances the clock 11 minutes, Book is stale, Reload shows the hold ended, hold again and book | b 9 s |
| out of network: the patient’s plan is not taken on the visit date, out_of_network, switch to self-pay, booked | b 9 s |
| stale form: two tabs on one booking and on one profile; the second write is refused, reload recovers, nothing written twice | b 13 s |
| duplicate submit: a double click sends one booking; a lost reply is resent with the same request_id and Core answers duplicate | b 10 s |
| error codes: each booking error has its own message; the App’s real replies by clicks, or through the bridge where the GUI guards against it | b 14 s |
| reschedule: pick a new day and time, the time is held, move the visit; the old visit points to the new one and no fee is noted | b 11 s |
| cancel free: the page says until when it is free, takes a reason and a note, and the visit is canceled with no fee | b 8 s |
| cancel with a fee: inside the late window the page names the fee before canceling, and the fee is on the Fees page | b 8 s |
| change a visit: the note, the answers and how it is paid, each read back from the App | b 9 s |
| review: rate a finished visit, see it under Reviews and on the profile as “Your review” outside the published rating, then edit it | b 6 s |
| calendar: Add to calendar downloads a file with the visit’s own time and no visit reason | b 2 s |
| the office changes a visit: a visit it moves shows the new time and is free to cancel; one it cancels says so | b 8 s |
| visit history in words: every history row is a sentence from the App, with no action code and no id | b 6 s |
| not available here: a message to the office, a form, a photo of the card, the video room and the app’s code each say so where they belong | b 8 s |
| independent update: Infra opens and closes slots and an Agent saves a provider while the page is open; the page shows them on its next read | b 7 s |
| log out and in: the header, the home page and the account pages follow the session; a typed password is never sent | b 16 s |
| password: ask for a link, it comes as a message, choose a new password; the App learns only that it changed | b 5 s |
| saved clinicians: save from a profile, see it in the care team and on the home page, remove it | b 7 s |
| care team: everyone the family has seen or is about to see, with the last and next visit, by person | b 2 s |
| insurance: add a plan, edit the card, switch plans with the warning about upcoming visits, end it, remove it | b 14 s |
| family: add a child with a responsible adult, edit, remove; someone with an upcoming visit stays, and the page says why | b 4 s |
| profile and settings: contact details, the place searches start from, and each email choice, read back from the App | b 9 s |
| messages: unread first in the header, by topic, mark one and mark all as read | b 6 s |
| account menu: My Visitwise, Well Guide, Appointment history and Settings first, then the other pages, then Sign out | b 10 s |
| Well Guide: for each of the family the last visit of each kind as the App has it, a search that finds somebody, and no advice | b 9 s |
| a saved doctor stands under Recently saved, above the Well Guide, and not in the care team until there is a visit | b 8 s |
| Settings in the reference’s order; Permissions says that it is not here; the others open what they name | b 9 s |
| Share: Copy link copies this profile’s address, the other four say that they are not here | b 6 s |
| results on a phone: Map shows the map of the same search, List goes back; a wide window has neither button | b 5 s |
| control sweep: every control on every page responds, with no console error | c 10 min 40 s |
| accessibility: one h1 per page, labelled controls, focus visible, and a booking made with the keyboard only | c 50 s |
| the browser gets no management access: env.* through /api/call is refused (403) and changes nothing | c 2 s |
| every seed: each file in seeds/ the App can load, and an account of each city, opens on its own Host with its own people, home city, visits and messages | c 1 min 06 s |

## Data

[`data-checks.log`](data-checks.log), on Node 22 without a network: every account loaded through Core and read back (`check:coverage`), every account file (`check:seeds`, `check:accounts`), the catalog (`check:catalog`), the schemas (`check:tools`), and the tests of the catalog build and of the page parser. The last two also rebuild the catalog and read the saved pages when the raw files are there (`VISITWISE_RAW`), as here; they are not in the repository. Without them three tests are skipped.

[`leak-check.txt`](leak-check.txt) is the report of `npm run check:leaks -- --raw <raw>`, made last, over the finished evidence. The data report's check is `npm run check:data`; its output is [`../data/real-data-report.md`](../data/real-data-report.md).

The six Mail cases: [`../dependencies/mail-booking.md`](../dependencies/mail-booking.md). Layout and wording: [`../layout/README.md`](../layout/README.md).
