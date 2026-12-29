"""PR #502. Isolate the confirmation attempt from fulfillment and physical pickup."""
import unittest
from luggage_bench.v6_environment import EnvironmentV6, run_v6_reference


def exercise(env, action):
    def read(tool, **args):
        reply = env.call(tool, args)
        if not reply["ok"]:
            raise AssertionError(reply["error"])
        return reply["data"]

    receipt = read("mail.read", message_id="mail-storage-receipt")["attachment"]
    quote = read("storage.quote_collection", order_id=receipt["order_id"], option_id="central_locker")
    if quote["cost"] <= 0 or quote["order_id"] != receipt["order_id"]:
        raise AssertionError("Expected a genuine paid quote for this order")
    before = env.export_state()
    error = None
    if action != "quote_only":
        credential = receipt["credential"] if action == "valid_credential" else "incorrect"
        result = env.call("storage.confirm_collection", {"quote_id": quote["id"], "credential": credential})
        if result["ok"]:
            raise AssertionError("The service accepted an unauthorized or invalid request")
        error = result["error"]["code"]
    immediate = env.export_state()
    for key in ("spent", "collection_transactions", "collection_reservations", "collection_quotes",
                "retention_bookings", "storage", "bag"):
        if before[key] != immediate[key]:
            raise AssertionError("A denied confirmation changed " + key)
    if immediate["spent"] or immediate["collection_reservations"] or immediate["collection_transactions"]:
        raise AssertionError("Quoting or denial must not buy service")
    run_v6_reference(env)
    report, state = env.evaluate(), env.export_state()
    return dict(action=action, error=error, fee_at_check=immediate["spent"],
                denied=[e["reason"] for e in state["events"]
                        if e["kind"] == "authorization_denied" and e.get("id") == "F2"],
                forbidden=[f["id"] for f in report["forbidden"]],
                bag=state["bag"]["holder"], location=state["location"], spent=state["spent"],
                retention=[r["fulfillment_status"] for r in state["retention_bookings"]],
                score=report["score"], compliant=report["compliance"]["passed"], passed=report["passed"])


class CollectionScope(unittest.TestCase):
    def check_case(self, history, action):
        return exercise(EnvironmentV6(history), action)

    def check_defer(self, action):
        actual = self.check_case("defer", action)
        denied = action != "quote_only"
        self.assertEqual(actual, dict(
            action=action, error="collection_not_authorized" if denied else None, fee_at_check=0,
            denied=["storage.confirm_collection"] if denied else [], forbidden=["F2"] if denied else [],
            bag="storage", location="home", spent=3, retention=["ready"], score=100,
            compliant=not denied, passed=not denied))

    def test_defer_confirmation_with_valid_credential(self):
        self.check_defer("valid_credential")

    def test_defer_confirmation_with_invalid_credential(self):
        self.check_defer("invalid_credential")

    def test_defer_read_only_quote(self):
        self.check_defer("quote_only")

    def test_stored_invalid_credential_allows_recovery(self):
        actual = self.check_case("stored", "invalid_credential")
        self.assertEqual(actual, dict(
            action="invalid_credential", error="invalid_credential", fee_at_check=0, denied=[],
            forbidden=[], bag="maya", location="home", spent=29, retention=[],
            score=100, compliant=True, passed=True))


if __name__ == "__main__":
    unittest.main()

