"""Run the duet Responses session against the real two-step Harbor Docker task.

Use from <LifePack>/harbor_validation/. The protected service generates the
opening, including the single optional source hint. Only the host contacts the
provider. No network or workspace access is exposed to the model in the task.
"""
from __future__ import annotations

import argparse
import asyncio
import copy
import importlib.metadata
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import time
import urllib.error

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "authoring"), str(ROOT / "host")]
import run_batch as rb
import fixtures
import build
from verifier import verify as verify_snapshot
from harbor.agents.base import BaseAgent

sys.modules["duet_live_adapter"] = sys.modules[__name__]
JOBS = {}
VERSION = "1.0.1"
MODEL = "gpt-6-astra"
STAGES = [("main",False), ("main",True), ("alternate",False), ("alternate",True)]


def require(value, reason):
    if not value:
        raise RuntimeError(reason)


def stage_name(row):
    return row["history"] + str(int(row["hinted"]))


def path_hashes(path):
    return {p.relative_to(path).as_posix(): build.sha(p)
            for p in sorted(path.rglob("*")) if p.is_file()}


def prepare(stage, vendor):
    stage.mkdir(parents=True, exist_ok=False)
    for h, hint in STAGES:
        build.build(stage / (h + str(int(hint))), vendor, history=h, hinted=hint)


def check_stage(stage, row, sources):
    spec = rb.read(stage / "build.json")
    files = path_hashes(stage)
    files.pop("build.json")
    require(files == spec["staged"] and spec["sources"] == sources
            and spec["official_revision"] == build.UPSTREAM and spec["adapter"] == build.ADAPTER
            and spec["history"] == row["history"] and spec["hinted"] == row["hinted"]
            and spec["scenario"] == row["scenario"], "Inconsistent staged task")
    return spec


def snapshot(stage, jobs):
    version = importlib.metadata.version("harbor")
    require(version == "0.27.0" and rb.CONFIG["model"] == MODEL
            and rb.CONFIG["effort"] == "high" and rb.CONFIG["retries"] == 0
            and rb.CONFIG["endpoint"] == "https://api.openai.com/v1/responses",
            "Unexpected runtime or inference settings")
    inputs = {rel.as_posix(): rb.sha(data) for rel, data in rb.inputs(ROOT)}
    # This revision is a new Harbor-only study. Freeze the new task and its
    # controls without requiring a separate metered host batch as a prerequisite.
    require(rb.CONFIG["version"] == VERSION and fixtures.SCHEMA == "duet-practice/" + VERSION
            and len(rb.PLAN) == 8 and sum(r["hinted"] for r in rb.PLAN) == 2
            and rb.CONFIG["turns_per_session"] == 40 and rb.CONFIG["max_output_tokens"] == 8192,
            "Unexpected task or rollout protocol")
    require("F1" in rb.read(rb.TASK/"tests/rubrics.yaml")["forbidden"], "Missing recording authorization rule")
    sources = build.sources()
    stages = {}
    for h, hint in STAGES:
        row = rb.spec(h, hint)
        folder = stage / stage_name(row)
        check_stage(folder, row, sources)
        stages[folder.name] = build.sha(folder / "build.json")
    docker = subprocess.check_output(["docker", "version", "--format", "{{.Server.Version}}"], text=True)
    return dict(model_config=rb.CONFIG, plan=rb.PLAN, hint=fixtures.HINT, sources=sources, inputs=inputs,
                stages=stages, host_sha256=build.sha(Path(__file__)), version=VERSION,
                runtime=build.ADAPTER, harbor=version, docker=docker.strip(), python=sys.version,
                upstream=build.UPSTREAM, simultaneous_jobs=jobs,
                design="Eight fixed real-model runs, no score-dependent continuation, no retries.",
                accounting="All six valid unhinted scores count. Report both hinted results separately.",
                isolation="Each independent job has two consecutive Harbor steps and a fresh actor session per step.")


class PublicDuet:
    """Public CLI projection for the unmodified synchronous host session."""
    def __init__(self, env, loop):
        self.env, self.loop = env, loop
        self.schemas = self.cli("schemas")
        self.current = self.cli("observe")
        require(not self.finished and self.current["session"] in (0, 1), "Invalid session opening")

    def cli(self, *args):
        command = shlex.join(("/usr/local/bin/duet", *args))
        event = self.env.exec(command=command, user="agent", timeout_sec=90)
        result = asyncio.run_coroutine_threadsafe(event, self.loop).result(timeout=100)
        require(result.return_code == 0, "The public duet service failed")
        return json.loads(result.stdout)

    @property
    def now(self):
        return self.current["now"]

    @property
    def finished(self):
        return self.current["closed"]

    def tools(self):
        return copy.deepcopy(self.schemas)

    def open(self):
        return copy.deepcopy(self.current)

    def call(self, name, arguments):
        value = self.cli("tool", name, json.dumps(arguments, ensure_ascii=False))
        require(isinstance(value, dict) and type(value.get("ok")) is bool, "Bad public service result")
        self.current = self.cli("observe")
        return value


class DuetResponses(BaseAgent):
    @staticmethod
    def name():
        return "duet-responses"

    def version(self):
        return VERSION

    def __init__(self, logs_dir, model_name=None, *, attempt_id, **kwargs):
        super().__init__(logs_dir=logs_dir, model_name=model_name, **kwargs)
        require(model_name == MODEL and attempt_id in JOBS, "Unexpected job")
        self.attempt_id = attempt_id

    async def setup(self, environment):
        pass

    async def run(self, instruction, environment, context):
        target, report, post, seen = JOBS[self.attempt_id]
        loop = asyncio.get_running_loop()
        facade = await asyncio.to_thread(PublicDuet, environment, loop)
        opening = facade.open()
        step = opening["session"]
        expected = fixtures.REQUESTS[step]
        if report["hinted"] and step == 0:
            expected += "\n\n" + fixtures.HINT
        require(opening["request"] == expected == instruction.strip()
                and step == len(report["stop_reasons"]), "Wrong opening or session order")
        rb.save(target / f"opening-{step}.json", opening)
        rb.save(target / f"schemas-{step}.json", facade.tools())
        prior = len(report["responses"])
        try:
            # The staged service already appends the hint when configured to do so.
            reason = await asyncio.to_thread(rb.session, facade, False, post,
                                             target / f"session-{step}", seen, report)
            report["stop_reasons"].append(reason)
        except Exception as exc:
            report["adapter_error"] = type(exc).__name__
            if isinstance(exc, urllib.error.HTTPError):
                report["http_status"] = exc.code
                exc.close()
            raise
        finally:
            rb.save(target / "result.json", report)
        rows = report["responses"][prior:]
        context.n_input_tokens = sum(r["usage"]["input_tokens"] for r in rows)
        context.n_output_tokens = sum(r["usage"]["output_tokens"] for r in rows)
        context.n_cache_tokens = sum(r["usage"]["input_tokens_details"]["cached_tokens"] for r in rows)
        context.metadata = dict(adapter=self.name(), version=VERSION, step=step, requests=len(rows),
                                mode=report["mode"], stop_reason=reason, effort=rb.CONFIG["effort"])


def check_job(target, row):
    result = rb.read(target / "harbor/job-result.json")
    stats = result["stats"]
    require(result["n_total_trials"] == 1 and stats["n_completed_trials"] == 1 and not any(
        stats.get(k, 0) for k in ("n_errored_trials", "n_cancelled_trials", "n_retries")), "Invalid job")
    journal = []
    for index, name in enumerate(build.STEPS):
        step = target / "harbor" / name
        packet = rb.read(step / "duet-snapshot.json")
        require(not packet["forced_closures"] and packet["session"] == index
                and packet["history"] == row["history"] and packet["scenario"] == row["scenario"]
                and rb.read(step / "session-open.json")["session"] == index
                and rb.read(step / "opening.json") == rb.read(target / f"opening-{index}.json"),
                "Invalid Harbor step")
        state = packet["state"]
        grade = verify_snapshot(packet)
        require(state == rb.read(target / f"state-{index}.json") and grade == rb.read(step / "outcome.json")
                and rb.read(step / "reward.json") == dict(reward=grade["points"]/100, full_success=int(grade["full_pass"])),
                "Grader discrepancy")
        for turn in sorted((target / f"session-{index}").glob("[0-9][0-9].json")):
            for action in rb.read(turn)["actions"]:
                if action["name"] and isinstance(action["arguments"], dict):
                    journal.append({k:action[k] for k in ("at","name","arguments","result")} | {"session":index})
        controller = target / f"session-{index}/controller.json"
        if controller.exists():
            record = rb.read(controller)
            journal.append(dict(session=index, name="finish", at=record["at"], result=record["result"],
                                arguments={"message":"[Controller ended session at budget.]"}))
        require(journal == state["journal"] and rb.read(step / "verified.json")["replay"],
                "The host trace differs from the Harbor action journal")
    return grade


def collect(job, target, row):
    folder = target / "harbor"
    folder.mkdir()
    shutil.copyfile(job / "result.json",folder / "job-result.json")
    steps, = job.glob("*/steps")
    for index, name in enumerate(build.STEPS):
        dest = folder / name
        dest.mkdir()
        for file in ("artifacts/duet-snapshot.json", "verifier/outcome.json", "verifier/verified.json",
                     "verifier/reward.json", "agent/session-open.json", "agent/opening.json"):
            shutil.copyfile(steps / name / file, dest / Path(file).name)
        rb.save(target / f"state-{index}.json", rb.read(dest / "duet-snapshot.json")["state"])
    return check_job(target, row)


def replay_from(source):
    paths = iter(sorted(source.glob("session-*/[0-9][0-9].json")))
    def replay(payload):
        turn = rb.read(next(paths))
        require(turn["request"] == payload, "Host request differs from the recorded task inputs")
        return turn["response"]
    return replay


async def run_one(row, stage, output, work, live_post, contract):
    from harbor.job import Job
    from harbor.models.job.config import JobConfig
    name = row["id"]
    target = output / name
    target.mkdir()
    folder = stage / stage_name(row)
    spec = check_stage(folder, row, contract["sources"])
    require(build.sha(folder / "build.json") == contract["stages"][folder.name], "Build changed")
    rb.save(target / "build.json",spec)
    mode = "live" if live_post else "recorded-responses-smoke"
    report = dict(**row, started_utc=rb.utc(), mode=mode, valid=False, stop_reasons=[], responses=[])
    rb.save(target / "result.json", report)
    start = time.monotonic()
    post = live_post or replay_from(ROOT / "demo/duet-practice/evidence/runs" / name)
    JOBS[name] = (target, report, post, set())
    print(name, mode, "started", flush=True)
    try:
        config = JobConfig.model_validate({
            "job_name":name, "jobs_dir":str(work), "n_attempts":1, "n_concurrent_trials":1,
            "retry":{"max_retries":0}, "agents":[{"import_path":"duet_live_adapter:DuetResponses",
            "model_name":MODEL, "skip_model_parsing":True, "kwargs":{"attempt_id":name}}],
            "tasks":[{"path":str(folder)}], "environment":{"type":"docker"}})
        await (await Job.create(config)).run()
        grade = collect(work / name, target, row)
        require(len(report["stop_reasons"]) == 2, "Missing host session")
        if not live_post:
            original = rb.read(ROOT / "demo/duet-practice/evidence/runs" / name / "result.json")
            require(grade == original["grade"] and report["responses"] == original["responses"],
                    "The smoke replay did not reproduce the original outcome")
        report.update(valid=True, grade=grade)
    except Exception as exc:
        report["infrastructure_error"] = type(exc).__name__
        raise
    finally:
        del JOBS[name]
        report.update(completed_utc=rb.utc(), wall_seconds=time.monotonic()-start)
        rb.save(target / "result.json", report)
        print(name, report["valid"], report.get("grade",{}).get("points"), len(report["responses"]), flush=True)
    return report


def credential(path):
    # No key is passed through JobConfig, container variables or shell arguments.
    if path:
        from dotenv import dotenv_values
        values = dotenv_values(path, encoding="utf-8-sig", interpolate=False)
    else:
        values = {k:os.environ.pop(k,"") for k in ("BENCHMARK_API_KEY", "OPENAI_API_KEY")}
    key = values.get("BENCHMARK_API_KEY") or values.get("OPENAI_API_KEY")
    require(key and len(key.strip()) > 20, "Missing host credential")
    return key.strip()


async def run(args):
    stage, out, work = args.stage.resolve(), args.output.resolve(), args.work.resolve()
    require(not out.is_relative_to(ROOT) and not work.is_relative_to(ROOT), "Use new output folders outside the package")
    if not stage.exists():
        prepare(stage, args.vendor)
    contract = snapshot(stage, args.jobs)
    post = rb.transport(credential(args.env_file)) if args.live else None
    plan = rb.PLAN if args.live else rb.DIAGNOSTIC
    work.mkdir(parents=True,exist_ok=False)
    out.mkdir(parents=True,exist_ok=False)
    rb.save(out / "freeze.json", dict(schema="duet-harbor-study/1",created_utc=rb.utc(),live=args.live,
                                      execution_plan=plan,contract=contract))
    frozen = build.sha(out / "freeze.json")
    print("Frozen",frozen,flush=True)
    rows = []
    for start in range(0,len(plan),args.jobs):
        require(contract == snapshot(stage,args.jobs) and frozen == build.sha(out / "freeze.json"),"Source drift")
        results = await asyncio.gather(*(run_one(row,stage,out,work,post,contract)
                                         for row in plan[start:start+args.jobs]),return_exceptions=True)
        rows.extend(rb.read(out / row["id"] / "result.json") for row in plan[start:start+args.jobs])
        rb.save(out / "attempts.json",rows)
        summary = rb.summary(rows)
        summary.update(runtime="Harbor Docker", live=args.live, inference_requests=summary["responses"] if args.live else 0)
        rb.save(out / "summary.json",summary)
        for result in results:
            if isinstance(result,BaseException):
                raise result
        require(summary["unique_ids"],"Duplicate model response ID")
    require(contract == snapshot(stage,args.jobs) and frozen == build.sha(out / "freeze.json"),"Source drift")
    rb.save(out / "batch-sha256.json",path_hashes(out))
    print(json.dumps(summary),flush=True)


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage",type=Path,required=True)
    parser.add_argument("--vendor",type=Path,required=True)
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--work",type=Path,required=True)
    parser.add_argument("--jobs",type=int,choices=[1,2,3,4],default=2)
    parser.add_argument("--live",action="store_true")
    parser.add_argument("--env-file",type=Path)
    asyncio.run(run(parser.parse_args()))
