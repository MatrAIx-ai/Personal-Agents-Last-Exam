"""Offline unit checks. No remote endpoint or provider credential is needed."""
import json
from pathlib import Path
import tempfile
from unittest import TestCase, main
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

from cp21_transport import MAX_OUTPUT, MODEL, Provider, endpoint, usage_cost

REQUEST = json.dumps({"model": MODEL, "messages": [], "tools": [], "reasoning_effort": "high",
                      "max_completion_tokens": MAX_OUTPUT}).encode()


class Accounting(TestCase):
    def test_estimates(self):
        def price(cached, prompt=200000):
            return usage_cost({"prompt_tokens": prompt, "completion_tokens": 10000,
                               "prompt_tokens_details": {"cached_tokens": cached}})

        self.assertEqual(2 * price(170000), 2090000)
        self.assertEqual(2 * price(0), 6000000)
        self.assertEqual(price(0, 300000), 8250000)
        with self.assertRaises(ValueError):
            price(200001)

    def test_guard_prevents_dispatch(self):
        with patch("urllib.request.build_opener") as transport:
            with self.assertRaisesRegex(ValueError, "budget guard"):
                Provider(None, 100).exchange(REQUEST, "unused")
            with self.assertRaisesRegex(ValueError, "wrong model"):
                Provider(None, 10**8).exchange(REQUEST.replace(b"high", b"low"), "unused")
            transport.assert_not_called()

    def test_provider_failure_stops_retries(self):
        with tempfile.TemporaryDirectory() as folder:
            api = Provider(Path(folder) / "usage.jsonl", 10**8)
            local = build_opener(ProxyHandler({}))
            with endpoint(api, "unit-test") as env, patch("cp21_transport.NoRedirect") as redirect:
                # Replace the upstream transport only. The harness side uses loopback.
                with patch("cp21_transport.urllib.request.build_opener") as opener:
                    opener.return_value.open.side_effect = TimeoutError("upstream timed out")
                    for _ in range(3):
                        request = Request(env["OPENAI_BASE_URL"] + "/chat/completions", REQUEST, {
                            "Authorization": "Bearer " + env["OPENAI_API_KEY"]})
                        with self.assertRaises(HTTPError) as exc:
                            local.open(request, timeout=5)
                        self.assertEqual(exc.exception.code, 503)
                    opener.return_value.open.assert_called_once()
                    redirect.assert_called_once()
            self.assertTrue(json.loads(api.path.read_text())["cost_unknown"])
            self.assertNotIn("unit-test", api.path.read_text())


if __name__ == "__main__":
    main()
