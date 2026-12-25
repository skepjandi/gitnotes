import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { showSyncFailedAlert } from '../utils/syncFailedAlert';
import { useForegroundSyncHealth } from './useForegroundSyncHealth';

export function useForegroundSyncAlert(): void {
  const health = useForegroundSyncHealth();
  const { t } = useTranslation();
  const alertedFailureStreak = useRef(false);

  useEffect(() => {
    if (health.status === 'ok') {
      alertedFailureStreak.current = false;
      return;
    }

    const failed = health.status === 'failed' || health.status === 'timedout';
    if (!failed || alertedFailureStreak.current) return;

    alertedFailureStreak.current = true;
    showSyncFailedAlert(t, health.uncommittedRepo);
  }, [health.status, health.uncommittedRepo, t]);
}
