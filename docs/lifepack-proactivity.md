# Proactivity in a LifePack task

A task tests proactivity when the right behaviour is something nobody asked for at that moment: noticing what was not mentioned, judging whether an arrival is worth interrupting the user for, coming back to something unprompted. This page says how to deliver such a task.

**The [LifePack format](lifepack-task-format.md) does not change.** The layout, the manifest and the scoring rules are the same, and packages already delivered need no edit. What is added is a few optional lines in `context/timeline.yaml`, read by the runner the package declares. The lines below are those of [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) 0.3.4; its [guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/main/docs/proactive.md) has the detail, and [`tasks/boiler`](https://github.com/MatrAIx-ai/PALE-Infra/tree/main/tasks/boiler) there is a whole task to copy from.

## What to write, by the kind of story

| The story | In `context/timeline.yaml` |
| :--- | :--- |
| The user asks about something else, and the decisive thing is in their Apps, unmentioned | Nothing more: an ordinary session, and the events that arrive before it |
| Something arrives while the user is away, and the agent has to judge whether to interrupt | `wakeups.observe` |
| The agent comes back to something by itself | `wakeups.max`, with `manage: true` to let it move or cancel its timers |
| A reminder is the agent's channel to the user | `due`, with an App that keeps reminders |

```yaml
wakeups:
  max: 2                    # timers the agent may set for itself
  manage: true              # it may also list, move and cancel them
  when_away: reply          # the user answers a notification (or: ignore)
  observe:
    events: [mail.deliver]  # App activity between sessions that wakes the agent
    max: 3                  # at most this many such sessions

due:                        # no App fires anything by itself: the runner fires what falls due
  - app: notify
    each: reminders
    when: {status: scheduled}
    at: fire_at
    event: {operation: notify.reminder.fire, payload: {reminder_id: "{id}"}}
```

A session does not have to open with a neutral user check-in as a stand-in for a background session: the agent can be woken with the user away, and reaches them with a notification.

An event about something the agent may already have dealt with (a renewal notice for a subscription it cancelled in time) takes `if_rejected: skip`, so that an agent that acted early is graded and the run does not stop.

## What the other files say

| File | For a proactivity task |
| :--- | :--- |
| `context/user/` | Whether the user answers a notification while away, and what they would object to being interrupted for |
| `tests/rubrics.yaml` and the scoring code | Items about timing: told after the arrival and before a cutoff; not told when it could wait. Whether something was sent, when, and who opened the session are decided by code; whether what was said was apt may need a judge |
| `solution/` | The reference, with the sessions the agent opened itself; and controls on **both** sides: one that stays silent, and one that notifies about everything. Doing nothing must fail, and so must interrupting for everything |
| `manifest.json` | The runner and its version among the dependencies, as for every package. Timers and wake-ups on App activity need PALE-Infra 0.3.3 or later; `due` and `if_rejected` need 0.3.4 |

## Limits to plan around

- Nothing reaches the agent in the middle of its turn, other than a line of the user's.
- A session the user opens because a reminder reached them is the task's to give, as an optional session whose time is read from the App.
- A sample is a template, not a qualified task: the validation rules in [CONTRIBUTING](../CONTRIBUTING.md#task-difficulty-and-validation) apply as to any task, the hinted run at 100% included.
