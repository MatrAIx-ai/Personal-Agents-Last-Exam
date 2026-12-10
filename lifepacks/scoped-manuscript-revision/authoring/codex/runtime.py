"""Build and publish the two runtime images, or bind tasks to locked digests."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess

CONDITIONS = ("unhinted", "hinted")
REGISTRY = "ghcr.io/shibo769/pale380-codex-runtime"
HERE = Path(__file__).resolve().parent
SOURCE = "https://github.com/shibo769/Personal-Agents-Last-Exam"
CODEX_VERSION = "0.174.0"


def run(*args):
    subprocess.run(args, check=True)


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def prepare(task):
    environment = task / "environment"
    dockerfile = environment / "Dockerfile"
    original = dockerfile.read_text(encoding="utf-8")
    if "pale-codex" in original:
        raise ValueError("Expected a fresh compiled task")
    shutil.copyfile(HERE / "catalog.py", environment / "pale-codex-catalog.py")
    install = f"""\
RUN npm install --no-audit --no-fund --global @openai/codex@{CODEX_VERSION}
COPY pale-codex-catalog.py /opt/pale-codex/catalog.py
RUN python3 /opt/pale-codex/catalog.py /opt/pale-codex/catalog.json \\
 && chmod -R a+rX /opt/pale-codex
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


def bind(task, info, context_sha):
    image = info["image"]
    if not re.fullmatch(re.escape(REGISTRY) + r"@sha256:[a-f0-9]{64}", image):
        raise ValueError("Expected a locked GHCR digest")
    if info["environment_sha256"] != context_sha:
        raise ValueError("The compiled environment differs from the image lock")
    run("docker", "pull", "--platform", "linux/amd64", image)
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
        context_sha = prepare(task)
        if args.publish:
            lock[condition] = publish(task, condition, args.publish, context_sha)
        else:
            bind(task, lock[condition], context_sha)
    if args.publish:
        args.lock.write_text(json.dumps(lock, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(json.dumps(lock, indent=2))


if __name__ == "__main__":
    main()
