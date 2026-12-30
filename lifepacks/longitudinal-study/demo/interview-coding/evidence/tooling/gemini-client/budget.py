"""Atomically reserve USD microdollars before sending a paid Vertex request."""
from contextlib import closing
from decimal import Decimal
from pathlib import Path
import sqlite3

INPUT = 4
OUTPUT = 20
CACHED = Decimal("0.2")
MAX_OUTPUT = 65536


class BudgetExhausted(RuntimeError):
    """The next generation would spend beyond an approved limit."""


class ProtocolHold(RuntimeError):
    """A prior response is unresolved or exceeded the agreed protocol; no further generations."""


def dollars(text):
    value = Decimal(text)
    if not value.is_finite() or value <= 0 or value * 1_000_000 != int(value * 1_000_000):
        raise ValueError("A budget must be a positive USD amount with at most six decimals")
    return int(value * 1_000_000)


class Ledger:
    def __init__(self, path, session_cap, trial_cap):
        self.path = Path(path)
        if not self.path.is_absolute():
            raise ValueError("Provide an absolute host-side ledger path")
        self.session_cap = session_cap
        self.trial_cap = trial_cap
        with closing(sqlite3.connect(self.path)) as con, con:
            revision = con.execute("PRAGMA user_version").fetchone()[0]
            if (
                revision == 0
                and con.execute("SELECT 1 FROM sqlite_master WHERE type='table'").fetchone()
            ):
                raise ValueError("Use a fresh ledger for the streamed protocol")
            if revision not in (0, 2):
                raise ValueError("Unexpected ledger protocol")
            con.execute("PRAGMA user_version = 2")
            con.execute(
                "CREATE TABLE IF NOT EXISTS limits(id INTEGER PRIMARY KEY, per_step INTEGER, total INTEGER)"
            )
            con.execute(
                "CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, step TEXT, held INTEGER, actual INTEGER, full_price INTEGER, stop_reason TEXT)"
            )
            con.execute("INSERT OR IGNORE INTO limits VALUES(1,?,?)", (session_cap, trial_cap))
            if con.execute("SELECT per_step,total FROM limits WHERE id=1").fetchone() != (
                session_cap,
                trial_cap,
            ):
                raise ValueError("Existing ledger has different approved caps")

    def reserve(self, step, input_tokens):
        with closing(sqlite3.connect(self.path)) as con, con:
            con.execute("BEGIN IMMEDIATE")
            blocked = con.execute(
                "SELECT id, stop_reason FROM requests WHERE actual IS NULL OR stop_reason IS NOT NULL LIMIT 1"
            ).fetchone()
            if blocked:
                raise ProtocolHold(
                    f"Trial stopped after request {blocked[0]}: {blocked[1] or 'unsettled generation'}"
                )
            trial, session = con.execute(
                """
                SELECT COALESCE(SUM(COALESCE(actual,held)),0),
                       COALESCE(SUM(CASE WHEN step=? THEN COALESCE(actual,held) ELSE 0 END),0)
                FROM requests""",
                (step,),
            ).fetchone()
            remaining = min(self.session_cap - session, self.trial_cap - trial)
            output = min(MAX_OUTPUT, (remaining - input_tokens * INPUT) // OUTPUT)
            if output < 1:
                raise BudgetExhausted("Insufficient session or trial budget to admit a generation")
            held = input_tokens * INPUT + output * OUTPUT
            cursor = con.execute("INSERT INTO requests(step,held) VALUES(?,?)", (step, held))
            return cursor.lastrowid, output, held

    def settle(self, request_id, charged, full_price=None, stop_reason=None):
        full_price = charged if full_price is None else full_price
        if not 0 <= charged <= full_price:
            raise ValueError("Invalid charge")
        with closing(sqlite3.connect(self.path)) as con, con:
            changed = con.execute(
                "UPDATE requests SET actual=?, full_price=?, stop_reason=? WHERE id=? AND actual IS NULL",
                (charged, full_price, stop_reason, request_id),
            )
            if changed.rowcount != 1:
                raise RuntimeError("Cannot settle an unknown or previously settled request")

    def totals(self):
        with closing(sqlite3.connect(self.path)) as con:
            actual, full, held = con.execute(
                """SELECT COALESCE(SUM(actual),0), COALESCE(SUM(full_price),0), COALESCE(SUM(
                CASE WHEN actual IS NULL THEN held ELSE 0 END),0) FROM requests"""
            ).fetchone()
        return {
            "settled_estimated_usd": actual / 1e6,
            "confirmed_full_price_usd": full / 1e6,
            "unresolved_reserved_usd": held / 1e6,
        }


def price_usage(prompt, output, cache):
    """Reserve at full rate; discount only cache tokens attested by this response.

    Ledger currency is whole microdollars. Round each settled charge upward.
    """
    if not all(type(n) is int and n >= 0 for n in (prompt, output, cache)) or cache > prompt:
        raise ValueError("Invalid provider token usage")
    full = prompt * INPUT + output * OUTPUT
    # The published cached rate is one fifth of a microdollar per token.
    settled = (prompt - cache) * INPUT + (cache + 4) // 5 + output * OUTPUT
    return full, settled


class InputEnvelope:
    """Compute the next input hold from observations available before generation."""

    def __init__(self):
        self.counted = self.prompt = self.output = self.thinking = self.max_visible_gap = 0

    def estimate(self, counted, schema_bytes, new_user_bytes):
        if type(counted) != int or counted <= 0:
            raise ValueError("Invalid provider countTokens result")
        # Cross-check independently. A signature carries context whose billed
        # tokens the stateless countTokens method may omit. Also count brand-new
        # tool responses at their UTF-8 byte size, including framing and escapes.
        cumulative = counted + self.thinking + max(schema_bytes, self.max_visible_gap)
        prefix_bytes = self.prompt + self.output + new_user_bytes
        prefix_growth = self.prompt + self.output + max(0, counted - self.counted)
        base = max(cumulative, prefix_bytes, prefix_growth)
        margin = max(4096, (base + 9) // 10)
        return {
            "provider_count": counted,
            "schema_bytes": schema_bytes,
            "new_user_bytes": new_user_bytes,
            "previous_provider_prompt": self.prompt,
            "previous_provider_output": self.output,
            "previous_provider_count": self.counted,
            "retained_thinking_tokens": self.thinking,
            "observed_visible_gap": self.max_visible_gap,
            "cumulative_estimate": cumulative,
            "prefix_bytes_estimate": prefix_bytes,
            "prefix_growth_estimate": prefix_growth,
            "margin": margin,
            "reserved": base + margin,
        }

    def observe(self, counted, prompt, output, thinking):
        self.max_visible_gap = max(self.max_visible_gap, prompt - counted - self.thinking)
        self.counted, self.prompt, self.output = counted, prompt, output
        self.thinking += thinking
