import { evaluateExpression } from "./expr";
import type { Check, Item, Lit, ProblemSpec } from "./types";

export function independentChecks(spec: ProblemSpec, value: unknown, args: unknown): Check[] {
  const record = asRecord(value);
  switch (spec.type) {
    case "graph":
      return checkGraph(spec.graph, argString(args, "start") ?? spec.start, argString(args, "goal") ?? spec.goal, record);
    case "sort":
      return checkSort(argNumbers(args, "values") ?? spec.values, record);
    case "primes":
      return checkPrimes(argNumber(args, "below") ?? spec.below, record);
    case "fib":
      return checkFib(argNumber(args, "n") ?? spec.n, record);
    case "knapsack":
      return checkKnapsack(
        argNumber(args, "capacity") ?? spec.capacity,
        argItems(args) ?? spec.items,
        record,
      );
    case "sat":
      return checkSat(argClauses(args) ?? spec.clauses, record);
    case "paradox":
      return checkParadox(record);
    case "expr":
      return checkExpr(argString(args, "expression") ?? spec.expression, record);
    case "custom":
      return [
        {
          name: "reexecution",
          pass: true,
          detail: "No second algorithm for freeform JIT. Proof is isolated re-execution and agreement.",
        },
      ];
    default:
      return [{ name: "spec", pass: false, detail: "Unknown specification." }];
  }
}

function checkGraph(
  graph: Record<string, Record<string, number>>,
  start: string,
  goal: string,
  value: Record<string, unknown> | null,
): Check[] {
  const expected = bellmanFord(graph, start, goal);
  if (!value) return [{ name: "shape", pass: false, detail: "Solver did not return an object." }];
  if (expected === null) {
    return [
      {
        name: "unreachable",
        pass: value.ok === false,
        detail: value.ok === false ? "Both sides report no route." : "Verifier found no route; solver disagreed.",
      },
    ];
  }
  const path = Array.isArray(value.path) ? value.path.filter((p): p is string => typeof p === "string") : [];
  const walked = walk(graph, path);
  const distanceOk = value.distance === expected;
  const pathOk = walked === expected && path[0] === start && path[path.length - 1] === goal;
  return [
    {
      name: "bellman-ford",
      pass: distanceOk,
      detail: distanceOk ? `distance ${expected}` : `solver ${String(value.distance)} vs verifier ${expected}`,
    },
    {
      name: "path-cost",
      pass: pathOk,
      detail: pathOk ? path.join(" → ") : "Returned path does not match the verified distance.",
    },
  ];
}

function bellmanFord(
  graph: Record<string, Record<string, number>>,
  start: string,
  goal: string,
): number | null {
  const nodes = new Set<string>(Object.keys(graph));
  for (const edges of Object.values(graph)) {
    for (const name of Object.keys(edges)) nodes.add(name);
  }
  const dist = new Map<string, number>();
  for (const node of nodes) dist.set(node, Number.POSITIVE_INFINITY);
  dist.set(start, 0);
  const list = [...nodes];
  for (let i = 0; i < list.length; i++) {
    for (const from of list) {
      const base = dist.get(from) ?? Number.POSITIVE_INFINITY;
      if (!Number.isFinite(base)) continue;
      for (const [to, weight] of Object.entries(graph[from] ?? {})) {
        const alt = base + weight;
        if (alt < (dist.get(to) ?? Number.POSITIVE_INFINITY)) dist.set(to, alt);
      }
    }
  }
  const goalDist = dist.get(goal);
  return goalDist !== undefined && Number.isFinite(goalDist) ? goalDist : null;
}

function walk(graph: Record<string, Record<string, number>>, path: string[]): number | null {
  if (path.length === 0) return null;
  let cost = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const from = path[i];
    const to = path[i + 1];
    if (!from || !to) return null;
    const weight = graph[from]?.[to];
    if (typeof weight !== "number") return null;
    cost += weight;
  }
  return cost;
}

function checkSort(values: number[], value: Record<string, unknown> | null): Check[] {
  const expected = selectionSort(values);
  const got = Array.isArray(value?.sorted) ? value.sorted : null;
  const pass = !!got && got.length === expected.length && got.every((n, i) => n === expected[i]);
  return [
    {
      name: "selection-sort",
      pass,
      detail: pass ? expected.join(", ") : "Sorted sequence does not match an independent selection sort.",
    },
  ];
}

function selectionSort(values: number[]): number[] {
  const a = values.slice();
  for (let i = 0; i < a.length; i++) {
    let min = i;
    for (let j = i + 1; j < a.length; j++) {
      const left = a[j];
      const right = a[min];
      if (left !== undefined && right !== undefined && left < right) min = j;
    }
    const tmp = a[i];
    a[i] = a[min] as number;
    a[min] = tmp as number;
  }
  return a;
}

function checkPrimes(below: number, value: Record<string, unknown> | null): Check[] {
  const expected = trialPrimes(below);
  const got = Array.isArray(value?.primes) ? value.primes : null;
  const pass = !!got && got.length === expected.length && got.every((n, i) => n === expected[i]);
  return [
    {
      name: "trial-division",
      pass,
      detail: pass ? `${expected.length} primes below ${below}` : "Prime list does not match trial division.",
    },
  ];
}

function trialPrimes(below: number): number[] {
  const primes: number[] = [];
  for (let n = 2; n < below; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) {
      if (n % d === 0) {
        prime = false;
        break;
      }
    }
    if (prime) primes.push(n);
  }
  return primes;
}

function checkFib(n: number, value: Record<string, unknown> | null): Check[] {
  const expected = fibMemo(n);
  const pass = value?.value === expected && value?.n === n;
  return [
    {
      name: "memoized-fib",
      pass,
      detail: pass ? `F(${n}) = ${expected}` : `solver ${String(value?.value)} vs verifier ${expected}`,
    },
  ];
}

function fibMemo(n: number): number {
  const memo = [0, 1];
  for (let i = 2; i <= n; i++) memo[i] = (memo[i - 1] ?? 0) + (memo[i - 2] ?? 0);
  return memo[n] ?? 0;
}

function checkKnapsack(capacity: number, items: Item[], value: Record<string, unknown> | null): Check[] {
  const expected = knapsackValue(capacity, items);
  const chosen = Array.isArray(value?.chosen) ? value.chosen.filter((n): n is string => typeof n === "string") : [];
  let weight = 0;
  let total = 0;
  for (const name of chosen) {
    const item = items.find((entry) => entry.name === name);
    if (!item) return [{ name: "items", pass: false, detail: `Unknown item ${name}.` }];
    weight += item.weight;
    total += item.value;
  }
  const pass = value?.value === expected && total === expected && weight <= capacity;
  return [
    {
      name: "independent-dp",
      pass,
      detail: pass ? `value ${expected}, load ${weight}/${capacity}` : `solver ${String(value?.value)} vs verifier ${expected}`,
    },
  ];
}

function knapsackValue(capacity: number, items: Item[]): number {
  let row = Array.from({ length: capacity + 1 }, () => 0);
  for (const item of items) {
    const next = row.slice();
    for (let w = item.weight; w <= capacity; w++) {
      const take = (row[w - item.weight] ?? 0) + item.value;
      if (take > (next[w] ?? 0)) next[w] = take;
    }
    row = next;
  }
  return row[capacity] ?? 0;
}

function checkSat(clauses: Lit[][], value: Record<string, unknown> | null): Check[] {
  const verdict = bruteSat(clauses);
  if (!value || (value.status !== "SAT" && value.status !== "UNSAT")) {
    return [{ name: "shape", pass: false, detail: "Solver did not return SAT or UNSAT." }];
  }
  if (verdict.status === "UNSAT") {
    return [
      {
        name: "exhaustive-search",
        pass: value.status === "UNSAT",
        detail: value.status === "UNSAT" ? "No model exists." : "Verifier found no model; solver claimed one.",
      },
    ];
  }
  const assignment = asRecord(value.assignment);
  const holds = assignment ? satisfies(clauses, assignment) : false;
  return [
    {
      name: "clause-check",
      pass: value.status === "SAT" && holds,
      detail: holds ? "Every clause is true under the witness." : "Witness does not satisfy the clauses.",
    },
  ];
}

function bruteSat(clauses: Lit[][]): { status: "SAT" | "UNSAT" } {
  const names: string[] = [];
  for (const clause of clauses) {
    for (const lit of clause) if (!names.includes(lit.name)) names.push(lit.name);
  }
  const total = 1 << names.length;
  for (let mask = 0; mask < total; mask++) {
    const assignment: Record<string, unknown> = {};
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      if (name) assignment[name] = (mask & (1 << i)) !== 0;
    }
    if (satisfies(clauses, assignment)) return { status: "SAT" };
  }
  return { status: "UNSAT" };
}

function satisfies(clauses: Lit[][], assignment: Record<string, unknown>): boolean {
  for (const clause of clauses) {
    let ok = false;
    for (const lit of clause) {
      const val = assignment[lit.name] === true;
      if (lit.neg ? !val : val) ok = true;
    }
    if (!ok) return false;
  }
  return true;
}

function checkParadox(value: Record<string, unknown> | null): Check[] {
  const witness = asRecord(value?.witness);
  const fixed =
    typeof witness?.fixedPoints === "number"
      ? witness.fixedPoints
      : typeof witness?.consistent === "number"
        ? witness.consistent
        : null;
  const domain = [true, false].filter((bit) => bit === !bit);
  const pass = value?.status === "PARADOX" && value?.power === "WITHHELD" && fixed === 0 && domain.length === 0;
  return [
    {
      name: "no-fixed-point",
      pass,
      detail: pass
        ? "Classical domain {true, false} has no stable assignment. Power withheld."
        : "Paradox witness did not match an independent fixed-point search.",
    },
  ];
}

function checkExpr(expression: string, value: Record<string, unknown> | null): Check[] {
  const expected = evaluateExpression(expression);
  if (!expected.ok) {
    return [
      {
        name: "parser",
        pass: false,
        detail: `Verifier rejected the expression: ${expected.error}`,
      },
    ];
  }
  const got = typeof value?.value === "number" ? value.value : null;
  const pass = got !== null && Math.abs(got - expected.value) < 1e-9;
  return [
    {
      name: "independent-parser",
      pass,
      detail: pass ? `${expression} = ${expected.value}` : `solver ${String(got)} vs verifier ${expected.value}`,
    },
  ];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function argRecord(args: unknown): Record<string, unknown> | null {
  return asRecord(args);
}

function argString(args: unknown, key: string): string | undefined {
  const value = argRecord(args)?.[key];
  return typeof value === "string" ? value : undefined;
}

function argNumber(args: unknown, key: string): number | undefined {
  const value = argRecord(args)?.[key];
  return typeof value === "number" ? value : undefined;
}

function argNumbers(args: unknown, key: string): number[] | undefined {
  const value = argRecord(args)?.[key];
  if (!Array.isArray(value) || value.some((n) => typeof n !== "number")) return undefined;
  return value as number[];
}

function argItems(args: unknown): Item[] | undefined {
  const value = argRecord(args)?.items;
  if (!Array.isArray(value)) return undefined;
  const items: Item[] = [];
  for (const entry of value) {
    const row = asRecord(entry);
    if (!row || typeof row.name !== "string" || typeof row.weight !== "number" || typeof row.value !== "number") {
      return undefined;
    }
    items.push({ name: row.name, weight: row.weight, value: row.value });
  }
  return items;
}

function argClauses(args: unknown): Lit[][] | undefined {
  const value = argRecord(args)?.clauses;
  if (!Array.isArray(value)) return undefined;
  const clauses: Lit[][] = [];
  for (const clause of value) {
    if (!Array.isArray(clause)) return undefined;
    const lits: Lit[] = [];
    for (const lit of clause) {
      const row = asRecord(lit);
      if (!row || typeof row.name !== "string" || typeof row.neg !== "boolean") return undefined;
      lits.push({ name: row.name, neg: row.neg });
    }
    clauses.push(lits);
  }
  return clauses;
}
