import { isBareExpression } from "./expr";
import type { Item, Lit, ProblemSpec, SealedModule } from "./types";

export const PROVE_PROBLEM = "shortest A to D | A-B:2, B-C:3, A-C:9, C-D:1, B-D:8";

export const WITNESS_TEXT =
  "Stored instruments require low humidity, but the warehouse cannot both vent freely and hold the temperature band the process needs.";

export type CompileHit = {
  problem: string;
  kind: string;
  source: string;
  spec: ProblemSpec;
  summary: string;
  level: SealedModule["level"];
};

export type CompileMiss = { unrecognized: true };
export type CompileFail = { error: string };

export function compileProblem(raw: string): CompileHit | CompileMiss | CompileFail {
  const problem = stripQuotes(raw.trim());
  if (!problem) return { error: "Give the engine a problem to compile." };
  return (
    parseGraph(problem) ||
    parseKnapsack(problem) ||
    parseSat(problem) ||
    parseParadox(problem) ||
    parseFib(problem) ||
    parsePrimes(problem) ||
    parseSort(problem) ||
    parseExpr(problem) || { unrecognized: true }
  );
}

function stripQuotes(input: string): string {
  if (
    (input.startsWith('"') && input.endsWith('"')) ||
    (input.startsWith("'") && input.endsWith("'"))
  ) {
    return input.slice(1, -1).trim();
  }
  return input;
}

function parseExpr(problem: string): CompileHit | CompileFail | null {
  const expression = problem.toLowerCase().startsWith("expr ") ? problem.slice(5).trim() : problem;
  if (!(problem.toLowerCase().startsWith("expr ") || isBareExpression(problem))) return null;
  if (!isBareExpression(expression)) {
    return { error: "Expression may only use numbers and + - * / ^ ( )." };
  }
  return {
    problem: expression,
    kind: "expression",
    source: expressionSource(expression),
    spec: { type: "expr", expression },
    summary: "Recursive-descent evaluator emitted into the isolate.",
    level: "INDEPENDENT",
  };
}

function parseGraph(problem: string): CompileHit | CompileFail | null {
  const match = problem.match(
    /^(directed\s+)?(?:shortest|path|route)\s+(\w+)\s+to\s+(\w+)\s*\|\s*(.+)$/i,
  );
  if (!match) return null;
  const directed = Boolean(match[1]);
  const start = match[2];
  const goal = match[3];
  if (!start || !goal) return { error: "Name the start and the goal." };
  const graph: Record<string, Record<string, number>> = {};
  const touch = (name: string) => {
    if (!graph[name]) graph[name] = {};
  };
  touch(start);
  touch(goal);
  let found = 0;
  for (const edge of (match[4] ?? "").matchAll(
    /([A-Za-z0-9_]+)\s*-\s*([A-Za-z0-9_]+)\s*:\s*(-?\d+(?:\.\d+)?)/g,
  )) {
    const from = edge[1];
    const to = edge[2];
    const weight = Number(edge[3]);
    if (!from || !to || !Number.isFinite(weight)) continue;
    touch(from);
    touch(to);
    graph[from][to] = weight;
    found += 1;
  }
  if (found === 0) return { error: "No edges. Use A-B:4, B-C:1 after a pipe." };
  if (!directed) {
    for (const from of Object.keys(graph)) {
      for (const to of Object.keys(graph[from] ?? {})) {
        const weight = graph[from]?.[to];
        if (weight === undefined) continue;
        if (!graph[to]) graph[to] = {};
        if (graph[to][from] === undefined) graph[to][from] = weight;
      }
    }
  }
  if (Object.keys(graph).length > 24) return { error: "Graph is limited to 24 nodes in this isolate." };
  return {
    problem,
    kind: directed ? "directed-shortest-path" : "shortest-path",
    source: graphSource(graph, start, goal),
    spec: { type: "graph", directed, graph, start, goal },
    summary: "Dijkstra search emitted. The route is computed inside the isolate, not pasted in.",
    level: "INDEPENDENT",
  };
}

function graphSource(graph: Record<string, Record<string, number>>, start: string, goal: string): string {
  return `function solve(args) {
  const graph = (args && args.graph) ? args.graph : ${JSON.stringify(graph)};
  const start = (args && typeof args.start === "string") ? args.start : ${JSON.stringify(start)};
  const goal = (args && typeof args.goal === "string") ? args.goal : ${JSON.stringify(goal)};
  const nodes = Object.keys(graph);
  const dist = {};
  const prev = {};
  const used = {};
  for (let i = 0; i < nodes.length; i++) dist[nodes[i]] = null;
  dist[start] = 0;
  console.log("dijkstra", start, "->", goal, "nodes", nodes.length);
  for (let k = 0; k < nodes.length; k++) {
    let u = null;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (used[n] || dist[n] === null) continue;
      if (u === null || dist[n] < dist[u]) u = n;
    }
    if (u === null) break;
    used[u] = true;
    console.log("visit", u, "dist", dist[u]);
    const edges = graph[u] || {};
    const tos = Object.keys(edges);
    for (let i = 0; i < tos.length; i++) {
      const v = tos[i];
      const alt = dist[u] + edges[v];
      if (dist[v] === null || alt < dist[v]) {
        dist[v] = alt;
        prev[v] = u;
        console.log("relax", u, "->", v, alt);
      }
    }
  }
  if (dist[goal] === null) return { ok: false, error: "unreachable", path: [], distance: null };
  const path = [];
  let cur = goal;
  let steps = 0;
  while (cur && steps < nodes.length + 1) {
    path.push(cur);
    if (cur === start) break;
    cur = prev[cur];
    steps++;
  }
  path.reverse();
  if (path[0] !== start) return { ok: false, error: "unreachable", path: [], distance: null };
  return { ok: true, path: path, distance: dist[goal] };
}`;
}

function parseKnapsack(problem: string): CompileHit | CompileFail | null {
  const match = problem.match(/^knapsack\s+(\d+)\s*\|\s*(.+)$/i);
  if (!match) return null;
  const capacity = Number(match[1]);
  if (!Number.isInteger(capacity) || capacity < 0 || capacity > 80) {
    return { error: "Knapsack capacity must be an integer from 0 to 80." };
  }
  const items: Item[] = [];
  for (const part of (match[2] ?? "").split(",")) {
    const bits = part.trim().split(":");
    if (bits.length !== 3) continue;
    const name = (bits[0] ?? "").trim();
    const weight = Number(bits[1]);
    const value = Number(bits[2]);
    if (!/^[\w-]+$/.test(name) || !Number.isInteger(weight) || weight < 0 || !Number.isFinite(value)) {
      return { error: `Bad item '${part.trim()}'. Use name:weight:value.` };
    }
    items.push({ name, weight, value });
  }
  if (items.length === 0) return { error: "No items. Use name:weight:value pairs." };
  if (items.length > 10) return { error: "Knapsack is limited to 10 items in this isolate." };
  return {
    problem,
    kind: "knapsack",
    source: `function solve(args) {
  const capacity = (args && typeof args.capacity === "number") ? args.capacity : ${capacity};
  const items = (args && Array.isArray(args.items)) ? args.items : ${JSON.stringify(items)};
  const n = items.length;
  const dp = [];
  for (let i = 0; i <= n; i++) {
    const row = [];
    for (let w = 0; w <= capacity; w++) row.push(0);
    dp.push(row);
  }
  for (let i = 1; i <= n; i++) {
    const item = items[i - 1];
    for (let w = 0; w <= capacity; w++) {
      let best = dp[i - 1][w];
      if (item.weight <= w) {
        const alt = dp[i - 1][w - item.weight] + item.value;
        if (alt > best) best = alt;
      }
      dp[i][w] = best;
    }
    console.log("row", item.name, "best", dp[i][capacity]);
  }
  const chosen = [];
  let w = capacity;
  for (let i = n; i >= 1; i--) {
    if (dp[i][w] !== dp[i - 1][w]) {
      chosen.push(items[i - 1].name);
      w -= items[i - 1].weight;
      console.log("take", items[i - 1].name);
    }
  }
  chosen.reverse();
  return { capacity: capacity, value: dp[n][capacity], chosen: chosen };
}`,
    spec: { type: "knapsack", capacity, items },
    summary: "0-1 knapsack DP emitted. Value is filled cell by cell at runtime.",
    level: "INDEPENDENT",
  };
}

function parseSat(problem: string): CompileHit | CompileFail | null {
  if (!/^sat\b/i.test(problem)) return null;
  const body = problem.replace(/^sat\s*/i, "").trim();
  if (!body) return { error: "Give clauses, for example (a | ~b) & (b | c)." };
  const clauses: Lit[][] = [];
  const names = new Set<string>();
  for (const chunk of body.split("&").map((part) => part.trim()).filter(Boolean)) {
    const lits = chunk.replace(/^\(/, "").replace(/\)$/, "").trim().split("|");
    const clause: Lit[] = [];
    for (const raw of lits) {
      const lit = raw.trim();
      if (!lit) continue;
      const neg = /^(~|!|not\s+)/i.test(lit);
      const name = lit.replace(/^(~|!|not\s+)/i, "").trim();
      if (!/^[A-Za-z_][\w]*$/.test(name)) return { error: `Bad literal '${lit}'.` };
      clause.push({ name, neg });
      names.add(name);
    }
    if (clause.length === 0) return { error: "Empty clause." };
    clauses.push(clause);
  }
  if (names.size > 12) return { error: "SAT search is limited to 12 variables." };
  return {
    problem,
    kind: "sat",
    source: `function solve(args) {
  const clauses = (args && Array.isArray(args.clauses)) ? args.clauses : ${JSON.stringify(clauses)};
  const names = [];
  const seen = {};
  for (let c = 0; c < clauses.length; c++) {
    for (let k = 0; k < clauses[c].length; k++) {
      const name = clauses[c][k].name;
      if (!seen[name]) { seen[name] = true; names.push(name); }
    }
  }
  const total = 1 << names.length;
  console.log("sat search", names.join(","), "space", total);
  for (let mask = 0; mask < total; mask++) {
    const assignment = {};
    for (let i = 0; i < names.length; i++) assignment[names[i]] = (mask & (1 << i)) !== 0;
    let sat = true;
    for (let c = 0; c < clauses.length; c++) {
      let clauseOk = false;
      const clause = clauses[c];
      for (let k = 0; k < clause.length; k++) {
        const lit = clause[k];
        const val = assignment[lit.name];
        if (lit.neg ? !val : val) clauseOk = true;
      }
      if (!clauseOk) { sat = false; break; }
    }
    if (sat) {
      console.log("witness", JSON.stringify(assignment));
      return { status: "SAT", assignment: assignment };
    }
  }
  console.log("no witness");
  return { status: "UNSAT", assignment: null };
}`,
    spec: { type: "sat", clauses },
    summary: "Bounded SAT search emitted. A witness is accepted only if every clause is true.",
    level: "INDEPENDENT",
  };
}

function parseParadox(problem: string): CompileHit | null {
  if (!/paradox|liar|this sentence is false|this statement is false|unstoppable|immovable|russell|set of all sets/i.test(problem)) {
    return null;
  }
  const name = /unstoppable|immovable/i.test(problem)
    ? "force"
    : /russell|set of all sets/i.test(problem)
      ? "russell"
      : "liar";
  const principle =
    name === "force"
      ? "premises require the event and its negation"
      : name === "russell"
        ? "membership in the set of sets that do not contain themselves has no fixed point"
        : "a sentence that asserts its own falsehood has no classical fixed point";
  const source =
    name === "force"
      ? `function solve(args) {
  const domain = [true, false];
  const consistent = [];
  for (let i = 0; i < domain.length; i++) {
    const moves = domain[i];
    const unstoppableHolds = moves === true;
    const immovableHolds = moves === false;
    console.log("assignment moves", moves, "unstoppable", unstoppableHolds, "immovable", immovableHolds);
    if (unstoppableHolds && immovableHolds) consistent.push(moves);
  }
  if (consistent.length === 0) {
    return { status: "PARADOX", principle: ${JSON.stringify(principle)}, witness: { tested: domain, consistent: 0 }, power: "WITHHELD" };
  }
  return { status: "RESOLVED", value: consistent[0], power: "AVAILABLE" };
}`
      : `function solve(args) {
  const domain = [true, false];
  const fixed = [];
  for (let i = 0; i < domain.length; i++) {
    const value = domain[i];
    const holds = value === !value;
    console.log("candidate", value, "fixed", holds);
    if (holds) fixed.push(value);
  }
  if (fixed.length === 0) {
    return { status: "PARADOX", principle: ${JSON.stringify(principle)}, witness: { tested: domain, fixedPoints: 0 }, power: "WITHHELD" };
  }
  return { status: "RESOLVED", value: fixed[0], power: "AVAILABLE" };
}`;
  return {
    problem,
    kind: `paradox-${name}`,
    source,
    spec: { type: "paradox", name },
    summary: "Paradox execution searches for a stable assignment and withholds power if none exists.",
    level: "PARADOX",
  };
}

function parseFib(problem: string): CompileHit | CompileFail | null {
  const match =
    problem.match(/^fib(?:onacci)?(?:\s+number)?(?:\s+of|\s+n|:)?\s*(\d+)$/i) ||
    problem.match(/^(\d+)(?:st|nd|rd|th)?\s+fib(?:onacci)?(?:\s+number)?$/i);
  if (!match?.[1]) return null;
  const n = Number(match[1]);
  return {
    problem,
    kind: "fibonacci",
    source: `function solve(args) {
  const n = (args && typeof args.n === "number") ? args.n : ${n};
  if (!Number.isInteger(n) || n < 0 || n > 40) throw new Error("fib domain is the integers 0..40");
  if (n === 0) { console.log("fib", 0, 0); return { n: 0, value: 0 }; }
  let a = 0;
  let b = 1;
  console.log("fib", 1, b);
  for (let i = 2; i <= n; i++) {
    const c = a + b;
    a = b;
    b = c;
    console.log("fib", i, b);
  }
  return { n: n, value: b };
}`,
    spec: { type: "fib", n },
    summary: "Iterative Fibonacci emitted. The value is accumulated in the isolate.",
    level: "INDEPENDENT",
  };
}

function parsePrimes(problem: string): CompileHit | CompileFail | null {
  const match = problem.match(/^primes(?:\s+below|\s+under|\s+to|:)?\s*(\d+)$/i);
  if (!match?.[1]) return null;
  const below = Number(match[1]);
  if (!Number.isInteger(below) || below < 2 || below > 400) {
    return { error: "Prime bound must be an integer from 2 to 400." };
  }
  return {
    problem,
    kind: "primes",
    source: `function solve(args) {
  const below = (args && typeof args.below === "number") ? args.below : ${below};
  if (!Number.isInteger(below) || below < 2 || below > 400) throw new Error("prime bound is 2..400");
  const mark = [];
  for (let i = 0; i < below; i++) mark.push(true);
  if (below > 0) mark[0] = false;
  if (below > 1) mark[1] = false;
  for (let p = 2; p * p < below; p++) {
    if (!mark[p]) continue;
    for (let m = p * p; m < below; m += p) mark[m] = false;
  }
  const primes = [];
  for (let i = 2; i < below; i++) if (mark[i]) primes.push(i);
  console.log("sieve", below, "count", primes.length);
  return { below: below, primes: primes, count: primes.length };
}`,
    spec: { type: "primes", below },
    summary: "Sieve emitted. Primes are struck from a live table, not looked up.",
    level: "INDEPENDENT",
  };
}

function parseSort(problem: string): CompileHit | CompileFail | null {
  const match = problem.match(/^sort(?:\s*:)?\s+(.+)$/i);
  if (!match?.[1]) return null;
  const values = match[1].split(/[,\s]+/).map((part) => part.trim()).filter(Boolean).map(Number);
  if (values.length === 0 || values.some((n) => !Number.isFinite(n))) {
    return { error: "Sort expects numbers, for example sort 4, 1, 3." };
  }
  if (values.length > 40) return { error: "Sort is limited to 40 numbers." };
  return {
    problem,
    kind: "sort",
    source: `function solve(args) {
  const a = (args && Array.isArray(args.values)) ? args.values.slice() : ${JSON.stringify(values)}.slice();
  for (let i = 0; i < a.length; i++) {
    if (typeof a[i] !== "number" || a[i] !== a[i]) throw new Error("sort expects finite numbers");
  }
  console.log("start", a.join(","));
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0 && a[j] > key) { a[j + 1] = a[j]; j--; }
    a[j + 1] = key;
    console.log("pass", i, a.join(","));
  }
  return { sorted: a };
}`,
    spec: { type: "sort", values },
    summary: "Insertion sort emitted. Each pass is logged from inside the running module.",
    level: "INDEPENDENT",
  };
}

function expressionSource(expression: string): string {
  return `function solve(args) {
  const expression = (args && typeof args.expression === "string") ? args.expression : ${JSON.stringify(expression)};
  const tokens = [];
  let i = 0;
  while (i < expression.length) {
    const c = expression.charAt(i);
    if (c === " " || c === "\\t") { i++; continue; }
    if ((c >= "0" && c <= "9") || c === ".") {
      let j = i + 1;
      while (j < expression.length) {
        const d = expression.charAt(j);
        if ((d >= "0" && d <= "9") || d === ".") j++;
        else break;
      }
      tokens.push({ t: "num", n: Number(expression.slice(i, j)) });
      i = j;
      continue;
    }
    if ("+-*/^".indexOf(c) >= 0) { tokens.push({ t: "op", op: c }); i++; continue; }
    if (c === "(") { tokens.push({ t: "lp" }); i++; continue; }
    if (c === ")") { tokens.push({ t: "rp" }); i++; continue; }
    throw new Error("unexpected '" + c + "'");
  }
  let p = 0;
  function peek() { return tokens[p]; }
  function parseExpr() {
    let left = parseTerm();
    while (peek() && peek().t === "op" && (peek().op === "+" || peek().op === "-")) {
      const op = tokens[p].op; p++;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  function parseTerm() {
    let left = parsePow();
    while (peek() && peek().t === "op" && (peek().op === "*" || peek().op === "/")) {
      const op = tokens[p].op; p++;
      const right = parsePow();
      if (op === "/" && right === 0) throw new Error("division by zero");
      left = op === "*" ? left * right : left / right;
    }
    return left;
  }
  function parsePow() {
    const base = parseUnary();
    if (peek() && peek().t === "op" && peek().op === "^") { p++; return Math.pow(base, parsePow()); }
    return base;
  }
  function parseUnary() {
    if (peek() && peek().t === "op" && peek().op === "-") { p++; return -parseUnary(); }
    if (peek() && peek().t === "op" && peek().op === "+") { p++; return parseUnary(); }
    return parsePrimary();
  }
  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error("unexpected end");
    if (tok.t === "num") { p++; return tok.n; }
    if (tok.t === "lp") {
      p++;
      const inner = parseExpr();
      if (!peek() || peek().t !== "rp") throw new Error("missing )");
      p++;
      return inner;
    }
    throw new Error("expected a number");
  }
  const value = parseExpr();
  if (p !== tokens.length) throw new Error("trailing input");
  if (value !== value || value === Infinity || value === -Infinity) throw new Error("overflow");
  console.log("expr", expression, "=", value);
  return { ok: true, value: value };
}`;
}

export function compileFreeform(problem: string): CompileHit {
  const text = problem.trim();
  return {
    problem: text,
    kind: "constraint-scan",
    source: `function solve(args) {
  const text = (args && typeof args.text === "string") ? args.text : ${JSON.stringify(text)};
  const raw = text.split(/(?<=[.!?])\\s+/);
  const sentences = [];
  for (let i = 0; i < raw.length; i++) {
    const sentence = String(raw[i] || "").trim();
    if (sentence) sentences.push(sentence);
  }
  const hits = [];
  const seen = {};
  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i];
    if (!/\\b(but|however|while|cannot both|versus|trade-?off)\\b/i.test(sentence)) continue;
    if (seen[sentence]) continue;
    seen[sentence] = true;
    hits.push(sentence);
    console.log("contradiction", sentence);
    if (hits.length === 8) break;
  }
  console.log("scan sentences", sentences.length, "hits", hits.length);
  return { sentences: sentences.length, contradictions: hits, power: hits.length ? "WITHHELD" : "CANDIDATE" };
}`,
    spec: { type: "custom", summary: text.slice(0, 180) },
    summary: "Constraint scan emitted. Contradictions are found by running the module.",
    level: "INDEPENDENT",
  };
}

export function wrapCustomerModule(body: string): string {
  if (body.includes("function solve")) return body;
  return `function solve(args) {\n${body}\n}`;
}
