import { Alert } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useForegroundSyncAlert } from '@/hooks/useForegroundSyncAlert';
import { useForegroundSyncHealth } from '@/hooks/useForegroundSyncHealth';

jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() },
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { name?: string }) => `${key}:${values?.name ?? ''}`,
  }),
}));

jest.mock('@/hooks/useForegroundSyncHealth', () => ({
  useForegroundSyncHealth: jest.fn(),
}));

const health = useForegroundSyncHealth as jest.MockedFunction<typeof useForegroundSyncHealth>;
const alert = Alert.alert as jest.MockedFunction<typeof Alert.alert>;

function setHealth(status: 'idle' | 'syncing' | 'ok' | 'failed' | 'timedout', consecutiveFailures: number, lastFailedAt = 0) {
  health.mockReturnValue({
    status,
    lastRunAt: 1,
    lastCompletedAt: status === 'ok' ? 2 : 0,
    lastFailedAt,
    consecutiveFailures,
  });
}

describe('useForegroundSyncAlert', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setHealth('idle', 0);
  });

  it('alerts once for a failed sync streak', () => {
    setHealth('failed', 1, 100);
    const rendered = renderHook(() => useForegroundSyncAlert());

    expect(alert).toHaveBeenCalledTimes(1);

    setHealth('failed', 2, 200);
    act(() => rendered.rerender());

    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('alerts again after a successful sync resets the streak', () => {
    setHealth('failed', 1, 100);
    const rendered = renderHook(() => useForegroundSyncAlert());

    setHealth('ok', 0);
    act(() => rendered.rerender());
    setHealth('failed', 1, 300);
    act(() => rendered.rerender());

    expect(alert).toHaveBeenCalledTimes(2);
  });

  it('alerts when a sync times out', () => {
    setHealth('timedout', 1, 100);
    renderHook(() => useForegroundSyncAlert());

    expect(alert).toHaveBeenCalledWith('settings.autoSyncFailedTitle:', 'settings.autoSyncFailedBody:');
  });

  it('names the repository whose uncommitted changes block the pull', () => {
    health.mockReturnValue({
      status: 'failed',
      lastRunAt: 1,
      lastCompletedAt: 0,
      lastFailedAt: 100,
      consecutiveFailures: 1,
      uncommittedRepo: 'me/notes',
    });
    renderHook(() => useForegroundSyncAlert());

    expect(alert).toHaveBeenCalledWith('settings.syncBlockedTitle:', 'settings.syncBlockedBody:me/notes');
  });

  it('asks to connect the account again when the server rejected the sign-in', () => {
    health.mockReturnValue({
      status: 'failed',
      lastRunAt: 1,
      lastCompletedAt: 0,
      lastFailedAt: 100,
      consecutiveFailures: 1,
      signInRejectedRepo: 'me/notes',
    });
    renderHook(() => useForegroundSyncAlert());

    expect(alert).toHaveBeenCalledWith('settings.signInRejectedTitle:', 'settings.signInRejectedBody:me/notes');
  });

  it.each(['idle', 'syncing'] as const)('does not alert while sync is %s', (status) => {
    setHealth(status, 0);
    renderHook(() => useForegroundSyncAlert());

    expect(alert).not.toHaveBeenCalled();
  });

  it('alerts again when remounted during a failed sync', () => {
    setHealth('failed', 1, 100);
    const rendered = renderHook(() => useForegroundSyncAlert());

    rendered.unmount();
    renderHook(() => useForegroundSyncAlert());

    expect(alert).toHaveBeenCalledTimes(2);
  });
});
