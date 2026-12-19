"""Optional live, quota-consuming smoke test. No benchmark data."""
import json, os, sys
from pathlib import Path
from pale_runner.relay import run_with_tools
def call(name,args):
    if name=='notebook.save':
        assert args=={'code':'MEADOW-713'}
        return {'status':'committed','receipt':'OK-274'}
    assert name=='notebook.ping' and args=={'color':'green'}
    return {'status':'ok','value':'MEADOW-713'}


def main():
    tools=[{'name':'notebook.ping','description':'Look up the test code for a color.',
            'inputSchema':{'type':'object','properties':{'color':{'type':'string'}},'required':['color'],'additionalProperties':False}}]
    tools.append({'name':'notebook.save','description':'Save the code to the current notebook and receive a receipt.', 'read_only':False,
                  'inputSchema':{'type':'object','properties':{'code':{'type':'string'}},'required':['code'],'additionalProperties':False}})
    turn={'schema':'pale.turn/0.1','prompt':{'system':'Use the provided tool to check a test value.',
          'input':'Look up the test code for green with notebook__ping. Then save that code with notebook__save. Reply with the receipt only.'},'tools':[{'name':'notebook__ping'},{'name':'notebook__save'}]}
    res=run_with_tools(lambda config:[sys.executable,str(Path(__file__).resolve().parent/'codex_pale.py'),'--model','gpt-6.2-astra'],json.dumps(turn),tools,call,90)
    print("Connected to PALE MCP",res.asked_for_tools,"exit code",res.returncode)
    if res.returncode: sys.exit(res.returncode)
    if not os.environ.get('PILOT_PREFLIGHT'): assert 'OK-274' in json.loads(res.out)['text']


if __name__ == "__main__":
    main()
