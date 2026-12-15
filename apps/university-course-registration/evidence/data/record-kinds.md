# Record kinds: the reference catalog of University Course Registration

Checked with `skills/env/skills/env-real-data` (#531), as the review of 2026-12-15 suggests, for the sourced course fields only. File checked: `data/public-courses/courses.json`. Counting time zone: America/Toronto. The result is in [real-data-report.md](real-data-report.md) and, as a page, [real-data-report.html](real-data-report.html).

| Record kind | Public? | Time-sensitive? | Source IDs | Read from the saved pages | In the package | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Real courses (`public_courses`) | yes | no: a past term's timetable | `berkeley-classes-2026-spring-compsci`, `-math`, `-stat`, in `contribution/dataset.json` | 40 courses on 3 pages | 15 | 15 / 0 / 0 / 0 | |

Which fields are sourced: `subject` (the site's name for the subject searched), `code`, `title`, `units` (the site's word for credits), and each lecture's label, days and hours. The values are as published, and only their form follows this App's: `Mo, We, Fr` is stored as `MON`, `WED`, `FRI`, and `01:00 pm` as `13:00`. `id` is this package's own. Nothing was rewritten, rounded or filled in, so every record is labelled `real` and none `mixed`.

Not in the check, because the approved plan makes them synthetic: the fictional university's own catalog, the students and their academic records, enrollments, waitlists, offers, notices, receipts, seat counts and the evaluation history. `contribution/dataset.json` and `contribution/dataset.evaluation.json` declare them.

How the fifteen were chosen: by hand, from the first result page of each subject. They are core courses like the ones this App's own departments offer (programming, data structures, algorithms, calculus, linear algebra, discrete mathematics, probability, statistics), each with a fixed meeting time and with every lecture the search lists for it. Seminars, group studies and courses without a meeting time were left out. It is not a random sample. The search lists a course's primary sections. The discussion and laboratory sections that go with a lecture are on the lecture's own page and are not included.

The site's own count for the same three searches is in `data/public-courses/sources.json`. It counts sections, and this catalog counts courses.

Pictures: the check draws up to three records. For each, [examples/](examples/) has the course's rows on the saved page beside the record as stored. Instructors' names are masked, and the site's description and photograph are hidden before the picture is taken. `node dev/public-course-examples.cjs --raw FOLDER` draws them from the saved pages.
