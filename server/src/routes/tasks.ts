import { Router } from 'express';
import { z } from 'zod';
import type { InMemoryTaskStore } from '../db/taskStore.js';
import { DATE_REGEX } from '../tools/createTask.js';

const createTaskBodySchema = z.object({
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

const patchTaskBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Task title cannot be empty')
      .max(200, 'Task title must be 200 characters or fewer')
      .optional(),
    dueDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, 'dueDate must be formatted as YYYY-MM-DD')
      .nullable()
      .optional(),
    done: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.dueDate !== undefined ||
      data.done !== undefined,
    { message: 'At least one field (title, dueDate, or done) must be provided' }
  );

export function createTasksRouter(taskStore: InMemoryTaskStore): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ tasks: taskStore.listTasks() });
  });

  router.post('/', (req, res) => {
    const parsed = createTaskBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid task payload',
      });
      return;
    }

    const task = taskStore.createTask({
      title: parsed.data.title,
      dueDate: parsed.data.dueDate ?? null,
    });
    res.status(201).json(task);
  });

  router.patch('/:id', (req, res) => {
    const parsed = patchTaskBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid update payload',
      });
      return;
    }

    const updated = taskStore.updateTask(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    res.json(updated);
  });

  router.delete('/:id', (req, res) => {
    const deleted = taskStore.deleteTask(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    res.json({ deleted: true, id: req.params.id });
  });

  return router;
}
