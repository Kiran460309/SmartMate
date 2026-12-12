import { z } from 'zod';
import type { InMemoryTaskStore } from '../db/taskStore.js';
import type { Task } from '../types.js';

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const createTaskInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required')
    .max(200, 'Task title must be 200 characters or fewer'),
  dueDate: z
    .string()
    .trim()
    .regex(DATE_REGEX, 'dueDate must be formatted as YYYY-MM-DD')
    .nullable()
    .optional(),
});

/**
 * Creates a task in the supplied task store after validating input.
 */
export function runCreateTask(
  rawInput: unknown,
  taskStore: InMemoryTaskStore
): Task {
  const parsed = createTaskInputSchema.parse(rawInput);
  return taskStore.createTask({
    title: parsed.title,
    dueDate: parsed.dueDate ?? null,
  });
}
