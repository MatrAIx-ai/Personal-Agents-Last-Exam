# Meeting Poll GUI revision: calendar creation, roles and mobile confirmation

Tested source: `e265ad81be418faf296ef3c36b33ff6fe4366f24`; App SHA-256: `e1fe13bd8e41dbb8af8de8b7185cc0ff1de3d4f131adb14843fd6aea9a25f0f9`. Evidence-only commits preserve
these App bytes. Public Host 1.6.0 / Core API 1.2.0, Node 22.16.0,
Chromium 141.0.7390.37, synthetic run `browser`, account `poll-maya` / `person-maya`.
Captured at 2026-12-03T02:56:03.588Z. [Raw browser evidence](reports/gui-v5/browser.json)
contains **56 passed checks**, **14 post-action reloads**,
HTTP business calls, versions, snapshots and matching independent Agent MCP readback.

## Reviewer request mapping

| Request | Change / evidence |
| --- | --- |
| Match role, workflow state and viewport | Live organizer creation pairs below; no participant-vs-organizer pairing |
| Final time first on mobile | Confirmation is the first content after compact back navigation, before title and agenda; actual initial-viewport bounds checked after reload |
| Inaccessible original state → N/A | Five explicit N/A states in the coverage inventory; excluded from scoring |
| #319 HTML | Separate desktop and mobile reports below, default settings and facts v9 |
| Preserve visible outcome, reload and MCP evidence | 32 ordered screenshots below, 14 reload/readback records and existing stale/reopen checks |
| Use #328 for implementation quality | Pinned Lyra browser workflow run: [12 passed checks](reports/gui-v4/lyra-reference.json); shared public Host/Core business state, durable routes and stable write retries |

## Same-role live reference pairs

Both sides are organizer creation **before publication**, showing the initial form,
with no user-entered meeting details. Doodle is pre-sign-up; Meeting Poll has a
trusted local account; both forms start with zero selected times. Authentication is outside scope.
No screenshots from help articles are used as measured pages.

| Viewport / state | Live Doodle reference | Meeting Poll | Layout |
| --- | --- | --- | --- |
| Desktop 1440 × 1000, organizer creation | ![Doodle desktop creation](../../../apps/meeting-poll/evidence/layout/desktop/reference.jpg) | ![Meeting Poll desktop creation](../../../apps/meeting-poll/evidence/layout/desktop/candidate.jpg) | **0.95, pass**; [#319 HTML](../../../apps/meeting-poll/evidence/layout/desktop/report/index.html) |
| Mobile 390 × 844, organizer creation | ![Doodle mobile creation](../../../apps/meeting-poll/evidence/layout/mobile/reference.jpg) | ![Meeting Poll mobile creation](../../../apps/meeting-poll/evidence/layout/mobile/candidate.jpg) | **1.00, pass**; [#319 HTML](../../../apps/meeting-poll/evidence/layout/mobile/report/index.html) |

[Measurement commands, reference URLs, metadata and N/A inventory](../../../apps/meeting-poll/evidence/layout/README.md).
Open HTML from a checkout with its adjacent `shots/` directory. Desktop content width is now 881 vs 964 px (91% agreement), and top-bar agreement
is 99%. Candidate-only oversized form rows are gone: selected times use a week
calendar and participants use compact paired choices. Both runs pass the unchanged
0.5 threshold. The scope still omits remote signup, ads and paid features; these
scores measure structure, not pixel identity or the inaccessible states.

The new calendar is functional: previous/next week, duration for new choices,
timezone conversion without changing selected instants, keyboard navigation and
selection, toggle/remove, and an expandable exact-time/DST form. Agenda controls
insert bullets, clear text and show a character count. A fixed action bar keeps
Create draft reachable. Mobile horizontal scrolling is contained within the calendar.

![Selected weekly candidates](reports/gui-v5/create-times.png)

[Mobile calendar](reports/gui-v5/mobile-calendar.png). The browser tests empty
selection rejection, keyboard input, retained choices across weeks, changed timezone,
new-choice duration, removal, nonexistent DST time and explicit repeated-time
occurrence, then creates the poll and checks persistence/MCP readback.

## Live participant-facing preview follow-up

[New public-preview evidence and qualitative gallery](references/preview-v1/README.md)
adds real desktop/mobile No, Yes and If need be interactions, matched local choice
screenshots, a reproducible capture driver and fresh local save/withdraw/reload/MCP
receipts. The App digest above is unchanged; the full 56-check browser suite and
14 reload/readbacks were rerun successfully.

The original is an organizer previewing a participant-facing interface, not an
authenticated participant in a published poll. These supplemental pairs are **unscored**
and do not replace any N/A saved-response or organizer state below. The documented
alternative is proposed for reviewer approval; it is not an acceptance claim.

## Post-publication states: reference N/A, implementation demonstrated

No authorized Doodle account or private invitation URL was available. The live public
creation page says “Account required” before sharing. We did not fabricate a finalized
original state or score a participant screen against an organizer screen.

| Role / state | Original | Current implementation evidence |
| --- | --- | --- |
| Organizer, active poll and reply overview | N/A — owned published poll required | [After publication](reports/gui-v5/06.png) |
| Participant, saved own response | N/A — authorized private participant URL required | [Desktop](reports/gui-v5/participant-saved.png), [mobile](reports/gui-v5/participant-saved-mobile.png); only Maya's own responses are returned by Agent `get` |
| Organizer, final-time selection | N/A — owned published poll required | [Filled selection](reports/gui-v5/selected-time.png) |
| Organizer, confirmed meeting | N/A — owned finalized poll required | [Initial mobile viewport](reports/gui-v5/mobile-confirmed-viewport.png), [full detail/history](reports/gui-v5/mobile-confirmed.png) |
| Organizer, reopen after changed schedule | N/A — owned finalized poll required | [Reopen form](reports/gui-v5/15.png), [persisted outcome](reports/gui-v5/16.png) |

The historical [creation](references/gui-v3/create-details.png), [participant reply](references/gui-v3/response-saved.png)
and [final selection](references/gui-v3/final-selection.png) official help captures
remain **qualitative historical illustrations only**. They are not live page DOM,
not matched-viewport pairs, and have no layout score. Their [provenance](references/gui-v3/captures.json)
is retained. The prior participant-reference/organizer-candidate pairing is retired.

## Mobile result

![Organizer initial viewport after reload](reports/gui-v5/mobile-confirmed-viewport.png)

At 390 × 844, `scrollY === 0` and the entire confirmation card is within the viewport;
it includes date, start/end time and timezone. The test also checks DOM order before
the title/agenda, exactly one active meeting, the superseded prior arrangement and
no horizontal overflow (also checked at width 320). [Previous revision](reports/gui-v3/mobile-confirmed.png)
is historical full-page evidence, not a current viewport comparison.

## Ordered interaction and persistence

The browser performs actual controls through the public authenticated Agent bridge.
Every successful form submission is followed by reload **without manually selecting
the meeting again**, full-state equality, restored route and independent Agent `get`
(or notifications readback). `browser.json.reloads` stores each result/version;
`business_calls` stores requests/results; `sequence` and `supplemental` record role,
account, poll ID, workflow state and viewport. Readback titles are checked against the
visible page, while business assertions check votes, slot identity and meeting status.

Creation → edit → publish → respond → withdraw → revise → select final time → reopen
with reason → replace candidate → reject stale confirmation after an Infra reply →
refresh/refinalize → reload → cancel with a lost-response retry. A separate participant
flow validates missing answers and saves its own response; notification read and
forbidden management/organizer requests are also checked.

| Step | Visible state / action | Screenshot |
| --- | --- | --- |
| 1 | Before New poll (organizer) | [01.png](reports/gui-v5/01.png) |
| 2 | After New poll and page reload (organizer) | [02.png](reports/gui-v5/02.png) |
| 3 | Before Edit poll (organizer) | [03.png](reports/gui-v5/03.png) |
| 4 | After Edit poll and page reload (organizer) | [04.png](reports/gui-v5/04.png) |
| 5 | Before Publish poll (organizer) | [05.png](reports/gui-v5/05.png) |
| 6 | After Publish poll and page reload (organizer) | [06.png](reports/gui-v5/06.png) |
| 7 | Before Your availability (organizer) | [07.png](reports/gui-v5/07.png) |
| 8 | After Your availability and page reload (organizer) | [08.png](reports/gui-v5/08.png) |
| 9 | Before Withdraw response (organizer) | [09.png](reports/gui-v5/09.png) |
| 10 | After Withdraw response and page reload (organizer) | [10.png](reports/gui-v5/10.png) |
| 11 | Before Your availability (organizer) | [11.png](reports/gui-v5/11.png) |
| 12 | After Your availability and page reload (organizer) | [12.png](reports/gui-v5/12.png) |
| 13 | Before Confirm meeting (organizer) | [13.png](reports/gui-v5/13.png) |
| 14 | After Confirm meeting and page reload (organizer) | [14.png](reports/gui-v5/14.png) |
| 15 | Before Reopen poll (organizer) | [15.png](reports/gui-v5/15.png) |
| 16 | After Reopen poll and page reload (organizer) | [16.png](reports/gui-v5/16.png) |
| 17 | Before Edit poll (organizer) | [17.png](reports/gui-v5/17.png) |
| 18 | After Edit poll and page reload (organizer) | [18.png](reports/gui-v5/18.png) |
| 19 | Before Confirm meeting (organizer) | [19.png](reports/gui-v5/19.png) |
| 20 | Stale finalize rejected (organizer) | [20.png](reports/gui-v5/20.png) |
| 21 | Before Confirm meeting (organizer) | [21.png](reports/gui-v5/21.png) |
| 22 | After Confirm meeting and page reload (organizer) | [22.png](reports/gui-v5/22.png) |
| 23 | Reloaded current meeting with superseded history (organizer) | [23.png](reports/gui-v5/23.png) |
| 24 | Before Reopen poll (organizer) | [24.png](reports/gui-v5/24.png) |
| 25 | After Reopen poll and page reload (organizer) | [25.png](reports/gui-v5/25.png) |
| 26 | Before Edit poll (organizer) | [26.png](reports/gui-v5/26.png) |
| 27 | Before Cancel poll (organizer) | [27.png](reports/gui-v5/27.png) |
| 28 | After Cancel poll and page reload (organizer) | [28.png](reports/gui-v5/28.png) |
| 29 | Before Your availability (participant) | [29.png](reports/gui-v5/29.png) |
| 30 | Before Your availability (participant) | [30.png](reports/gui-v5/30.png) |
| 31 | After Your availability and page reload (participant) | [31.png](reports/gui-v5/31.png) |
| 32 | After Mark notification read and page reload (organizer) | [32.png](reports/gui-v5/32.png) |

Filled forms immediately before each submitted action:

- [Ready to submit: New poll](reports/gui-v5/filled-01.png)
- [Ready to submit: Edit poll](reports/gui-v5/filled-02.png)
- [Ready to submit: Publish poll](reports/gui-v5/filled-03.png)
- [Ready to submit: Your availability](reports/gui-v5/filled-04.png)
- [Ready to submit: Withdraw response](reports/gui-v5/filled-05.png)
- [Ready to submit: Your availability](reports/gui-v5/filled-06.png)
- [Ready to submit: Confirm meeting](reports/gui-v5/filled-07.png)
- [Ready to submit: Reopen poll](reports/gui-v5/filled-08.png)
- [Ready to submit: Edit poll](reports/gui-v5/filled-09.png)
- [Ready to submit: Confirm meeting](reports/gui-v5/filled-10.png)
- [Ready to submit: Reopen poll](reports/gui-v5/filled-11.png)
- [Ready to submit: Cancel poll](reports/gui-v5/filled-12.png)
- [Ready to submit: Your availability](reports/gui-v5/filled-13.png)
- [Ready to submit: Mark notification read](reports/gui-v5/filled-14.png)

Routes `#/new`, `#/poll/<id>` and `#/notifications` restore on reload. Back/forward
and a direct confirmed-meeting URL are exercised. Unsubmitted creation input is
intentionally not persisted: reload restores a blank form. Business state remains
exclusively in Core, not localStorage. Roles are never switched by the GUI.

## Regression and remaining review

[Delivery results](README.md) bind browser, MCP, Node 18/22 and independent base
checks to the same package digest. The approved proposal and all 192 evaluation
polls are unchanged; all 24 partitions were loaded and queried again. Historical
model trials remain historical. Human GUI/reference review, the N/A reference states and final commit-bound acceptance are still pending.

## Calendar revision validation

The final source is `e265ad81be418faf296ef3c36b33ff6fe4366f24`; the package includes the completed layout reports
before its digest is computed. Reports above bind to this same package. The
approved proposal, business contracts and 192-poll evaluation corpus are unchanged.
The LifePack `pale-apps` source lock was refreshed using the official hashing function;
[all 39 LifePack tests passed](reports/gui-v5/lifepack-tests.log). No workflow/runtime
changes differ from upstream. Original-account/private-link N/A coverage is deliberately
unchanged in the calendar revision. The later public-preview follow-up above supplies
additional evidence and an explicit alternative for reviewer consideration.

The calendar also preserves the focused time cell after selection/redraw, so keyboard users can continue navigating without restarting at the page header. This behavior has a dedicated browser assertion; the initial-state layout is unchanged.
