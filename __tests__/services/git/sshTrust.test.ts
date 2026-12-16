jest.mock('@/services/AccountStorage', () => ({
  AccountStorage: {
    getKnownSshHost: jest.fn(),
    setKnownSshHost: jest.fn(),
  },
}));

jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() },
  AppState: { currentState: 'active' },
}));

import { Alert, AppState } from 'react-native';
import { AccountStorage } from '@/services/AccountStorage';
import { alertHostKeyPrompt, setHostKeyPromptForTests, trustHostKey } from '@/services/git/sshTrust';
import type { HostKeyFailure } from '@/services/git/sshRemote';

const SERVER = 'git.example.com:22';

function failure(overrides: Partial<HostKeyFailure> = {}): HostKeyFailure {
  return {
    kind: 'unknown',
    host: SERVER,
    keyType: 'ssh-ed25519',
    fingerprint: 'SHA256:presented',
    expected: null,
    ...overrides,
  };
}

describe('trustHostKey', () => {
  let restore: () => void;
  const prompt = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(AccountStorage.getKnownSshHost).mockResolvedValue(null);
    jest.mocked(AccountStorage.setKnownSshHost).mockResolvedValue(undefined);
    restore = setHostKeyPromptForTests(prompt);
  });

  afterEach(() => restore());

  it('pins the fingerprint and resolves true when the user trusts a first-contact key', async () => {
    prompt.mockResolvedValue(true);

    await expect(trustHostKey(failure(), SERVER)).resolves.toBe(true);

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(AccountStorage.setKnownSshHost).toHaveBeenCalledWith(SERVER, {
      fingerprint: 'SHA256:presented',
      keyType: 'ssh-ed25519',
    });
  });

  it('pins nothing and resolves false when the user declines', async () => {
    prompt.mockResolvedValue(false);

    await expect(trustHostKey(failure(), SERVER)).resolves.toBe(false);

    expect(AccountStorage.setKnownSshHost).not.toHaveBeenCalled();
  });

  it('does not prompt when the presented fingerprint is already pinned', async () => {
    jest.mocked(AccountStorage.getKnownSshHost).mockResolvedValue({
      fingerprint: 'SHA256:presented',
      keyType: 'ssh-ed25519',
      pinnedAt: 1,
    });

    await expect(trustHostKey(failure(), SERVER)).resolves.toBe(true);

    expect(prompt).not.toHaveBeenCalled();
  });

  it('always prompts for a changed key, even when its fingerprint matches an older pin', async () => {
    jest.mocked(AccountStorage.getKnownSshHost).mockResolvedValue({
      fingerprint: 'SHA256:presented',
      keyType: 'ssh-ed25519',
      pinnedAt: 1,
    });
    prompt.mockResolvedValue(false);

    await expect(
      trustHostKey(failure({ kind: 'changed', expected: 'SHA256:old' }), SERVER),
    ).resolves.toBe(false);

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(AccountStorage.setKnownSshHost).not.toHaveBeenCalled();
  });

  it('re-pins to the new fingerprint only after the user accepts a changed key', async () => {
    prompt.mockResolvedValue(true);

    await expect(
      trustHostKey(failure({ kind: 'changed', expected: 'SHA256:old' }), SERVER),
    ).resolves.toBe(true);

    expect(AccountStorage.setKnownSshHost).toHaveBeenCalledWith(SERVER, expect.objectContaining({ fingerprint: 'SHA256:presented' }));
  });

  it('shares one prompt between concurrent operations on the same server and key', async () => {
    let answer: (value: boolean) => void = () => undefined;
    prompt.mockReturnValue(new Promise<boolean>((resolve) => { answer = resolve; }));

    const first = trustHostKey(failure(), SERVER);
    const second = trustHostKey(failure(), SERVER);
    answer(true);

    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(AccountStorage.setKnownSshHost).toHaveBeenCalledTimes(1);
  });

  it('prompts again for a later operation once the earlier prompt has settled', async () => {
    prompt.mockResolvedValue(false);

    await trustHostKey(failure(), SERVER);
    await trustHostKey(failure(), SERVER);

    expect(prompt).toHaveBeenCalledTimes(2);
  });

  it('does not share a prompt between different servers', async () => {
    prompt.mockResolvedValue(true);

    await Promise.all([trustHostKey(failure(), 'a.example:22'), trustHostKey(failure(), 'b.example:22')]);

    expect(prompt).toHaveBeenCalledTimes(2);
  });
});

describe('alertHostKeyPrompt', () => {
  const alertSpy = jest.mocked(Alert.alert);
  const setAppState = (state: string) => {
    (AppState as { currentState: string }).currentState = state;
  };

  beforeEach(() => {
    alertSpy.mockReset();
    setAppState('active');
  });

  it('shows the fingerprint and resolves true when the user taps Trust', async () => {
    alertSpy.mockImplementation((_title, _message, buttons) => buttons?.[1]?.onPress?.());

    await expect(alertHostKeyPrompt(failure(), SERVER)).resolves.toBe(true);

    const [, message] = alertSpy.mock.calls[0];
    expect(message).toContain('SHA256:presented');
    expect(message).toContain(SERVER);
  });

  it('resolves false when the user cancels', async () => {
    alertSpy.mockImplementation((_title, _message, buttons) => buttons?.[0]?.onPress?.());

    await expect(alertHostKeyPrompt(failure(), SERVER)).resolves.toBe(false);
  });

  it('resolves false when the alert is dismissed', async () => {
    alertSpy.mockImplementation((_title, _message, _buttons, options) => options?.onDismiss?.());

    await expect(alertHostKeyPrompt(failure(), SERVER)).resolves.toBe(false);
  });

  it('shows both the pinned and the new fingerprint, with a destructive action, when the key changed', async () => {
    alertSpy.mockImplementation((_title, _message, buttons) => buttons?.[0]?.onPress?.());

    await alertHostKeyPrompt(failure({ kind: 'changed', expected: 'SHA256:old' }), SERVER);

    const [, message, buttons] = alertSpy.mock.calls[0];
    expect(message).toContain('SHA256:old');
    expect(message).toContain('SHA256:presented');
    expect(buttons?.[1]?.style).toBe('destructive');
  });

  it('declines without showing an alert while the app is in the background', async () => {
    setAppState('background');

    await expect(alertHostKeyPrompt(failure(), SERVER)).resolves.toBe(false);

    expect(alertSpy).not.toHaveBeenCalled();
  });
});
