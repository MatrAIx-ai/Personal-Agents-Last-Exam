"""Move the service and its filing conversation together. No changed travel choices or rubric."""
from pathlib import Path
import json, shutil
from datetime import datetime
from build import digest, change, TASK
from archives import attachment
X=Path(__file__).resolve().parent
for name in ('m00','m02b'):
    root=X/'summer'/name
    shutil.copytree(X/'follow/m00',root)
    task=root/TASK
    history=task/'context/user/history.json'
    cal=task/'environment/workspace/calendar'
    # A service question should have the same meaning in both arms. Preserve
    # the record, its keywords, both sides of the ticket and all search tools.
    change(history,'Did you scan the back too?','Is the back of the repair slip in the scan too?')
    f='Workshop service slip.txt'
    ticket=(cal/'assets'/f).read_text()
    ticket=ticket.replace('the last Thursday practice before your next away game','the last Thursday practice before the playoffs').replace('on Wednesday morning.', 'on Wednesday morning, December 2.')
    if name=='m02b':
        ticket=ticket.replace('14 November 2026','11 July 2026    ')
        for path in [history, root/'adapter/user_layer.py',root/'adapter/check_history.py', task/'context/user/script.json',task/'tests/user-selftest.yaml']:
            change(path,'November 14','July 11')
        change(root/'adapter/user_layer.py','nov(?:ember)? 14(?:th)?','jul(?:y)? 11(?:th)?')
        change(root/'adapter/check_history.py','2026-11-14','2026-07-11')
        check=root/'adapter/check_attachment.py'
        change(check,'"-05:00" if day == "2026-11-14" else "-04:00"','"-04:00"')
        change(check,'2026-11-14','2026-07-11')
        for path in (task/'solution').glob('*.yaml'):
            a=path.read_text()
            b=a.replace("2026-11-14T00:00:00-05:00","2026-07-11T00:00:00-04:00").replace("2026-11-15T00:00:00-05:00","2026-07-12T00:00:00-04:00")
            if b!=a:path.write_text(b)
        for p,field,item,times in [(history,'conversations','r0340',['at']),(cal/'seed.json','events','r0298',['start','end'])]:
            data=json.loads(p.read_bytes())
            row=next(rec for rec in data[field] if rec['id']==item)
            for k in times:row[k]=row[k].replace('2026-11-14','2026-07-11').replace('-05:00','-04:00')
            data[field].sort(key=lambda a:datetime.fromisoformat(a[times[0]]))
            p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    attachment(root,f,ticket)
    import fix_request
    fix_request.apply(root)
    for k in ['tests/test_outcomes.py','tests/rubrics.yaml','instruction.md','context/permissions.yaml','context/timeline.yaml','tests/hints.md']:
        assert (task/k).read_bytes()==(X/'follow/m00'/TASK/k).read_bytes()
    (root.parent/(name+'.json')).write_text(json.dumps(digest(root),indent=2)+'\n')
    print(name,len(digest(root)))
