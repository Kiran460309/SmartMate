import { describe, expect, it } from 'vitest';
import { InMemoryTaskStore } from '../db/taskStore.js';
import { runCalculator } from '../tools/calculator.js';
import { runCreateTask } from '../tools/createTask.js';

describe('calculator tool', () => {
  it('evaluates arithmetic expressions accurately (TC-05)', () => {
    expect(runCalculator({ expression: '245 * 18' })).toEqual({
      expression: '245 * 18',
      result: 4410,
    });
    expect(runCalculator({ expression: '(15 / 100) * 80' }).result).toBe(12);
  });

  it('rejects empty, overly long, or unsafe expressions', () => {
    expect(() => runCalculator({ expression: '   ' })).toThrow();
    expect(() => runCalculator({ expression: '1+'.repeat(120) })).toThrow();
    expect(() => runCalculator({ expression: 'a = 5; a' })).toThrow();
    expect(() => runCalculator({ expression: '1 / 0' })).toThrow();
  });
});

describe('create_task tool', () => {
  it('creates and trims tasks with optional dueDate', () => {
    const store = new InMemoryTaskStore();
    const t1 = runCreateTask({ title: '  Revise DBMS unit 2  ' }, store);
    expect(t1.title).toBe('Revise DBMS unit 2');
    expect(t1.dueDate).toBeNull();
    expect(t1.done).toBe(false);

    const t2 = runCreateTask(
      { title: 'Buy notes', dueDate: '2026-12-13' },
      store
    );
    expect(t2.dueDate).toBe('2026-12-13');
    expect(store.listTasks()).toHaveLength(2);
  });

  it('rejects empty titles or malformed dueDate values', () => {
    const store = new InMemoryTaskStore();
    expect(() => runCreateTask({ title: '' }, store)).toThrow();
    expect(() =>
      runCreateTask({ title: 'Study', dueDate: '13-12-2026' }, store)
    ).toThrow();
  });
});
