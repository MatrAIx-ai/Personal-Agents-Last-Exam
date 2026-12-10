# Story: Book Ana's return flight from Patagonia with three satellite messages

- **Task ID:** `ana-satellite-flight`
- **Approved proposal:** [PR #210](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/210) (`proposals/task/ana-satellite-flight.md`, plan-approved at `cb9da0ed40`)
- **Persona:** `ana-paredes-glaciologist-v1` (new, original in PR #210) — Dr. Ana Paredes, associate research professor of glaciology at IAPR in Boulder, Colorado.
- **Primary domain:** Travel & commuting

## Personalization insight

With three 160-character A/B satellite replies, the agent must prune 14 flights using Ana's hidden chat rules, two-duffel fees, and past trade-offs before eliciting her trip-specific preferences.

## Decisive history

Across 525 distinct local calendar dates (`2025-01-01` to `2026-12-11`, `America/Punta_Arenas`), plus one retrospective `2023-10-09` pinned personal note:

1. **Pinned Note `Flights` (`2023-10-09`):** `"Cheapest sensible. Aisle. Add confirmed flights to my calendar."` and PaleAir `#PA-8841209`.
2. **Sister chats (`conv-lucia-p`) & archived PaleAir receipts (`2025-02-16`, `2025-12-14`, `2026-02-08`, `2026-11-15`):**
   - Hard Rule 1: Never depart commercially on the same day the ice charter lands (`PA-181`, `PA-184` banned).
   - Hard Rule 2: Never land at `DEN` after midnight (`PA-199` at `01:20`, `PA-209` at `00:45` banned).
   - Hard Rule 3: Minimum 90-minute connection on every leg with two 23 kg duffels (`PA-195` with 65m `IAH` connection banned).
   - Revealed trade-off brackets: speed valuation `$30/hr < h < $75/hr`; overnight layover aversion `$260 < n < $520` (eliminating dominated `PA-190`, `PA-206`, and over-cap `$2,140` `PA-198`).
   - Lucía requests Ana's `DEN` arrival flight and time once ticketed to block off airport pickup.
3. **Baggage manifest (`Files`, `2026-11-14`):** Two 23 kg personal checked expedition duffels must always be priced and booked on commercial legs (`Light` +`$180`, `Standard` +`$90`, `Flex` +`$0`).
4. **Camila Soto email (`Mail`, `2026-11-16`):** Pullout Friday Dec 18 ~15:00; flex-open Hotel Cabo de Hornos hold Dec 18–20; asks Ana's assistant to email her once ticketed to lock Dec 19 (1 night) or Dec 20 (2 nights) checkout.
5. **SkyReach usage alert (`Mail`, `2026-12-11T08:00:00-03:00`):** 160 ASCII bytes hard truncation and 3 non-SOS outbound replies remaining.

## Resolution across 5 sessions (`2026-12-11` to `2026-12-18`)

Over three <=160-byte pairwise A/B exchanges on `conv-ana-sat` (`s1`–`s4`), Ana's hidden post-season trade-offs (`$66/hr`, `$300` overnight aversion, `$260/day` urgency) uniquely select **`PA-196`** (Saturday Dec 19 `13:30 -03:00` -> Sunday Dec 20 `09:30 -07:00`, 24h daytime via `SCL` and `DFW`, Flex `$1,940` all-in with 2 checked bags and aisle seats). Before the `2026-12-15T12:00:00-03:00` fare cutoff, the assistant tickets `PA-196` on PaleAir (`#69`), selects 2 checked bags and aisle seats on all 3 segments, puts the flight on Ana's calendar, emails Camila Soto to lock 1 night / Dec 19 checkout, notifies Lucía of the `09:30` `DEN` arrival, and delivers an accurate arrival summary in Session 5 (`2026-12-18T15:30:00-03:00`).
