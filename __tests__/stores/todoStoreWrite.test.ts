import { createTodoItem, type Todo } from '@/models/Todo';
import { NotificationService } from '@/services/NotificationService';
import { StorageService } from '@/services/StorageService';
import { syncTodoToGitHub } from '@/services/TodoGitHubSyncService';
import { useTodoStore } from '@/stores/todoStore';

jest.mock('@/services/StorageService', () => ({
  StorageService: { createTodo: jest.fn(), updateTodo: jest.fn(), saveAllTodos: jest.fn() },
}));
jest.mock('@/services/TodoGitHubSyncService', () => ({ deleteTodoFromGitHub: jest.fn(), syncTodoToGitHub: jest.fn() }));
jest.mock('@/services/NotificationService', () => ({
  NotificationService: { scheduleReminder: jest.fn(), rescheduleReminder: jest.fn() },
}));

const input = { text: 'Dentist', repo: 'me/notes', branch: 'main' };
let stored: Todo;

describe('todoStore writes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    stored = createTodoItem(input);
    jest.mocked(StorageService.createTodo).mockResolvedValue(stored);
    jest.mocked(StorageService.updateTodo).mockImplementation(async (update) => (stored = { ...stored, ...update }));
    jest.mocked(syncTodoToGitHub).mockResolvedValue({ success: true, filePath: 'todos/dentist.json' });
    useTodoStore.setState({ todos: [], error: null });
  });

  it('gives a new todo a file and a reminder, whoever creates it', async () => {
    jest.mocked(NotificationService.scheduleReminder).mockResolvedValue('notif-1');

    const todo = await useTodoStore.getState().createTodo(input);

    expect(todo).toMatchObject({ filePath: 'todos/dentist.json', notificationId: 'notif-1' });
    expect(useTodoStore.getState().todos).toEqual([todo]);
  });

  it('writes an edit to the same file', async () => {
    stored = { ...stored, filePath: 'todos/dentist.json' };
    useTodoStore.setState({ todos: [stored] });

    await useTodoStore.getState().updateTodo({ id: stored.id, priority: 'high' });

    expect(syncTodoToGitHub).toHaveBeenCalledWith(
      expect.objectContaining({
        filePath: 'todos/dentist.json',
        todo: expect.objectContaining({ text: 'Dentist', priority: 'high' }),
      }),
    );
  });

  it('writes a completed todo and drops its reminder', async () => {
    stored = { ...stored, filePath: 'todos/dentist.json', notificationId: 'notif-1' };
    useTodoStore.setState({ todos: [stored] });
    jest.mocked(NotificationService.rescheduleReminder).mockResolvedValue(undefined);

    await expect(useTodoStore.getState().toggleTodo(stored.id)).resolves.toBe(true);

    expect(useTodoStore.getState().todos[0]).toMatchObject({ completed: true, notificationId: undefined });
    expect(syncTodoToGitHub).toHaveBeenCalledWith(
      expect.objectContaining({ todo: expect.objectContaining({ completed: true }) }),
    );
  });
});
