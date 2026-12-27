# main-1: attempted run ending in an infrastructure error

This is the original `main-1` attempt at commit `faec0d51b3c343b898bf21cff5db84c3f3292fcf`, with the previous Forkyard seed and the judge pinned to temperature 0.

The agent paused before opening the requested pull request because `fix/tz-parse` and the closed pull request #2288 shared the same commit. During grading, the live judge failed for E1a and E5 (Thursday). The verifier wrote no reward, and Harbor recorded `RewardFileNotFoundError`.

This attempt is reported as an infrastructure error. It has no valid reward and is not a scored result. The zero values in the original `verifier/grade.json` are not a valid grade.

The copied files are unchanged. `agent/trajectory.json` contains the agent trajectory, and `agent/pale-run.txt`, `agent/conversation.jsonl` and `agent/user.jsonl` contain the conversation and user output. Repeated App snapshots, raw session duplicates and runner configuration files are omitted. `attempt.json` records the status and the SHA-256 of each copied file.

The fresh batch starts again from `main-1` at one fixed commit after recalibration.
