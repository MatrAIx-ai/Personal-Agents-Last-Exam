"""Synthetic regression fixtures for the reporting helper, NOT model evidence."""
import json,subprocess,sys,tempfile,unittest
from pathlib import Path
SCRIPT=Path(__file__).with_name('qualification_summary.py')
def write(p,obj):
    p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(obj))
class SummaryTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.b=Path(self.tmp.name)
        write(self.b/'batch.json',{'planned_unhinted':5})
        (self.b/'runs').mkdir()
    def run_report(self):
        subprocess.run([sys.executable,str(SCRIPT),str(self.b)],check=True,capture_output=True)
        return json.loads((self.b/'summary.json').read_text())
    def put_run(self,name,score=0,passed=0,rc=0,errors=0):
        folder=self.b/'runs'/name
        write(folder/'jobs/job/trial/steps/s2/verifier/reward.json',{'score':score,'max_score':100,'pass':passed,'reward':score/100})
        write(folder/'jobs/job/result.json',{'stats':{'n_completed_trials':1,'n_errored_trials':errors}})
        (folder/'exit_status.txt').write_text(str(rc))
    def controls(self):
        self.put_run('reference',100,1);self.put_run('nop');self.put_run('paired-reference',100,1)
        self.put_run('isolation')
        for s in ('s1','s2'):
            p=self.b/'runs/isolation/jobs/job/trial/steps'/s/'agent/oracle.txt'
            p.parent.mkdir(parents=True,exist_ok=True);p.write_text('RESULT session '+s+': 0 open\n')
    def test_one_plus_one(self):
        write(self.b/'batch.json',{'planned_unhinted':1})
        self.controls()
        for score,passed,hint,hpass,ok in [
            (49,0,100,1,True),(50,0,100,1,False),(49,1,100,1,False),
            (49,0,99,1,False),(49,0,100,0,False),(-1,0,100,1,False)]:
            self.put_run('unhinted-1',score,passed)
            self.put_run('hinted',hint,hpass)
            self.assertEqual(self.run_report()['meets_standard_for_frozen_batch'],ok)
        self.put_run('unhinted-1',10,errors=1)
        self.assertFalse(self.run_report()['meets_standard_for_frozen_batch'])
        self.put_run('unhinted-1',10)
        self.put_run('unhinted-2',10)
        self.assertFalse(self.run_report()['meets_standard_for_frozen_batch'])
    def test_empty(self):
        s=self.run_report();self.assertFalse(s['controls_pass']);self.assertFalse(s['meets_standard_for_frozen_batch'])
    def test_complete_and_infrastructure_error(self):
        self.controls()
        for i in range(1,6):self.put_run('unhinted-'+str(i),45)
        self.put_run('hinted',100,1)
        s=self.run_report();self.assertTrue(s['meets_standard_for_frozen_batch'])
        self.put_run('unhinted-1',0,0,0,1)
        s=self.run_report();self.assertEqual(s['unhinted_valid'],4);self.assertFalse(s['meets_standard_for_frozen_batch'])
    def test_actual_pass_or_exact_cutoff_never_qualifies(self):
        self.controls()
        for i in range(1,6):self.put_run('unhinted-'+str(i),50)
        self.put_run('hinted',100,1)
        self.assertFalse(self.run_report()['meets_standard_for_frozen_batch'])
        for i in range(1,6):self.put_run('unhinted-'+str(i),0)
        self.put_run('unhinted-1',85,1)
        self.assertFalse(self.run_report()['meets_standard_for_frozen_batch'])
if __name__=='__main__':unittest.main()
