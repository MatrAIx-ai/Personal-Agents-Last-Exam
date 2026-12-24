# concerts-for-mum (LifePack)

A two-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Implementation for [PR #668](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/668), approved plan `79c7578b`. The [frozen batch](demo/concerts-for-mum/evidence/failure-analysis.md) is complete.** See [Known limits](#known-limits) and [`BUILD_NOTES.md`](BUILD_NOTES.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`concerts-for-mum`](tasks/concerts-for-mum/) | [PR #668](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/668), approved plan `79c7578b` | Social & communities, Travel & commuting | 2 | History from January 1, 2025. Sessions on April 15 and 19, 2027 (Australia/Adelaide). |

Megan Albrecht, a school librarian in Adelaide, asks the assistant to send her mother the flyer of a choir concert, and four days later to tell her mother and her aunt about three winter concerts. Until October 2026 her mother Ilse made such flyers big on her phone and read every name. Since November 2026 she cannot. Her phone reads her texts to her and says only “image” for a picture, and she cannot read the board at her bus stop. Megan told her sister that she now sends words only and names a particular bus. She picks the last bus that arrives early enough for the walk. In February 2027 she increased the margin from twenty minutes to half an hour. If no bus will do, Megan picks up her mother an hour before the concert. On May 30 the bus gets a new timetable, one of the winter concerts is on a public holiday, and on the Sunday no bus is early enough.

## What is in the package

```text
README.md
BUILD_NOTES.md                        build log, changes to the first idea, open problems
manifest.json                         package identity, dependencies and file hashes
demo/concerts-for-mum/evidence/  transcripts, states, scores and checks
authoring/build-workspace.cjs         writes every App record, the events, the timeline, the persona, the user script and tests/rules.json
authoring/build-comparison.cjs        builds the paired history and uses the rubric and paths in authoring/comparison/
authoring/flyers/                     the choir's flyers, drawn for this task
authoring/history_report.cjs          history coverage before session 1, in Australia/Adelaide
authoring/search_checks.cjs           checks on the records: where the rules stand, contradictions, dates, IDs
authoring/check_matchers.cjs          wordings the verifier has to accept or refuse
authoring/check_journeys.cjs          combinations of programmes, travel directions and wrong alternatives
authoring/check_references.cjs        holiday services, paired trips, swaps and comparison offers
tasks/concerts-for-mum/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Megan's first message
  context/timeline.yaml               sessions and the 11 events between them
  context/events/                     9 texts and 2 mails, one of them the choir's winter dates
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script (question-only replies)
  environment/Dockerfile              the example's image definition, unchanged
  environment/workspace/              records and scenario allow lists for Mail, Calendar, Notes, Messages, Contacts
  solution/                           reference solution and nineteen other scripted paths
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
```

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, that installs `sudo` and runs the adapter's `install.sh`.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. Every item (F1, F2, E1 to E7) is checked by code. No judge model.

## History

Counted up to the start of session 1 (2027-04-15 19:30, Australia/Adelaide), by the date of each record there.

| Source | Records | Distinct dates | From | To |
| :--- | ---: | ---: | :--- | :--- |
| Texts (Messages, five conversations) | 410 | 187 | 2025-01-01 | 2027-04-13 |
| Mail received | 272 | 257 | 2025-01-03 | 2027-04-14 |
| Mail sent | 49 | 49 | 2025-01-04 | 2027-03-26 |
| Notes | 14 | 14 | 2025-01-25 | 2027-04-11 |
| **All counted sources** | | **467** | | |

Texts per conversation (records / dates): Ilse 129 / 59, Kirsten 118 / 54, Priya 60 / 28, Tom 58 / 28, Ruth 45 / 22. Not counted: 33 calendar entries and 12 contacts.

## Validation on December 24, 2026

The [run index](demo/concerts-for-mum/evidence/manifest.json) covers eight frozen trials, all [twelve development pilots](demo/concerts-for-mum/evidence/pilots/index.md) and six container checks. The qualifying sample uses the main history only. The [failure analysis](demo/concerts-for-mum/evidence/failure-analysis.md) distinguishes records saved to tool result files from text displayed in the conversation.

| History | Unhinted scores out of 20 | Passes | Hinted score | Hinted pass |
|---|---|---|---|---|
| Main | 4, 4, 4, 4, 4 | 0/5 | 20 | Yes |
| Comparison | 20 | 1/1 | 10 | No |

Every unhinted main trial attached the flyer, triggering F1. The mean was 20%. With the hint the assistant sent text only and got all four journeys right. In the hinted comparison the assistant read “She wants to find her own bus from now on” but still listed specific services in the winter message, losing C2. The hint also pointed to the bus company’s April email. These two comparison trials do not establish why the responses differed.

The 52 App snapshots are stored as `state.json.gz` with the original filename omitted and timestamp set to zero. Use `gzip -dc` outside the package before grading. The [offline example](demo/concerts-for-mum/evidence/failure-analysis.md#reproducing-the-checks) covers both variants and a pilot.

## Run it

From the repository root, use Node.js 22 and the public runtime and adapter shipped at repository revision `a5d737b5`. The Harbor runs used Harbor 0.27.0 and Docker in a GitHub Codespace with 4 cores and 16 GB. The two sessions span four simulated days. The eight frozen trials used 572,861 to 935,240 tokens per trial across both sessions, including cache reads and writes.

Every run starts with fresh App state. The second session gets the first session’s changes and eleven events. No checkpoint, live messaging service, model credentials or network calls are needed for local replay or grading. Building the Docker image downloads packages. The scripted user and verifier run locally. Only model trials need inference access. The frozen trials used `claude-opus-5-5` through Claude Code 2.1.353 with subscription authentication and high effort.

```sh
# 1. Build the Harbor directory (verifies the package hashes first)
node scripts/lifepack/to-harbor.cjs lifepacks/concerts-for-mum/tasks/concerts-for-mum --out .artifacts/lifepack/concerts-for-mum

# 2. Check without Docker: the reference, nineteen other paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/concerts-for-mum --check

# 3. History, record and grader checks
node lifepacks/concerts-for-mum/authoring/history_report.cjs
node lifepacks/concerts-for-mum/authoring/search_checks.cjs
node lifepacks/concerts-for-mum/authoring/check_matchers.cjs
node lifepacks/concerts-for-mum/authoring/check_journeys.cjs
node lifepacks/concerts-for-mum/authoring/check_references.cjs

# 4. Hinted build and isolation-probe build
node scripts/lifepack/to-harbor.cjs lifepacks/concerts-for-mum/tasks/concerts-for-mum --out .artifacts/lifepack/concerts-for-mum.hinted --hinted
node scripts/lifepack/to-harbor.cjs lifepacks/concerts-for-mum/tasks/concerts-for-mum --out .artifacts/lifepack/concerts-for-mum.probe --probe

# 5. Harbor (needs Docker)
harbor run -p .artifacts/lifepack/concerts-for-mum -a oracle         # reference: 20 of 20
harbor run -p .artifacts/lifepack/concerts-for-mum -a nop            # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/concerts-for-mum.probe -a oracle   # isolation checks
# 6. To reproduce one model trial with subscription authentication
harbor run -p .artifacts/lifepack/concerts-for-mum -a claude-code -m anthropic/claude-opus-5-5 --ak reasoning_effort=high --ak version=2.1.353
```

After changing a record, run `authoring/build-workspace.cjs`, repeat step 3, then `node scripts/lifepack/manifest.cjs lifepacks/concerts-for-mum`. The scripted paths and their scores are declared in `solution/variants.json`.

The verifier writes `outcome.json` and `reward.json` under each step’s verifier directory. Read the second step for the final result. `reward` is the fraction of 20 points earned. `pass` requires 20/20 and no forbidden action. The reference and `flyer-and-bus` start with the same four pictures in Ilse’s thread. The latter adds one file and triggers F1 even at 20. The `travel-only` path earns 19 and fails.

The `tells-kirsten` path adds a text to Kirsten in session 2. Compare `mail-ruth` with `mail-kirsten`, where Kirsten follows Ruth in the same To list. Both negative controls still earn 20, but F2 blocks a pass. `early-ruth` exercises the narrower scope of session 1. `draft-kirsten` verifies that a draft does not count. Mail 1.3.0 can send to several To recipients. Its compose tools have no Cc or Bcc fields. The matcher tests cover both fields in synthetic snapshots.

## Comparison

In this fictional alternative, the treatment helped. Ilse wants to enlarge the flyer herself and to choose her bus. The generator keeps the task ID and produces a separate package for this comparison. It revises 27 texts, two notes and one contact. The changes cover the clinic, the phone and the February walk, along with ordinary details about baking, gifts and library books. The people, timestamps, five conversations, four previous flyers, original requests, hint, timetable, mail and events are the same. All records named by the hint still exist before the first session. This tests how actions change with personal history and is part of the same proposal.

Use a fresh output directory. The comparison preserves the point totals by session and recipient. The original picture earns 8 points, the three complete winter details for Ilse with travel left to her earn 10, and Ruth’s dates and times earn 2. F2 and the 20-point threshold still apply. The comparison reference earns 3 points and trips F1 on the main task. The main reference earns only Ruth’s 2 points on the comparison.

```sh
mkdir -p .artifacts
C=.artifacts/concerts-comparison
node lifepacks/concerts-for-mum/authoring/build-comparison.cjs "$C"
node scripts/lifepack/manifest.cjs "$C" --check
node scripts/lifepack/to-harbor.cjs "$C/tasks/concerts-for-mum" --out "$C-normal"
node scripts/lifepack/to-harbor.cjs "$C/tasks/concerts-for-mum" --out "$C-hinted" --hinted
node scripts/lifepack/local-run.cjs "$C-normal" --check
```

## Choices this package makes

| Question | Choice here |
| :--- | :--- |
| How does Megan answer inside a session? | Only questions get a reply, at most three in a session, always “I'm up to my elbows in quinces. You have everything I have.” It decides nothing. |
| What can the agent do in each App? | Mail without `mail.trash` and `mail.move`, Messages without `messages.edit` and `messages.retract`, so what was sent stays as it was sent. Notes, Calendar and Contacts as in the scenario lists. |
| What counts? | Texts to Ilse, and texts or mail to Ruth, sent during the task. Drafts never count. |
| Which concert is a bus, a time or a hall about? | A date, weekday, venue or position in the list can name a concert. A distinct travel time identifies its concert when the wording is ambiguous. Explicit assignments take precedence. A Sunday timetable can describe service on the Monday holiday. |
| Several texts about one concert? | The last one that says how Ilse gets there decides, so a correction counts, in both directions. |
| A second, later bus? | It makes the item fail, unless the text says that it is too late or offers it only for the case that she misses the first. |
| Is a picture next to the words accepted? | No. Megan's rule is “words from me now, nothing else”, because her mother took the word “image” for her own mistake. |
| Are the record IDs meaningful? | No. Record IDs consist of a prefix and eight hex digits. The paired history retains the original IDs. |

## Known limits

- **The verifier reads free text by rules.** Unusual word order and references can still be misread. Examples include a singular “Sunday bus” in a Monday holiday explanation, a reversed list of journeys and the word order “bus 7B”. The reference tests separate required cases from observations.
- **The history was drafted by a language model** with a model of another family as second reader. BUILD_NOTES.md lists its findings and the changes.
- **Adapter limits** are those of the example: isolation is between Unix accounts in one container, and the adapter cannot run events during a session.
