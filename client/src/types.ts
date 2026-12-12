export interface Task {
  id: string;
  title: string;
  dueDate: string | null;
  done: boolean;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolsUsed?: string[];
  failed?: boolean;
  retryPrompt?: string;
}

export interface HistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatApiResponse {
  reply: string;
  toolsUsed: string[];
  tasksCreated: Task[];
}
