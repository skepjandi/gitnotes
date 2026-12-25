import { create } from 'zustand';
import { Todo, TodoCreateInput, TodoUpdateInput, reorderTodos } from '../models/Todo';
import { StorageService } from '../services/StorageService';
import { NotificationService } from '../services/NotificationService';
import { formatSyncError } from '../services/git/formatSyncError';
import { deleteTodoFromGitHub, syncTodoToGitHub } from '../services/TodoGitHubSyncService';
import { gitOperationRegistry } from './gitOperationStore';

interface TodoState {
  todos: Todo[];
  isLoading: boolean;
  error: string | null;
}

interface TodoActions {
  loadTodos: () => Promise<void>;
  createTodo: (input: TodoCreateInput) => Promise<Todo | null>;
  updateTodo: (input: TodoUpdateInput) => Promise<Todo | null>;
  toggleTodo: (id: string) => Promise<boolean>;
  deleteTodo: (id: string) => Promise<boolean>;
  refreshTodos: () => Promise<void>;
  clearError: () => void;
}

async function applyReminder(todo: Todo, schedule: () => Promise<string | undefined>): Promise<Todo> {
  try {
    const notificationId = await schedule();
    if (notificationId === todo.notificationId) return todo;
    return (await StorageService.updateTodo({ id: todo.id, notificationId })) ?? todo;
  } catch (error) {
    console.warn('[TodoStore] reminder schedule failed:', error);
    return todo;
  }
}

/** Writes a repo-backed todo to the working tree, which every pull reads back. */
async function writeTodoFile(todo: Todo): Promise<Todo> {
  if (!todo.repo) return todo;
  const result = await syncTodoToGitHub({
    repo: todo.repo,
    branch: todo.branch,
    filePath: todo.filePath,
    text: todo.text,
    todo,
    accountId: todo.accountId,
  });
  if (!result.success) {
    console.warn('[TodoStore] writing the todo file failed:', result.error);
    return todo;
  }
  if (result.filePath === todo.filePath) return todo;
  return (await StorageService.updateTodo({ id: todo.id, filePath: result.filePath })) ?? todo;
}

export const useTodoStore = create<TodoState & TodoActions>()((set, get) => ({
  todos: [],
  isLoading: true,
  error: null,

  loadTodos: async () => {
    try {
      set({ isLoading: true, error: null });
      const todos = await StorageService.getAllTodos();
      set({ todos: reorderTodos(todos), isLoading: false });
    } catch (err) {
      set({ error: 'Failed to load todos', isLoading: false });
      console.error('Error loading todos:', err);
    }
  },

  createTodo: async (input) => {
    try {
      set({ error: null });
      let todo = await StorageService.createTodo(input);
      todo = await applyReminder(todo, () => NotificationService.scheduleReminder(todo));
      todo = await writeTodoFile(todo);
      set((state) => ({ todos: [todo, ...state.todos] }));
      return todo;
    } catch (err) {
      set({ error: 'Failed to create todo' });
      console.error('Error creating todo:', err);
      return null;
    }
  },

  updateTodo: async (input) => {
    try {
      set({ error: null });
      const updated = await StorageService.updateTodo(input);
      if (!updated) return null;
      let todo = await applyReminder(updated, () => NotificationService.rescheduleReminder(updated));
      todo = await writeTodoFile(todo);
      set((state) => ({
        todos: state.todos.map((t) => (t.id === todo.id ? todo : t)),
      }));
      return todo;
    } catch (err) {
      set({ error: 'Failed to update todo' });
      console.error('Error updating todo:', err);
      return null;
    }
  },

  toggleTodo: async (id) => {
    const todo = get().todos.find((t) => t.id === id);
    if (!todo) return false;
    if (!(await get().updateTodo({ id, completed: !todo.completed }))) return false;
    const todos = reorderTodos(get().todos);
    await StorageService.saveAllTodos(todos);
    set({ todos });
    return true;
  },

  deleteTodo: async (id) => {
    try {
      set({ error: null });
      const todoToDelete = get().todos.find((t) => t.id === id);
      const isRepoBacked = !!(todoToDelete?.repo && todoToDelete.filePath);

      let opId: string | null = null;
      if (isRepoBacked) {
        opId = gitOperationRegistry.begin({
          kind: 'delete',
          repo: todoToDelete!.repo!,
          branch: todoToDelete!.branch,
          path: todoToDelete!.filePath!,
          entityIds: [id],
          status: 'running',
          attempts: 0,
        });
      }

      try {
        // Repo-backed todos must purge the backing file first; otherwise the
        // next pull re-imports the row (#489). In clone mode this stages the
        // worktree deletion (visible in the Changes tab until committed); the
        // sync helper treats a missing remote (sha null / 404) as success so
        // a stale local row can still be cleaned up.
        if (isRepoBacked) {
          const deleteResult = await deleteTodoFromGitHub({
            repo: todoToDelete!.repo!,
            branch: todoToDelete!.branch,
            filePath: todoToDelete!.filePath!,
            text: todoToDelete!.text,
            accountId: todoToDelete!.accountId,
          });
          if (!deleteResult.success) {
            if (deleteResult.error) console.warn('[TodoStore] delete failed:', deleteResult.error);
            set({ error: formatSyncError(deleteResult.error, 'delete') });
            if (opId) gitOperationRegistry.fail(opId, deleteResult.error ?? 'Delete failed');
            return false;
          }
        }

        const success = await StorageService.deleteTodo(id);
        if (success) {
          if (opId) gitOperationRegistry.succeed(opId);
          if (todoToDelete) {
            await NotificationService.cancelAllForTodo(todoToDelete).catch((error) =>
              console.warn('[TodoStore] reminder cancel failed:', error),
            );
          }
          set((state) => ({ todos: state.todos.filter((t) => t.id !== id) }));
        }
        return success;
      } catch (err) {
        if (opId) gitOperationRegistry.fail(opId, err instanceof Error ? err.message : 'Delete failed');
        throw err;
      }
    } catch (err) {
      set({ error: 'Failed to delete todo' });
      console.error('Error deleting todo:', err);
      return false;
    }
  },

  refreshTodos: async () => {
    await get().loadTodos();
  },

  clearError: () => set({ error: null }),
}));
