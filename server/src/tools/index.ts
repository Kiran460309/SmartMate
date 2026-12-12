import type { FunctionTool } from 'openai/resources/responses/responses.js';
import type { InMemoryTaskStore } from '../db/taskStore.js';
import type { Task } from '../types.js';
import { runCalculator } from './calculator.js';
import { runCreateTask } from './createTask.js';

export const AGENT_TOOLS: FunctionTool[] = [
  {
    type: 'function',
    name: 'calculator',
    description:
      'Evaluate a mathematical expression accurately (arithmetic, percentages, powers, roots). Always use this tool for calculations instead of estimating.',
    strict: true,
    parameters: {
      type: 'object',
      properties: {
        expression: {
          type: 'string',
          description: 'The mathematical expression to evaluate, e.g. "245 * 18" or "(15 / 100) * 80".',
        },
      },
      required: ['expression'],
      additionalProperties: false,
    },
  },
  {
    type: 'function',
    name: 'create_task',
    description:
      'Save a task to the user\'s daily task list. Call this once per task when the user asks to create a task or task list.',
    strict: false,
    parameters: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Short, actionable task description.',
        },
        dueDate: {
          type: 'string',
          description: 'Optional due date formatted as YYYY-MM-DD.',
        },
      },
      required: ['title'],
      additionalProperties: false,
    },
  },
];

export interface ToolExecutionResult {
  output: string;
  createdTask?: Task;
}

/**
 * Executes a named agent tool with parsed JSON arguments.
 */
export function executeAgentTool(
  name: string,
  rawArgs: string,
  taskStore: InMemoryTaskStore
): ToolExecutionResult {
  let parsedArgs: unknown;
  try {
    parsedArgs = rawArgs ? JSON.parse(rawArgs) : {};
  } catch {
    return {
      output: JSON.stringify({ error: 'Invalid JSON arguments provided to tool' }),
    };
  }

  try {
    if (name === 'calculator') {
      const result = runCalculator(parsedArgs);
      return { output: JSON.stringify(result) };
    }

    if (name === 'create_task') {
      const task = runCreateTask(parsedArgs, taskStore);
      return {
        output: JSON.stringify(task),
        createdTask: task,
      };
    }

    return {
      output: JSON.stringify({ error: `Unknown tool: ${name}` }),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tool execution failed';
    return {
      output: JSON.stringify({ error: message }),
    };
  }
}
