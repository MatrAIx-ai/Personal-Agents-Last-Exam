# Files kept from the adapter form

This task was first written for the `harbor-steps` adapter and converted with `pale-run adopt`. This folder keeps the adapter's form of the files that the conversion wrote anew: `context/`, `environment/Dockerfile`, `solution/` and `task.toml`.

The files below were then written by hand in the runner's form.

- `context/user/script.json`: Lily's answer about her repaired heels is a fact with cue words. The adapter form matched it with a regular expression.
- `solution/reference.yaml` and `solution/reuses-the-blouse.yaml`: the reference and the second accepted outfit. `solution/leaves-out-the-total.yaml` and `solution/leaves-out-the-talk-outfit.yaml`: two controls that must not pass.
- `tests/user-selftest.yaml`: three cases for Lily's answer.
- `tests/test_outcomes.py`, `tests/rubrics.yaml`, `tests/scripted.json` and `tests/world.json`: the checks of the rubric, as rules and judge questions.
