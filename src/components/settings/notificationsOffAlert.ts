import { Alert, Linking } from 'react-native';
import type { TFunction } from 'i18next';

/** Shown when a reminder could not be scheduled, because it would never appear. */
export function showNotificationsOffAlert(t: TFunction): void {
  Alert.alert(t('reminders.notificationsOffTitle'), t('reminders.notificationsOffBody'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('reminders.openSettings'), onPress: () => void Linking.openSettings() },
  ]);
}
