# Layout comparison for warrantydesk

Haixiang Tang

[Open the paired report from a checkout](report/index.html) · **pass** · average **0.7675** · 4/4 scored · threshold 0.50. [Detailed measurements](layout-compare.txt).

| Page | Live reference | App route | Score | Differences |
| --- | --- | --- | ---: | --- |
| home | [Full page](shots-ref/home.jpg) · [source](https://mysupport.apple.com/) | [/devices](shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg) | 0.5384 | The live account has one device. Maya has several, so the photo grid occupies more space. The centre of the page retains recent activity and a serial lookup. |
| coverage | [Full page](shots-ref/coverage.jpg) · [source](https://checkcoverage.apple.com/) | [/device?id=HD8KM42VNZ4](shots-app/coverage-c3a3091b9d32267d0b3175ee14f70a1e0b3d7292d0a0fa45020ced5fb764d620.jpg) | 0.8910 | The device header precedes coverage and the repair link. The inspection decision applies to advance replacement only. |
| choice | [Full page](shots-ref/choice.jpg) · [source](https://getsupport.apple.com/topics) | [/service?id=HD8KM42VNZ4](shots-app/choice-cf83f0f9828551b6247bfc9288d0740dd5b3ccb8501f8caed37c19b912ae4438.jpg) | 0.9961 | The topic grid links to actual account actions. It has fewer topics than Apple and offers no unsupported repairs. |
| estimate | [Full page](shots-ref/estimate.jpg) · [source](https://getsupport.apple.com/solutions) | [/options?id=HD8KM42VNZ4](shots-app/estimate-79e1d925e79c904a9cf8ef433d2eb255d5e3f1a881e45d7e3ea1121a86da1749.jpg) | 0.6444 | Each card shows the refundable hold for an inspection. The reference shows a repair price by channel. No article list or store locator is needed. |

The cross-page warnings for home and estimate reflect repeated device tiles on a multi-device account and similar two-column controls on the topic and estimate screens. The corresponding screenshots and ordered links show each page in its actual state. The reference sequence was My Support → device coverage → Request a Repair → Get started → select the phone → Repairs & Physical Damage → Battery service → options. No reservation or order was placed. Account identifiers, serials, dates and local details were masked after measurement.

## Level 3 exclusions

| State | Result | Reason |
|---|---|---|
| Quote and hold | N/A | Personal authorisation amount in a live service order |
| Withdrawal | N/A | Requires an existing advance replacement |
| Collection | N/A | Address-specific courier dates require a return order |
| Receipt and release | N/A | Requires an actual parcel and card posting |
| Billing | N/A | Private invoices and serial numbers |


## Reproduction

- References captured 2026-12-28 and App views measured 2026-12-29 at 1280 × 900 CSS pixels. The reference images cover the full page and omit the 15 px scrollbar. The App pictures follow the measurement script's 2400 px vertical limit.
- The live originals used the version 9 layout calculations in a read-only Chromium session at scroll position zero after the content settled. The reader iterated direct text children of visible boxes with Range instead of a TreeWalker, used a Map for opacity, an array for picture coverage and tag names for SVG. No page content was injected. Reference URLs are public entry points without session data. Private originals and session files are excluded.
- The App was measured with Chrome 159.0.8154.110 on the shared Web Host 1.6.0 after network idle and 1200 ms. Account: Maya, second complete account in the delivered 2025–2026 data. The source is the GUI in the commit containing this report, based on 54846be0f01920020b871e3340deaa4174d39f58. The browser readback identifies the exact App package by digest.
- From the repository root run `node docs/validation/warrantydesk-gui/layout.cjs` to measure the App again. The script starts an isolated Host, calls layout_facts.py and compares against the recorded facts.
- To rescore without a live session, run the following from this directory. The comparison uses the unmodified repository scoring script.

~~~sh
python ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title warrantydesk > layout-compare.txt
~~~
