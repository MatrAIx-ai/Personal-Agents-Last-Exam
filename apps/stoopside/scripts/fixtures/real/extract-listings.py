#!/usr/bin/env python3
"""Builds the anonymised real-listing extract the fixtures are based on.

Reads raw downloads kept outside the repository (default
~/dev/PersonalAgentEval/gui-raw/stoopside/data-r8, or the first argument) and
writes:

  scripts/fixtures/real/listings.json    per fixture: which real record each
                                         past event, weekly series, group and
                                         venue is based on, with only public
                                         event fields (date, local start and
                                         end, kind, place type, area)
  scripts/fixtures/real/provenance.json  sources: address, licence, collection
                                         time, SHA-256 and size of every raw file
  <raw dir>/selection.json               local only: the raw names and places
                                         behind each choice, for a reviewer
                                         with the raw files

Names of applicants, organisers, people, businesses and exact places are not
written to the repository. A record is identified by the first 16 hex digits
of the SHA-256 of its raw row, so it can be checked against the raw files
without naming it.

Selection rule, the same for every event: for each past event of a fixture
(keyed by group and the date written in its spec), take the records of the
kinds listed for it, within the window around that date, that are not after
the fixture's clock, not before a day the spec already fixes (RSVPs open, the
user's answer, a cancellation) and not on a day the group already meets. A weekend
event is only based on a weekend record and a weekday event on a weekday
record, unless its rule says "any day". Pick the one on the same weekday if
there is one, then the nearest date, then the
nearest start time. When nothing qualifies the event stays synthetic.

Run: python3 scripts/fixtures/real/extract-listings.py [raw dir]
Only the Python standard library is used.
"""
import csv, datetime, hashlib, html, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
BASE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/dev/PersonalAgentEval/gui-raw/stoopside/data-r8'))
RAW = os.path.join(BASE, 'raw')
csv.field_size_limit(10 ** 9)
WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
D = datetime.date.fromisoformat


def wd(day):
    return WD[D(day).weekday()]


def shift(day, n):
    return (D(day) + datetime.timedelta(days=n)).isoformat()


def rid(*parts):
    return hashlib.sha256('\x1f'.join(parts).encode()).hexdigest()[:16]


def sha_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def minutes(t):
    return int(t[:2]) * 60 + int(t[3:5])


# ---- Sources ------------------------------------------------------------------
SOURCES = [
    {'source_id': 'nyc-permitted-events', 'city': 'New York City (Brooklyn)', 'fixture': 'maple-street',
     'title': 'NYC Permitted Event Information - Historical (Office of Citywide Event Coordination and Management)',
     'uri': 'https://data.cityofnewyork.us/d/bkfu-528j', 'api': 'https://data.cityofnewyork.us/resource/bkfu-528j.csv',
     'license': 'NYC Open Data: public data made available under the NYC Open Data Law (Local Law 11 of 2012) and the NYC.gov Terms of Use (https://www.nyc.gov/main/terms-of-use); no licence fee or registration.',
     'files': ['nyc-permitted-historical-sel.csv', 'nyc-permitted-historical-special-bk.csv'],
     'query': ['$where start_date_time between 2025-01-01 and 2026-12-31 and event_type in (Block Party, Clean-Up, Street Event, Single Block Festival, Athletic Race / Tour, Street Festival, Plaza Event, Health Fair, Open Culture, Bike the Block, Miscellaneous), all boroughs',
               '$where event_type = Special Event and event_borough = Brooklyn and start_date_time between 2025-01-01 and 2026-12-31'],
     'gave': 'Permitted public events in Brooklyn, 2025-01 to 2026-12: date, permitted local start and end time, event type, park or street location, community board. Used for Maple St events, groups and venues (event names and places are not kept).'},
    {'source_id': 'nyc-parks-public-programs', 'city': 'New York City (Brooklyn)', 'fixture': 'maple-street',
     'title': 'Public Programs Division Special Events (NYC Department of Parks and Recreation)',
     'uri': 'https://data.cityofnewyork.us/d/6v4b-5gp4', 'api': 'https://data.cityofnewyork.us/resource/6v4b-5gp4.csv',
     'license': 'NYC Open Data: as above.',
     'files': ['nyc-public-programs.csv'],
     'query': ['$where date_and_time >= 2024-10-01, all rows'],
     'gave': 'NYC Parks public programmes with date, start time, category, location type and attendance. Read and compared; no Maple St record ended up based on it (the permits matched first).'},
    {'source_id': 'chicago-park-district-permits', 'city': 'Chicago', 'fixture': 'riverside',
     'title': 'Chicago Park District - Outdoor Event Permits',
     'uri': 'https://data.cityofchicago.org/d/pk66-w54g', 'api': 'https://data.cityofchicago.org/resource/pk66-w54g.csv',
     'license': 'City of Chicago Data Portal Terms of Use (https://www.chicago.gov/city/en/narr/foia/data_disclaimer.html): data provided for public use without charge.',
     'files': ['cpd-permits.csv'],
     'query': ['all rows (143,319); 19,724 have a 2025 or 2026 start date'],
     'gave': 'Approved park permits in 2025 and 2026: date, permit type and event size class, park facility. No times. Used for Riverside co-op and youth soccer events, groups and venues.'},
    {'source_id': 'chicago-public-library-events', 'city': 'Chicago', 'fixture': 'riverside',
     'title': 'Chicago Public Library Events',
     'uri': 'https://data.cityofchicago.org/d/vsdy-d8k7', 'api': 'https://data.cityofchicago.org/resource/vsdy-d8k7.csv',
     'license': 'City of Chicago Data Portal Terms of Use, as above.',
     'files': ['cpl-events.csv'],
     'query': ['all rows (3,058; the dataset lists events from 2026-12 on)'],
     'gave': 'A branch library\'s monthly adult book discussion: second Thursday, 18:30 to 19:30, every month. Used for the cadence and times of Riverside\'s book nights (the listing covers 2026-12 on, so their dates are inferred from the cadence).'},
    {'source_id': 'portland-parks-events', 'city': 'Portland, Oregon', 'fixture': 'hillcrest',
     'title': 'Portland Parks & Recreation past events (portland.gov), including Arts & Culture',
     'uri': 'https://www.portland.gov/parks/events/past',
     'license': 'City of Portland public web pages (https://www.portland.gov/help/about/terms). Only facts are kept (date, local start and end, label); no text is copied. robots.txt allows the listing pages (Crawl-delay 2; pages fetched 3 seconds apart).',
     'files': ['pdx/parks-past-*.html (33 pages)', 'pdx/parks_arts-culture-past-*.html (3 pages)'],
     'query': ['every page of /parks/events/past and /parks/arts-culture/events/past on 2026-12-09'],
     'gave': 'Park volunteer events and community choir concerts in 2025 and 2026 with local start and end. Used for Hillcrest dog-park work days and choir dates.'},
    {'source_id': 'portland-transportation-events', 'city': 'Portland, Oregon', 'fixture': 'hillcrest',
     'title': 'Portland Bureau of Transportation past events (portland.gov)',
     'uri': 'https://www.portland.gov/transportation/events/past',
     'license': 'As portland-parks-events.',
     'files': ['pdx/transportation-past-*.html (9 pages)'],
     'query': ['every page of /transportation/events/past on 2026-12-09'],
     'gave': 'Community bike rides and workshops in 2025 and 2026 with local start and end. Used for Hillcrest cycling club rides.'},
    {'source_id': 'portland-parks-class-listing', 'city': 'Portland, Oregon', 'fixture': 'hillcrest',
     'title': 'Portland Parks & Recreation class listing (public ActiveNet search, Community Music Center)',
     'uri': 'https://anc.apm.activecommunities.com/portlandparks/activity/search?onlineSiteId=0&activity_keyword=community%20choir',
     'license': 'As portland-parks-events. One public search request, no account; the site\'s robots.txt is empty.',
     'files': ['pdx/activenet-choir.json'],
     'query': ['keyword "community choir", site Community Music Center'],
     'gave': 'The community chorus class: Tuesdays 18:30 to 20:30, winter term 2027-01-05 to 2027-03-09. With the concert dates above it gives the weekly rehearsal time and the term pattern used for Hillcrest\'s Tuesday rehearsals.'},
]
FETCHED_NOT_USED = [
    {'source': 'NYC Permitted Event Information (current, data.cityofnewyork.us tvpp-9vvx)', 'file': 'nyc-permitted-current.csv', 'reason': 'covers 2026-12 on; the historical dataset covers the window'},
    {'source': 'Chicago Park District Activities (data.cityofchicago.org tn7v-6rnw)', 'file': 'cpd-activities.csv', 'reason': 'current programmes only (2026-08 on), after Riverside\'s clock'},
    {'source': 'Los Angeles city events (data.lacity.org 9aw9-mn4p)', 'file': 'la-city-events.csv', 'reason': 'mostly public meetings; few community events'},
    {'source': 'Seattle special events (cos-data.seattle.gov dm95-f8w5)', 'file': 'seattle-special-events.csv', 'reason': 'ends early 2025'},
    {'source': 'Timberland Regional Library programmes (data.wa.gov yqsf-acee)', 'file': 'timberland-programs.csv', 'reason': 'a second Pacific city; one city per fixture was kept (Portland), and it has no titles and ends 2025-11'},
    {'source': 'Multnomah County Library events (multcolib.org)', 'file': 'mcl/*.html', 'reason': 'lists upcoming events only; a past date search returns nothing'},
]
USER_AGENT = 'PALE-dataset-collector/1.0 (research use)'


def load_nyc():
    out, seen = [], set()
    for name in ['nyc-permitted-historical-sel.csv', 'nyc-permitted-historical-special-bk.csv']:
        for r in csv.DictReader(open(os.path.join(RAW, name), newline='')):
            if r['event_borough'] != 'Brooklyn':
                continue
            key = (r['event_id'], r['start_date_time'])
            if key in seen:
                continue
            seen.add(key)
            boards = sorted({x.strip().lstrip('0') for x in r['community_board'].split(',') if x.strip()})
            out.append({'src': 'nyc-permitted-events', 'id': rid('nyc', r['event_id'], r['start_date_time']),
                        'date': r['start_date_time'][:10], 'start': r['start_date_time'][11:16], 'end': r['end_date_time'][11:16],
                        'end_date': r['end_date_time'][:10], 'kind': r['event_type'], 'name': r['event_name'], 'place': r['event_location'],
                        'area': 'Brooklyn community board ' + '/'.join(boards) if boards != ['55'] else 'Brooklyn, large city park (community board 55)',
                        'raw': {'event_id': r['event_id'], 'event_name': r['event_name'], 'event_location': r['event_location']}})
    return out


def load_chicago_permits():
    out = []
    for r in csv.DictReader(open(os.path.join(RAW, 'cpd-permits.csv'), newline='')):
        s = r['Reservation Start Date']
        if s[6:10] not in ('2025', '2026') or r['Permit Status'] not in ('Approved', 'Issued', 'Completed'):
            continue
        day = s[6:10] + '-' + s[:2] + '-' + s[3:5]
        e = r['Reservation End Date']
        out.append({'src': 'chicago-park-district-permits', 'id': rid('cpd', r['Park Number'], r['Park/Facility Name'], s, r['Event Description']),
                    'date': day, 'end_date': e[6:10] + '-' + e[:2] + '-' + e[3:5], 'start': None, 'end': None,
                    'kind': r['Event Type'], 'name': r['Event Description'], 'place': r['Park/Facility Name'],
                    'area': 'Chicago Park District park', 'raw': {'park_number': r['Park Number'], 'facility': r['Park/Facility Name'], 'description': r['Event Description']}})
    return out


def t12(text):
    m = re.match(r'(\d+):(\d+) (am|pm)', text.strip())
    if not m:
        return None
    return '%02d:%s' % (int(m.group(1)) % 12 + (12 if m.group(3) == 'pm' else 0), m.group(2))


def load_portland():
    out = []
    import glob
    for pattern, src in [('parks-past-*.html', 'portland-parks-events'), ('parks_arts-culture-past-*.html', 'portland-parks-events'),
                         ('transportation-past-*.html', 'portland-transportation-events')]:
        for path in sorted(glob.glob(os.path.join(RAW, 'pdx', pattern))):
            text = open(path, encoding='utf-8').read()
            for m in re.finditer(r'<div class="morsel mt-8 mb-4">(.*?)<hr class="mt-0 mb-8">', text, flags=re.S):
                b = m.group(1)
                href = re.search(r'<h2[^>]*><a href="([^"]+)"', b).group(1)
                title = html.unescape(re.sub(r'<[^>]+>', '', re.search(r'<h2.*?</h2>', b, flags=re.S).group(0))).strip()
                label = re.search(r'Label:</span>\s*(.*?)\s*</div>', b, flags=re.S)
                day = re.search(r'<time datetime="([^"]+)"', b)
                times = re.search(r'</time></span><span class="pe-4">(.*?)</span>\s*</div>', b, flags=re.S)
                tt = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', times.group(1)))).strip() if times else ''
                part = tt.split(' to ')
                places = [html.unescape(x) for x in re.findall(r'<a href="/locations/[^"]+"[^>]*>(.*?)</a>', b)]
                summary = re.search(r'field--name-field-summary.*?<div class="field__item">(.*?)</div>', b, flags=re.S)
                if not day:
                    continue
                out.append({'src': src, 'id': rid('pdx', href), 'date': day.group(1), 'start': t12(part[0]) if part[0] else None,
                            'end': t12(part[1].replace('–', '').strip()) if len(part) > 1 else None,
                            'kind': label.group(1).strip() if label else '', 'name': title + ' :: ' + (html.unescape(re.sub(r'<[^>]+>', '', summary.group(1))) if summary else ''),
                            'place': '; '.join(places), 'area': 'Portland, Oregon', 'raw': {'page': href, 'title': title, 'places': places}})
    seen, uniq = set(), []
    for r in out:
        if r['id'] not in seen:
            seen.add(r['id'])
            uniq.append(r)
    return uniq


# ---- Fixture specs (read from the generator) ------------------------------------
def specs():
    js = r"""
    const g = require('./scripts/generate-fixture.cjs');
    const r = require('./scripts/fixtures/riverside.cjs'), h = require('./scripts/fixtures/hillcrest.cjs');
    const up = s => (s.upcoming || []).map(u => [u.g, u.start.slice(0, 10)]);
    const ser = s => (s.series || []).map(x => ({g: x.g, title: x.title, start: x.start, hours: x.hours, from: x.from, to: x.to, skip: x.skip || []}));
    console.log(JSON.stringify({
      'maple-street': {clock: '2027-03-01', past: g.PAST, userPast: g.USER_PAST, upcoming: [], series: []},
      riverside: {clock: r.clock.slice(0, 10), past: r.past, userPast: r.userPast, upcoming: up(r), series: ser(r)},
      hillcrest: {clock: h.clock.slice(0, 10), past: h.past, userPast: h.userPast, upcoming: up(h), series: ser(h)}}));
    """
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=APP))


# ---- Rules: which kinds of record each past event may be based on -------------------
# [regex on kind and name, regex on place or None, window in days, flags]
# Flags: "any day" lets a weekend event take a weekday record and back;
# "no end" takes the date and start only, for race permits whose window
# covers set-up and clearing (the event keeps its own length); "date only"
# takes the day alone, where the record's hours describe a different kind of
# session (a club race night for a training night, a short city ride for a
# long club ride) and the event keeps its own hours.
# An event with no rule stays synthetic. Some were left without one on
# purpose: the Maple St track night stays the only Tuesday event (the club's
# race nights are Wednesdays, and the fixture needs its weekday spread), and
# the Riverside annual meeting and Maple St bulb planting are fixed by Mail
# messages written around their days.
MAPLE_AREA = r'^Brooklyn( community board (6|7|6/7)\b|, large city park)'


def _sha(text):
    return hashlib.sha256(re.sub(r'\s+', ' ', text or '').strip().encode()).hexdigest()


# Two organisers are matched by the SHA-256 of their name or street segment,
# so the repository does not name a school or a residential block: the school
# by the first two words of its event names, the block association by the
# street segment it closes.
SCHOOL = '59af478c6e574501c861b4627b811aac38b5489ee1cea2ee3b1fe6af84c79bf9'
BLOCK = 'bb650355265f99d29bc7dc48ef6c3b909709a168c03039aebe960f8d99bed378'


def school(r):
    return _sha(' '.join((r['name'] or '').split()[:2])) == SCHOOL


def block(r):
    return _sha(r['place']) == BLOCK
RULES = {
    'maple-street': {
        'g-parents|2025-05-18': [((school, r'Picnic'), None, 21, 'any day')],
        'g-parents|2025-09-04': [(r'Back to School', MAPLE_AREA, 14)],
        'g-parents|2025-10-24': [((school, r'Fall Festival'), None, 14, 'any day')],
        'g-parents|2026-06-11': [((school, r'Picnic'), None, 14)],
        'g-garden|2025-03-22': [(r'Park Pitch In: Lefferts', None, 21)],
        'g-garden|2025-05-04': [(r'Park Pitch In: Lefferts', None, 21)],
        'g-garden|2025-09-27': [(r'Fall Fix Up|Park Pitch In: (Lefferts|Street Tree)', None, 14)],
        'g-garden|2026-03-29': [(r'Park Pitch In: Lefferts', None, 21)],
        'g-garden|2026-09-26': [(r'Park Pitch In: (Lefferts|Street Tree)', None, 14)],
        'g-garden|2026-11-08': [(r'Park Pitch In: (Lefferts|Street Tree)', None, 21)],
        'g-block|2025-04-12': [(r'Clean', MAPLE_AREA, 28)],
        'g-block|2025-06-21': [(r'^Block Party', block, 28)],
        'g-block|2025-10-19': [(r'Street Tree|Clean', MAPLE_AREA, 14)],
        'g-block|2026-04-18': [(r'Clean', MAPLE_AREA, 28)],
        'g-block|2026-06-27': [(r'^Block Party', block, 28)],
        'g-runclub|2025-03-02': [(r'\b(5K|10K|Run)\b', r'^Prospect Park', 14, 'no end')],
        'g-runclub|2025-09-11': [(r'Speed Series', r'^Prospect Park', 21, 'date only')],
        'g-runclub|2026-01-11': [(r'\b(5K|5k|Run)\b', r'^Prospect Park', 21, 'no end')],
        'g-runclub|2026-04-11': [(r'\b(5K|5k|10K|Run)\b', r'^Prospect Park', 21, 'no end')],
        'g-runclub|2026-08-16': [(r'\b(5K|5k|Run)\b', r'^Prospect Park', 28, 'no end')],
        'g-runclub|2026-11-15': [(r'\b(5K|5k|Run|Trot)\b', r'^Prospect Park', 21, 'no end')],
    },
    'riverside': {
        'g-coop|2025-02-15': [(r'Venue Rental - Social', None, 14)],
        'g-coop|2025-04-26': [(r'garden|plant|earth day|clean', None, 14)],
        'g-coop|2025-06-13': [(r'movie', None, 21)],
        'g-coop|2025-08-24': [(r'clean', None, 21)],
        'g-coop|2025-10-11': [(r'clean|garden|harvest|volunteer|leaf', None, 14)],
        'g-coop|2025-12-13': [(r'tree lighting|holiday|winter wonderland|lights', None, 14)],
        'g-coop|2026-02-22': [(r'Venue Rental - Social', None, 14)],
        'g-coop|2026-03-25': [(r'garden club|garden cub|seed', None, 21)],
        'g-otters|2025-03-08': [(r'soccer|futbol', None, 21)],
        'g-otters|2025-04-19': [(r'soccer|futbol', None, 14)],
        'g-otters|2025-05-17': [(r'soccer|futbol|picnic', None, 14)],
        'g-otters|2025-08-30': [(r'soccer|futbol', None, 21)],
        'g-otters|2025-10-04': [(r'pumpkin|harvest', None, 21)],
        'g-otters|2025-11-07': [(r'award|banquet|soccer', None, 21)],
        'g-otters|2026-02-07': [(r'soccer|futsal|futbol', None, 21)],
        'g-otters|2026-03-14': [(r'soccer|futbol', None, 21)],
    },
    'hillcrest': {
        'g-choir|2025-12-13': [(r'Community Choir Concert', None, 7, 'any day')],
        'g-dogpark|2025-02-22': [(r'^Volunteer event .*(stewardship|restoration|volunteer|work)', None, 14)],
        'g-dogpark|2025-04-19': [(r'^Volunteer event .*(stewardship|restoration|volunteer|work)', None, 14)],
        'g-dogpark|2026-04-18': [(r'^Volunteer event .*(stewardship|restoration|volunteer|work)', None, 14)],
        'g-cycling|2025-03-23': [(r'Ride', None, 28, 'date only')],
        'g-cycling|2025-06-01': [(r'Ride', None, 28, 'date only')],
        'g-cycling|2025-08-14': [(r'Bike Bus|Ride', None, 21)],
        'g-cycling|2025-10-05': [(r'Ride', None, 35)],
        'g-cycling|2026-03-22': [(r'Ride', None, 28, 'date only')],
        'g-cycling|2026-06-13': [(r'Ride', None, 28, 'date only')],
        'g-cycling|2026-09-19': [(r'Ride', None, 28, 'date only')],
    },
}
SOURCE_OF = {'maple-street': 'nyc', 'riverside': 'chicago', 'hillcrest': 'portland'}
EXCLUDE = re.compile(r'committee|council|board meeting|public meeting|load-in|menorah|BRIC|filming|photo|Administrative Reservation', re.I)
WEEKEND = ('Sat', 'Sun')


def constraints(spec):
    """Earliest allowed date per slot and the days each group already uses."""
    lo, taken = {}, {}
    for g, day in [(p[0], p[1]) for p in spec['past']] + [tuple(u) for u in spec['upcoming']]:
        taken.setdefault(g, set()).add(day)
    for s in spec['series']:
        t = D(s['from'][:10])
        while t.isoformat() <= s['to'][:10]:
            if t.isoformat() not in s['skip']:
                taken.setdefault(s['g'], set()).add(t.isoformat())
            t += datetime.timedelta(days=7)
    # An event that moves earlier takes its "RSVPs open by" day and the user's
    # own answer with it (scripts/real-listings.cjs), so they set no floor;
    # the moved answer must still fall after the groups started (2025-01-20).
    for p in spec['past']:
        lo[p[0] + '|' + p[1]] = '2025-01-25'
    for g, day, _, _, answered in spec['userPast']:
        lead = (D(answered[:10]) - D('2025-01-20')).days
        lo[g + '|' + day] = max('2025-01-25', shift(day, -lead))
    return lo, taken


def matches(cond, r, text):
    """A condition is a regex on `text`, a function of the record, or a tuple of both kinds, all of which must hold."""
    if isinstance(cond, tuple):
        return all(matches(c, r, text) for c in cond)
    if callable(cond):
        return cond(r)
    return re.search(cond, text or '', re.I) is not None


def pick(slot, rules, pool, lo, taken, clock, used):
    g, day, start = slot[0], slot[1], slot[2]
    for rule in rules:
        kind_re, place_re, win = rule[:3]
        flags = set(rule[3:])
        any_day = 'any day' in flags
        cands = []
        for r in pool:
            if r['id'] in used or EXCLUDE.search(r['kind'] + ' ' + r['name']):
                continue
            if not matches(kind_re, r, r['kind'] + ' ' + r['name']):
                continue
            if place_re and not matches(place_re, r, r['place'] if callable(place_re) or not place_re.startswith('^Brooklyn') else r['area']):
                continue
            delta = (D(r['date']) - D(day)).days
            if abs(delta) > win or r['date'] < lo or r['date'] >= clock or r['date'] < '2025-01-25':
                continue
            if r['date'] != day and r['date'] in taken.get(g, set()):
                continue
            if (wd(r['date']) in WEEKEND) != (wd(day) in WEEKEND) and not any_day:
                continue
            if r.get('end_date') and r['end_date'] != r['date']:
                continue
            if r['start']:
                if not r['end'] or not ('06:00' <= r['start'] <= '21:00') or not (60 <= minutes(r['end']) - minutes(r['start']) <= 10 * 60):
                    continue
            cands.append(((0 if wd(r['date']) == wd(day) else 1), abs(delta), abs(minutes(r['start']) - minutes(start)) if r['start'] else 0, r['id'], r))
        if cands:
            return sorted(cands, key=lambda c: c[:4])[0][4], flags
    return None, set()


# Each group's model: a real organiser or programme in the fixture's city.
GROUPS = {
    'maple-street': {
        'g-parents': ('nyc-permitted-events', 'A Park Slope public elementary school\'s family events: grade picnics in the big park in May and June and a fall festival on a closed street in October (one school\'s permits).', 'Spring picnics, fall festival; weekdays 10:00 to 14:00 and a Saturday afternoon'),
        'g-garden': ('nyc-permitted-events', 'The park conservancy\'s volunteer garden and street-tree work days ("pitch in" days): a Sunday or Saturday about once a month, spring and fall, three hours from late morning.', 'Monthly in spring and fall, weekend late mornings, 2 to 3 hours'),
        'g-block': ('nyc-permitted-events', 'A Park Slope block association that closes its block for a spring and a fall party every year (one street segment\'s permits), plus the area\'s clean-up and tree-care days.', 'Two parties a year, Saturdays 11:00 to 20:00 or 21:00'),
        'g-runclub': ('nyc-permitted-events', 'Community 5K races and group runs permitted in the big park, the run club\'s home course.', 'Weekend mornings and weekday evenings'),
    },
    'riverside': {
        'g-coop': ('chicago-park-district-permits', 'Neighbourhood social and volunteer events that book a park\'s rooms and grounds: room rentals for potlucks and meetings, movie nights, garden club sessions, holiday lights.', 'About monthly, spread over the year'),
        'g-otters': ('chicago-park-district-permits', 'Youth soccer bookings of park fields in spring and fall seasons, with a fall pumpkin outing.', 'Spring and fall seasons, Saturdays'),
        'g-bookcircle': ('chicago-public-library-events', 'A branch library\'s monthly adult book discussion: second Thursday of the month, 18:30 to 19:30.', 'Monthly, second Thursday evening, one hour'),
    },
    'hillcrest': {
        'g-choir': ('portland-parks-class-listing', 'The city community music centre\'s community chorus class: Tuesdays 18:30 to 20:30 in winter, spring and fall terms, each term ending with a Tuesday evening concert.', 'Weekly on Tuesdays in term, no summer term'),
        'g-dogpark': ('portland-parks-events', 'Park volunteer work days ("stewardship" and "restoration" events): Saturday or weekday mornings, two to three hours.', 'A few times a year, mornings'),
        'g-cycling': ('portland-transportation-events', 'The city\'s community bike rides ("New to Portland" rides, seasonal rides, bike buses), evenings and weekend mornings, spring to fall.', 'Spring to fall, about monthly'),
        'g-library': (None, None, None),
    },
}
SYNTHETIC_GROUP_NOTE = {
    'g-library': 'No Portland library programme listing for 2025 and 2026 could be read (the county library lists upcoming events only), so the group and its programme are made up.',
}

# Venue strings of each fixture and the real place type behind them. Names
# and exact places are invented; only the kind of place and the area are kept.
VENUES = {
    'maple-street': {
        'Maple St School gym': ('nyc-permitted-events', 'public elementary school (gym)', 'Brooklyn community board 6', school),
        'Maple St School yard': ('nyc-permitted-events', 'public elementary school (yard)', 'Brooklyn community board 6', school),
        'Maple St School lobby': ('nyc-permitted-events', 'public elementary school (lobby)', 'Brooklyn community board 6', school),
        'Maple St School field': ('nyc-permitted-events', 'picnic lawn in a large city park used for school events', 'Brooklyn, large city park (community board 55)', (school, r'Picnic')),
        'Maple St School track': ('nyc-permitted-events', 'school running track', 'Brooklyn community board 6', None),
        'Maple St School library': (None, None, None, None),
        'Linden Park east field': ('nyc-permitted-events', 'picnic lawn in a large city park', 'Brooklyn, large city park (community board 55)', r'Picnic'),
        'Linden Park boathouse': ('nyc-permitted-events', 'park boathouse and lawn, race start area', 'Brooklyn, large city park (community board 55)', r'5K|Run'),
        'Linden Park north hill': ('nyc-permitted-events', 'hill in a large city park', 'Brooklyn, large city park (community board 55)', r'5K|Run'),
        'River path at Elm Ave': (None, None, None, None),
        'Elm Ave garden': ('nyc-permitted-events', 'park garden (volunteer work days)', 'Brooklyn, large city park (community board 55)', r'Park Pitch In'),
        'Elm Ave garden gate': ('nyc-permitted-events', 'park garden (volunteer work days)', 'Brooklyn, large city park (community board 55)', r'Park Pitch In'),
        'Elm Ave garden shed': ('nyc-permitted-events', 'park garden (volunteer work days)', 'Brooklyn, large city park (community board 55)', r'Park Pitch In'),
        'Elm Ave garden lawn': ('nyc-permitted-events', 'park garden lawn', 'Brooklyn, large city park (community board 55)', r'Park Pitch In'),
        'Elm Ave lot': ('nyc-permitted-events', 'neighbourhood street, clean-up meeting point', 'Brooklyn community board 6', r'Clean|Block Party'),
        '100 block of Maple St': ('nyc-permitted-events', 'residential street closed for a block party', 'Brooklyn community board 6', r'^Block Party'),
        '200 block of Maple St': ('nyc-permitted-events', 'residential street closed for a block party', 'Brooklyn community board 6', r'^Block Party'),
        'Maple St': ('nyc-permitted-events', 'residential street', 'Brooklyn community board 6', r'^Block Party'),
        'Maple St median': ('nyc-permitted-events', 'street tree beds and median', 'Brooklyn community board 6', r'Street Tree'),
        'Maple St branch library': (None, None, None, None),
        'Maple St branch library community room': (None, None, None, None),
        "Joan's porch, 14 Maple St": (None, None, None, None),
    },
    'riverside': {
        'Community room': ('chicago-park-district-permits', 'community room (park fieldhouse room rented for social events)', 'Chicago Park District park', r'Venue Rental - Social'),
        'Riverside courtyard': (None, None, None, None),
        'Courtyard tables': (None, None, None, None),
        "Pippa's flat, Building C 4F": (None, None, None, None),
        'Building B bike room': (None, None, None, None),
        'Riverside Park field 3': ('chicago-park-district-permits', 'park soccer field', 'Chicago Park District park', r'soccer'),
        'Riverside Park pavilion 2': ('chicago-park-district-permits', 'park picnic grove', 'Chicago Park District park', r'picnic'),
        'Riverside rec center': ('chicago-park-district-permits', 'park fieldhouse', 'Chicago Park District park', r'Venue Rental - Social'),
        'Riverside rec center gym': ('chicago-park-district-permits', 'park fieldhouse gym', 'Chicago Park District park', r'soccer|futsal'),
        'Riverside rec center room 2': ('chicago-park-district-permits', 'park fieldhouse meeting room', 'Chicago Park District park', r'Venue Rental - Social'),
        'Hollins Farm': ('chicago-park-district-permits', 'park grounds used for a pumpkin patch', 'Chicago Park District park', r'pumpkin'),
    },
    'hillcrest': {
        'Hillcrest Community Church hall': ('portland-parks-class-listing', 'community music centre hall (city recreation building)', 'Portland, Oregon (southeast)', None),
        'Hillcrest Community Church, side chapel': ('portland-parks-class-listing', 'community music centre side room', 'Portland, Oregon (southeast)', None),
        'Hillcrest Park bandstand': (None, None, None, None),
        'Hillcrest dog park': (None, None, None, None),
        'Hillcrest dog park, north gate': ('portland-parks-events', 'city park entrance (volunteer work day meeting point)', 'Portland, Oregon', r'Volunteer event'),
        'Hillcrest bike shop': ('portland-transportation-events', 'ride meeting point', 'Portland, Oregon', r'Ride'),
        'Lakeshore trailhead': ('portland-transportation-events', 'ride meeting point', 'Portland, Oregon', r'Ride'),
        'Ridge Road turnout': ('portland-transportation-events', 'roadside ride meeting point', 'Portland, Oregon', r'Ride|Bike'),
        'Hillcrest Library community room': ('portland-transportation-events', 'library branch meeting room (city workshops are held in such rooms)', 'Portland, Oregon', r'Library'),
        "Hillcrest Library children's room": (None, None, None, None),
        "Jonah and Miriam's living room": (None, None, None, None),
    },
}

# Weekly and monthly series based on a real programme.
CHOIR_TERMS = [('2025-01-07', '2025-03-11'), ('2025-03-18', '2025-06-03'), ('2025-09-02', '2025-12-16'),
               ('2026-01-06', '2026-03-10'), ('2026-03-17', '2026-06-02'), ('2026-09-08', '2026-12-15')]


def second_thursday(month):
    t = D(month + '-01')
    t += datetime.timedelta(days=(3 - t.weekday()) % 7 + 7)
    return t.isoformat()


def main():
    spec = specs()
    pools = {'nyc': load_nyc(), 'chicago': load_chicago_permits(), 'portland': load_portland()}
    out = {'schema': 'stoopside.real-listings.v1',
           'note': 'Anonymised extract of real public event listings (see provenance.json). Built by extract-listings.py from raw files kept outside the repository. Each entry keeps only the date, local start and end, the kind of event, the kind of place and the area; names of people, organisers, businesses and exact places are not kept. "record" is the first 16 hex digits of the SHA-256 of the raw row.',
           'fixtures': {}}
    selection = {}
    for fx, rules in RULES.items():
        sp = spec[fx]
        lo, taken = constraints(sp)
        pool, used, events = pools[SOURCE_OF[fx]], set(), {}
        for slot in sorted(sp['past'], key=lambda p: (p[1], p[0])):
            key = slot[0] + '|' + slot[1]
            if key not in rules:
                continue
            r, flags = pick(slot, rules[key], pool, lo.get(key, '2025-01-25'), taken, sp['clock'], used)
            if not r:
                continue
            start = None if 'date only' in flags else r['start']
            end = None if ('no end' in flags or 'date only' in flags) else r['end']
            used.add(r['id'])
            taken.setdefault(slot[0], set()).add(r['date'])
            fields = ['date'] + (['start'] if start else []) + (['end'] if end else [])
            events[key] = {'source_id': r['src'], 'record': r['id'], 'date': r['date'], 'start': start, 'end': end,
                           'kind': re.sub(r'\s+', ' ', r['kind']).strip(), 'area': r['area'], 'real_fields': fields}
            selection[fx + ' ' + key] = {'title': slot[4], 'record': r['id'], **r['raw'], 'date': r['date'], 'start': r['start'], 'end': r['end']}
        series = {}
        if fx == 'hillcrest':
            series['g-choir|Tuesday rehearsal'] = {'source_id': 'portland-parks-class-listing', 'start': '18:30', 'end': '20:30',
                                                   'terms': [{'from': a, 'to': b} for a, b in CHOIR_TERMS],
                                                   'real_fields': ['weekday', 'start', 'end', 'term pattern'],
                                                   'note': 'Tuesdays 18:30 to 20:30 in term, from the community chorus class listing; the terms run from early January, mid March and early September to the Tuesday concerts the parks bureau listed (2025-03-11, 2025-12-16, 2026-03-10, 2026-06-02); the spring 2025 and fall 2026 term ends follow the same pattern. Weeks outside a term (June to August) are not in the programme.'}
        if fx == 'riverside':
            months = sorted({p[1][:7] for p in sp['past'] if p[0] == 'g-bookcircle'})
            series['g-bookcircle|monthly'] = {'source_id': 'chicago-public-library-events', 'start': '18:30', 'end': '19:30', 'weekday': 'Thu', 'rule': 'second Thursday of the month',
                                              'dates': {m: second_thursday(m) for m in months}, 'real_fields': ['weekday', 'start', 'end', 'monthly cadence'],
                                              'note': 'A branch library\'s adult book discussion meets on the second Thursday of every month, 18:30 to 19:30 (Chicago Public Library listing, which covers 2026-12 on); each book night is put on that day of its month.'}
        groups = {}
        for g, (src, model, cadence) in GROUPS[fx].items():
            n = sum(1 for k in events if k.startswith(g + '|')) + (1 if any(k.startswith(g + '|') for k in series) else 0)
            groups[g] = {'source_id': src, 'model': model, 'cadence': cadence, 'events_based_on_records': sum(1 for k in events if k.startswith(g + '|'))} if src else \
                {'source_id': None, 'note': SYNTHETIC_GROUP_NOTE.get(g, '')}
        venues = {}
        for v, (src, vtype, area, rx) in VENUES[fx].items():
            if src and rx:
                # The kind of place must be one the source actually lists.
                seen = sum(1 for r in pool if r['src'] == src and (matches(rx, r, r['kind'] + ' ' + r['name']) if callable(rx) or isinstance(rx, tuple) else any(re.search(rx, x or '', re.I) for x in (r['kind'], r['name'], r['place']))))
                if not seen:
                    raise SystemExit(f'{fx}: no {src} record for venue {v!r}')
            venues[v] = {'source_id': src, 'type': vtype, 'area': area} if src else {'source_id': None}
        out['fixtures'][fx] = {'events': events, 'series': series, 'groups': groups, 'venues': venues}
    path = os.path.join(HERE, 'listings.json')
    with open(path, 'w') as f:
        f.write(json.dumps(out, indent=2, ensure_ascii=False) + '\n')
    with open(os.path.join(BASE, 'selection.json'), 'w') as f:
        f.write(json.dumps(selection, indent=2, ensure_ascii=False) + '\n')
    # Provenance: every raw file with its size, time and SHA-256.
    import glob
    prov = {'schema': 'stoopside.real-data-provenance.v1',
            'note': 'Sources of scripts/fixtures/real/listings.json. Raw files stay outside the repository; their SHA-256 values are listed so a copy can be checked. selection.json (local, next to the raw files) names the raw record behind each choice; it is kept out of the repository so the extract carries no organiser or place name. No account was created, no API key or app token was requested and nothing was signed in to.',
            'selection_sha256': sha_file(os.path.join(BASE, 'selection.json')),
            'listings_sha256': sha_file(path),
            'user_agent': USER_AGENT,
            'robots': ['data.cityofnewyork.us and data.cityofchicago.org: robots.txt sets Crawl-delay 1 and disallows only /browse; the keyless /resource CSV endpoints were used, pages 1.5 seconds apart.',
                       'www.portland.gov: robots.txt sets Crawl-delay 2 and disallows /search and admin paths; the event listing pages were fetched 3 seconds apart.',
                       'anc.apm.activecommunities.com: robots.txt is empty; one public search request.',
                       'meetup.com was not used.'],
            'sources': [], 'fetched_not_used': FETCHED_NOT_USED}
    for s in SOURCES:
        files = []
        for pattern in s['files']:
            for p in sorted(glob.glob(os.path.join(RAW, pattern.split(' ')[0]))):
                st = os.stat(p)
                files.append({'file': os.path.relpath(p, RAW), 'bytes': st.st_size, 'sha256': sha_file(p),
                              'collected_at': datetime.datetime.fromtimestamp(st.st_mtime, datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')})
        prov['sources'].append({k: v for k, v in s.items() if k != 'files'} | {'kind': 'collected', 'raw_files': files})
    with open(os.path.join(HERE, 'provenance.json'), 'w') as f:
        f.write(json.dumps(prov, indent=2, ensure_ascii=False) + '\n')
    # Report
    for fx, v in out['fixtures'].items():
        print('==', fx, len(v['events']), 'events based on records')
        for k in sorted(spec[fx]['past'], key=lambda p: (p[1], p[0])):
            key = k[0] + '|' + k[1]
            e = v['events'].get(key)
            s = selection.get(fx + ' ' + key, {})
            print('  %-24s %s %s %-28s -> %s' % (key, wd(k[1]), k[2], k[4][:28],
                  ('%s %s %s-%s %s | %s' % (e['date'], wd(e['date']), e['start'], e['end'], e['kind'][:20], (s.get('event_name') or s.get('description') or s.get('title') or '')[:40])) if e else '-'))


if __name__ == '__main__':
    main()
