# Real-news snapshot: sources, licences and credits

Collected 2026-12-03T20:57:12Z by `dev/refresh-real-news.cjs`. Loaded only by `node examples/web.cjs --data real-news`. Dayline's code is under the MIT licence; **the records below keep their own licences, and the MIT licence does not apply to them.**

## Wikipedia Current events

- Source: https://en.wikipedia.org/wiki/Portal:Current_events
- Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)
- Credit: Summaries by Wikipedia contributors, under CC BY-SA 4.0; each item links its day page and the reports it cites.

## NASA

- Source: https://www.nasa.gov/news/ (feed: https://www.nasa.gov/news-release/feed/)
- Licence: Public domain (17 U.S.C. §105)
- Credit: Works of NASA, a U.S. government agency (public domain), credited to NASA.

## U.S. Geological Survey

- Source: https://www.usgs.gov/news (feed: https://www.usgs.gov/news/all/feed)
- Licence: Public domain (17 U.S.C. §105)
- Credit: Works of U.S. Geological Survey, a U.S. government agency (public domain), credited to U.S. Geological Survey.

## Federal Reserve Board

- Source: https://www.federalreserve.gov/newsevents/pressreleases.htm (feed: https://www.federalreserve.gov/feeds/press_all.xml)
- Licence: Public domain (17 U.S.C. §105)
- Credit: Works of Federal Reserve Board, a U.S. government agency (public domain), credited to Federal Reserve Board.

## Global Voices

- Source: https://globalvoices.org/ (feed: https://globalvoices.org/feed/)
- Licence: CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/)
- Credit: Reporting by Global Voices authors, credited by name, under CC BY 3.0.

## Share-alike

The records from Wikipedia's Current events portal (outlet `wikipedia-current-events` in `seed.json`) are adapted from Wikipedia and are available under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), by Wikipedia contributors. Changes: wiki markup and citation links removed; the first sentence is used as the headline. Any adaptation of these records must keep CC BY-SA 4.0. They appear only in `data/real-news/seed.json` and in evidence that shows them.

Day pages used:

- https://en.wikipedia.org/wiki/Portal:Current_events/2026_December_3 (revision 1389454702)
- https://en.wikipedia.org/wiki/Portal:Current_events/2026_December_2 (revision 1389437188)
- https://en.wikipedia.org/wiki/Portal:Current_events/2026_December_1 (revision 1389437743)

## Pictures

Every picture in `gui/public/real/` has a sidecar `.json` with its kind, credit, licence and source. Agency photos are credited to the agency; Wikimedia Commons graphics (maps, flags, charts) are shown as illustrations under the licence named on their file page; the refresh refuses a Commons file that is a JPEG or that its categories mark as a photograph, and a person reviews every file it keeps. An edition without a picture of its own gets, from `dev/collect-pictures.cjs`, a Wikimedia Commons stock photograph of an object of its section (coins for business, a globe for world news), labelled "Stock photo" and credited to its author under its own licence (CC0, public domain, CC BY or CC BY-SA); it is never a picture of the reported event. Nothing is drawn. Commons files declined in review are listed in `dev/real-news-sources.json` and never taken again. Review entries dated before the stock photographs that mention Dayline illustrations or drawings are historical: those drawings are no longer in the snapshot.

## Global Voices authors

Each Global Voices item credits the authors its page names in the post header; a guest post is credited to the author its text or its closing note names. Items republished under a partner agreement, or bylined by an outside organisation, are not taken unless the item states CC BY. `refresh-report.json` records where each name came from.

## Reviews

### 2026-12-04: links, a text, Global Voices credits and partner items, four pictures

- Every Commons picture's licence and author, and every Global Voices item's page, checked live (below)
- 5 original links cleaned of markup their feed left in them
- 1 text with an HTML entity left in it decoded
- global-voices-935129e2a3 dropped: republished under a partner agreement, as the item says; the partner's terms may apply, and the item does not state CC BY
- global-voices-e3f41bac96 dropped: its byline names an outside organisation (Faktoje Center); the partner's terms may apply, and the item does not state CC BY
- 3 Global Voices bylines now crediting the authors the item pages name (refresh-report.json, reviews, bylines)
- Sabrina I cropped.jpg replaced by a Dayline illustration: declined at the review of 2026-12-04: a photograph of the named ship SABRINA I, shown with the sinking of an unnamed bulk carrier
- Església de Sant Baldiri.JPG replaced by a Dayline illustration: declined at the review of 2026-12-04: a photograph of a church in Sant Boi, shown with a fatal apartment fire there
- Sirens-2023.pdf replaced by a Dayline illustration: declined at the review of 2026-12-04: a 2023 graphic of Kyiv's air-raid sirens, shown with a 2026 strike
- ดอนเจดีย์ 001.jpg replaced by a Dayline illustration: declined at the review of 2026-12-04: a photograph of a monument in Suphan Buri, shown with a mall shooting
- 11 Dayline illustrations redrawn: their scenes (shopFront, rally, ballotBox, controlTower), picked from the fictional dataset's words, sat beside real business, world and politics items; such items now get the scenes listed for their section (a neutral map for world items, a civic scene for politics, a central bank or a chart for business)

Licences checked on the file and item pages (2026-12-04T00:02:27Z):

- Wikimedia Commons File:Oil prices.webp (wikipedia-current-events-052165d60b): licence CC0 and author Wikideas1 as the file page states; no restrictions; kept
- Wikimedia Commons File:Flag of Bougainville.svg (wikipedia-current-events-23e8c08026): licence Public domain and author Aliasd as the file page states; no restrictions; kept
- Wikimedia Commons File:China North Korea Locator 3D.svg (wikipedia-current-events-2b8f653552): licence CC BY-SA 4.0 and author The Account 2 as the file page states; no restrictions; kept
- Wikimedia Commons File:Sabrina I cropped.jpg (wikipedia-current-events-552a541539): licence Public domain and author Nsandel at English Wikipedia as the file page states; no restrictions; replaced: declined at the review of 2026-12-04: a photograph of the named ship SABRINA I, shown with the sinking of an unnamed bulk carrier
- Wikimedia Commons File:Església de Sant Baldiri.JPG (wikipedia-current-events-72648e4a46): licence Public domain and author Santboià as the file page states; no restrictions; replaced: declined at the review of 2026-12-04: a photograph of a church in Sant Boi, shown with a fatal apartment fire there
- Wikimedia Commons File:Yemeni Civil War.svg (wikipedia-current-events-8980e9647b): licence CC BY-SA 4.0 and author Ali Zifan as the file page states; no restrictions; kept
- Wikimedia Commons File:Sirens-2023.pdf (wikipedia-current-events-97f3cb52bc): licence CC BY-SA 4.0 and author Zaiarniuchka as the file page states; no restrictions; replaced: declined at the review of 2026-12-04: a 2023 graphic of Kyiv's air-raid sirens, shown with a 2026 strike
- Wikimedia Commons File:Indonesian administrative divisions in Western New Guinea (2023).svg (wikipedia-current-events-cc47dc4efc): licence CC BY-SA 4.0 and author Envapid, map data taken from map by Twotwofourtysix, colour scheme by Wantok as the file page states; no restrictions; kept
- Wikimedia Commons File:ดอนเจดีย์ 001.jpg (wikipedia-current-events-f5301e9bde): licence CC BY-SA 4.0 and author teeradondon as the file page states; no restrictions; replaced: declined at the review of 2026-12-04: a photograph of a monument in Suphan Buri, shown with a mall shooting
- Global Voices https://globalvoices.org/2026/11/30/venezuelas-transition-journey-a-narrative-on-the-crucial-role-of-the-judiciary/ (global-voices-139eabd25d): kept: written by Civic Media Observatory and Samanta Azpurua (from the page's post header ("Written by")); no republication note; the site states "This site is licensed as Creative Commons Attribution 3.0"
- Global Voices https://globalvoices.org/2026/12/01/cop-31-was-a-flop-so-where-do-small-island-developing-states-go-from-here/ (global-voices-2968606a68): kept: written by Emma Lewis (from the page's post header ("Written by")); no republication note; the site states "This site is licensed as Creative Commons Attribution 3.0"
- Global Voices https://globalvoices.org/2026/12/01/a-year-after-losing-hospital-coverage-syrian-refugees-in-lebanon-still-struggle-for-care/ (global-voices-578aed9a7c): kept: written by Iman Al Joudiya (from the author note at the end of the post); no republication note; the site states "This site is licensed as Creative Commons Attribution 3.0"
- Global Voices https://globalvoices.org/2026/12/02/is-latin-america-ready-to-grow-old/ (global-voices-935129e2a3): dropped: republished under a partner agreement, as the item says; the partner's terms may apply, and the item does not state CC BY
- Global Voices https://globalvoices.org/2026/12/02/a-veteran-labour-rights-activist-discusses-hong-kongs-high-construction-industry-fatality-rate/ (global-voices-a84556c8a7): kept: written by Oiwan Lam (from the page's post header ("Written by")); no republication note; the site states "This site is licensed as Creative Commons Attribution 3.0"
- Global Voices https://globalvoices.org/2026/12/03/albanias-recent-protests-sparked-misleading-claims-cross-borders-and-screens/ (global-voices-e3f41bac96): dropped: its byline names an outside organisation (Faktoje Center); the partner's terms may apply, and the item does not state CC BY
- Global Voices https://globalvoices.org/2026/12/02/ugandan-fishing-communities-wait-for-accountability-over-a-conservation-project-that-led-to-violence-and-killings/ (global-voices-ed4dd2184f): kept: written by Lorena Cotza (from the post's text ("This post by …")); no republication note; the site states "This site is licensed as Creative Commons Attribution 3.0"
- Global Voices https://globalvoices.org/2026/12/03/from-techno-dance-parties-to-podcasting-multitalented-cuan-de-burcas-efforts-to-revitalize-the-irish-language/ (global-voices-f08b76658f): kept: written by Eduardo Avila (from the page's post header ("Written by")); no republication note; the site states "This site is licensed as Creative Commons Attribution 3.0"

### 2026-12-05: one chart replaced

- Oil prices.webp replaced by a Wikimedia Commons stock photograph (a fuel nozzle filling a car): declined at the review of 2026-12-05: a chart of world crude oil prices, shown with Germany's cap on petrol and diesel prices
