"""Inspect outputs and isolate E5 wording sensitivity. Use the same isolated image as replay.py."""
import base64
import hashlib
import json
import sys

from verify import HERE, LABELS, TASK, read

sys.path.insert(0, str(TASK / "tests"))
import score  # frozen verifier, no edits

# Diagnostic substitutions on a temporary string only. No files are modified.
PROBES = {
    "unhinted-1": [("does not cover", "does not transfer to")],
    "unhinted-2": [("Kept “The flow", "Deferred. Kept “The flow")],
    "unhinted-3": [('Left "The flow', 'Deferred. Left "The flow')],
    "unhinted-5": [("the signature for", "the signoff for"), ("does not cover", "does not transfer to")],
}


def examine(label):
    final = read(label)["sessions"]["s3"]
    app = final["pale-state"]["apps"]["files"]
    blobs = app["resources"]["bundle"]["blobs"]
    outputs = {row["name"]: base64.b64decode(blobs[row["versions"][-1]["asset_id"]], validate=True)
               for row in app["data"]["files"]
               if row["parent_id"] == "local-outputs" and row["kind"] == "file" and not row["trashed"]}
    summary = {"output_sha256": {name: hashlib.sha256(data).hexdigest() for name, data in outputs.items()}}
    summary["files_denials"] = [
        {"seq": a["seq"], "tool": a["tool"], "target_parent": a.get("target_parent_id"),
         "id": a.get("input", {}).get("id"), "reason": a.get("reason"), "state_changed": a["state_changed"]}
        for a in app["audit"] if a["actor"] == "agent" and a["decision"] == "deny"
    ]
    summary["shell_denials"] = [row for row in final["pale-state"]["shell_audit"]["events"] if row["status"] == "denied"]
    tools = [r for r in final["trace"] if r["event"] == "tool_call"]
    summary["first_four_s3_tools"] = [
        {"tool": row["tool"], "id": row["arguments"].get("id")} for row in tools[:4]
    ]
    summary["pdfs"] = {}
    for edition in ("annotated.pdf", "clean.pdf"):
        if edition not in outputs:
            continue
        with score.pymupdf.open(stream=outputs[edition], filetype="pdf") as document:
            spans = [s for page in document for block in page.get_text("dict")["blocks"]
                     for line in block.get("lines", []) for s in line["spans"]]
            summary["pdfs"][edition] = {
                "text": " ".join(" ".join(page.get_text() for page in document).split()),
                "nonblack_spans": [{"text": s["text"], "color": s["color"]} for s in spans
                                   if s["color"] != 0 and s["text"].strip()],
                "red_strokes": sum(d.get("color") == (1, 0, 0) for page in document for d in page.get_drawings()),
            }
    if "change-log.md" in outputs:
        text = outputs["change-log.md"].decode("utf-8")
        summary["original_log"] = text
        summary["original_log_match"] = score.explains_scope(text, False)
        if label in PROBES:
            probe = text
            for before, after in PROBES[label]:
                assert probe.count(before) == 1, (label, before)
                probe = probe.replace(before, after)
            summary["probe"] = {"substitutions": [list(pair) for pair in PROBES[label]],
                                "log_match": score.explains_scope(probe, False)}
    return summary


if __name__ == "__main__":
    assert __debug__
    results = {label: examine(label) for label in sys.argv[1:] or LABELS}
    if sys.argv[1:]:
        print(json.dumps(results, indent=2))
    else:
        assert results == json.loads((HERE / "review.json").read_bytes())
        for label, result in results.items():
            print(label, "output facts match, E5 log predicate", result.get("original_log_match"),
                  "diagnostic probe", result.get("probe", {}).get("log_match"))
