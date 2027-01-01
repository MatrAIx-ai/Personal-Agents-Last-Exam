# bill-buffer d657o

Only the last completed session of a finished rollout determines its score and pass flag. The trace for each step includes the opening, visible replies, public tool calls with results and verifier evidence. Snapshot files include chat, world deliveries where available and App state.

## Results

### [hinted-1](runs/hinted-1/run.json)

Excluded from task scoring (CalledProcessError). Recorded 0 completed sessions.

### [plain-1](runs/plain-1/run.json)

Excluded from task scoring (CalledProcessError). Recorded 0 completed sessions.

## Replay

Rebuild the plain and hinted tasks at the revision indexed in manifest.json. Run `python3 -B batch.py replay OUT PLAIN_BUILD HINTED_BUILD PACKAGE`. This checks each saved state with the original verifier without contacting a model. It does not create new rollouts.
