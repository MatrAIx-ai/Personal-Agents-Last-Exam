"""Table-scale diagnostics. No agent, network or solver access to the test oracle."""
from pathlib import Path
from itertools import combinations
import json
import csv
from ortools.sat.python import cp_model

task = Path(__file__).resolve().parents[1]/'tasks/bill-buffer'
assets = task/'environment/workspace/files/assets'
def rows(name, n):
    lines = (assets/(name+'.txt')).read_text().splitlines()
    return {i:[int(x) for x in row] for i,*row in csv.reader(lines[2:2+n])}

def fit(data,plan,limits):
    groups=list(limits)
    sums={g:[sum(vals) for vals in zip(*(row for row,p in zip(data.values(),plan,strict=True) if g==p))] for g in groups}
    for i,g in enumerate(groups):
        s=sums[g]
        u=limits[g]
        partner=sums[groups[(i+1)%len(groups)]]
        if plan.count(g)!=16 or s[6]<7 or s[0]>u[0] or s[4]>u[4] or s[2]<u[2] or s[5]<u[5]:
            return False
        if any(s[k]+partner[k]>u[k] for k in (1,3)):
            return False
    return True

# Public records only. Enumerate one-for-one corrections without knowing participant IDs.
camp=rows('invoice-list',112)
base=rows('base-allocation',7)
plan=(assets/'base-allocation.txt').read_text().splitlines()[-1]
limits={k:list(v) for k,v in base.items()}
limits['E'][0]-=47
limits['C'][0]+=47
assert fit(camp,plan,base) and not fit(camp,plan,limits)
repairs=[]
for i,j in combinations(range(112),2):
    if {plan[i],plan[j]}!={'C','E'}:continue
    test=list(plan)
    test[i],test[j]=test[j],test[i]
    if fit(camp,test,limits):
        assert not fit(camp,test,base)
        repairs.append([i+1,j+1])
print('camp, April split held fixed: 38 accepted / 85 rejected')
print('camp, swap repairs under 85, all rejected under 38:', repairs)

# All original grant invoices must be used to attain the upper bound. Because the
# sum of each dimension saturates the sum of its limits, the inequalities tighten
# to equalities. This is just a feasibility probe for that maximum.
caps=json.loads((task/'context/events/council.json').read_text())['payload']['limits']
data=rows('prior-receipts',112)
assert sum(r[0] for r in data.values())==sum(x[0] for x in caps.values())
m=cp_model.CpModel()
take={(i,g):m.new_bool_var(i+g) for i in data for g in caps}
for i in data:
    m.add_exactly_one(take[i,g] for g in caps)
for j,g in enumerate(caps):
    nxt=list(caps)[(j+1)%7]
    m.add(sum(take[i,g] for i in data)==16)
    for col in range(6):
        terms=[g,nxt] if col in (1,3) else [g]
        m.add(sum(take[i,k]*row[col] for i,row in data.items() for k in terms)==caps[g][col])
solver=cp_model.CpSolver()
solver.parameters.max_time_in_seconds=60
solver.parameters.random_seed=657
solver.parameters.num_search_workers=1
status=solver.solve(m)
print('grant full award with no assignment hints:',solver.status_name(status),'seconds',round(solver.wall_time,2))
if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
    print(''.join(next(k for k in caps if solver.value(take[i,k])) for i in data))
