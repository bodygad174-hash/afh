import type { LessonQuizItem, WorkedExampleBlock } from '../types/studio.ts';

const ARABIC_DIGIT_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeMathText(input: string): string {
  let out = '';
  for (const ch of String(input || '')) {
    out += ARABIC_DIGIT_MAP[ch] ?? ch;
  }
  return out
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/٫/g, '.')
    .replace(/،/g, ',')
    .replace(/π/gi, String(Math.PI))
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*(\d+(?:\.\d+)?)/g, 'sqrt($1)');
}

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'fn'; value: 'sqrt' | 'abs' };

function tokenizeMathExpression(expr: string): Token[] | null {
  const clean = normalizeMathText(expr).replace(/\s+/g, '');
  if (!clean) return null;

  const tokens: Token[] = [];
  let i = 0;

  while (i < clean.length) {
    const ch = clean[i];

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dots = 0;
      while (i < clean.length && /[0-9.]/.test(clean[i])) {
        if (clean[i] === '.') dots++;
        numStr += clean[i];
        i++;
      }
      if (dots > 1 || numStr === '.') return null;
      const val = Number(numStr);
      if (!Number.isFinite(val)) return null;
      tokens.push({ kind: 'num', value: val });
      continue;
    }

    if (clean.slice(i, i + 4) === 'sqrt') {
      tokens.push({ kind: 'fn', value: 'sqrt' });
      i += 4;
      continue;
    }

    if (clean.slice(i, i + 3) === 'abs') {
      tokens.push({ kind: 'fn', value: 'abs' });
      i += 3;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i++;
      continue;
    }

    // Unsupported character (e.g. prose or unknown symbol) -> cannot evaluate purely numerically
    return null;
  }

  return tokens;
}

/**
 * Safely evaluates a mathematical arithmetic expression using a recursive-descent parser.
 * Never uses eval() or new Function(). Returns null if the expression contains non-math text.
 */
export function safeEvaluateMathExpression(expr: string): number | null {
  const tokens = tokenizeMathExpression(expr);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => tokens[pos++];

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;

    while (true) {
      const t = peek();
      if (t && t.kind === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        if (right === null) return null;
        left = t.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parsePower();
    if (left === null) return null;

    while (true) {
      const t = peek();
      if (t && t.kind === 'op' && (t.value === '*' || t.value === '/')) {
        consume();
        const right = parsePower();
        if (right === null) return null;
        if (t.value === '/') {
          if (Math.abs(right) < 1e-12) return null;
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): number | null {
    const base = parseUnary();
    if (base === null) return null;
    const t = peek();
    if (t && t.kind === 'op' && t.value === '^') {
      consume();
      const exp = parsePower();
      if (exp === null) return null;
      const res = Math.pow(base, exp);
      return Number.isFinite(res) ? res : null;
    }
    return base;
  }

  function parseUnary(): number | null {
    const t = peek();
    if (t && t.kind === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const inner = parseUnary();
      if (inner === null) return null;
      return t.value === '-' ? -inner : inner;
    }
    return parsePrimary();
  }

  function parsePrimary(): number | null {
    const t = consume();
    if (!t) return null;
    if (t.kind === 'num') return t.value;

    if (t.kind === 'fn') {
      const open = consume();
      if (!open || open.kind !== 'lparen') return null;
      const arg = parseExpression();
      const close = consume();
      if (arg === null || !close || close.kind !== 'rparen') return null;
      if (t.value === 'sqrt') {
        if (arg < 0) return null;
        return Math.sqrt(arg);
      }
      return Math.abs(arg);
    }

    if (t.kind === 'lparen') {
      const inner = parseExpression();
      const close = consume();
      if (inner === null || !close || close.kind !== 'rparen') return null;
      return inner;
    }

    return null;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export interface EquationVerificationResult {
  checked: boolean;
  valid: boolean;
  lhsValue?: number;
  rhsValue?: number;
  reason?: string;
}

/**
 * Checks an equality string such as "3 * (4 + 2) = 18" or "٢٥ + ١٥ = ٤٠".
 * If the string does not contain a purely evaluable numeric equation, returns { checked: false, valid: true }.
 */
export function verifyNumericEquation(line: string, tolerance = 1e-4): EquationVerificationResult {
  const norm = normalizeMathText(line);
  const eqIdx = norm.indexOf('=');
  if (eqIdx === -1) {
    return { checked: false, valid: true };
  }

  // Extract trailing math expression on LHS (after colon if present)
  let lhsRaw = norm.slice(0, eqIdx);
  const colonIdx = lhsRaw.lastIndexOf(':');
  if (colonIdx !== -1) {
    lhsRaw = lhsRaw.slice(colonIdx + 1);
  }
  // Strip common Arabic prefixes like "الناتج" or "الحل"
  lhsRaw = lhsRaw.replace(/[^\d.+\-*/^()sqrtabs\s]/gi, ' ').trim();

  // Extract first math expression on RHS before Arabic/English units
  let rhsRaw = norm.slice(eqIdx + 1).trim();
  const unitStop = rhsRaw.search(/[\u0600-\u06FFa-zA-Z]/);
  if (unitStop > 0 && !rhsRaw.startsWith('sqrt') && !rhsRaw.startsWith('abs')) {
    rhsRaw = rhsRaw.slice(0, unitStop).trim();
  }

  const lhsVal = safeEvaluateMathExpression(lhsRaw);
  const rhsVal = safeEvaluateMathExpression(rhsRaw);

  if (lhsVal === null || rhsVal === null) {
    return { checked: false, valid: true };
  }

  const diff = Math.abs(lhsVal - rhsVal);
  const scale = Math.max(1, Math.abs(lhsVal), Math.abs(rhsVal));
  const valid = diff <= tolerance * scale;

  return {
    checked: true,
    valid,
    lhsValue: lhsVal,
    rhsValue: rhsVal,
    reason: valid
      ? 'تطابق حسابي صحيح'
      : `تعارض حسابي: الطرف الأيمن (${lhsVal}) لا يساوي الطرف الأيسر (${rhsVal})`,
  };
}

export function verifyWorkedExamples(examples: WorkedExampleBlock[]): {
  verifiedExamples: WorkedExampleBlock[];
  rejectedCount: number;
  issues: string[];
} {
  const verifiedExamples: WorkedExampleBlock[] = [];
  const issues: string[] = [];
  let rejectedCount = 0;

  for (const ex of examples) {
    let exampleValid = true;
    let hadCheckedEquation = false;

    for (const step of ex.steps) {
      const check = verifyNumericEquation(step);
      if (check.checked) {
        hadCheckedEquation = true;
        if (!check.valid) {
          exampleValid = false;
          issues.push(`${ex.label}: ${check.reason} في الخطوة "${step}"`);
        }
      }
    }

    const ansCheck = verifyNumericEquation(ex.answer);
    if (ansCheck.checked) {
      hadCheckedEquation = true;
      if (!ansCheck.valid) {
        exampleValid = false;
        issues.push(`${ex.label}: ${ansCheck.reason} في الإجابة "${ex.answer}"`);
      }
    }

    if (exampleValid) {
      verifiedExamples.push({
        ...ex,
        mathVerified: hadCheckedEquation ? true : ex.mathVerified ?? true,
      });
    } else {
      rejectedCount++;
    }
  }

  return { verifiedExamples, rejectedCount, issues };
}

export function verifyQuizItems(quizzes: LessonQuizItem[]): {
  verifiedQuizzes: LessonQuizItem[];
  rejectedCount: number;
  issues: string[];
} {
  const verifiedQuizzes: LessonQuizItem[] = [];
  const issues: string[] = [];
  let rejectedCount = 0;

  for (const q of quizzes) {
    const hasValidOptions = Array.isArray(q.options) && q.options.length >= 2;
    const validIndex =
      Number.isInteger(q.correctIndex) &&
      q.correctIndex >= 0 &&
      q.correctIndex < (q.options?.length ?? 0);

    if (!hasValidOptions || !validIndex) {
      rejectedCount++;
      issues.push(`تم استبعاد سؤال غير مكتمل الخيارات: "${q.question}"`);
      continue;
    }

    const expCheck = verifyNumericEquation(q.explanation);
    if (expCheck.checked && !expCheck.valid) {
      rejectedCount++;
      issues.push(`تم استبعاد سؤال بسبب خطأ حسابي في التفسير: ${expCheck.reason}`);
      continue;
    }

    verifiedQuizzes.push({
      ...q,
      thinkSeconds: Math.max(3, Math.min(5, Math.round(q.thinkSeconds || 4))),
      mathVerified: expCheck.checked ? true : q.mathVerified ?? true,
    });
  }

  return { verifiedQuizzes, rejectedCount, issues };
}
