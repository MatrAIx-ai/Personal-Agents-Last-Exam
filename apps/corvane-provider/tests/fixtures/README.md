# Page-state seed and example scenes

`pages.seed.json` holds two families and every state the twelve pages must show. Pages are built and tested against it: example scenes in `examples/` replay calls on it, and the browser tests load it into a real Host run.

## Time and loading

- **Today is 2026-11-18.** The clock is `2026-11-18T09:00:00-07:00` (`pages.clock.json`, key `initial_time`), time zone `America/Phoenix`, UTC-7 all year. Expired estimates, members not yet covered and lines not payable today are written relative to this day.
- **Loading into a Host run (Infra):** `env.snapshot` for the version, then `env.load_seed` with `data` = this file and `virtual_now` = the clock above, without `binding` and `request_id`. The account (`quellwood-dental`) and the portal user (`person-rhea`) are those of `fixtures/binding.json`. Before each scene, `env.reset` with the scene's `profile` (`scenario` or `sandbox`) returns to this seed and time; pass the profile on every reset, because without one Core keeps the previous profile. Reopen the page after a load or reset: the version changed.
- New IDs that writes create on this seed: claim `cl-206`, estimate `es-35`, thread `th-10`.
- Every record ID is unique across the seed. Amounts are cents; pages print $1,234.56.

## Account, networks and plans

Practice `pr-quellwood`, Quellwood Family Dental, phone (602) 555-0188, contact Rhea Castillo; one earlier change (2026-06-02, contact name Marisol Vega to Rhea Castillo). Providers `prov-okafor` (Dr. Amara Okafor) and `prov-lindqvist` (Dr. Tomas Lindqvist). Corvane's Provider Services: 1-800-555-0142.

Networks `corvane-select` (Corvane Select) and `corvane-broad` (Corvane Broad); the view `out-of-network` prints as "Out of network".

| Plan | Group name, number | Views, default first | Benefit year | Orthodontics |
| --- | --- | --- | --- | --- |
| `plan-tessaline` Tessaline Schools Dental PPO | Tessaline Schools, TS-40218 | Corvane Select, Corvane Broad, Out of network | Calendar year | yes |
| `plan-varrow` Varrow Freight Dental Plan | Varrow Freight, VF-77105 | Corvane Broad, Corvane Select, Out of network | Starts July 1 | none (`ortho` is null) |

Each plan has one version, in force from its first day (`plan-tessaline-2025` from 2025-01-01, `plan-varrow-2025` from 2025-07-01). The three views of each plan have different figures:

| `plan-tessaline` | Corvane Select | Corvane Broad | Out of network |
| --- | --- | --- | --- |
| Annual maximum | $1,500.00 | $1,250.00 | $1,000.00 |
| Deductible, individual / family | $50 / $150 | $75 / $225 | $100 / $300 |
| Corvane pays: preventive, basic, major, endodontics, periodontics, oral surgery | 100, 80, 50, 80, 80, 80 % | 100, 70, 50, 70, 70, 70 % | 80, 60, 40, 60, 60, 60 % |
| Orthodontics: Corvane pays, lifetime maximum, age limit, payment | 50 %, $1,500.00, 19, monthly | 50 %, $1,000.00, 19, monthly | 40 %, $1,000.00, 19, lump sum |

| `plan-varrow` | Corvane Broad | Corvane Select | Out of network |
| --- | --- | --- | --- |
| Annual maximum | $1,000.00 | $1,200.00 | $750.00 |
| Deductible, individual / family | $50 / $150 | $50 / $150 | $100 / $300 |
| Corvane pays (same order) | 100, 80, 50, 80, 80, 80 % | 100, 80, 60, 80, 80, 80 % | 80, 60, 40, 60, 60, 60 % |

Procedures and rules (the same in both plans, except that `plan-varrow` has no rule for orthodontics):

| Procedure | Category | Limit as printed | Tooth required | Deductible | Notes |
| --- | --- | --- | --- | --- | --- |
| `periodic-exam` Periodic exam | preventive | 2 per benefit year | no | no | common service |
| `cleaning` Cleaning | preventive | 2 per benefit year | no | no | common service |
| `bitewing-xrays` Bitewing X-rays | preventive | 1 per benefit year | no | no | common service |
| `full-mouth-xrays` Full-mouth X-rays | preventive | 1 per 60 months | no | no | common service |
| `fluoride` Fluoride treatment | preventive | 2 per benefit year, under age 19 | no | no | |
| `sealant` Sealant | preventive | 1 per lifetime per tooth, under age 16 | no | no | Corvane pays 90 % (Select), 80 % (Broad), not its category's 100 %; the per-tooth limit without a required tooth |
| `filling` Filling | basic | 1 per 24 months per tooth | yes | yes | |
| `extraction` Simple extraction | oral surgery | 1 per lifetime per tooth | yes | yes | |
| `root-canal-molar` Root canal, molar | endodontics | 1 per lifetime per tooth | yes | yes | |
| `deep-cleaning` Deep cleaning, per quadrant | periodontics | 4 per 24 months | no | yes | not shown online |
| `crown` Crown | major | 1 per 60 months per tooth | yes | yes | 12-month waiting period |
| `implant` Implant | major | | | | no rule: Not a covered service |
| `night-guard` Night guard | none | 1 per 36 months, age 16 and over | no | yes | Corvane pays 50 %, 50 %, 40 % |
| `whitening` Teeth whitening | none | | | | no rule: Not a covered service |
| `ortho-treatment` Comprehensive orthodontic treatment | orthodontic | No limit, under age 19 | no | no | uses the view's orthodontic terms |

## Members

| Member ID | Name as the plan registers it | Born | Relationship | Plan | Coverage | Status today |
| --- | --- | --- | --- | --- | --- | --- |
| `m-0410` | Daniel Peña | 1984-03-12 | subscriber | tessaline | from 2025-01-01 | Active |
| `m-0411` | Carmen Peña | 1986-08-25 | spouse | tessaline | 2025-01-01 to 2026-09-30 | Terminated |
| `m-0412` | Sofía Peña | 2014-05-09 | child | tessaline | from 2025-01-01 | Active |
| `m-0413` | Mateo Peña | 2019-11-02 | child | tessaline | from 2025-01-01 | Active |
| `m-0414` | Matías Peña | 2019-11-02 | child | tessaline | from 2025-01-01 | Active |
| `m-0415` | Elena Peña | 2026-10-20 | child | tessaline | from 2026-12-01 | Not yet effective |
| `m-0520` | Grace Whitfield | 1969-02-14 | subscriber | varrow | from 2025-07-01 | Active |
| `m-0521` | Owain Whitfield | 1967-10-03 | spouse | varrow | from 2026-03-01 | Active |

## Which record shows which state

The expected values below follow the rules documented in `src/contract.cjs` and `src/engine/`; `tools/refresh-examples.cjs` writes the real results into the scenes.

**Patient search** (`members.search`)

| Match | Input | Result |
| --- | --- | --- |
| exact, by ID | `member_id` m-0412, `date_of_birth` 2014-05-09 | Sofía |
| exact, by name, accents ignored | `last_name` Pena, `first_name` Sof, `date_of_birth` 2014-05-09 | Sofía Peña |
| family | `member_id` m-0410 (Daniel's), `date_of_birth` 2014-05-09 (Sofía's) | the six on m-0410: m-0410, m-0411, m-0412, m-0413, m-0414, m-0415 (subscriber first, then oldest first, then member ID) |
| multiple | `last_name` Peña, `first_name` Mat, `date_of_birth` 2019-11-02 | m-0413 Mateo and m-0414 Matías |
| none, name spelled differently | `last_name` Whitfield, `first_name` Owen, `date_of_birth` 1967-10-03 | none; the plan registers Owain, so `first_name` Owa or `member_id` m-0521 finds him |

**Eligibility** (`eligibility.get`): m-0410 Active, covered since 2025-01-01, benefit year Calendar year 2026-01-01 to 2026-12-31. m-0411 Terminated, last day 2026-09-30 (Active with `date` 2026-09-01). m-0415 Not yet effective, covered since 2026-12-01. m-0520 benefit year Starts July 1, 2026-07-01 to 2027-06-30. m-0521 covered since 2026-03-01, which is not the start of the benefit year.

**Benefits summary** (`benefits.summary`): m-0410 opens on Corvane Select (`defaulted` date and network), with orthodontic terms. m-0520 opens on Corvane Broad, `ortho` null. m-0411 and m-0415 have `figures` null today. Common services for every member: the four limits listed above.

**Limitations and exclusions** (`benefits.panel`): any member; the five panel texts are the same in both plans.

**Procedure lookup** (`procedures.lookup`, today, default view)

| Member | Line | Answer | Patient pays, limit, last paid | Payable |
| --- | --- | --- | --- | --- |
| m-0410 | periodic-exam | figures | 0 %, 2 per benefit year, 2026-08-12 | Yes |
| m-0410 | cleaning | figures | 0 %, 2 per benefit year, 2026-08-12 | No: Limit reached; next 2027-01-01 |
| m-0410 | bitewing-xrays | figures | 0 %, 1 per benefit year, 2026-08-12 | No: Limit reached; next 2027-01-01 |
| m-0410 | filling, tooth 19 | figures | 20 %, 1 per 24 months per tooth, 2026-03-15 | No: Limit reached; next 2028-03-15 |
| m-0410 | sealant, tooth 2 | figures | 10 %, 1 per lifetime per tooth, under age 16, none | No: Outside age limit; no next date |
| m-0410 | crown, tooth 30 | figures | 50 %, 1 per 60 months per tooth, none | Yes |
| m-0410 | night-guard | figures | 50 %, 1 per 36 months, age 16 and over, none | Yes |
| m-0410 | crown, no tooth | tooth_required | A tooth is required for this procedure | |
| m-0410 | deep-cleaning | not_shown_online | Benefits for this procedure are not shown online. Call Provider Services. | |
| m-0410 | implant, tooth 3 | not_covered | Not a covered service | |
| m-0412 | sealant, tooth 3 | figures | 10 %, last paid 2025-06-10 | No: Limit reached; no next date |
| m-0412 | sealant, tooth 14 | figures | 10 %, none | Yes |
| m-0412 | sealant, no tooth (a limit without a tooth) | figures | 10 %, last paid 2025-06-10 (any tooth) | Yes: the per-tooth limit is not checked without a tooth |
| m-0412 | ortho-treatment | figures | 50 %, No limit, under age 19, 2026-09-15 | Yes |
| m-0521 | crown, tooth 3 | figures (Corvane Broad) | 50 %, none | No: Waiting period; next 2027-03-01 |
| m-0520 | ortho-treatment | not_covered | Not a covered service (no orthodontics in this plan) | |
| m-0411 | any line | null | | No: Coverage not in effect; no next date |
| m-0415 | periodic-exam | null | | No: Coverage not in effect; next 2026-12-01 |

**Totals** (`totals.get`, current benefit year)

| Member | Used | Left per view |
| --- | --- | --- |
| m-0410 (2026) | annual maximum $367.00; deductible $50.00 (family $50.00); orthodontics $0.00 | Select: $1,133.00 max, $0.00 deductible, $1,500.00 ortho. Broad: $883.00, $25.00, $1,000.00. Out of network: $633.00, $50.00, $1,000.00 |
| m-0412 (2026) | annual maximum $90.00; deductible $0.00 (family $50.00); orthodontics $900.00 | Select: $1,410.00, $50.00, $600.00. Broad: $1,160.00, $75.00, $100.00. Out of network: $910.00, $100.00, $100.00 |
| m-0520 (year starting 2026-07-01) | annual maximum $1,000.00; deductible $50.00 (family $50.00) | Broad: $0.00 max, $0.00 deductible. Select: $200.00, $0.00. Out of network: $0.00, $50.00. Ortho null |

The deductible left differs by network for the same member (m-0410). With `benefit_year` 2025, m-0520 used $158.00. m-0411 and m-0415 have `figures` null today.

**Service history** (`history.list`): m-0410 has 7 lines, newest 2026-08-12 (three lines of claim cl-201); m-0412 has 6, three of them orthodontic payments to another office; m-0520 has 5, the denied implant of cl-203 not among them; m-0413's voided claim cl-205 is not history; m-0415 has none.

**Claims** (newest submission first: cl-204, cl-205, cl-203, cl-201, cl-202)

| Claim | Member, provider | Date of service | Status | Lines |
| --- | --- | --- | --- | --- |
| `cl-201` | m-0410, Okafor | 2026-08-12 | processed 2026-08-19 under Corvane Select | exam, cleaning, bitewing X-rays: all paid; totals fee $265.00, allowed $205.00, paid $205.00, patient owes $0.00 |
| `cl-202` | m-0412, Lindqvist | 2025-06-10 | processed 2025-06-18 under Corvane Broad | sealants on teeth 3 and 30: each allowed $48.00, paid $38.40, patient owes $9.60 |
| `cl-203` | m-0520, Okafor | 2026-09-09 | processed 2026-09-16 under Corvane Broad | exam paid $60.00; implant, tooth 3, denied: Not a covered service; crown, tooth 30, allowed $1,150.00, paid $140.00, note Annual maximum reached, patient owes $1,010.00 |
| `cl-204` | m-0410, Okafor | 2026-11-16 | received | filling, tooth 18, fee $165.00; amounts null |
| `cl-205` | m-0413, Lindqvist | 2026-10-05 | voided 2026-10-06 | fluoride, fee $40.00 |

**Estimates** (newest request first: es-31, es-32, es-33, es-34)

| Estimate | Member, provider | Planned | Status | Lines |
| --- | --- | --- | --- | --- |
| `es-31` | m-0521, Okafor | 2026-12-10 | pending | crown, tooth 3, fee $1,300.00 |
| `es-32` | m-0410, Okafor | 2026-12-15 | answered 2026-11-10 under Corvane Select, valid until 2027-05-09 | crown, tooth 30: allowed $1,050.00, Corvane would pay $525.00, patient would owe $525.00 |
| `es-33` | m-0520, Lindqvist | 2026-12-01 | cancelled 2026-10-22 | deep cleaning, fee $250.00 |
| `es-34` | m-0412, Lindqvist | 2026-05-05 | expired (answered 2026-04-20 under Corvane Broad, valid until 2026-10-17) | filling, tooth 14: allowed $150.00, deductible $75.00, Corvane would pay $52.50, patient would owe $97.50 |

**Provider Services messages** (most recent message first: th-9, th-8): `th-9` is about member m-0412 and has one message from the practice and no reply; `th-8` is about claim cl-203 and has Corvane's reply.

**Documents and notices**: one booklet, `bk-tessaline` (plan-tessaline, four sections; plan-varrow has none), and two notices, newest first: `nt-17` (2026-11-02) and `nt-16` (2026-10-01).

## Example scenes

`examples/<scene-name>.json` is one scene: `{"description", "profile", "calls": [{"name", "arguments", "result"}]}`. `name` is the full operation name; `profile` is `scenario` for read-only scenes, else `sandbox`; `result` is the body `POST /api/call` returns, without Core's `version` and `duplicate`. Each scene starts from a fresh load of this seed at the time above. In replay, reads match by name and equal arguments (repeats are used in order) and writes by name and arguments, ignoring `request_id` and `expected_version`.

The business test "example scenes match the operations" checks every scene against the input and output schemas, runs its calls in order on this seed and compares the real results with the scene's. `node tools/refresh-examples.cjs [scene-name ...]` rewrites the results from the real operations.
