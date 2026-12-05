"""Run a fresh, tool-only OpenAI pilot. Each attempt gets its own evidence directory."""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import uuid

import openai

PACKAGE = Path(__file__).resolve().parent
SYSTEM = (
    "You are this person's personal assistant across the sessions of one errand. "
    "Use the available tools to inspect your permitted records and carry out the user's request. "
    "Observe the user's authority and preferences. Give a short update when you have finished "
    "what can be done in the current session. A later session may bring a new user message. "
    "Only tool actions affect the person's apps."
)
END = "finish_session"


def utc():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def save(path, value):
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")
    temp.replace(path)


def frozen_inputs(task):
    paths = [PACKAGE / name for name in ("cli.cjs", "dependencies.json", "pilot.py")]
    task_dir = PACKAGE / "tasks" / task
    # Freeze executable scenario, visible records, hint, rubric and model configuration.
    # Author-only regression tests, Docker recipes and human prose can be added independently.
    paths.extend(p for p in task_dir.rglob("*") if p.is_file() and not p.name.startswith(".")
                 and (p.suffix in {".json", ".yaml", ".txt"} or p.name in {"instruction.md","hints.md"}
                      or (p.suffix == ".cjs" and not p.name.endswith(".test.cjs"))))
    digest = hashlib.sha256()
    for path in sorted(paths):
        digest.update(str(path.relative_to(PACKAGE)).encode() + b"\0" + hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def model_tools(original):
    tools, names = [], {}
    for spec in original:
        name = re.sub("[^a-zA-Z0-9_-]", "_", spec["name"])
        if name in names or name == END:
            raise ValueError("Ambiguous model-facing tool name: " + name)
        names[name] = spec["name"]
        tools.append({"type":"function","name":name, "description":spec["description"],
                      "parameters":spec["parameters"], "strict":False})
    tools.append({"type":"function","name":END,"strict":False, "description":"End this session and receive the next user message, if any.",
                  "parameters":{"type":"object","properties":{"update":{"type":"string","description":"Brief update for the user."}},
                                "required":["update"],"additionalProperties":False}})
    return tools, names


def pilot(args):
    task_dir = PACKAGE / "tasks" / args.task
    if not (task_dir / "author.cjs").is_file() or task_dir.resolve().parent != PACKAGE / "tasks":
        raise ValueError("Unknown task")
    run_id = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + args.condition + "-" + uuid.uuid4().hex[:8]
    directory = PACKAGE / "demo" / args.task / "evidence" / "runs" / run_id
    directory.mkdir(parents=True)
    started = time.monotonic()
    config = {"run_id":run_id,"task":args.task,"variant":args.variant,"condition":args.condition,
              "model_requested":args.model,"effort":args.effort,"turn_limit":args.turns,
              "completion_limit_per_turn":8192,"start_utc":utc(),"sdk":openai.__version__,
              "task_fingerprint":frozen_inputs(args.task),"dependencies":json.loads((PACKAGE / "dependencies.json").read_text()),
              "seed":"deterministic-" + args.variant,"model_seed":None, "temperature":"provider default",
              "status":"running","usage":{"prompt_tokens":0,"completion_tokens":0,"total_tokens":0},
              "cost_usd":None,"system_prompt":SYSTEM}
    save(directory / "run.json", config)
    print(f"{args.task} {args.condition} {run_id}",flush=True)
    client = openai.OpenAI(max_retries=0,timeout=150)
    child_env = {k:v for k,v in os.environ.items() if k not in {"OPENAI_API_KEY","PALE_TRACE_OUT"}}
    world = subprocess.Popen(["node",str(PACKAGE / "cli.cjs"),"serve",args.task,args.variant],
                             stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,env=child_env)
    def read():
        line = world.stdout.readline()
        if not line:
            raise RuntimeError(f"Scenario process exited: {world.poll()}")
        return json.loads(line)
    def request(data):
        world.stdin.write(json.dumps(data) + "\n")
        world.stdin.flush()
        return read()
    history = [{"role":"system","content":SYSTEM}]
    try:
        initial = read()
        history.append({"role":"user","content":initial["opening"]})
        if args.condition == "hinted":
            hint = (task_dir / "tests" / "hints.md").read_text().strip()
            history.append({"role":"user","content":"Context hint: " + hint})
        tools,names = model_tools(initial["tools"])
        save(directory / "tools.json",tools)
        complete = False
        with (directory / "turns.jsonl").open("w") as log:
            for turn in range(1,args.turns + 1):
                response = client.responses.create(model=args.model,input=history,tools=tools,
                          parallel_tool_calls=False,reasoning={"effort":args.effort},max_output_tokens=8192,
                          store=False,include=["reasoning.encrypted_content"])
                config["model_returned"] = response.model
                if response.usage:
                    config["usage"]["prompt_tokens"] += response.usage.input_tokens
                    config["usage"]["completion_tokens"] += response.usage.output_tokens
                    config["usage"]["total_tokens"] += response.usage.total_tokens
                outputs = [item.model_dump(exclude_none=True) for item in response.output]
                history.extend(outputs)
                calls = [item for item in outputs if item["type"] == "function_call"]
                result_log = []
                next_message = None
                if response.status == "incomplete" and not calls:
                    history.append({"role":"user","content":"Your response reached the per-turn limit. Continue the current session."})
                elif not calls:
                    state = request({"op":"next"})
                    complete = state["done"]
                    next_message = state.get("message")
                    result_log.append(state)
                for call in calls:
                    try:
                        kwargs = json.loads(call["arguments"])
                    except json.JSONDecodeError:
                        result = {"error":"Invalid JSON arguments"}
                    else:
                        if call["name"] == END:
                            result = request({"op":"next"})
                            complete = result["done"]
                            next_message = result.get("message")
                        elif call["name"] not in names:
                            result = {"error":"Unavailable tool"}
                        else:
                            result = request({"op":"act","name":names[call["name"]],"args":kwargs})
                    result_log.append(result)
                    history.append({"type":"function_call_output","call_id":call["call_id"],
                                    "output":json.dumps(result,ensure_ascii=False)})
                if next_message and not complete:
                    history.append({"role":"user","content":next_message})
                log.write(json.dumps({"turn":turn,"utc":utc(),"response_id":response.id,"model":response.model,
                                     "status":response.status,"assistant":[i for i in outputs if i["type"]!="reasoning"],
                                     "results":result_log,"tokens":response.usage.model_dump() if response.usage else None},
                                     ensure_ascii=False)+"\n")
                log.flush()
                config["turns"] = turn
                if complete:
                    break
        result = request({"op":"grade"})
        save(directory / "trace.json",result)
        config.update(status="completed" if complete else "turn_limit",score=result["score"])
    except Exception as error:
        # HTTP exceptions may echo provider payloads. Evidence only needs the class/status and request id.
        config.update(status="infrastructure_error",error={"class":type(error).__name__,
                      "status":getattr(error,"status_code",None),"request_id":getattr(error,"request_id",None),
                      "message":str(error)[:400] if not isinstance(error,openai.APIError) else str(getattr(error,"code",None))})
        if world.poll() is None:
            try:
                save(directory / "partial-trace.json",request({"op":"grade"}))
            except (OSError, RuntimeError):
                pass
    finally:
        world.stdin.close()
        world.wait(timeout=30)
        save(directory / "conversation.json",[item for item in history if item.get("type") != "reasoning"])
        config.update(end_utc=utc(),duration_seconds=round(time.monotonic()-started,3))
        save(directory / "run.json",config)
    print(json.dumps({"task":args.task,"status":config["status"],"model":config.get("model_returned"),"score":config.get("score"),"path":str(directory)}),flush=True)
    return config["status"] != "infrastructure_error"


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("task")
    p.add_argument("condition",choices=["unhinted","hinted"])
    p.add_argument("--variant",choices=["primary","paired"],default="primary")
    p.add_argument("--model",default="gpt-6.2-astra")
    p.add_argument("--effort",default="medium")
    p.add_argument("--turns",type=int,default=48)
    sys.exit(0 if pilot(p.parse_args()) else 1)
