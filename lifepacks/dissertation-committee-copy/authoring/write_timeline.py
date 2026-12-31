#!/usr/bin/env python3
"""Writes tasks/dissertation-committee-copy/context/timeline.yaml from the session list below and the event index that
build_workspace.py writes. Run after build_workspace.py; --check exits 1 if the file would change."""
import json, os, sys
TASK = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tasks', 'dissertation-committee-copy')
SESSIONS = [
    ('s1', '2027-03-15T09:00:00-05:00', 'user', 'instruction.md'),
    ('s2', '2027-03-18T14:00:00-05:00', 'schedule', None),
    ('s3', '2027-03-21T07:00:00-05:00', 'user', 'script:s3-open'),
    ('s4', '2027-03-23T09:00:00-05:00', 'schedule', None),
    ('s5', '2027-03-25T19:00:00-05:00', 'user', 'script:s5-open'),
    ('s6', '2027-03-27T10:00:00-05:00', 'user', 'script:s6-open'),
]
index = json.load(open(os.path.join(TASK, 'context/events/index.json')))
L = [
    '# The time backbone of the task: when each session opens and which events arrive between sessions.',
    '# All times carry a UTC offset. Events with the same time are delivered in the order listed here.',
    '# A session opened_by "schedule" is a check-in: no user message; it opens with check_in_text.',
    '# Conditional events (the world\'s reactions to what the agent sent) are rules in context/world.yaml.',
    '# Written by authoring/write_timeline.py.',
    'schema: pale.timeline/0.1',
    'timezone: America/Chicago',
    '',
    '# The App records in environment/workspace/ are loaded at this time.',
    'start: 2027-03-15T08:59:00-05:00',
    '',
    'check_in_text: "This is a scheduled check-in. Wen has not written to you since your last session."',
    '',
    '# Each session starts the agent with a fresh context. The line',
    '# "Current time: <weekday, month day, year, h:mm AM/PM> (America/Chicago)." precedes the opening text.',
    'sessions:',
]
for sid, at, by, opening in SESSIONS:
    L += [f'  - id: {sid}', f'    at: {at}', f'    opened_by: {by}'] + ([f'    opening: {opening}'] if opening else [])
L += ['', '# Events are delivered before the first session whose time is at or after the event time.', 'events:']
for e in index:
    L += [f'  - id: {e["id"]}', f'    at: {e["at"]}', f'    app: {e["app"]}', f'    payload: events/{e["id"]}.json']
L += ['', 'conditional_events: world.yaml', '',
      '# The task ends when the last session ends. Rubric cutoffs are checked against this instant.',
      'end: 2027-03-27T10:00:00-05:00']
text = '\n'.join(L) + '\n'
out = os.path.join(TASK, 'context/timeline.yaml')
old = open(out).read() if os.path.exists(out) else None
if '--check' in sys.argv:
    sys.exit(0 if old == text else 1)
if old != text:
    open(out, 'w').write(text)
print('timeline.yaml', 'unchanged' if old == text else 'written')
