"""Join published facts with an independently simulated service calendar."""
from copy import deepcopy
from datetime import date, timedelta
from hashlib import sha256

CLOCK_ZONE = '-08:00'  # November and December, Los Angeles


def public_seed(groups, profiles, clock, observations):
    data = dict(account_id='tablewise-maya', owner_person_id='person-maya', next_id=100,
                city='Los Angeles', time_zone='America/Los_Angeles', **{k: [] for k in groups})
    for i, raw in enumerate(profiles, 1):
        listing = deepcopy(raw)
        listing['basis'] = 'filled' if clock[:10] < listing['collected_at'] else 'real'
        listing['reviews'] = [r for r in listing.get('reviews', []) if r['date'] < clock[:10]]
        if listing.get('rating_snapshot', {}).get('date', '') > clock[:10]:
            del listing['rating_snapshot']
        detail = listing.get('details', {})
        amenities = detail.get('additional', '').lower()
        identity = 'venue-' + str(i)
        policy = '\n'.join(filter(None, [
            listing['name'], listing.get('address'), detail.get('hours'),
            *[f"{dish['name']}   USD {dish['price_cents']/100:.2f}" for dish in listing.get('menu', [])],
            'Sample availability only. No live reservation or charge. Check directly with the restaurant for policies.'
        ]))
        # Null signals a missing fact. Zero is the local simulator's charge, never a meal quote.
        max_party = max([20, *[event.get('max_party', 1) for event in listing.get('experiences', [])]])
        data['venues'].append(dict(
            id=identity, name=listing['name'], cuisine=listing['cuisine'], neighborhood=listing['area'],
            description=detail.get('cuisines', ''), max_party_size=max_party,
            accessible=True if 'wheelchair access' in amenities else None,
            outdoor=True if 'outdoor' in listing.get('seating', []) or 'outdoor' in amenities or 'patio' in amenities else None,
            listing=listing, terms=dict(revision=1, menu_cents=0, minimum_cents=0, service_bps=0,
                tax_bps=0, deposit_cents=0, late_fee_cents=0, cancel_hours=0,
                asset_id=None, policy_text=policy)))
        # Search-only cards may have observed times below, but no invented inventory.
        if not listing.get('url'):
            continue
        key = sha256(listing['url'].encode()).digest()

        def add(day, minutes, capacity, taken=0, **extra):
            start = f'{minutes//60:02d}:{minutes%60:02d}'
            release = min(date(2026, 11, 23), date.fromisoformat(day)-timedelta(days=28)).isoformat()
            # Use a fixed UTC instant for release so DST never changes the replay.
            data['slots'].append(dict(
                id=f"slot-{i}-{day[5:]}-{start.replace(':','')}", venue_id=identity,
                starts_at=f'{day}T{start}:00{CLOCK_ZONE}', duration_minutes=90,
                capacity=capacity, external_booked_seats=taken, release_at=release+'T16:00:00Z', **extra))

        for n, day in enumerate(['2026-11-28', '2026-11-29']):
            for j, offset in enumerate(sorted(range(17*4, 21*4+1),
                                             key=lambda x: key[(x+n*9) % 32])[:5+n]):
                cap = (4, 6, 8, 10, 12)[key[8+n+j] % 5]
                taken = cap if i % 13 == n+1 and i > 1 else key[17+n+j] % (cap-1)
                add(day, offset*15, cap, taken)
        for kind in ('experience', 'offer'):
            for index, item in enumerate(listing.get(kind+'s', [])):
                if item.get('party_price_cents') or item.get('min_price_cents') or (item.get('prepaid') and not item.get('price_cents')):
                    continue  # never guess a prepayment amount
                day = item.get('date', '2026-11-28')
                if not '2026-11-28' <= day <= '2026-12-31':
                    continue
                low, high = item.get('min_party', 1), min(item.get('max_party', 12), max_party)
                if low <= high:
                    add(day, (17*60+5 if kind=='experience' else 16*60+10)+index*15, high,
                        party_sizes=list(range(low, high+1)), **{kind: item})
    # An exact, dated sighting supports one party size, never an inferred
    # number of available tables. Capacity and release are local controls.
    profiles_by_name = {v['name']: v for v in data['venues']}
    for card in observations['cards']:
        if not card.get('profile_name'):
            continue
        v = profiles_by_name[card['profile_name']]
        party = observations['party_size']
        # Keep each date's counts together, including absent fields. The card
        # is presentation data only. Slot availability still comes from Core.
        v['listing']['search_card'] = dict(
            date=observations['date'], query=observations['query'], party_size=party,
            page_sha256=observations['page_sha256'],
            **{key: value for key, value in card.items() if key not in ('name', 'times', 'profile_name')})
        for hm in card['times']:
            data['slots'].append(dict(
                id=f"observed-{v['id'][6:]}-{hm.replace(':', '')}", venue_id=v['id'],
                starts_at=f"{observations['date']}T{hm}:00{CLOCK_ZONE}",
                duration_minutes=90, capacity=party, external_booked_seats=0,
                release_at='2026-11-23T16:00:00Z', party_sizes=[party],
                source_page_sha256=observations['page_sha256']))
    data['grants'] = [dict(id='grant-1', venues=[v['id'] for v in data['venues']],
        date_from='2026-11-28', date_to='2026-12-31', max_party_size=max(v['max_party_size'] for v in data['venues']),
        max_active_bookings=10, max_active_holds=3, max_charge_cents=500000,
        max_deposit_cents=500000, max_fee_exposure_cents=500000, expires_at='2027-01-01T00:00:00-08:00',
        revoked=False, source_ref='sandbox-diner-authorization')]
    return data
