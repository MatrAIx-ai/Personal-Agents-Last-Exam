"""Repository shortcut for the packaged Harbor builder."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).resolve().parents[1] / "lifepacks/station-change-luggage-v6-en/authoring/build.py"), run_name="__main__")
