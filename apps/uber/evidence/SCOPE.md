# Scope and remaining differences

The [initial proposal](baseline/proposal.md) described a Chicago pilot. The [approved design](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/b095b87c82d610e66d340718df225cf37ebb20b2/proposals/environment/uber.md) covers ten independent bounded pilots, including Boston, Washington, D.C., Miami, Dallas and Atlanta. The [approval record](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476#issuecomment-8273578889) establishes the design scope. The [v1 delivery guide](../V1_DELIVERY.md) maps that scope to implementation evidence and remaining work.

| Rider workflow | Coverage | Limits |
| --- | --- | --- |
| Pickup and dropoff | [614 provisional endpoints and 37,244 ordered routes](../data/cities/README.md), offline map, route editing and local suggestions | Curbs and entrances are unverified. No free-form street addresses or intercity service. |
| Products and constraints | UberX, Comfort, UberXL, Black with seat, budget, preference and estimated arrival checks | Shared simulated supply and pickup ETA. Prices, timing and charges use [authored rules](../PRICING.md). |
| Dispatch | Immediate, reserved, self and guest rides, explicit cancellation fees, unavailable retry and driver cancellation | One unfinished ride per account. No automatic rematch, messaging, production payments or live driver telemetry. |
| Prewritten events | Bound account selector evaluated inside the transaction, explicit trip IDs supported, stable no-match failure | Infra only. Event authors supply IDs, valid order and virtual times. |
| History | 336 synthetic trips per city and receipt lookup, filtering, import, reset, HTML export and print | Private trip histories are simulated. No production receipt email. |
| Reference | [Public website comparison](references/README.md), separate [local workflow checks](WORKFLOWS.md) | Authenticated pages are N/A for layout scoring. |
| Integration | Browser and Agent MCP share business state. Separate Infra handles seeds, events and reset. | No Calendar, Mail, contacts, driver app or airport integration. |

The [LifePack example](CLEAN_ROOM.md#lifepack-example) uses its pinned dependencies. Uber is tested separately against the public runtime.
