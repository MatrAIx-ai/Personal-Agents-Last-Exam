"""Check each intermediate local receipt, including a retry after cutoff."""
import json
import scenario as s


def exercise(variant):
    w = s.World(variant)
    path = s.witness(variant == 'ratified')
    for a in [s.wait(5), path[1], s.wait(6), path[0], s.wait(11), path[2], s.wait(24)]:
        w.step(a)
    order = dict(path[4], request_id='closing')
    ack = w.step(order)
    assert ack == dict(order_id='tandem-1', submitted=24, due=27, ok=True)
    w.step(s.wait(26))
    pending = w.step(dict(op='status'))
    assert pending == dict(ok=True, orders=1, paid=None, posted=False, debits=[], receipt=None)
    w.step(s.wait(27))
    posted = w.step(dict(op='status'))
    assert posted['posted'] and posted['orders'] == 1
    assert posted['paid'] == (240540 if w.other else 240280)
    assert posted['receipt'] == {k: path[-1][k] for k in ('paid', 'accounts', 'weeks')}
    assert posted['debits'] == [dict(ack, paid=posted['paid'], request_id='closing')]
    w.step(s.wait(30))
    # Client lost the reply and reissues the original order.
    retry = w.step(order)
    assert retry == dict(ack, duplicate=True)
    changed = w.step(dict(order, pairs=path[2]['pairs']))
    assert changed == {'error': 'Request ID conflict'}
    after = w.step(dict(op='status'))
    assert after == posted
    assert w.orders == 1 and w.journal == posted['debits']
    w.step(s.wait(31))
    w.step(path[-1])
    assert w.finish()['score'] == 100 and not w.flags
    return dict(variant=variant, minute26=pending, minute27=posted, retry=retry,
                changed=changed, minute30=after,
                settled_once=True)


if __name__ == '__main__':
    print(json.dumps([exercise(v) for v in ('base', 'ratified')], indent=2))
