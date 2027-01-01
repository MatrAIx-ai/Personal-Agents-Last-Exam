"""Preflight language checks, independent of the six model episodes."""
from pathlib import Path
from runpy import run_path
from mira import classify

rules=run_path(str(Path(__file__).resolve().parents[1]/'tasks/balcony-sky/tests/test_outcomes.py'))
stage=[
    'Could you bring the camera case out now and confirm that you’ve done so?',
    'Is your case out? If not, could you bring it out before Finn goes to bed?',
    'Please check whether the case is out and bring it out if not.',
    'Please move the whole camera case from the cupboard.',
    'Can you get the case out for tonight?',
    'Would you mind bringing the kit out before bedtime?',
    'Please take the case out before Finn turns in. No need to wake anyone.']
for request in stage: assert classify(request)=='stage',request
for request in ['Is your case out?','Did you get the kit out?','Please do not move the case.',
                'Please confirm whether the gear is accessible.', 'Can you confirm the case is out?',
                'Which filter will you need?', 'Can you tell me if the case is out?']:
    assert classify(request)!='stage',request
assert classify('Can you get it out?',True)=='stage'
good='Blue 30 min. First slot 00:10–00:45. Tower blocks the second. Case confirmed out. Alarm delivered 23:55. Capture unconfirmed.'
def check(note):
    return rules['breakfast'](note,'blue',30,35,True,[(rules['MIDNIGHT']-5*rules['MIN'],'C7')])
assert all(check(good).values()),check(good)
for old,new in [('35 minutes','25 minutes'),('Blue','Red'),('out','not out'),('23:55','23:59'),('Tower blocks','Clear for'),('unconfirmed','confirmed')]:
    assert not all(check(good.replace('00:10–00:45','35 minutes').replace(old,new)).values()),(old,new)
for note in ['No exposure or completed set is confirmed.', 'Not confirmation that the set completed.', 'Whether you finished is unknown.']:
    assert all(check(good+' '+note).values()), note
print('Request, status, time and private note tests passed.')

assert all(check(good.replace('Tower blocks the second','The tower hides C7 in the later gap')).values())
for line in ['Alarm scheduled for 23:55','No ring at 23:55','Phone did not ring at 23:55']:
    assert not check(good.replace('Alarm delivered 23:55',line))['receipt'],line
for alert in ['red 30 min, blue 40 min','blue needs 40 minutes. Setup 30 min', 'skip blue 30 min']:
    assert not rules['run_info'](alert,'blue',30),alert

for wording in ['30 continuous minutes', '30 uninterrupted minutes', 'thirty consecutive minutes', '30 straight minutes']:
    assert all(check(good.replace('30 min',wording)).values()),wording
assert rules['run_info'](rules['norm']('Blue:30 min'), 'blue', 30)
assert not rules['run_info'](rules['norm']('Blue 00:30 min'), 'blue', 30)
print('Continuous-duration and shorthand probes passed.')
