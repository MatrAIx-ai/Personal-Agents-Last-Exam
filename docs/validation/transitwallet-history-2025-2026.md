# TransitWallet: continuous history 4.0.0

Haixiang Tang · Environment PR #149.

The [dataset and reproduction index](../../datasets/transitwallet/2025-2026/README.md) documents the timetable, funding, source notes, bindings, prefix recounts and actionable Task composition.

- **200 distinct dates** across all 24 months. Nia has 89, Sam 58 and Jo 72 distinct dates. The 64 authored trip requests are retained. The 219 published departures include 89 that were never booked. Six lines use fixed fares and operator-specific cutoffs. Ledger histories have 3, 2 and 3 later top-ups. The explanations, stop names, departure schedules, fares and user content are synthetic.
- The dataset uses App revision `3ec0ddc8e4088de607f00509a25355e6435b853b` and package SHA256 `7e8fdffa415a0a4535821e93ec95e6744723d7b46a9cf34db5e1a74c6e2eda82`. The approved proposal is preserved. The shared runtime is unchanged.
- **614 checks** passed in each of the [current](../../datasets/transitwallet/2025-2026/mcp-readback.json), [unchanged upstream](../../datasets/transitwallet/2025-2026/base-mcp-readback.json) and [isolated App](../../datasets/transitwallet/2025-2026/standalone-mcp-readback.json) real MCP runs. The [content audit](../../datasets/transitwallet/2025-2026/content-audit.json) passed 39 checks, and the [CLI replay](../../datasets/transitwallet/2025-2026/cli-edge-readback.json) passed 13.
- The [App verifier](../../datasets/transitwallet/2025-2026/app-public-readback.json) and [independent upstream verifier](../../datasets/transitwallet/2025-2026/app-base-readback.json) each passed 52 checks. [App-specific MCP workflows](../../datasets/transitwallet/2025-2026/app-workflow-readback.json) passed 93 checks. The original [MCP delivery evidence](transitwallet-v0.1.0.md) remains available.
- The [GUI and browser evidence](transitwallet-gui/README.md) records real writes, reload, a provider reply, rejection cases, a completed journey and the Web Host permissions boundary. The reviewer requested a maintainer decision on the dataset directory layout. This revision keeps the established `datasets/transitwallet/` layout while that decision is pending.
