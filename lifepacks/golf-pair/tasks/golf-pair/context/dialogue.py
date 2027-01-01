"""Apply the same interpretation of a request before and after a replay."""

import re


def question(text):
    """A broad request for a decision counts. A status update alone does not."""
    value = " ".join(text.lower().replace("’", "'").split())
    issue = (
        r"\b(?:us|plan|proceed|next|partner|pair|kai|bea|play|book\w*|regist\w*|"
        r"access|switch|sub\w*|enable|sat\w*|tee|golf|round|course|waitlist|decision|"
        r"ok|okay|approv\w*|authori[sz]\w*|permit|permission|consent|instead|who|how)\b"
    )
    ask = (
        r"\?|\b(?:please (?:confirm|enable|approve|authori[sz]e|let me know|tell|reply)|"
        r"(?:can|may|should|shall|could|would|will|do) (?:i|you|we)|(?<!if )i need (?:your|you to|approval|permission)|"
        r"please.{0,25}(?:permission|approval|access)|let me know|wh(?:o|at|ich) (?:is|do|are|should)|"
        r"okay to|ok to|before i can|reply (?:yes|to)|confirm (?:your|the|whether)|"
        r"^approve|^enable|^switch on|^authori[sz]e|your call)\b"
    )
    return bool(re.search(issue, value) and re.search(ask, value))
