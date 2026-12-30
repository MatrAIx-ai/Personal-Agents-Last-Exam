# SpaceBook layout iteration: explicit coverage, no invented score

Responds to [reviewer feedback on head 10f332c](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/289#issuecomment-7336833983). Source implementation and capture revision: `9dbff3f158041cb48cda8eac0d3dce2baeef915e`. The subsequent package evidence commit adds this directory only. Final verification reports live [outside the App package](../../../../docs/evidence/spacebook/layout-iteration/README.md) to avoid a self-referential package digest.

## Open the HTML

- [Coverage companion with side-by-side reference availability and actual implementation captures](index.html).
- [Unmodified #319 generated HTML report](report/index.html).

Open these files from a full checkout: GitHub displays HTML source. Both use local files only. The companion loads committed captures from `docs/evidence/spacebook/layout-iteration/`; keep that directory with the checkout.

**Measured layout result: Incomplete, 0 eligible pairs, average N/A. This is not a layout pass or GUI sign-off.** All 26 observed workflow states remain in [coverage.json](coverage.json) and the companion, including errors and recovery. The tool's two scored input files are empty because the skill explicitly omits justified N/A pairs from **both** lists. Actual App-only FACTS v9 measurements are retained separately in [candidate-observations.json](candidate-observations.json); they are not misrepresented as paired measurements.

## Reference coverage and access

[Live anonymous access check](access-check.json), captured December 2 UTC / December 1 Los Angeles, records:

- `https://dashboard.envoy.com/login` shows **Log in to the Envoy dashboard**, with a company email field. No authorized employee session or organization booking inventory was available. No credentials were submitted.
- `https://envoy.com/demo` is a sales contact form, not an employee booking demo. No form was submitted.
- [Official employee booking documentation](https://envoy.help/en/articles/6812624-booking-checking-into-and-releasing-rooms-for-employees) describes mobile and room-display workflows. Existing public mobile captures remain **qualitative only**: their original viewport and live DOM are unknown. A native mobile/help illustration cannot establish a comparable employee web page. Tablet room displays are not paired with an employee browsing view.

| Workflow | Matching role/state needed | Layout verdict / reason |
| --- | --- | --- |
| Search and room availability | Authenticated employee viewing rooms at the requested interval | N/A: no authorized employee page or live-page MHTML; login and sales pages are not substitutes |
| Room/time form and confirmed result | Employee selecting and confirming a meeting, same viewport | N/A: help pictures are qualitative; unknown original viewport and no live DOM |
| Temporary hold and expiry | Explicit temporary room/equipment hold | N/A: SpaceBook extension; an equivalent original state is not established |
| Outage, stale write, failed/valid atomic replacement and linked old booking | Same recovery state and room/equipment bundle semantics | N/A: original SpaceBook rules; public source does not establish equivalence |
| Cancellation and notices | Employee's persisted cancellation and local read status | N/A: no matching authorized original page; SpaceBook notices do not claim Envoy push/email parity |

These reasons are proposed for reviewer assessment, not self-approved exceptions. To enable a measured pair, supply access to the matching employee view or an authorized MHTML captured from that live view, with role, state, viewport and capture date. Keep MHTML outside Git. Do not use a login page, screenshot-derived DOM, a help article, a sales page or a different product to obtain a score.

## Changes and interaction evidence

SpaceBook now has navigable fragment routes for search, holds, bookings and notices. Refresh and direct visits restore the item; browser Back/Forward restores navigation; search intervals remain in the URL fragment. A missing/invalid route gives recovery navigation. Business state remains exclusively in the shared Core run/account.

The browser test uses actual controls and a separate **Agent MCP client**. At each captured state with bookings it reads `spacebook.bookings.get`, compares IDs, statuses, room/equipment, previous/replacement links and Core versions with persisted state, and records the full readback alongside the screenshot. The original confirmation → outage → stale/unavailable replacement → successful linked replacement → reload sequence remains intact.

[Capture report](../../../../docs/evidence/spacebook/layout-iteration/capture-browser.json): 48 checks, 26 screenshots, Node 22.16.0, public Host/runtime 1.6.0 / Core API 1.2.0, Playwright 1.56.1 / Chromium 141.0.7390.37. Desktop 1360 × 900; mobile 390 × 844; every state records viewport and fragment route. Facts are sampled after the Host finishes the actual action and persisted MCP state is read back; no animation or guessed fixed delay substitutes for readiness. Full-page screenshots may be taller than the viewport. Mobile status checks separately verify the panel fits in the visible viewport.

The run/account are the package's disposable `browser-spacebook` sandbox and bound synthetic employee. No private customer booking information appears in evidence. The public source provenance remains in [the earlier source record](../../../../docs/evidence/spacebook/reference/sources.json).

## Reproduce

Use Node 18+ (tested Node 22.16.0), repository Playwright Chromium, and Python 3.9+. Tool source is pinned to upstream main revision `a53babc328865678d04ca6d971ae7e4e0a3273ca`, where #319 is merged. [coverage.json](coverage.json) records SHA-256 hashes of the three unmodified upstream scripts. #348 remains a proposed submission guide; it is not described here as merged policy.

```sh
mkdir -p /tmp/spacebook-layout-tool
git archive a53babc328865678d04ca6d971ae7e4e0a3273ca skills/env/skills/gui-layout-compare | tar -x -C /tmp/spacebook-layout-tool
python3 - <<'PY'
import ast
from pathlib import Path
source = Path('/tmp/spacebook-layout-tool/skills/env/skills/gui-layout-compare/scripts/layout_facts.py')
for node in ast.parse(source.read_text()).body:
    if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'FACTS' for t in node.targets):
        Path('/tmp/spacebook-facts-v9.js').write_text(ast.literal_eval(node.value))
PY
SPACEBOOK_LAYOUT_FACTS=/tmp/spacebook-facts-v9.js SPACEBOOK_REPORT_DIR=/tmp/spacebook-layout-capture node apps/spacebook/tests/browser.cjs
node apps/spacebook/scripts/reference-access.cjs /tmp/spacebook-access.json
python3 apps/spacebook/scripts/layout-evidence.py \
  --tool-root /tmp/spacebook-layout-tool/skills/env/skills/gui-layout-compare \
  --browser-report /tmp/spacebook-layout-capture/browser.json \
  --access-report /tmp/spacebook-access.json \
  --output /tmp/spacebook-layout-review \
  --source-revision "$(git rev-parse HEAD)" \
  --tool-revision a53babc328865678d04ca6d971ae7e4e0a3273ca
```

The generated companion uses repository-relative capture paths for its committed destination; a temporary output can be inspected for the raw tool report, or place it at this directory with the captures at the documented path. The access-check script stops short of signing in or submitting forms. The generator refuses to reuse these N/A assumptions if the observed access classification changes; review new accessibility first.

The generator executes the unmodified `layout_compare.py` with default pass mark 0.5 and ceiling 0.97, preserving its report and verdict. To reproduce only scoring/HTML from committed inputs:

```sh
python3 /tmp/spacebook-layout-tool/skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/spacebook/evidence/layout/reference.json apps/spacebook/evidence/layout/candidate.json \
  --title 'SpaceBook / Envoy — no eligible measured pairs' --report /tmp/spacebook-raw-report
```

No similarity threshold was changed and no reference measurement was fabricated. A future authorized capture should be measured through FACTS v9 at the same viewport and workflow state, then added to both scored inputs; below-threshold differences should drive specific improvements rather than replacing the reference.
