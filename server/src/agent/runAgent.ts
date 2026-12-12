import OpenAI from 'openai';
import type {
  Response,
  ResponseFunctionToolCall,
  ResponseInputItem,
} from 'openai/resources/responses/responses.js';
import type { InMemoryTaskStore } from '../db/taskStore.js';
import { AGENT_TOOLS, executeAgentTool } from '../tools/index.js';
import type { ChatMessage, ChatResponse, Task } from '../types.js';

export const MAX_TOOL_ROUNDS = 5;

const SYSTEM_PROMPT = `You are SmartMate, a friendly, concise AI personal assistant for students and working professionals.
Help the user with:
1. Answering general questions clearly and accurately.
2. Creating daily task lists using the create_task tool (call create_task once for each task item).
3. Summarizing pasted text into clear, concise points.
4. Generating realistic, time-boxed study plans when given a topic, date, and available hours.
5. Performing math calculations accurately using the calculator tool.

Keep responses clear, structured, and easy to read. Never fabricate tool results.`;

export interface ResponsesClient {
  responses: {
    create(params: {
      model: string;
      instructions?: string | null;
      input: string | ResponseInputItem[];
      tools?: typeof AGENT_TOOLS;
      previous_response_id?: string | null;
    }): Promise<Response>;
  };
}

export class AiServiceError extends Error {
  constructor(message = 'AI service is temporarily unavailable. Please try again.') {
    super(message);
    this.name = 'AiServiceError';
  }
}

export interface RunAgentOptions {
  message: string;
  history: ChatMessage[];
  taskStore: InMemoryTaskStore;
  model?: string;
  apiKey?: string;
  client?: ResponsesClient;
}

function extractOutputText(response: Response): string {
  if (typeof response.output_text === 'string' && response.output_text.trim()) {
    return response.output_text.trim();
  }

  const textParts: string[] = [];
  for (const item of response.output ?? []) {
    if (item.type === 'message' && Array.isArray(item.content)) {
      for (const part of item.content) {
        if (part.type === 'output_text' && typeof part.text === 'string') {
          textParts.push(part.text);
        }
      }
    }
  }
  return textParts.join('\n').trim();
}

function isApiKeyConfigured(apiKey: string | undefined): apiKey is string {
  if (!apiKey) return false;
  const trimmed = apiKey.trim();
  return trimmed.length > 0 && trimmed !== 'your_key_here';
}

/**
 * Runs the SmartMate agent loop against the OpenAI Responses API with up to 5 tool rounds.
 */
export async function runAgent({
  message,
  history,
  taskStore,
  model = process.env.OPENAI_MODEL || 'gpt-6-luna',
  apiKey = process.env.OPENAI_API_KEY,
  client,
}: RunAgentOptions): Promise<ChatResponse> {
  let activeClient = client;
  if (!activeClient) {
    if (!isApiKeyConfigured(apiKey)) {
      throw new AiServiceError(
        'AI service is not configured. Please set a valid OPENAI_API_KEY on the server.'
      );
    }
    activeClient = new OpenAI({ apiKey });
  }

  const initialInput: ResponseInputItem[] = [
    ...history.map((item) => ({
      role: item.role,
      content: item.content,
    })),
    {
      role: 'user',
      content: message,
    },
  ];

  const toolsUsed = new Set<string>();
  const tasksCreated: Task[] = [];

  let response: Response;
  try {
    response = await activeClient.responses.create({
      model,
      instructions: SYSTEM_PROMPT,
      input: initialInput,
      tools: AGENT_TOOLS,
    });
  } catch {
    throw new AiServiceError(
      'Unable to reach the AI service right now. Please try again.'
    );
  }

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const functionCalls = (response.output ?? []).filter(
      (item): item is ResponseFunctionToolCall => item.type === 'function_call'
    );

    if (functionCalls.length === 0) {
      break;
    }

    const toolOutputs: ResponseInputItem[] = functionCalls.map((call) => {
      toolsUsed.add(call.name);
      const result = executeAgentTool(call.name, call.arguments, taskStore);
      if (result.createdTask) {
        tasksCreated.push(result.createdTask);
      }
      return {
        type: 'function_call_output',
        call_id: call.call_id,
        output: result.output,
      };
    });

    try {
      response = await activeClient.responses.create({
        model,
        instructions: SYSTEM_PROMPT,
        previous_response_id: response.id,
        input: toolOutputs,
        tools: AGENT_TOOLS,
      });
    } catch {
      throw new AiServiceError(
        'Unable to complete the AI response right now. Please try again.'
      );
    }
  }

  const reply =
    extractOutputText(response) ||
    'I completed the requested action, though no additional summary was returned.';

  return {
    reply,
    toolsUsed: Array.from(toolsUsed),
    tasksCreated,
  };
}
