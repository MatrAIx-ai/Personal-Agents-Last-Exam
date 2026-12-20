# Live Doodle layout comparison

This uses the unmodified facts-v9 extractor and report generator from PR #319,
revision `ceac187caad5668223c80d529b6cb5cca6a16b8a`. This is structural evidence,
not application acceptance. Exact tested source commit and final package digest
are recorded in the [delivery index](../../../../docs/evidence/meeting-poll/README.md).

The measured pair is **organizer → unpublished, empty creation form**, at the same
viewport on both sides. Reference: https://doodle.com/meeting/organize/groups .
It is publicly accessible before sign-up. We did not create an account, publish a
poll or send invitations. The consent overlay was dismissed before measuring.
The application uses its trusted synthetic `poll-maya` / `person-maya` account;
Doodle's pre-publication organizer is unauthenticated. Account creation is outside
our approved scope; the comparison concerns the scheduling form, not authentication.

| Run | Viewport | Facts and screenshots | #319 self-contained HTML |
| --- | --- | --- | --- |
| Desktop | 1440 × 1000 | [Reference](desktop/reference.json), [candidate](desktop/candidate.json), [score](desktop/layout-compare.txt) | [Open from checkout](desktop/report/index.html) |
| Mobile | 390 × 844 | [Reference](mobile/reference.json), [candidate](mobile/candidate.json), [score](mobile/layout-compare.txt) | [Open from checkout](mobile/report/index.html) |

GitHub displays HTML source; download/checkout the report and open `index.html`
in a browser. Keep each report’s `shots/` directory beside `index.html`; it uses local images and makes no external requests. Desktop and mobile are
separate runs, with the default pass mark 0.5 and ceiling 0.97. No scoring weights,
visibility rules, source classes or reference DOM were changed to alter scores.

## Coverage and justified N/A

| Intended reference state | Role | Coverage |
| --- | --- | --- |
| Create before publication | Organizer | Measured live above |
| Active poll, reply overview | Organizer | N/A: needs an owned published poll and authorized Doodle account |
| Submit/revise availability and saved reply | Participant | N/A: no authorized private participant invitation URL available |
| Select a final time | Organizer | N/A: requires an owned published poll |
| Confirmed meeting | Organizer | N/A: requires an owned finalized poll |
| Reopen after a scheduling change | Organizer | N/A: requires that owned finalized poll |

On 2026-12-03 the public creation page explicitly displayed **Account required**
and **Sign up and share**. These five inaccessible states are omitted from both
measurement lists. They are not assigned scores and are not replaced with login,
help or different-role pages. A failed expected public creation capture must fail
the capture command; never remove it from the measurement set. The old official
help screenshots remain qualitative only, linked separately in the GUI index.
Application screenshots for every workflow and MCP/reload checks remain required.

## Reproduce

Use Node 22, Python 3.9+, Playwright 1.56.1 and Chromium 141.0.7390.37.
Public Host 1.6.0, Core API 1.2.0; fresh synthetic run `layout`, sandbox profile.
Browser timezone is America/Los_Angeles, device scale factor 1, settle 1200 ms.
The exact UTC capture time, browser version, roles and URLs are in
[captures.json](captures.json). Ephemeral port/access credentials are not retained.
No MHTML or account data was collected. Screenshots and URLs were inspected before
submission. Reference pages can evolve; retained facts reproduce the submitted scores.

Fetch `SKILL.md` and `scripts/{layout_facts,layout_compare,layout_report}.py` from
the pinned revision above into a directory outside the App. From repository root:

```sh
LAYOUT_TOOL_ROOT=/path/to/gui-layout-compare node apps/meeting-poll/tests/layout.cjs
python3 /path/to/gui-layout-compare/scripts/layout_compare.py apps/meeting-poll/evidence/layout/desktop/reference.json apps/meeting-poll/evidence/layout/desktop/candidate.json --title 'Meeting Poll / Doodle — desktop organizer creation' > apps/meeting-poll/evidence/layout/desktop/layout-compare.txt
python3 /path/to/gui-layout-compare/scripts/layout_compare.py apps/meeting-poll/evidence/layout/mobile/reference.json apps/meeting-poll/evidence/layout/mobile/candidate.json --title 'Meeting Poll / Doodle — mobile organizer creation' > apps/meeting-poll/evidence/layout/mobile/layout-compare.txt
```

The capture script executes the exported FACTS function on the live pages and
uses the same screenshot settings as the skill's `shoot`: JPEG quality 70,
viewport width, and height capped at 2400 px. It authenticates through the public
Host before opening `#/new`. Business data never resides in browser storage.

## Intentional differences

Meeting Poll omits remote login, Google conferencing, advertising and paid upgrade
controls. It creates an app-local draft before publishing invitations. Candidate times now
use a functional week calendar with duration, timezone, previous/next week, keyboard
selection and removal. An expandable exact-time form supports other times and
explicit daylight-saving occurrence selection. The bounded app requires 2–12
known participants and a reply deadline. Participants use compact paired choices
rather than oversized full-width rows. Agenda controls insert bullets or clear text. These controls remain
functional rather than decorative copies. Differences in content width and detected
form rows are reported by the unmodified tool; no score substitutes for testing.

## Calendar revision result

Desktop **0.95 → pass**, mobile **1.00 → pass**, both at the unchanged 0.5 threshold.
The old desktop result was 0.42. The calendar distributes time choices across the
content area, and compact participant choices remove the oversized form-list
structure. Desktop content width is now 881 px versus the reference's 964 px;
top bars are 88 versus 89 px. These are structural scores, not pixel identity or
coverage of the N/A states. The latest screenshots, facts and HTML replace the
previous creation measurements; earlier artifacts remain in Git history.
