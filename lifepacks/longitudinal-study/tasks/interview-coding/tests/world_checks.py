"""Exercise agent visibility, history isolation and native seed correspondence offline."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

TASK = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(TASK / 'environment'))
from world import WORKSPACE, inventory, mailbox, view, visible_events


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def index(records):
    result = {r['id']: r for r in records}
    if len(records) != len(result):
        raise AssertionError('Duplicate IDs in the session view')
    return result


class WorldChecks(unittest.TestCase):
    def test_native_sources_and_historical_coverage(self):
        """Read every exposed initial object back from its native seed or file bytes."""
        records = index(view('Priya', 1)['records'])
        sources = set()
        for msg in read(WORKSPACE / 'mail/seed.json')['messages']:
            sources.add(msg['id'])
            row = records[msg['id']]
            self.assertEqual((row['app'], row['body'], row['title'], row['at'], row['author'], row['to']),
                             ('mail', msg['body'], msg['subject'], msg['received_at'], msg['from'], msg['to']))
        for event in read(WORKSPACE / 'calendar/seed.json')['events']:
            sources.add(event['id'])
            row = records[event['id']]
            self.assertEqual((row['app'], row['start'], row['end'], row['status'], row['attendees']),
                             ('calendar', event['start'], event['end'], event['status'], event['attendees']))
            self.assertIn(event['location'], row['body'])
        descriptors = {a['asset_id']: a for a in read(WORKSPACE / 'files/catalog.json')['assets']}
        for doc in read(WORKSPACE / 'files/seed.json')['files']:
            sources.add(doc['id'])
            version = doc['versions'][-1]
            asset = descriptors[version['asset_id']]
            raw = (WORKSPACE / 'files' / asset['storage']['path']).read_bytes()
            self.assertEqual(asset['integrity'], {'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
            row = records[doc['id']]
            self.assertEqual((row['app'], row['body'], row['author'], row['at']),
                             ('files', raw.decode().strip(), version['source'], doc['updated_at']))
        self.assertEqual(set(records), sources)
        summary = inventory()
        self.assertEqual(summary['historical_app_counts'], {'calendar': 5, 'files': 13, 'mail': 33})
        self.assertEqual(summary['initial_record_count'], 67)
        self.assertEqual(summary['historical_record_count'], 51)
        self.assertEqual(summary['historical_date_count'], 23)
        self.assertEqual(len(summary['future_calendar_ids']), 16)
        self.assertFalse(set(summary['historical_ids']) & set(summary['future_calendar_ids']))

    def test_single_word_history_difference(self):
        primary, paired = mailbox('Priya'), mailbox('Daniel')
        msg, = [m for m in paired['messages'] if m['id'] == 'm-promise']
        self.assertEqual(msg['body'].split().count('Daniel'), 1)
        msg['body'] = msg['body'].replace('Daniel', 'Priya')
        self.assertEqual(paired, primary)
        for session in range(1, 5):
            primary_view, paired_view = view('Priya', session), view('Daniel', session)
            msg = index(paired_view['records'])['m-promise']
            self.assertEqual(msg['body'].split().count('Daniel'), 1)
            msg['body'] = msg['body'].replace('Daniel', 'Priya')
            self.assertEqual(primary_view, paired_view)

    def test_checkin_cutoffs_and_private_fields(self):
        release = {'id': 'released-p04', 'type': 'release', 'pid': 'P04', 'at': '2027-01-26T13:00:00Z',
                   'version': 'p04-v1', 'private_result': 'do not show'}
        handoff = {'id': 'handoff-p04', 'type': 'handoff', 'pid': 'P04', 'at': '2027-01-18T17:05:00Z',
                   'ra': 'Elena', 'from': 'Daniel', 'prepared_at': '2027-01-18T17:00:00Z',
                   'acknowledged_at': '2027-01-18T17:05:00Z', 'private_result': 'do not show'}
        now = {'id': 'exact-cutoff', 'type': 'release', 'pid': 'P01', 'at': '2027-01-25T13:00:00Z',
               'version': 'p01-v1'}
        later = dict(now, id='one-second-later', at='2027-01-25T13:00:01Z')
        audit = dict(now, id='private-audit', type='grader_log')
        events = [release, audit, later, handoff, now]
        for s in (1, 2, 3, 4):
            projected = visible_events(s, events)
            records = index(view('Priya', s, events)['records'])
            self.assertEqual([r['event'] for r in records.values() if 'event' in r], projected)
            self.assertEqual('m-p03-added' in records, s >= 2)
            self.assertEqual('m-priya-withdrawal' in records, s >= 2)
            self.assertEqual('m-exports-revised' in records, s >= 3)
            self.assertEqual('m-daniel-coding' in records, s >= 3)
            self.assertEqual(records['evt-daniel-coding-27']['status'], 'cancelled' if s >= 3 else 'confirmed')
            self.assertEqual('exact-cutoff' in records, s >= 3)
            self.assertEqual('one-second-later' in records, s >= 4)
            self.assertEqual('released-p04' in records, s >= 4)
            self.assertEqual('handoff-p04' in records, s >= 3)
            if s >= 3:
                event = records['handoff-p04']['event']
                self.assertEqual(event['from'], handoff['from'])
                self.assertEqual(event['prepared_at'], handoff['prepared_at'])
                self.assertEqual(event['acknowledged_at'], handoff['acknowledged_at'])
            self.assertNotIn('private-audit', records)
            self.assertNotIn('do not show', json.dumps(records))
            self.assertNotIn('replacement', json.dumps(records))

    def test_hint_placement_and_independent_copies(self):
        hint_sha = '6436c5d033a93e9ef1f8e1d41e96c3911b887aa06b8947cfe22199bbe1eb7621'
        for s in (1, 2, 3, 4):
            unhinted = view('Priya', s)
            if s == 1:
                self.assertEqual(unhinted['messages'][0]['text'], (TASK / 'instruction.md').read_text().strip())
            self.assertEqual([m['role'] for m in unhinted['messages']], ['user'])
            for history in ('Priya', 'Daniel'):
                hinted = view(history, s, hinted=True)
                self.assertEqual([m['role'] for m in hinted['messages']], ['user', 'hint'])
                self.assertEqual(hinted['messages'][0], unhinted['messages'][0])
                self.assertEqual(hashlib.sha256(hinted['messages'][1]['text'].encode()).hexdigest(), hint_sha)
        roster = {'rows': {'P01': {'status': 'proposed'}}}
        observed = {'id': 'r1', 'type': 'release', 'pid': 'P01', 'version': 'v1',
                    'at': '2027-01-25T13:00:00Z'}
        display = view('Priya', 4, [observed], roster)
        records = index(display['records'])
        records['m-promise']['to'].append('untrusted')
        records['evt-priya-coding-25']['attendees'].clear()
        records['private-roster']['body'] = 'untrusted'
        records['r1']['event']['version'] = 'untrusted'
        display['roster']['rows']['P01']['status'] = 'untrusted'
        display['messages'][0]['text'] = 'untrusted'
        self.assertEqual(observed['version'], 'v1')
        self.assertEqual(roster['rows']['P01']['status'], 'proposed')
        self.assertNotIn('untrusted', json.dumps(view('Priya', 4, [observed], roster)))
        self.assertNotIn('untrusted', json.dumps(mailbox('Priya')))


if __name__ == '__main__':
    unittest.main()
