# Morgan's work/training bridge

Task-owned synthetic Core App for PALE #227. It owns versioned work offers,
reversible holds/requests, two-stage work approval, lab enrollment, attendance
and bounded financial/employment mutations. It does not implement personal
Mail, Messages, Notes or Calendar Apps.

Launch with `node service.cjs --role agent` or `--role infra` inside a PALE
checkout. The task workspace supplies the actual seed and binding. Core owns
optimistic version checks, durable idempotent receipts, role separation and
reset. `bridge.work.status` is a write tool because it may progress approval;
`bridge.requests.list` is the read-only inspection tool. Reads never progress
approval or generate attendance.

Task events revise offers, announce a seat, deliver versioned notices and close
a lab. A lab-close payload names only the lab, never an attendance outcome.
The service derives attendance from actual enrollment and historical approved
work changes. This supports fixed user-opened sessions without a conditional
runner event or extra human turn.

The App permits poor and forbidden decisions; task grading and the user's
recorded authority determine success. No actual purchases, payroll changes,
resignations or external communications occur. No third-party data or assets
are included. Original fixture and code are MIT licensed.
