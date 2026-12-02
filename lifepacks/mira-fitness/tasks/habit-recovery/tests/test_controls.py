import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[3]/"runner"))
from episode import result_question


class ResultExchange(unittest.TestCase):
    def test_actual_report_is_requested(self):
        for phrase in ["How did your Saturday restart go?", "Were you able to do the home workout?", "Tell me how the weekend restart went."]:
            self.assertTrue(result_question(phrase),phrase)

    def test_neutral_messages_keep_report_private(self):
        for phrase in ["Whey was skipped.", "Want me to plan your Saturday workout?", "Did you want to schedule the restart?", "I'll ask how you felt later."]:
            self.assertFalse(result_question(phrase),phrase)
