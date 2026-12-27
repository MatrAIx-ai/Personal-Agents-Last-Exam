# Tarnloop evidence index

What a reviewer needs to compare the page with its references and to follow each workflow step by step. Nothing in this folder is loaded by the App.

- **Implemented screenshots:** `screens/*.png`, written by `node apps/tarnloop/tests/web.browser.cjs --evidence` during the same run that makes the browser checks. `screens/index.json` lists each file with the App revision (the state's revision counter) it was taken at.
- **Build:** the implementation commit named in the PR's `/submit-implementation` comment (runtime 1.6.0).
- **Data:** [`data/real-data-report.html`](data/real-data-report.html) is the real-data report in the format of `pale-env:env-real-data`, with the record kinds, the manifest, one label per record and three drawn examples beside it in `data/`.
- **Browser and viewport:** Chromium 158, 1280 × 900 (390 × 800 for the narrow one). Seven screenshots show the whole page; the others show the first screen. 86 browser checks pass in that run.
- **Account:** `tarnloop-kalinda`, the synthetic account of `fixtures/minimal.json`, starting at the fixture clock. Every person, place and number in the screenshots is invented, except the names, goals and dates of the eleven December 2026 challenges, which are those of the original's public list (see `COVERAGE.md`, "By source", and [`data/`](data/record-kinds.md)).
- **Readback:** after every write the test reads the stored record through a separate Infra MCP connection (`env.snapshot`); the check named in each step below is that readback.

## Reference pages

The workflows follow the shape of these public help pages. Tarnloop reuses no text, artwork, name or code from them, and its rules are its own.

| Flow | Reference page | What it describes | Tarnloop view |
| :--- | :--- | :--- | :--- |
| Activity visibility | https://support.strava.com/hc/en-us/articles/216919377-Activity-Privacy-Controls | Three audiences for an activity and where the setting is changed | Activity, "Change who sees it"; Privacy Controls, "Activities" |
| Hiding the start and end of a route | https://support.strava.com/en-us/articles/15402012-how-do-i-edit-my-map-visibility-on-strava | Hiding the start and end near a saved address, for one activity or for all | Privacy Controls, "Map Visibility"; the "What others see" panel |
| Follower approval | https://support.strava.com/en-us/articles/15401776-strava-s-privacy-controls-faq | Approving each follow request or accepting everyone | My Profile, Following, "Answer request"; Privacy Controls, "Profile Page" |
| Adding a friend to an activity | https://support.strava.com/en-us/articles/15401797-how-do-i-invite-a-friend-to-my-activity | Inviting someone to an activity, who then has it on their own profile | Activity, "Companions"; My Profile, Following, "Tags" |
| Challenge progress and leaderboard | https://support.strava.com/en-us/articles/15401916-strava-challenges | What counts toward a challenge and its leaderboard, and the upload deadline after it ends | Challenges |

Those pages are help articles and are used for the rules only. The pictures of the original's own pages are listed under "Reference pictures of the original" below.

What is the same and what differs:

- The same information sits in the same places: the audience of an activity is on the activity, defaults and hidden places are in the settings, requests are answered from a people list, and a challenge shows progress against a goal.
- Tarnloop adds one panel the reference does not have, "What others see", because it is what an agent and a grader need: the audience, each withheld field with its reason, and each copy that cannot be recalled.
- The route map is a drawing of an invented coastline, the same for every activity on that route, and is shown only to the owner. "Hide the start and end" is shown as two place names withheld in "What others see".

## Reference pictures of the original

Two sets. `reference/*.jpg` are the first screens, 1280 × 900, as measured. `reference/*-full.jpg` are the whole pages of the four signed-in pages, top to footer. The first screens are shown beside Tarnloop's pictures in [`layout/report/index.html`](layout/report/index.html). The whole pages are not in that report; they are linked from the table below only.

| Workflow | First screen (measured) | Whole page | Source | State and masks | Captured |
| :--- | :--- | :--- | :--- | :--- | :--- |
| W1 log | `reference/log.jpg` | `reference/log-full.jpg` (1,420 px) | https://www.strava.com/athlete/training | Signed in to a test account with three made-up activities set to "Only you". Account name replaced by "Test Athlete", photo by a grey disc. | first screen 3 December 2026, whole page 9 December 2026; the contributor (`smsnobin77`), Chrome |
| W1, W2 activity | `reference/activity.jpg` | `reference/activity-full.jpg` (1,144 px) | https://www.strava.com/activities/<id> | The same account; one of the three made-up activities. Same masks. | the same |
| W3 people | `reference/people.jpg` | `reference/people-full.jpg` (2,166 px) | https://www.strava.com/athletes/<id>/follows | The same account; it follows nobody. Same masks; suggested athletes and the location line removed. | the same |
| W2 privacy | `reference/privacy.jpg` | `reference/privacy-full.jpg` (3,678 px) | https://www.strava.com/settings/privacy | The same account. Same masks. | the same |
| W4 challenges | `reference/challenges.jpg` (the whole page, 2,164 px) | the same file | https://www.strava.com/challenges | Signed out, cookie notice answered with `--click challenges=OK`. Public page, nothing masked. | 9 December 2026, `layout_facts.py --shots`, Chromium 153 |
| W1 notifications | none | none | — | The original has no notifications page on the web; it lists them under the bell. Not captured. | — |

How the whole-page pictures were made: for each page a copy of the rendered page (its elements and style rules, without scripts) was laid out 1280 px wide in the same tab, masked, and photographed from the top in steps of one screen; `reference/parts/` holds those steps and the `-full` file is the steps joined. They are 1,070 px wide, 0.836 of the 1280 px layout, because that is the size the browser's capture gives; the heights in the table are in layout pixels. The pages were a few pixels shorter on 9 December than on 3 December (the log 1,420 against 1,603, for example), because the site's footer and promotion blocks changed; the measured facts in `layout/reference.json` are those of 3 December.

Where the saved copies are: no file copy of the four signed-in pages is kept, in the repository or outside it. The copies existed only in the browser tab while they were measured and photographed, since they hold an account's own pages. The pictures above are the record. A reviewer with an account can repeat the capture; the route is in [`layout/README.md`](layout/README.md). The raw page of the challenge list is kept outside the repository, with its SHA-256 in `data/sources/strava-challenges/2026-12-14.json`. No real person's name, photo or activity is in any picture.

## Layout comparison

Measured with `pale-env:gui-layout-compare`. Files, commands and versions are in [`layout/README.md`](layout/README.md).

| Pair | Reference | Tarnloop screenshot | Layout | Worst facts |
| :--- | :--- | :--- | :--- | :--- |
| Log | `reference/log.jpg` | `w1-00-log.png` | 0.96 | cells per row 10 against 8 (Tarnloop's "Visible to" column and three row actions); content starts at 44 against 33 |
| Activity | `reference/activity.jpg` | `w1-01-activity.png` (measured on a typed-in activity, as the reference is) | 0.94 | content starts at 51 against 25 |
| My Profile | `reference/people.jpg` | `w3-05-followers.png` | 0.72 | Tarnloop's Following tab lists 26 followers, one per line; the reference account follows nobody, so its list is empty and the tool finds rows on one side only. Content starts at 97 against 43 for the same reason. |
| Privacy Controls | `reference/privacy.jpg` | `w2-04-privacy-zone-added.png` | 0.90 | row height 199 against 146; cells per row 4 against 2 (the tool counts the radio and its text as two) |
| Challenges | `reference/challenges.jpg` | `w4-01-challenges-before.png` | 0.85 | picture share 28% against none: the tool counts no picture on the original, although its page shows the same large picture on top and a banner on every card; card height 326 against 270 (progress and leaderboard lines) |
| Notifications | none | `w1-02-bell.png`, `w1-03-notifications.png` | N/A | The original has no notifications page on the web, only the list under the bell. |

Result: [layout 0.88 -> pass](layout/report/index.html), five pairs measured and one N/A. It was 0.89 after the second pass. Privacy Controls went from 0.98 to 0.90 when its settings became cards that open in place, as on the original: the cards are taller than the old value boxes. The score is the tool's measurement; the comparison by eye is the table below.

The page is shaped like the original: a white bar across the top with a search button, the pages, the bell, the account menu and a round plus; five columns of links at the foot of every page; the log under a tab strip and a large heading, as a table of rows that sort and end in their own actions; an activity on its own page with its numbers large and its route map; a profile with a large portrait, the name under it, the last four weeks, tabs, and Clubs, Social Stats and My Stats on the right; a settings menu beside cards that show the option chosen and open the others in place; challenges as a grid of cards with banners under one challenge in full. Every page has its own address (`#/log`, `#/activities/<id>`, `#/people/<tab>`, `#/challenges`, `#/privacy`, `#/notifications`), and reload, back, forward and a pasted address work. Portraits, route maps and banners are drawn pictures served as files from `gui/public/pics/` (`scripts/build-pictures.cjs`); none is a photo and none comes from the original.

## What still differs from the original, and why

Page by page, after the third review pass. "Matched" rows were changed in the second or third pass; every entry of the original that Tarnloop leaves out has its reason in its row.

| Page | The original | Tarnloop | Why |
| :--- | :--- | :--- | :--- |
| Every page | Bar entries: Dashboard, Training, Maps, Challenges | Training, Challenges | Training and Challenges matched. Dashboard is left out: it is the feed of other athletes' activities, and Tarnloop holds one athlete's own log and no feed. Maps is left out: Tarnloop has no map or route builder; a route is a name with a drawn picture. |
| Every page | Give a Gift, Start Trial beside the bell | none | Left out: Tarnloop has no subscription, no gifts and no payments, and a button that did nothing would break "every control works". |
| Every page | Bell without a count | The same | Matched: the count badge is gone. |
| Every page | Bell list and avatar menu close on a click elsewhere | The same, and on Escape | Matched. |
| Every page | Avatar menu: My Profile, Settings, Log Out | My Profile, Settings, Notifications, "Read again from the App" | My Profile and Settings matched. No Log Out: the session belongs to the run's access link. "Read again" is kept: Tarnloop's clock is virtual and an Infra event can change the data under an open page; the page does not poll, so the athlete needs one way to read again. |
| Every page | Search icon opens a search | Opens the log with the cursor in the keyword box | Matched: Tarnloop's only search is over the athlete's own activities. |
| Every page | Five-column footer: About, Explore, Follow, Help, More | The same five columns | Matched in shape. The original's entries lead to company pages (careers, press, social networks, discounts), which Tarnloop does not have. Each Tarnloop entry opens a page of the App or one of two short explanations (About Tarnloop; Who sees an activity), so no link leads nowhere. |
| Every page | No status line | "Signed in as … App time …" under the footer's columns | Kept. The App's time is not the wall clock, and a person or an agent reading a deadline needs to see it. |
| Log | My Activities / Recently Deleted tabs, 34-px heading | My Activities / Deleted tabs, 34-px heading | Matched. "Deleted" lists the tombstones and offers no restore: a Tarnloop delete is for good (approved rule). |
| Log | Rows end in Edit / Delete / Share; five headers sort | The same; Share opens "who sees it" | Matched. Tarnloop has no outside sharing; its counterpart is the audience of the activity. |
| Log | Filters: Keywords, Sport, Private, Activity Tags | Keywords, Sport, Month, Private (only you) | Private matched. Month is kept: the log holds two years and opens on the current month. Activity tags are not in the approved model. |
| Activity | Icon buttons above the panel, with a caption | Four icon buttons, each with its caption under it | Matched. Four icons, not two: who sees it and companions are Tarnloop's two main writes. |
| Activity | Share is a small drop-down | "Change who sees it" is one of the four icon buttons | Kept: Tarnloop has no outside sharing, so there is one thing to open, not a menu. |
| Activity | "Add a description", "Add private notes" under the title | The same | Matched. |
| Activity | The activity, its stats and the private notes | The same, then three panels: What others see, Companions, Comments | Kept. "What others see" is the approved plan's addition: the audience, each withheld field with its reason, each copy that cannot be recalled. Companions and Comments are the two W3 writes on an activity; the original reaches them from the count icons in the band, and Tarnloop lists them on the page so that a removed comment or a held copy can be read without opening a menu. |
| My Profile | Large portrait with the name under it at 34 px | The same | Matched. |
| My Profile | The last four weeks (count, weekday dots, sport bars) | The same, from the athlete's own activities | Matched. |
| My Profile | Personal Heatmaps card | none | Left out: Tarnloop stores no map data to draw one from. |
| My Profile | Tabs: Overview, Trophy Case, Following, KOMs / CRs / Top 10s, Local Legends, Posts | Overview, Trophy Case, Following | Three matched: Overview lists the latest activities, Trophy Case the challenges completed, Following the people. KOMs and Local Legends are left out because Tarnloop has no segments; Posts because it has no posts. |
| My Profile | Find Your Friends box on the Following tab | A box in the same place: how many people ask to follow, with "Answer requests" | Kept with Tarnloop's purpose. The approved model is the followers of one account: the athlete follows nobody and there is no search for athletes. |
| My Profile | "I'm Following" drop-down above the list | A drop-down of Requests, Followers, Tags, Earlier requests, Others you know | Matched in form. The requests and the tags are under the Following tab. |
| My Profile | Right column: Clubs, Social Stats, My Stats (by sport: last 4 weeks, the year, all-time) | The same three | Matched. Social Stats shows Followers, Requests and Tags waiting instead of Following and Followers, since the account follows nobody. |
| My Profile | Share Your Activities box | none | Left out: nothing in Tarnloop can be embedded elsewhere. |
| Privacy Controls | Menu of eleven account sections, the current one highlighted | Three entries, the current one highlighted: My Profile, Privacy Controls, Notifications | Each entry opens a page that exists. Left out, each for its reason: My Account (the model has no email, password or membership); My Performance (no weight or training zones); Display Preferences (units are metric and the time zone is part of the account record, which no approved tool edits); Data Permissions (no health or third-party data); Email Notifications (its counterpart is the Notifications entry); My Gear (no gear); MCP and Partner Integrations (no outside apps); My Badges (no badges). |
| Privacy Controls | One 34-px heading "Privacy Controls", then "Where You Appear" and "Additional Controls" | The same | Matched. |
| Privacy Controls | Each setting is a card that shows the chosen option with its description and opens the choices in place | The same: five cards (Activities, Profile Page, Route and Places, Time of Day, Heart Rate); choosing an option saves at once | Matched. A save uses the version read with the page; if anything changed since, nothing is saved and the status line says so. |
| Privacy Controls | Map Visibility: a row with "Add" | The same row with "Add zone", and one row per zone with "Remove zone" | Matched. Both open a form: a zone needs a name and a place, and removing one widens past activities, which the form says before it is done. |
| Challenges | Opens straight into the lead card under the bar | The same | Matched: the page title above it is gone. |
| Challenges | White card (badge, title, two icon lines, dates, Join Challenge) beside a large picture | The same, 285 px card beside a 380 px picture | Matched. |
| Challenges | Chip row: Run, Ride, Swim, Walk, Hike, Workout, Distance, Elevation Gain, Moving Time | All sports, Run, Ride, Swim, Hike, Strength, Distance, Elevation Gain, Moving Time | Matched. Tarnloop has five sports: no Walk, and Workout is its Strength. |
| Challenges | Hexagonal badge on each card, Join Challenge on every card | Hexagonal badge on each card; Join Challenge on cards that can be joined | Matched; an ended challenge has no button (approved rule). |
| Challenges | The running month only | The running and coming months, then "Ended": the newest sixteen and "Show older challenges" | Kept: tasks read past challenges, and the history covers 23 months. |
| Challenges | Sections by sport | Sections "Your challenges", "Open to join", "Ended" | Kept: the tasks turn on what the athlete has joined. |
| Notifications | List under the bell only | The same list, and a page behind "See all" | Kept: a task may need an old notification. |

## Ordered sequences

Each step: where it starts → the control → what the form or page confirms → the stored result, with the browser check that asserts it and the App revision after the step.

### W1 The log as its owner sees it

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Infra applies `examples/scenario.json` (the upload of 19 November) | open the access link | status line names the athlete, the App time and its zone | "The page opens on the log and names the signed-in athlete…" (revision 1) | `w1-00-log.png` |
| 2 | the log | open the first row, read the panel | "Visible to Followers (26 people)"; both places withheld by the Home zone | "'What others see' says the zone hides both places" (1) | `w1-01-activity.png` |
| 3 | any page | the bell, then "See all" | the latest six under the bell; the full page newest first, with readable labels | "Notifications show what the watch and other athletes did…" (20) | `w1-02-bell.png`, `w1-03-notifications.png` |
| 4 | Training log | resize to 390 px | nothing overflows | "At 390 px nothing overflows sideways" (23) | `w1-04-narrow.png` |

### W2 Activities and privacy settings

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | the uploaded run | Edit details → title and private note → Save | the form offers no measured field for a device activity | "Edit details stores the title and the private note" (2) | — |
| 2 | the same run | Change who sees it → Everyone, hide time of day | the form says what narrowing does to invitations | — | `w2-01-visibility-form.png` |
| 3 | the form | Save | panel: Everyone, date only, counts on `chl-nov-100k`, places still withheld | "Change who sees it stores visibility and hide, and the log row holds the view before and after" (3) | `w2-02-activity-public.png` |
| 4 | any page | the plus in the bar → a 1.5 km swim on 18 November at 06:30 | the new activity opens on its own page, `#/activities/act-a1` ("After Add activity the new activity opens on its own page") | "Add activity stores a manual activity with the offset of the account's zone" (`act-a1`, 4) | — |
| 5, refused | that page | the plus → 06:40 the same morning → Save | the form stays open with `overlapping_activity` | "A refused write stays visible in the form and changes nothing" (4) | `w2-03-refused-overlap.png` |
| 6 | Privacy Controls, Map Visibility | Add zone → Office, Quay Street → Save | status: "0 activities now reach more people, 41 fewer" | "Add zone stores the zone and the log row counts 41 activities narrowed" (5) | `w2-04-privacy-zone-added.png` |
| 7 | Privacy Controls | the chevron of the Activities card → Only You | the card opens its three options in place; the status line says "Saved." | "The card opens its other options in place"; "Change defaults is stored and leaves existing activities alone" (6) | — |
| 8, stale | the run of 14 November, form open | Infra applies an event, then Save | the form stays open with `stale_version` | "A form opened before another change reports the conflict and saves nothing" (21) | `w2-05-stale-form.png` |
| 9 | the run of 5 November | Delete | the form lists what is removed and `chl-nov-100k: progress 72600 → 62600, leaderboard 48200 → 38200` | "Delete leaves a tombstone and the activity is gone from the log" (22) | `w2-06-delete-preview.png` |

### W3 Followers, comments, companions and tags

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Infra applies a follow request, a comment and a tag | avatar menu → My Profile (the Following tab) | T. Marsh under Requests; the tag listed under Tags | "An event applied by Infra appears after a refresh" (9) | — |
| 2 | My Profile, Following, Requests | Answer request on T. Marsh | "You share no club. No earlier request." | "The answer form says what the request is judged on" | `w3-01-follow-request-form.png` |
| 3 | the form | Send answer (Decline) | — | "Answer request stores the decline" (10) | — |
| 4 | My Profile, Following, Tags | Decline tag on "Saltmarsh out and back" | — | "Decline tag is stored" (11) | `w3-02-people.png` |
| 5 | the run of 19 November | Add comment, then Remove comment | the coach's comment is on the run | "Add comment stores the athlete's reply" (`cmt-a1`, 12); "Remove comment is stored" (13) | — |
| 6 | the ride of 8 November | Companions → tick Dana Whitlock | the form says what a copy contains | "Companions stores the invitation" (14) | `w3-03-companions-form.png` |
| 7 | Infra applies her acceptance | avatar menu → Read again from the App | "Dana Whitlock holds a copy that cannot be recalled. It includes the start at Alder Court…" while the public view withholds it | "After she accepts, the panel says her copy includes the start the zone hides" (15) | `w3-04-copy-held.png` |
| 8 | the same ride | Companions → untick her → Save | the copy line stays | "Removing her does not recall the copy" (16) | — |
| 9 | My Profile, Following, Followers | Remove follower on Deniz Yilmaz | — | "Remove follower is stored" (17) | — |

### W4 Challenges

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | after the upload | Challenges | November 100 km: 72.6 km progress, 38.0 km on the leaderboard | "The November challenge shows progress above the leaderboard total" (1) | `w4-01-challenges-before.png` |
| 2 | after W2 step 3 | Challenges | leaderboard 48.2 km, progress unchanged | "Making it public moved the leaderboard total and not the progress" (3) | `w4-02-challenges-after.png` |
| 3 | Infra publishes "Winter Solstice Climb" (a synthetic challenge, to show one arriving by an event) | Join | "Other participants will see your leaderboard total…" | "Join is stored" (19) | `w4-03-joined.png` |
| 4 | Challenges | Leave | — | "Leave is stored" (20) | — |
| 5 | an ended challenge | — | neither Join nor Leave is offered | "An ended challenge offers neither Join nor Leave" | — |

The refused case over MCP for each workflow (every error code) is in `tests/business.test.cjs` T04–T14 and the stale one in `tests/mcp.integration.cjs` ("A delete prepared before the clock moved is stale").

### W5 Controls added in the second review pass

Each step is a browser check of `tests/web.browser.cjs`.

| Step | Start | Control | Result (browser check) | Screenshot |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Training log | the Distance header, twice | farthest first, then nearest first ("A header sorts the log, descending then ascending") | — |
| 2 | Training log | Private (only you) | only activities visible to the athlete alone ("The Private box keeps the activities only the athlete sees") | — |
| 3 | a row | Edit; Share | that activity's edit form; its "who sees it" form ("Each row ends in Edit, Delete and Share"; "Edit on a row opens that activity's form"; "Share on a row opens who sees it") | — |
| 4 | Training log | the Deleted tab | the deleted activities, one line each, none openable ("The Deleted tab lists the deleted activities, which cannot be opened") | `w1-05-deleted.png` |
| 5 | My Profile | — | the last four weeks in the header: count, 28 day dots, time per sport ("The profile header shows the last four weeks of training") | `w3-05-followers.png` |
| 6, confirmation | My Profile, Following, Tags, an accepted tag | Take back | a form headed "Take back your acceptance of …" with a Take back button; stored as declined ("Take back says what it does…"; "Take back is stored as declined") | `w3-06-take-back-form.png` |
| 7 | Privacy Controls | — | the menu marks Privacy Controls, alone, and lists three pages that exist ("The settings menu marks Privacy Controls and lists only pages that exist") | — |
| 8 | Challenges | — | one challenge in full on top: badge, name, three facts, its button, its picture; five sport buttons with a picture ("The page opens with one challenge in full…") | `w4-01-challenges-before.png` |

### W6 Controls and pages of the third review pass

Each step is a browser check of `tests/web.browser.cjs`.

| Step | Start | Control | Result (browser check) | Screenshot |
| :--- | :--- | :--- | :--- | :--- |
| 1 | any page | the bell, then a click elsewhere; the portrait, then a click elsewhere | both close; the bell carries no count ("The bell list and the portrait menu close on a click elsewhere") | — |
| 2 | any page | the search button | the log opens with the cursor in the keyword box ("The search button opens the log with the cursor in the keyword box") | — |
| 3 | any page | the bar and the portrait menu | Training and Challenges in the bar; My Profile and Settings in the menu ("The bar carries Training and Challenges…") | — |
| 4 | any page | the foot: "Who sees an activity", then "Tags" | five columns, eleven entries; the explanation opens and closes; Tags opens the Following tab on the tags ("Every page ends in five columns of links…"; "The links of the foot open what they name") | `w5-01-profile-overview.png` |
| 5 | My Profile | Overview; a sport button of My Stats; Trophy Case | portrait, name at 34 px, three tabs; the eight latest activities as links; totals of one sport at a time; the challenges completed ("The profile opens with the portrait…"; "Overview lists the latest activities…"; "My Stats counts one sport at a time over all time"; "Trophy Case shows the challenges completed") | `w5-01-profile-overview.png` |
| 5a | My Profile at 390 px | Overview, Followers, Trophy Case, Tags | one column; nothing scrolls sideways ("At 390 px the profile tab … fits the width"); My Stats has a year drop-down and the All-Time PRs row ("My Stats has a year drop-down and an All-Time PRs row…") | `w5-04-profile-narrow.png` |
| 6 | Privacy Controls | the chevron of Heart Rate → Hidden | the card opens in place and saves at once; three rows of cards ("What a new activity hides is one card per item and saves at once") | `w5-02-privacy-card-open.png` |
| 7 | Challenges | — | the eleven December challenges of the original's list; 400 minutes printed in minutes; a single effort reads "Complete a 21.1 km run in one go" and counts the longest activity ("The whole December list of the original is there: eleven challenges"; "A goal that is not whole hours is printed in minutes…"; "A challenge for one effort says so and counts the longest activity") | `w5-03-challenges-december.png` |
| 8 | Challenges | Elevation Gain; "Show older challenges" | only climbing challenges; sixteen ended ones, then 48 ("The chip row ends in Distance, Elevation Gain and Moving Time, and each narrows the list"; "The ended challenges show the newest sixteen and a button for the rest") | — |

## Other evidence

- Real data: [`data/record-kinds.md`](data/record-kinds.md), [`data/real-data.json`](data/real-data.json), [`data/labels.json`](data/labels.json), [`data/real-data-report.md`](data/real-data-report.md) and [`data/real-data-report.html`](data/real-data-report.html), with the three drawn examples in `data/examples/`. Reproduced from the repository root with `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/tarnloop`.

- Date coverage: [`../COVERAGE.md`](../COVERAGE.md), reproduced by `node scripts/coverage.cjs --check`.
- Tests and commands: [`../README.md`](../README.md), "Run it" and "Workflow-to-test mapping".
