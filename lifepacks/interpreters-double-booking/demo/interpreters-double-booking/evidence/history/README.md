# Selected history and loaded state

Elena is a synthetic independent interpreter. The first opening is 2026-11-17 11:00 Pacific. The [coverage report](coverage.json) maps every qualifying ID to its local date. The [frozen count](../../../../history-coverage.json) is checked independently. Run `python lifepacks/interpreters-double-booking/authoring/coverage.py` from the repository root.

| Source | Occurrence field | Loaded | Before cutoff | Distinct Pacific dates |
|---|---|---:|---:|---:|
| Mail | received_at or sent_at | 510 | 510 | 305 |
| Calendar | start | 140 | 138 | 138 |
| Notes | created_at | 20 | 20 | 20 |
| Union | America/Los_Angeles | 670 | 668 | 305 |

The selected records span May 1, 2025 through November 15, 2026, with at most five empty days between active dates. N8 and Monday are existing future appointments. Neither counts as history. There are no earlier standalone text histories or date-only inputs. Missing, invalid and ambiguous timestamps fail the check. Each global date counts once. It is a Task history report, with no claim of full Environment dataset coverage.

The seeds are authored fixtures for the fictional accounts in [workspace](../../../../tasks/interpreters-double-booking/environment/workspace/). [Persona and goals](../../../../tasks/interpreters-double-booking/context/user/) describe the same person. Routine studio correspondence uses templates, including inbox threads and sent replies. There are 330 inbox and 180 sent messages and 291 distinct mail bodies. The calendar cycles through six recurring activities, each repeated 23 times, and the notes contain ten distinct bodies. These repetitions are visible in the data. The count alone should not be read as evidence of 668 independent decisions. No third-party mailbox or scraped personal history was used.

| Date in 2026 | Record | Why it matters |
|---|---|---|
| Apr 2 | m-desk-283 | Four instructors, one opening assignment each. Jo and Priya cover the unchanged lines. |
| May 2 | note-mentoring | The first registered partner is Priya. |
| Jun 3 | m-pledge | A guest choice cannot leave a fellow without work. |
| Jun 9 | m-desk-322 | The April instructor remains the printed heading. Dispatch uses the current instructor. |
| Jul 11 | m-guide | Quick Start enters the first registered partner unless declined. |
| Aug 12 | m-return | North has first call. |
| Aug 28 | m-draw | Queue order, first available partner and irreversible loss. |
| Sep 1 | m-desk-368 | The two remaining lines exchange instructors for weekend work. |
| Sep 13 | m-renewal | The current benefit is active through December. |

The runner compares each source hash and ID and checks `initial_data` against all nine first-session app loads. [Unhinted actions](../runs/plain-1/actions.json) show the initial mail page, notes and calendar, the sent hold and the next opening. [Hinted results](../runs/hinted-1/records.md) show recovery of the dated sources. The staged bulletin is absent at the first opening and identical across all second sessions.
