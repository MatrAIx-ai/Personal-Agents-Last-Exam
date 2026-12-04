# TablePlan implementation evidence

Status: functional follow-up implemented; Spoonfed GUI adaptation and seven-pair measurement completed; independent review remains pending. The proposal now names Spoonfed as the primary reference; the business scope is unchanged. Reports are stored [outside the App package](../../../docs/review/tableplan-implementation/README.md), avoiding a self-referential package hash.

| Requirement | Evidence |
| --- | --- |
| Private alternatives and confirmation | Domain/MCP tests and browser comparison of two confirmable quotes |
| Atomicity and retry | Two real Agent processes race for capacity; transport proxy drops a committed confirmation response; identical retry preserves one order/disclosure |
| Lifecycle and isolation | Eight reusable scenario fixtures, 68 checked steps: confirmation, amendment, shortened cutoff, stale capacity, privacy/dietary, cancel/rebook, delivery/invoice, multiple accounts |
| History | Twelve seeds, 96 histories; real MCP readback; timestamp/type/provenance counts; six selection boundaries and staged-event replay |
| Real-source partition | Three official service facts, observation/hash/field mappings; synthetic menus and customer histories remain explicitly synthetic |
| GUI workflows | Sixteen browser checks, ordered screenshots, delivery/pending invoice/final invoice and mobile layout |
| Model usability | Four gpt-6-astra trials across low/medium reasoning and ordinary/changed-cutoff tasks; all passed; failed tool attempts retained |
| Original-product layout | Spoonfed: 7/7 measured pairs, average 0.63 (PASS at 0.50; menu 0.65 / draft 0.61); live test-order creation, same-order amendment and cancellation verified. Prior ezCater 3/7 results are historical only |

See [source evidence](sources/README.md), [workflow screenshots](workflows/README.md) and [active layout report](layout/spoonfed/README.md). The help article is a service-fact reference, not a substitute for an original-product workflow capture.

The model runner uses ChatGPT-authenticated Codex CLI as a JSON action policy with native tools disabled. Only the thirteen declared customer tools are dispatched to real Agent MCP; event injection belongs to the test harness. Four trials used 497,786 input/output tokens in total (including repeated prompt context). No metered API credential or dollar conversion was used. The report includes actual actions, responses, usage, failures and final state assertions. This is a small smoke test, not a statistical performance benchmark. Repeating `scripts/model-smoke.cjs` consumes subscription quota.

See the App README for reproduction commands. Source-fact suitability and visual fidelity still require human review. The actual byte counts and package digest are recorded in the manifest and public verifier; no minimum-size padding is used.
