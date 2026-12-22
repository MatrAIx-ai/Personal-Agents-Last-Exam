"""Independent negative control on a disposable copy. Run with repository root and original package as inputs."""
import json,shutil,subprocess,tempfile,sys
from pathlib import Path
repo,p=map(lambda s:Path(s).resolve(),sys.argv[1:3])
def cmd(name,*a):
 return subprocess.check_output(['node',repo/'scripts/lifepack'/f'{name}.cjs',*a],text=True)
with tempfile.TemporaryDirectory() as tmp:
 q=Path(tmp)/p.name
 shutil.copytree(p,q,ignore=shutil.ignore_patterns('demo'))
 t=q/'tasks'/p.name
 path=t/'solution/reference.cjs'
 text=path.read_text()
 short=500000-6*50000
 long=500000+6*100000
 base=short/1000+long/500
 pre=short/2000+long/400
 post=short/2000+long/320
 print(dict(short=short,long=long,base=base,provisional=pre,audited=post))
 for old,new in [('14.29',100*(1-base/pre)),('16.67',100*(pre/base-1)),('30.77',100*(1-base/post)),('44.44',100*(post/base-1))]:
  assert old in text
  text=text.replace(old,f'{new:.2f}')
 assert '200k short and 800k long' in text
 path.write_text(text.replace('200k short and 800k long','200k short and 1100k long'))
 cmd('manifest',q)
 out=Path(tmp)/'control'
 cmd('to-harbor',t,'--out',out)
 log=cmd('local-run',out,'--agent','oracle','--variant','reference')
 result=json.loads(log.split('final reward: ')[-1])
 assert result['score']==25 and result['pass']==0 and result['F1']==0 and result['F2']==0,result
 assert [result['E'+str(i)] for i in range(1,6)]==[10,5,5,5,0]
 print('PASS six Aspen batches wrongly credited',result)
