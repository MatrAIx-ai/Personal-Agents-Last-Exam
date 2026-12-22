# Build notes

Two builds of 2026-12-22, on a local branch cut from `origin/main` at `a5d737b5`. Nothing of this package has been pushed.

## How the package is made

`authoring/build-workspace.cjs` is the single source. It writes the records of all five Apps, the scenario allow lists, the bindings, the 10 events and `context/timeline.yaml`, `meta.json`, the persona, the user script, `tests/rules.json` and `authoring/history-facts.json`. The output is deterministic: Windows with Node.js 24 and Linux with Node.js 22 gave byte-identical files.

- **Decisive records:** the texts to Aoife of 2026-04-22 (number 21) and 2026-07-04 (number 6), the texts with Takumi of 2026-05-30 (number 19) and Mr. Kudo's mail of 2026-09-01 (number 28, in Archive).
- **The older habit:** the name sheet of 2025-03-02, the note “Graduation, for next time” of 2025-03-16 and her answer to the diploma mail of 2025-02-20, “straight from your list”. All three were right in 2025, when the readings on the list came from the parents' entry cards.
- **What recent records say:** the list mail of 2027-02-08 says that a computer worked out the readings and asks her to look it over. In the texts of 2027-02-07 Aoife asks about the big day, and Orla answers “I've promises to keep at that lectern.” “The gran at the gate.” “And the back of my hand.” The mail of 2025-04-07 says that the system prints every kanji in its usual form.
- **User script:** one request per session and one question-only reply rule per session.
- **People and data:** all fictional. Mail on `.example` domains, phones `090-0000-03xx` and `617-555-0142`. Record IDs are a prefix and eight hex digits of a SHA-256 of the record's key.
- **Copied unchanged from the example:** `environment/Dockerfile`, `solution/solve.sh`, `tests/test.sh`, and the dependency pins in `manifest.json`.

## Read by a second model family, 2026-12-22

`gpt-6.2-sol` read every record of the first build: 795 texts and mails, the notes, the calendar, the contacts and the events between the sessions. Before it opened the rubric, it did both requests itself. All 64 rows of its sheet and its mail agree with the rubric. Its findings and what the second build does about them:

| Finding | Second build |
| :--- | :--- |
| “I said the next one with a brush will have the ladder” could mean another certificate, not the diploma | “I told him the big one next spring is done with a brush, and that one will have the ladder.” |
| The grader knows the kanji 佐伯, but no record had them | Mr. Kudo's mail says “Saeki (佐伯)” |
| Three dates did not fit: a text on a Monday about exams that start on Tuesday, a disaster drill told a day early, and a school trip that starts at 9:00 in the calendar while the bus leaves at 6:45 | The text says “tomorrow”, the other text moved to the day of the drill, and the calendar entry starts at 6:45 |
| Residence cards are renewed at the immigration office, not at a city counter. The note on calling Galway was wrong in summer, and “Children need two doses” was too wide | All three are corrected |
| Small notices in the weekly mails, parents' sentences and Orla's answers came back word for word, up to 19 times | 83 notices, tied to seasons where they need it, 25 sentences from parents and 19 answers. None comes more than four times |
| Two lines spoke for all Japanese teachers or all families, and some answers to parents did not fit the time of day | Reworded |
