import React, { useEffect, useMemo } from 'react';
import { Todo, TodoCreateInput, TodoUpdateInput } from '../models/Todo';
import { useTodoStore } from '../stores/todoStore';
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
  const createTodo = useTodoStore((s) => s.createTodo);
  const updateTodo = useTodoStore((s) => s.updateTodo);
  const toggleTodo = useTodoStore((s) => s.toggleTodo);
  const refreshTodos = useTodoStore((s) => s.refreshTodos);

  return useMemo(
    () => ({ todos, isLoading, createTodo, updateTodo, toggleTodo, refreshTodos }),
    [todos, isLoading, createTodo, updateTodo, toggleTodo, refreshTodos],
  );
}
