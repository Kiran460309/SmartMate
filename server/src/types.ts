export interface Task {
  id: string;
  title: string;
  dueDate: string | null;
  done: boolean;
  createdAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  reply: string;
  toolsUsed: string[];
  tasksCreated: Task[];
}
