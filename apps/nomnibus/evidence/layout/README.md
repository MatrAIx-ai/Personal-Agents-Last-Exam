# GUI layout comparison: N/A for every pair

Recorded 2026-12-15. Method: `skills/env/skills/gui-layout-compare/SKILL.md` and its `references/what-does-not-work.md`.

No pair is measured. Every planned pair is N/A for the reasons below. Under the skill, justified N/A pairs are left out of both measurement lists, so this folder holds no `reference.json`, `candidate.json`, `layout-compare.txt` or `report/`. This is a layout result only. It says nothing about whether the pages work: `evidence/gui-sequences.json` covers that.

## Planned pairs

[A]–[G] are the public pages of proposal §1, listed in the App README under "Reference and provenance". The sources come from the GUI table in proposal §4.

| Pair | Implemented page and state (`evidence/README.md` §4) | Reference sources | Layout |
| --- | --- | --- | --- |
| Week | Week, steps 01–08 and 29 | [A], [D], [F] | N/A: no signed-in week page. [A] and [D] show the week only as product images on marketing pages; [F] is CLI text |
| Menu and dish | Menu and dish, steps 09–16 | [A], [C] | N/A: no signed-in menu page. [A] shows dish cards as product images; [C] is a restaurant help page |
| Orders and budget | Orders and budget, steps 17–23 | [B] | N/A: no signed-in orders page. [B] is a help page; the budget breakdown has no public picture |
| Profile | Profile, steps 24–28 | [A] | N/A: no signed-in preferences page. [A] shows preferences only as product images |
| Ratings and reports | Ratings and reports, steps 30–35 | [B] | N/A: no signed-in ratings page. [B] is a help page; report decisions have no public picture |

## Why each pair is N/A

1. **Behind sign-in.** The reference's employee pages (week, menu, orders and budget, preferences, ratings and reports) exist only behind sign-in. Its public help pages [B] and [C] ask visitors to log in for help specific to their account.
2. **Excluded by the scope.** The approved scope excludes accounts and crawling (proposal §4, "Data and image collection"), so no signed-in session can be opened, measured or saved.
3. **Not valid inputs.** The skill measures the live page or an MHTML saved from a live session of that page, in the same state on both sides.
   - Screenshots do not work as a reference, and neither do archived copies.
   - A help article about a step is not that step's page.
   - What is public here is marketing pages ([A], [D]) whose app pictures are images inside device frames, help pages ([B], [C]) and a README ([F]). Measuring them would score a different page.

## What would make a pair measurable

- **The reference page itself.** A live signed-in employee session of the reference page, or an MHTML saved from one with CDP `Page.captureSnapshot`. It must be in the same state as the implemented step, at the evidence viewport of 1280×900.
- **The measurement.** Run `scripts/layout_facts.py` on both sides and `scripts/layout_compare.py` on the pair. The MHTML stays outside the repository.
- **The obstacle.** This needs an employee account at a company that uses the reference. The approved scope excludes such an account, so adding one is a scope change for design review.

Until then, the comparison is by rule text: `rule-comparison.md` in this folder maps each page and [F]'s commands to what [A]–[G] state. The public pages [A]–[D] and [F] were captured on 2026-12-15 with headless Chromium 141.0.7390.37 at 1280×900: viewport and full-page pictures plus MHTML. They go to the PR as attachments (owner). They are not in the package, and the MHTML files stay outside the repository.
