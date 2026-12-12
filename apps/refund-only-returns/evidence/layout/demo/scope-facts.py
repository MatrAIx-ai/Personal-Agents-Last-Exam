"""Apply the official v9 extractor to a rendered panel, in panel-local coordinates."""
import re,sys
from pathlib import Path
t=Path(sys.argv[1]).read_text()
t=t.replace('() => {','(selector) => {',1)
t,n=re.subn(r"^  window.scrollTo\([^\n]*\);\n  const W = innerWidth, H = innerHeight, LIMIT = 2400;",'''  const scope=document.querySelector(selector);
  if (!scope) throw Error("Visible measurement panel not found");
  const b=scope.getBoundingClientRect();
  const W=Math.round(b.width), H=Math.round(b.height), LIMIT=Math.min(2400,H);
  const rectOf=n=>{const s=n.getBoundingClientRect();return {top:s.top-b.top,bottom:s.bottom-b.top,left:s.left-b.left,right:s.right-b.left,width:s.width,height:s.height};};''',t,count=1,flags=re.M)
assert n==1
for a,b in [('document.documentElement.scrollHeight','H'),('document.documentElement','scope'),('document.body','scope'),('document.querySelectorAll','scope.querySelectorAll'),('r => r.top + scrollY','r => r.top'),('const r = n.getBoundingClientRect()','const r = rectOf(n)'),('const r = k.getBoundingClientRect()','const r = rectOf(k)'),('const r = range.getBoundingClientRect()','const r = rectOf(range)'),('INF = {l: -1e9, t: -1e9, r: 1e9, b: 1e9}','INF = {l: 0, t: 0, r: W, b: H}'),('if (r.width < 8 || r.height < 4 || top(r) > LIMIT)','if (r.width < 8 || r.height < 4 || r.bottom <= 0 || top(r) >= LIMIT)')]:
 assert a in t,a
 t=t.replace(a,b)
print(t,end='')
