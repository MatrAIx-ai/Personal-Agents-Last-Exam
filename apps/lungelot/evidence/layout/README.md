# Layout comparison: pending

**Status: pending. No reference page has been measured, so there is no layout score yet.** This folder holds only this note until the reference pages are saved as MHTML. The pairs, the reasons and the planned commands are below; [`../README.md`](../README.md) section 7 keeps the GUI evidence index.

## Why it is pending

- The reviewer's GUI note asks that the pages look like the modelled product, measured with the repository's `skills/env/skills/gui-layout-compare` skill. The reference side must be the live page or an MHTML saved from a live session of it; screenshots do not work as inputs.
- A's pages refuse scripted access. They are to be saved as MHTML from the author's browser session, driven by an assistant the author operates: one page at a time, at human pace, without sign-in, with location denied and non-essential cookies refused. This departs from the plan's "human-captured" reference screenshots and from the reviewer's request to drive A's pages by hand, and A's terms of use have not been read yet; both are disclosed here and in the evidence index and wait for the reviewer's answer. None is saved yet.
- B's terms of use forbid automated access, so B2 is to be saved by hand by the author. It is not saved yet. If it is not saved, the `cancel` pair is N/A with that reason.
- No page needs or uses a sign-in. Every capture is to be logged with the file, URL, time saved (UTC), viewport, banners and prompts, who saved it and what is masked.

## Planned pairs

The Lungelot side is always the evaluation dataset (`data/default-seed.json`) at its clock, 2026-11-18T09:00:00-07:00, on the public Web Host at 390 x 844. References are named by letter and path only; the README provenance line maps the letters.

| Pair | Lungelot state | Capture step | Reference | Status |
| --- | --- | --- | --- | --- |
| `membership` | the plan comparison, `/#page=membership&view=plans` (row M1a) | [02-compare-plans](../screens/02-compare-plans.png) | A2 `/gym-memberships/`, as it opens (a plan chooser, so our comparison view, not the overview) | pending: the MHTML is not saved |
| `cancel` | the Cancel page as it opens, `/#page=cancel` (row C0, "Before you cancel") | [43-cancel-open](../screens/43-cancel-open.png) | B2 `/members/cancel`, as it opens | pending: not saved by hand yet; N/A with that reason if it is not saved |
| `freeze` (conditional) | the Freeze page as it opens, `/#page=freeze` (row F1) | [27-freeze-open](../screens/27-freeze-open.png) | B2's freeze option, only if it opens without sign-in | conditional; otherwise N/A, with the rule comparison of the evidence index |
| Billing | none | none | none: charges, cards, payments and receipts are signed-in pages at A, B and C | N/A, with the rule comparison of the evidence index |

## What this folder will hold

Once the MHTML files exist, a run writes here:

- `reference.json`, stripped of its `shot` fields, with each `url` given as the reference's letter and path;
- `candidate.json`, the Lungelot side;
- `layout-compare.txt`, the comparison text;
- `report/`, the side-by-side report with the Lungelot pictures only;
- this README, then with the commands, the App commit, the Host, the browser and its version, the viewport and each pair's score, which also goes into the evidence index.

MHTML files and reference pictures are never committed.

Planned commands, from `skills/env/skills/gui-layout-compare` at 390 x 844, as its `SKILL.md` gives them: `scripts/layout_facts.py` once for the saved references (`file://` MHTML), once for the Lungelot pages (with `--first` and the Host's access link), then `scripts/layout_compare.py reference.json candidate.json > layout-compare.txt`.

## Tuning after the measurement

The sizes that decide the score are CSS custom properties in `gui/style.css`, so they can be tuned against the measured facts without a code change: `--top-h` (56px), `--page-pad` (16px), `--plan-cols` (1), `--tile-cols` (2), `--tile-min-h` (112px), `--option-cols` (1), `--option-min-h` (0px), `--hero-h` (176px), `--plans-hero-h` (148px), `--tabs-display` (flex) and `--card-min-h` (0px). The two scored pairs come from different chains, while Lungelot has one header and one page padding; once both are measured, the shared values are set for the best two-pair average and the difference kept is recorded in the other pair's row.

Two choices wait for the measurement: the included-features tiles of the plan comparison and the three option cards of the Cancel page count as card grids today. If A2 or B2 shows no grid, that needs shorter content or mixed classes, not only a CSS variable.
