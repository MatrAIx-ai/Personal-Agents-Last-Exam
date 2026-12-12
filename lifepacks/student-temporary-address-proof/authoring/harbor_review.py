"""Opt-in operator review for PALE #307 with Harbor 0.27's separate verifier."""

import asyncio
import hashlib
import json
import re
import shutil
from pathlib import Path

from harbor.models.verifier.result import VerifierResult
from harbor.verifier.verifier import RewardFileNotFoundError, Verifier


class AddressProofReview(Verifier):
    """Keep the final verifier open until the host reviewer files a decision."""

    def __init__(self, *, review_dir: str, wait_seconds: int = 180, **kwargs):
        super().__init__(**kwargs)
        self.review_dir = Path(review_dir).resolve(strict=True)
        self.wait_seconds = int(wait_seconds)
        if self.wait_seconds <= 0:
            raise ValueError("wait_seconds must be positive")
        if self.task.config.verifier.environment_mode != "separate":
            raise ValueError("This review workflow requires a separate verifier")

    async def verify(self) -> VerifierResult:
        try:
            return await super().verify()
        except RewardFileNotFoundError:
            # Only the expected terminal review request is actionable. Other
            # verifier failures must surface with their original diagnostics.
            logs = self.trial_paths.verifier_dir
            outcome = logs / "outcome.json"
            if self.step_name != "s3" or not outcome.is_file():
                raise
            pending = json.loads(outcome.read_bytes())
            if pending.get("assessment") != "needs-semantic-review" or pending.get("score") is not None:
                raise

        source = logs / "review-packet.json"
        packet = json.loads(source.read_bytes())
        key = packet.get("packet_sha256", "")
        if not re.fullmatch("[0-9a-f]{64}", key) or key != pending["packet_sha256"]:
            raise ValueError("Review request differs from the verifier outcome")
        if hashlib.sha256((logs / "state.json").read_bytes()).hexdigest() != packet["snapshot_sha256"]:
            raise ValueError("Review request differs from the collected snapshot")
        # This queue is chosen by the operator on the host, outside Harbor
        # mounts. Only the referee's submission is uploaded to the verifier.
        queue = self.review_dir / key
        queue.mkdir(mode=0o700)
        shutil.copyfile(logs / "review-template.json", queue / "review-template.json")
        staging = queue / "packet.tmp"
        shutil.copyfile(source, staging)
        staging.replace(queue / "review-packet.json")
        decision = queue / "decisions.json"
        async with asyncio.timeout(self.wait_seconds):
            while not decision.exists():
                await asyncio.sleep(0.5)

        await self.environment.upload_file(decision, "/tmp/address-proof-decisions.json")
        result = await self.environment.exec(
            command="node /tests/test_outcomes.cjs /var/pale/collect/state.json "
            "/logs/verifier /tmp/address-proof-decisions.json",
            timeout_sec=60,
        )
        if result.return_code != 0:
            raise ValueError(f"Review rejected by the task verifier: {result.stderr}")
        if not self.environment.is_path_mounted("/logs/verifier", logs):
            for name in ("reward.json", "outcome.json", "applied-decisions.json"):
                await self.environment.download_file(f"/logs/verifier/{name}", logs / name)
        return VerifierResult(rewards=self._parse_reward_json())
