# Dayline web page: GUI evidence

Dayline's approved delivery was MCP only. On 2026-11-29 the reviewer asked on [#213](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/213) for an interactive GUI in addition, and the proposed scope was posted there for the maintainer to record ([scope comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/213#issuecomment-7263731662)). This index follows [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence): the reference product, the implemented pages, an ordered sequence for each core workflow and for the error, empty and read-only states, and the test that produced each step. The page and its use are described in the App README's [Web page](../../../../apps/dayline/README.md#web-page) section.

**Update of 2026-12-01 (package `69c0e26`).** No reviewer has asked for this update; it applies to Dayline what the 2026-11-30 review of two sibling Apps asked of theirs. Every time on the page is now shown in the reader's account time zone, America/Los_Angeles (Dayline's reads carry no time zone; the evaluation dataset declares it), instead of each edition's own offset: the credited El Faro edition published at 21:30 −03:00 reads `Oct 13, 2026, 5:30 PM PDT`, where it read `Oct 13, 2026, 9:30 PM UTC−3`. No internal ID appears in the page's text, labels, placeholders or inputs, and outlets carry small drawn marks instead of a plain initial. Every step below is scanned for UTC, raw ISO times, clock times without PST or PDT, and Dayline IDs; sequence S5 checks the reader's own pages and the search filters.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `69c0e26ebf1831eae914c3d849175ba4c4fc80bd` (tree clean: yes) |
| Package SHA-256 | `b229129cbd99472476eeef9ec074714f1fe6a8ec2d8b7d6cd77c1767f7f401fc` |
| Host | `runtime/web/server.cjs` of the public runtime at `a4bce02` (unchanged on `main`) |
| Browser | Chromium 141.0.7390.37, driven by Playwright 1.56.1 on Node v22.23.2 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, while the page shows every time in the reader's account zone (`America/Los_Angeles`), so a time taken from the browser's zone or a record's own offset would show; every step is scanned for UTC, raw ISO times, clock times without PST or PDT, and Dayline IDs |
| Data and clock | The evaluation dataset (`apps/dayline/data/evaluation/`, synthetic), loaded through Infra `env.load_seed` by `apps/dayline/examples/web.cjs`; reader Ana Torres. Clock `2026-10-14T07:00:00-07:00`. |
| Runs | `browser-dayline-a` (sandbox), `browser-dayline-b` (sandbox), `browser-dayline-new-reader` (sandbox), `browser-dayline-read-only` (scenario); one reader account instance each, all synthetic |
| Result | PASS: 46 checks over 38 steps in 10 sequences ([report.json](report.json)) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/dayline/tests/browser.cjs --out docs/validation/dayline/evidence
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Story discovery from two sections | Required (approved proposal check: open one story from two sections) | Google News Sports section → Full Coverage ([reference-w1-01](reference-w1-01.png), [reference-w1-02](reference-w1-02.png)) | [W1](#w1-story-discovery-from-two-sections) (5 steps) | Browser test W1: story page equals `dayline.story.get`; the publication time is the account-zone rendering of `published_at`; MCP walkthrough | N/A: no App dependencies | N/A | Passed |
| Trace a credited edition | Required (approved proposal check: trace a credited edition) | N/A: Google News has no matching page | [W2](#w2-trace-a-credited-edition) (2 steps) | Browser test W2: credit and headline equal `dayline.edition.get`; the −03:00 edition is shown in the account zone | N/A: no App dependencies | N/A | Passed |
| Save, keep and remove a recap | Required (approved proposal check: save and remove a recap) | Google News Save for later → Saved stories → Remove ([reference-w3-01](reference-w3-01.jpg)–[reference-w3-05](reference-w3-05.jpg)) | [W3](#w3-save-keep-and-remove-a-recap) (7 steps) | Browser test W3: `dayline.saved.list`, `dayline.history.list`, version; business tests “saving twice leaves one bookmark…” and “marking read is explicit and idempotent” | N/A: no App dependencies | N/A | Passed |
| Private reading lists in two account instances | Required (approved proposal check: private state across two account instances) | N/A: Google News has no matching page | [W4](#w4-private-reading-lists-in-two-account-instances) (2 steps) | Browser test W4: `dayline.saved.list` in both runs; business test “two reader instances share the public catalog but keep private state separate” | N/A: no App dependencies | N/A | Passed |
| Stale page after an independent update | Required (stale/conflicting case; independent update and Refresh) | N/A: an error or empty state of Dayline's own | [S1](#s1-stale-page-after-an-independent-update) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (invalid/retry case) | N/A: an error or empty state of Dayline's own | [S2](#s2-retry-after-a-lost-response) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Unknown edition, no results and empty lists | Required (not-found and empty states) | Google News's empty Saved stories ([reference-w3-05](reference-w3-05.jpg)) for step 3; the other states are Dayline's own | [S3](#s3-unknown-edition-no-results-and-empty-lists) (4 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (denied case: read-only Task policy) | N/A: an error or empty state of Dayline's own | [S4](#s4-read-only-account-scenario-profile) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |
| Times in the account zone; names, not IDs | Added 2026-12-01 (account time zone and no internal IDs; not asked for by a reviewer) | N/A: checks of Dayline's own pages | [S5](#s5-times-in-the-account-zone-names-not-ids) (5 steps) | Browser test S5: History read times equal `dayline.history.list` in the account zone; a winter edition in PST; the date filter equals `dayline.search` from Pacific midnight; a place typed as shown equals `dayline.search` by its code; every outlet card has a drawn mark | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (small-screen readability) | N/A: a layout check of Dayline's own pages | [M1](#m1-small-screen-pass) (3 steps) | Browser test; MCP checks in each step | N/A: no App dependencies | N/A | Passed |

## Reference product

[Google News](https://news.google.com/), the reference named in the approved proposal. It is a workflow comparison, not a design to copy: Dayline keeps its own name, look and synthetic outlets.

| Core workflow | Google News page | Reference screenshot | Matching Dayline screens |
| --- | --- | --- | --- |
| W1 story discovery from two sections | Sports section page ([URL](https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pWVXlnQVAB?hl=en-US&gl=US&ceid=US%3Aen)) | [reference-w1-01](reference-w1-01.png) | [w1-04](w1-04.png): the Sports front page, lead open |
| W1 (continued) | Full Coverage of the section's lead story ([URL](https://news.google.com/stories/CAAqNggKIjBDQklTSGpvSmMzUnZjbmt0TXpZd1NoRUtEd2k1c0tHM0VoRXprdERNWHduWVh5Z0FQAQ?hl=en-US&gl=US&ceid=US%3Aen)) | [reference-w1-02](reference-w1-02.png) | [w1-05](w1-05.png): the story group, every outlet's edition |
| W2 trace a credited edition | No matching page | N/A | — |
| W3 save, keep and remove a recap | A story's menu with Save for later ([URL](https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pWVXlnQVAB?hl=en-US&gl=US&ceid=US%3Aen)) | [reference-w3-01](reference-w3-01.jpg) | [w3-01](w3-01.png), [w3-02](w3-02.png): Save to reading list |
| W3 (continued) | Following → Saved stories ([URL](https://news.google.com/my/bookmarks?hl=en-US&gl=US&ceid=US%3Aen)) | [reference-w3-02](reference-w3-02.jpg) | [w3-03](w3-03.png): the reading list after a reload |
| W3 (continued) | Remove from saved stories, then the confirmation | [reference-w3-03](reference-w3-03.jpg), [reference-w3-04](reference-w3-04.jpg) | [w3-05](w3-05.png), [w3-07](w3-07.png): Remove, with a confirmation that can be cancelled |
| W3 (empty) | Saved stories with nothing saved | [reference-w3-05](reference-w3-05.jpg) | [s3-03](s3-03.png): an empty reading list |
| W4 private lists in two accounts | No matching page | N/A | — |

The W1 references were captured on 2026-11-29 at 22:50 UTC, signed out, by a scripted Chromium 141 at 1360×900, the same viewport as Dayline's screens, with locale en-US. The W3 references were captured by hand on 2026-11-30 in the contributor's own signed-in Chrome, at a 1360×706 viewport. One story was saved for the capture and removed again; the account avatar was blurred in the page before each capture. No other personal data appears. The stories are whatever Google News showed at those times.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W1. Story discovery from two sections

Compare [reference-w1-01](reference-w1-01.png) (a Google News section page: section title, story clusters with the lead article and other outlets, "See more headlines & perspectives") with step 4, and [reference-w1-02](reference-w1-02.png) (Full Coverage: the story title over a grid of every outlet's article) with step 5.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the Valley tab. | One story card per story in editorial order, lead story first; each card groups the outlets' editions of its story; the lead opens in the reader. | 4 story cards for 5 entries: library-hours (library-1); rail-funding (rail-local-1, rail-harbor-1); burn-ban (burnban-valley-1); gulls-owls (gulls-valley-1); lead "Valley libraries add Sunday hours starting Nov. 1" open in the reader | [w1-01](w1-01.png) |
| 2 | Click "Eastbank's Ortega comes through in extra innings". | The Valley Daily edition opens with its byline and publication time in the account's time zone. | "Eastbank's Ortega comes through in extra innings", published Oct 14, 2026, 6:50 AM PDT | [w1-02](w1-02.png) |
| 3 | Click "Full coverage of this story". | The story group lists every edition, oldest first, with the same edition selected. | Gulls vs. Owls, Oct. 13: 4 editions, oldest first | [w1-03](w1-03.png) |
| 4 | Click the Sports tab; its lead, "Ortega's double in the 11th sends Gulls past Owls 5-4", opens in the reader. | A different outlet's edition of the same story opens; the story's card groups its three editions on this page. | Sports lead "Ortega's double in the 11th sends Gulls past Owls 5-4" (Harbor Ledger · Sports · Harbor city); its card also lists gulls-wire-recap-1, gulls-valley-1 | [w1-04](w1-04.png) |
| 5 | Click "Full coverage of this story" again. | The same story group as from the Valley page. | Story "Gulls vs. Owls, Oct. 13" again, now with the Sports lead selected | [w1-05](w1-05.png) |

### W2. Trace a credited edition

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the World tab, then "Valdora controllers' strike to hit two airports Friday". | The Tallywire edition shows a "Credited reporting" section naming its source. | Credit: "Translated from reporting by El Faro del Litoral" | [w2-01](w2-01.png) |
| 2 | Click the credit. | The credited El Faro edition opens inside its own story group, in Spanish; its −03:00 publication time is shown in the account's time zone. | "Paro del viernes: confirman que afectará a San Telmo y Bahía Honda; en Puerto Claro siguen las negociaciones" (El Faro del Litoral), published 2026-10-13T21:30:00-03:00, shown Oct 13, 2026, 5:30 PM PDT | [w2-02](w2-02.png) |

### W3. Save, keep and remove a recap

Compare [reference-w3-01](reference-w3-01.jpg) (Save for later) with step 2, [reference-w3-02](reference-w3-02.jpg) (Saved stories) with step 3, [reference-w3-03](reference-w3-03.jpg) and [reference-w3-04](reference-w3-04.jpg) (remove and its confirmation) with steps 5 and 7. Google News removes a saved story at once; Dayline asks first, so that Cancel can keep it.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the Sports tab; its lead is the recap. | The recap is not saved or read; "Mark as read" and "Save to reading list" are offered. | You — Not read yet; buttons: Mark as read, Save to reading list | [w3-01](w3-01.png) |
| 2 | Click "Save to reading list". | A confirmation in the status line; the button becomes "Remove from reading list"; Dayline commits one save at the clock. | Status "Saved to your reading list."; MCP saved.list: 18 entries, recap saved_at 2026-10-14T07:00:00-07:00, version {"epoch":2,"revision":1} | [w3-02](w3-02.png) |
| 3 | Reload the browser tab, then click the Reading list tab. | The recap is the first saved card after the reload, with its saved time and a Remove control. | Reading list: 18 editions, first card "Ortega's double in the 11th sends Gulls past Owls 5-4", Saved Oct 14, 2026, 7:00 AM PDT | [w3-03](w3-03.png) |
| 4 | Click "Mark as read". | The edition shows as read and is first in History. | You — Read Oct 14, 2026, 7:00 AM PDT · saved Oct 14, 2026, 7:00 AM PDT; MCP history.list first: gulls-recap-1 | [w3-04](w3-04.png) |
| 5 | Click "Remove from reading list". | A confirmation dialog explains that history is not changed. | Remove from reading list? — “Ortega's double in the 11th sends Gulls past Owls 5-4” will leave your reading list. Your reading history is not changed. — Cancel — Remove | [w3-05](w3-05.png) |
| 6 | Click "Cancel". | Nothing is removed. | Status "Nothing was removed."; MCP still lists the recap | [w3-06](w3-06.png) |
| 7 | Click "Remove" on the recap's reading-list card, then "Remove" in the dialog. | The recap leaves the reading list; its history entry stays. | Status "Removed from your reading list."; MCP saved.list 17 entries; history still starts with the recap | [w3-07](w3-07.png) |

### W4. Private reading lists in two account instances

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Reader A: click the Calder tab and save "Calder budget heads to governor after late Senate vote", then click the Reading list tab. | Saved in A. | Reader A reading list: 18 editions, first "Calder budget heads to governor after late Senate vote" | [w4-01](w4-01.png) |
| 2 | Reader B (a second run with the same catalog): click the Reading list tab. | B's list does not contain A's save. | Reader B reading list: 17 editions, without "budget-wire-1"; MCP A has it, B does not | [w4-02](w4-02.png) |

### S1. Stale page after an independent update

Step 2 is the independent update: a separate Agent MCP session on the same run, through the public interface.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the National tab; "Stamp price to rise to 78 cents in January" is already saved, so open "First-class stamps going up 5 cents". | Unsaved and unread. | You — Not read yet | [s1-01](s1-01.png) |
| 2 | A separate Agent MCP session marks "Valley Line repairs get green light" read. | The open page is not changed by itself. | MCP history.mark_read: committed, version {"epoch":2,"revision":5} | (no visible change) |
| 3 | On the open page, click "Save to reading list". | Dayline refuses the stale version; the page says so and saves nothing. | Status "Something changed since this page was loaded (for example in another window or by the assistant). Refresh, then try again."; MCP saved.list unchanged | [s1-03](s1-03.png) |
| 4 | Click "Refresh", then "Save to reading list"; then click the Valley tab. | The save succeeds on the current version; the Valley front page now shows the independent read. | Saved after Refresh; "Valley Line repairs get green light" now tagged Read | [s1-04](s1-04.png) |

### S2. Retry after a lost response

Dayline hides Save once an edition is saved, so a repeated save can only come from a retry. The test drops the response to the first save after Dayline commits it; the page keeps the request ID, and Dayline answers the identical retry with the original result.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open "Valley libraries add Sunday hours starting Nov. 1"; the next response to a save is dropped after Dayline commits it. | Unsaved. | You — Not read yet | (no visible change) |
| 2 | Click "Save to reading list" (the response is lost). | The page reports the dropped connection and that a retry cannot apply the save twice. | Status "The connection dropped before Dayline answered. Try again: the same request is resent, so it cannot be applied twice."; MCP shows the save committed | [s2-02](s2-02.png) |
| 3 | Click "Save to reading list" again. | The same request ID is resent; Dayline returns the original result; one save exists. | Request IDs web-9c57903e-48d1-4dd6-b690-34d12a9914c4 = web-9c57903e-48d1-4dd6-b690-34d12a9914c4; MCP saved.list still 20 entries | [s2-03](s2-03.png) |

### S3. Unknown edition, no results and empty lists

Steps 3 and 4 use a third run whose reader has no history and no saves, loaded through Infra `env.load_seed`.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to an edition that does not exist (#/edition/no-such-edition). | A not-found message, no reader. | Edition not found — Dayline has no such edition, story or front page. | [s3-01](s3-01.png) |
| 2 | Search for "zzqx". | No editions found. | No editions found — Try other words or remove a filter. | [s3-02](s3-02.png) |
| 3 | A reader with nothing saved opens "Reading list". | An empty-state message explains how to save. | Your reading list is empty — Use “Save to reading list” on any edition to keep it here. | [s3-03](s3-03.png) |
| 4 | The same reader opens "History". | An empty-state message. | No reading history yet — Editions you mark as read appear here, most recent first. | [s3-04](s3-04.png) |

### S4. Read-only account (scenario profile)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the first front page in a run whose policy allows reads only. | The reader shows the edition with a read-only note and no write buttons. | Read-only access: this account cannot mark editions read or save them. (8 read tools discovered) | [s4-01](s4-01.png) |
| 2 | Click the Reading list tab in the same run. | The saved editions are listed without Remove controls. | 17 saved cards, 0 write controls; Read-only access: this account cannot mark editions read or save them. | [s4-02](s4-02.png) |
| 3 | Send a save directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP saved.list unchanged | (no visible change) |

### S5. Times in the account zone; names, not IDs

The browser runs in `Asia/Kolkata`: the date filter's result (11 editions from Pacific midnight) differs from what the same day in the browser's zone would give, so the step shows which zone the page used.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click the History tab. | Each read time is the MCP read_at shown in the account zone (PDT or PST), whatever offset it was stored with. | 50 rows; first "Oct 14, 2026, 7:00 AM PDT" for read_at 2026-10-14T07:00:00-07:00 | [s5-01](s5-01.png) |
| 2 | Open a winter edition, "Minimum wage rises to $16.50 in Calder" (Jan. 2, 2025). | Its time is shown in Pacific Standard Time. | published_at 2025-01-02T10:15:00-08:00, shown "Jan 2, 2025, 10:15 AM PST" | [s5-02](s5-02.png) |
| 3 | Open Search with no words, open Filters, set "Published on or after" to 2026-10-14 and apply. | The day starts at midnight Pacific Time, not in the browser's zone: the page lists what dayline.search returns from 2026-10-14T00:00:00-07:00. | 11 editions (the same day in the browser's zone, Asia/Kolkata, would give 19); Dates are days in Pacific Time, your account’s time zone. Up to 50 results are shown, newest first. | [s5-03](s5-03.png) |
| 4 | Clear the date, type "Costa norte" (as the page labels it) in Place and apply. | The place is matched as Dayline files it; no code has to be typed. | 50 of 144 editions; Place field "Costa norte" | [s5-04](s5-04.png) |
| 5 | Click the Outlets tab. | Each outlet is shown by name with its own drawn mark; no IDs. | 6 outlets: Tallywire, Valley Daily, Harbor Ledger, Capitol Courier, The National Standard, El Faro del Litoral | [s5-05](s5-05.png) |

### M1. Small-screen pass

Phone viewport 390×844.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the Sports front page. | Readable without horizontal scrolling. | Page width 390 px; list first | [m1-01](m1-01.png) |
| 2 | At 390×844, open the Reading list. | Readable without horizontal scrolling. | Page width 390 px; list first | [m1-02](m1-02.png) |
| 3 | At 390×844, open the Credited El Faro edition. | Readable without horizontal scrolling. | Page width 390 px; reader first | [m1-03](m1-03.png) |

## Intentional differences from the reference

- **Remove asks first.** Google News removes a saved story at once and confirms with a toast; Dayline asks for confirmation with Cancel, as the evidence checklist asks for an edit/cancel case.
- **Reading history and Mark as read.** Dayline shows the reader's history and a mark-read control because both are part of its approved private state.
- **No following.** Dayline has no follow tool, so the page cannot follow topics or sources.
- **No personalised "For you" feed or images.** Dayline's editors maintain the front pages, and its editions are text only.
- **Credits.** Dayline shows publisher-disclosed credits as links to the credited edition. Google News has no equivalent.
- **One reader per run.** The loopback Host binds one run and one reader account. There is no sign-in, and a second reader is a second run.
- **Search.** The page shows the first 50 matches, the most the search tool returns.
- **Absolute times.** Google News shows relative times ("36 minutes ago"); Dayline shows every time as a date and time in the reader's account zone, `Oct 14, 2026, 6:50 AM PDT`, because the run clock is fixed and tasks compare times.
- **Outlet marks.** Google News shows each publisher's logo. Dayline's outlets are invented and have no logos, and the Host's content policy allows no images, so each outlet gets a small drawn mark: its initial on a two-tone field, the shape and split picked from a hash of the outlet ID.

## Results by layer

| Layer | Command | Result at `69c0e26` |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/dayline/tests/browser.cjs` | PASS, 46 checks over 38 steps in 10 sequences, Node 22.23.2 and 18.20.8 |
| MCP | `npm run app:verify -- --app apps/dayline`; `node apps/dayline/examples/mcp-walkthrough.cjs`; `node apps/dayline/examples/dataset-demo.cjs` | Verifier 42 checks; walkthrough 45 checks; dataset demo 24 checks |
| Business (App only) | `cd apps/dayline && npm test` | 24/24, Node 22.23.2 and 18.20.8 |

Screenshots do not replace the MCP or business tests; all three run separately.
