import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TodoCard } from '@/components/todos/TodoCard';
import { createTodoItem } from '@/models/Todo';

const todo = { ...createTodoItem({ text: 'Dentist', priority: 'high', dueDate: Date.now() - 60_000 }), id: 't1' };

describe('TodoCard for screen readers', () => {
  it('says what the badges show', () => {
    const { getByTestId } = render(<TodoCard todo={todo} onPress={jest.fn()} onToggle={jest.fn()} />);
    const label = getByTestId('todo-card-root.button.edit').props.accessibilityLabel;
    expect(label).toContain('High');
    expect(label).toMatch(/expired/i);
  });

  it('can be ticked off without reaching the nested checkbox', () => {
    const onToggle = jest.fn();
    const onPress = jest.fn();
    const { getByTestId } = render(<TodoCard todo={todo} onPress={onPress} onToggle={onToggle} />);
    fireEvent(getByTestId('todo-card-root.button.edit'), 'accessibilityAction', {
      nativeEvent: { actionName: 'toggle' },
    });
    expect(onToggle).toHaveBeenCalledWith('t1');
    expect(onPress).not.toHaveBeenCalled();
  });
});
