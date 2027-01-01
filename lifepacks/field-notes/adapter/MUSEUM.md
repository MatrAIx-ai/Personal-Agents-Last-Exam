# Museum Desk contract check

The [recorded run](../demo/field-notes/evidence/runs/museum.json) used an external development copy of Museum Desk 1.0.0 and PALE Core 1.6.0. [Environment #697](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/697) is pending. No shared implementation or approval is implied. Repeat this check against the accepted revision when available.

From the LifePack root, set `PALE_ROOT` to the public checkout at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` and `MUSEUM_APP` to a separately supplied App directory containing its manifest, fixtures and sample release event. With Node 22 and Python 3.11 or later, run `node adapter/museum.cjs`. No credentials are required.

The demo has the same specimen order, zone IDs, summary columns, service windows and fees. Its exclusions, loads and caps differ on both panels. Each run uses an isolated registry, loads the task's visual worksheet through Infra and releases the task's instrument worksheet by event at 17:12. Advancing time alone leaves the instrument sheet unavailable. Both readbacks must match the task arrays.

The script imports the actual witnesses from [scenario.py](scenario.py). It exercises all eight App tools over stdio MCP with separate Agent and Infra clients. The reference commits both bookings, 144 private ticks and 12 aggregate rows with zero fees. Every accepted write is retried once and checked against its receipt and the final submission history.

Four additional paths reproduce a rejected late booking, a single rush fee on retry, a pending correction before exposure and a correction after the raw strip became public. Both corrections end with only aggregates visible. An undersized archive is rejected on every path.

These checks cover the desk contract only. The Python task still supplies the readings and decisions directly. This check excludes Notes and Files retrieval, Harbor integration and agent qualification.
