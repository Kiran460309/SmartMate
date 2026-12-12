import { Router } from 'express';
import { z } from 'zod';
import { AiServiceError, runAgent, type ResponsesClient } from '../agent/runAgent.js';
import type { InMemoryTaskStore } from '../db/taskStore.js';

export const MAX_CHAT_MESSAGE_LENGTH = 10_000;
const MAX_HISTORY_ITEMS = 20;

const historyItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(MAX_CHAT_MESSAGE_LENGTH),
});

const chatBodySchema = z.object({
  message: z
    .string({ required_error: 'Message is required' })
    .refine((val) => val.trim().length > 0, {
      message: 'Message cannot be empty',
    })
    .refine((val) => val.length <= MAX_CHAT_MESSAGE_LENGTH, {
      message: `Message exceeds the ${MAX_CHAT_MESSAGE_LENGTH.toLocaleString()}-character limit`,
    }),
  history: z.array(historyItemSchema).optional().default([]),
});

export interface ChatRouterOptions {
  taskStore: InMemoryTaskStore;
  aiClient?: ResponsesClient;
  model?: string;
  apiKey?: string;
}

export function createChatRouter(options: ChatRouterOptions): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const parsed = chatBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid chat request',
      });
      return;
    }

    const trimmedMessage = parsed.data.message.trim();
    const recentHistory = parsed.data.history.slice(-MAX_HISTORY_ITEMS);

    try {
      const result = await runAgent({
        message: trimmedMessage,
        history: recentHistory,
        taskStore: options.taskStore,
        client: options.aiClient,
        model: options.model,
        apiKey: options.apiKey,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(502).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Unexpected server error' });
    }
  });

  return router;
}
