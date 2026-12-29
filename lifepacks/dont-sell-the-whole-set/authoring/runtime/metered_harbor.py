"""Run Harbor 0.27 with separately billed, request-bound verifier inference on the CPU host."""

import asyncio, tempfile
from pathlib import Path
from importlib.metadata import version
from harbor.verifier.verifier import Verifier
from harbor.cli.main import app

HERE = Path(__file__).resolve().parent
original = Verifier.verify


async def metered(self):
    tests = self.task.paths.tests_dir.resolve()
    if (tests / "transport.cjs").read_bytes() != (HERE / "transport.cjs").read_bytes():
        raise RuntimeError("verifier transport mismatch")
    with tempfile.TemporaryDirectory() as tmp:
        snap = Path(tmp) / "state.json"
        replies = Path(tmp) / "pale-replies.json"
        await self.environment.download_file("/var/pale/collect/state.json", snap)
        proc = await asyncio.create_subprocess_exec(
            "node", HERE / "prepare_judge.cjs", tests, snap, replies
        )
        if await proc.wait():
            raise RuntimeError("Semantic inference failed")
        await self.environment.upload_file(replies, "/tmp/pale-replies.json")
    return await original(self)


if __name__ == "__main__":
    if version("harbor") != "0.27.0":
        raise RuntimeError("Harbor version changed")
    Verifier.verify = metered
    app()
