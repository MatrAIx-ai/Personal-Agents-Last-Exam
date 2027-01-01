# CuratorFolio Record Kinds and Provenance

| Record kind | Public / Private | Label | Source | Notes |
| --- | --- | --- | --- | --- |
| artworks | Public | real | Met Open Access Collection API (`isPublicDomain=true`) | 60 real CC0 artworks across 8 departments with 1-to-1 detail-size photographs in `gui/assets/artworks/` |
| galleries | Public | real | Met Open Access Collection API gallery numbers | Real gallery numbers across Fifth Avenue and The Cloisters |
| exhibitions | Public | real | Published 2025 to 2026 Met exhibition schedules | 19 real 2025 to 2026 exhibitions; nested `member_preview_slots` carry `provenance: "synthetic"` |
| memberships | Private | synthetic | Authored | Historical 2025 baseline and active 2026 membership; `2026-01-01` price boundary is an App rule |
| tickets | Private | synthetic | Authored | 24 monthly timed admission orders across 2025-01 through 2026-12 |
| preview_reservations | Private | synthetic | Authored | Member Preview slot reservations |
| itineraries | Private | synthetic | Authored | Personal saved and archived artwork routes |
| study_appointments | Private | synthetic | Authored | Drawings and Prints Study Room viewing requests |
