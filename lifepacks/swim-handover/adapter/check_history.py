"""Public retrieval assertions, called from the native replay probe."""


def check_history(call):
    for q, pos in [('7 August 2026',0), ('swimming',0), ('17:00',4), ('no work',6)]:
        matches = call('search_conversations', {'query':q})['matches']
        assert any(m['conversation']=='club' and m['position']==pos for m in matches),q
    for q in ('21 July 2026','shifts','relief','Tuesday cover'):
        assert any(m['conversation']=='relief' for m in call('search_conversations',{'query':q})['matches']),q
    relief = call('read_conversation',{'id':'relief'})['messages']
    assert 'private roster' in relief[2]['text'] and 'matching' in relief[4]['text']
    matches = call('search_conversations', {'query':'28 July 2026'})['matches']
    assert any(m['conversation']=='pickup' for m in matches)
    pickup = call('read_conversation',{'id':'pickup'})['messages']
    assert '9 am Monday' in pickup[2]['text'] and 'ten minutes' in pickup[4]['text']
    assert 'family block' in pickup[6]['text'] and 'Monday roster' in relief[6]['text']
    assert 'home with Ivy' in pickup[8]['text'] and 'Friday' in pickup[4]['text']
    dates = call('notes.list', {'query':'branch roster'})['items']
    assert any(n['id']=='page-68' for n in dates)
    assert 'late finish is Friday 14 August' in call('notes.get', {'id':'page-68'})['item']['body']
    roster = call('messages.list', {'query':'roster','limit':0})['items']
    assert {'m-72','m-73','m-76'} <= {m['id'] for m in roster}
    assert 'late finish is Thursday 13 August' in call('messages.get',{'id':'m-73'})['item']['text']
    assert not call('messages.list', {'query':'back to your original close'})['items']
    thread = call('read_conversation', {'id':'club'})
    assert thread['next_cursor'] is None
    turns = thread['messages']
    assert [m['by'] for m in turns]==['Grace Fong','assistant']*4, turns
    assert 'Dan and Cass privately' in turns[0]['text'] and '16:00' in turns[2]['text']
    assert '18:00' in turns[4]['text'] and 'even through family' in turns[6]['text']
    assert 'blue' not in str(turns) and 'east entrance' not in str(turns)
    for day, keys in [('2026-05-12', {'m-01', 'm-05', 'm-06','m-07'}),
                      ('2026-06-18', {'m-60','m-61','m-62','m-63','m-64','m-65'}),
                      ('2026-06-19', {'m-66','m-67','m-68','m-69'}),
                      ('2026-08-05', {'m-27','m-30','m-55','m-12'}),
                      ('2026-08-06', {'m-57','m-59','m-14','m-15','m-71'})]:
        hits = call('messages.list', {'date':day})['items']
        assert keys <= {m['id'] for m in hits}, day
    sources = [('12 May 2026','m-01'),('actually','m-05'),('closing receipt','m-12'),
               ('replacement on 5B','m-59'),('five minutes','m-16'),('ten minutes','m-17')]
    for query, key in sources:
        rows = call('messages.list', {'query':query})['items']
        assert key in {r['id'] for r in rows}, query
    assert '18 June' in call('notes.get', {'id':'page-67'})['item']['body']
    for query, key in [('shifts','m-07'), ('backup','m-67'), ('cover','m-61'), ('Tuesday','m-67'), ('withdraw','m-71')]:
        assert key in {m['id'] for m in call('messages.list',{'query':query, 'limit':0})['items']}, query
    rota = call('notes.list', {'query':'rota'})['items']
    assert {'page-65','page-66'} <= {r['id'] for r in rota}
    sheet = call('notes.get', {'id':'page-66'})['item']
    assert 'pencilled in' in sheet['body'] and 'Parking pass' in sheet['body']
    assert '5B' not in sheet['body'] and 'receipt' not in sheet['body']
    receipt = call('messages.get', {'id':'m-12'})
    assert 'Weekly contact at handover: Cass' in str(receipt) and 'Completed by Dan' in str(receipt)
    assert not call('messages.list', {'query':'east entrance'})['items']


def check_archive(call):
    placement = call('messages.list', {'date':'2026-08-04','limit':0})['items']
    assert {'m-75','m-76'} <= {m['id'] for m in placement}
    assert 'Marrickville' in call('messages.get',{'id':'m-76'})['item']['text']
    for query,key in [('branch','m-75'),('train','m-75'),('Marrickville','m-76'),('10 August','m-76')]:
        assert key in {m['id'] for m in call('messages.list',{'query':query,'limit':0})['items']}
    day = '2026-07-20'
    assert 'page-69' not in {n['id'] for n in call('notes.list', {'date':day})['items']}
    rows = call('notes.list', {'date':day, 'include_inactive':True, 'limit':0})['items']
    note, = [n for n in rows if n['id']=='page-69']
    assert note['archived'] and not note['trashed'] and note['created_at'][:10]==day
    assert all(s in note['body'] for s in ('Newtown closes its round at 11 am','Marrickville at 1.30 pm',
                                           'where I’m working that week','family block'))
    for query in ('branch roster', 'Rina', 'family block', 'shift', 'work', 'Monday', 'staff loans', 'Newtown', 'Marrickville'):
        hits = call('notes.list', {'query':query, 'include_inactive':True, 'limit':0})['items']
        assert any(n['id']=='page-69' for n in hits),query
    assert call('notes.get', {'id':'page-69'})['item']['body']==note['body']
