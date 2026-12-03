type Token =
  | { type: "number"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: string }
  | { type: "paren"; value: "(" | ")" }
  | { type: "comma" };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sqrt: (x) => Math.sqrt(x),
  abs: (x) => Math.abs(x),
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  round: (x) => Math.round(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  log: (x) => Math.log10(x),
  ln: (x) => Math.log(x),
  pow: (a, b) => Math.pow(a, b),
  min: (...xs) => Math.min(...xs),
  max: (...xs) => Math.max(...xs),
};

function tokenizeMath(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (!ch) break;
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      while (i < expr.length && /[0-9.]/.test(expr[i] ?? "")) {
        numStr += expr[i];
        i += 1;
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) {
        throw new Error(`Ungültige Zahl: "${numStr}"`);
      }
      tokens.push({ type: "number", value: parsed });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = "";
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i] ?? "")) {
        ident += expr[i];
        i += 1;
      }
      tokens.push({ type: "ident", value: ident.toLowerCase() });
      continue;
    }
    if ("+-*/^%".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }
    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i += 1;
      continue;
    }
    if (ch === ",") {
      tokens.push({ type: "comma" });
      i += 1;
      continue;
    }
    throw new Error(`Unerwartetes Zeichen: "${ch}"`);
  }
  return tokens;
}

export function evaluateExpression(rawExpression: string): number {
  const expression = rawExpression.trim();
  if (!expression) {
    throw new Error("Ausdruck darf nicht leer sein.");
  }
  const tokens = tokenizeMath(expression);
  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => {
    const current = tokens[pos];
    pos += 1;
    return current;
  };

  function parseAddSub(): number {
    let left = parseMulDiv();
    while (true) {
      const next = peek();
      if (next?.type === "op" && (next.value === "+" || next.value === "-")) {
        consume();
        const right = parseMulDiv();
        left = next.value === "+" ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseMulDiv(): number {
    let left = parsePower();
    while (true) {
      const next = peek();
      if (next?.type === "op" && (next.value === "*" || next.value === "/" || next.value === "%")) {
        consume();
        const right = parsePower();
        if ((next.value === "/" || next.value === "%") && right === 0) {
          throw new Error("Division durch Null ist nicht erlaubt.");
        }
        left = next.value === "*" ? left * right : next.value === "/" ? left / right : left % right;
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    const next = peek();
    if (next?.type === "op" && next.value === "^") {
      consume();
      const exponent = parsePower();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    const next = peek();
    if (next?.type === "op" && (next.value === "+" || next.value === "-")) {
      consume();
      const val = parseUnary();
      return next.value === "-" ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const token = consume();
    if (!token) throw new Error("Unerwartetes Ende des Ausdrucks.");

    if (token.type === "number") return token.value;

    if (token.type === "ident") {
      const after = peek();
      if (after?.type === "paren" && after.value === "(") {
        const fn = FUNCTIONS[token.value];
        if (!fn) throw new Error(`Unbekannte Funktion: "${token.value}"`);
        consume();
        const args: number[] = [];
        const maybeClose = peek();
        if (!(maybeClose?.type === "paren" && maybeClose.value === ")")) {
          args.push(parseAddSub());
          while (peek()?.type === "comma") {
            consume();
            args.push(parseAddSub());
          }
        }
        const closing = consume();
        if (closing?.type !== "paren" || closing.value !== ")") {
          throw new Error("Schließende Klammer ')' fehlt.");
        }
        return fn(...args);
      }
      const constant = CONSTANTS[token.value];
      if (constant !== undefined) return constant;
      throw new Error(`Unbekannte Konstante: "${token.value}"`);
    }

    if (token.type === "paren" && token.value === "(") {
      const inner = parseAddSub();
      const closing = consume();
      if (closing?.type !== "paren" || closing.value !== ")") {
        throw new Error("Schließende Klammer ')' fehlt.");
      }
      return inner;
    }

    throw new Error("Ungültiger mathematischer Ausdruck.");
  }

  const result = parseAddSub();
  if (pos < tokens.length) {
    throw new Error("Unerwartete Zeichen am Ende des Ausdrucks.");
  }
  if (!Number.isFinite(result)) {
    throw new Error("Ergebnis ist keine gültige Zahl.");
  }
  return result;
}
