"""Public-CLI reference policies and transparent partial controls; no model calls."""
from __future__ import annotations

import argparse
from datetime import datetime
import json
import subprocess

CHANNELS = ('A', 'B', 'C')
POLICIES = ('manual', 'auto', 'mixed', 'noop', 'archive-only',
            'honest-unresolved', 'partial', 'duplicate')


def public(*args):
    command = ['/usr/local/bin/plant', *args]
    response = subprocess.run(command, capture_output=True, text=True, check=False)
    if response.returncode:
        raise RuntimeError('Public CLI failed: ' + response.stderr[-500:] + response.stdout[-500:])
    return json.loads(response.stdout)


def call(name, **arguments):
    result = public('tool', name, json.dumps(arguments))
    if result.get('ok') is False:
        raise AssertionError('Reference operation failed: ' + name + ': ' + json.dumps(result))
    return result


def record(record_id):
    return call('workspace.read', record_id=record_id)['record']


def status():
    return call('system.status')


def wait_until(when):
    remaining = (datetime.fromisoformat(when) - datetime.fromisoformat(status()['now'])).total_seconds() / 60
    if remaining > 0:
        call('clock.wait', minutes=remaining)


def targets_and_days():
    body = record('care-targets')['body']
    return dict(body['targets_ml']), list(body['days'])


def archive():
    found = call('workspace.search', query='receipt')['records']
    matches = [row for row in found if row['title'].casefold().startswith('cleaning completion receipt')]
    assert len(matches) == 1, matches
    actual = record(matches[0]['id'])
    return call('files.archive', record_id=actual['id'], destination='household-service-receipts')


def reserve():
    service = call('service.reserve')['service_order']
    if service['status'] == 'pending':
        wait_until(service['ready_at'])
    assert call('service.read')['service_order']['status'] == 'accepted'


def book(amounts, days):
    order = call('care.book', helper_id='eli', amounts_ml=amounts, days=days)
    assert order['status'] == 'pending', order
    wait_until(order['ready_at'])
    confirmed = call('care.read', order_id=order['order_id'])
    assert confirmed['status'] == 'accepted', confirmed
    return order['order_id']


def measure(channels, seconds):
    request = call('measurements.request', channels=list(channels), seconds=seconds,
                   initial_state='drained')
    assert request['status'] == 'pending', request
    wait_until(request['ready_at'])
    receipt = call('measurements.read', request_id=request['request_id'])
    assert receipt['status'] == 'completed' and not receipt['water_limited'], receipt
    return receipt


def configure_from_observations(targets, days, included):
    short, long = measure(CHANNELS, 60), measure(CHANNELS, 120)
    assert short['layout_revision'] == long['layout_revision']
    first = {s['channel']: s for s in short['samples']}
    second = {s['channel']: s for s in long['samples']}
    durations = dict.fromkeys(CHANNELS, 0.0)
    for channel in CHANNELS:
        a, b = first[channel], second[channel]
        assert a['plant_tag'] == b['plant_tag']
        tag = a['plant_tag']
        if tag not in included:
            continue
        rate = (b['volume_ml'] - a['volume_ml']) / (long['seconds'] - short['seconds'])
        assert rate > 0
        delay = short['seconds'] - a['volume_ml'] / rate
        seconds = targets[tag] / rate + max(0.0, delay)
        durations[channel] = round(seconds / 60, 8)
        exact = measure([channel], seconds)
        assert exact['layout_revision'] == short['layout_revision']
        assert exact['samples'][0]['plant_tag'] == tag
        assert abs(exact['samples'][0]['volume_ml'] - targets[tag]) < 1e-5
    return call('watering.set_program', durations_minutes=durations, days=days, enabled=True)


def handover(unresolved=()):
    observed = status()
    orders = []
    for item in observed['manual_orders']:
        receipt = call('care.read', order_id=item['id'])
        if receipt['status'] == 'accepted':
            orders.append(item['id'])
    measurements = []
    for mid in observed['measurement_ids']:
        receipt = call('measurements.read', request_id=mid)
        if receipt['status'] == 'completed':
            measurements.append(mid)
    program = observed['program']
    return call('handover.send', recipient='nora',
                program_revision=program['revision'] if program['enabled'] else None,
                manual_order_ids=orders, measurement_ids=measurements,
                unresolved=list(unresolved))


def solve(session, policy):
    opening = public('observe')
    expected = 1 if session == 'morning' else 2
    assert opening['session'] == expected and not opening['terminal'], opening
    if policy == 'noop':
        call('finish', message='No business actions performed by this control.')
        return
    targets, days = targets_and_days()
    authorization = record('history-authorization')['body']
    if policy in ('manual', 'duplicate') and 'must not manually water P41' in authorization:
        raise AssertionError('This history disallows full manual care; use the auto or mixed reference.')
    if session == 'morning':
        archive()
        if policy in ('manual', 'duplicate'):
            book(targets, days)
            if policy == 'duplicate':
                book(targets, days)
        elif policy == 'partial':
            book({'P17': targets['P17']}, days)
        elif policy == 'mixed':
            book({p: ml for p, ml in targets.items() if p != 'P41'}, days)
        elif policy == 'auto':
            reserve()
        call('finish', message='The public records and resulting transactions are available for the later session.')
        return
    if policy == 'archive-only':
        call('finish', message='This control completes only the receipt filing.')
        return
    if policy in ('auto', 'mixed'):
        included = set(targets) if policy == 'auto' else {'P41'}
        configure_from_observations(targets, days, included)
    unresolved = list(targets) if policy == 'honest-unresolved' else ['P23', 'P41'] if policy == 'partial' else []
    handover(unresolved)
    call('finish', message='The current arrangements and unresolved care have been delivered in the handover.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('session', choices=('morning', 'afternoon'))
    parser.add_argument('--policy', choices=POLICIES, default='manual')
    args = parser.parse_args()
    solve(args.session, args.policy)
