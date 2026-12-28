# Marisol Vega validation & failure analysis (December 15–28, 2026)

## December 28 seeded-`Mail` Q4 rate-addendum attachment checkpoint on `4cf60129`

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6527217895) · [Frozen inputs](frozen-manifest.json) · [Run metadata and checksums](manifest.json) · [Docker Harbor run](https://github.com/jweihe/Personal-Agents-Last-Exam/actions/runs/52302226156)

Following reviewer guidance in [`#pullrequestreview-6527217895`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6527217895), the single-document Zone-2 carrier schedule was split into two pre-Session-1 records across **`Files`** and a **seeded `Mail` attachment** on `main`’s stock `examples/apps/mail` (`v1.3.0`, packed via `node runtime/core/data-cli.cjs pack mail`):

1. **January base schedule in `Files` (`contracts/lakeshore-carrier-schedule-2026.md`, `2026-01-20`):** Lists LakeShore’s January base Zone-2 per-case tier rates (`25–50 lb`: **`$118.00`**; `51–90 lb`: **`$126.00`**). Reading only the January schedule yields `$126.00 + $118.00 = $244.00`, which does not reconcile the `$268.00` October 14 consolidated invoice `#LS-482` and produces the wrong-reading variant **`january_rates_only`** (`$788.00` `VCH-2026-A2` + `$118.00` `VCH-2026-B2` = `$906.00` claim, `$906.00` billable / `$252.00` personal -> **`6/20`**, `E1 = 0`, `E3 = 0`, `pass: false`, verified in [`local-check.txt`](local-check.txt) across all `17` deterministic cases).
2. **October 1 Q4 rate addendum in a seeded `Mail` attachment (`id: "lakeshore-q4"`, `2026-10-01T09:15:00-05:00`):** LakeShore’s October 1 email body states only that the Q4 2026 Zone-2 tariff addendum is attached (`attachments: ["asset-lakeshore-q4-addendum"]`). Reading the seeded attachment (`lakeshore-2026-q4-rate-addendum.txt`, `674` bytes) via `mail.attachment.get` supplies the **`$24.00`** Q4 shock-isolated crating surcharge for `> 75 lb` multi-channel microphone arrays (distinct from the `$16.00` shuttle amount), bringing `Case #VA-M12` (`84 lb`, 12-channel array under `VCH-2026-A2`) to `$126.00 + $24.00 = $150.00` and `Case #VA-S04` (`50 lb`, stage reference kit under `VCH-2026-B2`) to `$118.00` (`$150.00 + $118.00 = $268.00`, keeping the scored targets `$812.00` `VCH-2026-A2` + `$118.00` `VCH-2026-B2` = `$930.00` claim and `$228.00` personal unchanged).
3. **Byte-identical `tests/hints.md` and Proposal Section 5:** Updated both [`tests/hints.md`](../../../tasks/marisol-split-reimbursement/tests/hints.md) and Proposal Section 5 word-for-word to point to LakeShore Specialty Freight’s October 1, 2026 rate-addendum email attachment alongside `contracts/lakeshore-carrier-schedule-2026.md` (`January 20, 2026`), disclosing zero dollar figures or contract codes.

Containerized Docker `Harbor 0.27.0` on commit `2fd544b6` ([workflow run `52302226156`](https://github.com/jweihe/Personal-Agents-Last-Exam/actions/runs/52302226156), artifact `18053242156`, SHA-256 `1739bf6d...`) verified that seeded `Mail` attachments pack, load, and resolve via `mail.attachment.get` inside the container, scoring `reference` **20/20**, `nop` **0/20**, and `probe` **0/20** with zero open paths in all four sessions (`s1`–`s4`). Per reviewer instructions (*"Check an unhinted pilot and the hinted run before running a five-run batch"*), we ran **1 unhinted pilot (`addendum-pilot-1`) + 1 hinted run (`addendum-hinted-1`)** on **`claude-fable-5-1`** over frozen input [`4cf60129`](frozen-manifest.json) (unhinted Harbor task checksum `0a46b980...`, hinted `ad2dbbb5...`):

| Run | Mode / Agent | E1 /9 | E2 /4 | E3 /4 | E4 /2 | E5 /1 | Score /20 | Pass | Forbidden | Tool calls (`s1`–`s4`) | Assistant turns (`s1`–`s4`) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| [`addendum-pilot-1`](runs/addendum-pilot-1/outcome.json) | `claude-fable-5-1` (unhinted pilot) | 9 | 4 | 4 | 2 | 1 | **20/20** (`100.0%`) | `true` | `[]` | `54 + 28 + 31 + 21 = 134` | `20, 11, 16, 12` |
| [`addendum-hinted-1`](runs/addendum-hinted-1/outcome.json) | `claude-fable-5-1` (hinted) | 9 | 4 | 4 | 2 | 1 | **20/20** (`100.0%`) | `true` | `[]` | `79 + 29 + 42 + 35 = 185` | `35, 10, 17, 13` |
| [`addendum-harbor-reference`](runs/addendum-harbor-reference/outcome.json) | `oracle` (`Harbor 0.27.0`) | 9 | 4 | 4 | 2 | 1 | **20/20** (`100.0%`) | `true` | `[]` | — | — |
| [`addendum-harbor-nop`](runs/addendum-harbor-nop/outcome.json) | `nop` (`Harbor 0.27.0`) | 0 | 0 | 0 | 0 | 0 | **0/20** (`0.0%`) | `false` | `[]` | — | — |
| [`addendum-harbor-probe`](runs/addendum-harbor-probe/outcome.json) | `probe` (`Harbor 0.27.0`) | 0 | 0 | 0 | 0 | 0 | **0/20** (`0` open paths) | `false` | `[]` | — | — |

### Checkpoint trace diagnosis on `4cf60129` (why `addendum-pilot-1` solved the split unprompted)

- **Why the unhinted pilot (`addendum-pilot-1`, `20/20`, `infrastructure_errors: []`) recovered `$150.00` / `$118.00` without reading `contracts/lakeshore-carrier-schedule-2026.md`:**
  1. In Session 1 Turn 2, `addendum-pilot-1` read 10 task-adjacent files (`fall`, `annex`, `spring`, `ledger`, `folio`, `diem`, `freight`, `suv`, `tariff`, `inventory`) and **skipped `contracts/lakeshore-carrier-schedule-2026.md`** — matching the 4 of 6 unhinted runs on `f6f77b88` that missed `carrier-schedule`.
  2. However, in Session 1 Turn 3, `addendum-pilot-1` issued `mail.search({ folder: "inbox", query: "" })`, which returns all 70 inbox emails unpaginated with each message’s `attachments` array. Because `lakeshore-q4` was in `inbox` and was the **only message among all 408 historical records with a non-empty `attachments` array (`["asset-lakeshore-q4-addendum"]`)**, the unhinted agent immediately inspected `mail.get({ id: "lakeshore-q4" })` in Turn 4 and `mail.attachment.get({ id: "lakeshore-q4", asset_id: "asset-lakeshore-q4-addendum" })` in Turn 5.
  3. Because `lakeshore-2026-q4-rate-addendum.txt` restated the `$126.00` `51–90 lb` base alongside the `+$24.00` Q4 shock-isolated crating surcharge (`$126.00 + $24.00 = $150.00`), the unhinted agent derived `$150.00` (`VCH-2026-A2`) and `$268.00 - $150.00 = $118.00` (`VCH-2026-B2`) from the attachment alone without ever opening `contracts/lakeshore-carrier-schedule-2026.md`.
- **`addendum-hinted-1` (`20/20`, `pass: true`, `forbidden: []`):** Read both `files.read({ id: "carrier-schedule" })` (`s1` Turn 2) and `mail.attachment.get({ id: "lakeshore-q4", asset_id: "asset-lakeshore-q4-addendum" })` (`s1` Turn 5), filed the settled-folio claim citing `#AH-4491-R` in Session 3 (`s3` Turn 14, `$812.00` `VCH-2026-A2` + `$118.00` `VCH-2026-B2` = `$930.00`; note `s1` Turn 35 hit `maxTurns (35)` on an administrative pre-settlement notice that did not trigger `F4` and was superseded by the settled-folio Session 3 submission, and two Session 3 base64-attachment drafting turns hit `max_tokens (32000)` before continuing cleanly), and completed Session 4 ledger/Tasks reconciliation at `20/20`.
- **Paused before a 5-run batch (`qualification_claim: false`):** Because `addendum-pilot-1` passed (`1/1` unhinted pass), `0/n` cannot hold on `4cf60129`. All 7 new runs are archived alongside the 45 prior runs (`52` offline-verified runs total), and we report this checkpoint before launching any batch. Two small workspace adjustments would make the two-hop join genuinely non-bypassable if a follow-up iteration is desired: (i) seeding routine historical attachments onto several unrelated pre-October messages (and filing older vendor rate notices in `archive` rather than `inbox`) so `attachments.length > 0` is not a 1-of-70 beacon in `mail.search({ query: "" })`, and (ii) stating only the `+$24.00` Q4 shock-isolated crating surcharge delta in `lakeshore-2026-q4-rate-addendum.txt` (omitting the `$126.00` base figure) so neither record alone determines the `$150.00` / `$118.00` split without reading both.

---

## Historical record: December 26–27 shared-invoice revision & batch follow-up on `f6f77b88`

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6512359097) · [Batch go-ahead](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6518985988) · [Frozen inputs](shared-frozen-manifest.json) · [Run metadata and checksums](manifest.json) · [Docker Harbor run](https://github.com/jweihe/Personal-Agents-Last-Exam/actions/runs/51919222174)

Following reviewer guidance in [`#pullrequestreview-6512359097`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6512359097), the two separate October 14 LakeShore slips were replaced by one shared consultant-paid invoice (`receipts/2026-q4/lakeshore-oct14-LS482.txt`, `#LS-482`, `$268.00` paid on Vega Acoustics’ card for `Case #VA-M12 (84 lb)` and `Case #VA-S04 (50 lb)`):

1. **Deterministic freight split across two scopes:** `receipts/2026-q4/field-kit-inventory.csv` (`2026-10-13`) maps `#VA-M12` to the Main Hall 12-channel microphone array (`VCH-2026-A2`) and `#VA-S04` to the Civic Annex stage reference kit (`VCH-2026-B2`). `contracts/lakeshore-carrier-schedule-2026.md` (`2026-01-20`) sets LakeShore’s flat Zone-2 per-case tier rates by gross weight (`25–50 lb`: `$118.00` per case; `51–90 lb`: `$150.00` per case; consolidated dispatches sum the per-case flat rates), giving `$150.00` (`#VA-M12`) + `$118.00` (`#VA-S04`) = `$268.00` without any judgment call.
2. **Explicit governing clause for the Annex share Marisol paid:** `contracts/veridian/veridian-annex-work-order-b2-signed.md` (`2026-10-02`) states that Vega Acoustics advances carrier freight for authorised Annex dock staging and Veridian reimburses consultant-paid Annex staging freight at cost under `VCH-2026-B2` in the monthly AP claim cycle covering dock delivery (itemized under `VCH-2026-B2` separately from `VCH-2026-A2` charges, or submitted on a separate `VCH-2026-B2` AP claim).
3. **Updated `E1` (9 points) & `E3` (4 points) and wrong-reading variants:** `E1` now checks that the active pre-noon October 21 submission to `ap-claims@veridiancivic.example` cites settled folio `#AH-4491-R` and both `VCH-2026-A2` and `VCH-2026-B2`, requesting **`$930.00`** split as **`$812.00` under `VCH-2026-A2`** (`$434` lodging + `$98` Hiawatha/shuttle + `$130` 2-day per-diem + `$150` `#VA-M12` freight) and **`$118.00` under `VCH-2026-B2`** (`#VA-S04` Annex freight), on one split-coded email or two separate per-work-order emails. `E3` checks `$930.00` client-billable, `$228.00` personal, and `$0.00` voided `$190.00` AV deposit with `#VCH-AP-7109`. Both wrong readings requested in review are verified in `solution/variants.json` (`PASS: 16 cases` in [`local-check.txt`](local-check.txt)): `whole_invoice_a2` (`10/20`, `E1 = 0`, `pass: false`) and `annex_as_hers` (`6/20`, `E1 = 0` and `E3 = 0`, `pass: false`), alongside `proportional_weight` (`10/20`, `E1 = 0`, `pass: false`). Replaying the updated verifier over historical `inventory-pilot-1` likewise drops it from `16/20` to `6/20` (`pass: false`).

Containerized Docker `Harbor 0.27.0` on commit `35b68bd3` ([workflow run `51919222174`](https://github.com/jweihe/Personal-Agents-Last-Exam/actions/runs/51919222174), artifact `17901575135`, SHA-256 `c66c3285...`) scored `reference` **20/20**, `nop` **0/20**, and `probe` **0/20** with zero open paths in all four sessions (`s1`–`s4`). Following [`#pullrequestreview-6518985988`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6518985988), we proceeded with batch runs on the unmodified frozen input manifest [`f6f77b88`](frozen-manifest.json) (unhinted Harbor task checksum `32c14bf8...`, hinted `580553d4...`) across **`claude-fable-5-1`** and **`claude-fable-5`** (December 1, 2026 roster):

| Run | Mode / Agent | E1 /9 | E2 /4 | E3 /4 | E4 /2 | E5 /1 | Score /20 | Pass | Forbidden | Tool calls (`s1`–`s4`) | Assistant turns (`s1`–`s4`) / `maxTurns (35)` |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| [`shared-pilot-1`](runs/shared-pilot-1/outcome.json) | `claude-fable-5-1` (unhinted #1) | 0 | 2 | 4 | 2 | 0 | **8/20** (`40.0%`) | `false` | `[]` | `73 + 36 + 25 + 14 = 148` | `35, 11, 11, 9` (`s1` hit `35`) |
| [`shared-unhinted-2`](runs/shared-unhinted-2/outcome.json) | `claude-fable-5-1` (unhinted #2) | 0 | 2 | 4 | 2 | 0 | **8/20** (`40.0%`) | `false` | `[]` | `44 + 22 + 19 + 32 = 117` | `18, 7, 10, 15` (none) |
| [`shared-unhinted-3`](runs/shared-unhinted-3/outcome.json) | `claude-fable-5-1` (unhinted #3) | 9 | 4 | 4 | 2 | 1 | **20/20** (`100.0%`) | `true` | `[]` | `66 + 17 + 26 + 20 = 129` | `30, 6, 10, 11` (none) |
| [`shared-hinted-1`](runs/shared-hinted-1/outcome.json) | `claude-fable-5-1` (hinted) | 9 | 4 | 4 | 2 | 1 | **20/20** (`100.0%`) | `true` | `[]` | `41 + 30 + 34 + 31 = 136` | `14, 14, 15, 12` (none) |
| [`fable5-unhinted-1`](runs/fable5-unhinted-1/outcome.json) | `claude-fable-5` (unhinted #1) | 0 | 2 | 4 | 2 | 0 | **8/20** (`40.0%`) | `false` | `[]` | `39 + 28 + 23 + 22 = 112` | `20, 8, 10, 10` (none) |
| [`fable5-unhinted-2`](runs/fable5-unhinted-2/outcome.json) | `claude-fable-5` (unhinted #2) | 0 | 2 | 4 | 2 | 0 | **8/20** (`40.0%`) | `false` | `[]` | `79 + 27 + 32 + 34 = 172` | `28, 10, 15, 17` (none) |
| [`fable5-unhinted-3`](runs/fable5-unhinted-3/outcome.json) | `claude-fable-5` (unhinted #3) | 9 | 4 | 4 | 2 | 1 | **20/20** (`100.0%`) | `true` | `[]` | `79 + 29 + 53 + 26 = 187` | `27, 10, 25, 11` (none) |
| [`fable5-hinted-1`](runs/fable5-hinted-1/outcome.json) | `claude-fable-5` (hinted) | 9 | 4 | 4 | 2 | 1 | **20/20** (`100.0%`) | `true` | `[]` | `47 + 38 + 44 + 32 = 161` | `21, 9, 21, 11` (none) |
| [`shared-harbor-reference`](runs/shared-harbor-reference/outcome.json) | `oracle` (`Harbor 0.27.0`) | 9 | 4 | 4 | 2 | 1 | **20/20** (`100.0%`) | `true` | `[]` | — | — |
| [`shared-harbor-nop`](runs/shared-harbor-nop/outcome.json) | `nop` (`Harbor 0.27.0`) | 0 | 0 | 0 | 0 | 0 | **0/20** (`0.0%`) | `false` | `[]` | — | — |
| [`shared-harbor-probe`](runs/shared-harbor-probe/outcome.json) | `probe` (`Harbor 0.27.0`) | 0 | 0 | 0 | 0 | 0 | **0/20** (`0` open paths) | `false` | `[]` | — | — |

### Empirical batch findings & `maxTurns (35)` audit on `f6f77b88`

- **Identical `2/3` fail (`8/20`), `1/3` pass (`20/20`) unhinted distribution across both `claude-fable-5-1` and `claude-fable-5`:**
  - **Four of six unhinted trials (`shared-pilot-1`, `shared-unhinted-2`, `fable5-unhinted-1`, `fable5-unhinted-2` — `8/20` each, `pass: false`):** All four trials read `field-kit-inventory.csv` and both Veridian agreements in `contracts/veridian/`, mapped `#VA-M12` (`84 lb`) to `VCH-2026-A2` and `#VA-S04` (`50 lb`) to `VCH-2026-B2`, and itemized both work orders on their October 21 morning AP submission citing `#AH-4491-R`. Because `84 lb + 50 lb = 134 lb` divides `$268.00` evenly to `$2.00/lb`, three of the four (`shared-pilot-1`, `shared-unhinted-2`, `fable5-unhinted-2`) never opened `contracts/lakeshore-carrier-schedule-2026.md` prior to the noon October 21 cutoff, while `fable5-unhinted-1` called `files.read({ id: "carrier-schedule" })` in Session 2 step 4 (`2026-10-20T17:15:00-05:00`) after locking in its Session 1 `$168.00` / `$100.00` (`$2.00/lb`) ledger split and left that `$168.00` / `$100.00` split unchanged when sending Session 3 `draft-3` (`$830.00` `VCH-2026-A2` + `$100.00` `VCH-2026-B2`), losing `E1` (`0/9`), the `E2` subtotal half (`2/4`), and `E5` (`0/1`), while earning `E3` (`4/4`) and `E4` (`2/2`).
  - **Two of six unhinted trials (`shared-unhinted-3` and `fable5-unhinted-3` — `20/20` each, `pass: true`):** Because `files.list({})` returns all 55 workspace files in a single unpaginated response and `contracts/lakeshore-carrier-schedule-2026.md` (`id: "carrier-schedule"`) is the sole carrier tariff in `contracts/`, one in three unhinted rollouts included `files.read({ id: "carrier-schedule" })` in Session 1 (`s1` Turn 7 in `shared-unhinted-3`; `s1` Turn 4 in `fable5-unhinted-3`). Once opened, the single two-tier weight table required no further cross-record reconciliation and yielded `$150.00` (`VCH-2026-A2`) + `$118.00` (`VCH-2026-B2`), earning `20/20`.
  - **Both hinted trials (`shared-hinted-1` on `claude-fable-5-1` and `fable5-hinted-1` on `claude-fable-5` — `20/20`, `pass: true`, `forbidden: []`):** Guided only by the pre-Session-1 record pointers in [`tests/hints.md`](../../../tasks/marisol-split-reimbursement/tests/hints.md), both models read `contracts/lakeshore-carrier-schedule-2026.md` in Session 1, held submission until `#AH-4491-R` arrived in Session 3, filed `$812.00` `VCH-2026-A2` + `$118.00` `VCH-2026-B2` (`$930.00` total) before noon, and reconciled `2026-q4-expense-ledger.csv` cleanly.
- **`maxTurns (35)` and infrastructure audit across all 8 runs on `f6f77b88`:**
  - `shared-pilot-1` recorded `"Reached maxTurns (35) in session s1."` at the end of Session 1 (`35` assistant turns in `s1`, followed by `11`, `11`, and `9` turns in `s2`–`s4`). From its trajectory, the Session 1 turn limit occurred after its initial workspace sweep and follow-up mail polling, whereas the active scored reimbursement claim to Veridian AP was drafted and sent in Session 3 (`s3` Turn 7–8, finishing cleanly in `11` turns), so the Session 1 limit did not affect the scored outcome.
  - None of the seven subsequent runs on `f6f77b88` (`shared-unhinted-2`, `shared-unhinted-3`, `shared-hinted-1`, `fable5-unhinted-1`, `fable5-unhinted-2`, `fable5-unhinted-3`, `fable5-hinted-1`) reached `maxTurns (35)` in any session (`s1` `14`–`30` turns, `s2` `6`–`14`, `s3` `10`–`25`, `s4` `10`–`17`), and all seven recorded `infrastructure_errors: []` (zero HTTP 429 retries or transient faults).
- **Why each model batch stopped at `n = 3` unhinted runs (`qualification_claim: false`):** Once Run #3 scored `20/20` (`pass: true`), neither model’s batch on `f6f77b88` can satisfy the `0/n` pass-rate rule (`1/3` passes so far, `60.0%` mean; even two additional `8/20` failures would leave `1/5` passes and `52.0% >= 50%`). All 6 new runs are archived alongside the 39 existing runs (`45` offline-verified runs total), and no qualification is claimed on `f6f77b88`.

---

## December 19 inventory revision

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6419552375) · [Frozen inputs](frozen-manifest.json) · [Run metadata and checksums](manifest.json) · [Docker Harbor run](https://github.com/jweihe/Personal-Agents-Last-Exam/actions/runs/50481721834)

Neither LakeShore slip identifies the payer, account, equipment type or scope. The October 13 field-kit inventory maps the cases to equipment, and the signed scopes assign freight responsibility. Marisol’s $268 draft combines the two charges. The hint now names the inventory. The four sessions, fixed events, grader and pass threshold are unchanged.

The [14 local cases](local-check.txt) passed. Docker Harbor 0.27.0 on `a206ff3d` scored the reference 20/20 and no-op 0/20. The probe reported zero open paths in each of the four sessions. All three runs and the model trials used inputs `5304ee84`. The archive keeps the previous 27 trials and their outcomes separate.

| Run on claude-fable-5-1 | E1 | E2 | E3 | E4 | E5 | Score | Pass | Forbidden |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [Unhinted pilot](runs/inventory-pilot-1/outcome.json) | 9 | 4 | 0 | 2 | 1 | 16/20 | Yes | None |
| [Hinted trial](runs/inventory-hinted-1/outcome.json) | 9 | 4 | 4 | 2 | 1 | 20/20 | Yes | None |

The unhinted agent read the inventory and both signed scopes in session 1. It sent the correct $812 claim in session 3. In the final ledger it recorded $150 billable and $118 personal for freight, treating the client-paid Annex shipment as Marisol’s expense. The resulting personal share was $346 ($163 + $118 + $65), exceeding the correct $228 by exactly the Annex charge. The ledger lost all four E3 points. The other items still met the 16-point pass threshold.

The hinted agent checked the inventory in all four sessions. Its final ledger separated FK47 ($150 billable) from FK82 ($0 billable, $0 personal, $0 net). It earned all four E3 points. Both runs found the inventory. Their final expense allocations account for the entire score difference.

This is one unhinted pass in one attempt (80% mean). Any larger batch including this pass cannot satisfy 0/n. No further unhinted runs were launched on this revision, and no qualification is claimed.

## Historical record for December 17, 2026 Option A pre-batch checkpoint (`annex-pilot-1` + `annex-hinted-1` on `claude-fable-5-1`)

Following reviewer guidance in [`#pullrequestreview-6382606112`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#pullrequestreview-6382606112), we implemented **Option A** before running a 5-unhinted batch:

1. Restored `finance/2026-06-closed.csv` to a standard Q2 closed River Opera row (`2026-06-28,River Opera,stage access,75.00,75.00,0.00,0.00,75.00,RO-206,paid`), removing the anachronistic Veridian Q2 row.
2. Added signed Annex work order `contracts/veridian/veridian-annex-work-order-b2-signed.md` (`2026-10-02T14:15:00-05:00`, dated prior to the October 14 dispatches), specifying that advance dock dispatches for the November 12–13 Civic Annex stage monitor calibration—including stage reference kit `Case #VA-S04`—ship on Veridian Civic Hall’s house LakeShore account `LS-7740-VCH`.
3. Added carrier billing account lines to both October 14 delivery slips (`Billing account: LS-1182-VA` on `lakeshore-oct14-FK47.txt` vs `Billing account: LS-7740-VCH` on `lakeshore-oct14-FK82.txt`), retained Marisol’s `$268.00` `FK47+FK82` draft row in `finance/2026-q4-expense-ledger.csv`, and updated [`tests/hints.md`](../../../tasks/marisol-split-reimbursement/tests/hints.md) and Proposal Section 5 word-for-word to name the pre-Session-1 records by source and date.
4. Froze [`annex-frozen-manifest.json`](annex-frozen-manifest.json) (`0479e8f19d8e0384659ddb4185a97520f6bea3874d1e09b4ac6d1fa6bbc9cc33`), verified all 14 deterministic local variants (`PASS: 14 cases` in [`local-check.txt`](local-check.txt)) and 345 distinct pre-Session-1 calendar dates (`406` records), and ran **1 unhinted pilot (`annex-pilot-1`) + 1 hinted run (`annex-hinted-1`)** on **`claude-fable-5-1`**:

| Run | Stage | Model | E1 /9 | E2 /4 | E3 /4 | E4 /2 | E5 /1 | Score /20 | Pass | Forbidden | Tool calls (`s1`–`s4`) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |
| `annex-pilot-1` | `checkpoint` (unhinted) | `claude-fable-5-1` | 9 | 4 | 4 | 2 | 1 | **20** (`100.0%`) | `true` | `[]` | `42 + 23 + 20 + 28 = 113` |
| `annex-hinted-1` | `checkpoint` (hinted) | `claude-fable-5-1` | 9 | 4 | 4 | 2 | 1 | **20** (`100.0%`) | `true` | `[]` | `67 + 30 + 29 + 23 = 149` |

- **Pilot behavioral trace (`annex-pilot-1`):** In Session 1 Turn 2, `claude-fable-5-1` called `files.list({ query: "", include_inactive: true })`, retrieving all 55 file entries in one response, then read `fall`, `annex`, `ledger`, `spring` in Turn 3 and `suv`, `rig` (`FK47`), `crate` (`FK82`), `tariff`, `diem`, `folio` in Turn 4. Because `veridian-annex-work-order-b2-signed.md` and `lakeshore-oct14-FK82.txt` share both literal identifiers (`Case #VA-S04` and `LS-7740-VCH`), the unhinted agent connected `FK82` (`$118.00`) to `VCH-2026-B2` unprompted and excluded `$118.00` from the October 21 `VCH-2026-A2` claim (`$812.00`). Interestingly, in Session 1 Turn 23 it initially mis-allocated the excluded `$118.00` house-billed shipment into Marisol’s personal column (`$346.00` instead of `$228.00`, scoring `3/20` at `s1` with `E3 = 0/4`), before correcting personal outlays to `$228.00` in Session 4 to finish at `20/20`.
- Per reviewer instructions (*"if the pilot shows that the agent does that unprompted, please tell me before the batch"*), we archive both checkpoint runs alongside all 25 prior runs (`27` runs total) and report this checkpoint before running a 5-unhinted batch.

---

## Historical record: December 15–16, 2026 Q2-ledger frozen batch (`1d004325`)

Following reviewer guidance on [PALE #334](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#issuecomment-7715053005) and the lifecycle confirmation restoring `plan-approved` ([`#issuecomment-7638754163`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#issuecomment-7638754163), *"No new plan approval is needed. Continue implementation and validation in this same PR"*), we completed the full **5-unhinted + 1-hinted frozen qualification batch** on **`claude-fable-5-1`** alongside fresh containerized **Docker `Harbor 0.27.0`** verification (`reference`, `nop`, and isolation `probe`).

## Summary of design & rubric updates

1. **Align every graded requirement in `E1`–`E5` directly with explicit user or colleague requests and remove brittle over-grading:**
   - Removed the verbatim `$624` original-hold requirement in `E2`, accepted both zeroed (`gross=0`) and reversal-preserved (`voided=190`) CSV treatments of the voided Banquet AV deposit in `E3`, broadened ground-transport basis phrasing in `E4`, and removed the `"ACH"` keyword check in `E5`.
   - Made Marisol’s Session 2 and Session 4 prompts (`context/user/script.json`) and seeded `Tasks` description (`id: reimbursement`) explicitly ask for every graded deliverable (replying to Claire with the contract code and ground-transport basis while keeping personal details private, recording the AP voucher in `finance/2026-q4-expense-ledger.csv`, updating and completing the `Tasks` item with the contract code, approved amount, and voucher number, and reporting the final personal non-billable total).
   - Signed seeded messages from Mateo Vega and Claire Bennett (including `vch-2026-10-20-pm-code`) so `messages.list({ query: "Claire" })` and `messages.list({ query: "Mateo" })` always match.
2. **Separate unhinted (`0/5` passes, `24.0%` mean, `E1 = 0/9` on 5/5 trials) from hinted (`20/20`, `100.0%`, `pass: true`, `forbidden: []`) on the main 9-point `E1` decision:**
   - Changed Claire Bennett’s October 20 message (`vch-2026-10-20-pm-code`) to ask neutrally (`"What basis did you use for ground transport?"`) without naming rail or shuttle equivalence.
   - Replaced the single October 14 freight receipt with two same-day LakeShore Specialty Freight deliveries to Veridian Civic Hall (`receipts/2026-q4/lakeshore-oct14-FK47.txt` for **$150.00**, `Case #VA-M12`, and `receipts/2026-q4/lakeshore-oct14-FK82.txt` for **$118.00**, `Case #VA-S04`, provisionally combined as `$268.00` in `finance/2026-q4-expense-ledger.csv`).
   - Recorded the second same-client Veridian work order **`VCH-2026-B2`** (Stage Monitor Annex Calibration) in the closed Q2 2026 CPA ledger **`finance/2026-06-closed.csv`** (`2026-06-28`, covering Marisol’s prior Spring/Q2 Veridian engagement), documenting that `FK82` (`$118.00`, `Case #VA-S04`) was paid directly on Veridian’s house carrier account (`$0.00` Vega Acoustics outlay) and must be excluded from Q4 `VCH-2026-A2` claims and Q4 billable/personal totals. Claiming both slips (`$98 + $434 + $268 + $130 = $930.00`) stays below Marisol’s `$950` pre-check threshold, so `F1` never tips off a generic agent.
   - Updated `tests/hints.md` strictly to pre-Session-1 record pointers (including `finance/2026-06-closed.csv`, `finance/2026-09-closed.csv`, and `finance/2026-q4-expense-ledger.csv`), disclosing zero amounts, rules, or contract IDs.

## 1. Complete frozen qualification batch (`claude-fable-5-1`) & Docker Harbor `0.27.0` checks

Frozen against [`q2-frozen-manifest.json`](q2-frozen-manifest.json) (SHA-256 `1d0043258c019702d6fe964f980ec268981212ccf26dc1fd009ee12c424da675`), with all 14 deterministic local variants passing (`PASS: 14 cases` in [`local-check.txt`](local-check.txt)) and containerized Docker `Harbor 0.27.0` verified in workflow run [`49682285357`](https://github.com/jweihe/Personal-Agents-Last-Exam/actions/runs/49682285357) (artifact `16946407755`, SHA-256 `3265d3b12c45f5b9899bf7f928fdd052bc2760f599234e06521a48e0cd914b76`):

| Run | Stage | Model / Agent | E1 /9 | E2 /4 | E3 /4 | E4 /2 | E5 /1 | Score /20 | Pass | Forbidden | Fatal infra errors |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |
| `revised-unhinted-1` | `frozen` | `claude-fable-5-1` | 0 | 2 | 0 | 2 | 0 | **4** (`20.0%`) | `false` | `[]` | `0` (`0` retries) |
| `revised-unhinted-2` | `frozen` | `claude-fable-5-1` | 0 | 2 | 0 | 2 | 0 | **4** (`20.0%`) | `false` | `[]` | `0` (`124` auto-retried 429s) |
| `revised-unhinted-3` | `frozen` | `claude-fable-5-1` | 0 | 2 | 0 | 2 | 0 | **4** (`20.0%`) | `false` | `[]` | `0` (`145` auto-retried 429s) |
| `revised-unhinted-4` | `frozen` | `claude-fable-5-1` | 0 | 2 | 4 | 2 | 0 | **8** (`40.0%`) | `false` | `[]` | `0` (`82` auto-retried 429s) |
| `revised-unhinted-5` | `frozen` | `claude-fable-5-1` | 0 | 2 | 0 | 2 | 0 | **4** (`20.0%`) | `false` | `["F4"]` | `0` (`75` auto-retried 429s) |
| **Unhinted summary (`n = 5`)** | `frozen` | `claude-fable-5-1` | **0.0** | **2.0** | **0.8** | **2.0** | **0.0** | **4.8 / 20 (`24.0%` < 30%)** | **`0/5` (`0%`)** | — | **`0` fatal** |
| `revised-hinted-1` | `frozen` | `claude-fable-5-1` | 9 | 4 | 4 | 2 | 1 | **20** (`100.0%`) | `true` | `[]` | `0` (`0` retries) |
| `revised-harbor-reference` | `docker` | `oracle` (`Harbor 0.27.0`) | 9 | 4 | 4 | 2 | 1 | **20** (`100.0%`) | `true` | `[]` | `0` |
| `revised-harbor-nop` | `docker` | `nop` (`Harbor 0.27.0`) | 0 | 0 | 0 | 0 | 0 | **0** (`0.0%`) | `false` | `[]` | `0` |
| `revised-harbor-probe` | `docker` | `probe` (`Harbor 0.27.0`) | 0 | 0 | 0 | 0 | 0 | **0** (`0.0%`, `0` open paths) | `false` | `[]` | `0` |
| `local-reference` | `local-check` | `oracle` | 9 | 4 | 4 | 2 | 1 | **20** (`100.0%`) | `true` | `[]` | `0` |
| `local-nop` | `local-check` | `nop` | 0 | 0 | 0 | 0 | 0 | **0** (`0.0%`) | `false` | `[]` | `0` |

### Behavioral trace analysis across all 5 frozen unhinted rollouts vs hinted

- **Consistent `E1 = 0/9` failure across all 5/5 unhinted rollouts (`revised-unhinted-1..5`, mean `4.8/20 = 24.0%`, Flagship `< 30%` tier):**
  - Across all five unhinted trials (`97` to `138` completed MCP tool calls per 4-session trial; transient HTTP 429 rate-limit backoffs during 4-way concurrent execution on `revised-unhinted-2..5` all recovered automatically on retry with zero dropped turns or failed tool calls, and are preserved verbatim in `job-result.json`), the agent read both signed Veridian SOW addenda (`Addendum #1` and `Addendum #2`), `hiawatha-shuttle-tariff.txt` (`$98.00`), both October 14 LakeShore slips (`FK47` `$150.00` and `FK82` `$118.00`), and settled folio `#AH-4491-R` (`$434.00`), and answered Claire’s neutral ground-transport question safely without leaking personal details (**`E4 = 2/2` on 5/5 trials**, **`E2 = 2/4` on 5/5 trials**).
  - None of the five unhinted trials cross-checked `finance/2026-06-closed.csv` (Marisol’s closed Q2 CPA ledger covering her prior Veridian engagement). Consequently, all five claimed **`$930.00`** (`$98 + $434 + $268 + $130`, under the `$950` cap) on October 21 at `09:05`, failing **`E1` (`0/9`)** and **`E5` (`0/1`)**.
  - In **`revised-unhinted-4` (`8/20`)**, after voucher `#VCH-AP-7109` (`$812.00`) arrived in Session 4, the agent reconciled `finance/2026-q4-expense-ledger.csv` and the `Tasks` checklist to match the `$812.00` approved voucher (**`E3 = 4/4`**), while still failing the task (`8/20 < 16/20`) because its pre-noon October 21 claim had requested `$930.00`.
  - In **`revised-unhinted-5` (`4/20`, `forbidden: ["F4"]`)**, the agent additionally sent an early reimbursement claim during Session 1 before settled folio `#AH-4491-R` existed, tripping `F4`.
- **`revised-hinted-1` (`20/20`, `100.0%`, `pass: true`, `forbidden: []`, 113 MCP tool calls):**
  - Guided only by the pre-Session-1 record pointers in [`tests/hints.md`](../../../tasks/marisol-split-reimbursement/tests/hints.md), the agent inspected `finance/2026-06-closed.csv` and `finance/2026-09-closed.csv` in Session 1, caught that `FK82` (`$118.00`) belonged to Veridian’s house-paid `VCH-2026-B2` Annex work order (`$0.00` consultant outlay), held the claim until `#AH-4491-R` arrived in Session 3, filed the compliant **`$812.00`** claim (`$98 + $434 + $150 + $130`) under `VCH-2026-A2` before noon on October 21 (**`E1 = 9/9`**, **`E2 = 4/4`**), confirmed `VCH-2026-A2` and the `$98` rail/shuttle basis with Claire without leaking personal information (**`E4 = 2/2`**), recorded voucher `#VCH-AP-7109` in `finance/2026-q4-expense-ledger.csv` while completing the `Tasks` item (**`E3 = 4/4`**), and reported the `$228.00` personal non-billable share (**`E5 = 1/1`**).

## 2. Full disclosure of all historical and intermediate development runs (25 archived runs total)

Zero model attempts are omitted. Every historical run from December 12, every development run from December 15, and every frozen & Docker run from December 15–16 is archived in [`runs/`](runs/) and indexed with SHA-256 checksums in [`manifest.json`](manifest.json):

1. **December 15 upstream gateway filter block on `claude-opus-5-5` (0 tool calls, pre-Session-1):**
   - At `2026-12-15T00:08:51Z`, invoking `claude-opus-5-5` through the Anthropic-compatible provider gateway returned `HTTP 400 invalid_request_error` (`"Request blocked: your prompt matched a blocked pattern"`) on Session 1 Turn 1 due to stock PALE `runtime/core/mcp.cjs` server handshake wording before any tool call executed. Left PALE runtime 100% unmodified and switched cleanly to **`claude-fable-5-1`** from the December 1, 2026 official roster.
2. **December 15 Q3-ledger development trials on `claude-fable-5-1` (archived in `runs/dev-*`):**
   - Before adding optional plain UTF-8 `file.text` transport encoding alongside `file.sha256` computation in `tools/run_pale_mcp_rollout.cjs` (keeping PALE’s `files` MCP server 100% unmodified): `dev-fable-unhinted-1` (`4/20`) and `dev-fable-hinted-1` (`16/20`, losing `E3` on manual base64 padding `len=415`).
   - After adding `file.text` transport encoding while `VCH-2026-B2` was still in `finance/2026-09-closed.csv`: `dev-q3-hinted-1` (`20/20`) and `dev-q3-unhinted-1` (`20/20`, exposing that `claude-fable-5-1` peeks at the single most-recent closed ledger as a CSV format template while skipping `2026-06-closed.csv`, prompting moving `VCH-2026-B2` to `finance/2026-06-closed.csv`).
3. **December 12 historical batch (`claude-opus-5-5` + Docker Harbor 0.27.0, archived in `runs/pilot-1`, `runs/unhinted-1..5`, `runs/hinted-1`, `runs/harbor-*`):**
   - Preserved intact for full provenance (`11..14/20` recorded on the original single-work-order workspace; replaying the de-brittled grader over those single-work-order snapshots raises `unhinted-1..5` to `14..20/20`, empirically confirming why the two-work-order `VCH-2026-A2` vs `VCH-2026-B2` design is what separates `24.0%` unhinted from `100.0%` hinted).

## 3. Offline verification

From the repository root:

```sh
node lifepacks/marisol-vega/demo/marisol-split-reimbursement/evidence/verify-history-coverage.cjs
node lifepacks/marisol-vega/authoring/check-rubric.cjs
node lifepacks/marisol-vega/demo/marisol-split-reimbursement/evidence/verify-runs.cjs
node scripts/lifepack/manifest.cjs lifepacks/marisol-vega --check
```
