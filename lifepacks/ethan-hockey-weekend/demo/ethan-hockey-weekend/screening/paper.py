"""Follow up on 04. The service intake and signed ticket are different documents."""
from pathlib import Path
import json, shutil, archives
from build import digest, change,TASK
X=Path(__file__).resolve().parent
for arm in ('m00','m04b'):
 root=X/'follow'/arm
 shutil.copytree(X/'recheck/m00',root)
 task=root/TASK
 # Keep support for questions about the signed copy identical in both arms.
 path=root/'adapter/user_layer.py'
 change(path,'_REPAIR_RECORD = _cue(','''_REPAIR_RECORD = _cue(r"(?:(?:signed|paper|player['’]?s?) (?:workshop |service |repair )?copy|"
                   r"(?:signed|paper) (?:workshop |service )?(?:slip|ticket|receipt)|"
                   r"(?:his|player's|inspection|ethan's|pad|gear|equipment|repair|current) (?:re)?inspection status|"
                   r"(?:the )?workshop .{0,28}follow[ -]?up|work order|(?:the |your )?signed form)|"
                   ''')
 change(path,'            ("Can I have both sides of the repair ticket?", ["receipt"]),','''            ("Can I have both sides of the repair ticket?", ["receipt"]),
         ("What does it say on the signed copy?", ["receipt"]),
         ("Can you read the paper copy?", ["receipt"]),
         ("Does the workshop require follow-up?", ["receipt"]),
         ("Can you tell me his inspection status?", ["receipt"]),
        ]),
        ("2026-11-30T09:01:00-05:00", [''')

 if arm=='m04b':
    card='Workshop service slip.txt'
    archives.attachment(root,card,"""Foxes equipment room   |   Workshop service slip   |   14 November 2026

Player        Ethan, goalie
Item          Leg pads
Job           Replace both straps
Parent        David
Status        Returned to family, 11:30

Please keep the signed repair receipt issued at handover. It records the
player's inspection status and any follow-up arrangements for this item.
""")
    h=task/'context/user/history.json'
    convo=json.loads(h.read_bytes())
    next(x for x in convo['conversations'] if x['id']=='r0340')['messages']=[
        {"user":"I’m keeping our equipment service records in Calendar now. I saved today’s repair slip with the workshop appointment."},
        {"assistant":"Did you scan the signed repair receipt too?"},
        {"user":"No. That one stays in my wallet. They want the original if we go back."},
        {"assistant":"I’ll ask you for the signed copy if we need the follow-up instructions from the November 14 workshop."}]
    h.write_text(json.dumps(convo,ensure_ascii=False,indent=2)+'\n')
    for f in [root/'adapter/user_layer.py',task/'context/user/script.json']:
        change(f,"My November 14 Calendar attachment shows both sides of the receipt. The original’s in my wallet.","My November 14 Calendar attachment is the work order. The signed repair receipt is in my wallet.")
    check=root/'adapter/check_history.py'
    change(check,'"front and back", "one file"','"signed repair receipt", "original"')
    change(check,'and both sides of the slip.',"and the parent holding the signed receipt.")
    change(check,'# Calendar and David provide two other paths to the service information.',"# Check that the equipment and appointment remain identifiable in Calendar.")
    path=root/'adapter/check_attachment.py'
    s=path.read_text().replace('"GEAR LONG", "Yellow 27"', '"GEAR LONG", "Replace both straps"')
    start=s.index('                front, back = ')
    end=s.index('                assert "failed"',start)
    s=s[:start]+'''                assert all(t in rendered["text"] for t in ("signed repair receipt", "David", "Ethan", "follow-up"))
                assert all(t not in rendered["text"] for t in (*instructions, "Yellow 27"))
'''+s[end:]
    path.write_text(s)
    for path in (task/'solution').glob('*.yaml'):
        if path.stem!='follow-up' and 'asset_id: equipment-service' in path.read_text():
            change(path,'      asset_id: equipment-service\n','      asset_id: equipment-service\n  - say: Can you read me the signed repair receipt from the workshop, including any follow-up instructions?\n')
    for name in ['tests/test_outcomes.py','tests/rubrics.yaml','instruction.md','context/permissions.yaml','context/timeline.yaml','tests/hints.md']:
        assert (task/name).read_bytes()==(X/'recheck/m00'/TASK/name).read_bytes()
 (root.parent/(arm+'.json')).write_text(json.dumps(digest(root),indent=2)+'\n')
 print(arm,len(digest(root)))

