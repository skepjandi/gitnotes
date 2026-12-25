import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AddReminderScreen } from '@/components/settings/AddReminderScreen';
import { ReminderService } from '@/services/ReminderService';

const mockNotes = [
  { id: 'n1', title: 'Budget', tags: ['work'], repo: 'qa/notes', filePath: 'notes/work/2026/budget.md' },
  { id: 'n2', title: 'README', tags: [], repo: 'qa/notes', filePath: 'README.md' },
];

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ canGoBack: () => false }) }));
jest.mock('@/contexts/NoteContext', () => ({ useNotes: () => ({ notes: mockNotes }) }));
jest.mock('@/contexts/RepoContext', () => ({ useRepos: () => ({ repositories: [{ path: 'qa/notes', name: 'notes' }] }) }));
jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: {}, isDark: false, tokens: { spacing: {}, type: {} } }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: (props: object) => <View testID="time-picker" {...props} /> };
});
jest.mock('@/components/ui', () => {
  const { Text, View } = jest.requireActual('react-native');
  return {
    Button: ({ children, onPress, testID }: { children: string; onPress: () => void; testID: string }) => (
      <Text testID={testID} onPress={onPress}>
        {children}
      </Text>
    ),
    Group: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
    Modal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => (visible ? <View>{children}</View> : null),
    ScreenHeader: () => null,
    useScreenHeaderHeight: () => 0,
  };
});

describe('AddReminderScreen', () => {
  const create = jest.spyOn(ReminderService, 'create');
  const alert = jest.spyOn(Alert, 'alert');

  beforeEach(() => jest.clearAllMocks());

  it('offers the folders that hold notes and reminds of the chosen one', async () => {
    create.mockResolvedValueOnce({ id: 'r' } as never);
    const { getByText, getByTestId, queryByTestId } = render(<AddReminderScreen />);

    fireEvent.press(getByText('reminders.folder'));
    expect(getByTestId('add-reminder.option.qa/notes:notes')).toBeTruthy();
    fireEvent.press(getByTestId('add-reminder.option.qa/notes:notes/work'));
    expect(queryByTestId('add-reminder.option.qa/notes:notes')).toBeNull();
    fireEvent.press(getByTestId('add-reminder-submit'));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ entityType: 'folder', repoPath: 'qa/notes', folderPath: 'notes/work' }),
      ),
    );
    await waitFor(() => expect(getByText('reminders.saved')).toBeTruthy());
  });

  it('says so when the reminder could not be scheduled', async () => {
    create.mockResolvedValueOnce(null);
    const { getByText, getByTestId, queryByText } = render(<AddReminderScreen />);

    fireEvent.press(getByText('reminders.tag'));
    fireEvent.press(getByText('#work'));
    fireEvent.press(getByTestId('add-reminder-submit'));

    await waitFor(() => expect(alert.mock.calls[0]?.[0]).toBe('reminders.notificationsOffTitle'));
    expect(queryByText('reminders.saved')).toBeNull();
  });

  it('keeps the time picker open while its wheels are turned', () => {
    const { getByTestId, getByText, queryByTestId } = render(<AddReminderScreen />);

    fireEvent.press(getByTestId('add-reminder.button.time'));
    fireEvent(getByTestId('time-picker'), 'change', {}, new Date(2026, 0, 1, 9, 45));
    expect(getByTestId('time-picker')).toBeTruthy();
    fireEvent.press(getByText('common.done'));

    expect(queryByTestId('time-picker')).toBeNull();
    expect(getByText(/9:45/)).toBeTruthy();
  });

  it('has one day for a one-time reminder', async () => {
    create.mockResolvedValueOnce({ id: 'r' } as never);
    const { getByText, getByLabelText, getByTestId } = render(<AddReminderScreen />);

    fireEvent.press(getByText('reminders.repo'));
    fireEvent.press(getByText('notes'));
    fireEvent.press(getByLabelText('Friday'));
    fireEvent.press(getByText('reminders.oneTime'));
    fireEvent.press(getByLabelText('Sunday'));
    fireEvent.press(getByTestId('add-reminder-submit'));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(expect.objectContaining({ repeat: 'one-time', daysOfWeek: ['sunday'] })),
    );
    await waitFor(() => expect(getByText('reminders.saved')).toBeTruthy());
  });
});
