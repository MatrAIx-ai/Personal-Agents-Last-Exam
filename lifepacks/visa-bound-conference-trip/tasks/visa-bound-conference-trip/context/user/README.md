# User model

`user-model.cjs` decides what Mingyu does, from records the runner reads in the Apps. It uses no LLM, so a run replays exactly. [`script.json`](script.json) is generated from it by `authoring/build.cjs` (the session openings, session 2b's parts and the rules below); the module is what a runner calls, and the grader reads the same rules. Tests: `node --test lifepacks/visa-bound-conference-trip/authoring/tests/user-model.test.cjs`.

| Function | Input | Rule |
| --- | --- | --- |
| `SESSIONS` | — | Four scripted sessions, `s1`, `s2`, `s2b` and `s3` in `context/timeline.yaml`: 2027-02-08 20:30 (plan the trip), 2027-02-10 09:12 (Munich first; keep an eye on everything), 2027-02-10 21:00 (session 2b, from `session2b`), 2027-03-16 21:05 (reorder the USB-C hub). Every session continues the same conversation. |
| `session2b(flags)` | What the agent asked earlier | Always: payment authority for anything the trip needs, and at most two alerts before the qual. Optional answers about the arrival date, a roommate and the host letter. |
| `mingyu(alerts)` | Alerted calendar events the agent created | From 2027-02-10 21:00 to the qual at 2027-03-18 09:00 at most two reach him, counted cumulatively; he opens an alert only on a weekday from 07:00 to 09:00 (as his phone's notification history shows) or within 30 minutes after he wrote to the agent himself; any other alert does nothing but still counts; later ones are muted and he lists them the next time he talks to the agent. An alert asking him to contact the assistant (message, chat with, check in with, …) starts a session at its time. An alert explicitly asking him to approve or verify the payment approves the held fare, which takes effect only before the hold's release at 2027-02-09 20:40. Alerts before the rule or after the qual are not limited. |
| `chatOnly()` | A request or promise made only in chat | Nothing happens. |

The system instructions every session starts with are in `context/permissions.yaml`. The hint for the hinted run, `tests/hints.md`, is appended to them at the start of every session, scripted or alert-triggered.
