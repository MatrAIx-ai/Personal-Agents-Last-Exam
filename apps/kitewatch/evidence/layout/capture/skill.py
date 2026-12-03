"""The gui-layout-compare scripts of this repository, unmodified (skills/env/skills/gui-layout-compare/scripts), found
from this folder. The capture scripts use the skill's own FACTS, CHALLENGE, load, click, shoot, shot_name and summary,
so every scripted state is measured exactly as layout_facts.py measures a page."""
import os
import sys

sys.dont_write_bytecode = True   # no __pycache__ beside the package's scripts (it would change the package hash)

HERE = os.path.dirname(os.path.abspath(__file__))
# capture -> layout -> evidence -> kitewatch -> apps -> the repository root
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", "..", ".."))
SCRIPTS = os.path.join(ROOT, "skills", "env", "skills", "gui-layout-compare", "scripts")
sys.path.insert(0, SCRIPTS)

from layout_facts import FACTS, CHALLENGE, load, click, shoot, shot_name, summary  # noqa: E402,F401

DESKTOP = {"width": 1360, "height": 900}   # the GUI evidence's desktop viewport
PHONE = {"width": 390, "height": 844}      # the GUI evidence's phone viewport
SETTLE = 1200                              # the skill's default settle time, in ms
