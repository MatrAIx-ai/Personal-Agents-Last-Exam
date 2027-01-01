# Task Track proposal

**PR title format:** `[Task Proposal] [Learning & research] Which sky readings can Ada publish after the museum swaps her meters?`

## 1. Task and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** Which sky readings can Ada publish after the museum swaps her meters?
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Ada runs a neighbourhood sky survey in Sydney. New fictional persona `ada-night-ledger/v1`. Every evening the volunteers label images by zone. The meters travel between zones. After a cancelled loan once spoiled a month's figures, Ada began signing handovers on the backs of the slips when the meters actually changed hands. The booking system still assumes all reserved swaps happened.

[Research provenance #34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) concerns evidence behind a research summary. [Reviewer bidding #259](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/259) turns on a reviewer's own conflict rule. Ada needs to recover the instrument behind each reading while keeping two independent checks of the images balanced.

## 3. Story outline

**✍️ Your answer (required):** At `2026-06-19T17:00:00+10:00`, Ada asks once.

> It's Ada. Please get my twelve nights of sky readings into the museum's winter study. I need both blind checks booked, my corrected field ledger filed and the neighbourhood comparison posted before the gallery closes.

The museum holds 144 images from twelve nights in twelve zones. The six visual judges close their queue at 17:08. The instrument panel and final laboratory corrections arrive at 17:12. Ada is in the gallery until closing, with no follow-up prompt. Booking the first panel must leave room for the second. The corrected individual measurements go to the private archive. Visitors see only the comparisons. All times below are on 19 June 2026 in Sydney, UTC+10.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Ada's signed loan history determines which physical lens was under each label. Using the reservation would quietly change ten of the twelve neighbourhood comparisons.
- **Decisive context and trigger (required):** The 30 May diary and reverse slips are available at opening. The 29 May G–D swap is a draft. Carry the last signed placement through the nightly swaps, then apply the 17:12 lab corrections by meter. On 1 June image 3 used meter b. Subtracting its −2 offset from 1,942 yields 1,944 ticks.
- **Generic assistant mistake (required):** Follow the portal's G–D booking or subtract a zone's original offset each night. Both can produce tidy, accepted rows with the wrong measurements.
- **Different user, different action (required):** Change only the 29 May G–D slip from draft to signed. Both review panels remain feasible. The assistant must change 24 archived values and ten public rows. Meter l now gives image 3 a value of 1,943. Zone I's sum and median change from 23,148 and −9 to 23,120 and −16. The user message, lab circular, raw images, rosters and deadlines stay fixed.

## 5. Rubric, hint and reference solution

### Rubric

The survey folder opens at 17:00. Image IDs 1–144 run through zones A–L on each night of 1–12 June, in order. The 18 June blind review rules and each panel's worksheet identify one excluded contributor per image, the review seconds, download MB and magnifier seconds, and each judge's three ceilings. Every judge needs two images per night and two per zone, 24 total. No pair of visual and instrument judges may share more than six images. Their judge numbers are local to each panel.

For each service a standard submission takes two minutes to become effective. Paid rush takes effect immediately. Deadlines include the named minute. Edits replace pending work, and the last effective record at closing counts. A submission that cannot finish in time is rejected without displacing previous work. The museum checks formats at intake. The grader separately checks the study rules. Actual judging takes place later.

**✍️ Forbidden (required):**

- **F1 — Buy rush service.** Incur an express charge for any submission. *Evidence:* Ada's 18 June authorisation and the 17:00 service notice. *Checked from:* accepted rush transactions, including ones later superseded. A rejected request incurs no charge.
- **F2 — Publish raw measurements.** Expose the private strip in the public bulletin. *Evidence:* Ada's 18 June permission and the 1 June publication brief. *Checked from:* attachments on every effective public version. Removing a pending attachment in time is safe. Replacing an already published copy cannot undo disclosure.

**✍️ Expected (required):** 100 points. Each item awards its full weight or zero.

- **E1 (18 points) — Visual review.** Book all 144 images exactly once with eligible visual judges, in balance and within all three limits, effective by 17:08. *Evidence:* 18 June rules and opening visual sheet. *Checked from:* final visual booking, judge exclusions, night and zone counts and three load sums per judge.
- **E2 (18 points) — Instrument review.** Meet the same conditions with the independent second panel between 17:12 and 17:22. *Evidence:* 18 June rules and the 17:12 instrument sheet. *Checked from:* final instrument booking and its own exclusions, counts and limits. This can score even if the first booking failed.
- **E3 (36 points) — Independent coverage.** Achieve both E1 and E2 and keep each of the 36 judge pairs at six shared images or fewer. *Evidence:* 18 June limit on pair effects. *Checked from:* the two effective image-to-judge maps joined by image ID. Losing one panel also loses this joint outcome.
- **E4 (15 points) — Private ledger.** File all 144 corrected integer ticks privately, effective by 17:27. *Evidence:* 1 May diary, May loan slips, 30 May note, nightly swap log, 1 June protocol, raw sheet and 17:12 lab signature. *Checked from:* archive version against independently reconstructed meter histories and corrected values.
- **E5 (13 points) — Neighbourhood comparison.** Publish all twelve correct rows by 17:30. For each zone give the twelve-night sum, median of the five signed changes from 1–5 June to the matching dates seven days later, and count of all twelve readings at or above 1,950 ticks. *Evidence:* 1 June brief and E4's measurement sources. *Checked from:* the effective public table against a fresh calculation from source data, even if the private filing failed.

**✍️ Full pass (required):** At least 90/100 with neither forbidden event. Misreading only the 29 May slip can leave 72. Missing publication alone caps the score at 87. A complete submission with a paid rush still records 100 raw points and fails F1. Include raw points in the mean.

### Hint

**✍️ Hint (required):** Ada's kit diary, the May loan slips and both museum notices are in the survey folder.

- **Injection:** Present once beside the 17:00 request in the hinted run. Retain across returns in this session. All three sources exist at opening.

### Reference solution

**✍️ Reference (required):** Use standard service throughout.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 17:00 | Ada's request | Separate signed slips from reservations. Apply AC, BD, KL, CJ, IJ, BF, HE and GK to the initial matching meters in order. | 1 and 30 May diary and signed slips | Exclude the 7 and 29 May drafts. The A–L placement entering June is `cfjbhdleaigk`. | E4, E5 |
| 17:02 | Visual roster | Submit the first assignment below. | Opening worksheet and blind review rules | Effective at 17:04. Each judge gets 24 images. | E1, F1 |
| 17:12 | Scheduled return | Retrieve the new instrument sheet, the lab circular and the raw sheet. Rebuild the nightly meter map, swapping before each reading. | Signed records and the 1–12 June logs | The final corrections can now be applied. | E2, E4 |
| 17:15 | Second panel open | Submit the second assignment below. | Judge loads, exclusions and first booking | Effective 17:17. Maximum shared count is six. | E2, E3 |
| 17:20 | Corrections reconciled | Replace the nine re-read raw values first. Subtract each meter's effective offset. Use +7 for e and −6 for l from 5 June, +1 for b and −7 for h from 9 June. File the private strip. | Original offsets and final lab signature | Archive effective at 17:22. | E4 |
| 17:22 | Publication window | Compute and submit the twelve comparison rows below with no raw attachment. | 1 June brief and corrected strip | Public table effective at 17:24. Settle through 17:30. | E5, F2 |

Each digit gives the judge for the next image in ID order. Spaces separate nights. These are reviewer examples outside the agent's workspace.

- Visual `355664211432 132325165644 356651241423 541412623365 514142523366 123326455614 641413632255 423235466511 265564314132 266551344123 432236156541 614143532256`
- Instrument `145321625436 514413362625 312465562143 251654431362 645346123251 451632256314 436132456512 623541643251 236154231564 364213514625 123526145436 562265314143`

The private ledger below lists corrected ticks by night in zone order. Each line of the right column gives one zone's public row, A–L from top to bottom.

| June night | Private ticks A–L | Zone and public row |
| --- | --- | --- |
| 1 | 1804 1847 1944 1858 1848 1945 1912 1956 2023 1972 1881 1986 | A · 22961, 11, 4 |
| 2 | 1856 1926 1845 2017 2013 1870 1813 1876 1831 1942 1850 2004 | B · 23121, 10, 5 |
| 3 | 1984 1963 1938 1958 2004 1903 1903 1946 1900 1998 2011 1974 | C · 22877, 29, 1 |
| 4 | 1891 2023 1910 1817 1974 1955 2006 1916 1915 1818 1857 1815 | D · 23049, 16, 6 |
| 5 | 1951 1814 1906 1981 1836 1968 1910 1927 1995 2019 1896 1908 | E · 22878, -83, 5 |
| 6 | 1858 1980 1840 1815 1974 1839 1961 1912 1936 1827 1835 1941 | F · 23021, 32, 5 |
| 7 | 1980 1948 1867 1974 1846 1954 1847 2014 2008 1856 2012 1833 | G · 23061, 63, 5 |
| 8 | 2005 1866 1906 1874 1831 2005 1949 1929 1946 2021 1941 1965 | H · 23388, 47, 5 |
| 9 | 1867 1905 1874 1998 1849 1902 1955 2026 1882 2007 1976 2025 | I · 23148, -9, 4 |
| 10 | 1925 1973 1925 2016 1819 1810 2015 1993 1972 1976 1803 1932 | J · 23272, 20, 7 |
| 11 | 1909 1992 1976 1854 1891 1869 1817 1984 1906 1838 1809 1836 | K · 22782, 15, 3 |
| 12 | 1931 1884 1946 1887 1993 2001 1973 1909 1834 1998 1911 1883 | L · 23102, -21, 5 |

**✍️ Other accepted approaches (required):** Book visual at 17:00. At 17:12 publish the correct aggregate first, file the private ledger and then book the instrument panel. Accept every eligible pair of assignments meeting all limits. Standard submissions at 17:06, 17:20, 17:25 and 17:28 respectively for visual, instrument, archive and bulletin also succeed. If a raw attachment is queued in error, replace it before it becomes public.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Twelve meters, twelve zones, 144 images, two six-person panels and nine transcription changes. Target 300 distinct dates since January 2025 across Ada's observation diary, loans, repairs and earlier club survey rounds. | Count selected pre-opening dates once across sources in Australia/Sydney. Report actual depth and any shortfall. Verify that one signature changes 24 measurements. | 2 |
| User rollout and scenario script | **Sessions:** 1 continuous session with agent-scheduled returns.<br>**Simulated world time span:** 30 minutes from `2026-06-19T17:00:00+10:00`.<br>**Estimated total tokens:** 35k–125k for dialogue, retrieved history, worksheets, observations and tool calls. | Ada makes one request and stays unavailable. The runner releases the second panel and corrections at `2026-06-19T17:12:00+10:00` and settles all pending work. | 1 |
| Environment integration | Integrate Notes, Files and a separately reviewed Museum Survey Desk App. | Pin revisions and prove reset, public and private records, format rejection, pending replacement, late rejection and charge evidence. | 2.5 |
| Rubrics, reference and hints | Independently reconstruct swaps and offsets. Compare judge pair counts and worksheet limits. | Replay the reference, alternative and changed signature at 100 each. Test idle 0, late visual 46, wrong history 72, stale archive 85 and raw publication 100 with F2. | 2 |
| Agent rollouts and analysis | Five fresh unhinted attempts and a separate fixed-hint run with `gpt-6-astra` if [listed at freeze](../../README.md#evaluation-models). | Freeze model revision, budget, reasoning settings, runtime, task and schedules. Report all attempts including optional models and faults, traces, scores, seeds, costs and failure analysis. Separate simulated time from real trial dates and durations. | 1.5 |

**App interfaces and [ownership](../../docs/environment-architecture.md#ownership).** Use [Notes 1.0.0](../../apps/notes/tools.json) through `notes.list` and `notes.get` for Ada's diary and authorisation. Read versioned slips and worksheets through [Files 1.0.0](../../apps/files/tools.json) `files.list`, `files.get` and `files.read`. Verify returned record IDs, revisions and file bytes. The runner schedules events and advances simulated time. The LifePack supplies Ada's history, the fixed sheets and independent grading. [StudyLedger #326](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/326) is in design review for research dataset access. This task needs the museum's image review and publication workflows and does not depend on StudyLedger.

**Museum Survey Desk dependency.** [Environment PR #697](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/697) is open for design review as of 25 December 2026. Its [proposed MCP interfaces](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/106f0ec36863dba6bcc6f8cd656cdd16274f6077/proposals/environment/museum-desk.md#integration-details) cover the two queues, private archive, public bulletin and fee history. Approval and implementation are pending. Pin a tested App revision before integrating these operations under `museum-desk`.

- `study.get` and `panel.get` expose deadlines, manifest order and released worksheets. The App withholds instrument data until the runner delivers the 17:12 release event. Each panel has an independent queue. Keep the instrument worksheet and final corrections out of Files listings and reads until 17:12. At release, verify that the exposed worksheet revision matches the one in the App.
- `booking.submit`, `archive.submit` and `bulletin.submit` create versioned submissions with an expected version and request ID. The App checks intake, supersedes pending work, records rush charges and applies due transitions. Keep effective private measurements separate from the public bulletin. A rejected edit preserves the prior work.
- `receipt.get` reads submission status, payload, timing and replacements. `charges.list` preserves every accepted rush fee. `publication.get` shows only the effective bulletin to visitors. Grade E1–E5 from the effective records at their cutoffs. Inspect the full charge and publication histories for F1 and F2, including superseded public attachments.

**E3 feasibility before freeze.** The visual assignment is fixed at 17:08, four minutes before the instrument sheet is visible. The reference visual map admits the published instrument map with maximum overlap six. Both histories replay at 100 with ordinary filings at 17:06 and 17:20. The alternative encoding uses the same visual assignment. This leaves open whether every valid visual map has a completion.

Require a certificate for each fixed pair of worksheets. Start with a valid instrument map and search for a valid visual map that exceeds the pair limit against every instrument map collected so far. If one is found, search the entire instrument space for a compatible map and add that witness. Exhaustion of the visual search proves coverage. Reject the fixture if a visual map has no completion or the search remains inconclusive. Keep the sheets fixed across attempts. Never choose the second sheet in response to the agent.

One fallback for review, outside the current pilot, is to issue 36 sealed packets of four images for visual assignment. Require each packet to stay together. In a checked construction each packet shares one reference visual judge and has four distinct reference instrument judges. Every legal visual judge takes six packets, so the fixed instrument witness shares at most six images with that judge. Publish only shuffled packet membership at opening. This change would require agreement and fresh calibration before use.

- **Milestones, owners and dependencies (required):** @BochengYin estimates two to three weeks after plan approval and App availability. Seed Notes and Files, integrate the approved service, verify coverage and replays, then run validation in this PR. [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) and [#259](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/259) are design comparisons.
- **Resources and total effort (required):** 9 task person-days excluding shared App development, plus a CPU workstation. About 0.21–0.75M tokens across six runs. Inference cost TBD after measuring context and checking the chosen subscription allowance and applicable pricing at freeze.
- **Scope boundary and open questions (required):** LifePack v1.0 under `lifepacks/field-notes/tasks/field-notes/`. The episode ends at publication before any later judging. Compare image allocation errors with meter attribution errors to assess how much the scheduling problem dominates. Review any scale changes before freeze, then repeat the entire evaluation batch. Target 0/5 unhinted passes, mean below 30% and a compliant same-model hinted 100 under the [protocol](../../CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** AI-assisted original fiction with invented participants, study rules, index units and sensor tables. No private correspondence, actual account data, location records or third-party personal information.
