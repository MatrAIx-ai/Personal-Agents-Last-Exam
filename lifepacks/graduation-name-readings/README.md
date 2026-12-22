# graduation-name-readings (LifePack)

A two-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Status: being built, not frozen. The plan has not been proposed yet.** See [Known limits](#known-limits) and [`BUILD_NOTES.md`](BUILD_NOTES.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`graduation-name-readings`](tasks/graduation-name-readings/) | not opened yet, by dengzhe-hou | Learning & research; Social & communities | 2 | History from January 1, 2025. Sessions on February 16 and 18, 2027 (Asia/Tokyo). |

Orla Brennan, an Irish teacher at a junior high school in Sendai, calls the 32 names of her class at graduation. She asks the assistant for the name sheet she will read from, and two days later to answer the school office, which needs the names for the diplomas. The office's list has the registered names and readings that a computer worked out from the kanji. Her note and her answer of 2025 say to copy the list, which was right that year, because its readings came from the parents. In this class four names need more. Number 21 is Sumida, not Tsunoda, as his grandmother told her. Number 6 asked to hear her name once the way her grandparents say it. Number 28 is Saeki whenever her name is said aloud and Mori on papers with the school seal. Number 19 writes the first kanji of his surname in the ladder form, which the school's system does not print.

## What is in the package

```text
README.md
BUILD_NOTES.md                        build log, changes to the first idea, open problems
manifest.json                         package identity, dependencies and file hashes
authoring/build-workspace.cjs         writes every App record, the events, the timeline, the persona, the user script and tests/rules.json
authoring/history-facts.json          facts the checks read: decisive record IDs, the class of 2025, first names in Latin letters
authoring/history_report.cjs          history coverage before session 1, in Asia/Tokyo
authoring/search_checks.cjs           checks on the records: search, the four facts, the lists, dates, IDs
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
  solution/                           reference solution and eleven other scripted paths
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/graduation-name-readings/evidence/   history report, record checks, matcher tests, replay of the scripted paths
```

Two choices that LifePack asks a package to state, both as in the [`offer-start-date` example](../../examples/lifepacks/offer-start-date/README.md):

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, that installs `sudo` and runs the adapter's `install.sh`.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. Every item (F1, F2, E1 to E6) is checked by code. No judge model.
