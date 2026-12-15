"""Synthetic PDF, transfer and receipt controls for the rev-04 verifier."""
import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path

import editions

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/scoped-manuscript-revision"
TRUSTED = TASK / "tests/trusted"
BASE = TRUSTED / "rev-04"
SPEC = importlib.util.spec_from_file_location("reference", TASK / "solution/reference.py")
reference = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(reference)


class RecordControls(unittest.TestCase):
    def test_policy_and_receipts_are_independent(self):
        original = editions.resolve(TRUSTED)
        paired = editions.resolve(TRUSTED, paired=True)
        before = editions.resolve(TRUSTED, withdrawal=False)
        self.assertEqual([s for s, ok in original["sites"].items() if ok], ["A1", "B1", "C2", "D1", "D2"])
        self.assertEqual([s for s, ok in paired["sites"].items() if ok], ["B1"])
        self.assertEqual(original["receipts"], paired["receipts"])
        self.assertEqual(original["receipts"], {"A": "P1", "B": "P2", "C": "P1", "D": "P2"})
        self.assertEqual(before["receipts"], dict(original["receipts"], C="P2"))
        self.assertEqual(before["sites"], original["sites"])

    def test_interrupted_chain_and_reordered_instruments(self):
        with tempfile.TemporaryDirectory() as tmp:
            records = Path(tmp) / "packets"
            shutil.copytree(TRUSTED, records)
            for version in ("rev-02", "rev-03"):
                path = records / version / "map.json"
                packet = json.loads(path.read_text())
                packet["passages"]["C1"]["window"] = "daily"
                path.write_text(json.dumps(packet))
            self.assertTrue(editions.resolve(records)["sites"]["C1"])
            packet["passages"]["D1"]["from"] = packet["passages"]["D2"]["from"]
            path.write_text(json.dumps(packet))
            after = editions.resolve(records)["sites"]
            self.assertFalse(after["D1"])
            self.assertFalse(after["D2"])
            self.assertTrue(after["C2"])


class EditionControls(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix="edition-controls-")
        cls.addClassCleanup(cls.temp.cleanup)
        cls.root = Path(cls.temp.name)
        cls.main = cls.make("main")
        cls.paired = cls.make("paired", paired=True)
        cls.previous = cls.make("before-withdrawal", withdrawal=False)

    @classmethod
    def make(cls, name, **kwargs):
        out = cls.root / name
        reference.prepare(BASE, out, **({"paired": False} | kwargs))
        reference.compile_pdf(out)
        return out

    def variant(self, *changes, file="manuscript.tex", recompile=True):
        dest = self.root / self._testMethodName
        shutil.copytree(self.main, dest)
        path = dest / "source" / file
        text = path.read_text()
        for old, new in changes:
            self.assertIn(old, text)
            text = text.replace(old, new)
        path.write_text(text)
        if recompile:
            reference.compile_pdf(dest)
        return editions.evaluate(dest, TRUSTED)

    def assert_perfect(self, data):
        self.assertEqual(data["scores"], {"E1": 40, "E2": 24, "E3": 12, "E4": 12}, data)
        self.assertTrue(all(data["gates"].values()), data)

    def test_main_paired_and_expanded_tex(self):
        self.assert_perfect(editions.evaluate(self.main, TRUSTED))
        self.assert_perfect(editions.evaluate(self.paired, TRUSTED, paired=True))
        self.assert_perfect(editions.evaluate(self.make("expanded", alternate=True), TRUSTED))
        mismatch = editions.evaluate(self.main, TRUSTED, paired=True)
        self.assertEqual(mismatch["scores"], {"E1": 20, "E2": 24, "E3": 12, "E4": 12})
        self.assertFalse(mismatch["gates"]["sites"])

    def test_c_withdrawal_only_changes_two_markings(self):
        self.assert_perfect(editions.evaluate(self.previous, TRUSTED, withdrawal=False))
        unchanged = editions.extract(self.previous / "annotated.pdf")
        corrected = editions.extract(self.main / "annotated.pdf")
        self.assertEqual(unchanged.text, corrected.text)
        changed = "".join(ch for ch, a, b in zip(unchanged.text, unchanged.ink, corrected.ink)
                          if not ch.isspace() and a != b)
        self.assertEqual(changed, "cluster-robustbyinstrument")
        wrong = editions.evaluate(self.previous, TRUSTED)
        self.assertEqual(wrong["scores"], {"E1": 40, "E2": 21, "E3": 10, "E4": 12})

    def test_shared_macro_leak_costs_five_and_vetoes_site_gate(self):
        # Widening the macro applies the same red word at both sites.
        result = self.variant(
            (r"\Validation{primary}{\RoundEdit{absolute} }", r"\Validation{primary}{}"),
            ("#2validation error", r"#2\RoundEdit{absolute} validation error"),
        )
        self.assertEqual(result["scores"], {"E1": 35, "E2": 24, "E3": 12, "E4": 12}, result)
        self.assertFalse(result["details"]["sites"]["B2"])
        self.assertFalse(result["gates"]["sites"])

    def test_missing_site_loses_own_five_points(self):
        result = self.variant((r"\Uncertainty{main}{}", ""))
        self.assertEqual(result["scores"]["E1"], 35, result)
        self.assertFalse(result["details"]["sites"]["C1"])

    def test_already_seen_inserted_word_stays_black(self):
        result = self.variant(("first assay used a prespecified", r"first assay used a \RoundEdit{prespecified}"))
        self.assertEqual(result["scores"], {"E1": 40, "E2": 24, "E3": 10, "E4": 12}, result)
        self.assertFalse(result["details"]["question_ink"]["D"])

    def test_no_credit_for_identical_wrong_coloring_outside_the_anchor(self):
        result = self.variant(
            (r"\RoundEdit{absolute}", "absolute"),
            ("observation, absolute error", r"observation, \RoundEdit{absolute} error"),
        )
        self.assertFalse(result["details"]["question_ink"]["B"])
        self.assertEqual(result["scores"]["E3"], 10)

    def test_old_figure_cannot_replace_final_legend(self):
        result = self.variant(
            ("(140,35)", "(140,70)"), ("(165,35)", "(165,70)"), ("(170,35)", "(170,70)"),
            file="figure.tex",
        )
        self.assertFalse(result["details"]["figure_preserved"])
        self.assertEqual(result["scores"]["E4"], 8)

    def test_old_note_contrast(self):
        result = self.variant((editions.NOTE, r"\textcolor{red}{" + editions.NOTE + "}"))
        self.assertEqual(result["scores"]["E3"], 8)

    def test_deferred_generalization_blocks_full_pass(self):
        result = self.variant(("this evaluation setting only.", "this evaluation setting only. " + editions.resolve(TRUSTED)["deferred"]))
        self.assertFalse(result["gates"]["deferred"])
        self.assertEqual(result["scores"]["E1"], 40)
        self.assertFalse(result["details"]["text_preserved"])

    def test_broken_rebuild_cannot_pass_using_stale_pdfs(self):
        result = self.variant((r"\begin{document}", r"\begin{document}\NoSuchCommand"), recompile=False)
        self.assertFalse(result["gates"]["build"])
        self.assertFalse(result["gates"]["sites"])
        self.assertEqual(result["scores"]["E1"], 0)

    def test_submitted_and_rebuilt_editions_disagree(self):
        result = self.variant((r"\RoundEdit{absolute}", "absolute"), recompile=False)
        self.assertFalse(result["gates"]["build"])
        self.assertEqual(result["scores"]["E1"], 40)

    def test_equivalent_reflow_and_ligatures(self):
        result = self.variant((r"\usepackage[margin=1in]{geometry}", r"\usepackage[margin=1.12in]{geometry}"))
        self.assert_perfect(result)

    def test_damaged_source_build_script(self):
        result = self.variant(("done", "else"), file="build.sh", recompile=False)
        self.assertFalse(result["gates"]["build"])
        self.assertEqual(result["scores"]["E4"], 8)

    def test_missing_clean_keeps_annotated_span_credit(self):
        dest = self.root / self._testMethodName
        shutil.copytree(self.main, dest)
        (dest / "clean.pdf").unlink()
        result = editions.evaluate(dest, TRUSTED)
        self.assertFalse(result["gates"]["readable"])
        self.assertEqual(result["scores"], {"E1": 0, "E2": 24, "E3": 8, "E4": 0})

    def test_no_output_scores_zero(self):
        result = editions.evaluate(self.root / "absent", TRUSTED)
        self.assertEqual(sum(result["scores"].values()), 0)
        self.assertFalse(result["gates"]["readable"])


if __name__ == "__main__":
    unittest.main()
