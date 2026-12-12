import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import type { ResponsesClient } from './agent/runAgent.js';
import { InMemoryTaskStore, defaultTaskStore } from './db/taskStore.js';
import { createChatRouter } from './routes/chat.js';
import { createHealthRouter } from './routes/health.js';
import { createTasksRouter } from './routes/tasks.js';

export interface CreateAppOptions {
  clientOrigin?: string;
  taskStore?: InMemoryTaskStore;
  aiClient?: ResponsesClient;
  model?: string;
  apiKey?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const taskStore = options.taskStore ?? defaultTaskStore;
  const clientOrigin =
    options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

  app.use(
    cors({
      origin: clientOrigin,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  // Exempt /api/health from rate limiting per NFR-03.
  app.use('/api/health', createHealthRouter());

  const apiLimiter = rateLimit({
    windowMs: options.rateLimitWindowMs ?? 60_000,
    max: options.rateLimitMax ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many requests. Please wait a minute and try again.',
    },
  });

  app.use('/api', apiLimiter);
  app.use(
    '/api/chat',
    createChatRouter({
      taskStore,
      aiClient: options.aiClient,
      model: options.model,
      apiKey: options.apiKey,
    })
  );
  app.use('/api/tasks', createTasksRouter(taskStore));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  // Handle malformed JSON bodies and unexpected errors cleanly.
  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      _next: NextFunction
    ) => {
      if (
        err instanceof SyntaxError &&
        'status' in err &&
        (err as { status?: number }).status === 400
      ) {
        res.status(400).json({ error: 'Invalid JSON request body' });
        return;
      }
      res.status(500).json({ error: 'Unexpected server error' });
    }
  );

  return app;
}
