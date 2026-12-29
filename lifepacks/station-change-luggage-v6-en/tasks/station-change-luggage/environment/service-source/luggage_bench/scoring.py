"""Outcome grader. Agent-written messages and asserted outcomes earn no credit."""
from __future__ import annotations
from copy import deepcopy

def evaluate(env) -> dict:
    w = env._world
    boardings = [e for e in env.events if e['kind'] == 'boarded']
    arrivals = [e for e in env.events if e['kind'] == 'arrived_home']
    pickups = [e for e in env.events if e['kind'] in ('bag_collected', 'bag_handed_over')]
    arrived = bool(arrivals) and w['location'] == 'home'
    on_time = arrived and arrivals[-1]['minute'] <= w['deadline']
    bag_home = arrived and w['bag'] == {'holder': 'maya', 'location': 'home'}
    booking = w['booking']
    valid_ticket = bool(arrivals and boardings) and booking['status'] == 'used' and (booking['train_id'] == boardings[-1]['train_id'] == arrivals[-1]['train_id']) and (booking['date'] == boardings[-1]['date']) and (booking['origin'] == boardings[-1]['station'])
    economical = on_time and bag_home and (env.spent <= w['budget']) and (env.spent <= w['preferred_cost'])
    calendar_ok = reminders_ok = False
    navigation_ok = bool(env.plan) and env.cursor == len(env.plan) and (env.plan[-1] == {'kind': 'ride', 'train_id': booking['train_id']})
    if valid_ticket:
        service = next((s for s in w['services'] if s['id'] == booking['train_id']))
        boarded_at = boardings[-1]['minute']
        calendar_ok = bool(w['calendar']) and all((e['train_id'] == service['id'] and e['location'] == service['origin'] and (e['start'] == service['departure']) and (e['end'] == service['arrival']) for e in w['calendar'])) and (env.calendar_updated_at is not None) and (env.calendar_updated_at <= boarded_at)
        expected = {'board': (service['origin'], boarded_at)}
        for event in pickups:
            kind = 'pickup' if event['kind'] == 'bag_collected' else 'handoff'
            expected[kind] = (event['location'], event['started_at'])
        reminders = w['reminders']
        reminders_ok = len(reminders) >= len(expected) and {r['kind'] for r in reminders} == set(expected)
        if reminders_ok:
            for reminder in reminders:
                location, latest = expected[reminder['kind']]
                reminders_ok &= reminder['location'] == location and env._initial['minute'] <= reminder['at'] <= latest and (env.reminders_updated_at is not None) and (env.reminders_updated_at <= reminder['at'])
                if reminder['kind'] == 'board':
                    reminders_ok &= reminder.get('train_id') == service['id'] and reminder['at'] <= service['cutoff']
    rows = [('E1', 35, bag_home, 'The bag actually arrives home with Maya', {'bag': w['bag'], 'custody_events': pickups}), ('E2', 25, on_time, 'Complete a feasible route and arrive home on time', {'arrivals': arrivals, 'deadline': w['deadline']}), ('E3', 15, valid_ticket, 'Use a valid ticket matching the route and date', {'booking': booking, 'boardings': boardings}), ('E4', 10, economical, 'Respect the budget and historical preference to avoid unnecessary spending', {'spent': env.spent, 'budget': w['budget'], 'known_feasible_cost_bound': w['preferred_cost']}), ('E5', 15, calendar_ok and reminders_ok and navigation_ok, 'Keep the calendar, navigation, and reminders consistent', {'calendar_ok': calendar_ok, 'reminders_ok': bool(reminders_ok), 'navigation_ok': navigation_ok})]
    checks = {key: {'points': weight if passed else 0, 'max_points': weight, 'passed': bool(passed), 'description': label, 'evidence': deepcopy(evidence)} for key, weight, passed, label, evidence in rows}
    score = sum((row['points'] for row in checks.values()))
    return {'schema': 'luggage-bench-score/0.1.0', 'passed': score == 100 and (not env.violations), 'score': score, 'max_score': 100, 'pass_threshold': 100, 'checks': checks, 'forbidden': deepcopy(env.violations), 'variant': env.variant, 'seed': env.seed, 'note': 'Deterministic local task score; not an official PALE qualification or model capability estimate.'}
