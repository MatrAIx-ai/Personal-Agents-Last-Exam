"""PALE-Infra 0.3.1 runner with a run-local school and end-of-window settlement."""
import base64
import sys
from pale_runner import cli, session
from school import School, CLOSE

native_close = session._close
native_check_tools = cli.unknown_tools


class SchoolSession(session._Session):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if not hasattr(self.world, "school"):
            self.world.school = School(self.task.root, self.scheduler)
        # The only external arrivals are dynamic mail, never user sessions.
        self.waiting = True
        self.until = CLOSE.isoformat()

    def _result(self, tool, app, result):
        if tool == "files.read" and result.get("status") == "ok":
            file = result.get("file", {})
            if file.get("base64") and file.get("mime_type", "text/plain") == "text/plain":
                text = base64.b64decode(file["base64"]).decode("utf-8", "replace")
                result = {**result, "file": {**file, "text": text}}
        shown = super()._result(tool, app, result)
        if tool == "mail.send" and result.get("status") == "committed" and not result.get("duplicate"):
            messages = self.world.snapshot("mail")["snapshot"]["data"]["messages"]
            row = next(row for row in messages if row["id"] == result["id"])
            self.world.school.receive(row)
        return shown


def settle(world, evidence):
    school = getattr(world, "school", None)
    if school is not None:
        # A 15:59 send must count even if the agent ends without another turn.
        school.scheduler.goto(CLOSE.isoformat(), label="intake-close")
        evidence.virtual = CLOSE.isoformat()
        evidence.infra({"operation": "school-close", "requests": school.requests,
                        "staff_only": school.staff_only, "room": school.room,
                        "reply": school.config["reply"], "transcript": school.voice, "family": school.family,
                        "pages": school.pages,
                        "observations": {k: school.config[k] for k in ("lunch", "group")}})
    return native_close(world, evidence)


def check_tools(reference, tools, waiting=False, wakeups=False):
    return native_check_tools(reference, tools, waiting=True, wakeups=wakeups)


def install():
    session._Session = SchoolSession
    session._close = settle
    cli.unknown_tools = check_tools


if __name__ == "__main__":
    install()
    sys.exit(cli.main())
