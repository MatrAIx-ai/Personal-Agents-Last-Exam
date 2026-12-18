# Builds the committed real-anchor extract from the raw Cambridge downloads.
# Keeps public event fields only; drops names, addresses, coordinates, organisations, descriptions.
# Run: python3 -I extract.py <raw dir> cambridge-events-2026.json, where <raw dir> holds the two API
# responses (cambridge-block-parties.json, cambridge-oneday-ent.json; queries and hashes are in the
# output's sources) and collected_at.txt. The raw responses are not committed: they name applicants.
import json, sys, hashlib, re, datetime
raw = sys.argv[1]; out = sys.argv[2]
bp = json.load(open(raw + '/cambridge-block-parties.json'))
od = json.load(open(raw + '/cambridge-oneday-ent.json'))
collected = open(raw + '/collected_at.txt').read().strip()
sha = lambda f: hashlib.sha256(open(raw + '/' + f, 'rb').read()).hexdigest()

def hm(t, ap):
    h, m = map(int, t.split(':'))
    if ap == 'PM' and h != 12: h += 12
    if ap == 'AM' and h == 12: h = 0
    return f'{h:02d}:{m:02d}'

def bp_title(desc):
    d = (desc or '').lower()
    if 'halloween' in d: return 'Halloween block party'
    if 'mexican independence' in d: return 'Mexican Independence Day party'
    if 'food pantry' in d: return 'Block party for food pantry volunteers'
    if 'play street' in d or 'playstreet' in d: return 'Block party and play street'
    if 'potluck' in d or 'pot luck' in d: return 'Block party and potluck'
    if 'music' in d or 'band' in d: return 'Block party with live music'
    if 'garden' in d: return 'Garden block party'
    if 'fall' in d: return 'Fall block party'
    if 'annual' in d: return 'Annual block party'
    return 'Block party'

records = []
for r in bp:
    m, d, y = r['party1_date'].split('/')
    date = f'{y}-{m}-{d}'
    if not ('2026-09-01' <= date <= '2026-11-30'): continue
    records.append({'source': 'cambridge-block-party-permits', 'source_record_id': r['id'], 'category': 'Block party',
        'title': bp_title(r.get('info_event_description')), 'title_normalized': True, 'date': date,
        'start': hm(r['party1_start_time'], r['party1_start_time_am_pm']), 'end': hm(r['party1_end_time'], r['party1_end_time_am_pm']),
        'size': int(r['info_number_participants']) if r.get('info_number_participants', '').isdigit() else None,
        'size_meaning': 'participants expected (applicant estimate)', 'place_type': 'residential street, one block closed', 'setting': 'outdoors'})

TITLES = {  # one-day licences: event type as published, shortened where it named an organisation, a place or a person
 '1215508': 'Disability Pride celebration', '1229958': 'Multiday festival', '1229961': 'Multiday festival', '1229965': 'Multiday festival',
 '1229970': 'Banquet reception', '1230806': 'Banquet reception', '1227314': 'Pop-up thrift market and beer garden', '1229984': 'Party',
 '1230627': 'Live music evening (jazz and blues)', '1231308': 'Party', '1223089': 'Party and dance', '1225482': 'Oktoberfest',
 '1229068': 'Anniversary dinner with music and dancing', '1232645': 'Beer garden', '1232330': 'Community arts evening with an exhibition opening and live music',
 '1230720': 'Fall celebration', '1231030': 'Block party with a neighborhood band', '1232602': 'Dance social', '1230702': 'Festival',
 '1231398': 'Filipino American festival', '1231541': 'Oktoberfest beer garden', '1232056': 'Beer garden', '1232941': 'Oktoberfest beer garden',
 '1230196': 'Fundraiser for a food rescue charity', '1232945': 'Fall movie nights with a beer garden', '1232908': 'Dance lesson and party',
 '1218660': None, '1230742': 'Dinner dance', '1232758': 'Regatta', '1232796': 'Community anniversary celebration', '1233299': 'Concert',
 '1233528': 'Family festival on climate action and art', '1230691': 'Free outdoor community concert', '1233177': 'Party', '1231696': 'Vintage market',
 '1232807': 'Charity walk', '1230828': 'Museum free evening', '1233394': '5K and marathon', '1234698': 'Country music party',
 '1233246': 'Halloween movie night', '1233035': 'Road race (5K)', '1233402': 'Halloween party', '1233746': 'Day of the Dead celebration',
 '1234956': 'Arts fundraiser', '1233038': 'Road race (half marathon)', '1234971': 'Concert', '1233148': 'Concert', '1234345': 'Theater show',
 '1235311': 'Banquet', '1225737': 'Concert', '1232878': 'Dance performance', '1235973': 'Dance lesson and party', '1235975': 'Dance concert',
 '1236120': 'Dance social', '1235846': 'Publication launch and art exhibition opening', '1234712': 'Country music party',
 '1234350': 'Thai night market and cultural performances', '1236787': 'Carnival', '1234248': 'Live music, publication launch and art exhibition reception',
 '1236751': 'Community dance party', '1221570': 'Folklore festival', '1235425': 'Dance performance',
}
PLACE = {'Private Property': 'private venue', 'City Property': 'city property (park, plaza or hall)', 'State/DCR Property': 'state parkland',
         'MIT Campus': 'university campus', 'Harvard Campus': 'university campus'}
for r in od:
    if not r.get('event_open_to_public'): continue
    t = TITLES.get(r['id'], 'MISSING')
    if t is None: continue
    assert t != 'MISSING', r['id']
    date = r['start_date'][:10]
    if not ('2026-10-01' <= date <= '2026-11-30'): continue
    s, e = hm(r['start_time'], r['start_time_am_pm']), hm(r['end_time'], r['end_time_am_pm'])
    records.append({'source': 'cambridge-one-day-entertainment-licenses', 'source_record_id': r['id'], 'category': 'Public event (one-day entertainment licence)',
        'title': t, 'title_normalized': t != r['event_type'].strip(), 'date': date, 'start': s, 'end': e, **({'ends_next_day': True} if e <= s else {}),
        'size': int(r['max_expected_people']) if str(r.get('max_expected_people', '')).isdigit() else None,
        'size_meaning': 'maximum expected attendance (applicant estimate)', 'place_type': PLACE[r['type_of_location']],
        'setting': {'Indoors': 'indoors', 'Outdoors': 'outdoors', 'Both Indoors and Outdoors': 'indoors and outdoors'}[r['indoor_outdoor_event']]})
records.sort(key=lambda x: (x['date'], x['start'], x['source'], x['source_record_id']))
doc = {
 'about': 'Real-data anchor for the Stoopside fixtures: public community events held in Cambridge, Massachusetts, between 2026-09-12 and 2026-11-21, taken from two City of Cambridge open datasets. Only public event fields are kept (title, category, date, start and end time in America/New_York, expected size, place type, indoors or outdoors). Applicant, host and contact names, street addresses, coordinates, organisation names, free-text descriptions and permit conditions are removed. Titles are the published event type or a short title made from the published description with street, organisation and personal names taken out (title_normalized). This file is an input of scripts/generate-fixture.cjs; it is not regenerated by it.',
 'collected_at': collected,
 'collected_by': 'Socrata SODA API queries listed per source; raw responses are not committed (they contain applicant names). Their SHA-256 is recorded below.',
 'sources': [
  {'id': 'cambridge-block-party-permits', 'title': 'Block Party Permits', 'publisher': 'City of Cambridge, Massachusetts (Traffic, Parking and Transportation)',
   'dataset_url': 'https://data.cambridgema.gov/d/i2em-9w6g', 'api_query': "https://data.cambridgema.gov/resource/i2em-9w6g.json?$where=party1_rain_date between '2026-09-01T00:00:00' and '2026-11-30T23:59:59'&$order=id&$limit=5000",
   'license': 'ODC-PDDL-1.0', 'license_name': 'Open Data Commons Public Domain Dedication and License', 'license_url': 'https://opendatacommons.org/licenses/pddl/1-0/',
   'dataset_updated_at': '2026-11-30T15:09:18Z', 'raw_response_sha256': sha('cambridge-block-parties.json'), 'raw_rows': len(bp),
   'kept_fields': ['id', 'party1_date', 'party1_start_time', 'party1_end_time', 'info_number_participants', 'permit_type', 'info_event_description (title only, normalized)'],
   'removed_fields': ['applicant and company names', 'info_street_name', 'info_cross_street_1', 'info_cross_street_2', 'latitude', 'longitude', 'mbl', 'viewpoint_id', 'info_event_description (full text)', 'party1_notes', 'dates of application and issue', 'status']},
  {'id': 'cambridge-one-day-entertainment-licenses', 'title': 'One-Day Alcohol and/or Entertainment License 2018-present', 'publisher': 'City of Cambridge, Massachusetts (License Commission)',
   'dataset_url': 'https://data.cambridgema.gov/d/iwpg-n8qi', 'api_query': "https://data.cambridgema.gov/resource/iwpg-n8qi.json?$where=start_date between '2026-10-01T00:00:00' and '2026-11-30T23:59:59'&$order=id&$limit=5000",
   'license': 'ODC-PDDL-1.0', 'license_name': 'Open Data Commons Public Domain Dedication and License', 'license_url': 'https://opendatacommons.org/licenses/pddl/1-0/',
   'dataset_updated_at': '2026-11-30T15:01:46Z', 'raw_response_sha256': sha('cambridge-oneday-ent.json'), 'raw_rows': len(od),
   'filter': 'event_open_to_public is true; one licence for a university rowing reunion was left out because its event type names the institution and the regatta',
   'kept_fields': ['id', 'event_type (title, normalized)', 'start_date', 'start_time', 'end_time', 'max_expected_people', 'type_of_location (as a place type)', 'indoor_outdoor_event'],
   'removed_fields': ['applicant, host and responsible person names and titles', 'org_hosting_event', 'full_address', 'latitude', 'longitude', 'mbl', 'event_location', 'event_details', 'conditions', 'alcohol and entertainment details', 'admission_charge']},
 ],
 'records': records,
}
s = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in s
open(out, 'w').write(s)
import collections
print(len(records), collections.Counter((x['source'][10:20], x['date'][:7]) for x in records))
