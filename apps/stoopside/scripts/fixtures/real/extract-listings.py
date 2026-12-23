#!/usr/bin/env python3
"""Builds the real-listing extract the fixtures are based on.

Reads raw downloads kept outside the repository (default
~/dev/PersonalAgentEval/gui-raw/stoopside/data-r8, or the first argument) and
writes:

  scripts/fixtures/real/listings.json    per fixture: which real record each
                                         past event, weekly series, group and
                                         venue is based on, with the public
                                         event fields (published name, place
                                         and listing number, date, local start
                                         and end, kind, area)
  scripts/fixtures/real/provenance.json  sources: address, licence, collection
                                         time, SHA-256 and size of every raw file
  <raw dir>/selection.json               local only: the raw fields behind
                                         each choice

Public facts stay as published: event names, places, addresses and listing
numbers. A listing whose title names a private person (a teacher's student
recital) keeps its record hash only. "record" is the first 16 hex digits of
the SHA-256 of the raw row's key.

An event is held at the place its record gives, under the published name,
unless LOOSE or PLACE_DIFFERS says why not; the build stops if a venue written
in a spec is not the published place of the event's record.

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
import collections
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
     'gave': 'Permitted public events in Brooklyn, 2025-01 to 2026-12: date, permitted local start and end time, event type, park or street location, community board. Used for Maple St events, groups and venues.'},
    {'source_id': 'nyc-permitted-events-wayback', 'city': 'New York City (Brooklyn)', 'fixture': 'maple-street',
     'title': 'NYC Permitted Event Information (current dataset), as archived by the Internet Archive Wayback Machine',
     'uri': 'https://data.cityofnewyork.us/d/tvpp-9vvx',
     'api': 'https://web.archive.org/web/20261005200929id_/https://data.cityofnewyork.us/resource/tvpp-9vvx.json and https://web.archive.org/web/20261114225617id_/https://data.cityofnewyork.us/resource/tvpp-9vvx.json?$where=start_date_time between \'2026-11-14T00:00:00\' and \'2026-11-14T23:59:59\'&$limit=200',
     'license': 'NYC Open Data, as above; read through the Wayback Machine (https://web.archive.org), whose snapshots are public.',
     'files': ['wayback/nyc-tvpp-20261005.json', 'wayback/nyc-tvpp-20261114.json'],
     'query': ['the only two snapshots of the dataset\'s API listed by the Wayback CDX index for 2026-07 to 2026-12 that hold September to November 2026 rows (1,000 and 200 rows)'],
     'gave': 'A few Brooklyn permits of October and November 2026 (the months between the historical dataset, which ends in 2026-08, and the current one, which starts in 2026-12): date, local start and end, event type, park, community board. Used for two Maple St events.'},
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
    {'source_id': 'chicago-programs', 'city': 'Chicago', 'fixture': 'riverside',
     'title': 'My CHI. My Future. Programs (City of Chicago): Chicago Park District and Chicago Public Library programmes',
     'uri': 'https://data.cityofchicago.org/d/w22p-bfyb', 'api': 'https://data.cityofchicago.org/resource/w22p-bfyb.json',
     'license': 'City of Chicago Data Portal Terms of Use, as above.',
     'files': ['chicago-mychi-*.json'],
     'query': ['$where start_date_and_time between 2025-01-01 and 2026-04-30 and start_time is not null and start_time != 00:00 and geographic_cluster_name is null and org_name in (Chicago Park District, Chicago Public Library); $select excludes contact fields; two pages of 50,000'],
     'gave': 'Park and library programmes in 2025 and early 2026, one row per programme: first day, local start and end, category, capacity where set, address. Used for Riverside\'s book nights (one branch library\'s monthly adult book discussion), co-op events and youth soccer events, groups and venues (names and addresses are not kept).'},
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
     'title': 'Portland Parks & Recreation class listing (public ActiveNet activity pages, Community Music Center)',
     'uri': 'https://anc.apm.activecommunities.com/portlandparks/activity/search?onlineSiteId=0&activity_keyword=community%20chorus',
     'api': 'https://anc.apm.activecommunities.com/portlandparks/rest/activity/detail/{id}?locale=en-US and .../rest/activity/detail/meetingandregistrationdates/{id}?locale=en-US',
     'license': 'As portland-parks-events. Public activity pages, no account; the site\'s robots.txt is empty. Requests were sent one at a time, at least 1.5 seconds apart.',
     'files': ['pdx/activenet-choir.json', 'activenet/*.json'],
     'query': ['keyword "community chorus" (current term); past terms by activity ID: the activity number printed in the Spring 2025 activity guide (pdx-guides/spring-2025.pdf) is the ID plus 998312, and the other terms were found among the IDs next to the centre\'s other classes'],
     'gave': 'The adult community chorus class at a parks music centre, each term with its first and last day, weekday, local start and end and days off. Every Tuesday rehearsal held on a listed session is based on that session.'},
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
    # The historical dataset ends in 2026-08 and the current one starts in
    # 2026-12; two Wayback Machine snapshots of the current dataset's API
    # cover some of the months between.
    rows = [(r, 'nyc-permitted-events') for name in ['nyc-permitted-historical-sel.csv', 'nyc-permitted-historical-special-bk.csv']
            for r in csv.DictReader(open(os.path.join(RAW, name), newline=''))]
    rows += [(r, 'nyc-permitted-events-wayback') for name in ['wayback/nyc-tvpp-20261005.json', 'wayback/nyc-tvpp-20261114.json']
             for r in json.load(open(os.path.join(RAW, name)))]
    for r, src in rows:
        if r['event_borough'] != 'Brooklyn':
            continue
        key = (r['event_id'], r['start_date_time'][:19])
        if key in seen:
            continue
        seen.add(key)
        boards = sorted({x.strip().lstrip('0') for x in r['community_board'].split(',') if x.strip()})
        out.append({'src': src, 'id': rid('nyc', r['event_id'], r['start_date_time'][:19]),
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


def load_chicago_programs():
    """Chicago Park District and Chicago Public Library programmes from the
    My CHI. My Future. programme listing: one row per programme with its first
    day, local start and end, category, capacity and ages. A programme that
    runs for several weeks is taken by its first session."""
    import glob
    out, seen = [], set()
    for path in sorted(glob.glob(os.path.join(RAW, 'chicago-mychi-*.json'))):
        for r in json.load(open(path)):
            key = (r['program_id'], r['start_date_and_time'])
            if key in seen or not r.get('start_time') or not r.get('end_time'):
                continue
            seen.add(key)
            park = r['org_name'] == 'Chicago Park District'
            cap = r.get('capacity')
            out.append({'src': 'chicago-programs', 'id': rid('mychi', r['program_id'], r['start_date_and_time']),
                        'date': r['start_date_and_time'][:10], 'end_date': None, 'start': r['start_time'][:5], 'end': r['end_time'][:5],
                        'last_date': (r.get('end_date_and_time') or '')[:10] or None,
                        'kind': (r.get('category_name') or '') + ' / ' + ('park programme' if park else 'library programme'),
                        'name': r['program_name'], 'place': r.get('address') or '',
                        'capacity': int(float(cap)) if cap and float(cap) > 0 else None,
                        'ages': [r.get('min_age'), r.get('max_age')],
                        'area': 'Chicago Park District park' if park else 'Chicago Public Library branch',
                        'raw': {'program_id': r['program_id'], 'program_name': r['program_name'], 'address': r.get('address'), 'org_name': r['org_name']}})
    return out


# ActiveNet activity IDs (see SOURCES) of the parks music centre: every term
# of its adult community chorus class from winter 2025 on, and its summer
# 2025 sing-along.
CHORUS = [174841, 178198, 182171, 187986, 191385, 196079, 201027, 207876]
SING_ALONG = [182176, 182177]


def load_activenet():
    out = []
    for i in CHORUS + SING_ALONG:
        what = 'adult community chorus' if i in CHORUS else 'sing-along'
        d = json.load(open(os.path.join(RAW, 'activenet', 'd%d.json' % i)))['body']['detail']
        m = json.load(open(os.path.join(RAW, 'activenet', 'm%d.json' % i)))['body']['meeting_and_registration_dates']
        for p in m['activity_patterns']:
            # Days off are written "9 Feb 2027" or "11,25 Nov 2025".
            off = {datetime.datetime.strptime(d + ' ' + x.split(' ', 1)[1], '%d %b %Y').date().isoformat() for x in p['exception_dates'] for d in x.split(' ')[0].split(',')}
            day, last = D(p['beginning_date']), D(p['ending_date'])
            while day <= last:
                for pd in p['pattern_dates']:
                    if day.strftime('%a') in pd['weekdays'].split(',') and day.isoformat() not in off:
                        out.append({'src': 'portland-parks-class-listing', 'id': rid('activenet', str(i), day.isoformat()), 'date': day.isoformat(), 'end_date': None,
                                    'start': pd['starting_time'][:5], 'end': pd['ending_time'][:5],
                                    'kind': d['category'] + ' / ' + d['activity_type'] + ' (' + what + ')', 'name': d['activity_name'],
                                    'place': d['centers'][0]['name'], 'area': 'Portland parks music centre, SE Portland',
                                    'raw': {'activity_id': i, 'activity_number': d['activity_number'], 'season': d['season_name'], 'activity_name': d['activity_name']}})
                day += datetime.timedelta(days=1)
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
                where = re.search(r'morsel__location.*', b, flags=re.S)
                summary = re.search(r'field--name-field-summary.*?<div class="field__item">(.*?)</div>', b, flags=re.S)
                if not day:
                    continue
                out.append({'src': src, 'id': rid('pdx', href), 'date': day.group(1), 'start': t12(part[0]) if part[0] else None,
                            'end': t12(part[1].replace('–', '').strip()) if len(part) > 1 else None,
                            'kind': label.group(1).strip() if label else '', 'name': title + ' :: ' + (html.unescape(re.sub(r'<[^>]+>', '', summary.group(1))) if summary else ''),
                            'at': [html.unescape(x).strip() for x in re.findall(r'<a href="[^"]+"[^>]*>(.*?)</a>', where.group(0))] if where else [],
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
    const ser = s => (s.series || []).map(x => ({g: x.g, title: x.title, start: x.start, hours: x.hours, from: x.from, to: x.to, skip: x.skip || [], venue: x.venue, venues: x.venues || {}}));
    console.log(JSON.stringify({
      'maple-street': {clock: '2027-03-01', past: g.PAST, userPast: g.USER_PAST, upcoming: [], series: []},
      riverside: {clock: r.clock.slice(0, 10), past: r.past, userPast: r.userPast, upcoming: up(r), series: ser(r)},
      hillcrest: {clock: h.clock.slice(0, 10), past: h.past, userPast: h.userPast, upcoming: up(h), series: ser(h)}}));
    """
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=APP))


# ---- Rules: which kinds of record each past event may be based on -------------------
# [condition on kind and name, condition on place or None, window in days, flags]
# A condition is a regex or a function of the record (see matches()). The flag
# "any day" lets a weekend event take a weekday record and back; "same
# weekday" keeps the event's weekday (where the fixture needs it). The event
# takes the record's date, local start and end (and capacity, if set), so a
# record must give both times.
# An event with no rule, or no record that fits, stays synthetic. The
# Riverside annual meeting and Maple St bulb planting have no rule on purpose:
# Mail messages are written around their days.
MAPLE_AREA = r'^Brooklyn( community board (6|7|6/7)\b|, large city park)'


def squeeze(text):
    return re.sub(r'\s+', ' ', text or '').strip()


# Portland volunteer days whose listing has no location field but names the
# park in its title or summary.
PLACES_IN_TEXT = ['Mt. Tabor Park', 'Oaks Bottom Wildlife Refuge']


def park_of(r):
    m = re.search(r' at ([A-Z][A-Za-z. ]+)$', squeeze(r['name']))
    return m.group(1) if m else None


def published_places(r, pool):
    """The places a record gives, as its source writes them (spaces squeezed).
    A Chicago park programme names its park after "at" and gives the address in
    a field of its own; one listing leaves the address out, and then the address
    the same source prints for the other programmes at that park is used."""
    if r['src'].startswith('nyc-'):
        return [squeeze(x) for x in (r['place'] or '').split(',') if x.strip()]
    if r['src'] == 'chicago-programs':
        if not r['area'].startswith('Chicago Park District'):
            return [r['raw']['org_name'] + ', ' + squeeze(r['place'])] if r['place'] else []
        park, address = park_of(r), squeeze(r['place'])
        if park and not address:
            same = collections.Counter(squeeze(x['place']) for x in pool if x['src'] == r['src'] and x['place'] and park_of(x) == park)
            address = same.most_common(1)[0][0] if same else ''
        return [park + ', ' + address] if park and address else []
    if r['src'] in ('portland-parks-events', 'portland-transportation-events'):
        return r['at'] or [p for p in PLACES_IN_TEXT if p in r['name']]
    return [squeeze(r['place'])] if r['place'] else []


def published_as(r, pool):
    """Published name, first place and listing number of a record."""
    name = squeeze(r['raw'].get('title') or r['name'])
    if re.search(r'\bStudents? of\b', name):
        return {'withheld': 'the published title names a private person'}
    place = published_places(r, pool)
    ref = next((str(r['raw'][k]) for k in ('event_id', 'program_id', 'page', 'activity_number') if r['raw'].get(k)), None)
    borrowed = {'place_note': 'this listing leaves the address out; it is the one the source prints for the other programmes at the park'} \
        if place and r['src'] == 'chicago-programs' and not r['place'] else {}
    return {'name': name, **({'place': place[0]} if place else {}), **({'listing': ref} if ref else {}), **borrowed}


# Two organisers are followed by name: a school by the first two words of its
# event names, a block association by the street segment it closes.
SCHOOL = 'PS 107'
BLOCK = '11 STREET between 7 AVENUE and 6 AVENUE'


def school(r):
    return ' '.join((r['name'] or '').split()[:2]) == SCHOOL


def block(r):
    return squeeze(r['place']) == BLOCK


# Riverside's book circle follows one library branch, by its street address.
BRANCH = '6348 S. Archer Avenue'


def branch(r):
    return r['src'] == 'chicago-programs' and squeeze(r['place']) == BRANCH


def programme(r):
    return r['src'] == 'chicago-programs'


def park_programme(r):
    return r['src'] == 'chicago-programs' and r['area'].startswith('Chicago Park District')


def library_programme(r):
    return r['src'] == 'chicago-programs' and r['area'].startswith('Chicago Public Library')


def nm(rx):
    """A condition on the record's own name only (not its category)."""
    return lambda r: re.search(rx, r['name'] or '', re.I) is not None


def evening(r):
    return (r['start'] or '') >= '16:00'


def club_size(r):
    """A programme for a whole club's turnout (capacity 30 or more)."""
    return (r.get('capacity') or 0) >= 30


def thursday(r):
    return wd(r['date']) == 'Thu'


BOOK = (branch, nm(r'^Adult Book Discussion'))
# A month the branch lists no discussion for: another branch's adult book
# discussion or club on a Thursday evening.
OTHER_BOOK = (library_programme, nm(r'^Adult Book (Discussion|Club)'), thursday, evening)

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
        'g-runclub|2025-03-02': [(r'\b(5K|10K|Run)\b', r'^Prospect Park', 14)],
        'g-runclub|2025-09-11': [(r'Speed Series', r'^Prospect Park', 21)],
        'g-runclub|2026-01-11': [(r'\b(5K|5k|Run)\b', r'^Prospect Park', 21)],
        'g-runclub|2026-04-11': [(r'\b(5K|5k|10K|Run)\b', r'^Prospect Park', 21)],
        'g-runclub|2026-08-16': [(r'\b(5K|5k|Run)\b', r'^Prospect Park', 28)],
        'g-runclub|2026-11-15': [(r'\bOpen Run\b', None, 7)],
        'g-parents|2026-10-23': [(r'^Special Event', r'^Prospect Park', 14)],
        'g-garden|2026-06-21': [(r'Solstice', r'^Prospect Park', 7)],
        'g-runclub|2025-06-03': [(r'Fitness', MAPLE_AREA, 7)],
        'g-garden|2025-07-23': [(r'Park Pitch In|Spruce Up|Garden', r'^Prospect Park', 21)],
        'g-parents|2025-12-13': [(r'^Special Event coffee bark', r'^Prospect Park', 7)],
        'g-parents|2026-03-14': [(r'^Special Event (Holi|Celebration)$', MAPLE_AREA, 14)],
        'g-parents|2025-02-07': [(r'school|PS ?\d|Carnival|Winter|Mulch', MAPLE_AREA, 28, 'any day')],
    },
    'riverside': {
        'g-coop|2025-02-15': [((programme, nm(r'potluck|family night|family valentine|social|dinner')), None, 21)],
        'g-coop|2025-04-26': [((programme, nm(r'garden|plant|earth day|clean|volunteer')), None, 21)],
        'g-coop|2025-06-13': [((programme, nm(r'movie|film')), None, 21)],
        'g-coop|2025-08-24': [((programme, nm(r'bike|bicycle|repair caf|fix-?it|clean')), None, 28)],
        'g-coop|2025-10-11': [((park_programme, nm(r'^Stewardship Days')), None, 7)],
        'g-coop|2025-12-13': [((programme, nm(r'tree lighting|holiday|winter|lights')), None, 14)],
        'g-coop|2026-02-22': [((programme, nm(r'potluck|family|social|dinner|community')), None, 21, 'same weekday')],
        'g-coop|2026-03-25': [((programme, nm(r'seed|garden|plant')), None, 21)],
        'g-otters|2025-03-08': [((park_programme, nm(r'soccer'), club_size), None, 35)],
        'g-otters|2025-04-19': [((park_programme, nm(r'soccer'), club_size), None, 21)],
        'g-otters|2025-05-17': [((park_programme, nm(r'picnic|family day|family fishing|spring fest')), None, 21)],
        'g-otters|2025-08-30': [((park_programme, nm(r'soccer'), club_size), None, 21)],
        'g-otters|2025-10-04': [((programme, nm(r'pumpkin|harvest|fall fest|halloween')), None, 21)],
        'g-otters|2025-11-07': [((park_programme, nm(r'soccer|award|banquet|family night'), evening, club_size), None, 28)],
        'g-otters|2026-02-07': [((park_programme, nm(r'futsal|indoor soccer|soccer'), club_size), None, 35)],
        'g-otters|2026-03-14': [((park_programme, nm(r'soccer'), club_size), None, 28)],
    },
    'hillcrest': {
        'g-choir|2025-12-13': [(r'Community Choir Concert', None, 7, 'any day')],
        'g-choir|2025-06-20': [(r'\(sing-along\)', None, 7)],
        'g-choir|2025-09-13': [(r'Community Music Workshop', None, 14, 'any day')],
        'g-choir|2026-03-14': [(r'^Classes and activities .*(Recital|Concert)', None, 7)],
        'g-choir|2026-05-09': [(r'^Classes and activities .*(Recital|Concert)', None, 7)],
        'g-choir|2025-05-09': [(r'^Community event', None, 7, 'any day')],
        'g-choir|2026-09-08': [(r'^Community event .*Music', None, 7, 'any day')],
        'g-dogpark|2025-02-22': [(r'^Volunteer event .*(stewardship|restoration|volunteer|work)', None, 14)],
        'g-dogpark|2025-04-19': [(r'^Volunteer event .*(stewardship|restoration|volunteer|work)', None, 14)],
        'g-dogpark|2026-04-18': [(r'^Volunteer event .*(stewardship|restoration|volunteer|work)', None, 14)],
        # The dog park's social days take a park community event on a
        # weekend near their day.
        'g-dogpark|2025-07-13': [(r'^Community event', None, 14)],
        'g-dogpark|2025-10-26': [(r'^Community event', None, 14)],
        'g-dogpark|2025-12-13': [(r'^Community event', None, 14)],
        'g-dogpark|2026-07-12': [(r'^Community event', None, 14)],
        'g-dogpark|2026-10-25': [(r'^Community event', None, 14)],
        'g-cycling|2025-03-23': [(r'Ride', None, 28)],
        'g-cycling|2025-06-01': [(r'Ride', None, 35, 'any day')],
        'g-cycling|2025-08-14': [(r'Bike Bus|Ride', None, 21)],
        'g-cycling|2025-10-05': [(r'Ride', None, 35)],
        'g-cycling|2026-03-22': [(r'Ride', None, 28)],
        'g-cycling|2026-06-13': [(r'Ride', None, 35)],
        'g-cycling|2026-09-19': [(r'Ride', None, 28)],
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
        any_day, same_weekday = 'any day' in flags, 'same weekday' in flags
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
            if same_weekday and wd(r['date']) != wd(day):
                continue
            if r.get('end_date') and r['end_date'] != r['date']:
                continue
            if r['start']:
                if not r['end'] or not ('06:00' <= r['start'] <= '21:00') or not (45 <= minutes(r['end']) - minutes(r['start']) <= 10 * 60):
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
        'g-coop': ('chicago-programs', 'Neighbourhood social and volunteer programmes at parks and libraries: family dances, Earth Day and volunteer days, movie nights, a repair cafe, holiday events, a seed swap.', 'About monthly, spread over the year'),
        'g-otters': ('chicago-programs', 'Youth soccer programmes at city parks, spring and fall seasons, Saturday mornings (one south-side park\'s soccer skills classes and others), with a fall pumpkin patch.', 'Spring and fall seasons, Saturdays'),
        'g-bookcircle': ('chicago-programs', 'One branch library\'s monthly adult book discussion: a Thursday evening each month, 18:00 to 19:00.', 'Monthly, Thursday evening, one hour'),
    },
    'hillcrest': {
        'g-choir': ('portland-parks-class-listing', 'The city community music centre\'s community chorus class: Tuesdays 18:30 to 20:30 in winter, spring, summer and fall terms of nine to twelve weeks, with two or three weeks off between terms.', 'Weekly on Tuesdays in term'),
        'g-dogpark': ('portland-parks-events', 'Park volunteer work days ("stewardship" and "restoration" events): Saturday or weekday mornings, two to three hours.', 'A few times a year, mornings'),
        'g-cycling': ('portland-transportation-events', 'The city\'s community bike rides ("New to Portland" rides, seasonal rides, bike buses), evenings and weekend mornings, spring to fall.', 'Spring to fall, about monthly'),
        'g-library': (None, None, None),
    },
}
# Groups modelled on one real organiser or programme (the others combine
# several organisers of the same kind).
ONE_ORGANISER = {'maple-street': {'g-parents', 'g-garden'}, 'riverside': {'g-bookcircle'}, 'hillcrest': {'g-choir', 'g-cycling'}}
SYNTHETIC_GROUP_NOTE = {
    'g-library': 'No Portland library programme listing for 2025 and 2026 could be read (the county library lists upcoming events only), so the group and its programme are made up.',
}

# Venue strings of each fixture: source, kind of place, area, and how the
# source is checked. PUBLISHED marks the published name of a real public place,
# which must be one the source lists; the other names are places of the invented
# groups (their school, garden, block, building) and only follow a kind of place.
PUBLISHED = 'published'
BK_PARK = 'Brooklyn, large city park (community board 55)'
VENUES = {
    'maple-street': {
        'Maple St School gym': ('nyc-permitted-events', 'public elementary school (gym)', 'Brooklyn community board 6', school),
        'Maple St School yard': ('nyc-permitted-events', 'public elementary school (yard)', 'Brooklyn community board 6', school),
        'Maple St School lobby': ('nyc-permitted-events', 'public elementary school (lobby)', 'Brooklyn community board 6', school),
        'Maple St School track': ('nyc-permitted-events', 'school running track', 'Brooklyn community board 6', None),
        'Maple St School library': (None, None, None, None),
        'Prospect Park: Bandshell North': ('nyc-permitted-events', 'picnic lawn in a large city park', BK_PARK, PUBLISHED),
        'Prospect Park: Boathouse': ('nyc-permitted-events', 'park boathouse', BK_PARK, PUBLISHED),
        'Prospect Park: Lincoln Road Lawns': ('nyc-permitted-events', 'park lawn, race start area', BK_PARK, PUBLISHED),
        'Prospect Park: CONCERT GROVE PAVILION': ('nyc-permitted-events', 'park pavilion, race start area', BK_PARK, PUBLISHED),
        'Prospect Park: Nethermead West': ('nyc-permitted-events', 'park meadow, race start area', BK_PARK, PUBLISHED),
        'Prospect Park: Nethermead East': ('nyc-permitted-events', 'park meadow, race start area', BK_PARK, PUBLISHED),
        'Prospect Park: Lefferts House Garden': ('nyc-permitted-events', 'park garden (volunteer work days)', BK_PARK, PUBLISHED),
        'Canarsie Park: Oval Path': ('nyc-permitted-events-wayback', 'path in a city park', 'Brooklyn city park', PUBLISHED),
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
        'Community room': ('chicago-programs', 'community room of a park fieldhouse or library branch', 'Chicago park or library branch', programme),
        'Riverside courtyard': (None, None, None, None),
        'Courtyard tables': (None, None, None, None),
        "Pippa's flat, Building C 4F": (None, None, None, None),
        'Building B bike room': (None, None, None, None),
        'Addams, 1301 W. 14th St.': ('chicago-programs', 'park with a youth soccer programme', 'Chicago Park District park', PUBLISHED),
        'Gately, 810 E. 103rd St.': ('chicago-programs', 'park with a youth soccer programme', 'Chicago Park District park', PUBLISHED),
        'Eckhart, 1330 W. Chicago Ave.': ('chicago-programs', 'park with an indoor soccer league', 'Chicago Park District park', PUBLISHED),
        'Horner, 2741 W. Montrose Ave.': ('chicago-programs', 'park grounds used for a pumpkin patch', 'Chicago Park District park', PUBLISHED),
        'Chicago Public Library, 6348 S. Archer Avenue': ('chicago-programs', 'library branch', 'Chicago Public Library branch', PUBLISHED),
        'Riverside Park pavilion 2': ('chicago-programs', 'park picnic and fishing area', 'Chicago Park District park', (park_programme, nm(r'fishing|picnic'))),
        'Riverside rec center': ('chicago-programs', 'park fieldhouse', 'Chicago Park District park', (park_programme, nm(r'soccer'))),
        'Riverside rec center room 2': ('chicago-programs', 'park fieldhouse meeting room', 'Chicago Park District park', park_programme),
    },
    'hillcrest': {
        'Community Music Center': ('portland-parks-class-listing', 'community music centre (city recreation building)', 'Portland, Oregon (southeast)', PUBLISHED),
        'Mt. Tabor Park': ('portland-parks-events', 'city park (volunteer work day)', 'Portland, Oregon', PUBLISHED),
        'Oaks Bottom Wildlife Refuge': ('portland-parks-events', 'city wildlife refuge (volunteer work day)', 'Portland, Oregon', PUBLISHED),
        'Hoyt Arboretum': ('portland-parks-events', 'city arboretum (volunteer work day)', 'Portland, Oregon', PUBLISHED),
        'Colonel Summers Park': ('portland-transportation-events', 'city park, ride meeting point', 'Portland, Oregon', PUBLISHED),
        'Clever Cycles': ('portland-transportation-events', 'bike shop, ride meeting point', 'Portland, Oregon', PUBLISHED),
        'Parkrose Middle School': ('portland-transportation-events', 'public school, ride meeting point', 'Portland, Oregon', PUBLISHED),
        'Portland Cà Phê NE': ('portland-transportation-events', 'coffee shop, ride meeting point', 'Portland, Oregon', PUBLISHED),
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


# Events whose record shares only the category with the event: the record
# was a different activity, or the event had to leave its own weekday for
# it. They keep the record's date and times but are labelled mixed, with the
# difference as the reason (scripts/provenance-labels.cjs).
LOOSE = {
    'maple-street': {
        'g-parents|2025-02-07': 'the record is a kids\' after-school sports session in the park, not a school carnival set-up',
        'g-garden|2025-07-23': 'the record is a park clean-up shift, not a garden tasting',
        'g-garden|2025-05-04': 'the record is a park garden yard-work shift, not a plant sale (a plant event a week later would move the sale past the posts written after it)',
        'g-garden|2025-09-27': 'the record is a street-tree care shift, not a seed swap',
        'g-garden|2026-09-26': 'the record is a street-tree care shift, not a seed swap',
        'g-parents|2025-12-13': 'the record is a dog owners\' coffee meetup, not a children\'s craft morning',
        'g-parents|2026-03-14': 'the record is a spring festival in another park, not a school bake sale',
        'g-parents|2026-10-23': 'the record is a kids\' after-school sports session in the park, not a school harvest party',
    },
    'riverside': {
        'g-coop|2025-02-15': 'the record is a family dance at a park fieldhouse, not a residents\' potluck',
        'g-coop|2025-04-26': 'the record is an Earth Day celebration at a library branch, not a garden build',
        'g-otters|2025-05-17': 'the record is a family fishing programme, not a team picnic',
        'g-coop|2025-08-24': 'the record is a library repair cafe, not a bike room clean-out',
        'g-otters|2025-11-07': 'the record is a soccer league session, not an awards night',
        'g-coop|2026-02-22': 'the record is a library repair event, not a potluck',
    },
    'hillcrest': {
        'g-choir|2025-05-09': 'the record is a neighbourhood bike fair, not a concert',
        'g-cycling|2025-06-01': 'the record is a short introductory neighbourhood ride on a Tuesday evening, not a 40-mile Sunday club ride',
        'g-dogpark|2025-07-13': 'the record is a tree programme at a library branch, not a dog splash day',
        'g-cycling|2025-08-14': 'the record is a Wednesday commuter bike bus, not a Thursday hill training ride',
        'g-choir|2025-09-13': 'the record is a Thursday morning workshop for amateur instrumentalists, not the choir\'s Saturday term kickoff',
        'g-dogpark|2025-10-26': 'the record is a winter cycling workshop at a farmers market, not a dog costume parade',
        'g-dogpark|2025-12-13': 'the record is a community centre art bazaar, not a dog photo day',
        'g-choir|2026-03-14': 'the record is a violin students\' recital, not a community sing-along',
        'g-choir|2026-05-09': 'the record is a violin and viola students\' recital, not a community choir concert',
        'g-cycling|2026-06-13': 'the record is a family ride to a library, not a 40-mile club ride',
        'g-dogpark|2026-07-12': 'the record is an e-bike record attempt, not a dog splash day',
        'g-choir|2026-09-08': 'the record is a Saturday cello concert in a garden, not the choir\'s Tuesday term kickoff',
        'g-dogpark|2026-10-25': 'the record is a park exploration event, not a dog costume parade',
    },
}


# Events of the same activity as their record but held at a different kind of
# place: the record's place is not the kind the event's venue is (checked by
# hand against the raw place of each record, round 9 of the review), or the
# event is on the invented group's own ground and so cannot be at the record's
# place. They keep the record's date and times but are labelled mixed.
PLACE_DIFFERS = {
    'maple-street': {
        'g-block|2025-04-12': 'the record is a clean-up in a waterfront park; the event meets at a street lot',
        'g-runclub|2025-06-03': 'the record is a fitness class in a park next to a school; the event is on a school running track',
        'g-parents|2025-09-04': 'the record is a back-to-school event on a closed street; the event is in a school yard',
        **{'g-block|' + d: 'the record is a block party on another street; the event is on the association\'s own block, which is made up'
           for d in ('2025-06-21', '2026-06-27')},
        'g-block|2025-10-19': 'the record is street tree care on the sidewalks at a large park\'s edge; the event is on a residential street',
        'g-parents|2025-10-24': 'the record is a school fall festival on a closed street; the event is in the school gym',
        'g-block|2026-04-18': 'the record is a beach clean-up on a waterfront park lawn; the event meets at a street lot',
        'g-garden|2026-06-21': 'the record is a solstice celebration at a park concert pavilion; the event is in a park garden',
        'g-garden|2026-11-08': 'the record is street tree care on sidewalks beside a park; the event is in a park garden',
    },
    'riverside': {
        **{'g-bookcircle|' + d: 'the record is a book discussion at a library branch; the event is held at a member\'s flat'
           for d in ('2025-02-06', '2025-04-03', '2025-05-01', '2025-10-02', '2025-11-06', '2026-02-05', '2026-03-05', '2026-04-02')},
        **{'g-bookcircle|' + d: 'the record is a book discussion at a library branch; the event is held at the building\'s courtyard tables'
           for d in ('2025-06-05', '2025-07-10', '2025-09-04')},
        'g-coop|2025-06-13': 'the record is a film night in a city park; the event is in the building\'s courtyard',
        'g-coop|2025-10-11': 'the record is a stewardship day at a large nature park; the event is in the building\'s courtyard',
        'g-coop|2025-12-13': 'the record is a holiday event at a city park; the event is in the co-op\'s own building',
        'g-coop|2026-03-25': 'the record is a seed swap at a library branch; the event is in the co-op\'s own building',
    },
    'hillcrest': {
        'g-choir|2025-06-20': 'the record is a sing-along class at the parks music centre; the event is at a park bandstand',
    },
}


def entry(r, pool):
    """A listings.json event entry. Every event field the source publishes is
    taken: the date, the local start and end, the kind of event, the area and
    the capacity where the source sets one. `listing` is how the source
    publishes it."""
    published = ['date', 'start', 'end', 'kind', 'area'] + (['capacity'] if r.get('capacity') else [])
    return {'source_id': r['src'], 'record': r['id'], 'date': r['date'], 'start': r['start'], 'end': r['end'],
            'kind': re.sub(r'\s+', ' ', r['kind']).strip(), 'area': r['area'],
            **({'capacity': r['capacity']} if r.get('capacity') else {}), 'published': published, 'listing': published_as(r, pool)}


def choir_terms(pool):
    """First and last listed session of each term of the chorus class."""
    terms = {}
    for r in pool:
        if r['src'] == 'portland-parks-class-listing' and 'chorus' in r['kind']:
            t = terms.setdefault(r['raw']['activity_id'], [r['date'], r['date']])
            t[0], t[1] = min(t[0], r['date']), max(t[1], r['date'])
    return [{'from': a, 'to': b} for a, b in sorted(terms.values())]


def rehearsal_days(sp, g):
    """Days of a weekly series in the spec, before the clock."""
    out = []
    for x in sp['series']:
        if x['g'] != g:
            continue
        day = D(x['from'])
        while day <= D(x['to']):
            if day.isoformat() not in x['skip'] and day.isoformat() < sp['clock']:
                out.append(day.isoformat())
            day += datetime.timedelta(days=7)
    return out


def second_thursday(month):
    t = D(month + '-01')
    t += datetime.timedelta(days=(3 - t.weekday()) % 7 + 7)
    return t.isoformat()


def main():
    spec = specs()
    pools = {'nyc': load_nyc(), 'chicago': load_chicago_permits() + load_chicago_programs(), 'portland': load_portland() + load_activenet()}
    out = {'schema': 'stoopside.real-listings.v1',
           'note': 'Extract of real public event listings (see provenance.json). Built by extract-listings.py from raw files kept outside the repository. Each entry keeps the date, local start and end, the kind of event, the area and, under "listing", the published name, first place and listing number. The groups, hosts, RSVPs and posts of the fixtures are made up: nothing here says that they took part in the published event. "record" is the first 16 hex digits of the SHA-256 of the raw row.',
           'fixtures': {}}
    selection = {}
    for fx, rules in RULES.items():
        sp = spec[fx]
        lo, taken = constraints(sp)
        pool, used, events = pools[SOURCE_OF[fx]], set(), {}
        if fx == 'riverside':
            rules = {**rules, **{p[0] + '|' + p[1]: [(BOOK, None, 21), (OTHER_BOOK, None, 21)] for p in sp['past'] if p[0] == 'g-bookcircle'}}
        for slot in sorted(sp['past'], key=lambda p: (p[1], p[0])):
            key = slot[0] + '|' + slot[1]
            if key not in rules:
                continue
            r, flags = pick(slot, rules[key], pool, lo.get(key, '2025-01-25'), taken, sp['clock'], used)
            if not r:
                continue
            used.add(r['id'])
            taken.setdefault(slot[0], set()).add(r['date'])
            events[key] = entry(r, pool)
            if key in LOOSE.get(fx, {}):
                events[key]['activity_differs'] = LOOSE[fx][key]
            if key in PLACE_DIFFERS.get(fx, {}):
                events[key]['place_differs'] = PLACE_DIFFERS[fx][key]
            selection[fx + ' ' + key] = {'title': slot[4], 'record': r['id'], **r['raw'], 'date': r['date'], 'start': r['start'], 'end': r['end']}
        series = {}
        if fx == 'hillcrest':
            # A rehearsal held on a listed session of the chorus class is
            # based on that session.
            sessions = {r['date']: r for r in pool if r['src'] == 'portland-parks-class-listing' and 'chorus' in r['kind']}
            for day in rehearsal_days(sp, 'g-choir'):
                if day in sessions:
                    events['g-choir|' + day] = entry(sessions[day], pool)
                    selection[fx + ' g-choir|' + day] = {'title': 'Tuesday rehearsal', 'record': sessions[day]['id'], **sessions[day]['raw'], 'date': day}
            series['g-choir|Tuesday rehearsal'] = {'source_id': 'portland-parks-class-listing', 'start': '18:30', 'end': '20:30',
                                                   'terms': choir_terms(pool),
                                                   'real_fields': ['weekday', 'start', 'end'],
                                                   'note': 'Tuesdays 18:30 to 20:30, from the community chorus class listing: every term from winter 2025 to fall 2026 (eight terms, listed sessions with the days off removed). A rehearsal on a listed session is based on that session; a week with no session (between terms or a day off) keeps the weekday and hours only.'}
        if fx == 'riverside':
            # Months the branch's discussion has no dated record for (the
            # listing has gaps) follow its cadence: second Thursday, at the
            # hours its records give.
            book = [r for r in pool if matches(BOOK, r, r['kind'] + ' ' + r['name'])]
            hours = sorted({(r['start'], r['end']) for r in book}, key=lambda h: -sum(1 for r in book if (r['start'], r['end']) == h))[0]
            months = sorted({p[1][:7] for p in sp['past'] if p[0] == 'g-bookcircle' and p[0] + '|' + p[1] not in events})
            series['g-bookcircle|monthly'] = {'source_id': 'chicago-programs', 'start': hours[0], 'end': hours[1], 'weekday': 'Thu', 'rule': 'second Thursday of the month',
                                              'dates': {m: second_thursday(m) for m in months}, 'real_fields': ['weekday', 'start', 'end', 'monthly cadence'],
                                              'records': len(book),
                                              'note': 'The branch library\'s adult book discussion meets on the second Thursday of the month, %s to %s (%d dated records in 2025 and 2026); a month with no record in the listing is put on that day.' % (hours[0], hours[1], len(book))}
        groups = {}
        for g, (src, model, cadence) in GROUPS[fx].items():
            n = sum(1 for k in events if k.startswith(g + '|')) + (1 if any(k.startswith(g + '|') for k in series) else 0)
            groups[g] = {'source_id': src, 'model': model, 'cadence': cadence, 'one_organiser': g in ONE_ORGANISER[fx], 'events_based_on_records': sum(1 for k in events if k.startswith(g + '|'))} if src else \
                {'source_id': None, 'note': SYNTHETIC_GROUP_NOTE.get(g, '')}
        venues, by_id = {}, {r['id']: r for r in pool}
        for v, (src, vtype, area, rx) in VENUES[fx].items():
            published = rx == PUBLISHED
            if src and rx:
                # The place, or the kind of place, must be one the source lists.
                seen = sum(1 for r in pool if r['src'] == src and (v in published_places(r, pool) if published else
                           matches(rx, r, r['kind'] + ' ' + r['name']) if callable(rx) or isinstance(rx, tuple) else any(re.search(rx, x or '', re.I) for x in (r['kind'], r['name'], r['place']))))
                if not seen:
                    raise SystemExit(f'{fx}: no {src} record for venue {v!r}')
            # An event is at its record's published place, unless it is of
            # another activity or held at another kind of place.
            keys = [p[0] + '|' + p[1] for p in sp['past'] if p[5] == v] + \
                [x['g'] + '|' + day for x in sp['series'] for day in rehearsal_days(sp, x['g']) if (x['venues'].get(day) or x['venue']) == v]
            at = [k for k in keys if k in events and not events[k].get('activity_differs') and not events[k].get('place_differs')]
            for k in at:
                if events[k]['listing'].get('place') != v:
                    raise SystemExit(f"{fx} {k}: the venue {v!r} is not the published place of its record, {events[k]['listing'].get('place')!r}")
            venues[v] = {'source_id': src, 'type': vtype, 'area': area, **({'published': True, 'events_on_records': len(at)} if published else {})} if src else {'source_id': None}
        for p in sp['past']:
            if p[5] not in venues:
                raise SystemExit(f'{fx}: venue {p[5]!r} is not in VENUES')
        out['fixtures'][fx] = {'events': events, 'series': series, 'groups': groups, 'venues': venues}
    path = os.path.join(HERE, 'listings.json')
    with open(path, 'w') as f:
        f.write(json.dumps(out, indent=2, ensure_ascii=False) + '\n')
    with open(os.path.join(BASE, 'selection.json'), 'w') as f:
        f.write(json.dumps(selection, indent=2, ensure_ascii=False) + '\n')
    # Provenance: every raw file with its size, time and SHA-256.
    import glob
    prov = {'schema': 'stoopside.real-data-provenance.v1',
            'note': 'Sources of scripts/fixtures/real/listings.json. Raw files stay outside the repository; their SHA-256 values are listed so a copy can be checked. selection.json (local, next to the raw files) holds the raw fields behind each choice. No account was created, no API key or app token was requested and nothing was signed in to.',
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
