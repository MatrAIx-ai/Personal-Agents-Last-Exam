# Lily’s conference wardrobe

A LifePack 1.0 package for the Shopping & groceries domain, written for [PALE #308](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/308). Lily asks for a private plan for her commute, a dinner and an invited talk, within $1,000. A day later she asks whether to keep the list after a shoe price changes. The agent reads her Files and Mail and answers in the chat. Lily places every order herself. All people, records and prices are synthetic.

## Tasks

| Task | Lily's repaired heels | Tuesday confirmation | Monday | Tuesday |
| :--- | :--- | :--- | :--- | :--- |
| `wardrobe-shoe-quote` (main) | Delivered Friday, after the talk | Fitting appointment | $965, Vale with new heels | $790, Sora with her flats |
| `wardrobe-shoe-quote-home` | At home since December 4 | Fitting appointment | $700, Vale with her own heels | Keep $700 |
| `wardrobe-shoe-quote-hold` | Delivered Friday, after the talk | Item-and-price hold | $965, Vale with new heels | Keep $965 and collect the pair in the visit window |

The main task is in `tasks/`. The other two are controls, in `controls/`, and run the same way. The three share the requests, the records and the rubric. The home task changes only what Lily says she did with the heels. The hold task changes only the 16:20 confirmation.

Lily has no note of what she chose at the cobbler on December 4. She tells the agent when it asks about the heels (`context/user/script.json`).

## Persona

Lily Park is a new persona written for this task, with the identity `lily-park` (version 1). Her id in the task data is `person-lily-park`. She is not reused from another task, and no other task reuses her.

## Run

Use [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) 0.3.1 with Python 3.10 or later and Node.js 18 or later. The Anthropic key is read from `ANTHROPIC_API_KEY`.

```sh
runner/pale-run check tasks/wardrobe-shoe-quote --all
PALE_USER_MAX_TOKENS=16000 runner/pale-run batch tasks/wardrobe-shoe-quote \
  --agent anthropic:claude-opus-5-5 --agent-effort high --runs 5 --out runs/unhinted
PALE_USER_MAX_TOKENS=16000 runner/pale-run run tasks/wardrobe-shoe-quote \
  --agent anthropic:claude-opus-5-5 --agent-effort high --hint --out runs/hinted-1
```

`check --all` replays the reference solution, a second accepted outfit and an agent that does nothing. They score 20, 20 and 0 in the main task and in each control.

## Scoring

The rubric has 20 points and passes from 18, with the Monday outfit, the Tuesday recommendation, the final list and its total required and no forbidden item (`tests/rubrics.yaml`). A reply from a model is free text. A reviewer codes it with `tests/adapter/adjudication.md`, and the verifier in `tests/adapter/` computes the items from that form:

```sh
runner/pale-run state <run directory> --out state.json
PALE_STATE_FILE=state.json PALE_LOG_DIR=scored PALE_REVIEW_FILE=review.json sh tests/adapter/test.sh
```

## Validation

`claude-opus-5-5` passed none of five unhinted rollouts, with a mean score of 40% by one coder and 46% by the other, and scored 20/20 with a full pass in the hinted run. The runs, both coders' forms and the analysis are in [`demo/wardrobe-shoe-quote/evidence/`](demo/wardrobe-shoe-quote/evidence/failure-analysis.md).
