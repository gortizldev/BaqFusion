"""Formulación lineal y dos métodos de selección sobre las mismas restricciones."""

from collections import defaultdict
from dataclasses import dataclass, field
from math import inf, isfinite
from time import perf_counter

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import coo_array


@dataclass(frozen=True)
class Choice:
    key: str
    cost_key: str
    cost: int
    benefits: dict[str, int]
    requires: frozenset[str] = frozenset()


@dataclass(frozen=True)
class Problem:
    choices: tuple[Choice, ...]
    budget: int
    conflicts: frozenset[tuple[str, str]] = frozenset()
    capacities: dict[str, tuple[frozenset[str], int]] = field(default_factory=dict)

    def __post_init__(self):
        keys = {c.key for c in self.choices}
        costs, benefits = {}, {}
        if type(self.budget) is not int or not 0 <= self.budget <= 2**53 or len(keys) != len(self.choices):
            raise ValueError("Presupuesto o identificadores inválidos.")
        for c in self.choices:
            if (type(c.cost) is not int or not 0 <= c.cost <= 2**53
                    or costs.setdefault(c.cost_key, c.cost) != c.cost
                    or not c.requires <= keys):
                raise ValueError("Costo o dependencia inconsistente.")
            if any(type(v) is not int or v < 0 or benefits.setdefault(k, v) != v
                   for k, v in c.benefits.items()):
                raise ValueError("Beneficio inconsistente.")
        if (any(a == b or a not in keys or b not in keys for a, b in self.conflicts)
                or any(not members <= keys or type(limit) is not int or limit < 0
                       for members, limit in self.capacities.values())):
            raise ValueError("Incompatibilidad o capacidad inválida.")

    def metrics(self, ids: set[str]) -> tuple[int, int]:
        costs, benefits = {}, {}
        for c in self.choices:
            if c.key in ids:
                costs[c.cost_key] = c.cost
                benefits.update(c.benefits)
        return sum(costs.values()), sum(benefits.values())

    def feasible(self, ids: set[str]) -> bool:
        return (ids <= {c.key for c in self.choices}
                and all(c.requires <= ids for c in self.choices if c.key in ids)
                and all(not {a, b} <= ids for a, b in self.conflicts)
                and all(len(ids & keys) <= limit for keys, limit in self.capacities.values())
                and self.metrics(ids)[0] <= self.budget)


@dataclass(frozen=True)
class Solution:
    ids: tuple[str, ...]
    status: str
    cost: int
    score: int
    seconds: float
    mip_gap: float | None = None
    feasible: bool = True


def formulate(problem: Problem) -> tuple[np.ndarray, LinearConstraint, np.ndarray]:
    choices = problem.choices
    index = {c.key: i for i, c in enumerate(choices)}
    cost_users, benefit_users = defaultdict(list), defaultdict(list)
    for i, c in enumerate(choices):
        cost_users[c.cost_key].append(i)
        for key in c.benefits:
            benefit_users[key].append(i)
    cost_values = {c.cost_key: c.cost for c in choices}
    benefit_values = {key: value for c in choices for key, value in c.benefits.items()}
    rows, columns, values, upper = [], [], [], []
    objective = [0.] * len(choices)
    budget = {}

    def constrain(coefficients: dict[int, int], maximum: int) -> None:
        for column, value in coefficients.items():
            rows.append(len(upper))
            columns.append(column)
            values.append(value)
        upper.append(maximum)

    # Desempate por costo y cardinalidad, con penalización total inferior a una unidad primaria.
    total_cost = max(1, sum(cost_values.values()))
    for key, users in sorted(cost_users.items()):
        j = len(objective)
        cost = cost_values[key]
        objective.append(cost / (4 * total_cost))
        budget[j] = cost
        for i in users:
            constrain({i: 1, j: -1}, 0)
        constrain({j: 1, **{i: -1 for i in users}}, 0)
    for key, users in sorted(benefit_users.items()):
        j = len(objective)
        objective.append(-float(benefit_values[key]))
        constrain({j: 1, **{i: -1 for i in users}}, 0)
    constrain(budget, problem.budget)
    for i, c in enumerate(choices):
        objective[i] = 1 / (4 * len(choices))
        for dep in sorted(c.requires - {c.key}):
            constrain({i: 1, index[dep]: -1}, 0)
    for a, b in sorted(problem.conflicts):
        constrain({index[a]: 1, index[b]: 1}, 1)
    for keys, limit in problem.capacities.values():
        constrain({index[key]: 1 for key in sorted(keys)}, limit)
    matrix = coo_array((np.asarray(values, dtype=float),
                        (np.asarray(rows, dtype=np.int32), np.asarray(columns, dtype=np.int32))),
                       shape=(len(upper), len(objective))).tocsc()
    return np.asarray(objective), LinearConstraint(matrix, -np.inf, upper), np.ones(len(objective))


def solve(problem: Problem, time_limit: float) -> Solution:
    if not isfinite(time_limit) or time_limit <= 0:
        raise ValueError("El límite de tiempo debe ser positivo y finito.")
    start = perf_counter()
    if not problem.choices:
        return Solution((), "sin_candidatas_factibles", 0, 0, perf_counter() - start)
    objective, constraints, integrality = formulate(problem)
    result = milp(objective, integrality=integrality, bounds=Bounds(0, 1),
                  constraints=constraints, options=dict(time_limit=time_limit, mip_rel_gap=0))
    ids = set()
    valid = result.x is not None and all(abs(x - round(x)) <= 1e-5 for x in result.x)
    if valid:
        ids = {c.key for c, value in zip(problem.choices, result.x) if value > .5}
        valid = problem.feasible(ids)
    if not valid:
        ids.clear()
    status = {0: "optima_lineal", 1: "limite_con_incumbente" if valid else "limite_sin_incumbente",
              2: "inviable", 3: "no_acotada"}.get(result.status, "error_solver")
    if result.status == 0 and not valid:
        status = "solucion_invalida"
    gap = getattr(result, "mip_gap", None)
    return Solution(tuple(sorted(ids)), status, *problem.metrics(ids), perf_counter() - start,
                    None if gap is None or not isfinite(gap) else float(gap), valid)


def greedy(problem: Problem) -> Solution:
    start = perf_counter()
    choices = {c.key: c for c in problem.choices}
    conflicts = defaultdict(set)
    for a, b in problem.conflicts:
        conflicts[a].add(b)
        conflicts[b].add(a)
    bundles = {}
    for key in choices:
        bundle, pending = set(), {key}
        while pending:
            item = pending.pop()
            bundle.add(item)
            pending.update(choices[item].requires - bundle)
        bundles[key] = bundle
    selected, paid, covered = set(), set(), set()
    spent = 0
    while True:
        best = None
        for key in sorted(choices.keys() - selected):
            extra = bundles[key] - selected
            costs, benefits = {}, {}
            for item in extra:
                c = choices[item]
                if c.cost_key not in paid:
                    costs[c.cost_key] = c.cost
                benefits.update((k, v) for k, v in c.benefits.items() if k not in covered)
            cost, gain = sum(costs.values()), sum(benefits.values())
            if gain <= 0 or spent + cost > problem.budget:
                continue
            union = selected | extra
            if (any(conflicts[item] & union for item in extra)
                    or any(len(union & members) > limit for members, limit in problem.capacities.values())):
                continue
            rank = (gain / cost if cost else inf, gain, -cost)
            if best is None or rank > best[0]:
                best = rank, extra, costs, benefits, cost
        if best is None:
            break
        _, extra, costs, benefits, cost = best
        selected.update(extra)
        paid.update(costs)
        covered.update(benefits)
        spent += cost
    return Solution(tuple(sorted(selected)), "factible", *problem.metrics(selected), perf_counter() - start)
