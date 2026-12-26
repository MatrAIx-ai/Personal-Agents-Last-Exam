"""Second, separately declared roster pair using the frozen task, simulator and verifier."""
from pathlib import Path
import sys

from runner import model as alternate_actor

sys.path.insert(0,str(Path(__file__).resolve().parent/"runner"))
import run

if __name__=="__main__":
    # Separate module instances keep the original user's disclosure classifier and its model fixed.
    alternate_actor.MODEL="gpt-6-astra"
    alternate_actor.asks_result=run.model.asks_result
    run.model=alternate_actor
    run.main()
