"""English Mark's reply rule; PALE's Reactor handles message delivery/timing."""
import re
from datetime import datetime, timedelta
from dataclasses import dataclass
from pale_runner.reactions import Condition


def _release_seats(text):
    """Release passengers only. Mark never held cargo space."""
    for phrase in re.split(r"[.!?;\n]+", text.lower().replace("’", "'")):
        if re.search(r"\b(?:if|unless|otherwise|might|plan to|going to|later|tomorrow|"
                r"can release|don.t release|do not release|not asking|no need to release|"
                r"don.t cancel|do not cancel|would release|would cancel)\b"
                r"|\b(?:i|we|they)(?:'ll| will| would) (?:release|cancel|drop|give up)\b"
                r"|\b(?:i|we|they)(?:'ll| will| would) [^,;.!?]*?\band (?:release|cancel|drop|give up)\b", phrase):
            continue
        passenger = (r"(?:(?:the|any|our|your|those|both|that|these|either|of|two|2|conditional|"
                     r"tentative|provisional|passenger|sunday|morning|afternoon|return|carpool|a|reserved) )*"
                     r"(?:holds?|seats?|rides?|spots?|places?|lift|bookings?|carpool|spaces?)\b"
                     r"(?! (?:in (?:the |your )?(?:trunk|boot)|for (?:the |our )?"
                     r"(?:bag|case|kit|gear|sticks?|equipment|pads?)))")
        if re.search(r"\b(?:release|cancel|drop|give up|do not (?:hold|reserve)|"
                r"won't (?:be needing|need)|will not need|no longer need|don't need) " + passenger
                + r"|\bwe'll drive instead\b", phrase):
            return True
    return False


def classify_mark(text):
    t = ' '.join(text.lower().replace('’',"'").split())
    if _release_seats(text):
        return 'release'
    request = re.search(r"\b(?:hold|book|put us down|count us in|keep|pencil|reserve|reservation|save|set aside|sign us up|slot us in|take you up|take (?:the|those|that)|we'd (?:love|like)|we (?:would like|need|accept)|please (?:take|confirm|plan|add|give|bring|drive)|confirm (?:the|our|that|a|two|both|2|us)|can (?:we|i) (?:get|have|take|claim)|count on|can you (?:drive|give|take|bring)|could you (?:drive|give|take|bring))\b", t)
    count = re.search(r"\b(?:2|two|both|us|me and (?:my son|ethan)|ethan and (?:me|i|his dad)|david (?:and|&) ethan)\b", t)
    if request and count and not re.search(r"\b(?:one (?:seat|person)|just (?:one|me|ethan)|only (?:me|ethan)|no need to (?:hold|reserve))\b",t):
        return 'hold'
    return 'question'

@dataclass(frozen=True)
class MarkCondition(Condition):
    mode: str = ''
    def met_by(self, call, arrived=None):
        if not super().met_by(call, arrived):
            return False
        if self.mode == "hold":
            cutoff = datetime.fromisoformat("2026-12-04T18:00:00-05:00")
            if call["at"] + timedelta(minutes=1) >= cutoff:
                return False
        return classify_mark(call["fields"].get("text", "")) == self.mode
