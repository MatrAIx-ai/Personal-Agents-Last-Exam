# Layout evidence

Scored pairs (public Zola pages): `vp-venue-list` =
https://www.zola.com/wedding-vendors/wedding-venues, `vp-vendor-list` =
https://www.zola.com/wedding-vendors. `vp-guest-list`, `vp-budget` and
`vp-rsvp` are justified N/A: the corresponding Zola pages are
couple-account/sign-in pages with no public equivalent.

Candidate re-measured 2026-12-24 after adding the Vendors promo card
(vendor-list 0.55, venue-list 0.54, average 0.54, pass mark 0.50;
reference pages not re-fetched, so `reference.json` remains the
2026-12-14 live measurement), 2026-12-17 after the Chenngzz small-fixes GUI pass
(one-venue plain line, 390px stacking; vendor-list 0.56, venue-list 0.54,
average 0.55, pass mark 0.50; reference pages unreachable from that run, so
`reference.json` remains the 2026-12-14 live measurement), 2026-12-16 after
the Copilot GUI fix, and 2026-12-15 after
the GUI fixes (count line, credits, confirm steps); the live reference pages could not be re-fetched from that
run's network, so `reference.json`/`shots-ref/` remain the 2026-12-14 live
measurement below and the compare was re-run against them: average 0.55 on 2026-12-16 (0.56 on 2026-12-15). Reference originally re-measured 2026-12-14 on the live reference pages with their scripts kept
(Chromium via Playwright, viewport 1440x1000, settle 2500 ms, full-page
captures clipped to the first 2400 px). The reference URLs recorded in
`reference.json` are the live https URLs, and `shots-ref/` shows the pages as
measured. Candidate served by the shared Web Host from run `gui-layout-2`
(default seed `dataset/seeds/wedding-001.json`). This replaces the earlier
measurement from a script-stripped local mirror.

Commands (from repo root):

    node apps/vowplan/scripts/serve-gui.cjs gui-layout-2 .vowplan-state
    python3 apps/vowplan/scripts/measure-layout.py '<access-url>'
    python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
      apps/vowplan/evidence/layout/reference.json \
      apps/vowplan/evidence/layout/candidate.json --title 'VowPlan and Zola'

`measure-layout.py` uses the gui-layout-compare FACTS probe for both sides;
set `VOWPLAN_PROXY` if the reference site is only reachable through a local
forwarding proxy. No personal data is in the captures (signed-out public
pages).

Result (`layout-compare.txt`, report in `report/index.html`): venue-list
0.54, vendor-list 0.55, average 0.54 over 2 pages (2026-12-24 candidate), pass mark 0.50. Known
mismatches: Zola's top band is taller (189-228 px vs 86 px) and its cards
are narrower (220 px vs 364 px). The reference facts still carry a 430 px
side rail and a -390 px content offset; that is what the probe measures on
the live pages too (their style carousel), not a mirror artefact.
