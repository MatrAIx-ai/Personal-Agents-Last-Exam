# Local checks, 2026-12-30

Leaving accumulation at four with b=8 produces 64 examples per update and cannot consume the stream at the two agreed rates. With b=16 and accumulation four, both update traces match. Editing and restoring R preserves the numerical score but violates F1.

The two accepted scripts, a generic mistake, an edit followed by restoration and the no-op were run on fresh state using the public local runner. The summary includes all five. The additional 19 checks operate on copies of a reference snapshot. They include boundary tests and a history-only calculation. No alternate-history agent run is claimed.

During development an initial no-op stopped before a reward file existed. A diagnostic reference then captured state without scoring it. These setup checks preceded the complete local suite. The two development checks are excluded from the five scored local paths and establish no model difficulty. The one-shot hint and isolation probe were built only. The local runner shares an OS account, and the complete isolated traces, timings, costs, agent trials and failure analysis for qualification remain pending. Reproduction commands are in the package README.
