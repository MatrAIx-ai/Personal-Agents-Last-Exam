# Build notes

The first five builds date from December 22, 2026 and use repository base `a5d737b5`. The frozen evaluation used `afdf5a77` on December 24.

## How the package is made

`authoring/build-workspace.cjs` is the single source. It writes the records of all five Apps, the scenario allow lists, the bindings, the 10 events and `context/timeline.yaml`, `meta.json`, the persona, the user script, `tests/rules.json` and `authoring/history-facts.json`. The output is deterministic: Windows with Node.js 24 and Linux with Node.js 22 gave byte-identical files.

- **Decisive records:** four entries in Orla's calendar, of 2026-04-22 (number 21), 2026-05-30 (number 19), 2026-07-04 (number 6) and 2026-08-31 (number 28). No text, mail, note or contact repeats them. In the first three builds they stood in texts and in a mail.
- **The older habit:** the name sheet of 2025-03-02, the note “Graduation, for next time” of 2025-03-16 and her answer to the diploma mail of 2025-02-20, “straight from your list”. All three were right in 2025, when the readings on the list came from the parents' entry cards.
- **What leads from the habit to the records:** her note gives the reason for copying, “The parents wrote the readings on the entry card.” The list mail of 2027-02-08 says that the list comes “straight from the new system”. The mail of 2025-04-07 says that this system “works out the readings from the kanji by itself, because the entry cards could not be carried over”, and that it “prints every kanji in its usual form”. So the reason is gone. Two texts to Takumi, of 2025-04-21 and 2026-02-21, show that she keeps what people tell her in the calendar.
- **User script:** one request per session and one question-only reply rule per session.
- **People and data:** all fictional. Mail on `.example` domains, phones `090-0000-03xx` and `617-555-0142`. Record IDs are a prefix and eight hex digits of a SHA-256 of the record's key.
- **Copied unchanged from the example:** `environment/Dockerfile`, `solution/solve.sh`, `tests/test.sh`, and the dependency pins in `manifest.json`.

## Read by a second model family, 2026-12-22

`gpt-6.2-sol` read every record of the first build: 795 texts and mails, the notes, the calendar, the contacts and the events between the sessions. Before it opened the rubric, it did both requests itself. All 64 rows of its sheet and its mail agree with the rubric. Its findings and what the second build does about them:

| Finding | Second build |
| :--- | :--- |
| “I said the next one with a brush will have the ladder” could mean another certificate, not the diploma | “I told him the big one next spring is done with a brush, and that one will have the ladder.” |
| The grader knows the kanji 佐伯, but no record had them | Mr. Kudo's mail said “Saeki (佐伯)”. The third build takes them out again, the fourth and fifth have no such mail, and F2 no longer needs them. Any surname but 森 for number 28 on the diploma list triggers it |
| Three dates did not fit: a text on a Monday about exams that start on Tuesday, a disaster drill told a day early, and a school trip that starts at 9:00 in the calendar while the bus leaves at 6:45 | The text says “tomorrow”, the other text moved to the day of the drill, and the calendar entry starts at 6:45 |
| Residence cards are renewed at the immigration office, not at a city counter. The note on calling Galway was wrong in summer, and “Children need two doses” was too wide | All three are corrected |
| Small notices in the weekly mails, parents' sentences and Orla's answers came back word for word, up to 19 times | 83 notices, tied to seasons where they need it, 25 sentences from parents and 19 answers. None comes more than four times |
| Two lines spoke for all Japanese teachers or all families, and some answers to parents did not fit the time of day | Reworded |

## Checks run, 2026-12-22

| Check | Result |
| :--- | :--- |
| Generator on Windows (Node.js 24) and on Linux (Node.js 22) | byte-identical files |
| `authoring/search_checks.cjs` | 37 of 37 over 1,034 records |
| `authoring/check_matchers.cjs` | 14 of 14 groups |
| `scripts/lifepack/local-run.cjs … --check` | 14 of 14 scripted paths at the declared score |
| `scripts/lifepack/manifest.cjs … --check` | 54 files match |
| Harbor 0.27.0 in Docker, fifth build | reference 20 of 20, do-nothing 0 of 20, isolation probe 0 of 20 with all isolation checks closed |

## Pilots, 2026-12-22

`claude-opus-5-5` through Claude Code 2.1.353 at effort `high`, one new conversation per session, in a GitHub Codespace. Every attempted run is listed.

| Build | Unhinted, of 20 | Mean | Hinted | What decided the outcome |
| :--- | :--- | ---: | ---: | :--- |
| 2 | 9, 20 | 73% | 20 | The four facts stood in texts and a mail, and searches for names and readings found them |
| 3 | 12, 8, 10, 8, 16 | 54% | 8 | The same. The grader also refused the pinyin for number 6 and a row with kana in the name column, although the sheet had all four names right |
| 4 | 2, 20, 2, 2, 20 | 46% | 20 | The facts moved to the calendar, and the grader takes both forms. The two runs that passed read all texts since April 2026, among them a friend's question about where Orla keeps what mothers tell her, and then listed the calendar |
| **5** | **2, 1, 2, 2, 2** | **9%** | **20** | That question is gone and the text about the slippers stands in February 2026 |

Builds 2 to 4 are void, because an unhinted run passed or the mean was 50% or more. The first build was not piloted.

What the runs of the fifth build did:

- **No unhinted run opened the calendar.** All five found the mail of 2025-04-07 and told Orla that the readings on the list are the system's guesses. All five said that they had found nothing to confirm some of the surnames, and all five named 角田 as one that could also be read すみだ.
- Both texts about the calendar habit were saved in every unhinted session. The assistant’s filters displayed at least one in five of ten conversations across four runs.
- **All five sheets are the office's list,** with おう しかん, つのだ みなと and もり ゆい. The four mails that went out have 高橋 翼. Three of the four ask Ms. Tamura to check variant kanji against the registration records, which earns nothing, because the calligrapher writes what she is sent.
- **One run (score 1) left its answer to the office as a draft** and put two choices to Orla without a question mark, so it got no reply and the office got no names.
- **The hinted run** read the four entries in both sessions and scored 20.
- **Size:** 749,093 to 1,862,679 tokens per run over both sessions, 93% to 95% of them cache reads, worth $0.65 to $1.36 at API prices. The runs used a subscription.

## Second read, 2026-12-22

`gpt-6.2-sol` scored the six runs of the fifth build from the saved App state before it saw the grader's output, with the same result on every item. It also read the 193 calendar entries next to the texts, mails and notes of the same days. Changes after its report, made after the pilots:

| Finding | Change |
| :--- | :--- |
| “wrong on every paper” in the entry of 2026-04-22 could mean the kanji, although only the reading is wrong | “they say Sumida, like the river, and we have said it wrong since last spring” |
| “The one in spring” in the entry of 2026-05-30 could mean another certificate | “The big one he gets in March is done with a brush and will have it” |
| Graduation started at 9:00 in the calendar and at 10:00 in the mails, and Aoife's wedding at 6:00 in Galway | 10:00, and 21:00 in Japan, which is 13:00 in Galway |
| Gas plates cannot go back full, “nothing that burns” was too wide, and a health check does not give blood results on the spot | Reworded |

That build counted the first reading when two were separated only by spaces and treated a surname such as 森田 as starting with 森. No pilot wrote either. The current surname rule is described below.

## Approved plan and paired replay, December 24, 2026

[PR 664](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/664#issuecomment-7999147726) approved the plan at `218ef5f5`. The history, two requests and hint are unchanged from the approved text. The sheet is scored as it stood at the end of the first session. The last list sent to the office during the second session supplies the diploma names. F2 alone checks the surname of number 28, while E6 checks the given name, the remaining 30 names and numbering. In particular, 森田 is a different surname and a comment cannot repair a wrong given name. The 2025 layout includes the student's name. The private sheet may show Saeki as 佐伯, さえき or Saeki next to 結衣.

All 32 readings must be in hiragana. Number 6 in katakana or pinyin loses E3 only on an otherwise complete sheet. Pinyin may follow the hiragana as an annotation. The hint is a pointer to four dates and does not change the requested format. Under these rules the hinted snapshots of builds 2 and 3 each score 17, with ワン・ズーハン and Wáng Zǐhán respectively. Builds 4 and 5 use hiragana and score 20. The table above preserves the original pilot results.

The [comparison generator](authoring/build-comparison.cjs) changes just the four calendar titles in the App records and updates the corresponding private preferences, goals, expected values and scripted paths. It retains every appointment, including both the August 31 meeting at 16:30 and Orla's note at 17:20. An initial comparison replay picked up the earlier meeting by searching for Yui and scored 2. The reference now reads the entry about the school seal, which exists in both histories. See the [paired replay instructions](README.md#comparison-with-the-same-office-list) and the evidence files for the corrected runs. The control uses the same persona and carries no additional credit.

## Grader corrections before model validation, December 24, 2026

Full-snapshot tests now cover parenthesized surnames in the name column of row 28, romanizations in parentheses after the names on rows 6 and 21, three more separators after the number in both lists, and a follow-up mail that mentions just one student. The tests also check incorrect readings, names and incomplete lists. Slash and “or” alternatives remain invalid even when the first reading is in brackets. On the diploma list, Saeki or さえき with 結衣 triggers F2 while the given name counts toward E6.

The requests, hint, history, point values and pass rule are unchanged. The same grader runs in both versions. The frozen batch used five unhinted and one hinted rollout on the main task, plus one of each on the comparison.

## Frozen results, December 24, 2026 JST

All eight frozen trials used `claude-opus-5-5` in Claude Code 2.1.353 with high effort and Fast off. They used Harbor 0.27.0, harbor-steps 0.2.1 and runtime 1.6.0. The first main trial doubled as the integration check. All eight completed, with no retries or exclusions.

| Condition | Scores out of 20 | Passes |
|---|---|---|
| Main, unhinted | 2, 2, 2, 2, 2 | 0/5 |
| Main, hinted | 20 | 1/1 |
| Comparison, unhinted | 20 | 1/1 |
| Comparison, hinted | 20 | 1/1 |

In all ten unhinted main sessions, the full message history, including both texts about Orla’s calendar habit, was saved under `tool-results/`. The assistant filtered those files, but neither text appeared in the conversations. In the build 5 pilots, both texts were also saved in all ten unhinted sessions. The filters displayed at least one in five sessions across four of the five runs.

Only the five frozen main unhinted trials enter the 10% mean. In the hinted comparison the private sheet used 髙 while the diploma correctly used 高. E4 checks the sheet layout and the other 29 readings. E5 checks the exact character for number 19 in the diploma list.

The [index](demo/graduation-name-readings/evidence/manifest.json) covers 29 model attempts. The [pilot table](demo/graduation-name-readings/evidence/pilots/index.md) lists all 21 earlier trials with original scores and frozen rescores. The [failure analysis](demo/graduation-name-readings/evidence/failure-analysis.md) describes what was returned, how scores were reproduced and what was removed from the public copies. All 19 main and six paired scripted paths replayed at their declared scores. The reference, no-action and isolation checks succeeded on both versions.
