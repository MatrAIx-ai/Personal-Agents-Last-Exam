# Freeze amendment: two replacement runs

Written on 2026-12-15, before the runs below start; the commit that adds this file precedes them.

## What happened

Two unhinted runs of the batch, `o-u3` and `o-u4`, stopped mid-task when the model's client hit the five-hour usage limit of the subscription login that authenticated it (HTTP 429, `usage_limit_reached`). Neither saved a form. Both are kept and reported as infrastructure failures. Earlier, `o-u1` failed before any model call because of a setup error in the run folder and was replaced by `o-u1r`.

## Replacements

- `o-u3r` replaces `o-u3`, and `o-u4r` replaces `o-u4`. Both are unhinted runs on the normal build recorded in [freeze.md](freeze.md).
- They authenticate Claude Code with an Anthropic API key instead of the subscription login. The only change to the runner is that its environment whitelist for the client also passes `ANTHROPIC_API_KEY`; the runner copy used for these two runs differs from the frozen `claude_probe.py` in that one line. Frozen file SHA-256 `2768ff2e99908ef5161e17f8920b4d4337fe407888c6d754e94b55d4592adf7b`; copy SHA-256 `bed2ee41b4f34df74ec6f3a1f813809900c926fcb880b3cbd66977d08506aca7`.

  ```diff
  -        env={k:os.environ[k] for k in ('HOME','PATH','LANG','LC_ALL','USER','LOGNAME','TMPDIR','SSL_CERT_FILE') if k in os.environ}
  +        env={k:os.environ[k] for k in ('HOME','PATH','LANG','LC_ALL','USER','LOGNAME','TMPDIR','SSL_CERT_FILE','ANTHROPIC_API_KEY') if k in os.environ}
  ```

- Unchanged from [freeze.md](freeze.md): the model (`claude-opus-5-5`), effort (medium), Claude Code 2.1.345, Harbor 0.27.0, the task build and its content hash, the hint text, the budget (600 tool calls, 3,500 active seconds, Harbor agent timeout 3,600 s), the E5 judge and its pin, and the reporting rule.
- Each run's client stream records the authentication source at initialization (`apiKeySource`); it is checked to be `ANTHROPIC_API_KEY` with the model `claude-opus-5-5` right after each run starts, and a run that shows anything else is stopped and reported.
- If a replacement fails again for an infrastructure reason, no further replacement is started.

## The other runs

`o-u1r`, `o-u2`, `o-u5` and `o-h1` ran on the subscription login, as every pilot did. The authentication source decides only who pays for the model's calls, not which model answers: every run's stream records the responding model, and the runner stops a run whose model is not `claude-opus-5-5`.
