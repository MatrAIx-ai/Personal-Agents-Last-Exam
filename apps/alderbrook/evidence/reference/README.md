# Reference: written comparison only

## Why there is no Progressive page

Progressive is the workflow reference of the approved plan and of the posted GUI scope. Its claims center (claims list, claim summary, share photos and files) is shown only to a signed-in Progressive policyholder. The author has no Progressive policy, so no Progressive page in these states can be opened or captured. The public help pages named in the scope show no screenshot of the claims center (read on 3 December 2026). So every reference pair is N/A for layout scoring, as the `gui-layout-compare` skill and `docs/gui-standard.md` ask, and the comparison is written only.

## GEICO pictures: a substitute, not a reference

The pictures in `desktop/` and `narrow/` are GEICO pages from the author's own signed-in GEICO account, taken on 3 December 2026 (desktop 1048 x 1739, narrow window 440 x 956), beside the matching Alderbrook page at the same size. They are empty-state pages: the author has no GEICO claim. They are not Progressive pages, and none of them is a claim detail page. They are not scored. GEICO's text sits in closed shadow DOM, so each GEICO picture is blurred as a whole (the desktop `home` picture has every text replaced by X), and no picture holds readable personal data. The raw captures are kept on the author's machine, outside this repository. The GEICO account pages are dark because of the author's system setting; Alderbrook keeps its own light theme.

| Page | What the GEICO page shows | What Alderbrook shows | Main differences |
| --- | --- | --- | --- |
| Claims home (`geico-claims`, `alderbrook-claims`) | Start a claim with three choices (claim, glass, roadside) and an empty "Your claims" list | `/claims` on the account as of Mar 1, 2025 (no claim): two start choices (auto, renters) and the empty list message | Glass and roadside are outside the App. When a request waits, Alderbrook adds a "Waiting for your answer" block |
| Report a claim, first page (`report-claim`) | What to expect, then a Start button | `/claims/new`: what to expect, what to have ready, Start claim | The later form pages ask for a real loss on GEICO, so they were not opened |
| Policy (`policy`, desktop only) | Term tabs, a banner, policy details, vehicles and drivers | `/policies/pol-auto-2507`: term tabs, coverages, one drawing per vehicle, drivers | Alderbrook lists deductibles, limits and the rental benefit; no billing or documents |
| Account home (`home`) | A greeting band, a policy card, billing and renewal | `/policies`: a greeting band with a drawing and one card per policy | The App has no premiums or bills, so no billing box |

Pages with no picture at all: the claim summary, answer a request, the payments of a claim, the report form after its first page, and notifications. Their comparison is the text of the Progressive help pages in the evidence README.
