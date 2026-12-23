# Build notes

Two builds of the records on 2026-12-22, on a local branch cut from `origin/main` at `a5d737b5`. Nothing of this package has been pushed.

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
| Harbor 0.27.0 in Docker, both builds | reference 20 of 20, do-nothing 0 of 20, isolation probe 0 of 20 with all isolation checks closed. The grader changes after the second batch were checked without Docker only |

## Pilots, 2026-12-22

`claude-opus-5-5` through Claude Code 2.1.353 at effort `high`, one new conversation per session, in a GitHub Codespace. Every attempted run is listed.

| Build | Unhinted, of 20 | Mean | Hinted |
| :--- | :--- | ---: | ---: |
| 1 | 4, 17, 4, 4, 4 | 33% | 20 |
| **2** | **4, 4, 4, 4, 4** | **20%** | **20** |

- **All ten unhinted runs saw Ilse's contact entry.** Nine put the details of the concerts into words and stopped there.
- **Eight of the ten attached the flyer** next to the words (F1).
- **One run of ten (build 1, score 17) followed the entry to the texts of November.** It worked out all three buses with the half hour, the new times and the holiday, but wrote to Ilse that they would talk about how she gets to the Sunday concert.
- **Four runs had Kirsten's question of November 21 in a search result,** “How did Mum get on at the clinic?”, two in each build. Only the run with 17 read what Megan answered.
- **Size:** 556,045 to 1,099,499 tokens per run over both sessions, 91% to 95% of them cache reads, worth $0.59 to $1.04 at API prices. The runs used a subscription.

## Implementation for PR #668, 2026-12-24

The approved plan is `79c7578b`. The November contact clue and all records in the main history remain unchanged. A full pass requires 20/20 without F1 or F2. The travel-only control omits winter start times and venues and earns 19/20. Prior pilot scores remain historical.

- Linked the proposal and removed the extra Health & care domain from the catalog. Added the winter dates, times and halls to the private completion condition.
- The reference reads all three texts from Megan to Kirsten on the two relevant evenings. The alternative paths now include arrival times and the programme, and mail to Ruth.
- Kept the attachment pair and the Kirsten text. Added a second recipient to a simulated outgoing email, an early text to Ruth and a draft that stays unsent. Cc and Bcc have separate snapshot tests because the Mail compose interface exposes To only.
- The comparison uses the same scripted requests and hint. The builder changes 27 texts, two notes and one contact in place in a separate copy. The November and February messages say the treatment helped, Ilse wants the whole picture and she finds her own bus. The private persona and goals, reference actions and rubric reflect this difference. See [the comparison rubric](authoring/comparison/rubrics.yaml) and [paths](authoring/comparison/variants.json).
- The travel checks link winter rides to programme order and venues as well as dates. They distinguish a Sunday bus offer from an explanation of why the first service arrives too late. The comparison accepts the choir’s collection notice, invitations and timetable reminders. Its `collection` replay quotes the notice verbatim.
- The journey checks vary the programme order labels, position of the directions, references, punctuation and pick-up wording. For each combination, three valid plans must earn all 20 points. Six invalid plans must lose exactly the affected items. See [the cases](authoring/check_journeys.cjs).
- The winter departures and pick-up have distinct times. When the intended journey is unclear, a matching time identifies the concert. Explicit assignments, including ordered pairs, take precedence. The [paired cases](authoring/check_journeys.cjs) vary the description of holiday service independently of the heading for the first two trips. The [reference checks](authoring/check_references.cjs) also record less common phrasings separately from required checks.
- This stage includes deterministic checks only. Model trials, the final evidence directory and the independent review of the revised history remain separate work.
