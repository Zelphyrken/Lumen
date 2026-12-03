"""Independent exact fixtures. Python/SymPy is development-only."""
import json
import random
from pathlib import Path
import sympy as s

rng = random.Random(20261203)
fixtures = {"seed": 20261203, "sympy": s.__version__, "vectors": [], "matrices": [], "field": []}
for _ in range(30):
    u, v = [[rng.randint(-5, 5) for _ in range(3)] for _ in range(2)]
    fixtures["vectors"].append({"u": u, "v": v, "dot": str(s.Matrix(u).dot(s.Matrix(v))), "cross": [str(x) for x in s.Matrix(u).cross(s.Matrix(v))]})
for _ in range(20):
    a = [[rng.randint(-4, 4) for _ in range(3)] for _ in range(3)]
    x = [rng.randint(-5, 5) for _ in range(3)]
    fixtures["matrices"].append({"a": a, "x": x, "result": [str(v) for v in s.Matrix(a) * s.Matrix(x)]})
for _ in range(30):
    coefficients = [rng.randint(-4, 4) for _ in range(4)]
    value = sum(c * basis for c, basis in zip(coefficients, [1, s.sqrt(2), s.sqrt(3), s.sqrt(6)]))
    inv = s.expand(s.radsimp(1 / value)) if value != 0 else s.Integer(0)
    parts = [inv.coeff(s.sqrt(i)) for i in (2, 3, 6)]
    constant = s.simplify(inv - sum(c * s.sqrt(i) for c, i in zip(parts, (2, 3, 6))))
    fixtures["field"].append({"c": coefficients, "sign": int(s.sign(value)), "inverse": [str(v) for v in [constant] + parts] if value != 0 else None})
target = Path(__file__).parent.parent / "tests" / "fixtures" / "sympy.json"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(fixtures, indent=2) + "\n", encoding="utf-8")
print(f"SymPy {s.__version__}: {sum(len(fixtures[k]) for k in ('vectors','matrices','field'))} exact fixtures; seed 20261203")
