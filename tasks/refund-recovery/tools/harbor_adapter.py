"""Harbor 0.27.0 adapters for running Task #107 (refund-recovery) through Harbor's own trial machinery where no Docker daemon exists.
Demonstration only: neither class is the shared runner (#135) and neither isolates anything. No model calls.

  HostEnvironment   a Harbor environment (harbor.environments.base.BaseEnvironment) that runs every command as a process on this
                    machine instead of in a container. Each environment instance (the agent's, and the separate verifier's) gets its own
                    root directory under HARBOR_HOST_ROOT (default: a temporary directory); every exec runs in a private mount namespace
                    (unshare -m) where that root's logs/, tests/ and solution/ are bind-mounted over /logs, /tests and /solution, so the
                    task's absolute Harbor paths work unchanged and two instances never share them. The image is NOT built: the host's
                    toolchain stands in for environment/Dockerfile (the package was tested with the same Python 3.13.18 and Node
                    v22.23.5 that the Dockerfile pins). Not emulated: the [agent] user (every command runs as the calling user, root
                    here), resource limits and network policy. Needs root (for unshare -m and mount --bind) and the empty mount points
                    /logs, /tests and /solution on the host.
  DryRunRunnerAgent a Harbor agent that plays the stand-in runner tools/dry_run.py for one configuration in the agent phase (the real Core
                    serving Brindle and Notes over stdio MCP, the reference trace or a negative variant as the agent's actions) and
                    publishes its EVIDENCE.json to Harbor's artifact directory, /logs/artifacts/EVIDENCE.json, which the separate
                    verifier receives. Agent kwarg run=NAME selects the dry-run configuration (a substring of a `dry_run.py --list` name;
                    default "reference B/provisional/main"). It is the oracle's role under Harbor until the runner (#135) exists.

Usage (from the repository root; HARBOR_PY is the Python of an isolated venv with harbor==0.27.0 and this directory on sys.path):
  HARBOR_TELEMETRY=0 $HARBOR_PY -I -B -c 'import sys; sys.path.insert(0, "tasks/refund-recovery/tools"); from harbor.cli.main import app; app()' \\
      trial start -p tasks/refund-recovery/tasks/refund-recovery -e harbor_adapter:HostEnvironment -a nop --trials-dir OUT
  ... -a harbor_adapter:DryRunRunnerAgent --ak run="reference B/provisional/main" ...
The evidence generator tools/make_evidence.py runs these and records them under demo/refund-recovery/evidence/runs/.
"""
import asyncio
import os
import shlex
import shutil
import subprocess
import tempfile
from pathlib import Path, PurePosixPath

from harbor.agents.base import BaseAgent
from harbor.environments.base import BaseEnvironment, ExecResult
from harbor.environments.capabilities import EnvironmentCapabilities

MOUNTED = ("/logs", "/tests", "/solution")
PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class HostEnvironment(BaseEnvironment):
    """Commands run on the host in a private mount namespace; /logs, /tests and /solution are this instance's own directories."""

    @staticmethod
    def type() -> str:
        return "lifepack-host"

    @property
    def capabilities(self) -> EnvironmentCapabilities:
        return EnvironmentCapabilities()

    def _validate_definition(self):
        if not (Path(self.environment_dir) / "Dockerfile").is_file():
            raise FileNotFoundError(f"{self.environment_dir}/Dockerfile is missing")

    def _root(self) -> Path:
        if not getattr(self, "_host_root", None):
            base = os.environ.get("HARBOR_HOST_ROOT") or tempfile.gettempdir()
            os.makedirs(base, exist_ok=True)
            self._host_root = Path(tempfile.mkdtemp(prefix=f"{self.session_id}-", dir=base))
        return self._host_root

    def _map(self, path: str) -> Path:
        p = PurePosixPath(path)
        for m in MOUNTED:
            if p == PurePosixPath(m) or p.is_relative_to(m):
                return self._root() / str(p).lstrip("/")
        return Path(str(p))

    async def start(self, force_build: bool) -> None:
        missing = [m for m in MOUNTED if not os.path.isdir(m)]
        if missing:
            raise RuntimeError(f"HostEnvironment needs the empty mount points {missing} on the host (mkdir them as root)")
        for m in MOUNTED:
            (self._root() / m.lstrip("/")).mkdir(parents=True, exist_ok=True)
        for d in ("agent", "verifier", "artifacts", "user-agent"):
            (self._root() / "logs" / d).mkdir(parents=True, exist_ok=True)

    async def stop(self, delete: bool):
        if delete and getattr(self, "_host_root", None) and not os.environ.get("HARBOR_HOST_KEEP"):
            shutil.rmtree(self._host_root, ignore_errors=True)

    async def upload_file(self, source_path, target_path: str):
        t = self._map(target_path)
        t.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source_path, t)

    async def upload_dir(self, source_dir, target_dir: str):
        shutil.copytree(source_dir, self._map(target_dir), dirs_exist_ok=True)

    async def download_file(self, source_path: str, target_path):
        Path(target_path).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(self._map(source_path), target_path)

    async def download_dir(self, source_dir: str, target_dir):
        src = self._map(source_dir)
        if src.is_dir():
            shutil.copytree(src, target_dir, dirs_exist_ok=True)

    async def exec(self, command: str, cwd: str | None = None, env: dict[str, str] | None = None, timeout_sec: int | None = None,
                   user: str | int | None = None) -> ExecResult:
        r = self._root()
        binds = " && ".join(f"mount --bind {shlex.quote(str(r / m.lstrip('/')))} {m}" for m in MOUNTED)
        inner = f"{binds} && cd {shlex.quote(cwd or str(r))} && exec bash -c {shlex.quote(command)}"
        full_env = dict(os.environ, **(self._persistent_env if hasattr(self, "_persistent_env") and self._persistent_env else {}), **(env or {}))
        proc = await asyncio.create_subprocess_exec("unshare", "-m", "--propagation", "private", "bash", "-c", inner, env=full_env,
                                                    stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        try:
            out, err = await asyncio.wait_for(proc.communicate(), timeout=timeout_sec)
        except asyncio.TimeoutError:
            proc.kill()
            out, err = await proc.communicate()
            return ExecResult(stdout=out.decode(errors="replace"), stderr=(err.decode(errors="replace") + "\ntimeout"), return_code=124)
        return ExecResult(stdout=out.decode(errors="replace"), stderr=err.decode(errors="replace"), return_code=proc.returncode)


class DryRunRunnerAgent(BaseAgent):
    """The stand-in runner (tools/dry_run.py) as the agent phase: plays one configuration through the real Core and publishes EVIDENCE.json."""

    def __init__(self, *args, run: str = "reference B/provisional/main", **kwargs):
        super().__init__(*args, **kwargs)
        self.run_name = run

    @staticmethod
    def name() -> str:
        return "rr-dry-run-runner"

    def version(self) -> str:
        return "0.1.0"

    async def setup(self, environment: BaseEnvironment) -> None:
        return

    async def run(self, instruction: str, environment: BaseEnvironment, context) -> None:
        out = "/logs/agent/dry-run"
        cmd = (f"python3 -I -B {shlex.quote(os.path.join(PKG, 'tools', 'dry_run.py'))} --no-probes --run {shlex.quote(self.run_name)} --out {out}"
               f" > /logs/agent/dry_run.log 2>&1; rc=$?; ev=$(ls {out}/*/EVIDENCE.json | head -n 1);"
               f" test -n \"$ev\" && cp \"$ev\" /logs/artifacts/EVIDENCE.json; echo \"dry_run exit $rc, evidence $ev\"; exit $rc")
        r = await environment.exec(cmd, env={"JUDGE_MODEL": os.environ.get("JUDGE_MODEL") or "gpt-6.1-sol"})
        (Path(self.logs_dir) / "runner.txt").write_text(f"{r.stdout}\n{r.stderr}\nexit {r.return_code}\n")
        if r.return_code not in (0, 1):            # dry_run.py exits 1 when a run grades other than expected: still a recorded run
            raise RuntimeError(f"dry_run.py failed: exit {r.return_code}: {r.stderr[-400:]}")
