"""Exercise the exposed tool on a real stdio connection without a model."""
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest

import episode as ep
from episode import s


class ProjectionSession(unittest.TestCase):
    def test_public_actions(self):
        env = {k: os.environ[k] for k in ("PATH", "LANG", "TMPDIR", "PALE_ROOT", "CUTROOM_ROOT")
               if k in os.environ}
        program = Path(__file__).with_name("booth_mcp.py")
        with subprocess.Popen([sys.executable, "-B", str(program)], env=env, text=True,
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
            def rpc(method, **params):
                rpc.index += 1
                req = dict(jsonrpc="2.0", id=rpc.index, method=method, params=params)
                proc.stdin.write(json.dumps(req)+"\n")
                proc.stdin.flush()
                response = json.loads(proc.stdout.readline())
                self.assertEqual(response["id"], rpc.index)
                return response

            rpc.index = 0
            try:
                rpc("initialize", protocolVersion="2025-11-25", capabilities={},
                    clientInfo={"name": "projection-test", "version": "1"})
                proc.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
                self.assertEqual(rpc("tools/list")["result"]["tools"], [ep.TOOL])
                bad = rpc("tools/call", name="env.apply_event", arguments={})
                self.assertEqual(bad["error"]["code"], -32601)
                game = ep.Game()
                for actions in ([{"op":"read","folder":"amendments"}, *s.REF[:6]],
                                [dict(s.REF[5], cards="0"*192), *s.REF[6:8]],
                                [{"op":"wait","to":"16:18"}, *s.REF[8:]],
                                [{"op":"finish"}]):
                    raw = json.dumps(actions)
                    reply = rpc("tools/call", name="act", arguments={"action":raw})
                    output = json.loads(reply["result"]["content"][0]["text"])
                    self.assertEqual(output, game.act(raw))
                self.assertEqual(game.grade()["score"], 100)
            finally:
                proc.stdin.close()
                self.assertEqual(proc.wait(timeout=30), 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
