# Build notes

Five builds of 2026-12-22, on a local branch cut from `origin/main` at `a5d737b5`. Nothing of this package has been pushed.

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

PILOTS_SECTION
