# Fictional account chronology and public service rollout

The synthetic history bank uses the general-public rollout milestones reported by
the City, not beta dates or dates on imported permit records. Sources:

- [PermitSF portal weekly status report, September 21, 2026](https://media.api.sf.gov/documents/PermitSF_portal_Weekly_Status_Report_-_September_21_2026_1.pdf#page=4), pp. 2 and 4.
- [Building Inspection Commission, August 19, 2026, Item 4](https://media.api.sf.gov/documents/BIC_Meeting_8-19-26_Item_4_sHD1eKH.pdf#page=5), p. 5 (separately identifies beta coverage).
- [December 16, 2026 updates for PermitSF](https://www.sf.gov/december-16-2026-updates-for-permitsf) and the [Mayor’s solar/battery storage announcement](https://www.sf.gov/news-mayor-lurie-expands-access-to-solar-battery-storage-for-clean-energy-projects) (the new consolidated permit for existing-building solar/storage work).

| General-public launch | Scenario services | Pre-adjustment fictional histories |
|---|---|---:|
| February 13, 2026 | Fire construction (alarm and sprinkler), special events, doors/siding/windows | 21 |
| April 13, 2026 | Water flow, contractor authorization | 41 |
| June 22, 2026 | Re-roofing, signs/awnings | 190 |
| September 14, 2026 | OTC/Express electrical standard and non-addressed, plumbing/mechanical, kitchen/bath | 555 |
| December 16, 2026 | Consolidated solar and energy storage for existing buildings | 221 |
| Total | | 1,028 |

The December 16 update expressly distinguishes the new consolidated existing-building
solar/storage permit from legacy permits (whose inspections stay in the prior
tracking system) and new construction (solar design is an addendum to the
associated building permit). The synthetic solar/storage service represents the
consolidated existing-building workflow only. No conclusion about individual
historical permit dates is drawn from the general launch dates.

The generator deterministically re-dates only the 1,028 fictional applications
whose creation preceded their applicable listed milestone. For each of the
807 non-solar applications, original elapsed times are unchanged. For the 221
solar/storage histories, creation is dated December 16–30; to fit that shorter
public service window, 113 trajectories of longer than 12 days are compressed
to at most 12 days, preserving strict relative order of previously distinct
events and synchronized timestamps across history, updates, messages, payments,
inspection bookings and artifacts. The other 108 solar histories retain their
original elapsed times. This is a deterministic fictional chronology, not a
representation of actual City permit processing durations. Offset selection by a hash of the synthetic application ID spreads
the affected histories over their available post-launch interval; all historical
events remain before the scenario clock (December 31, 2026, 08:00 Pacific).
Existing inspection appointment slots in January 2027 remain unchanged. Where
a pre-existing fictional related building application would now be created
after its dependent application, the reference is repaired with an eligible
earlier same-account same-address building application, or omitted if none
exists (42 changed references).

All application counts, IDs, service classifications, statuses, addresses,
project descriptions, valuations, fees, amounts and receipt/permit numbers are
unchanged. Frozen public records, public record identifiers, and all real and
synthetic record labels are byte-identical. This is chronology for local
fictional fixtures, not a claim that such submissions, payments or contact
events occurred in the City portal. The official weekly report is documentary
rollout evidence, not a claim of signed-in UI state availability.

Reproduce: `node scripts/generate-users.cjs` and
`node --test --test-name-pattern='documented public service rollout' tests/accounts.test.cjs`.
Full per-service counts and the final bank SHA-256 appear in
`fixtures/users.manifest.json`.
