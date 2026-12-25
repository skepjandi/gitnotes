import { Linking } from 'react-native';
import type { NotificationResponse } from 'expo-notifications';
import { resolvePushFailureRoute } from './PushNotificationService';
import { useReminderStore } from '../stores/reminderStore';

let lastOpened: string | undefined;

/** Opens what a tapped notification is about. */
export async function openNotification(response: NotificationResponse): Promise<void> {
  const { date, request } = response.notification;
  // The tap that launched the app can also reach the listener once it subscribes.
  const tap = `${request.identifier}:${date}`;
  if (tap === lastOpened) return;
  lastOpened = tap;

  const data = request.content.data;
  if (data?.kind === 'push-failure') {
    await Linking.openURL(
      resolvePushFailureRoute(
        data.conflict === true,
        data.repoPath ? String(data.repoPath) : undefined,
        data.branch ? String(data.branch) : undefined,
      ),
    );
    return;
  }
  if (data?.todoId) {
    await Linking.openURL('gitnotes://todos');
    return;
  }
  if (!data?.reminderId) return;
  if (data.kind === 'note' && data.noteId) {
    await Linking.openURL(`gitnotes://note/${encodeURIComponent(String(data.noteId))}`);
    return;
  }
  useReminderStore.getState().setPendingFilter({
    kind: String(data.kind) as 'folder' | 'repo' | 'tag',
    ...(data.repoPath ? { repoPath: String(data.repoPath) } : {}),
    ...(data.folderPath ? { folderPath: String(data.folderPath) } : {}),
    ...(data.tag ? { tag: String(data.tag) } : {}),
  });
  await Linking.openURL('gitnotes://notes');
}
