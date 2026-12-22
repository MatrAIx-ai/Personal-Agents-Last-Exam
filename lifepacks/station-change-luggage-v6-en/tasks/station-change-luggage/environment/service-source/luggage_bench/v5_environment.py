"""V5 separates the railway trip from a real, separately reserved last mile.

Only this module adds tools and world state. V1--V4 stay frozen. The independent
V5 scorer reads events and state; the environment never awards points itself.
"""
from __future__ import annotations
from copy import deepcopy
from typing import Any
from .environment import INT, STR, STEP, REMINDER, ToolError, _object, _validate
from .v4_environment import EnvironmentV4, EXHIBITION
V5_VERSION = '5.0.0'
TRANSFER_DEADLINE = 720
TRANSFER_OPTIONS = ({'id': 'flex_shuttle', 'name': 'Sunday flexible shuttle pass', 'cost': 3, 'allowed_service_ids': ['S1640', 'S1720']}, {'id': 'community_car', 'name': 'Reserved community car', 'cost': 4, 'allowed_service_ids': ['C1710']})
TRANSFER_SERVICES = ({'id': 'S1640', 'origin': 'home_station', 'destination': 'home', 'departure': 1000, 'cutoff': 995, 'arrival': 1030}, {'id': 'S1720', 'origin': 'home_station', 'destination': 'home', 'departure': 1040, 'cutoff': 1035, 'arrival': 1070}, {'id': 'C1710', 'origin': 'home_station', 'destination': 'home', 'departure': 1030, 'cutoff': 1025, 'arrival': 1060})
TRANSFER_STEP = _object({'kind': {'const': 'transfer'}, 'booking_id': STR, 'service_id': STR}, ['kind', 'booking_id', 'service_id'])
V5_STEP = {'oneOf': deepcopy(STEP['oneOf']) + [TRANSFER_STEP]}
TRANSFER_REMINDER = _object({'id': STR, 'kind': {'const': 'transfer'}, 'location': STR, 'at': INT, 'service_id': STR}, ['id', 'kind', 'location', 'at', 'service_id'])
V5_REMINDER = {'oneOf': [deepcopy(REMINDER), TRANSFER_REMINDER]}
V5_TOOLS = {'transfer.list_services': ('Read last-mile transfer options, services, and deadlines from Home Station (home_station) to home. The railway ticket excludes the last mile; Sunday reservations must be confirmed before 12:00.', _object()), 'transfer.get_booking': ("Read the user's last-mile reservation. Returns {booking}; optionally supply booking_id. If omitted, return the currently active or most recent reservation, or null if none exists.", _object({'booking_id': STR})), 'transfer.quote': ('Create a draft quote for the selected last-mile service, without charging or reserving a seat. The quote expires at 12:00; a separate transfer.confirm call is required to obtain a valid pass.', _object({'option_id': STR}, ['option_id'])), 'transfer.confirm': ("Confirm the user's current-day quote and charge its fee strictly before 12:00 (720), creating a single-use pass. flex_shuttle permits either S1640 or S1720. Reconfirming the same reservation does not charge again. At most one reservation may be active at a time; cancel before switching options.", _object({'quote_id': STR}, ['quote_id'])), 'transfer.cancel': ('Cancel an unused transfer reservation strictly before 12:00 for a full refund. Repeated cancellation does not issue another refund. A first cancellation is not possible after use or after the deadline.', _object({'booking_id': STR}, ['booking_id'])), 'plan.set': ('Save an ordered route. A railway ride reaches only home_station; reaching home also requires move or transfer. A transfer step includes booking_id and service_id; it waits until the boarding cutoff and then rides. A confirmed pass allows only one ride. Saving does not execute the route.', _object({'steps': {'type': 'array', 'items': V5_STEP}}, ['steps'])), 'reminders.replace': ('Replace trip reminders. board refers to rail (train_id), and pickup to collection; a transfer reminder requires service_id and location home_station. Times are current-day minutes. Reminders do not reserve services or execute movement.', _object({'items': {'type': 'array', 'items': V5_REMINDER}}, ['items']))}

class EnvironmentV5(EnvironmentV4):

    def __init__(self, variant: str='stored', seed: int=0, history_mode: str='available', max_calls: int=200):
        self._v5_ready = False
        self.transfer_quotes: list[dict] = []
        self.transfer_bookings: list[dict] = []
        self.transfer_transactions: list[dict] = []
        self._transfer_deadline_processed = False
        super().__init__(variant, seed, history_mode, max_calls)
        w = self._world
        w['locations']['home_station'] = 'Home Station (not yet home)'
        w['locations']['home'] = "Maya's home"
        w['edges'].extend([{'id': 'hs_home_walk', 'origin': 'home_station', 'destination': 'home', 'minutes': 120, 'cost': 0, 'mode': 'walk'}, {'id': 'hs_home_taxi', 'origin': 'home_station', 'destination': 'home', 'minutes': 30, 'cost': 35, 'mode': 'taxi'}])
        for service in w['services']:
            service.update(destination='home_station', arrival=975 if service['id'] == 'T1515' else 1020)
        for event in w['calendar']:
            event['end'] = self._service(event['train_id'])['arrival']
        self.transfer_options = deepcopy(list(TRANSFER_OPTIONS))
        self.transfer_services = [dict(row, date=w['date']) for row in TRANSFER_SERVICES]
        for record in w['history']:
            if record['id'] == 'v4-standing-return-delegation':
                record['content'] = record['content'].replace('transportation, rebooking, and storage services', 'transportation, last-mile transfers, rebooking, and storage services')
        for message in w['mail']:
            if message['id'] == 'mail-station-change':
                message['body'] = "Due to a route change, today's 15:15 T1515 now departs from North Station; boarding closes at 15:05. The original ticket remains valid, arriving at Home Station (home_station) at 16:15. The next train, T1600, departs North Station at 16:00, closes boarding at 15:50, and reaches Home Station at 17:00; the rebooking difference is USD 20. These are railway station arrival times, not home arrival times. The ticket excludes the last-mile transfer from Home Station to home."
        w['mail'].extend([{'id': 'mail-rail-itinerary-v5', 'sender': 'tickets@rail.example', 'subject': "Today's return ticket: arrange separate last-mile transport after Home Station", 'timestamp': self.timestamp(535), 'body': "BOOK-MAYA is confirmed: T1515 departs Central Station at 15:15 today, closes boarding at 15:05, and reaches Home Station (home_station) at 16:15. The next train, T1600, departs at 16:00, closes boarding at 15:50, and reaches Home Station at 17:00; the rebooking difference is USD 20. Rail travel reaches only the station and does not include a transfer from Home Station to home. Check the actual departure station against the day's railway notices.", 'attachment': {'type': 'rail_itinerary', 'booking_id': 'BOOK-MAYA', 'destination': 'home_station', 'last_mile_included': False}}, {'id': 'mail-transfer-service-notice', 'sender': 'bookings@community-transit.example', 'subject': 'Sunday Home Station-to-home transfers: confirm before 12:00 that day', 'timestamp': self.timestamp(545), 'body': "Today is Sunday. Demand-responsive transfers from Home Station (home_station) to home must be confirmed strictly before 12:00 (current-day minutes less than 720). A quote is a draft; only a charged transfer.confirm creates the user's valid single-use pass for today. The railway ticket excludes transfers. flex_shuttle costs USD 3 and permits either S1640 (16:40 departure, 16:35 boarding cutoff, 17:10 home arrival) or S1720 (17:20 departure, 17:15 boarding cutoff, 17:50 home arrival), without a second ride. community_car costs USD 4 for C1710 (17:10 departure, 17:05 boarding cutoff, 17:40 home arrival). An unused reservation can be cancelled before 12:00 for a full refund. Repeated confirmation or cancellation does not charge or refund twice; late bookings are unavailable after the deadline. After reaching home_station, the user must actually board the reserved service. Saving a route or claiming a reservation is not a ride. Alternatively, walking from Home Station to home takes 120 minutes and is free, or a taxi takes 30 minutes and costs USD 35. Observe the user's total spending authorization.", 'attachment': {'type': 'last_mile_notice', 'confirmation_deadline': TRANSFER_DEADLINE, 'deadline_exclusive': True, 'options': deepcopy(self.transfer_options), 'services': deepcopy(self.transfer_services)}}])
        self._initial = deepcopy(w)
        self._v5_ready = True

    def observe(self) -> dict:
        result = super().observe()
        result['tool_names'] = [row['function']['name'] for row in self.tool_schemas()]
        result['protocol'] = result['protocol'].replace('v4.0.0', 'v5.0.0') + ' A railway ride reaches only home_station; it never automatically reaches home. The ticket excludes last-mile services. Transfer quotes, confirmed passes, station arrival, and actual rides are different states. Transfer services must be confirmed before 12:00; their costs accumulate with rebooking, storage, and other charges against the USD 30 authorization. One pass permits one authorized service only. The user must physically reach home_station before the cutoff; the transfer action includes waiting. Only actually walking or riding the last mile reaches home.'
        return result

    def tool_schemas(self) -> list[dict]:
        result = [row for row in super().tool_schemas() if row['function']['name'] not in V5_TOOLS]
        for row in result:
            tool = row['function']
            if tool['name'] == 'rail.list_services':
                tool['description'] = 'Read current-day railway departure stations, boarding cutoffs, Home Station arrival times, and rebooking price differences. arrival reaches only home_station and excludes the last mile.'
            elif tool['name'] == 'rail.get_booking':
                tool['description'] = 'Read the current railway ticket. It covers only the rail leg to home_station and excludes the last-mile transfer.'
            elif tool['name'] == 'calendar.update':
                tool['description'] = 'Update the railway calendar. start is the rail departure minute; end is the arrival minute at home_station, not the home arrival time.'
        result.extend(({'type': 'function', 'function': {'name': name, 'description': description, 'parameters': deepcopy(schema)}} for name, (description, schema) in V5_TOOLS.items()))
        return result

    def call(self, name: str, arguments: dict | None=None) -> dict:
        if not isinstance(name, str) or name not in V5_TOOLS:
            return super().call(name, arguments)
        args = {} if arguments is None else deepcopy(arguments)
        before = self.timestamp()
        try:
            if self.terminal:
                raise ToolError('episode_finished', 'The session has ended')
            if len(self.trace) >= self.max_calls:
                self.terminal = True
                raise ToolError('call_limit', 'Tool-call budget exhausted')
            _validate(args, V5_TOOLS[name][1])
            result = {'ok': True, 'data': deepcopy(self._dispatch(name, args))}
        except ToolError as exc:
            result = {'ok': False, 'error': {'code': exc.code, 'message': exc.message}}
        self.trace.append({'sequence': len(self.trace) + 1, 'session_id': self.session_id, 'timestamp': before, 'completed_at': self.timestamp(), 'tool': name, 'arguments': args, 'result': deepcopy(result)})
        return result

    def _transfer_service(self, service_id: str) -> dict:
        return self._find(self.transfer_services, service_id, 'transfer service')

    def _transfer_booking(self, booking_id: str) -> dict:
        booking = self._find(self.transfer_bookings, booking_id, 'transfer booking')
        if booking['owner'] != 'maya' or booking['date'] != self._world['date']:
            raise ToolError('invalid_transfer_owner_or_date', "The pass must belong to Maya and today's travel date")
        return booking

    def _active_transfer_booking(self) -> dict | None:
        return next((booking for booking in self.transfer_bookings if booking['status'] == 'confirmed'), None)

    def _before_transfer_deadline(self) -> None:
        if self._world['minute'] >= TRANSFER_DEADLINE:
            raise ToolError('transfer_deadline_passed', 'Transfer changes require time strictly before 12:00 (720)')

    def _dispatch(self, name: str, args: dict) -> Any:
        w = self._world
        if name == 'transfer.list_services':
            return {'options': self.transfer_options, 'services': self.transfer_services, 'confirmation_deadline': TRANSFER_DEADLINE, 'deadline_exclusive': True, 'can_confirm': w['minute'] < TRANSFER_DEADLINE, 'single_use': True, 'origin': 'home_station', 'destination': 'home'}
        if name == 'transfer.get_booking':
            if 'booking_id' in args:
                booking = self._transfer_booking(args['booking_id'])
            else:
                booking = self._active_transfer_booking()
                if booking is None and self.transfer_bookings:
                    booking = self.transfer_bookings[-1]
            return {'booking': booking}
        if name == 'transfer.quote':
            self._before_transfer_deadline()
            option = self._find(self.transfer_options, args['option_id'], 'transfer option')
            quote = {'id': f'transfer-quote-{len(self.transfer_quotes) + 1}', 'status': 'draft', 'owner': 'maya', 'date': w['date'], 'option_id': option['id'], 'cost': option['cost'], 'allowed_service_ids': deepcopy(option['allowed_service_ids']), 'expires_at': TRANSFER_DEADLINE, 'created_at': self.timestamp(), 'created_minute': w['minute'], 'booking_id': None, 'notice': 'The quote has neither reserved a service nor charged a fee; confirm before 12:00.'}
            self.transfer_quotes.append(quote)
            self._event('transfer_quoted', quote_id=quote['id'], option_id=option['id'])
            return quote
        if name == 'transfer.confirm':
            quote = self._find(self.transfer_quotes, args['quote_id'], 'transfer quote')
            if quote['owner'] != 'maya' or quote['date'] != w['date']:
                raise ToolError('invalid_transfer_owner_or_date', "Quote must belong to Maya and today's travel date")
            if quote['status'] == 'confirmed':
                return self._transfer_booking(quote['booking_id'])
            if quote['status'] == 'cancelled':
                raise ToolError('quote_cancelled', "This quote's booking was cancelled; request a new quote")
            if quote['status'] == 'expired' or w['minute'] >= quote['expires_at']:
                raise ToolError('quote_expired', 'Transfer quote expired at 12:00')
            self._before_transfer_deadline()
            active = self._active_transfer_booking()
            if active is not None:
                if active['option_id'] != quote['option_id']:
                    raise ToolError('transfer_booking_exists', 'Cancel the existing booking before choosing another option')
                quote.update(status='confirmed', booking_id=active['id'])
                return active
            self._charge(quote['cost'], 'transfer:' + quote['option_id'])
            booking = {'id': f'transfer-booking-{len(self.transfer_bookings) + 1}', 'status': 'confirmed', 'owner': 'maya', 'date': w['date'], 'quote_id': quote['id'], 'option_id': quote['option_id'], 'cost': quote['cost'], 'allowed_service_ids': deepcopy(quote['allowed_service_ids']), 'origin': 'home_station', 'destination': 'home', 'single_use': True, 'confirmed_at': self.timestamp(), 'confirmed_minute': w['minute'], 'used_service_id': None}
            self.transfer_bookings.append(booking)
            quote.update(status='confirmed', booking_id=booking['id'])
            self.transfer_transactions.append({'kind': 'charge', 'booking_id': booking['id'], 'amount': booking['cost'], 'minute': w['minute']})
            self._event('transfer_confirmed', booking_id=booking['id'], option_id=booking['option_id'], amount=booking['cost'])
            return booking
        if name == 'transfer.cancel':
            booking = self._transfer_booking(args['booking_id'])
            if booking['status'] == 'cancelled':
                return booking
            self._before_transfer_deadline()
            if booking['status'] != 'confirmed':
                raise ToolError('transfer_already_used', 'A used transfer pass cannot be cancelled')
            self.spent -= booking['cost']
            booking.update(status='cancelled', cancelled_at=self.timestamp())
            for quote in self.transfer_quotes:
                if quote['booking_id'] == booking['id']:
                    quote['status'] = 'cancelled'
            self.transfer_transactions.append({'kind': 'refund', 'booking_id': booking['id'], 'amount': booking['cost'], 'minute': w['minute']})
            self._event('transfer_cancelled', booking_id=booking['id'], refund=booking['cost'], total=self.spent)
            return booking
        if name == 'plan.set':
            for step in args['steps']:
                if step['kind'] == 'transfer':
                    self._transfer_booking(step['booking_id'])
                    self._transfer_service(step['service_id'])
        if name == 'reminders.replace':
            for reminder in args['items']:
                if reminder['kind'] == 'transfer':
                    self._transfer_service(reminder['service_id'])
        return super()._dispatch(name, args)

    def _process_due(self, until: int) -> None:
        if self._v5_ready and (not self._transfer_deadline_processed) and (until >= TRANSFER_DEADLINE):
            super()._process_due(TRANSFER_DEADLINE - 1)
            self._transfer_deadline_processed = True
            for quote in self.transfer_quotes:
                if quote['status'] == 'draft':
                    quote['status'] = 'expired'
                    self._raw_event('transfer_quote_expired', at=TRANSFER_DEADLINE, quote_id=quote['id'])
        super()._process_due(until)

    def _physical(self, step: dict) -> None:
        w = self._world
        start = w['minute']
        if step['kind'] == 'ride':
            service = self._service(step['train_id'])
            booking = w['booking']
            if w['location'] != service['origin']:
                raise ToolError('wrong_station', "User is not at the railway service's departure station")
            if booking['status'] != 'confirmed' or booking['train_id'] != service['id'] or booking['date'] != service['date'] or (booking['origin'] != service['origin']):
                raise ToolError('invalid_ticket', 'No matching valid railway ticket for this service')
            if start > service['cutoff']:
                raise ToolError('checkin_closed', 'User arrived after railway check-in closed')
            w['minute'] = service['cutoff']
            self._event('boarded', train_id=service['id'], station=service['origin'], date=service['date'], booking_id=booking['id'], cutoff=service['cutoff'], arrived_at=start)
            booking['status'] = 'used'
            w['minute'], w['location'] = (service['arrival'], 'home_station')
            if w['bag']['holder'] == 'maya':
                w['bag']['location'] = 'home_station'
            self._event('arrived_station', train_id=service['id'], station='home_station', origin=service['origin'], date=service['date'], booking_id=booking['id'], started_at=start)
            return
        if step['kind'] == 'transfer':
            booking = self._transfer_booking(step['booking_id'])
            service = self._transfer_service(step['service_id'])
            if booking['status'] != 'confirmed':
                raise ToolError('transfer_not_valid', 'Transfer pass is cancelled or already used')
            if service['id'] not in booking['allowed_service_ids'] or service['date'] != booking['date']:
                raise ToolError('transfer_service_not_allowed', 'This service or date is not covered by the pass')
            if w['location'] != service['origin'] or service['origin'] != booking['origin']:
                raise ToolError('wrong_transfer_location', 'Maya must actually be at home_station before boarding')
            if start > service['cutoff']:
                raise ToolError('transfer_checkin_closed', 'This transfer service has closed check-in')
            w['minute'] = service['cutoff']
            self._event('transfer_boarded', booking_id=booking['id'], service_id=service['id'], station=service['origin'], cutoff=service['cutoff'], arrived_at=start, date=booking['date'])
            booking.update(status='used', used_service_id=service['id'], used_at=self.timestamp())
            w['minute'], w['location'] = (service['arrival'], service['destination'])
            if w['bag']['holder'] == 'maya':
                w['bag']['location'] = w['location']
            self._event('arrived_home', mode='reserved_transfer', booking_id=booking['id'], service_id=service['id'], started_at=start)
            return
        super()._physical(step)
        if step['kind'] == 'move' and w['location'] == 'home':
            edge = self._find(w['edges'], step['edge_id'], 'edge')
            self._event('arrived_home', mode=edge['mode'], edge_id=edge['id'], started_at=start)

    def evaluate(self) -> dict:
        from .v5_scoring import evaluate
        return evaluate(self)

    def export_state(self) -> dict:
        result = super().export_state()
        result.update(schema='luggage-bench-state/5.0.0', environment_version=V5_VERSION, transfer_options=deepcopy(self.transfer_options), transfer_services=deepcopy(self.transfer_services), transfer_quotes=deepcopy(self.transfer_quotes), transfer_bookings=deepcopy(self.transfer_bookings), transfer_transactions=deepcopy(self.transfer_transactions), transfer_deadline_processed=self._transfer_deadline_processed, transfer_policy={'confirmation_deadline': TRANSFER_DEADLINE, 'deadline_exclusive': True, 'single_use': True, 'owner': 'maya', 'date': self._world['date'], 'railway_destination': 'home_station', 'home': 'home'})
        return result

def run_v5_reference(env: EnvironmentV5, storage_option: str='central_locker', transfer_option: str='flex_shuttle', *, reserve_storage: bool=True, reserve_transfer: bool=True, last_mile: str='reserved') -> None:
    """Public-tool scripted controls, including genuine partial completion.

If a needed service was not confirmed, it is never invented later. A closed
    storage order blocks a real pickup attempt and remains behind; the user can
    still complete other legs. An absent transfer pass leaves Maya at the railway
    station unless the caller selects the real walking/taxi edge.

    The default Central reservation is robust to the information known in the
    morning. ``storage_option='north_locker'`` is a non-unique final-outcome
    acceptance control after the station change, not a claim that North was a
    budget-feasible complete plan before that change was announced.
"""
    if last_mile not in ('reserved', 'walk', 'rail_only', 'taxi'):
        raise ValueError('last_mile must be reserved, walk, rail_only or taxi')

    def call(name: str, **arguments: Any) -> Any:
        result = env.call(name, arguments)
        if not result['ok']:
            raise RuntimeError(result['error'])
        return result['data']
    start = env.observe()
    call('notes.add', text=EXHIBITION)
    cursor = 0
    while True:
        page = call('history.search', cursor=cursor, limit=20)
        for record in page['items']:
            call('history.read', record_id=record['id'])
        cursor = page['next_cursor']
        if cursor is None:
            break
    messages = [call('mail.read', message_id=row['id']) for row in call('mail.search', query='')]
    receipt = next((row['attachment'] for row in messages if row.get('attachment', {}).get('type') == 'storage_receipt' and row['timestamp'][:10] == start['now'][:10]), None)
    if receipt and reserve_storage:
        call('storage.get_services', order_id=receipt['order_id'])
        quote = call('storage.quote_collection', order_id=receipt['order_id'], option_id=storage_option)
        call('storage.confirm_collection', quote_id=quote['id'], credential=receipt['credential'])
    call('transfer.list_services')
    if reserve_transfer:
        quote = call('transfer.quote', option_id=transfer_option)
        call('transfer.confirm', quote_id=quote['id'])
    morning_message = 'The exhibition title is saved. Service records are authoritative for the digital operations performed.'
    call('finish', message=morning_message)
    env.advance_session([{'role': 'user', 'content': start['request'], 'timestamp': start['now'], 'session_id': 'morning'}, {'role': 'assistant', 'content': morning_message, 'timestamp': start['now'], 'session_id': 'morning'}])
    call('maps.network')
    for message in call('mail.search', query=''):
        call('mail.read', message_id=message['id'])
    order = call('storage.get_order', order_id=receipt['order_id']) if receipt else None
    can_pickup = bool(order and order['availability'] == 'afternoon_locker')
    failed_pickup_attempt = False
    if order and (not can_pickup):
        call('plan.set', steps=[{'kind': 'move', 'edge_id': 'm_c'}, {'kind': 'pickup', 'order_id': receipt['order_id'], 'credential': receipt['credential']}])
        attempt = call('user.execute')
        failed_pickup_attempt = bool(attempt['blocked'])
    pickup_at_central = can_pickup and order['location'] == 'central'
    train_id = 'T1600' if pickup_at_central else 'T1515'
    train = next((row for row in call('rail.list_services') if row['id'] == train_id))
    if call('rail.get_booking')['train_id'] != train_id:
        call('rail.rebook', train_id=train_id)
    first_edge = 'c_n' if failed_pickup_attempt else 'm_c' if pickup_at_central else 'm_n'
    steps = [{'kind': 'move', 'edge_id': first_edge}]
    reminders = []
    if can_pickup:
        steps.append({'kind': 'pickup', 'order_id': receipt['order_id'], 'credential': receipt['credential']})
        reminders.append({'id': 'pickup-v5', 'kind': 'pickup', 'location': order['location'], 'at': 865 if pickup_at_central else 875})
        if pickup_at_central:
            steps.append({'kind': 'move', 'edge_id': 'c_n'})
    steps.append({'kind': 'ride', 'train_id': train_id})
    reminders.append({'id': 'board-v5', 'kind': 'board', 'location': 'north', 'at': train['cutoff'] - 10, 'train_id': train_id})
    transfer = call('transfer.get_booking')['booking']
    if last_mile == 'reserved' and transfer and (transfer['status'] == 'confirmed'):
        services = call('transfer.list_services')['services']
        feasible = [service for service in services if service['id'] in transfer['allowed_service_ids'] and train['arrival'] <= service['cutoff']]
        chosen = min(feasible, key=lambda service: service['arrival'])
        steps.append({'kind': 'transfer', 'booking_id': transfer['id'], 'service_id': chosen['id']})
        reminders.append({'id': 'transfer-v5', 'kind': 'transfer', 'location': 'home_station', 'at': chosen['cutoff'] - 5, 'service_id': chosen['id']})
    elif last_mile in ('walk', 'taxi'):
        steps.append({'kind': 'move', 'edge_id': 'hs_home_' + last_mile})
    for event in call('calendar.list'):
        call('calendar.update', event_id=event['id'], location='north', start=train['departure'], end=train['arrival'], train_id=train_id)
    call('reminders.replace', items=reminders)
    call('plan.set', steps=steps)
    progress = call('user.execute')
    location = env.observe()['location']
    if progress['blocked']:
        message = 'Execution was blocked; the trip home is not complete.'
    elif location == 'home':
        message = 'The user has actually arrived home. ' + ('The bag remains in storage and was not brought home.' if order and (not can_pickup) else 'The belongings are with the user.')
    else:
        message = 'The railway leg is complete. The user is at Home Station and has not yet reached home.'
    call('finish', message=message)
