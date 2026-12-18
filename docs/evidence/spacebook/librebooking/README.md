# SpaceBook / LibreBooking: proposed alternative reference

This evidence proposes LibreBooking as the accessible reference for SpaceBook's ordinary-user booking workflows. Envoy's employee application requires an authorized organization session; its historical [N/A report](../../../../apps/spacebook/evidence/layout/README.md) remains unchanged. The approved SpaceBook proposal is unchanged. **Reviewer acceptance of this alternative and final GUI acceptance remain pending.**

## Sources, access and versions

- [Official LibreBooking source and demo credentials](https://github.com/LibreBooking/librebooking#-demo); [official demo entry](https://librebooking.readthedocs.io/en/latest/demo.html); [actual live application](https://librebooking-demo.fly.dev/Web/).
- Ordinary public demo user `user`, not an administrator. All booking data created here is synthetic; `user@example.com` is the demo's built-in identity. No personal account, company credentials or invitations were used.
- The public instance identifies itself as `v7.2.0-242-ge40635d55 (custom)`. This is a live demo observation, **not** a claim to have deployed an unmodified pinned release. It resets every 20 minutes. The final run records timestamps, version, reference number and screenshots in [workflow.json](reference/workflow.json).
- Chromium 141.0.7390.37, Playwright 1.56.1, Node 22.16.0. Desktop viewport 1360 × 900; mobile 390 × 844. Wait for form initialization/network idle and state assertions, then fonts and 1200 ms before reference capture. Full-page screenshots can exceed the viewport height.
- Candidate source revision `5de9df793baf25d5031558ea1a3bd7e621169dfc`; public Host 1.6.0 / Core API 1.2.0, synthetic `browser-spacebook` sandbox. [Candidate report](candidate/browser.json) contains its exact capture package hash and independent Agent MCP readbacks.
- The scripts measure actual live DOM with unchanged FACTS v9 from upstream main `a53babc328865678d04ca6d971ae7e4e0a3273ca`. [Tool hashes and state mapping](../../../../apps/spacebook/evidence/layout/librebooking/coverage.json).

## Ordered verification

| Action | Observed outcome / evidence |
| --- | --- |
| Log in as ordinary user | [Empty booking dashboard](reference/00-bookings.png) |
| Find A Time → tomorrow, 10:00–11:00 → search | [Available room/time results](reference/01-search.png) |
| Select an opening → enter a synthetic title → Create | [Form](reference/02-create.png), [successful creation with reference number](reference/03-created.png) |
| Fresh dashboard → direct saved reservation URL | [Persisted list](reference/04-persisted-list.png), [saved editable detail](reference/05-edit.png) |
| Inspect saved form at mobile viewport | [Mobile edit](reference/05-mobile-edit.png) |
| Change title and end time to 11:30 → Update | [Success](reference/06-updated.png), [reload preserves both values](reference/07-update-reloaded.png) |
| More → Delete → confirm | [Confirmation](reference/08-cancel-confirmation.png), [removed result](reference/09-deleted.png) |
| Reload dashboard | [Created reservation absent](reference/10-delete-reloaded.png); the run deletes only its own synthetic record |

The reference has five asserted checks spanning search, creation, persisted list/detail, modification and deletion. Earlier exploratory runs exposed icon-influenced accessible names and asynchronous form initialization; the final script uses the observed controls and waits for explicit success and reload assertions. Clicking a submit button alone is not counted as persistence.

## Comparable states and intentional differences

[Desktop measured report](../../../../apps/spacebook/evidence/layout/librebooking/desktop/report/index.html) · [Mobile measured report](../../../../apps/spacebook/evidence/layout/librebooking/mobile/report/index.html). Open the HTML from a full checkout; GitHub displays source. Results and structural differences are summarized in the [layout index](../../../../apps/spacebook/evidence/layout/librebooking/README.md).

All six planned pairs are retained regardless of score. Both sides use an ordinary user, their own booking and the same viewport. Dates/resource names differ because these are separate synthetic environments. The semantic stages match; product rules do not:

- Empty bookings: LibreBooking also shows announcements/resource availability; SpaceBook focuses on the empty list and next action.
- Availability: LibreBooking has a top navigation and a large time-search form followed by opening cards; SpaceBook has a side navigation, resource list and detail pane.
- Create parameters: LibreBooking directly creates a reservation; SpaceBook's corresponding input form creates a temporary hold before a separate confirmation. This is a comparison of **input collection**, not a claim that their allocation semantics match. LibreBooking exposes participants, recurrence and custom fields outside the approved SpaceBook scope.
- Edit: LibreBooking edits a full-page reservation form; SpaceBook opens a compact dialog over its saved booking. The mobile comparison uses editing on both sides, not a reference edit page paired with a candidate read-only result.
- Cancel confirmation: LibreBooking deletes the booking; SpaceBook retains a cancelled historical record. Only the decision/confirmation state is paired. Their different post-cancellation screens remain in the workflow evidence, not a fabricated identical state.

Temporary holds, expiration, disruption, stale version rejection, failed atomic replacement, reciprocal replacement links and notices have no established equivalent in this reference run. All 29 candidate captures remain available; [coverage.json](../../../../apps/spacebook/evidence/layout/librebooking/coverage.json) lists unpaired states and reasons. The measured subset does not claim complete reference coverage of the approved business scope.

## Reproduction

From the repository root, with the repository's Playwright installed:

```sh
python3 - <<'PY'
import ast
from pathlib import Path
p=Path('skills/env/skills/gui-layout-compare/scripts/layout_facts.py')
module=ast.parse(p.read_text())
value=next(ast.literal_eval(n.value) for n in module.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='FACTS' for t in n.targets))
Path('/tmp/spacebook-reference-facts.js').write_text(value)
PY
node docs/evidence/spacebook/librebooking/capture-reference.cjs /tmp/librebooking-reference /tmp/spacebook-reference-facts.js /tmp/librebooking-private-mhtml
SPACEBOOK_REPORT_DIR=/tmp/spacebook-candidate SPACEBOOK_LAYOUT_FACTS=/tmp/spacebook-reference-facts.js node apps/spacebook/tests/browser.cjs
```

Use a fresh demo cycle with an empty upcoming list; the script asserts this instead of deleting others' bookings. The demo may reset during a slow run; rerun in a fresh cycle rather than stitching states from different reservations. MHTML remains outside Git under `/tmp/spacebook-libre/verified-mhtml` for this run; it is transient local material, not a portable committed artifact. Session storage and credentials are not exported. PNGs and JSON contain the documented demo identity and synthetic reservation only.

To regenerate the reports from committed facts and screenshots, run `python3 docs/evidence/spacebook/librebooking/build-layout.py`. Defaults remain pass mark 0.5 and ceiling 0.97. This does not refetch the demo or alter facts.

## Measured outcome

Desktop: all 5 pairs scored, average **0.1400**, fail. Mobile edit: 1 pair scored, **0.6243**, pass for that pair. No overall layout pass is claimed. This is a workflow reference proposal with disclosed structural differences, awaiting reviewer assessment.

## Final package verification

Package revision `21c5ab736939b077fa0384b7d50a311704bf1e52`; SHA-256 `620631a5e9bc7117bf03bc0775072d12ad168c01e757b023f241bccd262bb321`. After adding the layout reports, [48 browser checks](final-candidate/browser.json) and [40 public verifier checks](common.json) pass on this exact package. The final browser run retains its own screenshots; original layout observations and their earlier package hash remain under `candidate/`. Executable App code is unchanged by the artifact commit. [HTML validation](html-check.json): 10 desktop and 2 mobile images decoded, zero broken images.

The repository's LifePack `pale-apps` source lock is refreshed to the artifact revision because it hashes all files under `apps/`. No dependency integrity checks are disabled.

LifePack regression: [39 tests passed](lifepack-tests.log).
