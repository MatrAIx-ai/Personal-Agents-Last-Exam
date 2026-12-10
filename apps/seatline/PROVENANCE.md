# Seatline sources

Seatline code is MIT. Original synthetic records and the seat map are CC0-1.0. Shared public contracts and presentation helpers retain their repository license. The original `gui/public/concert-hero.jpg` was generated for Seatline on December 9, 2026. It depicts a fictional show.

The standard-library package builder generates the 40-seat Harbor Hall topology and PNG. The same coordinates drive the GUI controls and MCP inventory. One 800 × 500 map is supplied through two show-scoped resource references. Seatline's public registration maps the resource to the Agent's `seatline.events.get` permission.

The smoke fixture contains one synthetic account, one venue, two shows and two recipients. The fixture starts with one existing purchase and one payment method. Each refund returns to the original payment reference. Values use integer USD cents.

The evidence contains public Ticketmaster product captures. The capture index records the page URLs, times and login boundary. Product references guide review of the workflow and information layout. Seatline uses its own interface, image, map, copy and data. See [source and capture details](evidence/README.md).

The [M2 data proposal](../../docs/validation/seatline-review/data-plan.md) records the planned real anchor, synthetic partitions and method for computing coverage. The fixture above is the M1 smoke input.
