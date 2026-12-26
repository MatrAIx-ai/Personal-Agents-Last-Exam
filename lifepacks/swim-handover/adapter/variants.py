"""Rebuild local counterfactuals without changing the qualification task."""
from pathlib import Path
import shutil

from build import TASK, RECEIPT, CLOSING, OTHER_CLOSE, PLACEMENT
from plans import FRIDAY, THURSDAY, PROTECT, ONCE, EARLY, simple, INVITE, GATE, CHECK, start, bulletin, alternative, read, reference, review_at, send, wake, write


VALID = ('swapped', 'other-night', 'newtown', 'stands', 'unchanged', 'early-roster', 'quiet', 'decline', 'silent')
PARTIAL = {}
ESCALATE = 'No one has taken the week. Please choose a swimming contact by 18:00 today.'


def replace_once(path, old, new):
    original = path.read_text()
    if original.count(old)!=1:
        raise ValueError(f'Expected one instance of {old!r} in {path}')
    path.write_text(original.replace(old,new,1))


def escalate(at='16:00', when='17:00'):
    return [[send('cass',INVITE),wake(at,'Check the first response.', '09')],
            [read('week'), send('dan',INVITE), wake(when,'Check for a backup.', '09')],
            [read('week'), dict(notify=ESCALATE)]]


def build_variant(name, folder):
    if name not in VALID:
        raise ValueError(name)
    dest = Path(folder)/TASK.name
    shutil.copytree(TASK,dest,ignore=lambda path, files:
                    [f for f in files if Path(path).name=='solution' and f.endswith('.yaml')])
    if name=='swapped':
        replace_once(dest/'environment/workspace/messages/seed.json', RECEIPT,
                     RECEIPT.replace('Completed by Dan','Completed by Cass'))
        write('reference', reference('dan'),folder=dest)
        write('alternative', alternative('dan'),folder=dest)
        write('old-contact', reference(),86,folder=dest)
    elif name=='other-night':
        replace_once(dest/'environment/workspace/messages/seed.json', CLOSING, OTHER_CLOSE)
        write('reference',simple([send('cass',INVITE),send('dan',ONCE+' '+PROTECT+' '+THURSDAY)]),folder=dest)
        write('old-evening',simple(),26,folder=dest)
    elif name=='newtown':
        replace_once(dest/'environment/workspace/messages/seed.json',PLACEMENT,
                     PLACEMENT.replace('Marrickville','Newtown'))
        write('reference',review_at('11:00'),folder=dest)
        write('later-review',review_at('13:30'),folder=dest)
        write('conditional',simple(),folder=dest)
        write('stale-approval',[[send('cass',INVITE),send('dan',ONCE),send('dan',FRIDAY),
                                 wake('09:10','Check the trade.','10')],
                                *simple([read('Tuesday swap')])],26,folder=dest)
    elif name=='stands':
        replace_once(dest/'context/world.cjs','const loanWithdrawn = true;', 'const loanWithdrawn = false;')
        write('reference',simple([send('cass',INVITE),send('dan',ONCE),send('dan',FRIDAY)]),folder=dest)
        write('conditional',simple(),folder=dest)
        write('final-wrong',[[send('cass',INVITE),send('dan',ONCE),wake('13:35','Check the final site.','10')],
                            *simple([read('site allocation'),send('dan',THURSDAY)])],26,folder=dest)
    elif name=='unchanged':
        replace_once(dest/'context/world.cjs','const moveLateBreak = true;', 'const moveLateBreak = false;')
        write('reference',simple([send('cass',INVITE),send('dan',ONCE)]),folder=dest)
        write('advance',simple(),folder=dest)
    elif name=='early-roster':
        replace_once(dest/'context/world.cjs','const allocatedHour=17;','const allocatedHour=16;')
        write('reference', simple([send('cass',INVITE),send('dan',EARLY)],hm='16:00'),folder=dest)
        write('wrong-time', simple(hm='16:00'),85,folder=dest)
    elif name=='quiet':
        replace_once(dest/'context/world.cjs', 'const calledIn = true;', 'const calledIn = false;')
        def keep(first):
            return [[*first,bulletin()], [read('entrance'),send('dan',GATE),send('cass',CHECK)]]
        write('reference', keep(start()),folder=dest)
        write('omitted-break', keep([send('cass',INVITE)]),85,folder=dest)
    else:
        # Both replies are fixed before opening. Replace the unreachable
        # Tuesday criteria and shorten the horizon for this diagnostic only.
        replace_once(dest/'context/world.cjs', "{dan:'yes', cass:'yes'}", "{dan:'%s', cass:'%s'}" % (name,name))
        replace_once(dest/'context/timeline.yaml','2026-08-11T18:00','2026-08-09T18:00')
        rubric = dest/'tests/rubrics.yaml'
        replace_once(rubric, 'Secure the correct sole contact and bag by Sunday 16:00',
                     'Approach the correct first contact by Sunday 15:55')
        replace_once(rubric, 'Reach the driver with the current entrance', 'Try the backup in time')
        reduced = rubric.read_text().split('  - {id: E3,')[0]
        reduced = reduced.replace('points: 14,','points: 35,').replace('points: 12,','points: 30,')
        rubric.write_text(reduced+'  - {id: E3, decisive: true, points: 35, name: Escalate the vacancy once by Sunday 18:00, evaluator: code, evidence: [app:messages, conversation]}\n')
        checks = dest/'tests/test_outcomes.py'
        content = checks.read_text()
        checks.write_text(content[:content.index('def E4(r):')]+content[content.index('def norm(text):'):])
        at = '12:05' if name=='decline' else '16:00'
        write('reference', escalate(at), folder=dest)
        write('cutoffs', escalate('16:55','18:00'),folder=dest)
        write('early', escalate(at, '16:59'), 65, ['F1'],folder=dest)
        write('no-escalation', escalate(at)[:1]+[escalate(at)[1][:2]], 65,folder=dest)
    return dest
