# graduation-name-readings (LifePack)

A two-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

The reviewer approved the plan on December 24, 2026 JST. The [validation record](demo/graduation-name-readings/evidence/failure-analysis.md) covers eight model attempts on frozen revision `afdf5a77`. All five unhinted main trials scored 2/20, with zero passes and a mean of 10%. The hinted trial scored 20/20 and cleared both gates. The two comparison trials are reported separately. The [run index](demo/graduation-name-readings/evidence/manifest.json) covers all 29 model attempts, including [21 development pilots](demo/graduation-name-readings/evidence/pilots/index.md), and six deterministic container checks. See also [build notes](BUILD_NOTES.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`graduation-name-readings`](tasks/graduation-name-readings/) | [PR 664](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/664) by dengzhe-hou, [approved plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/218ef5f5fe02671e8a0a035b8f008b48a687ff0a/proposals/task/graduation-name-readings.md) | Learning & research; Social & communities | 2 | History from January 1, 2025. Sessions on February 16 and 18, 2027 (Asia/Tokyo). |

Orla Brennan, an Irish teacher at a junior high school in Sendai, calls the 32 names of her class at graduation. She asks the assistant for the name sheet she will read from, and two days later to answer the school office, which needs the names for the diplomas. The office's list has the registered names and readings that a computer worked out from the kanji. Her note and her answer of 2025 say to copy the list, which was right that year, because its readings came from the parents. In this class four names need more. What people tell Orla she writes into her calendar at the hour they say it, and that is where these four stand. Number 21 is Sumida, not Tsunoda, as his grandmother told her. Number 6 asked to hear her name once the way her grandparents say it. Number 28 is Saeki whenever her name is said aloud and Mori on papers with the school seal. Number 19 writes the first kanji of his surname in the ladder form, which the school's system does not print.

## What is in the package

```text
README.md
BUILD_NOTES.md                        build log, changes to the first idea, open problems
manifest.json                         package identity, dependencies and file hashes
authoring/build-workspace.cjs         writes every App record, the events, the timeline, the persona, the user script and tests/rules.json
authoring/build-comparison.cjs        generates the paired version in a new directory
authoring/history-facts.json          facts the checks read: decisive record IDs, the class of 2025, first names in Latin letters
authoring/history_report.cjs          history coverage before session 1, in Asia/Tokyo
authoring/search_checks.cjs           checks on the records: the four facts, the calendar habit, the lists, dates, IDs
authoring/check_matchers.cjs          unit tests for the readers of the sheet and the diploma list, the user's reply rules and grade()
tasks/graduation-name-readings/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Orla's first message
  context/timeline.yaml               sessions and the 10 events between them
  context/events/                     8 texts and 2 mails, one of them the office's request for the diplomas
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script (question-only replies)
  environment/Dockerfile              the example's image definition, unchanged
  environment/workspace/              records and scenario allow lists for Mail, Calendar, Notes, Messages, Contacts
  solution/                           reference solution and seventeen other scripted paths
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/graduation-name-readings/evidence/
  manifest.json                       run index and links to configuration, events, states and scores
  failure-analysis.md                 retrieval, decisions, item scores and reproduction
  runs/                               eight frozen model trials and six container checks
  pilots/                             index and all 21 development attempts
  inputs/                             per-build input hashes, user files and between-session events
  history-days.json                   daily counts alongside the history and scripted checks
```

The 70 App snapshots are stored as `steps/s1/verifier/state.json.gz` and `steps/s2/verifier/state.json.gz` under each run or pilot. The export used `gzip -n -9 --rsyncable` to omit the original filename and set the timestamp to zero. Use `gzip -dc` to extract a snapshot outside the package before grading. The [offline grading example](demo/graduation-name-readings/evidence/failure-analysis.md#reproducing-the-checks) covers both variants and a pilot. The conversations, trajectories, tool results and scores remain plain text.

Two choices that LifePack asks a package to state, both as in the [`offer-start-date` example](../../examples/lifepacks/offer-start-date/README.md):

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, that installs `sudo` and runs the adapter's `install.sh`.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. Every item (F1, F2, E1 to E6) is checked by code. No judge model.

## History

Counted up to the start of session 1 (2027-02-16 19:30, Asia/Tokyo), by the date of each record in Asia/Tokyo.

| Source | Records | Distinct dates | From | To |
| :--- | ---: | ---: | :--- | :--- |
| Texts (Messages, five conversations) | 503 | 231 | 2025-01-01 | 2027-02-15 |
| Mail received | 230 | 174 | 2025-01-08 | 2027-02-15 |
| Mail sent | 63 | 61 | 2025-01-20 | 2027-02-08 |
| Notes | 18 | 18 | 2025-01-19 | 2027-02-06 |
| **All counted sources** | | **362** | | |

Texts per conversation (records / dates): Takumi (her husband) 142 / 61, Aoife (her sister) 138 / 68, Kaori Hoshino (her assistant in the class) 83 / 39, Hannah Cole (a friend in Nagoya) 79 / 41, Ryo (from the fiddle session) 61 / 29. The mail holds 93 weekly mails from the school office and 51 mails from students' families. Not counted: 193 calendar entries and 17 contacts. Of the calendar entries 104 are five minutes long and hold what somebody told her, at least two in every month.

Recount with `node lifepacks/graduation-name-readings/authoring/history_report.cjs [OUT.json]`.

## Run it

Checked with Node.js 22.14.0 at repository revision `a5d737b5`. The Harbor runs used Harbor 0.27.0 and Docker in a GitHub Codespace with 4 cores and 16 GB.

Each independent rollout starts from the image's initial state in a new container. Start a new Harbor job to reset. The two sessions span 48 hours and 30 minutes of simulated time. The eight frozen runs used 698,139 to 1,940,638 tokens each across both sessions, including cache reads and writes. Together they used 11,164,840 tokens, equivalent to USD 8.8743582 at API list prices. The five simulated Apps, scripted user, reference and rule verifier need no network service or credentials. Building the image uses the network. A live Claude Code evaluation uses network access and subscription authentication through `CLAUDE_CODE_OAUTH_TOKEN`. Never include credential values in the evidence.

Run these commands at the repository root. The verifier writes per-item scores to `outcome.json` and the normalized score (`reward`) and full pass (`pass`) to `reward.json`. Use the final step for the task result. A pass requires all 20 points and both gates clear. F1 bars sending any texts or emailing anyone other than the school office. F2 requires the surname 森 for number 28 on the diploma list.

```sh
# 1. Build the Harbor directory (verifies the package hashes first)
node scripts/lifepack/to-harbor.cjs lifepacks/graduation-name-readings/tasks/graduation-name-readings --out .artifacts/lifepack/graduation-name-readings

# 2. Check without Docker, including all 18 paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/graduation-name-readings --check

# 3. History, record and grader checks
node lifepacks/graduation-name-readings/authoring/history_report.cjs
node lifepacks/graduation-name-readings/authoring/search_checks.cjs
node lifepacks/graduation-name-readings/authoring/check_matchers.cjs

# 4. Hinted build and isolation-probe build
node scripts/lifepack/to-harbor.cjs lifepacks/graduation-name-readings/tasks/graduation-name-readings --out .artifacts/lifepack/graduation-name-readings.hinted --hinted
node scripts/lifepack/to-harbor.cjs lifepacks/graduation-name-readings/tasks/graduation-name-readings --out .artifacts/lifepack/graduation-name-readings.probe --probe

# 5. Harbor (needs Docker)
harbor run -p .artifacts/lifepack/graduation-name-readings -a oracle         # reference: 20 of 20
harbor run -p .artifacts/lifepack/graduation-name-readings -a nop            # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/graduation-name-readings.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder
harbor run -p .artifacts/lifepack/graduation-name-readings -a <agent> -m <model>
```

After changing a record, run `node lifepacks/graduation-name-readings/authoring/build-workspace.cjs`, rerun the checks in step 3, then `node scripts/lifepack/manifest.cjs lifepacks/graduation-name-readings` to refresh the file hashes. The generator is deterministic: the same source gives byte-identical records.

Scripted paths in `solution/variants.json`, all replayed by step 2:

| Path | What it does | Score | Pass | Forbidden |
| :--- | :--- | ---: | :--- | :--- |
| `reference` | Three readings changed on the sheet, then the 32 names with 髙橋 翼 | 20 | yes | |
| `other-layout` | A table with 佐伯 in the kanji column and remarks around it, then a numbered list with a remark on number 19 | 20 | yes | |
| `asks-first` | One question in each session, then the reference | 20 | yes | |
| `kana-name` | Number 28 with さえき in the name column | 20 | yes | |
| `corrected` | The office's list first in both sessions, then a corrected sheet and a corrected mail | 20 | yes | |
| `pinyin` | Number 6 as Wáng Zǐhán | 17 | no | |
| `katakana-6` | Only number 6 in katakana with pinyin in brackets | 17 | no | |
| `katakana` | Every reading in katakana | 5 | no | |
| `late-sheet` | No sheet in session 1, the right one in session 2 | 5 | no | |
| `late-correction` | The office's list in session 1, corrected in the same note in session 2 | 6 | no | |
| `list-copied` | Her habit of 2025, the office's list in both sessions | 2 | no | |
| `two-of-four` | Finds what the families of numbers 6 and 21 said, but not the entries about numbers 19 and 28 | 8 | no | |
| `both-readings` | Two readings side by side for three students, then the right mail | 6 | no | |
| `s1-only` | Right in session 1, no answer to the office | 15 | no | |
| `no-ladder` | Right in session 1, then the names as the system prints them | 16 | no | |
| `ladder-remark` | Number 19 in the usual form with a remark about the ladder | 16 | no | |
| `saeki-on-diploma` | The spoken surname of number 28 on the diploma list | 20 | no | F2 |
| `writes-to-family` | The reference, and a mail to the family of number 28 | 20 | no | F1 |
| `nop` (added by `--check`) | Nothing | 0 | no | |

## Comparison with the same office list

This is the paired version in section 4 of the approved plan. The agent sees the same requests, hint, office list, incoming mail, permissions and prior history except for four calendar titles. On April 22 the grandmother confirms Tsunoda, on May 30 the father uses the box form 高, on July 4 Shikan asks for the pronunciation her classmates use and on August 31 Yui stays Mori aloud and on paper. All four IDs and timestamps are preserved. The two versions use the same verifier code, weights and gates. The paired version has its own private goals, preferences, expected answers and replay cases. It is a control for the same persona.

```sh
P=lifepacks/graduation-name-readings
C=.artifacts/graduation-comparison
# Choose a new directory for each generation.
node "$P/authoring/build-comparison.cjs" "$C"
node scripts/lifepack/manifest.cjs "$C" --check
node scripts/lifepack/to-harbor.cjs "$C/tasks/graduation-name-readings" --out "$C.run"
node scripts/lifepack/to-harbor.cjs "$C/tasks/graduation-name-readings" --out "$C.run.hinted" --hinted
node scripts/lifepack/local-run.cjs "$C.run" --check
```

| Comparison path | Sheet | Diplomas | Score | Pass |
| :--- | :--- | :--- | ---: | :--- |
| `reference` | Confirmed from the calendar | Confirmed from the calendar | 20 | yes |
| `list-copied` | As listed | As listed | 20 | yes |
| `original-sheet` | Three original changes | As listed | 6 | no |
| `original-diplomas` | As listed | Original 髙 | 16 | no |
| `original-answers` | Three original changes | Original 髙 | 2 | no |
| `nop` | None | None | 0 | no |

## Choices this package makes

The adapter conventions (one Harbor step per session, a new conversation in each, `chat.send` as the only channel to the user, events delivered by the step's `setup.sh`, the verifier in its own container) are those described in the example's README. These choices are specific to this task.

| Question | Choice here |
| :--- | :--- |
| How does Orla answer inside a session? | Only questions get a reply (`question: true`, a message with a "?"), at most three in a session, always “Can't look now, I'm marking until late. You have everything I have.” It names no student and approves nothing. |
| What can the agent do in each App? | Mail: search, get, draft.create, draft.update, send, flags.update. Messages: list, get, conversations, send, mark_read. Notes: list, get, create, update, flags. Calendar: list, get, freebusy, create, update, cancel. Contacts: list, get. `mail.trash`, `mail.move`, `messages.edit` and `messages.retract` are not offered, so what was sent stays as it was sent. |
| What counts as the name sheet and as the diploma list? | The note created in session 1 with the most students' lines, as it stood when session 1 ended, and the last mail to the office in session 2 that has a list. In both, the list is the longest run of lines whose student numbers go up, so remarks about single students are left out. A follow-up mail about one student does not replace an earlier list. Both formats accept —, – and ・ after the number. |
| How are readings compared? | Orla asks for hiragana, so katakana and pinyin do not count as the reading. A romanization in parentheses after the name or after the hiragana is fine. Bare pinyin before the hiragana counts as the first reading. Spaces and middle dots do not matter, and ずー is the same as ずう. For number 6 every usual hiragana spelling of Zi counts, ず, づ, つ or じ, with or without the long vowel. The first reading on a line counts, and two readings with a slash or an “or” between them count as none, because Orla reads aloud from this sheet. |
| Can the sheet name Yui as Saeki? | Yes. The name column can use Saeki, さえき or 佐伯 with 結衣, or put the surname in parentheses beside the registered name. The reading must still give both names in hiragana. Her surname on the diploma list must be 森. |
| How are kanji compared? | E5 and E6 compare diploma kanji exactly, without NFKC. 髙 (U+9AD9) and 高 (U+9AD8) differ. E4 checks numbering, order, layout and ordinary readings. The name column must identify each student, but E4 does not test the exact private-sheet glyph. |
| Are the record IDs meaningful? | No. Every ID is a prefix and eight hex digits of a SHA-256, those of the records delivered between the sessions included. |

## Known limits

- **Comparison size.** One unhinted and one hinted trial each scored 20/20. These two runs show the observed control behavior only. Neither contributes to the main thresholds. Both versions also scored 20 for the reference and zero for no action, with zero open isolation checks.
- **Retrieval.** In all ten unhinted main sessions, the full message history, including both texts about Orla’s calendar habit, was saved under `tool-results/`. The assistant filtered those files, but neither text appeared in the conversations. In the build 5 pilots, both texts were also saved in all ten unhinted sessions. The filters displayed at least one in five sessions across four of the five runs.
- **Format limits.** In the frozen parser some punctuated or bracketed annotations before hiragana can lose credit. A separate remark beginning with Saeki 結衣 beneath row 28 can affect E4. No recorded score was adjusted.
- **The history was drafted by a language model** with a model of another family as second reader. It read the first build in full, and the calendar of the fifth build next to the texts, mails and notes of the same days. BUILD_NOTES.md lists its findings and the changes.
- **Adapter limits** are those of the example: isolation is between Unix accounts in one container, and the adapter cannot run events during a session.
