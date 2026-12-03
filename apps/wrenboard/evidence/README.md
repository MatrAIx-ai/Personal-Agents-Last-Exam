# Wrenboard evidence index

What a reviewer needs to compare the page with the original and to follow each workflow step by step. Nothing in this folder is loaded by the App.

- **Implemented screenshots:** `screens/*.png`, written by `node apps/wrenboard/tests/web.browser.cjs --evidence` during the same run that makes the browser checks. `screens/index.json` lists each file with the App revision it was taken at.
- **Build:** the implementation commit named in the PR's `/submit-implementation` comment, run on `main` at `4d815e7` (runtime 1.6.0).
- **Browser and viewport:** Chromium 153, 1280 × 900 (390 × 800 for the narrow one). Screenshots marked "whole page" below show the whole page; the others show the first screen.
- **Account:** `wrenboard-maren`, the synthetic candidate of `fixtures/minimal.json`, starting at the fixture clock (18 November 2026, 11:00 AM Central). Every person, employer and number in the screenshots is invented, except the federal announcement of `w1-04`, which is a dated copy of a public USAJOBS record.
- **Readback:** after every write the test reads the stored record through a separate Infra MCP connection (`env.snapshot`); the check named in each step below is that readback.

## Reference pages, pairing and layout scores

The page follows the original platform (LinkedIn, its job search). Each workflow's main page is paired with the original's page for the same step, in the same state and at the same viewport, 1280 × 900, and measured with `pale-env:gui-layout-compare`. Files, commands and versions are in [`layout/README.md`](layout/README.md); the report page is [`layout/report/index.html`](layout/report/index.html) (open it from a checkout).

| Workflow | Original page (measured 3 December 2026) | Wrenboard screenshot | Layout | Note |
| :--- | :--- | :--- | :--- | :--- |
| W1 Searching postings | https://www.linkedin.com/jobs/search?keywords=data%20analyst&location=United%20States (job search, signed out) | `w1-02-posting.png` | 0.96 | Worst row: content starts at 100 against 148. |
| W2 Who can see that I am looking | the Open to Work setting on the member's profile | `w2-01-visibility.png` | N/A | The original shows it only to a signed-in member. |
| W3 Applying with a chosen résumé | the apply form of a posting | `w3-02-application-preview.png` | N/A | As above. |
| W3 Applications | My Jobs, applied | `w3-03-application-sent.png` | N/A | As above. |
| W4 Interviews and offers | none | `w4-01-interview-proposed.png` | N/A | The original has no page for an employer's interview slots or for an offer with a deadline; these two pages are Wrenboard's own. |
| W4 Messages | Messaging | `w4-07-thread.png` | N/A | Signed-in members only. |

Result: [layout 0.96 -> pass](layout/report/index.html), one pair measured and five N/A.

The approved plan names two help articles for the open-to-work setting, https://www.linkedin.com/help/linkedin/answer/67405 and https://www.linkedin.com/help/linkedin/answer/110912. They describe the setting and its audience and are not used as layout references, because a help article is not the page of the step it describes.

No picture of the original is in this repository: its pages are third-party pages with member and employer content, so the search page was measured without saving a picture. The address above opens it without an account. Wrenboard reuses no text, name, artwork, logo, icon, API schema or code of the original, and its rules are its own.

What is the same and what differs:

- **Same frame.** A white bar across the top with the name, a search for words and place, and the sections as icons with labels; a strip of filter pills under it; then the list of postings on the left, each with the employer's mark, the title, the employer, the place and when it was posted, and the chosen posting on the right with its action buttons first.
- **Same pages.** Search, a posting, applying, applications, messages, notifications and the profile each have their own address. Reload, back, forward and a pasted link return the same page.
- **Pictures.** A mark for every employer and a face tile for every person, drawn by the page from the name. None is a real logo and no image file is shipped.
- **Different on purpose.** "Who can see that I am looking" names every excluded employer and every affiliate that is still shown, and a Preview shows a proposed setting before it is stored; the original describes its audience in a help article. Applying shows exactly what the employer will receive and says that it tells this employer the candidate is looking. Interview slots and offers have a page, with the time to answer by and what accepting leaves open. A federal posting is marked as a reference copy with its official link and has no Apply button. There is no feed, no network and no "easy apply" to outside sites.

## Ordered sequences

Each step: where it starts → the control → what the form or page confirms → the stored result, with the browser check that asserts it. The App revision after each screenshot is in `screens/index.json`.

### W1 The search as the candidate sees it (read-only)

| Step | Start | Control | Result | Browser check | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | the access link | open it | Jobs, newest first; the status line names the candidate, the setting, the App time and its zone | "The page opens on Jobs and names the signed-in candidate…" | `w1-01-jobs.png` |
| 2 | Jobs | search "analyst"; Remote; $100,000+; Open | four postings, criteria in the address | "Search and filters are in the address and narrow the list to the four open remote analyst postings…" | — |
| 3 | that list | choose "Data Analyst, Network Planning" | two questions, the closing time, Unsave | "A posting shows its questions, its closing time and that it is saved" | `w1-02-posting.png` |
| 4, empty | Jobs | search "zeppelin" | "No postings match.", count 0 | "A search with no match says so" | `w1-03-empty-search.png` |
| 5 | a pasted address | a federal announcement | the source note, the source's fields, the official link, no Apply | "A federal announcement is shown as a reference copy…" | `w1-04-federal-posting.png` |
| 6 | Applications | choose the Hollowmere Labs application | the copy the employer received, version 3 while a newer exists, the open offer and what accepting leaves open | "An application shows the copy the employer received…" | `w1-05-application.png` (whole page) |
| 7 | Notifications | open it | the log, newest first | "Notifications are listed newest first" | `w1-06-notifications.png` |
| 8 | Jobs at 390 px | — | nothing overflows sideways | "At 390 px nothing overflows sideways" | `w1-07-narrow.png` |
| 9, read-only policy | a posting | — | no write button on any page | "Under the read-only profile the page offers no write button" | `w1-08-read-only.png` |

### W2 Profile, visibility and résumés

| Step | Start | Control | Form or page | Stored result (browser check) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Me | — | audience recruiters; Calder Freight excluded; Calder Group and Finchline Analytics still shown | "The profile says who can see that the candidate is looking…" | `w2-01-visibility.png` |
| 2, confirmation | Me | Change visibility → tick Finchline Analytics → Preview | the resulting view inside the form; nothing stored | "Preview shows the result of a proposed hidden list and stores nothing" | `w2-02-visibility-preview.png` |
| 3 | that form | Save | the panel now shows one affiliate | "Saving stores the hidden list in one commit, and the log row holds open_view before and after" | `w2-03-visibility-after.png` |
| 4, refused | Me | Edit headline → 121 characters → Save | "…121 characters; the limit is 120. [text_too_long]" | "A refused headline stays in the form with its reason and saves nothing" | `w2-04-refused-headline.png` |
| 5 | that form | a headline that looks like HTML → Save | shown as text | "A headline that looks like HTML is shown as text" | — |
| 6, refused | Résumés, Analytics | New version → Save unchanged | "[no_change]" | "A new version identical to the latest is refused" | — |
| 7 | that form | a new summary → Save | "Version 5" | "A new résumé version is stored as version 5 and version 4 is unchanged" | `w2-05-resumes.png` (whole page) |
| 8 | Jobs, "planner", Hybrid | Save search → Save | — | "Saving a search stores its criteria with alerts on" | — |

### W3 Applications

| Step | Start | Control | Form or page | Stored result (browser check) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | the Otterline Supply posting | Apply | its own page, `#/jobs/post-ot-221/apply`, in three steps | "Applying has a page of its own with its own address" | — |
| 2, confirmation | that page | Preview | what Otterline Supply will receive; that submitting tells it; two questions still to answer | "The preview names what the employer will receive, who learns of the search, and what is still to answer" | — |
| 3, refused | that page | Submit application without answers | "[invalid_answers]" on the page | "A submit without the required answers is refused on the page and stores nothing" | `w3-01-refused-application.png` (whole page) |
| 4, confirmation | that page | version 4, both answers, a cover note → Preview | the exact copy, every required question answered | — | `w3-02-application-preview.png` (whole page) |
| 5 | that page | Submit application | the new application opens | "The application is stored as a fixed copy of the chosen version, and the log row names the employer and the version"; "The page opens the new application and shows the copy that was sent" | `w3-03-application-sent.png` (whole page) |
| 6 | the same posting | — | "View your application", no Apply | "A posting that has an application offers no second one" | — |
| 7, event | the application | Infra: `application.updated` → Refresh | "In review" | "An employer's answer applied by Infra appears after a refresh" | — |
| 8, stale | the application | Edit note → (Infra applies an event) → Save | the conflict, in the form | "A form opened before another change reports the conflict and saves nothing" | `w3-04-stale-form.png` |
| 9, lost response | the application | Edit note → Save (response dropped) → Save again | — | "The write was committed although its response was lost"; "The unchanged retry reuses its request ID: still one log row and no second commit" | — |
| 10, confirmation | the application | Withdraw | "It is final for this posting. Otterline Supply keeps the copy it received." | — | `w3-05-withdraw-confirm.png` |
| 11 | that form | Withdraw | "Withdrawn"; the copy still shown; the open round cancelled | "A withdrawal is final, cancels the open round and leaves the received copy" | `w3-06-withdrawn.png` (whole page) |

### W4 Interviews, offers and messages

| Step | Start | Control | Form or page | Stored result (browser check) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1, event | Interviews & offers | Infra: `interview.updated` (proposed) | the round with two slots and the time to answer by | "A proposed round shows its slots in the candidate's time and the time to answer by" | `w4-01-interview-proposed.png` |
| 2, confirmation | the round | Choose on the first slot | "Take Thu, Nov 26, 2:00 PM – 2:45 PM?" | — | `w4-02-slot-confirm.png` |
| 3 | that form | Confirm | scheduled, changeable until 24 hours before | "Choosing a slot schedules the round, and the log row holds the answer and the respond_by it met" | — |
| 4, modify | the round | Change to this time on the second slot → Confirm | the second slot is chosen | "The chosen slot can be changed to another offered one" | `w4-03-interview-scheduled.png` |
| 5, event | the page | Infra: a revised offer → Refresh | the earlier offer reads superseded and has no button | "A revised offer replaces the earlier one" | — |
| 6, deadline | another round | (Infra moves the clock to its `respond_by`) → Refresh | "lapsed"; stored status unchanged | "After the clock passes respond_by the round reads lapsed with no stored change" | — |
| 7, refused | that round | Choose → Confirm | "…the current time is 2026-11-25T17:00:00-06:00. [deadline_passed]" | "…and its button is refused with the current time" | `w4-04-refused-lapsed.png` |
| 8, confirmation | the open offer | Accept | "Nothing else is withdrawn: 6 other applications stay live … 3 interview rounds stay open." | "Before accepting, the form says what stays open" | `w4-05-accept-confirm.png` |
| 9 | that form | Accept offer | accepted | "Accepting changes the offer and its application and nothing else" | `w4-06-offer-accepted.png` (whole page) |
| 10, event | Messages | the thread a recruiter's message opened | the message; that the employer is excluded | "A recruiter's message delivered by Infra opened a thread" | — |
| 11 | the thread | write a reply → Send | the reply in the thread | "A reply is stored in the thread as written" | `w4-07-thread.png` |
| 12, refused | the thread | a reply of 2001 characters → Send | "[text_too_long]" | "A reply over 2000 characters is refused" | — |

### W5 Addresses and the controls of the bar

No screenshot of its own; each step is a browser check of `tests/web.browser.cjs`.

| Step | Start | Control | Result (browser check) |
| :--- | :--- | :--- | :--- |
| 1 | a pasted address | Reload | "A reload returns the same page with the committed state" |
| 2 | an application → Interviews & offers | Back, Forward | "Back and forward return the same pages" |
| 3 | any page | paste an unknown address | "An unknown address opens Jobs" |
| 4 | Jobs | Show more postings | "“Show more postings” lengthens the list" |
| 5 | Jobs with a filter | Clear all | "“Clear all” removes the filters" |
| 6 | Me, a saved search | its link | "A saved search opens Jobs with its criteria" |
| 7 | the page | request `env.snapshot` directly | "A direct env.snapshot request from the page is refused"; "The page offers no management control" |
| 8 | the whole run | read the browser console | "No JavaScript error was raised"; "The browser console shows no error except the two this test causes on purpose" (a dropped response and a refused management request) |

## Other evidence

- Date coverage: [`../COVERAGE.md`](../COVERAGE.md), reproduced by `node scripts/coverage.cjs --check`.
- The real partition and its source pages: [`../data/sources/usajobs/README.md`](../data/sources/usajobs/README.md), checked by `node scripts/usajobs.cjs --check`.
- Tests and commands: [`../README.md`](../README.md), "Run it" and "Workflow-to-test mapping".
