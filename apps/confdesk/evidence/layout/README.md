# ConfDesk layout comparison

Measured with the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill: both sides are opened in a real browser and the structure the browser laid out is compared. This is layout evidence for the [GUI evidence index](../README.md), not App acceptance.

**Result: average 0.64 over 3 page(s), pass mark 0.50, pass.** Open [`report/index.html`](report/index.html) from a checkout for the two pictures of each pair side by side and its structure table; the same tables are in [`layout-compare.txt`](layout-compare.txt).

| Pair | Original page | ConfDesk page | Score |
| --- | --- | --- | --- |
| `letter-request` | https://supportletters.acm.org/ (step 1 of 3, nothing entered) | `http://127.0.0.1:<port>/letters/correction` | 0.69 |
| `letters` | https://iccad.com/2026/travel/visa-invitation-letter | `http://127.0.0.1:<port>/letters` | 0.60 |
| `conference` | https://www.date-conference.com/registration | `http://127.0.0.1:<port>/conference` | 0.63 |

## How it was run

```sh
# 1. The App, on the dataset account `confdesk-wss27-p09` (LI Haoran
node apps/confdesk/examples/gui-demo.cjs --port 4543

# 2. Both sides, with the access link step 1 prints
python3 examples/workflows/trip-paperwork/layout-capture.py --confdesk "http://127.0.0.1:<port>/#access=<token>"

# 3. Score, and write report/
cd apps/confdesk/evidence/layout
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title "ConfDesk and the original pages" > layout-compare.txt
```

[`layout-capture.py`](../../../../examples/workflows/trip-paperwork/layout-capture.py) evaluates the skill's own `FACTS` and saves each picture with its `shoot`, in the JSON shape of `scripts/layout_facts.py`.

- App: ConfDesk 1.0.0 at the commit that adds these files, on the unmodified public Web Host (`runtime/web/server.cjs`).
- State: the dataset account `confdesk-wss27-p09` (LI Haoran, WSS 2027, synthetic) as delivered, at 2026-12-18 09:00 Pacific: registered, with the letter of 16 December.
- Browser: Google Chrome 158.0.8127.89, headless, through Playwright 1.56.0 for Python; viewport 1280×800, device scale 1; settle time 2500 ms after load. Facts version 9.
- Originals: the live pages, opened without an account on 2026-12-02. No MHTML capture was made or kept.
- The registration steps follow ConfTool, whose pages need an account on a conference's installation. They are not measured (see the N/A rows in the [evidence index](../README.md)); ConfTool's public documentation screenshots are compared by eye there.

## Files

- `reference.json`, `candidate.json`: the measured facts of each page, with its address.
- `shots-ref/`, `shots-app/`: the picture of what was measured (the first 2400 px at the window's width).
- `layout-compare.txt`: each pair's score and structure table.
- `report/`: the report page with its pictures. It loads nothing from elsewhere.

The pictures and addresses were checked for personal data: the originals are public pages opened without an account, and the App pages show only the synthetic dataset account.
