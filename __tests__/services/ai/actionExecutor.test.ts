import type { ReminderItem } from '@/models/Reminder';
import { createTodoItem } from '@/models/Todo';
import { ReminderService } from '@/services/ReminderService';
import { executeToolCall } from '@/services/ai/actionExecutor';
import { useNoteStore } from '@/stores/noteStore';
import { useReminderStore } from '@/stores/reminderStore';
import { useTodoStore } from '@/stores/todoStore';

describe('executeToolCall', () => {
  it('leaves the todo fields the model did not mention', async () => {
    const todo = createTodoItem({ text: 'Dentist', priority: 'high', dueDate: 1_900_000_000_000 });
    const updateTodo = jest.fn(async () => todo);
    useTodoStore.setState({ todos: [todo], updateTodo });

    await executeToolCall('edit_todo', { todoId: todo.id, completed: true }, 'auto');

    expect(updateTodo).toHaveBeenCalledWith({ id: todo.id, completed: true });
    expect(Object.keys(updateTodo.mock.calls[0]?.at(0) ?? {})).toEqual(['id', 'completed']);
  });

  it('writes an edited note through to its file', async () => {
    const editNote = jest.fn(async () => ({ id: 'n1', title: 'Plan' }) as never);
    useNoteStore.setState({ notes: [{ id: 'n1', title: 'Plan', content: 'old' } as never], editNote });

    await expect(executeToolCall('edit_note', { noteId: 'n1', content: 'new' }, 'auto')).resolves.toMatchObject({
      success: true,
    });

    expect(editNote).toHaveBeenCalledWith(expect.objectContaining({ id: 'n1', content: 'new' }));
  });

  it('asks before cancelling a reminder', async () => {
    const reminder = { id: 'r1', entityLabel: 'Plan', repeat: 'daily', daysOfWeek: [], time: '09:00' } as unknown as ReminderItem;
    const deleteItem = jest.fn(async () => true);
    useReminderStore.setState({ items: [reminder], deleteItem });
    const cancel = jest.spyOn(ReminderService, 'cancelNotification').mockResolvedValue(undefined);

    await expect(executeToolCall('cancel_reminder', { reminderId: 'r1' }, 'confirm')).resolves.toMatchObject({
      requiresConfirmation: true,
    });

    expect(cancel).not.toHaveBeenCalled();
    expect(deleteItem).not.toHaveBeenCalled();
  });
});
