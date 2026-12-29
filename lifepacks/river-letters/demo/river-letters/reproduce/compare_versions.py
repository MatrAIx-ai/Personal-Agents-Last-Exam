"""Check the original 1.0.0 / 1.0.1 comparison in its frozen package."""
import sys

sys.dont_write_bytecode = True
from frozen import original, run_original


if __name__ == "__main__":
    with original() as archive:
        print(run_original(archive, "compare_versions.py").strip())
