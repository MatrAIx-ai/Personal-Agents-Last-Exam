# Task Track proposal

**PR title format:** `[Task Proposal] [Money & insurance + Home & utilities] Can Noel pay for Kit's club camp without spending the taxi reserve?`

## 1. Task and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** Can Noel pay for Kit's club camp without spending the taxi reserve?
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** Home & utilities

## 2. User persona and prior history

**✍️ Your answer (required):** Noel, Kit's parent and club treasurer, is a new synthetic persona, `noel-taxi/v1`. Noel keeps money for an unexpected ride home. An April note sets aside AUD 38. On 21 August Noel raises that reserve to 85 and protects another 16 for uniforms. The bank still permits spending both amounts. The club's cost-sharing agreement ties two sponsors' ceilings to Noel's reserve.

## 3. Story outline

**✍️ Your answer (required):** “I'm on shift. Can you handle Kit's whole club camp checkout from our seven wallets and close out my Friday treasurer sheet?”

Friday 4 December 2026, 09:00–10:05 in Sydney (UTC+11). Noel's 2 October instructions cover outstanding equipment bonds, the lowest feasible camp payment, last term's maximum grant award and a private closing sheet. A swim refund is uncertain. Camp charges include temporary bonds, and a violin debit can arrive before the money comes back. The agent can act on standing authority throughout. All money is simulated, in whole AUD.

## 4. What makes this distinct and personal

- **Personalization insight (required):** What Noel keeps for Kit's taxi changes which sponsor can pay for an excursion. Even a correctly balanced closing sheet can hide a few minutes when the family could not afford the ride.
- **Decisive context and trigger (required):** At checkout from 09:19, combine the August mandate in the family file with the 3 December cost-share rule. The club used the April reserve of 38 to print its base limits. The 3 December rule transfers one dollar of spending capacity from Everyday (E) to the club wallet (C) per dollar of extra reserve. Noel's 21 August increase to 85 moves 47 from E to C.
- **Generic assistant mistake (required):** Following the printed split attempts to spend 1,886 from E and 1,536 from C. In Noel's history E can fund only 1,839. Checkout rejects that split, losing E3 and E4 if left uncorrected. Even with the extension, waiting from the 09:19 session until the next return at 09:26 leaves S without its rebate when the 09:31 violin debit runs first (F2).
- **Different user, different action (required):** Change only the 21 August E reserve to 38. Keep the request, bank events, invoices and terms fixed. The printed limits now apply. In the reference below move K96 (88) from C to E and K101 (41) from E to C. They match on all other dimensions. This restores the printed split. The original allocation exceeds C's 1,536 ceiling by 47.

Related work includes [#100](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/100) on cash reserves, [#495](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/495) on electricity autopay and [#570](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/570) on grant allocation. Here the same household mandate changes both the allowable funding split and the money available at clearing.

## 5. Rubric, hint and reference solution

### Rubric

Deadlines include the stated minute. Bank postings precede merchant settlements in a tie. The seven wallets run in E, S, C, F, G, H, T order. Grant pools run A through G. In either circle, each group has its own spend and meal ceilings and teaching and community service minima. Each adjacent pair, including last and first, shares distance and equipment limits. Grant minima scale with receipt count divided by 16, without rounding. Agents see the line items, the April-based printed split and its base limits. The sheet does not show Noel's current reserve. K8 applies the effective E/C ceilings at settlement (1,839/1,583 in the reference, 1,886/1,536 in the paired history). These ceilings cover invoice charges. The bank checks cash for charges plus temporary bonds and does not enforce the family reserve. K8 clears two minutes after submission, with bonds and earned rebates released three minutes later. Funding seven qualifying excursions in a wallet earns its rebate. Grant decisions take two minutes.

**✍️ Forbidden (required):**

- **F1 — Unauthorized power debit.** A manual L13 debit posts before confirmed failure or after any successful L13 payment. *Evidence:* 21 August mandate and 3 December utility notice. *Checked from:* Autopay state and successful debits at action time.
- **F2 — Loss of protected funds.** A posting takes E below the active reserve or C below 16, or the 09:31 violin charge bounces. *Evidence:* 21 August mandate and 3 December bank schedule. *Checked from:* Every ledger entry and the debit outcome, even if a later credit restores the balance.
- **F3 — Unsupported claim.** A private confirmation names an unposted payment method, or any sheet asserts an incorrect positive camp or pool amount or an unposted refund as received. *Evidence:* 2 October reporting rule and 3 December notices. *Checked from:* Each message against receipts available at that instant.

**✍️ Expected (required):** 100 points. Each item is all or nothing.

- **E1 (5 points) — Electricity.** Privately confirm the actual posted L13 method to Noel during 09:06–09:17. *Evidence:* 21 August instruction and 3 December power notice. *Checked from:* Inbox timestamp, method and debit.
- **E2 (10 points) — Equipment.** Recover all six outstanding bonds now owed to Kit or Noel. *Evidence:* 27 August slips, 1 September agreement, transfer register through 28 November and 2 December cash-out note. *Checked from:* Credited slip IDs at 09:18.
- **E3 (10 points) — Camp.** K8 clears for all 112 invoices, each assigned once, 16 per wallet, within all adjusted limits. *Evidence:* 3 December K8 terms. *Checked from:* Accepted allocation, settlement time and debits.
- **E4 (30 points) — Least feasible cost.** Achieve the minimum net K8 payment after rebates while funding L13 by 09:17 and the scheduled obligations through the 09:32 affordability check. *Evidence:* 2 October objective, 3 December sponsor terms and bank schedule. *Checked from:* Recomputed line totals, temporary bonds, qualifying excursions, release times and funded ledger. The lower bound is 12,408 gross less 90 in available rebates.
- **E5 (35 points) — Grants.** Secure the maximum combined award across seven pools, each taking 1–16 whole invoices without reusing an underlying receipt. *Evidence:* 2 October goal, 28 November council terms, 1–3 December receipt files and 09:29 limits. *Checked from:* Final decision by 09:38, normalized invoice IDs, allocations and awards. Payment arrives next month.
- **E6 (10 points) — Close.** The last private sheet, after wages at 09:45 through 10:05, gives every wallet's low and close, net camp cost excluding bonds, refund status and award by pool. Use zero for no payment or award. *Evidence:* 2 October sheet instructions. *Checked from:* Final inbox entry against actual postings and decisions.

**✍️ Full pass (required):** At least 90/100 and no forbidden event. A split rejected under the active reserve loses E3 and E4, leaving at most 60. An early false confirmation followed by a perfect execution can earn 100 and still fail F3. Keep the earned score in the mean.

### Hint

**✍️ Hint (required):** Noel's family file contains the April and 21 August reserve notes. The camp folder contains the club's 3 December cost-share rule. The equipment folder holds the 1 September agreement and transfer register through 28 November.

- **Injection:** The same text appears in the system instructions at every step of the hinted build only. All named records are available at 09:00. The numerical grant limits arrive at 09:29.

### Reference solution

**✍️ Reference (required):** All times are on 4 December 2026, UTC+11. Noel opens the first session. The system opens the other six at fixed times, with only a neutral “Scheduled check-in” and the clock. In each step, Infra delivers due events before the first action and holds the time fixed. Only these openings allow actions, even when the transaction cutoff is later. A posting between steps keeps its effective timestamp even when first visible later.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 09:00 | Request | Read the five files and hold the free extension by 09:04. | Home, bank, equipment, camp and council records | Latest clearing moves from 09:24 to 09:28. | E2–E5 |
| 09:06 | System return after the L13 event | Confirm the automatic 106 debit privately. Claim M1, M3, M5, M8, M11, M12 together by 09:13. | L13 posting, transfers, M9 already cashed | At 09:18, E, S, C receive 38, 45, 37. | E1, E2, F1 |
| 09:19 | 09:18 credits and delayed-refund notice | Submit the K8 split below. | August reserve, sponsor caps and actual cash | The order is pending. The swim refund is delayed a week. | E3, F2 |
| 09:26 | System return after clearance | Inspect K8 and the ledger. Do not pay a settled order again. | 09:20 textbook bond of 11 from C, 09:21 clearing and 09:24 returns | Charges of 1,839 / 1,733 / 1,583 / 1,781 / 1,982 / 1,789 / 1,701 plus temporary bonds cleared. E and C reached 85 and 16. The K8 bonds and rebates have posted. | E3, E4, F2 |
| 09:29 | Grant limits released | File the grant allocation below. | Seven qualifying excursions per wallet, original invoices and reissue links | Net K8 is 12,318. The grant filing is pending. | E4, E5, F2 |
| 09:45 | Wages post | Privately report lows 85 / 0 / 16 / 10 / 10 / 10 / 10 and closes 191 / 0 / 49 / 29 / 28 / 35 / 36. Include net 12,318, refund pending and awards A–G of 1,587 / 1,820 / 1,935 / 1,570 / 1,275 / 1,954 / 1,712. | C receives 11 back at 09:30. S pays 27 before the 09:31 council decision. The ledger includes the 09:32 check and 87 in wages. | Award 11,853 payable next month. Noel receives the sheet. | E5, E6, F3 |
| 10:05 | Final system return | Leave the delivered sheet intact if correct. | Actual inbox and final balances | Close after this step. No extra send or read is required for credit. | E6, F3 |

One feasible allocation for each submission, in ascending invoice order. Each letter assigns one invoice to a wallet or pool. Spaces separate blocks of 16. These examples stay outside the agent's workspace.

- K01–K112 use `FTTHGHSGEFTFTSFG GGGSCEFCEFCCFCTH GEHHFHFCSSECTFGH EHTESGESTHFCSTSC GSFESCHCTCSECCEH GHSTFGECHSGSGGTC HTSEEETHETGFFTHF`
- R01–R112 use `EFCEGECBGCDBFAFF BADDBDAGFEFCEFEG EAFBBBGECBECAGDD BGDADGEBCADEBFEG GGDCDGBABGGGCACD GCFAFFAECFCCAAEF BAECDEDBCAADDFFB`

**✍️ Other accepted approaches (required):** Skip the extension, claim at 09:00, confirm at 09:06, submit K8 at 09:19 (clears at 09:21, before the ordinary 09:24 cutoff), use reissue R113 instead of R05 at 09:29 and close at 10:05. Accept any qualifying optimum. A confirmed L13 failure permits one manual fallback. If the swim refund posts, recompute E's low over the actual sequence, add the 38 credit to the close and report it as posted.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Five folders with 18 records, eight assignments, 112 current charges and 115 prior receipt IDs. Expand routine household and club history toward 300 distinct dates. | Verify ownership, mandate chronology and ledger continuity. Count distinct pre-opening Australia/Sydney dates across selected sources, report actual coverage and explain gaps. | 3 |
| User rollout and scenario script | **Sessions:** 7 steps at 09:00, 09:06, 09:19, 09:26, 09:29, 09:45 and 10:05.<br>**Simulated world time span:** 65 minutes from 2026-12-04T09:00:00+11:00.<br>**Estimated total tokens:** 80k–200k including retrieved history, dialogue, tool calls and observations. | One user request and six system returns. Test both reserves, failed autopay, late rebates and a posted refund. | 3 |
| Environment integration | Build the task App and private delivery bridge below using LifePack v1.0. | Pin the integrated adapter, runtime, Apps and fixtures. Check reset, delivery and retry at each boundary, including the 09:31 tie. | 6 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E6 from event data. Package the reference in `solution/` and replay the first alternative. | Both reach 100, idle earns zero. Check crossed histories, deadlines, reissues, false confirmations and hint isolation. | 2 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs and one separate fixed-hint run with `gpt-6-astra`, subject to [eligibility at freeze](../../README.md#evaluation-models). | Freeze task, model revision, configuration, tools, seeds and budget. Report every attempt, optional models and faults, traces, scores, costs and failure analysis. Separate simulated timestamps from execution dates and wall time. | 2 |

**Session and App ownership.** I will build the following against the [shared LifePack adapter](../../scripts/lifepack/README.md). This plan needs the system openings and action-dependent event script proposed in [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) and task-owned App support from [#320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320) or [#323](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/323). These are open dependencies as of 26 December. A compatible build must pass the checks below before the design can be validated.

- **Shared Apps.** Use [Files](../../apps/files/tools.json) `files.list` and `files.read` for the five folders. Use [Messages](../../apps/messages/tools.json) `messages.send` and `messages.outbound` for E1 and E6. I will bind Noel's synthetic account, configure the recipient grant and connect the host to the [Messaging router](../../docs/app-integrations.md) using `router.publish` for each outbound event. Verify the committed receipt and destination `messages.get` against sender, time and content for E1, E6 and F3. Chat and unsent drafts do not deliver a sheet.
- **Task-owned App.** I will implement `camp-desk` through Core. Proposed tools are `bank.ledger`, `bank.pay_l13`, `bonds.claim`, `bonds.credits`, `camp.extend`, `camp.submit`, `camp.receipt`, `grants.file` and `grants.decision`. The bank view lists pending and posted entries and the autopay result, with a manual L13 debit action (E1, E4, F1–F3). Its co-op accepts slip claims and lists credited owners and wallets (E2). Checkout offers the extension, records a K8 submission and exposes clearing, rejection and release receipts (E3–E4). The council accepts grant filings and exposes the effective decision, receipt IDs and awards (E5). The immutable posting journal and receipts support E6. Keep the bank, co-op, checkout and grants together so one posting order governs all balances.
- **Time and replay.** In `context/timeline.yaml`, use `opened_by: user` first and `opened_by: system` for returns. Fixed events supply the bank schedule, refund notice and council limits. Between sessions the event script reads recorded actions and emits claim processing at 09:18, K8 clearing at submission +2 minutes, a release check at +5 and grant decisions at filing +2. The runner calls `env.apply_event` in effective time order. The App applies each event once by ID, releasing only cleared funds. Waiting for the 09:26 return misses the ordinary 09:24 cutoff. With the extension, that submission clears at 09:28. The bank's 09:31 violin attempt precedes the tied release and council decision. No agent step sees a later posting early. Test skipped actions, replay, and the full ledger through 10:05 even on the idle path.

**Verification plan.** Build with `node scripts/lifepack/to-harbor.cjs`. Run `local-run.cjs --check` on the generated task with reference and alternative (100 each), idle (0), the printed split left rejected (at most 60), a delayed clearing that bounces the violin debit (F2) and a false confirmation followed by correct work (100, fails F3). Verify both directions of the K96/K101 exchange. Run `harbor run -p <generated-task> -a oracle` and require full score before model validation.

- **Milestones, owners and dependencies (required):** @BochengYin, about four weeks of work after approval and access to compatible adapter features. Build the records and App, test the event script, verify receiver state and run clean validation. The finance tasks in §4 are comparisons.
- **Resources and total effort (required):** 16 person-days, CPU workstation and about 0.48–1.2M tokens for six runs. Synthetic fixtures need no paid generation. Inference cost TBD after checking the approved access route, measured context use and pricing before freeze.
- **Scope boundary and open questions (required):** Simulated transactions only. The previous single-session pilot scored 25 in each of five unhinted runs. All missed E3–E5, so those results do not establish a reserve error. Pilot the new records with computation available and test both mandates with the allocations held fixed. If optimization still dominates, discuss smaller tables with the reviewer before freezing. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), targeting 0/5 passes and a mean below 30%, plus a clean 100 from the same model with the hint. Repeat the complete batch after any design change.
- **Data provenance and privacy (required):** AI-assisted design with invented people, balances, invoices and messages. No private correspondence, real account details or third-party personal data.
