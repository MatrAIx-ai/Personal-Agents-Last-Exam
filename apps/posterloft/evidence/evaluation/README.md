# The evaluation data in the pages

Written by `node apps/posterloft/dev/capture-evaluation-pages.cjs` (do not edit by hand). Each account below was loaded into a real Web Host and Core through `env.load_seed`, and each picture is the page as the Host served it afterwards, in Chromium 141.0.7390.37 at 1440 × 900 with the browser in another zone and language. The run asserted that Core held exactly the seed it was given, that every page showed the phrases listed, and that no page logged an error or had a failed request. This is loading evidence; the pages themselves are tested by `tests/browser.cjs`.

## `dara`, as of 2026-12-09T14:10:00Z

The history stopped on the second morning of Hearthside 2026, 09:10 in the conference's zone, with the clock set to that time. One request of 1,299,122 bytes: `hearthside-2025`, `hearthside-2026`, 1000 papers, 113 sessions, 99 receipts. `env.load_seed` answered `ready`.

| Page | What it shows | Found on the page |
| :--- | :--- | :--- |
| [`dara-week.jpg`](dara-week.jpg)<br>`/program?edition=hearthside-2026` | The week of Hearthside 2026. The three middle days carry the poster and oral blocks of the program anchor. | "Hearthside 2026", "Poster Session 1" |
| [`dara-day.jpg`](dara-day.jpg)<br>`/program?edition=hearthside-2026&day=2026-12-09` | Wednesday, December 9: the first poster session is still ahead, the opening remarks are over. | "Poster Session 1", "Oral Session 1" |
| [`dara-agenda.jpg`](dara-agenda.jpg)<br>`/agenda?edition=hearthside-2026` | Her agenda: her own poster and consortium entry, and the sessions that hold what she starred. | "My agenda" |
| [`dara-author.jpg`](dara-author.jpg)<br>`/author?edition=hearthside-2026&paper=paper-h26-1004` | Author tasks for her poster: the presenter history (handed to a colleague and taken back), the files on file, the request a revision overtook. | "Knowledge Graph Embeddings and the Problem of Relation Patterns", "superseded" |
| [`dara-paper.jpg`](dara-paper.jpg)<br>`/paper?edition=hearthside-2026&id=paper-h26-1004` | The paper page of her poster, with a drafted title and abstract. | "Knowledge Graph Embeddings and the Problem of Relation Patterns" |
| [`dara-earlier-edition.jpg`](dara-earlier-edition.jpg)<br>`/program?edition=hearthside-2025&day=2025-12-02` | The same account a year earlier: Hearthside 2025 in Sydney's zone, every session past. | "Hearthside 2025", "Poster Session 1A" |

![The week of Hearthside 2026. The three middle days carry the poster and oral blocks of the program anchor.](dara-week.jpg)
![Wednesday, December 9: the first poster session is still ahead, the opening remarks are over.](dara-day.jpg)
![Her agenda: her own poster and consortium entry, and the sessions that hold what she starred.](dara-agenda.jpg)
![Author tasks for her poster: the presenter history (handed to a colleague and taken back), the files on file, the request a revision overtook.](dara-author.jpg)
![The paper page of her poster, with a drafted title and abstract.](dara-paper.jpg)
![The same account a year earlier: Hearthside 2025 in Sydney's zone, every session past.](dara-earlier-edition.jpg)

## `henrik`, as delivered

The delivered seed, at the end of the window (2026-12-31T23:59:59Z). One request of 1,609,573 bytes: `lemma-2025`, `lemma-2026`, `hearthside-2026`, 1180 papers, 169 sessions, 151 receipts. `env.load_seed` answered `ready`.

| Page | What it shows | Found on the page |
| :--- | :--- | :--- |
| [`henrik-first-edition.jpg`](henrik-first-edition.jpg)<br>`/program?edition=lemma-2025&day=2025-03-11` | LEMMA 2025, the earliest edition of the data, in Auckland's zone. | "LEMMA 2025", "Poster Session 1A" |
| [`henrik-author.jpg`](henrik-author.jpg)<br>`/author?edition=lemma-2025` | His three LEMMA 2025 papers after the conference: presenters, files and the declined request. | "declined" |

![LEMMA 2025, the earliest edition of the data, in Auckland's zone.](henrik-first-edition.jpg)
![His three LEMMA 2025 papers after the conference: presenters, files and the declined request.](henrik-author.jpg)
