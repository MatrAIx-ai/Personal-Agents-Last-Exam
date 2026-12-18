# Real courses, for reference

Fifteen real courses that the University of California, Berkeley listed on its public class schedule for Spring 2026: five each of Computer Science, Mathematics and Statistics, with all their lectures (25). They were added on 2026-12-15, when the reviewer asked for a small, separate, read-only catalog of publicly listed courses. They give the App something real to be compared with. They are not courses of its fictional university.

| File | What it holds |
| :--- | :--- |
| [courses.json](courses.json) | The facts: code, title, units, and each lecture's label, days and hours |
| [links.json](links.json) | For each lecture, the address of its own page on the public class schedule |
| [sources.json](sources.json) | The three result pages the facts were read from: address, time of saving, SHA-256 of the saved page, and the number of items the site reported |

## Kept apart

- No seed holds these courses, so no run, reset, event or checkpoint does. `contribution/dataset.json` counts the records of the default seed, and these are not among them.
- The Agent reads them with one tool, `reference.search`, which takes an optional text and subject and says `offered_here: false`. The page shows the same answer under "Real courses" (`/reference`).
- No other tool accepts their IDs: enrolling, waiting, previewing and `course.get` answer `not_found`, and `catalog.search` does not find them.
- Student history, seats, waitlists and offers stay synthetic. No seat count was taken from the site.

## Where the facts come from, and what may be done with them

The three result pages were opened in a browser and saved by hand. The site answers plain scripted requests with 403; the few that were tried returned nothing, and no data here came from one. While this was prepared, some pages of the site were also opened one at a time in a tool-driven browser, to choose the courses and to compare them with the saved pages. No crawler was used. `dev/collect-public-courses.py` reads the saved files offline and writes everything here. The saved files stay on the contributor's machine; their hashes are in `sources.json`.

Kept: course codes, titles, units, days and hours, with a link to each lecture's page. Left out: descriptions, instructors, rooms, class numbers, seat counts, pictures and the university's logo. `contribution/dataset.json` declares the three pages as `collected` sources.

**Reuse is not settled.** What was found on 2026-12-15:

| Where | What it says |
| :--- | :--- |
| The class schedule, the registrar's page about it, the course catalog, the campus home page and its privacy policy | Nothing about reuse. Each carries a copyright notice of the UC Regents with all rights reserved |
| [The University of California's copyright FAQ](https://copyright.universityofcalifornia.edu/faqs/) | Facts and data are generally not eligible for copyright; a creative arrangement or display of data can be |
| [The terms of the campus API portal](https://developers.api.berkeley.edu/terms_of_service) | Data supplied through an API may not be stored for more than seven days. The API was not used here |
| [The site's robots.txt](https://classes.berkeley.edu/robots.txt) | Asks crawlers to stay out of `/search/`, where the three result pages are |

Only facts were taken, and nothing of the site's wording beyond course titles, its arrangement or its design. The FAQ supports keeping them, but it is general guidance and not a permission for this schedule, so the three sources are marked `review_required`. The approved proposal also said no course catalog would be copied; this catalog is an addition the reviewer asked for, recorded in [../../evidence/README.md](../../evidence/README.md). If the reviewer or a maintainer would rather not have the facts here, the fallback is the links alone.

## Checked with the repository's data check

```sh
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/university-course-registration
```

Its inputs and results are in [../../evidence/data/](../../evidence/data/record-kinds.md). The check rejects real links inside the data file it reads, because it is written for products whose records are made anonymous. Here the institution is named on purpose and each entry links to its source, so the links are in a file of their own.
