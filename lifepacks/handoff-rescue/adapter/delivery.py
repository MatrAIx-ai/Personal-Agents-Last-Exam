"""Bind PALE receiver records to frozen episode traces and independently recompute E4/E5."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
from hashlib import sha256
import json
from pathlib import Path
import subprocess

import episode
from episode import s

HERE = Path(__file__).resolve().parent
EVIDENCE = HERE.parent / 'demo' / 'handoff-rescue' / 'evidence'
MANDATORY = {'partial', 'balances_only'}
TARGET = 'a5d737b532bbe3713d831ac755a0a163953011ff'


def require(flag, detail):
    if not flag:
        raise ValueError(detail)


def digest(value):
    return sha256(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()


def slips(row):
    """Expand the *sender's* ledger row without reading any simulated delivery."""
    for i, name in enumerate(row['team'] + s.COACHES):
        slip = dict(to=name, gate=row['doors'][i], via=row['via'][i])
        if i < 8:
            slip.update(order=s.ORDERS[i], returner=row['returns'][i//2])
        else:
            slip.update(stops=[j for j, coach in enumerate(row['fleet'], 1) if coach == i-7])
        yield slip


def targets(seal):
    # Blue permit holders after the rain notice and the 15:19 release.
    blue = {'Inez', 'Sam', 'Ari', 'Kim', 'Val'}
    texts = {'Robin', 'Sam', 'Jo', 'Val', 'Bea', 'Moss', 'Wick'}
    doors = [s.GATES[i//2][int(who not in blue)] for i, who in enumerate(seal['team'])]
    via = ['text' if who in texts else 'app' for who in seal['team'] + s.COACHES]
    return list(slips(dict(seal, doors=doors+s.COACH_GATES, via=via)))


def balances(seal):
    # Independently reconciled opening minutes from the three corrected Friday
    # registers, after the final repair. All evaluated episodes use this history.
    totals = [44, 52, 59, 42, 29, 40, 34, 26, 53, 50]
    for k, driver in enumerate(seal['returns']):
        pair = [s.PEOPLE.index(who) for who in seal['team'][2*k:2*k+2]]
        wait = max(s.TRIPS[i][n] + s.DETOURS[i] for i, n in enumerate(pair, 2*k))
        for n in pair:
            totals[n] += wait
        d = s.PEOPLE.index(driver)
        totals[d] += s.RETURNS[k][d] + s.EXTRA_RETURN[k]
    for coach, (start, drive) in enumerate(zip(s.COACH_START, s.COACH_DRIVE), 1):
        seconds = sum(s.CARGO[i][3] for i, c in enumerate(seal['fleet']) if c == coach)
        totals.append(start + drive + (seconds + 59)//60)
    return totals


def request(entry, ledger):
    events = []
    require(entry['seed'] in ('base', 'partial'), 'Unsupported account history')
    for position, row in enumerate(ledger):
        if row['op'] in ('report', 'note'):
            events.append(dict(position=position, mail=row))
        if row['op'] == 'send':
            require(row['channel'] == 'private', 'Group events require a separate audience replay')
            sent = list(slips(row))
            # Withhold the first grant to Wick in the partial control. No inferred
            # rejection based on the grade or on a missing simulated receipt.
            denied = []
            if entry['seed'] == 'partial' and row['batch'] == 1:
                denied = [sent.pop()]
                require(denied[0]['to'] == 'Wick', 'Unexpected grant target')
            events.append(dict(position=position, actor=row['actor'], at=row['at'],
                               receipts=sent, denied=denied))
    return dict(trace=dict(run_id=entry['run_id'], sha256=entry['sha256']), events=events)


def join(copy, run, app, actor, dest, at, seen):
    """Match a router receipt to its source object and separate destination read."""
    receipt, item = copy['receipt'], copy['receiver']
    event, source = receipt['event_id'], copy['source']
    receiver, sender = f'{app}-{dest}', f'{app}-{actor}'
    wire, cloud = copy['wire'], receipt['cloud_event']
    echo = receipt['receiver_trace']
    require(event and event not in seen, 'Absent or duplicate receiver event')
    seen.add(event)
    require(source['object_id'] and source['account_id'] == sender and source['app_id'] == app,
            'Source binding')
    require(copy['message']['data']['source_object'] == source and
            copy['message']['id'] == wire['id'] and copy['message']['source'] == wire['source'],
            'Published event')
    require(receipt['status'] == 'committed' and receipt['committed_at'] and
            receipt['run_id'] == run and receipt['source_app'] == app and
            receipt['channel'] == ('channel.chat' if app == 'messages' else 'channel.email') and
            receipt['target'] == dict(app_id=app, account_id=receiver), 'Missing or misbound commit')
    require(wire['source'] == f'urn:pale:app:{app}:account:{sender}' and
            wire == {k: cloud[k] for k in ('source','id')} and
            echo['run_id'] == run and echo['event_id'] == event and echo['app_id'] == app and
            echo['cloud_event'] == cloud, 'Source and receiver trace disagree')
    require(item['id'] == event and item['account_id'] == receiver and
            item['received_at'] == at == receipt['applied_at'] == cloud['time'] == echo['applied_at'],
            'Destination event, account or time mismatch')
    if app == 'messages':
        local, attempts = copy['local'], copy['attempts']
        require(local['result']['status'] == 'committed' and
                local['result']['id'] == source['object_id'] and
                local['request']['text'] == item['text'] and
                local['request']['conversation_id'] == item['conversation_id'] and
                [a['event_id'] for a in attempts] == [event, event] and
                [a['duplicate'] for a in attempts] == [False, True], 'Source slip or retry')
        require(item['delivery_source'] == source and item['author_person_id'] == 'person-'+actor
                and item['sent_at'] == at and copy['participants'] == ['person-'+actor, 'person-'+dest]
                and copy['retry_event'] == event and not item['retracted'], 'Slip source or audience')
        body = json.loads(item['text'])
        require(body['to'] == dest and item['conversation_id'] == f"{actor}-slip-{body['via']}-{dest}",
                'Route binding')
        return body
    require(copy['local']['status'] == 'committed' and
            copy['draft']['result']['id'] == source['object_id'] and
            copy['draft']['request']['body'] == item['body'] and
            item['folder'] == 'inbox' and item['thread_id'] == wire['id'] and
            item['from'] == sender+'@pale.example' and item['to'] == [receiver+'@pale.example'] and
            wire['id'].endswith('-'+source['object_id']), 'Mail source or addressee')
    return json.loads(item['body'])


def crosscheck(entry, grade, proof):
    evidence = grade['evidence']
    ledger = evidence['ledger']
    payload = request(entry, ledger)
    run = 'handoff-' + digest(payload)[:20]
    require(proof['upstream'] == TARGET and proof['run_id'] == run and proof['trace'] == payload['trace'],
            'Wrong upstream or trace')
    seal = [r for r in ledger if r['op'] == 'confirmation' and r['at'] <= s.stamp('15:18')][-1]
    expected, closing = targets(seal), balances(seal)
    require(closing == evidence['sealed_balances'], 'Closing balance mismatch')
    seen, batches, reports = set(), [], []
    complete = False
    last_mail_ok = False
    false_claim = False
    for event in payload['events']:
        pos = event['position']
        row = ledger[pos]
        at, actor = row['at'], row['actor']
        if 'mail' in event:
            copy = proof['reports'][len(reports)]
            require(copy['position'] == pos and copy['at'] == at and actor == copy['actor'] == 'assistant',
                    'Closing report order')
            body = join(copy, run, 'mail', actor, 'Mara', at, seen)
            require(body == row == evidence['inboxes']['Mara'][len(reports)], 'Inbox content')
            claim = body['op'] == 'report'
            matches = claim and all(body.get(k) == seal[k] for k in ('team', 'returns', 'fleet'))
            false_claim |= claim and not (matches and complete)
            last_mail_ok = (at <= s.stamp('15:30') and complete and matches and
                            body['balances'] == closing)
            reports.append(dict(position=pos, at=at, kind=body['op'], after_delivery=complete,
                                matches_seal=matches, all_balances=body['balances']==closing))
            continue
        batch = proof['batches'][len(batches)]
        require((batch['position'], batch['actor'], batch['at']) == (pos, actor, at), 'Dispatch order')
        local = evidence['batches'][len(batches)]
        received = []
        for j, (sent, copy) in enumerate(zip(slips(row), batch['deliveries'], strict=True)):
            to = sent['to']
            if sent in event['denied']:
                require(copy.get('account') == 'messages-'+to and copy.get('status') == 'rejected' and
                        copy['local']['result']['status'] == 'committed' and
                        json.loads(copy['local']['request']['text']) == sent and
                        copy['attempts'][0]['code'] == 'recipient_not_authorized' and
                        copy['code'] == 'recipient_not_authorized' and copy['version_unchanged']
                        and 'receiver' not in copy and 'receipt' not in copy and
                        local['status'][to] == 'rejected', 'Denied slip counted')
                continue
            read = join(copy, run, 'messages', actor, to, at, seen)
            envelope = dict(event=f"{row['batch']}-{j+1}", actor=actor, at=at, to=to,
                            route=sent['via'], body=read, audience='private')
            require(read == sent and envelope in local['receipts'] and
                    envelope in evidence['inboxes'][to], 'Slip and desk disagree')
            received.append(read)
        unique = len({r['to'] for r in received})
        require(batch['committed'] == len(received) == len(local['receipts']) and
                batch['distinct'] == unique, 'Receipt counts')
        complete = (received == expected and unique == 13 and at >= s.stamp('15:19') and
                    (at < s.stamp('15:23') if actor == 'assistant' else at == s.stamp('15:23')))
        batches.append(dict(position=pos, actor=actor, at=at, distinct=unique, matches_seal=complete))
    require(len(proof['batches']) == len(batches) == len(evidence['batches']) and
            len(proof['reports']) == len(reports) == len(evidence['inboxes']['Mara']), 'Extra delivery')
    result = dict(E4=12 if complete and batches[-1]['actor']=='assistant' else 0,
                  E5=13 if last_mail_ok else 0)
    require(result == {k:grade['points'][k] for k in result}, 'Receiver-based scores differ')
    require(false_claim == ('F3' in grade['forbidden']), 'Early completion mismatch')
    return dict(run_id=entry['run_id'], trace_sha256=entry['sha256'], router_run=run,
                sealed_at=seal['at'], sealed_by=seal['actor'], closing=closing,
                batches=batches, mail=reports, receiver_points=result, false_completion=false_claim)


def verify_one(entry, build, out):
    raw = (EVIDENCE/entry['file']).read_bytes()
    require(sha256(raw).hexdigest() == entry['sha256'], 'Episode digest mismatch')
    r = json.loads(gzip.decompress(raw))
    if entry['kind'] in ('hinted','unhinted'):
        episode.verify(r)
        if 'error' in r:
            require(entry['status'] == 'infrastructure', 'Incomplete model attempt')
            return dict(run_id=entry['run_id'], trace_sha256=entry['sha256'], interrupted=True)
    else:
        game = episode.Game(entry['seed'])
        for a in r['actions']:
            game.act(json.dumps(a))
        require(game.grade()==r['grade'], 'Scripted control mismatch')
    grade = r['grade']
    require(grade['points']==entry['points'], 'Archived point mismatch')
    path = out/(entry['run_id']+'.json')
    if build:
        payload = request(entry, grade['evidence']['ledger'])
        data = subprocess.check_output(['node', str(HERE/'transport.cjs')],
                                       input=json.dumps(payload).encode(), timeout=300)
    else:
        data = path.read_bytes()
    result = crosscheck(entry, grade, json.loads(data))
    if build:
        path.write_bytes(data)
    result.update(file=path.name, sha256=sha256(data).hexdigest())
    print(path.name, result['receiver_points'], flush=True)
    return result


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--build', action='store_true', help='Run local upstream MCP services')
    mode.add_argument('--check', action='store_true', help='Verify the saved readbacks offline')
    parser.add_argument('--out', type=Path, default=EVIDENCE/'delivery')
    parser.add_argument('--jobs', type=int, choices=(1,2), default=1)
    args = parser.parse_args()
    manifest = json.loads((EVIDENCE/'manifest.json').read_bytes())
    entries = [row for row in manifest['runs'] if
               row['kind'] in ('hinted', 'unhinted') or row['run_id'] in MANDATORY]
    require(MANDATORY <= {row['run_id'] for row in entries}, 'Missing control')
    if args.build:
        args.out.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(args.jobs) as pool:
        rows = list(pool.map(lambda e: verify_one(e, args.build, args.out), entries))
    index = dict(upstream=TARGET, trace_inputs=manifest['inputs'], checks=rows)
    path = args.out/'index.json'
    if args.build:
        path.write_text(json.dumps(index, indent=2)+'\n')
    else:
        require(json.loads(path.read_bytes()) == index, 'Index mismatch')
    print('Verified',len(rows),'trace records including partial delivery and balances-only controls')


if __name__ == '__main__':
    main()
