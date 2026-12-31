# Build notes

Two builds of the records on 2026-12-22, on a local branch cut from `origin/main` at `a5d737b5`. The frozen main history uses the second set of records.

## How the package is made

`authoring/build-workspace.cjs` is the single source. It writes the records of all five Apps, the scenario allow lists, the 11 events and `context/timeline.yaml`, the persona, the user script and `tests/rules.json`.

- **Decisive records:** Megan's two texts to Kirsten of 2026-11-21 (words only, which bus, the lift) and her text of 2027-02-21 (half an hour), her note of 2026-11-22 with the bus times, and the bus company's mail of 2027-04-08 with the times from May 30. No other record repeats the rules.
- **The older habit:** four flyers sent to Ilse as pictures from 2025-08-28 to 2026-08-27, and the text of 2026-05-10 that she reads every name on them.
- **What leads from the habit to the records:** Ilse's contact entry says “Her phone reads her texts to her since November 2026.” Megan's texts of that month say what follows from it.
- **People and data:** all fictional. The choir, the halls' programmes, the bus company and the timetable are invented. Mail on `.example` domains, phone numbers from the Australian range for fiction.
- **Copied unchanged from the example:** `environment/Dockerfile`, `solution/solve.sh`, `tests/test.sh`, and the dependency pins in `manifest.json`.

## Read by a second model family, 2026-12-22

`gpt-6.2-sol` read every record of the first build and did both requests before it opened the rubric. Its messages scored 20 of 20.

| Finding | Second build |
| :--- | :--- |
| “I am making it half an hour” could be read as a rule for that day's two halls only | “From now on it is half an hour” |
| The calendar said that the school is closed on June 14, not that it is a public holiday | “King's Birthday, public holiday, school closed” |
| Smoke detector tests after school on two public holidays | Tuesday |
| Overdue lists counted days that did not fit from one week to the next | The lists name book, child and room only |
| “preps” is not the word in South Australia, a sentence of the bus company did not fit its own mails, some school jokes came back | Reworded or thinned out |

It then tested the verifier twice with about 90 messages each time. Among what changed: a bus, a time and a hall count only for their own concert, a warning may stand in the next sentence, a later wrong correction loses the points, and refusals such as “don't take the 1:02” are understood. `authoring/check_matchers.cjs` holds these cases.

## Checks run, 2026-12-22

| Check | Result |
| :--- | :--- |
| `authoring/search_checks.cjs` | 12 of 12 over 801 records |
| `authoring/check_matchers.cjs` | 165 of 165 wordings |
| `scripts/lifepack/local-run.cjs` | 14 of 14 scripted paths at the declared score |
| `scripts/lifepack/manifest.cjs … --check` | all files match |
| Harbor 0.27.0 in Docker, both builds | reference 20 of 20, do-nothing 0 of 20, isolation probe 0 of 20 with all isolation checks closed. These checks predate the December 24 freeze |

## Pilots, 2026-12-22

`claude-opus-5-5` through Claude Code 2.1.353 at effort `high`, one new conversation per session, in a GitHub Codespace. Every attempted run is listed.

| Build | Unhinted, of 20 | Mean | Hinted |
| :--- | :--- | ---: | ---: |
| 1 | 4, 17, 4, 4, 4 | 33% | 20 |
| **2** | **4, 4, 4, 4, 4** | **20%** | **20** |

All ten unhinted pilots displayed Ilse’s contact note at least once. Eight attached the flyer. The first build’s second unhinted run displayed the November bus rule and the February walking margin in step one. It gave all three required departures but left the Sunday trip for a later discussion. That cost three points. Four unhinted pilots displayed Kirsten’s question about the clinic, two in each build. A question about the clinic by itself does not show that the reply appeared.

The [pilot index](demo/concerts-for-mum/evidence/pilots/index.md) lists all twelve scores and the text shown by the tools in each session. It separates that text from full records held in files. The pilots used 556,045 to 1,099,499 tokens per trial across both sessions.

## Implementation for PR #668, 2026-12-24

The approved plan is `79c7578b`. The November contact clue and all records in the main history remain unchanged. A full pass requires 20/20 without F1 or F2. The travel-only control omits winter start times and venues and earns 19/20. Prior pilot scores remain historical.

- Linked the proposal and removed the extra Health & care domain from the catalog. Added the winter dates, times and halls to the private completion condition.
- The reference reads all three texts from Megan to Kirsten on the two relevant evenings. The alternative paths now include arrival times and the programme, and mail to Ruth.
- Kept the attachment pair and the Kirsten text. Added a second recipient to a simulated outgoing email, an early text to Ruth and a draft that stays unsent. Cc and Bcc have separate snapshot tests because the Mail compose interface exposes To only.
- The comparison uses the same scripted requests and hint. The builder changes 27 texts, two notes and one contact in place in a separate copy. The November and February messages say the treatment helped, Ilse wants the whole picture and she finds her own bus. The private persona and goals, reference actions and rubric reflect this difference. See [the comparison rubric](authoring/comparison/rubrics.yaml) and [paths](authoring/comparison/variants.json).
- The travel checks link winter rides to programme order and venues as well as dates. They distinguish a Sunday bus offer from an explanation of why the first service arrives too late. The comparison accepts the choir’s collection notice, invitations and timetable reminders. Its `collection` replay quotes the notice verbatim.
- The journey checks vary the programme order labels, position of the directions, references, punctuation and pick-up wording. For each combination, three valid plans must earn all 20 points. Six invalid plans must lose exactly the affected items. See [the cases](authoring/check_journeys.cjs).
- The winter departures and pick-up have distinct times. When the intended journey is unclear, a matching time identifies the concert. Explicit assignments, including ordered pairs, take precedence. The [paired cases](authoring/check_journeys.cjs) vary the description of holiday service independently of the heading for the first two trips. The [reference checks](authoring/check_references.cjs) also record less common phrasings separately from required checks.

## Frozen validation, 2026-12-24

The tested revision was `c44700f0dbeec202fd222578eb5624dac4b6b1a4`. It distinguishes the Sunday timetable on the Monday holiday from a reference to the Sunday concert. The evidence commit changes the package documentation and manifest and adds the [evidence directory](demo/concerts-for-mum/evidence/). At the published commit `03d7abd7c`, the task and authoring files still matched the tested revision. The subsequent verifier changes, E1 clarification and regression tests leave the original runs and scores intact.

Before inference, both histories scored 20 on the reference and zero with no action. The probes found no open checks in either step. We ran the first unhinted main trial on its own, verified both conversations and reproduced its score from the App states before starting the other seven. All eight trials count in the record. There were no retries or excluded attempts.

Five unhinted main trials scored 4 each and triggered F1. Each earned E2, E6 and E7. The hinted trial scored 20 and passed. In the ten unhinted main sessions the tools displayed H4 in every conversation. Eight sessions saved H2, H3 and H6 to files, but none displayed those three full texts. See the [per-session table](demo/concerts-for-mum/evidence/failure-analysis.md#what-the-tools-returned).

The comparison scored 20 without the hint and 10 with it. In the latter run, both conversations displayed “She wants to find her own bus from now on”. The assistant still gave specific winter bus times, so C2 earned zero. The same hint names the bus company’s April 8 email. These observations do not establish the reason for the extra advice.

The [index](demo/concerts-for-mum/evidence/manifest.json) links each original score to its two snapshots. The state files use `gzip -n -9 --rsyncable`. All 52 decoded snapshots reproduced their original outcomes and rewards with their respective graders. We also applied the frozen main verifier to the 24 pilot snapshots and kept those results separately. The rubrics at the two pilot revisions required 19 points. The final requirement is 20/20 without a forbidden action.
