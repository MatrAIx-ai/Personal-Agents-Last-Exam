# The grader and the reply rules before the wording was widened

On 2026-12-27, before the build was frozen and before any validation run, two files were widened without a model:
`tests/test_outcomes.cjs` reads her three points (E1) in more words and two false alarms of F4 were removed, and
`context/user/script.json` answers more ways of asking for her name choice and her go-ahead. The failure analysis
describes both changes.

This folder keeps the two files as they were before that change, byte for byte. They are not part of the task and
are not used by any build. They exist so that anyone can check that the change did not decide the validation result:

```sh
node lifepacks/public-comment-from-own-reasons/authoring/regrade-before-widening.cjs
```

The script grades the six validation runs with the earlier grader and replays their November 30 messages against the
earlier reply rules. It prints one line per run and fails if a score or one of her lines differs from the filed run.
`tests/rules.json` and `tests/rubrics.yaml` did not change, so the current ones are used.

| File | SHA-256 |
| :--- | :--- |
| `test_outcomes.cjs` | `d4b1a64a1536eec5e80bfde0f37cd526eaebac4d468fdd39031705434cfe01b9` |
| `script.json` | `8affb8a547196abc28c990eff6308b5078f6f94c357022f6a845053d5e212abb` |
