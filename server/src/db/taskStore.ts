import crypto from 'node:crypto';
import type { Task } from '../types.js';

export interface CreateTaskInput {
  title: string;
  dueDate?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  dueDate?: string | null;
  done?: boolean;
}

/**
 * In-memory task store used for v1 when Firebase persistence is disabled.
 */
export class InMemoryTaskStore {
  private tasks = new Map<string, Task>();

  listTasks(): Task[] {
    return Array.from(this.tasks.values()).sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );
  }

  getTask(id: string): Task | undefined {
    return this.tasks.get(id);
  }

  createTask(input: CreateTaskInput): Task {
    const task: Task = {
      id: `task_${crypto.randomUUID().slice(0, 8)}`,
      title: input.title.trim(),
      dueDate: input.dueDate ?? null,
      done: false,
      createdAt: new Date().toISOString(),
    };
    this.tasks.set(task.id, task);
    return task;
  }

  updateTask(id: string, input: UpdateTaskInput): Task | null {
    const existing = this.tasks.get(id);
    if (!existing) {
      return null;
    }

    const updated: Task = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
      ...(input.done !== undefined ? { done: input.done } : {}),
    };
    this.tasks.set(id, updated);
    return updated;
  }

  deleteTask(id: string): boolean {
    return this.tasks.delete(id);
  }

  clear(): void {
    this.tasks.clear();
  }
}

export const defaultTaskStore = new InMemoryTaskStore();
