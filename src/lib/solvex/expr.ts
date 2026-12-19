export type ExprResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

type Tok =
  | { t: "num"; n: number }
  | { t: "op"; op: string }
  | { t: "lp" }
  | { t: "rp" };

function tokenize(input: string): Tok[] | string {
  const tokens: Tok[] = [];
  let i = 0;
  while (i < input.length) {
    const c = input[i];
    if (c === " " || c === "\t" || c === "\n") {
      i += 1;
      continue;
    }
    if (c >= "0" && c <= "9" || c === ".") {
      let j = i + 1;
      while (j < input.length && ((input[j] >= "0" && input[j] <= "9") || input[j] === ".")) j += 1;
      const raw = input.slice(i, j);
      const n = Number(raw);
      if (!Number.isFinite(n)) return "malformed number";
      tokens.push({ t: "num", n });
      i = j;
      continue;
    }
    if (c === "+" || c === "-" || c === "*" || c === "/" || c === "^") {
      tokens.push({ t: "op", op: c });
      i += 1;
      continue;
    }
    if (c === "(") {
      tokens.push({ t: "lp" });
      i += 1;
      continue;
    }
    if (c === ")") {
      tokens.push({ t: "rp" });
      i += 1;
      continue;
    }
    return `unexpected '${c}'`;
  }
  return tokens;
}

export function evaluateExpression(expression: string): ExprResult {
  const tokens = tokenize(expression);
  if (typeof tokens === "string") return { ok: false, error: tokens };
  let i = 0;
  const peek = () => tokens[i];
  const finish = (value: number): ExprResult =>
    Number.isFinite(value) ? { ok: true, value } : { ok: false, error: "overflow" };

  function parseExpr(): ExprResult {
    let left = parseTerm();
    if (!left.ok) return left;
    while (peek()?.t === "op" && (peek() as { op: string }).op.match(/[+-]/)) {
      const op = (tokens[i] as { op: string }).op;
      i += 1;
      const right = parseTerm();
      if (!right.ok) return right;
      left = finish(op === "+" ? left.value + right.value : left.value - right.value);
      if (!left.ok) return left;
    }
    return left;
  }

  function parseTerm(): ExprResult {
    let left = parsePower();
    if (!left.ok) return left;
    while (peek()?.t === "op" && (peek() as { op: string }).op.match(/[*/]/)) {
      const op = (tokens[i] as { op: string }).op;
      i += 1;
      const right = parsePower();
      if (!right.ok) return right;
      if (op === "/" && right.value === 0) return { ok: false, error: "division by zero" };
      left = finish(op === "*" ? left.value * right.value : left.value / right.value);
      if (!left.ok) return left;
    }
    return left;
  }

  function parsePower(): ExprResult {
    const base = parseUnary();
    if (!base.ok) return base;
    if (peek()?.t === "op" && (peek() as { op: string }).op === "^") {
      i += 1;
      const exp = parsePower();
      if (!exp.ok) return exp;
      return finish(base.value ** exp.value);
    }
    return base;
  }

  function parseUnary(): ExprResult {
    if (peek()?.t === "op" && (peek() as { op: string }).op === "-") {
      i += 1;
      const inner = parseUnary();
      if (!inner.ok) return inner;
      return finish(-inner.value);
    }
    if (peek()?.t === "op" && (peek() as { op: string }).op === "+") {
      i += 1;
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): ExprResult {
    const tok = peek();
    if (!tok) return { ok: false, error: "unexpected end" };
    if (tok.t === "num") {
      i += 1;
      return { ok: true, value: tok.n };
    }
    if (tok.t === "lp") {
      i += 1;
      const inner = parseExpr();
      if (!inner.ok) return inner;
      if (peek()?.t !== "rp") return { ok: false, error: "missing )" };
      i += 1;
      return inner;
    }
    return { ok: false, error: "expected a number" };
  }

  const result = parseExpr();
  if (!result.ok) return result;
  if (i !== tokens.length) return { ok: false, error: "trailing input" };
  return result;
}

export function isBareExpression(input: string): boolean {
  return /^[\d\s+\-*/^().]+$/.test(input) && /\d/.test(input);
}
