import type { Response } from 'openai/resources/responses/responses.js';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { ResponsesClient } from '../agent/runAgent.js';
import { createApp } from '../app.js';
import { InMemoryTaskStore } from '../db/taskStore.js';

function makeFakeResponse(partial: Partial<Response>): Response {
  return {
    id: 'resp_test',
    created_at: 0,
    output_text: '',
    error: null,
    incomplete_details: null,
    instructions: null,
    metadata: null,
    model: 'gpt-6-luna',
    object: 'response',
    output: [],
    parallel_tool_calls: true,
    temperature: 1,
    tool_choice: 'auto',
    tools: [],
    top_p: 1,
    ...partial,
  } as Response;
}

describe('SmartMate API', () => {
  it('returns ok on GET /api/health and exempts health from rate limit', async () => {
    const app = createApp({ rateLimitMax: 2 });
    for (let i = 0; i < 5; i++) {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
    }
  });

  it('supports full task CRUD lifecycle (TC-07, TC-14, TC-15)', async () => {
    const store = new InMemoryTaskStore();
    const app = createApp({ taskStore: store });

    const created = await request(app)
      .post('/api/tasks')
      .send({ title: 'Revise DBMS unit 2', dueDate: '2026-12-13' });
    expect(created.status).toBe(201);
    expect(created.body.done).toBe(false);
    const id = created.body.id as string;

    const listRes = await request(app).get('/api/tasks');
    expect(listRes.status).toBe(200);
    expect(listRes.body.tasks).toHaveLength(1);

    const patchRes = await request(app)
      .patch(`/api/tasks/${id}`)
      .send({ done: true });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.done).toBe(true);

    const deleteRes = await request(app).delete(`/api/tasks/${id}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ deleted: true, id });

    const missingRes = await request(app).delete(`/api/tasks/${id}`);
    expect(missingRes.status).toBe(404);
  });

  it('rejects empty messages and >10,000 char messages on POST /api/chat (TC-08, TC-09)', async () => {
    const app = createApp();

    const emptyRes = await request(app)
      .post('/api/chat')
      .send({ message: '   ', history: [] });
    expect(emptyRes.status).toBe(400);

    const longRes = await request(app)
      .post('/api/chat')
      .send({ message: 'a'.repeat(10_001), history: [] });
    expect(longRes.status).toBe(400);
    expect(longRes.body.error).toMatch(/10,000/i);
  });

  it('runs calculator tool calls and returns final answer (TC-05)', async () => {
    const store = new InMemoryTaskStore();
    const createMock = vi
      .fn()
      .mockResolvedValueOnce(
        makeFakeResponse({
          id: 'resp_1',
          output: [
            {
              type: 'function_call',
              call_id: 'call_calc_1',
              name: 'calculator',
              arguments: JSON.stringify({ expression: '245 * 18' }),
            },
          ],
        })
      )
      .mockResolvedValueOnce(
        makeFakeResponse({
          id: 'resp_2',
          output_text: '245 * 18 is 4410.',
        })
      );

    const aiClient: ResponsesClient = { responses: { create: createMock } };
    const app = createApp({ taskStore: store, aiClient });

    const res = await request(app)
      .post('/api/chat')
      .send({ message: 'What is 245 * 18?', history: [] });

    expect(res.status).toBe(200);
    expect(res.body.reply).toBe('245 * 18 is 4410.');
    expect(res.body.toolsUsed).toEqual(['calculator']);
    expect(createMock).toHaveBeenCalledTimes(2);
  });

  it('creates multiple tasks in one tool round and persists them (TC-02)', async () => {
    const store = new InMemoryTaskStore();
    const createMock = vi
      .fn()
      .mockResolvedValueOnce(
        makeFakeResponse({
          id: 'resp_1',
          output: [
            {
              type: 'function_call',
              call_id: 'c1',
              name: 'create_task',
              arguments: JSON.stringify({ title: 'Gym' }),
            },
            {
              type: 'function_call',
              call_id: 'c2',
              name: 'create_task',
              arguments: JSON.stringify({ title: 'Email' }),
            },
            {
              type: 'function_call',
              call_id: 'c3',
              name: 'create_task',
              arguments: JSON.stringify({ title: 'Revise maths' }),
            },
          ],
        })
      )
      .mockResolvedValueOnce(
        makeFakeResponse({
          id: 'resp_2',
          output_text: 'Added 3 tasks: Gym, Email, and Revise maths.',
        })
      );

    const aiClient: ResponsesClient = { responses: { create: createMock } };
    const app = createApp({ taskStore: store, aiClient });

    const chatRes = await request(app)
      .post('/api/chat')
      .send({
        message: 'Make my task list: gym, email, revise maths',
        history: [{ role: 'user', content: 'Hi' }],
      });

    expect(chatRes.status).toBe(200);
    expect(chatRes.body.toolsUsed).toEqual(['create_task']);
    expect(chatRes.body.tasksCreated).toHaveLength(3);

    const tasksRes = await request(app).get('/api/tasks');
    expect(tasksRes.body.tasks.map((t: { title: string }) => t.title)).toEqual([
      'Gym',
      'Email',
      'Revise maths',
    ]);
  });

  it('caps agent tool loops at 5 rounds to prevent infinite loops', async () => {
    const store = new InMemoryTaskStore();
    const createMock = vi.fn().mockResolvedValue(
      makeFakeResponse({
        id: 'resp_loop',
        output: [
          {
            type: 'function_call',
            call_id: 'c_loop',
            name: 'calculator',
            arguments: JSON.stringify({ expression: '1 + 1' }),
          },
        ],
      })
    );

    const app = createApp({
      taskStore: store,
      aiClient: { responses: { create: createMock } },
    });

    const res = await request(app)
      .post('/api/chat')
      .send({ message: 'Loop test', history: [] });

    expect(res.status).toBe(200);
    // 1 initial call + 5 tool rounds = 6 total calls
    expect(createMock).toHaveBeenCalledTimes(6);
  });

  it('returns 502 without exposing API key when AI service fails (TC-10)', async () => {
    const secretKey = 'sk-test-secret-should-never-leak';
    const failingClient: ResponsesClient = {
      responses: {
        create: vi
          .fn()
          .mockRejectedValue(new Error(`Invalid key ${secretKey}`)),
      },
    };
    const app = createApp({ aiClient: failingClient, apiKey: secretKey });

    const res = await request(app)
      .post('/api/chat')
      .send({ message: 'Hello', history: [] });

    expect(res.status).toBe(502);
    expect(res.body.error).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toContain(secretKey);
  });

  it('enforces 20 requests/minute rate limit with 429 on 21st request (TC-11)', async () => {
    const app = createApp({ rateLimitMax: 20 });

    for (let i = 0; i < 20; i++) {
      const res = await request(app).get('/api/tasks');
      expect(res.status).toBe(200);
    }

    const blocked = await request(app).get('/api/tasks');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/too many requests/i);
  });
});
