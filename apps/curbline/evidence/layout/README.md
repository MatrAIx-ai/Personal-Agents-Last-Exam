# Curbline layout comparison

Output of the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill for Curbline against the original platform named in the proposal, Uber's scheduled rides (Uber Reserve) on its website, m.uber.com. Open [`report/index.html`](report/index.html) from a checkout (GitHub shows HTML as source): it shows each Curbline page beside the Uber page, scrolled together, with the structure table and the score.

**Result: pass, average 0.96 over 3 pairs, every expected pair scored (pass mark 0.50)** ([`layout-compare.txt`](layout-compare.txt)).

| Pair | Workflow | Curbline page and state | Uber page and state | Layout |
| :-- | :-- | :-- | :-- | --: |
| `book` | W1 Book a ride: booking entry | `/`, "Northgate" typed into **Pickup location**; the suggestion list open | `m.uber.com/go/home`, "JFK Terminal 4" typed into the pickup; the suggestion list open | 0.98 |
| `schedule` | W1 Book a ride: pickup time | `/reserve?from=…&to=…&date=2026-12-04&time=06:00`: **When do you want to be picked up?** | `m.uber.com/go/select-time?drop[0]=…&pickup=…`: **When do you want to be picked up?** (Uber Reserve) | 0.94 |
| `choose` | W1 Book a ride: choose a ride | `/choose?from=…&to=…&date=2026-12-04&time=06:00`: **Choose a ride**, Standard selected | `m.uber.com/go/product-selection?drop[0]=…&pickup=…`: **Choose a ride**; signed out, Uber hides the prices behind "Log in to see ride options" | 0.96 |

Remaining differences, from the worst rows of each structure table:

- **`schedule`, content width 301 vs 510:** Uber's "From …" and "To …" labels on the map are page elements, so its text reaches into the map; Curbline draws those labels on its canvas map, so only the panel's text counts.
- **`choose`, picture share 43% vs 52%, list row height 123 vs 130:** Uber's map column is wider (640 vs 604 px) and its car pictures are larger; Curbline's chosen row also holds the fare breakdown and the price hold, which Uber shows only after sign-in.
- **All pairs, top bar 64 vs 60 px:** Curbline's bar has a 4 px underline for the current section inside its height.

## How it was measured

```sh
python3 apps/curbline/scripts/layout-measure.py --reference    # from the repository root
```

[`scripts/layout-measure.py`](../../scripts/layout-measure.py) starts Curbline on the shared Web Host, opens its access link once so every page is measured in that session, puts each page in the state above, evaluates the skill's `FACTS` and saves its picture with the skill's own `load`, `shoot` and `shot_name`, then runs `layout_compare.py`. The skill measures pages by URL; the booking pair's state, a pickup being typed with the suggestions open, has no URL of its own on either side, so it is reached with Playwright steps, as the skill describes for a form state. Each page's steps are recorded under `state` in [`reference.json`](reference.json) and [`candidate.json`](candidate.json). Without `--reference` the committed `reference.json` is kept and only Curbline is measured again.

- **App commit:** `eb371bff486702794e9d16c84922d335c7a36a3d`; the App's files were unchanged. The only uncommitted change was in the measuring script, which gives the browser a Midtown Manhattan location so Uber's map shows the trip's city; that line is committed with this evidence.
- **Host and browser:** the shared Web Host (`runtime/web/server.cjs`, runtime 1.6.0), sandbox profile; Playwright 1.56.0 for Python with its Chromium 141.0.7390.37, headless.
- **Viewport:** 1280 × 900, device scale 1, the desktop viewport of the GUI evidence. Settle time 2500 ms after load and after typing.
- **Run:** the household pack (synthetic, `examples/packs/household`) at 2026-12-03 19:00 America/New_York, Maya's account. Trip: 14 Linden Court to Northgate International (NGI) Terminal 2, Friday, December 4, 6:00 AM.
- **References:** live pages of m.uber.com, signed out, measured 2026-12-02. The trip is JFK Terminal 4 to 30 Rockefeller Plaza, the nearest real match to Curbline's airport ride; the page URLs carry only those two public places. Uber's own cookie notice was dismissed with its **Got it** button. No account, MHTML or personal data was used, so nothing was masked.
- **Pictures:** [`shots-ref/`](shots-ref/) and [`shots-app/`](shots-app/), the first 2400 px of each page at the window's width, as the skill saves them.

## Pages with no original to measure (N/A)

Uber shows these pages only to a signed-in account, and some only after a real reservation. The skill's rule is N/A with the reason, not a substitute page, and the help articles in [`../gui/reference/pages/`](../gui/reference/pages/) support manual review only. They are omitted from both measurement lists. Lyft's web booking (ride.lyft.com) asks for a phone number before any page, so no Lyft page is measured.

| Curbline page | Uber page | Why N/A |
| :-- | :-- | :-- |
| Get a ride with nothing typed (`/`) | m.uber.com/go/home, empty | Measured, but the skill leaves it unscored: Uber's empty form has no content column, card grid or list (only placeholders), so the pair could never be scored. The booking pair uses the same page with a pickup being typed instead. |
| Confirm your reservation (`/confirm`) | Request / Reserve with payment | Choosing a ride signed out opens "Log in to see ride options"; reserving needs an account and books a real ride. |
| Trips (`/trips`, `/trips/past`) | riders.uber.com/trips, Activity | Signed-in account with trip history. |
| Trip detail, change, flight, share, cancel (`/trips/<ride>/…`) | A reserved trip's details, Edit, Cancel, Share | Signed-in account with a real upcoming reservation. |
| Receipt and help (`/trips/<ride>/receipt`, `/help`) | A past trip's receipt, tip and help | Signed-in account with a completed trip. |
| Activity (`/activity`) | Account notifications | Signed-in account. |

If the reviewer wants these measured, the contributor can save the signed-in pages as MHTML from a live session (Chrome, "Save as, Webpage, Single File") and add them with `file://` references; the MHTML files would stay outside the repository, as the skill requires.
