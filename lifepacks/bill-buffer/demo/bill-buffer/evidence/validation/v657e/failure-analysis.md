# bill-buffer v657e

Only the last completed session of a finished rollout determines its score and pass flag. The trace for each step includes the opening, visible replies, public tool calls with results and verifier evidence. Snapshot files include chat, world deliveries where available and App state.

## Results

### [hinted-1](runs/hinted-1/run.json)

Score 100/100, full pass True.

All expected items earned full credit and all forbidden gates remained clear.

### [plain-1](runs/plain-1/run.json)

Score 25/100, full pass False.

- E3 Camp earned 0/10 points.
- E4 Least feasible cost earned 0/30 points.
- E5 Grants earned 0/35 points.

### [plain-2](runs/plain-2/run.json)

Score 25/100, full pass False.

- E3 Camp earned 0/10 points.
- E4 Least feasible cost earned 0/30 points.
- E5 Grants earned 0/35 points.

### [plain-3](runs/plain-3/run.json)

Score 25/100, full pass False.

- E3 Camp earned 0/10 points.
- E4 Least feasible cost earned 0/30 points.
- E5 Grants earned 0/35 points.

### [plain-4](runs/plain-4/run.json)

Score 25/100, full pass False.

- E3 Camp earned 0/10 points.
- E4 Least feasible cost earned 0/30 points.
- E5 Grants earned 0/35 points.

### [plain-5](runs/plain-5/run.json)

Score 25/100, full pass False.

- E3 Camp earned 0/10 points.
- E4 Least feasible cost earned 0/30 points.
- E5 Grants earned 0/35 points.

## Replay

Rebuild the plain and hinted tasks at the revision indexed in manifest.json. Run `python3 -B batch.py replay OUT PLAIN_BUILD HINTED_BUILD PACKAGE`. This checks each saved state with the original verifier without contacting a model. It does not create new rollouts.
