import { useCallback, useEffect, useState } from 'react';
import {
  ApiError,
  createTask,
  deleteTask,
  fetchTasks,
  sendChatMessage,
  updateTask,
} from '../api';
import { ChatWindow, MAX_MESSAGE_LENGTH } from '../components/ChatWindow';
import { TaskPanel } from '../components/TaskPanel';
import type { ChatMessage, HistoryItem, Task } from '../types';

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    "Hi! I'm SmartMate. Ask a question, paste text to summarize, request a study plan, calculate something, or ask me to create a task list.",
};

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function HomePage() {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'chat' | 'tasks'>('chat');

  const loadTasks = useCallback(async () => {
    setTasksLoading(true);
    setTasksError(null);
    try {
      const loaded = await fetchTasks();
      setTasks(loaded);
    } catch (err) {
      setTasksError(
        err instanceof Error ? err.message : 'Could not load tasks.'
      );
    } finally {
      setTasksLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  async function dispatchPrompt(promptText: string, isRetry = false) {
    const trimmed = promptText.trim();
    if (!trimmed || promptText.length > MAX_MESSAGE_LENGTH || isSending) {
      return;
    }

    const history: HistoryItem[] = messages
      .filter((m) => m.id !== 'welcome' && !m.failed)
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content }));

    if (!isRetry) {
      const userMsg: ChatMessage = {
        id: makeId(),
        role: 'user',
        content: trimmed,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    } else {
      // Remove the previous failed assistant message before retrying.
      setMessages((prev) =>
        prev.filter((m, idx) => !(idx === prev.length - 1 && m.failed))
      );
    }

    setIsSending(true);
    try {
      const response = await sendChatMessage(trimmed, history);
      const assistantMsg: ChatMessage = {
        id: makeId(),
        role: 'assistant',
        content: response.reply,
        toolsUsed: response.toolsUsed,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (
        response.tasksCreated.length > 0 ||
        response.toolsUsed.includes('create_task')
      ) {
        await loadTasks();
      }
    } catch (err) {
      const errorText =
        err instanceof ApiError
          ? err.message
          : 'Something went wrong while contacting SmartMate. Please try again.';
      const errorMsg: ChatMessage = {
        id: makeId(),
        role: 'assistant',
        content: errorText,
        failed: true,
        retryPrompt: trimmed,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
    }
  }

  async function handleToggleDone(id: string, done: boolean) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done } : t)));
    try {
      const updated = await updateTask(id, { done });
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
    } catch {
      await loadTasks();
    }
  }

  async function handleDeleteTask(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      await deleteTask(id);
    } catch {
      await loadTasks();
    }
  }

  async function handleAddTask(title: string, dueDate?: string | null) {
    const created = await createTask({ title, dueDate });
    setTasks((prev) => [...prev, created]);
  }

  const pendingTaskCount = tasks.filter((t) => !t.done).length;

  return (
    <div className="flex h-dvh w-full flex-col overflow-x-hidden bg-slate-50">
      <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            S
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight text-slate-900">
              SmartMate
            </h1>
            <p className="text-xs text-slate-500">AI Personal Assistant</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 sm:inline-block">
            Local session
          </span>
          <button
            type="button"
            onClick={() =>
              setMobileView((v) => (v === 'chat' ? 'tasks' : 'chat'))
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 md:hidden"
          >
            {mobileView === 'chat'
              ? `Tasks (${pendingTaskCount})`
              : 'Back to Chat'}
          </button>
        </div>
      </header>

      <main className="min-h-0 flex-1 md:grid md:grid-cols-[1fr_340px]">
        <div
          className={`h-full min-h-0 ${
            mobileView === 'chat' ? 'block' : 'hidden md:block'
          }`}
        >
          <ChatWindow
            messages={messages}
            input={input}
            isSending={isSending}
            onInputChange={setInput}
            onSend={() => void dispatchPrompt(input)}
            onRetry={(retryPrompt) => void dispatchPrompt(retryPrompt, true)}
          />
        </div>

        <div
          className={`h-full min-h-0 ${
            mobileView === 'tasks' ? 'block' : 'hidden md:block'
          }`}
        >
          <TaskPanel
            tasks={tasks}
            loading={tasksLoading}
            error={tasksError}
            onToggleDone={handleToggleDone}
            onDelete={handleDeleteTask}
            onAddTask={handleAddTask}
            onRetryLoad={() => void loadTasks()}
          />
        </div>
      </main>
    </div>
  );
}
