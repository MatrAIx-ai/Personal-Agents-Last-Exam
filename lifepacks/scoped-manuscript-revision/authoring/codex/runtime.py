"""Build and publish the two runtime images, or bind tasks to locked digests."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess

CONDITIONS = ("unhinted", "hinted")
SESSIONS = ("s1", "s2", "s3")
REGISTRY = "ghcr.io/shibo769/pale380-codex-runtime"
HERE = Path(__file__).resolve().parent
SOURCE = "https://github.com/shibo769/Personal-Agents-Last-Exam"
CODEX_VERSION = "0.174.0"
NONCE_PATH = "/opt/pale-codex/session-nonces.json"


def run(*args):
    subprocess.run(args, check=True)


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def match_session_receipts(task, locked_nonces):
    if locked_nonces is not None and set(locked_nonces) != set(SESSIONS):
        raise ValueError("The image must carry a nonce for every session")
    nonces = {}
    receipts = task / "environment/pale-task/private/steps"
    for index, sid in enumerate(SESSIONS):
        file = task / "steps" / sid / "workdir/.pale-step.json"
        payload = file.read_bytes()
        original = json.loads(payload)["nonce"]
        nonce = original if locked_nonces is None else locked_nonces[sid]
        if not re.fullmatch(r"[a-f0-9]{32}", original) or not re.fullmatch(r"[a-f0-9]{32}", nonce):
            raise ValueError(f"Invalid admission nonce for {sid}")
        nonces[sid] = nonce
        if nonce == original:
            continue
        needle = f'"nonce": "{original}"'.encode()
        if payload.count(needle) != 1:
            raise ValueError(f"Unexpected admission payload for {sid}")
        updated = payload.replace(needle, f'"nonce": "{nonce}"'.encode(), 1)
        before = receipts / f"{index:02d}-{hashlib.sha256(payload).hexdigest()}"
        after = receipts / f"{index:02d}-{hashlib.sha256(updated).hexdigest()}"
        before.rename(after)
        file.write_bytes(updated)
    return nonces


def prepare(task, locked_nonces=None):
    environment = task / "environment"
    dockerfile = environment / "Dockerfile"
    original = dockerfile.read_text(encoding="utf-8")
    if "pale-codex" in original:
        raise ValueError("Expected a fresh compiled task")
    shutil.copyfile(HERE / "catalog.py", environment / "pale-codex-catalog.py")
    nonces = match_session_receipts(task, locked_nonces)
    (environment / "pale-codex-nonces.json").write_text(json.dumps(nonces) + "\n", encoding="utf-8", newline="\n")
    install = f"""\
RUN npm install --no-audit --no-fund --global @openai/codex@{CODEX_VERSION}
COPY pale-codex-catalog.py /opt/pale-codex/catalog.py
RUN python3 /opt/pale-codex/catalog.py /opt/pale-codex/catalog.json \\
 && chmod -R a+rX /opt/pale-codex
COPY --chown=0:0 --chmod=0600 pale-codex-nonces.json {NONCE_PATH}
"""
    dockerfile.write_text(original.rstrip() + "\n\n" + install, encoding="utf-8", newline="\n")

    digest = hashlib.sha256()
    for file in sorted(environment.rglob("*")):
        if file.is_file():
            name = file.relative_to(environment).as_posix()
            digest.update(name.encode() + b"\0" + hashlib.sha256(file.read_bytes()).digest())
    return digest.hexdigest()


def publish(task, condition, build_id, context_sha):
    tag = f"{REGISTRY}:{condition}-{build_id}"
    run("docker", "build", "--platform", "linux/amd64",
        "--label", f"org.opencontainers.image.source={SOURCE}",
        "--label", f"org.opencontainers.image.title=PALE #380 Codex {condition}",
        "--tag", tag, str(task / "environment"))
    run("docker", "push", tag)
    digests = json.loads(output("docker", "image", "inspect", tag, "--format", "{{json .RepoDigests}}"))
    (image,) = [ref for ref in digests if ref.startswith(REGISTRY + "@sha256:")]
    return {"image": image, "environment_sha256": context_sha}


def bind(task, info):
    image = info["image"]
    if not re.fullmatch(re.escape(REGISTRY) + r"@sha256:[a-f0-9]{64}", image):
        raise ValueError("Expected a locked GHCR digest")
    run("docker", "pull", "--platform", "linux/amd64", image)
    nonces = json.loads(output("docker", "run", "--rm", "--network", "none", "--user", "0",
                              "--entrypoint", "cat", image, NONCE_PATH))
    if info["environment_sha256"] != prepare(task, nonces):
        raise ValueError("The compiled environment differs from the image lock")
    manifest = task / "task.toml"
    text = manifest.read_text(encoding="utf-8")
    environment = "[environment]\n"
    if text.count(environment) != 1 or "docker_image =" in text:
        raise ValueError("Unexpected Harbor environment configuration")
    manifest.write_text(text.replace(environment, f'{environment}docker_image = "{image}"\n'),
                        encoding="utf-8", newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tasks", type=Path)
    parser.add_argument("lock", type=Path)
    parser.add_argument("--publish", metavar="BUILD_ID")
    args = parser.parse_args()
    if args.publish and not re.fullmatch(r"[0-9]+-[0-9]+", args.publish):
        raise ValueError("Use the workflow run ID and attempt as the tag suffix")
    if args.publish:
        lock = {}
    else:
        lock = json.loads(args.lock.read_text(encoding="utf-8"))
        if set(lock) != set(CONDITIONS):
            raise ValueError("Both conditions must have locked images")
    for condition in CONDITIONS:
        task = args.tasks / condition
        if args.publish:
            lock[condition] = publish(task, condition, args.publish, prepare(task))
        else:
            bind(task, lock[condition])
    if args.publish:
        args.lock.write_text(json.dumps(lock, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(json.dumps(lock, indent=2))


if __name__ == "__main__":
    main()
