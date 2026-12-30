# LibreBooking web workflow comparison

[Stage pairs, ordered replay, data evidence and reproduction](../../../../../docs/evidence/spacebook/web-review/README.md) · [Source URLs and unmatched states](coverage.json).

| Ordinary user stage | Desktop 1360 × 900 | Mobile 390 × 844 |
| --- | ---: | ---: |
| Search results | 0.7885 | 0.8457 |
| Enter details | 0.9935 | 0.8490 |
| Edit confirmed booking | 0.9935 | 0.9137 |
| Confirm cancellation | 0.9826 | 0.9926 |
| Overall | [0.9395 pass](desktop/report/index.html) | [0.9002 pass](mobile/report/index.html) |

Open the HTML reports locally. Captures use Chromium 141.0.7390.37 and SpaceBook source b195899 on public Host 1.6.0 with a synthetic employee. LibreBooking demo v8.0.0-203-gd91087390 was captured on 2026-12-29 UTC with the public ordinary user. Envoy documentation is qualitative only. The reference waits for fonts and 1200 ms after each state. SpaceBook waits for the Host and controls to settle. Run `python3 docs/evidence/spacebook/web-review/build-layout.py` from the repository root to reproduce the reports from the delivered facts. Layout facts v9, pass mark 0.5 and ceiling 0.97 are unchanged.
