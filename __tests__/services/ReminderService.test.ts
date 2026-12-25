import * as Notifications from 'expo-notifications';
import { createReminder, type ReminderItem } from '@/models/Reminder';
import { ReminderService } from '@/services/ReminderService';
import { useReminderStore } from '@/stores/reminderStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const schedule = jest.mocked(Notifications.scheduleNotificationAsync);
const cancel = jest.mocked(Notifications.cancelScheduledNotificationAsync);

const weekly = (overrides: Partial<ReminderItem> = {}): ReminderItem => ({
  ...createReminder({
    entityType: 'tag',
    tag: 'work',
    entityLabel: 'work',
    time: '09:30',
    repeat: 'weekly',
    daysOfWeek: ['monday', 'thursday'],
  }),
  id: 'rem-1',
  ...overrides,
});

const triggers = () => schedule.mock.calls.map(([request]) => [request.identifier, request.trigger]);

describe('ReminderService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useReminderStore.setState({ items: [] });
  });

  it('repeats a weekly reminder on every chosen day', async () => {
    await expect(ReminderService.scheduleNotification(weekly())).resolves.toBe(true);

    expect(triggers()).toEqual([
      ['rem-1-monday', { type: 'weekly', weekday: 2, hour: 9, minute: 30 }],
      ['rem-1-thursday', { type: 'weekly', weekday: 5, hour: 9, minute: 30 }],
    ]);
  });

  it('repeats a daily reminder', async () => {
    await ReminderService.scheduleNotification(weekly({ repeat: 'daily' }));

    expect(triggers()).toEqual([['rem-1', { type: 'daily', hour: 9, minute: 30 }]]);
  });

  it('cancels when switched off and schedules when switched back on', async () => {
    const item = weekly();
    useReminderStore.setState({ items: [item] });

    await ReminderService.setEnabled(item, false);
    expect(cancel).toHaveBeenCalledWith('rem-1-monday');
    expect(cancel).toHaveBeenCalledWith('rem-1-thursday');
    expect(schedule).not.toHaveBeenCalled();
    expect(useReminderStore.getState().getItem('rem-1')?.isEnabled).toBe(false);

    await ReminderService.setEnabled(item, true);
    expect(schedule).toHaveBeenCalledTimes(2);
    expect(useReminderStore.getState().getItem('rem-1')?.isEnabled).toBe(true);
  });

  describe('when notifications are off', () => {
    const permission = (status: string) => ({ status }) as Awaited<ReturnType<typeof Notifications.getPermissionsAsync>>;

    beforeEach(() => {
      jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce(permission('denied'));
      jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce(permission('denied'));
    });

    it('does not keep a new reminder', async () => {
      const { entityType, tag, entityLabel, time } = weekly();
      const created = await ReminderService.create({ entityType, tag: tag ?? undefined, entityLabel, time });
      expect(created).toBeNull();
      expect(useReminderStore.getState().items).toEqual([]);
    });

    it('leaves a reminder off that is switched on', async () => {
      const item = weekly({ isEnabled: false });
      useReminderStore.setState({ items: [item] });
      await expect(ReminderService.setEnabled(item, true)).resolves.toBe(false);
      expect(useReminderStore.getState().getItem('rem-1')?.isEnabled).toBe(false);
    });
  });

  it('moves single-shot reminders from older versions to repeating ones, once', async () => {
    await AsyncStorage.setItem(
      '@gitnotes:reminders',
      JSON.stringify([
        weekly({ notificationId: 'old-1' }),
        weekly({ id: 'rem-off', notificationId: 'old-2', isEnabled: false }),
      ]),
    );

    await ReminderService.migrateSingleShotReminders();

    expect(cancel).toHaveBeenCalledWith('old-1');
    expect(cancel).toHaveBeenCalledWith('old-2');
    expect(triggers().map(([identifier]) => identifier)).toEqual(['rem-1-monday', 'rem-1-thursday']);

    schedule.mockClear();
    await ReminderService.migrateSingleShotReminders();
    expect(schedule).not.toHaveBeenCalled();
  });
});
