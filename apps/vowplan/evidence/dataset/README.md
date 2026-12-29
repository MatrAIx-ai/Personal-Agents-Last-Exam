# Dataset evidence

20 fictional one-wedding seed bundles (`dataset/seeds/wedding-001..020.json`)
from `scripts/generate-dataset.py`. Evaluation window 2025-01-01 through
2026-12-31 on the authoritative historical fields (venues/vendors booked_at,
guests rsvp_at, budget recorded_at), judged on the per-bundle table from
`scripts/coverage.cjs` (all such records fall inside the window). Wedding
dates (2026-12-12 to 2027-04-24) and 93 timeline due_dates after 2026-12-31
are the future planning horizon after the clock, counted separately as
coverage `outside_window`, not as in-window coverage. Weddings run
2026-12-12 to 2027-04-24,
all after the shared virtual clock (2026-11-15), so no wedding has pending
RSVPs after its date; invitations, replies, bookings and budget records all
predate the clock. Each wedding sits in one region (Puget Sound, Willamette
Valley, Front Range, Lowcountry, Hill Country) and every venue/vendor town
is in that region.

Anchor records: per bundle 10/12 venues and 24/30 vendors are `mixed`. Their
starting price (and per-person price where stated), venue capacity, rating
and review count are facts copied from public listing pages collected
2026-12-12 (15 venues, 6 vendors per category, only listings with a visible
starting price). The businesses are anonymised in the seeds: invented display
names, regional towns, no source URL, slug or exact city. The mapping from
display name to collected listing is kept only in `provenance.json` in this
folder, which is not loaded into seed state and is not returned by any tool.
Per-person catering/cake prices are converted to a total for the guest count
(subject to the listing minimum) in both `price_note` and the prepared
booking amount; a per-person figure above $200 in the collected pool was a
misread total and is treated as a total.

Real share (`node scripts/coverage.cjs`): venues 200/240 = 0.833, vendors
480/600 = 0.800, meeting the 80% default for public kinds. The remaining
2 venues and 6 vendors per bundle are invented listings, each carrying a
`reason` (the collected pool has no further listing with a visible starting
price for that slot). Private kinds (weddings, guests, budget, checklist,
timeline) are fictional by design, as they are account-only data. Overall:
1,160 guests, 782 RSVPs, 2,865 records, 680 anchor records.

Seeded budget lines for booked records carry the `booking_id` and the exact
booked amount, so cancelling a seeded booking releases its own line.
