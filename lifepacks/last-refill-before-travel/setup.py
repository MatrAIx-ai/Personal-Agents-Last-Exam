"""Install the pinned Mendwell App for the Last Refill Before Travel task."""

import hashlib
import json
from pathlib import Path
import subprocess
import tempfile


PACKAGE = Path(__file__).resolve().parent
ROOT = PACKAGE.parents[1]
PINS = json.loads((PACKAGE / "dependencies.json").read_text())
APP = ROOT / ".artifacts" / "healthcare-deps" / "mendwell"
# SHA-256 over the paths and contents below at PINS["core"]["revision"].
RUNTIME_SHA256 = "e40107e0f1a2b579f385cf5f048a4930dad42fb224292fcbb3fd8e36223dabf9"


def check_runtime():
    runtime = ROOT / "runtime"
    patterns = [
        "prepare.cjs", "client.cjs", "mcp-server.cjs", "profiles/local-reference.json",
        "contracts/schema-validator.cjs", "contracts/validate.cjs", "contracts/schemas/*.schema.json",
        "core/schemas/*.schema.json", "registrations/mendwell-pharmacy.json",
    ]
    modules = ("admin-tools", "app-log", "assets", "attachment-context", "cloud-events", "contribution",
               "helpers", "mcp", "migrate-assets", "registration", "registry", "resource-access",
               "runtime", "schema")
    patterns.extend(f"core/{name}.cjs" for name in modules)
    paths = sorted(path for pattern in patterns for path in runtime.glob(pattern))
    # The runtime loads the schema catalogs and an optional app-specific registration.
    digest = hashlib.sha256()
    for path in paths:
        digest.update(path.relative_to(runtime).as_posix().encode() + b"\0")
        digest.update(hashlib.sha256(path.read_bytes()).digest())
    if digest.hexdigest() != RUNTIME_SHA256:
        raise SystemExit(f"The pharmacy runtime components differ from {PINS['core']['revision']}.")


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args], text=True).strip()


def check_app(repo):
    pin = PINS["mendwell"]
    if (not (repo / ".git").exists()
            or git(repo, "rev-parse", "HEAD") != pin["revision"]
            or not (repo / pin["path"] / "app.json").is_file()
            or git(repo, "status", "--porcelain", "--untracked-files=all", "--", pin["path"])):
        raise SystemExit(f"Expected a clean Mendwell checkout at {pin['revision']} in {repo}.")


def main():
    check_runtime()
    pin = PINS["mendwell"]
    if not APP.exists():
        APP.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=APP.parent) as temp:
            checkout = Path(temp) / "checkout"
            subprocess.run(["git", "init", "--quiet", str(checkout)], check=True)
            git(checkout, "sparse-checkout", "set", "--cone", pin["path"])
            git(checkout, "fetch", "--quiet", "--depth=1", pin["repository"], pin["revision"])
            git(checkout, "checkout", "--quiet", "--detach", "FETCH_HEAD")
            check_app(checkout)
            try:
                checkout.rename(APP)
            except OSError:
                if not APP.is_dir():
                    raise
                # A concurrent setup may already have installed the same immutable revision.
    check_app(APP)
    print(f"Mendwell ready at {pin['revision']}")


if __name__ == "__main__":
    main()
