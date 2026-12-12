import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatMessage } from '../types';

export const MAX_MESSAGE_LENGTH = 10_000;

interface QuickAction {
  label: string;
  prompt: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: 'Summarize',
    prompt: 'Summarize the following text into clear bullet points:\n\n',
  },
  {
    label: 'Study plan',
    prompt: 'Create a study plan for tomorrow, 3 hours, ',
  },
  {
    label: 'Tasks',
    prompt: 'Make my task list: ',
  },
];

interface ChatWindowProps {
  messages: ChatMessage[];
  input: string;
  isSending: boolean;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onRetry: (retryPrompt: string) => void;
}

export function ChatWindow({
  messages,
  input,
  isSending,
  onInputChange,
  onSend,
  onRetry,
}: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const charCount = input.length;
  const isOverLimit = charCount > MAX_MESSAGE_LENGTH;
  const isEmpty = input.trim().length === 0;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isEmpty && !isOverLimit && !isSending) {
      onSend();
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!isEmpty && !isOverLimit && !isSending) {
        onSend();
      }
    }
  }

  function handleQuickAction(prompt: string) {
    onInputChange(prompt);
    textareaRef.current?.focus();
  }

  return (
    <section
      aria-label="Chat assistant"
      className="flex h-full min-h-0 flex-col bg-slate-50"
    >
      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs sm:max-w-[78%] ${
                    isUser
                      ? 'bg-indigo-600 text-white'
                      : msg.failed
                        ? 'border border-red-200 bg-red-50 text-red-800'
                        : 'border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">
                    {msg.content}
                  </p>
                  {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {msg.toolsUsed.map((tool) => (
                        <span
                          key={tool}
                          className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                        >
                          Tool: {tool}
                        </span>
                      ))}
                    </div>
                  )}
                  {msg.failed && msg.retryPrompt && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => onRetry(msg.retryPrompt!)}
                        disabled={isSending}
                        className="rounded-lg bg-red-600 px-3 py-1 text-xs font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex justify-start" aria-live="polite">
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-500 shadow-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
                  SmartMate is thinking...
                </span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-slate-200 bg-white px-3 py-3 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <div
            className="mb-2 flex flex-wrap gap-1.5"
            role="group"
            aria-label="Quick actions"
          >
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => handleQuickAction(action.prompt)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
              >
                {action.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-1.5">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <label htmlFor="chat-message-input" className="sr-only">
                  Message input
                </label>
                <textarea
                  ref={textareaRef}
                  id="chat-message-input"
                  rows={2}
                  value={input}
                  onChange={(e) => onInputChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a message..."
                  aria-describedby="chat-char-count chat-privacy-note"
                  className={`block w-full resize-none rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                    isOverLimit
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={isEmpty || isOverLimit || isSending}
                className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Send
              </button>
            </div>

            {isOverLimit && (
              <p className="text-xs font-medium text-red-600" role="alert">
                Message exceeds the 10,000-character limit ({charCount.toLocaleString()} / 10,000). Please shorten your text.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span id="chat-privacy-note">
                Messages are sent to OpenAI for processing.
              </span>
              <span
                id="chat-char-count"
                className={isOverLimit ? 'font-semibold text-red-600' : ''}
              >
                {charCount.toLocaleString()} / 10,000
              </span>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
