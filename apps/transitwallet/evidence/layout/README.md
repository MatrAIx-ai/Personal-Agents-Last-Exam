# Layout comparison for transitwallet

Haixiang Tang

[Open the paired report from a checkout](report/index.html) · **pass** · average **0.5590** · 1/1 scored · threshold 0.50. [Detailed measurements](layout-compare.txt).

| Page | Live reference | App route | Score | Differences |
| --- | --- | --- | ---: | --- |
| planner | [Full page](shots-ref/planner.jpg) · [source](https://tfl.gov.uk/plan-a-journey/) | [/services](shots-app/planner-244b8435061420f6b2887681bbe2d24b18fc8f790a75c5bf16937bb8417e651a.jpg) | 0.5590 | The route form sits over a local map. The App keeps a top navigation bar and omits the advertising and favourites rail. |

## Account-only states

The following views were measured on the App and retained in [additional.json](additional.json). The original services require an account or a member booking. Public screenshots in the workflow guide provide visual context. These pairs are excluded from both input lists.

| App | Layout | Reason |
| --- | --- | --- |
| [/services?from=Civic](shots-app/choice-cf83f0f9828551b6247bfc9288d0740dd5b3ccb8501f8caed37c19b912ae4438.jpg) | N/A | Dial-a-Ride options require a member booking session in the native app. |
| [/services?ride=M2-out-feb](shots-app/ride-e049bd056f936d1b39b704abcf824eaef39bd8877fcbb82b2a213ceec82bdf26.jpg) | N/A | A ride detail is tied to a member reservation. Published PDF illustrations have no measurable DOM. |
| [/wallet](shots-app/wallet-e8d44050873dba865aa7c170ab4cce64d90839a34dcfd6cf71d14e0205443b1b.jpg) | N/A | Oyster journey statements require a linked card and authenticated account. |
| [/history](shots-app/history-259aa8ef98a8b91de574cd904138ef643240c23080cf24da4793a6f10a43fa9d.jpg) | N/A | Travel history requires a personal journey record and a linked Oyster card. |
| [/notifications](shots-app/messages-f5cccfb737512bedd4f2e39e7d72425ae8d3ebf8aa8ab6f966bef1fc916f5011.jpg) | N/A | Oyster notifications belong to a signed-in account. |
| [/upcoming](shots-app/upcoming-f13982744186359ea8cd35c3f682ec0577f15911415ac1fa720b62a73b8201d3.jpg) | N/A | Scheduled rides require a Dial-a-Ride membership. |
| [/assistance](shots-app/assistance-bfa1102f63afcdbcd5fd7aca6fc936f9fe587c6cf80d90b87f147f467c77f908.jpg) | N/A | The assistance request and equipment measurements are private to an assisted-travel booking. |

## Reproduction

- References captured 2026-12-28 and App views measured 2026-12-29 at 1280 × 900 CSS pixels. The reference images cover the full page and omit the 15 px scrollbar. The App pictures follow the measurement script's 2400 px vertical limit.
- The live originals used the version 9 layout calculations in a read-only Chromium session at scroll position zero after the content settled. The reader iterated direct text children of visible boxes with Range instead of a TreeWalker, used a Map for opacity, an array for picture coverage and tag names for SVG. No page content was injected. Reference URLs are public entry points without session data. Private originals and session files are excluded.
- The App was measured with Chrome 159.0.8154.110 on the shared Web Host 1.6.0 after network idle and 1200 ms. Account: Nia, the default full history with 12 additional departures. The source is the GUI in the commit containing this report, based on 989ad1ef8443a3bf982d5506d257740dd48c5945. The browser readback identifies the exact App package by digest.
- From the repository root run `node docs/validation/transitwallet-gui/layout.cjs` to measure the App again. The script starts an isolated Host, calls layout_facts.py and compares against the recorded facts.
- To rescore without a live session, run the following from this directory. The comparison uses the unmodified repository scoring script.

~~~sh
python ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title transitwallet > layout-compare.txt
~~~
