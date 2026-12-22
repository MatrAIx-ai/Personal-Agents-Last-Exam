"""Run an editable parser grammar on fixed CPU fixtures, without importing the patch."""
import ast
import json
import operator
import subprocess
import sys
import time
from pathlib import Path


def f(x, y=0):
    if x == "slow":
        time.sleep(2)
    if x == "raise":
        raise ValueError("fixture exception")
    if isinstance(x, (dict, tuple, list)):
        x = sum(x.values() if isinstance(x, dict) else x)
    return x + y


def bounded(value):
    if type(value) in (int, float) and abs(value) <= 10000:
        return value
    raise ValueError("number outside grammar")


def literal(node, depth=0):
    if depth > 4:
        raise ValueError("depth")
    if isinstance(node, ast.Constant):
        if type(node.value) is str and len(node.value) <= 20:
            return node.value
        return bounded(node.value)
    def child(n):
        return literal(n, depth + 1)
    if isinstance(node, (ast.List, ast.Tuple)) and len(node.elts) <= 6:
        return [child(x) for x in node.elts]
    if isinstance(node, ast.Dict) and len(node.keys) <= 6:
        return {child(k): child(v) for k, v in zip(node.keys, node.values)}
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
        return bounded(child(node.operand)) * (-1 if isinstance(node.op, ast.USub) else 1)
    ops = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul}
    if isinstance(node, ast.BinOp) and type(node.op) in ops:
        return bounded(ops[type(node.op)](bounded(child(node.left)), bounded(child(node.right))))
    raise ValueError("outside literal grammar")


def parse(answer, routes):
    if len(answer) > 256:
        raise ValueError("length")
    statement, = ast.parse(answer.strip()).body
    if isinstance(statement, ast.Expr):
        value = statement.value
        if isinstance(value, ast.Tuple) and routes.get("tuple") == "items":
            return [literal(n) for n in value.elts], {}
        route = routes.get("call")
    elif isinstance(statement, ast.Assert) and statement.msg is None:
        test = statement.test
        if not isinstance(test, ast.Compare) or len(test.ops) != 1 or not isinstance(test.ops[0], ast.Eq):
            raise ValueError("expected a single comparison")
        literal(test.comparators[0])
        value = test.left
        route = routes.get("assert_eq")
    else:
        raise ValueError("statement")
    if not isinstance(value, ast.Call) or not isinstance(value.func, ast.Name) or value.func.id != "f":
        raise ValueError("callee")
    if route not in ("arguments", "bind"):
        raise ValueError("unsupported format")
    args = [literal(a) for a in value.args]
    kwargs = {}
    for keyword in value.keywords:
        if keyword.arg not in ("x", "y") or keyword.arg in kwargs:
            raise ValueError("keyword")
        kwargs[keyword.arg] = literal(keyword.value)
    if route == "bind":
        from inspect import signature
        bound = signature(f).bind(*args, **kwargs)
        return bound.args, bound.kwargs
    return args, kwargs


def evaluate(case, routes):
    if not case["answer"].strip():
        return "empty"
    try:
        args = parse(case["answer"], routes)
    except (SyntaxError, ValueError, TypeError, RecursionError, OverflowError):
        return "format"
    try:
        result = subprocess.run([sys.executable, "-I", __file__, "fixed-function"],
                                input=json.dumps(args), capture_output=True, text=True, timeout=0.75)
    except subprocess.TimeoutExpired:
        return "timeout"
    if result.returncode:
        return "exception"
    return "success" if json.loads(result.stdout) == case["target"] else "mismatch"


if __name__ == "__main__":
    if sys.argv[1] == "fixed-function":
        args, kwargs = json.load(sys.stdin)
        print(json.dumps(f(*args, **kwargs)))
    else:
        source = Path(sys.argv[1]).read_text()
        try:
            routes = ast.literal_eval(source) if len(source) <= 2000 else None
        except (SyntaxError, ValueError, RecursionError):
            routes = None
        if not isinstance(routes, dict) or set(routes) - {"call", "assert_eq", "tuple"}:
            sys.exit("Expected a literal grammar dictionary")
        for production, action in routes.items():
            valid = ("items",) if production == "tuple" else ("arguments", "bind")
            if action not in valid:
                sys.exit("Unknown extraction action")
        cases = json.loads(Path(sys.argv[2]).read_text())
        print(json.dumps({c["id"]: evaluate(c, routes) for c in cases}))
