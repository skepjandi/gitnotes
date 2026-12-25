import { createTodoItem, type Todo } from '@/models/Todo';
import { applyTodoFile, serializeTodo } from '@/utils/todoFile';

const base: Todo = {
  ...createTodoItem({ text: 'Dentist', priority: 'high', notes: 'Bring card', dueDate: 5000, repo: 'me/notes' }),
  createdAt: 1,
  updatedAt: 2,
  notificationId: 'n1',
};
const read = (todo: Todo) => JSON.parse(serializeTodo(todo));

describe('applyTodoFile', () => {
  it('returns the same todo when the file holds nothing new', () => {
    expect(applyTodoFile(base, read(base))).toBe(base);
  });

  it('takes over a deadline, priority and note removed on another device', () => {
    const remote = { ...base, dueDate: undefined, priority: undefined, notes: undefined, updatedAt: 9 };
    const result = applyTodoFile(base, read(remote));
    expect(result).toMatchObject({ id: base.id, repo: 'me/notes', notificationId: 'n1', updatedAt: 9 });
    expect([result.dueDate, result.priority, result.notes]).toEqual([undefined, undefined, undefined]);
  });

  it('carries the board column, except for a finished todo', () => {
    expect(applyTodoFile(base, read({ ...base, status: 'in-progress' })).status).toBe('in-progress');
    const started: Todo = { ...base, status: 'in-progress' };
    expect(applyTodoFile(started, read({ ...started, completed: true }))).toMatchObject({
      completed: true,
      status: undefined,
    });
  });

  it('ignores values of the wrong type in a hand-written file', () => {
    const result = applyTodoFile(base, { text: 5, completed: 'no', tags: 'x', dueDate: 'tomorrow' });
    expect(result).toMatchObject({ text: 'Dentist', completed: false, tags: [], dueDate: undefined });
  });
});
