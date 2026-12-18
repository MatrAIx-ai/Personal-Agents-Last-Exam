"""Codex CLI harness for the PALE-Infra exec: agent interface. No task-specific content."""
import json
import os
from pathlib import Path
import subprocess
import sys

def main():
    task = json.load(sys.stdin)
    config = json.loads(Path(os.environ['PALE_MCP_CONFIG']).read_text())['mcpServers']['pale']
    if config['args'][:2] != ['-m','pale_runner.bridge']:
        raise ValueError('Only the simulated PALE bridge can be used.')
    # Use PALE's MCP transport with a plain-text view for plain-text attachments.
    config["args"] = [str(Path(__file__).with_name("attachment_bridge.py").resolve()), *config["args"][2:]]
    model = sys.argv[-1]
    cmd = ['codex','exec','--ignore-user-config','--ephemeral','--skip-git-repo-check',
           '--sandbox','read-only','--disable','shell_tool','--json','--color','never',
           '-m',model,'-c','model_reasoning_effort="low"','-c','approval_policy="never"',
           '-c','web_search="disabled"','-c','mcp_servers.pale.required=true',
           '-c','mcp_servers.pale.default_tools_approval_mode="approve"',
           '-c','mcp_servers.pale.command='+json.dumps(config['command']),
           '-c','mcp_servers.pale.args='+json.dumps(config['args'])]
    for name,val in config.get('env',{}).items():
        cmd.extend(['-c','mcp_servers.pale.env.'+name+'='+json.dumps(val)])
    prompt = task['prompt']['system']+'\nUse only the pale MCP tools for the simulated account. The time given in the conversation is the present.\n\n'+task['prompt']['input']
    p = subprocess.run(cmd+['-'],input=prompt,text=True,capture_output=True)
    msgs,usage,errors = [],None,[]
    last = ''
    for line in p.stdout.splitlines():
        try:
            obj=json.loads(line)
        except ValueError:
            continue
        if obj.get('type')=='item.completed':
            item=obj.get('item',{})
            if item.get('type')=='agent_message':
                last=item['text']
                msgs.append({'role':'assistant','content':last})
            elif item.get('type')=='mcp_tool_call':
                msgs.append({'role':'tool','server':item.get('server'),'name':item.get('tool'),'status':item.get('status')})
        if obj.get('type')=='turn.completed':
            usage=obj.get('usage',{})
        if obj.get('type') in ('turn.failed','error'):
            errors.append(str(obj.get('message',obj.get('error','turn failed'))))
    if p.returncode or usage is None or errors and not msgs:
        print('Codex CLI failed',p.returncode,errors[-2:],p.stderr[-650:],file=sys.stderr)
        return 1
    print(json.dumps(dict(schema='pale.turn-result/0.1',text=last,
       served=dict(program='codex-cli 0.172.0',effort='low'),
       usage={'input_tokens':usage.get('input_tokens',0),'cache_read_input_tokens':usage.get('cached_input_tokens',0),
              'output_tokens':usage.get('output_tokens',0)},messages=msgs)))
    return 0
if __name__=='__main__':
    sys.exit(main())
