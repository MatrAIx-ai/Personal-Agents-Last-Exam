# Tarnloop evidence index

What a reviewer needs to compare the page with its references and to follow each workflow step by step. Nothing in this folder is loaded by the App.

- **Implemented screenshots:** `screens/*.png`, written by `node apps/tarnloop/tests/web.browser.cjs --evidence` during the same run that makes the browser checks. `screens/index.json` lists each file with the App revision (the state's revision counter) it was taken at.
- **Build:** the implementation commit named in the PR's `/submit-implementation` comment, on `main` at `4d815e7` (runtime 1.6.0).
- **Browser and viewport:** Chromium 153, 1280 × 900 (390 × 800 for the narrow one). Four screenshots show the whole page; the others show the first screen. 56 browser checks pass in that run.
- **Account:** `tarnloop-kalinda`, the synthetic account of `fixtures/minimal.json`, starting at the fixture clock. Every person, place and number in the screenshots is invented.
- **Readback:** after every write the test reads the stored record through a separate Infra MCP connection (`env.snapshot`); the check named in each step below is that readback.

## Reference pages

The workflows follow the shape of these public help pages. Tarnloop reuses no text, artwork, name or code from them, and its rules are its own.

| Flow | Reference page | What it describes | Tarnloop view |
| :--- | :--- | :--- | :--- |
| Activity visibility | https://support.strava.com/hc/en-us/articles/216919377-Activity-Privacy-Controls | Three audiences for an activity and where the setting is changed | Activity, "Change who sees it"; Privacy settings, "New activities" |
| Hiding the start and end of a route | https://support.strava.com/en-us/articles/15402012-how-do-i-edit-my-map-visibility-on-strava | Hiding the start and end near a saved address, for one activity or for all | Privacy settings, "Hidden zones"; the "What others see" panel |
| Follower approval | https://support.strava.com/en-us/articles/15401776-strava-s-privacy-controls-faq | Approving each follow request or accepting everyone | People, "Answer request"; Privacy settings, "Follow requests" |
| Adding a friend to an activity | https://support.strava.com/en-us/articles/15401797-how-do-i-invite-a-friend-to-my-activity | Inviting someone to an activity, who then has it on their own profile | Activity, "Companions"; People, "Tags" |
| Challenge progress and leaderboard | https://support.strava.com/en-us/articles/15401916-strava-challenges | What counts toward a challenge and its leaderboard, and the upload deadline after it ends | Challenges |

Those pages are help articles and are used for the rules only. The pictures of the original's own pages are listed under "Reference pictures of the original" below.

What is the same and what differs:

- The same information sits in the same places: the audience of an activity is on the activity, defaults and hidden places are in the settings, requests are answered from a people list, and a challenge shows progress against a goal.
- Tarnloop adds one panel the reference does not have, "What others see", because it is what an agent and a grader need: the audience, each withheld field with its reason, and each copy that cannot be recalled.
- The route map is a drawing of an invented coastline, the same for every activity on that route, and is shown only to the owner. "Hide the start and end" is shown as two place names withheld in "What others see".

## Reference pictures of the original

`reference/*.jpg`, 1280 × 900, all captured on 3 December 2026. They are shown beside Tarnloop's pictures in [`layout/report/index.html`](layout/report/index.html).

| Workflow | File | Source | State and masks | Captured by |
| :--- | :--- | :--- | :--- | :--- |
| W1 log | `reference/log.jpg` | https://www.strava.com/athlete/training | Signed in to a test account with three made-up activities set to "Only you". Account name replaced by "Test Athlete", photo by a grey disc. | the contributor (`smsnobin77`), Chrome |
| W1, W2 activity | `reference/activity.jpg` | https://www.strava.com/activities/<id> | The same account; one of the three made-up activities. Same masks. | the same |
| W3 people | `reference/people.jpg` | https://www.strava.com/athletes/<id>/follows | The same account; it follows nobody. Same masks; suggested athletes removed; the location line painted over. | the same |
| W2 privacy | `reference/privacy.jpg` | https://www.strava.com/settings/privacy | The same account. Same masks. | the same |
| W4 challenges | `reference/challenges.jpg` | https://www.strava.com/challenges | Signed out, cookie notice not answered. Public page, nothing masked. | `layout_facts.py --shots`, Chromium 153 |
| W1 notifications | none | — | The original has no notifications page on the web; it lists them under the bell. Not captured. | — |

How the four signed-in pictures were made, and why they are a 1280 px copy of the rendered page, is in [`layout/README.md`](layout/README.md). No real person's name, photo or activity is in them.

## Layout comparison

Measured with `pale-env:gui-layout-compare`. Files, commands and versions are in [`layout/README.md`](layout/README.md).

| Pair | Reference | Tarnloop screenshot | Layout | Worst facts |
| :--- | :--- | :--- | :--- | :--- |
| Log | `reference/log.jpg` | `w1-00-log.png` | 0.99 | content starts at 44 against 33 |
| Activity | `reference/activity.jpg` | `w1-01-activity.png` (measured on a typed-in activity, as the reference is) | 0.94 | content starts at 51 against 25 |
| People | `reference/people.jpg` | `w3-05-followers.png` | 0.91 | content starts at 97 against 43, content width 837 against 1120: the original's list was empty |
| Privacy settings | `reference/privacy.jpg` | `w2-04-privacy-zone-added.png` | 0.98 | row height 186 against 146 |
| Challenges | `reference/challenges.jpg` | `w4-01-challenges-before.png` | 0.97 | card height 291 against 270 |
| Notifications | none | `w1-02-bell.png`, `w1-03-notifications.png` | N/A | The original has no notifications page on the web, only the list under the bell. |

Result: [layout 0.96 -> pass](layout/report/index.html), five pairs measured and one N/A.

The page is shaped like the original: a white bar across the top with the pages, the add button, the bell and the account; the log as a table of rows; an activity on its own page with its numbers large and its route map; a profile header, tabs and side boxes on People; a settings menu beside two settings per row; challenges as a grid of cards with banners. Every page has its own address (`#/log`, `#/activities/<id>`, `#/people/<tab>`, `#/challenges`, `#/privacy`, `#/notifications`), and reload, back, forward and a pasted address work. Portraits, route maps and banners are drawn pictures served as files from `gui/public/pics/` (`scripts/build-pictures.cjs`); none is a photo and none comes from the original.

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
| 4 | Training log | Add activity → a 1.5 km swim on 18 November at 06:30 | the new activity opens | "Add activity stores a manual activity with the offset of the account's zone" (`act-a1`, 4) | — |
| 5, refused | Training log | Add activity → 06:40 the same morning → Save | the form stays open with `overlapping_activity` | "A refused write stays visible in the form and changes nothing" (4) | `w2-03-refused-overlap.png` |
| 6 | Privacy settings | Add zone → Office, Quay Street → Save | status: "0 activities now reach more people, 41 fewer" | "Add zone stores the zone and the log row counts 41 activities narrowed" (5) | `w2-04-privacy-zone-added.png` |
| 7 | Privacy settings | Change defaults → Only you → Save | — | "Change defaults is stored and leaves existing activities alone" (6) | — |
| 8, stale | the run of 14 November, form open | Infra applies an event, then Save | the form stays open with `stale_version` | "A form opened before another change reports the conflict and saves nothing" (21) | `w2-05-stale-form.png` |
| 9 | the run of 5 November | Delete | the form lists what is removed and `chl-nov-100k: progress 72600 → 62600, leaderboard 48200 → 38200` | "Delete leaves a tombstone and the activity is gone from the log" (22) | `w2-06-delete-preview.png` |

### W3 Followers, comments, companions and tags

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Infra applies a follow request, a comment and a tag | People → Refresh | T. Marsh under "Asked to follow you"; the tag listed | "An event applied by Infra appears after a refresh" (9) | — |
| 2 | People | Answer request on T. Marsh | "You share no club. No earlier request." | "The answer form says what the request is judged on" | `w3-01-follow-request-form.png` |
| 3 | the form | Send answer (Decline) | — | "Answer request stores the decline" (10) | — |
| 4 | People | Decline tag on "Saltmarsh out and back" | — | "Decline tag is stored" (11) | `w3-02-people.png` |
| 5 | the run of 19 November | Add comment, then Remove comment | the coach's comment is on the run | "Add comment stores the athlete's reply" (`cmt-a1`, 12); "Remove comment is stored" (13) | — |
| 6 | the ride of 8 November | Companions → tick Dana Whitlock | the form says what a copy contains | "Companions stores the invitation" (14) | `w3-03-companions-form.png` |
| 7 | Infra applies her acceptance | Refresh | "Dana Whitlock holds a copy that cannot be recalled. It includes the start at Alder Court…" while the public view withholds it | "After she accepts, the panel says her copy includes the start the zone hides" (15) | `w3-04-copy-held.png` |
| 8 | the same ride | Companions → untick her → Save | the copy line stays | "Removing her does not recall the copy" (16) | — |
| 9 | People | Remove follower on Deniz Yilmaz | — | "Remove follower is stored" (17) | — |

### W4 Challenges

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | after the upload | Challenges | November 100 km: 72.6 km progress, 38.0 km on the leaderboard | "The November challenge shows progress above the leaderboard total" (1) | `w4-01-challenges-before.png` |
| 2 | after W2 step 3 | Challenges | leaderboard 48.2 km, progress unchanged | "Making it public moved the leaderboard total and not the progress" (3) | `w4-02-challenges-after.png` |
| 3 | Infra publishes "December climb" | Join | "Other participants will see your leaderboard total…" | "Join is stored" (19) | `w4-03-joined.png` |
| 4 | Challenges | Leave | — | "Leave is stored" (20) | — |
| 5 | an ended challenge | — | neither Join nor Leave is offered | "An ended challenge offers neither Join nor Leave" | — |

The refused case over MCP for each workflow (every error code) is in `tests/business.test.cjs` T04–T14 and the stale one in `tests/mcp.integration.cjs` ("A delete prepared before the clock moved is stale").

## Other evidence

- Date coverage: [`../COVERAGE.md`](../COVERAGE.md), reproduced by `node scripts/coverage.cjs --check`.
- Tests and commands: [`../README.md`](../README.md), "Run it" and "Workflow-to-test mapping".
