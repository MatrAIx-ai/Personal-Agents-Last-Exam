"""Build David's private answers on an experiment copy, independently of history."""
from pathlib import Path, PurePosixPath

HERE = Path(__file__).resolve().parent
BASE = HERE / "base"
REVISION = HERE.parent / "study13"
ADAPTER = Path("adapter/user_layer.py")
TASK = Path("tasks/ethan-hockey-weekend")
OUTPUTS = {"context/user/persona.json", "context/user/goals.json",
           "context/user/script.json", "tests/user-selftest.yaml"}


def _block(text, start, stop):
    """Use named boundaries so a change in the source layout fails visibly."""
    if text.count(start) != 1 or text.count(stop) != 1:
        raise ValueError(f"Ambiguous user-layer boundaries {start!r}, {stop!r}")
    first = text.index(start)
    return text[first:text.index(stop, first)]


def _source(fixed, preseason):
    source = (BASE / ADAPTER).read_text(encoding="utf-8")
    if not (fixed or preseason):
        return source
    revised = (REVISION / ADAPTER).read_text(encoding="utf-8")

    def use_revision(start, stop):
        nonlocal source
        source = source.replace(_block(source, start, stop), _block(revised, start, stop))

    if fixed:
        use_revision('"summary": ("David', '"style": {"max_words"')
        use_revision('("report", "how early', '("standby", "advance')
        use_revision('"packing": ["stick case dimensions"]', '"pad-check": ["pad repair status"]')
        use_revision('("known-dimensions",', '("known-equipment",')
        use_revision('("report", ("', '("pad-check", ("')
        use_revision('if sim.clock.now() < PAD_REPORT:', '            if not expected:\n')
    if preseason:
        use_revision('("pad-check", "equipment status', '("report", "how early')
        use_revision('("standby", "advance', '("conditions", "when the equipment')
        use_revision('_REPAIR_RECORD = ', '_COLLECTION_TERMS = ')
        use_revision('def _pickup_request(', '    if _PAD_CHOICE(q):')
        source = source.replace("November 14", "August 22")
        source = source.replace("nov(?:ember)? 14(?:th)?", "aug(?:ust)? 22(?:nd)?")
        source = source.replace('"repaired the strap"', '"replaced both straps"')
        source = source.replace('"repaired" in out.text', '"replaced both straps" in out.text')

    # These two extra test conversations each cover first the preference, then
    # the preseason record. Include only questions about the selected changes.
    anchor = '        ("2026-12-01T09:00:00-05:00", ['
    extra = _block(revised, '        ("2026-11-30T09:02:00-05:00", [', anchor)
    for first, record in (("Do we have to stay overnight", "Please read both sides of the August"),
                          ("How early do you want Ethan there?", "Can you read the appointment for August")):
        if not fixed:
            extra = extra.replace(_block(extra, first, record), "")
        if not preseason:
            i = extra.index('            ("' + record)
            extra = extra[:i] + extra[extra.index("        ]),", i):]
    return source.replace(anchor, extra + anchor)


def _render(source):
    """Keep the adapter's generator in memory and check its full output list."""
    outputs = {}

    class Output(PurePosixPath):
        def mkdir(self, **kwargs):
            pass

        def write_text(self, data, *, encoding):
            name = self.as_posix()
            if name not in OUTPUTS or name in outputs:
                raise ValueError(f"Unexpected David output {name}")
            outputs[name] = data.encode(encoding)

    scope = {}
    exec(compile(source, str(ADAPTER), "exec"), scope)
    scope["build"](Output("."))
    if outputs.keys() != OUTPUTS:
        raise ValueError(f"Missing David outputs {OUTPUTS - outputs.keys()}")
    return outputs


def apply(root, fixed=False, preseason=False):
    """Select the dressing-room rule and repair date on a copied LifePack."""
    root = Path(root).resolve()
    if root in (BASE, REVISION, HERE.parent / "study12"):
        raise ValueError("Pass a working copy, not an experiment input.")
    source = _source(fixed, preseason)
    files = {root / ADAPTER: source.encode("utf-8")}
    files.update({root / TASK / name: data for name, data in _render(source).items()})
    for path in files:
        if not path.is_file() or path.resolve() != path or path.stat().st_nlink > 1:
            raise ValueError(f"Expected an independent regular file at {path}")
    for path, data in files.items():
        if path.read_bytes() != data:
            path.write_bytes(data)
