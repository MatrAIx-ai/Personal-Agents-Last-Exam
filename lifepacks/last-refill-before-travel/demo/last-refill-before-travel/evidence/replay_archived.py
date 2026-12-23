"""Replay one historical or pre-approval pharmacy trace against its frozen inputs."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trace", type=Path, help="Path to a trace.json in this evidence package")
    parser.add_argument("--repo", type=Path, default=Path.cwd(), help="PALE checkout with the cached pinned Mendwell app")
    args = parser.parse_args()
    root = args.repo.resolve()
    evidence = Path(__file__).resolve().parent
    manifest = json.loads((evidence / "manifest.json").read_text())
    trace_path = args.trace.resolve()
    trace_name = trace_path.relative_to(evidence).as_posix()
    records = [*manifest["model_runs"], *manifest["controls"], *manifest["historical_comparisons"]]
    record = next((row for row in records if row["trace"] == trace_name), None)
    if not record:
        raise SystemExit("Trace not registered in this package.")
    trace = json.loads(trace_path.read_bytes())
    expected = manifest["files_sha256"][trace_name]
    if hashlib.sha256(trace_path.read_bytes()).hexdigest() != expected:
        raise SystemExit("Trace hash mismatch.")
    fingerprint = record["task_fingerprint"]
    archive_name = manifest["frozen_source_archives"][fingerprint]
    archive_path = evidence / archive_name
    if hashlib.sha256(archive_path.read_bytes()).hexdigest() != manifest["files_sha256"][archive_name]:
        raise SystemExit("Frozen source archive hash mismatch.")
    name = manifest["task"]
    with tempfile.TemporaryDirectory() as temporary:
        stage = Path(temporary)
        package = stage / "lifepacks" / "healthcare"
        paths = []
        with tarfile.open(archive_path, "r:gz") as archive:
            for member in archive:
                relative = Path(member.name)
                if not member.isfile() or relative.is_absolute() or ".." in relative.parts:
                    raise ValueError(f"Unexpected archive entry: {relative}")
                if member.name not in {"cli.cjs", "pilot.py", "dependencies.json"} and relative.parts[:2] != ("tasks", name):
                    raise ValueError(f"Unexpected archive entry: {relative}")
                target = package / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(archive.extractfile(member).read())
                paths.append(relative)
        digest = hashlib.sha256()
        for relative in sorted(paths):
            digest.update(relative.as_posix().encode() + b"\0" + hashlib.sha256((package / relative).read_bytes()).digest())
        if digest.hexdigest() != fingerprint:
            raise ValueError("Frozen input set does not match recorded fingerprint.")
        dependencies = json.loads((package / "dependencies.json").read_text())
        for item in ["runtime", ".artifacts", "apps", "apps.registry.json", "examples"]:
            (stage / item).symlink_to(root / item)
        app = root / ".artifacts" / "healthcare-deps" / "mendwell"
        kit_hashes = root / "kit-sha256.json"
        if kit_hashes.is_file():
            expected_files = json.loads(kit_hashes.read_text())
            for subtree in [root / "runtime", app]:
                prefix = subtree.relative_to(root).as_posix() + "/"
                expected_tree = {name: sha for name, sha in expected_files.items() if name.startswith(prefix)}
                actual_tree = {
                    path.relative_to(root).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
                    for path in subtree.rglob("*") if path.is_file()
                }
                if not expected_tree or actual_tree != expected_tree:
                    raise ValueError(f"Offline dependency differs from the kit inventory: {subtree}")
            resolved = json.loads((root / "lifepacks/healthcare/manifest.json").read_text())["dependencies"]
            versions = {dep["id"]: dep["version"] for dep in resolved}
            for dep in ["mendwell", "core"]:
                if versions.get(dep) != dependencies[dep]["revision"]:
                    raise ValueError(f"Archive dependency is different from the installed kit: {dep}")
        else:
            head = subprocess.check_output(["git", "-C", str(app), "rev-parse", "HEAD"], text=True).strip()
            if head != dependencies["mendwell"]["revision"]:
                raise ValueError("Run the package setup to obtain the pinned Mendwell revision.")
        regenerated = stage / "regenerated.json"
        env = {k: v for k, v in os.environ.items() if k != "OPENAI_API_KEY"}
        env["PALE_TRACE_OUT"] = str(regenerated)
        subprocess.run(["node", str(package / "cli.cjs"), "grade", name, str(trace_path)], env=env, stdout=subprocess.DEVNULL, check=True)
        replay = json.loads(regenerated.read_bytes())
        if replay != trace:
            raise ValueError("Replayed actions, responses or final App state differ from the saved trace.")
        print(f"{trace_name}: exact replay, {replay['score']['points']}/100, full pass {replay['score']['passed']}")


if __name__ == "__main__":
    main()
