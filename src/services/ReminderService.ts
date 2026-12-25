import * as Notifications from 'expo-notifications';
import { NotificationService } from './NotificationService';
import { useReminderStore } from '../stores/reminderStore';
import { useNoteStore } from '../stores/noteStore';
import {
  DAY_OF_WEEK_OPTIONS,
  type ReminderCreateInput,
  type ReminderItem,
  getNextOccurrence,
  parseReminderTime,
  toNotificationWeekday,
} from '../models/Reminder';

interface ScheduledTrigger {
  identifier: string;
  trigger: Notifications.SchedulableNotificationTriggerInput;
}

function buildTriggers(item: ReminderItem): ScheduledTrigger[] {
  const { hour, minute } = parseReminderTime(item.time);
  switch (item.repeat) {
    case 'daily':
      return [
        {
          identifier: item.id,
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
        },
      ];
    case 'weekly':
      return item.daysOfWeek.map((day) => ({
        identifier: `${item.id}-${day}`,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: toNotificationWeekday(day),
          hour,
          minute,
        },
      }));
    case 'one-time': {
      const date = getNextOccurrence(item.daysOfWeek, item.time);
      return date
        ? [{ identifier: item.id, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date } }]
        : [];
    }
  }
}

export class ReminderService {
  /** Saves and schedules a reminder. Returns null and keeps nothing when it could not be scheduled. */
  static async create(input: ReminderCreateInput): Promise<ReminderItem | null> {
    const item = await useReminderStore.getState().createItem(input);
    if (!item) return null;
    if (await ReminderService.scheduleNotification(item)) return item;
    await useReminderStore.getState().deleteItem(item.id);
    return null;
  }

  /**
   * Schedules the reminder, replacing whatever it had scheduled before. Daily
   * and weekly reminders use triggers the OS repeats on its own, so they keep
   * firing whether or not the user opens the notification.
   *
   * Returns false when nothing could be scheduled, e.g. permission is denied.
   */
  static async scheduleNotification(item: ReminderItem): Promise<boolean> {
    await ReminderService.cancelNotification(item);

    const { title, body } = ReminderService.buildContent(item);
    const data: Record<string, unknown> = {
      kind: item.entityType,
      reminderId: item.id,
    };
    if (item.noteId) data.noteId = item.noteId;
    if (item.repoPath) data.repoPath = item.repoPath;
    if (item.folderPath) data.folderPath = item.folderPath;
    if (item.tag) data.tag = item.tag;

    const triggers = buildTriggers(item);
    for (const { identifier, trigger } of triggers) {
      const scheduled = await NotificationService.scheduleLearningNotification({
        identifier,
        title,
        body,
        data,
        trigger,
      });
      if (!scheduled) return false;
    }
    return triggers.length > 0;
  }

  static async cancelNotification(item: ReminderItem): Promise<void> {
    const identifiers = [item.id, ...DAY_OF_WEEK_OPTIONS.map(({ value }) => `${item.id}-${value}`)];
    if (item.notificationId) identifiers.push(item.notificationId);
    try {
      await Promise.all(identifiers.map((identifier) => NotificationService.cancelReminder(identifier)));
    } catch (err) {
      console.warn('[ReminderService] cancel failed:', err);
    }
  }

  /** Returns false, leaving the reminder off, when it could not be scheduled. */
  static async setEnabled(item: ReminderItem, isEnabled: boolean): Promise<boolean> {
    if (isEnabled) {
      if (!(await ReminderService.scheduleNotification(item))) return false;
    } else {
      await ReminderService.cancelNotification(item);
    }
    await useReminderStore.getState().updateItem(item.id, { isEnabled });
    return true;
  }

  /**
   * App versions up to 1.9.3 scheduled one single-shot notification per
   * reminder: a recurring reminder stopped after firing once, and one that was
   * switched off still fired. Moves those reminders to repeating triggers.
   */
  static async migrateSingleShotReminders(): Promise<void> {
    await useReminderStore.getState().loadItems();
    for (const item of useReminderStore.getState().items) {
      if (!item.notificationId) continue;
      if (!item.isEnabled) {
        await ReminderService.cancelNotification(item);
      } else if (item.repeat === 'one-time' || !(await ReminderService.scheduleNotification(item))) {
        continue;
      }
      await useReminderStore.getState().updateItem(item.id, { notificationId: null });
    }
  }

  private static buildContent(
    item: ReminderItem,
  ): { title: string; body: string } {
    switch (item.entityType) {
      case 'note': {
        const note = item.noteId
          ? useNoteStore.getState().getNoteById(item.noteId)
          : undefined;
        const noteTitle = note?.title ?? item.entityLabel;
        return { title: 'Time to read', body: noteTitle };
      }
      case 'folder':
        return { title: 'Review folder', body: item.entityLabel };
      case 'repo':
        return { title: 'Review repo', body: item.entityLabel };
      case 'tag':
        return { title: 'Review tagged notes', body: `#${item.entityLabel}` };
    }
  }
}
