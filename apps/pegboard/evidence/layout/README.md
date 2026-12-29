# Pegboard: layout comparison with the reference product

No layout pair could be measured, so there is no score. The review note on the GUI layout and the repository's `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare` at `main` 43bb3f3, unchanged since a53babc) take the reference side from the live page or an MHTML saved from a live session, and keep a state that only exists behind sign-in as N/A with its reason; a help article about a step is not that step's page. Pegboard's reference product is When I Work, the one the approved plan names, and every page of its web app and of its Android app exists only behind the sign-in of a workplace account:

- When I Work offers no public demo and no interactive tour of the app; its pages open only after signing in to a workplace account.
- Its public help articles show the app in the vendor's own screenshots. Those are the captures of the evidence index ([`../reference/`](../reference/)); they are images, which the tool does not measure (the skill's `references/what-does-not-work.md`), and the articles around them are help pages, not the app's pages.
- No other product's pages stand in for When I Work's: the skill keeps such a pair N/A rather than scoring a substitute.

So every pair of the evidence index is N/A with that reason, beside its screenshots in [`../README.md`](../README.md#layout). No When I Work account was used and nothing was signed in to.

## What was done instead

The pages were laid out after When I Work's screenshots. On a computer a dark menu bar with the sections runs across the top, the week's shifts sit beside the selected shift on white cards over grey, and the primary buttons are green; on a phone a green header runs across the top and the sections are a tab bar at the bottom of the screen, as in its Android app. Ask for cover follows When I Work's Request Shift Drop: on a computer a modal with a title bar, the shift at its top, the coworkers as cards, the message, and the reminder that the shift stays the employee's beside Cancel and the send button; on a phone a full screen under a green bar with the buttons at the bottom. The browser test checks that layout: a menu bar across the top, not a side column; the list beside the selected shift; the tab bar along the bottom of a phone screen; the cover form as a modal on a computer and a full screen on a phone; and no horizontal overflow on a narrow screen.

Pegboard's own pages were measured with the same tool, in the sections and page types the evidence pairs show and at the evidence's window sizes, so that the pairs can be scored if When I Work pages are ever saved as MHTML from a signed-in session (step 2 of the skill, reference side). No such page was saved for this submission.

| Run | Name | Pegboard: state (the step of its pair) | The pair's capture | Measured (UTC, 29 December 2026) | Facts |
| --- | --- | --- | --- | --- | --- |
| computer | `schedule` | Schedule as it opens: the week of my next shift, that shift selected ([cover-refused-01](../README.md#seq-cover-refused)) | [wiw-web-shift-card](../reference/wiw-web-shift-card.jpg) | 18:04:38 | top bar 52 px; 2 columns; cards 1 across, 420 px wide; list rows – |
| computer | `cover` | Ask for cover on Thursday's shift, Kai Moreno chosen and reviewed (the form's own address) ([cover-02](../README.md#seq-cover)) | [wiw-web-drop-choose](../reference/wiw-web-drop-choose.jpg) | 18:04:43 | top bar 52 px; 2 columns; cards 1 across, 420 px wide; list rows – |
| computer | `open` | Schedule, Shifts shown: Open shifts, the first selected ([pickup-refused-01](../README.md#seq-pickup-refused)) | [wiw-web-openshifts](../reference/wiw-web-openshifts.jpg) | 18:04:47 | top bar 52 px; 2 columns; cards 1 across, 420 px wide; list rows 126 px tall |
| computer | `handoffs` | Handoffs, the first request selected ([incoming-declined-01](../README.md#seq-incoming-declined)) | [wiw-web-drop-received](../reference/wiw-web-drop-received.jpg) | 18:04:51 | top bar 52 px; 2 columns; cards 1 across, 420 px wide; list rows – |
| computer | `time-off` | Time off, the first request selected ([time-off-03](../README.md#seq-time-off)) | [wiw-web-time-off-list](../reference/wiw-web-time-off-list.jpg) | 18:04:54 | top bar 52 px; 2 columns; cards 1 across, 420 px wide; list rows – |
| computer | `availability` | Availability ([availability-02](../README.md#seq-availability)) | [wiw-web-availability-add](../reference/wiw-web-availability-add.jpg) | 18:04:58 | top bar 52 px; one column; cards –; list rows 77 px tall |
| phone | `schedule` | Schedule: the list alone, my next shift and my hours first ([phone-01](../README.md#seq-phone)) | [wiw-android-dashboard](../reference/wiw-android-dashboard.jpg) | 18:05:02 | top bar 52 px; one column; cards 1 across, 390 px wide; list rows – |
| phone | `shift` | a tap on my next shift: the shift alone, its actions at the bottom of the screen ([phone-02](../README.md#seq-phone)) | [wiw-android-shift-details](../reference/wiw-android-shift-details.jpg) | 18:05:06 | top bar 52 px; one column; cards –; list rows – |
| phone | `cover` | Ask for cover on Thursday's shift, full screen, Kai Moreno chosen and reviewed ([phone-03](../README.md#seq-phone)) | [wiw-android-drop-choose](../reference/wiw-android-drop-choose.jpg) | 18:05:10 | top bar 154 px; one column; cards –; list rows – |
| phone | `time-off` | Time off, the first request ([phone-11](../README.md#seq-phone)) | [wiw-android-time-off](../reference/wiw-android-time-off.jpg) | 18:05:14 | top bar 52 px; one column; cards –; list rows – |

On a computer the cover form is a modal in the browser's top layer, above the schedule: the tool's facts read the page beneath it, so they equal the schedule's, while the picture shows the form. On a phone the form fills the screen, and its facts are its own.

## What was measured, and how

- **App.** `pegboard` 1.0.0, the package of the commit that holds this file: its digest without `evidence/` is `115caa0a0619e12125094f3c3c308787a0c06dd9d5e2544877b70e557f4edf88`, the same package as the evidence sequences.
- **Host.** The public runtime 1.6.0 Web Host (`runtime/web/server.cjs`) of `main` 43bb3f3 on loopback, started with `node apps/pegboard/examples/web.cjs --runtime runtime --port 4319`, which serves a copy of the package on a fresh copy of the fixture.
- **Run and account** (synthetic): sandbox profile, `fixtures/minimal.json`, account `pegboard-noor` (Noor Haddad, Finch Street Café), clock 2026-11-21T18:00:00-08:00; browser time zone America/Los_Angeles. Each state is reached in a fresh browser session; none of them writes anything (the cover form is measured before it is sent).
- **Browser.** Google Chrome for Testing 158.0.8127.107, headless, through Python Playwright 1.63.0 (`channel="chrome"`); device scale 1; the phone run is a touch window (`is_mobile`, `has_touch`), and the App lays its pages out by the window's width.
- **Window sizes.** 1360x960, the viewport of the evidence sequences, and 390x844, that of the phone sequence.
- **Settle.** 1200 ms, the tool's default, once the state's content has loaded (its `data-loaded` mark, or the list on a phone) and the fonts are ready.
- **Facts.** Version 9, the `FACTS` script of `layout_facts.py` at 43bb3f3 (unchanged since a53babc).

## Commands

```sh
node apps/pegboard/examples/web.cjs --runtime runtime --port 4319      # in a second terminal; prints the access link
cd apps/pegboard/evidence/layout
T=../../../../skills/env/skills/gui-layout-compare/scripts
python3 measure_candidate.py candidate.json shots-app $T --access "http://127.0.0.1:4319/#access=…"
python3 measure_candidate.py candidate-phone.json shots-app-phone $T --access "http://127.0.0.1:4319/#access=…" --phone --width 390 --height 844
```

To score the pairs, the When I Work pages in the same states would be saved from a signed-in session as MHTML (Chrome's "Save as, Webpage, Single File"), kept outside the repository because they hold the account's data, measured with the same names and window sizes, and compared:

```sh
python3 $T/layout_facts.py reference.json --width 1360 --height 960 --shots shots-ref schedule=file:///path/schedule.mhtml cover=file:///path/cover.mhtml open=file:///path/open.mhtml handoffs=file:///path/handoffs.mhtml time-off=file:///path/time-off.mhtml availability=file:///path/availability.mhtml
python3 $T/layout_compare.py reference.json candidate.json > layout-compare.txt   # and report/index.html
```

## Files

- `candidate.json`, `candidate-phone.json`: Pegboard's facts; `shots-app/`, `shots-app-phone/`: the pictures they name.
- `measure_candidate.py`: the script that reaches and measures Pegboard's states.

There is no reference facts file, comparison or report: no reference page could be measured. The facts files hold the loopback address of the local Host only, without its access token, and Pegboard's pages show the fixture's synthetic workplace and people.
