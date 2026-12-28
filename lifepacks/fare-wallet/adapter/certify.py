"""Recompute all four upper bounds separately from the submitted draw checker."""
from itertools import combinations
import json
import ortools
from ortools.sat.python import cp_model
import scenario as s


def certificate(other,final):
    roster = ('N' if other else 'O')
    rates=s.gross(final)
    model=cp_model.CpModel()
    gain={}
    for day,fares in enumerate(rates):
        excluded = ('O' if other else 'N') if final and 14<=day<21 else roster
        for i,j in combinations(range(15),2):
            pair=s.KEYS[i]+s.KEYS[j]
            if not fares[i]*fares[j] or excluded in pair or pair in 'AB CD EF GH IJ KL MN MO'.split():
                continue
            gain[day,pair]=max(0,fares[i]+fares[j]-990-35*((2*day+i+j)%4))
    x={k:model.new_bool_var(str(k)) for k in gain}
    for day in range(28):
        model.add(sum(v for (d,p),v in x.items() if d==day)==2)
    for pair in sorted({p for d,p in x}):
        model.add(sum(v for (d,p),v in x.items() if p==pair)<=1)
    for rider in s.KEYS:
        days=[sum(v for (d,p),v in x.items() if d==day and rider in p) for day in range(28)]
        for day in range(27):
            model.add(days[day]+days[day+1]<=1)
        for first in range(0,28,7):
            excluded=('O' if other else 'N') if final and first==14 else roster
            model.add(sum(days[first:first+7])==2*int(rider!=excluded))
    witness=s.best(other,final)
    for (d,p),var in x.items():
        model.add_hint(var,int(p in (witness[d][:2],witness[d][2:])))
    model.maximize(sum(x[k]*gain[k] for k in x))
    solver=cp_model.CpSolver()
    solver.parameters.num_search_workers=4
    solver.parameters.max_time_in_seconds=180
    code=solver.solve(model)
    if code!=cp_model.OPTIMAL:
        raise RuntimeError((other,final,solver.status_name(code),solver.objective_value,solver.best_objective_bound))
    lines=[''.join(sorted(p for (d,p),v in x.items() if d==day and solver.value(v))) for day in range(28)]
    result=s.evaluate(lines,other,final)
    gross=sum(map(sum,rates))
    assert gross-result['paid']==solver.objective_value==solver.best_objective_bound
    assert result['paid']==s.evaluate(witness,other,final)['paid']
    return dict(roster='O' if other else 'N',round='redeem' if final else 'quote',solver='CP-SAT',
                ortools=ortools.__version__,status='OPTIMAL',gross=gross,paid=result['paid'],
                saving=int(solver.objective_value),upper_bound=int(solver.best_objective_bound),
                pairs=lines,variables=len(x))


if __name__=='__main__':
    for other in (False,True):
        for final in (False,True):
            print(json.dumps(certificate(other,final)),flush=True)
