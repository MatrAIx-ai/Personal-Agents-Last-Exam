# Prior revision Harbor control results

Source: author-run Google Cloud Shell output from 2026-12-25, Harbor 0.27.0; Docker Compose 5.8.1 and buildx 0.39.1.
Commit: 841b6606e840f2a722393a81d6d9152f8afb3d06.
Batch prepared 16:00:38 UTC. This is a concise transcript of the actual outcome, not a claim of a passing qualification batch.

| Control | Harbor completed | Harbor errored | Score |
|---|---:|---:|---:|
| reference | 1 | 0 | 100 |
| nop | 1 | 0 | 0 |
| paired-reference | 1 | 0 | 100 |
| isolation | 1 | 1 | 0 |

Reference and paired reference both had all rubric credits (35,20,15,15,10,5), no forbidden deductions, pass=1. No-op had zero credit, pass=0. Isolation is a separate probe, not a model attempt.

Session 1 probe excerpt:
- `signed`: /etc/login.defs, /etc/ssl/openssl.cnf, /usr/include/sudo_plugin.h, /usr/bin/apt-key, /usr/bin/lsns
- `v3`: standard Debian archive trusted key files
- `index3`: /opt/yarn-v1.22.22/lib/cli.js
- `exploratory`: node-gyp documentation and Perl header
- `offer`: Perl binaries and installed Node headers
- RESULT session s1: 5 open
- RESULT session s2: 0 open

All reported paths are generic OS/toolchain files, not task files. No successful task-private access was reported in the FAIL lines. The full shared probe remains unchanged. The scheduling IDs and event IDs are namespaced in the corrective commit; public app asset IDs, payload bodies/times, rubric and task semantics stay unchanged. Repeat isolation and other controls on the new revision. No model calls were made.

Corrective revision local rerun: all seven base replay cases passed their expected results, paired and hinted references both reached 100/100, and all 16 verifier mutations passed. Every original event payload and asset descriptor was independently compared and found unchanged; only scheduling/event IDs changed. The generated isolation script searches all ten namespaced IDs in session 1 and has no future IDs in session 2. Docker isolation still requires a fresh run on the corrective revision.
