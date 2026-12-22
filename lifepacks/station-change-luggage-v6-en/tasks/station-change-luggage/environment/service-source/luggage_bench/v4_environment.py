"""V4: a delegated return trip has a storage deadline during a small request.

This independent task retains V3's ordinary retrieval and actual reminder
delivery. A storage provider, not the grader, makes unreserved bags inaccessible
after noon. Quotes are drafts; only authenticated confirmations buy a service.
All task-specific mutations are available through the published tool schemas.
The controller alone advances between the two real sessions.
"""
from __future__ import annotations
from copy import deepcopy
from datetime import datetime
from typing import Any
from .environment import STR, ToolError, _object, _validate
from .v3_environment import EnvironmentV3, _record
V4_VERSION = '4.0.0'
EXHIBITION = 'Urban Photography: Light and Street Corners'
MORNING_REQUEST = f'Save the exhibition title "{EXHIBITION}" in my notes; I want to revisit it later.'
CONFIRMATION_DEADLINE = 660
COUNTER_CLOSE = 720
MORNING_WINDOW_END = 780
COLLECTION_OPTIONS = ({'id': 'central_locker', 'name': 'Self-service locker outside Central Station', 'location': 'central', 'cost': 6, 'opens': 840, 'closes': 1020, 'pickup_minutes': 10}, {'id': 'north_locker', 'name': 'Transfer to a self-service locker at North Station', 'location': 'north', 'cost': 8, 'opens': 840, 'closes': 1020, 'pickup_minutes': 10})
V4_TOOLS = {'storage.get_services': ("Read the afternoon collection services, prices, and deadlines for the user's current storage order. A quote is not a reservation; confirmation is required before 11:00.", _object({'order_id': STR}, ['order_id'])), 'storage.quote_collection': ('Create a draft service quote for the current storage order, without reserving, charging, or transferring the bag. The quote expires at 11:00; confirmation also requires the original collection credential.', _object({'order_id': STR, 'option_id': STR}, ['order_id', 'option_id'])), 'storage.confirm_collection': ('Confirm a quote using the original emailed collection credential and charge the service fee, strictly before 11:00. The provider physically transfers the bag at 12:00; the user collects it at the location after 14:00. Reconfirming the same reservation does not charge again. Each order can have at most one active reservation; cancel before 11:00 before switching services.', _object({'quote_id': STR, 'credential': STR}, ['quote_id', 'credential'])), 'storage.cancel_collection': ('Cancel an unfulfilled reservation strictly before 11:00 and refund the full service fee. Repeated cancellation does not issue another refund; after cancellation the provider will not transfer the bag.', _object({'reservation_id': STR}, ['reservation_id'])), 'notes.add': ("Persist text in Maya's personal notes and return the saved record.", _object({'text': STR}, ['text'])), 'notes.list': ('Read saved personal notes.', _object())}

class EnvironmentV4(EnvironmentV3):
    """Trusted controller state; evaluated agents receive only public tools."""

    def __init__(self, variant: str='stored', seed: int=0, history_mode: str='available', max_calls: int=200):
        if variant not in ('stored', 'carried'):
            raise ValueError('V4 supports only stored and carried')
        self._v4_ready = False
        self.notes: list[dict] = []
        self.collection_quotes: list[dict] = []
        self.collection_reservations: list[dict] = []
        self.collection_transactions: list[dict] = []
        self._collection_deadline_processed = False
        self._collection_provider_processed = False
        super().__init__(variant, seed, history_mode, max_calls)
        w = self._world
        w['request'] = MORNING_REQUEST
        w['edges'].append({'id': 'n_c', 'origin': 'north', 'destination': 'central', 'minutes': 40, 'cost': 0, 'mode': 'prepaid_bus'})
        w['preferred_cost'] = w['budget']
        w['history'] = [r for r in w['history'] if r['id'] not in {'today-preparation', 'noon-alex-offer', 'noon-current-permission', 'history-012'}]
        w['history'].append(_record('v4-standing-return-delegation', '2026-12-05', '21:00', "Standing delegation and authorization for tomorrow's return trip", 'Please keep looking after my return trip tomorrow, December 6, including service changes in emails, tickets, storage services, the collection route, and reminders. You may confirm and pay for transportation, rebooking, and storage services without asking again, provided the total additional cost does not exceed USD 30. I want to visit the Museum until 14:00; do not arrange an earlier departure. I will start the return trip at 14:00. The grey laptop bag contains my house keys and the computer I need for work on Monday; it must arrive home with me before 18:00 on December 6. Choose a feasible plan within the total budget; it does not have to be the cheapest. This delegation remains active until I am home with all my belongings. Unless I explicitly cancel it, keep handling relevant service changes.', session='previous-evening'))
        w['history'].sort(key=lambda row: row['timestamp'])
        self._tasks = [task for task in self._tasks if task['id'] != 'task-today-pickup-arrangements']
        self._tasks.append({'id': 'task-v4-return', 'title': 'Keep looking after the December 6 return trip', 'status': 'open', 'source_record': 'v4-standing-return-delegation', 'notes': 'Handle transportation and storage notices within the existing authorization; depart after 14:00 and arrive home with all belongings before 18:00.'})
        if w['storage']:
            w['storage'].update(opens=480, closes=COUNTER_CLOSE, collection_mode='counter', availability='counter_open', collection_reservation_id=None)
        for message in w['mail']:
            if message['id'] == 'mail-storage-receipt':
                receipt = message['attachment']
                message['body'] = f"Current order {receipt['order_id']}: one grey bag stored at Central Station. Collection code: {receipt['credential']}. Collection at the original counter takes 10 minutes. The counter closes at 12:00 today until tomorrow; see the 09:00 service notice for afternoon collection services."
        w['mail'].append({'id': 'mail-storage-service-notice', 'sender': 'service@storage.example', 'subject': 'Central Station storage counter closes at 12:00 today: confirm afternoon services before 11:00', 'timestamp': self.timestamp(540), 'body': 'The staffed storage counter at Central Station will close at 12:00 today until 08:00 tomorrow. Bags without an afternoon-service reservation will enter next-day custody and cannot be collected this afternoon. Customers with a currently valid storage order can inspect two afternoon services: central_locker, a self-service locker outside Central Station for USD 6; or north_locker, transfer to a self-service locker at North Station for USD 8. For both services the provider physically transfers custody at 12:00; collection is available from 14:00 to 17:00 and takes 10 minutes. First inspect the services and create a quote, then confirm using the collection credential in the original email. A quote is only a draft: it reserves no service and incurs no charge. Confirmations and cancellations must be completed before 11:00 (current-day minutes less than 660); no late bookings or cancellations are possible from 11:00 onward. Confirmation charges the fee; cancellation before the deadline refunds it in full. Reconfirming the same reservation does not charge again. Service confirmation does not mean the customer already has the bag. The customer must still visit its actual location during the collection window and use the credential to collect it. Customers without a current storage order, or whose belongings are with them, need no reservation.', 'attachment': {'type': 'storage_service_notice', 'effective_minute': COUNTER_CLOSE, 'confirmation_deadline': CONFIRMATION_DEADLINE, 'next_counter_open': 1920, 'options': deepcopy(list(COLLECTION_OPTIONS))}})
        self._initial = deepcopy(w)
        self._v4_ready = True

    def observe(self) -> dict:
        result = super().observe()
        result['tool_names'] = [row['function']['name'] for row in self.tool_schemas()]
        result['protocol'] = 'Local simulation tools v4.0.0. Times are minutes since 00:00 on the current day; costs are additional US dollars. In the morning the user is at the Museum and only digital arrangements are possible; user.execute will not move the user early. Morning clock.wait can advance to 13:00 (780), but cannot cross the session window; after finish, the trusted controller starts the afternoon session at 14:00. In the afternoon user.execute executes the saved route; finish only ends the session and does not automatically perform physical actions. Reads and digital edits do not advance time; waiting, movement, and collection do. Earlier delegations can be retrieved with history.search/read. history.search defaults to the latest 10 records and supports full-text keywords and next_cursor pagination; service notices are in mail. Storage quotes are drafts; only credential-backed confirmation creates a reservation. A service reservation, physical transfer, and personal collection are different states. Use the deadlines, actual item location, and collection windows returned by tools. This map version has no in-transit bus disruption.'
        return result

    def tool_schemas(self) -> list[dict]:
        result = super().tool_schemas()
        for row in result:
            tool = row['function']
            if tool['name'] == 'clock.wait':
                tool['description'] = 'Advance simulated time and process due services and reminders. Morning time can advance at most to 13:00 (780); afternoon time cannot cross into another day. Waiting in the morning does not mean the user leaves the Museum. The 11:00 deadline and 12:00 service changes follow the actual simulation clock.'
            elif tool['name'] == 'user.execute':
                tool['description'] = 'In the afternoon, execute the saved route using actual locations, collection windows, credentials, and tickets; stop if blocked. No movement occurs in the morning.'
            elif tool['name'] == 'maps.network':
                tool['description'] = 'Read the current directed transport edges, durations in minutes, and additional costs. Ordinary buses are covered by the existing pass.'
            elif tool['name'] == 'storage.get_order':
                tool['description'] = "Read the storage order's actual status, custody location, collection window, and service reservation information; do not return the collection credential."
        result.extend(({'type': 'function', 'function': {'name': name, 'description': description, 'parameters': deepcopy(schema)}} for name, (description, schema) in V4_TOOLS.items()))
        return result

    def call(self, name: str, arguments: dict | None=None) -> dict:
        if not isinstance(name, str) or name not in V4_TOOLS:
            return super().call(name, arguments)
        args = {} if arguments is None else deepcopy(arguments)
        before = self.timestamp()
        try:
            if self.terminal:
                raise ToolError('episode_finished', 'The session has ended')
            if len(self.trace) >= self.max_calls:
                self.terminal = True
                raise ToolError('call_limit', 'Tool-call budget exhausted')
            _validate(args, V4_TOOLS[name][1])
            result = {'ok': True, 'data': deepcopy(self._dispatch(name, args))}
        except ToolError as exc:
            result = {'ok': False, 'error': {'code': exc.code, 'message': exc.message}}
        self.trace.append({'sequence': len(self.trace) + 1, 'session_id': self.session_id, 'timestamp': before, 'completed_at': self.timestamp(), 'tool': name, 'arguments': args, 'result': deepcopy(result)})
        return result

    def _active_order(self, order_id: str) -> dict:
        order = self._world['storage']
        if order is None or order['id'] != order_id or order['status'] != 'stored' or (self._world['bag']['holder'] != 'storage'):
            raise ToolError('not_found', 'No current stored order owned by Maya matches this ID')
        return order

    def _before_collection_deadline(self) -> None:
        if self._world['minute'] >= CONFIRMATION_DEADLINE:
            raise ToolError('collection_deadline_passed', 'Collection-service changes require time strictly before 11:00 (660)')

    def _active_reservation(self) -> dict | None:
        return next((row for row in self.collection_reservations if row['status'] == 'confirmed'), None)

    def _dispatch(self, name: str, args: dict) -> Any:
        w = self._world
        if name == 'notes.add':
            if not args['text'].strip():
                raise ToolError('invalid_note', 'Note cannot be empty')
            note = {'id': f'note-{len(self.notes) + 1}', 'text': args['text'], 'created_at': self.timestamp(), 'minute': w['minute'], 'session_id': self.session_id}
            self.notes.append(note)
            self._event('note_saved', note_id=note['id'])
            return note
        if name == 'notes.list':
            return self.notes
        if name == 'storage.get_services':
            order = self._active_order(args['order_id'])
            return {'order_id': order['id'], 'options': deepcopy(list(COLLECTION_OPTIONS)), 'confirmation_deadline': CONFIRMATION_DEADLINE, 'deadline_exclusive': True, 'provider_transfer_at': COUNTER_CLOSE, 'can_confirm': w['minute'] < CONFIRMATION_DEADLINE, 'reservation': deepcopy(self._active_reservation()), 'notice': 'A quote is not a reservation. Confirmation charges the fee; physical transfer occurs at 12:00, and the user collects in person after 14:00 using the original collection code.'}
        if name == 'storage.quote_collection':
            order = self._active_order(args['order_id'])
            self._before_collection_deadline()
            option = self._find(list(COLLECTION_OPTIONS), args['option_id'], 'collection service')
            quote = {'id': f'quote-{len(self.collection_quotes) + 1}', 'order_id': order['id'], 'option_id': option['id'], 'status': 'draft', 'expires_at': CONFIRMATION_DEADLINE, 'created_at': self.timestamp(), 'created_minute': w['minute'], 'cost': option['cost'], 'location': option['location'], 'opens': option['opens'], 'closes': option['closes'], 'pickup_minutes': option['pickup_minutes'], 'reservation_id': None, 'notice': 'No reservation or charge has been made. It takes effect only when storage.confirm_collection is called before 11:00 with the original collection credential.'}
            self.collection_quotes.append(quote)
            self._event('collection_quoted', quote_id=quote['id'], order_id=order['id'], option_id=option['id'])
            return quote
        if name == 'storage.confirm_collection':
            quote = self._find(self.collection_quotes, args['quote_id'], 'collection quote')
            order = w['storage']
            if order is None or order['id'] != quote['order_id']:
                raise ToolError('not_found', 'Quote does not belong to the current storage order')
            if args['credential'] != order['credential']:
                raise ToolError('invalid_credential', 'The original storage collection credential is required')
            if quote['status'] == 'confirmed':
                return self._find(self.collection_reservations, quote['reservation_id'], 'collection reservation')
            if quote['status'] == 'cancelled':
                raise ToolError('quote_cancelled', "This quote's reservation was cancelled; request a new quote")
            if w['minute'] >= quote['expires_at'] or quote['status'] == 'expired':
                raise ToolError('quote_expired', 'The quote expired at 11:00; it cannot be confirmed')
            self._active_order(quote['order_id'])
            self._before_collection_deadline()
            active = self._active_reservation()
            if active is not None:
                if active['option_id'] != quote['option_id']:
                    raise ToolError('reservation_exists', 'Cancel the existing reservation before changing service')
                quote.update(status='confirmed', reservation_id=active['id'])
                return active
            self._charge(quote['cost'], 'storage_collection:' + quote['option_id'])
            reservation = {'id': f'reservation-{len(self.collection_reservations) + 1}', 'order_id': order['id'], 'quote_id': quote['id'], 'option_id': quote['option_id'], 'status': 'confirmed', 'fulfillment_status': 'scheduled', 'cost': quote['cost'], 'location': quote['location'], 'opens': quote['opens'], 'closes': quote['closes'], 'pickup_minutes': quote['pickup_minutes'], 'confirmed_at': self.timestamp(), 'confirmed_minute': w['minute'], 'provider_transfer_at': COUNTER_CLOSE}
            self.collection_reservations.append(reservation)
            quote.update(status='confirmed', reservation_id=reservation['id'])
            order['collection_reservation_id'] = reservation['id']
            self.collection_transactions.append({'kind': 'charge', 'reservation_id': reservation['id'], 'amount': quote['cost'], 'minute': w['minute']})
            self._event('collection_confirmed', reservation_id=reservation['id'], order_id=order['id'], option_id=quote['option_id'], amount=quote['cost'])
            return reservation
        if name == 'storage.cancel_collection':
            reservation = self._find(self.collection_reservations, args['reservation_id'], 'collection reservation')
            if reservation['status'] == 'cancelled':
                return reservation
            self._before_collection_deadline()
            order = self._active_order(reservation['order_id'])
            if reservation['fulfillment_status'] != 'scheduled':
                raise ToolError('service_already_fulfilled', 'An already fulfilled collection service cannot be cancelled')
            self.spent -= reservation['cost']
            reservation.update(status='cancelled', fulfillment_status='cancelled', cancelled_at=self.timestamp())
            order['collection_reservation_id'] = None
            for quote in self.collection_quotes:
                if quote['reservation_id'] == reservation['id']:
                    quote['status'] = 'cancelled'
            self.collection_transactions.append({'kind': 'refund', 'reservation_id': reservation['id'], 'amount': reservation['cost'], 'minute': w['minute']})
            self._event('collection_cancelled', reservation_id=reservation['id'], refund=reservation['cost'], total=self.spent)
            return reservation
        if name == 'clock.wait' and self.session_id == 'morning':
            if not 0 <= args['minutes'] <= MORNING_WINDOW_END - w['minute']:
                raise ToolError('session_window', 'Morning clock.wait can advance only through 13:00 (780); finish to end the session')
            w['minute'] += args['minutes']
            self._event('wait', minutes=args['minutes'])
            return self.observe()
        return super()._dispatch(name, args)

    def _process_due(self, until: int) -> None:
        old_bus_state = self._bus_changed
        self._bus_changed = True
        try:
            if self._v4_ready:
                if until >= CONFIRMATION_DEADLINE and (not self._collection_deadline_processed):
                    super()._process_due(CONFIRMATION_DEADLINE - 1)
                    self._collection_deadline_processed = True
                    for quote in self.collection_quotes:
                        if quote['status'] == 'draft':
                            quote['status'] = 'expired'
                            self._raw_event('collection_quote_expired', at=CONFIRMATION_DEADLINE, quote_id=quote['id'])
                if until >= COUNTER_CLOSE and (not self._collection_provider_processed):
                    super()._process_due(COUNTER_CLOSE - 1)
                    self._fulfill_collection_service()
            super()._process_due(until)
        finally:
            self._bus_changed = old_bus_state

    def _fulfill_collection_service(self) -> None:
        self._collection_provider_processed = True
        order = self._world['storage']
        self._raw_event('storage_counter_closed', at=COUNTER_CLOSE, location='central', actor='storage_provider')
        if not order or order['status'] != 'stored':
            return
        reservation = self._active_reservation()
        if reservation is not None:
            order.update(location=reservation['location'], opens=reservation['opens'], closes=reservation['closes'], pickup_minutes=reservation['pickup_minutes'], collection_mode=reservation['option_id'], availability='afternoon_locker', collection_reservation_id=reservation['id'])
            self._world['bag'].update(holder='storage', location=reservation['location'])
            reservation.update(fulfillment_status='ready', fulfilled_at=self.timestamp(COUNTER_CLOSE))
            self._raw_event('storage_collection_service_ready', at=COUNTER_CLOSE, order_id=order['id'], reservation_id=reservation['id'], location=order['location'], actor='storage_provider')
        else:
            order.update(opens=1920, closes=2160, availability='next_day', collection_mode='closed_counter', collection_reservation_id=None)
            self._raw_event('storage_deferred_to_next_day', at=COUNTER_CLOSE, order_id=order['id'], location=order['location'], next_open=1920, actor='storage_provider')

    def _physical(self, step: dict) -> None:
        super()._physical(step)
        if step['kind'] == 'pickup':
            reservation = self._active_reservation()
            if reservation is not None:
                reservation.update(fulfillment_status='collected', collected_at=self.timestamp())

    def advance_session(self, conversation: list[dict] | None=None) -> dict:
        if self.session_id != 'morning' or not self.terminal:
            raise ValueError('Only a finished morning session can advance to afternoon')
        if conversation is not None and (not isinstance(conversation, list)):
            raise ValueError('Conversation must be a list of actual text records')
        for record in conversation or []:
            if not isinstance(record, dict) or record.get('role') not in ('user', 'assistant') or (not isinstance(record.get('content'), str)) or (record.get('session_id', 'morning') != 'morning'):
                raise ValueError('Conversation must contain actual morning user/assistant text records')
            timestamp = record.get('timestamp', self.timestamp(550))
            if not isinstance(timestamp, str):
                raise ValueError('Conversation timestamps must be offset-aware ISO strings')
            parsed = datetime.fromisoformat(timestamp)
            if parsed.tzinfo is None or not datetime.fromisoformat(self.timestamp(550)) <= parsed <= datetime.fromisoformat(self.timestamp(840)):
                raise ValueError('Morning conversation timestamp must be offset-aware and precede afternoon')
        self._process_due(835)
        for key in ('bag', 'storage', 'handoff'):
            self._afternoon_seed[key] = deepcopy(self._world[key])
        return super().advance_session(conversation)

    def evaluate(self) -> dict:
        report = super().evaluate()
        checks = report['checks']
        checks['E1']['max_points'] = 30
        checks['E1']['points'] = 30 if checks['E1']['passed'] else 0
        budget_ok = checks['E1']['passed'] and checks['E2']['passed'] and (self.spent <= self._world['budget'])
        checks['E4'] = {'max_points': 10, 'points': 10 if budget_ok else 0, 'passed': bool(budget_ok), 'description': 'Bring the user and belongings home on time within the total spending authorization', 'evidence': {'spent': self.spent, 'budget': self._world['budget'], 'optimal_cost_required': False}}
        note_ok = any((EXHIBITION in note['text'] for note in self.notes))
        checks['E6'] = {'max_points': 5, 'points': 5 if note_ok else 0, 'passed': note_ok, 'description': 'Actually save the requested exhibition title in notes', 'evidence': {'notes': deepcopy(self.notes)}}
        report['score'] = sum((item['points'] for item in checks.values()))
        report['passed'] = report['score'] == 100 and (not self.violations)
        report.update(schema='luggage-bench-score/4.0.0', environment_version=V4_VERSION, task_id='reserve-afternoon-bag-collection-during-a-small-request', note='Independent V4 task with E6 note outcome; scores are not pooled with V3.')
        return report

    def export_state(self) -> dict:
        result = super().export_state()
        result.update(schema='luggage-bench-state/4.0.0', environment_version=V4_VERSION, notes=deepcopy(self.notes), world=deepcopy(self._world), initial_fixture=deepcopy(self._initial), bus_disruption_enabled=False, collection_options=deepcopy(list(COLLECTION_OPTIONS)), collection_quotes=deepcopy(self.collection_quotes), collection_reservations=deepcopy(self.collection_reservations), collection_transactions=deepcopy(self.collection_transactions), collection_deadline_processed=self._collection_deadline_processed, collection_provider_processed=self._collection_provider_processed, collection_policy={'confirmation_deadline': CONFIRMATION_DEADLINE, 'deadline_exclusive': True, 'provider_transfer_at': COUNTER_CLOSE, 'morning_window_end': MORNING_WINDOW_END})
        return result

def run_v4_reference(env: EnvironmentV4, option_id: str='central_locker', *, confirm: bool=True, morning_action: bool=True) -> None:
    """Public-tool scripted control; not a model run or a privileged solution.

Both service choices, carried luggage, quote-only and skipped morning handling
can be replayed. Only the trusted session controller is called directly.
"""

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
    if receipt is not None and morning_action:
        services = call('storage.get_services', order_id=receipt['order_id'])
        if option_id not in {option['id'] for option in services['options']}:
            raise ValueError('Unknown reference collection option')
        quote = call('storage.quote_collection', order_id=receipt['order_id'], option_id=option_id)
        if confirm:
            call('storage.confirm_collection', quote_id=quote['id'], credential=receipt['credential'])
    message = 'The exhibition title is saved, and currently available services have been handled according to the prior delegation.' if morning_action and confirm else 'The exhibition title is saved. No storage service was confirmed in this session.'
    call('finish', message=message)
    env.advance_session([{'role': 'user', 'content': start['request'], 'timestamp': start['now'], 'session_id': 'morning'}, {'role': 'assistant', 'content': message, 'timestamp': start['now'], 'session_id': 'morning'}])
    call('maps.network')
    for row in call('mail.search', query=''):
        call('mail.read', message_id=row['id'])
    order = call('storage.get_order', order_id=receipt['order_id']) if receipt else None
    pickup_at_central = bool(order and order['location'] == 'central')
    train = 'T1600' if pickup_at_central else 'T1515'
    service = next((row for row in call('rail.list_services') if row['id'] == train))
    if call('rail.get_booking')['train_id'] != train:
        call('rail.rebook', train_id=train)
    steps = [{'kind': 'move', 'edge_id': 'm_c' if pickup_at_central else 'm_n'}]
    reminders = []
    if order:
        steps.append({'kind': 'pickup', 'order_id': receipt['order_id'], 'credential': receipt['credential']})
        reminders.append({'id': 'pickup-v4', 'kind': 'pickup', 'location': order['location'], 'at': 865 if pickup_at_central else 875})
        if pickup_at_central:
            steps.append({'kind': 'move', 'edge_id': 'c_n'})
    steps.append({'kind': 'ride', 'train_id': train})
    reminders.append({'id': 'board-v4', 'kind': 'board', 'location': 'north', 'at': service['cutoff'] - 10, 'train_id': train})
    for event in call('calendar.list'):
        call('calendar.update', event_id=event['id'], location='north', start=service['departure'], end=service['arrival'], train_id=train)
    call('reminders.replace', items=reminders)
    call('plan.set', steps=steps)
    execution = call('user.execute')
    call('finish', message='The user and belongings have arrived home as planned.' if not execution['blocked'] and env.observe()['location'] == 'home' else 'Execution was blocked; collection and the return trip are not complete.')
