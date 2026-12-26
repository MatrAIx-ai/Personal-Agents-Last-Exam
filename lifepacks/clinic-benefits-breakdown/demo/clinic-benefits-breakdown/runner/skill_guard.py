"""Host-skill isolation for the frozen qualification app-server.

The guard enumerates SKILL.md path names only.  It never opens skill files.
It combines Codex's supported session-layer skill disable rules with a macOS
sandbox profile that denies the app-server access to skill/plugin/memory and
author-side task roots while leaving ~/.codex/auth.json and config.toml alone.
"""

from __future__ import annotations

from dataclasses import dataclass
import argparse
import json
import os
from pathlib import Path
import subprocess
import shutil
import select
import tempfile
from typing import Iterable, Sequence


# Folder that holds task builds, job logs and the answer keys; the client is denied all of it.
ROOT = Path(os.environ["PALE_RUNNER_ROOT"])
SANDBOX_EXEC = Path("/usr/bin/sandbox-exec")


def discover_skill_entrypoints(home: Path) -> list[Path]:
    """Return canonical SKILL.md paths without reading file contents."""
    found: set[Path] = set()
    for root in (home / ".agents/skills", home / ".codex/skills"):
        if not root.is_dir():
            continue
        for directory, subdirectories, files in os.walk(root, followlinks=False):
            # Never traverse a symlinked directory.  A path rule for the
            # canonical SKILL.md target is still emitted when the entry itself
            # is a file symlink.
            subdirectories[:] = [
                name for name in subdirectories
                if not (Path(directory) / name).is_symlink()
            ]
            if "SKILL.md" in files:
                found.add((Path(directory) / "SKILL.md").resolve(strict=False))
    return sorted(found, key=lambda path: str(path))


def _toml_string(value: str) -> str:
    # JSON basic strings are valid TOML basic strings for ordinary absolute
    # paths and provide correct escaping for quotes and backslashes.
    return json.dumps(value, ensure_ascii=False)


def _sbpl_string(path: Path) -> str:
    value = str(path.resolve(strict=False))
    if "\x00" in value or "\n" in value or "\r" in value:
        raise ValueError("sandbox paths cannot contain control characters")
    return json.dumps(value, ensure_ascii=False)


def default_protected_paths(home: Path) -> list[Path]:
    return [
        home / ".agents/skills",
        home / ".codex/skills",
        home / ".codex/plugins",
        home / ".codex/memories",
        home / ".codex/memories_v2",
        home / ".codex/worktrees",
        home / ".codex/sessions",
        ROOT,
        # Further folders the client must not read (for example the repository checkout), separated by ':'.
        *[Path(p) for p in os.environ.get("PALE_RUNNER_PROTECT", "").split(":") if p],
    ]


@dataclass(frozen=True)
class SkillGuard:
    home: Path
    skill_paths: Sequence[Path]
    protected_paths: Sequence[Path]

    @classmethod
    def discover(
        cls,
        *,
        home: Path | None = None,
        extra_protected_paths: Iterable[Path] = (),
    ) -> "SkillGuard":
        resolved_home = (home or Path.home()).resolve()
        protected = [*default_protected_paths(resolved_home), *extra_protected_paths]
        unique_protected = sorted(
            {path.resolve(strict=False) for path in protected}, key=lambda path: str(path)
        )
        return cls(
            home=resolved_home,
            skill_paths=discover_skill_entrypoints(resolved_home),
            protected_paths=unique_protected,
        )

    def codex_override(self) -> str:
        entries = ",".join(
            "{path=" + _toml_string(str(path)) + ",enabled=false}"
            for path in self.skill_paths
        )
        return (
            "skills={include_instructions=false,"
            "bundled={enabled=false},config=[" + entries + "]}"
        )

    def codex_args(self) -> list[str]:
        """Arguments to append to the app-server command before launch."""
        return ["-c", self.codex_override()]

    def sandbox_profile(self) -> str:
        lines = [
            "(version 1)",
            "(allow default)",
        ]
        mandatory = {
            self.home / ".agents/skills",
            self.home / ".codex/skills",
            self.home / ".codex/plugins",
            self.home / ".codex/memories",
            self.home / ".codex/memories_v2",
            self.home / ".codex/worktrees",
            self.home / ".codex/sessions",
        }
        for path in sorted(
            {item.resolve(strict=False) for item in [*mandatory, *self.protected_paths]},
            key=lambda item: str(item),
        ):
            quoted = _sbpl_string(path)
            lines.append(f"(deny file-read* file-write* (subpath {quoted}))")
        return "\n".join(lines) + "\n"

    def wrap(self, codex_argv: Sequence[str]) -> list[str]:
        if not codex_argv or Path(codex_argv[0]).name != "codex":
            raise ValueError("expected an app-server argv beginning with codex")
        if not SANDBOX_EXEC.is_file() or not os.access(SANDBOX_EXEC, os.X_OK):
            raise RuntimeError("macOS sandbox-exec is unavailable")
        return [str(SANDBOX_EXEC), "-p", self.sandbox_profile(), *codex_argv]

    def audit_record(self) -> dict[str, object]:
        """Return paths and configuration hashes, never skill contents."""
        import hashlib

        override = self.codex_override()
        profile = self.sandbox_profile()
        return {
            "schema": "pale.skill-guard/1",
            "skill_entrypoint_count": len(self.skill_paths),
            "skill_entrypoints": [str(path) for path in self.skill_paths],
            "protected_paths": [str(path) for path in self.protected_paths],
            "codex_override_sha256": hashlib.sha256(override.encode()).hexdigest(),
            "sandbox_profile_sha256": hashlib.sha256(profile.encode()).hexdigest(),
            "skill_contents_read": False,
            "auth_path_denied": False,
        }

    def validate_neutral(self) -> dict[str, object]:
        """Validate config parsing, auth access, and one denied non-secret read.

        No inference request is made.  Codex prompt output and login-status text
        are discarded rather than inspected.
        """
        codex = shutil.which("codex")
        if not codex:
            raise RuntimeError("codex executable not found")
        disabled = (
            "shell_tool", "unified_exec", "apps", "plugins", "remote_plugin",
            "multi_agent", "hooks", "memories", "skill_mcp_dependency_install",
        )
        app_server = [codex, "app-server", "--listen", "stdio://"]
        for feature in disabled:
            app_server.extend(["--disable", feature])
        app_server.extend(self.codex_args())
        app_server.extend(["-c", 'web_search="disabled"'])
        env = {
            key: os.environ[key]
            for key in ("HOME", "PATH", "LANG", "LC_ALL", "USER", "LOGNAME", "TMPDIR", "SSL_CERT_FILE")
            if key in os.environ
        }
        with tempfile.TemporaryDirectory(prefix="skill-guard-neutral-") as work:
            process = subprocess.Popen(
                self.wrap(app_server),
                cwd=work,
                env=env,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                bufsize=1,
            )
            try:
                assert process.stdin is not None and process.stdout is not None
                process.stdin.write(json.dumps({
                    "id": 1,
                    "method": "initialize",
                    "params": {
                        "clientInfo": {
                            "name": "pale-skill-guard-neutral",
                            "title": "PALE skill guard neutral validation",
                            "version": "1",
                        }
                    },
                }) + "\n")
                process.stdin.flush()
                ready, _, _ = select.select([process.stdout], [], [], 15)
                if not ready:
                    raise RuntimeError("guarded app-server initialize timed out")
                response = json.loads(process.stdout.readline())
                if response.get("id") != 1 or "error" in response:
                    raise RuntimeError(f"guarded app-server initialize failed: {response}")
            finally:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
        with tempfile.TemporaryDirectory(prefix="skill-guard-login-") as login_work:
            login = subprocess.run(
                self.wrap([codex, "login", "status"]),
                cwd=login_work,
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=15,
                check=False,
            )
        denied_target = next(
            (path for path in self.protected_paths if path.exists()), None
        )
        denied_read = None
        if denied_target is not None:
            denied = subprocess.run(
                [
                    str(SANDBOX_EXEC), "-p", self.sandbox_profile(),
                    "/usr/bin/stat", str(denied_target),
                ],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=10,
                check=False,
            )
            denied_read = denied.returncode != 0
            if not denied_read:
                raise RuntimeError("sandbox profile allowed a protected-path read")
        return {
            "app_server_initialize_succeeded": True,
            "codex_login_status_succeeded": login.returncode == 0,
            "protected_read_denied": denied_read,
            "model_request_sent": False,
            "skill_contents_read_by_guard": False,
        }


def integration_example() -> tuple[list[str], dict[str, object]]:
    """Return the exact integration shape without launching any process."""
    guard = SkillGuard.discover()
    app_server = ["codex", "app-server", "--listen", "stdio://", *guard.codex_args()]
    return guard.wrap(app_server), guard.audit_record()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--validate-neutral", action="store_true")
    args = parser.parse_args()
    guard = SkillGuard.discover()
    output = guard.audit_record()
    if args.validate_neutral:
        output["neutral_validation"] = guard.validate_neutral()
    print(json.dumps(output, indent=2, ensure_ascii=False))
