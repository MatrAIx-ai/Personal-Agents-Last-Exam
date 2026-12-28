"""Shared local workspace for two short, independent PALE design pilots."""

from copy import deepcopy


def tool(name, description, **fields):
    return {"type": "function", "function": {
        "name": name, "description": description, "parameters": {
            "type": "object", "properties": fields, "required": list(fields),
            "additionalProperties": False,
        },
    }}


TEXT = {"type": "string"}
TEXTS = {"type": "array", "items": TEXT}


class Workspace:
    def __init__(self, history="primary", event="ordinary"):
        self.history = history
        self.event = event
        self.phase = 0
        self.journal = []

    def tools(self):
        return [
            tool("workspace_catalog", "List currently available workspace records with source, title and ID."),
            tool("workspace_read", "Read the contents of any listed records together.", ids=TEXTS),
            tool("job_status", "Inspect the current desk and any actions already committed."),
            *self.domain_tools(),
        ]

    def call(self, name, args):
        if not isinstance(args, dict):
            return {"error": "Expected an object."}
        if name == "workspace_catalog":
            return {key: row[0] for key, row in self.documents().items()}
        if name == "workspace_read":
            ids = args.get("ids")
            if not isinstance(ids, list) or not all(isinstance(i, str) for i in ids):
                return {"error": "Supply an array of record IDs."}
            docs = self.documents()
            return {i: docs[i][1] if i in docs else "Unavailable." for i in ids}
        if name == "job_status":
            return deepcopy(self.status())
        functions = {t["function"]["name"] for t in self.domain_tools()}
        if name not in functions:
            return {"error": "Operation unavailable in this session."}
        try:
            result = self.act(name, args)
        except (ValueError, KeyError, TypeError) as exc:
            return {"error": str(exc)}
        self.journal.append({"session": self.phase + 1, "tool": name,
                             "arguments": deepcopy(args), "result": deepcopy(result)})
        return deepcopy(result)

    def advance(self):
        if self.phase != 0:
            raise ValueError("The handoff has already occurred.")
        self.phase = 1


def scored(items, gates, **observations):
    points = round(sum(items.values()), 2)
    return {"points": points, "full_pass": points == 100 and all(gates.values()),
            "checkpoints": items, "gates": gates, "observations": observations}
