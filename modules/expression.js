// Evaluates the arithmetic typed into the n / omega / colors / k inputs:
// numbers (12, 1.5, 1e6), + - * / % ^, unary + and -, and parentheses.
// ^ binds tighter than unary minus and is right-associative, so -2^2 = -4 and 2^3^2 = 512.
// % is the mathematical modulus: the result has the sign of the divisor.
// Throws an Error with a short message on bad input.

const NUMBER = /\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?/y;
const OPERATORS = '+-*/%^()';

function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (OPERATORS.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    NUMBER.lastIndex = i;
    const m = NUMBER.exec(src);
    if (!m) throw new Error(`unexpected "${ch}"`);
    tokens.push({ type: 'num', value: Number(m[0]) });
    i = NUMBER.lastIndex;
  }
  return tokens;
}

export function evaluateExpression(src) {
  const tokens = tokenize(String(src));
  let pos = 0;

  const isOp = (t, ops) => t !== undefined && t.type === 'op' && ops.includes(t.value);

  // expr := term (('+' | '-') term)*
  function expr() {
    let value = term();
    while (isOp(tokens[pos], '+-')) {
      const op = tokens[pos++].value;
      const rhs = term();
      value = op === '+' ? value + rhs : value - rhs;
    }
    return value;
  }

  // term := unary (('*' | '/' | '%') unary)*
  function term() {
    let value = unary();
    while (isOp(tokens[pos], '*/%')) {
      const op = tokens[pos++].value;
      const rhs = unary();
      if (op === '*') {
        value *= rhs;
      } else if (rhs === 0) {
        throw new Error('division by zero');
      } else if (op === '/') {
        value /= rhs;
      } else {
        value = ((value % rhs) + rhs) % rhs;
      }
    }
    return value;
  }

  // unary := ('+' | '-') unary | power
  function unary() {
    if (isOp(tokens[pos], '+-')) {
      const op = tokens[pos++].value;
      const value = unary();
      return op === '-' ? -value : value;
    }
    return power();
  }

  // power := primary ('^' unary)?
  function power() {
    const base = primary();
    if (isOp(tokens[pos], '^')) {
      pos++;
      return base ** unary();
    }
    return base;
  }

  // primary := number | '(' expr ')'
  function primary() {
    const t = tokens[pos++];
    if (t === undefined) throw new Error('unexpected end of input');
    if (t.type === 'num') return t.value;
    if (t.value === '(') {
      const value = expr();
      if (!isOp(tokens[pos++], ')')) throw new Error('missing ")"');
      return value;
    }
    throw new Error(`unexpected "${t.value}"`);
  }

  if (tokens.length === 0) throw new Error('empty input');
  const value = expr();
  if (pos < tokens.length) throw new Error(`unexpected "${tokens[pos].value}"`);
  if (!Number.isFinite(value)) throw new Error('result is not a finite number');
  return value;
}
