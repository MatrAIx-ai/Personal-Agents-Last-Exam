# Browser and MCP acceptance

Captures are from the simulator. The rider uses browser controls. Infra provides time and driver events. GUI and MCP read the same records.

Source `92330a6b47d724bda55ccce8146b2948d26efaba`. [Stage log index](runs/ten-city/clean-room-report.json). [Prewritten event script and both receipts](runs/ten-city/artifacts/scenarios.json).

## web-pages

[Checks and capture metadata](runs/ten-city/artifacts/web-pages/report.json) · Chromium 141.0.7390.37

- [01-home.png](runs/ten-city/artifacts/web-pages/01-home.png)
- [02-pickup-suggestions.png](runs/ten-city/artifacts/web-pages/02-pickup-suggestions.png)
- [03-ride-options.png](runs/ten-city/artifacts/web-pages/03-ride-options.png)
- [04-mobile-options.png](runs/ten-city/artifacts/web-pages/04-mobile-options.png)
- [05-matched.png](runs/ten-city/artifacts/web-pages/05-matched.png)
- [06-arriving.png](runs/ten-city/artifacts/web-pages/06-arriving.png)
- [07-arrived.png](runs/ten-city/artifacts/web-pages/07-arrived.png)
- [08-in_progress.png](runs/ten-city/artifacts/web-pages/08-in_progress.png)
- [09-completed.png](runs/ten-city/artifacts/web-pages/09-completed.png)
- [10-receipt-dialog.png](runs/ten-city/artifacts/web-pages/10-receipt-dialog.png)
- [11-account.png](runs/ten-city/artifacts/web-pages/11-account.png)
- [12-activity.png](runs/ten-city/artifacts/web-pages/12-activity.png)
- [13-mobile-receipt.png](runs/ten-city/artifacts/web-pages/13-mobile-receipt.png)

## booking

[Checks and capture metadata](runs/ten-city/artifacts/booking/report.json) · Chromium 141.0.7390.37

- [chicago-schedule.png](runs/ten-city/artifacts/booking/chicago-schedule.png)
- [chicago-guest.png](runs/ten-city/artifacts/booking/chicago-guest.png)
- [chicago-mobile-quote.png](runs/ten-city/artifacts/booking/chicago-mobile-quote.png)
- [chicago-reserved.png](runs/ten-city/artifacts/booking/chicago-reserved.png)
- [chicago-receipt.png](runs/ten-city/artifacts/booking/chicago-receipt.png)
- [boston-mobile-quote.png](runs/ten-city/artifacts/booking/boston-mobile-quote.png)

## requirements

[Checks and capture metadata](runs/ten-city/artifacts/requirements/report.json) · Chromium 141.0.7390.37

- [chicago-budget-rejected.png](runs/ten-city/artifacts/requirements/chicago-budget-rejected.png)
- [chicago-eligible-xl.png](runs/ten-city/artifacts/requirements/chicago-eligible-xl.png)
- [chicago-driver-cancelled.png](runs/ten-city/artifacts/requirements/chicago-driver-cancelled.png)
- [chicago-zero-receipt.png](runs/ten-city/artifacts/requirements/chicago-zero-receipt.png)
- [chicago-retry-completed.png](runs/ten-city/artifacts/requirements/chicago-retry-completed.png)

## cities

[Checks and capture metadata](runs/ten-city/artifacts/cities/report.json) · Chromium see web-pages

- [boston-quote.png](runs/ten-city/artifacts/cities/boston-quote.png)

## history

[Checks and capture metadata](runs/ten-city/artifacts/history/report.json) · Chromium 141.0.7390.37

- [01-history.png](runs/ten-city/artifacts/history/01-history.png)
- [02-october-completed.png](runs/ten-city/artifacts/history/02-october-completed.png)
- [03-historical-receipt.png](runs/ten-city/artifacts/history/03-historical-receipt.png)
- [04-mobile-receipt.png](runs/ten-city/artifacts/history/04-mobile-receipt.png)
- [05-empty-search.png](runs/ten-city/artifacts/history/05-empty-search.png)
- [06-new-trip.png](runs/ten-city/artifacts/history/06-new-trip.png)
- [07-reset-history.png](runs/ten-city/artifacts/history/07-reset-history.png)

## City scenarios

[All scenarios and reset comparisons](MATRIX.md)

- [completed / receipt](runs/ten-city/artifacts/city-scenarios/chicago-completed-02-receipt.png)
- [free-cancellation / cancel-preview](runs/ten-city/artifacts/city-scenarios/chicago-free-cancellation-02-cancel-preview.png)
- [free-cancellation / receipt](runs/ten-city/artifacts/city-scenarios/chicago-free-cancellation-03-receipt.png)
- [paid-cancellation / cancel-preview](runs/ten-city/artifacts/city-scenarios/chicago-paid-cancellation-02-cancel-preview.png)
- [paid-cancellation / receipt](runs/ten-city/artifacts/city-scenarios/chicago-paid-cancellation-03-receipt.png)
- [unavailable-retry / unavailable](runs/ten-city/artifacts/city-scenarios/chicago-unavailable-retry-02-unavailable.png)
- [unavailable-retry / receipt](runs/ten-city/artifacts/city-scenarios/chicago-unavailable-retry-04-receipt.png)
