"""Run the audited launcher against a fixture inside the no-network trial."""

from pathlib import Path

from manuscript_codex import AuditedCodex

LOOPBACK = "http://127.0.0.1:19564/v1"


class OfflineCodex(AuditedCodex):
    async def setup(self, environment):
        await super().setup(environment)
        await environment.upload_file(Path(__file__).with_name("loopback.py"), "/tmp/pale380-loopback.py")
        started = await environment.exec(
            "python3 /tmp/pale380-loopback.py </dev/null >/var/pale/collect/loopback.log 2>&1 &",
            user="root",
        )
        if started.return_code != 0:
            raise RuntimeError("Offline fixture did not start")

    def _resolved_base_url(self):
        return LOOPBACK

    def _build_effective_config(self, openai_base_url=None):
        config = super()._build_effective_config(None)
        config["model_provider"] = "offline_probe"
        config["model_providers"] = {"offline_probe": {
            "name": "Offline protocol fixture",
            "base_url": LOOPBACK,
            "wire_api": "responses",
            "requires_openai_auth": False,
            "supports_websockets": False,
        }}
        return config
