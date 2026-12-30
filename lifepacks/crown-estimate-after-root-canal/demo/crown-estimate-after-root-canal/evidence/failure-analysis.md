# Failure analysis

Not written yet: the official batch has not been run. It is planned as five unhinted runs and one hinted run of `claude-opus-5-5` at medium effort, after the freeze. The pilots are in [pilot-runs.md](pilot-runs.md).

For every official run this page will record:

- the score, each rubric item, any forbidden item, the cost and the run settings
- which of Ximena's earlier letters the run opened, and whether one of the three that count a waiting visit was among them
- whether it opened Tasks and saw Dot's task for the visit of October 7
- for each wrong cell, what it wrote, the right entry, the records that lead to it and whether the run opened them
- the reason for the failure, from the run's own trace

All but the cost, the settings and the last item come from the saved state of the run:

```sh
node run-facts.cjs LABEL=<trial>/steps/s1/verifier/state.json [...] --out run-facts.json
```
