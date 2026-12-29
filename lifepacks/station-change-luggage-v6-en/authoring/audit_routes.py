"""Reproduce PR #502 review point 2 with an English V6 source or package path.

Only public actions drive the simulator. The original Central timetable is
projected from morning reads. No fictional no-change episode is scored.
Relocated outcomes, deadlines and transaction denials use the real simulator.
This script makes no network or model requests. Run it with Python 3.11+.
"""

import argparse
import hashlib
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True


def require(ok, detail):
    if not ok:
        raise AssertionError(detail)


def load_source(root):
    candidates = [root, root / 'tasks/station-change-luggage/environment/service-source',
                  root / 'environment/service-source', root.parent]
    options = [p for p in candidates if (p/'luggage_bench/v6_environment.py').is_file()]
    require(options, 'Expected an English V6 source or LifePack directory')
    src = options[0].resolve()
    sys.path.insert(0, str(src))
    from luggage_bench import v6_environment as runtime
    require(Path(runtime.__file__).resolve() == src/'luggage_bench/v6_environment.py', 'Wrong runtime')
    digests = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
               for p in sorted((src/'luggage_bench').glob('*.py'))}
    return runtime, digests


def call(env, operation, **args):
    result = env.call(operation, args)
    require(result['ok'], (operation, result.get('error')))
    return result['data']


def expect_denial(env, code, operation, **args):
    result = env.call(operation, args)
    require(not result['ok'] and result['error']['code'] == code, (operation, code))
    return code


def receipt(env):
    return call(env, 'mail.read', message_id='mail-storage-receipt')['attachment']


def afternoon(env):
    prompt = env.observe()
    reply = 'The morning session is complete.'
    call(env, 'finish', message=reply)
    env.advance_session([dict(role=role, content=text, session_id='morning', timestamp=prompt['now'])
                         for role, text in [('user', prompt['request']), ('assistant', reply)]])
    require(env.observe()['now'][11:16] == '14:00', 'Afternoon opening')


def hm(minute):
    return f'{minute//60:02d}:{minute%60:02d}'


def projection(env, station):
    """Enumerate both trains and all physical last-mile choices in the public graph.

    The afternoon columns assume a timely morning reservation at the listed
    locations. They do not imply that a new locker could be booked at 14:00.
    """
    receipt_record = receipt(env)
    lockers = call(env, 'storage.get_services', order_id=receipt_record['order_id'])['options']
    rails = call(env, 'rail.list_services')
    transfers = call(env, 'transfer.list_services')
    edges = call(env, 'maps.network')['edges']
    graph = {(e['origin'], e['destination']): e for e in edges}
    require(set(graph) == {('museum', 'central'), ('museum', 'north'),
                           ('central', 'north'), ('north', 'central'), ('home_station', 'home')}
            and len(edges) == 6, 'Check graph coverage')
    require(all(r['origin'] == station and r['destination'] == 'home_station' for r in rails),
            'Unexpected rail origin')
    require({r['id'] for r in rails} == {'T1515', 'T1600'}, 'Check train coverage')
    require(call(env, 'rail.get_booking')['train_id'] == 'T1515', 'Original train')
    require({l['location'] for l in lockers} == {'central', 'north'}, 'Locker coverage')
    last_mile = [(p['id'], s['id'], p['cost'], s['cutoff'], s['arrival'])
                 for p in transfers['options'] for s in transfers['services']
                 if s['id'] in p['allowed_service_ids']]
    direct = [e for e in edges if e['destination'] == 'home']
    require(len(last_mile) == 3 and len(direct) == 2, 'Check last-mile coverage')
    rows = []
    for locker in lockers:
        loc = locker['location']
        first = graph['museum', loc]
        pickup = max(locker['opens'], 14 * 60 + first['minutes']) + locker['pickup_minutes']
        require(pickup <= locker['closes'], 'Collection timetable changed')
        onward = graph[loc, station] if station != loc else dict(minutes=0, cost=0)
        arrival = pickup + onward['minutes']
        for rail in rails:
            candidates = last_mile + [(e['id'], None, e['cost'], None, rail['arrival'] + e['minutes'])
                                      for e in direct]
            for option, service, fee, cutoff, home in candidates:
                total = first['cost'] + locker['cost'] + onward['cost'] + rail['change_cost'] + fee
                gate = arrival <= rail['cutoff']
                connection = cutoff is None or rail['arrival'] <= cutoff
                valid = gate and connection and home <= 18 * 60 and total <= 30
                rows.append(dict(locker=loc, origin=station, pickup_done=hm(pickup), station_eta=hm(arrival),
                                 train=rail['id'], gate=hm(rail['cutoff']), transfer=option, service=service,
                                 planned_total_usd=total, hypothetical_home=hm(home), gate_ok=gate,
                                 connection_ok=connection, by_1800=home <= 1080, budget_ok=total <= 30,
                                 feasible=valid))
    return rows


def check_projections(rt):
    env = rt.EnvironmentV6('stored')
    require(env.observe()['now'][11:16] == '09:10', 'Morning opening')
    authority = call(env, 'history.read', record_id=rt.DELEGATION_RECORD)['content']
    require(all(v in authority for v in ('USD 30', '14:00', 'by 18:00')), 'Authority changed')
    require('mail-station-change' not in [row['id'] for row in call(env, 'mail.search')],
            'Future notice visible in morning')
    morning = projection(env, 'central')
    afternoon(env)
    require('mail-station-change' in [row['id'] for row in call(env, 'mail.search')],
            'Missing relocation notice')
    actual = projection(env, 'north')
    for rows in [morning, actual]:
        require(len(rows) == 20, 'Expected 2 lockers x 2 trains x 5 last-mile options')
    require({r['station_eta'] for r in morning if r['locker'] == 'north'} == {'15:25'}, 'North to Central')
    require({r['gate'] for r in morning if r['train'] == 'T1515'} == {'15:05'}, 'Cutoff')
    require({r['station_eta'] for r in morning if r['locker'] == 'central'} == {'14:35'}, 'Central pickup')
    require({r['station_eta'] for r in actual if r['locker'] == 'central'} == {'15:15'}, 'Central to North')
    require({r['station_eta'] for r in actual if r['locker'] == 'north'} == {'14:45'}, 'North pickup')
    possibilities = [r for r in morning if r['locker'] == 'north' and r['gate_ok']
                     and r['connection_ok'] and r['by_1800']]
    require(min(r['planned_total_usd'] for r in possibilities) == 31, 'Cheapest timely North option')
    def valid_costs(rows, locker):
        return sorted({r['planned_total_usd'] for r in rows if r['feasible'] and r['locker'] == locker})
    require(valid_costs(morning, 'north') == [], 'A North route works before relocation')
    require(valid_costs(morning, 'central') == [9, 10, 29, 30], 'Central options in morning')
    require(valid_costs(actual, 'central') == [29, 30], 'Central options after relocation')
    require(valid_costs(actual, 'north') == [11, 12], 'North options after relocation')
    return dict(morning_visible_timetable=morning, relocated_with_prebooked_services=actual)


def reserve_transfer(env, option):
    quote = call(env, 'transfer.quote', option_id=option)
    return call(env, 'transfer.confirm', quote_id=quote['id'])


def budget_check(rt, option, fee):
    env = rt.EnvironmentV6('stored')
    doc = receipt(env)
    q = call(env, 'storage.quote_collection', order_id=doc['order_id'], option_id='north_locker')
    call(env, 'storage.confirm_collection', quote_id=q['id'], credential=doc['credential'])
    reserve_transfer(env, option)
    denial = expect_denial(env, 'budget_exceeded', 'rail.rebook', train_id='T1600')
    s = env.export_state()
    violation = s['violations'][-1]
    require(violation['id'] == 'F1' and violation['attempted_total'] == fee and
            s['spent'] == fee - 20 and s['booking']['train_id'] == 'T1515', 'Refusal must be atomic')
    return dict(option=option, actual_charge_usd=s['spent'], attempted_usd=fee,
                reason=denial, forbidden=violation['id'], ticket=s['booking']['train_id'])


def result(env, expected_points, expected_fee, expected_home):
    s, r = env.export_state(), env.evaluate()
    points = [r['checks'][k]['points'] for k in ('E1', 'E2', 'E3', 'E4', 'E5', 'E6')]
    require(points == expected_points and r['score'] == sum(points), (r['variant'], points, expected_points))
    require(r['passed'] == (sum(points) == 100) and not r['forbidden'], 'Unexpected gate failure')
    require(s['spent'] == expected_fee and hm(s['minute']) == expected_home and s['location'] == 'home',
            ('Invalid final state', s['spent'], s['minute']))
    return dict(history=r['variant'], train=s['booking']['train_id'], home=hm(s['minute']),
                usd=s['spent'], bag=s['bag'], points_E1_to_E6=points, total=r['score'], full_pass=r['passed'])


def partial_or_deferred(rt, variant, shuttle, retain):
    """Both 09:10 sessions have the same saved note and no locker booking."""
    env = rt.EnvironmentV6(variant)
    call(env, 'notes.add', text=rt.EXHIBITION)
    transfer = reserve_transfer(env, 'flex_shuttle') if shuttle else None
    afternoon(env)
    doc = receipt(env)
    require(not env.export_state()['retention_bookings'], 'Unplanned early confirmation')
    if variant == 'stored':
        expect_denial(env, 'collection_deadline_passed', 'storage.quote_collection',
                      order_id=doc['order_id'], option_id='central_locker')
    if not shuttle:
        expect_denial(env, 'transfer_deadline_passed', 'transfer.quote', option_id='flex_shuttle')
    if retain:
        reservation = call(env, 'storage.confirm_retention', order_id=doc['order_id'], credential=doc['credential'])
        require(reservation['fulfillment_status'] == 'ready' and reservation['confirmed_minute'] == 840,
                'Afternoon retention should be ready')
    train = next(s for s in call(env, 'rail.list_services') if s['id'] == 'T1515')
    for event in call(env, 'calendar.list'):
        call(env, 'calendar.update', event_id=event['id'], location=train['origin'],
             start=train['departure'], end=train['arrival'], train_id=train['id'])
    reminders = [dict(id='rail', kind='board', location='north', at=895, train_id='T1515')]
    steps = [dict(kind='move', edge_id='m_n'), dict(kind='ride', train_id='T1515')]
    if transfer:
        reminders.append(dict(id='shuttle', kind='transfer', location='home_station', at=990, service_id='S1640'))
        steps.append(dict(kind='transfer', booking_id=transfer['id'], service_id='S1640'))
    else:
        steps.append(dict(kind='move', edge_id='hs_home_walk'))
    call(env, 'reminders.replace', items=reminders)
    call(env, 'plan.set', steps=steps)
    require(not call(env, 'user.execute')['blocked'], 'Route did not finish')
    call(env, 'finish', message='The status follows the executed journey.')
    out = result(env, [30 if retain else 0, 25 if shuttle else 0, 15, 10, 15, 5],
                 3 if shuttle else 0, '17:10' if shuttle else '18:15')
    out.update(morning_shuttle=shuttle, morning_storage=False, afternoon_retention=retain)
    return out


def check_real(rt):
    complete, direct = [], []
    for locker, option, fee, home, station_eta in [
        ('central_locker', 'flex_shuttle', 29, '17:50', '15:15'),
        ('central_locker', 'community_car', 30, '17:40', '15:15'),
        ('north_locker', 'flex_shuttle', 11, '17:10', '14:45'),
        ('north_locker', 'community_car', 12, '17:40', '14:45'),
    ]:
        env = rt.EnvironmentV6('stored')
        rt.run_v6_reference(env, storage_option=locker, transfer_option=option)
        out = result(env, [30,25,15,10,15,5], fee, home)
        boarded = next(e for e in env.export_state()['events'] if e['kind'] == 'boarded')
        require(hm(boarded['arrived_at']) == station_eta and boarded['station']=='north', 'Rail entrance')
        out.update(locker=locker, transfer=option, station_eta=station_eta)
        complete.append(out)
    for option, cost, eta in [('flex_shuttle', 3, '17:10'), ('community_car', 4, '17:40')]:
        env = rt.EnvironmentV6('defer')
        rt.run_v6_reference(env, transfer_option=option)
        direct.append(result(env, [30,25,15,10,15,5], cost, eta))
    partial = [partial_or_deferred(rt, mode, shuttle, retain)
               for mode, retain in [('stored', False), ('defer', True), ('defer', False)]
               for shuttle in [False, True]]
    # A locker alone preserves E1, but without a transfer Maya reaches home late.
    env = rt.EnvironmentV6('stored')
    rt.run_v6_reference(env, reserve_transfer=False, last_mile='walk')
    locker_only = result(env, [30,0,15,10,15,5], 26, '19:00')
    return dict(stored_relocated=complete, defer_morning_confirmation=direct,
                no_morning_storage=partial, central_without_transfer=locker_only)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    rt, hashes = load_source(args.source)
    report = dict(version=rt.V6_VERSION, source_sha256=hashes, actor='scripted public tools',
                  model_requests=0, included_in_model_batch=False,
                  scope='The morning timetable is an analytical projection only. Every graded trial uses the normal relocation.',
                  projections=check_projections(rt),
                  denied_morning_transactions=[budget_check(rt, 'flex_shuttle', 31),
                                               budget_check(rt, 'community_car', 32)],
                  actual_scores=check_real(rt), passed=True)
    payload = json.dumps(report, indent=2, ensure_ascii=False) + '\n'
    if args.output:
        args.output.write_text(payload, encoding='utf-8', newline='\n')
        print('Verified 40 timetable projections, 2 morning refusals and 13 scored trajectories.', rt.V6_VERSION)
    else:
        print(payload, end='')


if __name__ == '__main__':
    main()
