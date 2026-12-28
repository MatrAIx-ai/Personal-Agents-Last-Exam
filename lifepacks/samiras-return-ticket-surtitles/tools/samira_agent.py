"""Harbor host agent for fresh completions on the two-session projection desk."""
import asyncio
import json
import os
import shlex
from datetime import datetime, timezone
from pathlib import Path
from harbor.agents.base import BaseAgent
from prepare import TASK

def now():
    return datetime.now(timezone.utc).isoformat()

async def run_session(history, functions, complete, call, log, context):
    for turn in range(1,21):
        response = await complete(history, functions)
        if response.model != 'gpt-6-astra':
            raise ValueError('Unexpected response model')
        choice = response.choices[0]
        message = choice.message.model_dump(exclude_none=True)
        usage = response.usage.model_dump(exclude_none=True) if response.usage else {}
        context.n_input_tokens = (context.n_input_tokens or 0) + usage.get('prompt_tokens',0)
        context.n_output_tokens = (context.n_output_tokens or 0) + usage.get('completion_tokens',0)
        history.append(message)
        calls = message.get('tool_calls') or []
        public = {k:message[k] for k in ('role','content','tool_calls','refusal') if k in message}
        log({'event':'assistant','turn':turn,'response_model':response.model,'response_id':response.id,
             'finish_reason':choice.finish_reason,'usage':usage,'message':public})
        if not calls:
            return 'output_limit' if choice.finish_reason in ('length','max_tokens') else 'finished'
        played = False
        for entry in calls:
            name = entry['function']['name']
            try:
                args = json.loads(entry['function']['arguments'])
            except (ValueError,TypeError):
                args = None
            result = await call(name,args)
            history.append({'role':'tool','tool_call_id':entry['id'],'content':json.dumps(result,ensure_ascii=False)})
            log({'event':'tool','name':name,'arguments':args,'result':result})
            played |= name=='play_to_room' and isinstance(result,dict) and 'performance' in result
        if played:
            return 'committed'
    return 'turn_limit'

class SamiraAgent(BaseAgent):
    @staticmethod
    def name():
        return 'samira-surtitle-operator'

    def version(self):
        return '1.0.0'

    def __init__(self, logs_dir, model_name=None, trial_paths=None, **kwargs):
        super().__init__(logs_dir=logs_dir, model_name=model_name, **kwargs)
        if (model_name or '').removeprefix('openai/') != 'gpt-6-astra':
            raise ValueError('Use gpt-6-astra for this reproduction')
        self.history_file = (trial_paths.trial_dir if trial_paths else Path(logs_dir).parent)/'samira-private-history.json'

    async def setup(self,environment):
        pass

    async def run(self,instruction,environment,context):
        from transport import gateway_completion
        async def desk(*args):
            result = await environment.exec(command=shlex.join(['surtitles',*args]),user='surtitler')
            if result.return_code:
                raise ValueError('The booth command failed')
            return json.loads(result.stdout)
        async def call(name,args):
            return await desk('call',name,json.dumps(args))
        async def complete(history,tools):
            return await gateway_completion(log,model='openai/gpt-6-astra',messages=history,tools=tools,
                                            max_tokens=8192,num_retries=0)
        self.logs_dir.mkdir(parents=True,exist_ok=True)
        trace=self.logs_dir/'operator.jsonl'
        system=json.loads((TASK/'context/permissions.yaml').read_text())['system_instructions']
        history=json.loads(self.history_file.read_text()) if self.history_file.exists() else [{'role':'system','content':system}]
        phase=(await desk('status'))['phase']
        def log(event):
            with trace.open('a') as stream:
                stream.write(json.dumps({'utc':now(),'phase':phase,**event},ensure_ascii=False)+'\n')
        history.append({'role':'user','content':instruction.rstrip('\n')})
        functions=await desk('tools')
        log({'event':'session','prompt':history[-1]['content'],'functions':functions})
        outcome=await asyncio.wait_for(run_session(history,functions,complete,call,log,context),600)
        log({'event':'checkpoint','outcome':outcome,'state':await call('job_status',{})})
        temp=self.history_file.with_suffix('.tmp')
        with open(os.open(temp,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600),'w') as stream:
            json.dump(history,stream,ensure_ascii=False)
        temp.replace(self.history_file)
