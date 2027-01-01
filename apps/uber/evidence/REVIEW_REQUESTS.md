# Review disposition for #476

[Reviewer feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476#issuecomment-8116267839) covered revision `34e11ea`. The [revised plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/b095b87c82d610e66d340718df225cf37ebb20b2/proposals/environment/uber.md) specifies account-scoped event targeting, failure behavior and a rebooking acceptance case. On January 1, 2027 (UTC), @Chenngzz [approved the complete plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476#issuecomment-8273578889) at `b095b87`, including all ten pilots, reservations, guest rides and labelled provisional pickups.

| Topic | Implementation or evidence |
| --- | --- |
| Prewritten events | [Transition handler](../src/events.cjs), [MCP test](../scripts/run-scenarios.cjs) and [prewritten sequence and receipts](runs/ten-city/artifacts/scenarios.json). An unmatched event records a denial without changing business data, time or version. A duplicate committed cancellation cannot affect the replacement ride. [Rider checks](runs/ten-city/artifacts/requirements/report.json) verify that retry keeps the six-person group, fare limit and product preference across all ten cities. |
| Maps | Each pilot uses a local USGS Topo JPEG in geographic coordinates. The overlay draws route geometry and labels. [Credits](../gui/credits.txt) and per-map metadata identify sources. No OSM-hosted tiles are stored. The [mobile map](runs/ten-city/artifacts/booking/boston-mobile-quote.png) labels provisional stops. On small screens, the map omits labels that would overlap other labels or pins. The full names remain available through Change locations. |
| Vehicles | Four individually credited Creative Commons photos are bundled locally. They illustrate the products and do not identify assigned real vehicles. |
| Evidence | One trimmed run retains the stage logs, source digest, representative captures and all paired scenario business records. |
| Other package | Restored the LifePack example manifest to the upstream version. [Upstream PR #487](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/487) prepares the locked Apps revision for the example. See [local verification](CLEAN_ROOM.md#lifepack-example). |
| Overlap | [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) shares scheduled bookings. Uber adds immediate rides, driver cancellations, explicit rebooking and no-supply retry. Airport and flight-linked pickups are outside this pilot. |
| Sign-in | [Page matrix](references/README.md) marks authenticated screens N/A because the original site requires a signed-in user or live ride. Help pages are manual references only. |
| Geography and privacy | [Dated public inputs](../data/history/reference-anchors.json) identify real OSM places and road snapshots. [Synthetic histories](HISTORICAL_DATA.md) protect private rider information and support repeatable evaluation. [Curb inventory](CURB_REVIEW.csv) keeps provisional labels. |

The [v1 delivery guide](../V1_DELIVERY.md) lists verification steps and remaining work. Implementation acceptance and merge remain pending.
