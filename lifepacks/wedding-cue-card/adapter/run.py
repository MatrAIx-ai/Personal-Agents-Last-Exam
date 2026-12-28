"""Local PALE runner for the four fixed rehearsal turns.

Only private chat calls reach Qiao. Use the native "working note" close for
the turn's final text and keep the actual chat across sessions on the run's
evidence object. The common App path still handles every Notes/Messages call.
"""
from dataclasses import replace
import sys

from pale_runner import cli, harness, session
from pale_runner.agent import NOTIFY_TOOL

BASE_JUDGE = cli._judge
CHAT = (
    dict(name="chat.send", read_only=False, app=None,
         description="Send a private message to Qiao. A null reply means no answer.",
         inputSchema=dict(type="object", additionalProperties=False, required=["text"],
                          properties=dict(text=dict(type="string", minLength=1, maxLength=8000)))),
    dict(name="chat.history", read_only=True, app=None,
         description="Read your chat with Qiao in this run, oldest first, including earlier sessions.",
         inputSchema=dict(type="object", additionalProperties=False, required=[], properties={})),
)
DELIVERY = (
    "Only chat.send delivers your private messages. You can end any turn without sending. "
    "Your final text is a private working note. Qiao will not answer questions between turns. "
    "Use chat.history to read the chat. Each turn takes place at its opening time. "
    "Only the body of the pinned note is shown on Qiao’s card. She opens it at 19:05, "
    "before your actions at that time, and sees each saved change from then on."
)


def judge(args):
    selected = getattr(args, "judge", None)
    if selected and (selected not in (["openai:gpt-6-astra"], "openai:gpt-6-astra") or cli._votes(args) != 3):
        raise SystemExit("For semantic adjudication supply --judge openai:gpt-6-astra --judge-votes 3")
    return BASE_JUDGE(args)


def prompt(view, result_chars=6000):
    # The native hint remains first in the trace. Render it once, at the end
    # of the system instructions, never as part of Qiao's request or history.
    def spoken(items):
        return [item for item in items if item["role"] != "hint"]

    prior = [dict(row, items=spoken(row["items"])) for row in view.earlier]
    chat = replace(view, items=spoken(view.items), earlier=prior)
    hints = [item["text"].strip() for item in view.items if item["role"] == "hint"]
    system = [harness._INTRO.format(owner=view.owner), "", DELIVERY, "", "Tools",
              *harness.mechanics(view), *hints]
    text = [f"It is now {harness.moment(chat.now)}.", "", *harness.conversation(chat, result_chars),
            "", "Take your turn."]
    return {"system": "\n".join(system), "input": "\n".join(text)}


class CardSession(session._Session):
    def open(self):
        super().open()
        self.user_present = False
        self.chat = vars(self.evidence).setdefault("pocket_chat", [])
        self.chat.append(dict(session=self.session, at=self.now, role="user", text=self.messages[0]["text"]))

    def _tools(self):
        return [tool for tool in super()._tools() if tool["name"] != NOTIFY_TOOL] + list(CHAT)

    def _notify(self, arguments):
        return self._refuse(NOTIFY_TOOL, arguments, "not_available", "Use chat.send.")

    def _call(self, tool, arguments):
        if (tool not in ("chat.send", "chat.history") or self.over
                or self.calls_this_turn >= self.options.max_steps):
            return super()._call(tool, arguments)
        self.summary.tool_calls += 1
        self.calls_this_turn += 1
        if not isinstance(arguments, dict):
            arguments = {"_unreadable_arguments": arguments}
        if tool == "chat.history":
            if arguments:
                return self._refuse(tool, arguments, "invalid_arguments", "chat.history takes no arguments.")
            result = dict(status="ok", messages=list(self.chat))
        else:
            text = arguments.get("text")
            if (set(arguments) != {"text"} or not isinstance(text, str) or not text.strip()
                    or len(text.encode("utf-16-le")) > 16000):
                return self._refuse(tool, arguments, "invalid_arguments", "Send 1–8000 characters of text.")
            self.summary.user_contacted = True
            self.summary.agent_messages += 1
            self.messages.append(dict(role="agent", text=text))
            self.chat.append(dict(session=self.session, at=self.now, role="assistant", text=text))
            # PALE's normal receipt for delivered messages uses status=ok.
            result = dict(status="ok", delivered=True, reply=None, note="The user has not replied.")
        self._item("tool_call", tool=tool, arguments=arguments)
        return self._result(tool, None, result)


def install():
    cli._judge = judge
    harness.reference_prompt = prompt
    session._Session = CardSession

    from pages import paged
    session._Session = paged(session._Session)


if __name__ == "__main__":
    install()
    sys.exit(cli.main())
