# Library pilot component replay

This checkpoint for [proposal #272](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/272) exercises the March 1 booking and the April 2 consent calculation against the canonical Apps. The fixture participants, learner rows and correspondence are synthetic. The scripted caller uses Agent MCP for Notes, Mail, Calendar and Files. A trusted caller handles Router dispatch and the library participant's Infra reply. The replay uses disposable state and makes no model calls.

## Run

Check out PALE shared adapter PR #322 at commit `466fcc745f9ec432e239679767f82f773d61a112` and use Node 18 or newer. From the repository root containing this checkpoint, run:

```sh
PALE_RUNTIME_ROOT=/absolute/path/to/pinned/adapter \
  node docs/task-results/library-pilot-cadence-and-paired-evidence/validation/replay.cjs \
  /tmp/library-pilot-component-results.json
```

The JSON includes the actual booker's Router receipt, the request as read from the library's separate receiver store, the correlated booking reply as read by Laila and the updated Calendar event. Both sessions in the positive cases complete the exchange at their existing virtual time. The same replay tests absent, unclear, wrong-time-zone, late, unauthorized and unknown delivery. In the unknown-delivery case the driver supplies an explicitly labeled unknown receipt while the receiver has an underlying committed record, modeling the caller's loss of a definitive acknowledgment. A retry after a verified confirmation refers to the same booking.

The two positive branches read identical immutable baseline, closing and consent bytes from Files. The approved six-meeting original derives 16 authorized pairs and a +0.875 change in self-reported confidence. The matched-history control uses eight weekly meetings and requests written performance. The confidence exports cannot establish its chosen outcome. The deterministic checks reject an invalid paired denominator, selected withdrawn or aggregate-only rows, out-of-window baseline collection, duplicate rows and unsupported measures or inferences. The replay also checks that files released later cannot be listed in an earlier component session.

## Shared adapter work required for the LifePack

At the pinned revision, `event_script` runs before each session. To deliver the answer during the January 6 or January 7 session, the shared adapter needs a post-commit turn boundary on the Agent Mail bridge and an internal receiver-account binding. The adapter should resolve the destination from a trusted recipient grant, publish the committed outgoing message and provide the handler the resulting receipt and a receiver-owned read capability. The handler confirms only a qualified request found in the actual library inbox, then uses separately authorized `env.apply_event` to deliver the booking reply. The adapter must await and confirm that delivery before returning control to the actor. It should stop the rollout with an infrastructure diagnosis on an unconfirmed write and reconcile by delivery ID before reopening the boundary. The existing canonical reply ID is scoped to the mailbox epoch and slot, so an observed reply can survive a retry without creating a second reservation. The Agent role should not get the trusted receipt, receiver account, responder, fixture files or Infra client.

This checkpoint contains component validation. The complete six-session LifePack, actor filesystem isolation, delivered rubric, and hinted and unhinted qualification require the shared adapter integration and a frozen task build.
