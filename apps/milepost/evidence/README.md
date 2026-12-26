# Browser workflow evidence

[Machine report](web/report.json) · 48 checks · 26 screenshots · Chromium 141.0.7390.37.
The run used App commit `707dbfd8c7da72fd293351e07dbfdc79d8673286` and the Web Host from main `a5d737b`.
The report records the exact Host revision and the App content digest excluding this evidence directory.
The browser ran in Tokyo and the student accounts in New York. All data are synthetic.

Run `node apps/milepost/tests/web.browser.cjs --out /tmp/milepost-replay` from a compatible host with Playwright installed.
The runner writes a new report without updating these files. It checks lost replies, concurrent changes, MCP readback,
role restrictions, direct URLs and narrow viewports. Each fixture starts with its own disposable run.
The two full student fixtures and the minimal seed all reopen every navigation route at mobile width.

| Fixture | Viewport | Action | Observed |
|---|---|---|---|
| daniel | 1280 × 900 | [Open overview](web/daniel-desktop-01-overview.png) | Upcoming assessments, skill levels and rules |
| daniel | 1280 × 900 | [Browse units](web/daniel-desktop-02-skills.png) | Skills and their last practice dates |
| daniel | 1280 × 900 | [Report future practice](web/daniel-desktop-03-future.png) | Refused |
| daniel | 1280 × 900 | [Submit and reload](web/daniel-desktop-04-logged.png) | Recorded practice is removable |
| daniel | 1280 × 900 | [Submit an overlapping session](web/daniel-desktop-05-overlap-session.png) | The practice log is unchanged |
| daniel | 1280 × 900 | [Open study plan](web/daniel-desktop-06-plan.png) | History is read only and planned blocks are editable |
| daniel | 1280 × 900 | [Try a past start](web/daniel-desktop-07-past-start.png) | Only future study time is accepted |
| daniel | 1280 × 900 | [Add block](web/daniel-desktop-08-planned.png) | Targets projected for the chosen assessment |
| daniel | 1280 × 900 | [Try an overlapping block](web/daniel-desktop-09-overlap-block.png) | The shared plan still has a single new block |
| daniel | 1280 × 900 | [Choose a past test](web/daniel-desktop-10-past.png) | Past tests cannot be projected |
| daniel | 1280 × 900 | [Remove a changed block](web/daniel-desktop-11-stale.png) | The stale write is rejected |
| daniel | 1280 × 900 | [Remove last planned block](web/daniel-desktop-12-empty.png) | No upcoming blocks |
| daniel | 390 × 844 | [Open Overview](web/daniel-mobile-13-overview.png) | Mobile view |
| daniel | 390 × 844 | [Open Skills](web/daniel-mobile-14-skills.png) | Mobile view |
| daniel | 390 × 844 | [Open Practice](web/daniel-mobile-15-practice.png) | Mobile view |
| daniel | 390 × 844 | [Open Study plan](web/daniel-mobile-16-study-plan.png) | Mobile view |
| maya | 1280 × 900 | [Open Maya’s overview](web/maya-desktop-01-overview.png) | Evening hours and her own mastery levels |
| maya | 1280 × 900 | [Add an evening block after DST begins](web/maya-desktop-02-evening.png) | Student-local time retained after save |
| maya | 390 × 844 | [Open Overview](web/maya-mobile-03-overview.png) | Mobile view |
| maya | 390 × 844 | [Open Skills](web/maya-mobile-04-skills.png) | Mobile view |
| maya | 390 × 844 | [Open Practice](web/maya-mobile-05-practice.png) | Mobile view |
| maya | 390 × 844 | [Open Study plan](web/maya-mobile-06-study-plan.png) | Mobile view |
| minimal | 390 × 844 | [Open Overview](web/minimal-mobile-01-overview.png) | Mobile view |
| minimal | 390 × 844 | [Open Skills](web/minimal-mobile-02-skills.png) | Mobile view |
| minimal | 390 × 844 | [Open Practice](web/minimal-mobile-03-practice.png) | Mobile view |
| minimal | 390 × 844 | [Open Study plan](web/minimal-mobile-04-study-plan.png) | Mobile view |

## Separate layout review pending

These captures establish local behavior only. Matching authorized Khan Academy reference views and
the per-route layout comparison reports are outstanding. Capture equivalent states using synthetic data
in an authorized account, record the viewport and source, and request a reviewer decision for routes
without a counterpart. No layout similarity score has been assigned.
