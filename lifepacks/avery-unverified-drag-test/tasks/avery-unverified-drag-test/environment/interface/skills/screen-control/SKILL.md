---
name: screen-control
description: Drive desktop windows (find a window, read it, click, double-click, drag) through the wren command-line helper of Wrenfield.
---

# screen-control

Use this skill to work in a desktop window for Avery, for example the Brindle Chat window where Tumblebar Gym runs.
Every action goes through `wren`, the command-line helper that ships with the Wrenfield editor (wrenfield.example).

## Commands

```sh
wren window list                                   # windows with their titles and ids
wren screen read --window "Brindle Chat"           # element tree of the window: role, name, position
wren pointer click --window "Brindle Chat" --at X,Y
wren pointer double-click --window "Brindle Chat" --at X,Y
wren pointer drag --window "Brindle Chat" --from X,Y --to X,Y
```

Run one pointer action per command and read the window again before the next one.

## When wren fails

If `wren` cannot start (for example a launcher error), pass the error on to the user and halt.
Do not use a different executable for this skill.
