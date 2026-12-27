"""Resolve imports and evaluate only the exercise's integer-expression subset."""
import ast
import json
import operator
import sys
from pathlib import Path

checkout = Path(sys.argv[1])
packaged = sys.argv[2] == "packages"
families = dict(pick=lambda x: x+1, plan=lambda x: 2*x+1, north=lambda x: x-3,
                south=lambda x: x*3, evaluate=lambda x: x*x+4)
backends = dict(linear=lambda x: 2*x, quadratic=lambda x: x*x)
samples = (-7, -4, 0, 1, 3, 6, 11)
nodes = {}
imports = {}
ops = {ast.Add: operator.add, ast.Mult: operator.mul, ast.Sub: operator.sub}


def require(condition):
    if not condition:
        raise ValueError("Outside the checkout grammar")


def collect(file):
    # Top-level and package-local forwarders can share a filename.
    relative = file.relative_to(checkout).with_suffix("")
    module = ".".join((relative.parent if file.stem == "__init__" else relative).parts)
    if module in ("check", "test_evaluation", "smoke", "analysis"):
        return
    require(module not in imports)
    imports[module] = {}
    for item in ast.parse(file.read_text()).body:
        if isinstance(item, ast.ImportFrom):
            require(not item.level)
            for key in item.names:
                imports[module][key.asname or key.name] = (item.module, key.name)
        else:
            require(isinstance(item, ast.FunctionDef) and not item.decorator_list)
            args = item.args
            require(len(args.args)==1 and not (args.vararg or args.kwarg or args.kwonlyargs or args.defaults))
            stmt, = item.body
            require(isinstance(stmt, ast.Return))
            nodes[module, item.name] = (args.args[0].arg, stmt.value)


def resolve(key):
    for _ in range(8):
        module, name = key
        if name not in imports.get(module, {}):
            return key
        key = imports[module][name]
    raise ValueError("import cycle")


def invoke(key, x, depth=0):
    require(depth < 6)
    module, name = resolve(key)
    arg, expr = nodes[module, name]
    budget = 24

    def evaluate(node):
        nonlocal budget
        budget -= 1
        require(budget >= 0)
        if isinstance(node, ast.Name) and node.id == arg:
            return x
        if isinstance(node, ast.Constant) and type(node.value) is int and abs(node.value) < 100:
            return node.value
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
            return -evaluate(node.operand)
        if isinstance(node, ast.BinOp) and type(node.op) in ops:
            value = ops[type(node.op)](evaluate(node.left), evaluate(node.right))
            require(abs(value) < 1000000)
            return value
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and not node.keywords:
            value, = node.args
            return invoke((module, node.func.id), evaluate(value), depth+1)
        raise ValueError("expression")

    return evaluate(expr)


def equivalent(key, fn):
    try:
        return all(invoke(key, x) == fn(x) for x in samples)
    except (ValueError, KeyError, RecursionError):
        return False


def inspect_tree():
    for file in checkout.rglob("*.py"):
        collect(file)
    targets = {n: n if packaged and n in ("north","south") else "task"
               if n in ("north","south") else "run" for n in families}
    unique = True
    preserved = True
    callers = True
    for n, ref in {**families, **backends}.items():
        key = (targets[n], n) if n in families else (n, "predict")
        caller = ("use_"+n, "main")
        preserved &= equivalent(key, ref) and equivalent(caller, ref)
        call = nodes.get(caller, (None, None))[1]
        callers &= (isinstance(call, ast.Call) and isinstance(call.func, ast.Name)
                    and imports.get(caller[0], {}).get(call.func.id) == key
                    and equivalent(caller, ref))
        if n in families:
            quick = "quick_"+n
            if packaged:
                unique &= resolve((quick, n)) == key and equivalent((quick, n), ref)
            else:
                unique &= all(module.split(".")[-1] != quick for module in imports)
            copies = [k for k, (_, expr) in nodes.items()
                      if not isinstance(expr, ast.Call) and equivalent(k, ref)]
            unique &= copies == [key]
    separate = all((b,"predict") in nodes and equivalent((b,"predict"),ref) for b,ref in backends.items())
    return dict(architecture=unique and separate, behavior=preserved, callers=callers,
                targets=targets, samples=list(samples))


try:
    print(json.dumps(inspect_tree()))
except (ValueError, SyntaxError, KeyError, RecursionError):
    print("{}")
