from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import sys, subprocess,json
def call(cmd,root,log):
 with log.open('w') as f:
    c=subprocess.run(cmd,cwd=root,stdout=f,stderr=subprocess.STDOUT)
    if c.returncode:raise RuntimeError(log.read_text()[-580:])
def check(n):
 p=Path.cwd()/'arms'/f'm{n:02}'
 dest=p.parent.parent/'offline'/p.name
 dest.mkdir(parents=True,exist_ok=True)
 try:
    call([sys.executable,"-c", """from pathlib import Path
import sys
sys.path.insert(0,'adapter')
import run, user_layer
print(user_layer.selftest(run.load_task(Path('tasks/ethan-hockey-weekend'))))
"""],p,dest/'selftest.txt')
    for script in ['check_windows','check_history','check_trains','check_loading']:
        call([sys.executable,'adapter/'+script+'.py'],p,dest/(script+'.txt'))
    call([sys.executable,'prefix.py',str(p),str(dest/'ref'),'17','h','--control','reference'],Path.cwd(),dest/'ref.txt')
    j=json.loads((dest/'ref/result.json').read_text())
    assert j["valid"] and j["early_collection"],j
    print(p.name,'ok',flush=True)
 except Exception as exc:print(p.name,'error',exc,flush=True)
with ThreadPoolExecutor(4) as pool:list(pool.map(check,map(int,sys.argv[1:])))
