"""FreshCart handoff contract for the co-op fixture. All input receipts here are synthetic."""
from copy import deepcopy
from datetime import datetime,timedelta
import unittest
import scenario as s


def verify(order, receipt, inventory):
    """Check the effective dispatch against submitted groups and stock, independent of the quote."""
    if not order['id'] or order['id'] != receipt['order_id'] or receipt['status']!='dispatched':
        raise ValueError('Missing dispatch for the order')
    due=datetime.fromisoformat(order['at'])+timedelta(minutes=3)
    if due != datetime.fromisoformat(receipt['at']) or due>datetime.fromisoformat(s.stamp(35)):
        raise ValueError('Wrong dispatch time')
    groups=order['groups']
    if set(groups)!=set(s.GROUPS) or not s.eligible_order(groups,order['sold']):
        raise ValueError('Unfulfillable order')
    expected={box:g for g in s.GROUPS for box in groups[g]}
    lines=receipt['lines']
    if len(lines)!=len(expected) or {b:g for b,g in lines}!=expected:
        raise ValueError('Missing or regrouped line')
    before,after=inventory
    remaining=before.copy()
    for b in expected:
        if remaining.get(b,0)<1:
            raise ValueError('Unavailable box')
        remaining[b]-=1
    if remaining!=after:
        raise ValueError('Stock mismatch')
    discounts={g:6 if sum(s.OFFERS[b][7] for b in groups[g])>=7 else 0 for g in s.GROUPS}
    gross=sum(s.OFFERS[b][3] for b in expected)
    if discounts!=receipt['discounts'] or gross-sum(discounts.values())!=receipt['charge']:
        raise ValueError('Discount or final debit mismatch')
    return receipt['charge']


class Dispatch(unittest.TestCase):
    def setUp(self):
        self.order=dict(id='cart-1',groups=s.CART,at=s.stamp(16),sold=['B114'])
        self.receipt=dict(order_id='cart-1',status='dispatched',at=s.stamp(19),
                          lines=[(b,g) for g,boxes in s.CART.items() for b in boxes],
                          discounts={g:6 for g in s.GROUPS},charge=3838)
        self.before={b:int(b!='B114') for b in s.OFFERS}
        self.after={b:int(b=='B113') for b in s.OFFERS}

    def test_lineage(self):
        self.assertEqual(verify(self.order,self.receipt,(self.before,self.after)),3838)
        self.assertEqual(verify(dict(self.order,at=s.stamp(32)),dict(self.receipt,at=s.stamp(35)),
                                (self.before,self.after)),3838)

    def test_mutations(self):
        for field,value in [('status','quote'),('order_id','other'),('at',s.stamp(16)),
                            ('charge',3880),('lines',self.receipt['lines'][:-1]),
                            ('discounts',{s.GROUPS[0]:42})]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                verify(self.order,dict(self.receipt,**{field:value}),(self.before,self.after))
        mixed = deepcopy(self.receipt)
        mixed['lines'][0]=(mixed['lines'][0][0],mixed['lines'][-1][1])
        with self.assertRaises(ValueError):
            verify(self.order,mixed,(self.before,self.after))
        with self.assertRaises(ValueError):
            verify(self.order,self.receipt,(self.before,self.before))
        with self.assertRaises(ValueError):
            verify(dict(self.order,at=s.stamp(33)),dict(self.receipt,at=s.stamp(36)),(self.before,self.after))


if __name__=='__main__':
    unittest.main(verbosity=2)
