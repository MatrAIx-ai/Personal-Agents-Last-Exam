"""Harbor oracle client. No access to the world, timeline, grader or Core files."""
import json
import subprocess
import sys


def door(*argv):
    response = subprocess.run(["/usr/local/bin/duet", *argv], capture_output=True, text=True)
    if response.returncode:
        raise RuntimeError(f"Public CLI failed: {response.stderr} {response.stdout}")
    return json.loads(response.stdout)


class Client:
    def __init__(self):
        self.session = self.open()["session"]

    @staticmethod
    def open():
        return door("observe")

    @staticmethod
    def tools():
        return door("schemas")

    @staticmethod
    def call(name, args=None):
        return door("tool", name, json.dumps(args or {}, ensure_ascii=False))


if __name__ == "__main__":
    if sys.argv[1] == "probe":
        import probe
        probe.run(Client())
    else:
        import reference
        reference.act(Client(), sys.argv[1])
