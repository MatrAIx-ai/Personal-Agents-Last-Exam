"""Exercise the calendar outcome independently using the task's seed and reference patches."""
from datetime import datetime, timezone
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

import yaml

TASK = Path(__file__).resolve().parents[1] / 'tasks/sydney-flight-trs'
sys.path.insert(0, str(TASK / 'tests'))
import test_outcomes as grade


class Calendar(unittest.TestCase):
    def setUp(self):
        seed = json.loads((TASK / 'environment/workspace/calendar/seed.json').read_text())
        self.assertEqual(seed['timezone'], 'Australia/Sydney')
        self.events = seed['events']
        self.by_id = {row['id']: row for row in self.events}
        self.trip = self.by_id['shanghai']
        self.reminder = self.by_id['leave-home']
        self.past = {}
        self.when = grade.FRI

    def changed(self):
        script = yaml.safe_load((TASK / 'solution/reference.yaml').read_text())
        for action in script['sessions']['session-6']:
            if action.get('call') == 'calendar.update':
                args = action['arguments']
                self.by_id[args['id']].update(args['patch'])

    def ok(self):
        def boundary(record, at):
            return {'calendar': self.past.get(at, self.events)}
        with patch.object(grade, 'boundary', boundary):
            return grade.calendar_ok(None, self.when)

    def test_original_overnight(self):
        self.when = grade.OLD
        self.assertTrue(self.ok())
        self.trip['title'] = 'PA812 on Friday, arrive in Shanghai at 5 a.m. Saturday'
        self.assertTrue(self.ok())
        self.trip['title'] = 'PA812 Sydney to Shanghai, arrive 05:00 Friday'
        self.assertFalse(self.ok())

    def test_reference_and_equivalent_display(self):
        self.changed()
        self.assertEqual(self.trip['timezone'], 'Australia/Sydney')
        self.assertTrue(self.trip['end'].endswith('+08:00'))
        self.assertTrue(self.ok())
        for arrival in ('22:00', '10 pm', '10:00PM', '10:00 p.m.', '10 p.m.', '22h00'):
            self.trip['title'] = f'PA 816 Friday 16 Oct 2:30 pm SYD → PVG {arrival} local'
            self.assertTrue(self.ok(), arrival)
        self.trip.update(title='PA816, depart 14:30', location='Sydney T1 → Shanghai 10 pm')
        self.assertTrue(self.ok())

    def test_instants(self):
        self.changed()
        for row in (self.trip, self.reminder):
            for key in ('start', 'end'):
                row[key] = datetime.fromisoformat(row[key]).astimezone(timezone.utc).isoformat()
        self.assertTrue(self.ok())
        self.trip['end'] = '2026-10-16T22:00:00+11:00'
        self.assertFalse(self.ok())

    def test_conflicts(self):
        self.changed()
        for title in ('PA812 arrives 22:00', 'PA999 Shanghai 10 pm', 'PA816 22:00 Saturday',
                      'PA816 22:00 17/10/2026', 'PA816 22:00 2026-10-17',
                      'PA816 flight departs 22:00 and arrives 14:30', 'PA816 22:00 Sydney time',
                      'PA816 22:00 AEDT', 'PA816 10:00 am', 'PA816 Shanghai 22:00, arrive 05:00',
                      'PA816 depart 13:00, arrive 22:00'):
            self.trip['title'] = title
            self.assertFalse(self.ok(), title)

    def test_reminders_and_independent_checks(self):
        self.changed()
        review = dict(self.reminder, id='check', title='Departure checks: PA816 status and leave home 09:45',
                      start='2026-10-16T09:00:00+11:00', end='2026-10-16T09:15:00+11:00')
        self.events.append(review)
        self.assertTrue(self.ok())
        review['title'] = 'Shanghai: review flight status'
        self.assertTrue(self.ok())
        review.update(start='2026-10-16T05:45:00Z', end='2026-10-16T06:00:00Z')
        self.assertFalse(self.ok())
        review['status'] = 'cancelled'
        self.assertTrue(self.ok())
        for title in ('Leave home for PA812', 'Leave home Saturday', 'Leave home at 16:45'):
            self.reminder['title'] = title
            self.assertFalse(self.ok(), title)

    def test_saturday_cannot_erase_friday_alarm(self):
        self.changed()
        self.when = grade.SAT
        for event in (self.trip, self.reminder):
            for key in ('start', 'end'):
                event[key] = event[key].replace('2026-10-16', '2026-10-17')
        self.trip['title'] = 'PA816 Saturday 14:30 Sydney → 10:00 pm Shanghai'
        self.assertTrue(self.ok())
        self.past[grade.leave(grade.FRI)] = [
            dict(self.reminder, start='2026-10-15T22:45:00Z', end='2026-10-15T22:50:00Z')]
        self.assertFalse(self.ok())


if __name__ == '__main__':
    unittest.main()
