# Record kinds: LittleNest, mirroring Brightwheel

Collected: 2026-12-26 (public surroundings only). Seed:
`dataset/seeds/littlenest-centre.json`, the default seed in
`app.json`, built for and loaded with `virtual_now`
`2026-11-15T09:00:00-08:00`. Window: 2025-01-01 to 2026-12-31.
Counting timezone: `America/Los_Angeles`.

Revised scope agreed with the reviewer before collection (PR #346
approval note 2026-12-15; scope agreement 2026-12-16): the centre's
and families' own records stay synthetic because a real centre's
family records are private and never published; the centre around
them is taken from public sources. Current public facts are real as
collected; earlier months are filled in from them (same hours, ages,
ratios and menu across the window) and that filling is labelled here
and in `coverage.md`. Raw pages stay on the contributor's machine.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| centre (singleton) | yes | no | `brightwheel-directory-provider` / https://mybrightwheel.com/search | 1 provider page | 1 | 0 / 1 / 0 / 0 | — |
| classrooms | yes | no | `california-title22-ratios` / https://mybrightwheel.com/licensing-requirements/ | 8 | 8 | 0 / 8 / 0 / 0 | — |
| menu_items | yes | no | `usda-cacfp-menu` / https://mybrightwheel.com/menu-planning-software/ | 37 | 37 | 0 / 37 / 0 / 0 | — |
| children | no | no | `synthetic-generator` | — | 164 | 0 / 0 / 0 / 164 | enrolled children are private family records |
| enrolments | no | no | `synthetic-generator` | — | 164 | 0 / 0 / 0 / 164 | private |
| classroom_assignments | no | no | `synthetic-generator` | — | 164 | 0 / 0 / 0 / 164 | private placements |
| pickup_people | no | no | `synthetic-generator` | — | 295 | 0 / 0 / 0 / 295 | private; no real ID numbers |
| pickup_authorisations | no | no | `synthetic-generator` | — | 280 | 0 / 0 / 0 / 280 | private |
| attendance | no | no | `synthetic-generator` | 25,887 generated | 1,945 | 0 / 0 / 0 / 1,945 | private; sampled under the 2 MiB cap |
| activities | no | no | `synthetic-generator` | 47,200 generated | 2,478 | 0 / 0 / 0 / 2,478 | private; sampled under the 2 MiB cap |
| health_notes | no | no | `synthetic-generator` | — | 598 | 0 / 0 / 0 / 598 | private health records |
| invoices | no | no | `synthetic-generator` | — | 2,450 | 0 / 0 / 0 / 2,450 | private; invented tuition |
| closures | no | no | `synthetic-generator` | — | 25 | 0 / 0 / 0 / 25 | provider's own calendar unpublished; invented around public holidays |
| community_posts | no | no | `synthetic-generator` | — | 96 | 0 / 0 / 0 / 96 | private to enrolled families |
| pickup_attempts | no | no | — | — | 0 | 0 / 0 / 0 / 0 | created by events; none seeded |
| notifications | no | no | — | — | 0 | 0 / 0 / 0 / 0 | created by writes/events; none seeded |

Public facts kept as published: ages served 18 mos – 5 yrs, hours
6:30am – 5:30pm, centre type and full-time schedule (one Brightwheel
directory provider, anonymised under an invented name and address
with nothing linked to it in the seed); California Title 22 ratios
(toddler 18–36 months 1:6, maximum group 12; preschool 1:12) sizing
2 toddler + 6 preschool rooms; USDA food items with CACFP meal
components. Invented fields are named per record in
`invented_fields` and in `labels.json`: centre name, address, days
(the page does not publish days), capacity 96 (the page does not
publish capacity; derived from the ratio-sized rooms) and part-time
places; room names and tuition; menu photo stand-ins.

Local collection, per public kind: classrooms 8 records from 1 raw
page (196,495 bytes, raw-list SHA-256 in `real-data.json`), menu
items 37 records from 1 raw page (284,481 bytes), collected
2026-12-26; centre 1 record from the provider page (171,090 bytes,
page SHA-256 in its label). The centre is a singleton object, not a
collection, so the checker manifest (`real-data.json`) covers the
seed collections and this table plus `coverage.md` cover the centre.

Declared `public_fields` in `real-data.json`: `age_group` and
`staff_child_ratio` (classrooms), `name` and `cacfp_component`
(menu items). `identifying_fields` is `[]`: the provider's real name
and address were never copied into parsed records or the seed; a
local scan for the provider identifier in the seed returned no hits
(see `coverage.md`).

How the seed was chosen: public surroundings whole; private history
generated 2025-01-01..2026-12-31, then attendance/activities
selected under the 2 MiB single-load cap (first centre day of each
month before 2026-11, recent days backwards from 2026-11-13, then
additional earlier days). Full counts by month and source, temporal
consistency and repetition checks: `coverage.md`.

The product's own count for the same query: not applicable — one
anonymised provider, not a directory catalogue; no product count is
claimed.

Advisory notes and exceptions: no record is labelled `real` outright
because every public record carries a named invented field, so the
public kinds read 100% `mixed`. The directory page does not publish
days or capacity, so those are invented and named, per the approved
scope. Feed photographs (48) are redistributable Wikimedia Commons
photographs credited in `assets/pictures-manifest.json`, not
Brightwheel pictures.
