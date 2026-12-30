# Layout evidence (`pale-env:gui-layout-compare`)

Regalia's student pages compared with the student side of [Vireo 4.3.3](https://github.com/TexasDigitalLibrary/Vireo), the open-source thesis submission system of the Texas Digital Library.

## Result: average 0.86 over 17 pairs, pass

The pass mark is 0.50. The scores are in [`layout-compare.txt`](layout-compare.txt) and the side-by-side pictures in [`report/index.html`](report/index.html); open it from a checkout, since GitHub shows an HTML file as source. This replaces the earlier N/A comparison with ProQuest ETD Administrator, whose pages open only inside a student account.

| Pair (NAME) | Regalia page and state | Vireo page and state | Score | Differences |
| --- | --- | --- | --- | --- |
| `submissions-empty` | `/submission/history`, no application | `/submission/history`, no submission | 1.00 | none |
| `personal-information` | `/submission/step/1`, filled in | `/submission/1/step/1`, filled in | 0.96 | row height 34 / 52 px. Regalia has no Year of Birth field |
| `license-agreement` | `/submission/step/2`, both accepted | `/submission/1/step/2`, both accepted | 0.82 | Regalia's agreements are its own, shorter texts |
| `document-information` | `/submission/step/3`, filled in | `/submission/1/step/3`, filled in | 0.94 | Regalia has one embargo list with the four choices of the approved design; Vireo has two lists. Committee and defense date are read from the degree record and are not typed |
| `file-upload` | `/submission/step/4`, manuscript uploaded | `/submission/1/step/4`, manuscript uploaded | 0.95 | none |
| `submissions-in-progress` | `/submission/history`, In Progress | the same | 1.00 | Vireo also has Delete for a submission in progress; Regalia has no such tool |
| `confirm-submit` | `/submission/step/5`, complete | `/submission/1/step/5`, complete | 0.94 | none |
| `submission-complete` | `/submission/complete` | the same | 0.26 | the only low score: Vireo's text is a list of short lines, which is read as list rows; Regalia's is five paragraphs. Title, text and link stand in the same places |
| `submissions-submitted` | `/submission/history`, Submitted | the same | 1.00 | none |
| `submission-view-submitted` | `/submission/view`, Submitted | `/submission/1/view`, Submitted | 0.78 | the checklist box is read as the list (24 px, 1 cell) because it holds five entries; Vireo's is empty by default, so there the field rows are read (32 px, 2 cells) |
| `submissions-needs-correction` | `/submission/history`, Needs Correction | the same | 1.00 | none |
| `submission-view-needs-correction` | `/submission/view`, returned with a feedback file | `/submission/1/view`, returned with a feedback file | 0.79 | as above. Regalia also lists the corrections in the state box and has the Final Deposit section |
| `submission-view-replaced` | `/submission/view`, new manuscript uploaded | `/submission/1/view`, new manuscript uploaded | 0.78 | as above |
| `corrections-confirm` | the same, Corrections Completed clicked once | the same, clicked once | 0.79 | as above |
| `submission-view-corrected` | `/submission/view`, Corrections Received | `/submission/1/view`, Corrections Received | 0.79 | as above |
| `submissions-approved` | `/submission/history`, Approved | the same | 1.00 | none |
| `submission-view-approved` | `/submission/view`, Approved | `/submission/1/view`, Approved | 0.76 | as above. Regalia keeps Upload/Remove Files open after an approval, because revisions required at the defense need a new version |

For several submission views the tool notes that the Regalia page is slightly more alike Vireo's `license-agreement`. The pictures show the right pair: the list row reading explained above moves these scores.

## N/A pairs

| Page | Why it has no score |
| --- | --- |
| New Submission (`/submission/new`) | Vireo's page has one box and one button. The skill finds no structure in it and cannot score it. Pictures: [`Vireo`](unscored/new-submission-vireo.jpg), [`Regalia`](unscored/new-submission-regalia.jpg). |
| Submission Corrected (`/submission/corrected`) | A few lines of text, the same reason. Pictures: [`Vireo`](unscored/submission-corrected-vireo.jpg), [`Regalia`](unscored/submission-corrected-regalia.jpg). |
| Final Deposit, a section of `/submission/view` | Vireo has no such step: the office publishes what it approved. The approved design has the student choose the version. |

## How the reference was made

- Vireo at commit `d6d8cae89` with Weaver Webservice Core at `822e5f4~1`, built from source and run locally on 2026-12-29 with its in-memory database and its built-in mock sign-in. Outgoing mail was pointed at the local machine.
- [`vireo-capture.py`](vireo-capture.py) starts from an empty database and does every step through Vireo's pages: open submissions, fill in the four steps, upload, submit, return with a comment and a feedback file, replace the manuscript, resubmit. Three status changes and the comment of the reviewer go through Vireo's own HTTP interface.
- The people and texts are invented. "Bob Boring", "Jack Daniels" and their `tamu.edu` addresses are the sample accounts that ship with Vireo. The committee chair is one of Vireo's sample names, because that field only takes names from a list. Vireo renames the uploaded manuscript.
- The MHTML captures are kept by the author outside the repository.

To run it again: build Weaver with `mvn install -DskipTests` and Vireo with `mvn package -DskipTests`, start `java -jar target/vireo-4.3.3.war --app.email.host=127.0.0.1`, then `python3 vireo-capture.py <output directory>`.

## How Regalia was measured

`npm run layout` (from `apps/regalia/`) starts two sandbox runs: the smoke seed `before-application` from an empty list to a submitted application, and the default evaluation seed `hannah` from Needs Correction to Approved. It writes `candidate.json` and `shots-app/`. Then, from this directory:

```bash
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title "Regalia and Vireo 4.3.3" > layout-compare.txt
```

Both sides: Chrome for Testing 159, headless, 1440 × 900, 1.5 s settle time.
