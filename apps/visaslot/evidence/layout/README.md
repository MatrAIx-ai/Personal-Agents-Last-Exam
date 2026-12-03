# VisaSlot layout comparison

Measured with the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill: both sides are opened in a real browser and the structure the browser laid out is compared. This is layout evidence for the [GUI evidence index](../README.md), not App acceptance.

**Result: average 0.77 over 3 page(s), pass mark 0.50, pass.** Open [`report/index.html`](report/index.html) from a checkout for the two pictures of each pair side by side and its structure table; the same tables are in [`layout-compare.txt`](layout-compare.txt).

| Pair | Original page | VisaSlot page | Score |
| --- | --- | --- | --- |
| `book-calendar` | BLS booking page with Los Angeles, Schengen and Individual chosen and the date picker open. The state has no address of its own: the script follows the page's own choices from https://software.blsgermanyvisa.com/bls_appmnt/bls-appointment-usa/ (each choice is a link with a one-time token, which is the `url` recorded in `reference.json`) | `http://127.0.0.1:<port>/book?center=de-losangeles` | 0.83 |
| `book-time` | The same page after the first available day is chosen in the date picker | `http://127.0.0.1:<port>/book?center=de-losangeles&date=2027-01-12&time=09:00` | 0.77 |
| `documents` | https://www.germany.info/us-en/service/visa/business-visa-963542 | `http://127.0.0.1:<port>/documents` | 0.70 |

## How it was run

```sh
# 1. The App, on the dataset account `visaslot-p09` (LI Haoran
node apps/visaslot/examples/gui-demo.cjs --port 4542

# 2. Both sides, with the access link step 1 prints
python3 examples/workflows/trip-paperwork/layout-capture.py --visaslot "http://127.0.0.1:<port>/#access=<token>"

# 3. Score, and write report/
cd apps/visaslot/evidence/layout
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title "VisaSlot and the original pages" > layout-compare.txt
```

[`layout-capture.py`](../../../../examples/workflows/trip-paperwork/layout-capture.py) evaluates the skill's own `FACTS` and saves each picture with its `shoot`, in the JSON shape of `scripts/layout_facts.py`.

- App: VisaSlot 1.0.0 at the commit that adds these files, on the unmodified public Web Host (`runtime/web/server.cjs`).
- State: the dataset account `visaslot-p09` (LI Haoran, synthetic) at 2026-12-18 09:00 Pacific, with his visa file registered over MCP.
- Browser: Google Chrome 158.0.8127.89, headless, through Playwright 1.56.0 for Python; viewport 1280×800, device scale 1; settle time 2500 ms after load. Facts version 9.
- Originals: the live pages, opened without an account on 2026-12-02. No MHTML capture was made or kept.
- The BLS page scrolls inside an inner frame. It is measured unscrolled, so its header and banner are where the browser laid them out; its picture is then taken with the form scrolled into the window, because a window picture of the unscrolled page would show only the banner.
- On the BLS page the payment notice is closed with its ×, not accepted. Nothing is typed and nothing is submitted; choosing a day in its date picker reloads the page with that date and asks nothing personal.

## Files

- `reference.json`, `candidate.json`: the measured facts of each page, with its address.
- `shots-ref/`, `shots-app/`: the picture of what was measured (the first 2400 px at the window's width).
- `layout-compare.txt`: each pair's score and structure table.
- `report/`: the report page with its pictures. It loads nothing from elsewhere.

The pictures and addresses were checked for personal data: the originals are public pages opened without an account, and the App pages show only the synthetic dataset account.
