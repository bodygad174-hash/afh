import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeMathText,
  safeEvaluateMathExpression,
  verifyNumericEquation,
  verifyQuizItems,
  verifyWorkedExamples,
} from './lessonMathVerifier.ts';

test('normalizeMathText converts Arabic-Indic numerals and operators cleanly', () => {
  assert.equal(normalizeMathText('٣ × ٤ ÷ ٢ − ١'), '3 * 4 / 2 - 1');
});

test('safeEvaluateMathExpression handles precedence, exponents, parentheses, and sqrt', () => {
  assert.equal(safeEvaluateMathExpression('3 + 4 * 2'), 11);
  assert.equal(safeEvaluateMathExpression('(3 + 4) * 2'), 14);
  assert.equal(safeEvaluateMathExpression('2^3 + sqrt(16)'), 12);
  assert.equal(safeEvaluateMathExpression('٢٥ + ١٥'), 40);
  assert.equal(safeEvaluateMathExpression('10 / 0'), null);
  assert.equal(safeEvaluateMathExpression('hello world'), null);
});

test('verifyNumericEquation catches wrong math calculations and accepts valid ones', () => {
  const ok = verifyNumericEquation('المساحة: 5 * 6 = 30 سم²');
  assert.equal(ok.checked, true);
  assert.equal(ok.valid, true);

  const bad = verifyNumericEquation('المساحة: 5 * 6 = 35 سم²');
  assert.equal(bad.checked, true);
  assert.equal(bad.valid, false);
});

test('verifyWorkedExamples filters out examples containing calculation errors', () => {
  const result = verifyWorkedExamples([
    {
      id: 'ex-1',
      source: 'ai-generated',
      label: 'مثال من AFH AI',
      prompt: 'احسب ناتج 6 × 7 + 3',
      steps: ['6 * 7 = 42', '42 + 3 = 45'],
      answer: '45',
    },
    {
      id: 'ex-bad',
      source: 'ai-generated',
      label: 'مثال خطأ',
      prompt: 'احسب 8 × 8',
      steps: ['8 * 8 = 63'],
      answer: '63',
    },
  ]);

  assert.equal(result.verifiedExamples.length, 1);
  assert.equal(result.verifiedExamples[0].id, 'ex-1');
  assert.equal(result.rejectedCount, 1);
});

test('verifyQuizItems clamps thinkSeconds to 3..5s and catches faulty math', () => {
  const res = verifyQuizItems([
    {
      id: 'q1',
      question: 'كم يساوي 9 × 4؟',
      options: ['32', '36', '40'],
      correctIndex: 1,
      explanation: '9 * 4 = 36',
      thinkSeconds: 8,
    },
    {
      id: 'q2',
      question: 'سؤال معطوب',
      options: ['1'],
      correctIndex: 4,
      explanation: '2 + 2 = 5',
      thinkSeconds: 4,
    },
  ]);

  assert.equal(res.verifiedQuizzes.length, 1);
  assert.equal(res.verifiedQuizzes[0].thinkSeconds, 5);
  assert.equal(res.rejectedCount, 1);
});
