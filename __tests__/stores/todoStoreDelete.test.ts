import * as Notifications from 'expo-notifications';
import { createTodoItem } from '@/models/Todo';
import { StorageService } from '@/services/StorageService';
import { useTodoStore } from '@/stores/todoStore';

jest.mock('@/services/StorageService', () => ({ StorageService: { deleteTodo: jest.fn() } }));
jest.mock('@/services/TodoGitHubSyncService', () => ({ deleteTodoFromGitHub: jest.fn() }));

const todo = { ...createTodoItem({ text: 'Dentist' }), notificationId: 'notif-1' };

describe('todoStore.deleteTodo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useTodoStore.setState({ todos: [todo] });
  });

  it('cancels the reminder of a deleted todo', async () => {
    jest.mocked(StorageService.deleteTodo).mockResolvedValue(true);

    await expect(useTodoStore.getState().deleteTodo(todo.id)).resolves.toBe(true);

    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
  });

  it('keeps the reminder when the delete fails', async () => {
    jest.mocked(StorageService.deleteTodo).mockResolvedValue(false);

    await expect(useTodoStore.getState().deleteTodo(todo.id)).resolves.toBe(false);

    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });
});
