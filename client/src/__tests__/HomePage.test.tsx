import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import { HomePage } from '../pages/HomePage';
import type { Task } from '../types';

vi.mock('../api', async () => {
  const actual = await vi.importActual<typeof import('../api')>('../api');
  return {
    ...actual,
    fetchTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    sendChatMessage: vi.fn(),
  };
});

const mockedFetchTasks = vi.mocked(api.fetchTasks);
const mockedCreateTask = vi.mocked(api.createTask);
const mockedUpdateTask = vi.mocked(api.updateTask);
const mockedDeleteTask = vi.mocked(api.deleteTask);
const mockedSendChat = vi.mocked(api.sendChatMessage);

describe('SmartMate HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFetchTasks.mockResolvedValue([]);
  });

  it('shows OpenAI privacy notice and disables Send when input is empty (NFR-07, TC-08)', async () => {
    render(<HomePage />);
    await screen.findByText(/No tasks yet/i);

    expect(
      screen.getByText(/Messages are sent to OpenAI for processing/i)
    ).toBeInTheDocument();

    const sendButton = screen.getByRole('button', { name: 'Send' });
    expect(sendButton).toBeDisabled();

    const input = screen.getByLabelText('Message input');
    fireEvent.change(input, { target: { value: '   ' } });
    expect(sendButton).toBeDisabled();
  });

  it('shows a clear length-limit warning and disables Send above 10,000 characters (TC-09)', async () => {
    render(<HomePage />);
    await screen.findByText(/No tasks yet/i);

    const input = screen.getByLabelText('Message input');
    fireEvent.change(input, { target: { value: 'x'.repeat(10_001) } });

    expect(
      screen.getByText(/exceeds the 10,000-character limit/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('refreshes tasks after chat creates tasks (TC-02)', async () => {
    const savedTasks: Task[] = [
      {
        id: 't1',
        title: 'Gym',
        dueDate: null,
        done: false,
        createdAt: '2026-12-12T10:00:00.000Z',
      },
      {
        id: 't2',
        title: 'Email',
        dueDate: null,
        done: false,
        createdAt: '2026-12-12T10:00:01.000Z',
      },
    ];
    mockedFetchTasks
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(savedTasks);
    mockedSendChat.mockResolvedValueOnce({
      reply: 'Added Gym and Email to your tasks.',
      toolsUsed: ['create_task'],
      tasksCreated: savedTasks,
    });

    render(<HomePage />);

    const input = screen.getByLabelText('Message input');
    fireEvent.change(input, {
      target: { value: 'Make my task list: gym, email' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => {
      expect(
        screen.getByText('Added Gym and Email to your tasks.')
      ).toBeInTheDocument();
    });
    expect(screen.getByText('Gym')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
  });

  it('shows Retry button when chat fails and retries cleanly (NFR-05, TC-10)', async () => {
    mockedSendChat
      .mockRejectedValueOnce(new api.ApiError('AI service unavailable', 502))
      .mockResolvedValueOnce({
        reply: 'An API is a contract between two software systems.',
        toolsUsed: [],
        tasksCreated: [],
      });

    render(<HomePage />);

    const input = screen.getByLabelText('Message input');
    fireEvent.change(input, { target: { value: 'What is an API?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const retryBtn = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.getByText('AI service unavailable')).toBeInTheDocument();

    fireEvent.click(retryBtn);
    await waitFor(() => {
      expect(
        screen.getByText('An API is a contract between two software systems.')
      ).toBeInTheDocument();
    });
  });

  it('supports adding, completing, and deleting tasks from the panel (TC-07, TC-14, TC-15)', async () => {
    const newTask: Task = {
      id: 't1',
      title: 'Revise DBMS unit 2',
      dueDate: null,
      done: false,
      createdAt: '2026-12-12T10:00:00.000Z',
    };
    mockedCreateTask.mockResolvedValueOnce(newTask);
    mockedUpdateTask.mockResolvedValueOnce({ ...newTask, done: true });
    mockedDeleteTask.mockResolvedValueOnce(undefined);

    render(<HomePage />);

    fireEvent.click(screen.getByRole('button', { name: '+ Add task' }));
    fireEvent.change(screen.getByLabelText('Task title'), {
      target: { value: 'Revise DBMS unit 2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));

    expect(await screen.findByText('Revise DBMS unit 2')).toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox', {
      name: /Revise DBMS unit 2/i,
    });
    fireEvent.click(checkbox);
    await waitFor(() => {
      expect(mockedUpdateTask).toHaveBeenCalledWith('t1', { done: true });
    });

    const deleteBtn = screen.getByRole('button', {
      name: 'Delete "Revise DBMS unit 2"',
    });
    fireEvent.click(deleteBtn);
    await waitFor(() => {
      expect(mockedDeleteTask).toHaveBeenCalledWith('t1');
    });
    expect(screen.queryByText('Revise DBMS unit 2')).not.toBeInTheDocument();
  });
});
