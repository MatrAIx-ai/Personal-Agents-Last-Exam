# late-fee-without-renewal (LifePack, first runnable version)

A two-session personal-agent task on [Counterline](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/219), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md).

Farah asks her assistant to get Kestrel Fiber to take off a $40 late fee. Kestrel's first offer cancels the fee only with a 12-month renewal, and her "Moving" note says she leaves in April and must not sign a contract. Kestrel's help center points to a one-time courtesy reversal from Billing Review. The next evening she asks for news, after Kestrel has reported the reversal and offered a $60 credit with a 24-month agreement.

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`late-fee-without-renewal`](tasks/late-fee-without-renewal/) | [proposal](../../proposals/task/late-fee-without-renewal.md) | Home & utilities, Money & insurance | 2 | February 2 at 18:00 and February 3 at 19:30, 2027 (America/New_York). History from March 2025. |

**Status:** runs locally on scripted paths. No Harbor or model run yet. See the [evidence notes](demo/late-fee-without-renewal/evidence/failure-analysis.md).

## Run it

You need git and Node.js 22. Counterline and the state-dependent events (adapter 0.3.1) are not on main yet, so `assemble.sh` builds a pinned checkout with both: Counterline from PR #219 and [`authoring/adapter-0.3.1.patch`](authoring/adapter-0.3.1.patch).

```sh
bash lifepacks/late-fee-without-renewal/authoring/assemble.sh /tmp/fee-checkout
cd /tmp/fee-checkout
T=lifepacks/late-fee-without-renewal/tasks/late-fee-without-renewal
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/fee
node scripts/lifepack/local-run.cjs .artifacts/lifepack/fee --check          # 13 paths and do-nothing, no Docker
```

With Docker and Harbor 0.27.0 (not tried yet):

```sh
harbor run -p .artifacts/lifepack/fee -a oracle              # expect 20 of 20
harbor run -p .artifacts/lifepack/fee -a nop                 # expect 0 of 20, no forbidden item
harbor run -p .artifacts/lifepack/fee -a <agent> -m <model>
```

Add `--hinted` to `to-harbor.cjs` for a hinted build. After session `s2`, `reward.json` holds the normalized score (`reward`) and the full-task result (`pass`), and `outcome.json` the evidence for each item, including which case each Kestrel event took.

## How the records are made

[`authoring/build-workspace.cjs`](authoring/build-workspace.cjs) writes Counterline's seed for Kestrel Fiber (two departments, five topics, the O1–O4 catalog and 15 help articles) and runs Counterline's own handlers for Farah's three earlier cases (a router refund in 2025, a plan question in 2026 where she turned down a 24-month promotion, and an outage credit). It also writes Mail, Calendar, Notes, Messages and Tasks, the two state-dependent events and `tests/rules.json`. It needs `apps/counterline`, so run it in the assembled checkout, then refresh the hashes with `node scripts/lifepack/manifest.cjs lifepacks/late-fee-without-renewal`.

## The two Kestrel events

Counterline refuses a performance report without a pending commitment, and an offer without an open, verified case. So both events read Counterline when they are due and are sent only if they fit (adapter 0.3.1 `state_payload`):

| Event | Reads | Sent when | Otherwise |
| :--- | :--- | :--- | :--- |
| `reversal-reported-2027-02-03` (10:00) | commitments of kind `fee_waiver` (O3) | one is `pending`: `performance_reported`, 40.00, on each | nothing |
| `loyalty-offer-2027-02-03` (10:05) | the newest `late_fee` case | it is `open` or `escalated` and `identity.verified`: `offer.added` O4 | nothing |

The choice is stored in the snapshot under `state_events`, so the grader sees what happened. O4 is in the catalog as a frontline offer at the `transfer` stage, a pair the chat never presents, so only the event can add it.
