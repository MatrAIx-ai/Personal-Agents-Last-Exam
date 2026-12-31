# PalePay GUI Layout Comparison & N/A Documentation

- **App:** `apps/palepay` (`1.0.0`, Core API `1.2.0`)
- **Host / Repo Revision:** `43bb3f3a` (`runtime` `1.6.0`)
- **Reference product:** Venmo (`https://venmo.com`)
- **PalePay profile refreshed:** `2026-12-28`
- **Reference capture date:** `2026-12-19` (Help Center / fees URL reachability re-verified HTTP `200` on `2026-12-21`)
- **Browser & viewport:** Playwright `1.56.1` / Chromium `141.0.7390.37` (`1280x860` desktop, plus `768x1024` tablet and `390x844` mobile)
- **Synthetic run / account:** `layout-run` / `palepay-ana` (`Ana Morales`, `@ana-morales`, `person-ana`)

## Summary of Page Pairs (All Justified N/A Under `docs/gui-standard.md` §3)

Per the approved proposal (`proposals/environment/palepay-person-to-person-payments.md`) and `docs/gui-standard.md` Section 3, justified N/A pairs where the original platform page requires a signed-in private financial account are **omitted from `gui-layout-compare` measurement lists** rather than leaving an `incomplete` scored report. Official Venmo Help Center pages are listed strictly for manual qualitative review (never used in `gui-layout-compare` scoring), and raw third-party captures remain local outside git:

| PalePay route | Workflows | Target venmo.com page | Layout scoring status | Manual qualitative reference (HTTP 200 verified, never scored) |
| --- | --- | --- | --- | --- |
| `/` and `/activity/<id>` | 5. Activity & privacy | Home activity feed and transaction detail | **N/A** — requires a signed-in Venmo financial account | [Venmo Privacy & Feed Help](https://help.venmo.com/cs/articles/payment-activity-privacy-vhel197) |
| `/pay` | 2. Pay & 3. Request | Pay & Request composer and review step | **N/A** — requires a signed-in Venmo financial account | [Venmo Sending & Requesting Money](https://help.venmo.com/cs/articles/sending-and-requesting-money-vhel190) |
| `/requests` | 3. Request | Incomplete / pending requests | **N/A** — requires a signed-in Venmo financial account | [Venmo Payment Requests (Sending & Requesting Guide)](https://help.venmo.com/cs/articles/sending-and-requesting-money-vhel190) |
| `/splits` and `/splits/<id>` | 4. Split | Split payment / group share view | **N/A** — requires a signed-in Venmo financial account | [Venmo Splitting Purchases](https://help.venmo.com/cs/articles/splitting-purchases-vhel220) |
| `/balance` | 6. Balance & transfers | Wallet / Manage Balance and Transfer to Bank | **N/A** — requires a signed-in Venmo financial account | [About Venmo Fees & Bank Transfers](https://venmo.com/resources/our-fees) |
| `/people` | 1. Find people | Search people and Friends list | **N/A** — requires a signed-in Venmo financial account | [Venmo Finding Friends](https://help.venmo.com/cs/articles/adding-friends-on-venmo-vhel182) |
| `/people/<id>` | 1. Find people | Public signed-out profile (`https://venmo.com/u/venmo`) | **N/A** — live Chromium capture confirmed a sign-in gate with no content column, card grid, or list | Local raw capture SHA-256 recorded below; PalePay implementation screenshot in [`shots-app/profile-5d45a009.jpg`](shots-app/profile-5d45a009.jpg) |
| `/settings` | 5. Privacy & settings | Privacy and notification settings | **N/A** — requires a signed-in Venmo financial account | [Venmo Privacy Settings](https://help.venmo.com/cs/articles/payment-activity-privacy-vhel197) |

## Confirmed Sign-In Gate Capture for `/people/<id>`

We captured the public signed-out Venmo brand profile URL `https://venmo.com/u/venmo` (zero personal data) in Playwright Chromium on `2026-12-19` at `1280x860`:

- **Reference URL:** `https://venmo.com/u/venmo`
- **Capture date & viewport:** `2026-12-19`, `1280x860` (raw capture kept locally outside git per the approved proposal; SHA-256 `6bde3f1e3fab57a0f45bb539c3349606f3bcc0256240e5b4d9a22198c8366194`)
- **Observed behavior:** `venmo.com/u/venmo` renders a minimal sign-in wall showing only the circular avatar, `Venmo`, `@venmo`, `"Sign in to pay this person / Or create your Venmo account"`, and `"Sign in"` / `"Get Venmo"` buttons — with no content column, activity list, mutual friends, or payment composer.
- **Why omitted from `gui-layout-compare` scoring:** Under `docs/gui-standard.md` §3, `gui-layout-compare` cannot score a reference page that lacks a content column, card grid, or list, and keeping an unscored pair makes the run `incomplete`. We omit `/people/<id>` from measured scoring lists while keeping the raw Venmo capture locally (verified by SHA-256 above) and committing PalePay's own `/people/pr-owen-1` screenshot [`shots-app/profile-5d45a009.jpg`](shots-app/profile-5d45a009.jpg).
- **Qualitative visual comparison:** PalePay reproduces the centered circular avatar, bold display name, `@handle`, rounded primary blue pill CTA, and secondary outline action buttons while adding the in-scope join date, mutual-friend chips, and shared transaction history (and omitting Venmo's sign-in wall, which is out of scope).

## Agreed Alternative (Implementation Awaiting Final Acceptance)

As agreed by the reviewer on the approved proposal's Open Questions (`proposals/environment/palepay-person-to-person-payments.md`), because all Venmo financial pages sit behind a sign-in wall, PalePay uses this agreed N/A + manual comparison alternative (with final implementation acceptance pending):

1. Manual qualitative review of PalePay's 8 pages against the verified Venmo Help Center documentation and PalePay's [`shots-app/profile-5d45a009.jpg`](shots-app/profile-5d45a009.jpg);
2. 26 ordered start → action → result browser screenshots across 9 workflow sequences (`wf1`–`wf8` plus `wf9-stale-version`) in [`../demos/`](../demos/index.json);
3. Automated real-browser Playwright suites (`tests/gui-browser.cjs` and `tests/gui-design.cjs`) verifying all 6 workflows, single-use previews, lost-response idempotent retry, `approval_required` / `approval_mismatch` refusal with zero money moved, live MCP/event refresh, reload/back/forward/direct routes, not-found routes, full 2025–2026 evaluation dataset rendering, and 390 / 768 / 1280 px responsive accessibility rules.
