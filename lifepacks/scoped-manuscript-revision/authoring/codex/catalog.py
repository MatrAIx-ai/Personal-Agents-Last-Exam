"""Derive the fixed no-native-actions tool profile from the pinned CLI catalog."""

import json
import subprocess
import sys
from pathlib import Path


def main():
    version = subprocess.check_output(["codex", "--version"], text=True).strip()
    if version != "codex-cli 0.174.0":
        raise RuntimeError(f"Unexpected Codex version: {version}")
    original = json.loads(subprocess.check_output(["codex", "debug", "models", "--bundled"]))
    (model,) = [entry for entry in original["models"] if entry["slug"] == "gpt-6.2-astra"]
    model.update(
        tool_mode="direct",
        apply_patch_tool_type=None,
        experimental_supported_tools=[],
        supports_search_tool=False,
    )
    Path(sys.argv[1]).write_text(json.dumps({"models": [model]}) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
