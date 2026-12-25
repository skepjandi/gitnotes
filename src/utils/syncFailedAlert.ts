import { Alert } from 'react-native';
import type { TFunction } from 'i18next';

/** Tells the user why new versions did not arrive, and what to do about it. */
export function showSyncFailedAlert(t: TFunction, uncommittedRepo?: string): void {
  if (uncommittedRepo) {
    Alert.alert(t('settings.syncBlockedTitle'), t('settings.syncBlockedBody', { name: uncommittedRepo }));
    return;
  }
  Alert.alert(t('settings.autoSyncFailedTitle'), t('settings.autoSyncFailedBody'));
}
