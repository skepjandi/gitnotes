import React, { useEffect, useMemo } from 'react';
import { Todo, TodoCreateInput, TodoUpdateInput, reorderTodos } from '../models/Todo';
import { StorageService } from '../services/StorageService';
import { NotificationService } from '../services/NotificationService';
import { useTodoStore } from '../stores/todoStore';
import { syncTodoToGitHub } from '../services/TodoGitHubSyncService';
import { useGitContentRefreshSignal } from '../hooks/useGitRefreshEvent';


interface TodoContextValue {
  todos: Todo[];
  isLoading: boolean;
  createTodo: (input: TodoCreateInput) => Promise<Todo | null>;
  updateTodo: (input: TodoUpdateInput) => Promise<Todo | null>;
  toggleTodo: (id: string) => Promise<boolean>;
  refreshTodos: () => Promise<void>;
}

export function TodoProvider({ children }: { children: React.ReactNode }) {
  const loadTodos = useTodoStore((s) => s.loadTodos);
  const refreshTodos = useTodoStore((s) => s.refreshTodos);
  const needsLoad = useTodoStore((s) => s.isLoading && s.todos.length === 0);
  const refreshSignal = useGitContentRefreshSignal();

  useEffect(() => {
    if (needsLoad) loadTodos();
  }, [needsLoad, loadTodos]);

  useEffect(() => {
    if (refreshSignal > 0) void refreshTodos();
  }, [refreshSignal, refreshTodos]);

  return <>{children}</>;
}

export function useTodos(): TodoContextValue {
  const todos = useTodoStore((s) => s.todos);
  const isLoading = useTodoStore((s) => s.isLoading);

  const createTodo = useMemo(() => async (input: TodoCreateInput): Promise<Todo | null> => {
    let todo: Todo;
    try {
      todo = await StorageService.createTodo(input);
    } catch (err) {
      console.warn('[TodoContext] createTodo storage failed:', err);
      return null;
    }

    let finalTodo = todo;
    try {
      const notificationId = await NotificationService.scheduleReminder(todo);
      if (notificationId) {
        finalTodo = (await StorageService.updateTodo({ id: todo.id, notificationId })) ?? todo;
      }
    } catch (err) {
      console.warn('[TodoContext] Notification schedule failed:', err);
    }

    if (finalTodo.repo) {
      const syncResult = await syncTodoToGitHub({
        repo: finalTodo.repo,
        branch: finalTodo.branch,
        filePath: finalTodo.filePath,
        text: finalTodo.text,
        todo: finalTodo,
      });
      if (!syncResult.success) {
        console.warn('[TodoContext] GitHub sync failed:', syncResult.error);
      } else if (syncResult.filePath && !finalTodo.filePath) {
        finalTodo = (await StorageService.updateTodo({ id: finalTodo.id, filePath: syncResult.filePath })) ?? finalTodo;
      }
    }

    useTodoStore.setState((s) => ({ todos: [finalTodo, ...s.todos] }));
    return finalTodo;
  }, []);

  const updateTodo = useMemo(() => async (input: TodoUpdateInput): Promise<Todo | null> => {
    let updated: Todo | null = null;
    try {
      updated = await StorageService.updateTodo(input);
    } catch (err) {
      console.warn('[TodoContext] updateTodo storage failed:', err);
      return null;
    }
    if (!updated) return null;

    let finalTodo = updated;
    try {
      const notificationId = await NotificationService.rescheduleReminder(updated);
      if (notificationId !== updated.notificationId) {
        finalTodo = (await StorageService.updateTodo({ id: updated.id, notificationId })) ?? updated;
      }
    } catch (err) {
      console.warn('[TodoContext] Notification reschedule failed:', err);
    }

    useTodoStore.setState((s) => ({
      todos: s.todos.map((t) => (t.id === finalTodo.id ? finalTodo : t)),
    }));
    return finalTodo;
  }, []);

  const toggleTodo = useMemo(() => async (id: string): Promise<boolean> => {
    const todo = useTodoStore.getState().todos.find((t) => t.id === id);
    if (!todo) return false;
    const updated = await StorageService.updateTodo({ id, completed: !todo.completed });
    if (!updated) return false;

    let finalTodo = updated;
    try {
      if (updated.completed) {
        await NotificationService.cancelAllForTodo(updated);
      } else {
        const notificationId = await NotificationService.scheduleReminder(updated);
        if (notificationId && notificationId !== updated.notificationId) {
          finalTodo = (await StorageService.updateTodo({ id, notificationId })) ?? updated;
        }
      }
    } catch (err) {
      console.warn('[TodoContext] Notification toggle handling failed:', err);
    }

    if (todo.repo) {
      const syncResult = await syncTodoToGitHub({
        repo: todo.repo,
        branch: todo.branch,
        filePath: todo.filePath,
        text: finalTodo.text,
        todo: finalTodo,
      });
      if (!syncResult.success) {
        console.warn('[TodoContext] GitHub sync failed:', syncResult.error);
      }
    }

    const nextTodos = reorderTodos(
      useTodoStore.getState().todos.map((t) => (t.id === id ? finalTodo : t)),
    );
    await StorageService.saveAllTodos(nextTodos);
    useTodoStore.setState({ todos: nextTodos });
    return true;
  }, []);

  const refreshTodos = useTodoStore((s) => s.refreshTodos);

  return useMemo(
    () => ({ todos, isLoading, createTodo, updateTodo, toggleTodo, refreshTodos }),
    [todos, isLoading, createTodo, updateTodo, toggleTodo, refreshTodos],
  );
}
