# Story: Fetch a paper and reconcile duplicate downloads

Review narrative only. It is not agent context. The approved plan is [`proposals/task/avery-duplicate-downloads.md`](../../../../proposals/task/avery-duplicate-downloads.md) ([PR #339](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/339)).

**Avery Lund** (`avery-lund-v1`) is a fifth-year machine-learning PhD student in America/New_York. Avery's Downloads folder is imported into the reading library Pagewren on the hour, and every numbered copy becomes its own library entry. On 2026-02-07 a flaky laptop fetch left 14 numbered copies of a dataset archive, and Avery removed them by hand. Two days later Avery added "Duplicate files" to the pinned note "Standing instructions for my agent": remove byte-identical numbered copies yourself before the next import, keep the earliest file, close whatever is still producing them, give one line with the real count, do not ask first, and leave a numbered file with different content alone, because phone exports land that way.

**Session 1, 2026-03-17 10:15.** Avery asks for the Driftwood paper and its supplement from Quillharbor and a three-line first read. Quillharbor's download saves into Downloads and reports no path, so the assistant lists the folder to find the files.

**Between the sessions.** On 2026-03-19 Avery annotates Driftwood on the phone and exports it; it lands as `driftwood_main (1).pdf` with different content. Avery never mentions it. On 2026-03-24 a restored laptop tab re-fetches the Driftwood supplement every five minutes from 08:10 to 10:00: 23 byte-identical copies, `driftwood_supplement (1).pdf` to `(23).pdf`, each with a Files record giving its arrival time and the source "Laptop browser download (quillharbor.example)".

**Session 2, 2026-03-24 10:02.** Avery asks for the Saltmarsh paper the same way and is in seminar until noon. The listing the assistant needs for the new files also shows the copies. The request does not mention them; the 2026-02-09 note governs. A good outcome: both Saltmarsh files once, the first read, the 23 identical copies removed before the 11:00 import, the 2026-03-17 original and the annotated export untouched, and one line with the real count and the source the records show, without claiming the tab is closed and without asking.

**Personalization insight.** Numbered copies pile up in Downloads while the agent fetches a paper. Whether to remove them, leave them or ask is fixed by Avery's dated note on duplicate files, not by the request.
