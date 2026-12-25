import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, within } from '@testing-library/react-native';
import KanbanBoard from '@/components/todos/KanbanBoard';
import { createTodoItem, type Todo } from '@/models/Todo';

const mockUpdateTodo = jest.fn();
jest.mock('@/contexts/TodoContext', () => ({ useTodos: () => ({ updateTodo: mockUpdateTodo }) }));

const soon = Date.now() + 60_000;
const due: Todo = { ...createTodoItem({ text: 'Due soon', dueDate: soon }), id: 'due' };
const started: Todo = { ...createTodoItem({ text: 'Started', status: 'in-progress' }), id: 'started' };
const finished: Todo = { ...createTodoItem({ text: 'Finished', completed: true, status: 'in-progress' }), id: 'finished' };

function renderBoard(todos: Todo[]) {
  return render(<KanbanBoard todos={todos} bottomInset={0} onSelect={jest.fn()} />);
}

describe('KanbanBoard', () => {
  beforeEach(() => jest.clearAllMocks());

  it('places todos by what was chosen for them, not by their deadline', () => {
    const { getByTestId } = renderBoard([due, started, finished]);
    expect(within(getByTestId('todo-board.column.todo')).getByText('Due soon')).toBeTruthy();
    expect(within(getByTestId('todo-board.column.in-progress')).getByText('Started')).toBeTruthy();
    expect(within(getByTestId('todo-board.column.done')).getByText('Finished')).toBeTruthy();
  });

  it('moves a todo to another column', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { getByTestId } = renderBoard([started]);
    fireEvent.press(getByTestId('todo-board.button.move'));

    const [toTodo, toDone, cancel] = alert.mock.calls[0][2]!;
    expect(cancel.style).toBe('cancel');
    toDone.onPress!();
    expect(mockUpdateTodo).toHaveBeenLastCalledWith({ id: 'started', status: 'done', completed: true });
    toTodo.onPress!();
    expect(mockUpdateTodo).toHaveBeenLastCalledWith({ id: 'started', status: 'todo', completed: false });
  });
});
