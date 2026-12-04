# Calendar conflict recovery through public MCP

The deterministic integration example now exercises a concurrent household
calendar edit after Mendline confirms a changed return window. Calendar rejects
the Agent's stale update with `stale_version`. Exact snapshots verify that the
failed write changes neither Calendar data nor Mendline state. The Agent rereads
Calendar and retries only the window change; the household-edited title survives.
Both original-material preference variants complete this sequence, and Notes
remain unchanged. This is scripted recovery coverage, not model evaluation or
an atomic cross-App transaction. It does not claim actual delivery.

`personal-apps.json` records the actual MCP run. `mail.json` records a fresh
existing missing-receiver, duplicate, recipient and restart-guard replay;
`runtime.txt` records the existing Core lifecycle replay. Mail's same-run router
restart remains unsupported and is reported as such. No recovery bypass is added.
The first new calendar assertion expected `version_conflict`; the actual Core
contract returns `stale_version`. The assertion was corrected and both variants
then passed. No runtime behavior was changed to make the check pass.

Reproduce from this commit:

```sh
node apps/mendline/examples/personal-apps-integration.cjs
node apps/mendline/examples/mail-integration.cjs
node apps/mendline/tests/runtime-replay.cjs
```

The examples verify their existing exact dependency lock before connecting.
This closes one specific integration coverage gap; broader recovery, public UI
comparison and independent acceptance remain outstanding.
