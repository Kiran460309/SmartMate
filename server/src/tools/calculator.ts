import { all, create } from 'mathjs';
import { z } from 'zod';

const math = create(all, {});
const limitedEvaluate = math.evaluate;

// Disable mutating/environment functions on the sandboxed mathjs instance.
math.import(
  {
    import: () => {
      throw new Error('Function import is disabled');
    },
    createUnit: () => {
      throw new Error('Function createUnit is disabled');
    },
    evaluate: () => {
      throw new Error('Nested evaluate is disabled');
    },
    parse: () => {
      throw new Error('Nested parse is disabled');
    },
  },
  { override: true }
);

export const calculatorInputSchema = z.object({
  expression: z
    .string()
    .trim()
    .min(1, 'Expression cannot be empty')
    .max(200, 'Expression must be 200 characters or fewer'),
});

export interface CalculatorResult {
  expression: string;
  result: number | string;
}

const DISALLOWED_PATTERN = /[;{}\[\]=$]/;

/**
 * Safely evaluates a mathematical expression using a restricted mathjs instance.
 */
export function runCalculator(rawInput: unknown): CalculatorResult {
  const { expression } = calculatorInputSchema.parse(rawInput);

  if (DISALLOWED_PATTERN.test(expression)) {
    throw new Error('Expression contains unsupported characters');
  }

  const evaluated = limitedEvaluate(expression);

  if (typeof evaluated === 'number') {
    if (!Number.isFinite(evaluated)) {
      throw new Error('Expression did not produce a finite number');
    }
    return { expression, result: evaluated };
  }

  if (typeof evaluated === 'bigint') {
    return { expression, result: evaluated.toString() };
  }

  if (evaluated !== null && typeof evaluated === 'object' && 'toString' in evaluated) {
    return { expression, result: String(evaluated) };
  }

  throw new Error('Expression did not evaluate to a valid result');
}
