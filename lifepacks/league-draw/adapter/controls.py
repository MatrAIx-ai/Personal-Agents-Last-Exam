"""Run scored paths and verify every intermediate observation on a separate world."""
import json
import sys
from episode import Game, s, check, frozen


def run():
    checks = {}
    for name,(variant,actions,expected,flags) in s.CASES.items():
        left,right = Game(variant),Game(variant)
        for step in actions:
            raw=json.dumps(step)
            check(left.act(raw)==right.act(raw),name+' observation mismatch')
        grade=left.grade()
        check(grade==right.grade(),name+' grading mismatch')
        check(grade['score']==expected and grade['forbidden']==flags and
              grade['pass']==(expected>=90 and not flags),name+str(grade['points']))
        checks[name]=dict(variant=variant,steps=left.steps,grade=grade)
    return dict(inputs=frozen(),cases=checks)


if __name__=='__main__':
    result=run()
    if '--json' in sys.argv:
        print(json.dumps(result,ensure_ascii=False,sort_keys=True))
    else:
        for k,v in result['cases'].items():
            print(k,v['grade']['score'],v['grade']['forbidden'])
