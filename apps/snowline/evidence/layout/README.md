# Layout evidence — NOT measured yet (honest status)

Planned pairs (one page URL per pair, Epic Pass only):
- `sl-pass-list` — https://www.epicpass.com/pass-results/passes.aspx
- `sl-lesson-book` — https://www.epicpass.com/experiences/epic-ascent.aspx
- `sl-rental-reserve` — https://www.epicpass.com/benefits/rentals.aspx
- `sl-weather-warning` — https://www.epicpass.com/ (home-page conditions state)
- `sl-lesson-manage` — N/A: the account page shows a real customer's purchases.
- `sl-lift-status` — N/A: no actual Epic Pass lift-status page URL is named;
  the view is built from Epic Pass components and the skill scores pages, not
  a page section.

Status: **not measured**. No live reference capture (live page or authorized
MHTML) was available in the implementation environment, so there are no
`reference.json` / `candidate.json` / `layout-compare.txt` / `report/` files
and no scores are claimed. The pages pass by eye, not by score: when measured,
the comparison rows must record what still differs by eye beside Epic Pass,
each with its reason (invented branding/names, generated pictures instead of
photography, denser card grids). Candidate screenshots of the six views are in
`evidence/captures/` (see its README for how they were taken).

To measure: save each reference page as MHTML from a live session (kept
outside the repo), serve the App through the Web Host, then run
`pale-env:gui-layout-compare` (`layout_facts.py --shots` on both sides,
full-page reference, then `layout_compare.py`) and commit the outputs here.
