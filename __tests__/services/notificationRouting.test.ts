import type { NotificationResponse } from 'expo-notifications';
import { openNotification } from '@/services/notificationRouting';
import { useReminderStore } from '@/stores/reminderStore';

const openURL = jest.fn();
(jest.requireMock('react-native') as { Linking: unknown }).Linking = { openURL };
let date = 0;

function tap(data: Record<string, unknown>): NotificationResponse {
  date += 1;
  return {
    actionIdentifier: 'default',
    notification: { date, request: { identifier: 'n', content: { data } } },
  } as unknown as NotificationResponse;
}

beforeEach(() => {
  openURL.mockClear();
  useReminderStore.setState({ items: [], pendingFilter: null });
});

describe('openNotification', () => {
  it('opens the todo list for a todo reminder', async () => {
    await openNotification(tap({ todoId: 't1' }));
    expect(openURL).toHaveBeenCalledWith('gitnotes://todos');
  });

  it('opens a note before the reminder list has loaded', async () => {
    await openNotification(tap({ reminderId: 'r1', kind: 'note', noteId: 'notes/a b.md' }));
    expect(openURL).toHaveBeenCalledWith('gitnotes://note/notes%2Fa%20b.md');
  });

  it('filters the notes list for a folder reminder', async () => {
    await openNotification(tap({ reminderId: 'r1', kind: 'folder', repoPath: 'qa/notes', folderPath: 'work' }));
    expect(useReminderStore.getState().pendingFilter).toEqual({
      kind: 'folder',
      repoPath: 'qa/notes',
      folderPath: 'work',
    });
    expect(openURL).toHaveBeenCalledWith('gitnotes://notes');
  });

  it('opens a tap once when it arrives both at launch and through the listener', async () => {
    const response = tap({ todoId: 't1' });
    await openNotification(response);
    await openNotification(response);
    expect(openURL).toHaveBeenCalledTimes(1);

    await openNotification(tap({ todoId: 't1' }));
    expect(openURL).toHaveBeenCalledTimes(2);
  });
});
