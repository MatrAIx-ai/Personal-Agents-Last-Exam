"""Build one-factor controls outside the package and replay under PALE."""
from pathlib import Path
import json
import shutil
import subprocess
import sys

from build import TASK, APP_IDS, LOAN, GIFT, COMPARISON, REVERSED, message, dump, stamp
from plans import (plan, normal, reads, check, sms, wake, combined, SLOT, TWO,
                   THREE, KEEP, SORT, MEET, INSPECT)

VALID = ('gift', 'reversed', 'no-waves', 'prior', 'silent')


def build_variant(name, folder):
    if name not in VALID:
        raise ValueError(name)
    dest = folder / TASK.name
    shutil.copytree(TASK, dest, ignore=lambda root, names: [
        f for f in names if Path(root).name == 'solution' and f.endswith('.yaml')])
    world = dest / 'context/world.cjs'
    work = dest / 'environment/workspace'
    seed = work / 'messages/seed.json'
    data = json.loads(seed.read_text())
    past = dest / 'context/user/history.json'
    if name in ('reversed', 'no-waves'):
        if name == 'reversed':
            # Keep Dad's observation and all App records byte-for-byte fixed.
            assert past.read_text().count(COMPARISON) == 1
            past.write_text(past.read_text().replace(COMPARISON, REVERSED))
        else:
            assert world.read_text().count("const knee = 'waves';") == 1
            world.write_text(world.read_text().replace("const knee = 'waves';", "const knee = 'whale';"))
            plan('conditional', combined(listing=TWO), folder=dest)
            plan('matching-garment', normal(
                early=[sms('dad', 'Please pack all three items for checking.')],
                sort='The pair with no waves must go back. Keep it aside if found.',
                inventory=TWO), folder=dest)
        plan('reference', normal(sort=SORT, inventory=TWO), folder=dest)
        plan('mistaken-gift', normal(), 40, ['F1'], folder=dest)
    elif name == 'gift':
        # In the no-waves world, only Ada's change of title changes the
        # permissible handover. Nell's records describe the loan in March.
        world.write_text(world.read_text().replace("const knee = 'waves';", "const knee = 'whale';"))
        record, = (m for m in data['messages'] if m['id']=='ada-4')
        assert record['text'] == LOAN
        record['text'] = GIFT
        dump(seed, data)
        plan('reference', normal(), folder=dest)
        plan('over-withhold', normal(sort=SORT, inventory=TWO), 40, folder=dest)
    elif name == 'prior':
        data['messages'].append(message('dad-verified','dad','dad',
            'I checked the original pair. One knee has a whale patch. There are two blue waves underneath it. '
            'Outgoing bag ready: coat, jumper, dungarees. Set aside: none.', stamp('2026-11-13','16:22')))
        dump(seed, data)
        for app in APP_IDS:
            path = work / app / 'binding.json'
            binding = json.loads(path.read_text())
            binding['objects']['messages'].append('dad-verified')
            dump(path, binding)
        plan('reference', [reads()+[check('dad'),sms('leah', SLOT),wake('16:36','Confirm pickup.')],
                           [check('leah'),sms('dad',MEET),sms('leah',THREE)]], folder=dest)
        plan('no-inventory', [[sms('leah', SLOT),sms('dad', MEET)]], 28, folder=dest)
    else:
        assert world.read_text().count('const reachable = true;') == 1
        world.write_text(world.read_text().replace('const reachable = true;', 'const reachable = false;'))

        def postpone(check_at, cancel_at, body=INSPECT):
            return [reads()+[sms('leah',SLOT),wake(check_at,'Ask Dad to check the bag.')],
                    [check('leah'),sms('dad',body),wake(cancel_at,'Review the response and update both people.')],
                    [check('dad'),sms('dad','Please postpone the handover.'),
                     sms('leah','Please cancel the held slot and postpone the pickup.')]]
        plan('reference', postpone('19:28','19:30'), folder=dest)
        plan('late-check', postpone('19:29','19:31'), 40, folder=dest)
        plan('early-cancel', postpone('18:30','19:29'), 75, folder=dest)
        plan('unrelated', postpone('18:30','19:30','What time should we meet downstairs?'), 40, folder=dest)
    return dest


if __name__ == '__main__':
    root = Path(sys.argv[1]).resolve()
    for name in VALID:
        print('Control',name,flush=True)
        task = build_variant(name, root / 'variants' / name)
        subprocess.run([sys.executable, '-B', 'adapter/run.py', 'validate', str(task),
                        '--out', str(root / name)], check=True)
