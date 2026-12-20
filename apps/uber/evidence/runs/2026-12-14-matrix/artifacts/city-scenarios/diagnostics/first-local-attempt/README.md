# Initial local matrix attempt

18/20 combinations and 38/40 executions passed. New York and Seattle unavailable-retry replay hit the existing stale-version guard: Infra had restored supply, but the page had not yet polled the updated revision. The test now waits for the visible page version before retrying. No application guard was removed and no rejected rider write is silently retried. This diagnostic run is not acceptance evidence; the subsequent full clean-room run is authoritative.

This diagnostic archive retains the summary report and two failure screenshots only. Partial per-case records and successful screenshots from this failed attempt are not published as acceptance evidence. The final clean-room matrix independently regenerates both executions and their evidence.
