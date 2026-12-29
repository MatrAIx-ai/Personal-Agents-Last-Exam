"""Fields accepted at review, and provider-published reservation options."""

def record(fields, required=None):
    return dict(type='object', properties=fields, additionalProperties=False,
                required=list(fields) if required is None else required)


def text(length, minimum=0):
    return dict(type='string', minLength=minimum, maxLength=length)


name = text(200, 1)
flag = dict(type='boolean')
rate = dict(type='integer', minimum=0, maximum=10000)
cents = dict(type='integer', minimum=0, maximum=9000000000000)
terms_url = text(2000, 1)
conditions = dict(
    min_party=dict(type='integer', minimum=1), max_party=dict(type='integer', minimum=1),
    dates=text(500), date=dict(type='string', pattern=r'^\d{4}-\d{2}-\d{2}$'),
    cancel_hours=dict(type='integer', minimum=0, maximum=8760),
    cancel_fee_per_guest_cents=cents,
)
experience = record(dict(
    name=name, description=text(5000), source_url=terms_url,
    price_cents=cents, min_price_cents=cents, max_price_cents=cents,
    party_price_cents=cents, full_refund_through=conditions['date'],
    prepaid=flag, nonrefundable=flag, **conditions,
), ['name', 'prepaid'])
offer = record(dict(
    name=name, description=text(5000), source_url=terms_url, discount_bps=rate, **conditions,
), ['name'])
review = dict(occasion=text(100), special_request=text(500))
contact = dict(
    first_name=text(80, 1), last_name=text(80, 1),
    contact_email=dict(type='string', maxLength=200, pattern=r'^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    phone=text(40, 1), company=name, room_name=name,
)


def extend(definitions):
    terms = definitions['terms']
    if 'asset_id' in terms['required']:
        terms['required'].remove('asset_id')
    terms['properties'].update(
        asset_id=dict(anyOf=[name, dict(type='null')]),
        discount_bps=rate,
    )
    definitions['slot']['properties'].update(
        experience=experience, offer=offer,
        party_sizes=dict(type='array', items=dict(type='integer', minimum=1), minItems=1, maxItems=100),
    )
    definitions['snapshot']['properties'].update(experience=experience, offer=offer, **review)
    definitions['reservation']['properties']['completed_ref'] = name
    definitions['inquiry']['properties'].update(**contact)


def tools(entries):
    for entry in entries:
        if entry['name'] in ('tablewise.reservations.preview', 'tablewise.reservations.change_preview'):
            entry['inputSchema']['properties'].update(**review)
            entry['description'] += (
                ' Include optional occasion and special_request at review. '
                'An experience or offer on the chosen slot applies automatically. '
                'Review the prepayment and cancellation terms before confirming.'
            )
        if entry['name'] == 'tablewise.inquiries.create':
            entry['inputSchema']['properties'].update(**contact)
            entry['description'] += (
                ' To supply contact details include first_name, last_name, '
                'contact_email and phone together. Company and room_name are optional.'
            )


def events(entries):
    entries['dining.meal_completed'] = record(dict(reservation_id=name, source_ref=name))
