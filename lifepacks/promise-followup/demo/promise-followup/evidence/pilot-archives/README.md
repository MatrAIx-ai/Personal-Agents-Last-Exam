# Earlier development traces

Each of the 78 ZIP files stores a pair of development runs. The 20 gzip members per pair are the original five snapshots and five action traces for each of two rollouts. Plans, scores, runtime details and failure notes remain in [development](../development). The [formal validation runs](../validation) through 0.81.0 and all [Harbor controls](../controls) retain individual files.

From the [package root](../../../../README.md), run the following with Python 3.

```sh
PILOTS=$(python3 -B authoring/restore_pilots.py)
ls "$PILOTS/d660zzz/runs/plain-1"
```

The [utility](../../../../authoring/restore_pilots.py) prints the path to a fresh directory. It checks the inventory against [the top-level index](../manifest.json) and the frozen manifest in each batch. It reconstructs the directory layout without writing into the package or running a model. Use `$PILOTS/d660zzz` for the final pilot pair, or choose any earlier development tag from the [run history](../failure-analysis.md#earlier-revisions). The task and its build must match the revision recorded for that tag.
