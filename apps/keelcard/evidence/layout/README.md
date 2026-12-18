# Keelcard layout comparison

Keelcard models the Privacy.com virtual card web app. Its public sign-in page is the only page of that app that opens without an account, so it is the one measured pair. Each other workflow page needs a signed-in Privacy.com account with real cards and payment history, so those pairs are N/A in the [evidence index](../README.md). No account was created for this comparison and no reference page was saved from a private session.

| Pair | Viewport | Reference | Keelcard | Score | Result |
| --- | --- | --- | --- | --- | --- |
| entry | 1440 x 900 | https://app.privacy.com/login | `/` (welcome page) | 0.82 | pass |
| entry | 390 x 844 | https://app.privacy.com/login | `/` (welcome page) | 0.89 | pass |

Each run has one requested pair, and both are scored, so each run is complete. The reports are [report/index.html](report/index.html) and [mobile-390/report/index.html](mobile-390/report/index.html). GitHub shows them as source; open them from a checkout.

Both sides have a centered sign-in panel with a wordmark, a heading, a short line of text and one primary action. Keelcard shows the bound account owner and the connection's access in place of the email and password fields, because the local Host session already authenticates the browser. Content width agrees at 95% and 93%. Content start agrees at 63% and 79%. The live reference shows a cookie notice on a first visit, which sits at the lower left and pulls its measured content start toward the edge.

## Capture details

- App commit: `a64b2e1` on `environment-proposal/keelcard-virtual-cards`.
- Host: `runtime/web/server.cjs` from public runtime 1.6.0, Node v24.22.1.
- Browser: Google Chrome 156.0.8078.47, headless, through Python Playwright 1.56.0 (`tests/gui_layout_compare/requirements.txt`).
- Settle time: 4000 ms for the reference, 1500 ms for Keelcard.
- Synthetic run: `kc-demo`, sandbox profile, fixture (a), Grace Adeyemi's household, fresh state directory.
- Reference capture: live page, 3 December 2026, first visit with no cookies. The page holds no personal data.

## Commands

From the repository root, start the Host and keep its printed access link:

```sh
node runtime/web/server.cjs --app keelcard --run kc-demo --profile sandbox --state-dir /tmp/kc-lc/state
```

Then, with `ACCESS` set to the printed link and `ORIGIN` to its origin, for each viewport (1440 x 900 here, 390 x 844 in `mobile-390/`):

```sh
S=skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_facts.py reference.json --width 1440 --height 900 --settle-ms 4000 --shots shots-ref entry=https://app.privacy.com/login
python3 $S/layout_facts.py candidate.json --width 1440 --height 900 --settle-ms 1500 --shots shots-app --first "$ACCESS" "entry=$ORIGIN/"
python3 $S/layout_compare.py reference.json candidate.json --title "Keelcard and Privacy sign-in (1440 x 900)" > layout-compare.txt
```

`layout_compare.py` writes `report/` beside `reference.json`. The access token is not stored in the facts files.
