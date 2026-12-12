import { useState, type FormEvent } from 'react';
import type { Task } from '../types';

interface TaskPanelProps {
  tasks: Task[];
  loading: boolean;
  error: string | null;
  onToggleDone: (id: string, done: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAddTask: (title: string, dueDate?: string | null) => Promise<void>;
  onRetryLoad: () => void;
}

export function TaskPanel({
  tasks,
  loading,
  error,
  onToggleDone,
  onDelete,
  onAddTask,
  onRetryLoad,
}: TaskPanelProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const completedCount = tasks.filter((t) => t.done).length;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('Please enter a task title.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onAddTask(trimmed, dueDate ? dueDate : null);
      setTitle('');
      setDueDate('');
      setIsAdding(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to add task.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside
      aria-label="Tasks panel"
      className="flex h-full min-h-0 flex-col bg-white md:border-l md:border-slate-200"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Today&apos;s tasks
          </h2>
          <p className="text-xs text-slate-500">
            {completedCount} of {tasks.length} completed
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsAdding((prev) => !prev);
            setFormError(null);
          }}
          className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          {isAdding ? 'Close' : '+ Add task'}
        </button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleSubmit}
          className="border-b border-slate-200 bg-slate-50 p-3"
        >
          <div className="space-y-2">
            <div>
              <label
                htmlFor="new-task-title"
                className="block text-xs font-medium text-slate-700"
              >
                Task title
              </label>
              <input
                id="new-task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Revise DBMS unit 2"
                maxLength={200}
                autoFocus
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label
                htmlFor="new-task-date"
                className="block text-xs font-medium text-slate-700"
              >
                Due date (optional)
              </label>
              <input
                id="new-task-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            {formError && (
              <p className="text-xs text-red-600" role="alert">
                {formError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setFormError(null);
                }}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save task'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-3">
        {loading && tasks.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Loading tasks...
          </p>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <p>{error}</p>
            <button
              type="button"
              onClick={onRetryLoad}
              className="mt-2 font-medium text-red-800 underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        ) : tasks.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
            <p className="text-sm font-medium text-slate-700">No tasks yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Ask SmartMate to build a task list or click &ldquo;+ Add task&rdquo;.
            </p>
          </div>
        ) : (
          <ul className="space-y-2" aria-label="Task list">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="group flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 transition hover:border-slate-300"
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={(e) => void onToggleDone(task.id, e.target.checked)}
                  aria-label={`Mark "${task.title}" as ${
                    task.done ? 'incomplete' : 'complete'
                  }`}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={`break-words text-sm ${
                      task.done
                        ? 'text-slate-400 line-through'
                        : 'text-slate-800'
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.dueDate && (
                    <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                      Due {task.dueDate}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void onDelete(task.id)}
                  aria-label={`Delete "${task.title}"`}
                  title="Delete task"
                  className="shrink-0 rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-indigo-600"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
