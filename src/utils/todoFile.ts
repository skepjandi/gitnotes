import type { Todo, TodoPriority } from '../models/Todo';

/** Content of a todo's file in the repository. */
export function serializeTodo(todo: Partial<Todo>): string {
  const data = {
    text: todo.text ?? '',
    completed: todo.completed ?? false,
    status: todo.status === 'in-progress' && !todo.completed ? todo.status : undefined,
    priority: todo.priority,
    notes: todo.notes,
    tags: todo.tags ?? [],
    dueDate: todo.dueDate,
    createdAt: todo.createdAt,
    updatedAt: todo.updatedAt,
  };
  return JSON.stringify(data, null, 2);
}

/**
 * Fields of a parsed todo file. The file always holds the whole todo, so a
 * missing optional field means it was removed, not that it is unknown.
 */
export function todoFieldsFromFile(data: Record<string, unknown>, fallbackText: string) {
  return {
    text: typeof data.text === 'string' ? data.text : fallbackText,
    completed: data.completed === true,
    status: data.status === 'in-progress' ? ('in-progress' as const) : undefined,
    priority: data.priority as TodoPriority | undefined,
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    tags: Array.isArray(data.tags) ? (data.tags as string[]) : [],
    dueDate: typeof data.dueDate === 'number' ? data.dueDate : undefined,
  };
}

/** The todo after reading its file back, or the same object when nothing changed. */
export function applyTodoFile(existing: Todo, data: Record<string, unknown>): Todo {
  const next: Todo = { ...existing, ...todoFieldsFromFile(data, existing.text) };
  const content = (todo: Todo) => serializeTodo({ ...todo, createdAt: undefined, updatedAt: undefined });
  if (content(next) === content(existing)) return existing;
  return { ...next, updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now() };
}
