# Layout evidence

Reference pages measured 2026-12-13; candidate pages remeasured
2026-12-15 after the unlicensed box-art removal and re-review fixes
(library rows now 3 cells, matching the reference).
Viewport 1440x1000, Chromium (Playwright 1.56.0), settle 6 s per page,
full-page pictures clipped to the first 2400 px by the skill's `shoot`.
Candidate command: `layout_facts.py candidate.json --width 1440
--height 1000 --browser chromium --settle-ms 6000 --shots shots-app
--first <evidence-host access URL> mt-game-library=<host>/#/mt-game-library
mt-reserve-table=<host>/#/mt-reserve-table`, then `layout_compare.py
reference.json candidate.json`.

Pairs (names match the GUI routes):

| Pair | Reference | Candidate | Score |
| --- | --- | --- | --- |
| mt-game-library | https://live.snakesandlattes.com/library/ | shared Web Host `/#/mt-game-library` | 0.71 |
| mt-reserve-table | https://www.snakesandlattes.com/booking-all | shared Web Host `/#/mt-reserve-table` | 0.70 |

Average 0.70 over 2 pages, pass mark 0.50 -> pass (`layout-compare.txt`,
report in `report/index.html`, opens from a checkout).

Declared-pair note: the approved library pair is
https://www.snakesandlattes.com/library , but that page embeds the game list
in an iframe (`live.snakesandlattes.com/library/`); the layout FACTS script
cannot see iframe content and returns no content/cards/rows for the declared
page, leaving it unscored. The embedded live library document — the actual
game-list page the declared page displays — was therefore measured as the
reference, and a screenshot of the declared page is kept at
`shots-ref/declared-library-page.jpg` for context. Worst rows: library top
bar (candidate 74 px yellow bar, embedded reference has none — the declared
page's bar) and content width (994 vs 447, the reference clusters text
left); reserve list rows (candidate upcoming-reservation rows are narrower/
shorter than the reference location rows) and picture share (candidate cafe
photo, reference none).

N/A pairs: mt-game-detail, mt-waitlist, mt-session — Snakes & Lattes has no
separate public detail, waitlist or session page.

Candidate run: `scripts/evidence-host.cjs` (MeepleTable + Mail 1.3.0, full
`cafe-001` seed, run `meepletable-layout`), access URL opened first so both
pages share the host session. Reference pages were fetched live on
2026-12-13 through this environment's egress proxy; the proxy intercepts
TLS, so the reference browser context used `ignore_https_errors=True`.
Scoring used the repo skill unmodified (`layout_facts.py` FACTS/shoot,
`layout_compare.py`); only page loading was wrapped for the proxy and the
booking page's slow `domcontentloaded`. No MHTML is committed.
