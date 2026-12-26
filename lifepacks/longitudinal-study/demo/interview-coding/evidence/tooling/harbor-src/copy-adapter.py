"""Copy the adapter from a local checkout and verify its files against the pinned tree."""
from hashlib import sha1
from pathlib import Path
import shutil
import subprocess
import sys

revision = "a5283314e7798663b2079b5e4ad2c509db0117ca"
repo, output = map(Path, sys.argv[1:])
args = ["git", "-c", "protocol.https.allow=never", "-C", str(repo), "ls-tree", "-rz", revision, "scripts/lifepack"]
for row in subprocess.check_output(args).split(b"\0"):
    if not row:
        continue
    header, path = row.decode().split("\t", 1)
    mode, kind, oid = header.split()
    source = repo / path
    data = source.read_bytes()
    blob = b"blob " + str(len(data)).encode() + b"\0" + data
    if source.is_symlink() or kind != "blob" or sha1(blob).hexdigest() != oid:
        raise SystemExit(f"Checked-out file differs from adapter {revision}: {path}")
    dest = output / path
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, dest)
    dest.chmod(int(mode[-3:], 8))
